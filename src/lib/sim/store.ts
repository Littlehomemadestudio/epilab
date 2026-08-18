'use client'

import { create } from 'zustand'
import { SimulationEngine } from '@/lib/sim/engine'
import { configFromScenario, scenarioById, type Scenario } from '@/lib/sim/scenarios'
import { PATHOGENS } from '@/lib/sim/pathogens'
import { REGIONS, REGIONS_BY_ID, TRAVEL_EDGES } from '@/lib/sim/regions'
import { createIntervention, INTERVENTION_PRESETS } from '@/lib/sim/interventions'
import type {
  SimulationConfig,
  SimulationSnapshot,
  Intervention,
  InterventionType,
  PathogenParams,
} from '@/lib/sim/types'

export type Speed = 0 | 0.5 | 1 | 5 | 25 | 100

interface BaselineData {
  incidenceHistory: Array<{ day: number; value: number }>
  prevalenceHistory: Array<{ day: number; value: number }>
  totalCases: number
  totalDeaths: number
  peakInfections: number
  peakDay: number
}

interface EpiLabState {
  // ─── Setup ───────────────────────────────────────────────────────────
  scenario: Scenario
  config: SimulationConfig
  pendingInterventions: Intervention[]     // interventions armed for the upcoming run
  advancedMode: boolean

  // ─── Runtime ─────────────────────────────────────────────────────────
  engine: SimulationEngine | null
  snapshot: SimulationSnapshot | null
  running: boolean
  speed: Speed
  lastTickAt: number
  lastSnapshotAt: number  // throttle: timestamp of last snapshot update
  selectedRegionId: string | null
  selectedTravelEdge: { fromId: string; toId: string } | null
  whyOpen: boolean
  scientificOpen: boolean
  experimentsOpen: boolean
  setupOpen: boolean
  interventionsOpen: boolean
  activeRightPanel: 'inspector' | 'why' | 'science' | 'experiments' | 'montecarlo' | 'agents'
  baseline: BaselineData | null  // no-intervention baseline for comparison overlay

  // ─── Actions ──────────────────────────────────────────────────────────
  setScenario: (id: string) => void
  setPathogen: (id: string) => void
  setOriginRegion: (id: string) => void
  setInitialInfected: (n: number) => void
  setSeed: (n: number) => void
  setMaxDays: (n: number) => void
  setEnableTravel: (b: boolean) => void
  setStochastic: (b: boolean) => void
  setSubstepsPerDay: (n: number) => void
  setModel: (m: 'SIR' | 'SEIR' | 'SEIRD') => void
  toggleAdvanced: () => void
  overridePathogenParam: (key: keyof PathogenParams, value: number) => void

  addPendingIntervention: (type: InterventionType, scope?: string, overrides?: Partial<Intervention>) => void
  removePendingIntervention: (id: string) => void
  updatePendingIntervention: (id: string, patch: Partial<Intervention>) => void
  activateArmedIntervention: (id: string) => void   // for live interventions during a running sim

  start: () => void
  reset: () => void
  step: () => void
  setRunning: (b: boolean) => void
  setSpeed: (s: Speed) => void
  tick: (dtMs: number) => void   // advances simulation by elapsed real time
  computeBaseline: () => void   // runs a no-intervention baseline for comparison
  clearBaseline: () => void

  selectRegion: (id: string | null) => void
  selectTravelEdge: (e: { fromId: string; toId: string } | null) => void
  toggleWhy: (b?: boolean) => void
  toggleScientific: (b?: boolean) => void
  toggleExperiments: (b?: boolean) => void
  toggleSetup: (b?: boolean) => void
  toggleInterventions: (b?: boolean) => void
  setActiveRightPanel: (p: 'inspector' | 'why' | 'science' | 'experiments' | 'montecarlo' | 'agents') => void

  ingestSnapshot: () => void  // pull a fresh snapshot from engine into state
}

export const useEpiLab = create<EpiLabState>((set, get) => ({
  scenario: scenarioById('patient-zero'),
  config: configFromScenario(scenarioById('patient-zero')),
  pendingInterventions: [],
  advancedMode: false,

  engine: null,
  snapshot: null,
  running: false,
  speed: 1,
  lastTickAt: 0,
  lastSnapshotAt: 0,
  selectedRegionId: null,
  selectedTravelEdge: null,
  baseline: null,
  whyOpen: false,
  scientificOpen: false,
  experimentsOpen: false,
  setupOpen: true,
  interventionsOpen: true,
  activeRightPanel: 'inspector',

  setScenario: (id) => {
    const sc = scenarioById(id)
    const cfg = configFromScenario(sc)
    set({
      scenario: sc,
      config: cfg,
      pendingInterventions: sc.startingInterventions(),
      advancedMode: sc.advanced,
      engine: null,
      snapshot: null,
      running: false,
      speed: 1,
      selectedRegionId: sc.originRegionId,
      setupOpen: true,
    })
  },

  setPathogen: (id) => {
    const p = PATHOGENS.find((x) => x.id === id) ?? PATHOGENS[0]
    set((st) => ({ config: { ...st.config, pathogen: p } }))
  },

  setOriginRegion: (id) => {
    set((st) => ({ config: { ...st.config, originRegionId: id }, selectedRegionId: id }))
  },

  setInitialInfected: (n) => set((st) => ({ config: { ...st.config, initialInfected: Math.max(1, Math.round(n)) } })),
  setSeed: (n) => set((st) => ({ config: { ...st.config, seed: Math.max(0, Math.floor(n)) } })),
  setMaxDays: (n) => set((st) => ({ config: { ...st.config, maxDays: Math.max(30, Math.floor(n)) } })),
  setEnableTravel: (b) => set((st) => ({ config: { ...st.config, enableTravel: b } })),
  setStochastic: (b) => set((st) => ({ config: { ...st.config, stochastic: b, mode: b ? 'stochastic' : 'deterministic' } })),
  setSubstepsPerDay: (n) => set((st) => ({ config: { ...st.config, substepsPerDay: Math.max(1, Math.floor(n)) } })),
  setModel: (m) => set((st) => ({ config: { ...st.config, model: m } })),
  toggleAdvanced: () => set((st) => ({ advancedMode: !st.advancedMode })),

  overridePathogenParam: (key, value) => set((st) => ({
    config: { ...st.config, pathogen: { ...st.config.pathogen, [key]: value } },
  })),

  addPendingIntervention: (type, scope = 'global', overrides = {}) => {
    const iv = createIntervention(type, scope, overrides)
    set((st) => ({ pendingInterventions: [...st.pendingInterventions, iv] }))
  },

  removePendingIntervention: (id) => set((st) => ({ pendingInterventions: st.pendingInterventions.filter((i) => i.id !== id) })),

  updatePendingIntervention: (id, patch) => set((st) => ({
    pendingInterventions: st.pendingInterventions.map((i) => (i.id === id ? { ...i, ...patch } : i)),
  })),

  activateArmedIntervention: (id) => {
    const eng = get().engine
    if (eng) {
      // Find in pending and add to engine, then activate.
      const iv = get().pendingInterventions.find((i) => i.id === id)
      if (iv && iv.activatedOnDay === undefined) {
        const fresh: Intervention = { ...iv, activatedOnDay: undefined, active: false }
        eng.addIntervention(fresh)
        eng.activateIntervention(id)
        get().ingestSnapshot()
      }
    }
  },

  start: () => {
    const { config, pendingInterventions } = get()
    // Re-seed interventions with fresh activation state.
    const freshInterventions = pendingInterventions.map((iv) => ({ ...iv, activatedOnDay: undefined, active: false }))
    // If interventions have activatedOnDay preset (from experiment reload), keep them.
    const eng = new SimulationEngine(config, freshInterventions)
    // For any pre-armed interventions (activatedOnDay !== undefined from reload), activate now.
    for (const iv of freshInterventions) {
      if (iv.activatedOnDay !== undefined && iv.activatedOnDay <= 0) {
        eng.activateIntervention(iv.id)
      }
    }
    const snap = eng.snapshot()
    set({
      engine: eng,
      snapshot: snap,
      running: true,
      speed: 1,
      lastTickAt: performance.now(),
      lastSnapshotAt: performance.now(),
      selectedRegionId: config.originRegionId,
    })
  },

  reset: () => {
    const { config, pendingInterventions } = get()
    const freshInterventions = pendingInterventions.map((iv) => ({ ...iv, activatedOnDay: undefined, active: false }))
    const eng = new SimulationEngine(config, freshInterventions)
    const snap = eng.snapshot()
    set({
      engine: eng,
      snapshot: snap,
      running: false,
      speed: 1,
      lastTickAt: performance.now(),
      lastSnapshotAt: performance.now(),
    })
  },

  step: () => {
    const eng = get().engine
    if (!eng) return
    eng.stepDay()
    get().ingestSnapshot()
  },

  setRunning: (b) => set({ running: b, lastTickAt: performance.now() }),

  setSpeed: (s) => set({ speed: s, lastTickAt: performance.now() }),

  tick: (dtMs) => {
    const { engine, running, speed, lastTickAt, lastSnapshotAt } = get()
    if (!engine || !running || speed === 0) {
      set({ lastTickAt: performance.now() })
      return
    }
    // Real time elapsed since the last commit point.
    const now = performance.now()
    let elapsedSec = (now - lastTickAt) / 1000
    // Cap to avoid huge jumps if the tab was backgrounded.
    elapsedSec = Math.min(elapsedSec, 5)
    // Convert real seconds to sim days.
    let simDays = elapsedSec * speed
    if (simDays < 1) {
      // Not enough sim time to step a full day; we keep lastTickAt unchanged
      // so the next tick continues accumulating from the same reference point.
      return
    }
    // Step whole days, preserving the fractional remainder for the next tick.
    const days = Math.floor(simDays)
    for (let i = 0; i < days; i++) engine.stepDay()
    // Advance lastTickAt by exactly the sim time we consumed (in real ms).
    const consumedRealMs = (days / speed) * 1000
    const newLast = lastTickAt + consumedRealMs
    if (engine.day >= engine.config.maxDays) {
      set({ running: false, lastTickAt: performance.now() })
      // Final snapshot on stop.
      get().ingestSnapshot()
      return
    } else {
      // THROTTLE: Only update the snapshot at most every 150ms to avoid
      // overwhelming React with re-renders at high simulation speeds.
      // This is the key fix for the Turbopack OOM issue — at 100x speed,
      // the sim steps ~100 days/sec but we only re-render ~7 times/sec.
      const sinceSnapshot = now - lastSnapshotAt
      if (sinceSnapshot >= 150) {
        set({ lastTickAt: newLast, lastSnapshotAt: now })
        get().ingestSnapshot()
      } else {
        // Just update timing, skip snapshot to reduce React pressure.
        set({ lastTickAt: newLast })
      }
    }
  },

  selectRegion: (id) => set({ selectedRegionId: id }),
  selectTravelEdge: (e) => set({ selectedTravelEdge: e }),
  toggleWhy: (b) => set((st) => ({ whyOpen: b ?? !st.whyOpen, activeRightPanel: 'why' })),
  toggleScientific: (b) => set((st) => ({ scientificOpen: b ?? !st.scientificOpen, activeRightPanel: 'science' })),
  toggleExperiments: (b) => set((st) => ({ experimentsOpen: b ?? !st.experimentsOpen, activeRightPanel: 'experiments' })),
  toggleSetup: (b) => set((st) => ({ setupOpen: b ?? !st.setupOpen })),
  toggleInterventions: (b) => set((st) => ({ interventionsOpen: b ?? !st.interventionsOpen })),
  setActiveRightPanel: (p) => set({ activeRightPanel: p }),

  ingestSnapshot: () => {
    const eng = get().engine
    if (eng) set({ snapshot: eng.snapshot() })
  },

  computeBaseline: () => {
    const { config, scenario } = get()
    // Run a no-intervention baseline with the same config
    const baselineConfig = { ...config }
    const baselineEng = new SimulationEngine(baselineConfig, [])
    baselineEng.run(baselineConfig.maxDays)
    const snap = baselineEng.snapshot()
    set({
      baseline: {
        incidenceHistory: snap.incidenceHistory,
        prevalenceHistory: snap.prevalenceHistory,
        totalCases: snap.global.totalCases,
        totalDeaths: snap.global.totalDeaths,
        peakInfections: snap.global.peakInfections,
        peakDay: snap.global.peakDay,
      },
    })
  },

  clearBaseline: () => set({ baseline: null }),
}))

// Re-export useful data for components.
export { REGIONS, REGIONS_BY_ID, TRAVEL_EDGES, INTERVENTION_PRESETS }

// Expose store on window for debugging (dev only).
if (typeof window !== 'undefined') {
  ;(window as any).__epilabStore = useEpiLab
}
