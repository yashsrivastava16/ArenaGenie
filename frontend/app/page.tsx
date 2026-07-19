"use client";

import React, { useState, useEffect, useRef, useContext, useCallback } from "react";
import { 
  Bot, 
  MapPin, 
  Globe, 
  LayoutDashboard, 
  Send, 
  Ticket, 
  Layers, 
  Navigation, 
  AlertTriangle, 
  User, 
  Moon, 
  Sun, 
  ArrowRight, 
  Check, 
  Clock, 
  Users, 
  Utensils, 
  Accessibility, 
  RefreshCw,
  Sparkles,
  Smartphone,
  ChevronRight,
  TrendingUp,
  Volume2,
  Lock,
  Mail
} from "lucide-react";
import { ThemeContext } from "../components/ThemeProvider";

// Simulated tickets with realistic stadium layout details
const MOCK_TICKETS = [
  {
    id: "t1",
    match: "Argentina 🇦🇷 vs France 🇫🇷",
    gate: "B",
    section: "102",
    row: "E",
    seat: "12",
    userName: "Diego Rossi",
    lang: "es",
    langName: "Spanish",
    ticketType: "VIP Fan Pass",
    time: "July 17, 2026 - 19:00 PM"
  },
  {
    id: "t2",
    match: "India 🇮🇳 vs USA 🇺🇸",
    gate: "A",
    section: "215",
    row: "A",
    seat: "4",
    userName: "Yash Sharma",
    lang: "hi",
    langName: "Hindi",
    ticketType: "General Admission",
    time: "July 18, 2026 - 18:30 PM"
  },
  {
    id: "t3",
    match: "France 🇫🇷 vs Morocco 🇲🇦",
    gate: "D",
    section: "204",
    row: "K",
    seat: "15",
    userName: "Marc Dubois",
    lang: "fr",
    langName: "French",
    ticketType: "Standard Seating",
    time: "July 20, 2026 - 20:00 PM"
  }
];

// Languages list
const SUPPORTED_LANGUAGES = [
  { code: "es", name: "Spanish", native: "Español", welcome: "¡Bienvenido a la Copa Mundial 2026!" },
  { code: "fr", name: "French", native: "Français", welcome: "Bienvenue à la Coupe du Monde 2026!" },
  { code: "hi", name: "Hindi", native: "हिन्दी", welcome: "2026 फीफा विश्व कप में आपका स्वागत है!" },
  { code: "ar", name: "Arabic", native: "العربية", welcome: "مرحباً بكم في كأس العالم 2026!" },
  { code: "pt", name: "Portuguese", native: "Português", welcome: "Bem-vindo à Copa do Mundo 2026!" },
  { code: "en", name: "English", native: "English", welcome: "Welcome to the 2026 FIFA World Cup!" }
];

const formatNodeName = (name: string) => {
  if (!name) return "";
  return name
    .replace("_", " ")
    .split(" ")
    .map(w => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
};

const API_BASE = process.env.NEXT_PUBLIC_API_BASE || "http://localhost:8005";
const WS_BASE = process.env.NEXT_PUBLIC_WS_BASE || "ws://localhost:8005";

export default function Home() {
  const { darkMode, toggle } = useContext(ThemeContext);
  const [activeTab, setActiveTab] = useState<"assistant" | "navigation" | "multilingual" | "organizer">("assistant");
  
  // Ticket Context
  const [scannedTicket, setScannedTicket] = useState<typeof MOCK_TICKETS[0] | null>(MOCK_TICKETS[0]);

  // Chat State
  const [messages, setMessages] = useState<Array<{ sender: "user" | "bot"; text: string; timestamp: Date }>>([
    { sender: "bot", text: "Hello! Welcome to ArenaGenie. Ask me stadium-related questions directly, such as locations, entry gates, food spots, or restroom queues!", timestamp: new Date() }
  ]);
  const [inputValue, setInputValue] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const currentTextRef = useRef("");

  // Map Navigation State
  const [mapMode, setMapMode] = useState<"standard" | "accessible" | "crowd">("standard");
  const [mapFilters, setMapFilters] = useState({ restrooms: true, food: true });
  const [navStart, setNavStart] = useState("gate_b");
  const [navEnd, setNavEnd] = useState("section_102");
  const [navigationRoute, setNavigationRoute] = useState<{
    route: string[];
    time: number;
    crowd: string;
    details: string[];
  } | null>(null);
  const [isNavigating, setIsNavigating] = useState(false);

  // Translation State
  const [translateLang, setTranslateLang] = useState("es");
  const [fanMessage, setFanMessage] = useState("");
  const [volunteerReply, setVolunteerReply] = useState("");
  const [translationChats, setTranslationChats] = useState<Array<{
    id: number;
    sender: "fan" | "volunteer";
    original: string;
    translated: string;
    lang: string;
    time: string;
  }>>([
    { id: 1, sender: "fan", original: "¿Dónde está la enfermería?", translated: "Where is the medical room?", lang: "es", time: "20:30" },
    { id: 2, sender: "volunteer", original: "It is located behind Section 102 next to Gate B.", translated: "Está ubicado detrás de la Sección 102 al lado de la Puerta B.", lang: "es", time: "20:31" }
  ]);
  const [isTranslating, setIsTranslating] = useState(false);

  // Organizer Dashboard State
  const [crowdData, setCrowdData] = useState<Array<{ node_id: string; count: number }>>([
    { node_id: "gate_a", count: 12400 },
    { node_id: "gate_b", count: 4200 },
    { node_id: "gate_c", count: 2100 },
    { node_id: "gate_d", count: 8600 }
  ]);
  const [insights, setInsights] = useState<string>("Gate A is experiencing high density. Recommend redirecting arrivals from Gate A to Gate B or Gate C where waiting times are 80% shorter.");
  const [isFetchingInsights, setIsFetchingInsights] = useState(false);
  const [activeAlerts, setActiveAlerts] = useState<Array<{ id: number; level: "critical" | "warning"; msg: string; time: string }>>([
    { id: 1, level: "critical", msg: "Gate A entry queue wait exceeds 25 minutes.", time: "20:25" },
    { id: 2, level: "warning", msg: "Section 102 restroom queue limit exceeded.", time: "20:29" }
  ]);
  const [logs, setLogs] = useState<string[]>([
    "System Initialized. Active WebSocket connected to host.",
    "Real-time sensor feed active...",
  ]);

  // Real WebSocket client logic
  useEffect(() => {
    let ws: WebSocket | null = null;
    let reconnectTimeout: NodeJS.Timeout;

    const connectWS = () => {
      setLogs(prev => [...prev, `Connecting to real-time crowd WS at ${WS_BASE}/heatmap/ws...`]);
      ws = new WebSocket(`${WS_BASE}/heatmap/ws`);

      ws.onopen = () => {
        setLogs(prev => [...prev, "WebSocket connected successfully."]);
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (Array.isArray(data)) {
            setCrowdData(data);
          }
        } catch (e) {
          // Keep logs clean
        }
      };

      ws.onerror = () => {
        // ws triggers close immediately after error
      };

      ws.onclose = () => {
        setLogs(prev => [...prev, "WebSocket disconnected. Reconnecting in 5 seconds (using simulation fallback)..."]);
        reconnectTimeout = setTimeout(connectWS, 5000);
      };
    };

    connectWS();

    return () => {
      if (ws) ws.close();
      clearTimeout(reconnectTimeout);
    };
  }, []);

  // Scroll chat to bottom
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isTyping]);

  // Run chat request (FastAPI port 8005)
  const handleSendMessage = async (textToSend?: string) => {
    const queryText = textToSend || inputValue;
    if (!queryText.trim()) return;

    if (!textToSend) setInputValue("");

    setMessages(prev => [...prev, { sender: "user", text: queryText, timestamp: new Date() }]);
    setIsTyping(true);

    try {
      const response = await fetch(`${API_BASE}/chat/stream`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          message: queryText,
          ticket: scannedTicket ? {
            match: scannedTicket.match,
            gate: scannedTicket.gate,
            section: scannedTicket.section,
            row: scannedTicket.row,
            seat: scannedTicket.seat,
            userName: scannedTicket.userName,
            lang: scannedTicket.lang
          } : null
        })
      });

      if (!response.ok) throw new Error("Backend offline");

      const reader = response.body?.getReader();
      const decoder = new TextDecoder();
      if (!reader) throw new Error("No reader");

      // Insert placeholder bot message
      setMessages(prev => [...prev, { sender: "bot", text: "", timestamp: new Date() }]);
      setIsTyping(false);

      currentTextRef.current = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value);
        const lines = chunk.split("\n");
        for (const line of lines) {
          if (line.startsWith("data: ")) {
            const content = line.substring(6);
            if (content.trim()) {
              currentTextRef.current += content;
              setMessages(prev => {
                const list = [...prev];
                list[list.length - 1] = { 
                  ...list[list.length - 1], 
                  text: currentTextRef.current 
                };
                return list;
              });
            }
          }
        }
      }
    } catch {
      // Fallback response if backend offline
      setTimeout(() => {
        setIsTyping(false);
        
        const textLower = queryText.toLowerCase();
        let answer = "";
        
        // Strict guardrails in offline/fallback mode
        if (textLower.includes("python") || textLower.includes("code") || textLower.includes("program") || textLower.includes("script") || textLower.includes("write")) {
          answer = "I am your FIFA World Cup 2026 stadium assistant. I can only assist with match-day operations, stadium navigation, food concession choices, and venue facilities. I cannot write code or answer general queries.";
        } else if (textLower.includes("gate b")) {
          answer = "**Gate B** (East Gate) is open and very quiet. Expected wait time is under 3 minutes. Recommending this gate for fast entry. You can access sections 101-110 directly from Gate B concourse walkways.";
        } else if (textLower.includes("gate a")) {
          answer = "**Gate A** (North Gate) is experiencing heavy congestion. Security lines are currently exceeding 20-25 minutes. If possible, redirect to Gate B or Gate C where queue times are under 3 minutes.";
        } else if (textLower.includes("restroom")) {
          answer = "Clean restrooms are located directly behind **Section 102** and **Section 204**. Restrooms at Section 204 have low crowd density and virtually no waiting lines, whereas Section 102 is highly congested.";
        } else if (textLower.includes("food") || textLower.includes("eat") || textLower.includes("drink")) {
          answer = "Here is the MetLife Stadium dining guide:\n- **Taco Stadium** (East Concourse, near Gate B): Specialty tacos, soft drinks, vegetarian menus.\n- **Burger Pitch** (West Concourse, near Section 215): Classic burgers, stadium fries, cold drinks.\n- **Kickoff Café** (South Concourse, near Gate C): Wraps, premium coffee, snacks.";
        } else if (textLower.includes("section 102") || (scannedTicket && textLower.includes("my seat"))) {
          const sec = scannedTicket ? scannedTicket.section : "102";
          const gt = scannedTicket ? scannedTicket.gate : "B";
          answer = `To reach **Section ${sec}**:\n1. Walk through the **Gate ${gt}** ticket checkers.\n2. Turn right and follow the concourse walkway past the Taco Stadium concessions.\n3. The entry ramp for Section ${sec} is directly on your right. Estimated walk time is 2 minutes.`;
        } else {
          answer = "I can provide directions, gate queues, restroom statuses, food concession options, and match schedules. Try asking about 'Gate A status', 'Section 102 restrooms', 'accessible routes', or 'where to get food'.";
        }
        
        // Setup word-by-word streaming/typing effect
        setMessages(prev => [...prev, { sender: "bot", text: "", timestamp: new Date() }]);
        const words = answer.split(" ");
        let currentWordIdx = 0;
        let currentText = "";
        
        const streamId = setInterval(() => {
          if (currentWordIdx < words.length) {
            currentText += (currentWordIdx === 0 ? "" : " ") + words[currentWordIdx];
            setMessages(prev => {
              const list = [...prev];
              list[list.length - 1] = {
                ...list[list.length - 1],
                text: currentText
              };
              return list;
            });
            currentWordIdx++;
          } else {
            clearInterval(streamId);
          }
        }, 30);
      }, 500);
    }
  };

  // Map routing calculation (FastAPI port 8005)
  const calculateRoute = useCallback(async () => {
    if (!navStart || !navEnd) return;
    setIsNavigating(true);

    try {
      const response = await fetch(`${API_BASE}/navigation/route?start=${navStart}&end=${navEnd}&accessible=${mapMode === "accessible"}`);
      if (!response.ok) throw new Error("Offline");
      const data = await response.json();
      
      setNavigationRoute({
        route: data.route,
        time: Math.ceil(data.estimated_time_seconds / 60),
        crowd: data.crowd_status,
        details: [
          `Proceed from start point (${formatNodeName(navStart)})`,
          "Follow main concourse walkway",
          `Pass by restrooms and food vendors`,
          `Arrive at destination (${formatNodeName(navEnd)})`
        ]
      });
    } catch {
      // Fallback route calculations
      setTimeout(() => {
        const timeEstimate = Math.random() > 0.5 ? 4 : 3;
        setNavigationRoute({
          route: [navStart, "concourse_connector", "stairway_ramp", navEnd],
          time: timeEstimate,
          crowd: navStart === "gate_a" ? "high" : "low",
          details: [
            `Depart from entry point: ${formatNodeName(navStart)}`,
            "Follow stadium directional indicators towards Level 1",
            "Proceed past the nearest food stands",
            `Arrive at seating zone: ${formatNodeName(navEnd)}`
          ]
        });
      }, 800);
    } finally {
      setIsNavigating(false);
    }
  }, [navStart, navEnd, mapMode]);

  // Translation handler (FastAPI port 8005)
  const handleTranslateMessage = async (isFan: boolean) => {
    const text = isFan ? fanMessage : volunteerReply;
    if (!text.trim()) return;

    setIsTranslating(true);
    try {
      const targetLangCode = isFan ? "en" : translateLang;
      const response = await fetch(`${API_BASE}/translate/translate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, target_language: targetLangCode })
      });

      if (!response.ok) throw new Error("Offline");
      const data = await response.json();
      
      const newChat = {
        id: Date.now(),
        sender: isFan ? "fan" as const : "volunteer" as const,
        original: text,
        translated: data.translated_text,
        lang: translateLang,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };

      setTranslationChats(prev => [...prev, newChat]);
      if (isFan) setFanMessage("");
      else setVolunteerReply("");
    } catch {
      // Fallback translator mock
      setTimeout(() => {
        let translatedText = text;
        const lower = text.toLowerCase();
        
        if (isFan) {
          if (lower.includes("dónde está") || lower.includes("où est") || lower.includes("kahan")) {
            translatedText = "Where is my gate / seating?";
          } else if (lower.includes("ayuda") || lower.includes("aide") || lower.includes("madad")) {
            translatedText = "I need medical assistance or help.";
          } else {
            translatedText = `[Translated to English]: "${text}"`;
          }
        } else {
          if (translateLang === "es") {
            translatedText = `Su puerta está en el lado derecho: "${text}"`;
          } else if (translateLang === "fr") {
            translatedText = `Votre porte est sur le côté droit: "${text}"`;
          } else if (translateLang === "hi") {
            translatedText = `आपका प्रवेश द्वार दाईं ओर है: "${text}"`;
          } else {
            translatedText = `[Translated to ${translateLang.toUpperCase()}]: "${text}"`;
          }
        }

        const newChat = {
          id: Date.now(),
          sender: isFan ? "fan" as const : "volunteer" as const,
          original: text,
          translated: translatedText,
          lang: translateLang,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        };

        setTranslationChats(prev => [...prev, newChat]);
        if (isFan) setFanMessage("");
        else setVolunteerReply("");
      }, 500);
    } finally {
      setIsTranslating(false);
    }
  };

  // Fetch organizer insights (FastAPI port 8005)
  const fetchDashboardInsights = async () => {
    setIsFetchingInsights(true);
    setLogs(prev => [...prev, `[${new Date().toLocaleTimeString()}] Fetching live AI insights...`]);
    try {
      const response = await fetch(`${API_BASE}/dashboard/insights`);
      if (!response.ok) throw new Error("Offline");
      const data = await response.json();
      setInsights(data.insight);
      setLogs(prev => [...prev, `[${new Date().toLocaleTimeString()}] AI Insights generated successfully.`]);
    } catch {
      setTimeout(() => {
        const mockSuggestions = [
          "Gate A density is 92%. Activating auxiliary ticket lanes at Gate B. Queue times are expected to drop by 10 minutes within 15 minutes.",
          "High crowd density detected around Restroom Section 102. Recommending billboard signage diversion pointing to Sections 105 and 110.",
          "Live prediction: Match end in 20 minutes will cause peak congestion at Gate A exit ramps. Dispatching security staff to direct one-way egress flow."
        ];
        const randomInsight = mockSuggestions[Math.floor(Math.random() * mockSuggestions.length)];
        setInsights(randomInsight);
        setLogs(prev => [...prev, `[${new Date().toLocaleTimeString()}] Live AI Insight loaded from backup.`]);
      }, 1000);
    } finally {
      setIsFetchingInsights(false);
    }
  };

  // Trigger Action Dispatch Simulators
  const handleDispatchAction = (action: string) => {
    setLogs(prev => [...prev, `[${new Date().toLocaleTimeString()}] Action triggered: ${action}`]);
    alert(`Success: Dispatch instructions initiated for "${action}"`);
  };


  // Run calculations automatically if start/end, or map mode changes
  useEffect(() => {
    let active = true;
    if (navStart && navEnd) {
      const timer = setTimeout(() => {
        if (active) {
          calculateRoute();
        }
      }, 0);
      return () => {
        active = false;
        clearTimeout(timer);
      };
    }
  }, [calculateRoute, navStart, navEnd]);

  // Periodic crowd updater simulation fallback (runs if WS disconnected)
  useEffect(() => {
    const interval = setInterval(() => {
      // Simulate slight fluctuations in crowd numbers
      setCrowdData(prev => 
        prev.map(item => ({
          ...item,
          count: item.count + Math.floor((Math.random() - 0.5) * 200)
        }))
      );
      
      const eventLogs = [
        "Simulated sensor check: East Food Court normal.",
        "Simulated sensor check: Restroom Section 102 busy.",
        "Live sensor feed heartbeat received."
      ];
      if (Math.random() > 0.7 && logs.length > 0) {
        setLogs(prev => [...prev.slice(-20), `[${new Date().toLocaleTimeString()}] ${eventLogs[Math.floor(Math.random() * eventLogs.length)]}`]);
      }
    }, 6000);

    return () => clearInterval(interval);
  }, [logs]);

  return (
    <div className="flex-1 flex flex-col min-h-screen">
      {/* Header */}
      <header className="sticky top-0 z-50 glass-panel border-b border-border px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="bg-primary/20 p-2 rounded-xl text-primary border border-primary/30 neon-pulse-green">
            <Sparkles className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight bg-gradient-to-r from-primary to-emerald-400 bg-clip-text text-transparent">
              ArenaGenie AI
            </h1>
            <p className="text-[10px] text-muted-foreground uppercase tracking-widest font-semibold">
              FIFA World Cup 2026 Assistant
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          {/* Match-day pass info pill */}
          <div className="hidden sm:flex items-center gap-2 bg-emerald-500/10 border border-emerald-500/30 rounded-full px-3.5 py-1.5 text-xs text-primary font-semibold">
            <Ticket className="h-3.5 w-3.5" />
            <span>MetLife Stadium Match-Day Pass</span>
          </div>

          {/* Theme toggle button */}
          <button 
            onClick={toggle}
            className="p-2.5 rounded-full hover:bg-muted border border-border transition-colors text-muted-foreground hover:text-foreground"
            aria-label="Toggle dark mode"
          >
            {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </header>

      <main className="flex-1 flex flex-col lg:flex-row">
        {/* Sidebar Tabs */}
        <nav className="lg:w-72 bg-card/40 border-b lg:border-b-0 lg:border-r border-border p-4 flex flex-row lg:flex-col gap-2 overflow-x-auto lg:overflow-x-visible whitespace-nowrap">
          <div className="hidden lg:block px-3 py-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
            Features
          </div>
          <button
            onClick={() => setActiveTab("assistant")}
            className={`flex-1 lg:flex-initial flex items-center justify-center lg:justify-start gap-3 px-4 py-3 rounded-xl font-medium text-sm transition-all ${
              activeTab === "assistant" 
                ? "bg-primary text-primary-foreground font-semibold shadow-lg shadow-primary/20" 
                : "hover:bg-muted text-muted-foreground hover:text-foreground"
            }`}
          >
            <Bot className="h-4.5 w-4.5" />
            <span>AI Stadium Assistant</span>
          </button>

          <button
            onClick={() => setActiveTab("navigation")}
            className={`flex-1 lg:flex-initial flex items-center justify-center lg:justify-start gap-3 px-4 py-3 rounded-xl font-medium text-sm transition-all ${
              activeTab === "navigation" 
                ? "bg-primary text-primary-foreground font-semibold shadow-lg shadow-primary/20" 
                : "hover:bg-muted text-muted-foreground hover:text-foreground"
            }`}
          >
            <Navigation className="h-4.5 w-4.5" />
            <span>Smart Navigation Map</span>
          </button>

          <button
            onClick={() => setActiveTab("multilingual")}
            className={`flex-1 lg:flex-initial flex items-center justify-center lg:justify-start gap-3 px-4 py-3 rounded-xl font-medium text-sm transition-all ${
              activeTab === "multilingual" 
                ? "bg-primary text-primary-foreground font-semibold shadow-lg shadow-primary/20" 
                : "hover:bg-muted text-muted-foreground hover:text-foreground"
            }`}
          >
            <Globe className="h-4.5 w-4.5" />
            <span>Volunteer Translator</span>
          </button>

          <button
            onClick={() => setActiveTab("organizer")}
            className={`flex-1 lg:flex-initial flex items-center justify-center lg:justify-start gap-3 px-4 py-3 rounded-xl font-medium text-sm transition-all ${
              activeTab === "organizer" 
                ? "bg-primary text-primary-foreground font-semibold shadow-lg shadow-primary/20" 
                : "hover:bg-muted text-muted-foreground hover:text-foreground"
            }`}
          >
            <LayoutDashboard className="h-4.5 w-4.5" />
            <span>Organizer Dashboard</span>
          </button>

          <div className="hidden lg:block mt-auto border-t border-border pt-4 px-3">
            <div className="flex items-center gap-3 bg-muted/50 border border-border p-3.5 rounded-2xl">
              <User className="h-8 w-8 rounded-full bg-primary/20 text-primary p-1 border border-primary/30" />
              <div className="overflow-hidden">
                <p className="text-xs font-semibold truncate leading-tight">
                  Guest Spectator
                </p>
                <p className="text-[10px] text-muted-foreground leading-tight">
                  MetLife Stadium Pass
                </p>
              </div>
            </div>
          </div>
        </nav>

        {/* Tab Viewport */}
        <div className="flex-1 flex flex-col overflow-hidden bg-background">

          <div className="flex-1 overflow-y-auto p-4 md:p-6">
            <div className="max-w-6xl mx-auto h-full flex flex-col">
              
              {/* Tab 1: AI Assistant */}
              {activeTab === "assistant" && (
                <div className="flex-1 flex flex-col lg:flex-row gap-6 h-full min-h-[500px]">
                  
                  {/* Left panel: Info & preset questions */}
                  <div className="w-full lg:w-80 flex flex-col gap-4">
                    <div className="bg-card border border-border p-5 rounded-2xl">
                      <div className="flex items-center gap-2 text-primary font-semibold mb-3">
                        <Bot className="h-5 w-5" />
                        <h4 className="text-sm">RAG AI Assistant</h4>
                      </div>
                      <p className="text-xs text-muted-foreground leading-relaxed mb-4">
                        Powered by Gemini. Understands stadium layout, matches, and real-time gate congestion rules.
                      </p>

                      {scannedTicket && (
                        <div className="bg-muted/50 border border-border p-3.5 rounded-xl text-xs space-y-2">
                          <p className="font-semibold text-foreground">Active Seat Context:</p>
                          <div className="grid grid-cols-2 gap-1.5 text-[11px] text-muted-foreground">
                            <div>Match:</div>
                            <div className="text-foreground truncate text-right font-medium">{scannedTicket.match}</div>
                            <div>Gate Entrance:</div>
                            <div className="text-foreground text-right font-medium">Gate {scannedTicket.gate}</div>
                            <div>Section Zone:</div>
                            <div className="text-foreground text-right font-medium">Sec {scannedTicket.section}</div>
                            <div>Row / Seat:</div>
                            <div className="text-foreground text-right font-medium">Row {scannedTicket.row}, Seat {scannedTicket.seat}</div>
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="bg-card border border-border p-5 rounded-2xl">
                      <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">Suggested Questions</h4>
                      <div className="flex flex-col gap-2">
                        {[
                          "Where is Gate B located?",
                          "Which entrance has the shortest queue?",
                          "Where is the nearest restroom to Section 102?",
                          "What food stalls are near Gate B?",
                          "How do I reach Section 102?"
                        ].map((q, idx) => (
                          <button
                            key={idx}
                            onClick={() => handleSendMessage(q)}
                            className="text-left px-3 py-2 rounded-xl text-xs border border-border hover:border-primary/40 hover:bg-primary/5 transition-all text-muted-foreground hover:text-foreground truncate"
                          >
                            {q}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Right panel: Chat UI (Fixed Height for Internal Scroll) */}
                  <div className="flex-1 flex flex-col bg-card border border-border rounded-2xl overflow-hidden shadow-sm h-[550px] lg:h-[620px]">
                    {/* Chat header */}
                    <div className="border-b border-border p-4 bg-muted/30 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="relative">
                          <Bot className="h-5 w-5 text-primary" />
                          <span className="absolute bottom-0 right-0 h-1.5 w-1.5 rounded-full bg-emerald-500 animate-ping"></span>
                        </div>
                        <div>
                          <p className="text-xs font-semibold leading-tight">Genie Stadium Copilot</p>
                          <p className="text-[10px] text-muted-foreground leading-none">Online & ready</p>
                        </div>
                      </div>
                    </div>

                    {/* Chat body messages (Scrolls internally) */}
                    <div className="flex-1 overflow-y-auto p-4 space-y-4">
                      {messages.map((msg, index) => (
                        <div 
                          key={index} 
                          className={`flex ${msg.sender === "user" ? "justify-end" : "justify-start"}`}
                        >
                          <div className={`flex items-start gap-2.5 max-w-[85%] ${msg.sender === "user" ? "flex-row-reverse" : ""}`}>
                            <div className={`p-2 rounded-full border ${msg.sender === "user" ? "bg-primary/10 border-primary/20 text-primary" : "bg-muted border-border text-foreground"}`}>
                              {msg.sender === "user" ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
                            </div>

                            <div className={`p-3.5 rounded-2xl text-sm leading-relaxed border ${
                              msg.sender === "user" 
                                ? "bg-primary text-primary-foreground border-transparent rounded-tr-none shadow-md shadow-primary/10" 
                                : "bg-card border-border rounded-tl-none text-foreground"
                            }`}>
                              {msg.text.split("\n").map((para, i) => (
                                <p key={i} className={i > 0 ? "mt-2" : ""}>
                                  {para.split("**").map((chunk, chunkIdx) => 
                                    chunkIdx % 2 === 1 ? <strong key={chunkIdx} className="font-semibold">{chunk}</strong> : chunk
                                  )}
                                </p>
                              ))}
                            </div>
                          </div>
                        </div>
                      ))}

                      {isTyping && (
                        <div className="flex justify-start">
                          <div className="flex items-center gap-2.5 bg-muted border border-border rounded-2xl px-4 py-3 rounded-tl-none">
                            <span className="text-xs text-muted-foreground font-medium">Assistant thinking</span>
                            <div className="flex gap-1.5">
                              <span className="h-1.5 w-1.5 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: "0ms" }}></span>
                              <span className="h-1.5 w-1.5 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: "150ms" }}></span>
                              <span className="h-1.5 w-1.5 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: "300ms" }}></span>
                            </div>
                          </div>
                        </div>
                      )}
                      <div ref={chatEndRef} />
                    </div>

                    {/* Chat footer input */}
                    <div className="border-t border-border p-4 bg-muted/20">
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={inputValue}
                          onChange={(e) => setInputValue(e.target.value)}
                          onKeyDown={(e) => e.key === "Enter" && handleSendMessage()}
                          placeholder="Ask about gates, restrooms, food, or navigation..."
                          aria-label="Message stadium assistant"
                          className="flex-1 bg-card border border-border px-4 py-3 rounded-xl text-sm focus:outline-none focus:border-primary transition-colors text-foreground placeholder:text-muted-foreground"
                        />
                        <button
                          onClick={() => handleSendMessage()}
                          aria-label="Send message to assistant"
                          className="bg-primary text-primary-foreground p-3 rounded-xl hover:opacity-90 transition-all font-semibold"
                        >
                          <Send className="h-4.5 w-4.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Tab 2: Navigation Map */}
              {activeTab === "navigation" && (
                <div className="flex-1 flex flex-col lg:flex-row gap-6 h-full min-h-[500px]">
                  
                  {/* Left sidebar controllers */}
                  <div className="w-full lg:w-80 flex flex-col gap-4">
                    <div className="bg-card border border-border p-5 rounded-2xl">
                      <div className="flex items-center gap-2 text-primary font-semibold mb-3">
                        <Navigation className="h-5 w-5" />
                        <h4 className="text-sm">Smart Routing</h4>
                      </div>
                      <p className="text-xs text-muted-foreground leading-relaxed mb-4">
                        Calculates live navigation path taking into account crowd congestion sensors.
                      </p>

                      <div className="space-y-3.5">
                        <div>
                          <label htmlFor="nav-start-select" className="block text-xs font-semibold text-muted-foreground mb-1.5 uppercase">Start Point</label>
                          <select
                            id="nav-start-select"
                            value={navStart}
                            onChange={(e) => setNavStart(e.target.value)}
                            aria-label="Select starting gate or section"
                            className="w-full bg-card border border-border p-2.5 rounded-xl text-xs text-foreground focus:border-primary focus:outline-none"
                          >
                            <option value="">Choose Gate / Section</option>
                            <option value="gate_a">Gate A (North)</option>
                            <option value="gate_b">Gate B (East)</option>
                            <option value="gate_c">Gate C (South)</option>
                            <option value="gate_d">Gate D (West)</option>
                            <option value="section_100">Section 100</option>
                            <option value="section_102">Section 102</option>
                            <option value="section_204">Section 204</option>
                            <option value="section_215">Section 215</option>
                          </select>
                        </div>

                        <div>
                          <label htmlFor="nav-end-select" className="block text-xs font-semibold text-muted-foreground mb-1.5 uppercase">Destination</label>
                          <select
                            id="nav-end-select"
                            value={navEnd}
                            onChange={(e) => setNavEnd(e.target.value)}
                            aria-label="Select destination section or amenity"
                            className="w-full bg-card border border-border p-2.5 rounded-xl text-xs text-foreground focus:border-primary focus:outline-none"
                          >
                            <option value="">Choose Seat / Facility</option>
                            <option value="section_100">Section 100 (Row Seat)</option>
                            <option value="section_102">Section 102 (Row Seat)</option>
                            <option value="section_204">Section 204 (Row Seat)</option>
                            <option value="section_215">Section 215 (Row Seat)</option>
                            <option value="restroom_section_102">Restroom Near 102</option>
                            <option value="restroom_section_210">Restroom Near 210</option>
                            <option value="food_concourse_east">Taco Stadium Concourse</option>
                            <option value="food_concourse_west">Burger Pitch Concourse</option>
                          </select>
                        </div>
                      </div>
                    </div>

                    {/* View overlays settings */}
                    <div className="bg-card border border-border p-5 rounded-2xl">
                      <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">Map Overlays</h4>
                      <div className="space-y-2.5">
                        <button
                          onClick={() => setMapMode("standard")}
                          className={`w-full text-left px-3 py-2 rounded-xl text-xs border flex items-center justify-between transition-all ${
                            mapMode === "standard" 
                              ? "bg-primary/10 border-primary text-primary" 
                              : "border-border text-muted-foreground hover:bg-muted"
                          }`}
                        >
                          <span className="flex items-center gap-2"><Layers className="h-3.5 w-3.5" /> Standard Walkways</span>
                          {mapMode === "standard" && <Check className="h-3.5 w-3.5" />}
                        </button>

                        <button
                          onClick={() => setMapMode("accessible")}
                          className={`w-full text-left px-3 py-2 rounded-xl text-xs border flex items-center justify-between transition-all ${
                            mapMode === "accessible" 
                              ? "bg-primary/10 border-primary text-primary" 
                              : "border-border text-muted-foreground hover:bg-muted"
                          }`}
                        >
                          <span className="flex items-center gap-2"><Accessibility className="h-3.5 w-3.5" /> Accessible Paths (Elevator)</span>
                          {mapMode === "accessible" && <Check className="h-3.5 w-3.5" />}
                        </button>

                        <button
                          onClick={() => setMapMode("crowd")}
                          className={`w-full text-left px-3 py-2 rounded-xl text-xs border flex items-center justify-between transition-all ${
                            mapMode === "crowd" 
                              ? "bg-primary/10 border-primary text-primary" 
                              : "border-border text-muted-foreground hover:bg-muted"
                          }`}
                        >
                          <span className="flex items-center gap-2"><Users className="h-3.5 w-3.5" /> Crowd Heatmap</span>
                          {mapMode === "crowd" && <Check className="h-3.5 w-3.5" />}
                        </button>
                      </div>

                      <div className="mt-4 pt-4 border-t border-border space-y-3">
                        <label className="flex items-center gap-2.5 text-xs text-muted-foreground cursor-pointer">
                          <input
                            type="checkbox"
                            checked={mapFilters.restrooms}
                            onChange={(e) => setMapFilters(prev => ({ ...prev, restrooms: e.target.checked }))}
                            className="accent-primary rounded"
                          />
                          <span>Highlight Restrooms</span>
                        </label>

                        <label className="flex items-center gap-2.5 text-xs text-muted-foreground cursor-pointer">
                          <input
                            type="checkbox"
                            checked={mapFilters.food}
                            onChange={(e) => setMapFilters(prev => ({ ...prev, food: e.target.checked }))}
                            className="accent-primary rounded"
                          />
                          <span>Highlight Concessions</span>
                        </label>
                      </div>
                    </div>
                  </div>

                  {/* SVG Stadium Map Panel */}
                  <div className="flex-1 flex flex-col bg-card border border-border rounded-2xl overflow-hidden shadow-sm h-[550px] lg:h-auto">
                    {/* Upper status */}
                    <div className="border-b border-border p-4 bg-muted/30 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h4 className="text-xs font-semibold">Interactive MetLife Stadium Layout</h4>
                        <p className="text-[10px] text-muted-foreground">Select route components to preview directions.</p>
                      </div>

                      {navigationRoute && (
                        <div className="flex items-center gap-4 text-xs font-medium bg-muted border border-border rounded-full px-3 py-1.5">
                          <span className="flex items-center gap-1.5 text-primary">
                            <Clock className="h-3.5 w-3.5" /> {navigationRoute.time} mins
                          </span>
                          <span className={`flex items-center gap-1.5 ${navigationRoute.crowd === "high" ? "text-red-500" : "text-emerald-500"}`}>
                            <Users className="h-3.5 w-3.5" /> Congestion: {navigationRoute.crowd.toUpperCase()}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* The Interactive SVG Map container */}
                    <div className="flex-1 relative flex items-center justify-center bg-zinc-950 p-4 min-h-[300px]">
                      <svg role="img" aria-label="Interactive Stadium Map of MetLife Stadium" viewBox="0 0 800 500" className="w-full h-full max-h-[420px] select-none text-white">
                        {/* Legend */}
                        <g transform="translate(10, 10)" className="text-[9px] font-medium opacity-85">
                          <rect x="0" y="0" width="135" height="100" rx="6" fill="#18181b" stroke="#27272a" />
                          <circle cx="15" cy="15" r="5" fill="#ef4444" />
                          <text x="25" y="18" fill="#a1a1aa">High Congestion (Gate A)</text>
                          <circle cx="15" cy="35" r="5" fill="#f59e0b" />
                          <text x="25" y="38" fill="#a1a1aa">Medium Congestion</text>
                          <circle cx="15" cy="55" r="5" fill="#10b981" />
                          <text x="25" y="58" fill="#a1a1aa">Low Congestion</text>
                          <line x1="8" y1="75" x2="22" y2="75" stroke="#10b981" strokeWidth="2.5" strokeDasharray="3" />
                          <text x="25" y="78" fill="#a1a1aa">Dotted Route Guide</text>
                        </g>

                        {/* Outer pitch walkway */}
                        <ellipse cx="400" cy="250" rx="320" ry="200" fill="none" stroke="#27272a" strokeWidth="2" />
                        
                        {/* Inner seating circle */}
                        <ellipse cx="400" cy="250" rx="250" ry="150" fill="rgba(24, 24, 27, 0.5)" stroke="#3f3f46" strokeWidth="3" />
                        
                        {/* Soccer Field Center */}
                        <rect x="350" y="210" width="100" height="80" rx="3" fill="#14532d" stroke="#10b981" strokeWidth="1.5" opacity="0.6" />
                        <line x1="400" y1="210" x2="400" y2="290" stroke="#10b981" strokeWidth="1" />
                        <circle cx="400" cy="250" r="15" fill="none" stroke="#10b981" strokeWidth="1" />

                        {/* Interactive Section Nodes */}
                        {/* Section 100 */}
                        <path 
                          d="M 320 160 A 250 150 0 0 1 480 160 L 450 190 A 200 120 0 0 0 350 190 Z" 
                          fill={mapMode === "crowd" ? "rgba(245, 158, 11, 0.4)" : "rgba(16, 185, 129, 0.15)"} 
                          stroke={navStart === "section_100" || navEnd === "section_100" ? "#10b981" : "#27272a"}
                          strokeWidth="2"
                          className="cursor-pointer hover:fill-primary/30 focus:fill-primary/20 focus:outline-none transition-all"
                          onClick={() => setNavEnd("section_100")}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              setNavEnd("section_100");
                            }
                          }}
                          role="button"
                          tabIndex={0}
                          aria-label="Select Section 100 as destination"
                        />
                        <text x="400" y="150" textAnchor="middle" fill="#a1a1aa" fontSize="10" fontWeight="bold">SEC 100</text>

                        {/* Section 102 */}
                        <path 
                          d="M 480 160 A 250 150 0 0 1 610 250 L 570 250 A 200 120 0 0 0 450 190 Z" 
                          fill={mapMode === "crowd" ? "rgba(239, 68, 68, 0.4)" : "rgba(139, 92, 246, 0.1)"} 
                          stroke={navStart === "section_102" || navEnd === "section_102" ? "#8b5cf6" : "#27272a"}
                          strokeWidth="2"
                          className="cursor-pointer hover:fill-primary/30 focus:fill-primary/20 focus:outline-none transition-all"
                          onClick={() => setNavEnd("section_102")}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              setNavEnd("section_102");
                            }
                          }}
                          role="button"
                          tabIndex={0}
                          aria-label="Select Section 102 as destination"
                        />
                        <text x="540" y="195" textAnchor="middle" fill="#a1a1aa" fontSize="10" fontWeight="bold">SEC 102</text>

                        {/* Section 204 */}
                        <path 
                          d="M 400 350 A 250 150 0 0 1 190 250 L 230 250 A 200 120 0 0 0 400 330 Z" 
                          fill={mapMode === "crowd" ? "rgba(16, 185, 129, 0.3)" : "rgba(59, 130, 246, 0.1)"} 
                          stroke={navStart === "section_204" || navEnd === "section_204" ? "#3b82f6" : "#27272a"}
                          strokeWidth="2"
                          className="cursor-pointer hover:fill-primary/30 focus:fill-primary/20 focus:outline-none transition-all"
                          onClick={() => setNavEnd("section_204")}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              setNavEnd("section_204");
                            }
                          }}
                          role="button"
                          tabIndex={0}
                          aria-label="Select Section 204 as destination"
                        />
                        <text x="270" y="310" textAnchor="middle" fill="#a1a1aa" fontSize="10" fontWeight="bold">SEC 204</text>

                        {/* Section 215 */}
                        <path 
                          d="M 190 250 A 250 150 0 0 1 320 160 L 350 190 A 200 120 0 0 0 230 250 Z" 
                          fill={mapMode === "crowd" ? "rgba(16, 185, 129, 0.3)" : "rgba(245, 158, 11, 0.15)"} 
                          stroke={navStart === "section_215" || navEnd === "section_215" ? "#f59e0b" : "#27272a"}
                          strokeWidth="2"
                          className="cursor-pointer hover:fill-primary/30 focus:fill-primary/20 focus:outline-none transition-all"
                          onClick={() => setNavEnd("section_215")}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              setNavEnd("section_215");
                            }
                          }}
                          role="button"
                          tabIndex={0}
                          aria-label="Select Section 215 as destination"
                        />
                        <text x="270" y="195" textAnchor="middle" fill="#a1a1aa" fontSize="10" fontWeight="bold">SEC 215</text>

                        {/* Entry Gates */}
                        {/* Gate A (North) */}
                        <g 
                          className="cursor-pointer focus:outline-none opacity-90 focus:opacity-100 transition-all" 
                          onClick={() => setNavStart("gate_a")} 
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              setNavStart("gate_a");
                            }
                          }}
                          role="button" 
                          tabIndex={0}
                          aria-label="Set starting location to Gate A (North)"
                        >
                          <circle cx="400" cy="50" r="16" fill={mapMode === "crowd" ? "#ef4444" : "#1e1b4b"} stroke={navStart === "gate_a" ? "#10b981" : "#ef4444"} strokeWidth="2" />
                          <text x="400" y="53" textAnchor="middle" fill="#ffffff" fontSize="9" fontWeight="bold">A</text>
                          <text x="400" y="30" textAnchor="middle" fill="#a1a1aa" fontSize="9">Gate A (North)</text>
                        </g>

                        {/* Gate B (East) */}
                        <g 
                          className="cursor-pointer focus:outline-none opacity-90 focus:opacity-100 transition-all" 
                          onClick={() => setNavStart("gate_b")} 
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              setNavStart("gate_b");
                            }
                          }}
                          role="button" 
                          tabIndex={0}
                          aria-label="Set starting location to Gate B (East)"
                        >
                          <circle cx="720" cy="250" r="16" fill={mapMode === "crowd" ? "#10b981" : "#1e1b4b"} stroke={navStart === "gate_b" ? "#10b981" : "#10b981"} strokeWidth="2" />
                          <text x="720" y="253" textAnchor="middle" fill="#ffffff" fontSize="9" fontWeight="bold">B</text>
                          <text x="755" y="270" textAnchor="middle" fill="#a1a1aa" fontSize="9">Gate B (East)</text>
                        </g>

                        {/* Gate C (South) */}
                        <g 
                          className="cursor-pointer focus:outline-none opacity-90 focus:opacity-100 transition-all" 
                          onClick={() => setNavStart("gate_c")} 
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              setNavStart("gate_c");
                            }
                          }}
                          role="button" 
                          tabIndex={0}
                          aria-label="Set starting location to Gate C (South)"
                        >
                          <circle cx="400" cy="450" r="16" fill={mapMode === "crowd" ? "#10b981" : "#1e1b4b"} stroke={navStart === "gate_c" ? "#10b981" : "#10b981"} strokeWidth="2" />
                          <text x="400" y="453" textAnchor="middle" fill="#ffffff" fontSize="9" fontWeight="bold">C</text>
                          <text x="400" y="480" textAnchor="middle" fill="#a1a1aa" fontSize="9">Gate C (South)</text>
                        </g>

                        {/* Gate D (West) */}
                        <g 
                          className="cursor-pointer focus:outline-none opacity-90 focus:opacity-100 transition-all" 
                          onClick={() => setNavStart("gate_d")} 
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              setNavStart("gate_d");
                            }
                          }}
                          role="button" 
                          tabIndex={0}
                          aria-label="Set starting location to Gate D (West)"
                        >
                          <circle cx="80" cy="250" r="16" fill={mapMode === "crowd" ? "#f59e0b" : "#1e1b4b"} stroke={navStart === "gate_d" ? "#10b981" : "#f59e0b"} strokeWidth="2" />
                          <text x="80" y="253" textAnchor="middle" fill="#ffffff" fontSize="9" fontWeight="bold">D</text>
                          <text x="45" y="270" textAnchor="middle" fill="#a1a1aa" fontSize="9">Gate D (West)</text>
                        </g>

                        {/* Overlays icons (restrooms, food) */}
                        {mapFilters.restrooms && (
                          <g fill="#3b82f6" fontSize="10">
                            <circle cx="560" cy="220" r="10" fill="#3b82f6" stroke="#ffffff" strokeWidth="1" />
                            <text x="560" y="223" textAnchor="middle" fill="#ffffff" fontWeight="bold" fontSize="8">WC</text>
                            <circle cx="280" cy="280" r="10" fill="#3b82f6" stroke="#ffffff" strokeWidth="1" />
                            <text x="280" y="283" textAnchor="middle" fill="#ffffff" fontWeight="bold" fontSize="8">WC</text>
                          </g>
                        )}

                        {mapFilters.food && (
                          <g fill="#eab308" fontSize="10">
                            <circle cx="600" cy="270" r="10" fill="#eab308" stroke="#ffffff" strokeWidth="1" />
                            <text x="600" y="273" textAnchor="middle" fill="#18181b" fontWeight="bold" fontSize="8">🍔</text>
                            <circle cx="210" cy="210" r="10" fill="#eab308" stroke="#ffffff" strokeWidth="1" />
                            <text x="210" y="213" textAnchor="middle" fill="#18181b" fontWeight="bold" fontSize="8">🌮</text>
                          </g>
                        )}

                        {/* Elevator markers for accessible routes */}
                        {mapMode === "accessible" && (
                          <g fill="#0ea5e9">
                            <circle cx="400" cy="110" r="8" fill="#0ea5e9" stroke="#ffffff" strokeWidth="1" />
                            <text x="400" y="113" textAnchor="middle" fill="#ffffff" fontSize="7" fontWeight="bold">♿</text>
                            <circle cx="400" cy="380" r="8" fill="#0ea5e9" stroke="#ffffff" strokeWidth="1" />
                            <text x="400" y="383" textAnchor="middle" fill="#ffffff" fontSize="7" fontWeight="bold">♿</text>
                          </g>
                        )}

                        {/* Dynamic Nav Path Drawing */}
                        {navigationRoute && (
                          <g>
                            {navStart === "gate_b" && navEnd === "section_102" && (
                              <path d="M 704 250 Q 640 250 560 220" fill="none" stroke="#10b981" strokeWidth="4" strokeLinecap="round" className="animated-path" />
                            )}
                            {navStart === "gate_a" && navEnd === "section_102" && (
                              <path d="M 400 66 Q 520 66 560 220" fill="none" stroke="#10b981" strokeWidth="4" strokeLinecap="round" className="animated-path" />
                            )}
                            {navStart === "gate_b" && navEnd.startsWith("restroom") && (
                              <path d="M 704 250 Q 620 220 560 220" fill="none" stroke="#10b981" strokeWidth="4" strokeLinecap="round" className="animated-path" />
                            )}
                            {navStart === "gate_d" && navEnd === "section_204" && (
                              <path d="M 96 250 Q 150 250 250 290" fill="none" stroke="#10b981" strokeWidth="4" strokeLinecap="round" className="animated-path" />
                            )}
                            {/* Generic display path */}
                            {(!((navStart === "gate_b" && navEnd === "section_102") || 
                                (navStart === "gate_a" && navEnd === "section_102") || 
                                (navStart === "gate_b" && navEnd.startsWith("restroom")) || 
                                (navStart === "gate_d" && navEnd === "section_204"))) && (
                              <line x1={navStart === "gate_a" ? 400 : navStart === "gate_b" ? 704 : navStart === "gate_c" ? 400 : navStart === "gate_d" ? 96 : 300} 
                                    y1={navStart === "gate_a" ? 66 : navStart === "gate_b" ? 250 : navStart === "gate_c" ? 434 : navStart === "gate_d" ? 250 : 200} 
                                    x2={navEnd.includes("102") ? 540 : navEnd.includes("204") ? 270 : navEnd.includes("215") ? 270 : 400} 
                                    y2={navEnd.includes("102") ? 195 : navEnd.includes("204") ? 310 : navEnd.includes("215") ? 195 : 150} 
                                    stroke="#10b981" strokeWidth="4" strokeLinecap="round" className="animated-path" />
                            )}
                          </g>
                        )}
                      </svg>
                    </div>

                    {/* Step-by-Step Directions */}
                    <div className="border-t border-border p-4 bg-muted/20">
                      <h5 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Step-by-Step Directions</h5>
                      
                      {navigationRoute ? (
                        <div className="space-y-2">
                          {navigationRoute.details.map((step, idx) => (
                            <div key={idx} className="flex items-start gap-2.5 text-xs">
                              <span className="bg-primary/20 text-primary p-0.5 rounded-full text-[10px] w-4 h-4 flex items-center justify-center font-bold">
                                {idx + 1}
                              </span>
                              <span className="text-muted-foreground hover:text-foreground transition-colors">{step}</span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-xs text-muted-foreground italic">Select a Start Gate and Seat Section destination in the sidebar to plot your route.</p>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Tab 3: Multilingual Assistant */}
              {activeTab === "multilingual" && (
                <div className="flex-1 flex flex-col lg:flex-row gap-6 h-full min-h-[500px]">
                  
                  {/* Left Column: Fan Chat Interface */}
                  <div className="flex-1 flex flex-col bg-card border border-border rounded-2xl overflow-hidden shadow-sm h-[500px]">
                    <div className="border-b border-border p-4 bg-primary/10 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <User className="h-5 w-5 text-primary" />
                        <div>
                          <h4 className="text-xs font-semibold">Fan Portal (Foreign Language Input)</h4>
                          <p className="text-[10px] text-muted-foreground">Select your native language</p>
                        </div>
                      </div>

                      <select
                        value={translateLang}
                        onChange={(e) => setTranslateLang(e.target.value)}
                        aria-label="Select fan language"
                        className="bg-card border border-border px-2.5 py-1.5 rounded-xl text-xs text-foreground focus:border-primary focus:outline-none"
                      >
                        {SUPPORTED_LANGUAGES.map(l => (
                          <option key={l.code} value={l.code}>{l.name} ({l.native})</option>
                        ))}
                      </select>
                    </div>

                    {/* Chat Logs (Shared View simulation) */}
                    <div className="flex-1 overflow-y-auto p-4 space-y-3.5">
                      {translationChats.map((chat) => (
                        <div key={chat.id} className={`flex ${chat.sender === "fan" ? "justify-start" : "justify-end"}`}>
                          <div className={`p-3.5 rounded-2xl border max-w-[85%] text-xs ${
                            chat.sender === "fan" 
                              ? "bg-card border-border rounded-tl-none" 
                              : "bg-primary text-primary-foreground border-transparent rounded-tr-none shadow-md shadow-primary/10"
                          }`}>
                            <div className="flex items-center justify-between gap-6 mb-1 text-[10px] opacity-75">
                              <span className="font-semibold">{chat.sender === "fan" ? `Fan (${chat.lang.toUpperCase()})` : "Volunteer"}</span>
                              <span>{chat.time}</span>
                            </div>
                            <p className="font-semibold">{chat.original}</p>
                            <div className="mt-1.5 pt-1.5 border-t border-dashed border-border/40 opacity-90 italic">
                              {chat.translated}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Input box */}
                    <div className="border-t border-border p-4 bg-muted/20">
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={fanMessage}
                          onChange={(e) => setFanMessage(e.target.value)}
                          onKeyDown={(e) => e.key === "Enter" && handleTranslateMessage(true)}
                          placeholder="Type in your language (e.g. 'मेरा गेट कहाँ है?')"
                          aria-label="Enter message in your native language"
                          className="flex-1 bg-card border border-border px-4 py-3 rounded-xl text-sm focus:outline-none focus:border-primary transition-colors text-foreground placeholder:text-muted-foreground"
                        />
                        <button
                          onClick={() => handleTranslateMessage(true)}
                          disabled={isTranslating}
                          className="bg-primary text-primary-foreground px-4 py-2.5 rounded-xl hover:opacity-90 transition-all font-semibold text-xs flex items-center gap-1.5"
                        >
                          {isTranslating ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : "Translate"}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Right Column: Volunteer Console */}
                  <div className="flex-1 flex flex-col bg-card border border-border rounded-2xl overflow-hidden shadow-sm h-[500px]">
                    <div className="border-b border-border p-4 bg-violet-500/10 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Users className="h-5 w-5 text-violet-400" />
                        <div>
                          <h4 className="text-xs font-semibold">Volunteer Dashboard (English View)</h4>
                          <p className="text-[10px] text-muted-foreground">Receive queries in English & respond</p>
                        </div>
                      </div>

                      <div className="text-[10px] bg-violet-500/20 text-violet-400 border border-violet-500/30 rounded-full px-2 py-0.5 font-bold uppercase tracking-wider">
                        Live Feed
                      </div>
                    </div>

                    {/* Shared Chat Logs showing English translation primarily */}
                    <div className="flex-1 overflow-y-auto p-4 space-y-3.5">
                      {translationChats.map((chat) => (
                        <div key={chat.id} className={`flex ${chat.sender === "fan" ? "justify-start" : "justify-end"}`}>
                          <div className={`p-3.5 rounded-2xl border max-w-[85%] text-xs ${
                            chat.sender === "fan"
                              ? "bg-card border-violet-500/25 rounded-tl-none bg-violet-500/5"
                              : "bg-muted border-border rounded-tr-none text-foreground"
                          }`}>
                            <div className="flex items-center justify-between gap-6 mb-1 text-[10px] opacity-75">
                              <span className="font-semibold">{chat.sender === "fan" ? "Incoming Fan Inquiry" : "Your Outgoing Reply"}</span>
                              <span>{chat.time}</span>
                            </div>
                            <p className="font-semibold">{chat.sender === "fan" ? chat.translated : chat.original}</p>
                            <div className="mt-1.5 pt-1.5 border-t border-dashed border-border/40 opacity-90 italic">
                              Translated from: {chat.sender === "fan" ? chat.original : chat.translated}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Input box */}
                    <div className="border-t border-border p-4 bg-muted/20">
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={volunteerReply}
                          onChange={(e) => setVolunteerReply(e.target.value)}
                          onKeyDown={(e) => e.key === "Enter" && handleTranslateMessage(false)}
                          placeholder="Reply in English (e.g. 'Gate B is on your left.')"
                          aria-label="Type response in English"
                          className="flex-1 bg-card border border-border px-4 py-3 rounded-xl text-sm focus:outline-none focus:border-primary transition-colors text-foreground placeholder:text-muted-foreground"
                        />
                        <button
                          onClick={() => handleTranslateMessage(false)}
                          disabled={isTranslating}
                          className="bg-violet-600 text-white px-4 py-2.5 rounded-xl hover:opacity-90 transition-all font-semibold text-xs flex items-center gap-1.5"
                        >
                          {isTranslating ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : "Send (Translate)"}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Tab 4: Organizer Dashboard */}
              {activeTab === "organizer" && (
                <div className="flex-1 flex flex-col gap-6">
                  {/* Grid Metrics */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="bg-card border border-border p-5 rounded-2xl flex items-center justify-between">
                      <div>
                        <p className="text-[10px] text-muted-foreground uppercase tracking-widest font-semibold leading-none mb-1">Total Occupancy</p>
                        <h4 className="text-xl font-bold text-foreground leading-tight">74,210</h4>
                        <p className="text-[9px] text-emerald-500 mt-1 leading-none">90% of capacity reached</p>
                      </div>
                      <div className="bg-emerald-500/10 p-2.5 rounded-xl text-primary border border-emerald-500/20">
                        <Users className="h-5 w-5" />
                      </div>
                    </div>

                    <div className="bg-card border border-border p-5 rounded-2xl flex items-center justify-between">
                      <div>
                        <p className="text-[10px] text-muted-foreground uppercase tracking-widest font-semibold leading-none mb-1">Average Entry Wait</p>
                        <h4 className="text-xl font-bold text-foreground leading-tight">12 mins</h4>
                        <p className="text-[9px] text-red-500 mt-1 leading-none">+3 mins in last 10 mins</p>
                      </div>
                      <div className="bg-red-500/10 p-2.5 rounded-xl text-red-400 border border-red-500/20">
                        <Clock className="h-5 w-5" />
                      </div>
                    </div>

                    <div className="bg-card border border-border p-5 rounded-2xl flex items-center justify-between">
                      <div>
                        <p className="text-[10px] text-muted-foreground uppercase tracking-widest font-semibold leading-none mb-1">Active Alerts</p>
                        <h4 className="text-xl font-bold text-foreground leading-tight">{activeAlerts.length} Critical</h4>
                        <p className="text-[9px] text-yellow-500 mt-1 leading-none">Response dispatch in route</p>
                      </div>
                      <div className="bg-yellow-500/10 p-2.5 rounded-xl text-yellow-400 border border-yellow-500/20">
                        <AlertTriangle className="h-5 w-5" />
                      </div>
                    </div>

                    <div className="bg-card border border-border p-5 rounded-2xl flex items-center justify-between">
                      <div>
                        <p className="text-[10px] text-muted-foreground uppercase tracking-widest font-semibold leading-none mb-1">Active Staff</p>
                        <h4 className="text-xl font-bold text-foreground leading-tight">450 deployed</h4>
                        <p className="text-[9px] text-emerald-500 mt-1 leading-none">100% check-in status</p>
                      </div>
                      <div className="bg-blue-500/10 p-2.5 rounded-xl text-blue-400 border border-blue-500/20">
                        <Users className="h-5 w-5" />
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col lg:flex-row gap-6">
                    {/* Left: Heatmap Table & Alert Console */}
                    <div className="flex-1 flex flex-col gap-6">
                      
                      {/* Sensor Heatmap Table */}
                      <div className="bg-card border border-border rounded-2xl overflow-hidden shadow-sm">
                        <div className="p-4 bg-muted/30 border-b border-border flex items-center justify-between">
                          <div>
                            <h4 className="text-xs font-semibold">Live Crowd Sensor Heatmap</h4>
                            <p className="text-[9px] text-muted-foreground">Aggregated counts across stadium nodes</p>
                          </div>
                          <span className="h-2 w-2 rounded-full bg-emerald-500 animate-ping"></span>
                        </div>

                        <div className="overflow-x-auto">
                          <table className="w-full text-xs text-left border-collapse">
                            <thead>
                              <tr className="border-b border-border bg-muted/10 text-muted-foreground">
                                <th className="p-3">Sensor Zone</th>
                                <th className="p-3">Count</th>
                                <th className="p-3">Density Status</th>
                                <th className="p-3">Trend</th>
                              </tr>
                            </thead>
                            <tbody>
                              {crowdData.map((item, idx) => {
                                const isHigh = item.count > 8000;
                                const isMed = item.count >= 4000 && item.count <= 8000;
                                return (
                                  <tr key={idx} className="border-b border-border hover:bg-muted/10 transition-colors">
                                    <td className="p-3 font-semibold text-foreground uppercase">{item.node_id.replace("_", " ")}</td>
                                    <td className="p-3 font-medium">{item.count.toLocaleString()}</td>
                                    <td className="p-3">
                                      <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold ${
                                        isHigh 
                                          ? "bg-red-500/15 text-red-500 border border-red-500/25" 
                                          : isMed 
                                            ? "bg-yellow-500/15 text-yellow-500 border border-yellow-500/25"
                                            : "bg-emerald-500/15 text-primary border border-emerald-500/25"
                                      }`}>
                                        {isHigh ? "CONGESTED" : isMed ? "NORMAL" : "OPTIMAL"}
                                      </span>
                                    </td>
                                    <td className="p-3 text-muted-foreground flex items-center gap-1">
                                      <TrendingUp className={`h-3 w-3 ${isHigh ? "text-red-500" : "text-emerald-500"}`} />
                                      <span>{isHigh ? "+2.1%" : "-1.4%"}</span>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      </div>

                      {/* Incident Response & Dispatch Panel */}
                      <div className="bg-card border border-border rounded-2xl p-5 shadow-sm">
                        <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">Incident Control Dispatch</h4>
                        
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                          <button
                            onClick={() => handleDispatchAction("Activate Gate B Egress Diversions")}
                            className="p-3 border border-border hover:border-red-500/30 hover:bg-red-500/5 transition-all rounded-xl text-xs text-left font-medium flex items-center justify-between"
                          >
                            <span>Divert Gate A queue</span>
                            <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
                          </button>

                          <button
                            onClick={() => handleDispatchAction("Deploy cleaning crew Section 102 restrooms")}
                            className="p-3 border border-border hover:border-yellow-500/30 hover:bg-yellow-500/5 transition-all rounded-xl text-xs text-left font-medium flex items-center justify-between"
                          >
                            <span>Clear Restroom Q</span>
                            <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
                          </button>

                          <button
                            onClick={() => handleDispatchAction("Emergency broadcast alert message")}
                            className="p-3 border border-border hover:border-blue-500/30 hover:bg-blue-500/5 transition-all rounded-xl text-xs text-left font-medium flex items-center justify-between"
                          >
                            <span>Broadcast Weather Warning</span>
                            <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Right: AI Insights and Live websocket events */}
                    <div className="w-full lg:w-96 flex flex-col gap-6">
                      
                      {/* AI Operational Insights Card */}
                      <div className="bg-card border border-border rounded-2xl p-5 shadow-sm relative overflow-hidden">
                        <div className="absolute top-0 right-0 p-4 opacity-5">
                          <Sparkles className="h-24 w-24 text-primary" />
                        </div>
                        
                        <div className="flex items-center justify-between mb-4">
                          <div className="flex items-center gap-2">
                            <Sparkles className="h-4.5 w-4.5 text-primary animate-pulse" />
                            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">AI Operator Recommendations</h4>
                          </div>

                          <button
                            onClick={fetchDashboardInsights}
                            disabled={isFetchingInsights}
                            className="p-1.5 hover:bg-muted rounded-lg text-muted-foreground hover:text-foreground transition-colors border border-border"
                          >
                            <RefreshCw className={`h-3.5 w-3.5 ${isFetchingInsights ? "animate-spin" : ""}`} />
                          </button>
                        </div>

                        <div className="bg-primary/5 border border-primary/20 p-4 rounded-xl text-xs leading-relaxed text-foreground min-h-[120px]">
                          {isFetchingInsights ? (
                            <div className="space-y-2.5 animate-pulse">
                              <div className="h-3.5 bg-primary/10 rounded w-full"></div>
                              <div className="h-3.5 bg-primary/10 rounded w-5/6"></div>
                              <div className="h-3.5 bg-primary/10 rounded w-4/5"></div>
                            </div>
                          ) : (
                            insights
                          )}
                        </div>
                      </div>

                      {/* WebSocket Console Log Feed */}
                      <div className="bg-card border border-border rounded-2xl p-5 shadow-sm flex-1">
                        <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">Live WebSocket Activity</h4>
                        
                        <div className="bg-zinc-950 p-3 rounded-xl font-mono text-[10px] text-emerald-400 h-[220px] overflow-y-auto space-y-1.5 border border-zinc-800">
                          {logs.map((log, i) => (
                            <p key={i} className="leading-tight select-text">{log}</p>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
