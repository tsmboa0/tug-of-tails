// Injected before the app loads: time only moves when the recorder says so.
(() => {
  const wallStart = Date.now();
  const realTimeout = window.setTimeout.bind(window);
  let vt = 0;
  let seq = 0;
  const timers = new Map();
  let rafs = [];
  performance.now = () => vt;
  Date.now = () => wallStart + vt;
  window.setTimeout = (fn, ms = 0, ...args) => { const id = ++seq; timers.set(id, { at: vt + Math.max(0, +ms || 0), fn, args, every: 0 }); return id; };
  window.setInterval = (fn, ms = 0, ...args) => { const id = ++seq; const every = Math.max(1, +ms || 0); timers.set(id, { at: vt + every, fn, args, every }); return id; };
  window.clearTimeout = window.clearInterval = (id) => void timers.delete(id);
  window.requestAnimationFrame = (fn) => { const id = ++seq; rafs.push([id, fn]); return id; };
  window.cancelAnimationFrame = (id) => { rafs = rafs.filter(([i]) => i !== id); };
  // motion falls back to JS animations, which follow the virtual clock
  delete Element.prototype.animate;
  window.__vtick = (ms) => {
    const end = vt + ms;
    for (;;) {
      let next = null;
      for (const [id, t] of timers) if (t.at <= end && (!next || t.at < next[1].at)) next = [id, t];
      if (!next) break;
      const [id, t] = next;
      vt = Math.max(vt, t.at);
      if (t.every) t.at += t.every;
      else timers.delete(id);
      try { typeof t.fn === "function" ? t.fn(...t.args) : (0, eval)(t.fn); } catch (e) { console.error(e); }
    }
    vt = end;
    const run = rafs;
    rafs = [];
    for (const [, fn] of run) { try { fn(vt); } catch (e) { console.error(e); } }
  };
  window.__vnow = () => vt;
  // let React finish its work (it schedules through MessageChannel) before a frame is captured
  window.__flush = (n = 3) => new Promise((r) => { const ch = new MessageChannel(); let k = 0; ch.port1.onmessage = () => (++k < n ? ch.port2.postMessage(0) : r()); ch.port2.postMessage(0); });
  window.__realTimeout = realTimeout;
  window.__log = [];
  addEventListener("tot:engine", (e) => __log.push({ t: vt, src: "engine", ...e.detail }));
  addEventListener("tot:replay", (e) => { const m = e.detail; __log.push({ t: vt, src: "replay", type: m.type, phase: m.match?.phase, id: m.id, price: m.price, z: m.z?.[m.id], D: m.D, rope: m.rope }); });
  // CSS animations run on real time, so recordings turn them off
  addEventListener("DOMContentLoaded", () => { const st = document.createElement("style"); st.textContent = "*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}"; document.head.appendChild(st); });
})();
