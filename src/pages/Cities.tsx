import { useMemo, useState } from 'react'
import { useApp } from '../state'
import { CITIES } from '../lib/data'
import { summarize, groupBy, type Summary } from '../lib/metrics'
import { fmtInt, fmtPct, fmtHours, pp, downloadCsv } from '../lib/format'
import { Panel, Segmented } from '../components/Controls'
import { DataTable, Meter, type Col } from '../components/DataTable'
import { Chart, baseOption, axisStyle } from '../components/Chart'
import { PageHead } from '../components/Shell'
import { IconDownload } from '../components/Icons'
import { mix, inkOn } from '../lib/theme'

interface Row { city: string; s: Summary; men: number }
type MatrixMetric = 'orders' | 'breach' | 'success'

export function Cities() {
  const { filtered, t, filters, setFilters } = useApp()
  const [dim, setDim] = useState<'delivery' | 'pickup'>('delivery')
  const [mm, setMm] = useState<MatrixMetric>('orders')
  const net = useMemo(() => summarize(filtered), [filtered])

  const rows = useMemo<Row[]>(() => {
    const g = groupBy(filtered, (o) => (dim === 'delivery' ? o.delivery : o.pickup))
    return CITIES.map((city) => {
      const list = g.get(city) ?? []
      return { city, s: summarize(list), men: new Set(list.map((o) => o.dmId)).size }
    }).filter((r) => r.s.n > 0)
  }, [filtered, dim])

  const cols: Col<Row>[] = [
    { key: 'city', label: dim === 'delivery' ? 'Delivery city' : 'Pickup city', render: (r) => <strong>{r.city}</strong>, sort: (r) => r.city },
    { key: 'n', label: 'Orders', align: 'right', render: (r) => fmtInt(r.s.n), sort: (r) => r.s.n },
    { key: 'del', label: 'Delivered', align: 'right', render: (r) => fmtInt(r.s.delivered), sort: (r) => r.s.delivered, hideSm: true },
    { key: 'succ', label: 'Success', render: (r) => (
      <span className="cell-meter"><Meter value={r.s.success} color={t.status.Delivery} /><span className="num">{fmtPct(r.s.success)}</span></span>
    ), sort: (r) => r.s.success, width: '170px' },
    { key: 'vs', label: 'vs network', align: 'right', render: (r) => {
      const d = r.s.success - net.success
      return <span className={d >= 0 ? 'pos' : 'neg'}>{pp(d)}</span>
    }, sort: (r) => r.s.success - net.success, hideSm: true },
    { key: 'ret', label: 'Returned', align: 'right', render: (r) => fmtPct(r.s.returnRate), sort: (r) => r.s.returnRate },
    { key: 'lost', label: 'Lost', align: 'right', render: (r) => fmtPct(r.s.lostRate), sort: (r) => r.s.lostRate, hideSm: true },
    { key: 'sla', label: 'SLA breach', render: (r) => (
      <span className="cell-meter"><Meter value={r.s.breachRate} color={t.status.Lost} /><span className="num">{fmtPct(r.s.breachRate)}</span></span>
    ), sort: (r) => r.s.breachRate, width: '170px' },
    { key: 'age', label: 'Avg aging', align: 'right', render: (r) => fmtHours(r.s.avgHours), sort: (r) => r.s.avgHours, hideSm: true },
    { key: 'cc', label: dim === 'delivery' ? 'City changes in' : 'City changes', align: 'right', render: (r) => fmtInt(r.s.cityChanges), sort: (r) => r.s.cityChanges, hideSm: true },
    ...(dim === 'delivery' ? [{ key: 'men', label: 'Delivery men', align: 'right' as const, render: (r: Row) => r.men, sort: (r: Row) => r.men, hideSm: true }] : []),
  ]

  const exportCsv = () => downloadCsv(`carrybee-${dim}-city-performance.csv`,
    ['city', 'orders', 'delivered', 'returned', 'lost', 'success_rate', 'return_rate', 'sla_breached', 'sla_breach_rate', 'avg_aging_hours', 'city_changes'],
    rows.map((r) => [r.city, r.s.n, r.s.delivered, r.s.returned, r.s.lost, r.s.success.toFixed(4), r.s.returnRate.toFixed(4), r.s.breached, r.s.breachRate.toFixed(4), r.s.avgHours.toFixed(2), r.s.cityChanges]))

  // Grouped bars: breach rate same-city vs outside-city, per delivery city.
  const slaOption = useMemo(() => {
    const g = groupBy(filtered, (o) => o.delivery)
    const list = CITIES.map((c) => {
      const os = g.get(c) ?? []
      const same = os.filter((o) => o.sameCity), out = os.filter((o) => !o.sameCity)
      return { c, all: summarize(os).breachRate, same: same.length ? summarize(same).breachRate : null, out: out.length ? summarize(out).breachRate : null, sn: same.length, on: out.length, n: os.length }
    }).filter((x) => x.n > 0).sort((a, b) => a.all - b.all)
    return {
      ...baseOption(t),
      grid: { left: 92, right: 40, top: 30, bottom: 24 },
      legend: { top: 0, left: 0, icon: 'roundRect', itemWidth: 12, itemHeight: 12, textStyle: { color: t.ink2 } },
      tooltip: { ...baseOption(t).tooltip, trigger: 'axis', axisPointer: { type: 'shadow', shadowStyle: { color: t.line, opacity: 0.5 } },
        formatter: (ps: any[]) => {
          const x = list[ps[0].dataIndex]
          return `<b>${x.c}</b><br/>Same-city (24 h): ${x.same == null ? 'no orders' : `${fmtPct(x.same)} of ${x.sn}`}<br/>Outside-city (48 h): ${x.out == null ? 'no orders' : `${fmtPct(x.out)} of ${x.on}`}<br/>All routes: ${fmtPct(x.all)}`
        } },
      xAxis: { type: 'value', max: 1, ...axisStyle(t), axisLabel: { ...axisStyle(t).axisLabel, formatter: (v: number) => `${v * 100}%` } },
      yAxis: { type: 'category', data: list.map((x) => x.c), ...axisStyle(t), splitLine: { show: false } },
      series: [
        { name: 'Same-city (24 h SLA)', type: 'bar', data: list.map((x) => x.same), barWidth: 8, barGap: '25%', itemStyle: { color: t.same, borderRadius: [0, 4, 4, 0] } },
        { name: 'Outside-city (48 h SLA)', type: 'bar', data: list.map((x) => x.out), barWidth: 8, itemStyle: { color: t.outside, borderRadius: [0, 4, 4, 0] } },
      ],
    }
  }, [filtered, t])

  const matrixOption = useMemo(() => {
    const cells: [number, number, number | null, number][] = []
    const g = groupBy(filtered, (o) => `${o.pickup}|${o.delivery}`)
    CITIES.forEach((p, yi) => CITIES.forEach((d, xi) => {
      const os = g.get(`${p}|${d}`) ?? []
      if (!os.length) return
      const s = summarize(os)
      const v = mm === 'orders' ? s.n : mm === 'breach' ? s.breachRate : s.success
      cells.push([xi, yi, v, s.n])
    }))
    const max = mm === 'orders' ? Math.max(1, ...cells.map((c) => c[2] as number)) : 1
    const hue = mm === 'orders' ? t.seqHigh : mm === 'breach' ? t.status.Lost : t.status.Delivery
    const low = mix(t.surface, hue, 0.1)
    const data = cells.map((c) => ({ value: c, label: { color: inkOn(mix(low, hue, (c[2] as number) / max), t) } }))
    return {
      ...baseOption(t),
      grid: { left: 92, right: 16, top: 8, bottom: 92 },
      tooltip: { ...baseOption(t).tooltip, formatter: (p: any) => {
        const [xi, yi, v, n] = p.value
        const val = mm === 'orders' ? `${n} orders` : `${fmtPct(v)} ${mm === 'breach' ? 'breached SLA' : 'delivered'} (${n} orders)`
        return `<b>${CITIES[yi]} to ${CITIES[xi]}</b><br/>${val}${xi === yi ? '<br/>Same-city route, 24 h SLA' : '<br/>Outside-city route, 48 h SLA'}`
      } },
      xAxis: { type: 'category', data: CITIES, name: 'Delivery city', nameLocation: 'middle', nameGap: 76, ...axisStyle(t), splitLine: { show: false }, axisLabel: { ...axisStyle(t).axisLabel, rotate: 40, interval: 0 } },
      yAxis: { type: 'category', data: CITIES, name: '', inverse: true, ...axisStyle(t), splitLine: { show: false }, axisLabel: { ...axisStyle(t).axisLabel, interval: 0 } },
      visualMap: { show: false, min: 0, max, dimension: 2, inRange: { color: [low, hue] } },
      series: [{ type: 'heatmap', data, itemStyle: { borderColor: t.surface, borderWidth: 2, borderRadius: 3 },
        label: { show: true, fontSize: 10, fontFamily: 'inherit', formatter: (p: any) => (mm === 'orders' ? p.value[2] : Math.round(p.value[2] * 100)) },
        emphasis: { itemStyle: { borderColor: t.honey, borderWidth: 2 } } }],
    }
  }, [filtered, t, mm])

  return (
    <>
      <PageHead title="Cities" sub="Performance by city. Switch between where orders are delivered and where they are picked up."
        actions={<>
          <Segmented label="City dimension" value={dim} onChange={setDim} options={[{ value: 'delivery', label: 'Delivery city' }, { value: 'pickup', label: 'Pickup city' }]} />
          <button type="button" className="btn" onClick={exportCsv}><IconDownload width={16} height={16} />Export CSV</button>
        </>} />
      <Panel title={`${dim === 'delivery' ? 'Delivery' : 'Pickup'} city league table`} sub={`Network: ${fmtPct(net.success)} success, ${fmtPct(net.breachRate)} SLA breach. Select a row to filter every view to that city.`}>
        <DataTable rows={rows} cols={cols} rowKey={(r) => r.city} initialSort="n" caption="City performance"
          selectedKey={filters.deliveryCities.length === 1 && dim === 'delivery' ? filters.deliveryCities[0] : null}
          onRowClick={dim === 'delivery' ? (r) => setFilters((f) => ({ ...f, deliveryCities: f.deliveryCities.length === 1 && f.deliveryCities[0] === r.city ? [] : [r.city] })) : (r) => setFilters((f) => ({ ...f, pickupCities: f.pickupCities.length === 1 && f.pickupCities[0] === r.city ? [] : [r.city] }))} />
      </Panel>
      <div className="grid g-2">
        <Panel title="SLA breach by route type" sub="Share of orders that missed SLA, per delivery city. Same-city has 24 h, outside-city 48 h.">
          <Chart option={slaOption} height={400} label="Grouped bar chart of SLA breach rate by delivery city and route type" />
        </Panel>
        <Panel title="Route matrix" sub="Pickup city (rows) by delivery city (columns). The diagonal is same-city traffic."
          actions={<Segmented label="Matrix metric" value={mm} onChange={setMm} options={[{ value: 'orders', label: 'Orders' }, { value: 'breach', label: 'Breach %' }, { value: 'success', label: 'Success %' }]} />}>
          <Chart option={matrixOption} height={400} label="Heatmap of orders between pickup and delivery cities" />
        </Panel>
      </div>
    </>
  )
}
