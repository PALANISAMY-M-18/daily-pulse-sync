import './index.css';

import { context, requestExpandedMode } from '@devvit/web/client';
import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';

function getDailyNumber(): number {
  const now = new Date();
  const seed =
    now.getUTCFullYear() * 10000 +
    (now.getUTCMonth() + 1) * 100 +
    now.getUTCDate();
  return seed % 1000;
}

export const Splash = () => {
  const [resonance, setResonance] = useState<number>(0);
  const [players, setPlayers] = useState<number>(0);

  useEffect(() => {
    fetch('/api/pulse')
      .then((res) => res.json())
      .then((data: { resonance?: number; players?: number }) => {
        if (typeof data.resonance === 'number') setResonance(data.resonance);
        if (typeof data.players === 'number') setPlayers(data.players);
      })
      .catch(() => {});
  }, []);

  return (
    <div className="relative flex flex-col items-center justify-between min-h-screen bg-slate-950 text-white p-5 select-none overflow-hidden font-sans">
      {/* Ambient background glow */}
      <div className="pointer-events-none absolute -top-24 w-72 h-72 rounded-full bg-orange-500/20 blur-3xl" />

      {/* Top Daily Badge */}
      <div className="w-full max-w-sm flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-400 z-10">
        <span className="px-2.5 py-1 rounded-full bg-slate-900 border border-slate-800 text-amber-400">
          Pulse #{getDailyNumber()}
        </span>
        <span>{players} Synced Today</span>
      </div>

      {/* Center Pulsing Orb & Hook */}
      <div className="flex flex-col items-center text-center my-auto z-10">
        <div className="relative flex items-center justify-center mb-4">
          <span className="absolute w-24 h-24 rounded-full bg-orange-500/30 animate-ping" />
          <div className="relative w-20 h-20 rounded-full bg-gradient-to-br from-orange-500 to-rose-600 shadow-[0_0_35px_rgba(249,115,22,0.65)] flex items-center justify-center text-2xl font-black">
            ⚡
          </div>
        </div>

        <h1 className="text-2xl font-black tracking-tight text-white">
          DAILY PULSE SYNC
        </h1>
        <p className="text-xs text-slate-400 mt-1 max-w-[260px]">
          Hey <span className="text-orange-400 font-semibold">{context.username ?? 'Redditor'}</span> — match 3 beats, then survive 2 invisible Blind Echo beats!
        </p>

        {/* Live Subreddit Resonance Meter */}
        <div className="w-64 mt-4 bg-slate-900/90 border border-slate-800 rounded-xl p-2.5">
          <div className="flex justify-between text-[11px] font-bold uppercase text-slate-400 mb-1">
            <span>Subreddit Resonance</span>
            <span className="text-emerald-400">{resonance}%</span>
          </div>
          <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-orange-500 via-amber-400 to-emerald-400 transition-all duration-500"
              style={{ width: `${resonance}%` }}
            />
          </div>
        </div>
      </div>

      {/* Primary Launch Button */}
      <div className="w-full max-w-sm flex flex-col items-center gap-2 z-10">
        <button
          className="w-full py-3 rounded-full bg-gradient-to-r from-orange-500 to-rose-600 hover:from-orange-400 hover:to-rose-500 text-white font-black text-sm tracking-wider uppercase shadow-[0_0_25px_rgba(249,115,22,0.45)] cursor-pointer transition-all active:scale-95"
          onClick={(e) => requestExpandedMode(e.nativeEvent, 'game')}
        >
          Sync Today&apos;s Pulse
        </button>
      </div>
    </div>
  );
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Splash />
  </StrictMode>
);