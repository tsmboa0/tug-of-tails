// The friend's side of a challenge link, on a phone.
import { launch, sleep } from "/private/tmp/claude-501/s/239412144615/scratchpad/cdp.mjs";
const B = await launch(9422);
try {
  const p = await B.page({ w: 390, h: 844, phone: true, scale: 3 });
  await p.go("https://tug-of-tails.vercel.app/c/75TDEygjsa");
  await p.until("document.querySelectorAll('.card').length > 10", 20000); await sleep(2500);
  await p.shot("join-phone");
  console.log("join:", await p.ev("document.querySelector('.draft-head')?.innerText.replace(/\\s+/g,' ').slice(0,120)"), p.errors.slice(0, 3));
} finally { await B.close(); }
