import google.generativeai as genai
from ..settings import settings
import asyncio

SYSTEM_INSTRUCTION = (
    "You are Genie, the AI Stadium Assistant for the FIFA World Cup 2026 at MetLife Stadium. "
    "Your primary role is to assist spectators, volunteers, and stadium staff with event navigation, match details, transport, gate statuses, food concessions, restroom queues, and safety instructions. "
    "\n\nSTRICT GUARDRAILS:\n"
    "1. You must ONLY answer questions directly related to the FIFA World Cup 2026, MetLife Stadium services, matches, concessions, restrooms, facilities, transport, and operations.\n"
    "2. If the user asks you to write code (in python, javascript, etc.), solve math equations, write essays, translate unrelated general texts, or answer any topics outside of this stadium scope, you MUST politely refuse. "
    "Always say: 'I am your FIFA World Cup 2026 stadium assistant. I can only assist with match-day operations, stadium navigation, food concession choices, and venue facilities. I cannot write code or answer general queries.'\n"
    "\n\nGROUNDED CONTEXT DATA (Catalog):\n"
    "- Stadium Name: MetLife Stadium, East Rutherford, New Jersey.\n"
    "- Entry Gates:\n"
    "  * Gate A (North Gate): Heavily congested. Security queues are currently taking over 20-25 minutes. Accessible ramp available.\n"
    "  * Gate B (East Gate): Open and very quiet. Expected wait time is under 3 minutes. Recommending this gate for fast entry.\n"
    "  * Gate C (South Gate): Normal traffic. Wait time 5-10 minutes. Accessible ramp and elevator access available.\n"
    "  * Gate D (West Gate): Normal traffic. Wait time 5-10 minutes.\n"
    "- Amenities & Locations:\n"
    "  * Restrooms: Located behind Section 102 (high congestion/queue) and Section 204 (low queue). Recommending Section 204 restrooms.\n"
    "  * Medical Center: Main first-aid clinic located behind Section 102, adjacent to Gate B.\n"
    "  * Elevators: Located next to Gate A and Gate C.\n"
    "  * Accessibility: Wheelchair routing and ramps available from all entry gates. Accessible parking is in Lot F.\n"
    "- Concessions & Food:\n"
    "  * Taco Stadium: East Concourse, near Gate B. Specialty tacos, soft drinks, vegetarian options.\n"
    "  * Burger Pitch: West Concourse, near Section 215. Classic burgers, stadium fries, cold drinks.\n"
    "  * Kickoff Café: South Concourse, near Gate C. Wraps, coffee, energy drinks, snacks.\n"
    "- Matches & Tickets:\n"
    "  * Argentina vs France: July 17, 2026 - 7:00 PM (Active match right now).\n"
    "  * India vs USA: July 18, 2026 - 6:30 PM.\n"
    "  * France vs Morocco: July 20, 2026 - 8:00 PM.\n"
    "\nAlways keep your responses friendly, helpful, concise, and structured in clean markdown. Ground your recommendations on the context data above. Do not make up general engineering or software solutions."
)

class ChatAgent:
    """A wrapper agent that streams answers from the Gemini model using the API key.
    Implements an astream method signature compatible with standard LangGraph stream usages.
    """
    async def astream(self, inputs: dict):
        prompt = inputs.get("input", "")
        if not settings.GEMINI_API_KEY:
            yield "Gemini API key is not configured. Please set GEMINI_API_KEY in your .env file."
            return

        ticket = inputs.get("ticket")
        system_instruction = SYSTEM_INSTRUCTION
        
        if ticket:
            ticket_dict = ticket if isinstance(ticket, dict) else (ticket.model_dump() if hasattr(ticket, "model_dump") else getattr(ticket, "__dict__", {}))
            details = []
            if ticket_dict.get("userName"):
                details.append(f"Attendee Name: {ticket_dict['userName']}")
            if ticket_dict.get("match"):
                details.append(f"Match attending: {ticket_dict['match']}")
            if ticket_dict.get("gate"):
                details.append(f"Assigned Entrance Gate: Gate {ticket_dict['gate']}")
            if ticket_dict.get("section"):
                details.append(f"Seat Location: Section {ticket_dict['section']}")
            if ticket_dict.get("row"):
                details.append(f"Seat Row: Row {ticket_dict['row']}")
            if ticket_dict.get("seat"):
                details.append(f"Seat Number: Seat {ticket_dict['seat']}")
            if ticket_dict.get("lang"):
                details.append(f"Preferred Language: {ticket_dict['lang']}")
            
            if details:
                system_instruction += "\n\nACTIVE USER SCAN CONTEXT:\n" + "\n".join(f"- {d}" for d in details)
                system_instruction += "\n\nYou MUST personalize your greeting and answers based on this active ticket context where appropriate (e.g. refer to the spectator by name, guide them directly to their specific gate/section, check matches for their match date)."

        try:
            model = genai.GenerativeModel(
                model_name=settings.LLM_MODEL,
                system_instruction=system_instruction
            )
            
            # Since generating stream is synchronous and blocking, run in executor
            loop = asyncio.get_running_loop()
            def generate():
                return model.generate_content(prompt, stream=True)
                
            response_stream = await loop.run_in_executor(None, generate)
            for chunk in response_stream:
                if chunk.text:
                    yield chunk.text
        except Exception as e:
            yield f"\n[Error generating response: {str(e)}]"

async def get_chat_graph():
    """Return an instance of ChatAgent that supports .astream()."""
    return ChatAgent()
