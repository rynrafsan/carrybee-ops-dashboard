import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { ORDERS, MAX_PICKUP_TS, DAY, dayKey, type Order, type Status } from './lib/data'
import { TOKENS, type ThemeName, type Tokens } from './lib/theme'

export type Route = 'overview' | 'cities' | 'riders' | 'sla' | 'orders' | 'sql' | 'team'
export const ROUTES: Route[] = ['overview', 'cities', 'riders', 'sla', 'orders', 'sql', 'team']

export type RangePreset = 'all' | '7' | '14' | '30' | 'mar' | 'apr' | 'custom'
export interface Filters {
  preset: RangePreset
  from: string
  to: string
  deliveryCities: string[]
  pickupCities: string[]
  statuses: Status[]
  route: 'all' | 'same' | 'outside'
}
export const DEFAULT_FILTERS: Filters = {
  preset: 'all', from: '2026-03-01', to: dayKey(MAX_PICKUP_TS),
  deliveryCities: [], pickupCities: [], statuses: [], route: 'all',
}

export function rangeOf(f: Filters): [string, string] {
  const last = dayKey(MAX_PICKUP_TS)
  switch (f.preset) {
    case '7': case '14': case '30':
      return [dayKey(MAX_PICKUP_TS - (Number(f.preset) - 1) * DAY), last]
    case 'mar': return ['2026-03-01', '2026-03-31']
    case 'apr': return ['2026-04-01', last]
    case 'custom': return [f.from, f.to]
    default: return ['2026-03-01', last]
  }
}

export function applyFilters(orders: Order[], f: Filters, opts: { ignoreDelivery?: boolean } = {}) {
  const [from, to] = rangeOf(f)
  return orders.filter((o) =>
    o.pickupDay >= from && o.pickupDay <= to &&
    (opts.ignoreDelivery || f.deliveryCities.length === 0 || f.deliveryCities.includes(o.delivery)) &&
    (f.pickupCities.length === 0 || f.pickupCities.includes(o.pickup)) &&
    (f.statuses.length === 0 || f.statuses.includes(o.status)) &&
    (f.route === 'all' || (f.route === 'same') === o.sameCity))
}

export type DrawerState = { kind: 'rider'; id: number } | { kind: 'order'; id: number } | null

interface AppState {
  route: Route
  go: (r: Route, query?: string) => void
  filters: Filters
  setFilters: (f: Filters | ((f: Filters) => Filters)) => void
  resetFilters: () => void
  filtered: Order[]
  theme: ThemeName
  t: Tokens
  toggleTheme: () => void
  drawer: DrawerState
  openDrawer: (d: DrawerState) => void
  paletteOpen: boolean
  setPaletteOpen: (v: boolean) => void
  selectedOrder: number | null
  setSelectedOrder: (id: number | null) => void
}

const Ctx = createContext<AppState | null>(null)

function readHash(): Route {
  const h = window.location.hash.replace(/^#\/?/, '') as Route
  return ROUTES.includes(h) ? h : 'overview'
}
function storedTheme(): ThemeName {
  try {
    const s = localStorage.getItem('cb-theme')
    if (s === 'light' || s === 'dark') return s
  } catch { /* storage unavailable */ }
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [route, setRoute] = useState<Route>(readHash)
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS)
  const [theme, setTheme] = useState<ThemeName>(storedTheme)
  const [drawer, setDrawer] = useState<DrawerState>(null)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [selectedOrder, setSelectedOrder] = useState<number | null>(null)

  useEffect(() => {
    const on = () => setRoute(readHash())
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    try { localStorage.setItem('cb-theme', theme) } catch { /* ignore */ }
  }, [theme])

  const go = useCallback((r: Route) => {
    window.location.hash = r
    setRoute(r)
    window.scrollTo({ top: 0 })
  }, [])

  const filtered = useMemo(() => applyFilters(ORDERS, filters), [filters])

  const value: AppState = {
    route, go, filters, setFilters,
    resetFilters: () => setFilters(DEFAULT_FILTERS),
    filtered, theme, t: TOKENS[theme],
    toggleTheme: () => setTheme((x) => (x === 'light' ? 'dark' : 'light')),
    drawer, openDrawer: setDrawer, paletteOpen, setPaletteOpen, selectedOrder, setSelectedOrder,
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useApp() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useApp outside provider')
  return v
}

export function isFiltered(f: Filters) {
  return f.preset !== 'all' || f.deliveryCities.length > 0 || f.pickupCities.length > 0 || f.statuses.length > 0 || f.route !== 'all'
}
