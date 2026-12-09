import './index.css';
import React, { StrictMode, useState, useEffect, useRef, useCallback } from 'react';
import { createRoot } from 'react-dom/client';

function getDailySeed(): number {
  const now = new Date();
  return now.getUTCFullYear() * 10000 + (now.getUTCMonth() + 1) * 100 + now.getUTCDate();
}

function generateDailyBeats(seed: number): number[] {
  const intervals: number[] = [];
  let s = seed;
  for (let i = 0; i < 5; i++) {
    s = (s * 9301 + 49297) % 233280;
    const ratio = s / 233280;
    intervals.push(Math.round(650 + ratio * 300));
  }
  return intervals;
}

type BeatGrade = 'PERFECT' | 'GREAT' | 'GOOD' | 'MISS' | null;

const NOTES = [261.63, 329.63, 392.0, 493.88, 523.25] as const;

export const App: React.FC = () => {
  const [phase, setPhase] = useState<'IDLE' | 'WATCH' | 'PLAY' | 'RESULT'>('IDLE');
  const [beatIndex, setBeatIndex] = useState<number>(-1);
  const [ringScale, setRingScale] = useState<number>(1);
  const [pulseFlash, setPulseFlash] = useState<boolean>(false);
  const [grades, setGrades] = useState<BeatGrade[]>([null, null, null, null, null]);
  const [lastFeedback, setLastFeedback] = useState<string>('Sync with the daily frequency');
  const [copied, setCopied] = useState<boolean>(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);

  const [communitySync, setCommunitySync] = useState<number>(0);
  const [playersToday, setPlayersToday] = useState<number>(0);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const audioMasterGainRef = useRef<GainNode | null>(null);
  const soundEnabledRef = useRef<boolean>(true);
  const targetTimestampsRef = useRef<number[]>([]);
  const currentTapIndexRef = useRef<number>(0);
  const gradesRef = useRef<BeatGrade[]>([null, null, null, null, null]);
  const dailyIntervals = useRef<number[]>(generateDailyBeats(getDailySeed()));

  useEffect(() => {
    fetch('/api/pulse')
      .then((res) => res.json())
      .then((data: { resonance?: number; players?: number }) => {
        if (typeof data.resonance === 'number') setCommunitySync(data.resonance);
        if (typeof data.players === 'number') setPlayersToday(data.players);
      })
      .catch(() => {});
  }, []);

  const getAudioContext = useCallback(() => {
    if (!audioCtxRef.current) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      audioCtxRef.current = new AudioCtx();
      audioMasterGainRef.current = audioCtxRef.current.createGain();
      audioMasterGainRef.current.connect(audioCtxRef.current.destination);
    }
    return audioCtxRef.current;
  }, []);

  const prepareAudio = useCallback(() => {
    if (!soundEnabledRef.current) return;
    try {
      const ctx = getAudioContext();
      if (ctx.state === 'suspended') void ctx.resume();
    } catch {
      // Ignore audio block
    }
  }, [getAudioContext]);

  const playTone = useCallback((freq: number, type: OscillatorType = 'sine', duration = 0.25) => {
    if (!soundEnabledRef.current) return;
    try {
      const ctx = getAudioContext();
      const masterGain = audioMasterGainRef.current;
      if (!masterGain) return;
      if (ctx.state === 'suspended') void ctx.resume();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);

      gain.gain.setValueAtTime(0.35, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

      osc.connect(gain);
      gain.connect(masterGain);
      osc.start();
      osc.stop(ctx.currentTime + duration);
    } catch {
      // Ignore audio block
    }
  }, [getAudioContext]);

  const toggleSound = () => {
    const enabled = !soundEnabledRef.current;
    soundEnabledRef.current = enabled;
    setSoundEnabled(enabled);
    if (enabled) {
      prepareAudio();
      if (audioCtxRef.current && audioMasterGainRef.current) {
        audioMasterGainRef.current.gain.setValueAtTime(1, audioCtxRef.current.currentTime);
      }
    } else if (audioCtxRef.current && audioMasterGainRef.current) {
      audioMasterGainRef.current.gain.setValueAtTime(0, audioCtxRef.current.currentTime);
    }
  };

  const finishRound = useCallback(async () => {
    // Mark any untapped beats as MISS so UI is clear
    const finalized = gradesRef.current.map((g) => g ?? 'MISS');
    gradesRef.current = finalized;
    setGrades(finalized);
    setPhase('RESULT');

    const finalScore = Math.round(
      (finalized.reduce((acc, g) => {
        if (g === 'PERFECT') return acc + 100;
        if (g === 'GREAT') return acc + 80;
        if (g === 'GOOD') return acc + 50;
        return acc;
      }, 0) /
        500) *
        100
    );

    setLastFeedback(
      finalScore >= 80
        ? 'HARMONIC LOCK ACHIEVED!'
        : finalScore >= 50
          ? 'SOLID RESONANCE!'
          : 'OUT OF PHASE — TRY AGAIN!'
    );

    try {
      const res = await fetch('/api/pulse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ score: finalScore }),
      });
      const data = (await res.json()) as { resonance?: number; players?: number };
      if (typeof data.resonance === 'number') setCommunitySync(data.resonance);
      if (typeof data.players === 'number') setPlayersToday(data.players);
    } catch {
      setPlayersToday((p) => p + 1);
    }
  }, []);

  const startRound = useCallback(() => {
    prepareAudio();
    const emptyGrades: BeatGrade[] = [null, null, null, null, null];
    gradesRef.current = emptyGrades;
    setGrades(emptyGrades);
    setCopied(false);
    setPhase('WATCH');
    setLastFeedback('LISTEN & WATCH (3 BEATS)...');
    currentTapIndexRef.current = 0;

    const intervals = dailyIntervals.current;
    let elapsed = 450;

    for (let i = 0; i < 3; i++) {
      const beatTime = elapsed;
      const note = NOTES[i] ?? 261.63;
      setTimeout(() => {
        setBeatIndex(i);
        setRingScale(1.45);
        setPulseFlash(true);
        playTone(note, 'triangle', 0.3);
        setTimeout(() => {
          setRingScale(1);
          setPulseFlash(false);
        }, 180);
      }, beatTime);
      elapsed += intervals[i % intervals.length] ?? 750;
    }

    setTimeout(() => {
      setPhase('PLAY');
      setBeatIndex(-1);
      setLastFeedback('YOUR TURN! TAP ON THE BEAT');

      const now = performance.now();
      const targets: number[] = [];
      let t = now + (intervals[0] ?? 750);
      for (let i = 0; i < 5; i++) {
        targets.push(t);
        if (i < 3) {
          const delay = t - now;
          setTimeout(() => {
            setPulseFlash(true);
            setTimeout(() => setPulseFlash(false), 160);
          }, delay);
        } else if (i === 3) {
          const delay = t - now - 250;
          setTimeout(() => setLastFeedback('BLIND ECHO! TRUST YOUR RHYTHM'), Math.max(0, delay));
        }
        t += intervals[(i + 1) % intervals.length] ?? 750;
      }
      targetTimestampsRef.current = targets;

      setTimeout(() => {
        void finishRound();
      }, t - now + 450);
    }, elapsed);
  }, [finishRound, playTone, prepareAudio]);

  const handleTap = useCallback(() => {
    if (phase !== 'PLAY') return;
    const idx = currentTapIndexRef.current;
    if (idx >= 5) return;

    const now = performance.now();
    const target = targetTimestampsRef.current[idx] ?? now;
    const diff = Math.abs(now - target);

    let grade: BeatGrade = 'MISS';
    let freq = 140;
    if (diff <= 110) {
      grade = 'PERFECT';
      freq = 587.33;
    } else if (diff <= 220) {
      grade = 'GREAT';
      freq = 440.0;
    } else if (diff <= 340) {
      grade = 'GOOD';
      freq = 329.63;
    }

    playTone(freq, grade === 'MISS' ? 'sawtooth' : 'sine', 0.22);
    setRingScale(1.38);
    setTimeout(() => setRingScale(1), 110);

    const nextGrades = [...gradesRef.current];
    nextGrades[idx] = grade;
    gradesRef.current = nextGrades;
    setGrades(nextGrades);
    setLastFeedback(`${grade}! (${Math.round(diff)}ms)`);
    currentTapIndexRef.current = idx + 1;
  }, [phase, playTone]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault();
        if (phase === 'PLAY') handleTap();
        else if (phase === 'IDLE' || phase === 'RESULT') startRound();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleTap, phase, startRound]);

  const scorePercent = Math.round(
    (grades.reduce((acc, g) => {
      if (g === 'PERFECT') return acc + 100;
      if (g === 'GREAT') return acc + 80;
      if (g === 'GOOD') return acc + 50;
      return acc;
    }, 0) /
      500) *
      100
  );

  const shareText = `⚡ Daily Pulse Sync #${getDailySeed() % 1000}\nSync Accuracy: ${scorePercent}%\n${grades
    .map((g) => (g === 'PERFECT' ? '🟩' : g === 'GREAT' ? '🟨' : g === 'GOOD' ? '🟧' : '⬛'))
    .join('')}\nSubreddit Resonance: ${communitySync}%`;

  const copyResults = () => {
    void navigator.clipboard.writeText(shareText);
    setCopied(true);
  };

  const isBlindPhase = phase === 'PLAY' && grades.filter((g) => g !== null).length >= 3;

  return (
    <div className="flex flex-col items-center justify-between min-h-screen bg-slate-950 text-white p-6 select-none font-sans">
      <div className="w-full max-w-md bg-slate-900/90 border border-slate-800 rounded-2xl p-4 shadow-lg">
        <div className="flex justify-end mb-3">
          <button
            type="button"
            onClick={toggleSound}
            aria-label={soundEnabled ? 'Mute game sounds' : 'Unmute game sounds'}
            aria-pressed={soundEnabled}
            className="rounded-lg border border-slate-700 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-400"
          >
            Sound: {soundEnabled ? 'On' : 'Off'}
          </button>
        </div>
        <div className="flex justify-between text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
          <span>Subreddit Resonance</span>
          <span className="text-orange-400">
            {communitySync}% • {playersToday} Synced Today
          </span>
        </div>
        <div className="w-full h-2.5 bg-slate-800 rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-orange-500 via-amber-400 to-emerald-400 transition-all duration-500"
            style={{ width: `${communitySync}%` }}
          />
        </div>
      </div>

      <div className="flex flex-col items-center my-auto">
        <p className="text-sm font-bold tracking-widest uppercase text-amber-400 mb-8 h-6">
          {lastFeedback}
        </p>

        <div className="relative flex items-center justify-center">
          {/* Outer Beat Flash Ring */}
          <span
            className={`pointer-events-none absolute w-52 h-52 rounded-full border-2 transition-all duration-150 ${
              pulseFlash
                ? 'border-amber-300 scale-110 opacity-90'
                : 'border-transparent scale-95 opacity-0'
            }`}
          />

          <button
            onPointerDown={phase === 'PLAY' ? handleTap : phase === 'IDLE' ? startRound : undefined}
            disabled={phase === 'WATCH' || phase === 'RESULT'}
            style={{ transform: `scale(${ringScale})` }}
            className={`relative w-44 h-44 rounded-full flex items-center justify-center transition-transform duration-100 cursor-pointer focus:outline-none ${
              isBlindPhase
                ? 'bg-slate-900 border-2 border-dashed border-slate-700 shadow-none'
                : 'bg-gradient-to-br from-orange-500 to-rose-600 shadow-[0_0_50px_rgba(249,115,22,0.5)]'
            }`}
          >
            <span className="text-xl font-black tracking-wider uppercase">
              {phase === 'IDLE' && 'START'}
              {phase === 'WATCH' && `BEAT ${beatIndex + 1}/3`}
              {phase === 'PLAY' && (isBlindPhase ? '???' : 'TAP!')}
              {phase === 'RESULT' && `${scorePercent}%`}
            </span>
          </button>
        </div>

        <div className="flex gap-3 mt-10">
          {grades.map((g, i) => (
            <div
              key={i}
              className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-xs border transition-all ${
                g === 'PERFECT'
                  ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                  : g === 'GREAT'
                    ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                    : g === 'GOOD'
                      ? 'bg-orange-500/20 border-orange-400 text-orange-300'
                      : g === 'MISS'
                        ? 'bg-rose-500/20 border-rose-500 text-rose-400'
                        : i >= 3
                          ? 'bg-slate-900 border-dashed border-slate-700 text-slate-500'
                          : 'bg-slate-900 border-slate-800 text-slate-600'
              }`}
            >
              {i >= 3 && !g ? '👁️' : i + 1}
            </div>
          ))}
        </div>
      </div>

      <div className="w-full max-w-md min-h-[110px] flex flex-col items-center justify-end">
        {phase === 'RESULT' ? (
          <div className="w-full bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col gap-3">
            <div className="flex justify-between items-center">
              <div>
                <div className="text-xs text-slate-400 uppercase font-bold">Daily Sync Score</div>
                <div className="text-2xl font-black text-white">{scorePercent}% Resonance</div>
              </div>
              <button
                onClick={copyResults}
                className="px-4 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-400 text-slate-950 font-extrabold text-sm transition cursor-pointer"
              >
                {copied ? 'Copied! Reply in the pinned thread' : 'Copy Score'}
              </button>
            </div>
            <p className="text-center text-xs text-slate-400">
              Share your score as a reply in the pinned daily thread.
            </p>
            <button
              onClick={startRound}
              className="text-xs text-slate-400 hover:text-white underline self-center cursor-pointer"
            >
              Play Again (or Press Space)
            </button>
          </div>
        ) : (
          <p className="text-xs text-slate-500 text-center">
            Listen to 3 beats, then tap or press{' '}
            <kbd className="px-1.5 py-0.5 bg-slate-800 rounded text-slate-300">Space</kbd> for 5
            beats. Beats 4 &amp; 5 are invisible!
          </p>
        )}
      </div>
    </div>
  );
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);