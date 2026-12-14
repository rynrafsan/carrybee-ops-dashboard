import { useState } from 'react'
import { useApp, isFiltered } from './state'
import { IconChevron } from './components/Icons'
import { Rail, FilterBar, TopBarMobile, useGlobalKeys, useMenu } from './components/Shell'
import { Drawer } from './components/Detail'
import { CommandPalette } from './components/CommandPalette'
import { Overview } from './pages/Overview'
import { Cities } from './pages/Cities'
import { Riders } from './pages/Riders'
import { Sla } from './pages/Sla'
import { Orders } from './pages/Orders'
import { Sql } from './pages/Sql'
import { Team } from './pages/Team'

export default function App() {
  const { route, filters } = useApp()
  const [fOpen, setFOpen] = useState(false)
  const menu = useMenu()
  useGlobalKeys()
  const showFilters = !['sql', 'team'].includes(route)
  return (
    <div className="app">
      <a href="#main" className="skip">Skip to content</a>
      <Rail open={menu.open} onClose={() => menu.setOpen(false)} />
      <div className="main-col">
        <TopBarMobile onMenu={() => menu.setOpen(true)} />
        {showFilters && (
          <div className={`filter-dock ${fOpen ? 'open' : ''}`}>
            <button type="button" className="btn filter-toggle" aria-expanded={fOpen} onClick={() => setFOpen(!fOpen)}>
              Filters{isFiltered(filters) ? ' (on)' : ''}
              <IconChevron width={14} height={14} style={{ transform: `rotate(${fOpen ? -90 : 90}deg)` }} />
            </button>
            <FilterBar />
          </div>
        )}
        <main id="main" className="content" key={route}>
          {route === 'overview' && <Overview />}
          {route === 'cities' && <Cities />}
          {route === 'riders' && <Riders />}
          {route === 'sla' && <Sla />}
          {route === 'orders' && <Orders />}
          {route === 'sql' && <Sql />}
          {route === 'team' && <Team />}
        </main>
      </div>
      <Drawer />
      <CommandPalette />
    </div>
  )
}
