import { useEffect, useState } from 'react';
import type { EssayPrompt, EssaySet, SectionBEssayRecord } from '../types';

const SECTION_SECONDS = 40 * 60;

interface LnatMockEssayProps {
  paper: EssaySet;
  onComplete: (record?: SectionBEssayRecord) => void;
}

export function LnatMockEssay({ paper, onComplete }: LnatMockEssayProps) {
  const [deadline] = useState(() => Date.now() + SECTION_SECONDS * 1000);
  const [secondsLeft, setSecondsLeft] = useState(SECTION_SECONDS);
  const [prompt, setPrompt] = useState<EssayPrompt | null>(null);
  const [draft, setDraft] = useState('');

  useEffect(() => {
    const timer = window.setInterval(() => {
      setSecondsLeft(Math.max(0, Math.ceil((deadline - Date.now()) / 1000)));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [deadline]);

  const finish = () => {
    const text = draft.trim();
    onComplete(prompt && text ? {
      id: `essay-${Date.now()}`,
      prompt_id: prompt.id,
      prompt_text: prompt.question,
      set_title: paper.title,
      plan_text: '',
      essay_text: draft,
      word_count: text.split(/\s+/).length,
      duration_seconds: Math.max(1, SECTION_SECONDS - secondsLeft),
      rubric_scores: {},
      created_at: new Date().toISOString(),
    } : undefined);
  };

  const clock = [Math.floor(secondsLeft / 60), secondsLeft % 60]
    .map((unit) => String(unit).padStart(2, '0'))
    .join(':');

  return (
    <div className="exam-pearson fixed inset-0 z-50 flex flex-col bg-white text-[#1A1A1A]">
      <header className="shrink-0 bg-[#005A9C] text-white px-4 sm:px-6 h-12 flex items-center justify-between gap-4">
        <h1 className="text-sm font-semibold">LNAT — Section B</h1>
        <span className="font-mono-tabular text-sm" aria-label={`Time remaining: ${clock}`}>{clock} left</span>
      </header>
      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 py-6 space-y-5">
          {!prompt ? (
            <>
              <h2 className="text-lg font-semibold">Choose one question</h2>
              <p className="text-sm">Your 40 minutes include choosing, planning and writing. Aim for 500–600 words; the recommended maximum is 750.</p>
              <div className="border-t border-slate-300">
                {paper.prompts.map((item, index) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setPrompt(item)}
                    disabled={secondsLeft === 0}
                    className="w-full border-b border-slate-300 px-3 py-4 text-left text-sm hover:bg-slate-100 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <span className="font-semibold mr-3">{index + 1}.</span>
                    {item.question}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <>
              <h2 className="text-lg font-semibold">{prompt.question}</h2>
              <label htmlFor="lnat-mock-draft" className="block text-sm font-semibold">Your essay</label>
              <textarea
                id="lnat-mock-draft"
                className="min-h-[55vh] w-full resize-y border border-slate-400 p-4 text-base"
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                readOnly={secondsLeft === 0}
                spellCheck={false}
              />
            </>
          )}
          {secondsLeft === 0 && <p role="status" className="text-sm font-semibold">Time is up. Finish to save your essay and review Section A.</p>}
        </div>
      </div>
      <footer className="shrink-0 bg-[#005A9C] p-3 text-right">
        <button type="button" onClick={finish} className="bg-white text-[#005A9C] px-4 py-2 text-sm font-semibold cursor-pointer">
          {draft.trim() ? 'Finish & Save Essay' : 'Finish Without Essay'}
        </button>
      </footer>
    </div>
  );
}
