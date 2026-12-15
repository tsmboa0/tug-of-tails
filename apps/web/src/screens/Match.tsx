import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { fmtPct, fmtPrice, PERSONAS, type MatchView, type MatchResult, type Side } from "@tug/shared";
import { MatchSocket, apiUrl } from "../net/api";
import { ReplaySocket } from "../net/replay";
import type { Director, CommentaryLine } from "../game/director";
import { CgBadge, TokenImg } from "../components/bits";
import { sfx } from "../game/audio";
import { music } from "../game/music";
import { RotateGate } from "../components/RotateGate";
import { layout, needsRotate, useLayout } from "../lib/layout";
import { knowsMatch, loadRoster, picksFor } from "../lib/store";

/** How long the winners get to celebrate before the results card covers the arena. */
const CELEBRATE_MS = 5000;
/** Safety net if the finish never plays (e.g. the tab was in the background). */
const RESULT_FALLBACK_MS = 14000;

export interface MatchProps {
  id: string;
  director: Director;
  mySide: Side;
  /** Arrived from a shared link: not one of the two players. */
  spectator: boolean;
  /** Play a finished match back from its saved price log. */
  replay?: boolean;
  onHome: () => void;
  onPlay: () => void;
  onRematch: (m: MatchView, sameOpponent: boolean) => void;
  /** Opened someone else's open challenge: send them to the draft instead. */
  onJoinInstead: () => void;
  onToast: (s: string) => void;
}

export function MatchScreen({ id, director, mySide, spectator, replay, onHome, onPlay, onRematch, onJoinInstead, onToast }: MatchProps) {
  const lay = useLayout();
  const [partying, setPartying] = useState(false);
  const [m, setM] = useState<MatchView | null>(null);
  const [now, setNow] = useState(Date.now());
  const [line, setLine] = useState<CommentaryLine | null>(null);
  const [showResult, setShowResult] = useState(false);
  const [flash, setFlash] = useState<Record<string, "up" | "down">>({});
  const sock = useRef<{ close(): void } | null>(null);
  const cur = useRef<MatchView | null>(null);
  const bound = useRef(false);

  useEffect(() => {
    bound.current = false;
    setShowResult(false);
    setPartying(false);
    setLine(null);
    director.onLine = (l) => setLine(l);
    let resultTimer = 0;
    let fallback = 0;
    let ended = false;
    // the results card waits until the winners have had their moment
    const offParty = director.engine.on((e) => {
      if (e.kind !== "celebrate") return;
      setPartying(true);
      clearTimeout(resultTimer);
      resultTimer = window.setTimeout(() => setShowResult(true), CELEBRATE_MS);
    });
    const Socket = replay ? ReplaySocket : MatchSocket;
    const s = new Socket(id, (msg) => {
      if (msg.type === "state") {
        const prevPhase = cur.current?.phase;
        cur.current = msg.match;
        if (msg.match.phase === "lobby") {
          // the server hides all picks for now, so show your own from this browser's memory
          const own = picksFor(id);
          void loadRoster().then((r) => {
            if (cur.current?.phase === "lobby") director.setLineup(own.flatMap((t) => r.find((x) => x.id === t) ?? []), [], "idle");
          });
        } else if (!bound.current) {
          director.bindMatch(msg.match, mySide);
          bound.current = true;
        }
        director.applyState(msg.match, s.serverNow());
        if (msg.match.phase === "countdown" || msg.match.phase === "live") music.play("match");
        if (prevPhase !== "live" && msg.match.phase === "live") sfx.whistle();
        setM({ ...msg.match });
      } else if (msg.type === "tick" && cur.current) {
        const c = cur.current;
        c.prices = { ...c.prices, [msg.id]: msg.price };
        c.z = msg.z;
        c.pulls = msg.pulls;
        c.D = msg.D;
        c.rope = msg.rope;
        director.applyTick(c, msg);
        const dz = msg.z[msg.id] ?? 0;
        setFlash((f) => ({ ...f, [msg.id]: msg.price >= (c.baseline[msg.id] ?? 0) ? "up" : "down" }));
        window.setTimeout(() => setFlash((f) => {
          const n = { ...f };
          delete n[msg.id];
          return n;
        }), 700);
        void dz;
        setM({ ...c });
      } else if (msg.type === "result" && cur.current) {
        cur.current.result = msg.result;
        cur.current.escrow = msg.escrow;
        cur.current.phase = "done";
        director.finish(msg.result);
        setM({ ...cur.current });
        // the result is sent again once a stake settles on-chain; only the first one ends the match
        if (!ended) {
          ended = true;
          music.stop(0.4);
          fallback = window.setTimeout(() => setShowResult(true), RESULT_FALLBACK_MS);
        }
      } else if (msg.type === "event") {
        if (msg.kind === "joined") onToast("Your rival has joined! Get ready…");
        if (msg.kind === "void") onToast("Match void: live prices were unavailable. Nothing was lost.");
      } else if (msg.type === "error") {
        onToast(msg.message);
      }
    });
    sock.current = s;
    let raf = 0;
    let last = 0;
    const loop = (t: number) => {
      if (t - last > 90) {
        last = t;
        const sn = s.serverNow();
        setNow(sn);
        const c = cur.current;
        if (c) {
          director.clock(c, sn);
          if (c.phase === "live" && c.endAt) {
            const last10 = Math.min(1, Math.max(0, (12000 - (c.endAt - sn)) / 4000));
            music.set(Math.max(0.3 + Math.abs(c.rope) * 0.4, last10), last10);
          }
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(resultTimer);
      clearTimeout(fallback);
      offParty();
      s.close();
      director.onLine = null;
    };
  }, [id, director, mySide, onToast, replay]);

  // victory or defeat sting as the party starts, then back to the relaxed loop with the results
  const winner = m?.result?.winner;
  useEffect(() => {
    if (partying && winner) music.sting(winner === "draw" ? "draw" : winner === mySide ? "win" : "lose");
  }, [partying, winner, mySide]);
  useEffect(() => {
    if (showResult) music.play("menu");
  }, [showResult]);
  // draw the share card now, so it's ready the moment X asks for it
  useEffect(() => {
    if (winner) new Image().src = apiUrl(`/api/card/${id}.jpg`);
  }, [winner, id]);

  // matches are played sideways on phones; the waiting room stays upright so the link is easy to share
  const inScene = !!m && m.phase !== "lobby" && m.phase !== "void";
  useEffect(() => {
    layout.setWantLand(inScene);
    return () => layout.setWantLand(false);
  }, [inScene]);

  const strangersLobby = m?.phase === "lobby" && !knowsMatch(id);
  useEffect(() => {
    if (strangersLobby) onJoinInstead();
  }, [strangersLobby, onJoinInstead]);

  // countdown beeps
  const toStart = m?.phase === "countdown" && m.startAt ? m.startAt - now : null;
  const countNum = toStart !== null && toStart <= 3000 && toStart > 0 ? Math.ceil(toStart / 1000) : null;
  const lastBeep = useRef<number | null>(null);
  useEffect(() => {
    if (countNum && countNum !== lastBeep.current) {
      lastBeep.current = countNum;
      sfx.beep(false);
    }
  }, [countNum]);

  if (!m) return <div className="overlay-center"><div className="say">Connecting to the arena…</div></div>;

  const other: Side = mySide === "A" ? "B" : "A";
  const mine = m.teams[mySide];
  const theirs = m.teams[other];
  const persona = theirs?.persona ? PERSONAS.find((p) => p.id === theirs.persona) : null;
  const u = mySide === "A" ? m.rope : -m.rope;
  const myPull = m.pulls[mySide === "A" ? 0 : 1];
  const theirPull = m.pulls[mySide === "A" ? 1 : 0];
  const remaining = m.phase === "live" && m.endAt ? Math.max(0, (m.endAt - now) / 1000) : m.phase === "done" ? 0 : 60;
  const showVs = m.phase === "countdown" && toStart !== null && toStart > 3000;
  const sinceStart = m.startAt && m.phase === "live" ? now - m.startAt : 99999;

  // PvP lobby: waiting for a rival
  if (m.phase === "lobby") {
    const link = `${location.origin}/c/${m.id}`;
    const xText = encodeURIComponent(`I challenge you to Tug of Tails 🦎🪢 My five geckos vs yours, live prices pull the rope.`);
    return (
      <div className="waiting-wrap">
      <motion.div className="waiting panel" initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
        <h2>Challenge ready!</h2>
        <p style={{ margin: "8px 0 0", color: "#6b5443" }}>Send this link to a friend. The match starts the moment they lock in their five. Your picks stay hidden until then.</p>
        <div className="linkbox">
          <input readOnly value={link} onFocus={(e) => e.currentTarget.select()} />
          <button className="btn small jade" onClick={() => navigator.clipboard?.writeText(link).then(() => onToast("Link copied!"))}>
            Copy
          </button>
        </div>
        <div style={{ display: "flex", gap: 10, justifyContent: "center" }}>
          <a className="btn small sky" href={`https://x.com/intent/post?text=${xText}&url=${encodeURIComponent(link)}`} target="_blank" rel="noreferrer">
            Post on X
          </a>
          <button className="btn small cream" onClick={onHome}>
            Home
          </button>
        </div>
        {needsRotate(lay) && <p className="turn-hint">Turn your phone sideways once you've shared the link. The match starts the moment they lock in.</p>}
        <p style={{ marginTop: 14, fontSize: 13, color: "#6b5443" }}>Waiting for your rival…</p>
      </motion.div>
      </div>
    );
  }

  if (inScene && needsRotate(lay)) return <RotateGate scene={m.phase === "live" ? "live" : m.phase === "done" ? "done" : "start"} onForce={() => layout.force(true)} onBack={onHome} />;

  return (
    <>
      {/* HUD */}
      {(m.phase === "live" || m.phase === "countdown" || (m.phase === "done" && !partying && !showResult)) && !showVs && (
        <div className="hud-top">
          <TeamCard side="left" name={mine?.name ?? "You"} pull={myPull} ids={mine?.tokens ?? []} m={m} flash={flash} />
          <div className="clock">
            <div className={`time ${remaining <= 10 && m.phase === "live" ? "hot" : ""}`}>
              {Math.floor(Math.ceil(remaining) / 60)}:{String(Math.ceil(remaining) % 60).padStart(2, "0")}
            </div>
            <TugMeter u={u} />
          </div>
          <TeamCard side="right" name={theirs?.name ?? "Rival"} pull={theirPull} ids={theirs?.tokens ?? []} m={m} flash={flash} />
        </div>
      )}

      {/* VS screen */}
      <AnimatePresence>
        {showVs && (
          <motion.div className="overlay-center" key="vs" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, scale: 1.08 }} transition={{ duration: 0.25 }}>
            <div className="vs-wrap">
              <motion.div className="vs-team jade" initial={{ x: -260, rotate: -4 }} animate={{ x: 0, rotate: -2 }} transition={{ type: "spring", stiffness: 260, damping: 18 }}>
                <div className="vname">{mine?.name ?? "You"}</div>
                <div className="taunt">Team Jade</div>
                <div className="vs-logos">
                  {(mine?.tokens ?? []).map((id, i) => (
                    <motion.img key={id} src={m.tokens[id]?.image} alt={m.tokens[id]?.symbol} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.15 + i * 0.07, type: "spring", stiffness: 400, damping: 14 }} />
                  ))}
                </div>
              </motion.div>
              <motion.div className="vs-mark" initial={{ scale: 3, opacity: 0, rotate: -30 }} animate={{ scale: 1, opacity: 1, rotate: -8 }} transition={{ delay: 0.25, type: "spring", stiffness: 300, damping: 12 }}>
                VS
              </motion.div>
              <motion.div className="vs-team ember" initial={{ x: 260, rotate: 4 }} animate={{ x: 0, rotate: 2 }} transition={{ type: "spring", stiffness: 260, damping: 18 }}>
                <div className="vname">{theirs?.name ?? "Rival"}</div>
                <div className="taunt">{persona ? `“${persona.taunt}”` : "Team Ember"}</div>
                <div className="vs-logos">
                  {(theirs?.tokens ?? []).map((id, i) => (
                    <motion.img key={id} src={m.tokens[id]?.image} alt={m.tokens[id]?.symbol} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.15 + i * 0.07, type: "spring", stiffness: 400, damping: 14 }} />
                  ))}
                </div>
              </motion.div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* countdown */}
      <AnimatePresence mode="popLayout">
        {countNum && (
          <motion.div key={`c${countNum}`} className="overlay-center" initial={{ scale: 2.2, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.6, opacity: 0 }} transition={{ type: "spring", stiffness: 380, damping: 16 }}>
            <div className="count">{countNum}</div>
          </motion.div>
        )}
        {m.phase === "live" && sinceStart < 900 && (
          <motion.div key="pull" className="overlay-center" initial={{ scale: 2.4, opacity: 0, rotate: -12 }} animate={{ scale: 1, opacity: 1, rotate: -6 }} exit={{ scale: 1.6, opacity: 0 }} transition={{ type: "spring", stiffness: 300, damping: 14 }}>
            <div className="count pull">PULL!</div>
          </motion.div>
        )}
        {m.phase === "done" && m.result?.reason === "ko" && !partying && !showResult && (
          <motion.div key="ko" className="overlay-center" initial={{ scale: 3, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 1.5, opacity: 0 }} transition={{ delay: 0.3, type: "spring", stiffness: 260, damping: 12 }}>
            <div className="banner-ko">KO!</div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* commentary */}
      {m.phase !== "done" || !showResult ? (
        <div className="commentary">
          <AnimatePresence mode="popLayout">
            {line && !showVs && (
              <motion.div key={line.id} className={`say ${line.tone}`} initial={{ y: 30, opacity: 0, scale: 0.9 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ y: -20, opacity: 0 }} transition={{ type: "spring", stiffness: 400, damping: 22 }}>
                {line.text}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      ) : null}

      {/* enjoy the celebration; tap to skip ahead */}
      {m.phase === "done" && partying && !showResult && (
        <button className="skip-party" onClick={() => setShowResult(true)}>
          <motion.span className="chip" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.2 }}>
            Tap for results
          </motion.span>
        </button>
      )}

      {/* result */}
      <AnimatePresence>{showResult && m.result && <ResultCard m={m} r={m.result} mySide={mySide} spectator={spectator} onHome={onHome} onPlay={onPlay} onRematch={onRematch} />}</AnimatePresence>

      {m.phase === "void" && (
        <div className="waiting-wrap">
        <div className="waiting panel">
          <h2>Match void</h2>
          <p style={{ color: "#6b5443" }}>Live prices were unavailable, so this match didn't count. Any stake is refunded.</p>
          <button className="btn" onClick={onHome}>
            Back home
          </button>
        </div>
        </div>
      )}
      <div className="corner">
        <CgBadge />
      </div>
    </>
  );
}

/** Signed pull with one decimal; tiny values read as a plain 0.0. */
function pullText(v: number) {
  const r = Math.round(v * 10) / 10;
  return r === 0 ? "0.0" : `${r > 0 ? "+" : "−"}${Math.abs(r).toFixed(1)}`;
}
const pullClass = (v: number) => (Math.abs(v) < 0.05 ? "" : v > 0 ? "up" : "down");

function TeamCard({ side, name, pull, ids, m, flash }: { side: "left" | "right"; name: string; pull: number; ids: string[]; m: MatchView; flash: Record<string, "up" | "down"> }) {
  return (
    <div className={`team-card ${side}`}>
      <div className="tname">
        {side === "left" && <span className="team-dot" style={{ background: "var(--jade)" }} />}
        <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{name}</span>
        {side === "right" && <span className="team-dot" style={{ background: "var(--ember)" }} />}
        <span className={`pull num ${pullClass(pull)}`} title="Team pull: each gecko's move divided by its usual one-minute move">
          {pullText(pull)}
        </span>
      </div>
      <div className="mini-row">
        {ids.map((id) => {
          const t = m.tokens[id];
          const move = m.baseline[id] && m.prices[id] ? m.prices[id] / m.baseline[id] - 1 : 0;
          return (
            <span key={id} className={`mini ${flash[id] ? `flash-${flash[id]}` : ""}`}>
              <TokenImg src={t?.image ?? ""} size={20} />
              <span>{t?.symbol}</span>
              <span className={move > 0 ? "up" : move < 0 ? "down" : ""}>{m.phase === "countdown" ? "" : fmtPct(move)}</span>
            </span>
          );
        })}
      </div>
    </div>
  );
}

function TugMeter({ u }: { u: number }) {
  const x = 50 - u * 41; // knot moves toward the winning side (left = you)
  return (
    <div className="tugmeter" aria-label="Rope position">
      <div className="mudL" />
      <div className="mudR" />
      <div className="fill" style={u >= 0 ? { left: `${x}%`, right: "50%", background: "rgba(25,195,177,.55)" } : { left: "50%", right: `${100 - x}%`, background: "rgba(255,106,77,.55)" }} />
      <div className="center" />
      <div className="knot" style={{ left: `${x}%`, transition: "left .25s ease" }} />
    </div>
  );
}

function ResultCard({ m, r, mySide, spectator, onHome, onPlay, onRematch }: { m: MatchView; r: MatchResult; mySide: Side; spectator: boolean; onHome: () => void; onPlay: () => void; onRematch: (m: MatchView, same: boolean) => void }) {
  const won = r.winner === mySide;
  const draw = r.winner === "draw";
  const other: Side = mySide === "A" ? "B" : "A";
  const secs = Math.round(r.durationMs / 1000);
  const rows = (side: Side) => r.perToken.filter((p) => p.side === side);
  const mineName = m.teams[mySide]?.name ?? "You";
  const theirName = m.teams[other]?.name ?? "Rival";
  const shareText = useMemo(() => {
    const how = r.reason === "ko" ? ` (KO in ${secs}s)` : "";
    const s = spectator
      ? draw ? `${mineName} and ${theirName} drew on Tug of Tails 🦎🪢` : `${won ? mineName : theirName} dragged ${won ? theirName : mineName} into the mud${how} on Tug of Tails 🦎🪢`
      : draw ? `The rope snapped! Draw vs ${theirName} on Tug of Tails 🦎🪢` : won ? `My geckos dragged ${theirName} into the mud${how} on Tug of Tails 🦎🪢` : `${theirName} dragged my geckos into the mud on Tug of Tails 🦎🪢 Rematch incoming.`;
    return encodeURIComponent(s);
  }, [draw, won, spectator, mineName, theirName, r.reason, secs]);
  const settle = m.escrow?.settleTx;

  return (
    <motion.div className="result panel" initial={{ y: 120, opacity: 0, scale: 0.9 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ type: "spring", stiffness: 220, damping: 20 }} style={{ x: "-50%", translateY: "-50%" }}>
      <h1 className={draw ? "draw" : won ? "win" : "lose"}>{draw ? "DRAW!" : won ? (r.reason === "ko" ? "KNOCKOUT!" : "VICTORY!") : "MUD BATH!"}</h1>
      <div className="sub">
        {draw ? "The rope snapped. Nobody got muddy." : won ? `${mineName} beat ${theirName}` : `${theirName} beat ${mineName}`} · {r.reason === "ko" ? `KO at ${secs}s` : `by ${Math.abs(r.D).toFixed(1)} pull`}
        {m.escrow && m.escrow.stakeLamports > 0 && (
          <>
            {" "}
            · {draw ? "stakes refunded" : won ? `won the ${((m.escrow.stakeLamports * 2) / 1e9).toFixed(2)} SOL pot` : `lost ${(m.escrow.stakeLamports / 1e9).toFixed(2)} SOL`}
          </>
        )}
      </div>
      <div className="breakdown">
        {([mySide, other] as Side[]).map((side, k) => (
          <div key={side} className={`bd-col ${k === 0 ? "jade" : "ember"}`}>
            <h3>
              <span>{k === 0 ? mineName : theirName}</span>
              <span>{pullText(r.pulls[side === "A" ? 0 : 1])}</span>
            </h3>
            {rows(side).map((p) => {
              const t = m.tokens[p.id];
              return (
                <div key={p.id} className={`bd-row ${r.mvp === p.id ? "mvp" : ""}`}>
                  <TokenImg src={t?.image ?? ""} size={24} />
                  <div>
                    {t?.symbol}
                    {r.mvp === p.id && <span className="crown">MVP</span>}
                    <div className="px num">
                      {fmtPrice(p.start)} → {fmtPrice(p.end)} · usual wiggle {(p.sigma1m * 100).toFixed(2)}%
                    </div>
                  </div>
                  <span className={`num ${p.move > 0 ? "up" : p.move < 0 ? "down" : ""}`}>{fmtPct(p.move)}</span>
                  <span className={`pz num ${pullClass(p.z)}`}>{pullText(p.z)}</span>
                </div>
              );
            })}
          </div>
        ))}
      </div>
      <div className="actions">
        {spectator ? (
          <button className="btn" onClick={onPlay}>
            Play your own
          </button>
        ) : (
          <button className="btn" onClick={() => onRematch(m, true)}>
            Rematch
          </button>
        )}
        {m.mode === "cpu" && !spectator && (
          <button className="btn jade" onClick={() => onRematch(m, false)}>
            New opponent
          </button>
        )}
        <a className="btn sky" href={`https://x.com/intent/post?text=${shareText}&url=${encodeURIComponent(`${location.origin}/s/${m.id}`)}`} target="_blank" rel="noreferrer">
          Share on X
        </a>
        <button className="btn cream" onClick={onHome}>
          Home
        </button>
      </div>
      <div className="proof">
        {settle && (
          <>
            Settled on Solana ✓{" "}
            <a href={`https://explorer.solana.com/tx/${settle}?cluster=devnet`} target="_blank" rel="noreferrer">
              view transaction
            </a>
            {" · "}
          </>
        )}
        Result hash {r.resultHash.slice(0, 16)}… ·{" "}
        <a href={apiUrl(`/api/match/${m.id}/log`)} target="_blank" rel="noreferrer">
          verify the price log
        </a>
      </div>
    </motion.div>
  );
}
