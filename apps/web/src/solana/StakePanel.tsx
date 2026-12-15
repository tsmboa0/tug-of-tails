// Staked play on Solana devnet: connect a wallet, stake into the escrow PDA, the house matches it.
import { useCallback, useEffect, useMemo, useState } from "react";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { WalletReadyState } from "@solana/wallet-adapter-base";
import { LAMPORTS_PER_SOL, Transaction } from "@solana/web3.js";
import { api } from "../net/api";
import { pollConfirm } from "./tx";
import type { MatchView } from "@tug/shared";

export interface Staking {
  enabled: boolean;
  ready: boolean;
  stakeSol: number;
  setStakeSol: (n: number) => void;
  programId?: string;
  houseSol?: number;
  balance: number | null;
  address: string | null;
  refreshBalance: () => void;
  play: (team: string[], name: string) => Promise<string | null>;
}

export function useStaking(): Staking {
  const [enabled, setEnabled] = useState(false);
  const [programId, setProgramId] = useState<string | undefined>();
  const [houseSol, setHouseSol] = useState<number | undefined>();
  const [stakeSol, setStakeSol] = useState(0.05);
  const [balance, setBalance] = useState<number | null>(null);
  const { publicKey, signTransaction, connected } = useWallet();
  const { connection } = useConnection();

  useEffect(() => {
    const load = () =>
      api
        .health()
        .then((h) => {
          const e = h.escrow as { enabled: boolean; programId?: string; houseSol?: number };
          setEnabled(!!e?.enabled);
          setProgramId(e?.programId);
          setHouseSol(e?.houseSol);
        })
        .catch(() => {});
    load();
    const t = setInterval(load, 30_000);
    return () => clearInterval(t);
  }, []);

  const refreshBalance = useCallback(() => {
    if (!publicKey) return setBalance(null);
    connection.getBalance(publicKey, "confirmed").then((b) => setBalance(b / LAMPORTS_PER_SOL)).catch(() => {});
  }, [publicKey, connection]);
  useEffect(() => {
    refreshBalance();
    const t = setInterval(refreshBalance, 15_000);
    return () => clearInterval(t);
  }, [refreshBalance]);

  const play = useCallback(
    async (team: string[], name: string) => {
      if (!enabled) throw new Error("Staking is offline right now. Try a free match!");
      if (!publicKey || !signTransaction) throw new Error("Connect a wallet first.");
      const lamports = Math.round(stakeSol * LAMPORTS_PER_SOL);
      const res = await api.create({ mode: "cpu", team, name, wallet: publicKey.toBase58(), stakeLamports: lamports });
      if (!res.escrow) throw new Error("Could not prepare the stake.");
      const tx = Transaction.from(Uint8Array.from(atob(res.escrow.tx), (c) => c.charCodeAt(0)));
      const signed = await signTransaction(tx);
      const raw = signed.serialize();
      const sig = await connection.sendRawTransaction(raw, { skipPreflight: false, maxRetries: 0 });
      const ok = await pollConfirm(connection, sig, tx.lastValidBlockHeight, raw);
      if (!ok) throw new Error("Devnet didn't confirm the stake in time. Nothing was taken. Please try again.");
      const out = await api.post<{ match: MatchView }>("/api/escrow/confirm", { matchId: res.escrow.matchId, sig });
      refreshBalance();
      return out.match.id;
    },
    [enabled, publicKey, signTransaction, connection, stakeSol, refreshBalance],
  );

  return {
    enabled,
    ready: enabled && connected && balance !== null && balance >= stakeSol + 0.005,
    stakeSol,
    setStakeSol,
    programId,
    houseSol,
    balance,
    address: publicKey?.toBase58() ?? null,
    refreshBalance,
    play,
  };
}

const short = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`;

export function StakePanel({ staking, onToast }: { staking: Staking; onToast: (s: string) => void }) {
  const { wallets, select, connect, disconnect, connected, wallet, connecting } = useWallet();
  const [dripping, setDripping] = useState(false);
  const usable = useMemo(() => wallets.filter((w) => w.readyState === WalletReadyState.Installed || w.readyState === WalletReadyState.Loadable), [wallets]);

  useEffect(() => {
    if (wallet && !connected && !connecting) connect().catch(() => {});
  }, [wallet, connected, connecting, connect]);

  if (!staking.enabled)
    return <div className="stake-row">On-chain escrow is warming up. Free matches work right now.</div>;

  if (!connected)
    return (
      <div className="stake-row">
        <span style={{ fontWeight: 900 }}>Connect a devnet wallet:</span>
        {usable.length ? (
          usable.map((w) => (
            <button key={w.adapter.name} className="btn small cream" onClick={() => select(w.adapter.name)}>
              <img src={w.adapter.icon} alt="" width={18} height={18} /> {w.adapter.name}
            </button>
          ))
        ) : (
          <span>
            No Solana wallet found.{" "}
            <a href="https://phantom.com/download" target="_blank" rel="noreferrer">
              Get Phantom
            </a>{" "}
            and switch it to Devnet.
          </span>
        )}
      </div>
    );

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <div className="stake-row" style={{ justifyContent: "space-between" }}>
        <span className="chip" title={staking.address ?? ""}>
          ◎ {staking.address ? short(staking.address) : ""} · {staking.balance === null ? "…" : `${staking.balance.toFixed(2)} SOL`} · devnet
        </span>
        <span style={{ display: "flex", gap: 6 }}>
          <button
            className="btn small sky"
            disabled={dripping}
            onClick={async () => {
              if (!staking.address) return;
              setDripping(true);
              try {
                await api.post("/api/faucet", { wallet: staking.address });
                onToast("+0.5 devnet SOL is on its way!");
                setTimeout(staking.refreshBalance, 1500);
              } catch (e) {
                onToast((e as Error).message);
              } finally {
                setDripping(false);
              }
            }}
          >
            {dripping ? "Sending…" : "Get devnet SOL"}
          </button>
          <button className="btn small cream" onClick={() => disconnect()}>
            ⏏
          </button>
        </span>
      </div>
      <div className="stake-row">
        <span style={{ fontWeight: 900 }}>Stake:</span>
        {[0.05, 0.1, 0.25].map((v) => (
          <button key={v} className={`tab ${staking.stakeSol === v ? "on" : ""}`} onClick={() => staking.setStakeSol(v)}>
            {v} SOL
          </button>
        ))}
        <span style={{ color: "#6b5443", fontSize: 12.5 }}>Win {(staking.stakeSol * 2).toFixed(2)} SOL · held in escrow until the whistle</span>
      </div>
    </div>
  );
}
