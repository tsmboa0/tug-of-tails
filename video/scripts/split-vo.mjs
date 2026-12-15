// Cuts the two long ElevenLabs recordings (vo/rick.mp3, vo/val.mp3) into the numbered lines 01…28.
// It finds the pauses, then picks the ones that best fit the gaps between lines: long pauses score high,
// and each piece should be about as long as its text suggests, so a dramatic pause inside a line isn't cut.
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";

const DIR = process.env.VO_DIR ?? "vo";
const LINES = JSON.parse(fs.readFileSync(new URL("./lines.json", import.meta.url), "utf8"));
const AUDIO = /\.(mp3|wav|m4a|ogg|flac|aac)$/i;
const files = fs.existsSync(DIR) ? fs.readdirSync(DIR) : [];

for (const who of ["RICK", "VAL"]) {
  const name = files.find((f) => AUDIO.test(f) && new RegExp(who, "i").test(f));
  if (!name) continue;
  const src = `${DIR}/${name}`;
  const lines = LINES.filter((l) => l.who === who);
  const N = lines.length;
  const dur = +execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", src]).toString().trim();
  const det = spawnSync("ffmpeg", ["-hide_banner", "-nostats", "-i", src, "-af", "silencedetect=noise=-40dB:d=0.12", "-f", "null", "-"], { encoding: "utf8" }).stderr;
  const sil = [];
  let st = null;
  for (const row of det.split("\n")) {
    let m;
    if ((m = row.match(/silence_start: (-?[\d.]+)/))) st = Math.max(0, +m[1]);
    if ((m = row.match(/silence_end: ([\d.]+)/))) { sil.push({ a: st ?? 0, b: +m[1] }); st = null; }
  }
  if (st !== null) sil.push({ a: st, b: dur });
  let s0 = 0;
  let s1 = dur;
  if (sil.length && sil[0].a <= 0.05) s0 = sil[0].b;
  if (sil.length && sil[sil.length - 1].b >= dur - 0.05) s1 = sil[sil.length - 1].a;
  const cands = sil.filter((x) => x.a > s0 + 0.05 && x.b < s1 - 0.05).map((x) => ({ m: (x.a + x.b) / 2, L: x.b - x.a }));
  const M = cands.length;
  if (M < N - 1) {
    console.log(`${who}: found ${M + 1} pieces but expected ${N}. Regenerate with a clear pause between the lines.`);
    process.exitCode = 1;
    continue;
  }
  const chars = lines.map((l) => l.say.replace(/\[[^\]]*\]/g, "").trim().length);
  const total = chars.reduce((a, b) => a + b, 0);
  const exp = chars.map((c) => Math.max(0.45, (c / total) * (s1 - s0) * 0.85));
  const pen = (from, to, j) => Math.log(Math.max(to - from, 0.05) / exp[j]) ** 2;
  const NEG = -1e9;
  const best = Array.from({ length: N - 1 }, () => new Array(M).fill(NEG));
  const back = Array.from({ length: N - 1 }, () => new Array(M).fill(-1));
  for (let k = 0; k < M; k++) best[0][k] = 3 * cands[k].L - pen(s0, cands[k].m, 0);
  for (let j = 1; j < N - 1; j++)
    for (let k = j; k < M; k++)
      for (let q = j - 1; q < k; q++) {
        if (best[j - 1][q] === NEG) continue;
        const v = best[j - 1][q] + 3 * cands[k].L - pen(cands[q].m, cands[k].m, j);
        if (v > best[j][k]) { best[j][k] = v; back[j][k] = q; }
      }
  let bk = -1;
  let bv = NEG;
  for (let k = N - 2; k < M; k++) {
    if (best[N - 2][k] === NEG) continue;
    const v = best[N - 2][k] - pen(cands[k].m, s1, N - 1);
    if (v > bv) { bv = v; bk = k; }
  }
  const cuts = [];
  for (let j = N - 2, k = bk; j >= 0; k = back[j][k], j--) cuts.unshift(cands[k].m);
  const bounds = [s0, ...cuts, s1];
  console.log(`${who}: ${name} → ${N} lines`);
  lines.forEach((l, i) => {
    const a = Math.max(0, bounds[i] - 0.04);
    const b = Math.min(dur, bounds[i + 1] + 0.04);
    execFileSync("ffmpeg", ["-v", "error", "-y", "-i", src, "-ss", a.toFixed(3), "-to", b.toFixed(3), "-c:a", "pcm_s16le", `${DIR}/${l.n}.wav`]);
    const words = l.say.replace(/\[[^\]]*\]\s*/g, "");
    console.log(`  ${l.n}  ${(b - a).toFixed(1).padStart(4)}s  ${words.length > 60 ? words.slice(0, 57) + "…" : words}`);
  });
}
