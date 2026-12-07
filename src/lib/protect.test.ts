import { describe, it, expect, vi } from 'vitest'
import { daysFrom, isBackupDue, requestPersistentStorage } from './protect'

const storage = (persisted: boolean, grant: boolean) =>
  ({
    persisted: vi.fn().mockResolvedValue(persisted),
    persist: vi.fn().mockResolvedValue(grant),
  }) as unknown as StorageManager & { persist: ReturnType<typeof vi.fn> }

describe('requestPersistentStorage', () => {
  it('does not ask again when storage is already persistent', async () => {
    const s = storage(true, false)
    expect(await requestPersistentStorage(s)).toBe('persisted')
    expect(s.persist).not.toHaveBeenCalled()
  })

  it('asks the browser and reports whether it agreed', async () => {
    expect(await requestPersistentStorage(storage(false, true))).toBe('persisted')
    expect(await requestPersistentStorage(storage(false, false))).toBe('denied')
  })

  it('copes with browsers without the API or that throw', async () => {
    expect(await requestPersistentStorage(undefined)).toBe('unsupported')
    expect(await requestPersistentStorage({} as StorageManager)).toBe('unsupported')
    const broken = { persisted: vi.fn().mockRejectedValue(new Error('nope')), persist: vi.fn() }
    expect(await requestPersistentStorage(broken as unknown as StorageManager)).toBe('unsupported')
  })
})

describe('isBackupDue', () => {
  const now = Date.UTC(2026, 0, 15)

  it('reminds only when there are marks and the date has passed', () => {
    expect(isBackupDue(true, now - 1, now)).toBe(true)
    expect(isBackupDue(true, now, now)).toBe(true)
    expect(isBackupDue(true, now + 1, now)).toBe(false)
    expect(isBackupDue(false, now - 1, now)).toBe(false)
    expect(isBackupDue(true, null, now)).toBe(false)
  })

  it('counts days in milliseconds', () => {
    expect(daysFrom(now, 7) - now).toBe(7 * 24 * 60 * 60 * 1000)
  })
})
