import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Calculator,
  Clock,
  Flag,
  Flame,
  RotateCcw,
  Target,
} from 'lucide-react';
import {
  UCAT_BANK,
  UCAT_SUBTEST_META,
  UcatBankQuestion,
  UcatSubtest,
} from '../data/packs/ucat-practice/ucatExtras';
import { UcatBasicCalculator } from './ExamRevisionTools';
import { UcatChartVisual, UcatVennVisual } from './UcatVisuals';
import { GenericAttempt } from './TestWorkspace';

export type UcatUserAnswer =
  | number
  | (number | null)[]
  | { most: number | null; least: number | null }
  | undefined;

export function ucatMaxMarks(q: Pick<UcatBankQuestion, 'format' | 'maxMarks'>): number {
  if (typeof q.maxMarks === 'number') return q.maxMarks;
  return q.format === 'yes-no-5' ? 2 : 1;
}

export function ucatScoreQuestion(
  q: Pick<UcatBankQuestion, 'format' | 'answer'>,
  ans: UcatUserAnswer
): number {
  if (ans === undefined) return 0;
  if (q.format === 'single-choice' || q.format === 'true-false-cant-tell') {
    return typeof ans === 'number' && ans === q.answer ? 1 : 0;
  }
  if (q.format === 'appropriateness' || q.format === 'importance') {
    if (typeof ans !== 'number' || typeof q.answer !== 'number') return 0;
    const diff = Math.abs(ans - q.answer);
    if (diff === 0) return 1;
    if (diff === 1) return 0.5;
    return 0;
  }
  if (q.format === 'yes-no-5') {
    if (!Array.isArray(ans) || !Array.isArray(q.answer)) return 0;
    let right = 0;
    for (let i = 0; i < q.answer.length; i++) {
      if (ans[i] === q.answer[i]) right += 1;
    }
    if (right === q.answer.length) return 2;
    if (right === q.answer.length - 1) return 1;
    return 0;
  }
  if (q.format === 'most-least') {
    if (
      typeof ans !== 'object' ||
      Array.isArray(ans) ||
      !Array.isArray(q.answer) ||
      ans.most === null ||
      ans.least === null ||
      ans.most === ans.least
    ) {
      return 0;
    }
    let pts = 0;
    if (ans.most === q.answer[0]) pts += 0.5;
    if (ans.least === q.answer[1]) pts += 0.5;
    return pts;
  }
  return 0;
}

export function ucatIsAnswered(
  q: Pick<UcatBankQuestion, 'format'>,
  ans: UcatUserAnswer
): boolean {
  if (ans === undefined) return false;
  if (q.format === 'yes-no-5') {
    return Array.isArray(ans) && ans.some((v) => v !== null);
  }
  if (q.format === 'most-least') {
    return (
      typeof ans === 'object' &&
      !Array.isArray(ans) &&
      ans.most !== null &&
      ans.least !== null &&
      ans.most !== ans.least
    );
  }
  return typeof ans === 'number';
}

/* ── Persistent Local Practice Store ──────────────────────────────────────── */
const UCAT_STORE_KEY = 'ratio_ucat_practice_v1';

export interface UcatItemRecord {
  subtest: UcatSubtest;
  attempts: number;
  bestRatio: number;
  lastRatio: number;
  avgSeconds: number;
  inQueue: boolean;
  mistakeReason?: string;
  lastAnsweredAt: string;
}

export interface UcatPracticeStore {
  items: Record<string, UcatItemRecord>;
  completedDays: string[];
}

export function loadUcatPracticeStore(): UcatPracticeStore {
  try {
    const raw = localStorage.getItem(UCAT_STORE_KEY);
    if (!raw) return { items: {}, completedDays: [] };
    const parsed = JSON.parse(raw);
    return {
      items: parsed && typeof parsed.items === 'object' && parsed.items ? parsed.items : {},
      completedDays: Array.isArray(parsed?.completedDays) ? parsed.completedDays : [],
    };
  } catch {
    return { items: {}, completedDays: [] };
  }
}

function saveUcatPracticeStore(store: UcatPracticeStore): void {
  try {
    localStorage.setItem(UCAT_STORE_KEY, JSON.stringify(store));
  } catch {
    // ignore storage errors
  }
}

function todayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function getDailyFive(day: string): UcatBankQuestion[] {
  let seed = 0;
  for (let i = 0; i < day.length; i++) {
    seed = (seed * 31 + day.charCodeAt(i)) % 1000003;
  }
  const bySub: Record<UcatSubtest, UcatBankQuestion[]> = {
    VR: UCAT_BANK.questions.filter((q) => q.subtest === 'VR'),
    DM: UCAT_BANK.questions.filter((q) => q.subtest === 'DM'),
    QR: UCAT_BANK.questions.filter((q) => q.subtest === 'QR'),
    SJT: UCAT_BANK.questions.filter((q) => q.subtest === 'SJT'),
  };
  const pick = (arr: UcatBankQuestion[], offset: number) =>
    arr[(seed + offset * 7) % arr.length];
  return [
    pick(bySub.VR, 1),
    pick(bySub.DM, 2),
    pick(bySub.QR, 3),
    pick(bySub.QR, 11),
    pick(bySub.SJT, 5),
  ];
}

function fmtClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

interface ActiveSession {
  label: string;
  kind: 'daily' | 'custom' | 'queue';
  timed: boolean;
  extraTime25: boolean;
  questions: UcatBankQuestion[];
  totalSeconds: number;
}

const ACTIVE_SESSION_KEY = 'ratio_ucat_active_session_v1';

interface SavedSessionDraft {
  label: string;
  kind: ActiveSession['kind'];
  timed: boolean;
  extraTime25: boolean;
  questionIds: string[];
  totalSeconds: number;
  idx: number;
  answers: Record<string, UcatUserAnswer>;
  checked: Record<string, boolean>;
  flagged: Record<string, boolean>;
  reasons: Record<string, string>;
  qSeconds: Record<string, number>;
  secondsLeft: number;
}

function loadSessionDraft(): (SavedSessionDraft & { questions: UcatBankQuestion[] }) | null {
  try {
    const raw = sessionStorage.getItem(ACTIVE_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedSessionDraft;
    if (!Array.isArray(parsed?.questionIds) || parsed.questionIds.length === 0) return null;
    const byId = new Map(UCAT_BANK.questions.map((q) => [q.id, q]));
    const questions = parsed.questionIds
      .map((id) => byId.get(id))
      .filter((q): q is UcatBankQuestion => Boolean(q));
    if (questions.length === 0) return null;
    return { ...parsed, questions };
  } catch {
    return null;
  }
}

function clearSessionDraft(): void {
  try {
    sessionStorage.removeItem(ACTIVE_SESSION_KEY);
  } catch {
    // ignore
  }
}

interface UcatPracticeSuiteProps {
  extraTime25: boolean;
  onSaveAttempt: (attempt: GenericAttempt) => void;
  onStoreChange?: (store: UcatPracticeStore) => void;
}

export const UcatPracticeSuite: React.FC<UcatPracticeSuiteProps> = ({
  extraTime25,
  onSaveAttempt,
  onStoreChange,
}) => {
  const [store, setStore] = useState<UcatPracticeStore>(() => loadUcatPracticeStore());
  const [subtestFilter, setSubtestFilter] = useState<'ALL' | UcatSubtest>('ALL');
  const [subtypeFilter, setSubtypeFilter] = useState<string>('ALL');
  const [diffFilter, setDiffFilter] = useState<0 | 1 | 2 | 3>(0);
  const [statusFilter, setStatusFilter] = useState<'all' | 'unseen' | 'missed'>('all');
  const [countChoice, setCountChoice] = useState<5 | 10 | 20>(10);
  const [timedMode, setTimedMode] = useState(true);

  const initialDraft = useMemo(() => loadSessionDraft(), []);

  const [session, setSession] = useState<ActiveSession | null>(() =>
    initialDraft
      ? {
          label: initialDraft.label,
          kind: initialDraft.kind,
          timed: initialDraft.timed,
          extraTime25: initialDraft.extraTime25,
          questions: initialDraft.questions,
          totalSeconds: initialDraft.totalSeconds,
        }
      : null
  );
  const [idx, setIdx] = useState(() =>
    initialDraft ? Math.min(initialDraft.idx, initialDraft.questions.length - 1) : 0
  );
  const [answers, setAnswers] = useState<Record<string, UcatUserAnswer>>(
    () => initialDraft?.answers ?? {}
  );
  const [checked, setChecked] = useState<Record<string, boolean>>(
    () => initialDraft?.checked ?? {}
  );
  const [flagged, setFlagged] = useState<Record<string, boolean>>(
    () => initialDraft?.flagged ?? {}
  );
  const [reasons, setReasons] = useState<Record<string, string>>(
    () => initialDraft?.reasons ?? {}
  );
  const [qSeconds, setQSeconds] = useState<Record<string, number>>(
    () => initialDraft?.qSeconds ?? {}
  );
  const [secondsLeft, setSecondsLeft] = useState(() => initialDraft?.secondsLeft ?? 0);
  const [finished, setFinished] = useState(false);
  const [showCalc, setShowCalc] = useState(false);

  // Persist unfinished session across tab/mode unmounts
  useEffect(() => {
    if (!session || finished) {
      clearSessionDraft();
      return;
    }
    try {
      const draft: SavedSessionDraft = {
        label: session.label,
        kind: session.kind,
        timed: session.timed,
        extraTime25: session.extraTime25,
        questionIds: session.questions.map((q) => q.id),
        totalSeconds: session.totalSeconds,
        idx,
        answers,
        checked,
        flagged,
        reasons,
        qSeconds,
        secondsLeft,
      };
      sessionStorage.setItem(ACTIVE_SESSION_KEY, JSON.stringify(draft));
    } catch {
      // ignore
    }
  }, [session, finished, idx, answers, checked, flagged, reasons, qSeconds, secondsLeft]);

  const qStartRef = useRef<number>(Date.now());
  const today = useMemo(() => todayKey(), []);
  const dailyQuestions = useMemo(() => getDailyFive(today), [today]);
  const dailyDone = store.completedDays.includes(today);

  const updateStore = (next: UcatPracticeStore) => {
    setStore(next);
    saveUcatPracticeStore(next);
    onStoreChange?.(next);
  };

  const availableSubtypes = useMemo(() => {
    const pool =
      subtestFilter === 'ALL'
        ? UCAT_BANK.questions
        : UCAT_BANK.questions.filter((q) => q.subtest === subtestFilter);
    return Array.from(new Set(pool.map((q) => q.subtype)));
  }, [subtestFilter]);

  const matchingQuestions = useMemo(() => {
    return UCAT_BANK.questions.filter((q) => {
      if (subtestFilter !== 'ALL' && q.subtest !== subtestFilter) return false;
      if (subtypeFilter !== 'ALL' && q.subtype !== subtypeFilter) return false;
      if (diffFilter !== 0 && q.difficulty !== diffFilter) return false;
      const rec = store.items[q.id];
      if (statusFilter === 'unseen' && rec) return false;
      if (statusFilter === 'missed' && (!rec || !rec.inQueue)) return false;
      return true;
    });
  }, [subtestFilter, subtypeFilter, diffFilter, statusFilter, store.items]);

  const mistakeQueueQuestions = useMemo(() => {
    return UCAT_BANK.questions.filter((q) => store.items[q.id]?.inQueue);
  }, [store.items]);

  const seenCount = Object.keys(store.items).length;

  // Track time spent on current question
  const recordCurrentQuestionTime = (qId: string) => {
    const elapsed = Math.max(1, Math.round((Date.now() - qStartRef.current) / 1000));
    setQSeconds((prev) => ({ ...prev, [qId]: (prev[qId] ?? 0) + elapsed }));
    qStartRef.current = Date.now();
  };

  useEffect(() => {
    if (!session || finished || !session.timed) return;
    if (secondsLeft <= 0) {
      finishSession();
      return;
    }
    const id = window.setTimeout(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => window.clearTimeout(id);
  }, [session, finished, secondsLeft]);

  // Pearson VUE keyboard shortcuts during active practice
  useEffect(() => {
    if (!session || finished) return;
    const onKey = (e: KeyboardEvent) => {
      if (!e.altKey) return;
      const k = e.key.toLowerCase();
      const curQ = session.questions[idx];
      if (k === 'n') {
        e.preventDefault();
        if (idx < session.questions.length - 1) {
          recordCurrentQuestionTime(curQ.id);
          setIdx((i) => i + 1);
        }
      } else if (k === 'p') {
        e.preventDefault();
        if (idx > 0) {
          recordCurrentQuestionTime(curQ.id);
          setIdx((i) => i - 1);
        }
      } else if (k === 'f') {
        e.preventDefault();
        setFlagged((f) => ({ ...f, [curQ.id]: !f[curQ.id] }));
      } else if (k === 'c') {
        e.preventDefault();
        setShowCalc((c) => !c);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const launchSession = (
    label: string,
    kind: ActiveSession['kind'],
    questions: UcatBankQuestion[],
    timed: boolean
  ) => {
    if (questions.length === 0) return;
    const mult = extraTime25 ? 1.25 : 1;
    const totalSeconds = Math.round(
      questions.reduce((sum, q) => sum + q.targetSeconds * mult, 0)
    );
    setSession({ label, kind, timed, extraTime25, questions, totalSeconds });
    setIdx(0);
    setAnswers({});
    setChecked({});
    setFlagged({});
    setReasons({});
    setQSeconds({});
    setSecondsLeft(totalSeconds);
    setFinished(false);
    setShowCalc(false);
    qStartRef.current = Date.now();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const finishSession = () => {
    if (!session) return;
    const curQ = session.questions[idx];
    const finalElapsed = Math.max(1, Math.round((Date.now() - qStartRef.current) / 1000));
    const finalQSeconds: Record<string, number> = {
      ...qSeconds,
      [curQ.id]: (qSeconds[curQ.id] ?? 0) + finalElapsed,
    };
    setQSeconds(finalQSeconds);

    let earned = 0;
    let maxTotal = 0;
    const latestStore = loadUcatPracticeStore();
    const nextItems = { ...latestStore.items };
    const nowIso = new Date().toISOString();

    for (const q of session.questions) {
      const pts = ucatScoreQuestion(q, answers[q.id]);
      const maxP = ucatMaxMarks(q);
      earned += pts;
      maxTotal += maxP;
      const ratio = maxP > 0 ? pts / maxP : 0;
      const prev = nextItems[q.id];
      const sec = finalQSeconds[q.id] ?? q.targetSeconds;
      const attempts = (prev?.attempts ?? 0) + 1;
      const avgSeconds = prev
        ? Math.round((prev.avgSeconds * prev.attempts + sec) / attempts)
        : sec;
      const shouldQueue = ratio < 1 || !!flagged[q.id];
      nextItems[q.id] = {
        subtest: q.subtest,
        attempts,
        bestRatio: Math.max(prev?.bestRatio ?? 0, ratio),
        lastRatio: ratio,
        avgSeconds,
        inQueue: ratio === 1 && !flagged[q.id] ? false : shouldQueue,
        mistakeReason: reasons[q.id] ?? prev?.mistakeReason,
        lastAnsweredAt: nowIso,
      };
    }

    const completedDays =
      session.kind === 'daily' && !latestStore.completedDays.includes(today)
        ? [...latestStore.completedDays, today]
        : latestStore.completedDays;

    updateStore({ items: nextItems, completedDays });

    onSaveAttempt({
      id: `ucat-bank-${Date.now()}`,
      testId: 'ucat',
      testCode: session.label,
      correct: Math.round(earned * 10) / 10,
      total: maxTotal,
      createdAt: nowIso,
    });
    setFinished(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const setMistakeReason = (qId: string, reasonId: string) => {
    setReasons((prev) => ({ ...prev, [qId]: reasonId }));
    const latestStore = loadUcatPracticeStore();
    if (latestStore.items[qId]) {
      updateStore({
        ...latestStore,
        items: {
          ...latestStore.items,
          [qId]: { ...latestStore.items[qId], mistakeReason: reasonId, inQueue: true },
        },
      });
    }
  };

  /* ── Active Session Runner ──────────────────────────────────────────────── */
  if (session) {
    if (finished) {
      const earned = session.questions.reduce(
        (sum, q) => sum + ucatScoreQuestion(q, answers[q.id]),
        0
      );
      const maxTotal = session.questions.reduce((sum, q) => sum + ucatMaxMarks(q), 0);
      const pct = Math.round((earned / Math.max(1, maxTotal)) * 100);

      return (
        <div className="space-y-6">
          <div className="border border-[var(--rule)] bg-[var(--surface)] p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-xs font-mono-tabular uppercase tracking-wider text-[var(--accent)]">
                {session.label} · Complete
              </div>
              <div className="font-display text-3xl text-[var(--ink)] mt-1">
                {Math.round(earned * 10) / 10} / {maxTotal} marks ({pct}%)
              </div>
              <p className="text-xs text-[var(--text-muted)] mt-1">
                Missed or flagged items have been added to your UCAT Mistake Queue. Tag any mistake reason below to track recurring traps.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  launchSession(session.label, session.kind, session.questions, session.timed)
                }
                className="px-3.5 py-2 border border-[var(--rule)] text-xs font-medium text-[var(--ink)] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Retry Set
              </button>
              <button
                type="button"
                onClick={() => setSession(null)}
                className="px-4 py-2 bg-[var(--ink)] text-[var(--bg)] text-xs font-semibold cursor-pointer"
              >
                Back to Practice Bank
              </button>
            </div>
          </div>

          <div className="space-y-4">
            {session.questions.map((q, i) => {
              const pts = ucatScoreQuestion(q, answers[q.id]);
              const maxP = ucatMaxMarks(q);
              const spent = qSeconds[q.id] ?? 0;
              const target = Math.round(q.targetSeconds * (session.extraTime25 ? 1.25 : 1));
              const overPace = spent > target;
              const keyText =
                q.format === 'yes-no-5' && Array.isArray(q.answer)
                  ? q.answer.map((v, si) => `S${si + 1}: ${v === 0 ? 'Yes' : 'No'}`).join(' · ')
                  : q.format === 'most-least' && Array.isArray(q.answer)
                  ? `Most: ${q.options[q.answer[0]]} | Least: ${q.options[q.answer[1]]}`
                  : typeof q.answer === 'number'
                  ? q.options[q.answer]
                  : '';
              const activeReason = reasons[q.id] ?? store.items[q.id]?.mistakeReason ?? '';

              return (
                <div key={q.id} className="border border-[var(--rule)] bg-[var(--surface)] p-5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono-tabular">
                    <span className="text-[var(--text-muted)]">
                      Q{i + 1} · {q.subtest} · {q.subtype} · Trap: {q.trapTag}
                    </span>
                    <div className="flex items-center gap-3">
                      <span className={overPace ? 'text-[var(--gold)]' : 'text-[var(--text-muted)]'}>
                        {spent}s / {target}s target
                      </span>
                      <span
                        className={
                          pts === maxP
                            ? 'text-[var(--accent)] font-semibold'
                            : pts > 0
                            ? 'text-[var(--gold)] font-semibold'
                            : 'text-[var(--danger)] font-semibold'
                        }
                      >
                        {pts} / {maxP}
                      </span>
                    </div>
                  </div>
                  <div className="text-sm text-[var(--ink)] font-medium">{q.stem}</div>
                  <div className="text-xs text-[var(--accent)]">Key: {keyText}</div>
                  <p className="text-xs text-[var(--text-muted)] leading-relaxed">{q.explanation}</p>

                  {pts < maxP && (
                    <div className="pt-2 border-t border-[var(--rule)] flex flex-wrap items-center gap-1.5 text-[11px]">
                      <span className="text-[var(--text-muted)] mr-1">Tag mistake:</span>
                      {UCAT_BANK.mistakeReasons.map((mr) => (
                        <button
                          key={mr.id}
                          type="button"
                          onClick={() => setMistakeReason(q.id, mr.id)}
                          className={`px-2 py-0.5 border cursor-pointer ${
                            activeReason === mr.id
                              ? 'border-[var(--accent)] text-[var(--accent)] bg-[var(--accent)]/10'
                              : 'border-[var(--rule)] text-[var(--text-muted)] hover:text-[var(--ink)]'
                          }`}
                        >
                          {mr.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      );
    }

    const q = session.questions[idx];
    const currentAns = answers[q.id];
    const isChecked = !!checked[q.id];
    const hasStim = Boolean(q.stimulus || q.chart || q.venn);

    return (
      <div className="space-y-4">
        {/* Top bar */}
        <div className="border border-[var(--rule)] bg-[var(--surface)] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs font-mono-tabular">
          <div className="flex items-center gap-3">
            <span className="text-[var(--accent)] font-semibold">{q.subtest}</span>
            <span className="text-[var(--text-muted)]">{q.subtype}</span>
            <span className="text-[var(--ink)]">
              Q {idx + 1} / {session.questions.length}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {session.timed && (
              <span
                className={`inline-flex items-center gap-1 px-2 py-1 border border-[var(--rule)] ${
                  secondsLeft < 60 ? 'text-[var(--danger)]' : 'text-[var(--ink)]'
                }`}
              >
                <Clock className="w-3.5 h-3.5" /> {fmtClock(secondsLeft)}
              </span>
            )}
            {(q.subtest === 'QR' || q.subtest === 'DM') && (
              <button
                type="button"
                onClick={() => setShowCalc((c) => !c)}
                className={`px-2.5 py-1 border inline-flex items-center gap-1 cursor-pointer ${
                  showCalc
                    ? 'border-[var(--accent)] text-[var(--accent)]'
                    : 'border-[var(--rule)] text-[var(--text-muted)] hover:text-[var(--ink)]'
                }`}
              >
                <Calculator className="w-3.5 h-3.5" /> Calc (Alt+C)
              </button>
            )}
            <button
              type="button"
              onClick={() => setFlagged((f) => ({ ...f, [q.id]: !f[q.id] }))}
              className={`px-2.5 py-1 border inline-flex items-center gap-1 cursor-pointer ${
                flagged[q.id]
                  ? 'border-[var(--gold)] text-[var(--gold)]'
                  : 'border-[var(--rule)] text-[var(--text-muted)] hover:text-[var(--ink)]'
              }`}
            >
              <Flag className="w-3.5 h-3.5" /> {flagged[q.id] ? 'Flagged' : 'Flag (Alt+F)'}
            </button>
            <button
              type="button"
              onClick={() => setSession(null)}
              className="px-2.5 py-1 border border-[var(--rule)] text-[var(--text-muted)] hover:text-[var(--ink)] cursor-pointer"
            >
              Exit
            </button>
          </div>
        </div>

        {showCalc && (
          <div className="fixed top-24 right-6 z-50">
            <UcatBasicCalculator keyboardEnabled={true} />
          </div>
        )}

        <div
          className={`border border-[var(--rule)] bg-[var(--surface)] grid ${
            hasStim ? 'lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-[var(--rule)]' : ''
          }`}
        >
          {hasStim && (
            <div className="p-5 sm:p-6 space-y-4">
              {q.groupTitle && (
                <div className="text-xs font-mono-tabular uppercase tracking-wider text-[var(--accent)]">
                  {q.groupTitle}
                </div>
              )}
              {q.stimulus && (
                <p className="font-serif-passage text-sm text-[var(--text)] leading-relaxed whitespace-pre-line">
                  {q.stimulus}
                </p>
              )}
              {q.chart && <UcatChartVisual chart={q.chart} theme="dark" />}
              {q.venn && <UcatVennVisual venn={q.venn} theme="dark" />}
            </div>
          )}

          <div className="p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between text-[11px] font-mono-tabular text-[var(--text-muted)]">
              <span>Target pace: {Math.round(q.targetSeconds * (session.extraTime25 ? 1.25 : 1))}s</span>
              <span>Difficulty {q.difficulty}/3</span>
            </div>
            <div className="text-sm sm:text-[15px] font-medium text-[var(--ink)] whitespace-pre-line leading-relaxed">
              {q.stem}
            </div>

            {q.format === 'yes-no-5' && q.statements ? (
              <div className="border-t border-[var(--rule)] divide-y divide-[var(--rule)]">
                {q.statements.map((stmt, sIdx) => {
                  const arr = Array.isArray(currentAns)
                    ? currentAns
                    : new Array(q.statements!.length).fill(null);
                  const val = arr[sIdx];
                  return (
                    <div key={sIdx} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <span className="text-xs sm:text-sm text-[var(--text)]">
                        {sIdx + 1}. {stmt}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {q.options.map((optLabel, oIdx) => (
                          <button
                            key={optLabel}
                            type="button"
                            disabled={isChecked}
                            onClick={() => {
                              if (isChecked) return;
                              const next = [...arr];
                              next[sIdx] = oIdx;
                              setAnswers((prev) => ({ ...prev, [q.id]: next }));
                            }}
                            className={`px-3 py-1 text-xs font-semibold border ${
                              isChecked ? 'cursor-default opacity-80' : 'cursor-pointer'
                            } ${
                              val === oIdx
                                ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]'
                                : 'border-[var(--rule)] text-[var(--text-muted)] hover:text-[var(--ink)]'
                            }`}
                          >
                            {optLabel}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : q.format === 'most-least' ? (
              <div className="space-y-2.5">
                <div className="text-xs text-[var(--text-muted)]">
                  Select one option as <strong>Most Appropriate</strong> and a different option as{' '}
                  <strong>Least Appropriate</strong>.
                </div>
                {q.options.map((opt, oIdx) => {
                  const cur =
                    typeof currentAns === 'object' && !Array.isArray(currentAns)
                      ? currentAns
                      : { most: null, least: null };
                  return (
                    <div
                      key={oIdx}
                      className="p-3 border border-[var(--rule)] bg-[var(--bg)] flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <span className="text-xs sm:text-sm text-[var(--text)]">{opt}</span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={isChecked}
                          onClick={() => {
                            if (isChecked) return;
                            setAnswers((prev) => ({
                              ...prev,
                              [q.id]: {
                                most: oIdx,
                                least: cur.least === oIdx ? null : cur.least,
                              },
                            }));
                          }}
                          className={`px-2.5 py-1 text-xs border ${
                            isChecked ? 'cursor-default opacity-80' : 'cursor-pointer'
                          } ${
                            cur.most === oIdx
                              ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)] font-semibold'
                              : 'border-[var(--rule)] text-[var(--text-muted)]'
                          }`}
                        >
                          Most
                        </button>
                        <button
                          type="button"
                          disabled={isChecked}
                          onClick={() => {
                            if (isChecked) return;
                            setAnswers((prev) => ({
                              ...prev,
                              [q.id]: {
                                most: cur.most === oIdx ? null : cur.most,
                                least: oIdx,
                              },
                            }));
                          }}
                          className={`px-2.5 py-1 text-xs border ${
                            isChecked ? 'cursor-default opacity-80' : 'cursor-pointer'
                          } ${
                            cur.least === oIdx
                              ? 'border-[var(--danger)] bg-[var(--danger)]/15 text-[var(--danger)] font-semibold'
                              : 'border-[var(--rule)] text-[var(--text-muted)]'
                          }`}
                        >
                          Least
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-2">
                {q.options.map((opt, oIdx) => {
                  const selected = currentAns === oIdx;
                  const letter = String.fromCharCode(65 + oIdx);
                  const isCorrectOpt = isChecked && q.answer === oIdx;
                  const isWrongSelected = isChecked && selected && q.answer !== oIdx;
                  return (
                    <button
                      key={oIdx}
                      type="button"
                      disabled={isChecked}
                      onClick={() => {
                        if (isChecked) return;
                        setAnswers((prev) => ({ ...prev, [q.id]: oIdx }));
                      }}
                      className={`w-full text-left px-4 py-2.5 border flex items-start gap-3 transition-colors ${
                        isChecked ? 'cursor-default' : 'cursor-pointer'
                      } ${
                        isCorrectOpt
                          ? 'border-[var(--accent)] bg-[var(--accent)]/12 text-[var(--ink)]'
                          : isWrongSelected
                          ? 'border-[var(--danger)] bg-[var(--danger)]/12 text-[var(--ink)]'
                          : selected
                          ? 'border-[var(--accent)] bg-[var(--bg)] text-[var(--ink)]'
                          : 'border-[var(--rule)] bg-[var(--bg)] text-[var(--text)] hover:border-[var(--border-strong)]'
                      }`}
                    >
                      <span
                        className={`w-5 h-5 rounded-full border flex items-center justify-center text-[11px] font-mono-tabular shrink-0 mt-0.5 ${
                          selected
                            ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)] font-bold'
                            : 'border-[var(--rule)] text-[var(--text-muted)]'
                        }`}
                      >
                        {letter}
                      </span>
                      <span className="text-xs sm:text-sm leading-relaxed">{opt}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Instant check in Untimed mode (require all statements for yes-no-5) */}
            {!session.timed &&
              !isChecked &&
              (q.format === 'yes-no-5'
                ? Array.isArray(currentAns) &&
                  currentAns.length === (q.statements?.length ?? 5) &&
                  currentAns.every((v) => v !== null)
                : ucatIsAnswered(q, currentAns)) && (
                <button
                  type="button"
                  onClick={() => setChecked((prev) => ({ ...prev, [q.id]: true }))}
                  className="px-3.5 py-1.5 border border-[var(--accent)] text-[var(--accent)] text-xs font-semibold cursor-pointer"
                >
                  Check Answer &amp; Explanation
                </button>
              )}

            {isChecked && (
              <div className="p-3.5 border border-[var(--rule)] bg-[var(--bg)] space-y-1.5 text-xs">
                <div className="flex items-center justify-between font-mono-tabular">
                  <span className="text-[var(--accent)]">
                    Score: {ucatScoreQuestion(q, currentAns)} / {ucatMaxMarks(q)} · Trap: {q.trapTag}
                  </span>
                </div>
                <p className="text-[var(--text-muted)] leading-relaxed">{q.explanation}</p>
              </div>
            )}

            {/* Footer Navigation */}
            <div className="pt-3 border-t border-[var(--rule)] flex items-center justify-between text-xs">
              <button
                type="button"
                disabled={idx === 0}
                onClick={() => {
                  recordCurrentQuestionTime(q.id);
                  setIdx((i) => Math.max(0, i - 1));
                }}
                className="px-3 py-1.5 border border-[var(--rule)] text-[var(--text-muted)] hover:text-[var(--ink)] disabled:opacity-40 cursor-pointer"
              >
                ← Prev (Alt+P)
              </button>
              <div className="flex items-center gap-2">
                {idx < session.questions.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => {
                      recordCurrentQuestionTime(q.id);
                      setIdx((i) => i + 1);
                    }}
                    className="px-4 py-1.5 bg-[var(--ink)] text-[var(--bg)] font-semibold cursor-pointer"
                  >
                    Next (Alt+N) →
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={finishSession}
                    className="px-4 py-1.5 bg-[var(--accent)] text-[var(--accent-fg)] font-semibold cursor-pointer"
                  >
                    Finish &amp; Review
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* ── Practice Bank Hub (Daily 5 · Filterable Builder · Mistake Queue) ──── */
  return (
    <div className="space-y-6">
      {/* Top strip: Daily 5 + Mistake Queue */}
      <div className="grid md:grid-cols-2 gap-4">
        <div className="border border-[var(--rule)] bg-[var(--surface)] p-5 flex flex-col justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-mono-tabular">
              <span className="text-[var(--accent)] inline-flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5" /> Daily 5 Warm-Up ({today})
              </span>
              <span className="text-[var(--text-muted)]">
                {dailyDone ? 'Completed today' : '5 Qs · ~3.5 min'}
              </span>
            </div>
            <div className="text-sm font-semibold text-[var(--ink)]">
              Cross-Subtest Daily Sprint (VR · DM · 2×QR · SJT)
            </div>
            <p className="text-xs text-[var(--text-muted)]">
              Five fresh questions seeded to today’s date to keep all four UCAT subtests sharp between full mocks.
            </p>
          </div>
          <button
            type="button"
            onClick={() => launchSession(`UCAT Daily 5 (${today})`, 'daily', dailyQuestions, true)}
            className="self-start px-4 py-2 bg-[var(--ink)] text-[var(--bg)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            {dailyDone ? 'Replay Daily 5' : 'Start Daily 5'} <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="border border-[var(--rule)] bg-[var(--surface)] p-5 flex flex-col justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-mono-tabular">
              <span className="text-[var(--gold)] inline-flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5" /> Mistake Queue
              </span>
              <span className="text-[var(--text-muted)]">
                {mistakeQueueQuestions.length} queued · {seenCount}/{UCAT_BANK.totalQuestions} seen
              </span>
            </div>
            <div className="text-sm font-semibold text-[var(--ink)]">
              Targeted Redo of Missed &amp; Flagged Questions
            </div>
            <p className="text-xs text-[var(--text-muted)]">
              Every missed or flagged question enters your queue until you solve it cleanly at full marks.
            </p>
          </div>
          <button
            type="button"
            disabled={mistakeQueueQuestions.length === 0}
            onClick={() =>
              launchSession(
                `UCAT Mistake Queue (${mistakeQueueQuestions.length} Qs)`,
                'queue',
                mistakeQueueQuestions.slice(0, 15),
                false
              )
            }
            className="self-start px-4 py-2 border border-[var(--rule)] hover:border-[var(--accent)] disabled:opacity-40 text-xs font-semibold text-[var(--ink)] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Target className="w-3.5 h-3.5" />
            {mistakeQueueQuestions.length > 0
              ? `Retry ${Math.min(15, mistakeQueueQuestions.length)} Queued Items`
              : 'Queue Empty — Complete a Set First'}
          </button>
        </div>
      </div>

      {/* Custom Subtest & Subtype Question Bank Builder */}
      <div className="border border-[var(--rule)] bg-[var(--surface)] p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-mono-tabular uppercase tracking-wider text-[var(--accent)]">
              160-Question UCAT Practice Bank · Filter by Subtest &amp; Subtype
            </div>
            <p className="text-xs text-[var(--text-muted)] mt-1">
              Build timed pacing sets (official 30s VR / 63s DM / 43s QR / 23s SJT per question) or untimed learning sets with instant trap breakdowns.
            </p>
          </div>
          <span className="text-xs font-mono-tabular text-[var(--ink)]">
            {matchingQuestions.length} matching questions
          </span>
        </div>

        {/* Subtest pills */}
        <div className="flex flex-wrap gap-2 text-xs">
          {(['ALL', 'VR', 'DM', 'QR', 'SJT'] as const).map((sub) => (
            <button
              key={sub}
              type="button"
              onClick={() => {
                setSubtestFilter(sub);
                setSubtypeFilter('ALL');
              }}
              className={`px-3 py-1.5 border cursor-pointer ${
                subtestFilter === sub
                  ? 'bg-[var(--ink)] text-[var(--bg)] border-[var(--ink)] font-semibold'
                  : 'border-[var(--rule)] text-[var(--text-muted)] hover:text-[var(--ink)]'
              }`}
            >
              {sub === 'ALL' ? 'All Subtests (160)' : `${sub} · ${UCAT_SUBTEST_META[sub].label} (40)`}
            </button>
          ))}
        </div>

        {/* Subtype + Difficulty + Status + Mode */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <label className="space-y-1">
            <span className="text-[11px] font-mono-tabular text-[var(--text-muted)] uppercase">
              Question Subtype
            </span>
            <select
              value={subtypeFilter}
              onChange={(e) => setSubtypeFilter(e.target.value)}
              className="w-full px-3 py-2 border border-[var(--rule)] bg-[var(--bg)] text-[var(--ink)]"
            >
              <option value="ALL">All subtypes</option>
              {availableSubtypes.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="text-[11px] font-mono-tabular text-[var(--text-muted)] uppercase">
              Difficulty
            </span>
            <select
              value={diffFilter}
              onChange={(e) => setDiffFilter(Number(e.target.value) as 0 | 1 | 2 | 3)}
              className="w-full px-3 py-2 border border-[var(--rule)] bg-[var(--bg)] text-[var(--ink)]"
            >
              <option value={0}>All levels</option>
              <option value={1}>Level 1 · Foundation</option>
              <option value={2}>Level 2 · Exam Standard</option>
              <option value={3}>Level 3 · High-Decile Stretch</option>
            </select>
          </label>

          <label className="space-y-1">
            <span className="text-[11px] font-mono-tabular text-[var(--text-muted)] uppercase">
              Status
            </span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | 'unseen' | 'missed')}
              className="w-full px-3 py-2 border border-[var(--rule)] bg-[var(--bg)] text-[var(--ink)]"
            >
              <option value="all">All questions</option>
              <option value="unseen">Unseen only</option>
              <option value="missed">In mistake queue</option>
            </select>
          </label>

          <label className="space-y-1">
            <span className="text-[11px] font-mono-tabular text-[var(--text-muted)] uppercase">
              Set Length &amp; Clock
            </span>
            <div className="flex gap-1.5">
              {([5, 10, 20] as const).map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setCountChoice(n)}
                  className={`flex-1 py-2 border font-mono-tabular cursor-pointer ${
                    countChoice === n
                      ? 'border-[var(--accent)] text-[var(--accent)]'
                      : 'border-[var(--rule)] text-[var(--text-muted)]'
                  }`}
                >
                  {n}Q
                </button>
              ))}
              <button
                type="button"
                onClick={() => setTimedMode((t) => !t)}
                className={`px-2.5 py-2 border font-mono-tabular cursor-pointer ${
                  timedMode
                    ? 'border-[var(--accent)] text-[var(--accent)]'
                    : 'border-[var(--rule)] text-[var(--text-muted)]'
                }`}
              >
                {timedMode ? 'Timed' : 'Untimed'}
              </button>
            </div>
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--rule)]">
          <div className="text-xs text-[var(--text-muted)]">
            Keyboard shortcuts active during practice: <span className="font-mono-tabular text-[var(--ink)]">Alt+N</span> Next ·{' '}
            <span className="font-mono-tabular text-[var(--ink)]">Alt+P</span> Prev ·{' '}
            <span className="font-mono-tabular text-[var(--ink)]">Alt+F</span> Flag ·{' '}
            <span className="font-mono-tabular text-[var(--ink)]">Alt+C</span> Calculator
          </div>
          <button
            type="button"
            disabled={matchingQuestions.length === 0}
            onClick={() => {
              let slice: UcatBankQuestion[];
              if (subtestFilter === 'ALL') {
                const buckets: Record<UcatSubtest, UcatBankQuestion[]> = {
                  VR: matchingQuestions.filter((q) => q.subtest === 'VR'),
                  DM: matchingQuestions.filter((q) => q.subtest === 'DM'),
                  QR: matchingQuestions.filter((q) => q.subtest === 'QR'),
                  SJT: matchingQuestions.filter((q) => q.subtest === 'SJT'),
                };
                const order: UcatSubtest[] = ['VR', 'DM', 'QR', 'SJT'];
                const mixed: UcatBankQuestion[] = [];
                let round = 0;
                while (mixed.length < countChoice && mixed.length < matchingQuestions.length) {
                  let added = false;
                  for (const sub of order) {
                    const item = buckets[sub][round];
                    if (item && mixed.length < countChoice) {
                      mixed.push(item);
                      added = true;
                    }
                  }
                  if (!added) break;
                  round += 1;
                }
                slice = mixed;
              } else {
                slice = matchingQuestions.slice(0, countChoice);
              }
              const label = `UCAT Bank · ${subtestFilter === 'ALL' ? 'Mixed' : subtestFilter}${
                subtypeFilter !== 'ALL' ? ` (${subtypeFilter})` : ''
              } · ${slice.length}Q`;
              launchSession(label, 'custom', slice, timedMode);
            }}
            className="px-5 py-2 bg-[var(--accent)] text-[var(--accent-fg)] disabled:opacity-40 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            Start {Math.min(countChoice, matchingQuestions.length)}-Question {timedMode ? 'Timed' : 'Untimed'} Set{' '}
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Subtest Mastery Snapshot */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {(['VR', 'DM', 'QR', 'SJT'] as const).map((sub) => {
          const qs = UCAT_BANK.questions.filter((q) => q.subtest === sub);
          const recs = qs.map((q) => store.items[q.id]).filter(Boolean);
          const avgAcc =
            recs.length > 0
              ? Math.round((recs.reduce((s, r) => s + r.lastRatio, 0) / recs.length) * 100)
              : null;
          const avgSec =
            recs.length > 0
              ? Math.round(recs.reduce((s, r) => s + r.avgSeconds, 0) / recs.length)
              : null;
          const meta = UCAT_SUBTEST_META[sub];
          return (
            <div key={sub} className="border border-[var(--rule)] bg-[var(--bg)] p-4 space-y-2">
              <div className="flex items-center justify-between text-xs font-mono-tabular">
                <span className="text-[var(--accent)] font-semibold">{sub}</span>
                <span className="text-[var(--text-muted)]">
                  {recs.length}/{qs.length} done
                </span>
              </div>
              <div className="text-sm font-medium text-[var(--ink)]">{meta.label}</div>
              <div className="flex items-center justify-between text-xs font-mono-tabular text-[var(--text-muted)]">
                <span>Acc: {avgAcc !== null ? `${avgAcc}%` : '—'}</span>
                <span>
                  Pace: {avgSec !== null ? `${avgSec}s` : '—'} / {meta.targetSeconds}s
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
