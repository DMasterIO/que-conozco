import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderStoryCard } from './share'
import { countryCityIds } from './countries'
import { fmtPct, worldStat } from './stats'
import { DEFAULT_COLORS } from '../store'

// The story card is drawn on a <canvas>. Tests run in Node, so a fake 2D context records every
// call (with the fill style at that moment) and the assertions read the drawing back.

interface Call {
  op: string
  args: unknown[]
  fillStyle: unknown
}

class FakePath2D {
  d?: string
  constructor(d?: string) {
    this.d = d
  }
}

function fakeCanvas() {
  const calls: Call[] = []
  const props: Record<string | symbol, unknown> = {}
  const ctx = new Proxy(props, {
    get(target, key) {
      if (key in target) return target[key]
      if (key === 'createLinearGradient') return () => ({ addColorStop: () => {} })
      return (...args: unknown[]) => {
        calls.push({ op: String(key), args, fillStyle: target.fillStyle })
      }
    },
    set(target, key, value) {
      target[key] = value
      return true
    },
  })
  const canvas = {
    width: 0,
    height: 0,
    getContext: vi.fn(() => ctx),
    toDataURL: vi.fn(() => 'data:image/png;base64,FAKE'),
  }
  return { canvas, calls }
}

let canvas: ReturnType<typeof fakeCanvas>['canvas']
let calls: Call[]
const fontLoad = vi.fn(() => Promise.resolve([]))

beforeEach(() => {
  ;({ canvas, calls } = fakeCanvas())
  fontLoad.mockClear()
  vi.stubGlobal('Path2D', FakePath2D)
  vi.stubGlobal('document', { createElement: vi.fn(() => canvas), fonts: { load: fontLoad } })
})

afterEach(() => {
  vi.unstubAllGlobals()
})

const ids = (cca2: string) => countryCityIds(cca2).map(String)
const texts = () => calls.filter((c) => c.op === 'fillText').map((c) => String(c.args[0]))
const mapFills = () => calls.filter((c) => c.op === 'fill' && c.args[0] instanceof FakePath2D).map((c) => c.fillStyle)

const brazil = new Set(ids('BR'))
const colors = { ...DEFAULT_COLORS, visited: '#123456', wish: '#abcdef' }

describe('renderStoryCard', () => {
  it('draws a 1080×1920 story and returns it as a PNG data URL', async () => {
    const url = await renderStoryCard(brazil, new Set(), colors, 'es')
    expect(url).toBe('data:image/png;base64,FAKE')
    expect(canvas.toDataURL).toHaveBeenCalledWith('image/png')
    expect([canvas.width, canvas.height]).toEqual([1080, 1920])
  })

  it('shows the share of the world, the counts, the top country and the site', async () => {
    await renderStoryCard(brazil, new Set(), colors, 'es')
    const world = worldStat(brazil)
    const t = texts()
    expect(t).toContain('¿QUÉ CONOZCO?')
    expect(t).toContain(fmtPct(world.pct))
    expect(t).toContain('del mundo explorado')
    expect(t).toContain(`${world.countriesVisited} / ${world.countriesTotal}`)
    expect(t).toContain(`${world.visited} / ${world.total}`)
    expect(t.some((s) => s.includes('Brasil'))).toBe(true)
    expect(t).toContain('queconozco.com')
  })

  it('paints visited countries, wished ones and the rest with their own colors', async () => {
    await renderStoryCard(brazil, new Set(ids('UY')), colors, 'es')
    const fills = mapFills()
    expect(fills.length).toBeGreaterThan(150)
    expect(fills.filter((f) => f === colors.visited)).toHaveLength(1)
    expect(fills.filter((f) => f === colors.wish)).toHaveLength(1)
    expect(fills.filter((f) => f === '#1e293b').length).toBe(fills.length - 2)
  })

  it('draws an empty map and a dash when nothing is marked', async () => {
    await renderStoryCard(new Set(), new Set(), colors, 'es')
    expect(mapFills().every((f) => f === '#1e293b')).toBe(true)
    expect(texts()).toContain('—')
    expect(fontLoad).not.toHaveBeenCalled()
  })

  it('waits for the flag font before drawing the top country', async () => {
    await renderStoryCard(brazil, new Set(), colors, 'es')
    expect(fontLoad).toHaveBeenCalledWith('46px "Twemoji Country Flags"', '🇧🇷')
  })

  it('still renders when the flag font fails to load', async () => {
    fontLoad.mockRejectedValueOnce(new Error('offline'))
    await expect(renderStoryCard(brazil, new Set(), colors, 'es')).resolves.toMatch(/^data:image\/png/)
  })

  it('"stats" swaps the map for continent bars', async () => {
    await renderStoryCard(brazil, new Set(), colors, 'es', 'stats')
    expect(mapFills()).toHaveLength(0)
    const t = texts()
    expect(t).toContain('América del Sur')
    expect(t).toContain('Europa')
  })

  it('"map" keeps the map and leaves out the continents', async () => {
    await renderStoryCard(brazil, new Set(), colors, 'es', 'map')
    expect(mapFills().length).toBeGreaterThan(150)
    expect(texts()).not.toContain('América del Sur')
  })

  it('uses the chosen language', async () => {
    await renderStoryCard(brazil, new Set(), colors, 'en', 'stats')
    const t = texts()
    expect(t).toContain('South America')
    expect(t.some((s) => s.includes('Brazil'))).toBe(true)
  })
})
