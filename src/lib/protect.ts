// The marks live only in this browser's localStorage. Two safeguards keep them from being lost:
// asking the browser not to evict the storage, and reminding the user to export a copy now and then.

const DAY = 24 * 60 * 60 * 1000

// First reminder comes two weeks after the first mark; after an export, a month later;
// "later" pushes it back a week.
export const FIRST_REMINDER_DAYS = 14
export const AFTER_EXPORT_DAYS = 30
export const SNOOZE_DAYS = 7

export function daysFrom(now: number, days: number): number {
  return now + days * DAY
}

export type PersistResult = 'persisted' | 'denied' | 'unsupported'

// Asks the browser to keep this origin's storage when space runs low (and, in Safari, past the
// 7-day eviction of script-written storage). Chrome grants it silently based on engagement,
// Firefox may show a prompt, so only call it once the user has marks worth protecting.
export async function requestPersistentStorage(
  storage: StorageManager | undefined = typeof navigator === 'undefined' ? undefined : navigator.storage,
): Promise<PersistResult> {
  if (!storage?.persist || !storage.persisted) return 'unsupported'
  try {
    if (await storage.persisted()) return 'persisted'
    return (await storage.persist()) ? 'persisted' : 'denied'
  } catch {
    return 'unsupported'
  }
}

export function isBackupDue(hasMarks: boolean, dueAt: number | null, now: number): boolean {
  return hasMarks && dueAt !== null && now >= dueAt
}
