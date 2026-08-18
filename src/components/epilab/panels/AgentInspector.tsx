'use client'

import * as React from 'react'
import { useEpiLab, REGIONS_BY_ID } from '@/lib/sim/store'
import { runAgentSimulation, type Agent, type TransmissionEvent } from '@/lib/sim/agents'
import { Users, Network, ArrowRight, Home, Briefcase, GraduationCap, Coffee, Loader2, Play } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Slider } from '@/components/ui/slider'
import { Label } from '@/components/ui/label'
import { ScrollArea } from '@/components/ui/scroll-area'
import { cn } from '@/lib/utils'

function fmt(n: number): string {
  if (n >= 1000) return `${(n / 1000).toFixed(1)}K`
  return n.toFixed(0)
}

const STATE_COLORS: Record<string, string> = {
  S: 'bg-slate-400',
  E: 'bg-amber-400',
  I_symp: 'bg-red-500',
  I_asymp: 'bg-orange-400',
  R: 'bg-emerald-400',
  H: 'bg-orange-500',
  D: 'bg-zinc-600',
  V: 'bg-sky-400',
}

const STATE_LABELS: Record<string, string> = {
  S: 'Susceptible',
  E: 'Exposed',
  I_symp: 'Infectious (symptomatic)',
  I_asymp: 'Infectious (asymptomatic)',
  R: 'Recovered',
  H: 'Hospitalized',
  D: 'Deceased',
  V: 'Vaccinated',
}

const LOCATION_ICONS = {
  household: Home,
  workplace: Briefcase,
  school: GraduationCap,
  community: Coffee,
}

export function AgentInspector() {
  const snapshot = useEpiLab((s) => s.snapshot)
  const selectedId = useEpiLab((s) => s.selectedRegionId)

  const [numAgents, setNumAgents] = React.useState(300)
  const [days, setDays] = React.useState(60)
  const [running, setRunning] = React.useState(false)
  const [result, setResult] = React.useState<{
    agents: Agent[]
    transmissions: TransmissionEvent[]
    day: number
    totalInfected: number
    totalRecovered: number
    totalDeaths: number
  } | null>(null)
  const [selectedAgent, setSelectedAgent] = React.useState<number | null>(null)

  const region = selectedId ? REGIONS_BY_ID[selectedId] : null

  const run = React.useCallback(async () => {
    if (!region || !snapshot) return
    setRunning(true)
    setResult(null)
    // Defer to allow loading state to render
    await new Promise((r) => setTimeout(r, 50))
    const p = snapshot.config.pathogen
    const res = runAgentSimulation(
      region,
      numAgents,
      Math.max(1, Math.round(snapshot.config.initialInfected)),
      days,
      snapshot.config.seed + 1000,  // different seed space for ABM
      {
        beta: p.beta * 0.15,  // per-contact probability (scaled down from population-level β)
        incubationDays: p.incubationDays,
        infectiousDays: p.infectiousDays,
        asympFrac: p.asymptomaticFraction,
        hospRate: p.hospitalizationRate,
        mortRate: p.mortalityRate,
        hospitalDays: p.hospitalDays,
      },
    )
    setResult(res)
    setRunning(false)
  }, [region, snapshot, numAgents, days])

  if (!snapshot || !region) {
    return (
      <div className="flex h-full flex-col items-center justify-center bg-card p-4 text-center text-xs text-muted-foreground">
        <Network className="mb-2 h-5 w-5" />
        Select a country on the map, then run an agent-based simulation to inspect individual transmission chains.
      </div>
    )
  }

  return (
    <div className="flex h-full flex-col bg-card">
      <div className="flex items-center justify-between border-b border-border px-3 py-2">
        <div className="flex items-center gap-2">
          <Network className="h-4 w-4 text-fuchsia-400" />
          <span className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">Agent View</span>
        </div>
        <span className="rounded-sm border border-fuchsia-500/30 bg-fuchsia-950/40 px-1.5 py-0.5 text-[9px] uppercase tracking-wider text-fuchsia-200/80">
          {region.name}
        </span>
      </div>

      <ScrollArea className="flex-1">
        <div className="space-y-3 p-3">
          {/* Configuration */}
          <div className="rounded-sm border border-border bg-background p-2">
            <div className="mb-1 text-[10px] font-mono uppercase tracking-wider text-muted-foreground">ABM Configuration</div>
            <div>
              <div className="flex items-center justify-between">
                <Label className="text-[11px] text-foreground">Population size</Label>
                <span className="font-mono text-[11px] text-foreground">{numAgents}</span>
              </div>
              <Slider value={[numAgents]} min={50} max={1000} step={50} onValueChange={(v) => setNumAgents(v[0])} className="mt-1" />
            </div>
            <div className="mt-2">
              <div className="flex items-center justify-between">
                <Label className="text-[11px] text-foreground">Duration (days)</Label>
                <span className="font-mono text-[11px] text-foreground">{days}d</span>
              </div>
              <Slider value={[days]} min={10} max={180} step={10} onValueChange={(v) => setDays(v[0])} className="mt-1" />
            </div>
            <Button
              onClick={run}
              disabled={running}
              size="sm"
              className="mt-2 h-8 w-full text-[11px]"
            >
              {running ? <><Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" /> Simulating…</> : <><Play className="mr-1 h-3.5 w-3.5" /> Run agent simulation</>}
            </Button>
          </div>

          {/* Description */}
          <div className="rounded-sm bg-muted/40 p-2 text-[10px] text-muted-foreground">
            Generates a synthetic population of {numAgents} agents with households, workplaces, schools, and contact networks. Each agent has age, vaccination state, and infection status. Transmission chains are tracked at the individual level.
          </div>

          {/* Results */}
          {result && (
            <>
              {/* Summary */}
              <div className="grid grid-cols-3 gap-1.5">
                <SummaryBox label="Total infected" value={fmt(result.totalInfected)} color="text-red-400" />
                <SummaryBox label="Recovered" value={fmt(result.totalRecovered)} color="text-emerald-400" />
                <SummaryBox label="Deaths" value={fmt(result.totalDeaths)} color="text-zinc-400" />
              </div>

              {/* State distribution */}
              <div className="rounded-sm border border-border bg-background p-2">
                <div className="mb-1.5 text-[10px] font-mono uppercase tracking-wider text-muted-foreground">State distribution</div>
                <div className="space-y-1">
                  {Object.entries(STATE_COLORS).map(([state, color]) => {
                    const count = result.agents.filter((a) => a.state === state).length
                    const pct = (count / result.agents.length) * 100
                    return (
                      <div key={state} className="flex items-center gap-2 text-[10px]">
                        <span className={cn('h-2 w-2 shrink-0', color)} />
                        <span className="w-32 shrink-0 text-muted-foreground">{STATE_LABELS[state]}</span>
                        <div className="relative h-2 flex-1 overflow-hidden rounded-sm bg-muted/50">
                          <div className={cn('absolute inset-y-0 left-0', color)} style={{ width: `${pct}%` }} />
                        </div>
                        <span className="w-10 shrink-0 text-right font-mono text-foreground">{count}</span>
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* Transmission network */}
              {result.transmissions.length > 0 && (
                <div className="rounded-sm border border-border bg-background p-2">
                  <div className="mb-1.5 text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
                    Transmission chains ({result.transmissions.length} events)
                  </div>
                  <div className="max-h-40 space-y-0.5 overflow-y-auto text-[10px]">
                    {result.transmissions.slice(0, 30).map((t, i) => {
                      const Icon = LOCATION_ICONS[t.location]
                      return (
                        <button
                          key={i}
                          onClick={() => setSelectedAgent(t.fromId)}
                          className="flex w-full items-center gap-1.5 rounded-sm px-1 py-0.5 text-left hover:bg-accent"
                        >
                          <span className="font-mono text-muted-foreground shrink-0">d{t.day}</span>
                          <span className="font-mono text-foreground shrink-0">#{t.fromId}</span>
                          <ArrowRight className="h-2.5 w-2.5 text-muted-foreground shrink-0" />
                          <span className="font-mono text-foreground shrink-0">#{t.toId}</span>
                          <Icon className="ml-auto h-3 w-3 text-muted-foreground shrink-0" />
                          <span className="text-muted-foreground shrink-0">{t.location}</span>
                        </button>
                      )
                    })}
                    {result.transmissions.length > 30 && (
                      <div className="px-1 py-0.5 text-[9px] text-muted-foreground">+ {result.transmissions.length - 30} more…</div>
                    )}
                  </div>
                </div>
              )}

              {/* Agent detail */}
              {selectedAgent !== null && (
                <AgentDetail
                  agent={result.agents[selectedAgent]}
                  allAgents={result.agents}
                  transmissions={result.transmissions}
                  onClose={() => setSelectedAgent(null)}
                />
              )}

              {/* Agent grid visualization */}
              <div className="rounded-sm border border-border bg-background p-2">
                <div className="mb-1.5 flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
                  <span>Agent population</span>
                  <span className="text-foreground">{result.agents.length} agents</span>
                </div>
                <div className="grid grid-cols-20 gap-0.5" style={{ gridTemplateColumns: 'repeat(20, minmax(0, 1fr))' }}>
                  {result.agents.slice(0, 200).map((a) => (
                    <button
                      key={a.id}
                      onClick={() => setSelectedAgent(a.id)}
                      className={cn('aspect-square rounded-[1px] hover:ring-1 hover:ring-white/40', STATE_COLORS[a.state])}
                      title={`Agent #${a.id}: ${STATE_LABELS[a.state]}, age ${a.age}`}
                    />
                  ))}
                </div>
                {result.agents.length > 200 && (
                  <div className="mt-1 text-[9px] text-muted-foreground">Showing first 200 of {result.agents.length} agents</div>
                )}
              </div>
            </>
          )}

          {!result && !running && (
            <div className="rounded-sm border border-dashed border-border p-4 text-center text-[11px] text-muted-foreground">
              <Users className="mx-auto mb-2 h-5 w-5 opacity-50" />
              Configure parameters above and click <b>Run agent simulation</b> to generate the synthetic population and trace individual transmission chains.
            </div>
          )}

          {/* Caveat */}
          <div className="rounded-sm border border-amber-500/30 bg-amber-950/30 p-2 text-[10px] text-amber-200/80">
            <b className="text-amber-100">SIMULATED DATA.</b> The agent-based model is a simplified synthetic population for educational inspection of transmission chains. It does not represent real individuals or real contact networks.
          </div>
        </div>
      </ScrollArea>
    </div>
  )
}

function SummaryBox({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div className="rounded-sm border border-border bg-background p-1.5">
      <div className="text-[9px] uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className={cn('font-mono text-sm font-semibold', color)}>{value}</div>
    </div>
  )
}

function AgentDetail({
  agent,
  allAgents,
  transmissions,
  onClose,
}: {
  agent: Agent
  allAgents: Agent[]
  transmissions: TransmissionEvent[]
  onClose: () => void
}) {
  // Build transmission chain
  const incoming = transmissions.find((t) => t.toId === agent.id)
  const outgoing = transmissions.filter((t) => t.fromId === agent.id)

  return (
    <div className="rounded-sm border border-fuchsia-500/40 bg-fuchsia-950/20 p-2">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-fuchsia-200/80">
          <Users className="h-3 w-3" /> Agent #{agent.id}
        </div>
        <button onClick={onClose} className="text-[10px] text-muted-foreground hover:text-foreground">✕</button>
      </div>
      <div className="mt-1.5 space-y-0.5 text-[11px]">
        <DetailRow label="Age" value={`${agent.age} years`} />
        <DetailRow label="State" value={STATE_LABELS[agent.state]} />
        <DetailRow label="Household" value={`#${agent.householdId}`} />
        <DetailRow label="Workplace" value={agent.workplaceId !== null ? `#${agent.workplaceId}` : '—'} />
        <DetailRow label="School" value={agent.schoolId !== null ? `#${agent.schoolId}` : '—'} />
        <DetailRow label="Vaccinated" value={agent.vaccinator ? 'Yes' : 'No'} />
        <DetailRow label="Day infected" value={agent.dayInfected !== null ? `d${agent.dayInfected}` : '—'} />
        <DetailRow label="Contacts" value={`${agent.contacts.length}`} />
      </div>
      {/* Transmission chain */}
      <div className="mt-2 border-t border-border pt-2">
        <div className="text-[9px] font-mono uppercase tracking-wider text-muted-foreground">Transmission chain</div>
        {incoming ? (
          <div className="mt-1 flex items-center gap-1 text-[10px]">
            <span className="font-mono text-foreground">#{incoming.fromId}</span>
            <ArrowRight className="h-2.5 w-2.5 text-muted-foreground" />
            <span className="font-mono text-fuchsia-300">#{agent.id}</span>
            <span className="text-muted-foreground">d{incoming.day}</span>
          </div>
        ) : (
          <div className="mt-1 text-[10px] text-muted-foreground">Patient zero (seed infection)</div>
        )}
        {outgoing.length > 0 && (
          <div className="mt-1 space-y-0.5">
            <div className="text-[9px] text-muted-foreground">Infected {outgoing.length} others:</div>
            {outgoing.slice(0, 8).map((t, i) => (
              <div key={i} className="flex items-center gap-1 text-[10px]">
                <span className="font-mono text-fuchsia-300">#{t.toId}</span>
                <span className="text-muted-foreground">d{t.day}</span>
              </div>
            ))}
            {outgoing.length > 8 && <div className="text-[9px] text-muted-foreground">+ {outgoing.length - 8} more</div>}
          </div>
        )}
      </div>
    </div>
  )
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-mono text-foreground">{value}</span>
    </div>
  )
}
