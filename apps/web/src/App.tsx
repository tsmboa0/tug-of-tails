import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence } from "motion/react";
import type { MatchView } from "@tug/shared";
import { DevArena } from "./DevArena";
import { FaceLab } from "./FaceLab";
import { Director } from "./game/director";
import { sfx } from "./game/audio";
import { Home } from "./screens/Home";
import { Draft } from "./screens/Draft";
import { MatchScreen } from "./screens/Match";
import { HowItWorks } from "./screens/HowItWorks";
import { useRoster, sideFor, setSideFor, playerName, setSoundOn, soundOn } from "./lib/store";
import { api } from "./net/api";
import { StakePanel, useStaking } from "./solana/StakePanel";

type Route = { name: "home" } | { name: "play" } | { name: "challenge" } | { name: "stake" } | { name: "join"; id: string } | { name: "match"; id: string };

function parse(path: string): Route {
  const m = /^\/(m|c)\/([A-Za-z0-9]{6,20})/.exec(path);
  if (m) return m[1] === "m" ? { name: "match", id: m[2] } : { name: "join", id: m[2] };
  if (path.startsWith("/play")) return { name: "play" };
  if (path.startsWith("/challenge")) return { name: "challenge" };
  if (path.startsWith("/stake")) return { name: "stake" };
  return { name: "home" };
}

export function App() {
  const dev = new URLSearchParams(location.search).get("dev");
  if (dev === "faces") return <FaceLab />;
  if (dev === "arena") return <DevArena />;
  return <Game />;
}

function Game() {
  const [route, setRoute] = useState<Route>(() => parse(location.pathname));
  const director = useMemo(() => new Director(), []);
  const svgRef = useRef<SVGSVGElement>(null);
  const roster = useRoster(route.name === "play" || route.name === "challenge" || route.name === "join" || route.name === "stake" ? 30_000 : 0);
  const [picks, setPicks] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [how, setHow] = useState(false);
  const [sound, setSound] = useState(soundOn());
  const [challenge, setChallenge] = useState<MatchView | null>(null);
  const staking = useStaking();
  /** Ground line position on portrait screens; higher while the draft sheet covers the bottom. */
  const frameFrac = useRef(0.8);

  const nav = useCallback((path: string) => {
    history.pushState(null, "", path);
    setRoute(parse(path));
  }, []);
  useEffect(() => {
    const f = () => setRoute(parse(location.pathname));
    window.addEventListener("popstate", f);
    return () => window.removeEventListener("popstate", f);
  }, []);

  const showToast = useCallback((s: string) => {
    setToast(s);
    window.setTimeout(() => setToast((t) => (t === s ? null : t)), 3800);
  }, []);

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
    const unlock = () => sfx.unlock();
    window.addEventListener("pointerdown", unlock, { once: true });
    const resize = () => director.engine.setViewport(innerWidth, innerHeight, frameFrac.current);
    resize();
    window.addEventListener("resize", resize);
    return () => {
      off();
      window.removeEventListener("resize", resize);
      director.engine.destroy();
    };
  }, [director]);

  // scene per route
  useEffect(() => {
    const eng = director.engine;
    const drafting = route.name === "play" || route.name === "challenge" || route.name === "join" || route.name === "stake";
    frameFrac.current = drafting ? 0.27 : 0.8;
    eng.setViewport(innerWidth, innerHeight, frameFrac.current);
    if (route.name === "home") {
      eng.setCameraHint(null);
      if (roster.length >= 10) director.setLineup(roster.slice(0, 5), roster.slice(5, 10), "idle");
      eng.showLabels = true;
      sfx.crowd(0.25);
    } else if (route.name === "play" || route.name === "challenge" || route.name === "join" || route.name === "stake") {
      const portrait = innerWidth / innerHeight < 1.2;
      eng.setCameraHint(portrait ? { focus: -480, zoom: 1 } : { focus: -150, zoom: 1.2 });
      const toks = picks.map((id) => roster.find((t) => t.id === id)).filter(Boolean) as typeof roster;
      director.setLineup(toks, [], "idle");
      eng.showLabels = true;
      sfx.crowd(0.18);
    } else {
      eng.setCameraHint(null);
      sfx.crowd(0.45);
    }
  }, [route, roster, picks, director]);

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
    setBusy(true);
    sfx.lockIn();
    try {
      const { match } = await api.create({ mode, team, name });
      if (!match) throw new Error("Could not create the match");
      setSideFor(match.id, "A");
      nav(mode === "pvp" ? `/m/${match.id}` : `/m/${match.id}`);
    } catch (e) {
      showToast((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const join = async (team: string[], name: string) => {
    if (!challenge) return;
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

  const draftCommon = { roster, picks, setPicks: (p: string[]) => {
    if (p.length > picks.length) sfx.select();
    else sfx.unselect();
    setPicks(p);
  }, busy, onBack: () => nav("/") };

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
              cta={staking.ready ? `Stake ${staking.stakeSol} SOL & pull` : "Connect a wallet first"}
              ctaClass="gold"
              extra={<StakePanel staking={staking} onToast={showToast} />}
              onLock={async (team, name) => {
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
              }}
            />
          )}
          {route.name === "match" && (
            <MatchScreen key={route.id} id={route.id} director={director} mySide={sideFor(route.id)} onHome={() => nav("/")} onRematch={rematch} onToast={showToast} />
          )}
        </AnimatePresence>

        {
          <div className="corner left">
            <button
              className="iconbtn"
              aria-label={sound ? "Mute" : "Unmute"}
              onClick={() => {
                const v = !sound;
                setSound(v);
                setSoundOn(v);
                sfx.setEnabled(v);
                if (v) sfx.crowd(0.25);
              }}
            >
              {sound ? "🔊" : "🔇"}
            </button>
          </div>
        }
        {how && <HowItWorks onClose={() => setHow(false)} programId={staking.programId} />}
        {toast && <div className="toast">{toast}</div>}
      </div>
      <div className="grain" />
    </>
  );
}
