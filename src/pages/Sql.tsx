import { useState, type ReactNode } from 'react'
import sqlText from '../data/sql_text.json'
import sqlResults from '../data/sql_results.json'
import { Panel } from '../components/Controls'
import { PageHead } from '../components/Shell'
import { IconCopy, IconCheck, IconDownload } from '../components/Icons'
import { downloadText } from '../lib/format'

type Result = { columns: string[]; rows: (string | number | null)[][] }
const TEXT = sqlText as Record<string, string>
const RES = sqlResults as unknown as Record<string, Result[]>

const QUESTIONS: { id: string; title: string; ask: string; answer: ReactNode }[] = [
  { id: 'q1', title: 'Delivery success rate and SLA breach', ask: 'Overall delivery success rate, daily average return ratio, and orders that breached SLA (same-city 24 h, outside-city 48 h).',
    answer: <><b>67.57%</b> delivery success (473 of 700). <b>28.55%</b> daily average return ratio over 51 outcome days. <b>282 orders</b> breached SLA (40.29%): 120 same-city and 162 outside-city.</> },
  { id: 'q2', title: 'Multiple deliveries to the same customer', ask: 'Customers who received more than one order in the last 7 days.',
    answer: <><b>23 customers</b> received two or more delivered orders between 14 and 21 April 2026. Customer 1030 alone received 20.</> },
  { id: 'q3', title: 'Registered city vs delivery city', ask: 'Distinct customers who received at least one order in a city different from their registered address city.',
    answer: <><b>66 customers</b> (85 if returned and lost orders are counted too).</> },
  { id: 'q4', title: 'Top 3 delivery men per delivery city', ask: 'Top 3 performing delivery men in each delivery_city with their delivered order count.',
    answer: <><b>36 rows</b>, three per city. Sylhet's lybd leads the network with 41 deliveries.</> },
  { id: 'q5', title: 'Tenure over 30 days and return ratio over 20%', ask: 'Delivery men with tenure above 30 days (to the latest order_delivery_date) and return ratio above 20%.',
    answer: <><b>32 delivery men</b> meet both conditions. lyam (Narayanganj) is highest at 80% returns, 4 of 5 orders.</> },
  { id: 'q6', title: 'City change cases from order logs', ask: 'Orders with a City Change in order_logs, with reason, final status, aging hours and SLA breach; and how many were returned.',
    answer: <><b>111 city change orders</b>; <b>26</b> were ultimately returned, 76 delivered and 9 lost. 67 breached SLA.</> },
]

const KW = /\b(WITH|AS|SELECT|FROM|WHERE|AND|OR|NOT|JOIN|ON|CROSS|LEFT|GROUP|BY|ORDER|HAVING|CASE|WHEN|THEN|ELSE|END|COUNT|SUM|AVG|MAX|MIN|ROUND|CAST|INTEGER|DISTINCT|LIKE|OVER|PARTITION|ROW_NUMBER|DESC|ASC|LIMIT|TRIM|SUBSTR|INSTR|LOWER|DATE|datetime|julianday|UNION|ALL|IN)\b/g

function highlight(sql: string): ReactNode[] {
  return sql.split('\n').map((line, i) => {
    const ci = line.indexOf('--')
    const code = ci >= 0 ? line.slice(0, ci) : line
    const comment = ci >= 0 ? line.slice(ci) : ''
    const parts: ReactNode[] = []
    let last = 0
    const re = new RegExp(`('[^']*')|${KW.source}|(\\b\\d+(?:\\.\\d+)?\\b)`, 'g')
    let m: RegExpExecArray | null
    while ((m = re.exec(code))) {
      if (m.index > last) parts.push(code.slice(last, m.index))
      const cls = m[1] ? 'tk-str' : /^\d/.test(m[0]) ? 'tk-num' : 'tk-kw'
      parts.push(<span key={m.index} className={cls}>{m[0]}</span>)
      last = m.index + m[0].length
    }
    if (last < code.length) parts.push(code.slice(last))
    return <span key={i} className="code-line">{parts}{comment && <span className="tk-com">{comment}</span>}{'\n'}</span>
  })
}

function ResultTable({ r }: { r: Result }) {
  const [all, setAll] = useState(false)
  const rows = all ? r.rows : r.rows.slice(0, 8)
  return (
    <div className="result">
      <div className="table-scroll">
        <table className="tbl dense">
          <thead><tr>{r.columns.map((c) => <th key={c}>{c}</th>)}</tr></thead>
          <tbody>{rows.map((row, i) => <tr key={i}>{row.map((v, j) => <td key={j} className={typeof v === 'number' ? 'r num' : ''}>{v === null ? 'NULL' : String(v)}</td>)}</tr>)}</tbody>
        </table>
      </div>
      {r.rows.length > 8 && <button type="button" className="btn ghost sm" onClick={() => setAll(!all)}>{all ? 'Show first 8 rows' : `Show all ${r.rows.length} rows`}</button>}
    </div>
  )
}

function CopyBtn({ text }: { text: string }) {
  const [done, setDone] = useState(false)
  return (
    <button type="button" className="btn ghost sm" onClick={async () => {
      try { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 1600) } catch { /* clipboard blocked */ }
    }}>{done ? <><IconCheck width={15} height={15} />Copied</> : <><IconCopy width={15} height={15} />Copy SQL</>}</button>
  )
}

export function Sql() {
  const allSql = QUESTIONS.map((q) => TEXT[q.id]).join('\n\n')
  return (
    <>
      <PageHead title="SQL answers" sub="Task 1, run in SQLite 3 against the four provided tables. Every assumption is written as a comment inside the query."
        actions={<button type="button" className="btn" onClick={() => downloadText('carrybee-task1.sql', allSql)}><IconDownload width={16} height={16} />Download .sql</button>} />
      <nav className="toc" aria-label="Questions">
        {QUESTIONS.map((q, i) => <a key={q.id} href={`#${q.id}`} onClick={(e) => { e.preventDefault(); document.getElementById(q.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }}>Q{i + 1}. {q.title}</a>)}
      </nav>
      {QUESTIONS.map((q, i) => (
        <Panel key={q.id} id={q.id} className="sql-panel" title={`Q${i + 1}. ${q.title}`} sub={q.ask} actions={<CopyBtn text={TEXT[q.id]} />}>
          <p className="answer">{q.answer}</p>
          <div className="sql-grid">
            <pre className="code" tabIndex={0} aria-label={`SQL for question ${i + 1}`}><code>{highlight(TEXT[q.id])}</code></pre>
            <div className="results">
              {RES[q.id].map((r, j) => (
                <div key={j}>
                  <p className="result-cap">{RES[q.id].length > 1 ? (j === 0 ? 'Result' : 'Supporting result') : 'Result'} <span className="muted">{r.rows.length} row{r.rows.length === 1 ? '' : 's'}</span></p>
                  <ResultTable r={r} />
                </div>
              ))}
            </div>
          </div>
        </Panel>
      ))}
    </>
  )
}
