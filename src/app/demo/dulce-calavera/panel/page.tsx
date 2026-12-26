"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { Cinzel } from "next/font/google";

// Prototipo privado del panel de Amparo. Todos los datos son de ejemplo y no se guarda nada.
// Estilo tomado de dulcecalaveratattoo.com: ciruela, tono carne y tipografía Cinzel.

const cinzel = Cinzel({ subsets: ["latin"], weight: ["400", "700", "900"] });

// ---------- Tipos ----------

type Cita = {
  id: string;
  ini: number; // hora de inicio (10 = 10:00, 10.5 = 10:30)
  dur: number; // horas
  cliente: string;
  motivo: string;
  importe?: number; // precio del trabajo sin IVA
  senal: number; // señal ya pagada (€)
  nota?: string;
  manual?: boolean;
  tel?: string;
  servicio?: string;
  prof?: string;
};

type Bloqueo = { id: string; ini: number; fin: number };

// Cierre de varios días seguidos (vacaciones, viaje...). Fechas en formato AAAA-MM-DD.
type Cierre = { id: string; desde: string; hasta: string; motivo: string; franja: "dia" | "manana" | "tarde" };
type Cierres = { rangos: Cierre[]; semanales: number[] }; // semanales: 0 = domingo ... 6 = sábado

type Base = { abre: number; cierra: number; citas: Cita[]; cerrado?: boolean; aviso?: string };

type Dia = {
  date: Date;
  dia: string;
  fecha: string;
  abre: number;
  cierra: number;
  citas: Cita[];
  bloqueos: Bloqueo[];
  horas: number;
  ratio: number;
  huecos: [number, number][];
  cerrado: boolean; // domingo o festivo
  bloqueadoTodo: boolean;
  aviso?: string;
};

type Vista = "día" | "semana" | "mes" | "año";

// ---------- Constantes y utilidades ----------

const IVA = 0.21;
const DIAS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
const MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
const MESES_ABR = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const FESTIVOS = ["12-25", "1-1", "1-6", "5-1", "8-15", "10-12", "11-1", "12-6", "12-8"];
// Horario real de Amparo: mañana 10-13, descanso 13-16, tarde 16-20. No se da cita que empiece a las 13:00 ni después de las 19:30.
const DESC_INI = 13;
const DESC_FIN = 16;
const ULTIMA_TARDE = 19.5;
const GRANDE_H = 3; // con un tatuaje de 3 h o más ese día, el asistente solo ofrece citas de menos de 3 h
const PROFESIONALES = ["Amparo", "Yubranka"];
const SERVICIOS = ["Tatuaje", "Piercing", "Micropigmentación"];
const HH = 64; // alto de una hora en la rejilla (px)

const NOMBRES = ["Noa B.", "Hugo S.", "Elena R.", "Pau M.", "Marta C.", "Iván G.", "Laia F.", "Álex T.", "Carla D.", "Rubén V."];
const MOTIVOS: { motivo: string; h: number; importe?: number }[] = [
  { motivo: "Luna pequeña, tobillo", h: 1, importe: 90 },
  { motivo: "Rosa con espinas, antebrazo", h: 2, importe: 180 },
  { motivo: "Micropigmentación de cejas", h: 2.5, importe: 150 },
  { motivo: "Cráneo con flores, costillas", h: 3, importe: 350 },
  { motivo: "Piercing en la oreja", h: 1, importe: 40 },
  { motivo: "Retrato de mascota, brazo", h: 3, importe: 300 },
];

// Semana de ejemplo escrita a mano (21–26 de diciembre de 2026).
const SEMANA: Base[] = [
  {
    abre: 10, cierra: 20,
    citas: [
      { id: "s1", ini: 10, dur: 2, cliente: "Lucía M.", motivo: "Rosa con espinas, antebrazo", importe: 180, senal: 30, nota: "Primera vez. Trae diseño de referencia." },
      { id: "s2", ini: 16, dur: 2.5, cliente: "Marcos P.", motivo: "Micropigmentación de cejas", importe: 150, senal: 30 },
    ],
  },
  { abre: 10, cierra: 20, citas: [{ id: "s3", ini: 11, dur: 1, cliente: "Irene G.", motivo: "Luna pequeña, tobillo", importe: 90, senal: 20 }] },
  { abre: 10, cierra: 20, citas: [] },
  {
    abre: 10, cierra: 20,
    citas: [{ id: "s4", ini: 10, dur: 3, cliente: "Dani R.", motivo: "Cráneo con flores, costillas", importe: 350, senal: 50, nota: "Alérgico al látex: avisar." }],
  },
  { abre: 10, cierra: 20, citas: [], aviso: "Festivo: bloquéalo para que el asistente no lo ofrezca." },
  { abre: 10, cierra: 13, citas: [{ id: "s5", ini: 10, dur: 3, cliente: "Sara L.", motivo: "Retrato de mascota, brazo", importe: 300, senal: 50 }] },
];

const PENDIENTES = [
  { cliente: "Carlos T.", resumen: "Quiere tapar un tatuaje antiguo en el hombro. Ha enviado foto.", hace: "hace 12 min" },
  { cliente: "Paula V.", resumen: "Piercing en la oreja. Pregunta si hace falta cita.", hace: "hace 1 h" },
];

const SIN_RESPUESTA = [
  {
    cliente: "Nerea P.",
    resumen: "Le pasaste el presupuesto de una pieza en el antebrazo y no ha vuelto a contestar.",
    hace: "hace 1 día y 6 h",
    faltan: 18,
    mensaje: "Hola Nerea, teníamos la conversación pendiente. ¿Sigues interesada en el tatuaje? Si quieres, miramos otro tamaño u otra fecha 😊",
  },
  {
    cliente: "Joan R.",
    resumen: "Pidió el jueves a las 17:00 pero no dio su nombre ni pagó la señal. El hueco sigue libre.",
    hace: "hace 1 día y 20 h",
    faltan: 4,
    mensaje: "Hola Joan, me quedé con ganas de cerrar tu cita. ¿Te sigue encajando el jueves por la tarde? Si no, buscamos otro día 😊",
  },
];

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

function fmtH(h: number) {
  return `${String(Math.floor(h)).padStart(2, "0")}:${h % 1 ? "30" : "00"}`;
}

function fmtDur(h: number) {
  return h.toLocaleString("es-ES", { maximumFractionDigits: 1 }) + " h";
}

function addDays(d: Date, n: number) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
}

function lunesDe(d: Date) {
  return addDays(d, -((d.getDay() + 6) % 7));
}

function key(d: Date) {
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

function mismoDia(a: Date, b: Date) {
  return key(a) === key(b);
}

function nuevoId() {
  return Math.random().toString(36).slice(2, 9);
}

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

// Intervalos libres de [a,b] tras quitar los ocupados.
function libres(a: number, b: number, ocupado: [number, number][]): [number, number][] {
  const orden = [...ocupado].sort((x, y) => x[0] - y[0]);
  const res: [number, number][] = [];
  let desde = a;
  for (const [i, f] of orden) {
    if (i > desde) res.push([desde, Math.min(i, b)]);
    desde = Math.max(desde, f);
  }
  if (desde < b) res.push([desde, b]);
  return res.filter(([x, y]) => y > x);
}

function genBase(date: Date): Base {
  const abre = 10;
  const cierra = date.getDay() === 6 ? 13 : 20; // el sábado solo de 10 a 13
  const esFestivo = FESTIVOS.includes(`${date.getMonth() + 1}-${date.getDate()}`);
  if (date.getDay() === 0 || date.getDay() === 1 || esFestivo) {
    return { abre, cierra, citas: [], cerrado: true, aviso: esFestivo ? "Festivo: cerrado." : undefined };
  }
  const rnd = mulberry(date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate());
  const r = rnd();
  let n = r < 0.2 ? 0 : r < 0.5 ? 1 : r < 0.8 ? 2 : 3;
  const citas: Cita[] = [];
  let cursor = abre + Math.floor(rnd() * 2);
  for (let i = 0; i < n; i++) {
    const m = MOTIVOS[Math.floor(rnd() * MOTIVOS.length)];
    if (cursor >= DESC_INI && cursor < DESC_FIN) cursor = DESC_FIN;
    if (cursor < DESC_INI && cursor + m.h > DESC_INI + 0.5) cursor = DESC_FIN;
    if (cursor + m.h > cierra) break;
    citas.push({
      id: `g-${key(date)}-${i}`,
      ini: cursor,
      dur: m.h,
      cliente: NOMBRES[Math.floor(rnd() * NOMBRES.length)],
      motivo: m.motivo,
      importe: m.importe,
      senal: [20, 30, 50][Math.floor(rnd() * 3)],
    });
    cursor = cursor + m.h + 1 + Math.floor(rnd() * 2);
  }
  return { abre, cierra, citas };
}

function baseDe(date: Date): Base {
  const dd = Math.round((new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime() - new Date(2026, 11, 29).getTime()) / 86400000);
  if (dd >= 0 && dd <= 4) return SEMANA[dd + 1]; // martes 29 dic - sábado 2 ene (ejemplo escrito a mano)
  return genBase(date);
}

function iso(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function motivoCierre(date: Date, cierres: Cierres, tieneCitas: boolean): string | null {
  // Un cierre nunca esconde citas ya apuntadas: ese día se queda abierto hasta que las muevas.
  if (tieneCitas) return null;
  const f = iso(date);
  const r = cierres.rangos.find((c) => c.franja === "dia" && f >= c.desde && f <= c.hasta);
  if (r) return r.motivo ? `Cerrado: ${r.motivo}.` : "Cerrado por ti.";
  if (cierres.semanales.includes(date.getDay())) return `Cerrado: no abres los ${DIAS[(date.getDay() + 6) % 7].toLowerCase()}.`;
  return null;
}

function resolver(date: Date, extras: Record<string, Cita[]>, bloqueos: Record<string, Bloqueo[]>, cierres: Cierres, ocultas: string[] = []): Dia {
  const baseCitas = baseDe(date).citas.filter((c) => !ocultas.includes(c.id));
  const cierre = motivoCierre(date, cierres, baseCitas.length + (extras[key(date)]?.length ?? 0) > 0);
  const base: Base = cierre ? { ...baseDe(date), citas: [], cerrado: true, aviso: cierre } : { ...baseDe(date), citas: baseCitas };
  const k = key(date);
  const citas = [...base.citas, ...(cierre ? [] : extras[k] ?? [])].sort((a, b) => a.ini - b.ini);
  const bl = [...(bloqueos[k] ?? [])];
  // Franjas bloqueadas por adelantado (mañanas o tardes). Nunca tapan una cita ya apuntada.
  if (!base.cerrado) {
    const citasOc: [number, number][] = citas.map((c): [number, number] => [c.ini, c.ini + c.dur]);
    const f = iso(date);
    for (const c of cierres.rangos) {
      if (c.franja === "dia" || f < c.desde || f > c.hasta) continue;
      const [a, b] = c.franja === "manana" ? [base.abre, DESC_INI] : [DESC_FIN, base.cierra];
      libres(a, b, citasOc).forEach(([x, y], i) => bl.push({ id: `cierre-${c.id}-${i}`, ini: x, fin: y }));
    }
  }
  bl.sort((a, b) => a.ini - b.ini);
  const horas = citas.reduce((acc, c) => acc + c.dur, 0);
  const ocupado: [number, number][] = [...citas.map((c): [number, number] => [c.ini, c.ini + c.dur]), ...bl.map((b): [number, number] => [b.ini, b.fin]), [DESC_INI, DESC_FIN]];
  const libre = libres(base.abre, base.cierra, ocupado);
  const grande = citas.some((c) => c.dur >= GRANDE_H);
  const huecos = libre.filter(([a, b]) => b - a >= 1);
  const bloqueadoTodo = !base.cerrado && citas.length === 0 && libre.length === 0;
  const total = base.cierra - base.abre - (base.cierra > DESC_FIN ? DESC_FIN - DESC_INI : 0);
  const aviso =
    base.aviso ??
    (grande ? `Tatuaje grande (${GRANDE_H} h o más): este día el asistente solo ofrece citas de menos de ${GRANDE_H} h.` : undefined) ??
    (base.cerrado || bloqueadoTodo
      ? undefined
      : horas === 0
        ? "Sin citas: el asistente propondrá este día antes que los demás."
        : horas <= 1.5
          ? "Día flojo: el asistente ofrecerá estos huecos primero."
          : undefined);
  return {
    date,
    dia: DIAS[(date.getDay() + 6) % 7],
    fecha: `${date.getDate()} ${MESES_ABR[date.getMonth()]}`,
    abre: base.abre,
    cierra: base.cierra,
    citas,
    bloqueos: bl,
    horas,
    ratio: total ? Math.min(1, horas / total) : 0,
    huecos,
    cerrado: !!base.cerrado,
    bloqueadoTodo,
    aviso,
  };
}

function etiquetaSemana(lunes: Date) {
  const fin = addDays(lunes, 5);
  if (lunes.getMonth() === fin.getMonth()) {
    return `${lunes.getDate()} – ${fin.getDate()} de ${MESES[lunes.getMonth()].toLowerCase()} de ${fin.getFullYear()}`;
  }
  return `${lunes.getDate()} ${MESES_ABR[lunes.getMonth()]} – ${fin.getDate()} ${MESES_ABR[fin.getMonth()]} ${fin.getFullYear()}`;
}

function mezcla(ratio: number, tope: number, base: string) {
  return `color-mix(in srgb, var(--accent) ${Math.round(Math.min(1, ratio) * tope)}%, ${base})`;
}

const senalEstilo = {
  si: { background: "var(--okbg)", color: "var(--ok)" },
  no: { background: "var(--neutralbg)", color: "var(--muted)" },
} as const;

function Logo() {
  return (
    <p className={`${cinzel.className} text-xl font-bold tracking-[0.3em]`} style={{ color: "var(--text)" }}>
      DULCE <span style={{ color: "var(--accent)" }}>CALAVERA</span>
    </p>
  );
}

function Interruptor({ activo, onChange, etiqueta }: { activo: boolean; onChange: (v: boolean) => void; etiqueta: string }) {
  return (
    <button
      role="switch"
      aria-checked={activo}
      aria-label={etiqueta}
      onClick={() => onChange(!activo)}
      className="relative h-6 w-11 shrink-0 rounded-full transition-colors"
      style={{ background: activo ? "var(--accent)" : "var(--neutralbg)", border: "1px solid var(--line)" }}
    >
      <span
        className="absolute top-0.5 h-5 w-5 rounded-full transition-all"
        style={{ left: activo ? "1.35rem" : "0.1rem", background: activo ? "var(--accent-text)" : "var(--muted)" }}
      />
    </button>
  );
}

function SenalBadge({ c }: { c: Cita }) {
  return (
    <span className="shrink-0 rounded-full px-2 py-1 text-xs" style={c.senal > 0 ? senalEstilo.si : senalEstilo.no}>
      {c.senal > 0 ? `Señal pagada · ${c.senal} €` : "Cita manual"}
    </span>
  );
}

function ChipsHuecos({ d }: { d: Dia }) {
  return (
    <>
      {d.huecos.length > 0 && (
        <p className="mt-2 flex flex-wrap items-center gap-1.5 text-xs" style={{ color: "var(--muted)" }}>
          Huecos libres:
          {d.huecos.map(([a, b]) => (
            <span key={a} className="rounded-full px-2 py-1" style={{ border: "1px dashed var(--accent)", color: "var(--text)" }}>
              {fmtH(a)} – {fmtH(b)}
            </span>
          ))}
        </p>
      )}
      {d.bloqueos.length > 0 && (
        <p className="mt-2 flex flex-wrap items-center gap-1.5 text-xs" style={{ color: "var(--muted)" }}>
          Bloqueado:
          {d.bloqueos.map((b) => (
            <span key={b.id} className="rounded-full px-2 py-1" style={{ background: "var(--neutralbg)", color: "var(--text)" }}>
              {fmtH(b.ini)} – {fmtH(b.fin)}
            </span>
          ))}
        </p>
      )}
    </>
  );
}

function DiaColumna({
  d,
  titulo,
  onCobrar,
  onAbrir,
  onQuitarCita,
}: {
  d: Dia;
  titulo: string;
  onCobrar: (c: Cita) => void;
  onAbrir?: () => void;
  onQuitarCita?: (date: Date, id: string) => void;
}) {
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <h2 className={titulo} style={{ color: "var(--muted)" }}>
          {onAbrir ? (
            <button onClick={onAbrir} className="text-left underline-offset-4 hover:underline" aria-label={`Abrir ${d.dia} ${d.fecha}`}>
              {d.dia} <span className="font-normal opacity-70">{d.fecha}</span>
            </button>
          ) : (
            <>
              {d.dia} <span className="font-normal opacity-70">{d.fecha}</span>
            </>
          )}
        </h2>
        {!d.cerrado && (
          <div className="flex items-center gap-2 text-xs" style={{ color: "var(--muted)" }}>
            <span>{fmtDur(d.horas)} de {d.cierra - d.abre} h</span>
            <span className="h-1.5 w-16 overflow-hidden rounded-full" style={{ background: "var(--neutralbg)" }}>
              <span className="block h-full rounded-full" style={{ width: `${d.ratio * 100}%`, background: "var(--accent)" }} />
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
          {d.cerrado ? "Cerrado" : d.bloqueadoTodo ? "Día bloqueado" : "Libre"}
        </p>
      ) : (
        <div className="mt-2 space-y-2">
          {d.citas.map((c) => (
            <div key={c.id} className="rounded-xl p-3" style={{ border: "1px solid var(--line)", background: "var(--card)" }}>
              <div className="flex items-start justify-between gap-3 lg:flex-col-reverse lg:gap-2">
                <div>
                  <p className="font-semibold">
                    {fmtH(c.ini)} · {c.cliente} <span className="text-xs font-normal" style={{ color: "var(--muted)" }}>({fmtDur(c.dur)})</span>
                  </p>
                  <p className="text-sm" style={{ color: "var(--muted)" }}>
                    {c.motivo}
                    {c.importe ? ` · ${euros(c.importe)}` : ""}
                  </p>
                  {c.nota && <p className="mt-1 text-xs" style={{ color: "var(--warn)" }}>⚠ {c.nota}</p>}
                </div>
                <SenalBadge c={c} />
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  onClick={() => onCobrar(c)}
                  className="rounded-lg px-4 py-1.5 text-sm font-semibold"
                  style={{ border: "1px solid var(--accent)", color: "var(--text)" }}
                >
                  Cobrar
                </button>
                {c.manual && onQuitarCita && (
                  <button
                    onClick={() => onQuitarCita(d.date, c.id)}
                    className="rounded-lg px-3 py-1.5 text-sm"
                    style={{ border: "1px solid var(--line)", color: "var(--muted)" }}
                  >
                    Quitar
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
      <ChipsHuecos d={d} />
    </div>
  );
}

function Rejilla({
  d,
  onSlot,
  onCobrar,
  onQuitarCita,
  onQuitarBloqueo,
  onCambiar,
}: {
  d: Dia;
  onSlot: (t: number) => void;
  onCobrar: (c: Cita) => void;
  onQuitarCita: (date: Date, id: string) => void;
  onQuitarBloqueo: (date: Date, id: string) => void;
  onCambiar: (date: Date, c: Cita) => void;
}) {
  const alto = (d.cierra - d.abre) * HH;
  const horas: number[] = [];
  for (let h = d.abre; h < d.cierra; h++) horas.push(h);
  const medias: number[] = [];
  for (let t = d.abre; t < d.cierra; t += 0.5) if (t < DESC_INI || t >= DESC_FIN) medias.push(t);
  return (
    <div className="relative select-none" style={{ height: alto, border: "1px solid var(--line)", borderRadius: 12, background: "var(--card)" }}>
      {horas.map((h) => (
        <div
          key={h}
          className="absolute left-0 right-0 text-xs"
          style={{ top: (h - d.abre) * HH, height: HH, borderTop: h === d.abre ? "none" : "1px solid var(--line)", color: "var(--muted)" }}
        >
          <span className="absolute left-3 top-1.5 font-semibold">{fmtH(h)}</span>
          <span className="absolute left-0 right-0" style={{ top: HH / 2, borderTop: "1px dotted var(--line)" }} />
        </div>
      ))}
      {d.abre < DESC_INI && d.cierra > DESC_FIN && (
        <div
          className="pointer-events-none absolute left-14 right-1 flex items-center justify-center text-xs"
          style={{ top: (DESC_INI - d.abre) * HH, height: (DESC_FIN - DESC_INI) * HH, color: "var(--muted)", background: "repeating-linear-gradient(45deg, var(--neutralbg), var(--neutralbg) 8px, transparent 8px, transparent 16px)" }}
        >
          Descanso · 13:00 – 16:00
        </div>
      )}
      {medias.map((t) => (
        <button
          key={t}
          onClick={() => onSlot(t)}
          aria-label={`Apuntar o bloquear a las ${fmtH(t)}`}
          className="absolute right-0 rounded-md text-left text-xs opacity-0 transition-opacity hover:opacity-100 focus-visible:opacity-100"
          style={{ left: 56, top: (t - d.abre) * HH, height: HH / 2, background: "var(--neutralbg)", color: "var(--muted)" }}
        >
          <span className="pl-3">+ {fmtH(t)} · apuntar o bloquear</span>
        </button>
      ))}
      {d.bloqueos.map((b) => (
        <div
          key={b.id}
          className="absolute z-10 flex items-center justify-between gap-2 rounded-lg px-3 text-xs"
          style={{
            left: 60,
            right: 4,
            top: (b.ini - d.abre) * HH + 1,
            height: (b.fin - b.ini) * HH - 2,
            border: "1px dashed var(--muted)",
            color: "var(--muted)",
            background: "repeating-linear-gradient(45deg, var(--neutralbg), var(--neutralbg) 8px, transparent 8px, transparent 16px)",
          }}
        >
          <span>Bloqueado {fmtH(b.ini)} – {fmtH(b.fin)}</span>
          {b.id.startsWith("cierre-") ? (
            <span>Desde «Días y fechas cerrados»</span>
          ) : (
            <button onClick={() => onQuitarBloqueo(d.date, b.id)} className="rounded-md px-2 py-1" style={{ border: "1px solid var(--line)", color: "var(--text)" }}>
              Quitar
            </button>
          )}
        </div>
      ))}
      {d.citas.map((c) => (
        <div
          key={c.id}
          className="absolute z-10 overflow-hidden rounded-lg px-3 py-1.5"
          style={{
            left: 60,
            right: 4,
            top: (c.ini - d.abre) * HH + 1,
            height: c.dur * HH - 2,
            background: "var(--card2)",
            border: "1px solid var(--accent)",
            borderLeft: "5px solid var(--accent)",
          }}
        >
          <div className="flex items-start justify-between gap-2">
            <p className="text-sm font-semibold leading-tight">
              {fmtH(c.ini)} – {fmtH(c.ini + c.dur)} · {c.cliente}
            </p>
            <div className="flex shrink-0 flex-wrap items-center justify-end gap-1">
              <span className="hidden sm:inline-flex"><SenalBadge c={c} /></span>
              <button onClick={() => onCambiar(d.date, c)} className="rounded-md px-2 py-1 text-xs" style={{ border: "1px solid var(--line)" }}>
                Cambiar
              </button>
              <button onClick={() => onCobrar(c)} className="rounded-md px-3 py-1 text-xs font-semibold" style={{ border: "1px solid var(--accent)", color: "var(--text)" }}>
                Cobrar
              </button>
              {c.manual && (
                <button onClick={() => onQuitarCita(d.date, c.id)} className="rounded-md px-2 py-1 text-xs" style={{ border: "1px solid var(--line)", color: "var(--muted)" }}>
                  Quitar
                </button>
              )}
            </div>
          </div>
          {c.dur >= 1.5 && (
            <p className="mt-0.5 text-xs" style={{ color: "var(--muted)" }}>
              {c.motivo}
              {c.importe ? ` · ${euros(c.importe)}` : ""}
              {c.servicio ? ` · ${c.servicio}` : ""}
              {c.prof ? ` · ${c.prof}` : ""}
            </p>
          )}
          {c.dur >= 2 && c.nota && <p className="mt-0.5 text-xs" style={{ color: "var(--warn)" }}>⚠ {c.nota}</p>}
        </div>
      ))}
    </div>
  );
}

function RejillaSemana({
  dias,
  onSlot,
  onCobrar,
  onAbrir,
  onQuitarBloqueo,
  onCambiar,
}: {
  dias: Dia[];
  onSlot: (date: Date, t: number) => void;
  onCobrar: (c: Cita) => void;
  onAbrir: (date: Date) => void;
  onQuitarBloqueo: (date: Date, id: string) => void;
  onCambiar: (date: Date, c: Cita) => void;
}) {
  const abiertos = dias.filter((d) => !d.cerrado);
  const abre = Math.min(...(abiertos.length ? abiertos : dias).map((d) => d.abre));
  const cierra = Math.max(...(abiertos.length ? abiertos : dias).map((d) => d.cierra));
  const alto = (cierra - abre) * HH;
  const horas: number[] = [];
  for (let h = abre; h < cierra; h++) horas.push(h);
  const medias: number[] = [];
  for (let t = abre; t < cierra; t += 0.5) medias.push(t);
  const cab = { border: "1px solid var(--line)", background: "var(--card)" } as const;
  return (
    <div className="overflow-x-auto">
      <div style={{ minWidth: 860 }}>
        <div className="grid" style={{ gridTemplateColumns: "48px repeat(6, minmax(0, 1fr))", gap: 4 }}>
          <div />
          {dias.map((d) => (
            <button
              key={key(d.date)}
              onClick={() => onAbrir(d.date)}
              className="rounded-lg px-2 py-2 text-center"
              style={cab}
              aria-label={`Abrir el día ${d.dia} ${d.fecha}`}
            >
              <span className="block text-[11px] font-semibold uppercase tracking-widest" style={{ color: "var(--muted)" }}>{d.dia}</span>
              <span className="block text-sm font-bold">{d.fecha}</span>
            </button>
          ))}
        </div>
        <div className="mt-1 grid" style={{ gridTemplateColumns: "48px repeat(6, minmax(0, 1fr))", gap: 4 }}>
          <div className="relative" style={{ height: alto }}>
            {horas.map((h) => (
              <span key={h} className="absolute left-0 text-xs font-semibold" style={{ top: (h - abre) * HH + 4, color: "var(--muted)" }}>
                {fmtH(h)}
              </span>
            ))}
          </div>
          {dias.map((d) => (
            <div
              key={key(d.date)}
              className="relative select-none overflow-hidden"
              style={{ height: alto, border: "1px solid var(--line)", borderRadius: 10, background: "var(--card)" }}
            >
              {horas.map((h) => (
                <div
                  key={h}
                  className="absolute left-0 right-0"
                  style={{ top: (h - abre) * HH, height: HH, borderTop: h === abre ? "none" : "1px solid var(--line)" }}
                >
                  <span className="absolute left-0 right-0" style={{ top: HH / 2, borderTop: "1px dotted var(--line)" }} />
                </div>
              ))}
              {d.cerrado ? (
                <div
                  className="absolute inset-0 flex items-center justify-center text-xs"
                  style={{ color: "var(--muted)", background: "repeating-linear-gradient(45deg, var(--neutralbg), var(--neutralbg) 8px, transparent 8px, transparent 16px)" }}
                >
                  Cerrado
                </div>
              ) : (
                <>
                  {d.cierra < cierra && (
                    <div
                      className="pointer-events-none absolute left-0 right-0 flex items-center justify-center text-[11px]"
                      style={{ top: (d.cierra - abre) * HH, height: (cierra - d.cierra) * HH, color: "var(--muted)", background: "repeating-linear-gradient(45deg, var(--neutralbg), var(--neutralbg) 8px, transparent 8px, transparent 16px)" }}
                    >
                      Cerrado
                    </div>
                  )}
                  {d.abre < DESC_INI && d.cierra > DESC_FIN && (
                    <div
                      className="pointer-events-none absolute left-0 right-0 flex items-center justify-center text-[11px]"
                      style={{ top: (DESC_INI - abre) * HH, height: (DESC_FIN - DESC_INI) * HH, color: "var(--muted)", background: "repeating-linear-gradient(45deg, var(--neutralbg), var(--neutralbg) 8px, transparent 8px, transparent 16px)" }}
                    >
                      Descanso
                    </div>
                  )}
                  {medias
                    .filter((t) => t >= d.abre && t < d.cierra && (t < DESC_INI || t >= DESC_FIN))
                    .map((t) => (
                      <button
                        key={t}
                        onClick={() => onSlot(d.date, t)}
                        aria-label={`Apuntar o bloquear el ${d.dia} a las ${fmtH(t)}`}
                        className="absolute left-0 right-0 text-[10px] opacity-0 transition-opacity hover:opacity-100 focus-visible:opacity-100"
                        style={{ top: (t - abre) * HH, height: HH / 2, background: "var(--neutralbg)", color: "var(--muted)" }}
                      >
                        + {fmtH(t)}
                      </button>
                    ))}
                  {d.bloqueos.map((b) => (
                    <div
                      key={b.id}
                      className="absolute z-10 flex flex-col justify-center rounded-md px-1.5 text-[11px]"
                      style={{
                        left: 3,
                        right: 3,
                        top: (b.ini - abre) * HH + 1,
                        height: (b.fin - b.ini) * HH - 2,
                        border: "1px dashed var(--muted)",
                        color: "var(--muted)",
                        background: "repeating-linear-gradient(45deg, var(--neutralbg), var(--neutralbg) 8px, transparent 8px, transparent 16px)",
                      }}
                    >
                      <span>Bloqueado</span>
                      <span>{fmtH(b.ini)}–{fmtH(b.fin)}</span>
                      {!b.id.startsWith("cierre-") && (
                        <button onClick={() => onQuitarBloqueo(d.date, b.id)} className="mt-0.5 self-start rounded px-1.5 py-0.5" style={{ border: "1px solid var(--line)", color: "var(--text)" }}>
                          Quitar
                        </button>
                      )}
                    </div>
                  ))}
                  {d.citas.map((c) => (
                    <div
                      key={c.id}
                      className="absolute z-10 overflow-hidden rounded-md px-1.5 py-1"
                      style={{
                        left: 3,
                        right: 3,
                        top: (c.ini - abre) * HH + 1,
                        height: c.dur * HH - 2,
                        background: "var(--card2)",
                        border: "1px solid var(--accent)",
                        borderLeft: "4px solid var(--accent)",
                      }}
                    >
                      <p className="text-[11px] font-semibold leading-tight">{fmtH(c.ini)} – {fmtH(c.ini + c.dur)}</p>
                      <div className="flex items-center justify-between gap-1">
                        <p className="truncate text-xs font-semibold leading-tight">{c.cliente}</p>
                        {c.dur < 1.5 && (
                          <button onClick={() => onCobrar(c)} className="shrink-0 rounded px-2 py-0.5 text-[11px] font-semibold" style={{ border: "1px solid var(--accent)", color: "var(--text)" }}>
                            Cobrar
                          </button>
                        )}
                      </div>
                      {c.dur >= 1.5 && (
                        <p className="mt-0.5 text-[11px] leading-tight" style={{ color: "var(--muted)" }}>
                          {c.motivo}
                        </p>
                      )}
                      <p className="mt-0.5 text-[10px]" style={{ color: c.senal > 0 ? "var(--ok)" : "var(--muted)" }}>
                        {c.senal > 0 ? `Señal pagada · ${c.senal} €` : "Cita manual"}
                      </p>
                      {c.dur >= 1.5 && (
                        <div className="mt-1 flex flex-wrap gap-1">
                          <button onClick={() => onCobrar(c)} className="rounded px-2 py-0.5 text-[11px] font-semibold" style={{ border: "1px solid var(--accent)", color: "var(--text)" }}>
                            Cobrar
                          </button>
                          <button onClick={() => onCambiar(d.date, c)} className="rounded px-2 py-0.5 text-[11px]" style={{ border: "1px solid var(--line)" }}>
                            Cambiar
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function Panel() {
  const [tema, setTema] = useState<"oscuro" | "claro">("oscuro");
  const [vista, setVista] = useState<Vista>("semana");
  const [ancla, setAncla] = useState<Date>(new Date(2026, 11, 28));
  const [diaSel, setDiaSel] = useState<Date | null>(null);
  const [extras, setExtras] = useState<Record<string, Cita[]>>({});
  const [bloqueos, setBloqueos] = useState<Record<string, Bloqueo[]>>({});
  const [cobrando, setCobrando] = useState<Cita | null>(null);
  const [importe, setImporte] = useState("");
  const [enviado, setEnviado] = useState(false);
  const [tomadas, setTomadas] = useState<string[]>([]);
  // estado de cada recordatorio: programado (se envía solo a las 48 h), enviado o dejado
  const [recEstado, setRecEstado] = useState<Record<string, "prog" | "enviado">>({});
  const [progManual, setProgManual] = useState<string[]>([]);
  const [descartados, setDescartados] = useState<string[]>([]);
  const [reservasAuto, setReservasAuto] = useState(true);
  const [recordatorioAuto, setRecordatorioAuto] = useState(true);
  // Ventana para apuntar una cita manual o bloquear horas
  const [slot, setSlot] = useState<{ date: Date; ini: number } | null>(null);
  const [pestana, setPestana] = useState<"cita" | "bloqueo">("cita");
  const [fIni, setFIni] = useState(10);
  const [fFin, setFFin] = useState(11);
  const [fCliente, setFCliente] = useState("");
  const [fMotivo, setFMotivo] = useState("");
  const [fSenal, setFSenal] = useState("");
  const [error, setError] = useState("");
  // Contactos que el asistente nunca atiende (familia, amigos...). Datos inventados de demostración.
  const [excluidos, setExcluidos] = useState<{ nombre: string; tel: string }[]>([
    { nombre: "Familia (ejemplo)", tel: "+34 600 000 001" },
    { nombre: "Amiga (ejemplo)", tel: "+34 600 000 002" },
  ]);
  const [exNombre, setExNombre] = useState("");
  const [exTel, setExTel] = useState("");
  const [exError, setExError] = useState("");

  // Días y fechas en los que no abre (vacaciones, días fijos de descanso...). Solo demostración.
  const [cierres, setCierres] = useState<Cierres>({ rangos: [], semanales: [] });
  const [ciFranja, setCiFranja] = useState<"dia" | "manana" | "tarde">("dia");
  const [ocultas, setOcultas] = useState<string[]>([]);
  const [clientes, setClientes] = useState<{ nombre: string; tel: string }[]>([
    { nombre: "Lucía M.", tel: "+34 600 000 011" },
    { nombre: "Dani R.", tel: "+34 600 000 012" },
    { nombre: "Sara L.", tel: "+34 600 000 013" },
  ]);
  const [fTel, setFTel] = useState("");
  const [fServicio, setFServicio] = useState(SERVICIOS[0]);
  const [fProf, setFProf] = useState(PROFESIONALES[0]);
  const [cambiando, setCambiando] = useState<{ date: Date; cita: Cita } | null>(null);
  const [mFecha, setMFecha] = useState("");
  const [mIni, setMIni] = useState(10);
  const [mError, setMError] = useState("");
  const [ciDesde, setCiDesde] = useState("");
  const [ciHasta, setCiHasta] = useState("");
  const [ciMotivo, setCiMotivo] = useState("");
  const [ciError, setCiError] = useState("");

  function anadirCierre() {
    if (!ciDesde) return setCiError("Elige el primer día.");
    const hasta = ciHasta || ciDesde;
    if (hasta < ciDesde) return setCiError("El último día no puede ser anterior al primero.");
    // Los días que ya tienen citas se quedan abiertos: hay que avisar a esos clientes primero.
    const abiertos: string[] = [];
    for (let d = new Date(ciDesde + "T00:00:00"); iso(d) <= hasta; d = addDays(d, 1)) {
      if (ciFranja === "dia" && resolver(d, extras, bloqueos, { rangos: [], semanales: [] }, ocultas).citas.length > 0) abiertos.push(`${d.getDate()} ${MESES_ABR[d.getMonth()]}`);
    }
    setCierres((c) => ({ ...c, rangos: [...c.rangos, { id: nuevoId(), desde: ciDesde, hasta, motivo: ciMotivo.trim(), franja: ciFranja }].sort((a, b) => a.desde.localeCompare(b.desde)) }));
    setCiDesde("");
    setCiHasta("");
    setCiMotivo("");
    setCiFranja("dia");
    setCiError(abiertos.length ? `Ojo: ${abiertos.join(", ")} ${abiertos.length === 1 ? "ya tiene citas y sigue abierto" : "ya tienen citas y siguen abiertos"}. Muévelas o cancélalas y quedará cerrado.` : "");
  }

  function alternarSemanal(dow: number) {
    setCiError("");
    setCierres((c) => ({ ...c, semanales: c.semanales.includes(dow) ? c.semanales.filter((x) => x !== dow) : [...c.semanales, dow] }));
  }

  function fechaLarga(f: string) {
    const [y, m, d] = f.split("-").map(Number);
    return `${d} ${MESES_ABR[m - 1]} ${y}`;
  }

  function anadirExcluido() {
    const digitos = exTel.replace(/\D/g, "");
    if (!exNombre.trim()) return setExError("Pon un nombre para reconocerlo.");
    if (digitos.length < 9) return setExError("El teléfono parece incompleto.");
    if (excluidos.some((e) => e.tel.replace(/\D/g, "") === digitos)) return setExError("Ese número ya está en la lista.");
    setExcluidos((l) => [...l, { nombre: exNombre.trim(), tel: exTel.trim() }]);
    setExNombre("");
    setExTel("");
    setExError("");
  }

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    if (q.get("tema") === "claro") setTema("claro");
    const v = q.get("vista");
    if (v === "día" || v === "dia") setVista("día");
    else if (v === "mes" || v === "año") setVista(v);
    const f = q.get("fecha");
    if (f && /^\d{4}-\d{2}-\d{2}$/.test(f)) {
      const [y, m, d] = f.split("-").map(Number);
      setAncla(new Date(y, m - 1, d));
    }
  }, []);

  const titulo = `${cinzel.className} text-xs font-bold uppercase tracking-[0.25em]`;
  const res = (date: Date) => resolver(date, extras, bloqueos, cierres, ocultas);

  // ----- Cobrar -----
  const base = parseFloat(importe.replace(",", ".")) || 0;
  const iva = base * IVA;
  const total = base + iva;
  const senalPagada = cobrando?.senal ?? 0;
  const falta = Math.max(0, total - senalPagada);

  function abrirCobro(c: Cita) {
    setCobrando(c);
    setImporte(c.importe ? String(c.importe) : "");
    setEnviado(false);
  }

  // ----- Citas manuales y bloqueos -----
  function abrirSlot(date: Date, ini: number) {
    const d = res(date);
    setSlot({ date, ini });
    setPestana("cita");
    setFIni(ini);
    setFFin(Math.min(ini + 1, d.cierra));
    setFCliente("");
    setFMotivo("");
    setFSenal("");
    setFTel("");
    setFServicio(SERVICIOS[0]);
    setFProf(PROFESIONALES[0]);
    setError("");
  }

  function guardarSlot() {
    if (!slot) return;
    const d = res(slot.date);
    if (fFin <= fIni) return setError("La hora de fin tiene que ser posterior a la de inicio.");
    if (pestana === "cita") {
      if (fIni >= DESC_INI && fIni < DESC_FIN) return setError("No se apunta ninguna cita que empiece entre las 13:00 y las 16:00: es tu descanso.");
      if (fIni > ULTIMA_TARDE) return setError("La última cita de la tarde empieza a las 19:30.");
      if (fFin - fIni >= GRANDE_H && d.citas.some((c) => c.dur >= GRANDE_H)) return setError(`Ese día ya tienes un tatuaje de ${GRANDE_H} h o más: solo caben citas de menos de ${GRANDE_H} h.`);
    }
    const choca = [...d.citas.map((c): [number, number] => [c.ini, c.ini + c.dur]), ...d.bloqueos.map((b): [number, number] => [b.ini, b.fin])].some(
      ([a, b]) => fIni < b && fFin > a,
    );
    if (choca) return setError("Ese tramo choca con una cita o con un bloqueo. Elige otro.");
    const k = key(slot.date);
    if (pestana === "cita") {
      if (!fCliente.trim()) return setError("Escribe el nombre del cliente.");
      const nombre = fCliente.trim();
      const conocido = clientes.find((c) => c.nombre.toLowerCase() === nombre.toLowerCase());
      const tel = fTel.trim() || conocido?.tel || "";
      if (!conocido && tel.replace(/\D/g, "").length < 9) return setError("Cliente nuevo: pon su teléfono para guardar su ficha.");
      if (!conocido) setClientes((l) => [...l, { nombre, tel }]);
      const senal = parseFloat(fSenal.replace(",", ".")) || 0;
      const cita: Cita = { id: nuevoId(), ini: fIni, dur: fFin - fIni, cliente: nombre, motivo: fMotivo.trim() || "Cita manual", senal, manual: true, tel, servicio: fServicio, prof: fProf };
      setExtras((e) => ({ ...e, [k]: [...(e[k] ?? []), cita] }));
    } else {
      setBloqueos((b) => ({ ...b, [k]: [...(b[k] ?? []), { id: nuevoId(), ini: fIni, fin: fFin }] }));
    }
    setSlot(null);
  }

  function abrirCambio(date: Date, cita: Cita) {
    setCambiando({ date, cita });
    setMFecha(iso(date));
    setMIni(cita.ini);
    setMError("");
  }

  function guardarCambio() {
    if (!cambiando || !mFecha) return;
    const { date, cita } = cambiando;
    const nueva = new Date(mFecha + "T00:00:00");
    const antes = res(date);
    const d = res(nueva);
    if (d.cerrado) return setMError(`Ese día está cerrado${d.aviso ? ` (${d.aviso.replace(/\.$/, "")})` : ""}.`);
    const fin = mIni + cita.dur;
    if (mIni >= DESC_INI && mIni < DESC_FIN) return setMError("No puede empezar entre las 13:00 y las 16:00: es tu descanso.");
    if (mIni > ULTIMA_TARDE) return setMError("La última cita de la tarde empieza a las 19:30.");
    if (fin > d.cierra) return setMError("Se pasa de la hora de cierre.");
    if (cita.dur >= GRANDE_H && d.citas.some((c) => c.id !== cita.id && c.dur >= GRANDE_H)) return setMError(`Ese día ya tienes un tatuaje de ${GRANDE_H} h o más: solo caben citas de menos de ${GRANDE_H} h.`);
    const otras = d.citas.filter((c) => c.id !== cita.id).map((c): [number, number] => [c.ini, c.ini + c.dur]);
    const choca = [...otras, ...d.bloqueos.map((b): [number, number] => [b.ini, b.fin])].some(([a, b]) => mIni < b && fin > a);
    if (choca) return setMError("Ese tramo choca con otra cita o con un bloqueo. Elige otra hora.");
    // Se quita de su sitio y se apunta en el nuevo (guardando todos sus datos).
    if (antes.citas.some((c) => c.id === cita.id) && !cita.manual) setOcultas((o) => [...o, cita.id]);
    else setExtras((e) => ({ ...e, [key(date)]: (e[key(date)] ?? []).filter((c) => c.id !== cita.id) }));
    const movida: Cita = { ...cita, ini: mIni, manual: true };
    setExtras((e) => ({ ...e, [key(nueva)]: [...(e[key(nueva)] ?? []).filter((c) => c.id !== cita.id), movida] }));
    setCambiando(null);
  }

  function quitarCita(date: Date, id: string) {
    const k = key(date);
    setExtras((e) => ({ ...e, [k]: (e[k] ?? []).filter((c) => c.id !== id) }));
  }

  function quitarBloqueo(date: Date, id: string) {
    const k = key(date);
    setBloqueos((b) => ({ ...b, [k]: (b[k] ?? []).filter((x) => x.id !== id) }));
  }

  function bloquearRango(date: Date, a: number, b: number) {
    const d = res(date);
    const ocupado: [number, number][] = [...d.citas.map((c): [number, number] => [c.ini, c.ini + c.dur]), ...d.bloqueos.map((x): [number, number] => [x.ini, x.fin])];
    const nuevos = libres(a, b, ocupado);
    if (!nuevos.length) return;
    const k = key(date);
    setBloqueos((bl) => ({ ...bl, [k]: [...(bl[k] ?? []), ...nuevos.map(([x, y]) => ({ id: nuevoId(), ini: x, fin: y }))] }));
  }

  function desbloquearDia(date: Date) {
    setBloqueos((b) => ({ ...b, [key(date)]: [] }));
  }

  // ----- Navegación -----
  function mover(delta: number) {
    setDiaSel(null);
    setAncla((a) => {
      if (vista === "día") return addDays(a, delta);
      if (vista === "semana") return addDays(a, delta * 7);
      if (vista === "mes") {
        const dias = new Date(a.getFullYear(), a.getMonth() + delta + 1, 0).getDate();
        return new Date(a.getFullYear(), a.getMonth() + delta, Math.min(a.getDate(), dias));
      }
      const dias = new Date(a.getFullYear() + delta, a.getMonth() + 1, 0).getDate();
      return new Date(a.getFullYear() + delta, a.getMonth(), Math.min(a.getDate(), dias));
    });
  }

  function irA(v: Vista, fecha?: Date) {
    if (fecha) setAncla(fecha);
    setVista(v);
    setDiaSel(null);
  }

  const lunes = lunesDe(ancla);
  const semanaDias = Array.from({ length: 6 }, (_, i) => res(addDays(lunes, i)));
  const primero = new Date(ancla.getFullYear(), ancla.getMonth(), 1);
  const offset = (primero.getDay() + 6) % 7;
  const nDias = new Date(ancla.getFullYear(), ancla.getMonth() + 1, 0).getDate();
  const celdas: (Date | null)[] = [
    ...Array.from({ length: offset }, () => null),
    ...Array.from({ length: nDias }, (_, i) => new Date(ancla.getFullYear(), ancla.getMonth(), i + 1)),
  ];
  while (celdas.length % 7 !== 0) celdas.push(null);
  const dDia = res(ancla);

  const etiqueta =
    vista === "día"
      ? `${dDia.dia} ${ancla.getDate()} de ${MESES[ancla.getMonth()].toLowerCase()} de ${ancla.getFullYear()}`
      : vista === "semana"
        ? etiquetaSemana(lunes)
        : vista === "mes"
          ? `${MESES[ancla.getMonth()]} ${ancla.getFullYear()}`
          : `${ancla.getFullYear()}`;
  const tituloVista = vista === "día" ? "Tu día" : vista === "semana" ? "Tu semana" : vista === "mes" ? "Tu mes" : "Tu año";

  const campo: CSSProperties = { background: "var(--bg)", color: "var(--text)", border: "1px solid var(--line)" };
  const opcionesHora = (desde: number, hasta: number) => {
    const o: number[] = [];
    for (let t = desde; t <= hasta; t += 0.5) o.push(t);
    return o;
  };
  const dSlot = slot ? res(slot.date) : null;

  return (
    <main className="min-h-screen px-4 py-6" style={{ ...(TEMAS[tema] as CSSProperties), background: "var(--bg)", color: "var(--text)" }}>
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
            {(["día", "semana", "mes", "año"] as Vista[]).map((v) => (
              <button
                key={v}
                role="tab"
                aria-selected={vista === v}
                onClick={() => irA(v)}
                className="rounded-full px-4 py-1.5 text-sm font-semibold capitalize"
                style={vista === v ? { background: "var(--accent)", color: "var(--accent-text)" } : { color: "var(--muted)" }}
              >
                {v}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => mover(-1)} aria-label="Anterior" className="h-9 w-9 rounded-full text-lg" style={{ border: "1px solid var(--line)" }}>
              ‹
            </button>
            <span className="min-w-[10rem] text-center text-sm font-semibold">{etiqueta}</span>
            <button onClick={() => mover(1)} aria-label="Siguiente" className="h-9 w-9 rounded-full text-lg" style={{ border: "1px solid var(--line)" }}>
              ›
            </button>
            <button onClick={() => irA(vista, new Date(2026, 11, 28))} className="ml-1 rounded-full px-3 py-1.5 text-xs font-semibold" style={{ border: "1px solid var(--line)", color: "var(--muted)" }}>
              Hoy
            </button>
          </div>
        </div>

        <div className="mt-6 lg:grid lg:grid-cols-3 lg:gap-4">
          <section className="lg:col-span-2">
            <h2 className={titulo} style={{ color: "var(--muted)" }}>Te esperan</h2>
            <div className="mt-3 space-y-2 lg:grid lg:grid-cols-2 lg:gap-3 lg:space-y-0">
              {PENDIENTES.map((p) => {
                const hecho = tomadas.includes(p.cliente);
                return (
                  <div key={p.cliente} className="flex items-start justify-between gap-3 rounded-xl p-3" style={{ border: "1px solid var(--accent)", background: "var(--card2)" }}>
                    <div>
                      <p className="font-semibold">
                        {p.cliente} <span className="text-xs font-normal" style={{ color: "var(--muted)" }}>· {p.hace}</span>
                      </p>
                      <p className="text-sm" style={{ color: "var(--muted)" }}>{p.resumen}</p>
                    </div>
                    {hecho ? (
                      <div className="flex shrink-0 flex-col items-end gap-1">
                        <span className="rounded-lg px-3 py-1.5 text-sm font-semibold" style={{ background: "var(--okbg)", color: "var(--ok)" }}>Atendiendo tú</span>
                        <button onClick={() => setTomadas((t) => t.filter((x) => x !== p.cliente))} className="text-xs underline" style={{ color: "var(--muted)" }}>
                          Que vuelva el asistente
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => setTomadas((t) => [...t, p.cliente])}
                        className="shrink-0 rounded-lg px-3 py-2 text-sm font-semibold"
                        style={{ background: "var(--accent)", color: "var(--accent-text)" }}
                      >
                        Entrar yo
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
            <p className="mt-2 text-xs" style={{ color: "var(--muted)" }}>
              No hace falta escribir ninguna palabra: cuando contestas tú a mano en un chat, el asistente se calla solo en esa conversación y el cliente no ve ningún aviso. También puedes pulsar «Entrar yo». Cuando termines, pulsa «Que vuelva el asistente».
            </p>

          </section>

          <section className="mt-6 rounded-xl p-4 lg:mt-0 lg:self-start" style={{ border: "1px solid var(--line)", background: "var(--card)" }}>
            <h2 className={titulo} style={{ color: "var(--muted)" }}>Tu asistente</h2>
            <div className="mt-3 flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-semibold">Reservas automáticas</p>
                <p className="text-xs" style={{ color: "var(--muted)" }}>
                  {reservasAuto ? "El asistente ofrece tus huecos y explica cómo pagar la señal (Bizum al mismo número o en el estudio)." : "El asistente no ofrece huecos: recoge los datos y tú das la cita."}
                </p>
              </div>
              <Interruptor activo={reservasAuto} onChange={setReservasAuto} etiqueta="Reservas automáticas" />
            </div>
            <div className="mt-4 flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-semibold">Recordatorio a los 2 días</p>
                <p className="text-xs" style={{ color: "var(--muted)" }}>Si alguien deja de contestar, el asistente le escribe una vez para cerrar la cita.</p>
              </div>
              <Interruptor activo={recordatorioAuto} onChange={setRecordatorioAuto} etiqueta="Recordatorio a los 2 días" />
            </div>
            <p className="mt-4 text-xs" style={{ color: "var(--muted)" }}>
              Una cita solo se apunta cuando la señal está pagada. Contesta a tus familiares y amigos con normalidad: el asistente atiende a todos tus clientes, nuevos o ya conocidos, menos a los números que hayas marcado como personales.
            </p>
          </section>
        </div>

        {vista === "día" && (
          <section className="mt-8 lg:flex lg:items-start lg:gap-6">
            <div className="lg:flex-1">
              {dDia.cerrado ? (
                <p className="rounded-xl p-6 text-center" style={{ border: "1px dashed var(--line)", color: "var(--muted)" }}>Cerrado este día.</p>
              ) : (
                <Rejilla d={dDia} onSlot={(t) => abrirSlot(ancla, t)} onCobrar={abrirCobro} onQuitarCita={quitarCita} onQuitarBloqueo={quitarBloqueo} onCambiar={abrirCambio} />
              )}
            </div>
            {!dDia.cerrado && (
              <aside className="mt-6 space-y-3 lg:mt-0 lg:w-80">
                <h2 className={titulo} style={{ color: "var(--muted)" }}>{dDia.dia} {dDia.fecha}</h2>
                <p className="text-sm" style={{ color: "var(--muted)" }}>
                  {fmtDur(dDia.horas)} de {dDia.cierra - dDia.abre - (dDia.cierra > DESC_FIN ? DESC_FIN - DESC_INI : 0)} h con citas.
                </p>
                {dDia.aviso && (
                  <p className="rounded-lg px-3 py-2 text-xs" style={{ background: "var(--warnbg)", color: "var(--warn)" }}>◔ {dDia.aviso}</p>
                )}
                <ChipsHuecos d={{ ...dDia, bloqueos: [] }} />
                <p className="text-xs" style={{ color: "var(--muted)" }}>Pulsa una hora libre de la agenda para apuntar una cita a mano o bloquear ese tramo.</p>
                <div className="flex flex-wrap gap-2">
                  <button onClick={() => abrirSlot(ancla, dDia.huecos[0]?.[0] ?? dDia.abre)} className="rounded-lg px-3 py-2 text-sm font-semibold" style={{ background: "var(--accent)", color: "var(--accent-text)" }}>
                    + Cita manual
                  </button>
                  <button onClick={() => bloquearRango(ancla, dDia.abre, DESC_INI)} className="rounded-lg px-3 py-2 text-sm" style={{ border: "1px solid var(--line)" }}>
                    Bloquear mañana
                  </button>
                  {dDia.cierra > DESC_FIN && (
                    <button onClick={() => bloquearRango(ancla, DESC_FIN, dDia.cierra)} className="rounded-lg px-3 py-2 text-sm" style={{ border: "1px solid var(--line)" }}>
                      Bloquear tarde
                    </button>
                  )}
                  <button onClick={() => bloquearRango(ancla, dDia.abre, dDia.cierra)} className="rounded-lg px-3 py-2 text-sm" style={{ border: "1px solid var(--line)" }}>
                    Bloquear día
                  </button>
                  {dDia.bloqueos.length > 0 && (
                    <button onClick={() => desbloquearDia(ancla)} className="rounded-lg px-3 py-2 text-sm" style={{ border: "1px solid var(--line)", color: "var(--muted)" }}>
                      Quitar bloqueos
                    </button>
                  )}
                </div>
              </aside>
            )}
          </section>
        )}

        {vista === "semana" && (
          <section className="mt-8">
            <RejillaSemana
              dias={semanaDias}
              onSlot={abrirSlot}
              onCobrar={abrirCobro}
              onAbrir={(date) => irA("día", date)}
              onQuitarBloqueo={quitarBloqueo}
              onCambiar={abrirCambio}
            />
            <div className="mt-4 grid gap-2 text-xs sm:grid-cols-2 lg:grid-cols-3" style={{ color: "var(--muted)" }}>
              {semanaDias
                .filter((d) => !d.cerrado && d.huecos.length > 0)
                .map((d) => (
                  <p key={key(d.date)}>
                    <span className="font-semibold" style={{ color: "var(--text)" }}>{d.dia} {d.fecha}</span> · huecos:{" "}
                    {d.huecos.map(([a, b]) => `${fmtH(a)}–${fmtH(b)}`).join(", ")}
                  </p>
                ))}
            </div>
            <p className="mt-3 text-xs" style={{ color: "var(--muted)" }}>
              Pulsa el título de un día para abrirlo, o una hora libre para apuntar una cita a mano o bloquear.
            </p>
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
                const d = res(f);
                const sel = diaSel && mismoDia(diaSel, f);
                const apagado = d.cerrado || d.bloqueadoTodo;
                return (
                  <button
                    key={i}
                    onClick={() => setDiaSel(f)}
                    className="min-h-[3.75rem] rounded-lg p-1.5 text-left sm:min-h-[5.5rem] sm:p-2"
                    style={{
                      background: apagado ? "var(--neutralbg)" : mezcla(d.ratio, 40, "var(--card)"),
                      border: sel ? "2px solid var(--accent)" : "1px solid var(--line)",
                      opacity: apagado ? 0.6 : 1,
                    }}
                    aria-label={`${d.dia} ${d.fecha}: ${d.cerrado ? "cerrado" : d.bloqueadoTodo ? "bloqueado" : `${d.citas.length} citas`}`}
                  >
                    <span className="text-sm font-bold">{f.getDate()}</span>
                    {apagado ? (
                      <span className="mt-1 block text-[10px] sm:text-xs" style={{ color: "var(--muted)" }}>{d.cerrado ? "Cerrado" : "Bloqueado"}</span>
                    ) : (
                      <>
                        <span className="mt-1 block text-[10px] sm:text-xs" style={{ color: "var(--muted)" }}>
                          {d.citas.length === 0 ? "Libre" : `${d.citas.length} ${d.citas.length === 1 ? "cita" : "citas"}`}
                          {d.bloqueos.length > 0 && <span className="hidden sm:inline"> · bloqueo</span>}
                        </span>
                        <span className="mt-1 hidden h-1 overflow-hidden rounded-full sm:block" style={{ background: "var(--neutralbg)" }}>
                          <span className="block h-full rounded-full" style={{ width: `${d.ratio * 100}%`, background: "var(--accent)" }} />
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
                <DiaColumna d={res(diaSel)} titulo={titulo} onCobrar={abrirCobro} onQuitarCita={quitarCita} />
                <div className="mt-4 flex flex-wrap gap-2">
                  <button onClick={() => irA("día", diaSel)} className="rounded-lg px-4 py-2 text-sm font-semibold" style={{ background: "var(--accent)", color: "var(--accent-text)" }}>
                    Ver su día
                  </button>
                  <button onClick={() => irA("semana", diaSel)} className="rounded-lg px-4 py-2 text-sm font-semibold" style={{ border: "1px solid var(--accent)" }}>
                    Ver su semana
                  </button>
                </div>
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
                const anio = ancla.getFullYear();
                const total = new Date(anio, m + 1, 0).getDate();
                const off = (new Date(anio, m, 1).getDay() + 6) % 7;
                const dias = Array.from({ length: total }, (_, i) => res(new Date(anio, m, i + 1)));
                const citasMes = dias.reduce((acc, d) => acc + d.citas.length, 0);
                return (
                  <button
                    key={nombre}
                    onClick={() => irA("mes", new Date(anio, m, 1))}
                    className="flex flex-col justify-start rounded-xl p-3 text-left"
                    style={{ border: "1px solid var(--line)", background: "var(--card)" }}
                    aria-label={`Abrir ${nombre} ${anio}`}
                  >
                    <p className={`${titulo} flex items-baseline justify-between`} style={{ color: "var(--text)" }}>
                      {nombre}
                      <span className="text-[10px] font-normal normal-case tracking-normal" style={{ color: "var(--muted)" }}>{citasMes} citas</span>
                    </p>
                    <div className="mt-2 grid grid-cols-7 gap-[3px]">
                      {Array.from({ length: off }, (_, i) => <span key={"o" + i} />)}
                      {dias.map((d, i) => (
                        <span
                          key={i}
                          className="aspect-square rounded-[3px]"
                          style={{ background: d.cerrado || d.bloqueadoTodo ? "var(--neutralbg)" : mezcla(d.ratio, 85, "var(--neutralbg)") }}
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

        <section className="mt-10">
            {SIN_RESPUESTA.filter((s) => !descartados.includes(s.cliente)).length > 0 && (
              <>
                <h2 className={titulo} style={{ color: "var(--muted)" }}>Sin respuesta</h2>
                <div className="mt-3 space-y-2 lg:grid lg:grid-cols-2 lg:gap-3 lg:space-y-0">
                  {SIN_RESPUESTA.filter((s) => !descartados.includes(s.cliente)).map((s) => {
                    const estado = recEstado[s.cliente] ?? (recordatorioAuto || progManual.includes(s.cliente) ? "prog" : undefined);
                    const poner = (e: "prog" | "enviado") => setRecEstado((r) => ({ ...r, [s.cliente]: e }));
                    return (
                      <div key={s.cliente} className="rounded-xl p-3" style={{ border: "1px solid var(--line)", background: "var(--card)" }}>
                        <p className="font-semibold">
                          {s.cliente} <span className="text-xs font-normal" style={{ color: "var(--muted)" }}>· {s.hace}</span>
                        </p>
                        <p className="text-sm" style={{ color: "var(--muted)" }}>{s.resumen}</p>
                        <p className="mt-2 rounded-lg px-3 py-2 text-sm italic" style={{ background: "var(--neutralbg)" }}>«{s.mensaje}»</p>
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          {estado === "enviado" ? (
                            <span className="rounded-lg px-3 py-1.5 text-sm font-semibold" style={{ background: "var(--okbg)", color: "var(--ok)" }}>✓ Enviado</span>
                          ) : (
                            <>
                              {estado === "prog" ? (
                                <span className="rounded-lg px-3 py-1.5 text-sm font-semibold" style={{ background: "var(--warnbg)", color: "var(--warn)" }}>
                                  ⏱ Programado · se envía solo en {s.faltan} h (a las 48 h)
                                </span>
                              ) : (
                                <button onClick={() => setProgManual((p) => [...p, s.cliente])} className="rounded-lg px-3 py-1.5 text-sm font-semibold" style={{ background: "var(--accent)", color: "var(--accent-text)" }}>
                                  Enviar automático a las 48 h
                                </button>
                              )}
                              <button onClick={() => poner("enviado")} className="rounded-lg px-3 py-1.5 text-sm" style={{ border: "1px solid var(--accent)", color: "var(--text)" }}>
                                Enviar ahora
                              </button>
                              <button onClick={() => setDescartados((r) => [...r, s.cliente])} className="rounded-lg px-3 py-1.5 text-sm" style={{ border: "1px solid var(--line)", color: "var(--muted)" }}>
                                Dejarlo
                              </button>
                              {estado === "prog" && (
                                <button onClick={() => poner("enviado")} className="ml-auto text-xs underline" style={{ color: "var(--muted)" }}>
                                  Demo: ver qué pasa a las 48 h
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
                <p className="mt-2 text-xs" style={{ color: "var(--muted)" }}>
                  {recordatorioAuto
                    ? "No tienes que hacer nada: el asistente envía este recordatorio solo, una vez, a las 48 h de silencio (sobre todo después de dar el presupuesto), y entonces pasa a «Enviado». Si prefieres, puedes mandarlo ya o dejarlo."
                    : "El recordatorio automático está desactivado: aquí te aparecen los chats parados para que lo programes, lo envíes ahora o lo dejes."}
                </p>
              </>
            )}
        </section>

        <section className="mt-10">
          <h2 className={titulo} style={{ color: "var(--muted)" }}>Fichas de clientes</h2>
          <div className="mt-3 rounded-xl p-4" style={{ border: "1px solid var(--line)", background: "var(--card)" }}>
            <p className="text-sm" style={{ color: "var(--muted)" }}>
              Cada vez que apuntas una cita a un cliente nuevo, con su nombre y teléfono, se crea su ficha y queda guardado su contacto. La próxima vez lo eliges de la lista y ya sale su teléfono. (La facturación la dejamos para hablarla con tu gestoría.)
            </p>
            <ul className="mt-3 divide-y" style={{ borderColor: "var(--line)" }}>
              {clientes.map((c) => (
                <li key={c.tel} className="flex items-center justify-between gap-3 py-2 text-sm" style={{ borderColor: "var(--line)" }}>
                  <span className="font-semibold">{c.nombre}</span>
                  <span style={{ color: "var(--muted)" }}>{c.tel}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="mt-10">
          <h2 className={titulo} style={{ color: "var(--muted)" }}>Días y fechas cerrados</h2>
          <div className="mt-3 rounded-xl p-4" style={{ border: "1px solid var(--line)", background: "var(--card)" }}>
            <p className="text-sm" style={{ color: "var(--muted)" }}>
              Cierra con antelación los días, mañanas o tardes que quieras (por ejemplo, dos meses antes): vacaciones, días de diseño, un viaje, un descanso fijo… Lo que dejes sin bloquear lo va llenando la agenda. Esos días salen como «Cerrado» en la agenda y el asistente no ofrece huecos. Un día fijo de descanso no esconde citas que ya tengas apuntadas. Para bloquear solo unas horas, pulsa una hora libre de la agenda.
            </p>
            <p className="mt-4 text-xs font-bold uppercase tracking-widest" style={{ color: "var(--muted)" }}>Días fijos de descanso</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {[1, 2, 3, 4, 5, 6, 0].map((dow) => {
                const on = cierres.semanales.includes(dow);
                return (
                  <button
                    key={dow}
                    onClick={() => alternarSemanal(dow)}
                    aria-pressed={on}
                    className="rounded-lg px-3 py-2 text-sm"
                    style={on ? { background: "var(--accent)", color: "var(--accent-text)", fontWeight: 700 } : { border: "1px solid var(--line)" }}
                  >
                    {DIAS[(dow + 6) % 7]}
                  </button>
                );
              })}
            </div>
            <p className="mt-4 text-xs font-bold uppercase tracking-widest" style={{ color: "var(--muted)" }}>Fechas concretas</p>
            <ul className="mt-2 divide-y" style={{ borderColor: "var(--line)" }}>
              {cierres.rangos.length === 0 && <li className="py-2 text-sm" style={{ color: "var(--muted)" }}>No hay ninguna fecha cerrada.</li>}
              {cierres.rangos.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-3 py-2 text-sm" style={{ borderColor: "var(--line)" }}>
                  <span>
                    <span className="font-semibold">{c.desde === c.hasta ? fechaLarga(c.desde) : `${fechaLarga(c.desde)} – ${fechaLarga(c.hasta)}`}</span>
                    {c.franja !== "dia" && <span style={{ color: "var(--muted)" }}> · solo {c.franja === "manana" ? "mañanas" : "tardes"}</span>}
                    {c.motivo && <span style={{ color: "var(--muted)" }}> · {c.motivo}</span>}
                  </span>
                  <button
                    onClick={() => setCierres((x) => ({ ...x, rangos: x.rangos.filter((r) => r.id !== c.id) }))}
                    className="rounded-lg px-3 py-1 text-xs"
                    style={{ border: "1px solid var(--line)", color: "var(--muted)" }}
                    aria-label="Volver a abrir esas fechas"
                  >
                    Volver a abrir
                  </button>
                </li>
              ))}
            </ul>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <label className="text-xs" style={{ color: "var(--muted)" }}>
                Desde
                <input type="date" value={ciDesde} onChange={(e) => setCiDesde(e.target.value)} className="mt-1 block w-full rounded-lg px-3 py-2 text-sm" style={campo} />
              </label>
              <label className="text-xs" style={{ color: "var(--muted)" }}>
                Hasta (si es un solo día, déjalo vacío)
                <input type="date" value={ciHasta} min={ciDesde || undefined} onChange={(e) => setCiHasta(e.target.value)} className="mt-1 block w-full rounded-lg px-3 py-2 text-sm" style={campo} />
              </label>
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              {([["dia", "Días enteros"], ["manana", "Solo mañanas"], ["tarde", "Solo tardes"]] as const).map(([v, t]) => (
                <button
                  key={v}
                  onClick={() => setCiFranja(v)}
                  aria-pressed={ciFranja === v}
                  className="rounded-lg px-3 py-2 text-sm"
                  style={ciFranja === v ? { background: "var(--accent)", color: "var(--accent-text)", fontWeight: 700 } : { border: "1px solid var(--line)" }}
                >
                  {t}
                </button>
              ))}
            </div>
            <div className="mt-2 grid gap-2 sm:grid-cols-[1fr_auto]">
              <input value={ciMotivo} onChange={(e) => setCiMotivo(e.target.value)} placeholder="Motivo (opcional): vacaciones, viaje…" className="rounded-lg px-3 py-2 text-sm" style={campo} />
              <button onClick={anadirCierre} className="rounded-lg px-4 py-2 text-sm font-bold" style={{ background: "var(--accent)", color: "var(--accent-text)" }}>
                Cerrar fechas
              </button>
            </div>
            {ciError && <p className="mt-2 rounded-lg px-3 py-2 text-xs" style={{ background: "var(--warnbg)", color: "var(--warn)" }}>{ciError}</p>}
          </div>
        </section>

        <section className="mt-10">
          <h2 className={titulo} style={{ color: "var(--muted)" }}>Contactos que el asistente no atiende</h2>
          <div className="mt-3 rounded-xl p-4" style={{ border: "1px solid var(--line)", background: "var(--card)" }}>
            <p className="text-sm" style={{ color: "var(--muted)" }}>
              Familia, amigos y cualquier número personal. El asistente no les contesta y no guarda sus mensajes. Los grupos se ignoran siempre.
            </p>
            <ul className="mt-3 divide-y" style={{ borderColor: "var(--line)" }}>
              {excluidos.length === 0 && <li className="py-2 text-sm" style={{ color: "var(--muted)" }}>Todavía no hay ningún contacto en la lista.</li>}
              {excluidos.map((e) => (
                <li key={e.tel} className="flex items-center justify-between gap-3 py-2 text-sm" style={{ borderColor: "var(--line)" }}>
                  <span>
                    <span className="font-semibold">{e.nombre}</span> <span style={{ color: "var(--muted)" }}>· {e.tel}</span>
                  </span>
                  <button
                    onClick={() => setExcluidos((l) => l.filter((x) => x.tel !== e.tel))}
                    className="rounded-lg px-3 py-1 text-xs"
                    style={{ border: "1px solid var(--line)", color: "var(--muted)" }}
                    aria-label={`Quitar ${e.nombre} de la lista`}
                  >
                    Quitar
                  </button>
                </li>
              ))}
            </ul>
            <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
              <input value={exNombre} onChange={(e) => setExNombre(e.target.value)} placeholder="Nombre" className="rounded-lg px-3 py-2 text-sm" style={campo} />
              <input value={exTel} onChange={(e) => setExTel(e.target.value)} inputMode="tel" placeholder="Teléfono" className="rounded-lg px-3 py-2 text-sm" style={campo} />
              <button onClick={anadirExcluido} className="rounded-lg px-4 py-2 text-sm font-bold" style={{ background: "var(--accent)", color: "var(--accent-text)" }}>
                Añadir
              </button>
            </div>
            {exError && <p className="mt-2 rounded-lg px-3 py-2 text-xs" style={{ background: "var(--warnbg)", color: "var(--warn)" }}>{exError}</p>}
          </div>
        </section>

        <p className="mt-8 text-center text-xs" style={{ color: "var(--muted)" }}>
          Prototipo de VeaIA con datos inventados. No se guarda nada ni se envía ningún cobro real.
        </p>
      </div>

      {slot && dSlot && (
        <div className="fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center" style={{ background: "var(--overlay)" }} onClick={() => setSlot(null)}>
          <div className="w-full max-w-sm rounded-2xl p-5" style={{ background: "var(--card)", border: "1px solid var(--line)" }} onClick={(e) => e.stopPropagation()}>
            <p className={titulo} style={{ color: "var(--muted)" }}>{dSlot.dia} {dSlot.fecha}</p>
            <div className="mt-3 flex gap-1 rounded-full p-1" style={{ background: "var(--neutralbg)" }}>
              {(["cita", "bloqueo"] as const).map((p) => (
                <button
                  key={p}
                  onClick={() => { setPestana(p); setError(""); }}
                  className="flex-1 rounded-full px-3 py-1.5 text-sm font-semibold"
                  style={pestana === p ? { background: "var(--accent)", color: "var(--accent-text)" } : { color: "var(--muted)" }}
                >
                  {p === "cita" ? "Cita manual" : "Bloquear horas"}
                </button>
              ))}
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
              <label className="block" style={{ color: "var(--muted)" }}>
                Desde
                <select value={fIni} onChange={(e) => setFIni(Number(e.target.value))} className="mt-1 w-full rounded-lg px-2 py-2" style={campo}>
                  {opcionesHora(dSlot.abre, dSlot.cierra - 0.5).map((t) => <option key={t} value={t}>{fmtH(t)}</option>)}
                </select>
              </label>
              <label className="block" style={{ color: "var(--muted)" }}>
                Hasta
                <select value={fFin} onChange={(e) => setFFin(Number(e.target.value))} className="mt-1 w-full rounded-lg px-2 py-2" style={campo}>
                  {opcionesHora(dSlot.abre + 0.5, dSlot.cierra).map((t) => <option key={t} value={t}>{fmtH(t)}</option>)}
                </select>
              </label>
            </div>
            {pestana === "cita" && (
              <div className="mt-3 space-y-3 text-sm">
                <label className="block" style={{ color: "var(--muted)" }}>
                  Cliente (escribe y elige uno que ya tengas, o pon uno nuevo)
                  <input
                    value={fCliente}
                    list="lista-clientes"
                    onChange={(e) => {
                      setFCliente(e.target.value);
                      const c = clientes.find((x) => x.nombre.toLowerCase() === e.target.value.trim().toLowerCase());
                      if (c) setFTel(c.tel);
                    }}
                    className="mt-1 w-full rounded-lg px-3 py-2"
                    style={campo}
                    placeholder="Nombre"
                  />
                  <datalist id="lista-clientes">{clientes.map((c) => <option key={c.tel} value={c.nombre} />)}</datalist>
                </label>
                <label className="block" style={{ color: "var(--muted)" }}>
                  Teléfono (se guarda en su ficha)
                  <input value={fTel} onChange={(e) => setFTel(e.target.value)} inputMode="tel" className="mt-1 w-full rounded-lg px-3 py-2" style={campo} placeholder="+34 …" />
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <label className="block" style={{ color: "var(--muted)" }}>
                    Servicio
                    <select value={fServicio} onChange={(e) => setFServicio(e.target.value)} className="mt-1 w-full rounded-lg px-2 py-2" style={campo}>
                      {SERVICIOS.map((x) => <option key={x}>{x}</option>)}
                    </select>
                  </label>
                  <label className="block" style={{ color: "var(--muted)" }}>
                    Profesional
                    <select value={fProf} onChange={(e) => setFProf(e.target.value)} className="mt-1 w-full rounded-lg px-2 py-2" style={campo}>
                      {PROFESIONALES.map((x) => <option key={x}>{x}</option>)}
                    </select>
                  </label>
                </div>
                <label className="block" style={{ color: "var(--muted)" }}>
                  Qué se hace
                  <input value={fMotivo} onChange={(e) => setFMotivo(e.target.value)} className="mt-1 w-full rounded-lg px-3 py-2" style={campo} placeholder="Ej.: sesión 2, retrato de mascota" />
                </label>
                <label className="block" style={{ color: "var(--muted)" }}>
                  Señal ya cobrada (€, si la hay)
                  <input value={fSenal} onChange={(e) => setFSenal(e.target.value)} inputMode="decimal" className="mt-1 w-full rounded-lg px-3 py-2" style={campo} placeholder="0" />
                </label>
              </div>
            )}
            {pestana === "bloqueo" && (
              <p className="mt-3 text-xs" style={{ color: "var(--muted)" }}>Ese tramo quedará bloqueado: el asistente no lo ofrecerá a nadie.</p>
            )}
            {error && <p className="mt-3 rounded-lg px-3 py-2 text-xs" style={{ background: "var(--warnbg)", color: "var(--warn)" }}>{error}</p>}
            <div className="mt-4 flex gap-2">
              <button onClick={guardarSlot} className="flex-1 rounded-lg py-2.5 font-bold" style={{ background: "var(--accent)", color: "var(--accent-text)" }}>
                {pestana === "cita" ? "Apuntar cita" : "Bloquear"}
              </button>
              <button onClick={() => setSlot(null)} className="rounded-lg px-4 py-2.5 font-semibold" style={{ border: "1px solid var(--line)" }}>
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}

      {cambiando && (
        <div className="fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center" style={{ background: "var(--overlay)" }} onClick={() => setCambiando(null)}>
          <div className="w-full max-w-sm rounded-2xl p-5" style={{ background: "var(--card)", border: "1px solid var(--line)" }} onClick={(e) => e.stopPropagation()}>
            <p className={titulo} style={{ color: "var(--muted)" }}>Cambiar la cita de</p>
            <p className={`${cinzel.className} text-xl font-bold`}>{cambiando.cita.cliente}</p>
            <p className="mt-1 text-xs" style={{ color: "var(--muted)" }}>Dura {fmtDur(cambiando.cita.dur)}. Se mantienen sus datos, la señal y el resto de la ficha.</p>
            <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
              <label className="block" style={{ color: "var(--muted)" }}>
                Nuevo día
                <input type="date" value={mFecha} onChange={(e) => setMFecha(e.target.value)} className="mt-1 w-full rounded-lg px-2 py-2" style={campo} />
              </label>
              <label className="block" style={{ color: "var(--muted)" }}>
                Nueva hora
                <select value={mIni} onChange={(e) => setMIni(Number(e.target.value))} className="mt-1 w-full rounded-lg px-2 py-2" style={campo}>
                  {opcionesHora(10, ULTIMA_TARDE).filter((t) => t < DESC_INI || t >= DESC_FIN).map((t) => <option key={t} value={t}>{fmtH(t)}</option>)}
                </select>
              </label>
            </div>
            {mError && <p className="mt-3 rounded-lg px-3 py-2 text-xs" style={{ background: "var(--warnbg)", color: "var(--warn)" }}>{mError}</p>}
            <div className="mt-4 flex gap-2">
              <button onClick={guardarCambio} className="flex-1 rounded-lg py-2.5 font-bold" style={{ background: "var(--accent)", color: "var(--accent-text)" }}>
                Guardar cambio
              </button>
              <button onClick={() => setCambiando(null)} className="rounded-lg px-4 py-2.5 font-semibold" style={{ border: "1px solid var(--line)" }}>
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}

      {cobrando && (
        <div className="fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center" style={{ background: "var(--overlay)" }} onClick={() => setCobrando(null)}>
          <div className="w-full max-w-sm rounded-2xl p-5" style={{ background: "var(--card)", border: "1px solid var(--line)" }} onClick={(e) => e.stopPropagation()}>
            <p className={titulo} style={{ color: "var(--muted)" }}>Cobrar a</p>
            <p className={`${cinzel.className} text-xl font-bold`}>{cobrando.cliente}</p>
            {!enviado ? (
              <>
                <label className="mt-4 block text-sm" style={{ color: "var(--muted)" }}>Importe del trabajo (sin IVA)</label>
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
                  <div className="flex justify-between"><span>Total con IVA</span><span>{euros(total)}</span></div>
                  <div className="flex justify-between"><span>Señal ya pagada por enlace</span><span>− {euros(senalPagada)}</span></div>
                  <div className="flex justify-between text-base font-bold" style={{ color: "var(--text)" }}><span>Falta por cobrar</span><span>{euros(falta)}</span></div>
                </div>
                <button
                  disabled={base <= 0}
                  onClick={() => setEnviado(true)}
                  className="mt-4 w-full rounded-lg py-3 font-bold disabled:opacity-40"
                  style={{ background: "var(--accent)", color: "var(--accent-text)" }}
                >
                  {falta > 0 ? "Cobrar lo que falta y enviar enlace" : "Ya está todo cobrado: apuntar"}
                </button>
              </>
            ) : (
              <div className="mt-4 text-sm">
                <p style={{ color: "var(--ok)" }}>✓ Apuntado en tu contabilidad: señal {euros(senalPagada)} + cobro {euros(falta)} = {euros(Math.max(total, senalPagada))} (IVA incluido).</p>
                <p className="mt-2" style={{ color: "var(--muted)" }}>
                  En la versión real, el asistente enviaría ahora el enlace de pago por WhatsApp a {cobrando.cliente} por lo que falta, y todo quedaría sumado solo, sin que tengas que apuntar nada a mano.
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
