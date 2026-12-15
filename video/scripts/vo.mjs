// Prepares the voice lines in vo/ (01.wav … 28.wav, any audio format): trims the silence at both ends,
// evens out loudness, and, for a line longer than its time on screen, shortens long pauses inside it.
// Records each line's final length in src/vo.json (the video speeds a line up a little if it still runs over).
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";

const IN = process.env.VO_IN ?? process.env.VO_DIR ?? "vo";
const OUT = "public/vo";
const LINES = JSON.parse(fs.readFileSync(new URL("./lines.json", import.meta.url), "utf8"));
const MAX = Object.fromEntries(LINES.map((l) => [l.n, l.max]));
fs.mkdirSync(OUT, { recursive: true });
const files = fs.existsSync(IN) ? fs.readdirSync(IN).filter((n) => /\.(mp3|wav|m4a|ogg|flac|aac)$/i.test(n)) : [];
const trim = "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.04";
const ends = `${trim},areverse,${trim},areverse`;
/** Shortens every pause inside a line to about `keep` seconds by cutting out its middle. */
function shortenPauses(file, keep = 0.2) {
  const det = spawnSync("ffmpeg", ["-hide_banner", "-nostats", "-i", file, "-af", "silencedetect=noise=-40dB:d=0.26", "-f", "null", "-"], { encoding: "utf8" }).stderr;
  const gaps = [];
  let st = null;
  for (const row of det.split("\n")) {
    let m;
    if ((m = row.match(/silence_start: ([\d.]+)/))) st = +m[1];
    if ((m = row.match(/silence_end: ([\d.]+)/)) && st !== null) {
      if (+m[1] - st > keep + 0.03) gaps.push([st + keep / 2, +m[1] - keep / 2]);
      st = null;
    }
  }
  if (!gaps.length) return;
  const cut = gaps.map(([a, b]) => `between(t\\,${a.toFixed(3)}\\,${b.toFixed(3)})`).join("+");
  execFileSync("ffmpeg", ["-v", "error", "-y", "-i", file, "-af", `aselect=not(${cut}),asetpts=N/SR/TB`, `${file}.tmp.wav`]);
  fs.renameSync(`${file}.tmp.wav`, file);
}
const level = "loudnorm=I=-16:TP=-1.5:LRA=11";
const len = (f) => +execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f]).toString().trim();
const result = {};
const report = [];
for (const name of files.sort()) {
  // only names that start with the line number (03.wav, 03-rick.mp3) or say line03 count
  const num = name.match(/^(\d{1,2})(?!\d)/) ?? name.match(/line\D?(\d{1,2})(?!\d)/i);
  if (!num) continue;
  const n = String(+num[1]).padStart(2, "0");
  if (!MAX[n] || result[n]) continue;
  const out = `${OUT}/${n}.wav`;
  execFileSync("ffmpeg", ["-v", "error", "-y", "-i", `${IN}/${name}`, "-af", `${ends},${level}`, "-ar", "48000", "-ac", "2", out]);
  const natural = len(out);
  let dur = natural;
  if (natural > MAX[n]) {
    shortenPauses(out);
    dur = len(out);
  }
  result[n] = { dur: Math.round(dur * 1000) / 1000 };
  const speed = dur > MAX[n] ? dur / MAX[n] : 1;
  report.push({ n, natural, dur, max: MAX[n], speed });
}
fs.writeFileSync("src/vo.json", JSON.stringify(result, null, 1) + "\n");
const missing = LINES.map((l) => l.n).filter((n) => !result[n]);
console.log(`voice lines ready: ${Object.keys(result).length}/28` + (missing.length ? ` (missing: ${missing.join(", ")})` : ""));
for (const r of report) {
  const tag = r.speed > 1.2 ? "  TOO LONG" : r.speed > 1.08 ? "  sped up" : "";
  console.log(`  ${r.n}  ${r.natural.toFixed(2)}s` + (r.dur < r.natural - 0.01 ? ` → ${r.dur.toFixed(2)}s` : "         ").padEnd(10) + `  slot ${r.max.toFixed(1)}s  ${r.speed > 1 ? "×" + r.speed.toFixed(2) : "fits"}${tag}`);
}
