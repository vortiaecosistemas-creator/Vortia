"use client";

import { useState, type CSSProperties } from "react";
import { Cinzel } from "next/font/google";

// Prototipo privado del panel de Amparo. Todos los datos son de ejemplo y no se guarda nada.
// Estilo tomado de dulcecalaveratattoo.com: ciruela, tono carne y tipografía Cinzel.

const cinzel = Cinzel({ subsets: ["latin"], weight: ["400", "700", "900"] });

type Cita = {
  hora: string;
  cliente: string;
  motivo: string;
  duracion: string;
  importe?: number;
  senal: "pagada" | "pendiente" | "sin";
  nota?: string;
};

type Dia = {
  dia: string;
  fecha: string;
  citas: Cita[];
  horas: number; // horas ocupadas
  max: number; // horas de apertura
  huecos: string[];
  aviso?: string;
};

const SEMANA: Dia[] = [
  {
    dia: "Lunes",
    fecha: "21 dic",
    horas: 4.5,
    max: 10,
    huecos: ["12:30 – 16:00", "18:30 – 20:00"],
    citas: [
      { hora: "10:00", cliente: "Lucía M.", motivo: "Rosa con espinas, antebrazo", duracion: "2 h", importe: 180, senal: "pagada", nota: "Primera vez. Trae diseño de referencia." },
      { hora: "16:00", cliente: "Marcos P.", motivo: "Micropigmentación de cejas", duracion: "2 h 30", senal: "pagada" },
    ],
  },
  {
    dia: "Martes",
    fecha: "22 dic",
    horas: 1,
    max: 10,
    huecos: ["10:00 – 11:00", "12:00 – 20:00"],
    aviso: "Día flojo: el asistente ofrecerá estos huecos primero.",
    citas: [{ hora: "11:00", cliente: "Irene G.", motivo: "Luna pequeña, tobillo", duracion: "1 h", importe: 90, senal: "pendiente" }],
  },
  {
    dia: "Miércoles",
    fecha: "23 dic",
    horas: 0,
    max: 10,
    huecos: ["10:00 – 20:00"],
    aviso: "Sin citas: el asistente propondrá este día antes que los demás.",
    citas: [],
  },
  {
    dia: "Jueves",
    fecha: "24 dic",
    horas: 3,
    max: 10,
    huecos: ["13:00 – 20:00"],
    citas: [{ hora: "10:00", cliente: "Dani R.", motivo: "Cráneo con flores, costillas", duracion: "3 h", importe: 350, senal: "pagada", nota: "Alérgico al látex: avisar." }],
  },
  {
    dia: "Viernes",
    fecha: "25 dic",
    horas: 0,
    max: 10,
    huecos: ["10:00 – 20:00"],
    aviso: "Festivo: puedes bloquearlo para que el asistente no lo ofrezca.",
    citas: [],
  },
  {
    dia: "Sábado",
    fecha: "26 dic",
    horas: 3,
    max: 4,
    huecos: ["13:00 – 14:00"],
    citas: [{ hora: "10:00", cliente: "Sara L.", motivo: "Retrato de mascota, brazo", duracion: "3 h", importe: 300, senal: "sin" }],
  },
];

const PENDIENTES = [
  { cliente: "Carlos T.", resumen: "Quiere tapar un tatuaje antiguo en el hombro. Ha enviado foto.", hace: "hace 12 min" },
  { cliente: "Paula V.", resumen: "Piercing en la oreja. Pregunta si hace falta cita.", hace: "hace 1 h" },
];

const IVA = 0.21;

const TEMAS = {
  oscuro: {
    "--bg": "#0d0a0b",
    "--card": "#17110f",
    "--card2": "#1d1517",
    "--line": "rgba(229,209,208,0.12)",
    "--text": "#e5d1d0",
    "--muted": "#a08e8d",
    "--accent": "#7d3a4a",
    "--accent-text": "#f3e3e2",
    "--ok": "#8fd0a8",
    "--okbg": "rgba(80,160,120,0.16)",
    "--warn": "#e8b87a",
    "--warnbg": "rgba(210,150,70,0.16)",
    "--neutralbg": "rgba(229,209,208,0.08)",
    "--overlay": "rgba(0,0,0,0.72)",
  },
  claro: {
    "--bg": "#f6eeed",
    "--card": "#ffffff",
    "--card2": "#fbf5f4",
    "--line": "rgba(99,34,58,0.16)",
    "--text": "#2a1a1e",
    "--muted": "#7b6468",
    "--accent": "#63223a",
    "--accent-text": "#ffffff",
    "--ok": "#1f6b46",
    "--okbg": "rgba(40,130,85,0.12)",
    "--warn": "#8a5410",
    "--warnbg": "rgba(210,150,70,0.18)",
    "--neutralbg": "rgba(99,34,58,0.07)",
    "--overlay": "rgba(30,10,16,0.55)",
  },
} as const;

function euros(n: number) {
  return n.toLocaleString("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
}

const senalTexto = { pagada: "Señal pagada", pendiente: "Señal pendiente", sin: "Sin señal" } as const;
const senalEstilo = {
  pagada: { background: "var(--okbg)", color: "var(--ok)" },
  pendiente: { background: "var(--warnbg)", color: "var(--warn)" },
  sin: { background: "var(--neutralbg)", color: "var(--muted)" },
} as const;

function Logo() {
  return (
    <p className={`${cinzel.className} text-xl font-bold tracking-[0.3em]`} style={{ color: "var(--text)" }}>
      DULCE <span style={{ color: "var(--accent)" }}>CALAVERA</span>
    </p>
  );
}

export default function Panel() {
  const [tema, setTema] = useState<"oscuro" | "claro">("oscuro");
  const [cobrando, setCobrando] = useState<Cita | null>(null);
  const [importe, setImporte] = useState("");
  const [enviado, setEnviado] = useState(false);
  const [tomadas, setTomadas] = useState<string[]>([]);

  const base = parseFloat(importe.replace(",", ".")) || 0;
  const iva = base * IVA;

  function abrirCobro(c: Cita) {
    setCobrando(c);
    setImporte(c.importe ? String(c.importe) : "");
    setEnviado(false);
  }

  const titulo = `${cinzel.className} text-xs font-bold uppercase tracking-[0.25em]`;

  return (
    <main
      className="min-h-screen px-4 py-6"
      style={{ ...(TEMAS[tema] as CSSProperties), background: "var(--bg)", color: "var(--text)" }}
    >
      <div className="mx-auto max-w-2xl lg:max-w-[1500px]">
        <div className="flex items-center justify-between gap-3">
          <Logo />
          <button
            onClick={() => setTema(tema === "oscuro" ? "claro" : "oscuro")}
            className="rounded-full px-3 py-1.5 text-xs font-semibold"
            style={{ border: "1px solid var(--line)", color: "var(--muted)" }}
            aria-label="Cambiar entre fondo oscuro y claro"
          >
            {tema === "oscuro" ? "☀ Fondo claro" : "☾ Fondo oscuro"}
          </button>
        </div>

        <h1 className={`${cinzel.className} mt-6 text-3xl font-bold`}>Tu semana</h1>
        <p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>
          21 – 26 de diciembre. Todo lo que necesitas ver, sin abrir nada.
        </p>

        <section className="mt-6">
          <h2 className={titulo} style={{ color: "var(--muted)" }}>Te esperan</h2>
          <div className="mt-3 space-y-2 lg:grid lg:grid-cols-2 lg:gap-3 lg:space-y-0">
            {PENDIENTES.map((p) => {
              const hecho = tomadas.includes(p.cliente);
              return (
                <div
                  key={p.cliente}
                  className="flex items-start justify-between gap-3 rounded-xl p-3"
                  style={{ border: "1px solid var(--accent)", background: "var(--card2)" }}
                >
                  <div>
                    <p className="font-semibold">
                      {p.cliente} <span className="text-xs font-normal" style={{ color: "var(--muted)" }}>· {p.hace}</span>
                    </p>
                    <p className="text-sm" style={{ color: "var(--muted)" }}>{p.resumen}</p>
                  </div>
                  <button
                    onClick={() => setTomadas((t) => (hecho ? t : [...t, p.cliente]))}
                    className="shrink-0 rounded-lg px-3 py-2 text-sm font-semibold"
                    style={hecho ? { background: "var(--okbg)", color: "var(--ok)" } : { background: "var(--accent)", color: "var(--accent-text)" }}
                  >
                    {hecho ? "Atendiendo tú" : "Entrar yo"}
                  </button>
                </div>
              );
            })}
          </div>
          <p className="mt-2 text-xs" style={{ color: "var(--muted)" }}>
            Cuando pulsas «Entrar yo» (o escribes tu palabra clave en WhatsApp), el asistente se calla y contestas tú. Cuando termines, lo vuelves a activar.
          </p>
        </section>

        <section className="mt-8 space-y-6 lg:grid lg:grid-cols-3 lg:items-start lg:gap-4 lg:space-y-0 xl:grid-cols-6">
          {SEMANA.map((d) => (
            <div key={d.dia}>
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                <h2 className={titulo} style={{ color: "var(--muted)" }}>
                  {d.dia} <span className="font-normal opacity-70">{d.fecha}</span>
                </h2>
                <div className="flex items-center gap-2 text-xs" style={{ color: "var(--muted)" }}>
                  <span>{d.horas} h de {d.max} h</span>
                  <span className="h-1.5 w-16 overflow-hidden rounded-full" style={{ background: "var(--neutralbg)" }}>
                    <span className="block h-full rounded-full" style={{ width: `${Math.min(100, (d.horas / d.max) * 100)}%`, background: "var(--accent)" }} />
                  </span>
                </div>
              </div>
              {d.aviso && (
                <p className="mt-2 rounded-lg px-3 py-2 text-xs" style={{ background: "var(--warnbg)", color: "var(--warn)" }}>
                  ◔ {d.aviso}
                </p>
              )}
              {d.citas.length === 0 ? (
                <p className="mt-2 rounded-xl p-3 text-sm" style={{ border: "1px dashed var(--line)", color: "var(--muted)" }}>Libre</p>
              ) : (
                <div className="mt-2 space-y-2">
                  {d.citas.map((c) => (
                    <div key={c.hora + c.cliente} className="rounded-xl p-3" style={{ border: "1px solid var(--line)", background: "var(--card)" }}>
                      <div className="flex items-start justify-between gap-3 lg:flex-col-reverse lg:gap-2">
                        <div>
                          <p className="font-semibold">
                            {c.hora} · {c.cliente} <span className="text-xs font-normal" style={{ color: "var(--muted)" }}>({c.duracion})</span>
                          </p>
                          <p className="text-sm" style={{ color: "var(--muted)" }}>
                            {c.motivo}
                            {c.importe ? ` · ${euros(c.importe)}` : ""}
                          </p>
                          {c.nota && <p className="mt-1 text-xs" style={{ color: "var(--warn)" }}>⚠ {c.nota}</p>}
                        </div>
                        <span className="shrink-0 rounded-full px-2 py-1 text-xs" style={senalEstilo[c.senal]}>{senalTexto[c.senal]}</span>
                      </div>
                      <button
                        onClick={() => abrirCobro(c)}
                        className="mt-3 rounded-lg px-4 py-1.5 text-sm font-semibold"
                        style={{ border: "1px solid var(--accent)", color: "var(--text)" }}
                      >
                        Cobrar
                      </button>
                    </div>
                  ))}
                </div>
              )}
              {d.huecos.length > 0 && (
                <p className="mt-2 flex flex-wrap items-center gap-1.5 text-xs" style={{ color: "var(--muted)" }}>
                  Huecos libres:
                  {d.huecos.map((h) => (
                    <span key={h} className="rounded-full px-2 py-1" style={{ border: "1px dashed var(--accent)", color: "var(--text)" }}>{h}</span>
                  ))}
                </p>
              )}
            </div>
          ))}
        </section>

        <p className="mt-8 text-center text-xs" style={{ color: "var(--muted)" }}>
          Prototipo de VeaIA con datos inventados. No se guarda nada ni se envía ningún cobro real.
        </p>
      </div>

      {cobrando && (
        <div className="fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center" style={{ background: "var(--overlay)" }} onClick={() => setCobrando(null)}>
          <div className="w-full max-w-sm rounded-2xl p-5" style={{ background: "var(--card)", border: "1px solid var(--line)" }} onClick={(e) => e.stopPropagation()}>
            <p className={titulo} style={{ color: "var(--muted)" }}>Cobrar a</p>
            <p className={`${cinzel.className} text-xl font-bold`}>{cobrando.cliente}</p>
            {!enviado ? (
              <>
                <label className="mt-4 block text-sm" style={{ color: "var(--muted)" }}>Importe (sin IVA)</label>
                <input
                  inputMode="decimal"
                  autoFocus
                  value={importe}
                  onChange={(e) => setImporte(e.target.value)}
                  placeholder="0"
                  className="mt-1 w-full rounded-lg px-3 py-3 text-2xl font-bold outline-none"
                  style={{ background: "var(--bg)", color: "var(--text)", border: "1px solid var(--line)" }}
                />
                <div className="mt-3 space-y-1 text-sm" style={{ color: "var(--muted)" }}>
                  <div className="flex justify-between"><span>IVA (21 %)</span><span>{euros(iva)}</span></div>
                  <div className="flex justify-between text-base font-bold" style={{ color: "var(--text)" }}><span>Total</span><span>{euros(base + iva)}</span></div>
                </div>
                <button
                  disabled={base <= 0}
                  onClick={() => setEnviado(true)}
                  className="mt-4 w-full rounded-lg py-3 font-bold disabled:opacity-40"
                  style={{ background: "var(--accent)", color: "var(--accent-text)" }}
                >
                  Cobrar y enviar enlace de pago
                </button>
              </>
            ) : (
              <div className="mt-4 text-sm">
                <p style={{ color: "var(--ok)" }}>✓ Apuntado: {euros(base + iva)} (IVA incluido).</p>
                <p className="mt-2" style={{ color: "var(--muted)" }}>
                  En la versión real, el asistente enviaría ahora el enlace de pago por WhatsApp a {cobrando.cliente} y lo dejaría guardado.
                </p>
                <button onClick={() => setCobrando(null)} className="mt-4 w-full rounded-lg py-3 font-semibold" style={{ border: "1px solid var(--line)" }}>
                  Cerrar
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
