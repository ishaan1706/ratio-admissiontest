import { PRACTICE_LEVELS, type PracticeDifficulty } from '../lib/practiceDifficulty';

const OPTIONS = ['all', ...PRACTICE_LEVELS] as const;

interface PracticeDifficultyPickerProps {
  value: PracticeDifficulty;
  onChange: (level: PracticeDifficulty) => void;
}

export function PracticeDifficultyPicker({ value, onChange }: PracticeDifficultyPickerProps) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-[11px] font-mono-tabular uppercase tracking-wider text-[var(--text-muted)]">
        Difficulty
      </legend>
      <div className="flex flex-wrap gap-1.5">
        {OPTIONS.map((level) => (
          <button
            key={level}
            type="button"
            aria-label={level === 'all' ? 'All levels' : `Level ${level}`}
            aria-pressed={value === level}
            onClick={() => {
              if (level !== value) onChange(level);
            }}
            className={`min-w-9 px-2.5 py-1.5 border text-xs font-mono-tabular cursor-pointer ${
              value === level
                ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)] font-semibold'
                : 'border-[var(--rule)] bg-[var(--bg)] text-[var(--text-muted)] hover:text-[var(--ink)]'
            }`}
          >
            {level === 'all' ? 'All' : level}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
