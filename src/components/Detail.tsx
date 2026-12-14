import { useEffect, useMemo, useRef } from 'react'
import { useApp } from '../state'
import { ORDER_BY_ID, LOGS, DM_BY_ID, CUSTOMER_BY_ID, ORDERS, type Order } from '../lib/data'
import { summarize, statusCounts } from '../lib/metrics'
import { fmtDateTime, fmtHours, fmtPct, fmtInt, fmtDuration, fmtDate } from '../lib/format'
import { StatusTag, SlaTag, OutcomeBar, StatusDot } from './Controls'
import { IconX, IconSwap, IconAlert } from './Icons'

export function OrderDetail({ id, compact = false }: { id: number; compact?: boolean }) {
  const { t, openDrawer } = useApp()
  const o = ORDER_BY_ID.get(id)
  if (!o) return <p className="muted">Order {id} is not in this dataset.</p>
  const logs = LOGS.get(id) ?? []
  const dm = DM_BY_ID.get(o.dmId)
  const cu = CUSTOMER_BY_ID.get(o.customerId)
  const ratio = o.hours / o.slaHours
  return (
    <div className="order-detail">
      <div className="od-head">
        <div>
          <p className="od-id">Order {o.id}</p>
          <p className="od-route">{o.pickup} <span aria-hidden>to</span> {o.delivery}{o.sameCity ? ' (same city)' : ''}</p>
        </div>
        <div className="od-tags"><StatusTag status={o.status} /><SlaTag breached={o.breached} /></div>
      </div>

      <div className="sla-meter" aria-label={`Aging ${o.hours.toFixed(1)} hours against a ${o.slaHours} hour SLA`}>
        <div className="sla-track">
          <div className="sla-fill" style={{ width: `${Math.min(1, ratio / 2) * 100}%`, background: o.breached ? t.status.Lost : t.status.Delivery }} />
          <i className="sla-mark" style={{ left: '50%' }} />
        </div>
        <div className="sla-cap">
          <span>Pickup to final status: <strong>{fmtHours(o.hours)}</strong></span>
          <span>SLA {o.slaHours} h{o.breached ? `, over by ${fmtHours(o.hours - o.slaHours)}` : `, ${fmtHours(o.slaHours - o.hours)} to spare`}</span>
        </div>
      </div>

      <dl className="facts">
        <dt>Delivery man</dt>
        <dd>{dm ? <button type="button" className="link" onClick={() => openDrawer({ kind: 'rider', id: dm.id })}>{dm.name} ({dm.id})</button> : o.dmId}</dd>
        <dt>Customer</dt><dd>{cu ? `${cu.name} (${cu.id}), registered in ${cu.city}` : o.customerId}</dd>
        <dt>Picked up</dt><dd>{fmtDateTime(o.pickupTs)}</dd>
        <dt>Closed</dt><dd>{fmtDateTime(o.closeTs)}</dd>
      </dl>

      {o.cityChange && (
        <div className="callout">
          <IconSwap width={18} height={18} />
          <div>
            <strong>City change: {o.cityChange.from} to {o.cityChange.to}</strong>
            <span>Reason: {o.cityChange.reason}. Logged {fmtDateTime(o.cityChange.ts)}.</span>
          </div>
        </div>
      )}

      <h3 className="sub-h">Status history</h3>
      <ol className="timeline">
        {logs.map((e, i) => {
          const prev = i > 0 ? logs[i - 1].ts : null
          const isHold = e.status === 'Hold'
          const final = i === logs.length - 1
          const color = final ? t.status[o.status] : isHold ? t.status.Return : t.ink3
          return (
            <li key={i} className={`tl ${isHold ? 'hold' : ''} ${final ? 'final' : ''}`}>
              <span className="tl-dot" style={{ background: final || isHold ? color : t.surface, borderColor: color }} aria-hidden />
              <div className="tl-body">
                <div className="tl-top">
                  <strong>{e.status}</strong>
                  <span className="tl-city">{e.city}</span>
                  <time>{fmtDateTime(e.ts)}</time>
                </div>
                {!compact && <p className="tl-desc">{e.desc}</p>}
                {prev !== null && <span className="tl-gap">{fmtDuration(e.ts - prev)} after previous step</span>}
              </div>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

function RiderDetail({ id }: { id: number }) {
  const { t, openDrawer } = useApp()
  const dm = DM_BY_ID.get(id)
  const orders = useMemo(() => ORDERS.filter((o) => o.dmId === id).sort((a, b) => b.pickupTs - a.pickupTs), [id])
  if (!dm) return null
  const s = summarize(orders)
  const watch = dm.tenureDays > 30 && s.returnRate > 0.2
  return (
    <div className="rider-detail">
      <div className="od-head">
        <div>
          <p className="od-id">{dm.name} <span className="muted">#{dm.id}</span></p>
          <p className="od-route">Works in {dm.area}. Joined {fmtDate(dm.joinTs)}, {dm.tenureDays} days of tenure.</p>
        </div>
        {watch && <span className="slatag bad"><IconAlert width={13} height={13} />On watchlist</span>}
      </div>
      <div className="mini-stats">
        <div><span>Orders</span><strong>{fmtInt(s.n)}</strong></div>
        <div><span>Success</span><strong>{fmtPct(s.success)}</strong></div>
        <div><span>Return ratio</span><strong>{fmtPct(s.returnRate)}</strong></div>
        <div><span>SLA breach</span><strong>{fmtPct(s.breachRate)}</strong></div>
        <div><span>Avg aging</span><strong>{fmtHours(s.avgHours)}</strong></div>
      </div>
      <OutcomeBar counts={statusCounts(orders)} total={s.n} />
      <h3 className="sub-h">Orders ({orders.length})</h3>
      <ul className="order-list">
        {orders.map((o: Order) => (
          <li key={o.id}>
            <button type="button" onClick={() => openDrawer({ kind: 'order', id: o.id })}>
              <StatusDot status={o.status} />
              <span className="ol-id">{o.id}</span>
              <span className="ol-route">{o.pickup} to {o.delivery}</span>
              <span className={`ol-h ${o.breached ? 'bad' : ''}`}>{fmtHours(o.hours, 0)}</span>
            </button>
          </li>
        ))}
      </ul>
      <p className="muted small">Watchlist rule: tenure over 30 days and return ratio above 20%, same as SQL Q5.</p>
    </div>
  )
}

export function Drawer() {
  const { drawer, openDrawer } = useApp()
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!drawer) return
    const on = (e: KeyboardEvent) => { if (e.key === 'Escape') openDrawer(null) }
    window.addEventListener('keydown', on)
    ref.current?.focus()
    return () => window.removeEventListener('keydown', on)
  }, [drawer, openDrawer])
  if (!drawer) return null
  return (
    <>
      <div className="scrim show" onClick={() => openDrawer(null)} aria-hidden />
      <aside className="drawer" role="dialog" aria-modal="true" aria-label={drawer.kind === 'order' ? `Order ${drawer.id}` : 'Delivery man profile'} ref={ref} tabIndex={-1}>
        <div className="drawer-bar">
          <span>{drawer.kind === 'order' ? 'Order details' : 'Delivery man profile'}</span>
          <button type="button" className="icon-btn" onClick={() => openDrawer(null)} aria-label="Close"><IconX /></button>
        </div>
        <div className="drawer-body">
          {drawer.kind === 'order' ? <OrderDetail id={drawer.id} /> : <RiderDetail id={drawer.id} />}
        </div>
      </aside>
    </>
  )
}
