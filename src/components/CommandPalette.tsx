import { useEffect, useMemo, useRef, useState } from 'react'
import { useApp, DEFAULT_FILTERS } from '../state'
import { CITIES, DELIVERY_MEN, ORDER_BY_ID } from '../lib/data'
import { NAV } from './Shell'
import { IconSearch, IconPin, IconScooter, IconBox } from './Icons'

interface Item { id: string; label: string; hint: string; kind: 'page' | 'city' | 'rider' | 'order'; run: () => void }

export function CommandPalette() {
  const { paletteOpen, setPaletteOpen, go, setFilters, openDrawer, setSelectedOrder } = useApp()
  const [q, setQ] = useState('')
  const [idx, setIdx] = useState(0)
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => { if (paletteOpen) { setQ(''); setIdx(0); setTimeout(() => input.current?.focus(), 10) } }, [paletteOpen])

  const items = useMemo<Item[]>(() => {
    const close = () => setPaletteOpen(false)
    const all: Item[] = [
      ...NAV.map((n) => ({ id: `p-${n.route}`, label: n.label, hint: 'Page', kind: 'page' as const, run: () => { go(n.route); close() } })),
      ...CITIES.map((c) => ({ id: `c-${c}`, label: c, hint: 'Filter to this delivery city', kind: 'city' as const,
        run: () => { setFilters({ ...DEFAULT_FILTERS, deliveryCities: [c] }); go('cities'); close() } })),
      ...DELIVERY_MEN.map((d) => ({ id: `r-${d.id}`, label: `${d.name} (${d.id})`, hint: `Delivery man, ${d.area}`, kind: 'rider' as const,
        run: () => { openDrawer({ kind: 'rider', id: d.id }); close() } })),
    ]
    const term = q.trim().toLowerCase()
    if (/^\d{3,7}$/.test(term)) {
      const matches = [...ORDER_BY_ID.keys()].filter((k) => String(k).includes(term)).slice(0, 6)
      const orders = matches.map((k) => ({ id: `o-${k}`, label: `Order ${k}`, hint: 'Open in order tracker', kind: 'order' as const,
        run: () => { setSelectedOrder(k); go('orders'); close() } }))
      return [...orders, ...all.filter((i) => i.label.toLowerCase().includes(term))].slice(0, 9)
    }
    if (!term) return all.filter((i) => i.kind === 'page')
    return all.filter((i) => i.label.toLowerCase().includes(term) || i.hint.toLowerCase().includes(term)).slice(0, 9)
  }, [q, go, setFilters, openDrawer, setPaletteOpen, setSelectedOrder])

  if (!paletteOpen) return null
  const Icon = (k: Item['kind']) => k === 'city' ? <IconPin width={16} height={16} /> : k === 'rider' ? <IconScooter width={16} height={16} /> : k === 'order' ? <IconBox width={16} height={16} /> : <IconSearch width={16} height={16} />

  return (
    <div className="palette-wrap" role="dialog" aria-modal="true" aria-label="Jump to" onMouseDown={(e) => { if (e.target === e.currentTarget) setPaletteOpen(false) }}>
      <div className="palette">
        <div className="palette-input">
          <IconSearch width={18} height={18} />
          <input ref={input} value={q} placeholder="Search pages, cities, delivery men or an order ID" aria-label="Search"
            onChange={(e) => { setQ(e.target.value); setIdx(0) }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') { e.preventDefault(); setIdx((i) => Math.min(items.length - 1, i + 1)) }
              else if (e.key === 'ArrowUp') { e.preventDefault(); setIdx((i) => Math.max(0, i - 1)) }
              else if (e.key === 'Enter') { items[idx]?.run() }
              else if (e.key === 'Escape') setPaletteOpen(false)
            }} />
        </div>
        <ul className="palette-list" role="listbox">
          {items.map((it, i) => (
            <li key={it.id} role="option" aria-selected={i === idx}>
              <button type="button" className={i === idx ? 'on' : ''} onMouseEnter={() => setIdx(i)} onClick={it.run}>
                {Icon(it.kind)}<span className="pl-label">{it.label}</span><span className="pl-hint">{it.hint}</span>
              </button>
            </li>
          ))}
          {items.length === 0 && <li className="pl-empty">Nothing matches “{q}”. Try a city name, a delivery man like lyab, or an order ID like 4000021.</li>}
        </ul>
        <div className="palette-foot"><kbd>↑</kbd><kbd>↓</kbd> to move, <kbd>Enter</kbd> to open, <kbd>Esc</kbd> to close</div>
      </div>
    </div>
  )
}
