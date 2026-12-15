(() => {
  const A = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
  const b58 = (u) => { let n = 0n; for (const x of u) n = n * 256n + BigInt(x); let s = ""; while (n) { s = A[Number(n % 58n)] + s; n /= 58n; } for (const x of u) { if (x) break; s = "1" + s; } return s; };
  const key = crypto.subtle.generateKey("Ed25519", true, ["sign", "verify"]);
  let account = null; const ls = [];
  const emit = () => ls.forEach((l) => l({ accounts: account ? [account] : [] }));
  const wallet = {
    version: "1.0.0", name: "Test Wallet", chains: ["solana:devnet"],
    icon: "data:image/svg+xml;base64," + btoa('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="#ab9ff2"/><circle cx="16" cy="16" r="8" fill="#fff"/></svg>'),
    get accounts() { return account ? [account] : []; },
    features: {
      "standard:connect": { version: "1.0.0", connect: async () => { const raw = new Uint8Array(await crypto.subtle.exportKey("raw", (await key).publicKey)); account = { address: b58(raw), publicKey: raw, chains: ["solana:devnet"], features: ["solana:signTransaction"] }; emit(); return { accounts: [account] }; } },
      "standard:disconnect": { version: "1.0.0", disconnect: async () => { account = null; emit(); } },
      "standard:events": { version: "1.0.0", on: (_e, l) => { ls.push(l); return () => ls.splice(ls.indexOf(l), 1); } },
      "solana:signTransaction": { version: "1.0.0", supportedTransactionVersions: ["legacy", 0], signTransaction: (...ins) => Promise.all(ins.map(async ({ transaction }) => { const tx = new Uint8Array(transaction); const msg = tx.slice(1 + 64 * tx[0]); tx.set(new Uint8Array(await crypto.subtle.sign("Ed25519", (await key).privateKey, msg)), 1); return { signedTransaction: tx }; })) },
    },
  };
  const cb = ({ register }) => register(wallet);
  window.addEventListener("wallet-standard:app-ready", (e) => cb(e.detail));
  window.dispatchEvent(new CustomEvent("wallet-standard:register-wallet", { detail: cb }));
})();
