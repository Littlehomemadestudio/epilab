// EpiLab — Monte Carlo / parameter sweep runner.
// Runs N simulations in parallel with different seeds (or swept parameter values)
// and aggregates the distribution of outcomes. Used by the EpiLab UI to let users
// see the RANGE of plausible outcomes given stochastic uncertainty, and to
// understand how sensitive results are to a single parameter.

import { SimulationEngine } from './engine'
import { configFromScenario, scenarioById, type Scenario } from './scenarios'
import type { SimulationConfig, Intervention, ExperimentSummary } from './types'

export interface MonteCarloRun {
  seed: number
  summary: ExperimentSummary
  finalDay: number
}

export interface MonteCarloResult {
  runs: MonteCarloRun[]
  stats: {
    totalCases: DistributionStats
    totalDeaths: DistributionStats
    peakInfections: DistributionStats
    peakDay: DistributionStats
    finalRt: DistributionStats
    outbreakDuration: DistributionStats
    infectedRegions: DistributionStats
    interventionCost: DistributionStats
  }
  config: SimulationConfig
  scenarioId: string
  n: number
  sweptParam?: {
    key: string
    label: string
    values: number[]
  }
}

export interface DistributionStats {
  min: number
  p10: number
  p25: number
  median: number
  p75: number
  p90: number
  max: number
  mean: number
  stddev: number
  values: number[]
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0
  if (sorted.length === 1) return sorted[0]
  const idx = (p / 100) * (sorted.length - 1)
  const lo = Math.floor(idx)
  const hi = Math.ceil(idx)
  if (lo === hi) return sorted[lo]
  const frac = idx - lo
  return sorted[lo] * (1 - frac) + sorted[hi] * frac
}

function statsOf(values: number[]): DistributionStats {
  const sorted = [...values].sort((a, b) => a - b)
  const n = sorted.length
  const mean = n > 0 ? sorted.reduce((s, v) => s + v, 0) / n : 0
  const variance = n > 1 ? sorted.reduce((s, v) => s + (v - mean) ** 2, 0) / (n - 1) : 0
  return {
    min: sorted[0] ?? 0,
    p10: percentile(sorted, 10),
    p25: percentile(sorted, 25),
    median: percentile(sorted, 50),
    p75: percentile(sorted, 75),
    p90: percentile(sorted, 90),
    max: sorted[n - 1] ?? 0,
    mean,
    stddev: Math.sqrt(variance),
    values: sorted,
  }
}

function summarizeSnapshot(eng: SimulationEngine, interventions: Intervention[]): ExperimentSummary {
  const g = eng.snapshot().global
  const cost = interventions.reduce((s, iv) => {
    const elapsed = iv.activatedOnDay !== undefined ? Math.max(0, eng.day - iv.activatedOnDay) : 0
    return s + iv.cost * iv.coverage * elapsed
  }, 0)
  return {
    totalCases: g.totalCases,
    totalDeaths: g.totalDeaths,
    peakInfections: g.peakInfections,
    peakDay: g.peakDay,
    finalRt: g.RtGlobal,
    outbreakDuration: eng.day,
    infectedRegions: g.activeRegions,
    interventionCost: cost,
  }
}

/**
 * Run N simulations with the same config but different random seeds.
 * Returns the distribution of outcomes.
 */
export function runMonteCarlo(
  scenario: Scenario,
  config: SimulationConfig,
  interventions: Intervention[],
  n: number,
  onProgress?: (done: number, total: number) => void,
): MonteCarloResult {
  const runs: MonteCarloRun[] = []
  // Use a deterministic seed sequence so the sweep is reproducible from the base seed.
  let seedSeq = config.seed
  for (let i = 0; i < n; i++) {
    seedSeq = (seedSeq * 1103515245 + 12345) & 0x7fffffff
    const runConfig: SimulationConfig = { ...config, seed: seedSeq, stochastic: true, mode: 'stochastic' }
    const freshInterventions = interventions.map((iv) => ({ ...iv, activatedOnDay: undefined, active: false }))
    const eng = new SimulationEngine(runConfig, freshInterventions)
    // Auto-activate interventions whose scope = 'global' at the time they were armed
    // (we can't replicate the user's click timing in a batch — so we activate at day 0
    // OR at a preset activationDay if the intervention carried one).
    for (const iv of freshInterventions) {
      if (iv.activatedOnDay !== undefined && iv.activatedOnDay <= 0) {
        eng.activateIntervention(iv.id)
      }
    }
    eng.run(config.maxDays)
    runs.push({ seed: seedSeq, summary: summarizeSnapshot(eng, freshInterventions), finalDay: eng.day })
    onProgress?.(i + 1, n)
  }
  return {
    runs,
    stats: {
      totalCases: statsOf(runs.map((r) => r.summary.totalCases)),
      totalDeaths: statsOf(runs.map((r) => r.summary.totalDeaths)),
      peakInfections: statsOf(runs.map((r) => r.summary.peakInfections)),
      peakDay: statsOf(runs.map((r) => r.summary.peakDay)),
      finalRt: statsOf(runs.map((r) => r.summary.finalRt)),
      outbreakDuration: statsOf(runs.map((r) => r.summary.outbreakDuration)),
      infectedRegions: statsOf(runs.map((r) => r.summary.infectedRegions)),
      interventionCost: statsOf(runs.map((r) => r.summary.interventionCost)),
    },
    config,
    scenarioId: scenario.id,
    n,
  }
}

/**
 * Sweep a single parameter across a range of values, running one simulation per value
 * with the same seed. Returns one result per value.
 */
export interface SweepPoint {
  value: number
  summary: ExperimentSummary
  seed: number
}

export function runParameterSweep(
  scenario: Scenario,
  config: SimulationConfig,
  interventions: Intervention[],
  paramKey: keyof SimulationConfig['pathogen'],
  values: number[],
  onProgress?: (done: number, total: number) => void,
): SweepPoint[] {
  const out: SweepPoint[] = []
  values.forEach((v, i) => {
    const sweptConfig: SimulationConfig = {
      ...config,
      pathogen: { ...config.pathogen, [paramKey]: v },
    }
    const freshInterventions = interventions.map((iv) => ({ ...iv, activatedOnDay: undefined, active: false }))
    const eng = new SimulationEngine(sweptConfig, freshInterventions)
    for (const iv of freshInterventions) {
      if (iv.activatedOnDay !== undefined && iv.activatedOnDay <= 0) {
        eng.activateIntervention(iv.id)
      }
    }
    eng.run(sweptConfig.maxDays)
    out.push({ value: v, summary: summarizeSnapshot(eng, freshInterventions), seed: sweptConfig.seed })
    onProgress?.(i + 1, values.length)
  })
  return out
}

export const SWEEPABLE_PARAMS: Array<{ key: keyof SimulationConfig['pathogen']; label: string; min: number; max: number; step: number; fmt: (v: number) => string }> = [
  { key: 'beta', label: 'β (transmission rate)', min: 0.05, max: 2, step: 0.05, fmt: (v) => v.toFixed(2) },
  { key: 'incubationDays', label: 'Incubation period (days)', min: 1, max: 14, step: 0.5, fmt: (v) => v.toFixed(1) },
  { key: 'infectiousDays', label: 'Infectious period (days)', min: 2, max: 21, step: 0.5, fmt: (v) => v.toFixed(1) },
  { key: 'asymptomaticFraction', label: 'Asymptomatic fraction', min: 0, max: 0.9, step: 0.05, fmt: (v) => `${(v * 100).toFixed(0)}%` },
  { key: 'hospitalizationRate', label: 'Hospitalization rate', min: 0, max: 0.6, step: 0.02, fmt: (v) => `${(v * 100).toFixed(0)}%` },
  { key: 'mortalityRate', label: 'Case fatality (hospitalized)', min: 0, max: 0.8, step: 0.02, fmt: (v) => `${(v * 100).toFixed(0)}%` },
]

// Re-export for convenience.
export { scenarioById, configFromScenario }
