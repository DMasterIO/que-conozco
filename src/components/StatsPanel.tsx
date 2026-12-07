import { useEffect, useMemo, useState } from 'react'
import Modal from './Modal'
import { useStore } from '../store'
import {
  continentStats,
  countryRanking,
  fmtPct,
  mostVisitedCountry,
  populationCoverage,
  rarestCountry,
  wishlistStats,
  worldStat,
  type PopulationStat,
} from '../lib/stats'
import { loadCityDetails } from '../lib/countries'
import { useI18n } from '../lib/i18n-context'
import { countryName, continentLabel } from '../lib/translations'

export default function StatsPanel({ onClose }: { onClose: () => void }) {
  const { t, lang } = useI18n()
  const visitedArr = useStore((s) => s.visited)
  const wishArr = useStore((s) => s.wishlist)
  const visited = useMemo(() => new Set(visitedArr), [visitedArr])
  const wishlist = useMemo(() => new Set(wishArr), [wishArr])
  const world = useMemo(() => worldStat(visited), [visited])
  const continents = useMemo(() => continentStats(visited), [visited])
  const mostVisited = useMemo(() => mostVisitedCountry(visited), [visited])
  const wishes = useMemo(() => wishlistStats(wishlist), [wishlist])
  const ranking = useMemo(() => countryRanking(visited), [visited])
  const rarest = useMemo(() => rarestCountry(visited), [visited])
  const population = usePopulationCoverage(visited, ranking.map((s) => s.meta.cca2))

  return (
    <Modal title={t('stats')} onClose={onClose} maxWidth="max-w-2xl">
      <div className="flex flex-col gap-6">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Card label={t('countriesVisited')} value={`${world.countriesVisited}/${world.countriesTotal}`} />
          <Card label={t('localities')} value={`${world.visited}/${world.total}`} />
          <Card label={t('world')} value={fmtPct(world.pct)} />
          <Card
            label={t('mostVisitedCountry')}
            wrap
            value={
              mostVisited
                ? `${mostVisited.meta.flag} ${countryName(mostVisited.meta.name, mostVisited.meta.nameEn, lang)}`
                : '—'
            }
          />
          <Card label={t('wishCountries')} value={`${wishes.countries}`} />
          <Card label={t('wishCities')} value={`${wishes.cities}`} />
          <Card
            label={t('populationCoverage')}
            title={population === 'error' ? t('populationLoadError') : t('populationExplain')}
            value={population === 'loading' ? '…' : population === 'error' ? '—' : fmtPct(population.pct)}
          />
          <Card
            label={t('rarestCountry')}
            wrap
            title={t('rarestExplain')}
            value={rarest ? `${rarest.meta.flag} ${countryName(rarest.meta.name, rarest.meta.nameEn, lang)}` : '—'}
          />
        </div>

        {mostVisited && (
          <div className="flex items-center gap-3 rounded-xl border border-teal-100 bg-teal-50/60 p-4 dark:border-teal-900 dark:bg-teal-950/40">
            <span className="text-2xl">{mostVisited.meta.flag}</span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-800 dark:text-slate-100">
                  {countryName(mostVisited.meta.name, mostVisited.meta.nameEn, lang)}
                </span>
                <span className="text-sm text-slate-500 dark:text-slate-400">
                  {mostVisited.visited}/{mostVisited.total} · {fmtPct(mostVisited.pct)}
                </span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white dark:bg-slate-700">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-teal-400 to-teal-600 transition-all"
                  style={{ width: `${Math.min(100, mostVisited.pct)}%` }}
                />
              </div>
            </div>
          </div>
        )}

        <div className="flex flex-col gap-3">
          {continents.map((c) => {
            const pct = c.total === 0 ? 0 : (c.visited / c.total) * 100
            return (
              <div key={c.key}>
                <div className="mb-1 flex items-center justify-between text-sm">
                  <span className="font-medium text-slate-700 dark:text-slate-200">{continentLabel(c.key, lang)}</span>
                  <span className="text-slate-500 dark:text-slate-400">
                    {c.visited}/{c.total} · {fmtPct(pct)}
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-teal-400 to-teal-600 transition-all"
                    style={{ width: `${Math.min(100, pct)}%` }}
                  />
                </div>
              </div>
            )
          })}
        </div>

        {ranking.length > 0 && (
          <section aria-labelledby="country-ranking-heading">
            <h3 id="country-ranking-heading" className="mb-2 text-sm font-semibold text-slate-700 dark:text-slate-200">
              {t('countryRanking')}
            </h3>
            <ol className="flex max-h-72 flex-col gap-2 overflow-y-auto pr-1">
              {ranking.map((s, i) => (
                <li key={s.meta.cca2} className="flex items-center gap-2 text-sm">
                  <span className="w-6 shrink-0 text-right tabular-nums text-slate-500 dark:text-slate-400">{i + 1}</span>
                  <span aria-hidden="true">{s.meta.flag}</span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-medium text-slate-700 dark:text-slate-200">
                        {countryName(s.meta.name, s.meta.nameEn, lang)}
                      </span>
                      <span className="shrink-0 text-slate-500 dark:text-slate-400">
                        {s.visited}/{s.total} · {fmtPct(s.pct)}
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-teal-400 to-teal-600"
                        style={{ width: `${(s.visited / ranking[0].visited) * 100}%` }}
                      />
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        )}

        <p className="text-xs text-slate-500 dark:text-slate-400">{t('percentExplain')}</p>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {t('populationCoverage')}: {t('populationExplain')} {t('rarestCountry')}: {t('rarestExplain')}
        </p>
      </div>
    </Modal>
  )
}

// Loads the localities of every visited country (cached after the first open) to weigh
// coverage by population.
function usePopulationCoverage(visited: Set<string>, countries: string[]): PopulationStat | 'loading' | 'error' {
  const key = countries.join(',')
  const [result, setResult] = useState<{ key: string; visited: Set<string>; value: PopulationStat | 'error' } | null>(
    null,
  )
  useEffect(() => {
    let cancelled = false
    Promise.all(key ? key.split(',').map(loadCityDetails) : [])
      .then((lists) => {
        if (!cancelled) setResult({ key, visited, value: populationCoverage(visited, lists.flat()) })
      })
      .catch(() => {
        if (!cancelled) setResult({ key, visited, value: 'error' })
      })
    return () => {
      cancelled = true
    }
  }, [key, visited])
  if (!result || result.key !== key || result.visited !== visited) return 'loading'
  return result.value
}

// `wrap` lets long values such as country names take two lines instead of being cut off.
function Card({ label, value, title, wrap }: { label: string; value: string; title?: string; wrap?: boolean }) {
  return (
    <div title={title} className="rounded-xl border border-slate-100 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800">
      <div className="text-xs text-slate-500 dark:text-slate-400">{label}</div>
      <div
        className={`mt-1 font-bold text-slate-800 dark:text-slate-100 ${wrap ? 'line-clamp-2 text-lg leading-snug break-words' : 'truncate text-2xl'}`}
      >
        {value}
      </div>
    </div>
  )
}
