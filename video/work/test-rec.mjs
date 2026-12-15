import { launch } from "./tools/rec.mjs";
const B = await launch(9401);
try {
  const p = await B.page();
  await p.go("http://127.0.0.1:5178/");
  await p.pump("document.fonts.status === 'loaded' && [...document.querySelectorAll('.stage svg text')].some(t => t.textContent === 'SOL') && [...document.images].filter(i => i.loading !== 'lazy').every(i => i.complete)", 30000);
  await p.skip(3);
  const t = Date.now();
  await p.record("clips/test-home.mp4", 2);
  console.log("2s recorded in", ((Date.now() - t) / 1000).toFixed(1) + "s real time", "| errors:", p.errors.slice(0, 3));
} finally { await B.close(); }
