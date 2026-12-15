import React from "react";
import { Easing, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { BODY, C, DISPLAY } from "./theme";
import data from "./data/match.json";
import wordData from "./data/words.json";

export const easeOut = Easing.bezier(0.33, 1, 0.68, 1);
export const inOut = Easing.bezier(0.65, 0, 0.35, 1);
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
export const ramp = (frame: number, a: number, b: number, from = 0, to = 1, easing = easeOut) => interpolate(frame, [a, b], [from, to], { ...clamp, easing });

export const panel: React.CSSProperties = {
  background: C.cream,
  border: `5px solid ${C.ink}`,
  borderRadius: 26,
  boxShadow: `0 9px 0 ${C.ink}`,
};

/** Text with a thick dark outline, drawn as two stacked layers so the outline never eats the letters. */
export const Outlined: React.FC<{ children: React.ReactNode; sw: number; stroke?: string; style?: React.CSSProperties }> = ({ children, sw, stroke = C.ink, style }) => (
  <span style={{ position: "relative", display: "inline-block", ...style }}>
    <span aria-hidden style={{ position: "absolute", left: 0, top: 0, right: 0, WebkitTextStroke: `${sw}px ${stroke}`, color: stroke }}>
      {children}
    </span>
    <span style={{ position: "relative" }}>{children}</span>
  </span>
);

const isShout = (w: string) => {
  const l = w.replace(/[^A-Za-z]/g, "");
  return l.length >= 2 && l === l.toUpperCase();
};

export const Caption: React.FC<{ who: "RICK" | "VAL"; text: string; len: number; bottom: number; right?: number }> = ({ who, text, len, bottom, right = 0 }) => {
  const frame = useCurrentFrame();
  const inP = ramp(frame, 0, 9);
  const outP = 1 - ramp(frame, len - 7, len, 0, 1, Easing.linear);
  const words = text.split(" ");
  return (
    <div style={{ position: "absolute", left: 0, right, bottom, display: "flex", flexDirection: "column", alignItems: "center", opacity: Math.min(inP, outP), transform: `translateY(${(1 - inP) * 16}px)` }}>
      <div style={{ fontFamily: DISPLAY, fontSize: 25, letterSpacing: 2, color: C.cream, background: who === "RICK" ? C.ember : C.jadeDeep, border: `4px solid ${C.ink}`, borderRadius: 999, padding: "2px 18px 1px", marginBottom: 10, boxShadow: `0 4px 0 ${C.ink}` }}>
        {who}
      </div>
      <div style={{ maxWidth: right ? 1100 : 1480, textAlign: "center", fontFamily: BODY, fontWeight: 900, fontSize: 47, lineHeight: 1.2, color: "#fffaf0" }}>
        <Outlined sw={12}>
          {words.map((w, i) => (
            <span key={i} style={{ color: isShout(w) ? C.gold : undefined }}>
              {w}
              {i < words.length - 1 ? " " : ""}
            </span>
          ))}
        </Outlined>
      </div>
    </div>
  );
};

export const RuleBadge: React.FC<{ n: number; title: string; sub?: string; top?: number }> = ({ n, title, sub, top = 190 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame, fps, config: { damping: 11, stiffness: 170 } });
  const s2 = spring({ frame: frame - 7, fps, config: { damping: 200 } });
  return (
    <div style={{ position: "absolute", left: 52, top, display: "flex", alignItems: "center", gap: 20 }}>
      <div style={{ width: 118, height: 118, borderRadius: 999, background: C.gold, border: `6px solid ${C.ink}`, boxShadow: `0 8px 0 ${C.ink}`, display: "grid", placeItems: "center", transform: `scale(${s}) rotate(${(1 - s) * -40}deg)`, fontFamily: DISPLAY, fontSize: 80, color: C.ink, lineHeight: 1, paddingBottom: 6 }}>
        {n}
      </div>
      <div style={{ ...panel, padding: "14px 28px 16px", opacity: s2, transform: `translateX(${(1 - s2) * -50}px)` }}>
        <div style={{ fontFamily: DISPLAY, fontSize: 54, color: C.ink, lineHeight: 1 }}>{title}</div>
        {sub && <div style={{ fontFamily: BODY, fontWeight: 800, fontSize: 25, color: C.inkSoft, marginTop: 6 }}>{sub}</div>}
      </div>
    </div>
  );
};

/** A label that pops in. (x, y) is its centre. */
export const Callout: React.FC<{ x: number; y: number; delay: number; children: React.ReactNode; bg?: string; color?: string; size?: number }> = ({ x, y, delay, children, bg = C.cream, color = C.ink, size = 34 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: frame - delay, fps, config: { damping: 12, stiffness: 190 } });
  if (frame < delay) return null;
  return (
    <div style={{ position: "absolute", left: x, top: y, transform: `translate(-50%, -50%) scale(${s})`, ...panel, background: bg, color, borderRadius: 20, padding: "10px 22px 12px", fontFamily: DISPLAY, fontSize: size, whiteSpace: "nowrap", lineHeight: 1.05 }}>
      {children}
    </div>
  );
};

/** A hand-drawn highlight ring that draws itself on. */
export const Ring: React.FC<{ x: number; y: number; w: number; h: number; delay: number; dur?: number; color?: string }> = ({ x, y, w, h, delay, dur = 16, color = C.gold }) => {
  const frame = useCurrentFrame();
  const p = ramp(frame, delay, delay + dur, 0, 1, inOut);
  if (frame < delay) return null;
  const pad = 14;
  const rx = w / 2 + pad;
  const ry = h / 2 + pad;
  const d = `M ${rx * 2 + pad - 6} ${ry + pad - 10} A ${rx} ${ry} 0 1 0 ${rx * 2 + pad - 2} ${ry + pad + 12}`;
  return (
    <svg width={rx * 2 + pad * 2} height={ry * 2 + pad * 2} style={{ position: "absolute", left: x - rx - pad, top: y - ry - pad, overflow: "visible" }}>
      <path d={d} pathLength={1} fill="none" stroke={C.ink} strokeWidth={15} strokeLinecap="round" strokeDasharray={1} strokeDashoffset={1 - p} />
      <path d={d} pathLength={1} fill="none" stroke={color} strokeWidth={8} strokeLinecap="round" strokeDasharray={1} strokeDashoffset={1 - p} />
    </svg>
  );
};

/** A rectangle highlight that draws itself on. */
export const Box: React.FC<{ x: number; y: number; w: number; h: number; delay: number; color?: string }> = ({ x, y, w, h, delay, color = C.gold }) => {
  const frame = useCurrentFrame();
  const p = ramp(frame, delay, delay + 18, 0, 1, inOut);
  if (frame < delay) return null;
  return (
    <svg width={w + 40} height={h + 40} style={{ position: "absolute", left: x - 20, top: y - 20, overflow: "visible" }}>
      <rect x={20} y={20} width={w} height={h} rx={14} pathLength={1} fill="none" stroke={C.ink} strokeWidth={14} strokeDasharray={1} strokeDashoffset={1 - p} />
      <rect x={20} y={20} width={w} height={h} rx={14} pathLength={1} fill="none" stroke={color} strokeWidth={7} strokeDasharray={1} strokeDashoffset={1 - p} />
    </svg>
  );
};

/** Bottom-left tag over the game's sound button: says plainly what the footage is. */
export const Bug: React.FC<{ text?: string }> = ({ text = "REAL MATCH · REPLAYED FROM ITS COINGECKO PRICE LOG" }) => {
  const frame = useCurrentFrame();
  const blink = 0.55 + 0.45 * Math.abs(Math.sin(frame / 22));
  return (
    <div style={{ position: "absolute", left: 14, bottom: 14, height: 58, display: "flex", alignItems: "center", gap: 12, padding: "0 20px 0 16px", background: C.ink, borderRadius: 16, border: `3px solid ${C.ink2}`, fontFamily: BODY, fontWeight: 900, fontSize: 19, letterSpacing: 0.6, color: C.cream }}>
      <span style={{ width: 14, height: 14, borderRadius: 99, background: C.ember, opacity: blink }} />
      {text}
    </div>
  );
};

// ---------------------------------------------------------------- price tape
const SUB = "₀₁₂₃₄₅₆₇₈₉";
export function fmtPrice(p: number) {
  if (p >= 1000) return "$" + Math.round(p).toLocaleString("en-US");
  if (p >= 1) return "$" + p.toFixed(2);
  const m = p.toFixed(12).match(/^0\.(0*)(\d{4})/);
  if (m && m[1].length >= 3) return "$0.0" + String(m[1].length).split("").map((d) => SUB[+d]).join("") + m[2];
  return "$" + String(+p.toPrecision(4));
}

const TAPE_W = 204;
const TAPE_GAP = 10;
const TAPE_SLOTS = 6;

/** Every real CoinGecko tick of the match, appearing the moment it arrived. */
export const Tape: React.FC<{ clipFrom: number; clipAt?: (sec: number) => number; top?: number }> = ({ clipFrom, clipAt, top = 168 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const now = clipAt ? clipAt(frame / fps) : clipFrom + frame / fps;
  const seen = data.tape.filter((t) => t.t <= now);
  if (!seen.length) return null;
  const recent = seen.slice(-(TAPE_SLOTS + 1)).reverse();
  const enter = recent.map((t) => spring({ frame: (now - t.t) * fps, fps, config: { damping: 18, stiffness: 210 } }));
  const show = spring({ frame: (now - seen[0].t) * fps, fps, config: { damping: 200 } });
  const total = 214 + TAPE_SLOTS * (TAPE_W + TAPE_GAP);
  const left0 = (1920 - total) / 2;
  return (
    <div style={{ position: "absolute", top, left: left0, width: total, height: 74, opacity: show }}>
      <div style={{ position: "absolute", left: 0, top: 0, width: 204, height: 74, background: C.ink, borderRadius: 16, display: "flex", flexDirection: "column", justifyContent: "center", padding: "0 14px", fontFamily: BODY, fontWeight: 900, color: C.cream, fontSize: 17, lineHeight: 1.15 }}>
        <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ width: 11, height: 11, borderRadius: 99, background: "#8dc63f", opacity: 0.5 + 0.5 * Math.abs(Math.sin(frame / 18)) }} />
          COINGECKO
        </span>
        <span style={{ color: C.gold }}>LIVE PRICE TICKS</span>
      </div>
      {recent.map((t, i) => {
        let x = 0;
        for (let j = 0; j < i; j++) x += enter[j] * (TAPE_W + TAPE_GAP);
        const fresh = i === 0 ? enter[0] : 1;
        const fade = i === TAPE_SLOTS ? 1 - enter[0] : 1;
        const up = t.pct >= 0;
        const glow = Math.max(0, 1 - (now - t.t) / 0.9);
        return (
          <div key={`${t.t}-${t.sym}`} style={{ position: "absolute", left: 214 + x, top: 0, width: TAPE_W, height: 74, opacity: fresh * fade, transform: `translateY(${(1 - fresh) * -22}px) scale(${0.9 + 0.1 * fresh})`, background: C.cream, border: `4px solid ${C.ink}`, borderRadius: 16, boxShadow: `0 5px 0 ${C.ink}, 0 0 ${26 * glow}px ${up ? "rgba(23,147,90,0.9)" : "rgba(214,60,65,0.9)"}`, overflow: "hidden", display: "flex", alignItems: "center", gap: 9, padding: "0 10px" }}>
            <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: 6, background: t.team === "A" ? C.jade : C.ember }} />
            <Img src={staticFile(t.logo)} style={{ width: 38, height: 38, borderRadius: 99, border: `3px solid ${C.ink}`, flex: "none", marginTop: 4 }} />
            <div style={{ display: "flex", flexDirection: "column", marginTop: 4, minWidth: 0 }}>
              <div style={{ display: "flex", alignItems: "baseline", gap: 7 }}>
                <span style={{ fontFamily: DISPLAY, fontSize: 21, color: C.ink, lineHeight: 1 }}>{t.sym}</span>
                <span style={{ fontFamily: BODY, fontWeight: 900, fontSize: 16, color: up ? C.up : C.down }}>
                  {up ? "▲" : "▼"}
                  {Math.abs(t.pct).toFixed(2)}%
                </span>
              </div>
              <span style={{ fontFamily: BODY, fontWeight: 800, fontSize: 16, color: C.inkSoft }}>{fmtPrice(t.price)}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
};

// ---------------------------------------------------------------- stinger
/** Sports-broadcast wipe: bands sweep across and hide the cut at the midpoint. */
export const Stinger: React.FC<{ len: number }> = ({ len }) => {
  const frame = useCurrentFrame();
  const band = (delay: number, width: number, color: string, key: string) => {
    const p = ramp(frame, delay, len + delay - 4, 0, 1, inOut);
    const x = -width - 400 + (1920 + width + 800) * p;
    return <div key={key} style={{ position: "absolute", top: -60, bottom: -60, left: x, width, background: color, borderLeft: `10px solid ${C.ink}`, borderRight: `10px solid ${C.ink}`, transform: "skewX(-16deg)" }} />;
  };
  return (
    <div style={{ position: "absolute", inset: 0, overflow: "hidden" }}>
      {band(0, 3000, C.jade, "a")}
      {band(-3, 260, C.gold, "b")}
      {band(2, 220, C.cream, "c")}
    </div>
  );
};

// ---------------------------------------------------------------- logo
const Word: React.FC<{ text: string; size: number; shade: string }> = ({ text, size, shade }) => {
  const sw = size * 0.2;
  const drop = size * 0.085;
  const common: React.CSSProperties = { position: "absolute", left: 0, top: 0, fontFamily: DISPLAY, fontSize: size, lineHeight: 1, letterSpacing: size * 0.01 };
  return (
    <div style={{ position: "relative", fontFamily: DISPLAY, fontSize: size, lineHeight: 1, letterSpacing: size * 0.01, color: "transparent" }}>
      {text}
      <span style={{ ...common, top: drop, color: shade, WebkitTextStroke: `${sw}px ${C.ink}` }}>{text}</span>
      <span style={{ ...common, top: drop, color: shade }}>{text}</span>
      <span style={{ ...common, WebkitTextStroke: `${sw}px ${C.ink}`, color: C.ink }}>{text}</span>
      <span style={{ ...common, color: C.cream }}>{text}</span>
    </div>
  );
};

export const Logo: React.FC<{ size: number }> = ({ size }) => (
  <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
    <Word text="TUG" size={size} shade={C.jade} />
    <div style={{ position: "relative", width: size * 2.55, height: size * 0.3, margin: `${size * 0.02}px 0 ${size * 0.06}px`, display: "grid", placeItems: "center" }}>
      <div style={{ position: "absolute", left: 0, right: 0, top: "50%", height: size * 0.15, transform: "translateY(-50%) rotate(-2deg)", borderRadius: 99, border: `${size * 0.035}px solid ${C.ink}`, background: "repeating-linear-gradient(120deg, #e2b06a 0 9px, #b9813f 9px 18px)" }} />
      <div style={{ position: "relative", width: size * 0.42, height: size * 0.42, borderRadius: 99, background: C.gold, border: `${size * 0.04}px solid ${C.ink}`, display: "grid", placeItems: "center", fontFamily: DISPLAY, fontSize: size * 0.22, color: C.ink, lineHeight: 1, paddingBottom: size * 0.02 }}>
        of
      </div>
    </div>
    <Word text="TAILS" size={size} shade={C.ember} />
  </div>
);

// ---------------------------------------------------------------- karaoke captions
type Word = { w: string; s: number; e: number };
const WORDS = wordData as Record<string, Word[]>;
export const hasWords = (n: string) => !!WORDS[n]?.length;

/** A few words at a time, broken where the speaker pauses (commas, full stops) and never past about 5 words. */
function pagesOf(list: Word[]) {
  const MAX_WORDS = 5;
  const MAX_CHARS = 26;
  const pages: Word[][] = [];
  let cur: Word[] = [];
  const width = (ws: Word[]) => ws.reduce((n, w) => n + w.w.length, 0) + Math.max(0, ws.length - 1);
  for (const wd of list) {
    const full = cur.length >= MAX_WORDS || width([...cur, wd]) > MAX_CHARS;
    // a phrase's last word may stretch the page a little rather than sit alone on the next one
    const closesPhrase = /[.,!?…:;]$/.test(wd.w) && cur.length <= MAX_WORDS && width([...cur, wd]) <= MAX_CHARS + 8;
    if (cur.length && full && !closesPhrase) {
      pages.push(cur);
      cur = [];
    }
    cur.push(wd);
    if (/[.,!?…:;]$/.test(wd.w)) {
      pages.push(cur);
      cur = [];
    }
  }
  if (cur.length) pages.push(cur);
  return pages;
}

/** Karaoke caption: a few words on screen, the word being spoken lights up. */
export const KaraokeCaption: React.FC<{ n: string; who: "RICK" | "VAL"; len: number; rate: number; bottom: number; right?: number }> = ({ n, who, len, rate, bottom, right = 0 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = (frame / fps) * rate; // seconds into the spoken line
  const pages = pagesOf(WORDS[n]);
  let pi = 0;
  for (let i = 0; i < pages.length; i++) if (pages[i][0].s - 0.12 <= t) pi = i;
  const page = pages[pi];
  const pageStart = Math.max(0, ((page[0].s - 0.12) / rate) * fps);
  const pop = spring({ frame: frame - pageStart, fps, config: { damping: 15, stiffness: 260 } });
  const out = 1 - ramp(frame, len - 7, len, 0, 1, Easing.linear);
  const tagIn = ramp(frame, 0, 8);
  return (
    <div style={{ position: "absolute", left: 0, right, bottom, display: "flex", flexDirection: "column", alignItems: "center", opacity: out }}>
      <div style={{ fontFamily: DISPLAY, fontSize: 21, letterSpacing: 2, color: C.cream, background: who === "RICK" ? C.ember : C.jadeDeep, border: `3px solid ${C.ink}`, borderRadius: 999, padding: "1px 14px 0", marginBottom: 12, boxShadow: `0 3px 0 ${C.ink}`, opacity: tagIn }}>
        {who}
      </div>
      <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "center", whiteSpace: "nowrap", transform: `scale(${0.9 + 0.1 * pop})`, opacity: Math.min(1, pop * 1.6) }}>
        {page.map((wd, i) => {
          const active = wd.s <= t && (i === page.length - 1 || page[i + 1].s > t);
          const said = wd.s <= t;
          const lift = active ? spring({ frame: frame - (wd.s / rate) * fps, fps, config: { damping: 12, stiffness: 300 } }) : 0;
          return (
            <span key={i} style={{ margin: "0 11px", display: "inline-block", transform: `translateY(${-6 * lift}px) scale(${1 + 0.1 * lift})`, opacity: said ? 1 : 0.72 }}>
              <Outlined sw={15}>
                <span style={{ fontFamily: DISPLAY, fontSize: 70, lineHeight: 1.05, color: active ? C.gold : "#fffaf0" }}>{wd.w}</span>
              </Outlined>
            </span>
          );
        })}
      </div>
    </div>
  );
};
