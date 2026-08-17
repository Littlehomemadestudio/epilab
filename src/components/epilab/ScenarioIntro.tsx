'use client'

import * as React from 'react'
import { useEpiLab } from '@/lib/sim/store'
import { SCENARIOS } from '@/lib/sim/scenarios'
import { Activity, Globe2, Beaker, Microscope, Sparkles, ChevronRight, X, Target, ArrowRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'

const INTRO_SEEN_KEY = 'epilab:intro-seen-v1'

export function ScenarioIntro() {
  const [open, setOpen] = React.useState(false)
  const scenario = useEpiLab((s) => s.scenario)
  const setScenario = useEpiLab((s) => s.setScenario)
  const start = useEpiLab((s) => s.start)
  const toggleSetup = useEpiLab((s) => s.toggleSetup)
  const setActiveRightPanel = useEpiLab((s) => s.setActiveRightPanel)

  React.useEffect(() => {
    if (typeof window === 'undefined') return
    try {
      const seen = window.localStorage.getItem(INTRO_SEEN_KEY)
      if (!seen) setOpen(true)
    } catch { /* localStorage unavailable */ }
  }, [])

  const dismiss = () => {
    try { window.localStorage.setItem(INTRO_SEEN_KEY, '1') } catch { /* ignore */ }
    setOpen(false)
  }

  const begin = (scenarioId?: string) => {
    if (scenarioId) setScenario(scenarioId)
    dismiss()
    setTimeout(() => start(), 60)
  }

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm" onClick={dismiss}>
      <div
        className="relative w-full max-w-3xl rounded-md border border-border bg-card shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close button */}
        <button
          onClick={dismiss}
          className="absolute right-2 top-2 z-10 flex h-7 w-7 items-center justify-center rounded-sm text-muted-foreground hover:bg-accent hover:text-foreground"
          aria-label="Close intro"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Header band */}
        <div className="relative overflow-hidden rounded-t-md border-b border-border bg-gradient-to-br from-emerald-950/40 via-card to-card px-6 py-5">
          <div className="pointer-events-none absolute inset-0 opacity-[0.04]" style={{
            backgroundImage: 'radial-gradient(circle at 20% 50%, rgba(255,160,40,0.4) 0%, transparent 40%), radial-gradient(circle at 80% 50%, rgba(56,189,248,0.4) 0%, transparent 40%)',
          }} />
          <div className="relative flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-sm bg-primary text-primary-foreground">
              <Activity className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight">EpiLab</h1>
              <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Scientific Global Epidemiology Sandbox · v0.2</p>
            </div>
          </div>
          <p className="relative mt-3 text-sm text-foreground/90">
            A global outbreak simulation on the surface, a real computational epidemiology engine underneath, and a scientific laboratory beneath that. Every number you see is computed by the model — nothing is faked.
          </p>
        </div>

        {/* Body */}
        <div className="max-h-[70vh] overflow-y-auto px-6 py-4">
          {/* How it works */}
          <div className="mb-4">
            <div className="mb-2 flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-muted-foreground">
              <Sparkles className="h-3.5 w-3.5 text-amber-300" /> The loop
            </div>
            <div className="flex flex-wrap items-center gap-1 text-[11px]">
              {['Observe', 'Experiment', 'Simulate', 'Investigate', 'Understand', 'Try Again'].map((step, i, arr) => (
                <React.Fragment key={step}>
                  <span className="rounded-sm border border-border bg-background px-2 py-1 font-mono uppercase tracking-wider text-foreground">{step}</span>
                  {i < arr.length - 1 && <ArrowRight className="h-3 w-3 text-muted-foreground" />}
                </React.Fragment>
              ))}
            </div>
          </div>

          {/* Choose a scenario */}
          <div className="mb-4">
            <div className="mb-2 flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-muted-foreground">
              <Target className="h-3.5 w-3.5 text-emerald-300" /> Choose a starting scenario
            </div>
            <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
              {SCENARIOS.map((s) => (
                <button
                  key={s.id}
                  onClick={() => begin(s.id)}
                  className={cn(
                    'group rounded-sm border p-3 text-left transition-colors',
                    scenario.id === s.id
                      ? 'border-primary bg-primary/10'
                      : 'border-border hover:border-primary/40 hover:bg-accent',
                  )}
                >
                  <div className="flex items-center justify-between">
                    <div className="text-xs font-semibold text-foreground">{s.name}</div>
                    <span className={cn(
                      'rounded-[2px] px-1 py-0.5 text-[9px] uppercase tracking-wider',
                      s.difficulty === 'introductory' && 'bg-emerald-500/20 text-emerald-300',
                      s.difficulty === 'standard' && 'bg-sky-500/20 text-sky-300',
                      s.difficulty === 'advanced' && 'bg-amber-500/20 text-amber-300',
                      s.difficulty === 'sandbox' && 'bg-fuchsia-500/20 text-fuchsia-300',
                    )}>{s.difficulty}</span>
                  </div>
                  <div className="mt-1 text-[11px] italic text-muted-foreground">{s.tagline}</div>
                  <div className="mt-1.5 text-[10px] text-foreground/80">{s.objective}</div>
                  <div className="mt-2 flex items-center gap-1 text-[10px] font-medium text-primary opacity-0 group-hover:opacity-100">
                    Start <ChevronRight className="h-3 w-3" />
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Three-layer accessibility */}
          <div className="mb-4 rounded-sm border border-amber-500/30 bg-amber-950/20 p-3">
            <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-amber-200/80">
              <Microscope className="h-3.5 w-3.5" /> Same simulation, three depths
            </div>
            <ul className="space-y-1 text-[11px] text-amber-100/90">
              <li><b className="text-amber-50">A teenager sees:</b> "2,481 infected" — case counts that make the outbreak tangible.</li>
              <li><b className="text-amber-50">An intermediate user sees:</b> "R_t = 1.84" — the effective reproduction number driving growth.</li>
              <li><b className="text-amber-50">An advanced student sees:</b> "β = 0.31, γ = 0.14, SEIR, RK4, seed #184729" — the underlying model parameters.</li>
            </ul>
            <p className="mt-1.5 text-[10px] text-amber-200/70">All three are looking at the <b>same underlying simulation</b>. Switch between them with the right-column tabs (Inspect / Why? / Science / MC·Sweep / Experiments).</p>
          </div>

          {/* Caveat */}
          <div className="rounded-sm border border-border bg-muted/30 p-2.5 text-[10px] text-muted-foreground">
            <b className="text-foreground">SIMULATED DATA · SYNTHETIC POPULATION · MODEL ASSUMPTIONS · EDUCATIONAL SIMULATION.</b> EpiLab is a research-grade sandbox, not a real-world pandemic forecasting system. All parameters are educational baselines. See the Science panel for assumptions and limitations.
          </div>
        </div>

        {/* Footer actions */}
        <div className="flex items-center justify-between border-t border-border px-6 py-3">
          <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
            <Globe2 className="h-3 w-3" /> 60 simulated regions · ~6.6B synthetic people · SEIR + RK4
          </div>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" className="h-8 text-[11px]" onClick={() => { dismiss(); toggleSetup(true) }}>
              <Beaker className="mr-1 h-3.5 w-3.5" /> Configure first
            </Button>
            <Button size="sm" className="h-8 text-[11px]" onClick={() => begin()}>
              <Activity className="mr-1 h-3.5 w-3.5" /> Start outbreak
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
