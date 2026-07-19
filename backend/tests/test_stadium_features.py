import pytest
import asyncio
from unittest.mock import AsyncMock, MagicMock, patch
from fastapi.testclient import TestClient
from app.main import app
from app.services.stadium_graph import (
    build_stadium_graph,
    calculate_stadium_route,
    format_node_name
)

# Test Client fixture
@pytest.fixture
def client():
    return TestClient(app)

# 1. Test Node Name Formatter
def test_format_node_name():
    assert format_node_name("gate_a") == "Gate A (North Gate)"
    assert format_node_name("section_102") == "Section 102"
    assert format_node_name("custom_zone") == "Custom Zone"

# 2. Test Stadium Graph building
def test_build_stadium_graph():
    # Empty crowd data
    G = build_stadium_graph([])
    assert G.has_node("gate_a")
    assert G.has_node("section_102")
    assert G.has_node("section_204")
    
    # Accessible graph should not have stairs edges
    G_accessible = build_stadium_graph([], accessible_only=True)
    assert not G_accessible.has_edge("concourse_north", "upper_concourse_north")
    assert G_accessible.has_edge("concourse_north", "elevator_north")

# 3. Test Routing Calculation (Async)
@pytest.mark.asyncio
async def test_calculate_stadium_route():
    # Standard route calculation
    route_info = await calculate_stadium_route("gate_b", "section_102")
    assert route_info["start"] == "gate_b"
    assert route_info["end"] == "section_102"
    assert len(route_info["route"]) >= 2
    assert "route" in route_info
    assert "estimated_time_seconds" in route_info
    assert "crowd_status" in route_info
    assert "details" in route_info
    assert len(route_info["details"]) > 0

    # Congestion-aware weights check
    # Setting high crowd count at intermediate nodes should alter routing weights
    # Gate B connects directly to concourse_east. Let's see if routing works with high/low congestion
    route_standard = await calculate_stadium_route("gate_a", "section_102")
    assert route_standard["crowd_status"] in ["low", "medium", "high"]

# 4. Test Routing Accessibility Constraints
@pytest.mark.asyncio
async def test_calculate_accessible_route():
    # Standard route to upper level might use stairs
    route_standard = await calculate_stadium_route("gate_a", "section_204", accessible_only=False)
    # Accessible route must use elevator
    route_accessible = await calculate_stadium_route("gate_a", "section_204", accessible_only=True)
    
    assert "elevator_north" in route_accessible["route"] or "elevator_south" in route_accessible["route"]
    # Verify stairs edges are not present in accessible route
    assert not ("concourse_north", "upper_concourse_north") in zip(route_accessible["route"], route_accessible["route"][1:])

# 5. Test API endpoints (Mocked Generative AI)
@patch("app.services.translation.genai.GenerativeModel")
def test_translate_endpoint(mock_genai, client):
    # Setup mock response
    mock_model_instance = MagicMock()
    mock_response = MagicMock()
    mock_response.text = "¡Hola!"
    mock_model_instance.generate_content.return_value = mock_response
    mock_genai.return_value = mock_model_instance

    response = client.post(
        "/translate/translate",
        json={"text": "Hello", "target_language": "es"}
    )
    assert response.status_code == 200
    assert response.json() == {"translated_text": "¡Hola!"}

@patch("app.services.insights.genai.GenerativeModel")
@patch("app.services.insights.fetch_crowd_data")
def test_insights_endpoint(mock_fetch_crowd, mock_genai, client):
    # Mock crowd fetch
    mock_fetch_crowd.return_value = [{"node_id": "gate_a", "count": 100}]
    
    # Mock LLM insights
    mock_model_instance = MagicMock()
    mock_response = MagicMock()
    mock_response.text = "Everything looks clear in the stadium."
    mock_model_instance.generate_content.return_value = mock_response
    mock_genai.return_value = mock_model_instance

    response = client.get("/dashboard/insights")
    assert response.status_code == 200
    assert response.json() == {"insight": "Everything looks clear in the stadium."}

def test_stadium_info_endpoint(client):
    response = client.get("/stadium/info")
    assert response.status_code == 200
    data = response.json()
    assert data["stadium_name"] == "MetLife Stadium"
    assert len(data["gates"]) == 4

def test_navigation_api_endpoint(client):
    response = client.get("/navigation/route?start=gate_b&end=section_102&accessible=false")
    assert response.status_code == 200
    data = response.json()
    assert data["start"] == "gate_b"
    assert data["end"] == "section_102"
    assert "route" in data
    assert "details" in data

# 6. Test Chat Stream endpoint with Ticket Context
@patch("app.agents.chat_agent.genai.GenerativeModel")
def test_chat_stream_endpoint(mock_genai, client):
    mock_model_instance = MagicMock()
    mock_chunk1 = MagicMock()
    mock_chunk1.text = "Hello "
    mock_chunk2 = MagicMock()
    mock_chunk2.text = "world!"
    mock_model_instance.generate_content.return_value = [mock_chunk1, mock_chunk2]
    mock_genai.return_value = mock_model_instance

    response = client.post(
        "/chat/stream",
        json={
            "message": "Where is my seat?",
            "ticket": {
                "match": "Argentina vs France",
                "gate": "B",
                "section": "102",
                "row": "E",
                "seat": "12",
                "userName": "Diego Rossi",
                "lang": "es"
            }
        }
    )
    assert response.status_code == 200
    assert "text/event-stream" in response.headers["content-type"]
    assert "data: Hello" in response.text
    assert "data: world!" in response.text

# 7. Test WebSocket heatmap endpoint
def test_websocket_endpoint(client):
    with client.websocket_connect("/heatmap/ws") as websocket:
        from app.services.websocket_manager import manager
        assert len(manager.active_connections) > 0

# 8. Test pgvector store queries (Mocked Database Sessions)
@patch("app.services.vector_store.get_session")
@pytest.mark.asyncio
async def test_vector_store_upsert(mock_get_session):
    mock_session = AsyncMock()
    async def mock_session_generator():
        yield mock_session
    mock_get_session.return_value = mock_session_generator()
    
    import numpy as np
    from app.services.vector_store import upsert_embeddings
    
    ids = [1, 2]
    embs = [np.array([0.1, 0.2]), np.array([0.3, 0.4])]
    await upsert_embeddings(ids, embs)
    
    assert mock_session.execute.called
    assert mock_session.commit.called

@patch("app.services.vector_store.get_session")
@pytest.mark.asyncio
async def test_vector_store_query(mock_get_session):
    mock_session = AsyncMock()
    mock_result = MagicMock()
    mock_result.fetchall.return_value = [(1,), (2,)]
    mock_session.execute.return_value = mock_result
    
    async def mock_session_generator():
        yield mock_session
    mock_get_session.return_value = mock_session_generator()
    
    import numpy as np
    from app.services.vector_store import query_similar
    
    embedding = np.array([0.1, 0.2])
    res = await query_similar(embedding, top_k=2)
    assert res == [1, 2]
    assert mock_session.execute.called
