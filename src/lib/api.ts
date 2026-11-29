import { SectionAAttempt, SectionBEssayRecord } from '../types';

const REPORTS_KEY = 'ratio_lnat_reports_v1';
const HISTORY_OWNER_HEADER = 'X-Ratio-History-Owner';

// Static hosts (e.g. GitHub Pages) have no Express/SQLite backend; use localStorage directly.
function isStaticHost(): boolean {
  if (typeof window === 'undefined') return true;
  return window.location.hostname.endsWith('.github.io');
}

function readLocal<T>(key: string): T[] {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T[]) : [];
  } catch {
    return [];
  }
}

function writeLocal<T>(key: string, items: T[]): void {
  try {
    localStorage.setItem(key, JSON.stringify(items));
  } catch {
    // ignore storage quota errors
  }
}

type HistoryKind = 'attempts' | 'essays';
type HistoryRecord = SectionAAttempt | SectionBEssayRecord;

function historyKey(kind: HistoryKind, owner: string | null): string {
  // On static hosts the old signed-out cache never contained server data.
  if (owner === null && isStaticHost()) return `ratio_lnat_${kind}_v1`;
  return `ratio_lnat_${kind}_v2:${owner === null ? 'browser' : `user:${owner}`}`;
}

export function hasLocalLnatHistory(owner: string): boolean {
  return localStorage.getItem(historyKey('attempts', owner)) != null ||
    localStorage.getItem(historyKey('essays', owner)) != null;
}

export function canExportLnatHistoryKey(key: string, owner: string): boolean {
  return !/^ratio_lnat_(attempts|essays)_v\d+(?::|$)/.test(key) ||
    key === historyKey('attempts', owner) || key === historyKey('essays', owner);
}

export function mergeLnatHistory<T extends HistoryRecord>(local: T[], remote: T[]): T[] {
  const unique = new Map([...remote, ...local].map((record) => [record.id, record]));
  return [...unique.values()].sort((a, b) => b.created_at.localeCompare(a.created_at));
}

async function fetchHistory<T extends HistoryRecord>(kind: HistoryKind, owner: string | null): Promise<T[]> {
  const key = historyKey(kind, owner);
  if (owner !== null && !isStaticHost()) {
    try {
      const res = await fetch(`/api/${kind}`, { headers: { [HISTORY_OWNER_HEADER]: owner } });
      if (res.ok && res.headers.get(HISTORY_OWNER_HEADER) === owner) {
        return mergeLnatHistory(readLocal<T>(key), (await res.json()) as T[]);
      }
    } catch {
      // Fallback to localStorage
    }
  }
  return readLocal<T>(key);
}

async function saveHistory<T extends HistoryRecord>(kind: HistoryKind, owner: string | null, record: T): Promise<void> {
  const key = historyKey(kind, owner);
  writeLocal(key, mergeLnatHistory([record], readLocal<T>(key)));
  if (owner !== null && !isStaticHost()) {
    try {
      await fetch(`/api/${kind}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', [HISTORY_OWNER_HEADER]: owner },
        body: JSON.stringify(record),
      });
    } catch {
      // Saved locally
    }
  }
}

export const fetchAttempts = (owner: string | null) => fetchHistory<SectionAAttempt>('attempts', owner);
export const fetchEssays = (owner: string | null) => fetchHistory<SectionBEssayRecord>('essays', owner);
export const saveAttempt = (attempt: SectionAAttempt, owner: string | null) => saveHistory('attempts', owner, attempt);
export const saveEssay = (essay: SectionBEssayRecord, owner: string | null) => saveHistory('essays', owner, essay);

export async function submitQuestionReport(
  questionId: string,
  reason: string,
  note: string
): Promise<boolean> {
  const existing = readLocal<{
    id: string;
    question_id: string;
    reason: string;
    note: string;
    created_at: string;
  }>(REPORTS_KEY);
  writeLocal(REPORTS_KEY, [
    {
      id: `rep-${Date.now()}`,
      question_id: questionId,
      reason,
      note,
      created_at: new Date().toISOString(),
    },
    ...existing,
  ]);

  if (!isStaticHost()) {
    try {
      const res = await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question_id: questionId, reason, note }),
      });
      return res.ok;
    } catch {
      return true;
    }
  }
  return true;
}
