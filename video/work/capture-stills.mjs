// Real screens from the live site at 1920x1080: staking with a throwaway devnet wallet, the settlement, Explorer, a challenge link.
import fs from "node:fs";
import { launch, sleep } from "/private/tmp/claude-501/s/239412144615/scratchpad/cdp.mjs";
const W = "https://tug-of-tails.vercel.app";
const B = await launch(9420);
const log = (...a) => console.log(...a);
try {
  const p = await B.page({ w: 1920, h: 1080 });
  await p.s("Page.addScriptToEvaluateOnNewDocument", { source: fs.readFileSync("tools/mockwallet.js", "utf8").replace('name: "Test Wallet"', 'name: "Devnet Wallet"') + ";localStorage.setItem('tot:name','Sticky Fingers');" });
  await p.go(W + "/");
  await p.click("Play for SOL"); await p.until("document.querySelectorAll('.card').length > 20", 20000); await sleep(800);
  for (const sym of ["SOL", "FARTCOIN", "PNUT", "TRUMP", "RAY"]) { await p.ev(`const c=[...document.querySelectorAll('.card')].find(c=>c.querySelector('.sym')?.textContent===${JSON.stringify(sym)}); c?.scrollIntoView({block:'center'}); c?.click(); return 1`); await sleep(250); }
  await p.ev("document.querySelector('.grid').scrollTop = 0; return 1");
  await p.click("Connect wallet"); await sleep(600); await p.click("Devnet Wallet");
  await p.until("/SOL/.test(document.querySelector('.wallet-btn .num')?.textContent||'')", 20000, "connected");
  await p.click("Get devnet SOL"); await p.until("/0\\.[5-9]|[1-9]\\./.test(document.querySelector('.stake-box .chip')?.textContent||'')", 60000, "funded");
  await sleep(2500); await p.shot("stake-panel"); log("stake panel");
  await p.click("& pull"); await p.until("location.pathname.startsWith('/m/')", 90000, "staked");
  await p.until("!!document.querySelector('.result')", 130000, "result");
  await p.until("document.querySelector('.proof')?.innerText.includes('Settled on Solana')", 60000, "settled"); await sleep(900);
  await p.shot("stake-result");
  const tx = await p.ev("[...document.querySelectorAll('.proof a')].find(a=>a.href.includes('explorer'))?.href"); log("settle tx:", tx);
  const outcome = await p.ev("document.querySelector('.result h1').innerText + ' | ' + document.querySelector('.result .sub').innerText"); log(outcome);
  const e = await B.page({ w: 1920, h: 1080 }); await e.go(tx); await sleep(9000); await e.shot("explorer-top");
  await e.ev("window.scrollBy(0, 900); return 1"); await sleep(1500); await e.shot("explorer-mid");
  await e.ev("window.scrollBy(0, 900); return 1"); await sleep(1500); await e.shot("explorer-low");
  const c = await B.page({ w: 1920, h: 1080 });
  await c.s("Page.addScriptToEvaluateOnNewDocument", { source: "localStorage.setItem('tot:name','Sticky Fingers');" });
  await c.go(W + "/challenge"); await c.until("document.querySelectorAll('.card').length > 20", 20000);
  for (const sym of ["SOL", "FARTCOIN", "PNUT", "TRUMP", "RAY"]) { await c.ev(`const x=[...document.querySelectorAll('.card')].find(x=>x.querySelector('.sym')?.textContent===${JSON.stringify(sym)}); x?.click(); return 1`); await sleep(200); }
  await c.click("Create challenge link"); await c.until("!!document.querySelector('.waiting .linkbox input')", 15000); await sleep(3500); await c.shot("challenge");
  fs.writeFileSync("stills/info.json", JSON.stringify({ tx, outcome }, null, 1));
  log("errors:", p.errors.slice(0, 3), c.errors.slice(0, 3));
} catch (err) { log("FAILED:", err.message); } finally { await B.close(); }
