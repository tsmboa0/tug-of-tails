// Frame-perfect recorder: headless Chrome on a virtual clock, frames piped straight into ffmpeg.
import { spawn } from "node:child_process";
import fs from "node:fs";
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const VCLOCK = fs.readFileSync(new URL("./vclock.js", import.meta.url), "utf8");

export async function launch(port = 9400) {
  const dir = `/private/tmp/claude-501/s/239412144615/scratchpad/rec-${port}`;
  fs.rmSync(dir, { recursive: true, force: true });
  const proc = spawn("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", ["--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, "--no-first-run", "--hide-scrollbars", "--mute-audio", "--disable-renderer-backgrounding", "--disable-background-timer-throttling", "--disable-backgrounding-occluded-windows", "--force-color-profile=srgb", "about:blank"], { stdio: "ignore" });
  let info;
  for (let i = 0; i < 60 && !info; i++) { await sleep(250); info = await fetch(`http://127.0.0.1:${port}/json/version`).then((r) => r.json()).catch(() => null); }
  const ws = new WebSocket(info.webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  let id = 0; const wait = new Map(); const subs = [];
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id) { const w = wait.get(m.id); wait.delete(m.id); m.error ? w.no(new Error(m.error.message)) : w.ok(m.result); } else subs.forEach((f) => f(m)); };
  const send = (method, params = {}, sessionId) => new Promise((ok, no) => { const i = ++id; wait.set(i, { ok, no }); ws.send(JSON.stringify({ id: i, method, params, sessionId })); });

  async function page({ w = 1920, h = 1080, scale = 1, phone = false, virtual = true } = {}) {
    const { browserContextId } = await send("Target.createBrowserContext");
    const { targetId } = await send("Target.createTarget", { url: "about:blank", browserContextId, newWindow: true });
    const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
    const s = (m, p) => send(m, p, sessionId);
    const errors = [];
    subs.push((m) => { if (m.sessionId !== sessionId) return; if (m.method === "Runtime.exceptionThrown") errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text); if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") errors.push(m.params.args.map((a) => a.value ?? a.description).join(" ").slice(0, 300)); });
    await s("Page.enable"); await s("Runtime.enable");
    await s("Emulation.setFocusEmulationEnabled", { enabled: true });
    await s("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: scale, mobile: phone, screenOrientation: w > h ? { type: "landscapePrimary", angle: 90 } : { type: "portraitPrimary", angle: 0 } });
    if (phone) { await s("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 }); await s("Emulation.setEmitTouchEventsForMouse", { enabled: true, configuration: "mobile" }); }
    if (virtual) await s("Page.addScriptToEvaluateOnNewDocument", { source: VCLOCK });
    const ev = async (expression) => { const r = await s("Runtime.evaluate", { expression: `(async()=>{${/\breturn\b/.test(expression) ? expression : `return (${expression})`}})()`, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); return r.result.value; };
    const P = {
      errors, s, ev,
      go: async (url) => { await s("Page.navigate", { url }); await sleep(1500); },
      /** Let virtual time run at roughly real speed until a condition holds. */
      pump: async (cond, maxMs = 20000) => { const t = Date.now(); while (Date.now() - t < maxMs) { await ev("window.__vtick(1000/60); return 1"); await sleep(12); if (!cond || (await ev(cond))) return true; } throw new Error("pump timeout: " + cond); },
      /** Advance virtual time without recording (skips ahead). */
      skip: async (seconds, fps = 60) => { for (let i = 0; i < seconds * fps; i++) await ev("window.__vtick(1000/60); return 1"); },
      click: async (text) => ev(`const b=[...document.querySelectorAll('button,a,[role=menuitem]')].find(x=>(x.textContent+' '+(x.getAttribute('aria-label')||'')).includes(${JSON.stringify(text)})); if(!b) throw new Error('no button: '+${JSON.stringify(text)}); b.click(); return 'ok';`),
      shot: async (file, opts = {}) => { const r = await s("Page.captureScreenshot", { format: file.endsWith(".png") ? "png" : "jpeg", quality: 94, ...opts }); fs.writeFileSync(file, Buffer.from(r.data, "base64")); return file; },
      /** Record `seconds` of virtual time at `fps` into an mp4. onFrame(i, tSec) can script actions. */
      record: async (file, seconds, { fps = 60, onFrame } = {}) => {
        const ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(fps), "-c:v", "mjpeg", "-i", "-", "-c:v", "libx264", "-preset", "medium", "-crf", "14", "-pix_fmt", "yuv420p", "-r", String(fps), "-movflags", "+faststart", file], { stdio: ["pipe", "inherit", "inherit"] });
        const n = Math.round(seconds * fps);
        const t0 = await ev("window.__vnow()");
        for (let i = 0; i < n; i++) {
          if (onFrame) await onFrame(i, i / fps);
          await ev(`window.__vtick(${1000 / fps}); await window.__flush(); return 1`);
          const r = await s("Page.captureScreenshot", { format: "jpeg", quality: 93 });
          if (!ff.stdin.write(Buffer.from(r.data, "base64"))) await new Promise((res) => ff.stdin.once("drain", res));
          if (i % 300 === 0) process.stderr.write(`  ${file.split("/").pop()} ${i}/${n}\n`);
        }
        ff.stdin.end();
        await new Promise((res, rej) => ff.on("close", (c) => (c === 0 ? res() : rej(new Error("ffmpeg " + c)))));
        return { t0 };
      },
    };
    return P;
  }
  return { page, close: async () => { await send("Browser.close").catch(() => {}); proc.kill(); } };
}
