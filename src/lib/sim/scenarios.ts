// EpiLab — Scenarios.
// Each scenario produces a ready-to-run SimulationConfig + initial interventions.

import type { SimulationConfig, Intervention } from './types'
import { pathogenById } from './pathogens'
import { createIntervention } from './interventions'

export interface Scenario {
  id: string
  name: string
  tagline: string
  description: string
  difficulty: 'introductory' | 'standard' | 'advanced' | 'sandbox'
  /** Suggested objective text shown to player. */
  objective: string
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
  }
}
