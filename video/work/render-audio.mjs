// Renders the game's own soundtrack and sound effects offline, straight from its code.
import fs from "node:fs";
import { launch, sleep } from "/private/tmp/claude-501/s/239412144615/scratchpad/cdp.mjs";
const B = await launch(9430);
try {
  const p = await B.page();
  await p.go("http://127.0.0.1:5178/?dev=music");
  await sleep(1500);
  const files = await p.ev(`
    const { Kit, STYLES, playSting } = await import('/src/game/music.ts');
    const { sfx } = await import('/src/game/audio.ts');
    const SR = 48000;
    const noiseFor = (ctx) => { const b = ctx.createBuffer(1, SR * 2, SR), d = b.getChannelData(0); let b0 = 0, b1 = 0, b2 = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; b0 = .99765 * b0 + w * .099046; b1 = .963 * b1 + w * .2965164; b2 = .57 * b2 + w * 1.0526913; d[i] = (b0 + b1 + b2 + w * .1848) * .18; } return b; };
    const wav = (buf) => { const ch = buf.numberOfChannels, n = buf.length, dv = new DataView(new ArrayBuffer(44 + n * ch * 2)); const w = (o, s) => [...s].forEach((c, i) => dv.setUint8(o + i, c.charCodeAt(0))); w(0, 'RIFF'); dv.setUint32(4, 36 + n * ch * 2, true); w(8, 'WAVE'); w(12, 'fmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, ch, true); dv.setUint32(24, SR, true); dv.setUint32(28, SR * ch * 2, true); dv.setUint16(32, ch * 2, true); dv.setUint16(34, 16, true); w(36, 'data'); dv.setUint32(40, n * ch * 2, true); const cs = [...Array(ch).keys()].map((c) => buf.getChannelData(c)); let o = 44; for (let i = 0; i < n; i++) for (let c = 0; c < ch; c++) { dv.setInt16(o, Math.max(-1, Math.min(1, cs[c][i])) * 32767, true); o += 2; } let s = '', u = new Uint8Array(dv.buffer); for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };
    const out = {};
    const music = async (name, secs, fill) => { const ctx = new OfflineAudioContext(2, Math.ceil(SR * secs), SR); const g = ctx.createGain(); g.gain.value = 0.5; g.connect(ctx.destination); fill(new Kit(ctx, g, noiseFor(ctx)), ctx); out[name] = wav(await ctx.startRendering()); };
    const style = STYLES.find((s) => s.id === 'mambo');
    const bars = (cue, k, push, from, count, kit, t0 = 0.05) => { const [a, z] = style.bpm[cue]; const d = 60 / (a + (z - a) * push) / 4; for (let n = 0; n < count * 16; n++) style.step(cue, from + Math.floor(n / 16), n % 16, t0 + n * d + (n % 2 ? d * style.swing : 0), k, kit); return count * 16 * d; };
    await music('bed-menu', 82, (kit) => bars('menu', 0, 0, 0, 33, kit));
    await music('bed-match', 70, (kit) => bars('match', 0.5, 0, 0, 34, kit));
    await music('bed-final', 16, (kit) => bars('match', 1, 1, 4, 9, kit));
    await music('sting-win', 3, (kit) => playSting('win', 0.05, kit));
    const fx = async (name, secs, fn) => { const ctx = new OfflineAudioContext(2, Math.ceil(SR * secs), SR); const master = ctx.createGain(); master.gain.value = 0.55; master.connect(ctx.createDynamicsCompressor()).connect(ctx.destination); Object.assign(sfx, { ctx, master, noiseBuf: noiseFor(ctx), enabled: true, crowdGain: null, crowdFilter: null }); fn(sfx); out[name] = wav(await ctx.startRendering()); };
    await fx('whistle', 1, (s) => s.whistle());
    await fx('beep', 0.4, (s) => s.beep(false));
    for (const k of [1, 2, 3]) await fx('heave-' + k, 0.5, (s) => s.heave(0.5 + k * 0.15));
    await fx('slip', 0.5, (s) => s.slip(0.7));
    await fx('splash', 1.4, (s) => s.splash());
    await fx('cheer', 2.4, (s) => { s.noise(1.8, 0.22, 'bandpass', 900, 1400, 0.6); for (let i = 0; i < 12; i++) { const f = 1400 + Math.random() * 500, d = i * 0.11 + Math.random() * 0.08; s.tone(f, 0.05, 'sine', 0.1, f * 1.3, d); s.tone(f * 1.1, 0.05, 'sine', 0.08, f * 1.4, d + 0.07); } });
    await fx('thud', 0.6, (s) => s.thud());
    await fx('dive', 0.8, (s) => s.dive());
    await fx('select', 0.4, (s) => s.select());
    await fx('lockin', 0.7, (s) => s.lockIn());
    await fx('pop', 0.3, (s) => s.pop());
    await fx('whoosh', 0.7, (s) => s.noise(0.55, 0.35, 'bandpass', 350, 3800, 1.2));
    await fx('crowd', 24, (s) => s.crowd(0.9));
    return out;`);
  for (const [name, b64] of Object.entries(files)) fs.writeFileSync(`public/audio/raw-${name}.wav`, Buffer.from(b64, "base64"));
  console.log("rendered:", Object.keys(files).join(", "), "| errors:", p.errors.filter((e) => !/resume|state/i.test(e)).slice(0, 3));
} finally { await B.close(); }
