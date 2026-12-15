import React from "react";
import { AbsoluteFill, Audio, Easing, Img, OffthreadVideo, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { BODY, C, DISPLAY } from "./theme";
import { DUR, FPS, LINES, MATCH_FROM, START, TOTAL, clipTime, f, shotTime, talking, type ShotId } from "./timeline";
import { Box, Bug, Callout, Caption, KaraokeCaption, Logo, Outlined, Ring, RuleBadge, Stinger, Tape, hasWords, inOut, panel, ramp } from "./ui";
import data from "./data/match.json";

export { TOTAL };

const V = (p: string) => staticFile(p);
const FULL: React.CSSProperties = { width: 1920, height: 1080 };

/** Slow push-in or pull-out around a point. */
const Cam: React.FC<{ children: React.ReactNode; from?: number; to?: number; ox?: number; oy?: number; dur: number; delay?: number }> = ({ children, from = 1, to = 1, ox = 960, oy = 540, dur, delay = 0 }) => {
  const frame = useCurrentFrame();
  const s = from + (to - from) * ramp(frame, delay, delay + dur, 0, 1, inOut);
  return <AbsoluteFill style={{ transform: `scale(${s})`, transformOrigin: `${ox}px ${oy}px` }}>{children}</AbsoluteFill>;
};

const Flash: React.FC<{ a: number; b: number; rev?: boolean }> = ({ a, b, rev }) => {
  const frame = useCurrentFrame();
  const o = rev ? 1 - ramp(frame, a, b, 0, 1, Easing.linear) : ramp(frame, a, b, 0, 1, Easing.linear);
  return <AbsoluteFill style={{ background: "#fffaf0", opacity: o }} />;
};

const BlurArena: React.FC<{ dim?: number }> = ({ dim = 0.78 }) => (
  <AbsoluteFill style={{ overflow: "hidden" }}>
    <Img src={V("stills/arena.jpg")} style={{ ...FULL, filter: `blur(16px) brightness(${dim}) saturate(1.15)`, transform: "scale(1.1)" }} />
  </AbsoluteFill>
);

const Headline: React.FC<{ children: React.ReactNode; size?: number; delay?: number; color?: string }> = ({ children, size = 84, delay = 0, color = C.cream }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: frame - delay, fps, config: { damping: 11, stiffness: 160 } });
  return (
    <div style={{ transform: `scale(${s}) rotate(${(1 - s) * -6}deg)`, textAlign: "center" }}>
      <Outlined sw={size * 0.2}>
        <span style={{ fontFamily: DISPLAY, fontSize: size, color, lineHeight: 1.02, textShadow: `0 ${size * 0.08}px 0 ${C.ink}` }}>{children}</span>
      </Outlined>
    </div>
  );
};

// ---------------------------------------------------------------- shots
const Cold = () => (
  <AbsoluteFill>
    <Cam from={1} to={1.17} ox={880} oy={650} dur={DUR.cold}>
      <OffthreadVideo src={V("clips/s-cold.mp4")} muted style={FULL} />
    </Cam>
    <Bug />
    <Flash a={DUR.cold - 9} b={DUR.cold} />
  </AbsoluteFill>
);

const Title = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const z = spring({ frame: frame - 8, fps, config: { damping: 200 }, durationInFrames: f(2.6) });
  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <AbsoluteFill style={{ transform: `scale(${1.75 - 0.75 * z})`, transformOrigin: "960px 168px" }}>
        <OffthreadVideo src={V("clips/s-title.mp4")} muted style={FULL} />
      </AbsoluteFill>
      <Flash a={0} b={16} rev />
    </AbsoluteFill>
  );
};

const HowTo = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s2 = spring({ frame: frame - 14, fps, config: { damping: 200 } });
  return (
    <AbsoluteFill>
      <BlurArena />
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", flexDirection: "column", gap: 40 }}>
        <Headline size={168} delay={2}>HOW TO PLAY</Headline>
        <div style={{ ...panel, opacity: s2, transform: `translateY(${(1 - s2) * 30}px)`, padding: "14px 36px 16px", fontFamily: BODY, fontWeight: 900, fontSize: 40, color: C.ink }}>
          60 seconds · 5 geckos a side · live prices
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

const Rule1 = () => (
  <AbsoluteFill>
    <Cam from={1} to={1.05} ox={760} oy={720} dur={DUR.rule1}>
      <OffthreadVideo src={V("clips/s-rule1.mp4")} muted style={FULL} />
    </Cam>
    <RuleBadge n={1} title="PICK FIVE TOKENS" sub="memecoins · blue chips · tokenized stocks" top={56} />
    <Callout x={760} y={452} delay={f(4.95)} bg={C.gold}>each token becomes a gecko</Callout>
  </AbsoluteFill>
);

const Rule2 = () => (
  <AbsoluteFill>
    <OffthreadVideo src={V("clips/s-rule2.mp4")} muted style={FULL} />
    <Tape clipFrom={MATCH_FROM.rule2!} />
    <RuleBadge n={2} title="PRICES PULL THE ROPE" sub="60 seconds of live CoinGecko ticks" top={268} />
    <Callout x={560} y={500} delay={f(3.9)} bg={C.up} color={C.cream}>▲ price up → HEAVE</Callout>
    <Callout x={1360} y={500} delay={f(5.8)} bg={C.down} color={C.cream}>▼ price down → SLIP</Callout>
    <Bug />
  </AbsoluteFill>
);

const WiggleCard: React.FC<{ i: number; name: string; sub: string; wiggle: string; pull: number; color: string }> = ({ i, name, sub, wiggle, pull, color }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: frame - 10 - i * 9, fps, config: { damping: 14, stiffness: 150 } });
  const fill = ramp(frame, f(1.7) + i * 10, f(2.7) + i * 10, 0, pull / 2.5);
  const shown = fill * 2.5;
  const maxed = pull >= 2.5 && fill > 0.999;
  const stamp = spring({ frame: frame - (f(2.75) + i * 10), fps, config: { damping: 9, stiffness: 220 } });
  const stat = (label: string, value: string) => (
    <div style={{ flex: 1, background: C.cream2, border: `4px solid ${C.ink}`, borderRadius: 16, padding: "8px 14px 10px" }}>
      <div style={{ fontFamily: BODY, fontWeight: 800, fontSize: 22, color: C.inkSoft }}>{label}</div>
      <div style={{ fontFamily: DISPLAY, fontSize: 40, color: C.ink, lineHeight: 1.05 }}>{value}</div>
    </div>
  );
  return (
    <div style={{ ...panel, position: "relative", width: 660, padding: "0 0 26px", overflow: "visible", opacity: s, transform: `translateY(${(1 - s) * 70}px)` }}>
      <div style={{ height: 16, background: color, borderBottom: `5px solid ${C.ink}`, borderRadius: "20px 20px 0 0" }} />
      <div style={{ padding: "18px 32px 0" }}>
        <div style={{ fontFamily: DISPLAY, fontSize: 56, color: C.ink, lineHeight: 1 }}>{name}</div>
        <div style={{ fontFamily: BODY, fontWeight: 800, fontSize: 26, color: C.inkSoft, marginTop: 4 }}>{sub}</div>
        <div style={{ display: "flex", gap: 14, marginTop: 18 }}>
          {stat("price moves", "▲ 0.30%")}
          {stat("its usual wiggle", wiggle)}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 18, marginTop: 22 }}>
          <div style={{ fontFamily: DISPLAY, fontSize: 34, color: C.ink }}>PULL</div>
          <div style={{ flex: 1, height: 34, background: C.cream3, border: `4px solid ${C.ink}`, borderRadius: 99, overflow: "hidden" }}>
            <div style={{ width: `${fill * 100}%`, height: "100%", background: color }} />
          </div>
          <div style={{ fontFamily: DISPLAY, fontSize: 44, color: C.ink, width: 90, textAlign: "right" }}>+{shown.toFixed(1)}</div>
        </div>
      </div>
      {maxed && (
        <div style={{ position: "absolute", right: -26, top: -30, transform: `scale(${stamp}) rotate(12deg)`, background: C.gold, border: `5px solid ${C.ink}`, borderRadius: 16, padding: "6px 16px 8px", fontFamily: DISPLAY, fontSize: 38, color: C.ink, boxShadow: `0 6px 0 ${C.ink}` }}>
          MAX PULL!
        </div>
      )}
    </div>
  );
};

const Wiggle = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: frame - f(3.0), fps, config: { damping: 200 } });
  return (
    <AbsoluteFill>
      <BlurArena dim={0.7} />
      <AbsoluteFill style={{ alignItems: "center", paddingTop: 92, flexDirection: "column", gap: 46 }}>
        <Headline size={86}>SAME MOVE. DIFFERENT PULL.</Headline>
        <div style={{ display: "flex", gap: 48 }}>
          <WiggleCard i={0} name="BITCOIN" sub="calm: it rarely moves much" wiggle="0.10%" pull={2.5} color={C.jade} />
          <WiggleCard i={1} name="A MEMECOIN" sub="wild: it swings all the time" wiggle="0.60%" pull={0.5} color={C.ember} />
        </div>
        <div style={{ ...panel, opacity: s, transform: `translateY(${(1 - s) * 24}px)`, padding: "10px 30px 12px", fontFamily: BODY, fontWeight: 900, fontSize: 34, color: C.ink }}>
          pull = price move ÷ its usual wiggle
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

const Rule3 = () => (
  <AbsoluteFill>
    <Cam from={1.1} to={1.2} ox={860} oy={660} dur={DUR.rule3}>
      <OffthreadVideo src={V("clips/s-rule3.mp4")} muted style={FULL} />
    </Cam>
    <RuleBadge n={3} title="WIN THE TUG" sub="one minute, then the whistle" top={56} />
    <Callout x={560} y={330} delay={f(0.9)}>rope on your side at the whistle: WIN</Callout>
    <Callout x={1390} y={330} delay={f(4.4)} bg={C.gold}>into the mud first: KNOCKOUT</Callout>
    <Bug />
  </AbsoluteFill>
);

// homepage buttons, in home.mp4 pixels
export const BTN = { play: [696, 422, 206, 64], friend: [952, 422, 258, 64], sol: [1214, 422, 222, 64] } as const;
const MZ = 1.5;
const MO = [955, 440] as const;
const zx = (x: number) => MO[0] + (x - MO[0]) * MZ;
const zy = (y: number) => MO[1] + (y - MO[1]) * MZ;

const Modes = () => (
  <AbsoluteFill style={{ overflow: "hidden" }}>
    <AbsoluteFill style={{ transform: `scale(${MZ})`, transformOrigin: `${MO[0]}px ${MO[1]}px` }}>
      <OffthreadVideo src={V("clips/s-modes.mp4")} muted style={FULL} />
    </AbsoluteFill>
    <Ring x={zx(BTN.play[0])} y={zy(BTN.play[1])} w={BTN.play[2] * MZ} h={BTN.play[3] * MZ} delay={f(0.35)} />
    <Ring x={zx(BTN.friend[0])} y={zy(BTN.friend[1])} w={BTN.friend[2] * MZ} h={BTN.friend[3] * MZ} delay={f(1.45)} />
    <Ring x={zx(BTN.sol[0])} y={zy(BTN.sol[1])} w={BTN.sol[2] * MZ} h={BTN.sol[3] * MZ} delay={f(2.6)} />
  </AbsoluteFill>
);

const MatchShot: React.FC<{ id: ShotId; tapeUntil?: number }> = ({ id, tapeUntil }) => {
  const frame = useCurrentFrame();
  const from = MATCH_FROM[id]!;
  const now = from + clipTime(id, frame / FPS);
  const tapeOn = tapeUntil === undefined ? 1 : 1 - ramp(now, tapeUntil, tapeUntil + 0.4, 0, 1, Easing.linear);
  return (
    <AbsoluteFill>
      <OffthreadVideo src={V(`clips/s-${id}.mp4`)} muted style={FULL} />
      <div style={{ opacity: tapeOn }}>
        <Tape clipFrom={from} clipAt={(sec) => from + clipTime(id, sec)} />
      </div>
      <Bug />
    </AbsoluteFill>
  );
};

// the frozen result card: zoom to its proof line (y = 855 in the frame)
const VZ = 1.85;
const Verify = () => (
  <AbsoluteFill style={{ overflow: "hidden" }}>
    <Cam from={1} to={VZ} ox={960} oy={1080} dur={f(2.0)} delay={f(0.3)}>
      <Img src={V("stills/result-modal.png")} style={FULL} />
    </Cam>
    <Box x={960 - 168 * VZ} y={1080 + (864 - 1080) * VZ - 16 * VZ} w={336 * VZ} h={32 * VZ} delay={f(2.5)} />
    <Callout x={960} y={1080 + (864 - 1080) * VZ + 96} delay={f(2.9)} bg={C.gold} size={32}>
      a hash of every price tick · anyone can check it
    </Callout>
  </AbsoluteFill>
);

// stake panel still: zoom toward the bottom-right corner so the whole panel stays in frame
const SZ = 1.25;
const sx = (x: number) => 1920 + (x - 1920) * SZ;
const sy = (y: number) => 1080 + (y - 1080) * SZ;
const Stake = () => (
  <AbsoluteFill style={{ overflow: "hidden" }}>
    <Cam from={1} to={SZ} ox={1920} oy={1080} dur={f(1.6)}>
      <Img src={V("stills/stake-panel.jpg")} style={FULL} />
    </Cam>
    <Ring x={sx(1417)} y={sy(906)} w={186 * SZ} h={34 * SZ} delay={f(1.3)} />
    <Ring x={sx(1595)} y={sy(906)} w={156 * SZ} h={40 * SZ} delay={f(2.2)} />
    <Ring x={sx(1737)} y={sy(1016)} w={298 * SZ} h={58 * SZ} delay={f(3.4)} />
  </AbsoluteFill>
);

const Coin: React.FC<{ size?: number; label?: string }> = ({ size = 90, label = "◎" }) => (
  <div style={{ width: size, height: size, borderRadius: 99, background: `radial-gradient(circle at 35% 30%, #ffe38a, ${C.gold} 55%, ${C.goldDeep})`, border: `5px solid ${C.ink}`, display: "grid", placeItems: "center", fontFamily: DISPLAY, fontSize: size * 0.42, color: C.ink, boxShadow: `0 5px 0 ${C.ink}` }}>
    {label}
  </div>
);

const Escrow = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const pop = (d: number) => spring({ frame: frame - d, fps, config: { damping: 13, stiffness: 170 } });
  const fly = (d: number) => ramp(frame, d, d + f(0.7), 0, 1, inOut);
  const pL = fly(f(0.9));
  const pR = fly(f(1.15));
  const full = spring({ frame: frame - f(1.9), fps, config: { damping: 10, stiffness: 200 } });
  const side = (x: number, who: string, s: number) => (
    <div style={{ position: "absolute", left: x - 170, top: 292, width: 340, ...panel, padding: "22px 0 26px", display: "flex", flexDirection: "column", alignItems: "center", gap: 14, transform: `scale(${s})` }}>
      <div style={{ fontFamily: DISPLAY, fontSize: 46, color: C.ink }}>{who}</div>
      <div style={{ fontFamily: BODY, fontWeight: 900, fontSize: 34, color: C.inkSoft }}>stakes 0.05 SOL</div>
    </div>
  );
  const outcome = (x: number, d: number, bg: string, text: string, crossed?: boolean) => {
    const s = pop(d);
    return (
      <div style={{ position: "absolute", left: x, top: 640, transform: `translateX(-50%) scale(${s})`, ...panel, background: bg, padding: "12px 26px 14px", fontFamily: DISPLAY, fontSize: 38, color: crossed ? C.ink : C.cream, whiteSpace: "nowrap", textDecoration: crossed ? "line-through" : undefined, textDecorationThickness: 5 }}>
        {text}
      </div>
    );
  };
  return (
    <AbsoluteFill style={{ background: `linear-gradient(180deg, ${C.dusk}, ${C.sky})` }}>
      <AbsoluteFill style={{ opacity: 0.35 }}>
        <BlurArena dim={0.9} />
      </AbsoluteFill>
      <div style={{ position: "absolute", top: 56, left: 0, right: 0, display: "flex", justifyContent: "center" }}>
        <Headline size={80}>THE STAKES SIT ON-CHAIN</Headline>
      </div>
      {side(330, "YOU", pop(f(0.2)))}
      {side(1590, "THE RIVAL", pop(f(0.35)))}
      {/* vault */}
      <div style={{ position: "absolute", left: 960 - 230, top: 236, width: 460, ...panel, background: C.ink, border: `6px solid ${C.ink}`, padding: "26px 0 30px", display: "flex", flexDirection: "column", alignItems: "center", gap: 10, transform: `scale(${pop(f(0.05)) * (1 + 0.06 * Math.sin(Math.min(1, full) * Math.PI))})` }}>
        <div style={{ position: "relative", width: 96, height: 92 }}>
          <div style={{ position: "absolute", left: 18, top: 0, width: 60, height: 62, borderRadius: "30px 30px 0 0", border: `12px solid ${C.gold}`, borderBottom: "none" }} />
          <div style={{ position: "absolute", left: 0, top: 40, width: 96, height: 52, borderRadius: 12, background: C.gold }} />
        </div>
        <div style={{ fontFamily: DISPLAY, fontSize: 46, color: C.cream }}>ESCROW PROGRAM</div>
        <div style={{ fontFamily: "Menlo, monospace", fontSize: 20, color: C.cream3 }}>4MNu…DCcj · Solana devnet</div>
        <div style={{ fontFamily: DISPLAY, fontSize: 52, color: C.gold, transform: `scale(${full})` }}>0.10 SOL</div>
      </div>
      {/* coins flying in */}
      {pL < 1 && (
        <div style={{ position: "absolute", left: 330 + (960 - 330) * pL - 45, top: 380 - Math.sin(pL * Math.PI) * 150 - 45, opacity: frame > f(0.9) ? 1 : 0 }}>
          <Coin />
        </div>
      )}
      {pR < 1 && (
        <div style={{ position: "absolute", left: 1590 + (960 - 1590) * pR - 45, top: 380 - Math.sin(pR * Math.PI) * 150 - 45, opacity: frame > f(1.15) ? 1 : 0 }}>
          <Coin />
        </div>
      )}
      {outcome(620, f(3.2), C.up, "✓ pay the winner")}
      {outcome(1080, f(4.3), C.jadeDeep, "↺ refund both")}
      {outcome(1470, f(5.4), C.cream3, "send it anywhere else", true)}
    </AbsoluteFill>
  );
};

const Lost = () => (
  <AbsoluteFill style={{ overflow: "hidden" }}>
    <Cam from={1} to={1.3} ox={960} oy={250} dur={f(1.4)}>
      <Img src={V("stills/stake-result.jpg")} style={FULL} />
    </Cam>
    <Ring x={960 + 173 * 1.3} y={250 + 47 * 1.3} w={112 * 1.3} h={22 * 1.3} delay={f(0.9)} />
  </AbsoluteFill>
);

// Solana Explorer, logs of the settle instruction
const XZ = 1.4;
const ex = (x: number) => 1880 + (x - 1880) * XZ;
const ey = (y: number) => 800 + (y - 800) * XZ;
const Chain = () => (
  <AbsoluteFill style={{ overflow: "hidden", background: "#111" }}>
    <Cam from={1} to={XZ} ox={1880} oy={800} dur={f(1.4)}>
      <Img src={V("stills/explorer-mid.jpg")} style={FULL} />
    </Cam>
    <Box x={ex(978)} y={ey(762)} w={(1855 - 978) * XZ} h={(830 - 762) * XZ} delay={f(1.4)} />
    <Callout x={ex(1400)} y={ey(762) - 74} delay={f(1.8)} bg={C.gold} size={32}>
      settle + result hash, recorded on Solana
    </Callout>
  </AbsoluteFill>
);

const Phone: React.FC<{ src: string; x: number; y: number; w: number; delay: number }> = ({ src, x, y, w, delay }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: frame - delay, fps, config: { damping: 15, stiffness: 120 } });
  const h = (w * 2532) / 1170;
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w + 28, height: h + 28, borderRadius: 66, background: C.ink, padding: 14, boxShadow: "0 30px 60px rgba(0,0,0,0.45)", transform: `translateX(${(1 - s) * -900}px) rotate(${(1 - s) * -10 - 3}deg)` }}>
      <Img src={V(src)} style={{ width: w, height: h, borderRadius: 52, display: "block" }} />
    </div>
  );
};

const Friends = () => (
  <AbsoluteFill style={{ overflow: "hidden" }}>
    <Cam from={1.05} to={1.18} ox={1500} oy={740} dur={DUR.friends}>
      <Img src={V("stills/challenge.jpg")} style={FULL} />
    </Cam>
    <Phone src="stills/join-phone.jpg" x={250} y={70} w={370} delay={f(1.3)} />
    <Callout x={1130} y={300} delay={f(2.6)} bg={C.gold} size={34}>
      picks stay hidden until both lock in
    </Callout>
  </AbsoluteFill>
);

const Poster = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: frame - 4, fps, config: { damping: 14, stiffness: 140 } });
  return (
    <AbsoluteFill>
      <BlurArena dim={0.62} />
      <div style={{ position: "absolute", left: 960 - 560, top: 120, width: 1120, transform: `translateY(${(1 - s) * 500}px) rotate(${(1 - s) * 6}deg)`, ...panel, background: "#fffdf7", overflow: "hidden", padding: 0 }}>
        <Img src={V("stills/card.jpg")} style={{ width: 1110, height: (1110 * 630) / 1200, display: "block" }} />
        <div style={{ padding: "14px 26px 18px", borderTop: `4px solid ${C.ink}` }}>
          <div style={{ fontFamily: BODY, fontWeight: 800, fontSize: 24, color: C.inkSoft }}>tug-of-tails.vercel.app</div>
          <div style={{ fontFamily: BODY, fontWeight: 900, fontSize: 30, color: C.ink }}>Sticky Fingers won at Tug of Tails</div>
        </div>
      </div>
      <Callout x={1500} y={150} delay={f(1.0)} bg={C.gold} size={32}>
        Share on X → this card shows under your link
      </Callout>
    </AbsoluteFill>
  );
};

const End = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: frame - 2, fps, config: { damping: 10, stiffness: 150 } });
  const t = spring({ frame: frame - f(1.9), fps, config: { damping: 200 } });
  const u = spring({ frame: frame - f(2.6), fps, config: { damping: 200 } });
  const chip = (text: string) => (
    <div style={{ ...panel, padding: "8px 22px 10px", fontFamily: BODY, fontWeight: 900, fontSize: 26, color: C.ink, boxShadow: `0 6px 0 ${C.ink}` }}>{text}</div>
  );
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ overflow: "hidden" }}>
        <OffthreadVideo src={V("clips/s-end.mp4")} muted style={{ ...FULL, filter: "blur(14px) brightness(0.62) saturate(1.2)", transform: "scale(1.1)" }} />
      </AbsoluteFill>
      <AbsoluteFill style={{ alignItems: "center", paddingTop: 70, flexDirection: "column" }}>
        <div style={{ transform: `scale(${s})` }}>
          <Logo size={150} />
        </div>
        <div style={{ marginTop: 26, opacity: t, transform: `translateY(${(1 - t) * 20}px)` }}>
          <Outlined sw={11}>
            <span style={{ fontFamily: DISPLAY, fontSize: 52, color: C.cream }}>Pick five tokens. The market pulls the rope.</span>
          </Outlined>
        </div>
        <div style={{ marginTop: 26, opacity: u, transform: `scale(${0.8 + 0.2 * u})`, ...panel, background: C.gold, padding: "12px 40px 14px", fontFamily: DISPLAY, fontSize: 54, color: C.ink }}>
          tug-of-tails.vercel.app
        </div>
        <div style={{ marginTop: 34, display: "flex", gap: 18, opacity: u }}>
          {chip("Data by CoinGecko API")}
          {chip("Escrow on Solana devnet")}
          {chip("Open source: github.com/tsmboa0/tug-of-tails")}
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

const SHOT_VIEW: Record<ShotId, React.FC> = {
  cold: Cold,
  title: Title,
  howto: HowTo,
  rule1: Rule1,
  rule2: Rule2,
  wiggle: Wiggle,
  rule3: Rule3,
  modes: Modes,
  kickoff: () => <MatchShot id="kickoff" />,
  swing: () => <MatchShot id="swing" />,
  zerebro: () => <MatchShot id="zerebro" />,
  tenleft: () => <MatchShot id="tenleft" />,
  climax: () => <MatchShot id="climax" tapeUntil={65.6} />,
  verify: Verify,
  stake: Stake,
  escrow: Escrow,
  lost: Lost,
  chain: Chain,
  friends: Friends,
  poster: Poster,
  end: End,
};

/** Karaoke captions (a few words at a time); set KARAOKE=0 when rendering for the full-sentence captions. */
const KARAOKE = process.env.REMOTION_KARAOKE !== "0";

const STINGERS: ShotId[] = ["howto", "kickoff", "swing", "zerebro", "tenleft", "climax", "stake", "friends", "end"];
const STING = 24;

// where captions sit, so they never cover what matters
const CAPTION_BOTTOM: Partial<Record<ShotId, number>> = { rule2: 116, kickoff: 116, swing: 116, zerebro: 116, tenleft: 116, climax: 116, cold: 104, rule3: 96 };

// ---------------------------------------------------------------- audio
const Sfx: React.FC<{ at: number; name: string; vol?: number }> = ({ at, name, vol = 1 }) => (
  <Sequence from={Math.max(0, at)} durationInFrames={f(4)} layout="none">
    <Audio src={V(`audio/${name}.wav`)} volume={vol} />
  </Sequence>
);

const Music: React.FC<{ name: string; from: number; to: number; trim?: number; base: number; duck?: number; fadeIn?: number; fadeOut?: number; loop?: boolean }> = ({ name, from, to, trim = 0, base, duck = 0.38, fadeIn = 0, fadeOut = 0, loop }) => (
  <Sequence from={from} durationInFrames={to - from} layout="none">
    <Audio
      src={V(`audio/${name}.wav`)}
      trimBefore={trim}
      loop={loop}
      volume={(fr) => {
        const fi = fadeIn ? Math.min(1, fr / fadeIn) : 1;
        const fo = fadeOut ? Math.min(1, Math.max(0, (to - from - fr) / fadeOut)) : 1;
        return base * fi * fo * (1 - (1 - duck) * talking(from + fr));
      }}
    />
  </Sequence>
);

/** Sounds the game itself made during the match, at the moments it made them. */
function matchSfx() {
  const out: { at: number; name: string; vol: number }[] = [];
  for (const id of Object.keys(MATCH_FROM) as ShotId[]) {
    const from = MATCH_FROM[id]!;
    const to = from + clipTime(id, DUR[id] / FPS);
    let lastHeave = -1;
    let lastSlip = -1;
    for (const e of data.sfx) {
      if (e.t < from || e.t >= to - 0.05) continue;
      const at = START[id] + f(shotTime(id, e.t - from));
      if (e.kind === "heave") {
        if (e.t - lastHeave < 0.14) continue;
        lastHeave = e.t;
        out.push({ at, name: `heave-${e.k < 0.45 ? 1 : e.k < 0.8 ? 2 : 3}`, vol: 0.55 });
      } else if (e.kind === "slip") {
        if (e.t - lastSlip < 0.14) continue;
        lastSlip = e.t;
        out.push({ at, name: "slip", vol: 0.3 });
      } else if (e.kind === "thud") out.push({ at, name: "thud", vol: 0.8 });
      else if (e.kind === "whistle") out.push({ at, name: "whistle", vol: 0.5 });
      else if (e.kind === "dive") out.push({ at, name: "dive", vol: 0.8 });
      else if (e.kind === "splash") out.push({ at, name: "splash", vol: 0.95 });
      else if (e.kind === "cheer") out.push({ at, name: "cheer", vol: 0.6 });
    }
  }
  return out;
}

const SoundTrack = () => {
  const s = START;
  const climaxWhistle = s.climax + f(shotTime("climax", 65.68 - 62.4));
  const celebrate = s.climax + f(shotTime("climax", 69.22 - 62.4));
  const k = (t: number) => s.kickoff + f(shotTime("kickoff", t));
  const cues: { at: number; name: string; vol?: number }[] = [
    // cold open: the knockout
    { at: s.cold + f(3.9), name: "thud", vol: 0.9 },
    { at: s.cold + f(4.47), name: "dive", vol: 0.85 },
    { at: s.cold + f(5.2), name: "splash", vol: 1 },
    { at: s.cold + f(6.15), name: "splash", vol: 0.7 },
    { at: s.cold + f(7.45), name: "cheer", vol: 0.8 },
    { at: s.title - f(0.3), name: "whoosh", vol: 0.9 },
    { at: s.title + f(0.1), name: "sting-win", vol: 0.75 },
    // how to play
    { at: s.howto + f(0.05), name: "pop", vol: 0.8 },
    { at: s.rule1, name: "pop", vol: 0.8 },
    { at: s.rule1 + f(0.73), name: "select", vol: 0.6 },
    { at: s.rule1 + f(1.67), name: "select", vol: 0.6 },
    { at: s.rule1 + f(2.62), name: "select", vol: 0.6 },
    { at: s.rule1 + f(3.58), name: "select", vol: 0.6 },
    { at: s.rule1 + f(4.52), name: "lockin", vol: 0.6 },
    { at: s.rule2, name: "pop", vol: 0.8 },
    { at: s.rule2 + f(3.9), name: "pop", vol: 0.6 },
    { at: s.rule2 + f(5.8), name: "pop", vol: 0.6 },
    { at: s.wiggle + f(0.15), name: "pop", vol: 0.7 },
    { at: s.wiggle + f(2.75), name: "thud", vol: 0.6 },
    { at: s.rule3, name: "pop", vol: 0.8 },
    { at: s.rule3 + f(4.5), name: "thud", vol: 0.85 },
    { at: s.rule3 + f(5.07), name: "dive", vol: 0.7 },
    { at: s.rule3 + f(5.8), name: "splash", vol: 0.9 },
    { at: s.modes + f(0.4), name: "pop", vol: 0.6 },
    { at: s.modes + f(1.5), name: "pop", vol: 0.6 },
    { at: s.modes + f(2.65), name: "pop", vol: 0.6 },
    // kickoff countdown and whistle (played by the screen, not the engine)
    { at: k(2.62), name: "beep", vol: 0.45 },
    { at: k(3.62), name: "beep", vol: 0.45 },
    { at: k(4.62), name: "beep", vol: 0.45 },
    { at: k(5.6), name: "whistle", vol: 0.5 },
    // proof and stakes
    { at: s.verify + f(2.5), name: "pop", vol: 0.6 },
    { at: s.stake + f(1.3), name: "pop", vol: 0.5 },
    { at: s.stake + f(2.2), name: "pop", vol: 0.5 },
    { at: s.stake + f(3.4), name: "lockin", vol: 0.6 },
    { at: s.escrow + f(0.9), name: "select", vol: 0.7 },
    { at: s.escrow + f(1.15), name: "select", vol: 0.7 },
    { at: s.escrow + f(1.9), name: "lockin", vol: 0.8 },
    { at: s.escrow + f(3.2), name: "pop", vol: 0.6 },
    { at: s.escrow + f(4.3), name: "pop", vol: 0.6 },
    { at: s.escrow + f(5.4), name: "slip", vol: 0.6 },
    { at: s.lost + f(0.1), name: "splash", vol: 0.5 },
    { at: s.chain + f(1.4), name: "pop", vol: 0.6 },
    { at: s.friends + f(1.3), name: "whoosh", vol: 0.8 },
    { at: s.friends + f(2.6), name: "pop", vol: 0.6 },
    { at: s.poster + f(0.05), name: "whoosh", vol: 0.7 },
    { at: s.poster + f(0.4), name: "cheer", vol: 0.5 },
    { at: s.end + f(0.05), name: "sting-win", vol: 0.85 },
    ...STINGERS.map((id) => ({ at: START[id] - STING / 2, name: "whoosh", vol: 0.5 })),
    ...matchSfx(),
  ];
  return (
    <>
      {/* music: the game's own soundtrack */}
      <Music name="bed-final" from={s.cold} to={s.title} base={0.3} duck={0.6} fadeOut={f(0.4)} />
      <Music name="bed-menu" from={s.title} to={s.kickoff + f(0.4)} base={0.7} fadeIn={f(0.2)} fadeOut={f(0.5)} />
      <Music name="bed-match" from={s.kickoff} to={s.tenleft + f(0.2)} base={0.62} fadeIn={f(0.4)} fadeOut={f(0.25)} />
      <Music name="bed-final" from={s.tenleft} to={climaxWhistle + f(0.3)} base={0.68} fadeOut={f(0.3)} />
      <Sfx at={celebrate} name="sting-win" vol={0.9} />
      <Music name="bed-menu" from={celebrate + f(1.6)} to={TOTAL} trim={f(20)} base={0.62} fadeIn={f(1.2)} fadeOut={f(1.6)} />
      {cues.map((c, i) => (
        <Sfx key={i} at={c.at} name={c.name} vol={c.vol} />
      ))}
      {/* the commentary, when it has been recorded */}
      {LINES.filter((l) => l.audio).map((l) => (
        <Sequence key={l.n} from={l.from} durationInFrames={l.len + f(0.5)} layout="none">
          <Audio src={V(`vo/${l.n}.wav`)} playbackRate={l.rate} />
        </Sequence>
      ))}
    </>
  );
};

export const Demo: React.FC = () => (
  <AbsoluteFill style={{ background: C.ink }}>
    {(Object.keys(SHOT_VIEW) as ShotId[]).map((id) => {
      const View = SHOT_VIEW[id];
      return (
        <Sequence key={id} from={START[id]} durationInFrames={DUR[id]} premountFor={f(1)}>
          <View />
        </Sequence>
      );
    })}
    {STINGERS.map((id) => (
      <Sequence key={`st-${id}`} from={START[id] - STING / 2} durationInFrames={STING}>
        <Stinger len={STING} />
      </Sequence>
    ))}
    {LINES.map((l) => (
      <Sequence key={`cap-${l.n}`} from={l.from} durationInFrames={l.len}>
        {KARAOKE && l.audio && hasWords(l.n) ? (
          <KaraokeCaption n={l.n} who={l.who} len={l.len} rate={l.rate} bottom={CAPTION_BOTTOM[l.shot] ?? 60} right={l.shot === "stake" ? 660 : l.shot === "rule1" ? 560 : 0} />
        ) : (
          <Caption who={l.who} text={l.text} len={l.len} bottom={CAPTION_BOTTOM[l.shot] ?? 60} right={l.shot === "stake" ? 660 : l.shot === "rule1" ? 560 : 0} />
        )}
      </Sequence>
    ))}
    <SoundTrack />
  </AbsoluteFill>
);
