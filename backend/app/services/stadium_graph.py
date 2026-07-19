import networkx as nx
from typing import List, Dict, Tuple
from .insights import fetch_crowd_data

# Penalty factor: additional seconds of delay per attendee in a zone
CROWD_PENALTY_FACTOR = 0.05

# Define graph structure and edge properties
def build_stadium_graph(crowd_data: List[Dict], accessible_only: bool = False) -> nx.Graph:
    G = nx.Graph()

    # Map crowd data to quick lookup dict
    crowd_map = {item["node_id"]: item["count"] for item in crowd_data}

    # Helper to calculate node penalty in seconds
    def get_penalty(node_id: str) -> float:
        return crowd_map.get(node_id, 0) * CROWD_PENALTY_FACTOR

    # Helper to add edge with attributes
    def add_stadium_edge(u: str, v: str, base_weight: float, requires_stairs: bool = False, accessible: bool = True):
        # If accessible_only is active and edge requires stairs / is not accessible, skip it
        if accessible_only and (requires_stairs or not accessible):
            return
        
        # Calculate dynamic weight: base weight in seconds + penalty for both nodes
        dynamic_weight = base_weight + get_penalty(u) + get_penalty(v)
        G.add_edge(u, v, weight=dynamic_weight, base_weight=base_weight, requires_stairs=requires_stairs, accessible=accessible)

    # 1. Gate to Lower Concourse connects
    add_stadium_edge("gate_a", "concourse_north", 60.0)
    add_stadium_edge("gate_b", "concourse_east", 60.0)
    add_stadium_edge("gate_c", "concourse_south", 60.0)
    add_stadium_edge("gate_d", "concourse_west", 60.0)

    # 2. Lower Concourse Ring
    add_stadium_edge("concourse_north", "concourse_east", 120.0)
    add_stadium_edge("concourse_east", "concourse_south", 120.0)
    add_stadium_edge("concourse_south", "concourse_west", 120.0)
    add_stadium_edge("concourse_west", "concourse_north", 120.0)

    # 3. Lower Concourse to Lower Level Sections
    add_stadium_edge("concourse_north", "section_100", 30.0)
    add_stadium_edge("concourse_east", "section_102", 30.0)

    # 4. Lower Concourse to Facilities
    add_stadium_edge("section_102", "restroom_section_102", 30.0)
    add_stadium_edge("concourse_east", "food_concourse_east", 30.0) # Taco Stadium

    # 5. Elevator connections (Level transition accessible points)
    add_stadium_edge("concourse_north", "elevator_north", 15.0)
    add_stadium_edge("concourse_south", "elevator_south", 15.0)

    # 6. Upper Concourse Ring
    add_stadium_edge("upper_concourse_north", "upper_concourse_east", 120.0)
    add_stadium_edge("upper_concourse_east", "upper_concourse_south", 120.0)
    add_stadium_edge("upper_concourse_south", "upper_concourse_west", 120.0)
    add_stadium_edge("upper_concourse_west", "upper_concourse_north", 120.0)

    # 7. Upper Concourse to Upper Level Sections
    add_stadium_edge("upper_concourse_south", "section_204", 30.0)
    add_stadium_edge("upper_concourse_west", "section_215", 30.0)

    # 8. Upper Concourse to Facilities
    add_stadium_edge("upper_concourse_west", "restroom_section_210", 30.0)
    add_stadium_edge("upper_concourse_west", "food_concourse_west", 30.0) # Burger Pitch
    add_stadium_edge("upper_concourse_south", "food_concourse_south", 30.0) # Kickoff Café

    # 9. Elevator connections (Upper Level)
    add_stadium_edge("upper_concourse_north", "elevator_north", 15.0)
    add_stadium_edge("upper_concourse_south", "elevator_south", 15.0)

    # 10. Stair connections (Non-accessible transitions between lower and upper levels)
    add_stadium_edge("concourse_north", "upper_concourse_north", 180.0, requires_stairs=True, accessible=False)
    add_stadium_edge("concourse_south", "upper_concourse_south", 180.0, requires_stairs=True, accessible=False)
    add_stadium_edge("concourse_east", "upper_concourse_east", 180.0, requires_stairs=True, accessible=False)
    add_stadium_edge("concourse_west", "upper_concourse_west", 180.0, requires_stairs=True, accessible=False)

    return G

# Node display name mapping
NODE_NAMES = {
    "gate_a": "Gate A (North Gate)",
    "gate_b": "Gate B (East Gate)",
    "gate_c": "Gate C (South Gate)",
    "gate_d": "Gate D (West Gate)",
    "concourse_north": "North Concourse Level 1",
    "concourse_east": "East Concourse Level 1",
    "concourse_south": "South Concourse Level 1",
    "concourse_west": "West Concourse Level 1",
    "section_100": "Section 100",
    "section_102": "Section 102",
    "restroom_section_102": "Section 102 Restrooms",
    "food_concourse_east": "Taco Stadium (East Concourse)",
    "elevator_north": "North Elevator Tower",
    "elevator_south": "South Elevator Tower",
    "upper_concourse_north": "North Concourse Level 2",
    "upper_concourse_east": "East Concourse Level 2",
    "upper_concourse_south": "South Concourse Level 2",
    "upper_concourse_west": "West Concourse Level 2",
    "section_204": "Section 204",
    "section_215": "Section 215",
    "restroom_section_210": "Section 210 Restrooms",
    "food_concourse_west": "Burger Pitch (West Concourse)",
    "food_concourse_south": "Kickoff Café (South Concourse)",
}

def format_node_name(node_id: str) -> str:
    return NODE_NAMES.get(node_id, node_id.replace("_", " ").title())

async def calculate_stadium_route(start: str, end: str, accessible_only: bool = False) -> Dict:
    """Calculate the shortest path between two stadium nodes, taking crowd congestion into account.
    Returns path, estimated time, crowd status, and detailed steps.
    """
    crowd_data = await fetch_crowd_data()
    G = build_stadium_graph(crowd_data, accessible_only=accessible_only)

    if start not in G:
        raise ValueError(f"Start node '{start}' not found in the stadium graph.")
    if end not in G:
        raise ValueError(f"Destination node '{end}' not found in the stadium graph.")

    try:
        path = nx.dijkstra_path(G, source=start, target=end, weight="weight")
        
        # Calculate travel time based on edge base weights and physical distance
        # Dynamic weights contain artificial crowd penalties. For estimated time in seconds, we sum the actual base weights
        # but add a modest realistic crowd delay (e.g., 20% of crowd penalty to represent actual physical slowdown)
        total_time_seconds = 0.0
        crowd_slowdown = 0.0
        
        for i in range(len(path) - 1):
            edge_data = G[path[i]][path[i+1]]
            total_time_seconds += edge_data["base_weight"]
            # Accumulate dynamic weight difference (penalty portion)
            penalty_portion = (edge_data["weight"] - edge_data["base_weight"])
            # Let's say 25% of the penalty translates to real physical walking delay
            crowd_slowdown += penalty_portion * 0.25

        final_duration_seconds = total_time_seconds + crowd_slowdown

        # Generate readable steps
        steps = []
        for i in range(len(path) - 1):
            u, v = path[i], path[i+1]
            edge_data = G[u][v]
            u_name = format_node_name(u)
            v_name = format_node_name(v)
            
            # Determine connection type
            if edge_data.get("requires_stairs"):
                desc = f"Take the stairs from {u_name} up to {v_name}."
            elif u.startswith("elevator") or v.startswith("elevator"):
                desc = f"Use the elevator between {u_name} and {v_name}."
            elif v.startswith("restroom"):
                desc = f"Enter the restrooms near {u_name}."
            elif v.startswith("food"):
                desc = f"Head to the food vendor '{v_name}'."
            elif u.startswith("gate"):
                desc = f"Pass security at {u_name} and enter {v_name}."
            else:
                desc = f"Walk along the concourse from {u_name} to {v_name}."
            
            steps.append(desc)

        # Classify overall congestion of the route
        avg_crowd_count = sum(next((item["count"] for item in crowd_data if item["node_id"] == node), 0) for node in path) / len(path)
        if avg_crowd_count > 6000:
            crowd_status = "high"
        elif avg_crowd_count > 3000:
            crowd_status = "medium"
        else:
            crowd_status = "low"

        return {
            "start": start,
            "end": end,
            "route": path,
            "estimated_time_seconds": int(final_duration_seconds),
            "crowd_status": crowd_status,
            "details": steps
        }
    except nx.NetworkXNoPath:
        raise RuntimeError(f"No path found between {start} and {end} under accessibility constraints.")
