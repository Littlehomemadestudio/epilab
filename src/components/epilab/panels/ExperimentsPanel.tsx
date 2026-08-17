'use client'

import * as React from 'react'
import { useEpiLab } from '@/lib/sim/store'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Beaker, Copy, Trash2, Play, Save, Scale, GitCompare, FileJson } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { ExperimentRecord, ExperimentSummary, SimulationConfig, Intervention } from '@/lib/sim/types'
import { SimulationEngine } from '@/lib/sim/engine'
import { experimentToJSON, downloadFile, sanitizeFilename } from '@/lib/sim/export'

function fmt(n: number): string {
  if (n >= 1_000_000_000) return `${(n / 1e9).toFixed(2)}B`
  if (n >= 1_000_000) return `${(n / 1e6).toFixed(2)}M`
  if (n >= 10_000) return `${(n / 1e3).toFixed(1)}K`
  return Math.round(n).toLocaleString()
}

export function ExperimentsPanel() {
  const snapshot = useEpiLab((s) => s.snapshot)
  const pendingInterventions = useEpiLab((s) => s.pendingInterventions)
  const config = useEpiLab((s) => s.config)
  const scenario = useEpiLab((s) => s.scenario)
  const setScenario = useEpiLab((s) => s.setScenario)
  const setPathogen = useEpiLab((s) => s.setPathogen)
  const setOriginRegion = useEpiLab((s) => s.setOriginRegion)
  const setInitialInfected = useEpiLab((s) => s.setInitialInfected)
  const setMaxDays = useEpiLab((s) => s.setMaxDays)
  const setEnableTravel = useEpiLab((s) => s.setEnableTravel)
  const setStochastic = useEpiLab((s) => s.setStochastic)
  const setSubstepsPerDay = useEpiLab((s) => s.setSubstepsPerDay)
  const setModel = useEpiLab((s) => s.setModel)
  const setSeed = useEpiLab((s) => s.setSeed)
  const overridePathogenParam = useEpiLab((s) => s.overridePathogenParam)
  const setPendingInterventions = useEpiLab.setState
  const [experiments, setExperiments] = React.useState<ExperimentRecord[]>([])
  const [loading, setLoading] = React.useState(true)
  const [saveOpen, setSaveOpen] = React.useState(false)
  const [name, setName] = React.useState('')
  const [description, setDescription] = React.useState('')
  const [compareSel, setCompareSel] = React.useState<string[]>([])
  const [compareData, setCompareData] = React.useState<ExperimentRecord[] | null>(null)

  const refresh = React.useCallback(async () => {
    setLoading(true)
    const r = await fetch('/api/experiments')
    const j = await r.json()
    setExperiments(j.experiments ?? [])
    setLoading(false)
  }, [])

  React.useEffect(() => { refresh() }, [refresh])

  const save = async () => {
    if (!snapshot) return
    const summary: ExperimentSummary = {
      totalCases: snapshot.global.totalCases,
      totalDeaths: snapshot.global.totalDeaths,
      peakInfections: snapshot.global.peakInfections,
      peakDay: snapshot.global.peakDay,
      finalRt: snapshot.global.RtGlobal,
      outbreakDuration: snapshot.day,
      infectedRegions: snapshot.global.activeRegions,
      interventionCost: snapshot.interventions.reduce((s, iv) => {
        const elapsed = iv.activatedOnDay !== undefined ? Math.max(0, snapshot.day - iv.activatedOnDay) : 0
        return s + iv.cost * iv.coverage * elapsed
      }, 0),
    }
    const res = await fetch('/api/experiments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name,
        description,
        scenarioId: scenario.id,
        config,
        interventions: pendingInterventions,
        summary,
        durationDays: snapshot.day,
        softwareVersion: SimulationEngine.SOFTWARE_VERSION,
        rtHistory: snapshot.RtHistory,
        incidenceHistory: snapshot.incidenceHistory,
        prevalenceHistory: snapshot.prevalenceHistory,
        deathsHistory: snapshot.deathsHistory,
      }),
    })
    if (res.ok) {
      setSaveOpen(false)
      setName('')
      setDescription('')
      refresh()
    }
  }

  const duplicate = async (id: string) => {
    await fetch(`/api/experiments/${id}/duplicate`, { method: 'POST' })
    refresh()
  }

  const exportJSON = async (id: string) => {
    const r = await fetch(`/api/experiments/${id}`)
    const j = await r.json()
    const rec: ExperimentRecord = j.experiment
    const json = experimentToJSON(rec)
    downloadFile(`epilab-${sanitizeFilename(rec.name)}.json`, json, 'application/json')
  }

  const exportCurrentJSON = () => {
    if (!snapshot) return
    const json = experimentToJSON({
      id: 'current-run',
      name: `${scenario.name} — Day ${snapshot.day}`,
      description: 'Live export from current simulation',
      scenarioId: scenario.id,
      config,
      interventions: pendingInterventions,
      summary: {
        totalCases: snapshot.global.totalCases,
        totalDeaths: snapshot.global.totalDeaths,
        peakInfections: snapshot.global.peakInfections,
        peakDay: snapshot.global.peakDay,
        finalRt: snapshot.global.RtGlobal,
        outbreakDuration: snapshot.day,
        infectedRegions: snapshot.global.activeRegions,
        interventionCost: snapshot.interventions.reduce((s, iv) => {
          const elapsed = iv.activatedOnDay !== undefined ? Math.max(0, snapshot.day - iv.activatedOnDay) : 0
          return s + iv.cost * iv.coverage * elapsed
        }, 0),
      },
      durationDays: snapshot.day,
      softwareVersion: SimulationEngine.SOFTWARE_VERSION,
      createdAt: new Date().toISOString(),
      rtHistory: snapshot.RtHistory,
      incidenceHistory: snapshot.incidenceHistory,
      prevalenceHistory: snapshot.prevalenceHistory,
      deathsHistory: snapshot.deathsHistory,
    })
    downloadFile(`epilab-current-${sanitizeFilename(scenario.name)}.json`, json, 'application/json')
  }

  const remove = async (id: string) => {
    await fetch(`/api/experiments/${id}`, { method: 'DELETE' })
    refresh()
  }

  const load = async (id: string) => {
    const r = await fetch(`/api/experiments/${id}`)
    const j = await r.json()
    const rec: ExperimentRecord = j.experiment
    // Reconstruct setup state.
    // First set scenario (which resets config + interventions).
    setScenario(rec.scenarioId)
    // Then override config.
    const cfg: SimulationConfig = rec.config
    setSeed(cfg.seed)
    setInitialInfected(cfg.initialInfected)
    setMaxDays(cfg.maxDays)
    setEnableTravel(cfg.enableTravel)
    setStochastic(cfg.stochastic)
    setSubstepsPerDay(cfg.substepsPerDay)
    setModel(cfg.model)
    setOriginRegion(cfg.originRegionId)
    // Pathogen override
    setPathogen(cfg.pathogen.id)
    for (const k of ['beta', 'incubationDays', 'infectiousDays', 'asymptomaticFraction', 'asymptomaticRelativeInfectiousness', 'hospitalizationRate', 'mortalityRate', 'hospitalDays'] as (keyof typeof cfg.pathogen)[]) {
      overridePathogenParam(k, cfg.pathogen[k] as number)
    }
    // Interventions (armed but not yet activated unless activatedOnDay was set)
    setPendingInterventions({ pendingInterventions: rec.interventions.map((i) => ({ ...i, activatedOnDay: undefined, active: false })) })
  }

  const runAgain = async (id: string) => {
    await load(id)
    // Auto-start
    setTimeout(() => useEpiLab.getState().start(), 50)
  }

  const toggleCompare = (id: string) => {
    setCompareSel((s) => s.includes(id) ? s.filter((x) => x !== id) : [...s, id])
  }

  const doCompare = async () => {
    const data: ExperimentRecord[] = []
    for (const id of compareSel) {
      const r = await fetch(`/api/experiments/${id}`)
      const j = await r.json()
      data.push(j.experiment)
    }
    setCompareData(data)
  }

  return (
    <div className="flex h-full flex-col bg-card">
      <div className="flex items-center justify-between border-b border-border px-3 py-2">
        <div className="flex items-center gap-2">
          <Beaker className="h-4 w-4 text-amber-300" />
          <span className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">Experiments</span>
        </div>
        <div className="flex items-center gap-1.5">
          <Button size="sm" variant="outline" className="h-7 text-[11px]" disabled={!snapshot} onClick={exportCurrentJSON} title="Export current run as JSON">
            <FileJson className="mr-1 h-3 w-3" /> Export
          </Button>
          <Button size="sm" variant="default" className="h-7 text-[11px]" disabled={!snapshot} onClick={() => setSaveOpen(true)}>
            <Save className="mr-1 h-3 w-3" /> Save
          </Button>
        </div>
      </div>

      <ScrollArea className="flex-1">
        <div className="space-y-2 p-3">
          {/* Compare bar */}
          {compareSel.length > 0 && (
            <div className="sticky top-0 z-10 flex items-center justify-between rounded-sm border border-primary/40 bg-primary/10 p-2">
              <span className="text-[11px] text-foreground">{compareSel.length} selected for comparison</span>
              <Button size="sm" className="h-7 text-[11px]" onClick={doCompare}>
                <GitCompare className="mr-1 h-3 w-3" /> Compare
              </Button>
            </div>
          )}

          {loading && <div className="text-[11px] text-muted-foreground">Loading…</div>}
          {!loading && experiments.length === 0 && (
            <div className="rounded-sm border border-dashed border-border p-4 text-center text-[11px] text-muted-foreground">
              No saved experiments yet. Run a simulation and click <b>Save current</b> to store its config, parameters, seed, interventions, and results for comparison.
            </div>
          )}

          {experiments.map((e) => (
            <div key={e.id} className={cn('rounded-sm border border-border bg-background p-2', compareSel.includes(e.id) && 'border-primary')}>
              <div className="flex items-start justify-between gap-2">
                <button
                  onClick={() => toggleCompare(e.id)}
                  className="flex-1 text-left"
                >
                  <div className="text-xs font-medium text-foreground">{e.name}</div>
                  <div className="mt-0.5 text-[10px] text-muted-foreground">
                    {e.scenarioId} · {e.durationDays}d · {new Date(e.createdAt).toLocaleDateString()}
                  </div>
                </button>
                <div className="flex items-center gap-1">
                  <IconBtn title="Load config" onClick={() => load(e.id)}><Play className="h-3 w-3" /></IconBtn>
                  <IconBtn title="Run again" onClick={() => runAgain(e.id)}><Scale className="h-3 w-3" /></IconBtn>
                  <IconBtn title="Export JSON" onClick={() => exportJSON(e.id)}><FileJson className="h-3 w-3" /></IconBtn>
                  <IconBtn title="Duplicate" onClick={() => duplicate(e.id)}><Copy className="h-3 w-3" /></IconBtn>
                  <IconBtn title="Delete" onClick={() => remove(e.id)}><Trash2 className="h-3 w-3" /></IconBtn>
                </div>
              </div>
              {/* Summary grid */}
              <div className="mt-2 grid grid-cols-4 gap-1 text-[10px]">
                <SummaryCell label="Cases" value={fmt(e.summary.totalCases)} />
                <SummaryCell label="Deaths" value={fmt(e.summary.totalDeaths)} />
                <SummaryCell label="Peak" value={fmt(e.summary.peakInfections)} />
                <SummaryCell label="Final R_t" value={e.summary.finalRt.toFixed(2)} />
                <SummaryCell label="Duration" value={`${e.summary.outbreakDuration}d`} />
                <SummaryCell label="Regions" value={String(e.summary.infectedRegions)} />
                <SummaryCell label="Cost" value={fmt(e.summary.interventionCost)} />
                <SummaryCell label="Peak day" value={`d${e.summary.peakDay}`} />
              </div>
            </div>
          ))}
        </div>
      </ScrollArea>

      {/* Save dialog */}
      <Dialog open={saveOpen} onOpenChange={setSaveOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Save experiment</DialogTitle>
            <DialogDescription>
              Stores the full configuration (model, parameters, seed, pathogen, interventions) and the summary metrics from the current run. Reproducible from seed.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label htmlFor="exp-name" className="text-xs">Name</Label>
              <Input id="exp-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Baseline (no interventions)" className="mt-1 h-8 text-xs" />
            </div>
            <div>
              <Label htmlFor="exp-desc" className="text-xs">Description (optional)</Label>
              <Input id="exp-desc" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What was tested?" className="mt-1 h-8 text-xs" />
            </div>
            <div className="rounded-sm border border-border bg-muted/30 p-2 text-[10px] text-muted-foreground">
              <div>Scenario: <span className="text-foreground">{scenario.name}</span></div>
              <div>Day: <span className="text-foreground">{snapshot?.day ?? 0}</span></div>
              <div>Pathogen: <span className="text-foreground">{config.pathogen.name}</span></div>
              <div>Seed: <span className="font-mono text-foreground">{config.seed}</span></div>
              <div>Interventions: <span className="text-foreground">{pendingInterventions.length}</span></div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setSaveOpen(false)}>Cancel</Button>
            <Button onClick={save} disabled={!name.trim()}><Save className="mr-1 h-3.5 w-3.5" /> Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Compare dialog */}
      <Dialog open={!!compareData} onOpenChange={(o) => !o && setCompareData(null)}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>Experiment comparison</DialogTitle>
            <DialogDescription>
              Side-by-side comparison of summary metrics across selected experiments.
            </DialogDescription>
          </DialogHeader>
          {compareData && (
            <div className="max-h-[70vh] overflow-y-auto">
              {/* Overlaid time-series charts */}
              <div className="mb-3 grid grid-cols-1 gap-2 md:grid-cols-2">
                <OverlayChart
                  title="Daily incidence"
                  experiments={compareData}
                  seriesKey="incidenceHistory"
                  color="rgb(56,189,248)"
                  fmt={fmt}
                />
                <OverlayChart
                  title="Active infections"
                  experiments={compareData}
                  seriesKey="prevalenceHistory"
                  color="rgb(244,63,94)"
                  fmt={fmt}
                />
                <OverlayChart
                  title="R_t"
                  experiments={compareData}
                  seriesKey="rtHistory"
                  color="rgb(168,85,247)"
                  fmt={(v) => v.toFixed(2)}
                  refLine={1}
                />
                <OverlayChart
                  title="Cumulative deaths"
                  experiments={compareData}
                  seriesKey="deathsHistory"
                  color="rgb(239,68,68)"
                  fmt={fmt}
                />
              </div>

              {/* Summary table */}
              <table className="w-full text-[11px]">
                <thead>
                  <tr className="border-b border-border">
                    <th className="px-2 py-1.5 text-left font-mono uppercase tracking-wider text-muted-foreground">Metric</th>
                    {compareData.map((e, i) => (
                      <th key={e.id} className="px-2 py-1.5 text-left text-foreground">
                        <span className="mr-1.5 inline-block h-2 w-2 rounded-full" style={{ background: COMPARE_COLORS[i % COMPARE_COLORS.length] }} />
                        {e.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <CompareRow label="Total cases" data={compareData} get={(e) => fmt(e.summary.totalCases)} />
                  <CompareRow label="Total deaths" data={compareData} get={(e) => fmt(e.summary.totalDeaths)} />
                  <CompareRow label="Peak infections" data={compareData} get={(e) => fmt(e.summary.peakInfections)} />
                  <CompareRow label="Peak day" data={compareData} get={(e) => `d${e.summary.peakDay}`} />
                  <CompareRow label="Final R_t" data={compareData} get={(e) => e.summary.finalRt.toFixed(2)} />
                  <CompareRow label="Duration" data={compareData} get={(e) => `${e.summary.outbreakDuration}d`} />
                  <CompareRow label="Regions affected" data={compareData} get={(e) => String(e.summary.infectedRegions)} />
                  <CompareRow label="Intervention cost" data={compareData} get={(e) => fmt(e.summary.interventionCost)} />
                </tbody>
              </table>
            </div>
          )}
          <DialogFooter>
            <Button onClick={() => setCompareData(null)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function IconBtn({ children, onClick, title }: { children: React.ReactNode; onClick: () => void; title: string }) {
  return (
    <button
      onClick={onClick}
      title={title}
      className="flex h-6 w-6 items-center justify-center rounded-sm text-muted-foreground hover:bg-accent hover:text-foreground"
    >
      {children}
    </button>
  )
}

function SummaryCell({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-sm bg-muted/30 px-1.5 py-1">
      <div className="text-[9px] uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className="font-mono text-[11px] text-foreground">{value}</div>
    </div>
  )
}

function CompareRow({ label, data, get }: { label: string; data: ExperimentRecord[]; get: (e: ExperimentRecord) => string }) {
  return (
    <tr className="border-b border-border/50">
      <td className="px-2 py-1.5 text-muted-foreground">{label}</td>
      {data.map((e) => (
        <td key={e.id} className="px-2 py-1.5 font-mono text-foreground">{get(e)}</td>
      ))}
    </tr>
  )
}

const COMPARE_COLORS = [
  'rgb(56,189,248)',   // sky
  'rgb(244,63,94)',    // rose
  'rgb(168,85,247)',   // purple
  'rgb(34,197,94)',    // emerald
  'rgb(251,191,36)',   // amber
  'rgb(236,72,153)',   // pink
  'rgb(20,184,166)',   // teal
  'rgb(99,102,241)',   // indigo
]

/**
 * Overlay chart for comparing time-series from multiple experiments.
 * Each experiment gets a distinct colored line.
 */
function OverlayChart({
  title,
  experiments,
  seriesKey,
  fmt: fmtFn,
  refLine,
}: {
  title: string
  experiments: ExperimentRecord[]
  seriesKey: 'rtHistory' | 'incidenceHistory' | 'prevalenceHistory' | 'deathsHistory'
  color: string
  fmt: (v: number) => string
  refLine?: number
}) {
  // Compute global max day and max value across all experiments.
  let maxDay = 0
  let maxVal = 0
  for (const e of experiments) {
    const series = (e as any)[seriesKey] as Array<{ day: number; value: number }> | undefined
    if (!series) continue
    for (const p of series) {
      if (p.day > maxDay) maxDay = p.day
      if (p.value > maxVal) maxVal = p.value
    }
  }
  if (maxVal === 0) maxVal = 1
  if (maxDay === 0) maxDay = 1

  return (
    <div className="rounded-sm border border-border bg-background p-2">
      <div className="flex items-center justify-between text-[10px]">
        <span className="font-mono uppercase tracking-wider text-muted-foreground">{title}</span>
        <span className="font-mono text-foreground">peak {fmtFn(maxVal)}</span>
      </div>
      <div className="relative mt-1 h-28">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
          {/* Grid lines */}
          <line x1="0" y1="25" x2="100" y2="25" stroke="rgba(255,255,255,0.05)" strokeWidth="0.2" />
          <line x1="0" y1="50" x2="100" y2="50" stroke="rgba(255,255,255,0.05)" strokeWidth="0.2" />
          <line x1="0" y1="75" x2="100" y2="75" stroke="rgba(255,255,255,0.05)" strokeWidth="0.2" />
          {/* Reference line (e.g. R_t = 1) */}
          {refLine !== undefined && (
            <line
              x1="0"
              y1={100 - (refLine / maxVal) * 100}
              x2="100"
              y2={100 - (refLine / maxVal) * 100}
              stroke="rgba(16,185,129,0.5)"
              strokeWidth="0.3"
              strokeDasharray="2,1"
            />
          )}
          {/* One path per experiment */}
          {experiments.map((e, i) => {
            const series = (e as any)[seriesKey] as Array<{ day: number; value: number }> | undefined
            if (!series || series.length < 2) return null
            const color = COMPARE_COLORS[i % COMPARE_COLORS.length]
            const path = series.map((p, j) => {
              const x = (p.day / maxDay) * 100
              const y = 100 - (p.value / maxVal) * 95
              return `${j === 0 ? 'M' : 'L'}${x},${y}`
            }).join(' ')
            return (
              <path
                key={e.id}
                d={path}
                fill="none"
                stroke={color}
                strokeWidth="0.8"
                vectorEffect="non-scaling-stroke"
                opacity={0.9}
              />
            )
          })}
        </svg>
      </div>
      <div className="mt-0.5 flex justify-between text-[9px] font-mono text-muted-foreground">
        <span>d0</span>
        <span>d{maxDay}</span>
      </div>
    </div>
  )
}
