import { NextResponse } from "next/server";
import { DULCE_CALAVERA_PROMPT, VEAIA_PROMPT } from "@/lib/personas";

export const runtime = "nodejs";

// La clave se lee SOLO del entorno del servidor (Netlify). Nunca va en el código.
const API_KEY = process.env.ANTHROPIC_API_KEY;
const MODEL = process.env.CHAT_MODEL || "claude-sonnet-5-5";

const PERSONAS: Record<string, string> = {
  "dulce-calavera": DULCE_CALAVERA_PROMPT,
  veaia: VEAIA_PROMPT,
};

const MAX_MESSAGES = 30;
const MAX_CHARS = 1000;
const RATE_LIMIT = 25; // peticiones por IP y hora
const hits = new Map<string, { n: number; reset: number }>();

function limited(ip: string) {
  const now = Date.now();
  const h = hits.get(ip);
  if (!h || h.reset < now) {
    hits.set(ip, { n: 1, reset: now + 3600_000 });
    return false;
  }
  h.n += 1;
  return h.n > RATE_LIMIT;
}

type Msg = { role: "user" | "assistant"; content: string };

export async function POST(req: Request) {
  if (!API_KEY) {
    return NextResponse.json(
      { error: "El asistente aún no está activado." },
      { status: 503 },
    );
  }

  const ip = req.headers.get("x-nf-client-connection-ip") || req.headers.get("x-forwarded-for") || "anon";
  if (limited(ip)) {
    return NextResponse.json({ error: "Demasiadas pruebas seguidas. Inténtalo más tarde." }, { status: 429 });
  }

  let body: { persona?: string; messages?: Msg[] };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Petición no válida." }, { status: 400 });
  }

  const system = body.persona ? PERSONAS[body.persona] : undefined;
  const raw = Array.isArray(body.messages) ? body.messages : [];
  if (!system || raw.length === 0 || raw.length > MAX_MESSAGES) {
    return NextResponse.json({ error: "Petición no válida." }, { status: 400 });
  }
  const messages: Msg[] = raw
    .filter((m) => (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
    .map((m) => ({ role: m.role, content: m.content.slice(0, MAX_CHARS) }));
  if (messages.length === 0 || messages[messages.length - 1].role !== "user") {
    return NextResponse.json({ error: "Petición no válida." }, { status: 400 });
  }

  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": API_KEY,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({ model: MODEL, max_tokens: 1200, system, messages }),
  });

  if (!res.ok) {
    return NextResponse.json({ error: "El asistente no está disponible ahora mismo." }, { status: 502 });
  }
  const data = await res.json();
  if (data.stop_reason === "refusal") {
    return NextResponse.json({ reply: "Eso prefiero pasárselo a Amparo para que lo vea ella personalmente." });
  }
  const reply = (data.content || [])
    .filter((b: { type: string }) => b.type === "text")
    .map((b: { text: string }) => b.text)
    .join("")
    .trim();
  return NextResponse.json({ reply });
}
