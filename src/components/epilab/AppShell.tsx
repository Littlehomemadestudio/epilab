'use client'

import * as React from 'react'
import dynamic from 'next/dynamic'
import { Panel, PanelGroup, PanelResizeHandle } from 'react-resizable-panels'
import { useEpiLab } from '@/lib/sim/store'
import { TopBar } from './panels/TopBar'
import { ObjectiveBar } from './panels/ObjectiveBar'
import { ErrorBoundary } from './ErrorBoundary'
import { cn } from '@/lib/utils'

// Import useResizeObserver from its own file
import { useResizeObserver } from './map/useResizeObserver'

// 3D Globe — lazy-loaded, optional (toggle between 2D map and 3D globe)
const Globe3D = dynamic(() => import('./globe/Globe3D').then(m => ({ default: m.Globe3D })), { ssr: false, loading: () => <PanelLoading label="Globe" /> })
// 2D SVG Map — default, lightweight, stable
const WorldMap = dynamic(() => import('./map/WorldMap').then(m => ({ default: m.WorldMap })), { ssr: false, loading: () => <PanelLoading label="Map" /> })

// Lazy-load heavy panels
const Timeline = dynamic(() => import('./panels/Timeline').then(m => ({ default: m.Timeline })), { ssr: false, loading: () => <PanelLoading label="Timeline" /> })
const SetupPanel = dynamic(() => import('./panels/SetupPanel').then(m => ({ default: m.SetupPanel })), { ssr: false, loading: () => <PanelLoading label="Setup" /> })
const InterventionsPanel = dynamic(() => import('./panels/InterventionsPanel').then(m => ({ default: m.InterventionsPanel })), { ssr: false, loading: () => <PanelLoading label="Interventions" /> })
const ScenarioIntro = dynamic(() => import('./ScenarioIntro').then(m => ({ default: m.ScenarioIntro })), { ssr: false })
const RegionInspector = dynamic(() => import('./panels/RegionInspector').then(m => ({ default: m.RegionInspector })), { ssr: false, loading: () => <PanelLoading /> })
const ScientificPanel = dynamic(() => import('./panels/ScientificPanel').then(m => ({ default: m.ScientificPanel })), { ssr: false, loading: () => <PanelLoading /> })
const WhyPanel = dynamic(() => import('./panels/WhyPanel').then(m => ({ default: m.WhyPanel })), { ssr: false, loading: () => <PanelLoading /> })
const ExperimentsPanel = dynamic(() => import('./panels/ExperimentsPanel').then(m => ({ default: m.ExperimentsPanel })), { ssr: false, loading: () => <PanelLoading /> })
const MonteCarloPanel = dynamic(() => import('./panels/MonteCarloPanel').then(m => ({ default: m.MonteCarloPanel })), { ssr: false, loading: () => <PanelLoading /> })
const AgentInspector = dynamic(() => import('./panels/AgentInspector').then(m => ({ default: m.AgentInspector })), { ssr: false, loading: () => <PanelLoading /> })
import { Microscope, ChevronLeft, ChevronRight } from 'lucide-react'

export function AppShell() {
  // Drive the simulation loop. The rAF loop runs continuously; tick() internally
  // checks `running` and no-ops if paused. We DON'T depend on `running` here
  // to avoid re-subscribing the effect on every play/pause toggle.
  const tick = useEpiLab((s) => s.tick)
  React.useEffect(() => {
    let raf = 0
    const loop = () => {
      tick(16)  // ~16ms per frame
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [tick])

  // Keyboard shortcuts: space=play/pause, →=step, 1-5=speed
  React.useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      // Ignore if user is typing in an input/textarea
      const target = e.target as HTMLElement
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable) return

      const store = useEpiLab.getState()
      if (!store.snapshot) return

      switch (e.key) {
        case ' ':
          e.preventDefault()
          store.setRunning(!store.running)
          break
        case 'ArrowRight':
          e.preventDefault()
          store.setRunning(false)
          store.step()
          break
        case '1': store.setSpeed(0.5); break
        case '2': store.setSpeed(1); break
        case '3': store.setSpeed(5); break
        case '4': store.setSpeed(25); break
        case '5': store.setSpeed(100); break
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [])

  const setupOpen = useEpiLab((s) => s.setupOpen)
  const interventionsOpen = useEpiLab((s) => s.interventionsOpen)
  const activeRightPanel = useEpiLab((s) => s.activeRightPanel)
  const [use3DGlobe, setUse3DGlobe] = React.useState(false)

  const { ref: mapWrapRef, size: mapSize } = useResizeObserver<HTMLDivElement>()

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-background text-foreground">
      <ScenarioIntro />
      <TopBar />
      <ObjectiveBar />
      <div className="min-h-0 flex-1">
        <PanelGroup direction="horizontal" autoSaveId="epilab-cols">
          {/* Left column — Setup + Interventions */}
          {(setupOpen || interventionsOpen) && (
            <>
              <Panel defaultSize={18} minSize={14} maxSize={28} order={1} className="bg-card">
                <div className="flex h-full flex-col">
                  {setupOpen && (
                    <div className={cn('min-h-0 flex-1', interventionsOpen && 'flex-[3]')}>
                      <SetupPanel />
                    </div>
                  )}
                  {interventionsOpen && (
                    <div className={cn('min-h-0', setupOpen ? 'flex-[2] border-t border-border' : 'flex-1')}>
                      <InterventionsPanel />
                    </div>
                  )}
                </div>
              </Panel>
              <PanelResizeHandle className="w-1 bg-border hover:bg-primary/40" />
            </>
          )}
          {/* Center — Map/Globe + Timeline */}
          <Panel defaultSize={56} minSize={30} order={2} className="flex min-h-0 flex-col">
            <div ref={mapWrapRef} className="relative min-h-0 flex-1">
              {mapSize.width > 0 && mapSize.height > 0 && (
                <ErrorBoundary label="Map error">
                  {use3DGlobe ? (
                    <Globe3D width={mapSize.width} height={mapSize.height} />
                  ) : (
                    <WorldMap width={mapSize.width} height={mapSize.height} />
                  )}
                </ErrorBoundary>
              )}
              {/* 2D/3D toggle */}
              <button
                onClick={() => setUse3DGlobe(!use3DGlobe)}
                className="absolute bottom-3 left-3 z-20 flex items-center gap-1.5 rounded-sm border border-white/10 bg-black/70 px-2.5 py-1.5 text-[10px] font-mono uppercase tracking-wider text-white/60 backdrop-blur hover:text-white/90"
                title={use3DGlobe ? "Switch to 2D map" : "Switch to 3D globe"}
              >
                {use3DGlobe ? '2D Map' : '3D Globe'}
              </button>
            </div>
            <div className="h-44 shrink-0 border-t border-border">
              <Timeline />
            </div>
          </Panel>
          <PanelResizeHandle className="w-1 bg-border hover:bg-primary/40" />
          {/* Right column — tabbed */}
          <Panel defaultSize={26} minSize={18} maxSize={42} order={3} className="bg-card">
            <RightColumnSwitcher active={activeRightPanel} />
          </Panel>
        </PanelGroup>
      </div>
      <Footer />
    </div>
  )
}

function RightColumnSwitcher({ active }: { active: 'inspector' | 'why' | 'science' | 'experiments' | 'montecarlo' | 'agents' }) {
  // Subtle tab strip at the top of the right column for visual continuity.
  const setActive = useEpiLab((s) => s.setActiveRightPanel)
  const selectedId = useEpiLab((s) => s.selectedRegionId)
  const tabs: { id: typeof active; label: string; accent?: boolean; accentColor?: 'amber' | 'fuchsia' | 'cyan' }[] = [
    { id: 'inspector', label: 'Inspect' },
    { id: 'why', label: 'Why?', accent: true, accentColor: 'amber' },
    { id: 'science', label: 'Science' },
    { id: 'montecarlo', label: 'MC·Sweep', accent: true, accentColor: 'fuchsia' },
    { id: 'agents', label: 'Agents', accent: true, accentColor: 'cyan' },
    { id: 'experiments', label: 'Experiments' },
  ]
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center border-b border-border bg-muted/30">
        {tabs.map((t) => {
          const accentClass = t.accentColor === 'fuchsia' ? 'border-fuchsia-400 text-fuchsia-300'
            : t.accentColor === 'cyan' ? 'border-cyan-400 text-cyan-300'
            : 'border-amber-400 text-amber-300'
          return (
            <button
              key={t.id}
              onClick={() => setActive(t.id)}
              className={cn(
                'flex-1 px-1 py-1.5 text-[9px] font-mono uppercase tracking-wider transition-colors',
                active === t.id
                  ? t.accent
                    ? `border-b-2 ${accentClass}`
                    : 'border-b-2 border-primary text-foreground'
                  : 'text-muted-foreground hover:text-foreground',
                t.id === 'inspector' && !selectedId && 'opacity-50',
                t.id === 'agents' && !selectedId && 'opacity-50',
              )}
            >
              {t.label}
            </button>
          )
        })}
      </div>
      <div className="min-h-0 flex-1">
        {active === 'inspector' && <RegionInspector />}
        {active === 'why' && <WhyPanel />}
        {active === 'science' && <ScientificPanel />}
        {active === 'montecarlo' && <MonteCarloPanel />}
        {active === 'agents' && <AgentInspector />}
        {active === 'experiments' && <ExperimentsPanel />}
      </div>
    </div>
  )
}

function Footer() {
  return (
    <footer className="flex h-7 shrink-0 items-center justify-between border-t border-border bg-card px-3 text-[10px] text-muted-foreground">
      <div className="flex items-center gap-3">
        <span className="font-mono uppercase tracking-wider">EpiLab v2.0</span>
        <span className="hidden sm:inline">·</span>
        <span className="hidden sm:inline">A scientific epidemiology sandbox. <span className="text-amber-300/80">Not a real-world forecasting system.</span></span>
      </div>
      <div className="flex items-center gap-3">
        <span className="flex items-center gap-1"><Microscope className="h-3 w-3" />SEIR · RK4 · Multi-region · Agent-based</span>
        <span>·</span>
        <span className="font-mono">60 regions · ~6.6B synthetic people</span>
      </div>
    </footer>
  )
}

function PanelLoading({ label }: { label?: string }) {
  return (
    <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
      <div className="flex flex-col items-center gap-2">
        <div className="h-4 w-4 animate-spin rounded-full border-2 border-muted border-t-foreground" />
        <span className="font-mono text-[10px] uppercase tracking-wider">{label ? `${label} loading…` : 'Loading…'}</span>
      </div>
    </div>
  )
}
