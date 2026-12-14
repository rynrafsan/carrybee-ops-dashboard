import { useEffect, useMemo, useState } from 'react'
import { useApp } from '../state'
import { DM_BY_ID, type Order } from '../lib/data'
import { fmtDateTime, downloadCsv } from '../lib/format'
import { Panel, StatusTag, SlaTag, Segmented, Empty } from '../components/Controls'
import { DataTable, type Col } from '../components/DataTable'
import { PageHead } from '../components/Shell'
import { OrderDetail } from '../components/Detail'
import { IconSearch, IconDownload, IconSwap } from '../components/Icons'

type Quick = 'all' | 'breached' | 'cc' | 'hold'

export function Orders() {
  const { filtered, selectedOrder, setSelectedOrder } = useApp()
  const [q, setQ] = useState('')
  const [quick, setQuick] = useState<Quick>('all')

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase()
    return filtered.filter((o) =>
      (quick === 'all' || (quick === 'breached' && o.breached) || (quick === 'cc' && !!o.cityChange) || (quick === 'hold' && o.unreachableHolds > 0)) &&
      (!term || `${o.id} ${o.pickup} ${o.delivery} ${DM_BY_ID.get(o.dmId)?.name ?? ''} ${o.customerId}`.toLowerCase().includes(term)))
  }, [filtered, q, quick])

  useEffect(() => {
    if (selectedOrder == null && rows.length) setSelectedOrder(rows.find((o) => o.cityChange)?.id ?? rows[0].id)
  }, [rows, selectedOrder, setSelectedOrder])

  const cols: Col<Order>[] = [
    { key: 'id', label: 'Order', render: (o) => <span className="num">{o.id}{o.cityChange && <IconSwap width={13} height={13} className="inline-ico" aria-label="City change" />}</span>, sort: (o) => o.id },
    { key: 'route', label: 'Route', render: (o) => <span>{o.pickup} <span className="muted">to</span> {o.delivery}</span>, sort: (o) => `${o.pickup}${o.delivery}` },
        { key: 'st', label: 'Outcome', render: (o) => <StatusTag status={o.status} />, sort: (o) => o.status },
    { key: 'h', label: 'Hours', align: 'right', render: (o) => <span className={`num ${o.breached ? 'neg' : ''}`}>{o.hours.toFixed(1)}</span>, sort: (o) => o.hours },
    { key: 'sla', label: 'SLA', render: (o) => <SlaTag breached={o.breached} />, sort: (o) => (o.breached ? 1 : 0) },
  ]

  return (
    <>
      <PageHead title="Order tracker" sub="Find any consignment and replay its journey through the status logs."
        actions={<button type="button" className="btn" onClick={() => downloadCsv('carrybee-orders.csv', ['order_id', 'status', 'pickup_city', 'delivery_city', 'delivery_man_id', 'customer_id', 'aging_hours', 'sla_hours', 'sla_breached', 'city_change_reason'],
          rows.map((o) => [o.id, o.status, o.pickup, o.delivery, o.dmId, o.customerId, o.hours.toFixed(2), o.slaHours, o.breached ? 'Yes' : 'No', o.cityChange?.reason ?? '']))}>
          <IconDownload width={16} height={16} />Export CSV</button>} />
      <div className="grid g-tracker">
        <Panel title="Orders" sub={`${rows.length} match`} actions={
          <label className="search">
            <IconSearch width={16} height={16} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Order ID, city or delivery man" aria-label="Search orders" />
          </label>}>
          <div className="quick">
            <Segmented label="Quick filter" value={quick} onChange={setQuick} options={[
              { value: 'all', label: 'All' }, { value: 'breached', label: 'SLA breached' }, { value: 'cc', label: 'City changed' }, { value: 'hold', label: 'Customer unreachable' }]} />
          </div>
          <DataTable rows={rows} cols={cols} rowKey={(o) => o.id} initialSort="id" initialDir="asc" caption="Orders" pageSize={14} dense
            onRowClick={(o) => setSelectedOrder(o.id)} selectedKey={selectedOrder} />
        </Panel>
        <Panel title="Journey" className="journey">
          {selectedOrder != null ? <OrderDetail id={selectedOrder} /> : <Empty>Select an order to see its status history.</Empty>}
        </Panel>
      </div>
    </>
  )
}
