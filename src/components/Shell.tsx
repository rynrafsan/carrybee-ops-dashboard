import { useEffect, useState, type ReactNode } from 'react'
import { useApp, isFiltered, rangeOf, type Route, type RangePreset } from '../state'
import { CITIES, STATUSES, STATUS_LABEL, ORDERS, MAX_PICKUP_TS } from '../lib/data'
import { fmtDay, fmtInt, fmtDate } from '../lib/format'
import { MultiSelect, Segmented, StatusDot } from './Controls'
import { BeeMark, IconHive, IconPin, IconScooter, IconClock, IconBox, IconDb, IconUsers, IconSun, IconMoon, IconSearch, IconReset, IconMenu, IconX } from './Icons'

export const NAV: { route: Route; label: string; icon: (p: any) => ReactNode; group: 'monitor' | 'report' }[] = [
  { route: 'overview', label: 'Overview', icon: IconHive, group: 'monitor' },
  { route: 'cities', label: 'Cities', icon: IconPin, group: 'monitor' },
  { route: 'riders', label: 'Delivery men', icon: IconScooter, group: 'monitor' },
  { route: 'sla', label: 'SLA & exceptions', icon: IconClock, group: 'monitor' },
  { route: 'orders', label: 'Order tracker', icon: IconBox, group: 'monitor' },
  { route: 'sql', label: 'SQL answers', icon: IconDb, group: 'report' },
  { route: 'team', label: 'Team & method', icon: IconUsers, group: 'report' },
]

export function Rail({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { route, go, theme, toggleTheme, setPaletteOpen } = useApp()
  const item = (n: (typeof NAV)[number]) => {
    const Icon = n.icon
    return (
      <li key={n.route}>
        <a href={`#${n.route}`} className={`nav-item ${route === n.route ? 'on' : ''}`} aria-current={route === n.route ? 'page' : undefined}
          onClick={(e) => { e.preventDefault(); go(n.route); onClose() }}>
          <Icon /> <span>{n.label}</span>
        </a>
      </li>
    )
  }
  return (
    <>
      <div className={`scrim ${open ? 'show' : ''}`} onClick={onClose} aria-hidden />
      <nav className={`rail ${open ? 'open' : ''}`} aria-label="Main">
        <div className="brand">
          <BeeMark size={30} />
          <div>
            <div className="brand-name">CarryBee</div>
            <div className="brand-sub">Operations control</div>
          </div>
          <button type="button" className="icon-btn rail-close" onClick={onClose} aria-label="Close menu"><IconX /></button>
        </div>
        <button type="button" className="search-btn" onClick={() => { setPaletteOpen(true); onClose() }}>
          <IconSearch width={16} height={16} />
          <span>Jump to…</span>
          <kbd>Ctrl K</kbd>
        </button>
        <p className="nav-group">Monitor</p>
        <ul>{NAV.filter((n) => n.group === 'monitor').map(item)}</ul>
        <p className="nav-group">Assignment</p>
        <ul>{NAV.filter((n) => n.group === 'report').map(item)}</ul>
        <div className="rail-foot">
          <button type="button" className="theme-btn" onClick={toggleTheme} aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}>
            {theme === 'light' ? <IconMoon width={16} height={16} /> : <IconSun width={16} height={16} />}
            {theme === 'light' ? 'Dark theme' : 'Light theme'}
          </button>
          <p className="data-note">Data: {fmtInt(ORDERS.length)} closed consignments, 1 Mar to {fmtDate(MAX_PICKUP_TS)} pickups</p>
        </div>
      </nav>
    </>
  )
}

const PRESETS: { value: RangePreset; label: string }[] = [
  { value: 'all', label: 'All dates' },
  { value: '7', label: 'Last 7 days' },
  { value: '14', label: 'Last 14 days' },
  { value: '30', label: 'Last 30 days' },
  { value: 'mar', label: 'March 2026' },
  { value: 'apr', label: 'April 2026' },
  { value: 'custom', label: 'Custom range' },
]

export function FilterBar() {
  const { filters: f, setFilters, resetFilters, filtered } = useApp()
  const [from, to] = rangeOf(f)
  return (
    <div className="filters" role="region" aria-label="Filters">
      <label className="ctl ctl-select">
        <span className="ctl-label">Pickup date</span>
        <select value={f.preset} onChange={(e) => setFilters({ ...f, preset: e.target.value as RangePreset, ...(e.target.value === 'custom' ? { from, to } : {}) })}>
          {PRESETS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
        </select>
      </label>
      {f.preset === 'custom' && (
        <div className="ctl date-pair">
          <input type="date" aria-label="From" min="2026-03-01" max={to} value={f.from} onChange={(e) => setFilters({ ...f, from: e.target.value })} />
          <span>to</span>
          <input type="date" aria-label="To" min={f.from} max="2026-04-17" value={f.to} onChange={(e) => setFilters({ ...f, to: e.target.value })} />
        </div>
      )}
      <MultiSelect label="Delivery city" options={CITIES} value={f.deliveryCities} onChange={(v) => setFilters({ ...f, deliveryCities: v })} />
      <MultiSelect label="Pickup city" options={CITIES} value={f.pickupCities} onChange={(v) => setFilters({ ...f, pickupCities: v })} />
      <div className="status-toggles" role="group" aria-label="Outcome">
        {STATUSES.map((s) => {
          const on = f.statuses.includes(s)
          return (
            <button type="button" key={s} aria-pressed={on} className={`chip ${on ? 'on' : ''}`}
              onClick={() => setFilters({ ...f, statuses: on ? f.statuses.filter((x) => x !== s) : [...f.statuses, s] })}>
              <StatusDot status={s} />{STATUS_LABEL[s]}
            </button>
          )
        })}
      </div>
      <Segmented label="Route type" value={f.route} onChange={(v) => setFilters({ ...f, route: v })}
        options={[{ value: 'all', label: 'All routes' }, { value: 'same', label: 'Same-city' }, { value: 'outside', label: 'Outside-city' }]} />
      <div className="filter-meta">
        <span className="count"><strong>{fmtInt(filtered.length)}</strong> of {fmtInt(ORDERS.length)} orders{f.preset !== 'all' ? `, picked up ${fmtDay(from)} to ${fmtDay(to)}` : ''}</span>
        {isFiltered(f) && <button type="button" className="btn ghost sm" onClick={resetFilters}><IconReset width={15} height={15} />Clear filters</button>}
      </div>
    </div>
  )
}

export function PageHead({ title, sub, actions }: { title: string; sub: ReactNode; actions?: ReactNode }) {
  return (
    <div className="page-head">
      <div>
        <h1>{title}</h1>
        <p>{sub}</p>
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </div>
  )
}

export function TopBarMobile({ onMenu }: { onMenu: () => void }) {
  const { setPaletteOpen } = useApp()
  return (
    <div className="mobile-top">
      <button type="button" className="icon-btn" onClick={onMenu} aria-label="Open menu"><IconMenu /></button>
      <div className="brand-inline"><BeeMark size={24} /> CarryBee</div>
      <button type="button" className="icon-btn" onClick={() => setPaletteOpen(true)} aria-label="Search"><IconSearch /></button>
    </div>
  )
}

export function useGlobalKeys() {
  const { setPaletteOpen, paletteOpen } = useApp()
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPaletteOpen(!paletteOpen) }
      else if (e.key === '/' && !(e.target as HTMLElement)?.closest('input,textarea,select')) { e.preventDefault(); setPaletteOpen(true) }
    }
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  }, [paletteOpen, setPaletteOpen])
}

export function useMenu() {
  const [open, setOpen] = useState(false)
  return { open, setOpen }
}
