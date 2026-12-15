import { useMemo, useState, type ReactNode } from "react";
import { motion } from "motion/react";
import { fmtPrice, TEAM_SIZE } from "@tug/shared";
import { Spark, TokenImg, wiggleLevel } from "../components/bits";
import type { RosterToken } from "../net/api";
import { playerName, setPlayerName } from "../lib/store";

type Tab = "all" | "meme" | "bluechip" | "movers";

export interface DraftProps {
  roster: RosterToken[];
  picks: string[];
  setPicks: (p: string[]) => void;
  title: string;
  subtitle: ReactNode;
  cta: string;
  ctaClass?: string;
  busy?: boolean;
  onLock: (team: string[], name: string) => void;
  onBack: () => void;
  extra?: ReactNode;
  exclude?: string[];
  /** Shown at the right end of the title row (the wallet button on wide screens). */
  headerRight?: ReactNode;
}

const WIGGLE = ["", "Calm", "Steady", "Lively", "Wild", "Wild"];

export function Draft(p: DraftProps) {
  const [tab, setTab] = useState<Tab>("all");
  const [q, setQ] = useState("");
  const [name, setName] = useState(playerName());

  const list = useMemo(() => {
    let l = p.roster.slice();
    if (tab === "meme") l = l.filter((t) => t.tags.includes("meme"));
    if (tab === "bluechip") l = l.filter((t) => t.tags.includes("bluechip"));
    if (tab === "movers") l = l.slice().sort((a, b) => Math.abs(b.momentum15m ?? (b.ch1h ?? 0) / 100) - Math.abs(a.momentum15m ?? (a.ch1h ?? 0) / 100));
    const qq = q.trim().toLowerCase();
    if (qq) l = l.filter((t) => t.symbol.toLowerCase().includes(qq) || t.name.toLowerCase().includes(qq));
    return l;
  }, [p.roster, tab, q]);

  const toggle = (id: string) => {
    if (p.picks.includes(id)) p.setPicks(p.picks.filter((x) => x !== id));
    else if (p.picks.length < TEAM_SIZE) p.setPicks([...p.picks, id]);
  };
  const random = () => {
    const pool = p.roster.filter((t) => !(p.exclude ?? []).includes(t.id)).map((t) => t.id);
    const out: string[] = [];
    while (out.length < TEAM_SIZE && pool.length) out.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    p.setPicks(out);
  };
  const byId = (id: string) => p.roster.find((t) => t.id === id);
  const ready = p.picks.length === TEAM_SIZE;

  return (
    <motion.div className="draft panel" initial={{ x: 80, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 80, opacity: 0 }} transition={{ type: "spring", stiffness: 210, damping: 24 }}>
      <div className="draft-head">
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <button className="iconbtn" onClick={p.onBack} aria-label="Back">
            <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden>
              <path d="M15 5l-7 7 7 7" fill="none" stroke="#2a1a10" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <h2>{p.title}</h2>
          {p.headerRight && <div className="head-right">{p.headerRight}</div>}
        </div>
        <p>{p.subtitle}</p>
        <div className="draft-tools">
          {(["all", "meme", "bluechip", "movers"] as Tab[]).map((t) => (
            <button key={t} className={`tab ${tab === t ? "on" : ""}`} onClick={() => setTab(t)}>
              {t === "all" ? "All" : t === "meme" ? "Memes" : t === "bluechip" ? "Blue chips" : "Movers"}
            </button>
          ))}
          <input className="search" placeholder="Search tokens" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </div>

      <div className="grid">
        {list.map((t) => {
          const slot = p.picks.indexOf(t.id);
          const ch = t.ch1h ?? 0;
          const lvl = wiggleLevel(t.sigma1m);
          const mover = t.momentum15m != null && Math.abs(t.momentum15m) > t.sigma1m * 4;
          return (
            <button key={t.id} className={`card ${slot >= 0 ? "sel" : ""}`} onClick={() => toggle(t.id)} aria-pressed={slot >= 0}>
              {slot >= 0 && <span className="slot-no">{slot + 1}</span>}
              {slot < 0 && mover && <span className="tagline-s">Moving</span>}
              <div className="row">
                <img className="logo-img" src={t.image} alt="" loading="lazy" />
                <div style={{ minWidth: 0 }}>
                  <div className="sym">{t.symbol}</div>
                  <div className="name">{t.name}</div>
                </div>
              </div>
              <div className="price">
                <span className="num">{fmtPrice(t.price)}</span>
                <span className={`ch num ${ch >= 0 ? "up" : "down"}`}>
                  {ch >= 0 ? "▲" : "▼"} {Math.abs(ch).toFixed(2)}% <span style={{ color: "#8a7462", fontSize: 10 }}>1H</span>
                </span>
              </div>
              <Spark className="spark" data={t.spark} up={(t.ch7d ?? 0) >= 0} />
              <div className="wiggle">
                <span>{WIGGLE[lvl]}</span>
                <span className="wiggle-bar" title={`Usually moves about ${(t.sigma1m * 100).toFixed(2)}% a minute`}>
                  {[1, 2, 3, 4, 5].map((i) => (
                    <i key={i} className={i <= lvl ? "on" : ""} />
                  ))}
                </span>
              </div>
            </button>
          );
        })}
        {!list.length && <div style={{ padding: 20, color: "#6b5443" }}>{p.roster.length ? "No tokens match." : "Loading live roster…"}</div>}
      </div>

      <div className="draft-foot">
        <div className="foot-row">
          <div className="bench" aria-label="Your team">
            {Array.from({ length: TEAM_SIZE }, (_, i) => {
              const t = byId(p.picks[i]);
              return (
                <div key={i + (t?.id ?? "")} className={`slot ${t ? "full" : ""}`} title={t ? `Remove ${t.symbol}` : `Slot ${i + 1}`} onClick={() => t && toggle(t.id)}>
                  {t ? <TokenImg src={t.image} size={42} /> : i + 1}
                </div>
              );
            })}
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button className="btn cream small" onClick={random}>
              🎲 Random
            </button>
            <button className="btn cream small" onClick={() => p.setPicks([])} disabled={!p.picks.length}>
              Clear
            </button>
          </div>
        </div>
        {p.extra}
        <div className="foot-row">
          <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13.5 }}>
            Your name
            <input
              className="name-input"
              value={name}
              maxLength={24}
              onChange={(e) => {
                setName(e.target.value);
                setPlayerName(e.target.value);
              }}
            />
          </label>
          <button className={`btn ${p.ctaClass ?? ""}`} disabled={!ready || p.busy} onClick={() => p.onLock(p.picks, name.trim() || "You")}>
            {p.busy ? "Working…" : ready ? p.cta : `Pick ${TEAM_SIZE - p.picks.length} more`}
          </button>
        </div>
      </div>
    </motion.div>
  );
}
