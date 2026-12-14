import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { IconCheck, IconChevron, IconAlert, IconWarn } from './Icons'
import { STATUS_LABEL, STATUSES, type Status } from '../lib/data'
import { useApp } from '../state'
import { fmtInt, fmtPct } from '../lib/format'

export function Panel({ title, sub, actions, children, className = '', id }: { title?: ReactNode; sub?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string; id?: string }) {
  return (
    <section className={`panel ${className}`} id={id} aria-label={typeof title === 'string' ? title : undefined}>
      {(title || actions) && (
        <header className="panel-head">
          <div>
            {title && <h2 className="panel-title">{title}</h2>}
            {sub && <p className="panel-sub">{sub}</p>}
          </div>
          {actions && <div className="panel-actions">{actions}</div>}
        </header>
      )}
      {children}
    </section>
  )
}

export function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="seg" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={value === o.value} className={value === o.value ? 'on' : ''} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function MultiSelect({ label, options, value, onChange }: { label: string; options: string[]; value: string[]; onChange: (v: string[]) => void }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const id = useId()
  useEffect(() => {
    if (!open) return
    const onDoc = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false) }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', onDoc)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('mousedown', onDoc); document.removeEventListener('keydown', onKey) }
  }, [open])
  const summary = value.length === 0 ? 'All' : value.length === 1 ? value[0] : `${value.length} cities`
  return (
    <div className="ms" ref={ref}>
      <button type="button" className={`ctl ${value.length ? 'active' : ''}`} aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)}>
        <span className="ctl-label">{label}</span>
        <span className="ctl-value">{summary}</span>
        <IconChevron width={14} height={14} style={{ transform: 'rotate(90deg)' }} />
      </button>
      {open && (
        <div className="pop" id={id} role="listbox" aria-multiselectable>
          <div className="pop-head">
            <span>{label}</span>
            <button type="button" className="link" onClick={() => onChange([])} disabled={!value.length}>Clear</button>
          </div>
          <div className="pop-list">
            {options.map((o) => {
              const on = value.includes(o)
              return (
                <button type="button" role="option" aria-selected={on} key={o} className={`pop-item ${on ? 'on' : ''}`}
                  onClick={() => onChange(on ? value.filter((v) => v !== o) : [...value, o])}>
                  <span className="box">{on && <IconCheck width={13} height={13} strokeWidth={2.6} />}</span>
                  {o}
                </button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

export function StatusDot({ status }: { status: Status }) {
  const { t } = useApp()
  return <span className="sdot" style={{ background: t.status[status] }} aria-hidden />
}

export function StatusTag({ status }: { status: Status }) {
  return <span className={`stag s-${status}`}><StatusDot status={status} />{STATUS_LABEL[status]}</span>
}

export function SlaTag({ breached }: { breached: boolean }) {
  return breached
    ? <span className="slatag bad"><IconAlert width={13} height={13} />Breached</span>
    : <span className="slatag ok"><IconCheck width={13} height={13} />Within SLA</span>
}

/** Part-to-whole as one segmented bar with direct labels (3 outcomes, so no donut). */
export function OutcomeBar({ counts, total, tall = false }: { counts: Record<Status, number>; total: number; tall?: boolean }) {
  const { t } = useApp()
  return (
    <div className={`outcome ${tall ? 'tall' : ''}`}>
      <div className="outcome-bar" role="img" aria-label={STATUSES.map((s) => `${STATUS_LABEL[s]} ${counts[s]}`).join(', ')}>
        {STATUSES.map((s) => counts[s] > 0 && (
          <div key={s} className="outcome-seg" style={{ flexGrow: counts[s], background: t.status[s] }} title={`${STATUS_LABEL[s]}: ${counts[s]}`} />
        ))}
      </div>
      <div className="outcome-legend">
        {STATUSES.map((s) => (
          <div key={s} className="ol-item">
            <span className="ol-key"><StatusDot status={s} />{STATUS_LABEL[s]}</span>
            <span className="ol-val">{fmtInt(counts[s])}</span>
            <span className="ol-pct">{total ? fmtPct(counts[s] / total) : '–'}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

export function Sparkline({ values, color, height = 26, width = 96, fluid = false }: { values: number[]; color: string; height?: number; width?: number; fluid?: boolean }) {
  if (values.length < 2) return null
  if (fluid) {
    const max = Math.max(...values), min = Math.min(...values)
    const span = max - min || 1
    const d = values.map((v, i) => `${i ? 'L' : 'M'}${((i / (values.length - 1)) * 100).toFixed(2)},${(height - 2 - ((v - min) / span) * (height - 4)).toFixed(2)}`).join(' ')
    return (
      <svg viewBox={`0 0 100 ${height}`} preserveAspectRatio="none" className="spark fluid" style={{ height }} aria-hidden>
        <path d={d} fill="none" stroke={color} strokeWidth={1.75} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      </svg>
    )
  }
  const max = Math.max(...values), min = Math.min(...values)
  const span = max - min || 1
  const pts = values.map((v, i) => [(i / (values.length - 1)) * (width - 4) + 2, height - 3 - ((v - min) / span) * (height - 6)])
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ')
  const last = pts[pts.length - 1]
  return (
    <svg width={width} height={height} className="spark" aria-hidden>
      <path d={d} fill="none" stroke={color} strokeWidth={1.75} strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={last[0]} cy={last[1]} r={2.6} fill={color} />
    </svg>
  )
}

export function Severity({ level }: { level: 'critical' | 'serious' | 'info' }) {
  return (
    <span className={`sev sev-${level}`}>
      {level === 'info' ? <IconWarn width={15} height={15} /> : <IconAlert width={15} height={15} />}
      <span>{level === 'critical' ? 'Critical' : level === 'serious' ? 'Watch' : 'Note'}</span>
    </span>
  )
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>
}
