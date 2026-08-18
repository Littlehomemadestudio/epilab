'use client'

import * as React from 'react'
import { useEpiLab } from '@/lib/sim/store'
import { evaluateObjectives } from '@/lib/sim/scenarios'
import { Target, CheckCircle2, Circle, Trophy, X } from 'lucide-react'
import { cn } from '@/lib/utils'

function fmt(n: number, format: 'count' | 'percent' | 'days' | 'cost'): string {
  if (format === 'percent') return `${(n * 100).toFixed(1)}%`
  if (format === 'days') return `d${n.toFixed(0)}`
  if (format === 'cost') return n.toFixed(0)
  if (n >= 1_000_000_000) return `${(n / 1e9).toFixed(2)}B`
  if (n >= 1_000_000) return `${(n / 1e6).toFixed(2)}M`
  if (n >= 10_000) return `${(n / 1e3).toFixed(1)}K`
  return Math.round(n).toLocaleString()
}

export function ObjectiveBar() {
  const snapshot = useEpiLab((s) => s.snapshot)
  const scenario = useEpiLab((s) => s.scenario)
  const [showCompletion, setShowCompletion] = React.useState(false)
  const prevAchieved = React.useRef(false)

  const result = snapshot && scenario.objectives.length > 0
    ? evaluateObjectives(scenario, snapshot)
    : null

  // Show completion modal when all objectives are first achieved
  React.useEffect(() => {
    if (result && result.achieved && !prevAchieved.current) {
      setShowCompletion(true)
    }
    if (result) prevAchieved.current = result.achieved
  }, [result?.achieved])

  if (!result) return null

  return (
    <>
      <div className="flex h-7 shrink-0 items-center gap-2 border-b border-border bg-muted/20 px-3 text-[11px]">
        <Target className="h-3.5 w-3.5 text-amber-300 shrink-0" />
        <span className="font-mono uppercase tracking-wider text-muted-foreground shrink-0">Objective</span>
        <div className="flex flex-1 items-center gap-2 overflow-hidden">
          {/* Progress bar */}
          <div className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
            <div
              className={cn(
                'absolute inset-y-0 left-0 transition-all duration-500',
                result.achieved ? 'bg-emerald-500' : 'bg-amber-400',
              )}
              style={{ width: `${result.progress * 100}%` }}
            />
          </div>
          {/* Condition chips */}
          <div className="flex shrink-0 items-center gap-1.5">
            {result.conditions.map((c, i) => (
              <span
                key={i}
                className={cn(
                  'flex items-center gap-1 rounded-sm border px-1.5 py-0.5 text-[10px] font-medium',
                  c.met
                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                    : 'border-border bg-background text-muted-foreground',
                )}
                title={c.label}
              >
                {c.met ? <CheckCircle2 className="h-2.5 w-2.5" /> : <Circle className="h-2.5 w-2.5" />}
                <span className="hidden sm:inline">{c.label}</span>
                <span className="font-mono">
                  {fmt(c.current, c.format)}/{c.format === 'percent' ? `${c.threshold * 100}%` : fmt(c.threshold, c.format)}
                </span>
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Completion modal */}
      {showCompletion && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm" onClick={() => setShowCompletion(false)}>
          <div className="relative w-full max-w-md rounded-md border border-emerald-500/40 bg-card p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <button
              onClick={() => setShowCompletion(false)}
              className="absolute right-3 top-3 text-muted-foreground hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
            <div className="flex flex-col items-center text-center">
              <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500/20">
                <Trophy className="h-7 w-7 text-emerald-400" />
              </div>
              <h2 className="text-lg font-bold text-foreground">Objectives Achieved!</h2>
              <p className="mt-1 text-sm text-muted-foreground">{scenario.name} — Day {snapshot.day}</p>
              <div className="mt-4 w-full space-y-1.5">
                {result.conditions.map((c, i) => (
                  <div key={i} className="flex items-center justify-between rounded-sm border border-emerald-500/30 bg-emerald-950/20 px-3 py-1.5 text-xs">
                    <span className="flex items-center gap-1.5 text-foreground">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                      {c.label}
                    </span>
                    <span className="font-mono text-emerald-300">
                      {fmt(c.current, c.format)}
                    </span>
                  </div>
                ))}
              </div>
              <div className="mt-4 rounded-sm border border-border bg-muted/30 p-2 text-[10px] text-muted-foreground">
                <span className="font-mono text-foreground">{scenario.name}</span> · Day {snapshot.day} · R_t = {snapshot.global.RtGlobal.toFixed(2)} · {Math.round(snapshot.global.totalCases).toLocaleString()} cases · {Math.round(snapshot.global.totalDeaths).toLocaleString()} deaths
              </div>
              <p className="mt-3 text-[11px] text-muted-foreground">
                Save this experiment to compare against alternative strategies.
              </p>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
