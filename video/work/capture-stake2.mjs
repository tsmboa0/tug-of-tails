// Stakes on the live site until a win (max 3 tries, one faucet), then captures the result and its Explorer page.
import fs from "node:fs";
import { launch, sleep } from "/private/tmp/claude-501/s/239412144615/scratchpad/cdp.mjs";
const W = "https://tug-of-tails.vercel.app";
const PICKS = ["SOL", "FARTCOIN", "PNUT", "TRUMP", "RAY"];
const B = await launch(9421);
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
try {
  const p = await B.page({ w: 1920, h: 1080 });
  await p.s("Page.addScriptToEvaluateOnNewDocument", { source: fs.readFileSync("tools/mockwallet.js", "utf8").replace('name: "Test Wallet"', 'name: "Devnet Wallet"') + ";localStorage.setItem('tot:name','Sticky Fingers');" });
  await p.go(W + "/");
  const pick = async () => {
    await p.until("document.querySelectorAll('.card').length > 20", 20000); await sleep(600);
    await p.click("Clear").catch(() => {}); await sleep(300);
    for (const sym of PICKS) { await p.ev(`const c=[...document.querySelectorAll('.card')].find(c=>c.querySelector('.sym')?.textContent===${JSON.stringify(sym)}); c?.scrollIntoView({block:'center'}); c?.click(); return 1`); await sleep(250); }
    await p.ev("document.querySelector('.grid').scrollTop = 0; return 1"); await sleep(400);
  };
  await p.click("Play for SOL"); await pick();
  await p.click("Connect wallet"); await sleep(600); await p.click("Devnet Wallet");
  await p.until("/SOL/.test(document.querySelector('.wallet-btn .num')?.textContent||'')", 20000, "connected");
  await p.click("Get devnet SOL"); await p.until("/0\\.[5-9]|[1-9]\\./.test(document.querySelector('.stake-box .chip')?.textContent||'')", 60000, "funded");
  await sleep(2500); await p.shot("stake-panel");
  for (let attempt = 1; attempt <= 3; attempt++) {
    if (attempt > 1) { await p.click("Home"); await sleep(1200); await p.click("Play for SOL"); await pick(); await sleep(800); }
    await p.click("& pull"); await p.until("location.pathname.startsWith('/m/')", 90000, "staked");
    await p.until("!!document.querySelector('.result')", 140000, "result");
    await p.until("document.querySelector('.proof')?.innerText.includes('Settled on Solana')", 60000, "settled"); await sleep(1200);
    const outcome = await p.ev("document.querySelector('.result h1').innerText + ' | ' + document.querySelector('.result .sub').innerText");
    log(`attempt ${attempt}:`, outcome);
    if (!/won/.test(outcome) && attempt < 3) continue;
    await p.shot("stake-result");
    const tx = await p.ev("[...document.querySelectorAll('.proof a')].find(a=>a.href.includes('explorer'))?.href");
    const match = await p.ev("location.pathname.split('/')[2]");
    const e = await B.page({ w: 1920, h: 1080 }); await e.go(tx); await sleep(9000); await e.shot("explorer-top");
    await e.ev("window.scrollBy(0, 900); return 1"); await sleep(1500); await e.shot("explorer-mid");
    fs.writeFileSync("stills2/info.json", JSON.stringify({ tx, match, outcome, attempt }, null, 1));
    log("tx", tx);
    break;
  }
  log("errors:", p.errors.slice(0, 3));
} catch (err) { log("FAILED:", err.message); } finally { await B.close(); }
