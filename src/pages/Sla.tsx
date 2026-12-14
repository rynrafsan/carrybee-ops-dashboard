import { useMemo, useState } from 'react'
import { useApp } from '../state'
import { LOGS, STATUSES, STATUS_LABEL, type Order } from '../lib/data'
import { summarize, groupBy } from '../lib/metrics'
import { fmtInt, fmtPct, fmtHours, downloadCsv } from '../lib/format'
import { Panel, Segmented, StatusTag, SlaTag, Empty } from '../components/Controls'
import { DataTable, type Col } from '../components/DataTable'
import { Chart, baseOption, axisStyle } from '../components/Chart'
import { PageHead } from '../components/Shell'
import { IconDownload } from '../components/Icons'
import type { Tokens } from '../lib/theme'

const BIN = 6
const MAXH = 102

function histogram(orders: Order[], sla: number, t: Tokens, title: string) {
  const bins = Array.from({ length: MAXH / BIN }, (_, i) => i * BIN)
  const counts = bins.map((b) => orders.filter((o) => o.hours >= b && o.hours < b + BIN).length)
  return {
    ...baseOption(t),
    title: { text: title, left: 0, top: 0, textStyle: { fontSize: 13, fontWeight: 600, color: t.ink, fontFamily: 'inherit' } },
    grid: { left: 36, right: 12, top: 34, bottom: 38 },
    tooltip: { ...baseOption(t).tooltip, trigger: 'item',
      formatter: (p: any) => { const b = p.value[0] - BIN / 2; return `${b}–${b + BIN} h<br/><b>${p.value[1]} orders</b> ${b >= sla ? '(beyond SLA)' : '(within SLA)'}` } },
    xAxis: { type: 'value', min: 0, max: MAXH, interval: 12, name: 'Hours from pickup to final status', nameLocation: 'middle', nameGap: 26, ...axisStyle(t), splitLine: { show: false }, axisLabel: { ...axisStyle(t).axisLabel, showMaxLabel: false } },
    yAxis: { type: 'value', minInterval: 1, ...axisStyle(t), axisLine: { show: false } },
    series: [{
      type: 'bar', barWidth: '86%',
      data: counts.map((c, i) => ({ value: [bins[i] + BIN / 2, c], itemStyle: { color: bins[i] >= sla ? t.status.Lost : t.ink3, borderRadius: [3, 3, 0, 0] } })),
      markLine: { silent: true, symbol: 'none', lineStyle: { color: t.ink, width: 1.5, type: 'solid' },
        label: { formatter: `${sla} h SLA`, color: t.ink, fontFamily: 'inherit', fontWeight: 600 }, data: [{ xAxis: sla }] },
    }],
  }
}

interface CcRow { o: Order; reason: string; from: string; to: string }

export function Sla() {
  const { filtered, t, openDrawer } = useApp()
  const s = useMemo(() => summarize(filtered), [filtered])
  const same = useMemo(() => filtered.filter((o) => o.sameCity), [filtered])
  const out = useMemo(() => filtered.filter((o) => !o.sameCity), [filtered])
  const breached = filtered.filter((o) => o.breached)
  const overshoot = breached.length ? breached.reduce((a, o) => a + (o.hours - o.slaHours), 0) / breached.length : 0
  const [reason, setReason] = useState<string>('all')

  const byStatus = useMemo(() => {
    const g = groupBy(filtered, (o) => o.status)
    return STATUSES.map((st) => ({ st, s: summarize(g.get(st) ?? []) }))
  }, [filtered])

  const statusOption = useMemo(() => ({
    ...baseOption(t),
    grid: { left: 80, right: 56, top: 6, bottom: 8 },
    tooltip: { ...baseOption(t).tooltip, formatter: (p: any) => { const x = byStatus[p.dataIndex]; return `<b>${STATUS_LABEL[x.st]}</b><br/>${fmtInt(x.s.breached)} of ${fmtInt(x.s.n)} breached (${fmtPct(x.s.breachRate)})<br/>Avg aging ${fmtHours(x.s.avgHours)}` } },
    xAxis: { type: 'value', max: 1, show: false },
    yAxis: { type: 'category', data: byStatus.map((x) => STATUS_LABEL[x.st]), inverse: true, ...axisStyle(t), axisLine: { show: false }, splitLine: { show: false } },
    series: [{ type: 'bar', barWidth: 14, data: byStatus.map((x) => ({ value: x.s.breachRate, itemStyle: { color: t.status[x.st], borderRadius: [0, 4, 4, 0] } })),
      label: { show: true, position: 'right', color: t.ink, fontFamily: 'inherit', formatter: (p: any) => fmtPct(p.value, 0) },
      showBackground: true, backgroundStyle: { color: t.surface2, borderRadius: 4 } }],
  }), [byStatus, t])

  // Hold reasons from the status logs of orders in the slice.
  const holds = useMemo(() => {
    const c = new Map<string, number>()
    for (const o of filtered) for (const e of LOGS.get(o.id) ?? []) {
      if (e.status !== 'Hold') continue
      const r = e.desc.includes('Customer Unreachable') ? 'Customer unreachable' : `City change: ${o.cityChange?.reason ?? 'other'}`
      c.set(r, (c.get(r) ?? 0) + 1)
    }
    return [...c.entries()].sort((a, b) => a[1] - b[1])
  }, [filtered])

  const holdOption = useMemo(() => ({
    ...baseOption(t),
    grid: { left: 8, right: 40, top: 6, bottom: 8, containLabel: true },
    tooltip: { ...baseOption(t).tooltip, formatter: (p: any) => `${p.name}<br/><b>${p.value} hold events</b>` },
    xAxis: { type: 'value', show: false },
    yAxis: { type: 'category', data: holds.map((h) => h[0]), ...axisStyle(t), axisLine: { show: false }, splitLine: { show: false } },
    series: [{ type: 'bar', barWidth: 14, data: holds.map((h) => h[1]), itemStyle: { color: t.outside, borderRadius: [0, 4, 4, 0] },
      label: { show: true, position: 'right', color: t.ink, fontFamily: 'inherit' } }],
  }), [holds, t])

  const cc = useMemo<CcRow[]>(() => filtered.filter((o) => o.cityChange).map((o) => ({ o, reason: o.cityChange!.reason, from: o.cityChange!.from, to: o.cityChange!.to })), [filtered])
  const reasons = useMemo(() => [...new Set(cc.map((r) => r.reason))].sort(), [cc])
  const ccShown = reason === 'all' ? cc : cc.filter((r) => r.reason === reason)

  const ccOption = useMemo(() => {
    const g = groupBy(cc, (r) => r.reason)
    const list = [...g.entries()].sort((a, b) => a[1].length - b[1].length)
    return {
      ...baseOption(t),
      grid: { left: 8, right: 16, top: 30, bottom: 8, containLabel: true },
      legend: { top: 0, left: 0, icon: 'roundRect', itemWidth: 12, itemHeight: 12, textStyle: { color: t.ink2 } },
      tooltip: { ...baseOption(t).tooltip, trigger: 'axis', axisPointer: { type: 'shadow', shadowStyle: { color: t.line, opacity: 0.5 } } },
      xAxis: { type: 'value', ...axisStyle(t), minInterval: 1 },
      yAxis: { type: 'category', data: list.map((x) => x[0]), ...axisStyle(t), axisLine: { show: false }, splitLine: { show: false } },
      series: STATUSES.map((st, i) => ({ name: STATUS_LABEL[st], type: 'bar', stack: 'cc', barWidth: 16,
        data: list.map((x) => x[1].filter((r) => r.o.status === st).length),
        itemStyle: { color: t.status[st], borderColor: t.surface, borderWidth: 1, borderRadius: i === 2 ? [0, 4, 4, 0] : 0 } })),
    }
  }, [cc, t])

  const ccCols: Col<CcRow>[] = [
    { key: 'id', label: 'Order', render: (r) => <span className="num">{r.o.id}</span>, sort: (r) => r.o.id },
    { key: 'reason', label: 'City change reason', render: (r) => r.reason, sort: (r) => r.reason },
    { key: 'route', label: 'Delivery city change', render: (r) => <span>{r.from} <span className="muted">to</span> {r.to}</span>, sort: (r) => r.from, hideSm: true },
    { key: 'st', label: 'Final status', render: (r) => <StatusTag status={r.o.status} />, sort: (r) => r.o.status },
    { key: 'age', label: 'Aging hours', align: 'right', render: (r) => <span className="num">{r.o.hours.toFixed(2)}</span>, sort: (r) => r.o.hours },
    { key: 'sla', label: 'SLA', render: (r) => <SlaTag breached={r.o.breached} />, sort: (r) => (r.o.breached ? 1 : 0) },
  ]

  const ccReturned = cc.filter((r) => r.o.status === 'Return').length

  return (
    <>
      <PageHead title="SLA & exceptions" sub="Same-city orders have 24 hours from pickup to final status; outside-city orders have 48 hours." />
      <div className="tiles">
        <div className="tile bad"><span>Orders that breached SLA</span><strong>{fmtInt(s.breached)}</strong><em>{fmtPct(s.breachRate)} of {fmtInt(s.n)} orders</em></div>
        <div className="tile"><span>Same-city breach rate</span><strong>{fmtPct(s.sameN ? s.sameBreached / s.sameN : 0)}</strong><em>{fmtInt(s.sameBreached)} of {fmtInt(s.sameN)}, 24 h SLA</em></div>
        <div className="tile"><span>Outside-city breach rate</span><strong>{fmtPct(s.outN ? s.outBreached / s.outN : 0)}</strong><em>{fmtInt(s.outBreached)} of {fmtInt(s.outN)}, 48 h SLA</em></div>
        <div className="tile"><span>Average overshoot</span><strong>{fmtHours(overshoot)}</strong><em>How late breached orders closed</em></div>
      </div>

      <Panel title="How long orders take" sub="Hours from pickup to final status. Bars past the SLA line are breaches.">
        <div className="grid g-2 inner">
          <Chart option={histogram(same, 24, t, `Same-city (${fmtInt(same.length)} orders)`)} height={240} label="Histogram of aging hours for same-city orders" />
          <Chart option={histogram(out, 48, t, `Outside-city (${fmtInt(out.length)} orders)`)} height={240} label="Histogram of aging hours for outside-city orders" />
        </div>
      </Panel>

      <div className="grid g-2">
        <Panel title="Breach rate by final outcome" sub="Returns and losses run longer than deliveries">
          <Chart option={statusOption} height={190} label="Bar chart of SLA breach rate by final outcome" />
        </Panel>
        <Panel title="Why orders were put on hold" sub="Hold events in the status logs of orders in this slice">
          {holds.length ? <Chart option={holdOption} height={190} label="Bar chart of hold reasons" /> : <Empty>No hold events in this slice.</Empty>}
        </Panel>
      </div>

      <Panel title="City change outcomes" sub={`${fmtInt(cc.length)} orders changed delivery city; ${fmtInt(ccReturned)} ended as returns (SQL Q6)`}>
        {cc.length ? <Chart option={ccOption} height={210} label="Stacked bar chart of final outcome by city change reason" /> : <Empty>No city changes in this slice.</Empty>}
      </Panel>

      <Panel title="City change orders" sub={`${ccShown.length} orders`} actions={<>
        <Segmented label="Reason" value={reason} onChange={setReason} options={[{ value: 'all', label: 'All reasons' }, ...reasons.map((r) => ({ value: r, label: r.replace('Customer ', '') }))]} />
        <button type="button" className="btn" onClick={() => downloadCsv('carrybee-city-change-orders.csv', ['order_id', 'city_change_reason', 'from_city', 'to_city', 'final_status', 'aging_hours', 'sla_breached'],
          ccShown.map((r) => [r.o.id, r.reason, r.from, r.to, r.o.status, r.o.hours.toFixed(2), r.o.breached ? 'Yes' : 'No']))}><IconDownload width={16} height={16} />Export CSV</button>
      </>}>
        <DataTable rows={ccShown} cols={ccCols} rowKey={(r) => r.o.id} initialSort="id" initialDir="asc" caption="City change orders" pageSize={12} onRowClick={(r) => openDrawer({ kind: 'order', id: r.o.id })} dense />
      </Panel>
    </>
  )
}
