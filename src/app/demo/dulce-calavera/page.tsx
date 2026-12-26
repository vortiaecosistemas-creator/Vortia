import type { Metadata } from "next";
import Chat from "@/components/Chat";

// Página privada de demostración: no se enlaza desde ningún sitio y no se indexa.
export const metadata: Metadata = {
  title: "Demo del asistente",
  robots: { index: false, follow: false },
};

export default function Page() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#080810] px-4 py-6">
      <div className="text-center">
        <p className="text-xs font-bold uppercase tracking-widest text-amber-400">Demostración privada · VeaIA</p>
        <p className="mt-1 text-sm text-gray-400">Así atendería el asistente a un cliente después de tu saludo automático.</p>
      </div>
      <Chat
        persona="dulce-calavera"
        nombre="Dulce Calavera Tattoo"
        saludo="Hola, soy Maria, la asistente de Dulce Calavera. Cuéntame qué te gustaría hacerte: tatuaje, piercing o micropigmentación."
      />
      <p className="max-w-md text-center text-xs text-gray-500">
        Demostración con datos de ejemplo. Los huecos de agenda no son reales y no se guarda ninguna conversación.
      </p>
    </main>
  );
}
