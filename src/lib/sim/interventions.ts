// EpiLab — Intervention presets and their effects on simulation parameters.
// Interventions modify β (transmission), contact rate, mobility, hospitalization,
// or vaccination pool. Effects are computed deterministically from coverage ×
// effectiveness × compliance, scaled by implementation delay.

import type { Intervention, InterventionType } from './types'

export interface InterventionPreset {
  type: InterventionType
  label: string
  description: string
  defaultCoverage: number
  defaultEffectiveness: number
  defaultImplementationDelay: number
  defaultCompliance: number
  costPerDay: number
  socialDisruption: number
  /** Which lever the intervention modifies. */
  lever:
    | 'beta'          // reduces transmission probability
    | 'contacts'      // reduces contact rate
    | 'mobility'      // reduces travel
    | 'isolation'      // removes infectious from circulation
    | 'vaccination'   // moves S → V (immune)
    | 'hospital_capacity' // increases beds
    | 'detection'     // improves case finding
    | 'gamma'         // reduces infectious period (antiviral treatment)
    | 'susceptibility' // reduces susceptibility (prophylaxis)
}

export const INTERVENTION_PRESETS: InterventionPreset[] = [
  {
    type: 'vaccination',
    label: 'Mass Vaccination',
    description: 'Campaign to vaccinate the general population. Moves susceptible into vaccinated (immune) compartment at a fixed rate per day.',
    defaultCoverage: 0.6,
    defaultEffectiveness: 0.9,
    defaultImplementationDelay: 5,
    defaultCompliance: 0.7,
    costPerDay: 18,
    socialDisruption: 5,
    lever: 'vaccination',
  },
  {
    type: 'targeted_vaccination',
    label: 'Targeted Vaccination',
    description: 'Ring vaccination around detected cases and high-risk groups. More efficient per dose but requires detection infrastructure.',
    defaultCoverage: 0.4,
    defaultEffectiveness: 0.9,
    defaultImplementationDelay: 3,
    defaultCompliance: 0.75,
    costPerDay: 9,
    socialDisruption: 2,
    lever: 'vaccination',
  },
  {
    type: 'masking',
    label: 'Masking Mandate',
    description: 'Public masking reduces per-contact transmission probability. Effect depends on compliance and mask quality.',
    defaultCoverage: 0.7,
    defaultEffectiveness: 0.35,
    defaultImplementationDelay: 2,
    defaultCompliance: 0.65,
    costPerDay: 3,
    socialDisruption: 12,
    lever: 'beta',
  },
  {
    type: 'gathering_restriction',
    label: 'Gathering Restrictions',
    description: 'Bans large events and reduces social mixing. Cuts contact rate in leisure and venue contexts.',
    defaultCoverage: 0.8,
    defaultEffectiveness: 0.25,
    defaultImplementationDelay: 2,
    defaultCompliance: 0.7,
    costPerDay: 4,
    socialDisruption: 18,
    lever: 'contacts',
  },
  {
    type: 'school_closure',
    label: 'School Closures',
    description: 'Closes schools. Reduces child contacts and household spillover. Disrupts workforce heavily.',
    defaultCoverage: 1.0,
    defaultEffectiveness: 0.30,
    defaultImplementationDelay: 1,
    defaultCompliance: 0.95,
    costPerDay: 6,
    socialDisruption: 35,
    lever: 'contacts',
  },
  {
    type: 'workplace_restriction',
    label: 'Workplace Restrictions',
    description: 'Mandates remote work where possible, reduces office and transit contacts.',
    defaultCoverage: 0.6,
    defaultEffectiveness: 0.30,
    defaultImplementationDelay: 2,
    defaultCompliance: 0.65,
    costPerDay: 8,
    socialDisruption: 30,
    lever: 'contacts',
  },
  {
    type: 'isolation',
    label: 'Case Isolation',
    description: 'Symptomatic individuals isolate at home. Removes a fraction of infectious from circulation.',
    defaultCoverage: 0.7,
    defaultEffectiveness: 0.70,
    defaultImplementationDelay: 1,
    defaultCompliance: 0.6,
    costPerDay: 4,
    socialDisruption: 10,
    lever: 'isolation',
  },
  {
    type: 'quarantine',
    label: 'Contact Quarantine',
    description: 'Quarantines identified contacts of cases for the incubation period. Requires tracing.',
    defaultCoverage: 0.5,
    defaultEffectiveness: 0.55,
    defaultImplementationDelay: 3,
    defaultCompliance: 0.6,
    costPerDay: 6,
    socialDisruption: 15,
    lever: 'isolation',
  },
  {
    type: 'contact_tracing',
    label: 'Contact Tracing',
    description: 'Finds and notifies contacts of cases. Boosts the effective isolation coverage and detection rate.',
    defaultCoverage: 0.6,
    defaultEffectiveness: 0.60,
    defaultImplementationDelay: 4,
    defaultCompliance: 0.7,
    costPerDay: 7,
    socialDisruption: 4,
    lever: 'detection',
  },
  {
    type: 'testing',
    label: 'Mass Testing',
    description: 'Broad testing increases detection of asymptomatic cases, enabling isolation and reducing silent transmission.',
    defaultCoverage: 0.5,
    defaultEffectiveness: 0.40,
    defaultImplementationDelay: 2,
    defaultCompliance: 0.5,
    costPerDay: 9,
    socialDisruption: 6,
    lever: 'detection',
  },
  {
    type: 'travel_restriction',
    label: 'Travel Restrictions',
    description: 'Reduces international and domestic travel flows. Slows geographic spread.',
    defaultCoverage: 0.8,
    defaultEffectiveness: 0.85,
    defaultImplementationDelay: 1,
    defaultCompliance: 0.9,
    costPerDay: 5,
    socialDisruption: 22,
    lever: 'mobility',
  },
  {
    type: 'healthcare_expansion',
    label: 'Healthcare Capacity Expansion',
    description: 'Increases hospital bed capacity (field hospitals, surge). Reduces overwhelm-driven mortality.',
    defaultCoverage: 0.5,
    defaultEffectiveness: 0.80,
    defaultImplementationDelay: 5,
    defaultCompliance: 1.0,
    costPerDay: 14,
    socialDisruption: 3,
    lever: 'hospital_capacity',
  },
  {
    type: 'public_campaign',
    label: 'Public Health Campaign',
    description: 'Information campaign increasing hand hygiene, distancing awareness, and testing uptake. Modest broad effect.',
    defaultCoverage: 0.6,
    defaultEffectiveness: 0.15,
    defaultImplementationDelay: 4,
    defaultCompliance: 0.6,
    costPerDay: 2,
    socialDisruption: 2,
    lever: 'beta',
  },
  {
    type: 'booster_vaccination',
    label: 'Booster Vaccination',
    description: 'Additional vaccine dose to extend immunity in already-vaccinated or recovered individuals. Counteracts waning immunity in multi-wave scenarios.',
    defaultCoverage: 0.5,
    defaultEffectiveness: 0.85,
    defaultImplementationDelay: 4,
    defaultCompliance: 0.65,
    costPerDay: 12,
    socialDisruption: 4,
    lever: 'vaccination',
  },
  {
    type: 'border_screening',
    label: 'Border Screening',
    description: 'Screen arriving travelers for symptoms or via testing. Reduces (but does not eliminate) imported cases without halting travel.',
    defaultCoverage: 0.7,
    defaultEffectiveness: 0.55,
    defaultImplementationDelay: 2,
    defaultCompliance: 0.95,
    costPerDay: 6,
    socialDisruption: 8,
    lever: 'mobility',
  },
  {
    type: 'vector_control',
    label: 'Vector Control',
    description: 'Insecticide-treated bed nets, indoor residual spraying, and larval source management. Reduces vector-borne transmission by targeting the mosquito population. Most effective against malaria-like pathogens.',
    defaultCoverage: 0.6,
    defaultEffectiveness: 0.50,
    defaultImplementationDelay: 7,
    defaultCompliance: 0.70,
    costPerDay: 8,
    socialDisruption: 3,
    lever: 'beta',
  },
  {
    type: 'water_treatment',
    label: 'Water & Sanitation',
    description: 'Water treatment, sanitation infrastructure, and hygiene promotion. Reduces fecal-oral transmission by ensuring clean water supplies. Most effective against cholera-like pathogens.',
    defaultCoverage: 0.7,
    defaultEffectiveness: 0.60,
    defaultImplementationDelay: 10,
    defaultCompliance: 0.80,
    costPerDay: 10,
    socialDisruption: 2,
    lever: 'beta',
  },
  {
    type: 'antiviral_treatment',
    label: 'Antiviral Treatment',
    description: 'Administer antiviral drugs to infected patients. Reduces viral load and transmission probability. Must be given early in infection to be effective. Moderate effect on transmission.',
    defaultCoverage: 0.5,
    defaultEffectiveness: 0.50,
    defaultImplementationDelay: 3,
    defaultCompliance: 0.70,
    costPerDay: 15,
    socialDisruption: 2,
    lever: 'beta',  // reduces transmission probability (viral load reduction)
  },
  {
    type: 'prophylaxis',
    label: 'Pre-Exposure Prophylaxis',
    description: 'Administer preventive medication to high-risk individuals before exposure. Provides temporary partial protection, reducing susceptibility. Most effective for healthcare workers and vulnerable populations.',
    defaultCoverage: 0.5,
    defaultEffectiveness: 0.65,
    defaultImplementationDelay: 5,
    defaultCompliance: 0.65,
    costPerDay: 12,
    socialDisruption: 1,
    lever: 'susceptibility',
  },
]

export function presetByType(type: InterventionType): InterventionPreset {
  return INTERVENTION_PRESETS.find((p) => p.type === type)!
}

export function createIntervention(
  type: InterventionType,
  scope: string = 'global',
  overrides: Partial<Intervention> = {}
): Intervention {
  const p = presetByType(type)
  return {
    id: `${type}-${scope}-${Math.random().toString(36).slice(2, 8)}`,
    type,
    label: p.label,
    coverage: overrides.coverage ?? p.defaultCoverage,
    effectiveness: overrides.effectiveness ?? p.defaultEffectiveness,
    implementationDelay: overrides.implementationDelay ?? p.defaultImplementationDelay,
    compliance: overrides.compliance ?? p.defaultCompliance,
    cost: p.costPerDay,
    socialDisruption: p.socialDisruption,
    scope,
    active: false,
    ...overrides,
  }
}

/**
 * Compute the fractional reduction applied to a lever, in [0,1].
 * Returned per active intervention keyed by lever.
 */
export function leverReductions(interventions: Intervention[], day: number): {
  beta: number
  contacts: number
  mobility: number
  isolation: number
  vaccinationRate: number  // people per day fraction of susceptible
  hospitalCapacityMult: number
  detection: number
  gammaMult: number       // antiviral: infectious period multiplier (1 = no effect, <1 = shorter)
  susceptibilityMult: number  // prophylaxis: susceptibility multiplier (1 = no effect, <1 = less susceptible)
  costPerDay: number
  socialDisruption: number
} {
  let betaReduction = 0
  let contactReduction = 0
  let mobilityReduction = 0
  let isolationFraction = 0
  let vaccinationRate = 0
  let hospitalCapacityMult = 1
  let detectionBoost = 0
  let gammaMult = 1        // 1 = no effect; antivirals reduce this (e.g. 0.7 = 30% shorter infectious period)
  let susceptibilityMult = 1  // 1 = no effect; prophylaxis reduces this
  let costPerDay = 0
  let socialDisruption = 0

  for (const iv of interventions) {
    if (iv.activatedOnDay === undefined) continue
    const elapsed = day - iv.activatedOnDay
    if (elapsed < 0) continue
    // Ramp-up over implementationDelay days (linear), capped at 1.
    const ramp = iv.implementationDelay <= 0
      ? 1
      : Math.min(1, elapsed / iv.implementationDelay)
    const strength = iv.coverage * iv.effectiveness * iv.compliance * ramp
    const preset = presetByType(iv.type)
    costPerDay += preset.costPerDay * iv.coverage
    socialDisruption += preset.socialDisruption * iv.coverage
    switch (preset.lever) {
      case 'beta':
        betaReduction = Math.max(betaReduction, strength)
        break
      case 'contacts':
        contactReduction = Math.max(contactReduction, strength)
        break
      case 'mobility':
        mobilityReduction = Math.max(mobilityReduction, strength)
        break
      case 'isolation':
        // isolation interventions stack additively but capped at 0.9
        isolationFraction = Math.min(0.9, isolationFraction + strength)
        break
      case 'vaccination':
        // vaccinate up to `coverage` of susceptible over a 30-day ramp window
        vaccinationRate += (iv.coverage * iv.effectiveness * iv.compliance) / 60
        break
      case 'hospital_capacity':
        hospitalCapacityMult += iv.coverage * iv.effectiveness * ramp
        break
      case 'detection':
        detectionBoost = Math.min(0.9, detectionBoost + strength * 0.5)
        break
      case 'gamma':
        // Antiviral: reduces infectious period multiplicatively.
        // strength=0.3 → gammaMult = 1 - 0.3 = 0.7 (30% shorter infectious period)
        gammaMult = Math.min(gammaMult, 1 - strength)
        break
      case 'susceptibility':
        // Prophylaxis: reduces susceptibility multiplicatively.
        susceptibilityMult = Math.min(susceptibilityMult, 1 - strength)
        break
    }
  }
  return {
    beta: betaReduction,
    contacts: contactReduction,
    mobility: mobilityReduction,
    isolation: isolationFraction,
    vaccinationRate,
    hospitalCapacityMult,
    detection: detectionBoost,
    gammaMult,
    susceptibilityMult,
    costPerDay,
    socialDisruption,
  }
}
