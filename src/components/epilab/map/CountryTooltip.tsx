'use client'

import * as React from 'react'
import { useEpiLab, REGIONS_BY_ID } from '@/lib/sim/store'
import { REGIONS } from '@/lib/sim/regions'
import { Activity, Users, Skull, BedDouble, ShieldCheck, Plane } from 'lucide-react'
import { cn } from '@/lib/utils'

function fmt(n: number): string {
  if (!Number.isFinite(n)) return '—'
  if (n >= 1_000_000_000) return `${(n / 1e9).toFixed(2)}B`
  if (n >= 1_000_000) return `${(n / 1e6).toFixed(2)}M`
  if (n >= 10_000) return `${(n / 1e3).toFixed(1)}K`
  return Math.round(n).toLocaleString()
}

/**
 * A compact tooltip card that shows on map hover with per-region details
 * and a mini sparkline of the last 30 days of prevalence.
 */
export function CountryTooltip({ regionId }: { regionId: string | null }) {
  const snapshot = useEpiLab((s) => s.snapshot)
  const [pos, setPos] = React.useState<{ x: number; y: number } | null>(null)
  const tooltipRef = React.useRef<HTMLDivElement>(null)

  // Track mouse position for tooltip placement
  React.useEffect(() => {
    if (!regionId) return
    const handler = (e: MouseEvent) => {
      setPos({ x: e.clientX, y: e.clientY })
    }
    window.addEventListener('mousemove', handler)
    return () => window.removeEventListener('mousemove', handler)
  }, [regionId])

  if (!regionId || !snapshot) return null

  const region = REGIONS_BY_ID[regionId]
  if (!region) return null

  const m = snapshot.metrics[regionId]
  if (!m) return null

  const rs = snapshot.regions[regionId]
  if (!rs) return null

  // Build mini sparkline from prevalence history (last 30 points)
  const prevHistory = snapshot.prevalenceHistory.slice(-30)
  const maxPrev = Math.max(1, ...prevHistory.map(p => p.value))
  const sparkPath = prevHistory.length > 1
    ? prevHistory.map((p, i) => `${i === 0 ? 'M' : 'L'}${(i / (prevHistory.length - 1)) * 100},${20 - (p.value / maxPrev) * 18}`).join(' ')
    : ''

  const rtColor = m.Rt > 1 ? 'text-red-400' : m.Rt > 0.7 ? 'text-amber-300' : 'text-emerald-400'
  const hospColor = m.hospitalUtilization > 1 ? 'text-red-400' : m.hospitalUtilization > 0.7 ? 'text-amber-300' : 'text-emerald-400'

  // Position tooltip near cursor, flipping if near edge
  const tooltipX = pos ? Math.min(pos.x + 16, window.innerWidth - 220) : 0
  const tooltipY = pos ? Math.min(pos.y + 16, window.innerHeight - 200) : 0

  return (
    <div
      ref={tooltipRef}
      className="pointer-events-none fixed z-50 w-52 rounded-sm border border-white/20 bg-popover/95 p-2.5 shadow-xl backdrop-blur"
      style={{ left: tooltipX, top: tooltipY }}
    >
      {/* Header */}
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-foreground">{region.name}</span>
        <span className="text-[9px] text-muted-foreground">{region.iso2 ?? region.continent}</span>
      </div>

      {/* Population */}
      <div className="mt-0.5 flex items-center gap-1 text-[10px] text-muted-foreground">
        <Users className="h-2.5 w-2.5" />
        pop {fmt(region.population)} · age {region.medianAge} · {region.bedsPer1000.toFixed(1)} beds/1k
      </div>

      {/* Key metrics grid */}
      <div className="mt-2 grid grid-cols-2 gap-x-2 gap-y-1 text-[10px]">
        <Metric icon={<Activity className="h-2.5 w-2.5" />} label="Active" value={fmt(m.infectious)} color="text-red-400" />
        <Metric icon={<Skull className="h-2.5 w-2.5" />} label="Deaths" value={fmt(m.deceased)} color="text-zinc-400" />
        <Metric icon={<BedDouble className="h-2.5 w-2.5" />} label="Hosp" value={fmt(m.hospitalized)} color={hospColor} />
        <Metric icon={<ShieldCheck className="h-2.5 w-2.5" />} label="Vacc" value={`${((m.vaccinated / m.population) * 100).toFixed(0)}%`} color="text-sky-300" />
      </div>

      {/* R_t and attack rate */}
      <div className="mt-2 flex items-center justify-between border-t border-border pt-1.5 text-[10px]">
        <span className="text-muted-foreground">R_t</span>
        <span className={cn('font-mono font-bold', rtColor)}>{m.Rt.toFixed(2)}</span>
        <span className="text-muted-foreground ml-2">Attack</span>
        <span className="font-mono text-foreground">{(m.attackRate * 100).toFixed(1)}%</span>
      </div>

      {/* Hospital utilization bar */}
      <div className="mt-1.5">
        <div className="flex items-center justify-between text-[9px] text-muted-foreground">
          <span>Hospital util.</span>
          <span className={hospColor}>{(m.hospitalUtilization * 100).toFixed(0)}%</span>
        </div>
        <div className="mt-0.5 h-1 overflow-hidden rounded-full bg-muted">
          <div
            className={cn('h-full', m.hospitalUtilization > 1 ? 'bg-red-500' : m.hospitalUtilization > 0.7 ? 'bg-amber-400' : 'bg-emerald-400')}
            style={{ width: `${Math.min(100, m.hospitalUtilization * 100)}%` }}
          />
        </div>
      </div>

      {/* Mini prevalence sparkline */}
      {sparkPath && (
        <div className="mt-2 border-t border-border pt-1.5">
          <div className="text-[9px] text-muted-foreground">Prevalence (30d)</div>
          <svg viewBox="0 0 100 20" preserveAspectRatio="none" className="mt-0.5 h-5 w-full">
            <path d={sparkPath} fill="none" stroke="rgba(244,63,94,0.8)" strokeWidth="0.5" vectorEffect="non-scaling-stroke" />
          </svg>
        </div>
      )}

      {/* SIMULATED DATA tag */}
      <div className="mt-1.5 text-right text-[8px] font-mono uppercase tracking-wider text-amber-300/60">
        Simulated
      </div>
    </div>
  )
}

function Metric({ icon, label, value, color }: { icon: React.ReactNode; label: string; value: string; color: string }) {
  return (
    <div className="flex items-center gap-1">
      <span className="text-muted-foreground">{icon}</span>
      <span className="text-muted-foreground">{label}</span>
      <span className={cn('font-mono font-medium', color)}>{value}</span>
    </div>
  )
}
