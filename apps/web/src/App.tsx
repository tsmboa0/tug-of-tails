import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence } from "motion/react";
import type { MatchView } from "@tug/shared";
import { DevArena } from "./DevArena";
import { FaceLab } from "./FaceLab";
import { MusicLab } from "./MusicLab";
import { Director } from "./game/director";
import { sfx } from "./game/audio";
import { music } from "./game/music";
import { Home } from "./screens/Home";
import { Draft } from "./screens/Draft";
import { MatchScreen } from "./screens/Match";
import { HowItWorks } from "./screens/HowItWorks";
import { RotateGate } from "./components/RotateGate";
import { SoundButton } from "./components/SoundButton";
import { layout, needsRotate, useLayout } from "./lib/layout";
import { BACKUP_LINEUP } from "./lib/backup";
import { useRoster, knowsMatch, sideFor, setSideFor, setPicksFor, playerName, soundMode } from "./lib/store";
import { api } from "./net/api";
import { StakePanel, useStaking } from "./solana/StakePanel";
import { useFaucet, WalletButton, WalletPicker } from "./solana/Wallet";

type Route = { name: "home" } | { name: "play" } | { name: "challenge" } | { name: "stake" } | { name: "join"; id: string } | { name: "match"; id: string; /** from a shared link: whose side to watch from */ side?: "A" | "B"; replay?: boolean; asPlayer?: boolean };

function parse(path: string): Route {
  const m = /^\/(m|c)\/([A-Za-z0-9]{6,20})/.exec(path);
  const q = new URLSearchParams(path.split("?")[1]);
  const side = q.get("side");
  if (m) return m[1] === "m" ? { name: "match", id: m[2], side: side === "A" || side === "B" ? side : undefined, replay: q.has("replay"), asPlayer: q.has("player") } : { name: "join", id: m[2] };
  if (path.startsWith("/play")) return { name: "play" };
  if (path.startsWith("/challenge")) return { name: "challenge" };
  if (path.startsWith("/stake")) return { name: "stake" };
  return { name: "home" };
}

export function App() {
  const dev = new URLSearchParams(location.search).get("dev");
  if (dev === "faces") return <FaceLab />;
  if (dev === "arena") return <DevArena />;
  if (dev === "music") return <MusicLab />;
  return <Game />;
}

const isDraft = (r: Route) => r.name === "play" || r.name === "challenge" || r.name === "join" || r.name === "stake";

function Game() {
  const lay = useLayout();
  const [route, setRoute] = useState<Route>(() => parse(location.pathname + location.search));
  const drafting = isDraft(route);
  const director = useMemo(() => new Director(), []);
  const svgRef = useRef<SVGSVGElement>(null);
  const roster = useRoster(drafting ? 30_000 : 0);
  const [picks, setPicks] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [how, setHow] = useState(false);
  const [walletOpen, setWalletOpen] = useState(false);
  const [challenge, setChallenge] = useState<MatchView | null>(null);
  /** Waiting for an upright phone to be turned before a match is created. */
  const [gate, setGate] = useState<{ done: (ok: boolean) => void } | null>(null);
  const staking = useStaking();

  const nav = useCallback((path: string) => {
    history.pushState(null, "", path);
    setRoute(parse(path));
  }, []);
  useEffect(() => {
    const f = () => setRoute(parse(location.pathname + location.search));
    window.addEventListener("popstate", f);
    return () => window.removeEventListener("popstate", f);
  }, []);

  const showToast = useCallback((s: string) => {
    setToast(s);
    window.setTimeout(() => setToast((t) => (t === s ? null : t)), 3800);
  }, []);
  useEffect(() => {
    const f = (e: Event) => showToast(String((e as CustomEvent).detail));
    window.addEventListener("tot:toast", f);
    return () => window.removeEventListener("tot:toast", f);
  }, [showToast]);
  const { drip } = useFaucet(staking, showToast);

  // mount the arena once
  useEffect(() => {
    director.mount(svgRef.current!);
    const off = director.engine.on((e) => {
      if (e.kind === "heave") sfx.heave(e.strength ?? 0.5);
      else if (e.kind === "slip") sfx.slip(e.strength ?? 0.5);
      else if (e.kind === "splash") sfx.splash();
      else if (e.kind === "whistle") sfx.whistle();
      else if (e.kind === "snap") sfx.snap();
      else if (e.kind === "thud") sfx.thud();
      else if (e.kind === "cheer") sfx.cheer();
      else if (e.kind === "dive") sfx.dive();
    });
    music.setEnabled(soundMode() === "on");
    // browsers keep audio off until the player touches the page
    const unlock = () => sfx.unlock();
    const gestures = ["pointerdown", "pointerup", "keydown"] as const;
    for (const g of gestures) window.addEventListener(g, unlock);
    return () => {
      off();
      for (const g of gestures) window.removeEventListener(g, unlock);
      director.engine.destroy();
    };
  }, [director]);

  // frame the arena for the screen shape
  useEffect(() => {
    const eng = director.engine;
    // short phones: stand the geckos lower, clear of the home buttons but above the corner ones
    const short = lay.mode === "portrait" && lay.h < 760;
    eng.setViewport(lay.w, lay.h, drafting ? 0.27 : short ? 0.86 : 0.8);
    eng.setPhone(lay.mode !== "desktop");
    if (!drafting) return eng.setCameraHint(null);
    if (lay.mode === "portrait") return eng.setCameraHint({ focus: -480, zoom: 1 });
    // centre your team in the space the draft panel leaves free
    const panel = lay.mode === "land" ? 0.56 : Math.min(0.62, 628 / lay.w);
    const visible = Math.min(1920, (1080 * lay.w) / lay.h);
    const free = (1920 - visible) / 2 + ((1 - panel) / 2) * visible;
    const zoom = lay.mode === "land" ? 1.05 : 1.2;
    eng.setCameraHint({ focus: -524 + (960 - free) / zoom, zoom });
  }, [director, lay, drafting]);

  // who stands in the arena on each screen
  useEffect(() => {
    if (route.name === "match") {
      sfx.crowd(0.45);
      return; // the match screen takes over
    }
    music.play("menu");
    sfx.crowd(route.name === "home" ? 0.25 : 0.18);
    if (route.name === "home") {
      // the homepage always has geckos, even before (or without) the live roster
      const ten = roster.length >= 10 ? roster : BACKUP_LINEUP;
      director.setLineup(ten.slice(0, 5), ten.slice(5, 10), "idle");
      director.engine.setAttract(true); // the geckos hold the rope and tug back and forth
    } else {
      director.setLineup(picks.flatMap((id) => roster.find((t) => t.id === id) ?? []), [], "idle");
    }
  }, [route, roster, picks, director]);

  /** Phones: matches only start once the screen is sideways, so nobody misses the first pull. */
  const ensureLandscape = useCallback(
    () => new Promise<boolean>((resolve) => (needsRotate(layout.get()) ? setGate({ done: resolve }) : resolve(true))),
    [],
  );
  const closeGate = useCallback(
    (ok: boolean) => {
      gate?.done(ok);
      setGate(null);
    },
    [gate],
  );
  useEffect(() => {
    if (gate && !needsRotate(lay)) closeGate(true);
  }, [gate, lay, closeGate]);

  // challenge landing: decide join vs. watch
  useEffect(() => {
    if (route.name !== "join") return;
    setChallenge(null);
    api
      .match(route.id)
      .then(({ match }) => {
        const mine = localStorage.getItem(`tot:side:${match.id}`);
        if (mine || match.teams.B || match.phase !== "lobby") nav(`/m/${match.id}`);
        else setChallenge(match);
      })
      .catch(() => {
        showToast("That challenge link has expired.");
        nav("/");
      });
  }, [route, nav, showToast]);

  const lock = async (team: string[], name: string, mode: "cpu" | "pvp") => {
    if (mode === "cpu" && !(await ensureLandscape())) return;
    setBusy(true);
    sfx.lockIn();
    try {
      const { match } = await api.create({ mode, team, name });
      if (!match) throw new Error("Could not create the match");
      setSideFor(match.id, "A");
      setPicksFor(match.id, team);
      nav(`/m/${match.id}`);
    } catch (e) {
      showToast((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const join = async (team: string[], name: string) => {
    if (!challenge || !(await ensureLandscape())) return;
    setBusy(true);
    sfx.lockIn();
    try {
      const { match } = await api.join(challenge.id, { team, name });
      if (!match) throw new Error("Could not join");
      setSideFor(match.id, "B");
      nav(`/m/${match.id}`);
    } catch (e) {
      showToast((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const rematch = async (m: MatchView, same: boolean) => {
    const side = sideFor(m.id);
    const team = m.teams[side]?.tokens ?? picks;
    try {
      if (m.mode === "pvp") {
        setPicks(team);
        nav("/challenge");
        return;
      }
      const { match } = await api.create({ mode: "cpu", team, name: m.teams[side]?.name ?? playerName(), persona: same ? m.teams.B?.persona : null });
      if (!match) return;
      setSideFor(match.id, "A");
      nav(`/m/${match.id}`);
    } catch (e) {
      showToast((e as Error).message);
    }
  };

  const stake = async (team: string[], name: string) => {
    if (!staking.connected) return setWalletOpen(true);
    if (!staking.ready) return void drip();
    if (!(await ensureLandscape())) return;
    setBusy(true);
    try {
      const id = await staking.play(team, name);
      if (id) {
        setSideFor(id, "A");
        nav(`/m/${id}`);
      }
    } catch (e) {
      showToast((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const stakeCta = !staking.enabled ? "Staking is offline" : !staking.connected ? "Connect wallet" : !staking.ready ? "Get devnet SOL" : `Stake ${staking.stakeSol} SOL & pull`;

  const joinInstead = useCallback(() => {
    if (route.name === "match") nav(`/c/${route.id}`);
  }, [route, nav]);

  const walletButton = <WalletButton staking={staking} onConnect={() => setWalletOpen(true)} onPlay={route.name === "stake" ? undefined : () => nav("/stake")} onToast={showToast} />;
  // phones are tight on space: the wallet only appears once someone chooses to play for SOL
  const showWallet = lay.mode === "desktop" || route.name === "stake";

  const draftCommon = {
    roster,
    picks,
    setPicks: (p: string[]) => {
      if (p.length > picks.length) sfx.select();
      else sfx.unselect();
      setPicks(p);
    },
    busy,
    onBack: () => nav("/"),
    headerRight: showWallet ? walletButton : undefined,
  };

  return (
    <>
      <div className="stage">
        <svg ref={svgRef} />
      </div>
      <div className="ui">
        <AnimatePresence mode="wait">
          {route.name === "home" && (
            <Home key="home" onPlay={() => nav("/play")} onChallenge={() => nav("/challenge")} onStaked={() => nav("/stake")} onHow={() => setHow(true)} stakingEnabled={staking.enabled} />
          )}
          {route.name === "play" && (
            <Draft
              key="play"
              {...draftCommon}
              title="Pick your five"
              subtitle={<>Each token becomes a gecko on your team. A CPU rival drafts its own five, and live prices pull the rope for 60 seconds.</>}
              cta="Lock in & pull!"
              onLock={(team, name) => lock(team, name, "cpu")}
            />
          )}
          {route.name === "challenge" && (
            <Draft
              key="challenge"
              {...draftCommon}
              title="Build your challenge"
              subtitle={<>Lock in five tokens and get a link for a friend. Your picks stay hidden until they lock in theirs.</>}
              cta="Create challenge link"
              ctaClass="jade"
              onLock={(team, name) => lock(team, name, "pvp")}
            />
          )}
          {route.name === "join" && challenge && (
            <Draft
              key="join"
              {...draftCommon}
              title="You've been challenged!"
              subtitle={<><b>{challenge.teams.A.name}</b> picked five tokens in secret. Pick yours. The match starts the moment you lock in.</>}
              cta="Accept & pull!"
              ctaClass="ember"
              onLock={(team, name) => join(team, name)}
            />
          )}
          {route.name === "stake" && (
            <Draft
              key="stake"
              {...draftCommon}
              title="Play for SOL"
              subtitle={<>Stake devnet SOL against the house. Your stake goes into an on-chain escrow account, and the winner takes both stakes.</>}
              cta={stakeCta}
              ctaClass="gold"
              extra={<StakePanel staking={staking} onToast={showToast} />}
              onLock={stake}
            />
          )}
          {route.name === "match" && (
            <MatchScreen key={route.id + (route.replay ? ":replay" : "")} id={route.id} director={director} mySide={knowsMatch(route.id) ? sideFor(route.id) : (route.side ?? "A")} spectator={!knowsMatch(route.id) && !route.asPlayer} replay={route.replay} onHome={() => nav("/")} onPlay={() => nav("/play")} onRematch={rematch} onJoinInstead={joinInstead} onToast={showToast} />
          )}
        </AnimatePresence>

        {route.name === "home" && showWallet && <div className="corner topright">{walletButton}</div>}
        <div className="corner left">
          <SoundButton />
        </div>
        {how && <HowItWorks onClose={() => setHow(false)} programId={staking.programId} />}
        {walletOpen && <WalletPicker touch={lay.touch} onClose={() => setWalletOpen(false)} />}
        <AnimatePresence>
          {gate && (
            <RotateGate
              key="gate"
              onForce={() => {
                layout.force(true);
                closeGate(true);
              }}
              onBack={() => closeGate(false)}
            />
          )}
        </AnimatePresence>
        {toast && <div className="toast" role="status">{toast}</div>}
      </div>
      <div className="grain" />
    </>
  );
}
