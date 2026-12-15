import vo from "./vo.json";

export const FPS = 60;
export const f = (s: number) => Math.round(s * FPS);

// shot list, in order (seconds)
const SHOT_LIST = [
  ["cold", 8.4],
  ["title", 9.2],
  ["howto", 2.0],
  ["rule1", 8.2],
  ["rule2", 8.0],
  ["wiggle", 5.4],
  ["rule3", 6.6],
  ["modes", 4.8],
  ["kickoff", 19.0],
  ["swing", 5.4],
  ["zerebro", 3.9],
  ["tenleft", 3.9],
  ["climax", 13.75],
  ["verify", 6.0],
  ["stake", 5.0],
  ["escrow", 7.0],
  ["lost", 3.7],
  ["chain", 4.2],
  ["friends", 5.6],
  ["poster", 3.8],
  ["end", 5.8],
] as const;

export type ShotId = (typeof SHOT_LIST)[number][0];
export const SHOTS = SHOT_LIST.map(([id]) => id);
export const START = {} as Record<ShotId, number>;
export const DUR = {} as Record<ShotId, number>;
let acc = 0;
for (const [id, d] of SHOT_LIST) {
  START[id] = f(acc);
  DUR[id] = f(acc + d) - f(acc);
  acc += d;
}
export const TOTAL = f(acc);

// where each match shot starts inside match.mp4 (seconds)
export const MATCH_FROM: Partial<Record<ShotId, number>> = {
  rule2: 20.0,
  kickoff: 0,
  swing: 35.9,
  zerebro: 46.1,
  tenleft: 55.4,
  climax: 62.4,
};

// stretches of footage that play slower: the VS screen at half speed, the final dump in slow motion
const SLOW: Partial<Record<ShotId, { from: number; to: number; rate: number }[]>> = {
  kickoff: [{ from: 0, to: 2.6, rate: 0.5 }],
  climax: [{ from: 0.4, to: 3.28, rate: 0.7 }],
};
/** Seconds into the shot at which its footage reaches t seconds of the original recording. */
export function shotTime(id: ShotId, t: number) {
  let out = t;
  for (const s of SLOW[id] ?? []) {
    const inside = Math.min(Math.max(t - s.from, 0), s.to - s.from);
    out += inside / s.rate - inside;
  }
  return out;
}
/** Seconds of the original recording on screen tau seconds into the shot. */
export function clipTime(id: ShotId, tau: number) {
  if (!SLOW[id]) return tau;
  let lo = 0;
  let hi = tau;
  for (let i = 0; i < 30; i++) {
    const mid = (lo + hi) / 2;
    if (shotTime(id, mid) < tau) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

export type Who = "RICK" | "VAL";
interface LineSpec { n: string; who: Who; shot: ShotId; at: number; max: number; text: string }

const LINE_SPECS: LineSpec[] = [
  { n: "01", who: "RICK", shot: "cold", at: 0.6, max: 4.3, text: "They're slipping… they're slipping… INTO THE MUD!" },
  { n: "02", who: "VAL", shot: "cold", at: 5.95, max: 2.3, text: "That's what happens when your coins dump." },
  { n: "03", who: "RICK", shot: "title", at: 0.75, max: 8.0, text: "Welcome to Tug of Tails! Five geckos a side. Every gecko is a live Solana token, and real CoinGecko prices do the pulling." },
  { n: "04", who: "VAL", shot: "howto", at: 0.2, max: 1.6, text: "Here's how it works." },
  { n: "05", who: "VAL", shot: "rule1", at: 0.2, max: 7.9, text: "One. Pick five tokens. Memecoins, blue chips, even tokenized stocks. Each one becomes a gecko, wearing its colours." },
  { n: "06", who: "VAL", shot: "rule2", at: 0.2, max: 7.75, text: "Two. For sixty seconds, live prices tick in. Token goes up, its gecko heaves. Token goes down, it slips." },
  { n: "07", who: "VAL", shot: "wiggle", at: 0.15, max: 5.3, text: "Every gecko is measured against its own usual wiggle. So Bitcoin can beat a memecoin." },
  { n: "08", who: "VAL", shot: "rule3", at: 0.2, max: 6.2, text: "Three. Rope on your side at the whistle wins. Drag them into the mud first, and it's a knockout." },
  { n: "09", who: "RICK", shot: "modes", at: 0.3, max: 4.2, text: "Play the CPU for free, challenge a friend with a link, or put SOL on it!" },
  { n: "10", who: "RICK", shot: "kickoff", at: 0.1, max: 3.5, text: "Tonight: Sticky Fingers… versus… Degen Dex!" },
  { n: "11", who: "VAL", shot: "kickoff", at: 3.7, max: 4.2, text: "Degen Dex only drafts memecoins. Bold strategy." },
  { n: "12", who: "RICK", shot: "kickoff", at: 8.05, max: 0.9, text: "PULL!" },
  { n: "13", who: "RICK", shot: "kickoff", at: 10.35, max: 2.0, text: "FARTCOIN with the early surge!" },
  { n: "14", who: "VAL", shot: "kickoff", at: 12.45, max: 6.3, text: "Every chip on that tape is a real CoinGecko price tick. That's not animation. That's the market." },
  { n: "15", who: "RICK", shot: "swing", at: 0.8, max: 4.5, text: "WIF surges, Degen Dex take the lead! PEANUT pulls it straight back!" },
  { n: "16", who: "VAL", shot: "zerebro", at: 0.6, max: 3.1, text: "And ZEREBRO puts Degen Dex back in front." },
  { n: "17", who: "RICK", shot: "tenleft", at: 0.2, max: 3.6, text: "Ten seconds left… Degen Dex are hanging on…" },
  { n: "18", who: "RICK", shot: "climax", at: 0.55, max: 4.1, text: "WIF DUMPS! VINE DUMPS! Sticky Fingers rip it back!" },
  { n: "19", who: "RICK", shot: "climax", at: 4.7, max: 3.0, text: "And it's OVER! INTO THE MUD!" },
  { n: "20", who: "VAL", shot: "verify", at: 0.25, max: 5.5, text: "Every match keeps its full price log, with a hash, so anyone can check the result." },
  { n: "21", who: "RICK", shot: "stake", at: 0.2, max: 4.6, text: "Want stakes? Connect a wallet, grab free devnet SOL, and stake." },
  { n: "22", who: "VAL", shot: "escrow", at: 0.2, max: 6.6, text: "Both stakes sit in a Solana escrow program. The referee can only pay a player, or refund both." },
  { n: "23", who: "VAL", shot: "lost", at: 0.25, max: 3.3, text: "We lost. The escrow paid the house. Fair's fair." },
  { n: "24", who: "VAL", shot: "chain", at: 0.2, max: 3.6, text: "And the result's fingerprint is written on-chain." },
  { n: "25", who: "RICK", shot: "friends", at: 0.2, max: 5.2, text: "Challenge a friend with a link. Your picks stay secret until they lock in." },
  { n: "26", who: "VAL", shot: "poster", at: 0.3, max: 2.6, text: "And every win becomes a poster." },
  { n: "27", who: "RICK", shot: "end", at: 0.3, max: 1.5, text: "Tug of Tails!" },
  { n: "28", who: "VAL", shot: "end", at: 1.8, max: 3.6, text: "Pick five tokens. The market pulls the rope." },
];

const VO = vo as Record<string, { dur: number } | undefined>;

export interface Line extends LineSpec { from: number; len: number; rate: number; audio: boolean }
/** Recorded lines play at their real length; a line that runs long is sped up a little to fit its slot. */
export const LINES: Line[] = LINE_SPECS.map((l) => {
  const rec = VO[l.n];
  const rate = rec && rec.dur > l.max ? Math.min(1.2, rec.dur / l.max) : 1;
  const len = f((rec ? rec.dur / rate : l.max) + 0.15);
  return { ...l, from: START[l.shot] + f(l.at), len, rate, audio: !!rec };
});

/** 1 while someone is talking, easing in and out, for ducking the music. */
export function talking(frame: number) {
  let v = 0;
  for (const l of LINES) {
    const a = l.from - 6;
    const b = l.from + l.len + 4;
    if (frame < a - 10 || frame > b + 14) continue;
    const up = Math.min(1, Math.max(0, (frame - (a - 10)) / 10));
    const down = Math.min(1, Math.max(0, (b + 14 - frame) / 14));
    v = Math.max(v, Math.min(up, down));
  }
  return v;
}
