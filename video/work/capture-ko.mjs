// A real knockout (match tJBvGBxihp, KO at 32 s), replayed from its price log, recorded around the KO moment.
import { launch, sleep } from "./tools/rec.mjs";
const B = await launch(9411);
try {
  const p = await B.page();
  await p.go("http://127.0.0.1:5178/m/tJBvGBxihp?replay=1&player=1&side=A");
  await sleep(7000);
  await p.skip(5.6 + 32 - 5.5);
  await p.record("clips/ko.mp4", 12);
  console.log("ko done", p.errors.slice(0, 3));
} finally { await B.close(); }
