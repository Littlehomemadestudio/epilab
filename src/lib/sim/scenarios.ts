// EpiLab — Scenarios.
// Each scenario produces a ready-to-run SimulationConfig + initial interventions.

import type { SimulationConfig, Intervention, SimulationSnapshot } from './types'
import { pathogenById } from './pathogens'
import { createIntervention } from './interventions'

export type ObjectiveType =
  | 'reach_cases'           // reach N cumulative cases
  | 'max_deaths'             // keep total deaths under N
  | 'max_cost'               // keep intervention cost under N
  | 'delay_peak'             // delay the peak by at least N days vs baseline
  | 'prevent_overwhelm'      // prevent any region from exceeding hospital capacity
  | 'min_vaccination'        // vaccinate at least N% of population
  | 'contain'                // achieve containment event
  | 'sandbox'                // no objective — open-ended

export interface ObjectiveCondition {
  type: ObjectiveType
  threshold: number
  label: string
}

export interface ObjectiveResult {
  achieved: boolean
  progress: number        // 0..1
  conditions: Array<{
    label: string
    current: number
    threshold: number
    met: boolean
    format: 'count' | 'percent' | 'days' | 'cost'
  }>
  summary: string
}

export interface Scenario {
  id: string
  name: string
  tagline: string
  description: string
  difficulty: 'introductory' | 'standard' | 'advanced' | 'sandbox'
  /** Suggested objective text shown to player. */
  objective: string
  /** Objective conditions for win/lose evaluation. Empty = sandbox. */
  objectives: ObjectiveCondition[]
  /** Pre-selected pathogen id. */
  pathogenId: string
  /** Pre-selected origin region id (ISO numeric). */
  originRegionId: string
  initialInfected: number
  maxDays: number
  enableTravel: boolean
  /** Pre-armed interventions (the player can still add more). */
  startingInterventions: () => Intervention[]
  /** Whether to expose advanced parameters in the setup UI. */
  advanced: boolean
  /** Seasonal forcing amplitude (0 = none, 0.3 = ±30%). */
  seasonalAmplitude?: number
  /** Seasonal phase (days; 0 = peak at day 0, ~180 = peak in winter if day 0 = summer). */
  seasonalPhase?: number
}

export const SCENARIOS: Scenario[] = [
  {
    id: 'patient-zero',
    name: 'Patient Zero',
    tagline: 'A single case. A waiting world.',
    description:
      'A novel respiratory pathogen emerges in a single patient. No immunity exists anywhere. Observe how one infection can become a global outbreak — and how timing shapes everything that follows.',
    objective: 'Understand exponential growth. Reach 100 cumulative cases, then explain WHY it happened.',
    objectives: [
      { type: 'reach_cases', threshold: 100, label: 'Reach 100 cumulative cases' },
    ],
    difficulty: 'introductory',
    pathogenId: 'covid-like',
    originRegionId: '156', // China
    initialInfected: 1,
    maxDays: 365,
    enableTravel: true,
    startingInterventions: () => [],
    advanced: false,
  },
  {
    id: 'the-school',
    name: 'The School',
    tagline: 'One classroom. One cough. Many contacts.',
    description:
      'A highly contagious pathogen is introduced into a single dense population. Local transmission explodes through close-contact networks. Test how targeted interventions contain it before it escapes.',
    objective: 'Keep total infections under 5% of the origin population. Vaccination is available.',
    objectives: [
      { type: 'max_deaths', threshold: 50, label: 'Keep deaths under 50' },
      { type: 'prevent_overwhelm', threshold: 1, label: 'Prevent hospital overwhelm' },
    ],
    difficulty: 'introductory',
    pathogenId: 'measles-like',
    originRegionId: '528', // Netherlands (dense)
    initialInfected: 3,
    maxDays: 180,
    enableTravel: false,
    startingInterventions: () => [
      createIntervention('vaccination', '528'),
    ],
    advanced: false,
  },
  {
    id: 'city-outbreak',
    name: 'City Outbreak',
    tagline: 'Density is destiny.',
    description:
      'A respiratory pathogen takes hold in one of the densest urban populations on Earth. Healthcare capacity is limited. Decide what to deploy, and when.',
    objective: 'Prevent healthcare overwhelm in the origin region. Peak hospitalizations must stay under capacity.',
    objectives: [
      { type: 'prevent_overwhelm', threshold: 1, label: 'No region exceeds hospital capacity' },
      { type: 'max_deaths', threshold: 500000, label: 'Keep deaths under 500K' },
    ],
    difficulty: 'standard',
    pathogenId: 'covid-like',
    originRegionId: '356', // India
    initialInfected: 10,
    maxDays: 270,
    enableTravel: true,
    startingInterventions: () => [
      createIntervention('healthcare_expansion', '356'),
    ],
    advanced: false,
  },
  {
    id: 'global-spread',
    name: 'Global Spread',
    tagline: 'A plane leaves every minute.',
    description:
      'A moderate pathogen arrives in a global hub. International travel will carry it to every continent within days. Slow the spread with international coordination.',
    objective: 'Delay the global peak by at least 30 days compared to a no-intervention baseline.',
    objectives: [
      { type: 'contain', threshold: 1, label: 'Achieve containment (R_t < 0.9, <5% peak)' },
      { type: 'max_deaths', threshold: 100000, label: 'Keep deaths under 100K' },
    ],
    difficulty: 'standard',
    pathogenId: 'covid-like',
    originRegionId: '826', // United Kingdom
    initialInfected: 5,
    maxDays: 365,
    enableTravel: true,
    startingInterventions: () => [
      createIntervention('travel_restriction', 'global'),
    ],
    advanced: true,
  },
  {
    id: 'public-health-director',
    name: 'Public Health Director',
    tagline: 'Limited budget. Competing priorities.',
    description:
      'You are the public health director. A pathogen is spreading. Every intervention has a cost and a social disruption price. You cannot afford to do everything — choose wisely and time it well.',
    objective: 'Minimize total deaths while keeping total intervention cost under 2000 units.',
    objectives: [
      { type: 'max_deaths', threshold: 100000, label: 'Keep deaths under 100K' },
      { type: 'max_cost', threshold: 2000, label: 'Keep intervention cost under 2000' },
    ],
    difficulty: 'advanced',
    pathogenId: 'sars-like',
    originRegionId: '076', // Brazil
    initialInfected: 8,
    maxDays: 300,
    enableTravel: true,
    startingInterventions: () => [],
    advanced: true,
  },
  {
    id: 'open-sandbox',
    name: 'Open Sandbox',
    tagline: 'Configure everything. Test anything.',
    description:
      'Full control. Choose any pathogen, any origin, any parameters. Run baseline scenarios, then compare experiments. This is the laboratory.',
    objective: 'Run, save, compare. Learn by experimenting.',
    objectives: [],
    difficulty: 'sandbox',
    pathogenId: 'covid-like',
    originRegionId: '840',
    initialInfected: 5,
    maxDays: 365,
    enableTravel: true,
    startingInterventions: () => [],
    advanced: true,
  },
  {
    id: 'seasonal-flu',
    name: 'Seasonal Flu',
    tagline: 'Winter is coming. Twice.',
    description:
      'A respiratory pathogen with strong seasonal forcing — β swings ±40% over the year, peaking in winter. Watch the wave structure: a summer lull followed by a winter surge. Vaccination timing matters enormously.',
    objective: 'Compare two strategies: vaccinate before winter peak vs vaccinate during the peak. Which saves more lives?',
    objectives: [
      { type: 'max_deaths', threshold: 500000, label: 'Keep deaths under 500K over 2 years' },
      { type: 'min_vaccination', threshold: 0.3, label: 'Vaccinate at least 30% of population' },
    ],
    difficulty: 'standard',
    pathogenId: 'seasonal-flu',
    originRegionId: '826',
    initialInfected: 50,
    maxDays: 730,
    enableTravel: true,
    startingInterventions: () => [
      createIntervention('vaccination', 'global'),
    ],
    advanced: true,
    seasonalAmplitude: 0.4,
    seasonalPhase: 0,  // peak at day 0 (winter)
  },
  {
    id: 'multi-wave',
    name: 'Multi-Wave Pandemic',
    tagline: 'It receded. It returned.',
    description:
      'A novel pathogen with waning immunity (270-day immune duration) and moderate seasonality. The first wave infects a large fraction; immunity wanes; a second wave hits the now-susceptible population. Can you flatten both waves with limited vaccine doses?',
    objective: 'Survive two waves. Keep total deaths under 500K while vaccinating less than 50% of the population.',
    objectives: [
      { type: 'max_deaths', threshold: 500000, label: 'Keep deaths under 500K' },
      { type: 'max_cost', threshold: 3000, label: 'Keep intervention cost under 3000' },
    ],
    difficulty: 'advanced',
    pathogenId: 'covid-like',
    originRegionId: '076',
    initialInfected: 20,
    maxDays: 730,
    enableTravel: true,
    startingInterventions: () => [
      createIntervention('vaccination', 'global', { coverage: 0.4 }),
      createIntervention('targeted_vaccination', 'global'),
    ],
    advanced: true,
    seasonalAmplitude: 0.25,
    seasonalPhase: 90,
  },
  {
    id: 'malaria-endemic',
    name: 'Malaria Endemic',
    tagline: 'The mosquito is mightier than the sword.',
    description:
      'A vector-borne pathogen is endemic in a tropical region. Long incubation, chronic infections, high asymptomatic fraction. Bed nets, indoor residual spraying, and antimalarial campaigns can reduce transmission. Seasonal rainfall drives mosquito population dynamics.',
    objective: 'Reduce incidence by 50% compared to baseline. Deploy vector control measures.',
    objectives: [
      { type: 'max_deaths', threshold: 100000, label: 'Keep deaths under 100K' },
      { type: 'min_vaccination', threshold: 0.2, label: 'Reach 20% population coverage with interventions' },
    ],
    difficulty: 'advanced',
    pathogenId: 'malaria-like',
    originRegionId: '404', // Kenya
    initialInfected: 100,
    maxDays: 365,
    enableTravel: true,
    startingInterventions: () => [
      createIntervention('public_campaign', '404'),
    ],
    advanced: true,
    seasonalAmplitude: 0.5,  // strong rainfall-driven seasonality
    seasonalPhase: 90,       // peak during rainy season
  },
  {
    id: 'cholera-outbreak',
    name: 'Cholera Outbreak',
    tagline: 'Water is life. And death.',
    description:
      'A water-borne pathogen erupts in a region with poor sanitation. Explosive spread through contaminated water supplies. Rapid onset, severe dehydration. Oral rehydration therapy, water treatment, and sanitation infrastructure are the key interventions.',
    objective: 'Contain the outbreak within 180 days. Keep deaths under 50K.',
    objectives: [
      { type: 'contain', threshold: 1, label: 'Achieve containment within 180 days' },
      { type: 'max_deaths', threshold: 50000, label: 'Keep deaths under 50K' },
    ],
    difficulty: 'standard',
    pathogenId: 'cholera-like',
    originRegionId: '231', // Ethiopia — lower baseline vaccination, denser
    initialInfected: 200,
    maxDays: 180,
    enableTravel: false,
    startingInterventions: () => [
      createIntervention('water_treatment', '231'),
    ],
    advanced: false,
  },
]

export function scenarioById(id: string): Scenario {
  return SCENARIOS.find((s) => s.id === id) ?? SCENARIOS[0]
}

export function configFromScenario(scenario: Scenario, overrides: Partial<SimulationConfig> = {}): SimulationConfig {
  const pathogen = pathogenById(scenario.pathogenId)
  return {
    model: 'SEIR',
    solver: 'RK4',
    mode: 'deterministic',
    seed: overrides.seed ?? Math.floor(Math.random() * 1_000_000),
    originRegionId: overrides.originRegionId ?? scenario.originRegionId,
    initialInfected: overrides.initialInfected ?? scenario.initialInfected,
    pathogen: overrides.pathogen ?? pathogen,
    maxDays: overrides.maxDays ?? scenario.maxDays,
    enableTravel: overrides.enableTravel ?? scenario.enableTravel,
    stochastic: overrides.stochastic ?? false,
    substepsPerDay: overrides.substepsPerDay ?? 4,
    scenarioId: scenario.id,
    seasonalAmplitude: overrides.seasonalAmplitude ?? scenario.seasonalAmplitude ?? 0,
    seasonalPhase: overrides.seasonalPhase ?? scenario.seasonalPhase ?? 0,
    ageStructured: overrides.ageStructured ?? false,
  }
}

/**
 * Evaluate whether the current simulation state meets the scenario's objectives.
 * Returns per-condition status + overall achievement + progress fraction.
 */
export function evaluateObjectives(scenario: Scenario, snapshot: SimulationSnapshot): ObjectiveResult {
  if (scenario.objectives.length === 0) {
    return {
      achieved: true,
      progress: 1,
      conditions: [],
      summary: 'Sandbox mode — no objectives. Experiment freely.',
    }
  }

  const g = snapshot.global
  const conditions = scenario.objectives.map((obj) => {
    let current = 0
    let met = false
    let format: 'count' | 'percent' | 'days' | 'cost' = 'count'

    switch (obj.type) {
      case 'reach_cases':
        current = g.totalCases
        met = current >= obj.threshold
        format = 'count'
        break
      case 'max_deaths':
        current = g.totalDeaths
        met = current <= obj.threshold
        format = 'count'
        break
      case 'max_cost': {
        // Sum cost across all active interventions
        let cost = 0
        for (const iv of snapshot.interventions) {
          const elapsed = iv.activatedOnDay !== undefined ? Math.max(0, snapshot.day - iv.activatedOnDay) : 0
          cost += iv.cost * iv.coverage * elapsed
        }
        current = cost
        met = current <= obj.threshold
        format = 'cost'
        break
      }
      case 'delay_peak':
        current = g.peakDay
        met = current >= obj.threshold
        format = 'days'
        break
      case 'prevent_overwhelm': {
        // Check if any region ever exceeded capacity (we track via events)
        const overwhelmEvents = snapshot.events.filter((e) => e.type === 'healthcare_overwhelm')
        current = overwhelmEvents.length
        met = current === 0
        format = 'count'
        break
      }
      case 'min_vaccination': {
        const vaccFrac = g.population > 0 ? g.vaccinated / g.population : 0
        current = vaccFrac
        met = current >= obj.threshold
        format = 'percent'
        break
      }
      case 'contain': {
        const containEvents = snapshot.events.filter((e) => e.type === 'containment')
        current = containEvents.length
        met = current >= 1
        format = 'count'
        break
      }
      case 'sandbox':
        met = true
        break
    }

    return { label: obj.label, current, threshold: obj.threshold, met, format }
  })

  const metCount = conditions.filter((c) => c.met).length
  const allMet = metCount === conditions.length
  // Progress: fraction of conditions met, with partial credit for thresholds
  let progress = metCount / conditions.length
  if (!allMet) {
    // Add partial credit: for each unmet condition, how close are we?
    let partial = 0
    for (const c of conditions) {
      if (!c.met) {
        if (c.format === 'percent') {
          partial += Math.min(1, c.current / c.threshold)
        } else if (c.format === 'count' && c.threshold > 0) {
          // For max_* conditions (lower is better), partial credit = 1 - current/threshold
          // For reach_* conditions (higher is better), partial credit = current/threshold
          // We need to know which direction. For simplicity, use the label.
          if (c.label.toLowerCase().includes('keep') || c.label.toLowerCase().includes('under')) {
            partial += Math.max(0, 1 - c.current / c.threshold)
          } else {
            partial += Math.min(1, c.current / c.threshold)
          }
        }
      } else {
        partial += 1
      }
    }
    progress = partial / conditions.length
  }
  progress = Math.min(1, Math.max(0, progress))

  const summary = allMet
    ? `All objectives achieved! ${metCount}/${conditions.length} conditions met.`
    : `${metCount}/${conditions.length} objectives met. Keep adjusting interventions.`

  return { achieved: allMet, progress, conditions, summary }
}
