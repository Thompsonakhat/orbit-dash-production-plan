import { useEffect, useMemo, useState } from "react";
import OrbitDashGame from "./game/OrbitDashGame.jsx";
import { loadLeaderboard, submitScore, validateSession } from "./api.js";
import { haptic } from "./telegram.js";

const storedBest = Number(localStorage.getItem("orbit_dash_best") || 0);

export default function App() {
  const [screen, setScreen] = useState("loading");
  const [status, setStatus] = useState("Initializing flight systems...");
  const [session, setSession] = useState(null);
  const [sessionError, setSessionError] = useState("");
  const [lastRun, setLastRun] = useState(null);
  const [bestScore, setBestScore] = useState(storedBest);
  const [leaderboard, setLeaderboard] = useState([]);
  const [leaderboardError, setLeaderboardError] = useState("");
  const [submitState, setSubmitState] = useState("idle");
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    let alive = true;
    async function boot() {
      setStatus("Syncing Telegram session...");
      const minimumDelay = new Promise((resolve) => setTimeout(resolve, 700));
      try {
        const result = await validateSession();
        if (!alive) return;
        if (result.ok) setSession(result.player);
      } catch (err) {
        if (!alive) return;
        setSessionError(err.message || "Session validation failed.");
      }
      await minimumDelay;
      if (!alive) return;
      setStatus("Ready.");
      setScreen("menu");
    }
    boot();
    return () => {
      alive = false;
    };
  }, []);

  const playerName = useMemo(() => {
    if (!session) return "Pilot";
    return session.firstName || session.username || "Pilot";
  }, [session]);

  async function openLeaderboard() {
    setScreen("leaderboard");
    setLeaderboardError("");
    try {
      const result = await loadLeaderboard(20);
      setLeaderboard(result.entries || []);
    } catch (err) {
      setLeaderboardError(err.message || "Could not load leaderboard.");
    }
  }

  async function handleSubmitScore(run) {
    setSubmitState("submitting");
    try {
      const result = await submitScore(run);
      setSubmitState(result.isPersonalBest ? "personal-best" : "submitted");
      if (result.bestScore) {
        setBestScore(result.bestScore);
        localStorage.setItem("orbit_dash_best", String(result.bestScore));
      }
      haptic("success");
    } catch (err) {
      setSubmitState("error");
      setLeaderboardError(err.message || "Score submission failed.");
      haptic("error");
    }
  }

  function handleGameOver(run) {
    setLastRun(run);
    if (run.score > bestScore) {
      setBestScore(run.score);
      localStorage.setItem("orbit_dash_best", String(run.score));
    }
    setSubmitState("idle");
    setScreen("gameover");
    haptic("warning");
  }

  if (screen === "loading") {
    return <LoadingScreen status={status} />;
  }

  return (
    <div className="relative h-full w-full overflow-hidden text-white">
      {screen === "game" && (
        <OrbitDashGame
          paused={paused}
          onPause={() => setPaused(true)}
          onResume={() => setPaused(false)}
          onGameOver={handleGameOver}
          bestScore={bestScore}
        />
      )}

      {screen === "menu" && (
        <MenuScreen
          playerName={playerName}
          bestScore={bestScore}
          sessionError={sessionError}
          onPlay={() => {
            setPaused(false);
            setScreen("game");
            haptic("medium");
          }}
          onLeaderboard={openLeaderboard}
        />
      )}

      {screen === "gameover" && lastRun && (
        <GameOverScreen
          run={lastRun}
          bestScore={bestScore}
          submitState={submitState}
          error={leaderboardError}
          onRestart={() => {
            setPaused(false);
            setScreen("game");
          }}
          onSubmit={() => handleSubmitScore(lastRun)}
          onLeaderboard={openLeaderboard}
          onMenu={() => setScreen("menu")}
        />
      )}

      {screen === "leaderboard" && (
        <LeaderboardScreen
          entries={leaderboard}
          error={leaderboardError}
          onRefresh={openLeaderboard}
          onPlay={() => setScreen("game")}
          onMenu={() => setScreen("menu")}
        />
      )}
    </div>
  );
}

function LoadingScreen({ status }) {
  return (
    <div className="safe-pad flex h-full w-full items-center justify-center">
      <div className="glass w-full max-w-md rounded-3xl p-7 text-center">
        <div className="mx-auto mb-5 h-20 w-20 animate-pulse rounded-full bg-cyanflare/20 shadow-[0_0_70px_rgba(45,212,255,.45)]" />
        <h1 className="text-3xl font-black tracking-tight">Orbit Dash</h1>
        <p className="mt-3 text-sm text-white/70">{status}</p>
        <div className="mt-6 h-2 overflow-hidden rounded-full bg-white/10">
          <div className="h-full w-2/3 animate-pulse rounded-full bg-cyanflare" />
        </div>
      </div>
    </div>
  );
}

function MenuScreen({ playerName, bestScore, sessionError, onPlay, onLeaderboard }) {
  return (
    <div className="safe-pad flex h-full w-full items-center justify-center">
      <div className="absolute inset-0 opacity-60 [background:radial-gradient(circle_at_20%_20%,rgba(45,212,255,.22),transparent_35%),radial-gradient(circle_at_80%_10%,rgba(139,92,246,.22),transparent_30%)]" />
      <div className="glass relative w-full max-w-xl rounded-[2rem] p-6 sm:p-8">
        <p className="text-xs font-bold uppercase tracking-[0.35em] text-cyanflare">Telegram Mini App Game</p>
        <h1 className="mt-3 text-5xl font-black tracking-tight sm:text-6xl">Orbit Dash</h1>
        <p className="mt-4 max-w-lg text-base leading-7 text-white/75">
          Welcome, {playerName}. Sling your ship around the core, dodge wave patterns, shoot incoming enemies, and stack combos before your shields collapse.
        </p>
        <div className="mt-6 grid grid-cols-2 gap-3">
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <div className="text-xs text-white/55">Best score</div>
            <div className="text-2xl font-black">{bestScore.toLocaleString()}</div>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <div className="text-xs text-white/55">Progression</div>
            <div className="text-2xl font-black">Waves + Combos</div>
          </div>
        </div>
        {sessionError && (
          <div className="mt-5 rounded-2xl border border-amber-300/25 bg-amber-400/10 p-4 text-sm text-amber-100">
            {sessionError} You can still practice locally, but score submission needs Telegram session validation.
          </div>
        )}
        <div className="mt-7 grid gap-3 sm:grid-cols-2">
          <button className="neon-button min-h-14 rounded-2xl px-5 text-lg font-black" onClick={onPlay}>Launch Run</button>
          <button className="min-h-14 rounded-2xl border border-white/15 bg-white/10 px-5 font-bold" onClick={onLeaderboard}>Leaderboard</button>
        </div>
      </div>
    </div>
  );
}

function GameOverScreen({ run, bestScore, submitState, error, onRestart, onSubmit, onLeaderboard, onMenu }) {
  return (
    <div className="safe-pad flex h-full w-full items-center justify-center">
      <div className="glass w-full max-w-lg rounded-[2rem] p-6">
        <p className="text-sm font-bold uppercase tracking-[0.3em] text-plasma">Game Over</p>
        <h2 className="mt-2 text-4xl font-black">{run.score.toLocaleString()}</h2>
        <div className="mt-5 grid grid-cols-2 gap-3 text-sm">
          <Stat label="Best" value={bestScore.toLocaleString()} />
          <Stat label="Survival" value={`${run.survivalTime}s`} />
          <Stat label="Wave" value={run.wave} />
          <Stat label="Destroyed" value={run.destroyed} />
          <Stat label="Max combo" value={`${run.combo}x`} />
          <Stat label="Status" value={submitState === "idle" ? "Ready" : submitState} />
        </div>
        {error && <div className="mt-4 rounded-2xl border border-red-300/25 bg-red-500/10 p-3 text-sm text-red-100">{error}</div>}
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <button className="neon-button min-h-12 rounded-2xl font-black" onClick={onRestart}>Restart</button>
          <button className="min-h-12 rounded-2xl border border-white/15 bg-white/10 font-bold" onClick={onSubmit} disabled={submitState === "submitting"}>
            {submitState === "submitting" ? "Submitting..." : "Submit Score"}
          </button>
          <button className="min-h-12 rounded-2xl border border-white/15 bg-white/10 font-bold" onClick={onLeaderboard}>View Leaderboard</button>
          <button className="min-h-12 rounded-2xl border border-white/15 bg-white/5 font-bold" onClick={onMenu}>Main Menu</button>
        </div>
      </div>
    </div>
  );
}

function LeaderboardScreen({ entries, error, onRefresh, onPlay, onMenu }) {
  return (
    <div className="safe-pad flex h-full w-full items-center justify-center">
      <div className="glass flex max-h-full w-full max-w-2xl flex-col rounded-[2rem] p-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.3em] text-cyanflare">Orbit Dash</p>
            <h2 className="text-3xl font-black">Leaderboard</h2>
          </div>
          <button className="rounded-2xl border border-white/15 bg-white/10 px-4 py-3 font-bold" onClick={onRefresh}>Refresh</button>
        </div>
        {error && <div className="mt-4 rounded-2xl border border-red-300/25 bg-red-500/10 p-3 text-sm text-red-100">{error}</div>}
        <div className="mt-5 min-h-0 flex-1 overflow-auto pr-1">
          {!entries.length && !error ? (
            <div className="rounded-3xl border border-white/10 bg-white/5 p-6 text-center text-white/75">
              No submitted scores yet. Start a run, survive a few waves, and become the first pilot on the board.
            </div>
          ) : entries.map((entry) => (
            <div key={`${entry.rank}-${entry.displayName}-${entry.score}`} className="mb-3 flex items-center gap-3 rounded-2xl border border-white/10 bg-white/7 p-4">
              <div className="grid h-10 w-10 place-items-center rounded-full bg-cyanflare/15 font-black text-cyanflare">{entry.rank}</div>
              <div className="min-w-0 flex-1">
                <div className="truncate font-bold">{entry.displayName}</div>
                <div className="text-xs text-white/55">Wave {entry.wave} · {entry.survivalTime}s</div>
              </div>
              <div className="text-right text-lg font-black">{Number(entry.score || 0).toLocaleString()}</div>
            </div>
          ))}
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <button className="neon-button min-h-12 rounded-2xl font-black" onClick={onPlay}>Play</button>
          <button className="min-h-12 rounded-2xl border border-white/15 bg-white/10 font-bold" onClick={onMenu}>Menu</button>
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
      <div className="text-xs text-white/50">{label}</div>
      <div className="text-lg font-black">{value}</div>
    </div>
  );
}
