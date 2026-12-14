import { Panel } from '../components/Controls'
import { PageHead } from '../components/Shell'
import { BeeMark } from '../components/Icons'

export const MEMBERS = [
  { name: 'Md. Ibna Labid', id: '24231005101180' },
  { name: 'Raiyan Jahan', id: '24231005101599' },
  { name: 'Shihab Ar Rafi', id: '24231005101721' },
  { name: 'Riyad', id: '24231005101644' },
  { name: 'Mahmudul Hasan', id: '24231005101447' },
]

const initials = (n: string) => n.replace('Md. ', '').split(' ').map((p) => p[0]).slice(0, 2).join('')

export function Team() {
  return (
    <>
      <PageHead title="Team & method" sub="Who built this, what it is built from, and the rules behind every number." />
      <Panel className="team-hero">
        <div className="team-hero-in">
          <BeeMark size={56} />
          <div>
            <h2>CarryBee Express: Data Analyst Technical Assessment</h2>
            <p>Group submission, Daffodil International University. Task 1 (SQL) and Task 2 (operations dashboard) for the CarryBee Express case study.</p>
          </div>
        </div>
        <ul className="members">
          {MEMBERS.map((m) => (
            <li key={m.id}>
              <span className="avatar" aria-hidden>{initials(m.name)}</span>
              <span className="m-name">{m.name}</span>
              <span className="m-id">ID {m.id}</span>
            </li>
          ))}
        </ul>
      </Panel>

      <div className="grid g-2">
        <Panel title="Data used" sub="Only the four datasets provided with the brief">
          <dl className="facts wide">
            <dt>orders</dt><dd>700 closed consignments, pickups 1 Mar to 17 Apr 2026, final statuses to 21 Apr 2026</dd>
            <dt>order_logs</dt><dd>4,052 status events (Created, Picked, In Transit, Hold, On the way, final status)</dd>
            <dt>delivery_men</dt><dd>48 delivery men, four in each of 12 working areas</dd>
            <dt>customers</dt><dd>180 customers with addresses in the form area, zone, city</dd>
          </dl>
          <p className="muted small">Quality checks: no missing values, every order has logs, every customer and delivery man key joins, and the last log of every order matches its final status.</p>
        </Panel>
        <Panel title="Definitions" sub="Applied the same way in the SQL and in this dashboard">
          <ul className="defs">
            <li><b>Delivery success rate</b>: delivered orders divided by all closed orders, with lost orders counted in the total.</li>
            <li><b>Aging</b>: hours from order_pickup_date to order_delivery_date, the time the final status was set.</li>
            <li><b>SLA</b>: 24 hours when pickup city equals delivery city, otherwise 48 hours. Breach means aging is longer than the SLA.</li>
            <li><b>Delivery city</b>: the final city after any city change. The orders table already stores it that way.</li>
            <li><b>Tenure</b>: days from joining_date to the latest order_delivery_date in the data, 21 Apr 2026.</li>
            <li><b>Watchlist</b>: tenure over 30 days and return ratio (returns divided by assigned orders) above 20%.</li>
            <li><b>Date filter</b>: uses the pickup date. "Last 7 days" counts back from the latest pickup, 17 Apr 2026.</li>
          </ul>
        </Panel>
      </div>

      <div className="grid g-2">
        <Panel title="How to use this dashboard">
          <ul className="defs">
            <li>Filters at the top apply to every monitoring page at once. Clear them with one click.</li>
            <li>Select cells in the city hive, or rows in the city table, to focus on those cities.</li>
            <li>Select any delivery man or order to open its profile or full status history.</li>
            <li>Press <kbd>Ctrl K</kbd> or <kbd>/</kbd> to jump to a page, city, delivery man or order ID.</li>
            <li>Tables can be sorted by any column and exported to CSV.</li>
          </ul>
        </Panel>
        <Panel title="Built with">
          <ul className="defs">
            <li>SQLite 3 for Task 1. The queries and their outputs are on the SQL answers page.</li>
            <li>React, TypeScript and Vite for the web app; Apache ECharts for charts; the city hive is hand-drawn SVG.</li>
            <li>All calculations run in the browser from the provided data, so every filter updates instantly.</li>
            <li>Chart colours were checked for colour-blind separation in both light and dark themes.</li>
          </ul>
        </Panel>
      </div>
    </>
  )
}
