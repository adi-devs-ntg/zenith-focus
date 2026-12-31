import type { Task } from '../types';

const FORGOTTEN_OBJECTIVES_KEY = 'zenith_forgotten_objectives';
const MAX_FORGOTTEN_TITLES = 100;

export interface ObjectiveChatMessage {
  role: 'user' | 'zeincy';
  text: string;
}

export interface StoredConversationSession {
  id?: string;
  title?: string;
  updatedAt?: number;
  messages?: Array<{ id?: string; sender?: string; text?: string }>;
}

const OBJECTIVE_THREAD_PATTERNS: RegExp[] = [
  /\b(?:pending|finished|completed)\s+objectives?\b/i,
  /\bwhich\s+(?:single\s+)?(?:task|objective)\b/i,
  /^i am starting focus on\b/i,
  /^starting scheduled session:/i,
  /^(?:add|new)\s+(?:task|objective|goal|target|todo)\b/i,
  /^captured:\s*".*"\.\s*added directly to your pending objectives/i,
  /^scheduled\s+".*"\s+for\b/i,
  /^deconstructed routine into\s+\d+\s+timeline targets/i,
];

const escapeRegExp = (value: string): string =>
  value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Normalizes objective titles/text for case-insensitive comparisons. */
export const normalizeObjectiveText = (text: string): string =>
  text.toLowerCase().replace(/\s+/g, ' ').trim();

/** Returns true for genuine user objectives (excluding legacy directives and Tactical Grid missions). */
export const isObjectiveTask = (task: Pick<Task, 'title' | 'category'> | null | undefined): boolean =>
  Boolean(task && task.title !== 'Primary Directive' && task.category !== 'mission');

/** Active, uncompleted objectives only. */
export const getPendingObjectives = (tasks: Task[] = []): Task[] =>
  (Array.isArray(tasks) ? tasks : []).filter(task => Boolean(task && !task.completed && isObjectiveTask(task)));

/** Completed objectives only. */
export const getFinishedObjectives = (tasks: Task[] = []): Task[] =>
  (Array.isArray(tasks) ? tasks : []).filter(task => Boolean(task && task.completed && isObjectiveTask(task)));

/** Reads deleted objective titles persisted locally so AI memory stays clean after deletion. */
export const getForgottenObjectiveTitles = (): string[] => {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(FORGOTTEN_OBJECTIVES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
      : [];
  } catch {
    return [];
  }
};

/** Records a deleted objective title so past conversations referencing it are excluded from AI memory. */
export const recordForgottenObjectiveTitle = (title: string): void => {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return;
  const trimmed = title.trim();
  const normalized = normalizeObjectiveText(trimmed);
  if (normalized.length < 2) return;

  const existing = getForgottenObjectiveTitles().filter(
    item => normalizeObjectiveText(item) !== normalized
  );
  try {
    localStorage.setItem(
      FORGOTTEN_OBJECTIVES_KEY,
      JSON.stringify([trimmed, ...existing].slice(0, MAX_FORGOTTEN_TITLES))
    );
  } catch {
    // Ignore storage quota errors
  }
};

/** Removes a title from the forgotten list (e.g., if the user creates or revives an objective with that exact title). */
export const unrememberForgottenObjectiveTitle = (title: string): void => {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return;
  const normalized = normalizeObjectiveText(title);
  if (!normalized) return;

  const next = getForgottenObjectiveTitles().filter(
    item => normalizeObjectiveText(item) !== normalized
  );
  try {
    localStorage.setItem(FORGOTTEN_OBJECTIVES_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
};

/** Collects all objective titles that must remain out of AI memory (completed + deleted). */
export const getExcludedObjectiveTitles = (tasks: Task[] = []): string[] => {
  const seen = new Set<string>();
  const titles: string[] = [];

  const appendTitle = (raw?: string) => {
    if (!raw) return;
    const trimmed = raw.trim();
    const normalized = normalizeObjectiveText(trimmed);
    if (normalized.length < 2 || seen.has(normalized)) return;
    seen.add(normalized);
    titles.push(trimmed);
  };

  for (const task of getFinishedObjectives(tasks)) {
    appendTitle(task.title);
  }
  for (const title of getForgottenObjectiveTitles()) {
    appendTitle(title);
  }

  return titles;
};

/** Detects objective-focused prompts/replies so past objective threads are left out of AI memory. */
export const isObjectiveThreadText = (text: string): boolean => {
  const trimmed = (text || '').trim();
  if (!trimmed) return false;
  return OBJECTIVE_THREAD_PATTERNS.some(pattern => pattern.test(trimmed));
};

/** Checks whether text mentions any finished or deleted objective title using boundary-safe matching. */
export const mentionsExcludedObjective = (
  text: string,
  excludedTitles: string[]
): boolean => {
  if (!text || !Array.isArray(excludedTitles) || excludedTitles.length === 0) return false;
  const normalizedText = normalizeObjectiveText(text);

  return excludedTitles.some(rawTitle => {
    const normalizedTitle = normalizeObjectiveText(rawTitle);
    if (normalizedTitle.length < 2) return false;
    const pattern = new RegExp(
      `(^|[^a-z0-9])${escapeRegExp(normalizedTitle)}([^a-z0-9]|$)`,
      'i'
    );
    return pattern.test(normalizedText);
  });
};

const isSyntheticGreetingId = (id?: string): boolean =>
  id === 'init-intro' || id === 'init-daily';

/** Returns true when a stored conversation thread contains objective chatter or references finished/deleted objectives. */
export const shouldExcludeSessionFromMemory = (
  session: StoredConversationSession,
  excludedTitles: string[]
): boolean => {
  const title = (session.title || '').trim();
  if (title && title !== 'New Conversation' && title !== 'Focus Thread') {
    if (isObjectiveThreadText(title) || mentionsExcludedObjective(title, excludedTitles)) {
      return true;
    }
  }

  const messages = session.messages || [];
  return messages.some(msg => {
    if (isSyntheticGreetingId(msg.id)) return false;
    const text = msg.text || '';
    return isObjectiveThreadText(text) || mentionsExcludedObjective(text, excludedTitles);
  });
};

/**
 * Strips finished/deleted objective references and prior objective-action turns
 * from chat history before sending it to the AI model.
 */
export const filterChatHistoryForAI = (
  history: ObjectiveChatMessage[],
  excludedTitles: string[]
): ObjectiveChatMessage[] => {
  const shouldDrop = (text: string): boolean =>
    isObjectiveThreadText(text) || mentionsExcludedObjective(text, excludedTitles);

  const filtered: ObjectiveChatMessage[] = [];
  let skipNextZeincyReply = false;

  for (const item of history) {
    const text = (item.text || '').trim();
    if (!text) continue;

    if (item.role === 'user') {
      if (shouldDrop(text)) {
        skipNextZeincyReply = true;
        continue;
      }
      skipNextZeincyReply = false;
      filtered.push(item);
      continue;
    }

    if (skipNextZeincyReply) {
      skipNextZeincyReply = false;
      continue;
    }

    if (shouldDrop(text)) {
      // Remove the paired preceding user prompt so history does not hold an orphaned question
      if (filtered.length > 0 && filtered[filtered.length - 1].role === 'user') {
        filtered.pop();
      }
      continue;
    }

    filtered.push(item);
  }

  return filtered;
};
