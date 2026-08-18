'use client'

import { useEpiLab } from '@/lib/sim/store'
import { Play, Pause, SkipForward, RotateCcw, Activity, Globe2, Skull, HeartPulse, ShieldCheck } from 'lucide-react'
import type { Speed } from '@/lib/sim/store'
import { cn } from '@/lib/utils'

const SPEEDS: Speed[] = [0.5, 1, 5, 25, 100]

function fmtNum(n: number): string {
  if (!Number.isFinite(n)) return '—'
  if (n >= 1_000_000_000) return `${(n / 1e9).toFixed(2)}B`
  if (n >= 1_000_000) return `${(n / 1e6).toFixed(2)}M`
  if (n >= 10_000) return `${(n / 1e3).toFixed(1)}K`
  if (n >= 1000) return n.toLocaleString(undefined, { maximumFractionDigits: 0 })
  return Math.round(n).toLocaleString()
}

export function TopBar() {
  const snapshot = useEpiLab((s) => s.snapshot)
  const running = useEpiLab((s) => s.running)
  const speed = useEpiLab((s) => s.speed)
  const scenario = useEpiLab((s) => s.scenario)
  const setRunning = useEpiLab((s) => s.setRunning)
  const setSpeed = useEpiLab((s) => s.setSpeed)
  const step = useEpiLab((s) => s.step)
  const reset = useEpiLab((s) => s.reset)
  const start = useEpiLab((s) => s.start)
  const toggleSetup = useEpiLab((s) => s.toggleSetup)
  const toggleInterventions = useEpiLab((s) => s.toggleInterventions)
  const setActiveRightPanel = useEpiLab((s) => s.setActiveRightPanel)
  const setupOpen = useEpiLab((s) => s.setupOpen)
  const interventionsOpen = useEpiLab((s) => s.interventionsOpen)
  const activeRightPanel = useEpiLab((s) => s.activeRightPanel)

  const g = snapshot?.global
  const day = g?.day ?? 0
  const hasEngine = !!snapshot

  return (
    <header className="flex h-12 items-center justify-between border-b border-border bg-card px-3 text-sm">
      {/* Brand + scenario */}
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-sm bg-primary text-primary-foreground">
            <Activity className="h-4 w-4" />
          </div>
          <div className="flex flex-col leading-none">
            <span className="font-mono text-[13px] font-semibold tracking-tight">EpiLab</span>
            <span className="text-[9px] uppercase tracking-wider text-muted-foreground">Epidemiology Sandbox</span>
          </div>
        </div>
        <div className="hidden items-center gap-2 border-l border-border pl-3 md:flex">
          <span className="text-[10px] uppercase tracking-wider text-muted-foreground">Scenario</span>
          <span className="font-medium">{scenario.name}</span>
          <span className="rounded-sm border border-amber-500/30 bg-amber-950/40 px-1.5 py-0.5 text-[9px] uppercase tracking-wider text-amber-200/80">{scenario.difficulty}</span>
        </div>
      </div>

      {/* Live metrics */}
      <div className="hidden items-center gap-4 lg:flex">
        <Metric label="Day" value={String(day)} icon={<Globe2 className="h-3.5 w-3.5" />} />
        <Metric label="Active" value={fmtNum(g?.infectious ?? 0)} icon={<Activity className="h-3.5 w-3.5" />} tone={g && g.infectious > 0 ? 'warn' : 'muted'} />
        <Metric label="Total cases" value={fmtNum(g?.totalCases ?? 0)} icon={<HeartPulse className="h-3.5 w-3.5" />} />
        <Metric label="Deaths" value={fmtNum(g?.totalDeaths ?? 0)} icon={<Skull className="h-3.5 w-3.5" />} tone={g && g.totalDeaths > 0 ? 'danger' : 'muted'} />
        <Metric label="Vaccinated" value={fmtNum(g?.vaccinated ?? 0)} icon={<ShieldCheck className="h-3.5 w-3.5" />} tone="ok" />
        <div className="flex items-center gap-2 border-l border-border pl-4">
          <span className="text-[10px] uppercase tracking-wider text-muted-foreground">R_t</span>
          <span className={cn('font-mono text-base font-semibold', g && g.RtGlobal > 1 ? 'text-red-400' : g && g.RtGlobal > 0.5 ? 'text-amber-300' : 'text-emerald-400')}>
            {g ? g.RtGlobal.toFixed(2) : '—'}
          </span>
        </div>
      </div>

      {/* Controls */}
      <div className="flex items-center gap-1">
        {!hasEngine ? (
          <button
            onClick={start}
            className="flex h-8 items-center gap-1.5 rounded-sm bg-primary px-3 text-xs font-medium text-primary-foreground hover:bg-primary/90"
          >
            <Play className="h-3.5 w-3.5" /> Start outbreak
          </button>
        ) : (
          <>
            <button
              onClick={() => setRunning(!running)}
              className="flex h-8 w-8 items-center justify-center rounded-sm bg-primary text-primary-foreground hover:bg-primary/90"
              title={running ? 'Pause (Space)' : 'Play (Space)'}
            >
              {running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            </button>
            <button
              onClick={step}
              disabled={running}
              className="flex h-8 w-8 items-center justify-center rounded-sm border border-border text-foreground hover:bg-accent disabled:opacity-40"
              title="Step one day (→)"
            >
              <SkipForward className="h-4 w-4" />
            </button>
            <button
              onClick={reset}
              className="flex h-8 w-8 items-center justify-center rounded-sm border border-border text-foreground hover:bg-accent"
              title="Reset simulation"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            <div className="mx-1 h-6 w-px bg-border" />
            <div className="flex items-center gap-0.5 rounded-sm border border-border p-0.5">
              {SPEEDS.map((s) => (
                <button
                  key={s}
                  onClick={() => setSpeed(s)}
                  disabled={!hasEngine}
                  className={cn(
                    'rounded-[2px] px-1.5 py-1 font-mono text-[11px] tabular-nums',
                    speed === s
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:bg-accent hover:text-foreground',
                    'disabled:opacity-40'
                  )}
                  title={`${s}× speed`}
                >
                  {s}×
                </button>
              ))}
            </div>
          </>
        )}
        <div className="mx-1 h-6 w-px bg-border" />
        <div className="flex items-center gap-0.5">
          <PanelToggle label="Setup" active={setupOpen} onClick={() => toggleSetup()} />
          <PanelToggle label="Interventions" active={interventionsOpen} onClick={() => toggleInterventions()} />
          <div className="mx-1 h-6 w-px bg-border" />
          <PanelToggle label="Inspector" active={activeRightPanel === 'inspector'} onClick={() => setActiveRightPanel('inspector')} />
          <PanelToggle label="Why?" active={activeRightPanel === 'why'} onClick={() => setActiveRightPanel('why')} accent />
          <PanelToggle label="Science" active={activeRightPanel === 'science'} onClick={() => setActiveRightPanel('science')} />
          <PanelToggle label="MC·Sweep" active={activeRightPanel === 'montecarlo'} onClick={() => setActiveRightPanel('montecarlo')} accent accentColor="fuchsia" />
          <PanelToggle label="Agents" active={activeRightPanel === 'agents'} onClick={() => setActiveRightPanel('agents')} accent accentColor="cyan" />
          <PanelToggle label="Experiments" active={activeRightPanel === 'experiments'} onClick={() => setActiveRightPanel('experiments')} />
        </div>
      </div>
    </header>
  )
}

function Metric({ label, value, icon, tone = 'muted' }: { label: string; value: string; icon?: React.ReactNode; tone?: 'muted' | 'warn' | 'danger' | 'ok' }) {
  const color =
    tone === 'danger' ? 'text-red-400'
    : tone === 'warn' ? 'text-amber-300'
    : tone === 'ok' ? 'text-emerald-400'
    : 'text-foreground'
  return (
    <div className="flex items-center gap-1.5">
      <span className="text-muted-foreground">{icon}</span>
      <div className="flex flex-col leading-none">
        <span className="text-[9px] uppercase tracking-wider text-muted-foreground">{label}</span>
        <span className={cn('font-mono text-[13px] font-medium tabular-nums', color)}>{value}</span>
      </div>
    </div>
  )
}

function PanelToggle({ label, active, onClick, accent = false, accentColor = 'amber' }: { label: string; active: boolean; onClick: () => void; accent?: boolean; accentColor?: 'amber' | 'fuchsia' | 'cyan' }) {
  const accentActiveClass = accentColor === 'fuchsia' ? 'bg-fuchsia-500/20 text-fuchsia-200'
    : accentColor === 'cyan' ? 'bg-cyan-500/20 text-cyan-200'
    : 'bg-amber-500/20 text-amber-200'
  return (
    <button
      onClick={onClick}
      className={cn(
        'rounded-sm px-2 py-1 text-[11px] font-medium transition-colors',
        active
          ? accent
            ? accentActiveClass
            : 'bg-accent text-accent-foreground'
          : 'text-muted-foreground hover:bg-accent hover:text-foreground',
      )}
    >
      {label}
    </button>
  )
}
