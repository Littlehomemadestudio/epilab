// EpiLab — Simulation Engine Type Definitions
// All types are framework-agnostic; the engine can run in a Web Worker or Node.

export type ModelType = 'SIR' | 'SEIR' | 'SEIRD'

export type SolverMethod = 'RK4' | 'Euler'

export type SimulationMode = 'deterministic' | 'stochastic'

// ─── Pathogen ────────────────────────────────────────────────────────────────

export interface PathogenParams {
  id: string
  name: string
  category: 'respiratory' | 'contact' | 'vector' | 'fecal-oral' | 'bloodborne'
  /** Average incubation period in days (latent period, Exposed → Infectious). */
  incubationDays: number
  /** Average infectious period in days (Infectious → Recovered). */
  infectiousDays: number
  /** Base transmission rate β (per day, homogeneous mixing). R0 = β/γ for SIR. */
  beta: number
  /** Fraction of infections that are asymptomatic (still infectious, reduced). */
  asymptomaticFraction: number
  /** Relative infectiousness of asymptomatic vs symptomatic. */
  asymptomaticRelativeInfectiousness: number
  /** Fraction of symptomatic infections requiring hospitalization. */
  hospitalizationRate: number
  /** Fraction of hospitalized cases that result in death (case fatality among hospitalized). */
  mortalityRate: number
  /** Mean days in hospital before outcome (recovery or death). */
  hospitalDays: number
  /** Duration of full immunity after recovery (days). Infinity = lifelong. */
  immunityDays: number
  /** Relative cross-immunity retained after waning (0-1). */
  waningResidualImmunity: number
  description: string
  /** Mutation rate: probability per day that a new variant emerges (0 = no mutation). */
  mutationRate: number
  /** Mutation magnitude: fractional change in β when a variant emerges (0.1 = ±10%). */
  mutationMagnitude: number
  /** Immune escape: fraction of existing immunity lost when a new variant emerges (0-1). */
  immuneEscape: number
}

export interface Variant {
  id: string
  name: string
  parentId: string | null
  emergedOnDay: number
  beta: number
  immuneEscape: number
  /** Fraction of total infections caused by this variant. */
  prevalence: number
}

// ─── Region ──────────────────────────────────────────────────────────────────

export interface Region {
  id: string                 // ISO numeric code (matches topojson `id`)
  name: string
  iso2?: string
  population: number
  /** Latitude/longitude of centroid for map placement & travel. */
  lat: number
  lng: number
  /** Average population density (people/km²) — affects contact rate. */
  density: number
  /** Mean contacts per person per day baseline. */
  contactRate: number
  /** Healthcare capacity (hospital beds per 1000 pop). */
  bedsPer1000: number
  /** Baseline vaccination coverage (0-1) — pre-existing immunity. */
  baselineVaccination: number
  /** Average age (affects severity). */
  medianAge: number
  /** Urbanization fraction (0-1). */
  urbanization: number
  /** Color tag for grouping (continent). */
  continent: string
}

// ─── Compartment state (per region) ─────────────────────────────────────────

export interface RegionState {
  regionId: string
  S: number   // Susceptible
  E: number   // Exposed (infected, not yet infectious)
  I: number   // Infectious (symptomatic + asymptomatic)
  I_sympt: number  // of which symptomatic
  I_asympt: number  // of which asymptomatic
  R: number   // Recovered (immune)
  H: number   // Hospitalized
  D: number   // Deceased
  V: number   // Vaccinated (immune via vaccine, tracked separately)
  // Cumulative counters
  cumulativeInfected: number
  cumulativeRecovered: number
  cumulativeDeaths: number
  cumulativeHospitalized: number
  // Daily incidence (new infections today)
  newInfections: number
  newHospitalizations: number
  newDeaths: number
  // Imported cases today (from travel)
  importedToday: number
}

// ─── Travel / Mobility ──────────────────────────────────────────────────────

export interface TravelEdge {
  fromId: string
  toId: string
  /** People per day traveling along this edge (pre-pandemic baseline). */
  travelersPerDay: number
}

// ─── Interventions ───────────────────────────────────────────────────────────

export type InterventionType =
  | 'vaccination'
  | 'targeted_vaccination'
  | 'booster_vaccination'
  | 'testing'
  | 'contact_tracing'
  | 'isolation'
  | 'quarantine'
  | 'school_closure'
  | 'workplace_restriction'
  | 'gathering_restriction'
  | 'travel_restriction'
  | 'masking'
  | 'healthcare_expansion'
  | 'public_campaign'
  | 'border_screening'
  | 'vector_control'
  | 'water_treatment'
  | 'antiviral_treatment'
  | 'prophylaxis'

export interface Intervention {
  id: string
  type: InterventionType
  label: string
  coverage: number
  effectiveness: number
  implementationDelay: number
  compliance: number
  cost: number
  socialDisruption: number
  activatedOnDay?: number
  scope: string
  active: boolean
  /** Day when the intervention should auto-activate (if scheduled). Undefined = manual activation. */
  scheduledDay?: number
}

// ─── Simulation configuration ──────────────────────────────────────────────

export interface SimulationConfig {
  model: ModelType
  solver: SolverMethod
  mode: SimulationMode
  seed: number
  originRegionId: string
  initialInfected: number
  pathogen: PathogenParams
  maxDays: number
  enableTravel: boolean
  stochastic: boolean
  substepsPerDay: number
  scenarioId: string
  /** Seasonal forcing: β is multiplied by (1 + amplitude * cos(2π * (day - phase) / 365)).
   *  Amplitude 0 = no seasonality. 0.3 = ±30% seasonal swing. Phase in days (0 = peak at day 0). */
  seasonalAmplitude: number
  seasonalPhase: number
  /** Whether to use age-structured severity (elderly higher mortality, children more contacts). */
  ageStructured: boolean
}

// ─── Age structure ──────────────────────────────────────────────────────────

export interface AgeSeverityMultiplier {
  /** Relative hospitalization rate multiplier by age group (1 = baseline). */
  hospitalization: number
  /** Relative mortality rate multiplier by age group (1 = baseline). */
  mortality: number
  /** Relative contact rate multiplier by age group (1 = baseline). */
  contacts: number
}

/** Age-structured severity multipliers. Index: 0=children (0-17), 1=adults (18-64), 2=elderly (65+). */
export const AGE_SEVERITY: Record<string, AgeSeverityMultiplier> = {
  children: { hospitalization: 0.3, mortality: 0.1, contacts: 1.3 },  // more contacts (school), less severe
  adults: { hospitalization: 1.0, mortality: 1.0, contacts: 1.0 },    // baseline
  elderly: { hospitalization: 2.5, mortality: 5.0, contacts: 0.6 },   // fewer contacts, much more severe
}

// ─── Simulation events ──────────────────────────────────────────────────────

export type EventType =
  | 'first_infection'
  | 'local_transmission'
  | 'outbreak_detection'
  | 'imported_case'
  | 'healthcare_strain'
  | 'healthcare_overwhelm'
  | 'intervention_activated'
  | 'rt_crossing_one_up'
  | 'rt_crossing_one_down'
  | 'peak_infections'
  | 'containment'
  | 'extinction'
  | 'variant_emerged'

export interface SimulationEvent {
  id: string
  day: number
  type: EventType
  regionId: string | null
  message: string
  value?: number
}

// ─── Snapshot / metrics ─────────────────────────────────────────────────────

export interface RegionMetrics {
  regionId: string
  population: number
  susceptible: number
  exposed: number
  infectious: number
  recovered: number
  hospitalized: number
  deceased: number
  vaccinated: number
  prevalence: number
  incidencePer100k: number
  attackRate: number
  mortalityRate: number
  Rt: number
  R0: number
  hospitalUtilization: number
  newInfections: number
  newDeaths: number
  newHospitalizations: number
  importedToday: number
}

export interface GlobalMetrics {
  day: number
  population: number
  susceptible: number
  exposed: number
  infectious: number
  recovered: number
  hospitalized: number
  deceased: number
  vaccinated: number
  prevalence: number
  totalCases: number
  totalDeaths: number
  newInfections: number
  newDeaths: number
  RtGlobal: number
  R0Global: number
  peakInfections: number
  peakDay: number
  infectedRegions: number
  activeRegions: number
}

// ─── Experiment persistence ────────────────────────────────────────────────

export interface ExperimentRecord {
  id: string
  name: string
  description?: string
  scenarioId: string
  config: SimulationConfig
  interventions: Intervention[]
  summary: ExperimentSummary
  createdAt: string
  durationDays: number
  softwareVersion: string
}

export interface ExperimentSummary {
  totalCases: number
  totalDeaths: number
  peakInfections: number
  peakDay: number
  finalRt: number
  outbreakDuration: number
  infectedRegions: number
  interventionCost: number
}

// ─── "WHY?" analysis ─────────────────────────────────────────────────────────

export interface WhyFactor {
  label: string
  value: string
  /** -1 (suppresses outbreak) .. +1 (strongly drives outbreak). */
  contribution: number
  detail: string
}

export interface WhyReport {
  regionId: string
  day: number
  headline: string
  summary: string
  factors: WhyFactor[]
  recommendation: string
}

// ─── Full simulation snapshot ────────────────────────────────────────────────

export interface SimulationSnapshot {
  day: number
  config: SimulationConfig
  regions: Record<string, RegionState>
  metrics: Record<string, RegionMetrics>
  global: GlobalMetrics
  events: SimulationEvent[]
  interventions: Intervention[]
  variants: Variant[]
  RtHistory: Array<{ day: number; value: number }>
  incidenceHistory: Array<{ day: number; value: number }>
  prevalenceHistory: Array<{ day: number; value: number }>
  deathsHistory: Array<{ day: number; value: number }>
}
