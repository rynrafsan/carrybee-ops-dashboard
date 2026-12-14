import { useMemo, useState } from 'react'
import { useApp, applyFilters, rangeOf } from '../state'
import { ORDERS, STATUSES, STATUS_LABEL } from '../lib/data'
import { summarize, statusCounts, deliveryManRows, type Summary } from '../lib/metrics'
import { fmtInt, fmtPct, fmtHours, fmtDay, pp } from '../lib/format'
import { Panel, Segmented, OutcomeBar, Sparkline, Severity, Empty } from '../components/Controls'
import { HiveMap, HIVE_METRICS, type HiveMetric } from '../components/HiveMap'
import { Chart, baseOption, axisStyle } from '../components/Chart'
import { PageHead } from '../components/Shell'
import { cityStats, daysIn, dailySeries, weekly, rolling } from './common'
import { IconChevron } from '../components/Icons'
import type { Tokens } from '../lib/theme'

export function KpiStrip({ s, weeks, t }: { s: Summary; weeks: Summary[]; t: Tokens }) {
  const items = [
    { label: 'Total orders', value: fmtInt(s.n), note: `${fmtInt(s.sameN)} same-city, ${fmtInt(s.outN)} outside`, spark: weeks.map((w) => w.n), color: t.same },
    { label: 'Delivery success', value: fmtPct(s.success), note: `${fmtInt(s.delivered)} delivered`, spark: weeks.map((w) => w.success), color: t.status.Delivery },
    { label: 'Return rate', value: fmtPct(s.returnRate), note: `${fmtInt(s.returned)} returned`, spark: weeks.map((w) => w.returnRate), color: t.status.Return },
    { label: 'Lost', value: fmtInt(s.lost), note: `${fmtPct(s.lostRate)} of orders`, spark: weeks.map((w) => w.lost), color: t.status.Lost },
    { label: 'SLA breached', value: fmtInt(s.breached), note: `${fmtPct(s.breachRate)} of orders`, spark: weeks.map((w) => w.breachRate), color: t.status.Lost },
    { label: 'Avg aging', value: fmtHours(s.avgHours), note: 'Pickup to final status', spark: weeks.map((w) => w.avgHours), color: t.ink2 },
    { label: 'City changes', value: fmtInt(s.cityChanges), note: `${fmtInt(s.cityChangeReturns)} ended as returns`, spark: weeks.map((w) => w.cityChanges), color: t.outside },
  ]
  return (
    <div className="kpis" role="list">
      {items.map((k) => (
        <div className="kpi" role="listitem" key={k.label}>
          <span className="kpi-label">{k.label}</span>
          <span className="kpi-value">{k.value}</span>
          <span className="kpi-note">{k.note}</span>
          <Sparkline values={k.spark} color={k.color} height={20} fluid />
        </div>
      ))}
    </div>
  )
}

interface Alert { level: 'critical' | 'serious' | 'info'; text: string; detail: string; act?: () => void; actLabel?: string }

export function Overview() {
  const { filters, setFilters, filtered, t, go } = useApp()
  const [metric, setMetric] = useState<HiveMetric>('success')
  const [from, to] = rangeOf(filters)
  const s = useMemo(() => summarize(filtered), [filtered])
  const days = useMemo(() => daysIn(filtered, from, to), [filtered, from, to])
  const weeks = useMemo(() => weekly(filtered, days), [filtered, days])

  // The hive shows every city even when one is selected, so selection is a filter you can see.
  const hiveBase = useMemo(() => applyFilters(ORDERS, filters, { ignoreDelivery: true }), [filters])
  const hiveStats = useMemo(() => cityStats(hiveBase), [hiveBase])
  const hiveNet = useMemo(() => summarize(hiveBase), [hiveBase])

  const toggleCity = (c: string) => setFilters((f) => ({
    ...f, deliveryCities: f.deliveryCities.includes(c) ? f.deliveryCities.filter((x) => x !== c) : [...f.deliveryCities, c],
  }))

  const alerts = useMemo<Alert[]>(() => {
    const out: Alert[] = []
    for (const [city, cs] of hiveStats) {
      if (cs.n < 15) continue
      const db = cs.breachRate - hiveNet.breachRate
      const ds = cs.success - hiveNet.success
      if (db >= 0.08) out.push({ level: db >= 0.15 ? 'critical' : 'serious', text: `${city}: SLA breach ${fmtPct(cs.breachRate, 0)}`, detail: `${pp(db)} vs network, ${fmtInt(cs.breached)} of ${fmtInt(cs.n)} orders late`, act: () => { setFilters((f) => ({ ...f, deliveryCities: [city] })); go('sla') }, actLabel: 'Open SLA view' })
      if (ds <= -0.08) out.push({ level: ds <= -0.15 ? 'critical' : 'serious', text: `${city}: success ${fmtPct(cs.success, 0)}`, detail: `${pp(ds)} vs network, ${fmtInt(cs.returned)} returns and ${fmtInt(cs.lost)} lost`, act: () => { setFilters((f) => ({ ...f, deliveryCities: [city] })); go('cities') }, actLabel: 'Open city view' })
    }
    const watch = deliveryManRows(filtered).filter((r) => r.watch)
    if (watch.length) out.push({ level: 'serious', text: `${watch.length} delivery men on the watchlist`, detail: 'Tenure over 30 days and return ratio above 20%', act: () => go('riders'), actLabel: 'Review delivery men' })
    if (s.cityChanges) out.push({ level: 'info', text: `${fmtInt(s.cityChanges)} orders changed delivery city`, detail: `${fmtInt(s.cityChangeReturns)} of them ended as returns (${fmtPct(s.cityChanges ? s.cityChangeReturns / s.cityChanges : 0, 0)})`, act: () => go('sla'), actLabel: 'See city changes' })
    if (s.unreachableHolds) out.push({ level: 'info', text: `${fmtInt(s.unreachableHolds)} holds for unreachable customers`, detail: 'The most common reason an order goes on hold' })
    const rank = { critical: 0, serious: 1, info: 2 }
    return out.sort((a, b) => rank[a.level] - rank[b.level]).slice(0, 6)
  }, [hiveStats, hiveNet, filtered, s, setFilters, go])

  const daily = useMemo(() => dailySeries(filtered, days), [filtered, days])

  const trendOption = useMemo(() => ({
    ...baseOption(t),
    grid: { left: 36, right: 12, top: 36, bottom: 28 },
    legend: { top: 0, left: 0, icon: 'roundRect', itemWidth: 12, itemHeight: 12, textStyle: { color: t.ink2, fontFamily: 'inherit' }, data: STATUSES.map((x) => STATUS_LABEL[x]) },
    tooltip: { ...baseOption(t).tooltip, trigger: 'axis', axisPointer: { type: 'shadow', shadowStyle: { color: t.line, opacity: 0.5 } } },
    xAxis: { type: 'category', data: days.map(fmtDay), ...axisStyle(t), splitLine: { show: false }, axisLabel: { ...axisStyle(t).axisLabel, hideOverlap: true } },
    yAxis: { type: 'value', ...axisStyle(t), axisLine: { show: false }, minInterval: 1 },
    series: STATUSES.map((st, i) => ({
      name: STATUS_LABEL[st], type: 'bar', stack: 'o', barMaxWidth: 22,
      data: daily.map((d) => (st === 'Delivery' ? d.delivered : st === 'Return' ? d.returned : d.lost)),
      itemStyle: { color: t.status[st], borderColor: t.surface, borderWidth: 1, borderRadius: i === 2 ? [3, 3, 0, 0] : 0 },
      emphasis: { focus: 'series' },
    })),
  }), [t, days, daily])

  const breachOption = useMemo(() => {
    const vals = daily.map((d) => (d.n ? d.breachRate : null))
    const roll = rolling(vals, daily.map((d) => d.n))
    return {
      ...baseOption(t),
      grid: { left: 40, right: 16, top: 16, bottom: 28 },
      tooltip: { ...baseOption(t).tooltip, trigger: 'axis', valueFormatter: (v: number) => (v == null ? '–' : fmtPct(v)) },
      xAxis: { type: 'category', data: days.map(fmtDay), ...axisStyle(t), splitLine: { show: false }, axisLabel: { ...axisStyle(t).axisLabel, hideOverlap: true } },
      yAxis: { type: 'value', max: 1, ...axisStyle(t), axisLine: { show: false }, axisLabel: { ...axisStyle(t).axisLabel, formatter: (v: number) => `${v * 100}%` } },
      series: [
        { name: 'Daily breach rate', type: 'scatter', symbolSize: 6, data: vals, itemStyle: { color: t.ink3, opacity: 0.55 } },
        { name: '7-day rolling', type: 'line', data: roll, showSymbol: false, smooth: 0.25, lineStyle: { width: 2, color: t.status.Lost }, itemStyle: { color: t.status.Lost },
          markLine: { silent: true, symbol: 'none', lineStyle: { color: t.axis, type: 'solid', width: 1 }, label: { show: false }, data: [{ yAxis: s.breachRate }] } },
      ],
    }
  }, [t, days, daily, s.breachRate])

  const topMen = useMemo(() => deliveryManRows(filtered).filter((r) => r.total > 0).sort((a, b) => b.delivered - a.delivered || b.success - a.success).slice(0, 5), [filtered])
  const { openDrawer } = useApp()

  return (
    <>
      <PageHead title="Overview" sub={`City-level health of ${fmtInt(s.n)} closed consignments, picked up ${fmtDay(from)} to ${fmtDay(to)} 2026.`} />
      <KpiStrip s={s} weeks={weeks} t={t} />

      <div className="grid g-hive">
        <Panel title="City hive" sub="Each cell is a delivery city, coloured against the network average. Select cells to filter every view."
          actions={<Segmented label="Hive metric" value={metric} onChange={setMetric} options={HIVE_METRICS} />} className="hive-panel">
          <HiveMap stats={hiveStats} network={hiveNet} metric={metric} selected={filters.deliveryCities} onToggle={toggleCity} t={t} />
        </Panel>
        <div className="stack">
          <Panel title="Outcome mix" sub="Final status of every order in the current slice">
            {s.n ? <OutcomeBar counts={statusCounts(filtered)} total={s.n} tall /> : <Empty>No orders in this slice.</Empty>}
          </Panel>
          <Panel title="Needs attention" sub="Cities 8+ points off the network, with at least 15 orders">
            {alerts.length === 0 ? <Empty>Nothing stands out in this slice.</Empty> : (
              <ul className="alerts">
                {alerts.map((a, i) => (
                  <li key={i}>
                    {a.act ? (
                      <button type="button" className="alert-row" onClick={a.act} title={a.actLabel} aria-label={`${a.text}. ${a.detail}. ${a.actLabel}`}>
                        <Severity level={a.level} />
                        <span className="alert-body"><strong>{a.text}</strong><span>{a.detail}</span></span>
                        <IconChevron width={16} height={16} />
                      </button>
                    ) : (
                      <div className="alert-row">
                        <Severity level={a.level} />
                        <span className="alert-body"><strong>{a.text}</strong><span>{a.detail}</span></span>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>

      <Panel title="Daily orders by outcome" sub="Orders grouped by pickup day">
        <Chart option={trendOption} height={260} label="Stacked bar chart of daily orders by final outcome" />
      </Panel>

      <div className="grid g-2">
        <Panel title="SLA breach rate over time" sub={`Dots are single days; the red line is the 7-day rolling rate. The grey rule is the period average, ${fmtPct(s.breachRate, 0)}.`}>
          <Chart option={breachOption} height={240} label="Line chart of SLA breach rate by pickup day" />
        </Panel>
        <Panel title="Top delivery men" sub="Most delivered orders in this slice" actions={<button type="button" className="btn ghost sm" onClick={() => go('riders')}>All delivery men</button>}>
          <ol className="leader">
            {topMen.map((r, i) => (
              <li key={r.id}>
                <span className="leader-rank">{i + 1}</span>
                <span className="leader-who">
                  <button type="button" className="link leader-name" onClick={() => openDrawer({ kind: 'rider', id: r.id })}>{r.name}</button>
                  <span className="leader-area">{r.area}, {r.total} orders</span>
                </span>
                <span className="leader-num"><strong>{r.delivered}</strong> delivered</span>
                <span className="leader-pct">{fmtPct(r.success, 0)} <span className="muted small">success</span></span>
              </li>
            ))}
          </ol>
        </Panel>
      </div>
    </>
  )
}
