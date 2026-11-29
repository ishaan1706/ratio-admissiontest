import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calculator,
  Check,
  Clock,
  GitBranch,
  Pause,
  Play,
  RotateCcw,
  Search,
  X,
  Zap,
} from 'lucide-react';
import {
  DM_SYLLOGISM_FLASHES,
  DM_VENN_FLASHES,
  VR_SPEED_TRAINER_PASSAGES,
} from '../data/packs/ucat-practice/ucatExtras';
import { UcatBasicCalculator } from './ExamRevisionTools';
import { UcatVennVisual } from './UcatVisuals';

/* ── Procedural QR Calculator Speed Drill Generator ───────────────────────── */
interface CalcPrompt {
  prompt: string;
  answer: number;
  tolerance: number;
  hint: string;
}

type CalcTier = 'standard' | 'percent' | 'multistep';

function generateCalcPrompt(tier: CalcTier): CalcPrompt {
  const rInt = (min: number, max: number) =>
    Math.floor(Math.random() * (max - min + 1)) + min;

  if (tier === 'standard') {
    const kind = rInt(0, 2);
    if (kind === 0) {
      const a = rInt(12, 89);
      const b = rInt(14, 67);
      return {
        prompt: `${a} × ${b}`,
        answer: a * b,
        tolerance: 0.01,
        hint: `Direct multiplication: ${a * b}`,
      };
    }
    if (kind === 1) {
      const b = rInt(6, 24);
      const q = rInt(12, 48);
      const a = b * q;
      return {
        prompt: `${a} ÷ ${b}`,
        answer: q,
        tolerance: 0.01,
        hint: `Exact division: ${q}`,
      };
    }
    const a = rInt(245, 890);
    const b = rInt(115, 480);
    const c = rInt(80, 310);
    return {
      prompt: `${a} + ${b} − ${c}`,
      answer: a + b - c,
      tolerance: 0.01,
      hint: `Sum and subtract: ${a + b - c}`,
    };
  }

  if (tier === 'percent') {
    const kind = rInt(0, 2);
    if (kind === 0) {
      const pct = [12, 15, 18, 22, 24, 35, 42, 65][rInt(0, 7)];
      const base = rInt(12, 85) * 10;
      const ans = Number(((pct / 100) * base).toFixed(2));
      return {
        prompt: `${pct}% of ${base}`,
        answer: ans,
        tolerance: 0.05,
        hint: `${base} × ${(pct / 100).toFixed(2)} = ${ans}`,
      };
    }
    if (kind === 1) {
      const pct = [10, 15, 20, 25][rInt(0, 3)];
      const orig = rInt(12, 60) * 10;
      const raised = Number((orig * (1 + pct / 100)).toFixed(2));
      return {
        prompt: `Reverse %: after +${pct}% rise, value is ${raised}. Find original.`,
        answer: orig,
        tolerance: 0.05,
        hint: `${raised} ÷ ${(1 + pct / 100).toFixed(2)} = ${orig}`,
      };
    }
    const oldV = rInt(20, 80) * 5;
    const newV = oldV + rInt(5, 35) * 5;
    const ans = Number((((newV - oldV) / oldV) * 100).toFixed(1));
    return {
      prompt: `% increase from ${oldV} to ${newV} (1 d.p.)`,
      answer: ans,
      tolerance: 0.15,
      hint: `((${newV} − ${oldV}) ÷ ${oldV}) × 100 = ${ans}%`,
    };
  }

  // multistep
  const kind = rInt(0, 1);
  if (kind === 0) {
    const qtyA = rInt(4, 15);
    const priceA = rInt(12, 35);
    const qtyB = rInt(3, 12);
    const priceB = rInt(15, 40);
    const ans = qtyA * priceA + qtyB * priceB;
    return {
      prompt: `(${qtyA} × ${priceA}) + (${qtyB} × ${priceB})  [try M+!]`,
      answer: ans,
      tolerance: 0.01,
      hint: `${qtyA * priceA} + ${qtyB * priceB} = ${ans}`,
    };
  }
  const dist = rInt(6, 25) * 12;
  const mins = [30, 45, 90, 120, 150][rInt(0, 4)];
  const ans = Number((dist / (mins / 60)).toFixed(1));
  return {
    prompt: `Speed in km/h: ${dist} km in ${mins} minutes (1 d.p.)`,
    answer: ans,
    tolerance: 0.15,
    hint: `${mins} min = ${mins / 60} h → ${dist} ÷ ${mins / 60} = ${ans}`,
  };
}

const CALC_BEST_KEY = 'ratio_ucat_calc_best_v1';

const CalculatorSpeedTrainer: React.FC = () => {
  const [tier, setTier] = useState<CalcTier>('percent');
  const [running, setRunning] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(60);
  const [prompt, setPrompt] = useState<CalcPrompt>(() => generateCalcPrompt('percent'));
  const [calcDisplay, setCalcDisplay] = useState('0');
  const [typedAnswer, setTypedAnswer] = useState('');
  const [score, setScore] = useState(0);
  const [attempts, setAttempts] = useState(0);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [bestScore, setBestScore] = useState<number>(() => {
    try {
      return Number(localStorage.getItem(CALC_BEST_KEY) || '0') || 0;
    } catch {
      return 0;
    }
  });
  const sprintEndsAtRef = useRef<number>(0);
  const scoreRef = useRef<number>(0);
  const bestScoreRef = useRef<number>(bestScore);
  scoreRef.current = score;
  bestScoreRef.current = bestScore;

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      const remaining = Math.max(0, Math.ceil((sprintEndsAtRef.current - Date.now()) / 1000));
      setSecondsLeft(remaining);
      if (remaining <= 0) {
        window.clearInterval(id);
        setRunning(false);
        if (scoreRef.current > bestScoreRef.current) {
          setBestScore(scoreRef.current);
          try {
            localStorage.setItem(CALC_BEST_KEY, String(scoreRef.current));
          } catch {
            // ignore
          }
        }
      }
    }, 250);
    return () => window.clearInterval(id);
  }, [running]);

  const startSprint = (nextTier: CalcTier = tier) => {
    setTier(nextTier);
    setScore(0);
    setAttempts(0);
    setSecondsLeft(60);
    sprintEndsAtRef.current = Date.now() + 60_000;
    setFeedback(null);
    setTypedAnswer('');
    setPrompt(generateCalcPrompt(nextTier));
    setRunning(true);
  };

  const checkValue = (rawStr: string) => {
    const val = parseFloat(rawStr.replace(/,/g, '').trim());
    if (Number.isNaN(val)) return;
    const ok = Math.abs(val - prompt.answer) <= prompt.tolerance;
    setAttempts((a) => a + 1);
    if (ok) {
      setScore((s) => s + 1);
      setFeedback({ ok: true, text: `Correct (${prompt.answer})` });
    } else {
      setFeedback({ ok: false, text: `Expected ${prompt.answer} — ${prompt.hint}` });
    }
    setTypedAnswer('');
    setPrompt(generateCalcPrompt(tier));
  };

  return (
    <div className="grid lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-7 space-y-5 border border-[var(--rule)] bg-[var(--surface)] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-mono-tabular uppercase tracking-wider text-[var(--accent)]">
              QR Calculator Keypad Speed Trainer
            </div>
            <p className="text-xs text-[var(--text-muted)] mt-1">
              Use your keyboard number pad directly on the UCAT calculator (0–9, +, −, *, /, Enter, M+).
              Target: 8+ accurate calculations per minute.
            </p>
          </div>
          <div className="text-xs font-mono-tabular text-[var(--text-muted)]">
            Best: <span className="text-[var(--ink)] font-semibold">{bestScore}</span>/min
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          {(
            [
              ['standard', 'Core Arithmetic'],
              ['percent', 'Percentages & Reverse %'],
              ['multistep', 'Multi-Step & M+'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setTier(id);
                setPrompt(generateCalcPrompt(id));
                setFeedback(null);
              }}
              className={`px-3 py-1.5 border cursor-pointer ${
                tier === id
                  ? 'border-[var(--accent)] text-[var(--accent)]'
                  : 'border-[var(--rule)] text-[var(--text-muted)] hover:text-[var(--ink)]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center justify-between border-y border-[var(--rule)] py-3 text-xs font-mono-tabular">
          <div className="flex items-center gap-4">
            <span className="inline-flex items-center gap-1.5 text-[var(--ink)]">
              <Clock className="w-3.5 h-3.5 text-[var(--accent)]" />
              {secondsLeft}s
            </span>
            <span>
              Correct: <strong className="text-[var(--accent)]">{score}</strong> / {attempts}
            </span>
            {attempts > 0 && (
              <span className="text-[var(--text-muted)]">
                ({Math.round((score / attempts) * 100)}% accuracy)
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => startSprint(tier)}
            className="px-3 py-1.5 bg-[var(--ink)] text-[var(--bg)] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            {running ? <RotateCcw className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {running ? 'Restart 60s' : 'Start 60s Sprint'}
          </button>
        </div>

        <div className="p-5 border border-[var(--rule)] bg-[var(--bg)] space-y-4">
          <div className="text-[11px] font-mono-tabular uppercase tracking-wider text-[var(--text-muted)]">
            {running ? 'Compute on calculator, then submit' : 'Press Start 60s Sprint (or practise untimed below)'}
          </div>
          <div className="font-mono-tabular text-xl sm:text-2xl text-[var(--ink)] font-semibold">
            {prompt.prompt}
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => checkValue(calcDisplay)}
              className="px-4 py-2 bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold cursor-pointer"
            >
              Submit Calc Display ({calcDisplay})
            </button>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                checkValue(typedAnswer);
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                inputMode="decimal"
                value={typedAnswer}
                onChange={(e) => setTypedAnswer(e.target.value)}
                placeholder="Or type answer..."
                className="px-3 py-2 text-xs font-mono-tabular border border-[var(--rule)] bg-[var(--surface)] text-[var(--ink)] w-36 focus:outline-none focus:border-[var(--accent)]"
              />
              <button
                type="submit"
                className="px-3 py-2 border border-[var(--rule)] hover:border-[var(--accent)] text-xs text-[var(--ink)] cursor-pointer"
              >
                Check
              </button>
            </form>
          </div>

          {feedback && (
            <div
              className={`text-xs font-mono-tabular flex items-center gap-1.5 ${
                feedback.ok ? 'text-[var(--accent)]' : 'text-[var(--danger)]'
              }`}
            >
              {feedback.ok ? <Check className="w-3.5 h-3.5" /> : <X className="w-3.5 h-3.5" />}
              {feedback.text}
            </div>
          )}
        </div>
      </div>

      <div className="lg:col-span-5 flex flex-col items-start lg:items-end gap-2">
        <div className="text-[11px] font-mono-tabular uppercase tracking-wider text-[var(--text-muted)]">
          Live Numpad-Enabled UCAT Calculator
        </div>
        <UcatBasicCalculator keyboardEnabled={true} onResultChange={setCalcDisplay} />
      </div>
    </div>
  );
};

/* ── VR Speed Reading (RSVP) & Keyword Scanning Trainer ───────────────────── */
const VrSpeedTrainer: React.FC = () => {
  const [subMode, setSubMode] = useState<'rsvp' | 'scan'>('rsvp');
  const [passageIdx, setPassageIdx] = useState(0);
  const [wpm, setWpm] = useState(360);
  const [chunkSize, setChunkSize] = useState(2);
  const [playing, setPlaying] = useState(false);
  const [wordIdx, setWordIdx] = useState(0);
  const [rsvpDone, setRsvpDone] = useState(false);
  const [compAnswers, setCompAnswers] = useState<Record<number, number>>({});

  // Keyword scan state
  const [scanIdx, setScanIdx] = useState(0);
  const [scanElapsed, setScanElapsed] = useState(0);
  const [scanPicked, setScanPicked] = useState<string | null>(null);
  const scanStartRef = useRef<number>(Date.now());

  const passage = VR_SPEED_TRAINER_PASSAGES[passageIdx];
  const words = useMemo(() => passage.text.split(/\s+/), [passage.text]);

  useEffect(() => {
    if (!playing) return;
    const msPerChunk = Math.max(80, Math.round((60000 / wpm) * chunkSize));
    const id = window.setInterval(() => {
      setWordIdx((idx) => {
        if (idx + chunkSize >= words.length) {
          setPlaying(false);
          setRsvpDone(true);
          return words.length;
        }
        return idx + chunkSize;
      });
    }, msPerChunk);
    return () => window.clearInterval(id);
  }, [playing, wpm, chunkSize, words.length]);

  useEffect(() => {
    if (subMode !== 'scan' || scanPicked !== null) return;
    scanStartRef.current = Date.now();
    setScanElapsed(0);
    const id = window.setInterval(() => {
      setScanElapsed(Math.round((Date.now() - scanStartRef.current) / 100) / 10);
    }, 100);
    return () => window.clearInterval(id);
  }, [subMode, passageIdx, scanIdx, scanPicked]);

  const resetRsvp = (nextIdx = passageIdx) => {
    setPassageIdx(nextIdx);
    setPlaying(false);
    setWordIdx(0);
    setRsvpDone(false);
    setCompAnswers({});
    setScanIdx(0);
    setScanPicked(null);
  };

  const currentChunk = words.slice(wordIdx, wordIdx + chunkSize).join(' ');
  const progressPct = Math.min(100, Math.round((wordIdx / Math.max(1, words.length)) * 100));
  const scanTarget = passage.scanTargets[scanIdx % passage.scanTargets.length];

  return (
    <div className="space-y-5 border border-[var(--rule)] bg-[var(--surface)] p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-xs font-mono-tabular uppercase tracking-wider text-[var(--accent)]">
            VR Speed Reading &amp; Keyword Scanning Trainer
          </div>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            Break subvocalisation at 350–500 WPM, then verify comprehension or drill 15-second keyword scans.
          </p>
        </div>
        <div className="flex items-center gap-1.5 text-xs">
          <button
            type="button"
            onClick={() => setSubMode('rsvp')}
            className={`px-3 py-1.5 border cursor-pointer ${
              subMode === 'rsvp'
                ? 'border-[var(--accent)] text-[var(--accent)]'
                : 'border-[var(--rule)] text-[var(--text-muted)]'
            }`}
          >
            Speed Reader (RSVP)
          </button>
          <button
            type="button"
            onClick={() => {
              setSubMode('scan');
              setScanPicked(null);
            }}
            className={`px-3 py-1.5 border cursor-pointer ${
              subMode === 'scan'
                ? 'border-[var(--accent)] text-[var(--accent)]'
                : 'border-[var(--rule)] text-[var(--text-muted)]'
            }`}
          >
            Keyword Scanning Sprint
          </button>
        </div>
      </div>

      {/* Passage selector */}
      <div className="flex flex-wrap gap-2 text-xs">
        {VR_SPEED_TRAINER_PASSAGES.map((p, idx) => (
          <button
            key={p.id}
            type="button"
            onClick={() => resetRsvp(idx)}
            className={`px-2.5 py-1 border cursor-pointer ${
              idx === passageIdx
                ? 'bg-[var(--ink)] text-[var(--bg)] border-[var(--ink)]'
                : 'border-[var(--rule)] text-[var(--text-muted)] hover:text-[var(--ink)]'
            }`}
          >
            {idx + 1}. {p.title}
          </button>
        ))}
      </div>

      {subMode === 'rsvp' ? (
        <div className="space-y-5">
          <div className="grid sm:grid-cols-2 gap-4 text-xs">
            <label className="space-y-1">
              <div className="flex justify-between font-mono-tabular">
                <span className="text-[var(--text-muted)]">Reading Speed</span>
                <span className="text-[var(--accent)]">{wpm} WPM</span>
              </div>
              <input
                type="range"
                min={250}
                max={650}
                step={25}
                value={wpm}
                onChange={(e) => setWpm(Number(e.target.value))}
                className="w-full accent-[var(--accent)]"
              />
            </label>
            <label className="space-y-1">
              <div className="flex justify-between font-mono-tabular">
                <span className="text-[var(--text-muted)]">Words per Flash</span>
                <span className="text-[var(--accent)]">{chunkSize} words</span>
              </div>
              <input
                type="range"
                min={1}
                max={4}
                step={1}
                value={chunkSize}
                onChange={(e) => setChunkSize(Number(e.target.value))}
                className="w-full accent-[var(--accent)]"
              />
            </label>
          </div>

          <div className="border border-[var(--rule)] bg-[var(--bg)] p-8 text-center space-y-4">
            <div className="h-14 flex items-center justify-center font-display text-2xl sm:text-3xl text-[var(--ink)]">
              {rsvpDone
                ? 'Passage complete — answer below'
                : currentChunk || 'Press Play to begin'}
            </div>
            <div className="w-full h-1 bg-[var(--rule)] overflow-hidden">
              <div
                className="h-full bg-[var(--accent)] transition-all duration-100"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <div className="flex items-center justify-center gap-3 text-xs">
              <button
                type="button"
                onClick={() => {
                  if (rsvpDone) {
                    setWordIdx(0);
                    setRsvpDone(false);
                    setCompAnswers({});
                  }
                  setPlaying((p) => !p);
                }}
                className="px-4 py-2 bg-[var(--ink)] text-[var(--bg)] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                {playing ? 'Pause' : rsvpDone ? 'Replay' : 'Play'}
              </button>
              <button
                type="button"
                onClick={() => resetRsvp(passageIdx)}
                className="px-3 py-2 border border-[var(--rule)] text-[var(--text-muted)] hover:text-[var(--ink)] inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Reset
              </button>
            </div>
          </div>

          {rsvpDone && (
            <div className="space-y-3">
              <div className="text-xs font-mono-tabular uppercase tracking-wider text-[var(--accent)]">
                Retention Check ({wpm} WPM)
              </div>
              {passage.comprehension.map((cq, idx) => {
                const picked = compAnswers[idx];
                return (
                  <div key={idx} className="border border-[var(--rule)] bg-[var(--bg)] p-4 space-y-2.5">
                    <div className="text-sm text-[var(--ink)]">{cq.stem}</div>
                    <div className="flex flex-wrap gap-2">
                      {cq.options.map((opt, oi) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setCompAnswers((prev) => ({ ...prev, [idx]: oi }))}
                          className={`px-3 py-1.5 text-xs border cursor-pointer ${
                            picked === oi
                              ? oi === cq.answer
                                ? 'border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent)]'
                                : 'border-[var(--danger)] bg-[var(--danger)]/15 text-[var(--danger)]'
                              : 'border-[var(--rule)] text-[var(--text-muted)] hover:text-[var(--ink)]'
                          }`}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                    {picked !== undefined && (
                      <p className="text-xs text-[var(--text-muted)]">{cq.explanation}</p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="grid lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-7 border border-[var(--rule)] bg-[var(--bg)] p-5">
            <div className="text-xs font-mono-tabular uppercase tracking-wider text-[var(--text-muted)] mb-2">
              {passage.title} · {passage.category}
            </div>
            <p className="font-serif-passage text-sm text-[var(--text)] leading-relaxed">
              {passage.text}
            </p>
          </div>
          <div className="lg:col-span-5 border border-[var(--rule)] bg-[var(--bg)] p-5 space-y-4">
            <div className="flex items-center justify-between text-xs font-mono-tabular">
              <span className="text-[var(--accent)] inline-flex items-center gap-1">
                <Search className="w-3.5 h-3.5" /> Scan Target {(scanIdx % passage.scanTargets.length) + 1}/{passage.scanTargets.length}
              </span>
              <span className={scanElapsed > 15 ? 'text-[var(--gold)]' : 'text-[var(--ink)]'}>
                {scanElapsed.toFixed(1)}s (target &lt;15s)
              </span>
            </div>
            <div className="text-sm font-medium text-[var(--ink)]">{scanTarget.prompt}</div>
            <div className="grid grid-cols-2 gap-2">
              {scanTarget.options.map((opt) => {
                const isPicked = scanPicked === opt;
                const isRight = opt === scanTarget.answer;
                return (
                  <button
                    key={opt}
                    type="button"
                    disabled={scanPicked !== null}
                    onClick={() => setScanPicked(opt)}
                    className={`px-3 py-2 text-xs font-mono-tabular border cursor-pointer ${
                      scanPicked !== null && isRight
                        ? 'border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent)]'
                        : isPicked && !isRight
                        ? 'border-[var(--danger)] bg-[var(--danger)]/15 text-[var(--danger)]'
                        : 'border-[var(--rule)] text-[var(--ink)] hover:border-[var(--accent)]'
                    }`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
            {scanPicked !== null && (
              <div className="flex items-center justify-between pt-2 border-t border-[var(--rule)] text-xs">
                <span className={scanPicked === scanTarget.answer ? 'text-[var(--accent)]' : 'text-[var(--danger)]'}>
                  {scanPicked === scanTarget.answer
                    ? `Found in ${scanElapsed.toFixed(1)}s`
                    : `Correct target: ${scanTarget.answer}`}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setScanIdx((i) => i + 1);
                    setScanPicked(null);
                  }}
                  className="text-[var(--accent)] font-semibold hover:underline cursor-pointer"
                >
                  Next target →
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

/* ── DM Syllogism Arrow & Visual SVG Venn Rapid Trainer ───────────────────── */
const DmRapidTrainer: React.FC = () => {
  const [subMode, setSubMode] = useState<'syllogism' | 'venn'>('syllogism');
  const [sylIdx, setSylIdx] = useState(0);
  const [sylPicked, setSylPicked] = useState<boolean | null>(null);
  const [sylStreak, setSylStreak] = useState(0);

  const [vennIdx, setVennIdx] = useState(0);
  const [vennPicked, setVennPicked] = useState<number | null>(null);

  const syl = DM_SYLLOGISM_FLASHES[sylIdx % DM_SYLLOGISM_FLASHES.length];
  const vennItem = DM_VENN_FLASHES[vennIdx % DM_VENN_FLASHES.length];

  return (
    <div className="space-y-5 border border-[var(--rule)] bg-[var(--surface)] p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-xs font-mono-tabular uppercase tracking-wider text-[var(--accent)]">
            DM Syllogism &amp; Visual Venn Trainer
          </div>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            Drill UCAT quantifier rules (All / Some / Most &gt;50% / Only) and visual 2-set &amp; 3-set Venn regions.
          </p>
        </div>
        <div className="flex items-center gap-1.5 text-xs">
          <button
            type="button"
            onClick={() => setSubMode('syllogism')}
            className={`px-3 py-1.5 border cursor-pointer ${
              subMode === 'syllogism'
                ? 'border-[var(--accent)] text-[var(--accent)]'
                : 'border-[var(--rule)] text-[var(--text-muted)]'
            }`}
          >
            Syllogism Arrows ({DM_SYLLOGISM_FLASHES.length})
          </button>
          <button
            type="button"
            onClick={() => setSubMode('venn')}
            className={`px-3 py-1.5 border cursor-pointer ${
              subMode === 'venn'
                ? 'border-[var(--accent)] text-[var(--accent)]'
                : 'border-[var(--rule)] text-[var(--text-muted)]'
            }`}
          >
            Visual Venn ({DM_VENN_FLASHES.length})
          </button>
        </div>
      </div>

      {subMode === 'syllogism' ? (
        <div className="border border-[var(--rule)] bg-[var(--bg)] p-5 space-y-4">
          <div className="flex items-center justify-between text-xs font-mono-tabular text-[var(--text-muted)]">
            <span>
              Item {(sylIdx % DM_SYLLOGISM_FLASHES.length) + 1} / {DM_SYLLOGISM_FLASHES.length}
            </span>
            <span className="text-[var(--accent)]">Streak: {sylStreak}</span>
          </div>
          <div className="text-sm text-[var(--text)] leading-relaxed">{syl.premises}</div>
          <div className="p-3.5 border-l-2 border-[var(--accent)] bg-[var(--surface)] text-sm font-medium text-[var(--ink)]">
            Conclusion: “{syl.conclusion}”
          </div>
          <div className="flex items-center gap-3">
            {([true, false] as const).map((choice) => {
              const isSelected = sylPicked === choice;
              const isCorrect = choice === syl.follows;
              return (
                <button
                  key={String(choice)}
                  type="button"
                  disabled={sylPicked !== null}
                  onClick={() => {
                    setSylPicked(choice);
                    setSylStreak((s) => (choice === syl.follows ? s + 1 : 0));
                  }}
                  className={`px-5 py-2 text-xs font-semibold border cursor-pointer ${
                    sylPicked !== null && isCorrect
                      ? 'border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent)]'
                      : isSelected && !isCorrect
                      ? 'border-[var(--danger)] bg-[var(--danger)]/15 text-[var(--danger)]'
                      : 'border-[var(--rule)] text-[var(--ink)] hover:border-[var(--accent)]'
                  }`}
                >
                  {choice ? 'Yes — Follows' : 'No — Does Not Follow'}
                </button>
              );
            })}
          </div>
          {sylPicked !== null && (
            <div className="pt-3 border-t border-[var(--rule)] flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1 text-xs">
                <div className="font-mono-tabular text-[var(--accent)]">Rule: {syl.rule}</div>
                <p className="text-[var(--text-muted)]">{syl.explanation}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSylIdx((i) => i + 1);
                  setSylPicked(null);
                }}
                className="px-3.5 py-1.5 bg-[var(--ink)] text-[var(--bg)] text-xs font-semibold cursor-pointer"
              >
                Next statement →
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="grid lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-6">
            <UcatVennVisual venn={vennItem.venn} theme="dark" />
          </div>
          <div className="lg:col-span-6 border border-[var(--rule)] bg-[var(--bg)] p-5 space-y-4">
            <div className="text-xs font-mono-tabular text-[var(--text-muted)]">
              {vennItem.title} · {(vennIdx % DM_VENN_FLASHES.length) + 1}/{DM_VENN_FLASHES.length}
            </div>
            <div className="text-sm font-medium text-[var(--ink)]">{vennItem.question}</div>
            <div className="grid grid-cols-2 gap-2">
              {vennItem.options.map((opt, idx) => {
                const isSelected = vennPicked === idx;
                const isCorrect = idx === vennItem.answer;
                return (
                  <button
                    key={opt}
                    type="button"
                    disabled={vennPicked !== null}
                    onClick={() => setVennPicked(idx)}
                    className={`px-3 py-2 text-xs font-mono-tabular border cursor-pointer ${
                      vennPicked !== null && isCorrect
                        ? 'border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent)]'
                        : isSelected && !isCorrect
                        ? 'border-[var(--danger)] bg-[var(--danger)]/15 text-[var(--danger)]'
                        : 'border-[var(--rule)] text-[var(--ink)] hover:border-[var(--accent)]'
                    }`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
            {vennPicked !== null && (
              <div className="pt-3 border-t border-[var(--rule)] flex flex-wrap items-center justify-between gap-2 text-xs">
                <p className="text-[var(--text-muted)]">{vennItem.explanation}</p>
                <button
                  type="button"
                  onClick={() => {
                    setVennIdx((i) => i + 1);
                    setVennPicked(null);
                  }}
                  className="text-[var(--accent)] font-semibold hover:underline cursor-pointer"
                >
                  Next Venn →
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

/* ── Main UCAT Skills Trainers Hub ────────────────────────────────────────── */
export const UcatSkillsTrainers: React.FC = () => {
  const [activeTrainer, setActiveTrainer] = useState<'calc' | 'vr' | 'dm'>('calc');

  return (
    <div className="space-y-5">
      <div className="grid sm:grid-cols-3 gap-3">
        {(
          [
            {
              id: 'calc',
              icon: Calculator,
              tag: 'QR Speed',
              title: 'Calculator Keypad Trainer',
              desc: '60-second numpad sprints with M+ / M− memory',
            },
            {
              id: 'vr',
              icon: Zap,
              tag: 'VR Pacing',
              title: 'Speed Reading & Scanning',
              desc: '250–650 WPM RSVP pacer + 15s keyword scans',
            },
            {
              id: 'dm',
              icon: GitBranch,
              tag: 'DM Logic',
              title: 'Syllogism & Visual Venn',
              desc: 'Quantifier arrow drills + interactive SVG Venns',
            },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = activeTrainer === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTrainer(item.id)}
              className={`p-4 border text-left transition-colors cursor-pointer ${
                active
                  ? 'border-[var(--accent)] bg-[var(--surface)]'
                  : 'border-[var(--rule)] bg-[var(--bg)] hover:border-[var(--border-strong)]'
              }`}
            >
              <div className="flex items-center justify-between text-[11px] font-mono-tabular">
                <span className={active ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'}>
                  {item.tag}
                </span>
                <Icon className={`w-3.5 h-3.5 ${active ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'}`} />
              </div>
              <div className="text-sm font-semibold text-[var(--ink)] mt-1">{item.title}</div>
              <div className="text-xs text-[var(--text-muted)] mt-0.5">{item.desc}</div>
            </button>
          );
        })}
      </div>

      {activeTrainer === 'calc' && <CalculatorSpeedTrainer />}
      {activeTrainer === 'vr' && <VrSpeedTrainer />}
      {activeTrainer === 'dm' && <DmRapidTrainer />}
    </div>
  );
};
