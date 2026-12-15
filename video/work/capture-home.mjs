// Records the three core clips on the virtual clock: homepage, drafting the team, and the real match replay.
import fs from "node:fs";
import { launch, sleep } from "./tools/rec.mjs";
const W = "http://127.0.0.1:5178";
const READY = "document.fonts.status === 'loaded' && [...document.images].filter(i => i.loading !== 'lazy').every(i => i.complete)";
const B = await launch(9412);
const only = process.argv[2];
try {
  if (!only || only === "home") {
    const p = await B.page();
    await p.go(W + "/");
    await p.pump(READY + " && [...document.querySelectorAll('.stage svg text')].some(t => t.textContent === 'SOL')", 40000);
    await sleep(4000); // token colours come from the logos
    await p.skip(2.5);
    await p.record("clips/home.mp4", 20);
    console.log("home done", p.errors.slice(0, 3));
  }
  if (!only || only === "draft") {
    const p = await B.page();
    await p.go(W + "/");
    await p.ev("localStorage.setItem('tot:name', 'Sticky Fingers'); return 1");
    await p.go(W + "/play");
    await p.pump(READY + " && document.querySelectorAll('.card').length > 20", 40000);
    await sleep(3000);
    await p.skip(1);
    const order = ["SOL", "FARTCOIN", "PNUT", "TRUMP", "RAY"];
    const at = { 40: 0, 92: 1, 144: 2, 196: 3, 248: 4 };
    await p.record("clips/draft.mp4", 7.5, {
      onFrame: async (i) => {
        if (!(i in at)) return;
        const sym = order[at[i]];
        await p.ev(`const c = [...document.querySelectorAll('.card')].find(c => c.querySelector('.sym')?.textContent === ${JSON.stringify(sym)}); if (!c) throw new Error('no card ${sym}'); c.scrollIntoView({ block: 'center' }); c.click(); return 1`);
      },
    });
    console.log("draft done", p.errors.slice(0, 3));
  }
  if (!only || only === "match") {
    const p = await B.page();
    await p.go(W + "/m/DSYjjgfKyz?replay=1&player=1&side=A");
    await sleep(6000); // logos load in real time; the virtual clock is still at the VS screen
    const r = await p.record("clips/match.mp4", 78);
    const log = await p.ev("JSON.stringify(window.__log)");
    fs.writeFileSync("match-events.json", JSON.stringify({ t0: r.t0, fps: 60, events: JSON.parse(log) }, null, 1));
    console.log("match done", p.errors.slice(0, 3));
  }
} finally {
  await B.close();
}
