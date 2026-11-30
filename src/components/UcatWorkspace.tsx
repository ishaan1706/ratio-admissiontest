import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Calculator,
  Eye,
  EyeOff,
  Keyboard,
  Play,
  Shuffle,
} from 'lucide-react';
import ucatMocksRaw from '../data/packs/ucat/ucat-mocks.json';
import ucatDrillsRaw from '../data/packs/ucat/ucat-drills.json';
import ucatRevisionRaw from '../data/packs/ucat/ucat-revision.json';
import {
  describeUcat2026Decile,
  estimateSjtBand,
  estimateUcatScaledSubtest,
  UCAT_2026_DECILES,
  UCAT_BANK,
  UCAT_SHORTCUTS,
  UCAT_SUBTEST_META,
  UCAT_TRAP_TAXONOMY,
  UcatChart,
  UcatSubtest,
  UcatVenn,
} from '../data/packs/ucat-practice/ucatExtras';
import { AdmissionsTest } from '../data/allTests';
import { GenericAttempt, OfficialResourcesPanel } from './TestWorkspace';
import { MarkdownRenderer } from './MarkdownRenderer';
import { UcatBasicCalculator } from './ExamRevisionTools';
import { PearsonVueShell } from './OfficialExamChrome';
import { UcatChartVisual, UcatVennVisual } from './UcatVisuals';
import { UcatSkillsTrainers } from './UcatSkillsTrainers';
import {
  loadUcatPracticeStore,
  ucatIsAnswered,
  ucatMaxMarks,
  UcatPracticeStore,
  UcatPracticeSuite,
  ucatScoreQuestion,
  UcatUserAnswer,
} from './UcatPracticeSuite';

interface UcatQuestion {
  id: string;
  format:
    | 'single-choice'
    | 'true-false-cant-tell'
    | 'yes-no-5'
    | 'appropriateness'
    | 'importance'
    | 'most-least';
  stem: string;
  options: string[];
  statements?: string[];
  answer: number | number[];
  explanation: string;
  maxMarks?: number;
}

interface UcatGroup {
  id?: string;
  title?: string;
  stimulus?: string;
  chart?: UcatChart;
  venn?: UcatVenn;
  questions: UcatQuestion[];
}

interface UcatSection {
  code: UcatSubtest;
  questionCount: number;
  instructionSeconds: number;
  testSeconds: number;
  extraTime25Seconds: number;
  groups: UcatGroup[];
}

interface UcatMock {
  id: string;
  title: string;
  sections: UcatSection[];
}

interface UcatDrill {
  id: string;
  title: string;
  section: UcatSection;
}

interface UcatFlashcard {
  id: string;
  section: string;
  front: string;
  back: string;
}

interface UcatRevisionData {
  studyPath: {
    stepsMarkdown: string;
    plans: Record<string, { week: string | number; task: string }[]>;
  };
  strategies: Record<string, string>;
  dmLogicMarkdown: string;
  qrMathsMarkdown: string;
  sjtFrameworkMarkdown: string;
  flashcards: UcatFlashcard[];
}

const UCAT_MOCKS = (ucatMocksRaw as { mocks: UcatMock[] }).mocks;
const UCAT_DRILLS = (ucatDrillsRaw as { drills: UcatDrill[] }).drills;
const UCAT_REV = ucatRevisionRaw as UcatRevisionData;

const SECTION_LABELS: Record<UcatSubtest, string> = {
  VR: 'Verbal Reasoning',
  DM: 'Decision Making',
  QR: 'Quantitative Reasoning',
  SJT: 'Situational Judgement',
};

interface FlatItem {
  group: UcatGroup;
  question: UcatQuestion;
}

interface SectionResult {
  code: UcatSubtest;
  earned: number;
  maxMarks: number;
  blanks: number;
  items: FlatItem[];
  answers: Record<string, UcatUserAnswer>;
}

interface ActiveUcatRun {
  title: string;
  sections: UcatSection[];
  sectionIdx: number;
  isFullMock: boolean;
  phase: 'instructions' | 'section' | 'review';
  items: FlatItem[];
  extraTime: boolean;
  completedResults: SectionResult[];
}

interface UcatWorkspaceProps {
  test: AdmissionsTest;
  subTab: 'practice' | 'resources' | 'progress';
  attempts: GenericAttempt[];
  onSaveAttempt: (attempt: GenericAttempt) => void;
}

export const UcatWorkspace: React.FC<UcatWorkspaceProps> = ({
  test,
  subTab,
  attempts,
  onSaveAttempt,
}) => {
  const [mode, setMode] = useState<'bank' | 'trainers' | 'mocks' | 'flashcards' | 'guides'>('bank');
  const [extraTime25, setExtraTime25] = useState(false);
  const [activeRun, setActiveRun] = useState<ActiveUcatRun | null>(null);
  const [practiceStore, setPracticeStore] = useState<UcatPracticeStore>(() =>
    loadUcatPracticeStore()
  );

  const [qIdx, setQIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, UcatUserAnswer>>({});
  const [flagged, setFlagged] = useState<Record<string, boolean>>({});
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [showCalc, setShowCalc] = useState(false);

  // Flashcards state
  const [fcFilter, setFcFilter] = useState('All');
  const [fcIdx, setFcIdx] = useState(0);
  const [fcRevealed, setFcRevealed] = useState(false);
  const [fcSeed, setFcSeed] = useState(0);

  // Guides sub-tab
  const [guideTab, setGuideTab] = useState<
    'plans' | 'strategies' | 'traps' | 'dm' | 'qr' | 'sjt' | 'deciles'
  >('plans');
  const [planWeeks, setPlanWeeks] = useState<'4' | '6' | '8'>('6');
  const [strategySub, setStrategySub] = useState<UcatSubtest>('VR');

  const currentSection = activeRun ? activeRun.sections[activeRun.sectionIdx] : null;

  useEffect(() => {
    if (!activeRun || activeRun.phase === 'review') return;
    if (secondsLeft <= 0) {
      if (activeRun.phase === 'instructions') {
        beginCurrentSection();
      } else if (activeRun.phase === 'section') {
        finishCurrentSection();
      }
      return;
    }
    const id = window.setTimeout(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => window.clearTimeout(id);
  }, [activeRun, secondsLeft]);

  // Pearson VUE keyboard shortcuts during active UCAT CBT section
  useEffect(() => {
    if (!activeRun || activeRun.phase !== 'section' || !currentSection) return;
    const onKey = (e: KeyboardEvent) => {
      if (!e.altKey) return;
      const k = e.key.toLowerCase();
      const curItem = activeRun.items[qIdx];
      if (k === 'n') {
        e.preventDefault();
        setQIdx((i) => Math.min(activeRun.items.length - 1, i + 1));
      } else if (k === 'p') {
        e.preventDefault();
        setQIdx((i) => Math.max(0, i - 1));
      } else if (k === 'f' && curItem) {
        e.preventDefault();
        setFlagged((f) => ({ ...f, [curItem.question.id]: !f[curItem.question.id] }));
      } else if (k === 'c' && (currentSection.code === 'QR' || currentSection.code === 'DM')) {
        e.preventDefault();
        setShowCalc((c) => !c);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeRun, currentSection, qIdx]);

  const fcSections = useMemo(
    () => ['All', ...Array.from(new Set(UCAT_REV.flashcards.map((c) => c.section)))],
    []
  );

  const filteredCards = useMemo(() => {
    const base =
      fcFilter === 'All'
        ? UCAT_REV.flashcards
        : UCAT_REV.flashcards.filter((c) => c.section === fcFilter);
    if (fcSeed === 0) return base;
    const copy = [...base];
    let s = fcSeed;
    for (let i = copy.length - 1; i > 0; i--) {
      s = (s * 1664525 + 1013904223) % 4294967296;
      const j = s % (i + 1);
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }, [fcFilter, fcSeed]);

  const flattenSection = (section: UcatSection): FlatItem[] =>
    section.groups.flatMap((group) => group.questions.map((question) => ({ group, question })));

  const startSingleSection = (title: string, section: UcatSection) => {
    const items = flattenSection(section);
    setActiveRun({
      title,
      sections: [section],
      sectionIdx: 0,
      isFullMock: false,
      phase: 'section',
      items,
      extraTime: extraTime25,
      completedResults: [],
    });
    setQIdx(0);
    setAnswers({});
    setFlagged({});
    setShowCalc(false);
    setSecondsLeft(extraTime25 ? section.extraTime25Seconds : section.testSeconds);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const startFullMock = (mock: UcatMock) => {
    const first = mock.sections[0];
    setActiveRun({
      title: `${mock.title} (Full 4-Subtest Simulation)`,
      sections: mock.sections,
      sectionIdx: 0,
      isFullMock: true,
      phase: 'instructions',
      items: flattenSection(first),
      extraTime: extraTime25,
      completedResults: [],
    });
    setQIdx(0);
    setAnswers({});
    setFlagged({});
    setShowCalc(false);
    setSecondsLeft(first.instructionSeconds);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const beginCurrentSection = () => {
    if (!activeRun || !currentSection) return;
    setActiveRun({ ...activeRun, phase: 'section' });
    setSecondsLeft(
      activeRun.extraTime ? currentSection.extraTime25Seconds : currentSection.testSeconds
    );
  };

  const finishCurrentSection = () => {
    if (!activeRun || !currentSection) return;
    const earned = activeRun.items.reduce(
      (sum, it) => sum + ucatScoreQuestion(it.question, answers[it.question.id]),
      0
    );
    const maxMarks = activeRun.items.reduce(
      (sum, it) => sum + ucatMaxMarks(it.question),
      0
    );
    const blanks = activeRun.items.filter(
      (it) => !ucatIsAnswered(it.question, answers[it.question.id])
    ).length;

    const secResult: SectionResult = {
      code: currentSection.code,
      earned,
      maxMarks,
      blanks,
      items: activeRun.items,
      answers: { ...answers },
    };

    const nextCompleted = [...activeRun.completedResults, secResult];
    const hasNextSection = activeRun.sectionIdx + 1 < activeRun.sections.length;

    if (hasNextSection) {
      const nextIdx = activeRun.sectionIdx + 1;
      const nextSec = activeRun.sections[nextIdx];
      setActiveRun({
        ...activeRun,
        sectionIdx: nextIdx,
        phase: 'instructions',
        items: flattenSection(nextSec),
        completedResults: nextCompleted,
      });
      setQIdx(0);
      setAnswers({});
      setFlagged({});
      setShowCalc(false);
      setSecondsLeft(nextSec.instructionSeconds);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    // Final completion — save attempt
    const totalEarned = nextCompleted.reduce((s, r) => s + r.earned, 0);
    const totalMax = nextCompleted.reduce((s, r) => s + r.maxMarks, 0);
    onSaveAttempt({
      id: `ucat-${Date.now()}`,
      testId: 'ucat',
      testCode: activeRun.title,
      correct: Math.round(totalEarned * 10) / 10,
      total: totalMax,
      createdAt: new Date().toISOString(),
    });
    setActiveRun({
      ...activeRun,
      phase: 'review',
      completedResults: nextCompleted,
    });
    setShowCalc(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (subTab === 'resources') {
    return <OfficialResourcesPanel test={test} />;
  }

  if (subTab === 'progress') {
    const ucatAttempts = attempts.filter((a) => a.testId === 'ucat');
    const queuedCount = Object.values(practiceStore.items).filter((r) => r.inQueue).length;
    return (
      <div className="space-y-8">
        <div>
          <h2 className="font-display text-3xl text-[var(--ink)]">UCAT Progress &amp; Pacing</h2>
          <p className="text-sm text-[var(--text-muted)] mt-1">
            Subtest mastery and per-question pacing from the 160-question bank, plus completed mock and drill scores.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {(['VR', 'DM', 'QR', 'SJT'] as const).map((sub) => {
            const qs = UCAT_BANK.questions.filter((q) => q.subtest === sub);
            const recs = qs.map((q) => practiceStore.items[q.id]).filter(Boolean);
            const avgAcc =
              recs.length > 0
                ? Math.round((recs.reduce((s, r) => s + r.lastRatio, 0) / recs.length) * 100)
                : null;
            const avgSec =
              recs.length > 0
                ? Math.round(recs.reduce((s, r) => s + r.avgSeconds, 0) / recs.length)
                : null;
            const meta = UCAT_SUBTEST_META[sub];
            const overPace = avgSec !== null && avgSec > meta.targetSeconds;
            return (
              <div key={sub} className="border border-[var(--rule)] bg-[var(--surface)] p-4 space-y-2">
                <div className="flex items-center justify-between text-xs font-mono-tabular">
                  <span className="text-[var(--accent)] font-semibold">{sub}</span>
                  <span className="text-[var(--text-muted)]">
                    {recs.length}/{qs.length} seen
                  </span>
                </div>
                <div className="text-sm font-medium text-[var(--ink)]">{meta.label}</div>
                <div className="text-xs font-mono-tabular flex justify-between">
                  <span className="text-[var(--text-muted)]">
                    Accuracy: <strong className="text-[var(--ink)]">{avgAcc !== null ? `${avgAcc}%` : '—'}</strong>
                  </span>
                  <span className={overPace ? 'text-[var(--gold)]' : 'text-[var(--text-muted)]'}>
                    {avgSec !== null ? `${avgSec}s` : '—'} / {meta.targetSeconds}s
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono-tabular border border-[var(--rule)] bg-[var(--surface)] px-4 py-3">
          <span className="text-[var(--text-muted)]">
            Daily 5 sessions completed: <strong className="text-[var(--ink)]">{practiceStore.completedDays.length}</strong>
          </span>
          <span className="text-[var(--text-muted)]">
            Mistake Queue items pending: <strong className="text-[var(--gold)]">{queuedCount}</strong>
          </span>
        </div>

        {ucatAttempts.length === 0 ? (
          <div className="border border-[var(--rule)] p-6 text-sm text-[var(--text-muted)]">
            No UCAT sections, mocks, or bank sets completed yet.
          </div>
        ) : (
          <div className="border-t border-[var(--rule)] divide-y divide-[var(--rule)]">
            {ucatAttempts.map((a) => (
              <div key={a.id} className="py-3.5 flex items-center justify-between text-sm">
                <div className="font-medium text-[var(--ink)]">{a.testCode}</div>
                <div className="flex items-center gap-5 font-mono-tabular">
                  <span className="text-[var(--accent)] font-semibold">
                    {a.correct} / {a.total} ({Math.round((a.correct / Math.max(1, a.total)) * 100)}%)
                  </span>
                  <span className="text-xs text-[var(--text-muted)]">
                    {new Date(a.createdAt).toLocaleDateString()}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  /* ── Active UCAT Section / Full-Mock Runner ─────────────────────────────── */
  if (activeRun && currentSection) {
    /* 1. Timed Official Instruction Screen (Full Mock Mode) */
    if (activeRun.phase === 'instructions') {
      const mins = Math.round(
        (activeRun.extraTime ? currentSection.extraTime25Seconds : currentSection.testSeconds) / 60
      );
      return (
        <div className="exam-pearson fixed inset-0 z-50 flex flex-col bg-white text-[#1A1A1A]">
          <header className="bg-[#005A9C] text-white px-6 h-12 flex items-center justify-between text-sm">
            <span className="font-semibold">
              UCAT — Pearson VUE · Subtest {activeRun.sectionIdx + 1} of {activeRun.sections.length}
            </span>
            <span className="font-mono-tabular font-bold">
              Instruction Time: {Math.floor(secondsLeft / 60)}:
              {String(secondsLeft % 60).padStart(2, '0')}
            </span>
          </header>
          <div className="flex-1 flex items-center justify-center p-6">
            <div className="max-w-xl w-full border border-[#CBD5E1] rounded p-8 space-y-5 bg-[#F8FAFC]">
              <div className="text-xs font-bold uppercase tracking-wider text-[#005A9C]">
                Section Instructions · {SECTION_LABELS[currentSection.code]}
              </div>
              <h3 className="text-2xl font-bold text-[#111827]">
                {SECTION_LABELS[currentSection.code]} ({currentSection.questionCount} questions · {mins}{' '}
                minutes{activeRun.extraTime ? ' +25% SEN' : ''})
              </h3>
              <ul className="text-sm text-[#334155] space-y-2 list-disc pl-5 leading-relaxed">
                <li>There is no negative marking — never leave a question blank.</li>
                <li>
                  Use keyboard shortcuts for speed: <strong>Alt+N</strong> (Next),{' '}
                  <strong>Alt+P</strong> (Previous), <strong>Alt+F</strong> (Flag for Review)
                  {(currentSection.code === 'QR' || currentSection.code === 'DM') && (
                    <>
                      , and <strong>Alt+C</strong> (On-screen Calculator).
                    </>
                  )}
                </li>
                <li>
                  Target pace:{' '}
                  <strong>
                    {Math.round(
                      UCAT_SUBTEST_META[currentSection.code].targetSeconds *
                        (activeRun.extraTime ? 1.25 : 1)
                    )}
                    s per question
                  </strong>
                  . If stuck, guess, flag, and move on.
                </li>
              </ul>
              <div className="flex items-center justify-between pt-3">
                <button
                  type="button"
                  onClick={() => setActiveRun(null)}
                  className="px-4 py-2 border border-[#CBD5E1] bg-white text-xs text-[#334155] rounded cursor-pointer"
                >
                  Exit Simulation
                </button>
                <button
                  type="button"
                  onClick={beginCurrentSection}
                  className="px-5 py-2.5 bg-[#005A9C] text-white text-xs font-bold rounded inline-flex items-center gap-1.5 cursor-pointer"
                >
                  Begin {SECTION_LABELS[currentSection.code]} <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      );
    }

    /* 2. Post-Run Review Screen */
    if (activeRun.phase === 'review') {
      const totalEarned = activeRun.completedResults.reduce((s, r) => s + r.earned, 0);
      const totalMax = activeRun.completedResults.reduce((s, r) => s + r.maxMarks, 0);
      const totalBlanks = activeRun.completedResults.reduce((s, r) => s + r.blanks, 0);

      const vrRes = activeRun.completedResults.find((r) => r.code === 'VR');
      const dmRes = activeRun.completedResults.find((r) => r.code === 'DM');
      const qrRes = activeRun.completedResults.find((r) => r.code === 'QR');
      const sjtRes = activeRun.completedResults.find((r) => r.code === 'SJT');

      const estTotal =
        vrRes && dmRes && qrRes
          ? estimateUcatScaledSubtest(vrRes.earned, vrRes.maxMarks) +
            estimateUcatScaledSubtest(dmRes.earned, dmRes.maxMarks) +
            estimateUcatScaledSubtest(qrRes.earned, qrRes.maxMarks)
          : null;

      return (
        <div className="exam-pearson space-y-8">
          <div className="border border-[var(--rule)] bg-[var(--surface)] p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="text-xs font-mono-tabular uppercase tracking-wider text-[var(--accent)]">
                  {activeRun.title} · Review
                </div>
                <div className="font-display text-4xl text-[var(--ink)] mt-1">
                  {Math.round(totalEarned * 10) / 10} / {totalMax} raw marks
                </div>
                <p className="text-xs text-[var(--text-muted)] mt-1">
                  {totalBlanks} unanswered. Raw practice scores and estimated scaled bands are
                  practice approximations — official 900–2700 scores come only from UCAT Consortium tests.
                </p>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setActiveRun(null)}
                  className="px-4 py-2 bg-[var(--ink)] text-[var(--bg)] text-xs font-semibold cursor-pointer"
                >
                  Back to UCAT Hub
                </button>
              </div>
            </div>

            {estTotal !== null && (
              <div className="grid sm:grid-cols-5 gap-3 pt-3 border-t border-[var(--rule)] text-xs font-mono-tabular">
                <div className="p-3 border border-[var(--rule)] bg-[var(--bg)]">
                  <div className="text-[var(--text-muted)]">Est. Total (900–2700)</div>
                  <div className="text-lg font-bold text-[var(--accent)] mt-0.5">{estTotal}</div>
                  <div className="text-[11px] text-[var(--text-muted)]">
                    {describeUcat2026Decile(estTotal)}
                  </div>
                </div>
                {([vrRes, dmRes, qrRes] as SectionResult[]).map((r) => (
                  <div key={r.code} className="p-3 border border-[var(--rule)] bg-[var(--bg)]">
                    <div className="text-[var(--text-muted)]">{r.code} Est.</div>
                    <div className="text-lg font-bold text-[var(--ink)] mt-0.5">
                      {estimateUcatScaledSubtest(r.earned, r.maxMarks)}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)]">
                      {Math.round(r.earned * 10) / 10}/{r.maxMarks} raw
                    </div>
                  </div>
                ))}
                {sjtRes && (
                  <div className="p-3 border border-[var(--rule)] bg-[var(--bg)]">
                    <div className="text-[var(--text-muted)]">SJT Est.</div>
                    <div className="text-lg font-bold text-[var(--ink)] mt-0.5">
                      {estimateSjtBand(sjtRes.earned / Math.max(1, sjtRes.maxMarks))}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)]">
                      {Math.round(sjtRes.earned * 10) / 10}/{sjtRes.maxMarks} raw
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {activeRun.completedResults.map((secRes) => (
            <div key={secRes.code} className="space-y-3">
              <div className="text-xs font-mono-tabular uppercase tracking-wider text-[var(--accent)]">
                {SECTION_LABELS[secRes.code]} · {Math.round(secRes.earned * 10) / 10} /{' '}
                {secRes.maxMarks} marks
              </div>
              {secRes.items.map(({ question: q }, idx) => {
                const pts = ucatScoreQuestion(q, secRes.answers[q.id]);
                const maxP = ucatMaxMarks(q);
                const ansLabel =
                  q.format === 'yes-no-5' && Array.isArray(q.answer)
                    ? q.answer.map((v, i) => `S${i + 1}: ${v === 0 ? 'Yes' : 'No'}`).join(' · ')
                    : q.format === 'most-least' && Array.isArray(q.answer)
                    ? `Most: ${q.options[q.answer[0]]} | Least: ${q.options[q.answer[1]]}`
                    : typeof q.answer === 'number'
                    ? q.options[q.answer]
                    : '';
                return (
                  <div key={q.id} className="border border-[var(--rule)] p-5 space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs font-mono-tabular">
                      <span className="text-[var(--text-muted)]">
                        Q{idx + 1} · {q.format}
                      </span>
                      <span
                        className={
                          pts === maxP
                            ? 'text-[var(--accent)]'
                            : pts > 0
                            ? 'text-[var(--gold)]'
                            : 'text-[var(--danger)]'
                        }
                      >
                        {pts} / {maxP} marks
                      </span>
                    </div>
                    <div className="text-sm text-[var(--ink)] font-medium">{q.stem}</div>
                    <div className="text-xs text-[var(--accent)]">Key: {ansLabel}</div>
                    <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                      {q.explanation}
                    </p>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      );
    }

    /* 3. Active Pearson VUE CBT Question Screen */
    const { group, question: q } = activeRun.items[qIdx];
    const currentAns = answers[q.id];
    const hasStimulus = Boolean(group.stimulus || group.chart || group.venn);

    return (
      <PearsonVueShell
        examLabel="UCAT — Pearson VUE"
        sectionLabel={`${SECTION_LABELS[currentSection.code]}${
          activeRun.extraTime ? ' (+25% SEN)' : ''
        }`}
        brand="pearson"
        questionIndex={qIdx}
        totalQuestions={activeRun.items.length}
        secondsLeft={secondsLeft}
        isFlagged={!!flagged[q.id]}
        onToggleFlag={() => setFlagged((f) => ({ ...f, [q.id]: !f[q.id] }))}
        navItems={activeRun.items.map((it, i) => ({
          index: i,
          answered: ucatIsAnswered(it.question, answers[it.question.id]),
          flagged: !!flagged[it.question.id],
        }))}
        onJump={(i) => setQIdx(i)}
        onPrev={() => setQIdx((i) => Math.max(0, i - 1))}
        onNext={() => setQIdx((i) => Math.min(activeRun.items.length - 1, i + 1))}
        onFinish={finishCurrentSection}
        onExit={() => setActiveRun(null)}
        finishLabel={
          activeRun.sectionIdx + 1 < activeRun.sections.length
            ? `Next Subtest (${activeRun.sections[activeRun.sectionIdx + 1].code})`
            : 'End Review'
        }
        toolbarExtra={
          <div className="flex flex-wrap items-center gap-2">
            {(currentSection.code === 'QR' || currentSection.code === 'DM') && (
              <button
                type="button"
                onClick={() => setShowCalc((c) => !c)}
                className={`px-2.5 py-1 rounded border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                  showCalc
                    ? 'bg-[#005A9C] border-[#005A9C] text-white'
                    : 'bg-white border-[#B6C5D3] text-[#1F2937] hover:bg-[#F3F7FA]'
                }`}
              >
                <Calculator className="w-3.5 h-3.5" /> Calculator (Alt+C)
              </button>
            )}
            <span className="hidden md:inline-flex items-center gap-1 text-[11px] font-mono-tabular text-[#475569]">
              <Keyboard className="w-3 h-3" /> Alt+N Next · Alt+P Prev · Alt+F Flag
            </span>
          </div>
        }
      >
        {showCalc && (
          <div className="fixed top-24 right-6 z-60 shadow-2xl rounded-xl overflow-hidden">
            <UcatBasicCalculator keyboardEnabled={true} />
          </div>
        )}

        <div
          className={`h-full grid ${
            hasStimulus
              ? 'lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-[#C8D1DC]'
              : 'max-w-3xl mx-auto'
          }`}
        >
          {hasStimulus && (
            <div className="p-6 sm:p-8 space-y-4 overflow-y-auto bg-white">
              {group.title && (
                <div className="text-xs font-bold uppercase tracking-wider text-[#005A9C]">
                  {group.title}
                </div>
              )}
              {group.stimulus && (
                <p className="font-serif-passage text-[15px] text-[#1A1A1A] leading-[1.72] whitespace-pre-line">
                  {group.stimulus}
                </p>
              )}
              {group.chart && <UcatChartVisual chart={group.chart} theme="light" />}
              {group.venn && <UcatVennVisual venn={group.venn} theme="light" />}
            </div>
          )}

          <div className="p-6 sm:p-8 space-y-5 bg-white">
            <div className="text-[15px] font-medium text-[#111827] whitespace-pre-line leading-relaxed">
              {q.stem}
            </div>

            {q.format === 'yes-no-5' && q.statements ? (
              <div className="border-t border-[#CBD5E1] divide-y divide-[#E2E8F0]">
                {q.statements.map((stmt, sIdx) => {
                  const arr = Array.isArray(currentAns)
                    ? currentAns
                    : new Array(q.statements!.length).fill(null);
                  const val = arr[sIdx];
                  const setChoice = (choice: number) => {
                    const next = [...arr];
                    next[sIdx] = choice;
                    setAnswers((prev) => ({ ...prev, [q.id]: next }));
                  };
                  return (
                    <div
                      key={sIdx}
                      className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <span className="text-sm text-[#1F2937] leading-relaxed">
                        {sIdx + 1}. {stmt}
                      </span>
                      <div className="flex items-center gap-2 shrink-0">
                        {q.options.map((optLabel, oIdx) => (
                          <button
                            key={optLabel}
                            type="button"
                            onClick={() => setChoice(oIdx)}
                            className={`px-3.5 py-1.5 text-xs font-semibold rounded border cursor-pointer transition-colors ${
                              val === oIdx
                                ? 'border-[#005A9C] bg-[#005A9C] text-white'
                                : 'border-[#CBD5E1] bg-white text-[#334155] hover:bg-[#F1F5F9]'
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
              <div className="space-y-3">
                <div className="text-xs text-[#475569]">
                  Pick one option as <strong>Most Appropriate</strong> and a different option as{' '}
                  <strong>Least Appropriate</strong>.
                </div>
                {q.options.map((opt, idx) => {
                  const cur =
                    typeof currentAns === 'object' && !Array.isArray(currentAns)
                      ? currentAns
                      : { most: null, least: null };
                  const isMost = cur.most === idx;
                  const isLeast = cur.least === idx;
                  return (
                    <div
                      key={idx}
                      className="p-3.5 rounded border border-[#CBD5E1] bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <span className="text-sm text-[#1F2937] leading-relaxed">{opt}</span>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setAnswers((prev) => ({
                              ...prev,
                              [q.id]: {
                                most: idx,
                                least: cur.least === idx ? null : cur.least,
                              },
                            }))
                          }
                          className={`px-3 py-1 text-xs font-semibold rounded border cursor-pointer ${
                            isMost
                              ? 'border-[#005A9C] bg-[#005A9C] text-white'
                              : 'border-[#CBD5E1] bg-white text-[#334155]'
                          }`}
                        >
                          Most
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setAnswers((prev) => ({
                              ...prev,
                              [q.id]: {
                                most: cur.most === idx ? null : cur.most,
                                least: idx,
                              },
                            }))
                          }
                          className={`px-3 py-1 text-xs font-semibold rounded border cursor-pointer ${
                            isLeast
                              ? 'border-[#B91C1C] bg-[#FEE2E2] text-[#991B1B]'
                              : 'border-[#CBD5E1] bg-white text-[#334155]'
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
              <div className="space-y-2.5">
                {q.options.map((opt, idx) => {
                  const selected = currentAns === idx;
                  const letter = String.fromCharCode(65 + idx);
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: idx }))}
                      className={`w-full text-left px-4 py-3 rounded border transition-colors flex items-start gap-3 cursor-pointer ${
                        selected
                          ? 'border-[#005A9C] bg-[#E6F1FA] text-[#111827]'
                          : 'border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-[#1F2937]'
                      }`}
                    >
                      <span
                        className={`w-5 h-5 rounded-full border flex items-center justify-center text-[11px] font-bold shrink-0 mt-0.5 ${
                          selected
                            ? 'border-[#005A9C] bg-[#005A9C] text-white'
                            : 'border-[#94A3B8] text-[#475569]'
                        }`}
                      >
                        {letter}
                      </span>
                      <span className="text-sm leading-relaxed">{opt}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </PearsonVueShell>
    );
  }

  /* ── UCAT Studio Hub ────────────────────────────────────────────────────── */
  const currentCard = filteredCards[fcIdx % Math.max(1, filteredCards.length)];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--rule)] pb-4">
        <div>
          <div className="text-xs font-mono-tabular uppercase tracking-wider text-[var(--accent)]">
            UCAT UK · 160-Q BANK · SKILLS TRAINERS · 2 FULL MOCKS (368 QS) · 12 DRILLS
          </div>
          <h2 className="font-display text-3xl sm:text-4xl text-[var(--ink)] mt-0.5">
            {test.name}
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {(
            [
              ['bank', 'Practice Bank (160)'],
              ['trainers', 'Skills Trainers'],
              ['mocks', '2 Full Mocks & Drills'],
              ['flashcards', '60 Flashcards'],
              ['guides', 'Strategies & Guides'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setMode(id)}
              className={`px-3 py-1.5 border cursor-pointer transition-colors ${
                mode === id
                  ? 'border-[var(--accent)] text-[var(--accent)]'
                  : 'border-[var(--rule)] text-[var(--text-muted)] hover:text-[var(--ink)]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Shared +25% SEN toggle for Practice Bank & Mocks */}
      {(mode === 'bank' || mode === 'mocks') && (
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
          <span className="text-[var(--text-muted)]">
            2025/2026 UCAT format: VR (44 Qs, 22m) · DM (35 Qs, 37m) · QR (36 Qs, 26m) · SJT (69 Qs, 26m).
          </span>
          <label className="inline-flex items-center gap-2 text-[var(--text-muted)] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={extraTime25}
              onChange={(e) => setExtraTime25(e.target.checked)}
              className="accent-[var(--accent)]"
            />
            UCAT SEN (+25% extra time)
          </label>
        </div>
      )}

      {mode === 'bank' && (
        <UcatPracticeSuite
          extraTime25={extraTime25}
          onSaveAttempt={onSaveAttempt}
          onStoreChange={setPracticeStore}
        />
      )}

      {mode === 'trainers' && <UcatSkillsTrainers />}

      {mode === 'mocks' && (
        <div className="space-y-8">
          <div className="space-y-5">
            {UCAT_MOCKS.map((mock) => (
              <div
                key={mock.id}
                className="border border-[var(--rule)] bg-[var(--surface)] p-5 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-display text-2xl text-[var(--ink)]">{mock.title}</h3>
                    <span className="text-xs font-mono-tabular text-[var(--text-muted)]">
                      4 subtests · 184 questions · Pearson VUE CBT with Alt+N/P/F/C shortcuts &amp; numpad calculator
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => startFullMock(mock)}
                    className="px-4 py-2 bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" /> Sit Full 4-Subtest Mock
                  </button>
                </div>
                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {mock.sections.map((sec) => {
                    const mins = Math.round(
                      (extraTime25 ? sec.extraTime25Seconds : sec.testSeconds) / 60
                    );
                    return (
                      <button
                        key={sec.code}
                        type="button"
                        onClick={() =>
                          startSingleSection(`${mock.title} · ${SECTION_LABELS[sec.code]}`, sec)
                        }
                        className="p-4 border border-[var(--rule)] hover:border-[var(--accent)] bg-[var(--bg)] text-left transition-colors cursor-pointer group flex flex-col justify-between gap-3"
                      >
                        <div>
                          <div className="text-xs font-mono-tabular text-[var(--accent)]">
                            {sec.code} · {mins} min
                          </div>
                          <div className="text-sm font-semibold text-[var(--ink)] group-hover:text-[var(--accent)] mt-1">
                            {SECTION_LABELS[sec.code]}
                          </div>
                          <div className="text-xs text-[var(--text-muted)] mt-0.5">
                            {sec.questionCount} questions
                          </div>
                        </div>
                        <div className="text-xs font-medium text-[var(--ink)] inline-flex items-center gap-1">
                          Start subtest <ArrowRight className="w-3.5 h-3.5" />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* Compact Targeted Subtest Drills (12 drills, 48 Qs) */}
          <div className="space-y-3">
            <div className="text-xs font-mono-tabular uppercase tracking-wider text-[var(--text-muted)]">
              12 Targeted Pearson VUE Mini-Drills (48 Questions)
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {UCAT_DRILLS.map((drill) => (
                <button
                  key={drill.id}
                  type="button"
                  onClick={() =>
                    startSingleSection(
                      `UCAT Drill · ${drill.section.code}: ${drill.title}`,
                      drill.section
                    )
                  }
                  className="p-4 border border-[var(--rule)] hover:border-[var(--accent)] bg-[var(--surface)] text-left transition-colors cursor-pointer group flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="text-[11px] font-mono-tabular text-[var(--accent)]">
                      {drill.section.code} · {drill.section.questionCount} Qs ·{' '}
                      {Math.round(drill.section.testSeconds / 60)} min
                    </div>
                    <div className="text-sm font-semibold text-[var(--ink)] group-hover:text-[var(--accent)] mt-1">
                      {drill.title}
                    </div>
                  </div>
                  <div className="text-xs font-medium text-[var(--ink)] inline-flex items-center gap-1">
                    Start mini-drill <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {mode === 'flashcards' && currentCard && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {fcSections.map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => {
                    setFcFilter(sec);
                    setFcIdx(0);
                    setFcRevealed(false);
                  }}
                  className={`px-2.5 py-1 text-xs border cursor-pointer ${
                    fcFilter === sec
                      ? 'border-[var(--accent)] text-[var(--accent)]'
                      : 'border-[var(--rule)] text-[var(--text-muted)]'
                  }`}
                >
                  {sec}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                setFcSeed((s) => s + 1);
                setFcIdx(0);
                setFcRevealed(false);
              }}
              className="text-xs font-mono-tabular text-[var(--text-muted)] hover:text-[var(--ink)] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Shuffle className="w-3.5 h-3.5" /> Shuffle
            </button>
          </div>

          <div className="border border-[var(--rule)] bg-[var(--surface)] p-6 sm:p-8 space-y-5">
            <div className="flex items-center justify-between text-xs font-mono-tabular text-[var(--text-muted)]">
              <span className="text-[var(--accent)]">{currentCard.section}</span>
              <span>
                {(fcIdx % filteredCards.length) + 1} / {filteredCards.length}
              </span>
            </div>
            <div className="font-display text-2xl sm:text-3xl text-[var(--ink)] leading-snug">
              {currentCard.front}
            </div>
            {fcRevealed && (
              <div className="pt-4 border-t border-[var(--rule)] text-sm text-[var(--accent)] leading-relaxed">
                {currentCard.back}
              </div>
            )}
            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => setFcRevealed((r) => !r)}
                className="px-4 py-2 border border-[var(--rule)] hover:border-[var(--accent)] text-xs font-mono-tabular text-[var(--ink)] inline-flex items-center gap-1.5 cursor-pointer"
              >
                {fcRevealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                {fcRevealed ? 'Hide answer' : 'Reveal answer'}
              </button>
              <div className="flex items-center gap-4 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setFcRevealed(false);
                    setFcIdx((i) => (i - 1 + filteredCards.length) % filteredCards.length);
                  }}
                  className="text-[var(--text-muted)] hover:text-[var(--ink)] cursor-pointer"
                >
                  ← Previous
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFcRevealed(false);
                    setFcIdx((i) => (i + 1) % filteredCards.length);
                  }}
                  className="font-medium text-[var(--accent)] hover:underline cursor-pointer"
                >
                  Next card →
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {mode === 'guides' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {(
              [
                ['plans', '4 / 6 / 8-Week Plans'],
                ['strategies', 'Subtest Playbooks'],
                ['traps', 'Trap Taxonomy & Shortcuts'],
                ['dm', 'DM Logic Sheet'],
                ['qr', 'QR Maths Sheet'],
                ['sjt', 'SJT Ethics'],
                ['deciles', '2026 Deciles'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setGuideTab(id)}
                className={`px-3 py-1.5 border cursor-pointer ${
                  guideTab === id
                    ? 'border-[var(--accent)] text-[var(--accent)]'
                    : 'border-[var(--rule)] text-[var(--text-muted)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {guideTab === 'plans' ? (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-xs font-mono-tabular">
                {(['4', '6', '8'] as const).map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => setPlanWeeks(w)}
                    className={`px-3 py-1 border cursor-pointer ${
                      planWeeks === w
                        ? 'bg-[var(--ink)] text-[var(--bg)] border-[var(--ink)]'
                        : 'border-[var(--rule)] text-[var(--text-muted)]'
                    }`}
                  >
                    {w}-Week Plan
                  </button>
                ))}
              </div>
              <div className="border-t border-[var(--rule)] divide-y divide-[var(--rule)]">
                {(UCAT_REV.studyPath.plans[planWeeks] ?? []).map((row, idx) => (
                  <div key={idx} className="py-3.5 grid sm:grid-cols-12 gap-2 text-sm">
                    <div className="sm:col-span-2 font-mono-tabular text-xs text-[var(--accent)]">
                      Week {row.week}
                    </div>
                    <div className="sm:col-span-10 text-[var(--text)] leading-relaxed">
                      {row.task}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : guideTab === 'strategies' ? (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2 text-xs">
                {(['VR', 'DM', 'QR', 'SJT'] as const).map((sub) => (
                  <button
                    key={sub}
                    type="button"
                    onClick={() => setStrategySub(sub)}
                    className={`px-3 py-1.5 border cursor-pointer ${
                      strategySub === sub
                        ? 'bg-[var(--ink)] text-[var(--bg)] border-[var(--ink)] font-semibold'
                        : 'border-[var(--rule)] text-[var(--text-muted)]'
                    }`}
                  >
                    {sub} · {SECTION_LABELS[sub]}
                  </button>
                ))}
              </div>
              <div className="border border-[var(--rule)] bg-[var(--surface)] p-6 sm:p-8">
                <MarkdownRenderer content={UCAT_REV.strategies[strategySub] ?? ''} />
              </div>
            </div>
          ) : guideTab === 'traps' ? (
            <div className="space-y-6">
              <div className="border border-[var(--rule)] bg-[var(--surface)] p-5 space-y-3">
                <div className="text-xs font-mono-tabular uppercase tracking-wider text-[var(--accent)]">
                  Pearson VUE Keyboard Shortcuts (High-Scorer Standard)
                </div>
                <div className="grid sm:grid-cols-2 gap-2 text-xs">
                  {UCAT_SHORTCUTS.map((sc) => (
                    <div
                      key={sc.key}
                      className="flex items-start justify-between gap-3 py-2 border-b border-[var(--rule)]"
                    >
                      <span className="font-mono-tabular font-semibold text-[var(--ink)] shrink-0">
                        {sc.key}
                      </span>
                      <span className="text-[var(--text-muted)] text-right">{sc.action}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                <div className="text-xs font-mono-tabular uppercase tracking-wider text-[var(--accent)]">
                  12 High-Frequency UCAT Candidate Traps
                </div>
                <div className="grid md:grid-cols-2 gap-3">
                  {UCAT_TRAP_TAXONOMY.map((trap) => (
                    <div
                      key={trap.id}
                      className="border border-[var(--rule)] bg-[var(--surface)] p-4 space-y-1.5"
                    >
                      <div className="flex items-center justify-between text-xs font-mono-tabular">
                        <span className="text-[var(--accent)] font-semibold">{trap.subtest}</span>
                        <span className="text-[var(--ink)] font-medium">{trap.name}</span>
                      </div>
                      <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                        {trap.pattern}
                      </p>
                      <p className="text-xs text-[var(--ink)] pt-1 border-t border-[var(--rule)]">
                        <strong>Counter-move:</strong> {trap.counterMove}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : guideTab === 'deciles' ? (
            <div className="border border-[var(--rule)] bg-[var(--surface)] p-5 space-y-4">
              <div>
                <div className="text-xs font-mono-tabular uppercase tracking-wider text-[var(--accent)]">
                  Official 2026 UK UCAT Cohort Deciles (42,359 Tests · 900–2700 Scale)
                </div>
                <p className="text-xs text-[var(--text-muted)] mt-1">
                  2026 mean cognitive total: 1918 (VR 602, DM 640, QR 675). SJT distribution: Band 1 = 15%, Band 2 = 40%, Band 3 = 34%, Band 4 = 11%.
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs font-mono-tabular text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[var(--rule)] text-[var(--text-muted)]">
                      <th className="py-2 pr-4">Decile</th>
                      <th className="py-2 pr-4">Total (900–2700)</th>
                      <th className="py-2 pr-4">VR</th>
                      <th className="py-2 pr-4">DM</th>
                      <th className="py-2 pr-4">QR</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--rule)] text-[var(--ink)]">
                    {UCAT_2026_DECILES.map((row) => (
                      <tr key={row.decile}>
                        <td className="py-2 pr-4 text-[var(--accent)] font-semibold">
                          {row.decile}
                          {row.decile === 1
                            ? 'st'
                            : row.decile === 2
                            ? 'nd'
                            : row.decile === 3
                            ? 'rd'
                            : 'th'}
                        </td>
                        <td className="py-2 pr-4 font-semibold">{row.total}</td>
                        <td className="py-2 pr-4">{row.VR}</td>
                        <td className="py-2 pr-4">{row.DM}</td>
                        <td className="py-2 pr-4">{row.QR}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="border border-[var(--rule)] bg-[var(--surface)] p-6 sm:p-8">
              <MarkdownRenderer
                content={
                  guideTab === 'dm'
                    ? UCAT_REV.dmLogicMarkdown
                    : guideTab === 'qr'
                    ? UCAT_REV.qrMathsMarkdown
                    : UCAT_REV.sjtFrameworkMarkdown
                }
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
};
