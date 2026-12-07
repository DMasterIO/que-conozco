import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'

const KEY = 'que-conozco-v1'
const index: Record<string, number[]> = JSON.parse(readFileSync('public/data/country-index.json', 'utf8'))
const ids = (cca2: string) => index[cca2].map(String)

const VISITED = '#14b8a6'
const WISH = '#f59e0b'
const DAY = 24 * 60 * 60 * 1000

interface Saved {
  visited: string[]
  wishlist: string[]
  colors: Record<string, string>
  migratedWith?: string | null
  backupDueAt?: number | null
}

async function open(page: Page, save?: object) {
  await page.addInitScript(
    ([key, value]) => {
      localStorage.setItem('que-conozco-lang', 'es')
      // Seed only the first load, so a reload keeps whatever the app saved.
      if (value && !sessionStorage.getItem('seeded')) {
        localStorage.setItem(key, value)
        sessionStorage.setItem('seeded', '1')
      }
    },
    [KEY, save ? JSON.stringify({ state: save, version: 0 }) : null] as const,
  )
  await page.goto('/')
  await expect(page.getByRole('status').filter({ hasText: 'Cargando datos' })).toHaveCount(0)
}

const saved = async (page: Page): Promise<Saved> =>
  JSON.parse((await page.evaluate((k) => localStorage.getItem(k), KEY)) ?? '{"state":{}}').state

const country = (page: Page, cca2: string) => page.locator(`path[data-cca2="${cca2}"]`)

// On phones the header actions live behind the "Menú" button.
async function headerAction(page: Page, name: RegExp) {
  const menu = page.getByRole('button', { name: 'Menú' })
  if (await menu.isVisible()) await menu.click()
  await page.getByRole('button', { name }).first().click()
}

async function pickCountry(page: Page, cca2: string, name: string) {
  await country(page, cca2).click()
  const card = page.getByRole('region', { name })
  await expect(card).toBeVisible()
  return card
}

test.describe('marking', () => {
  test.beforeEach(({ page }) => open(page))

  test('"quiero ir" paints the country as wished, and marking it visited replaces the wish', async ({ page }) => {
    const card = await pickCountry(page, 'BR', 'Brasil')

    await card.getByRole('button', { name: 'Quiero ir a todo el país' }).click()
    await expect(card.getByRole('button', { name: 'Quitar de deseos' })).toBeVisible()
    await expect(country(page, 'BR')).toHaveAttribute('fill', WISH)
    expect((await saved(page)).wishlist.sort()).toEqual(ids('BR').sort())

    await card.getByRole('button', { name: 'Marcar todo el país' }).click()
    await expect(country(page, 'BR')).toHaveAttribute('fill', VISITED)
    const s = await saved(page)
    expect(s.wishlist).toEqual([])
    expect(s.visited.sort()).toEqual(ids('BR').sort())

    await card.getByRole('button', { name: 'Quiero ir a todo el país' }).click()
    expect((await saved(page)).visited).toEqual([])
  })

  test('a city in the detail cycles visited → wished → unmarked', async ({ page }) => {
    const card = await pickCountry(page, 'UY', 'Uruguay')
    await card.getByRole('button', { name: /Ciudades/ }).click()
    const dialog = page.getByRole('dialog')
    const row = dialog.locator('button.border-b').first()
    await expect(row).toBeVisible()

    await row.click()
    await expect(row).toContainText('✓')
    let s = await saved(page)
    expect(s.visited).toHaveLength(1)
    expect(ids('UY')).toContain(s.visited[0])
    const city = s.visited[0]

    await row.click()
    await expect(row).toContainText('★')
    s = await saved(page)
    expect(s.visited).toEqual([])
    expect(s.wishlist).toEqual([city])

    await row.click()
    await expect(row).not.toContainText(/[✓★]/)
    s = await saved(page)
    expect(s.visited).toEqual([])
    expect(s.wishlist).toEqual([])

    await row.click()
    await page.keyboard.press('Escape')
    await expect(country(page, 'UY')).toHaveAttribute('fill-opacity', '0.6')
  })

  test('custom colors repaint the map, are saved and can be restored', async ({ page }) => {
    const card = await pickCountry(page, 'BR', 'Brasil')
    await card.getByRole('button', { name: 'Marcar todo el país' }).click()

    await headerAction(page, /Colores/)
    const dialog = page.getByRole('dialog', { name: 'Colores del mapa' })
    await dialog.locator('input[type=color]').first().fill('#ff0000')
    await expect(country(page, 'BR')).toHaveAttribute('fill', '#ff0000')
    expect((await saved(page)).colors.visited).toBe('#ff0000')

    await page.reload()
    await expect(country(page, 'BR')).toHaveAttribute('fill', '#ff0000')

    await headerAction(page, /Colores/)
    await page.getByRole('button', { name: 'Restaurar colores' }).click()
    await expect(country(page, 'BR')).toHaveAttribute('fill', VISITED)
    expect((await saved(page)).colors.visited).toBe(VISITED)
  })

  test('"Reiniciar" asks first, clears everything, and can be undone', async ({ page }) => {
    const card = await pickCountry(page, 'BR', 'Brasil')
    await card.getByRole('button', { name: 'Marcar todo el país' }).click()

    await headerAction(page, /^Reiniciar$/)
    const confirm = page.getByRole('dialog', { name: '¿Reiniciar todos los datos?' })
    await confirm.getByRole('button', { name: 'Cancelar' }).click()
    expect((await saved(page)).visited.length).toBeGreaterThan(0)

    await headerAction(page, /^Reiniciar$/)
    await page.getByRole('button', { name: 'Borrar todo' }).click()
    await expect(page.getByText('Empieza a marcar tus viajes')).toBeVisible()
    expect((await saved(page)).visited).toEqual([])

    await page.getByRole('button', { name: /Deshacer/ }).click()
    await expect(page.getByText('Empieza a marcar tus viajes')).toHaveCount(0)
    expect((await saved(page)).visited.sort()).toEqual(ids('BR').sort())
  })

  test('importing a backup replaces the marks, and undo brings the old ones back', async ({ page }) => {
    const card = await pickCountry(page, 'BR', 'Brasil')
    await card.getByRole('button', { name: 'Marcar todo el país' }).click()

    const menu = page.getByRole('button', { name: 'Menú' })
    if (await menu.isVisible()) await menu.click()
    await page.locator('input[type=file]').setInputFiles({
      name: 'backup.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify({ visited: ids('UY'), wishlist: [] })),
    })
    await expect(page.getByText('Datos importados')).toBeVisible()
    expect((await saved(page)).visited.sort()).toEqual(ids('UY').sort())

    await page.getByRole('button', { name: /Deshacer/ }).click()
    expect((await saved(page)).visited.sort()).toEqual(ids('BR').sort())
  })
})

test('the share card renders, switches design and downloads as a PNG', async ({ page }) => {
  await open(page, { visited: ids('BR'), wishlist: [], migratedWith: null })
  await headerAction(page, /Compartir/)
  const dialog = page.getByRole('dialog', { name: 'Compartir en Instagram' })
  const img = dialog.getByRole('img', { name: 'Tarjeta para historias' })
  await expect(img).toHaveAttribute('src', /^data:image\/png;base64,/)
  const full = await img.getAttribute('src')

  await dialog.getByRole('button', { name: 'Estadísticas' }).click()
  await expect(dialog.getByRole('button', { name: 'Estadísticas' })).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(() => img.getAttribute('src')).not.toBe(full)

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    dialog.getByRole('button', { name: 'Descargar imagen' }).click(),
  ])
  expect(download.suggestedFilename()).toBe('que-conozco-historia.png')
  const bytes = readFileSync((await download.path())!)
  expect(bytes.subarray(0, 8)).toEqual(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  // 1080×1920: width and height live in the IHDR chunk.
  expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual([1080, 1920])
})

test('marks saved with old ids are migrated when the app opens', async ({ page }) => {
  // Real entries from migration.json: 362 and 490 → 112931 (Iran), 70979 → 71137 (Yemen).
  await open(page, { visited: ['362', '490'], wishlist: ['70979'], colors: { visited: '#ff0000' } })

  await expect.poll(async () => (await saved(page)).visited).toEqual(['112931'])
  const s = await saved(page)
  expect(s.wishlist).toEqual(['71137'])
  expect(s.migratedWith).toBeTruthy()
  expect(s.colors.visited).toBe('#ff0000')

  await expect(country(page, 'IR')).toHaveAttribute('fill', '#ff0000')
  await expect(country(page, 'YE')).toHaveAttribute('fill', WISH)
  const card = await pickCountry(page, 'IR', 'Iran')
  await expect(card).toContainText(/(^|\D)1\/\d+/)
})

test.describe('protecting the saved data', () => {
  test('asks the browser for persistent storage once there are marks, and schedules a reminder', async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { persistCalls: number }
      w.persistCalls = 0
      navigator.storage.persisted = () => Promise.resolve(false)
      navigator.storage.persist = () => {
        w.persistCalls++
        return Promise.resolve(true)
      }
    })
    await open(page)
    const calls = () => page.evaluate(() => (window as unknown as { persistCalls: number }).persistCalls)
    expect(await calls()).toBe(0)
    expect((await saved(page)).backupDueAt ?? null).toBeNull()

    const card = await pickCountry(page, 'BR', 'Brasil')
    await card.getByRole('button', { name: 'Marcar todo el país' }).click()
    await expect.poll(calls).toBe(1)
    const due = (await saved(page)).backupDueAt!
    expect(due - Date.now()).toBeGreaterThan(13 * DAY)
    expect(due - Date.now()).toBeLessThan(15 * DAY)
    await expect(page.getByText(/solo están guardadas en este navegador/)).toHaveCount(0)
  })

  test('a due reminder offers to export; exporting hides it for a month', async ({ page }) => {
    await open(page, { visited: ids('BR'), wishlist: [], backupDueAt: 1 })
    const banner = page.getByRole('region', { name: 'Copia de seguridad' })
    await expect(banner).toContainText('solo están guardadas en este navegador')

    const [download] = await Promise.all([
      page.waitForEvent('download'),
      banner.getByRole('button', { name: /Exportar copia/ }).click(),
    ])
    expect(download.suggestedFilename()).toMatch(/^que-conozco-\d{4}-\d{2}-\d{2}\.json$/)
    await expect(banner).toHaveCount(0)
    const due = (await saved(page)).backupDueAt!
    expect(due - Date.now()).toBeGreaterThan(29 * DAY)

    await page.reload()
    await expect(page.getByRole('region', { name: 'Copia de seguridad' })).toHaveCount(0)
  })

  test('"Más tarde" snoozes the reminder for a week', async ({ page }) => {
    await open(page, { visited: ids('BR'), wishlist: [], backupDueAt: 1 })
    const banner = page.getByRole('region', { name: 'Copia de seguridad' })
    await banner.getByRole('button', { name: 'Más tarde' }).click()
    await expect(banner).toHaveCount(0)
    const due = (await saved(page)).backupDueAt!
    expect(due - Date.now()).toBeGreaterThan(6 * DAY)
    expect(due - Date.now()).toBeLessThan(8 * DAY)
  })

  test('no reminder without marks, even if one was scheduled', async ({ page }) => {
    await open(page, { visited: [], wishlist: [], backupDueAt: 1 })
    await expect(page.getByRole('region', { name: 'Copia de seguridad' })).toHaveCount(0)
  })
})
