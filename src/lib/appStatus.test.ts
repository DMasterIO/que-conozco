import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { bootData, useAppStatus } from './appStatus'
import { DEFAULT_COLORS, useStore } from '../store'

// What the app does when it opens with marks saved by an older dataset: the ids are remapped to
// the current cities, nothing is lost, and the result is written back to localStorage.

const KEY = 'que-conozco-v1'
const migrationPath = fileURLToPath(new URL('../../public/data/migration.json', import.meta.url))
const migrationJson = readFileSync(migrationPath, 'utf8')

// Real entries from migration.json: 362 and 490 both became 112931 (Iran), 70979 became 71137 (Yemen).
const OLD_SAVE = {
  state: {
    visited: ['362', '490'],
    wishlist: ['70979', '362'],
    colors: { visited: '#ff0000' },
    theme: 'dark',
  },
  version: 0,
}

const saved = () => JSON.parse(localStorage.getItem(KEY)!).state

async function openAppWith(save: unknown) {
  localStorage.setItem(KEY, JSON.stringify(save))
  await useStore.persist.rehydrate()
}

const fetchMock = vi.fn<typeof fetch>()

beforeEach(() => {
  localStorage.clear()
  // A fresh page: in-memory state starts from the defaults, as on a real load.
  useStore.setState(useStore.getInitialState(), true)
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('bootData with marks saved by an older dataset', () => {
  // Runs first on purpose: loadMigration caches the map once it loads successfully.
  it('keeps the saved marks untouched when the migration map fails to load, and retries', async () => {
    await openAppWith(OLD_SAVE)
    fetchMock.mockResolvedValueOnce(new Response('oops', { status: 500 }))

    await bootData()

    expect(useAppStatus.getState().data).toBe('error')
    expect(useStore.getState().visited).toEqual(['362', '490'])
    expect(saved().visited).toEqual(['362', '490'])
    expect(saved().migratedWith ?? null).toBeNull()

    fetchMock.mockResolvedValueOnce(new Response(migrationJson))
    await bootData()

    expect(useAppStatus.getState().data).toBe('ready')
    expect(useStore.getState().visited).toEqual(['112931'])
  })

  it('remaps old ids, dedupes them and saves the result', async () => {
    await openAppWith(OLD_SAVE)
    // The map is cached by the previous test; make sure a fresh fetch would still work.
    fetchMock.mockResolvedValue(new Response(migrationJson))

    await bootData()

    const s = useStore.getState()
    expect(useAppStatus.getState().data).toBe('ready')
    expect(s.visited).toEqual(['112931'])
    // 362 is visited too (as 112931), so the wish for it is dropped.
    expect(s.wishlist).toEqual(['71137'])
    expect(s.migratedWith).toBe('test')
    expect(saved()).toMatchObject({ visited: ['112931'], wishlist: ['71137'], migratedWith: 'test' })
  })

  it('keeps colors and theme from the old save, filling in missing colors', async () => {
    await openAppWith(OLD_SAVE)
    fetchMock.mockResolvedValue(new Response(migrationJson))
    await bootData()

    expect(useStore.getState().colors).toEqual({ ...DEFAULT_COLORS, visited: '#ff0000' })
    expect(useStore.getState().theme).toBe('dark')
  })

  it('does not touch marks already migrated with the current dataset', async () => {
    await openAppWith({ state: { visited: ['362'], wishlist: [], migratedWith: 'test' }, version: 0 })

    await bootData()

    expect(fetchMock).not.toHaveBeenCalled()
    expect(useStore.getState().visited).toEqual(['362'])
  })

  it('stamps an empty save with the dataset version without downloading the map', async () => {
    await openAppWith({ state: { visited: [], wishlist: [] }, version: 0 })

    await bootData()

    expect(fetchMock).not.toHaveBeenCalled()
    expect(useStore.getState().migratedWith).toBe('test')
    expect(useAppStatus.getState().data).toBe('ready')
  })
})
