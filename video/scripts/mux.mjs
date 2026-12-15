// Puts a freshly rendered soundtrack (out/audio.wav) onto the rendered video without re-rendering the pictures.
// Two-pass loudness matching to -14 LUFS, the level YouTube and X play at.
import { execFileSync, spawnSync } from "node:child_process";
const out = process.argv[2] ?? "out/tug-of-tails-demo-final.mp4";
const target = "I=-14:TP=-1.5:LRA=11";
const pass1 = spawnSync("ffmpeg", ["-hide_banner", "-nostats", "-i", "out/audio.wav", "-af", `loudnorm=${target}:print_format=json`, "-f", "null", "-"], { encoding: "utf8" });
const at = pass1.stderr.lastIndexOf("{");
const m = JSON.parse(pass1.stderr.slice(at, pass1.stderr.indexOf("}", at) + 1));
const norm = `loudnorm=${target}:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true,alimiter=limit=0.8:attack=4:release=60:level=false`;
execFileSync("ffmpeg", ["-v", "error", "-y", "-i", process.env.VIDEO ?? "out/tug-of-tails-demo.mp4", "-i", "out/audio.wav", "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-af", norm, "-c:a", "aac", "-b:a", "256k", "-ar", "48000", "-movflags", "+faststart", "-shortest", out], { stdio: "inherit" });
console.log("wrote", out, `(measured ${m.input_i} LUFS before matching)`);
