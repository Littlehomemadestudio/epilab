'use client'

import * as React from 'react'
import { useEpiLab, REGIONS_BY_ID } from '@/lib/sim/store'
import { REGIONS } from '@/lib/sim/regions'
import { Activity, BedDouble, AlertTriangle, Globe2, Plane, Snowflake, Dna } from 'lucide-react'
import { cn } from '@/lib/utils'

function fmt(n: number): string {
  if (!Number.isFinite(n)) return '—'
  if (n >= 1_000_000_000) return `${(n / 1e9).toFixed(2)}B`
  if (n >= 1_000_000) return `${(n / 1e6).toFixed(2)}M`
  if (n >= 10_000) return `${(n / 1e3).toFixed(1)}K`
  return Math.round(n).toLocaleString()
}

/**
 * Floating overlay on the world map showing global summary metrics + live sparklines.
 * Compact, dark, monospaced — designed to feel like a command-center HUD.
 */
export function MapOverlay() {
  const snapshot = useEpiLab((s) => s.snapshot)
  if (!snapshot) return null

  const g = snapshot.global
  const incidence = snapshot.incidenceHistory.slice(-60)
  const prevalence = snapshot.prevalenceHistory.slice(-60)
  const rt = snapshot.RtHistory.slice(-60)

  // Healthcare strain summary: count regions above 70% / 100% utilization.
  let strainRegions = 0
  let overwhelmRegions = 0
  for (const r of REGIONS) {
    const m = snapshot.metrics[r.id]
    if (!m) continue
    if (m.hospitalUtilization > 1) overwhelmRegions++
    else if (m.hospitalUtilization > 0.7) strainRegions++
  }

  const maxInc = Math.max(1, ...incidence.map((p) => p.value))
  const maxPrev = Math.max(1, ...prevalence.map((p) => p.value))
  const rtMax = Math.max(1.5, ...rt.map((p) => p.value))
  const rtMin = Math.min(0.5, ...rt.map((p) => p.value))
  const rtRange = Math.max(0.1, rtMax - rtMin)

  const sparklinePath = (data: Array<{ day: number; value: number }>, max: number, w = 100, h = 24) => {
    if (data.length < 2) return ''
    return data.map((p, i) => `${i === 0 ? 'M' : 'L'}${(i / (data.length - 1)) * w},${h - (p.value / max) * h}`).join(' ')
  }
  const incPath = sparklinePath(incidence, maxInc)
  const prevPath = sparklinePath(prevalence, maxPrev)
  const rtPath = sparklinePath(rt, rtMax + Math.abs(rtMin) + 1) // include rt=1 baseline space
  const rtOneY = 24 - ((1 - Math.min(0, rtMin)) / (rtMax + Math.abs(rtMin) + 1)) * 24 // approx

  return (
    <div className="pointer-events-none absolute left-3 top-12 z-10 w-56 space-y-1.5">
      {/* Global status */}
      <div className="pointer-events-auto rounded-sm border border-white/10 bg-black/70 p-2.5 text-white/90 backdrop-blur">
        <div className="flex items-center justify-between text-[9px] font-mono uppercase tracking-wider text-white/50">
          <span className="flex items-center gap-1"><Globe2 className="h-3 w-3" /> Global status</span>
          <span>d{g.day}</span>
        </div>

        {/* Rt hero metric */}
        <div className="mt-1.5 flex items-baseline justify-between">
          <span className="text-[9px] font-mono uppercase tracking-wider text-white/50">R_t</span>
          <span className={cn(
            'font-mono text-2xl font-bold tabular-nums',
            g.RtGlobal > 1 ? 'text-red-400' : g.RtGlobal > 0.7 ? 'text-amber-300' : 'text-emerald-400',
          )}>
            {g.RtGlobal.toFixed(2)}
          </span>
        </div>

        {/* Compact stat rows */}
        <div className="mt-2 space-y-0.5 text-[10px]">
          <StatRow label="Active" value={fmt(g.infectious)} color="text-red-400" />
          <StatRow label="Cases" value={fmt(g.totalCases)} color="text-white" />
          <StatRow label="Deaths" value={fmt(g.totalDeaths)} color="text-red-300" />
          <StatRow label="Vaccinated" value={fmt(g.vaccinated)} color="text-sky-300" />
          <StatRow label="Regions w/ cases" value={`${g.infectedRegions}`} color="text-white" />
        </div>
      </div>

      {/* Sparklines */}
      <div className="pointer-events-auto rounded-sm border border-white/10 bg-black/70 p-2 backdrop-blur">
        <Sparkline label="Daily incidence" path={incPath} color="rgba(56,189,248,0.9)" fill="rgba(56,189,248,0.15)" value={fmt(g.newInfections)} />
        <div className="my-1 h-px bg-white/10" />
        <Sparkline label="Active infections" path={prevPath} color="rgba(244,63,94,0.9)" fill="rgba(244,63,94,0.15)" value={fmt(g.infectious)} />
        <div className="my-1 h-px bg-white/10" />
        <div className="relative">
          <Sparkline label="R_t" path={rtPath} color="rgba(168,85,247,0.9)" fill="none" value={g.RtGlobal.toFixed(2)} />
          {/* Rt = 1 reference */}
          <div className="absolute left-0 right-0 border-t border-dashed border-emerald-500/40" style={{ top: `${(1 / (rtMax + Math.abs(rtMin) + 1)) * 100}%` }} />
        </div>
      </div>

      {/* Healthcare strain */}
      {(strainRegions > 0 || overwhelmRegions > 0) && (
        <div className={cn(
          'pointer-events-auto rounded-sm border p-2 text-[10px] backdrop-blur',
          overwhelmRegions > 0
            ? 'border-red-500/40 bg-red-950/50 text-red-200'
            : 'border-amber-500/40 bg-amber-950/50 text-amber-200',
        )}>
          <div className="flex items-center gap-1 font-mono uppercase tracking-wider">
            <BedDouble className="h-3 w-3" /> Healthcare
          </div>
          <div className="mt-1 space-y-0.5">
            {strainRegions > 0 && (
              <div className="flex items-center gap-1">
                <AlertTriangle className="h-2.5 w-2.5" /> {strainRegions} region{strainRegions > 1 ? 's' : ''} strained (&gt;70% beds)
              </div>
            )}
            {overwhelmRegions > 0 && (
              <div className="flex items-center gap-1 font-semibold">
                <AlertTriangle className="h-2.5 w-2.5" /> {overwhelmRegions} region{overwhelmRegions > 1 ? 's' : ''} OVERWHELMED — mortality amplified
              </div>
            )}
          </div>
        </div>
      )}

      {/* Top hotspots */}
      {(() => {
        const hot = REGIONS
          .map((r) => ({ r, m: snapshot.metrics[r.id] }))
          .filter((x) => x.m && x.m.infectious > 1)
          .sort((a, b) => (b.m!.infectious) - (a.m!.infectious))
          .slice(0, 5)
        if (hot.length === 0) return null
        return (
          <div className="pointer-events-auto rounded-sm border border-white/10 bg-black/70 p-2 text-[10px] backdrop-blur">
            <div className="mb-1 flex items-center gap-1 font-mono uppercase tracking-wider text-white/50">
              <Activity className="h-3 w-3" /> Top hotspots
            </div>
            <div className="space-y-0.5">
              {hot.map(({ r, m }) => (
                <div key={r.id} className="flex items-center justify-between gap-2">
                  <span className="truncate text-white/80">{r.name}</span>
                  <span className="font-mono text-white">{fmt(m!.infectious)}</span>
                </div>
              ))}
            </div>
          </div>
        )
      })()}

      {/* Variant tracking */}
      {snapshot.variants && snapshot.variants.length > 0 && (
        <div className="pointer-events-auto rounded-sm border border-purple-500/30 bg-purple-950/40 p-2 text-[10px] backdrop-blur">
          <div className="mb-0.5 flex items-center gap-1 font-mono uppercase tracking-wider text-purple-200/80">
            <Dna className="h-3 w-3" /> Variants ({snapshot.variants.length})
          </div>
          <div className="space-y-0.5">
            {snapshot.variants.slice(-3).map((v, i) => (
              <div key={i} className="flex items-center justify-between gap-1">
                <span className="text-purple-100/90">{v.name}</span>
                <span className="font-mono text-purple-200">β={v.beta.toFixed(2)}</span>
                <span className="text-purple-300/70">esc {(v.immuneEscape * 100).toFixed(0)}%</span>
                <span className="font-mono text-white/40">d{v.emergedOnDay}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Travel activity summary */}
      {snapshot.config.enableTravel && (
        <div className="pointer-events-auto rounded-sm border border-white/10 bg-black/70 p-2 text-[10px] backdrop-blur">
          <div className="mb-0.5 flex items-center gap-1 font-mono uppercase tracking-wider text-white/50">
            <Plane className="h-3 w-3" /> International travel
          </div>
          <div className="text-white/80">
            {snapshot.interventions.some((i) => i.type === 'travel_restriction' && i.activatedOnDay !== undefined)
              ? <span className="text-amber-300">Restricted — flows reduced</span>
              : <span>Active — ~90 routes</span>
            }
          </div>
        </div>
      )}

      {/* Seasonal forcing indicator */}
      {(snapshot.config.seasonalAmplitude ?? 0) > 0 && (
        <div className="pointer-events-auto rounded-sm border border-white/10 bg-black/70 p-2 text-[10px] backdrop-blur">
          <div className="mb-0.5 flex items-center gap-1 font-mono uppercase tracking-wider text-white/50">
            <Snowflake className="h-3 w-3" /> Seasonal forcing
          </div>
          <div className="text-white/80">
            <span>±{Math.round((snapshot.config.seasonalAmplitude ?? 0) * 100)}% β swing</span>
            <span className="ml-1 text-white/50">· peak d{snapshot.config.seasonalPhase ?? 0}</span>
          </div>
          {/* Mini seasonal wave indicator */}
          <svg viewBox="0 0 100 12" preserveAspectRatio="none" className="mt-1 h-3 w-full">
            <path
              d={Array.from({ length: 50 }, (_, i) => {
                const x = (i / 49) * 100
                const day = (i / 49) * 365
                const amp = snapshot.config.seasonalAmplitude ?? 0
                const phase = snapshot.config.seasonalPhase ?? 0
                const y = 6 - amp * 5 * Math.cos(2 * Math.PI * (day - phase) / 365)
                return `${i === 0 ? 'M' : 'L'}${x},${y}`
              }).join(' ')}
              fill="none"
              stroke="rgba(147,197,253,0.7)"
              strokeWidth="0.6"
              vectorEffect="non-scaling-stroke"
            />
            {/* Current position marker */}
            {(() => {
              const day = g.day % 365
              const x = (day / 365) * 100
              const amp = snapshot.config.seasonalAmplitude ?? 0
              const phase = snapshot.config.seasonalPhase ?? 0
              const y = 6 - amp * 5 * Math.cos(2 * Math.PI * (day - phase) / 365)
              return <circle cx={x} cy={y} r="1" fill="rgb(251,191,36)" />
            })()}
          </svg>
        </div>
      )}
    </div>
  )
}

function StatRow({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-white/50">{label}</span>
      <span className={cn('font-mono tabular-nums', color)}>{value}</span>
    </div>
  )
}

function Sparkline({ label, path, color, fill, value }: { label: string; path: string; color: string; fill: string; value: string }) {
  return (
    <div>
      <div className="flex items-center justify-between text-[9px] font-mono uppercase tracking-wider text-white/50">
        <span>{label}</span>
        <span className="text-white">{value}</span>
      </div>
      <svg viewBox="0 0 100 24" preserveAspectRatio="none" className="mt-0.5 h-6 w-full">
        {path && fill !== 'none' && <path d={`${path} L100,24 L0,24 Z`} fill={fill} stroke="none" />}
        {path && <path d={path} fill="none" stroke={color} strokeWidth="0.8" vectorEffect="non-scaling-stroke" />}
      </svg>
    </div>
  )
}
