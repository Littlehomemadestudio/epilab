// EpiLab — Pathogen presets.
// Each preset configures SEIR parameters grounded in real-world pathogen families.
// Numbers are approximate educational baselines, not clinical forecasts.

import type { PathogenParams } from './types'

export const PATHOGENS: PathogenParams[] = [
  {
    id: 'seasonal-flu',
    name: 'Influenza-like (Seasonal Flu)',
    category: 'respiratory',
    incubationDays: 2.0,
    infectiousDays: 4.5,
    beta: 0.55,            // R0 = beta/gamma = 0.55 / (1/4.5) = ~2.48
    asymptomaticFraction: 0.35,
    asymptomaticRelativeInfectiousness: 0.5,
    hospitalizationRate: 0.02,
    mortalityRate: 0.06,
    hospitalDays: 6,
    immunityDays: 365,
    waningResidualImmunity: 0.25,
    description: 'Respiratory pathogen with moderate transmissibility, seasonal waning immunity.',
    mutationRate: 0.008,      // ~3 variant emerges per year
    mutationMagnitude: 0.15,  // ±15% β change per mutation
    immuneEscape: 0.15,       // 15% of immunity lost per variant
  },
  {
    id: 'covid-like',
    name: 'COVID-like (Novel Coronavirus)',
    category: 'respiratory',
    incubationDays: 5.0,
    infectiousDays: 7.0,
    beta: 0.50,            // R0 = 0.5 / (1/7) = 3.5
    asymptomaticFraction: 0.45,
    asymptomaticRelativeInfectiousness: 0.65,
    hospitalizationRate: 0.05,
    mortalityRate: 0.12,
    hospitalDays: 10,
    immunityDays: 540,
    waningResidualImmunity: 0.30,
    description: 'Novel respiratory virus with high asymptomatic fraction and significant IFR.',
    mutationRate: 0.006,      // ~2 variants per year
    mutationMagnitude: 0.20,  // ±20% β change (variants like Delta, Omicron)
    immuneEscape: 0.25,       // 25% immunity loss per variant
  },
  {
    id: 'measles-like',
    name: 'Measles-like (Highly Contagious)',
    category: 'respiratory',
    incubationDays: 8.0,
    infectiousDays: 6.0,
    beta: 1.33,            // R0 = 1.33 / (1/6) = ~8 (classic measles R0)
    asymptomaticFraction: 0.10,
    asymptomaticRelativeInfectiousness: 0.6,
    hospitalizationRate: 0.10,
    mortalityRate: 0.08,
    hospitalDays: 7,
    immunityDays: Infinity,
    waningResidualImmunity: 0.95,
    description: 'Extremely contagious, lifelong immunity after recovery. Vaccination is decisive.',
    mutationRate: 0.001,      // very stable RNA virus
    mutationMagnitude: 0.05,
    immuneEscape: 0.02,
  },
  {
    id: 'sars-like',
    name: 'SARS-like (Severe Respiratory)',
    category: 'respiratory',
    incubationDays: 4.0,
    infectiousDays: 9.0,
    beta: 0.40,            // R0 ~3.6
    asymptomaticFraction: 0.10,
    asymptomaticRelativeInfectiousness: 0.4,
    hospitalizationRate: 0.18,
    mortalityRate: 0.20,
    hospitalDays: 14,
    immunityDays: 720,
    waningResidualImmunity: 0.60,
    description: 'Low asymptomatic fraction, high severity, high case fatality among hospitalized.',
    mutationRate: 0.003,
    mutationMagnitude: 0.08,
    immuneEscape: 0.05,
  },
  {
    id: 'ebola-like',
    name: 'Ebola-like (Severe Contact-Borne)',
    category: 'bloodborne',
    incubationDays: 7.0,
    infectiousDays: 5.0,
    beta: 0.30,            // R0 ~1.5
    asymptomaticFraction: 0.05,
    asymptomaticRelativeInfectiousness: 0.3,
    hospitalizationRate: 0.45,
    mortalityRate: 0.45,
    hospitalDays: 10,
    immunityDays: Infinity,
    waningResidualImmunity: 0.80,
    description: 'Lower transmissibility but extremely severe; containment hinges on isolation.',
    mutationRate: 0.005,
    mutationMagnitude: 0.10,
    immuneEscape: 0.03,
  },
  {
    id: 'malaria-like',
    name: 'Malaria-like (Vector-Borne)',
    category: 'vector',
    incubationDays: 12.0,    // long liver stage before blood-stage infection
    infectiousDays: 60.0,    // chronic, relapsing infection if untreated
    beta: 0.15,              // R0 ~9 in endemic areas with high mosquito density
    asymptomaticFraction: 0.60,  // many asymptomatic carriers in endemic regions
    asymptomaticRelativeInfectiousness: 0.8,  // asymptomatics still infectious to mosquitoes
    hospitalizationRate: 0.08,
    mortalityRate: 0.15,     // severe malaria CFR among hospitalized
    hospitalDays: 5,
    immunityDays: 180,       // partial immunity wanes in endemic areas
    waningResidualImmunity: 0.40,
    description: 'Vector-borne pathogen transmitted by mosquitoes. Long incubation, chronic infectious period, high asymptomatic fraction in endemic populations. Seasonality driven by rainfall/temperature affecting mosquito populations.',
    mutationRate: 0.002,
    mutationMagnitude: 0.06,
    immuneEscape: 0.05,
  },
  {
    id: 'cholera-like',
    name: 'Cholera-like (Water-Borne)',
    category: 'fecal-oral',
    incubationDays: 1.5,      // rapid onset
    infectiousDays: 5.0,     // short infectious period
    beta: 0.35,              // R0 ~1.75 in areas with poor sanitation
    asymptomaticFraction: 0.75,  // majority of infections are mild/asymptomatic
    asymptomaticRelativeInfectiousness: 0.3,
    hospitalizationRate: 0.20,  // severe dehydration requires hospitalization
    mortalityRate: 0.10,     // untreated CFR can be 30-50%; with treatment ~1%
    hospitalDays: 4,
    immunityDays: 365,       // immunity lasts ~1-3 years
    waningResidualImmunity: 0.30,
    description: 'Water-borne pathogen spreading through contaminated water supplies. Explosive outbreaks in areas with poor sanitation. Rapid onset, severe dehydration, high hospitalization rate among symptomatic cases.',
    mutationRate: 0.003,
    mutationMagnitude: 0.08,
    immuneEscape: 0.05,
  },
]

export function pathogenById(id: string): PathogenParams {
  return PATHOGENS.find((p) => p.id === id) ?? PATHOGENS[0]
}
