"use client";

import { useEffect, useState, type CSSProperties } from "react";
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
  cerrado?: boolean;
};

// Semana de ejemplo escrita a mano (21–26 de diciembre de 2026).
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

const DIAS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
const MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
const MESES_ABR = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

// ---- Datos de ejemplo para cualquier otro día (siempre los mismos para el mismo día) ----

const NOMBRES = ["Noa B.", "Hugo S.", "Elena R.", "Pau M.", "Marta C.", "Iván G.", "Laia F.", "Álex T.", "Carla D.", "Rubén V."];
const MOTIVOS: { motivo: string; h: number; importe?: number }[] = [
  { motivo: "Luna pequeña, tobillo", h: 1, importe: 90 },
  { motivo: "Rosa con espinas, antebrazo", h: 2, importe: 180 },
  { motivo: "Micropigmentación de cejas", h: 2.5 },
  { motivo: "Cráneo con flores, costillas", h: 3, importe: 350 },
  { motivo: "Piercing en la oreja", h: 1, importe: 40 },
  { motivo: "Retrato de mascota, brazo", h: 3, importe: 300 },
];
const FESTIVOS = ["12-25", "1-1", "1-6", "5-1", "8-15", "10-12", "11-1", "12-6", "12-8"];

function mulberry(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function fmtH(h: number) {
  return `${String(Math.floor(h)).padStart(2, "0")}:${h % 1 ? "30" : "00"}`;
}

function durTxt(h: number) {
  return h === 2.5 ? "2 h 30" : `${h} h`;
}

function addDays(d: Date, n: number) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
}

function lunesDe(d: Date) {
  return addDays(d, -((d.getDay() + 6) % 7));
}

function genDia(date: Date): Dia {
  const nombre = DIAS[(date.getDay() + 6) % 7];
  const fecha = `${date.getDate()} ${MESES_ABR[date.getMonth()]}`;
  const esDomingo = date.getDay() === 0;
  const esFestivo = FESTIVOS.includes(`${date.getMonth() + 1}-${date.getDate()}`);
  if (esDomingo || esFestivo) {
    return { dia: nombre, fecha, citas: [], horas: 0, max: 0, huecos: [], cerrado: true, aviso: esFestivo ? "Festivo: cerrado." : undefined };
  }
  const sabado = date.getDay() === 6;
  const open = 10;
  const close = sabado ? 14 : 20;
  const rnd = mulberry(date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate());
  const r = rnd();
  let n = r < 0.2 ? 0 : r < 0.5 ? 1 : r < 0.8 ? 2 : 3;
  if (sabado) n = Math.min(n, 2);
  const citas: Cita[] = [];
  const ocupado: [number, number][] = [];
  let cursor = open + Math.floor(rnd() * 2);
  for (let i = 0; i < n; i++) {
    const m = MOTIVOS[Math.floor(rnd() * MOTIVOS.length)];
    if (cursor + m.h > close) break;
    const s = rnd();
    citas.push({
      hora: fmtH(cursor),
      cliente: NOMBRES[Math.floor(rnd() * NOMBRES.length)],
      motivo: m.motivo,
      duracion: durTxt(m.h),
      importe: m.importe,
      senal: s < 0.55 ? "pagada" : s < 0.8 ? "pendiente" : "sin",
    });
    ocupado.push([cursor, cursor + m.h]);
    cursor = cursor + m.h + 1 + Math.floor(rnd() * 2);
  }
  const horas = ocupado.reduce((acc, [a, b]) => acc + (b - a), 0);
  const huecos: string[] = [];
  let desde = open;
  for (const [a, b] of ocupado) {
    if (a - desde >= 1) huecos.push(`${fmtH(desde)} – ${fmtH(a)}`);
    desde = b;
  }
  if (close - desde >= 1) huecos.push(`${fmtH(desde)} – ${fmtH(close)}`);
  const aviso =
    horas === 0
      ? "Sin citas: el asistente propondrá este día antes que los demás."
      : horas <= 1.5
        ? "Día flojo: el asistente ofrecerá estos huecos primero."
        : undefined;
  return { dia: nombre, fecha, citas, horas, max: close - open, huecos, aviso };
}

function diaDe(date: Date): Dia {
  if (date.getFullYear() === 2026 && date.getMonth() === 11 && date.getDate() >= 21 && date.getDate() <= 26) {
    return SEMANA[date.getDate() - 21];
  }
  return genDia(date);
}

function etiquetaSemana(lunes: Date) {
  const fin = addDays(lunes, 5);
  if (lunes.getMonth() === fin.getMonth()) {
    return `${lunes.getDate()} – ${fin.getDate()} de ${MESES[lunes.getMonth()].toLowerCase()} de ${fin.getFullYear()}`;
  }
  return `${lunes.getDate()} ${MESES_ABR[lunes.getMonth()]} – ${fin.getDate()} ${MESES_ABR[fin.getMonth()]} ${fin.getFullYear()}`;
}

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

function DiaColumna({ d, titulo, onCobrar }: { d: Dia; titulo: string; onCobrar: (c: Cita) => void }) {
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <h2 className={titulo} style={{ color: "var(--muted)" }}>
          {d.dia} <span className="font-normal opacity-70">{d.fecha}</span>
        </h2>
        {!d.cerrado && (
          <div className="flex items-center gap-2 text-xs" style={{ color: "var(--muted)" }}>
            <span>{d.horas} h de {d.max} h</span>
            <span className="h-1.5 w-16 overflow-hidden rounded-full" style={{ background: "var(--neutralbg)" }}>
              <span className="block h-full rounded-full" style={{ width: `${Math.min(100, (d.horas / d.max) * 100)}%`, background: "var(--accent)" }} />
            </span>
          </div>
        )}
      </div>
      {d.aviso && (
        <p className="mt-2 rounded-lg px-3 py-2 text-xs" style={{ background: "var(--warnbg)", color: "var(--warn)" }}>
          ◔ {d.aviso}
        </p>
      )}
      {d.citas.length === 0 ? (
        <p className="mt-2 rounded-xl p-3 text-sm" style={{ border: "1px dashed var(--line)", color: "var(--muted)" }}>
          {d.cerrado ? "Cerrado" : "Libre"}
        </p>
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
                onClick={() => onCobrar(c)}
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
  );
}

function mezcla(ratio: number, tope: number, base: string) {
  return `color-mix(in srgb, var(--accent) ${Math.round(Math.min(1, ratio) * tope)}%, ${base})`;
}

type Vista = "semana" | "mes" | "año";

export default function Panel() {
  const q = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null;
  const [tema, setTema] = useState<"oscuro" | "claro">("oscuro");
  const [vista, setVista] = useState<Vista>("semana");
  useEffect(() => {
    if (!q) return;
    if (q.get("tema") === "claro") setTema("claro");
    const v = q.get("vista");
    if (v === "mes" || v === "año") setVista(v);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [lunes, setLunes] = useState<Date>(new Date(2026, 11, 21));
  const [mes, setMes] = useState({ y: 2026, m: 11 });
  const [anio, setAnio] = useState(2026);
  const [diaSel, setDiaSel] = useState<Date | null>(null);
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

  // Navegación
  function mover(delta: number) {
    if (vista === "semana") setLunes((l) => addDays(l, delta * 7));
    else if (vista === "mes") {
      setDiaSel(null);
      setMes((x) => {
        const f = new Date(x.y, x.m + delta, 1);
        return { y: f.getFullYear(), m: f.getMonth() };
      });
    } else setAnio((a) => a + delta);
  }

  const semanaDias = Array.from({ length: 6 }, (_, i) => diaDe(addDays(lunes, i)));

  const primero = new Date(mes.y, mes.m, 1);
  const offset = (primero.getDay() + 6) % 7;
  const nDias = new Date(mes.y, mes.m + 1, 0).getDate();
  const celdas: (Date | null)[] = [
    ...Array.from({ length: offset }, () => null),
    ...Array.from({ length: nDias }, (_, i) => new Date(mes.y, mes.m, i + 1)),
  ];
  while (celdas.length % 7 !== 0) celdas.push(null);

  const etiqueta =
    vista === "semana" ? etiquetaSemana(lunes) : vista === "mes" ? `${MESES[mes.m]} ${mes.y}` : `${anio}`;
  const tituloVista = vista === "semana" ? "Tu semana" : vista === "mes" ? "Tu mes" : "Tu año";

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

        <h1 className={`${cinzel.className} mt-6 text-3xl font-bold`}>{tituloVista}</h1>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex gap-1 rounded-full p-1" style={{ background: "var(--neutralbg)" }} role="tablist" aria-label="Vista del calendario">
            {(["semana", "mes", "año"] as Vista[]).map((v) => (
              <button
                key={v}
                role="tab"
                aria-selected={vista === v}
                onClick={() => {
                  setVista(v);
                  setDiaSel(null);
                }}
                className="rounded-full px-4 py-1.5 text-sm font-semibold capitalize"
                style={vista === v ? { background: "var(--accent)", color: "var(--accent-text)" } : { color: "var(--muted)" }}
              >
                {v}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => mover(-1)}
              aria-label="Anterior"
              className="h-9 w-9 rounded-full text-lg"
              style={{ border: "1px solid var(--line)" }}
            >
              ‹
            </button>
            <span className="min-w-[10rem] text-center text-sm font-semibold">{etiqueta}</span>
            <button
              onClick={() => mover(1)}
              aria-label="Siguiente"
              className="h-9 w-9 rounded-full text-lg"
              style={{ border: "1px solid var(--line)" }}
            >
              ›
            </button>
          </div>
        </div>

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
            Cuando pulsas «Entrar yo» (o escribes tu palabra clave en WhatsApp o Instagram), el asistente se calla y contestas tú. Cuando termines, lo vuelves a activar.
          </p>
        </section>

        {vista === "semana" && (
          <section className="mt-8 space-y-6 lg:grid lg:grid-cols-3 lg:items-start lg:gap-4 lg:space-y-0 xl:grid-cols-6">
            {semanaDias.map((d) => (
              <DiaColumna key={d.dia + d.fecha} d={d} titulo={titulo} onCobrar={abrirCobro} />
            ))}
          </section>
        )}

        {vista === "mes" && (
          <section className="mt-8">
            <div className="grid grid-cols-7 gap-1 sm:gap-2">
              {DIAS.map((n) => (
                <p key={n} className={`${titulo} pb-1 text-center`} style={{ color: "var(--muted)" }}>
                  {n.slice(0, 3)}
                </p>
              ))}
              {celdas.map((f, i) => {
                if (!f) return <div key={i} />;
                const d = diaDe(f);
                const sel = diaSel && diaSel.getTime() === f.getTime();
                const ratio = d.max ? d.horas / d.max : 0;
                return (
                  <button
                    key={i}
                    onClick={() => setDiaSel(f)}
                    className="min-h-[3.75rem] rounded-lg p-1.5 text-left sm:min-h-[5.5rem] sm:p-2"
                    style={{
                      background: d.cerrado ? "var(--neutralbg)" : mezcla(ratio, 40, "var(--card)"),
                      border: sel ? "2px solid var(--accent)" : "1px solid var(--line)",
                      opacity: d.cerrado ? 0.6 : 1,
                    }}
                    aria-label={`${d.dia} ${d.fecha}: ${d.cerrado ? "cerrado" : `${d.citas.length} citas`}`}
                  >
                    <span className="text-sm font-bold">{f.getDate()}</span>
                    {d.cerrado ? (
                      <span className="mt-1 block text-[10px] sm:text-xs" style={{ color: "var(--muted)" }}>Cerrado</span>
                    ) : (
                      <>
                        <span className="mt-1 block text-[10px] sm:text-xs" style={{ color: "var(--muted)" }}>
                          {d.citas.length === 0 ? "Libre" : `${d.citas.length} ${d.citas.length === 1 ? "cita" : "citas"}`}
                        </span>
                        <span className="mt-1 hidden h-1 overflow-hidden rounded-full sm:block" style={{ background: "var(--neutralbg)" }}>
                          <span className="block h-full rounded-full" style={{ width: `${Math.min(100, ratio * 100)}%`, background: "var(--accent)" }} />
                        </span>
                      </>
                    )}
                  </button>
                );
              })}
            </div>
            <p className="mt-3 text-xs" style={{ color: "var(--muted)" }}>
              Cuanto más oscuro el día, más cargado va. Los días casi vacíos son los que el asistente ofrece primero.
            </p>
            {diaSel ? (
              <div className="mt-6 max-w-md">
                <DiaColumna d={diaDe(diaSel)} titulo={titulo} onCobrar={abrirCobro} />
                <button
                  onClick={() => {
                    setLunes(lunesDe(diaSel));
                    setVista("semana");
                    setDiaSel(null);
                  }}
                  className="mt-4 rounded-lg px-4 py-2 text-sm font-semibold"
                  style={{ background: "var(--accent)", color: "var(--accent-text)" }}
                >
                  Ver su semana
                </button>
              </div>
            ) : (
              <p className="mt-6 text-sm" style={{ color: "var(--muted)" }}>Pulsa un día para ver sus citas y huecos.</p>
            )}
          </section>
        )}

        {vista === "año" && (
          <section className="mt-8">
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">
              {MESES.map((nombre, m) => {
                const total = new Date(anio, m + 1, 0).getDate();
                const first = new Date(anio, m, 1);
                const off = (first.getDay() + 6) % 7;
                const dias = Array.from({ length: total }, (_, i) => diaDe(new Date(anio, m, i + 1)));
                const citasMes = dias.reduce((acc, d) => acc + d.citas.length, 0);
                return (
                  <button
                    key={nombre}
                    onClick={() => {
                      setMes({ y: anio, m });
                      setDiaSel(null);
                      setVista("mes");
                    }}
                    className="flex flex-col justify-start rounded-xl p-3 text-left"
                    style={{ border: "1px solid var(--line)", background: "var(--card)" }}
                    aria-label={`Abrir ${nombre} ${anio}`}
                  >
                    <p className={`${titulo} flex items-baseline justify-between`} style={{ color: "var(--text)" }}>
                      {nombre}
                      <span className="text-[10px] font-normal normal-case tracking-normal" style={{ color: "var(--muted)" }}>
                        {citasMes} citas
                      </span>
                    </p>
                    <div className="mt-2 grid grid-cols-7 gap-[3px]">
                      {Array.from({ length: off }, (_, i) => <span key={"o" + i} />)}
                      {dias.map((d, i) => (
                        <span
                          key={i}
                          className="aspect-square rounded-[3px]"
                          style={{ background: d.cerrado ? "var(--neutralbg)" : mezcla(d.max ? d.horas / d.max : 0, 85, "var(--neutralbg)") }}
                        />
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>
            <p className="mt-3 text-xs" style={{ color: "var(--muted)" }}>
              Cada cuadrado es un día: cuanto más oscuro, más cargado. Pulsa un mes para abrirlo.
            </p>
          </section>
        )}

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
