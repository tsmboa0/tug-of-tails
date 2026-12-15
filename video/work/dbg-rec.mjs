import { launch, sleep } from "./tools/rec.mjs";
const B = await launch(9402);
try {
  const p = await B.page();
  await p.go("http://127.0.0.1:5178/");
  for (let i = 0; i < 6; i++) {
    for (let k = 0; k < 60; k++) { await p.ev("window.__vtick(1000/60); return 1"); await sleep(10); }
    console.log(i, await p.ev("return JSON.stringify({fonts: document.fonts.status, labels: [...document.querySelectorAll('.stage svg text')].map(t=>t.textContent).filter(Boolean).slice(0,12), imgs: [...document.images].filter(i=>!i.complete).length + '/' + document.images.length, vt: Math.round(window.__vnow()), root: document.querySelector('#root')?.children.length})"));
  }
  console.log("errors:", p.errors.slice(0, 5));
  await p.shot("/private/tmp/claude-501/s/239412144615/scratchpad/shots/dbg.jpg");
} finally { await B.close(); }
