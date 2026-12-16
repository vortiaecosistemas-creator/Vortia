"use client";

import { useEffect, useRef, useState } from "react";

type Msg = { role: "user" | "assistant"; content: string };

const RESUMEN = /\[RESUMEN\]([\s\S]*?)\[\/RESUMEN\]/;

function split(text: string) {
  const m = text.match(RESUMEN);
  return { body: text.replace(RESUMEN, "").trim(), ficha: m ? m[1].trim() : null };
}

export default function Chat({
  persona,
  nombre,
  saludo,
  className,
  subtitulo,
}: {
  persona: string;
  nombre: string;
  saludo: string;
  className?: string;
  subtitulo?: string;
}) {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    end.current?.scrollIntoView({ behavior: "smooth" });
  }, [msgs, busy]);

  async function send() {
    const text = input.trim();
    if (!text || busy) return;
    const next = [...msgs, { role: "user" as const, content: text }];
    setMsgs(next);
    setInput("");
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ persona, messages: next }),
      });
      const data = await res.json();
      if (!res.ok || !data.reply) throw new Error(data.error || "Error");
      setMsgs([...next, { role: "assistant", content: data.reply }]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={className ?? "flex h-[78vh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#0e0e1c] shadow-2xl"}>
      <div className="border-b border-white/10 bg-[#14142a] px-4 py-3">
        <p className="text-sm font-semibold text-white">{nombre}</p>
        <p className="text-xs text-gray-400">{subtitulo ?? "Asistente virtual · responde en valenciano o castellano"}</p>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        <div className="max-w-[85%] rounded-2xl rounded-bl-sm bg-[#1c1c36] px-3 py-2 text-sm text-gray-100">{saludo}</div>
        {msgs.map((m, i) => {
          if (m.role === "user")
            return (
              <div key={i} className="ml-auto max-w-[85%] rounded-2xl rounded-br-sm bg-[#6c63ff] px-3 py-2 text-sm text-white">
                {m.content}
              </div>
            );
          const { body, ficha } = split(m.content);
          return (
            <div key={i} className="space-y-2">
              {body && (
                <div className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-bl-sm bg-[#1c1c36] px-3 py-2 text-sm text-gray-100">
                  {body}
                </div>
              )}
              {ficha && (
                <div className="max-w-[92%] rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2">
                  <p className="mb-1 text-xs font-bold uppercase tracking-wide text-amber-400">Ficha que recibiría Amparo</p>
                  <pre className="whitespace-pre-wrap font-sans text-xs text-amber-100">{ficha}</pre>
                </div>
              )}
            </div>
          );
        })}
        {busy && <div className="text-xs text-gray-500">Escribiendo…</div>}
        {error && <div className="text-xs text-red-400">{error}</div>}
        <div ref={end} />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
        className="flex gap-2 border-t border-white/10 p-3"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          maxLength={1000}
          placeholder="Escribe un mensaje…"
          className="flex-1 rounded-full bg-[#1c1c36] px-4 py-2 text-sm text-white outline-none placeholder:text-gray-500"
        />
        <button
          type="submit"
          disabled={busy || !input.trim()}
          className="rounded-full bg-[#6c63ff] px-4 py-2 text-sm font-semibold text-white disabled:opacity-40"
        >
          Enviar
        </button>
      </form>
    </div>
  );
}
