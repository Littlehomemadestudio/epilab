'use client'

import { useEpiLab, REGIONS_BY_ID } from '@/lib/sim/store'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Users, HeartPulse, Skull, ShieldCheck, Activity, BedDouble, Plane, MapPin } from 'lucide-react'
import { cn } from '@/lib/utils'

function fmt(n: number, dp = 0): string {
  if (!Number.isFinite(n)) return '—'
  if (n >= 1_000_000_000) return `${(n / 1e9).toFixed(2)}B`
  if (n >= 1_000_000) return `${(n / 1e6).toFixed(2)}M`
  if (n >= 10_000) return `${(n / 1e3).toFixed(1)}K`
  return n.toLocaleString(undefined, { maximumFractionDigits: dp })
}

const COMPARTMENTS = [
  { key: 'susceptible', label: 'Susceptible', color: 'bg-slate-400', icon: Users },
  { key: 'exposed', label: 'Exposed', color: 'bg-amber-400', icon: Activity },
  { key: 'infectious', label: 'Infectious', color: 'bg-red-500', icon: HeartPulse },
  { key: 'recovered', label: 'Recovered', color: 'bg-emerald-400', icon: ShieldCheck },
  { key: 'hospitalized', label: 'Hospitalized', color: 'bg-orange-500', icon: BedDouble },
  { key: 'deceased', label: 'Deceased', color: 'bg-zinc-500', icon: Skull },
  { key: 'vaccinated', label: 'Vaccinated', color: 'bg-sky-400', icon: ShieldCheck },
] as const

export function RegionInspector() {
  const snapshot = useEpiLab((s) => s.snapshot)
  const selectedId = useEpiLab((s) => s.selectedRegionId)
  const selectRegion = useEpiLab((s) => s.selectRegion)

  if (!snapshot || !selectedId) {
    return (
      <div className="flex h-full flex-col items-center justify-center bg-card p-4 text-center text-xs text-muted-foreground">
        <MapPin className="mb-2 h-5 w-5" />
        Select a country on the map to inspect its simulation state.
      </div>
    )
  }

  const region = REGIONS_BY_ID[selectedId]
  const m = snapshot.metrics[selectedId]
  const rs = snapshot.regions[selectedId]
  if (!region || !m || !rs) {
    return (
      <div className="flex h-full flex-col items-center justify-center bg-card p-4 text-center text-xs text-muted-foreground">
        <MapPin className="mb-2 h-5 w-5" />
        Select a country on the map to inspect its simulation state.
      </div>
    )
  }

  const pop = region.population
  const activeInterventions = snapshot.interventions.filter((i) => i.scope === selectedId || i.scope === 'global')

  return (
    <div className="flex h-full flex-col bg-card">
      {/* Header */}
      <div className="border-b border-border px-3 py-2">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-sm font-semibold">{region.name}</div>
            <div className="text-[10px] text-muted-foreground">
              {region.continent} · pop {fmt(pop)} · {region.bedsPer1000.toFixed(1)} beds/1k · median age {region.medianAge}
            </div>
          </div>
          <button
            onClick={() => selectRegion(null)}
            className="text-[10px] text-muted-foreground hover:text-foreground"
          >✕ close</button>
        </div>
      </div>

      <ScrollArea className="flex-1">
        <div className="space-y-3 p-3">
          {/* Compartment grid */}
          <div>
            <div className="mb-1.5 text-[10px] uppercase tracking-wider text-muted-foreground">Compartments (SEIR + H/D/V)</div>
            <div className="space-y-1">
              {COMPARTMENTS.map((c) => {
                const value = (m as any)[c.key] as number
                const pct = pop > 0 ? (value / pop) * 100 : 0
                return (
                  <div key={c.key} className="flex items-center gap-2">
                    <span className={cn('h-2 w-2 shrink-0', c.color)} />
                    <span className="w-24 shrink-0 text-[11px] text-foreground">{c.label}</span>
                    <div className="relative h-3 flex-1 overflow-hidden rounded-sm bg-muted/50">
                      <div className={cn('absolute inset-y-0 left-0', c.color)} style={{ width: `${Math.min(100, pct)}%` }} />
                    </div>
                    <span className="w-16 shrink-0 text-right font-mono text-[11px] tabular-nums">{fmt(value)}</span>
                    <span className="w-12 shrink-0 text-right font-mono text-[10px] text-muted-foreground">{pct.toFixed(1)}%</span>
                  </div>
                )
              })}
            </div>
            {/* Stacked total bar */}
            <div className="mt-2 flex h-2 overflow-hidden rounded-sm">
              <div className="bg-slate-400" style={{ width: `${(m.susceptible / pop) * 100}%` }} title={`Susceptible ${fmt(m.susceptible)}`} />
              <div className="bg-amber-400" style={{ width: `${(m.exposed / pop) * 100}%` }} title={`Exposed ${fmt(m.exposed)}`} />
              <div className="bg-red-500" style={{ width: `${(m.infectious / pop) * 100}%` }} title={`Infectious ${fmt(m.infectious)}`} />
              <div className="bg-orange-500" style={{ width: `${(m.hospitalized / pop) * 100}%` }} title={`Hospitalized ${fmt(m.hospitalized)}`} />
              <div className="bg-sky-400" style={{ width: `${(m.vaccinated / pop) * 100}%` }} title={`Vaccinated ${fmt(m.vaccinated)}`} />
              <div className="bg-emerald-400" style={{ width: `${(m.recovered / pop) * 100}%` }} title={`Recovered ${fmt(m.recovered)}`} />
              <div className="bg-zinc-500" style={{ width: `${(m.deceased / pop) * 100}%` }} title={`Deceased ${fmt(m.deceased)}`} />
            </div>
          </div>

          {/* Key metrics */}
          <div>
            <div className="mb-1.5 text-[10px] uppercase tracking-wider text-muted-foreground">Epidemiological metrics</div>
            <div className="grid grid-cols-2 gap-1.5">
              <MetricBox label="R_t" value={m.Rt.toFixed(2)} tone={m.Rt > 1 ? 'danger' : m.Rt > 0.7 ? 'warn' : 'ok'} sub="effective" />
              <MetricBox label="R₀" value={m.R0.toFixed(2)} sub="baseline" />
              <MetricBox label="Prevalence" value={`${(m.prevalence * 100).toFixed(2)}%`} sub={fmt(m.infectious)} />
              <MetricBox label="Incidence /100k" value={fmt(m.incidencePer100k, 1)} sub={`${fmt(m.newInfections, 1)} new`} tone={m.newInfections > 0 ? 'warn' : 'muted'} />
              <MetricBox label="Attack rate" value={`${(m.attackRate * 100).toFixed(2)}%`} sub={`${fmt(rs.cumulativeInfected)} total`} />
              <MetricBox label="Mortality" value={`${(m.mortalityRate * 100).toFixed(2)}%`} sub={`${fmt(m.deceased)}`} tone={m.deceased > 0 ? 'danger' : 'muted'} />
              <MetricBox label="Hospital util." value={`${(m.hospitalUtilization * 100).toFixed(0)}%`} sub={`${fmt(m.hospitalized)} / ${fmt((region.bedsPer1000 / 1000) * pop)}`} tone={m.hospitalUtilization > 0.7 ? 'danger' : m.hospitalUtilization > 0.4 ? 'warn' : 'muted'} />
              <MetricBox label="Imported today" value={fmt(m.importedToday, 1)} sub="travel" tone={m.importedToday > 0 ? 'warn' : 'muted'} />
            </div>
          </div>

          {/* Daily deltas */}
          <div>
            <div className="mb-1.5 text-[10px] uppercase tracking-wider text-muted-foreground">Today</div>
            <div className="space-y-1 text-[11px]">
              <DeltaRow label="New infections" value={m.newInfections} />
              <DeltaRow label="New hospitalizations" value={m.newHospitalizations} />
              <DeltaRow label="New deaths" value={m.newDeaths} />
              <DeltaRow label="Imported" value={m.importedToday} icon={<Plane className="h-3 w-3" />} />
            </div>
          </div>

          {/* Region characteristics */}
          <div>
            <div className="mb-1.5 text-[10px] uppercase tracking-wider text-muted-foreground">Region profile</div>
            <div className="space-y-0.5 text-[11px]">
              <ProfileRow label="Population density" value={`${region.density} /km²`} />
              <ProfileRow label="Baseline contacts/day" value={region.contactRate.toFixed(0)} />
              <ProfileRow label="Baseline vaccination" value={`${(region.baselineVaccination * 100).toFixed(0)}%`} />
              <ProfileRow label="Urbanization" value={`${(region.urbanization * 100).toFixed(0)}%`} />
              <ProfileRow label="Median age" value={region.medianAge.toFixed(0)} />
              <ProfileRow label="Hospital beds" value={`${fmt((region.bedsPer1000 / 1000) * pop)} (${region.bedsPer1000.toFixed(1)}/1k)`} />
            </div>
          </div>

          {/* Active interventions affecting this region */}
          <div>
            <div className="mb-1.5 text-[10px] uppercase tracking-wider text-muted-foreground">Active interventions</div>
            {activeInterventions.length === 0 ? (
              <div className="rounded-sm border border-dashed border-border p-2 text-center text-[11px] text-muted-foreground">No measures deployed here.</div>
            ) : (
              <div className="space-y-1">
                {activeInterventions.map((iv) => (
                  <div key={iv.id} className="flex items-center justify-between rounded-sm border border-emerald-500/30 bg-emerald-950/20 px-2 py-1 text-[11px]">
                    <span className="text-foreground">{iv.label}</span>
                    <span className="text-[10px] text-muted-foreground">{Math.round(iv.coverage * 100)}% cov</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </ScrollArea>
    </div>
  )
}

function MetricBox({ label, value, sub, tone = 'muted' }: { label: string; value: string; sub?: string; tone?: 'muted' | 'warn' | 'danger' | 'ok' }) {
  const color =
    tone === 'danger' ? 'text-red-400'
    : tone === 'warn' ? 'text-amber-300'
    : tone === 'ok' ? 'text-emerald-400'
    : 'text-foreground'
  return (
    <div className="rounded-sm border border-border bg-background p-1.5">
      <div className="text-[9px] uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className={cn('font-mono text-sm font-semibold tabular-nums', color)}>{value}</div>
      {sub && <div className="text-[9px] text-muted-foreground">{sub}</div>}
    </div>
  )
}

function DeltaRow({ label, value, icon }: { label: string; value: number; icon?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between">
      <span className="flex items-center gap-1 text-muted-foreground">{icon}{label}</span>
      <span className={cn('font-mono tabular-nums', value > 0 ? 'text-foreground' : 'text-muted-foreground')}>{value >= 0 ? '+' : ''}{fmt(value, 1)}</span>
    </div>
  )
}

function ProfileRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-mono text-foreground">{value}</span>
    </div>
  )
}
