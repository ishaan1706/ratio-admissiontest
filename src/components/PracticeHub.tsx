import React, { useState } from 'react';
import { ArrowUpRight, Clock, Layers, Target, Zap } from 'lucide-react';
import { ALL_QUESTIONS, LNAT_MOCKS, PASSAGES, type LnatMock } from '../data/passages';
import { LnatPassage, LnatQuestion, LnatSkill, SectionAAttempt } from '../types';
import { matchesPracticeDifficulty, type PracticeDifficulty } from '../lib/practiceDifficulty';
import { PracticeDifficultyPicker } from './PracticeDifficultyPicker';

interface PracticeHubProps {
  onStartDiagnostic: () => void;
  onStartHalfMock: () => void;
  onStartFullMock: (mock: LnatMock) => void;
  onStartPassage: (passage: LnatPassage, questions: LnatQuestion[], difficulty: PracticeDifficulty) => void;
  onStartSkill: (skill: LnatSkill, questions: LnatQuestion[], difficulty: PracticeDifficulty) => void;
  attempts: SectionAAttempt[];
  missedCount: number;
  onRetryMistakes: () => void;
}

const SKILLS: { tag: LnatSkill; desc: string }[] = [
  { tag: 'Inference', desc: 'What follows necessarily from the text without over-extrapolating.' },
  { tag: 'Assumption & Flaw', desc: 'Unstated premises and logical gaps required for the argument to hold.' },
  { tag: 'Main Argument', desc: 'Central thesis vs. concessions, illustrations, and counter-views.' },
  { tag: 'Tone & Attitude', desc: 'Register, irony, metaphor, and precise authorial stance.' },
  { tag: 'Structure & Evidence', desc: 'How examples, studies, and paragraphs function structurally.' },
];

export const PracticeHub: React.FC<PracticeHubProps> = ({
  onStartDiagnostic,
  onStartHalfMock,
  onStartFullMock,
  onStartPassage,
  onStartSkill,
  attempts,
  missedCount,
  onRetryMistakes,
}) => {
  const [unseenOnly, setUnseenOnly] = useState(false);
  const [difficulty, setDifficulty] = useState<PracticeDifficulty>('all');
  const seenQuestions = new Set(attempts.flatMap((attempt) => Object.keys(attempt.answers)));
  const matchesLevel = (question: LnatQuestion) => matchesPracticeDifficulty(question.practiceLevel, difficulty);
  const matchingQuestions = ALL_QUESTIONS.filter(matchesLevel);
  const visiblePassages = PASSAGES.flatMap((passage) => {
    if (unseenOnly && passage.questions.some((question) => seenQuestions.has(question.id))) return [];
    const questions = passage.questions.filter(matchesLevel);
    return questions.length > 0 ? [{ passage, questions }] : [];
  });

  const bestForLabel = (label: string) => {
    const matching = attempts.filter((a) => a.label === label);
    if (matching.length === 0) return null;
    return matching.reduce((best, cur) => (cur.correct > best.correct ? cur : best), matching[0]);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 pb-24 space-y-14">
      {/* Header */}
      <section>
        <div className="studio-kicker mb-3">Section A · Multiple-Choice Simulator</div>
        <h1 className="font-display text-5xl sm:text-6xl leading-[0.95] text-[var(--ink)]">
          Varied reading passages, <span className="italic text-[var(--accent)]">Pearson VUE pace.</span>
        </h1>
        <p className="font-serif-passage text-lg text-[var(--text-muted)] mt-4 max-w-2xl leading-relaxed">
          Every passage is written and edited to mirror real LNAT prose. Click sentences to highlight
          Claims, Evidence, or Pivots, strike out distractors, and calibrate your confidence.
        </p>
      </section>

      <section className="studio-section">
        <div className="border-b border-[var(--rule)] pb-4">
          <div className="studio-kicker">Sections A + B · 135 min</div>
          <h2 className="font-display text-4xl text-[var(--ink)] mt-1">Full LNAT Mocks</h2>
          <p className="font-serif-passage text-sm text-[var(--text-muted)] mt-2">
            95 minutes for 42 questions across 12 passages, then 40 minutes to write one of three essays.
          </p>
        </div>
        {LNAT_MOCKS.map((mock) => (
          <button
            key={mock.id}
            type="button"
            onClick={() => onStartFullMock(mock)}
            className="studio-row w-full py-5 flex items-center justify-between gap-5 text-left cursor-pointer"
          >
            <div>
              <h3 className="studio-row-title font-display text-2xl text-[var(--ink)]">{mock.title}</h3>
              <p className="font-serif-passage text-sm text-[var(--text-muted)] mt-1">{mock.description}</p>
            </div>
            <ArrowUpRight className="w-5 h-5 text-[var(--ink)] studio-row-arrow shrink-0" />
          </button>
        ))}
      </section>

      <section className="border-t border-[var(--ink)] border-b border-b-[var(--rule)] grid md:grid-cols-3">
        <button
          type="button"
          onClick={onRetryMistakes}
          disabled={missedCount === 0}
          className="py-7 md:pr-7 text-left group cursor-pointer disabled:cursor-default flex flex-col justify-between gap-4"
        >
          <div>
            <div className="flex items-center justify-between">
              <span className="studio-kicker inline-flex items-center gap-1.5">
                <Target className="w-3.5 h-3.5" /> Review · Section A
              </span>
              {missedCount > 0 && <ArrowUpRight className="w-5 h-5 text-[var(--ink)] studio-row-arrow" />}
            </div>
            <h2 className="font-display text-2xl sm:text-3xl text-[var(--ink)] mt-2">Retry Your Mistakes</h2>
            <p className="font-serif-passage text-sm text-[var(--text-muted)] mt-2 leading-relaxed">
              {missedCount > 0
                ? 'Try the questions you answered incorrectly in your latest sitting, with their original passages.'
                : 'Questions you answer incorrectly in your latest sitting will appear here.'}
            </p>
          </div>
          <div className="studio-kicker text-[10px]">
            {missedCount} to retry
          </div>
        </button>

        <button
          type="button"
          onClick={onStartHalfMock}
          className="py-7 md:px-7 border-t md:border-t-0 md:border-l border-[var(--rule)] text-left group cursor-pointer flex flex-col justify-between gap-4"
        >
          <div>
            <div className="flex items-center justify-between">
              <span className="studio-kicker inline-flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5" />
                Half-Mock · 48 min
              </span>
              <ArrowUpRight className="w-5 h-5 text-[var(--ink)] studio-row-arrow" />
            </div>
            <h2 className="font-display text-2xl sm:text-3xl text-[var(--ink)] group-hover:text-[var(--accent)] transition-colors mt-2">
              6-Passage Half-Mock
            </h2>
            <p className="font-serif-passage text-sm text-[var(--text-muted)] mt-2 leading-relaxed">
              6 passages and 22 questions at exact LNAT pace (~2m 10s per question) for mid-week
              stamina practice.
            </p>
          </div>
          <div className="studio-kicker text-[10px]">
            Half sitting · 48:00 timer · 22 MCQs
          </div>
        </button>

        <button
          type="button"
          onClick={onStartDiagnostic}
          className="py-7 md:pl-7 border-t md:border-t-0 md:border-l border-[var(--rule)] text-left group cursor-pointer flex flex-col justify-between gap-4"
        >
          <div>
            <div className="flex items-center justify-between">
              <span className="studio-kicker inline-flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5" />
                Diagnostic · 15 min
              </span>
              <ArrowUpRight className="w-5 h-5 text-[var(--ink)] studio-row-arrow" />
            </div>
            <h2 className="font-display text-2xl sm:text-3xl text-[var(--ink)] group-hover:text-[var(--accent)] transition-colors mt-2">
              Baseline Diagnostic
            </h2>
            <p className="font-serif-passage text-sm text-[var(--text-muted)] mt-2 leading-relaxed">
              2 passages, 8 questions across all five LNAT skills with a projected /42 score and UK
              law school readiness card.
            </p>
          </div>
          <div className="studio-kicker text-[10px]">
            Quick check · 15:00 timer · 8 MCQs
          </div>
        </button>
      </section>

      {/* Numbered Passage Index (recall-politics Studio-inspired hairline rows) */}
      <section className="studio-section">
        <div className="flex items-end justify-between pb-4 border-b border-[var(--rule)]">
          <div>
            <div className="studio-kicker">Passage Bank</div>
            <h2 className="font-display text-4xl text-[var(--ink)] mt-1">
              Individual Passage Drills
            </h2>
          </div>
          <div className="flex flex-col items-end gap-2">
            <span className="studio-kicker hidden sm:inline">
              {PASSAGES.length} passages · {ALL_QUESTIONS.length} MCQs
            </span>
            <label className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
              <input type="checkbox" checked={unseenOnly} onChange={(event) => setUnseenOnly(event.target.checked)} />
              Not yet practised
            </label>
          </div>
        </div>

        <div className="flex flex-wrap items-end justify-between gap-2 py-4 border-b border-[var(--rule)]">
          <PracticeDifficultyPicker value={difficulty} onChange={setDifficulty} />
          <span className="text-xs text-[var(--text-muted)]">
            Applies to passage and skill drills.
          </span>
        </div>
        <div>
          {visiblePassages.length === 0 && (
            <p className="py-5 text-sm text-[var(--text-muted)]">No passages match these filters.</p>
          )}
          {visiblePassages.map(({ passage, questions }, idx) => {
            const best = difficulty === 'all' ? bestForLabel(passage.title) : null;
            return (
              <button
                key={passage.id}
                type="button"
                onClick={() => onStartPassage(passage, questions, difficulty)}
                className="studio-row w-full py-5 grid grid-cols-1 md:grid-cols-12 gap-2 md:gap-5 items-center text-left cursor-pointer"
              >
                <div className="md:col-span-1 font-mono-tabular text-xs text-[var(--text-muted)]">
                  N — {String(idx + 1).padStart(2, '0')}
                </div>
                <div className="md:col-span-4">
                  <div className="studio-row-title font-display text-2xl sm:text-[1.75rem] leading-tight text-[var(--ink)]">
                    {passage.title}
                  </div>
                  <div className="studio-kicker text-[10px] mt-1">{passage.domain}</div>
                </div>
                <div className="md:col-span-4 font-serif-passage text-sm text-[var(--text-muted)]">
                  {passage.sourceStyle}
                </div>
                <div className="md:col-span-3 flex items-center md:justify-end justify-between gap-4">
                  <div className="flex items-center gap-3 text-xs font-mono-tabular text-[var(--text-muted)]">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      {Math.max(4, Math.round(passage.wordCount / 140))}m
                    </span>
                    <span>{questions.length} Qs</span>
                    <span className="text-[10px] uppercase tracking-[0.08em] px-2 py-0.5 rounded-full border border-[var(--rule)] text-[var(--text-muted)]">
                      {passage.wordCount}w
                    </span>
                    {best && (
                      <span className="text-[var(--emerald)] font-semibold">
                        {best.correct}/{best.total}
                      </span>
                    )}
                  </div>
                  <ArrowUpRight className="w-4 h-4 text-[var(--ink)] studio-row-arrow shrink-0" />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Skill Drills — Numbered Hairline Rows */}
      <section className="studio-section">
        <div className="flex items-end justify-between pb-4 border-b border-[var(--rule)]">
          <div>
            <div className="studio-kicker inline-flex items-center gap-1.5">
              <Target className="w-3.5 h-3.5 text-[var(--accent)]" />
              Targeted Weak-Skill Drills
            </div>
            <h2 className="font-display text-4xl text-[var(--ink)] mt-1">Drill by LNAT Skill</h2>
          </div>
          <span className="studio-kicker hidden sm:inline">05 core question types</span>
        </div>

        <div>
          {SKILLS.map((s, idx) => {
            const questions = matchingQuestions.filter((q) => q.skill === s.tag);
            return (
              <button
                key={s.tag}
                type="button"
                disabled={questions.length === 0}
                onClick={() => onStartSkill(s.tag, questions, difficulty)}
                className="studio-row w-full py-4 grid grid-cols-1 md:grid-cols-12 gap-2 md:gap-5 items-center text-left cursor-pointer disabled:opacity-50 disabled:cursor-default"
              >
                <div className="md:col-span-1 font-mono-tabular text-xs text-[var(--text-muted)]">
                  0{idx + 1}
                </div>
                <div className="md:col-span-3 studio-row-title text-base font-semibold text-[var(--ink)]">
                  {s.tag}
                </div>
                <div className="md:col-span-6 font-serif-passage text-sm text-[var(--text-muted)]">
                  {s.desc}
                </div>
                <div className="md:col-span-2 flex items-center md:justify-end justify-between gap-3">
                  <span className="font-mono-tabular text-xs text-[var(--text-muted)]">
                    {questions.length} Qs
                  </span>
                  <ArrowUpRight className="w-4 h-4 text-[var(--ink)] studio-row-arrow shrink-0" />
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
