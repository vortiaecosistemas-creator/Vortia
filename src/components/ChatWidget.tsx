"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import Chat from "@/components/Chat";

// Botón flotante de chat con el asistente de VeaIA. No se muestra en las páginas de demostración.
export default function ChatWidget() {
  const [abierto, setAbierto] = useState(false);
  const pathname = usePathname();
  if (pathname?.startsWith("/demo")) return null;

  return (
    <>
      {abierto && (
        <div className="fixed bottom-24 right-4 z-50 h-[70vh] w-[calc(100vw-2rem)] max-w-sm overflow-hidden rounded-2xl border border-white/10 shadow-2xl sm:right-6">
          <Chat
            persona="veaia"
            nombre="Asistente de VeaIA"
            subtitulo="Inteligencia artificial · te cuento qué hacemos"
            saludo="Hola, soy el asistente de inteligencia artificial de VeaIA. ¿Qué negocio tienes y qué es lo que más tiempo te quita?"
            className="flex h-full w-full flex-col overflow-hidden bg-[#0e0e1c]"
          />
        </div>
      )}
      <button
        type="button"
        onClick={() => setAbierto(!abierto)}
        aria-label={abierto ? "Cerrar el chat" : "Abrir el chat con el asistente de VeaIA"}
        className="fixed bottom-5 right-4 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-[#7B61FF] text-2xl text-white shadow-xl transition hover:bg-[#6A4FF0] sm:right-6"
      >
        {abierto ? "×" : "💬"}
      </button>
    </>
  );
}
