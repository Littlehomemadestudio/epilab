'use client'

import * as React from 'react'
import { Panel, PanelGroup, PanelResizeHandle } from 'react-resizable-panels'
import { useEpiLab } from '@/lib/sim/store'
import { TopBar } from './panels/TopBar'
import { ObjectiveBar } from './panels/ObjectiveBar'
import { Timeline } from './panels/Timeline'
import { SetupPanel } from './panels/SetupPanel'
import { InterventionsPanel } from './panels/InterventionsPanel'
import { RegionInspector } from './panels/RegionInspector'
import { ScientificPanel } from './panels/ScientificPanel'
import { WhyPanel } from './panels/WhyPanel'
import { ExperimentsPanel } from './panels/ExperimentsPanel'
import { MonteCarloPanel } from './panels/MonteCarloPanel'
import { AgentInspector } from './panels/AgentInspector'
import { WorldMap, useResizeObserver } from './map/WorldMap'
import { ScenarioIntro } from './ScenarioIntro'
import { ErrorBoundary } from './ErrorBoundary'
import { cn } from '@/lib/utils'
import { Microscope, ChevronLeft, ChevronRight } from 'lucide-react'

export function AppShell() {
  // Drive the simulation loop.
  const running = useEpiLab((s) => s.running)
  const tick = useEpiLab((s) => s.tick)
  React.useEffect(() => {
    let raf = 0
    let last = performance.now()
    const loop = (now: number) => {
      const dt = now - last
      last = now
      tick(dt)
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [tick, running])

  const setupOpen = useEpiLab((s) => s.setupOpen)
  const interventionsOpen = useEpiLab((s) => s.interventionsOpen)
  const activeRightPanel = useEpiLab((s) => s.activeRightPanel)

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
          {/* Center — Map + Timeline */}
          <Panel defaultSize={56} minSize={30} order={2} className="flex min-h-0 flex-col">
            <div ref={mapWrapRef} className="min-h-0 flex-1">
              {mapSize.width > 0 && mapSize.height > 0 && (
                <ErrorBoundary label="WorldMap error">
                  <WorldMap width={mapSize.width} height={mapSize.height} />
                </ErrorBoundary>
              )}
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
        <span className="font-mono uppercase tracking-wider">EpiLab v0.1</span>
        <span className="hidden sm:inline">·</span>
        <span className="hidden sm:inline">A scientific epidemiology sandbox. <span className="text-amber-300/80">Not a real-world forecasting system.</span></span>
      </div>
      <div className="flex items-center gap-3">
        <span className="flex items-center gap-1"><Microscope className="h-3 w-3" />SEIR · RK4 · Multi-region</span>
        <span>·</span>
        <span className="font-mono">60 regions · ~6.6B synthetic people</span>
      </div>
    </footer>
  )
}
