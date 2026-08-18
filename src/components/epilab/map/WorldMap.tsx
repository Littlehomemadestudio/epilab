'use client'

import { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import { geoNaturalEarth1, geoPath } from 'd3-geo'
import { feature } from 'topojson-client'
import type { FeatureCollection } from 'topojson-client'
import type { GeometryCollection } from 'topojson-specification'
import { useEpiLab, REGIONS, REGIONS_BY_ID, TRAVEL_EDGES } from '@/lib/sim/store'
import type { SimulationSnapshot } from '@/lib/sim/types'
import { MapOverlay } from './MapOverlay'
import { CountryTooltip } from './CountryTooltip'
import { cn } from '@/lib/utils'

// Inferred projection type.
type Projection = ReturnType<typeof geoNaturalEarth1>
type PathFn = ReturnType<typeof geoPath>
import type { PointerEvent as ReactPointerEvent, WheelEvent as ReactWheelEvent } from 'react'

// Color helpers — infection intensity by prevalence (I / N).
function prevalenceColor(prev: number, vacc: number): string {
  // No infections: subtle land color, lighter when vaccination coverage is high.
  if (prev <= 0) {
    // Slight green tint for high-vaccination regions (immune).
    const v = Math.min(1, vacc)
    // Mix from neutral land to immune-green.
    const r = 38 + (10 - 38) * v
    const g = 46 + (60 - 46) * v
    const b = 56 + (50 - 56) * v
    return `rgb(${r.toFixed(0)},${g.toFixed(0)},${b.toFixed(0)})`
  }
  // Map prevalence (log scale) to a heat color: yellow → orange → red → dark red.
  // 1e-6 .. 0.05
  const t = Math.min(1, Math.log10(prev * 1e6 + 1) / Math.log10(50000))
  // HSL from 50 (yellow) → 0 (red)
  const h = 50 - 50 * t
  const s = 70 + 10 * t
  const l = 55 - 25 * t
  return `hsl(${h.toFixed(0)},${s.toFixed(0)}%,${l.toFixed(0)}%)`
}

interface WorldMapProps {
  width: number
  height: number
}

interface CountryFeature {
  id: string
  name: string
  path: string
}

export function WorldMap({ width, height }: WorldMapProps) {
  const [features, setFeatures] = useState<CountryFeature[]>([])
  const [projection, setProjection] = useState<Projection | null>(null)
  const [geoPathFn, setGeoPathFn] = useState<PathFn | null>(null)
  const [hovered, setHovered] = useState<string | null>(null)
  const [transform, setTransform] = useState<{ x: number; y: number; k: number }>({ x: 0, y: 0, k: 1 })
  const dragRef = useRef<{ startX: number; startY: number; baseX: number; baseY: number; moved: boolean } | null>(null)

  const snapshot = useEpiLab((s) => s.snapshot)
  const selectedRegionId = useEpiLab((s) => s.selectedRegionId)
  const selectRegion = useEpiLab((s) => s.selectRegion)
  const selectTravelEdge = useEpiLab((s) => s.selectTravelEdge)
  const [overlayMode, setOverlayMode] = useState<'prevalence' | 'vaccination' | 'healthcare' | 'mortality'>('prevalence')

  // Load topojson once.
  useEffect(() => {
    let cancelled = false
    fetch('/world-110m.json')
      .then((r) => r.json())
      .then((topo: any) => {
        if (cancelled) return
        const fc = feature(topo, topo.objects.countries as GeometryCollection) as unknown as FeatureCollection
        const list: CountryFeature[] = []
        for (const f of fc.features) {
          const id = String((f as any).id ?? '')
          const name = (f.properties as any)?.name ?? id
          list.push({ id, name, path: '' })
        }
        // Build projection to fit the world into our viewport.
        const proj = geoNaturalEarth1()
          .scale((width - 4) / 6.1)
          .translate([width / 2, height / 2 + 20])
        const gp = geoPath(proj)
        const withPaths: CountryFeature[] = []
        const seenIds = new Set<string>()
        let anonIdx = 0
        for (const f of fc.features) {
          const rawId = String((f as any).id ?? '')
          // Some topojson features share IDs (e.g. parent + islands); dedupe by id.
          // Features with empty IDs (N. Cyprus, Somaliland, Kosovo) get unique synthetic IDs.
          const id = rawId || `anon-${anonIdx++}`
          if (seenIds.has(id)) continue
          seenIds.add(id)
          const name = (f.properties as any)?.name ?? id
          const path = gp(f) ?? ''
          if (path) withPaths.push({ id, name, path })
        }
        setFeatures(withPaths)
        // d3 projection & geoPath objects are functions; wrap them so React's useState
        // updater doesn't treat them as functional state updates (which would call
        // the projection with the previous state — TypeError on null).
        setProjection(() => proj)
        setGeoPathFn(() => gp)
      })
      .catch((e) => console.error('Failed to load world topojson:', e))
    return () => { cancelled = true }
  }, [width, height])

  // Project a lng/lat to screen coords given current transform.
  const projectPoint = useCallback((lng: number, lat: number): [number, number] => {
    if (!projection) return [0, 0]
    const p = projection([lng, lat])
    if (!p) return [0, 0]
    return p
  }, [projection])

  // Pan + zoom handlers.
  const onPointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    (e.target as Element).setPointerCapture?.(e.pointerId)
    dragRef.current = { startX: e.clientX, startY: e.clientY, baseX: transform.x, baseY: transform.y, moved: false }
  }
  const onPointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (dragRef.current) {
      const dx = e.clientX - dragRef.current.startX
      const dy = e.clientY - dragRef.current.startY
      if (Math.abs(dx) > 2 || Math.abs(dy) > 2) dragRef.current.moved = true
      setTransform((t) => ({ ...t, x: dragRef.current!.baseX + dx, y: dragRef.current!.baseY + dy }))
    }
  }
  const onPointerUp = (e: ReactPointerEvent<SVGSVGElement>) => {
    (e.target as Element).releasePointerCapture?.(e.pointerId)
    dragRef.current = null
  }
  const onWheel = (e: ReactWheelEvent<SVGSVGElement>) => {
    e.preventDefault()
    const delta = -e.deltaY * 0.001
    // Read rect BEFORE calling setTransform — the currentTarget may become
    // null inside the setTransform callback (React may re-render synchronously).
    const svgEl = e.currentTarget as SVGSVGElement | null
    const rect = svgEl?.getBoundingClientRect()
    if (!rect) return
    setTransform((t) => {
      const newK = Math.max(0.6, Math.min(12, t.k * (1 + delta)))
      // Zoom toward cursor position.
      const cx = e.clientX - rect.left
      const cy = e.clientY - rect.top
      // Adjust translation so the point under cursor stays put.
      const ratio = newK / t.k
      const newX = cx - (cx - t.x) * ratio
      const newY = cy - (cy - t.y) * ratio
      return { x: newX, y: newY, k: newK }
    })
  }

  const zoomBy = (factor: number) => {
    setTransform((t) => {
      const newK = Math.max(0.6, Math.min(12, t.k * factor))
      const cx = width / 2
      const cy = height / 2
      const ratio = newK / t.k
      const newX = cx - (cx - t.x) * ratio
      const newY = cy - (cy - t.y) * ratio
      return { x: newX, y: newY, k: newK }
    })
  }
  const resetView = () => setTransform({ x: 0, y: 0, k: 1 })

  // Compute prevalence per region for coloring.
  const prevalenceByRegion = useMemo(() => {
    const m: Record<string, { prev: number; vacc: number; inf: number }> = {}
    if (snapshot) {
      for (const r of REGIONS) {
        const rs = snapshot.regions[r.id]
        const rm = snapshot.metrics[r.id]
        if (rs && rm) {
          m[r.id] = {
            prev: rm.prevalence,
            vacc: (rs.V + rs.R) / r.population,
            inf: rs.I,
          }
        }
      }
    }
    return m
  }, [snapshot])

  // Travel routes to draw.
  const travelRoutes = useMemo(() => {
    if (!snapshot) return []
    return TRAVEL_EDGES
      .filter((e) => REGIONS_BY_ID[e.fromId] && REGIONS_BY_ID[e.toId])
      .map((e) => {
        const from = REGIONS_BY_ID[e.fromId]
        const to = REGIONS_BY_ID[e.toId]
        const [x1, y1] = projectPoint(from.lng, from.lat)
        const [x2, y2] = projectPoint(to.lng, to.lat)
        const fromInf = snapshot.regions[e.fromId]?.I ?? 0
        const toInf = snapshot.regions[e.toId]?.I ?? 0
        // Only show routes that are active (travel not fully restricted) and where origin has infections OR destination does.
        const hasFlow = fromInf > 0.5 || toInf > 0.5
        return { x1, y1, x2, y2, fromId: e.fromId, toId: e.toId, hasFlow, fromInf, toInf, travelers: e.travelersPerDay }
      })
  }, [snapshot, projectPoint])

  if (!features.length || !projection) {
    return (
      <div className="flex h-full w-full items-center justify-center text-sm text-muted-foreground">
        Loading world cartography…
      </div>
    )
  }

  const selectedEdge = useEpiLab.getState().selectedTravelEdge

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0a0e14]">
      {/* Map HUD overlay — global status, sparklines, healthcare strain, hotspots */}
      <MapOverlay />
      {/* Subtle grid backdrop */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.06]"
        style={{
          backgroundImage:
            'linear-gradient(rgba(255,255,255,0.5) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.5) 1px, transparent 1px)',
          backgroundSize: '60px 60px',
        }}
      />
      <svg
        width={width}
        height={height}
        className="absolute inset-0 cursor-grab active:cursor-grabbing"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerLeave={onPointerUp}
        onWheel={onWheel}
      >
        <defs>
          <radialGradient id="oceanGlow" cx="50%" cy="50%" r="60%">
            <stop offset="0%" stopColor="#0f1620" />
            <stop offset="100%" stopColor="#070a10" />
          </radialGradient>
          <style>{`
            @keyframes epilab-pulse {
              0% { opacity: 0.6; transform: scale(1); }
              50% { opacity: 0.2; transform: scale(1.4); }
              100% { opacity: 0.6; transform: scale(1); }
            }
            .epilab-hot-pulse {
              animation: epilab-pulse 2s ease-in-out infinite;
              transform-origin: center;
              transform-box: fill-box;
            }
            @keyframes epilab-dash {
              0% { stroke-dashoffset: 20; }
              100% { stroke-dashoffset: 0; }
            }
            .epilab-travel-flow {
              stroke-dasharray: 3 17;
              animation: epilab-dash 1.5s linear infinite;
            }
          `}</style>
        </defs>
        <rect width={width} height={height} fill="url(#oceanGlow)" />
        <g transform={`translate(${transform.x},${transform.y}) scale(${transform.k})`}>
          {/* Ocean sphere outline */}
          <g>
            {geoPathFn && (
              <path
                d={geoPathFn({ type: 'Sphere' }) ?? ''}
                fill="none"
                stroke="rgba(120,140,160,0.25)"
                strokeWidth={0.5}
              />
            )}
            {/* Graticule */}
            {geoPathFn && (
              <path
                d={geoPathFn({ type: 'Graticule' }) ?? ''}
                fill="none"
                stroke="rgba(120,140,160,0.10)"
                strokeWidth={0.4}
              />
            )}
          </g>

          {/* Countries */}
          {features.map((f) => {
            // Match by ISO numeric id; some topojson ids have leading zeros.
            const id = f.id
            const regionData = REGIONS_BY_ID[id]
            const prevalence = prevalenceByRegion[id]
            const isSimmed = !!regionData
            const isSelected = selectedRegionId === id
            const isHovered = hovered === id

            // Compute fill color based on overlay mode
            let fillColor: string
            if (prevalence && snapshot && snapshot.metrics[id]) {
              const m = snapshot.metrics[id]
              const rs = snapshot.regions[id]
              if (overlayMode === 'prevalence') {
                fillColor = prevalenceColor(prevalence.prev, prevalence.vacc)
              } else if (overlayMode === 'vaccination') {
                const vaccFrac = rs.V / regionData.population
                const t = Math.min(1, vaccFrac)
                fillColor = `hsl(${200 - t * 140}, ${50 + t * 30}%, ${30 + t * 25}%)`
              } else if (overlayMode === 'healthcare') {
                const util = m.hospitalUtilization
                if (util > 1) fillColor = `hsl(0, 80%, ${30 + Math.min(20, (util - 1) * 10)}%)`
                else if (util > 0.7) fillColor = `hsl(30, 70%, 35%)`
                else if (util > 0.3) fillColor = `hsl(60, 50%, 30%)`
                else fillColor = '#1a2a1a'
              } else if (overlayMode === 'mortality') {
                const mortRate = m.mortalityRate
                const t = Math.min(1, mortRate * 50)
                fillColor = `hsl(0, ${30 + t * 50}%, ${20 + t * 15}%)`
              } else {
                fillColor = prevalenceColor(prevalence.prev, prevalence.vacc)
              }
            } else if (isSimmed && overlayMode === 'vaccination') {
              fillColor = `hsl(${200 - regionData.baselineVaccination * 140}, ${50 + regionData.baselineVaccination * 30}%, ${30 + regionData.baselineVaccination * 25}%)`
            } else if (isSimmed) {
              fillColor = prevalenceColor(0, regionData.baselineVaccination)
            } else {
              fillColor = '#1a212b'
            }
            return (
              <path
                key={id}
                d={f.path}
                fill={fillColor}
                stroke={
                  isSelected
                    ? '#e2e8f0'
                    : isHovered
                      ? 'rgba(255,255,255,0.6)'
                      : 'rgba(15,20,28,0.6)'
                }
                strokeWidth={isSelected ? 1.0 : 0.4}
                style={{ cursor: isSimmed ? 'pointer' : 'default' }}
                onPointerEnter={() => setHovered(id)}
                onPointerLeave={() => setHovered(null)}
                onClick={(e) => {
                  if (dragRef.current?.moved) return
                  e.stopPropagation()
                  if (isSimmed) selectRegion(id)
                }}
              >
                <title>{`${f.name}${regionData ? ` — pop ${regionData.population.toLocaleString()}` : ''}`}</title>
              </path>
            )
          })}

          {/* Travel routes */}
          {travelRoutes.map((r, i) => {
            const isSel = selectedEdge && selectedEdge.fromId === r.fromId && selectedEdge.toId === r.toId
            const inf = Math.max(r.fromInf, r.toInf)
            // Color by traffic + infection activity
            const opacity = r.hasFlow ? 0.5 : 0.08
            const stroke = r.hasFlow ? `hsl(${Math.min(20, 20 + Math.log10(inf + 1) * 4)}, 90%, 60%)` : 'rgba(120,140,160,0.3)'
            // Curved arc
            const mx = (r.x1 + r.x2) / 2
            const my = (r.y1 + r.y2) / 2
            const dx = r.x2 - r.x1
            const dy = r.y2 - r.y1
            const dist = Math.hypot(dx, dy)
            // Perpendicular offset for arc curvature
            const offset = Math.min(40, dist * 0.15)
            const cx = mx - (dy / (dist || 1)) * offset
            const cy = my + (dx / (dist || 1)) * offset
            const path = `M${r.x1},${r.y1} Q${cx},${cy} ${r.x2},${r.y2}`
            return (
              <path
                key={`edge-${i}`}
                d={path}
                fill="none"
                stroke={stroke}
                strokeWidth={isSel ? 2.2 : 0.6}
                opacity={opacity}
                className={r.hasFlow ? 'epilab-travel-flow' : undefined}
                style={{ cursor: 'pointer' }}
                onPointerEnter={() => setHovered(null)}
                onClick={(e) => {
                  e.stopPropagation()
                  selectTravelEdge({ fromId: r.fromId, toId: r.toId })
                }}
              />
            )
          })}

          {/* Outbreak hotspots — pulsing markers for high-prevalence regions */}
          {snapshot && REGIONS.map((r) => {
            const rs = snapshot.regions[r.id]
            if (!rs || rs.I < 1) return null
            const [x, y] = projectPoint(r.lng, r.lat)
            const intensity = Math.min(1, Math.log10(rs.I + 1) / 6)
            const radius = 3 + intensity * 8
            return (
              <g key={`hot-${r.id}`} pointerEvents="none">
                <circle cx={x} cy={y} r={radius * 2.4} fill="rgba(255,90,40,0.10)" className="epilab-hot-pulse" />
                <circle cx={x} cy={y} r={radius * 1.5} fill="rgba(255,90,40,0.18)" />
                <circle cx={x} cy={y} r={radius} fill="rgba(255,160,40,0.85)" stroke="rgba(255,255,255,0.7)" strokeWidth={0.5} />
              </g>
            )
          })}

          {/* Region centroids — small dots for simmed regions */}
          {REGIONS.map((r) => {
            const [x, y] = projectPoint(r.lng, r.lat)
            const isSelected = selectedRegionId === r.id
            const isHovered = hovered === r.id
            const showLabel = isSelected || isHovered
            return (
              <g key={`hub-${r.id}`}>
                <circle
                  cx={x}
                  cy={y}
                  r={isSelected ? 2.5 : 1.1}
                  fill={isSelected ? '#e2e8f0' : 'rgba(180,200,220,0.4)'}
                  stroke={isSelected ? '#0a0e14' : 'none'}
                  strokeWidth={0.5}
                  pointerEvents="none"
                />
                {showLabel && (
                  <g pointerEvents="none">
                    <rect
                      x={x + 4}
                      y={y - 7}
                      width={r.name.length * 5.5 + 8}
                      height={14}
                      rx={2}
                      fill="rgba(10,14,20,0.9)"
                      stroke="rgba(255,255,255,0.2)"
                      strokeWidth={0.5}
                    />
                    <text
                      x={x + 8}
                      y={y + 3}
                      fill={isSelected ? '#e2e8f0' : 'rgba(200,210,220,0.9)'}
                      fontSize={9}
                      fontFamily="monospace"
                      fontWeight={isSelected ? 600 : 400}
                    >
                      {r.name}
                    </text>
                  </g>
                )}
              </g>
            )
          })}
        </g>
      </svg>

      {/* Map controls */}
      <div className="absolute bottom-3 right-3 z-10 flex flex-col gap-1">
        <button
          onClick={() => zoomBy(1.4)}
          className="h-8 w-8 rounded-sm border border-white/10 bg-black/60 text-white/80 backdrop-blur hover:bg-black/80 hover:text-white"
          title="Zoom in"
        >+</button>
        <button
          onClick={() => zoomBy(1 / 1.4)}
          className="h-8 w-8 rounded-sm border border-white/10 bg-black/60 text-white/80 backdrop-blur hover:bg-black/80 hover:text-white"
          title="Zoom out"
        >−</button>
        <button
          onClick={resetView}
          className="h-8 w-8 rounded-sm border border-white/10 bg-black/60 text-white/80 text-[10px] backdrop-blur hover:bg-black/80 hover:text-white"
          title="Reset view"
        >⌂</button>
      </div>

      {/* Overlay mode selector */}
      <div className="absolute top-3 left-1/2 -translate-x-1/2 z-10 flex items-center gap-0.5 rounded-sm border border-white/10 bg-black/70 p-0.5 backdrop-blur">
        {(['prevalence', 'vaccination', 'healthcare', 'mortality'] as const).map((mode) => (
          <button
            key={mode}
            onClick={() => setOverlayMode(mode)}
            className={cn(
              'rounded-[2px] px-2 py-1 text-[9px] font-mono uppercase tracking-wider transition-colors',
              overlayMode === mode
                ? 'bg-primary text-primary-foreground'
                : 'text-white/50 hover:text-white/80',
            )}
          >
            {mode}
          </button>
        ))}
      </div>

      {/* Legend */}
      <div className="absolute bottom-3 left-3 z-10 rounded-sm border border-white/10 bg-black/60 px-3 py-2 text-[10px] text-white/70 backdrop-blur">
        <div className="mb-1 font-mono uppercase tracking-wider text-white/50">
          {overlayMode === 'prevalence' && 'Prevalence (I/N)'}
          {overlayMode === 'vaccination' && 'Vaccination coverage'}
          {overlayMode === 'healthcare' && 'Hospital utilization'}
          {overlayMode === 'mortality' && 'Mortality rate'}
        </div>
        <div className="flex items-center gap-1">
          {overlayMode === 'prevalence' && (
            <>
              <span className="text-white/50">0</span>
              <div className="h-2 w-32 rounded-sm" style={{ background: 'linear-gradient(90deg, hsl(50,70%,55%), hsl(35,75%,45%), hsl(15,80%,35%), hsl(0,85%,25%))' }} />
              <span className="text-white/50">5%+</span>
            </>
          )}
          {overlayMode === 'vaccination' && (
            <>
              <span className="text-white/50">0%</span>
              <div className="h-2 w-32 rounded-sm" style={{ background: 'linear-gradient(90deg, hsl(200,50%,30%), hsl(130,60%,45%), hsl(60,80%,55%))' }} />
              <span className="text-white/50">100%</span>
            </>
          )}
          {overlayMode === 'healthcare' && (
            <>
              <span className="text-white/50">safe</span>
              <div className="h-2 w-32 rounded-sm" style={{ background: 'linear-gradient(90deg, #1a2a1a, hsl(60,50%,30%), hsl(30,70%,35%), hsl(0,80%,30%))' }} />
              <span className="text-red-400">overwhelm</span>
            </>
          )}
          {overlayMode === 'mortality' && (
            <>
              <span className="text-white/50">0%</span>
              <div className="h-2 w-32 rounded-sm" style={{ background: 'linear-gradient(90deg, hsl(0,30%,20%), hsl(0,80%,35%))' }} />
              <span className="text-white/50">2%+</span>
            </>
          )}
        </div>
        <div className="mt-1 flex items-center gap-3">
          <span className="flex items-center gap-1"><span className="inline-block h-2 w-2 rounded-full" style={{ background: 'rgba(255,160,40,0.85)' }} /> Outbreak hub</span>
          <span className="flex items-center gap-1"><span className="inline-block h-2 w-4" style={{ background: 'rgba(120,140,160,0.6)' }} /> Travel route</span>
        </div>
      </div>

      {/* Simulated-data watermark */}
      <div className="absolute right-3 top-3 z-10 rounded-sm border border-amber-500/30 bg-amber-950/40 px-2 py-1 text-[10px] font-mono uppercase tracking-wider text-amber-200/80 backdrop-blur">
        Simulated data · Synthetic population
      </div>

      {/* Country hover tooltip with mini chart */}
      {snapshot && <CountryTooltip regionId={hovered} />}
    </div>
  )
}

// Re-export the hook from the separate file for backward compatibility.
// The hook is in its own file so that importing it doesn't pull in d3-geo.
export { useResizeObserver } from './useResizeObserver'
