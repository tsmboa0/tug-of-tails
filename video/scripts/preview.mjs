// Renders chosen frames as stills (bundles once), for checking the layout.
import path from "node:path";
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";
const shots = [["cold", 8.4], ["title", 9.2], ["howto", 2.0], ["rule1", 8.2], ["rule2", 8.0], ["wiggle", 5.4], ["rule3", 6.6], ["modes", 4.8], ["kickoff", 19.0], ["swing", 5.4], ["zerebro", 3.9], ["tenleft", 3.9], ["climax", 13.75], ["verify", 6.0], ["stake", 5.0], ["escrow", 7.0], ["lost", 3.7], ["chain", 4.2], ["friends", 5.6], ["poster", 3.8], ["end", 5.8]];
const START = {}; let acc = 0; for (const [id, d] of shots) { START[id] = Math.round(acc * 60); acc += d; }
const want = (process.argv[2] ?? "cold:4.0,cold:7.0,title:0.6,title:4.0,howto:1.0,rule1:5.5,rule2:5.2,wiggle:3.6,rule3:4.0,modes:3.6,kickoff:1.5,kickoff:9.0,swing:2.0,climax:1.5,climax:5.5,climax:9.5,verify:4.0,stake:4.2,escrow:6.2,lost:2.2,chain:3.2,friends:4.2,poster:2.5,end:4.5").split(",");
const serveUrl = await bundle({ entryPoint: path.resolve("src/index.ts"), onProgress: () => {} });
const comp = await selectComposition({ serveUrl, id: "Demo" });
console.log("total", comp.durationInFrames, "frames =", (comp.durationInFrames / 60).toFixed(1), "s");
for (const w of want) {
  const [id, t] = w.split(":");
  const frame = START[id] + Math.round(+t * 60);
  await renderStill({ composition: comp, serveUrl, output: `out/prev/${id}-${t}.jpg`, frame, imageFormat: "jpeg", jpegQuality: 80 });
}
if (!process.argv[2]) {
  const th = await selectComposition({ serveUrl, id: "Thumb" });
  await renderStill({ composition: th, serveUrl, output: "out/thumbnail.png", frame: 0 });
}
console.log("done");
