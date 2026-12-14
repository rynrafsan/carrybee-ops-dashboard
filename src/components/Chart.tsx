import { useEffect, useRef } from 'react'
import * as echarts from 'echarts/core'
import { BarChart, LineChart, ScatterChart, HeatmapChart } from 'echarts/charts'
import { GridComponent, TooltipComponent, VisualMapComponent, MarkLineComponent, MarkAreaComponent, LegendComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
import type { Tokens } from '../lib/theme'

echarts.use([BarChart, LineChart, ScatterChart, HeatmapChart, GridComponent, TooltipComponent, VisualMapComponent, MarkLineComponent, MarkAreaComponent, LegendComponent, CanvasRenderer])

export const FONT = "'Archivo Variable', system-ui, sans-serif"

/** Shared chrome so every chart reads as one system: hairline grid, recessive axes, one tooltip style. */
export function baseOption(t: Tokens) {
  return {
    animationDuration: 500,
    animationDurationUpdate: 350,
    textStyle: { fontFamily: FONT, color: t.ink2, fontSize: 12 },
    tooltip: {
      backgroundColor: t.surface,
      borderColor: t.line,
      borderWidth: 1,
      padding: [8, 12],
      textStyle: { color: t.ink, fontFamily: FONT, fontSize: 12 },
      extraCssText: 'box-shadow: 0 8px 24px rgba(10,20,30,.14); border-radius: 8px;',
    },
  }
}
export function axisStyle(t: Tokens) {
  return {
    axisLine: { lineStyle: { color: t.axis } },
    axisTick: { show: false },
    axisLabel: { color: t.ink2, fontFamily: FONT, fontSize: 11 },
    splitLine: { lineStyle: { color: t.line, type: 'solid' as const } },
    nameTextStyle: { color: t.ink2, fontFamily: FONT, fontSize: 11 },
  }
}

export function Chart({ option, height = 280, label, onClick }: { option: object; height?: number; label: string; onClick?: (p: any) => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const inst = useRef<echarts.ECharts | null>(null)
  const clickRef = useRef(onClick)
  clickRef.current = onClick

  useEffect(() => {
    if (!ref.current) return
    const c = echarts.init(ref.current, undefined, { renderer: 'canvas' })
    inst.current = c
    c.on('click', (p) => clickRef.current?.(p))
    const ro = new ResizeObserver(() => c.resize())
    ro.observe(ref.current)
    return () => { ro.disconnect(); c.dispose(); inst.current = null }
  }, [])

  useEffect(() => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    inst.current?.setOption({ ...option, ...(reduce ? { animation: false } : {}) }, true)
  }, [option])

  return <div ref={ref} className="chart" style={{ height }} role="img" aria-label={label} />
}
