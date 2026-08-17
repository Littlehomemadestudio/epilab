'use client'

import * as React from 'react'
import { useEpiLab } from '@/lib/sim/store'
import { runMonteCarlo, runParameterSweep, SWEEPABLE_PARAMS } from '@/lib/sim/monteCarlo'
import type { MonteCarloResult, SweepPoint } from '@/lib/sim/monteCarlo'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Button } from '@/components/ui/button'
import { Slider } from '@/components/ui/slider'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Dna, FlaskConical, Play, Loader2, BarChart3, TrendingUp } from 'lucide-react'
import { cn } from '@/lib/utils'

type Mode = 'monteCarlo' | 'sweep'

function fmt(n: number): string {
  if (!Number.isFinite(n)) return '—'
  if (n >= 1_000_000_000) return `${(n / 1e9).toFixed(2)}B`
  if (n >= 1_000_000) return `${(n / 1e6).toFixed(2)}M`
  if (n >= 10_000) return `${(n / 1e3).toFixed(1)}K`
  return Math.round(n).toLocaleString()
}

export function MonteCarloPanel() {
  const snapshot = useEpiLab((s) => s.snapshot)
  const config = useEpiLab((s) => s.config)
  const scenario = useEpiLab((s) => s.scenario)
  const pendingInterventions = useEpiLab((s) => s.pendingInterventions)

  const [mode, setMode] = React.useState<Mode>('monteCarlo')
  const [n, setN] = React.useState(16)
  const [maxDays, setMaxDays] = React.useState(180)
  const [sweepParam, setSweepParam] = React.useState<keyof typeof config.pathogen>('beta')
  const [sweepValues, setSweepValues] = React.useState<number[]>([0.2, 0.35, 0.5, 0.65, 0.8])
  const [running, setRunning] = React.useState(false)
  const [progress, setProgress] = React.useState({ done: 0, total: 0 })
  const [mcResult, setMcResult] = React.useState<MonteCarloResult | null>(null)
  const [sweepResult, setSweepResult] = React.useState<SweepPoint[] | null>(null)

  // Yield to UI between runs by using setTimeout chain.
  const runChunked = React.useCallback(async (
    total: number,
    step: (i: number) => void,
  ) => {
    for (let i = 0; i < total; i++) {
      step(i)
      setProgress({ done: i + 1, total })
      // Yield every 4 runs to keep the UI responsive.
      if (i % 4 === 3) await new Promise((r) => setTimeout(r, 0))
    }
  }, [])

  const runMc = React.useCallback(async () => {
    setRunning(true)
    setMcResult(null)
    setProgress({ done: 0, total: n })
    // Defer to next tick so the loading state renders.
    await new Promise((r) => setTimeout(r, 50))
    const result = runMonteCarlo(scenario, { ...config, maxDays, stochastic: true }, pendingInterventions, n, (d, t) => setProgress({ done: d, total: t }))
    setMcResult(result)
    setRunning(false)
  }, [scenario, config, maxDays, n, pendingInterventions])

  const runSweep = React.useCallback(async () => {
    setRunning(true)
    setSweepResult(null)
    setProgress({ done: 0, total: sweepValues.length })
    await new Promise((r) => setTimeout(r, 50))
    const result = runParameterSweep(scenario, { ...config, maxDays }, pendingInterventions, sweepParam, sweepValues, (d, t) => setProgress({ done: d, total: t }))
    setSweepResult(result)
    setRunning(false)
  }, [scenario, config, maxDays, pendingInterventions, sweepParam, sweepValues])

  const sweepParamMeta = SWEEPABLE_PARAMS.find((p) => p.key === sweepParam)!

  // Edit sweep values as a comma-separated list
  const [sweepValuesText, setSweepValuesText] = React.useState(sweepValues.join(', '))
  React.useEffect(() => {
    const parsed = sweepValuesText.split(/[,\s]+/).map((s) => parseFloat(s)).filter((v) => !isNaN(v))
    if (parsed.length > 0) setSweepValues(parsed)
  }, [sweepValuesText])

  return (
    <div className="flex h-full flex-col bg-card">
      <div className="flex items-center justify-between border-b border-border px-3 py-2">
        <div className="flex items-center gap-2">
          <Dna className="h-4 w-4 text-fuchsia-400" />
          <span className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">Monte Carlo · Sweep</span>
        </div>
        <span className="rounded-sm border border-fuchsia-500/30 bg-fuchsia-950/40 px-1.5 py-0.5 text-[9px] uppercase tracking-wider text-fuchsia-200/80">Research</span>
      </div>

      <ScrollArea className="flex-1">
        <div className="space-y-3 p-3">
          {/* Mode switcher */}
          <div className="grid grid-cols-2 gap-1 rounded-sm border border-border p-0.5">
            <button
              onClick={() => setMode('monteCarlo')}
              className={cn('flex items-center justify-center gap-1.5 rounded-[2px] px-2 py-1.5 text-[11px] font-medium transition-colors',
                mode === 'monteCarlo' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground')}
            >
              <Dna className="h-3 w-3" /> Monte Carlo
            </button>
            <button
              onClick={() => setMode('sweep')}
              className={cn('flex items-center justify-center gap-1.5 rounded-[2px] px-2 py-1.5 text-[11px] font-medium transition-colors',
                mode === 'sweep' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground')}
            >
              <TrendingUp className="h-3 w-3" /> Parameter Sweep
            </button>
          </div>

          {/* Mode description */}
          <div className="rounded-sm bg-muted/40 p-2 text-[10px] text-muted-foreground">
            {mode === 'monteCarlo' ? (
              <>Run <b className="text-foreground">N</b> simulations with different random seeds (same config). Reveals the distribution of plausible outcomes given stochastic uncertainty. Uses the current scenario, pathogen, and armed interventions.</>
            ) : (
              <>Sweep a single pathogen parameter across multiple values (same seed). Reveals how sensitive the outcome is to that parameter — e.g. how does total deaths change as β varies?</>
            )}
          </div>

          {/* Common: horizon */}
          <div>
            <div className="flex items-center justify-between">
              <Label className="text-[11px] text-foreground">Horizon (days)</Label>
              <span className="font-mono text-[11px] text-foreground">{maxDays}</span>
            </div>
            <Slider value={[maxDays]} min={30} max={365} step={15} onValueChange={(v) => setMaxDays(v[0])} className="mt-1" />
            <div className="mt-1 text-[10px] text-muted-foreground">Shorter = faster runs. 180d is enough to see the outbreak peak for most pathogens.</div>
          </div>

          {mode === 'monteCarlo' ? (
            <div>
              <div className="flex items-center justify-between">
                <Label className="text-[11px] text-foreground">Number of runs (N)</Label>
                <span className="font-mono text-[11px] text-foreground">{n}</span>
              </div>
              <Slider value={[n]} min={4} max={48} step={4} onValueChange={(v) => setN(v[0])} className="mt-1" />
              <div className="mt-1 text-[10px] text-muted-foreground">More runs = tighter distribution estimate. 16 is a good default; 48 gives smooth histograms.</div>
            </div>
          ) : (
            <>
              <div>
                <Label className="text-[10px] uppercase tracking-wider text-muted-foreground">Parameter to sweep</Label>
                <Select value={sweepParam} onValueChange={(v: any) => setSweepParam(v)}>
                  <SelectTrigger className="mt-1 h-8 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {SWEEPABLE_PARAMS.map((p) => (
                      <SelectItem key={p.key} value={p.key}>
                        <span className="text-xs">{p.label}</span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-[10px] uppercase tracking-wider text-muted-foreground">Values (comma-separated)</Label>
                <input
                  type="text"
                  value={sweepValuesText}
                  onChange={(e) => setSweepValuesText(e.target.value)}
                  className="mt-1 h-8 w-full rounded-sm border border-border bg-background px-2 font-mono text-[11px]"
                />
                <div className="mt-1 text-[10px] text-muted-foreground">Range: {sweepParamMeta.min} to {sweepParamMeta.max}. {sweepValues.length} values → {sweepValues.length} runs.</div>
              </div>
            </>
          )}

          {/* Run button */}
          <Button
            onClick={mode === 'monteCarlo' ? runMc : runSweep}
            disabled={running}
            className="h-9 w-full text-xs"
          >
            {running ? (
              <><Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" /> Running… {progress.done}/{progress.total}</>
            ) : (
              <><Play className="mr-1 h-3.5 w-3.5" /> Run {mode === 'monteCarlo' ? `${n} simulations` : `${sweepValues.length} sweep points`}</>
            )}
          </Button>

          {/* Progress bar */}
          {running && (
            <div className="h-1 overflow-hidden rounded-full bg-muted">
              <div className="h-full bg-fuchsia-500 transition-all" style={{ width: `${progress.total > 0 ? (progress.done / progress.total) * 100 : 0}%` }} />
            </div>
          )}

          {/* Results */}
          {mode === 'monteCarlo' && mcResult && (
            <MonteCarloResults result={mcResult} />
          )}
          {mode === 'sweep' && sweepResult && (
            <SweepResults points={sweepResult} paramName={sweepParamMeta.label} paramFmt={sweepParamMeta.fmt} />
          )}

          {!mcResult && !sweepResult && !running && (
            <div className="rounded-sm border border-dashed border-border p-4 text-center text-[11px] text-muted-foreground">
              <FlaskConical className="mx-auto mb-2 h-5 w-5 opacity-50" />
              Configure parameters above and click <b>Run</b> to generate the distribution. Results will appear here.
            </div>
          )}

          {/* Caveat */}
          <div className="rounded-sm border border-amber-500/30 bg-amber-950/30 p-2 text-[10px] text-amber-200/80">
            <b className="text-amber-100">SIMULATED DATA.</b> Outcomes reflect the configured pathogen and parameters, not real-world forecasts. Monte Carlo reveals model sensitivity to stochastic noise; parameter sweeps reveal sensitivity to a single lever. Both are educational.
          </div>
        </div>
      </ScrollArea>
    </div>
  )
}

function MonteCarloResults({ result }: { result: MonteCarloResult }) {
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-muted-foreground">
        <BarChart3 className="h-3.5 w-3.5" /> Outcome distribution ({result.n} runs)
      </div>

      <Histogram
        title="Total cases"
        unit=""
        stats={result.stats.totalCases}
        color="bg-sky-400"
      />
      <Histogram
        title="Total deaths"
        unit=""
        stats={result.stats.totalDeaths}
        color="bg-red-500"
      />
      <Histogram
        title="Peak infections"
        unit=""
        stats={result.stats.peakInfections}
        color="bg-amber-400"
      />
      <Histogram
        title="Peak day"
        unit="d"
        stats={result.stats.peakDay}
        color="bg-fuchsia-400"
      />
      <Histogram
        title="Regions affected"
        unit=""
        stats={result.stats.infectedRegions}
        color="bg-emerald-400"
      />

      {/* Summary table */}
      <div className="rounded-sm border border-border">
        <table className="w-full text-[10px]">
          <thead className="bg-muted/40">
            <tr>
              <th className="px-2 py-1.5 text-left font-mono uppercase tracking-wider text-muted-foreground">Metric</th>
              <th className="px-2 py-1.5 text-right font-mono uppercase tracking-wider text-muted-foreground">min</th>
              <th className="px-2 py-1.5 text-right font-mono uppercase tracking-wider text-muted-foreground">median</th>
              <th className="px-2 py-1.5 text-right font-mono uppercase tracking-wider text-muted-foreground">max</th>
              <th className="px-2 py-1.5 text-right font-mono uppercase tracking-wider text-muted-foreground">±σ</th>
            </tr>
          </thead>
          <tbody>
            <SummaryRow label="Total cases" stats={result.stats.totalCases} fmt={fmt} />
            <SummaryRow label="Total deaths" stats={result.stats.totalDeaths} fmt={fmt} />
            <SummaryRow label="Peak infections" stats={result.stats.peakInfections} fmt={fmt} />
            <SummaryRow label="Peak day" stats={result.stats.peakDay} fmt={(v) => `d${v.toFixed(0)}`} />
            <SummaryRow label="Infected regions" stats={result.stats.infectedRegions} fmt={(v) => v.toFixed(0)} />
            <SummaryRow label="Final R_t" stats={result.stats.finalRt} fmt={(v) => v.toFixed(2)} />
          </tbody>
        </table>
      </div>

      <div className="text-[10px] text-muted-foreground">
        Config: seed base {result.config.seed} · pathogen {result.config.pathogen.name} · horizon {result.config.maxDays}d · {result.runs.length} runs.
      </div>
    </div>
  )
}

function Histogram({ title, unit, stats, color }: { title: string; unit: string; stats: import('@/lib/sim/monteCarlo').DistributionStats; color: string }) {
  // Build a simple histogram with 8-12 bins.
  const values = stats.values
  const min = stats.min
  const max = stats.max
  const bins = 10
  const binSize = (max - min) / bins || 1
  const counts: number[] = new Array(bins).fill(0)
  for (const v of values) {
    const idx = Math.min(bins - 1, Math.floor((v - min) / binSize))
    counts[idx]++
  }
  const maxCount = Math.max(...counts, 1)
  return (
    <div className="rounded-sm border border-border bg-background p-2">
      <div className="flex items-center justify-between text-[10px]">
        <span className="font-mono uppercase tracking-wider text-muted-foreground">{title}</span>
        <span className="font-mono text-foreground">{fmt(stats.median)} <span className="text-muted-foreground">median</span></span>
      </div>
      <div className="mt-1.5 flex h-12 items-end gap-0.5">
        {counts.map((c, i) => (
          <div
            key={i}
            className={cn('flex-1 rounded-t-[1px]', color)}
            style={{ height: `${(c / maxCount) * 100}%`, opacity: 0.4 + 0.6 * (c / maxCount) }}
            title={`${(min + i * binSize).toFixed(0)}–${(min + (i + 1) * binSize).toFixed(0)}${unit}: ${c} runs`}
          />
        ))}
      </div>
      <div className="mt-0.5 flex justify-between text-[9px] font-mono text-muted-foreground">
        <span>{fmt(min)}{unit}</span>
        <span>{fmt(max)}{unit}</span>
      </div>
      {/* Percentile markers */}
      <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[9px] text-muted-foreground">
        <span>P10: <span className="font-mono text-foreground">{fmt(stats.p10)}</span></span>
        <span>P25: <span className="font-mono text-foreground">{fmt(stats.p25)}</span></span>
        <span>P75: <span className="font-mono text-foreground">{fmt(stats.p75)}</span></span>
        <span>P90: <span className="font-mono text-foreground">{fmt(stats.p90)}</span></span>
        <span>μ: <span className="font-mono text-foreground">{fmt(stats.mean)}</span></span>
        <span>σ: <span className="font-mono text-foreground">{fmt(stats.stddev)}</span></span>
      </div>
    </div>
  )
}

function SummaryRow({ label, stats, fmt: fmtFn }: { label: string; stats: import('@/lib/sim/monteCarlo').DistributionStats; fmt: (v: number) => string }) {
  return (
    <tr className="border-t border-border/50">
      <td className="px-2 py-1.5 text-muted-foreground">{label}</td>
      <td className="px-2 py-1.5 text-right font-mono text-foreground">{fmtFn(stats.min)}</td>
      <td className="px-2 py-1.5 text-right font-mono text-foreground">{fmtFn(stats.median)}</td>
      <td className="px-2 py-1.5 text-right font-mono text-foreground">{fmtFn(stats.max)}</td>
      <td className="px-2 py-1.5 text-right font-mono text-muted-foreground">±{fmtFn(stats.stddev)}</td>
    </tr>
  )
}

function SweepResults({ points, paramName, paramFmt }: { points: SweepPoint[]; paramName: string; paramFmt: (v: number) => string }) {
  // Outcome variables to chart vs swept param.
  const metrics: Array<{ key: keyof SweepPoint['summary']; label: string; color: string; fmt: (v: number) => string }> = [
    { key: 'totalCases', label: 'Total cases', color: 'stroke-sky-400', fmt },
    { key: 'totalDeaths', label: 'Total deaths', color: 'stroke-red-500', fmt },
    { key: 'peakInfections', label: 'Peak infections', color: 'stroke-amber-400', fmt },
    { key: 'infectedRegions', label: 'Regions affected', color: 'stroke-emerald-400', fmt: (v) => v.toFixed(0) },
  ]
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-muted-foreground">
        <TrendingUp className="h-3.5 w-3.5" /> Sensitivity: {paramName}
      </div>
      {metrics.map((m) => {
        const values = points.map((p) => p.summary[m.key] as number)
        const maxV = Math.max(...values, 1)
        const minV = 0
        const xMin = points[0].value
        const xMax = points[points.length - 1].value
        const xRange = xMax - xMin || 1
        // Build polyline
        const path = points.map((p, i) => {
          const x = ((p.value - xMin) / xRange) * 100
          const y = 100 - ((p.summary[m.key] as number - minV) / (maxV - minV)) * 90
          return `${i === 0 ? 'M' : 'L'}${x},${y}`
        }).join(' ')
        return (
          <div key={m.key} className="rounded-sm border border-border bg-background p-2">
            <div className="flex items-center justify-between text-[10px]">
              <span className="font-mono uppercase tracking-wider text-muted-foreground">{m.label}</span>
              <span className="font-mono text-foreground">peak {m.fmt(maxV)}</span>
            </div>
            <div className="relative mt-1 h-20">
              <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
                <line x1="0" y1="50" x2="100" y2="50" stroke="rgba(255,255,255,0.05)" strokeWidth="0.2" />
                <line x1="0" y1="100" x2="100" y2="100" stroke="rgba(255,255,255,0.2)" strokeWidth="0.3" />
                <path d={path} fill="none" className={m.color} strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
                {points.map((p, i) => {
                  const x = ((p.value - xMin) / xRange) * 100
                  const y = 100 - ((p.summary[m.key] as number - minV) / (maxV - minV)) * 90
                  return <circle key={i} cx={x} cy={y} r="1" fill="currentColor" className={m.color} vectorEffect="non-scaling-stroke" />
                })}
              </svg>
            </div>
            <div className="mt-1 flex justify-between text-[9px] font-mono text-muted-foreground">
              <span>{paramFmt(points[0].value)}</span>
              <span>{paramFmt(points[points.length - 1].value)}</span>
            </div>
          </div>
        )
      })}
      <div className="rounded-sm border border-border">
        <table className="w-full text-[10px]">
          <thead className="bg-muted/40">
            <tr>
              <th className="px-2 py-1.5 text-left font-mono uppercase tracking-wider text-muted-foreground">Value</th>
              <th className="px-2 py-1.5 text-right font-mono uppercase tracking-wider text-muted-foreground">Cases</th>
              <th className="px-2 py-1.5 text-right font-mono uppercase tracking-wider text-muted-foreground">Deaths</th>
              <th className="px-2 py-1.5 text-right font-mono uppercase tracking-wider text-muted-foreground">Peak</th>
              <th className="px-2 py-1.5 text-right font-mono uppercase tracking-wider text-muted-foreground">Regions</th>
            </tr>
          </thead>
          <tbody>
            {points.map((p, i) => (
              <tr key={i} className="border-t border-border/50">
                <td className="px-2 py-1.5 font-mono text-foreground">{paramFmt(p.value)}</td>
                <td className="px-2 py-1.5 text-right font-mono text-foreground">{fmt(p.summary.totalCases)}</td>
                <td className="px-2 py-1.5 text-right font-mono text-foreground">{fmt(p.summary.totalDeaths)}</td>
                <td className="px-2 py-1.5 text-right font-mono text-foreground">{fmt(p.summary.peakInfections)}</td>
                <td className="px-2 py-1.5 text-right font-mono text-foreground">{p.summary.infectedRegions.toFixed(0)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
