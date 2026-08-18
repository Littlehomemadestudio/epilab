'use client'

import { useEpiLab } from '@/lib/sim/store'
import { cn } from '@/lib/utils'
import type { EventType } from '@/lib/sim/types'

const EVENT_META: Record<EventType, { color: string; label: string }> = {
  first_infection: { color: 'bg-amber-400', label: 'First case' },
  local_transmission: { color: 'bg-orange-400', label: 'Local transmission' },
  outbreak_detection: { color: 'bg-yellow-400', label: 'Outbreak detected' },
  imported_case: { color: 'bg-sky-400', label: 'Imported case' },
  healthcare_strain: { color: 'bg-amber-500', label: 'Healthcare strain' },
  healthcare_overwhelm: { color: 'bg-red-500', label: 'Healthcare overwhelm' },
  intervention_activated: { color: 'bg-emerald-400', label: 'Intervention' },
  rt_crossing_one_up: { color: 'bg-rose-500', label: 'R_t > 1' },
  rt_crossing_one_down: { color: 'bg-emerald-500', label: 'R_t < 1' },
  peak_infections: { color: 'bg-fuchsia-400', label: 'Peak' },
  containment: { color: 'bg-green-500', label: 'Containment' },
  extinction: { color: 'bg-slate-400', label: 'Extinction' },
  variant_emerged: { color: 'bg-purple-500', label: 'Variant emerged' },
}

export function Timeline() {
  const snapshot = useEpiLab((s) => s.snapshot)
  const baseline = useEpiLab((s) => s.baseline)
  const computeBaseline = useEpiLab((s) => s.computeBaseline)
  const clearBaseline = useEpiLab((s) => s.clearBaseline)
  const maxDays = snapshot?.config.maxDays ?? 365
  const events = snapshot?.events ?? []
  const day = snapshot?.global.day ?? 0
  const RtHistory = snapshot?.RtHistory ?? []
  const incidenceHistory = snapshot?.incidenceHistory ?? []

  const width = 100  // percent
  const dayToX = (d: number) => (d / maxDays) * width

  // Build simple SVG-ish sparkline for incidence (max-scaled).
  const maxInc = Math.max(1, ...incidenceHistory.map((p) => p.value))
  const baselineMaxInc = baseline ? Math.max(1, ...baseline.incidenceHistory.map((p) => p.value)) : 0
  const globalMaxInc = Math.max(maxInc, baselineMaxInc)
  const incPath = incidenceHistory.length > 1
    ? incidenceHistory.map((p, i) => `${i === 0 ? 'M' : 'L'}${(p.day / maxDays) * 100},${100 - (p.value / globalMaxInc) * 90}`).join(' ')
    : ''
  // Baseline incidence path (dashed, lighter)
  const baselineIncPath = baseline && baseline.incidenceHistory.length > 1
    ? baseline.incidenceHistory.map((p, i) => `${i === 0 ? 'M' : 'L'}${(p.day / maxDays) * 100},${100 - (p.value / globalMaxInc) * 90}`).join(' ')
    : ''
  // Rt=1 reference line.
  const rtMax = Math.max(1.5, ...RtHistory.map((p) => p.value))
  const rtMin = Math.min(0.5, ...RtHistory.map((p) => p.value))
  const rtRange = Math.max(0.1, rtMax - rtMin)
  const rtPath = RtHistory.length > 1
    ? RtHistory.map((p, i) => `${i === 0 ? 'M' : 'L'}${(p.day / maxDays) * 100},${100 - ((p.value - rtMin) / rtRange) * 90}`).join(' ')
    : ''
  const rtOneY = 100 - ((1 - rtMin) / rtRange) * 90

  return (
    <div className="flex h-full flex-col bg-card">
      <div className="flex items-center justify-between border-b border-border px-3 py-1.5">
        <div className="flex items-center gap-2">
          <span className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">Timeline</span>
          <span className="text-[11px] text-foreground">Day {day} / {maxDays}</span>
          {/* R_t zone indicator */}
          {snapshot && (
            <span className={cn(
              'ml-2 rounded-sm px-1.5 py-0.5 text-[9px] font-mono font-medium',
              snapshot.global.RtGlobal > 1.1 ? 'bg-red-500/20 text-red-300' :
              snapshot.global.RtGlobal > 0.9 ? 'bg-amber-500/20 text-amber-300' :
              'bg-emerald-500/20 text-emerald-300'
            )}>
              R_t {snapshot.global.RtGlobal > 1.1 ? '↑ expanding' : snapshot.global.RtGlobal > 0.9 ? '≈ threshold' : '↓ receding'}
            </span>
          )}
        </div>
        <div className="flex items-center gap-3 text-[10px] text-muted-foreground">
          <span className="flex items-center gap-1"><span className="inline-block h-1.5 w-3 bg-sky-400" />Incidence</span>
          {baseline && <span className="flex items-center gap-1"><span className="inline-block h-1.5 w-3 border-t border-dashed border-slate-400" />Baseline</span>}
          <span className="flex items-center gap-1"><span className="inline-block h-1.5 w-3 bg-rose-400" />R_t</span>
          <span className="flex items-center gap-1"><span className="inline-block h-0.5 w-3 bg-dashed border-t border-dashed border-emerald-500" />R_t = 1</span>
          {snapshot && !baseline && (
            <button
              onClick={() => computeBaseline()}
              className="ml-1 rounded-sm border border-border px-1.5 py-0.5 text-[9px] font-medium text-muted-foreground hover:bg-accent hover:text-foreground"
              title="Run a no-intervention baseline and overlay its incidence curve"
            >
              + Baseline
            </button>
          )}
          {baseline && (
            <button
              onClick={() => clearBaseline()}
              className="ml-1 rounded-sm border border-border px-1.5 py-0.5 text-[9px] font-medium text-muted-foreground hover:bg-accent hover:text-foreground"
            >
              ✕ Baseline
            </button>
          )}
          <span className="hidden md:inline text-muted-foreground/50">⌨ Space=play · →=step · 1-5=speed</span>
        </div>
      </div>
      <div className="relative flex-1 overflow-hidden px-2 py-1">
        {/* Chart area */}
        <div className="relative h-full w-full">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
            {/* Grid lines */}
            <line x1="0" y1="25" x2="100" y2="25" stroke="rgba(255,255,255,0.05)" strokeWidth="0.2" />
            <line x1="0" y1="50" x2="100" y2="50" stroke="rgba(255,255,255,0.05)" strokeWidth="0.2" />
            <line x1="0" y1="75" x2="100" y2="75" stroke="rgba(255,255,255,0.05)" strokeWidth="0.2" />
            {/* Rt = 1 reference */}
            {rtPath && (
              <line x1="0" y1={rtOneY} x2="100" y2={rtOneY} stroke="rgba(16,185,129,0.5)" strokeWidth="0.3" strokeDasharray="2,1" />
            )}
            {/* Baseline incidence (dashed, behind current) */}
            {baselineIncPath && (
              <path d={baselineIncPath} fill="none" stroke="rgba(148,163,184,0.5)" strokeWidth="0.4" strokeDasharray="2,1.5" vectorEffect="non-scaling-stroke" />
            )}
            {/* Baseline incidence area */}
            {baselineIncPath && baseline && (
              <path d={`${baselineIncPath} L${dayToX(baseline.peakDay)},100 L0,100 Z`} fill="rgba(148,163,184,0.06)" stroke="none" />
            )}
            {/* Incidence area */}
            {incPath && (
              <path d={`${incPath} L${dayToX(day)},100 L0,100 Z`} fill="rgba(56,189,248,0.15)" stroke="none" />
            )}
            {/* Rt line */}
            {rtPath && (
              <path d={rtPath} fill="none" stroke="rgba(244,63,94,0.9)" strokeWidth="0.5" vectorEffect="non-scaling-stroke" />
            )}
            {/* Incidence line */}
            {incPath && (
              <path d={incPath} fill="none" stroke="rgba(56,189,248,0.9)" strokeWidth="0.5" vectorEffect="non-scaling-stroke" />
            )}
            {/* Current day marker */}
            <line x1={dayToX(day)} y1="0" x2={dayToX(day)} y2="100" stroke="rgba(255,255,255,0.4)" strokeWidth="0.4" />
          </svg>

          {/* Event markers (positioned absolutely over the chart) */}
          <div className="absolute inset-0">
            {events.map((e, i) => {
              const meta = EVENT_META[e.type]
              const x = dayToX(e.day)
              // Bulletproof unique key: combine id + day + type + index.
              const key = `${e.id ?? 'evt'}-${e.day}-${e.type}-${i}`
              return (
                <div
                  key={key}
                  className="group absolute -translate-x-1/2"
                  style={{ left: `${x}%`, top: '2px' }}
                  title={e.message}
                >
                  <div className={cn('h-2 w-2 rotate-45 rounded-[1px] border border-black/40', meta.color)} />
                  <div className="pointer-events-none absolute left-1/2 top-3 z-20 hidden -translate-x-1/2 whitespace-nowrap rounded-sm border border-border bg-popover px-2 py-1 text-[10px] text-popover-foreground shadow-lg group-hover:block">
                    <span className="font-mono text-muted-foreground">d{e.day}</span> · {meta.label}
                    <div className="mt-0.5 max-w-xs whitespace-normal text-foreground">{e.message}</div>
                  </div>
                </div>
              )
            })}
          </div>

          {/* X-axis labels */}
          <div className="absolute bottom-0 left-0 right-0 flex justify-between px-1 text-[9px] font-mono text-muted-foreground">
            {[0, 0.25, 0.5, 0.75, 1].map((f) => (
              <span key={f}>{Math.round(f * maxDays)}</span>
            ))}
          </div>
        </div>
      </div>
      {/* Recent events strip */}
      <div className="max-h-20 overflow-y-auto border-t border-border px-3 py-1.5 text-[10px]">
        <div className="font-mono uppercase tracking-wider text-muted-foreground mb-1">Recent events</div>
        {events.length === 0 && <div className="text-muted-foreground">No events yet.</div>}
        {events.slice(-8).reverse().map((e, i) => (
          <div key={`${e.id ?? 'evt'}-${i}-${e.day}`} className="flex items-start gap-2 py-0.5">
            <span className={cn('mt-1 inline-block h-1.5 w-1.5 shrink-0 rounded-full', EVENT_META[e.type].color)} />
            <span className="font-mono text-muted-foreground shrink-0">d{e.day}</span>
            <span className="text-foreground">{e.message}</span>
          </div>
        ))}
      </div>
    </div>
  )
}
