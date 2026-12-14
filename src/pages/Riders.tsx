import { useMemo, useState } from 'react'
import { useApp } from '../state'
import { CITIES } from '../lib/data'
import { deliveryManRows, topPerCity, summarize, type DmRow } from '../lib/metrics'
import { fmtInt, fmtPct, fmtHours, fmtDate, downloadCsv } from '../lib/format'
import { Panel, Empty } from '../components/Controls'
import { DataTable, Meter, type Col } from '../components/DataTable'
import { Chart, baseOption, axisStyle } from '../components/Chart'
import { PageHead } from '../components/Shell'
import { IconDownload, IconSearch, IconAlert } from '../components/Icons'

export function Riders() {
  const { filtered, t, openDrawer } = useApp()
  const [q, setQ] = useState('')
  const rows = useMemo(() => deliveryManRows(filtered), [filtered])
  const active = rows.filter((r) => r.total > 0)
  const watch = active.filter((r) => r.watch).sort((a, b) => b.returnRate - a.returnRate || b.total - a.total)
  const net = useMemo(() => summarize(filtered), [filtered])
  const top = useMemo(() => topPerCity(rows), [rows])
  const median = useMemo(() => {
    const v = active.map((r) => r.success).sort((a, b) => a - b)
    return v.length ? (v.length % 2 ? v[(v.length - 1) / 2] : (v[v.length / 2 - 1] + v[v.length / 2]) / 2) : 0
  }, [active])

  const scatter = useMemo(() => {
    const mk = (list: DmRow[]) => list.map((r) => ({ value: [r.total, r.success], id: r.id, name: r.name, area: r.area, r }))
    const avgN = active.length ? active.reduce((a, r) => a + r.total, 0) / active.length : 0
    return {
      ...baseOption(t),
      grid: { left: 48, right: 24, top: 44, bottom: 40 },
      legend: { top: 0, left: 0, icon: 'circle', itemWidth: 10, itemHeight: 10, textStyle: { color: t.ink2 } },
      tooltip: { ...baseOption(t).tooltip, trigger: 'item', formatter: (p: any) => {
        const r: DmRow = p.data.r
        return `<b>${r.name}</b> (${r.id}), ${r.area}<br/>${r.total} orders, ${r.delivered} delivered<br/>Success ${fmtPct(r.success)}, returns ${fmtPct(r.returnRate)}<br/>Tenure ${r.tenureDays} days`
      } },
      xAxis: { type: 'value', name: 'Orders assigned', nameLocation: 'middle', nameGap: 26, ...axisStyle(t) },
      yAxis: { type: 'value', min: 0, max: 1, ...axisStyle(t), axisLine: { show: false }, axisLabel: { ...axisStyle(t).axisLabel, formatter: (v: number) => `${Math.round(v * 100)}%` } },
      series: [
        { name: 'Delivery man', type: 'scatter', symbolSize: 10, data: mk(active.filter((r) => !r.watch)), itemStyle: { color: t.same, borderColor: t.surface, borderWidth: 2 },
          markLine: { silent: true, symbol: 'none', lineStyle: { color: t.axis, type: 'solid', width: 1 }, label: { color: t.ink3, fontFamily: 'inherit', fontSize: 10 },
            data: [{ yAxis: net.success, label: { formatter: `Network ${fmtPct(net.success, 0)}`, position: 'insideEndTop' } }, { xAxis: avgN, label: { formatter: `Avg ${avgN.toFixed(0)} orders`, position: 'end', distance: 4 } }] } },
        { name: 'On watchlist', type: 'scatter', symbol: 'diamond', symbolSize: 12, data: mk(watch), itemStyle: { color: t.status.Lost, borderColor: t.surface, borderWidth: 2 } },
      ],
    }
  }, [active, watch, t, net.success])

  const cols: Col<DmRow>[] = [
    { key: 'name', label: 'Delivery man', render: (r) => <button type="button" className="link" onClick={(e) => { e.stopPropagation(); openDrawer({ kind: 'rider', id: r.id }) }}>{r.name} <span className="muted">#{r.id}</span></button>, sort: (r) => r.name },
    { key: 'area', label: 'Working area', render: (r) => r.area, sort: (r) => r.area },
    { key: 'ten', label: 'Tenure', align: 'right', render: (r) => `${r.tenureDays} d`, sort: (r) => r.tenureDays, hideSm: true },
    { key: 'tot', label: 'Orders', align: 'right', render: (r) => r.total, sort: (r) => r.total },
    { key: 'del', label: 'Delivered', align: 'right', render: (r) => r.delivered, sort: (r) => r.delivered },
    { key: 'succ', label: 'Success', render: (r) => <span className="cell-meter"><Meter value={r.success} color={t.status.Delivery} /><span className="num">{r.total ? fmtPct(r.success) : '–'}</span></span>, sort: (r) => r.success, width: '160px' },
    { key: 'ret', label: 'Return ratio', align: 'right', render: (r) => <span className={r.returnRate > 0.2 ? 'neg' : ''}>{r.total ? fmtPct(r.returnRate) : '–'}</span>, sort: (r) => r.returnRate },
    { key: 'sla', label: 'SLA breach', align: 'right', render: (r) => (r.total ? fmtPct(r.breachRate) : '–'), sort: (r) => r.breachRate, hideSm: true },
    { key: 'age', label: 'Avg aging', align: 'right', render: (r) => (r.total ? fmtHours(r.avgHours) : '–'), sort: (r) => r.avgHours, hideSm: true },
    { key: 'flag', label: 'Status', render: (r) => r.watch ? <span className="slatag bad"><IconAlert width={13} height={13} />Watchlist</span> : r.total === 0 ? <span className="muted">No orders</span> : <span className="muted">OK</span>, sort: (r) => (r.watch ? 1 : 0) },
  ]

  const term = q.trim().toLowerCase()
  const shown = term ? rows.filter((r) => `${r.name} ${r.id} ${r.area}`.toLowerCase().includes(term)) : rows

  const exportCsv = () => downloadCsv('carrybee-delivery-men.csv',
    ['delivery_man_id', 'name', 'working_area', 'joining_date', 'tenure_days', 'total_orders', 'delivered', 'returned', 'lost', 'success_rate', 'return_ratio', 'sla_breach_rate', 'avg_aging_hours', 'watchlist'],
    rows.map((r) => [r.id, r.name, r.area, fmtDate(r.joinTs), r.tenureDays, r.total, r.delivered, r.returned, r.lost, r.success.toFixed(4), r.returnRate.toFixed(4), r.breachRate.toFixed(4), r.avgHours.toFixed(2), r.watch ? 'yes' : 'no']))

  return (
    <>
      <PageHead title="Delivery men" sub="Who is carrying the load, who converts it into deliveries, and who needs a check-in."
        actions={<button type="button" className="btn" onClick={exportCsv}><IconDownload width={16} height={16} />Export CSV</button>} />
      <div className="tiles">
        <div className="tile"><span>Active in this slice</span><strong>{active.length}</strong><em>of 48 delivery men, 4 per city</em></div>
        <div className="tile"><span>Median success rate</span><strong>{fmtPct(median)}</strong><em>Network {fmtPct(net.success)}</em></div>
        <div className="tile"><span>Orders per delivery man</span><strong>{active.length ? (filtered.length / active.length).toFixed(1) : '–'}</strong><em>Average in this slice</em></div>
        <div className="tile warn"><span>On watchlist</span><strong>{watch.length}</strong><em>Tenure over 30 days, return ratio over 20%</em></div>
      </div>

      <div className="grid g-2">
        <Panel title="Workload vs success" sub="Each dot is one delivery man. Diamonds are on the watchlist; select one to open the profile.">
          <Chart option={scatter} height={470} label="Scatter plot of orders assigned against success rate per delivery man"
            onClick={(p) => p?.data?.id && openDrawer({ kind: 'rider', id: p.data.id })} />
        </Panel>
        <Panel title="Top 3 per delivery city" sub="Ranked by delivered orders; ties go to the higher success rate (SQL Q4)">
          <div className="podiums">
            {CITIES.map((c) => {
              const list = top.get(c) ?? []
              return (
                <div className="podium" key={c}>
                  <h3>{c}</h3>
                  {list.length === 0 ? <p className="muted small">No orders</p> : (
                    <ol>
                      {list.map((r) => (
                        <li key={r.id}>
                          <button type="button" className="link" onClick={() => openDrawer({ kind: 'rider', id: r.id })}>{r.name}</button>
                          <span><strong>{r.delivered}</strong> <em>{fmtPct(r.success, 0)}</em></span>
                        </li>
                      ))}
                    </ol>
                  )}
                </div>
              )
            })}
          </div>
        </Panel>
      </div>

      <Panel title="Watchlist" sub="Tenure over 30 days (to 21 Apr 2026) and return ratio above 20% of assigned orders (SQL Q5)">
        {watch.length === 0 ? <Empty>No delivery man meets both conditions in this slice.</Empty> : (
          <DataTable rows={watch} cols={cols.filter((c) => ['name', 'area', 'ten', 'tot', 'ret', 'succ'].includes(c.key)).concat([{ key: 'retn', label: 'Returned', align: 'right', render: (r) => r.returned, sort: (r) => r.returned }])}
            rowKey={(r) => r.id} initialSort="ret" caption="Watchlist" pageSize={10} onRowClick={(r) => openDrawer({ kind: 'rider', id: r.id })} dense />
        )}
      </Panel>

      <Panel title="All delivery men" sub={`${shown.length} shown`} actions={
        <label className="search">
          <IconSearch width={16} height={16} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, ID or area" aria-label="Search delivery men" />
        </label>}>
        <DataTable rows={shown} cols={cols} rowKey={(r) => r.id} initialSort="del" caption="All delivery men" pageSize={16} onRowClick={(r) => openDrawer({ kind: 'rider', id: r.id })} />
      </Panel>
    </>
  )
}
