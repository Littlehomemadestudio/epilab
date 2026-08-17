// EpiLab — Core simulation engine.
// Multi-region SEIR (with H/D/V extensions) using RK4 integration on the
// S/E/I_sympt/I_asympt/H/R/D core. The engine is a pure class — no React, no DOM —
// so it can run in a Web Worker or in Node.

import type {
  SimulationConfig,
  SimulationEvent,
  SimulationSnapshot,
  RegionState,
  RegionMetrics,
  GlobalMetrics,
  Intervention,
} from './types'
import { REGIONS, REGIONS_BY_ID, OUTBOUND_EDGES } from './regions'
import type { Region } from './types'
import { Rng } from './rng'
import { leverReductions } from './interventions'

const SOFTWARE_VERSION = 'epilab-v0.1.0'

// Working state vector for RK4 (per region).
// Order: S, E, I_symp, I_asymp, H, R, D, V (D tracked separately as cumulative outflow).
type Vec = Float64Array

interface Work {
  S: Vec
  E: Vec
  Isy: Vec
  Ias: Vec
  H: Vec
  R: Vec
  D: Vec
  V: Vec
}

export class SimulationEngine {
  config: SimulationConfig
  events: SimulationEvent[] = []
  interventions: Intervention[] = []
  day: number = 0
  rng: Rng

  // Per-region state (public, persisted in snapshots).
  private states: Map<string, RegionState> = new Map()

  private rtHistory: Array<{ day: number; value: number }> = []
  private incidenceHistory: Array<{ day: number; value: number }> = []
  private prevalenceHistory: Array<{ day: number; value: number }> = []
  private deathsHistory: Array<{ day: number; value: number }> = []
  private peakInfections: number = 0
  private peakDay: number = 0
  private outbreakDetected: boolean = false
  private containmentDeclared: boolean = false
  private rtAboveOneLast: boolean = false
  private perRegionRtAboveOneLast: Map<string, boolean> = new Map()
  private perRegionDetected: Set<string> = new Set()
  private previousDaySnapshot: Map<string, RegionState> = new Map()
  private interventionEventsEmitted: Set<string> = new Set()

  constructor(config: SimulationConfig, interventions: Intervention[] = []) {
    this.config = config
    this.rng = new Rng(config.seed)
    this.interventions = interventions.map((iv) => ({ ...iv }))
    this.initializeRegions()
    this.seedOutbreak()
    this.previousDaySnapshot = this.snapshotStates()
  }

  // ─── Initialization ──────────────────────────────────────────────────────

  private initializeRegions(): void {
    for (const r of REGIONS) {
      const vaccinated = r.population * r.baselineVaccination
      const susceptible = r.population - vaccinated
      this.states.set(r.id, {
        regionId: r.id,
        S: susceptible,
        E: 0,
        I: 0,
        I_sympt: 0,
        I_asympt: 0,
        R: 0,
        H: 0,
        D: 0,
        V: vaccinated,
        cumulativeInfected: 0,
        cumulativeRecovered: 0,
        cumulativeDeaths: 0,
        cumulativeHospitalized: 0,
        newInfections: 0,
        newHospitalizations: 0,
        newDeaths: 0,
        importedToday: 0,
      })
    }
  }

  private seedOutbreak(): void {
    const origin = this.states.get(this.config.originRegionId)
    if (!origin) return
    const n = this.config.initialInfected
    const isSIR = this.config.model === 'SIR'
    origin.S = Math.max(0, origin.S - n)
    if (isSIR) {
      const asymp = n * this.config.pathogen.asymptomaticFraction
      origin.I_sympt = n - asymp
      origin.I_asympt = asymp
      origin.I = n
    } else {
      origin.E = n
    }
    origin.cumulativeInfected = n
    this.events.push({
      id: `evt-${this.events.length}`,
      day: 0,
      type: 'first_infection',
      regionId: origin.regionId,
      message: `Patient Zero: ${n} initial case(s) introduced in ${REGIONS_BY_ID[origin.regionId].name}.`,
      value: n,
    })
  }

  // ─── Derivative function (per region, RK4-compatible) ──────────────────────

  /**
   * Compute d/dt for one region's compartment vector.
   * Returns derivative AND the auxiliary flows (newInfections, newHosp, newDeaths)
   * so callers can integrate counters alongside state.
   *
   * overwhelmMult: mortality multiplier when H/capacity > 1 (1.0 at-or-below capacity,
   *   rising linearly above). Captures healthcare-saturation mortality amplification.
   * waningRate: rate at which recovered individuals lose immunity (1/immunityDays).
   *   Vaccinated (V) does not wane within a single run for simplicity.
   * gammaMult: antiviral multiplier on infectious period (1 = no effect, <1 = shorter).
   * susceptibilityMult: prophylaxis multiplier on susceptibility (1 = no effect, <1 = less susceptible).
   */
  private deriv(
    s: { S: number; E: number; Isy: number; Ias: number; H: number; R: number; D: number; V: number },
    N: number,
    p: { betaEff: number; gamma: number; sigma: number; asympFrac: number; asympRel: number; hospRate: number; mortRate: number; hospLeave: number; isolationFrac: number; vaccRate: number; overwhelmMult: number; waningRate: number; gammaMult: number; susceptibilityMult: number }
  ): { d: { S: number; E: number; Isy: number; Ias: number; H: number; R: number; D: number; V: number }; newInf: number; newHosp: number; newDeaths: number } {
    const infectiousPool = s.Isy + p.asympRel * s.Ias
    const effInfectious = infectiousPool * (1 - p.isolationFrac)
    const foi = p.betaEff * effInfectious / N
    // Prophylaxis reduces susceptibility (effectively reduces new infections)
    const newInfections = foi * s.S * p.susceptibilityMult
    const newFromE_symp = p.sigma * s.E * (1 - p.asympFrac)
    const newFromE_asymp = p.sigma * s.E * p.asympFrac
    // Antiviral treatment shortens infectious period (gamma * gammaMult)
    const effGamma = p.gamma * p.gammaMult
    const sympOut = effGamma * s.Isy  // total symptomatic outflow
    const sympToH = sympOut * p.hospRate
    const sympToR = sympOut * (1 - p.hospRate)
    const asympOut = effGamma * s.Ias
    const hospOut = p.hospLeave * s.H
    // Mortality amplified by healthcare overwhelm.
    const effMortRate = Math.min(1, p.mortRate * p.overwhelmMult)
    const hospToD = hospOut * effMortRate
    const hospToR = hospOut * (1 - effMortRate)
    const vacc = s.S * p.vaccRate
    // Waning immunity: recovered lose immunity at waningRate and become susceptible.
    const waning = s.R * p.waningRate
    return {
      d: {
        S: -newInfections - vacc + waning,
        E: newInfections - p.sigma * s.E,
        Isy: newFromE_symp - sympOut,
        Ias: newFromE_asymp - asympOut,
        H: sympToH - hospOut,
        R: sympToR + asympOut + hospToR - waning,
        D: hospToD,
        V: vacc,
      },
      newInf: newInfections,
      newHosp: sympToH,
      newDeaths: hospToD,
    }
  }

  // ─── Step one day (RK4 with substeps) ─────────────────────────────────────

  stepDay(): void {
    // Reset daily accumulators.
    for (const [, s] of this.states) {
      s.newInfections = 0
      s.newHospitalizations = 0
      s.newDeaths = 0
      s.importedToday = 0
    }
    const substeps = Math.max(1, this.config.substepsPerDay)
    const dt = 1 / substeps
    for (let i = 0; i < substeps; i++) {
      this.rk4Substep(dt)
    }
    this.day += 1
    this.postStepHooks()
  }

  private rk4Substep(dt: number): void {
    const cfg = this.config
    const p = cfg.pathogen
    const gamma = 1 / p.infectiousDays
    const sigma = cfg.model === 'SIR' ? 0 : 1 / p.incubationDays
    const asympFrac = p.asymptomaticFraction
    const asympRel = p.asymptomaticRelativeInfectiousness
    const hospRate = p.hospitalizationRate
    const mortRate = p.mortalityRate
    const hospLeave = 1 / p.hospitalDays
    const waningRate = Number.isFinite(p.immunityDays) && p.immunityDays > 0 ? 1 / p.immunityDays : 0
    const levers = leverReductions(this.interventions, this.day)
    // Seasonal forcing on β (sinusoidal, period = 365 days).
    const seasonalAmp = cfg.seasonalAmplitude ?? 0
    const seasonalPhase = cfg.seasonalPhase ?? 0
    const seasonalMult = seasonalAmp !== 0
      ? 1 + seasonalAmp * Math.cos(2 * Math.PI * (this.day - seasonalPhase) / 365)
      : 1

    for (const r of REGIONS) {
      const s = this.states.get(r.id)!
      const N = r.population
      // Age-structured severity: if enabled, adjust hospRate and mortRate based on region's median age.
      // Higher median age → more elderly → higher hospitalization and mortality rates.
      let effHospRate = hospRate
      let effMortRate = mortRate
      let ageContactMult = 1
      if (cfg.ageStructured) {
        // Derive age distribution from medianAge.
        // medianAge 20 → young population: 35% children, 55% adults, 10% elderly
        // medianAge 40 → old population: 20% children, 50% adults, 30% elderly
        const elderlyFrac = Math.max(0.05, Math.min(0.45, (r.medianAge - 15) / 60))
        const childrenFrac = Math.max(0.15, Math.min(0.40, 0.40 - (r.medianAge - 20) / 80))
        const adultFrac = 1 - elderlyFrac - childrenFrac
        // Weighted average of severity multipliers
        effHospRate = hospRate * (childrenFrac * 0.3 + adultFrac * 1.0 + elderlyFrac * 2.5)
        effMortRate = mortRate * (childrenFrac * 0.1 + adultFrac * 1.0 + elderlyFrac * 5.0)
        // Children have more contacts (school), elderly fewer
        ageContactMult = childrenFrac * 1.3 + adultFrac * 1.0 + elderlyFrac * 0.6
      }
      const betaEff = p.beta * (1 - levers.beta) * (1 - levers.contacts) * seasonalMult * ageContactMult
      // Healthcare capacity with multiplier from any healthcare_expansion intervention.
      const capacity = (r.bedsPer1000 / 1000) * N * levers.hospitalCapacityMult
      // Overwhelm multiplier: 1.0 at-or-below capacity, rises linearly above.
      // At 2× capacity → mortRate × ~3 (slope = 2 per unit over capacity).
      const util = capacity > 0 ? s.H / capacity : 0
      const overwhelmMult = util > 1 ? 1 + (util - 1) * 2 : 1
      const params = { betaEff, gamma, sigma, asympFrac, asympRel, hospRate: effHospRate, mortRate: effMortRate, hospLeave, isolationFrac: levers.isolation, vaccRate: levers.vaccinationRate, overwhelmMult, waningRate, gammaMult: levers.gammaMult, susceptibilityMult: levers.susceptibilityMult }
      // Current state (read-only copy).
      const cur = { S: s.S, E: s.E, Isy: s.I_sympt, Ias: s.I_asympt, H: s.H, R: s.R, D: s.D, V: s.V }
      // RK4
      const r1 = this.deriv(cur, N, params)
      const s2 = this.add(cur, r1.d, dt / 2)
      const r2 = this.deriv(s2, N, params)
      const s3 = this.add(cur, r2.d, dt / 2)
      const r3 = this.deriv(s3, N, params)
      const s4 = this.add(cur, r3.d, dt)
      const r4 = this.deriv(s4, N, params)
      // Combine: y += dt/6 * (k1 + 2k2 + 2k3 + k4)
      const k1m = this.scale(r1.d, 1)
      const k2m = this.scale(r2.d, 2)
      const k3m = this.scale(r3.d, 2)
      const k4m = this.scale(r4.d, 1)
      const sum = this.add(this.add(this.add(k1m, k2m), k3m), k4m)
      const delta = this.scale(sum, dt / 6)
      // Apply state update
      s.S = Math.max(0, s.S + delta.S)
      s.E = Math.max(0, s.E + delta.E)
      s.I_sympt = Math.max(0, s.I_sympt + delta.Isy)
      s.I_asympt = Math.max(0, s.I_asympt + delta.Ias)
      s.H = Math.max(0, s.H + delta.H)
      s.R = Math.max(0, s.R + delta.R)
      s.D = Math.max(0, s.D + delta.D)
      s.V = Math.max(0, s.V + delta.V)
      s.I = s.I_sympt + s.I_asympt
      // RK4-integrate the auxiliary flows (same weighting) and accumulate to daily counters.
      const flowWeight = dt / 6
      s.newInfections += (r1.newInf + 2 * r2.newInf + 2 * r3.newInf + r4.newInf) * flowWeight
      s.newHospitalizations += (r1.newHosp + 2 * r2.newHosp + 2 * r3.newHosp + r4.newHosp) * flowWeight
      s.newDeaths += (r1.newDeaths + 2 * r2.newDeaths + 2 * r3.newDeaths + r4.newDeaths) * flowWeight
    }
  }

  private add(a: { S: number; E: number; Isy: number; Ias: number; H: number; R: number; D: number; V: number }, b: { S: number; E: number; Isy: number; Ias: number; H: number; R: number; D: number; V: number }, scale: number = 1) {
    return {
      S: a.S + b.S * scale,
      E: a.E + b.E * scale,
      Isy: a.Isy + b.Isy * scale,
      Ias: a.Ias + b.Ias * scale,
      H: a.H + b.H * scale,
      R: a.R + b.R * scale,
      D: a.D + b.D * scale,
      V: a.V + b.V * scale,
    }
  }

  private scale(a: { S: number; E: number; Isy: number; Ias: number; H: number; R: number; D: number; V: number }, f: number) {
    return { S: a.S * f, E: a.E * f, Isy: a.Isy * f, Ias: a.Ias * f, H: a.H * f, R: a.R * f, D: a.D * f, V: a.V * f }
  }

  // ─── Travel & post-step hooks ──────────────────────────────────────────────

  private postStepHooks(): void {
    // Daily flows (newInfections/Hosp/Deaths) were accumulated during RK4 substeps.
    // Travel adds imported cases on top. We finalize cumulative counters here.
    if (this.config.enableTravel) this.applyTravel()

    for (const [, s] of this.states) {
      // newInfections already includes only locally-generated infections (S→E flow).
      // importedToday (set by travel) represents infected travelers entering.
      s.cumulativeInfected += s.newInfections + s.importedToday
      s.cumulativeHospitalized += s.newHospitalizations
      s.cumulativeDeaths += s.newDeaths
    }

    if (this.config.stochastic) this.applyStochasticJitter()

    this.checkScheduledInterventions()
    this.checkMutation()
    this.detectEvents()
    this.recordHistory()
    this.previousDaySnapshot = this.snapshotStates()
  }

  // ─── Scheduled intervention auto-activation ────────────────────────────────

  private checkScheduledInterventions(): void {
    for (const iv of this.interventions) {
      if (iv.scheduledDay !== undefined && iv.activatedOnDay === undefined && this.day >= iv.scheduledDay) {
        this.activateIntervention(iv.id)
      }
    }
  }

  // ─── Pathogen mutation / variant emergence ──────────────────────────────────
  private variants: Variant[] = []
  private nextVariantId = 1

  private checkMutation(): void {
    const p = this.config.pathogen
    if (p.mutationRate <= 0) return

    // In deterministic mode, use a deterministic schedule instead of RNG
    // to ensure reproducibility regardless of intervention timing.
    const shouldMutate = this.config.stochastic
      ? this.rng.next() < p.mutationRate
      : (this.day > 0 && this.day % Math.round(1 / p.mutationRate) === 0)

    if (shouldMutate) {
      const variantId = `v${this.nextVariantId++}`
      const variantNum = this.variants.length + 1
      const variantName = `Variant ${variantNum}`
      // Mutate β: in deterministic mode, always increase (evolution favors transmissibility).
      // In stochastic mode, 70% chance of increase, 30% decrease.
      const direction = this.config.stochastic
        ? (this.rng.next() < 0.7 ? 1 : -1)
        : 1  // deterministic: always increase (modeling evolutionary pressure)
      const betaChange = direction * p.mutationMagnitude
      const newBeta = p.beta * (1 + betaChange)
      // Immune escape: move a fraction of immune (R+V) back to S
      const escapeFrac = p.immuneEscape
      let escapedTotal = 0
      for (const [, s] of this.states) {
        const immune = s.R + s.V
        const escaped = immune * escapeFrac
        s.R = Math.max(0, s.R - escaped * (s.R / Math.max(1, immune)))
        s.V = Math.max(0, s.V - escaped * (s.V / Math.max(1, immune)))
        s.S += escaped
        escapedTotal += escaped
      }
      // Update the pathogen's β to the new variant's β
      p.beta = newBeta
      this.variants.push({
        id: variantId,
        name: variantName,
        parentId: this.variants.length > 0 ? this.variants[this.variants.length - 1].id : null,
        emergedOnDay: this.day,
        beta: newBeta,
        immuneEscape: escapeFrac,
        prevalence: 0,
      })
      this.events.push({
        id: `evt-${this.events.length}`,
        day: this.day,
        type: 'variant_emerged',
        regionId: null,
        message: `New variant emerged: ${variantName} (β ${direction > 0 ? '+' : ''}${(betaChange * 100).toFixed(0)}%, immune escape ${(escapeFrac * 100).toFixed(0)}%). ${Math.round(escapedTotal).toLocaleString()} immune individuals lost protection.`,
        value: newBeta,
      })
    }
  }

  private snapshotStates(): Map<string, RegionState> {
    const m = new Map<string, RegionState>()
    for (const [id, s] of this.states) m.set(id, { ...s })
    return m
  }

  private applyTravel(): void {
    const levers = leverReductions(this.interventions, this.day)
    const mobilityScale = Math.max(0, 1 - levers.mobility)
    // Aggregate net flows per region.
    const outS: Map<string, number> = new Map()
    const outI: Map<string, number> = new Map()
    const inS: Map<string, number> = new Map()
    const inI: Map<string, number> = new Map()
    for (const id of this.states.keys()) {
      outS.set(id, 0); outI.set(id, 0); inS.set(id, 0); inI.set(id, 0)
    }
    for (const [fromId, s] of this.states) {
      const edges = OUTBOUND_EDGES.get(fromId) ?? []
      const N = REGIONS_BY_ID[fromId].population
      for (const e of edges) {
        const flow = e.travelersPerDay * mobilityScale
        if (flow <= 0) continue
        // Fraction of population traveling today (capped at 0.5% to avoid draining).
        const frac = Math.min(0.005, flow / N)
        const sOut = s.S * frac
        const iOut = s.I * frac
        outS.set(fromId, outS.get(fromId)! + sOut)
        outI.set(fromId, outI.get(fromId)! + iOut)
        inS.set(e.toId, inS.get(e.toId)! + sOut)
        inI.set(e.toId, inI.get(e.toId)! + iOut)
      }
    }
    for (const [id, s] of this.states) {
      const outs = outS.get(id)!
      const outi = outI.get(id)!
      const ins = inS.get(id)!
      const ini = inI.get(id)!
      s.S = Math.max(0, s.S - outs + ins)
      // Split imported infectious into sympt/asympt by pathogen ratio
      const asympFrac = this.config.pathogen.asymptomaticFraction
      const symImport = ini * (1 - asympFrac)
      const asympImport = ini * asympFrac
      s.I_sympt = Math.max(0, s.I_sympt - outi * (1 - asympFrac) + symImport)
      s.I_asympt = Math.max(0, s.I_asympt - outi * asympFrac + asympImport)
      s.I = s.I_sympt + s.I_asympt
      s.importedToday = ini
    }
  }

  private applyStochasticJitter(): void {
    for (const [, s] of this.states) {
      if (s.I > 10) {
        // tiny multiplicative noise
        const factor = 1 + (this.rng.next() - 0.5) * 0.001
        s.I = Math.max(0, Math.round(s.I * factor))
        s.I_sympt = Math.max(0, Math.round(s.I_sympt * factor))
        s.I_asympt = Math.max(0, Math.round(s.I_asympt * factor))
      }
    }
  }

  // ─── Event detection ───────────────────────────────────────────────────────

  private detectEvents(): void {
    const global = this.computeGlobalMetrics()
    if (global.infectious > this.peakInfections) {
      this.peakInfections = global.infectious
      this.peakDay = this.day
    }
    const rtAbove = global.RtGlobal > 1
    if (rtAbove && !this.rtAboveOneLast && this.day > 0) {
      this.events.push({
        id: `evt-${this.events.length}`,
        day: this.day,
        type: 'rt_crossing_one_up',
        regionId: null,
        message: `Global R_t crossed above 1.0 (R_t = ${global.RtGlobal.toFixed(2)}). Outbreak is expanding.`,
        value: global.RtGlobal,
      })
    }
    if (!rtAbove && this.rtAboveOneLast && this.day > 0) {
      this.events.push({
        id: `evt-${this.events.length}`,
        day: this.day,
        type: 'rt_crossing_one_down',
        regionId: null,
        message: `Global R_t dropped below 1.0 (R_t = ${global.RtGlobal.toFixed(2)}). Outbreak is receding.`,
        value: global.RtGlobal,
      })
    }
    this.rtAboveOneLast = rtAbove
    if (!this.outbreakDetected && global.totalCases >= 50) {
      this.outbreakDetected = true
      this.events.push({
        id: `evt-${this.events.length}`,
        day: this.day,
        type: 'outbreak_detection',
        regionId: null,
        message: `Outbreak detected: ${Math.round(global.totalCases)} cumulative cases identified worldwide.`,
        value: global.totalCases,
      })
    }
    // Per-region events
    const levers = leverReductions(this.interventions, this.day)
    for (const [id, s] of this.states) {
      const r = REGIONS_BY_ID[id]
      const prev = this.previousDaySnapshot.get(id)
      if (!prev) continue
      const newInf = s.newInfections
      const imported = s.importedToday
      const local = Math.max(0, newInf - imported)
      const detectedBefore = this.perRegionDetected.has(id)
      if (!detectedBefore && local >= 1) {
        this.perRegionDetected.add(id)
        this.events.push({
          id: `evt-${this.events.length}`,
          day: this.day,
          type: 'local_transmission',
          regionId: id,
          message: `Local transmission confirmed in ${r.name} (${Math.round(local)} new local case(s)).`,
          value: local,
        })
      }
      if (imported >= 1 && prev.importedToday < 1) {
        this.events.push({
          id: `evt-${this.events.length}`,
          day: this.day,
          type: 'imported_case',
          regionId: id,
          message: `Imported case(s) arrived in ${r.name} via travel.`,
          value: imported,
        })
      }
      const capacity = (r.bedsPer1000 / 1000) * r.population * levers.hospitalCapacityMult
      const util = capacity > 0 ? s.H / capacity : 0
      const prevUtil = capacity > 0 ? prev.H / capacity : 0
      if (util > 0.7 && prevUtil <= 0.7) {
        this.events.push({
          id: `evt-${this.events.length}`,
          day: this.day,
          type: 'healthcare_strain',
          regionId: id,
          message: `Healthcare strain in ${r.name}: ${(util * 100).toFixed(0)}% of hospital beds occupied.`,
          value: util,
        })
      }
      if (util > 1 && prevUtil <= 1) {
        this.events.push({
          id: `evt-${this.events.length}`,
          day: this.day,
          type: 'healthcare_overwhelm',
          regionId: id,
          message: `Healthcare system overwhelmed in ${r.name}: hospitalizations exceed capacity.`,
          value: util,
        })
      }
      const m = this.computeRegionMetrics(id)
      const above = m.Rt > 1
      const lastAbove = this.perRegionRtAboveOneLast.get(id) ?? false
      this.perRegionRtAboveOneLast.set(id, above)
      // (Suppress per-region Rt crossing events to avoid noise — keep them in metrics only.)
      void above
      void lastAbove
    }
    // Containment & extinction
    if (!this.containmentDeclared && this.peakInfections > 0 && global.RtGlobal < 0.9 && global.infectious < this.peakInfections * 0.05) {
      this.containmentDeclared = true
      this.events.push({
        id: `evt-${this.events.length}`,
        day: this.day,
        type: 'containment',
        regionId: null,
        message: `Outbreak contained: active infections fell below 5% of peak, R_t = ${global.RtGlobal.toFixed(2)}.`,
        value: global.RtGlobal,
      })
    }
    if (global.infectious === 0 && this.day > 0 && !this.events.some(e => e.type === 'extinction')) {
      this.events.push({
        id: `evt-${this.events.length}`,
        day: this.day,
        type: 'extinction',
        regionId: null,
        message: `Pathogen extinct in simulation. No active infections remaining.`,
      })
    }
  }

  private recordHistory(): void {
    const g = this.computeGlobalMetrics()
    this.rtHistory.push({ day: this.day, value: g.RtGlobal })
    this.incidenceHistory.push({ day: this.day, value: g.newInfections })
    this.prevalenceHistory.push({ day: this.day, value: g.infectious })
    this.deathsHistory.push({ day: this.day, value: g.totalDeaths })
    if (this.rtHistory.length > 600) {
      this.rtHistory.shift()
      this.incidenceHistory.shift()
      this.prevalenceHistory.shift()
      this.deathsHistory.shift()
    }
  }

  // ─── Metrics ──────────────────────────────────────────────────────────────

  computeRegionMetrics(id: string): RegionMetrics {
    const r = REGIONS_BY_ID[id]
    const s = this.states.get(id)!
    const N = r.population
    const p = this.config.pathogen
    const gamma = 1 / p.infectiousDays
    const levers = leverReductions(this.interventions, this.day)
    const seasonalAmp = this.config.seasonalAmplitude ?? 0
    const seasonalPhase = this.config.seasonalPhase ?? 0
    const seasonalMult = seasonalAmp !== 0
      ? 1 + seasonalAmp * Math.cos(2 * Math.PI * (this.day - seasonalPhase) / 365)
      : 1
    // Age-structured contact multiplier (must match rk4Substep)
    let ageContactMult = 1
    if (this.config.ageStructured) {
      const elderlyFrac = Math.max(0.05, Math.min(0.45, (r.medianAge - 15) / 60))
      const childrenFrac = Math.max(0.15, Math.min(0.40, 0.40 - (r.medianAge - 20) / 80))
      const adultFrac = 1 - elderlyFrac - childrenFrac
      ageContactMult = childrenFrac * 1.3 + adultFrac * 1.0 + elderlyFrac * 0.6
    }
    // Effective beta includes seasonal forcing, intervention reductions, and age-structured contacts.
    const betaEff = p.beta * (1 - levers.beta) * (1 - levers.contacts) * seasonalMult * ageContactMult
    const infectiousPool = s.I_sympt + p.asymptomaticRelativeInfectiousness * s.I_asympt
    const effInfectious = infectiousPool * (1 - levers.isolation)
    const R0 = betaEff / gamma
    // Rt = R0 * (S/N) * susceptibilityMult — prophylaxis reduces effective susceptibility.
    const susceptibleFraction = N > 0 ? s.S / N : 0
    const Rt = R0 * susceptibleFraction * levers.susceptibilityMult
    const capacity = (r.bedsPer1000 / 1000) * N * levers.hospitalCapacityMult
    return {
      regionId: id,
      population: N,
      susceptible: s.S,
      exposed: s.E,
      infectious: s.I,
      recovered: s.R,
      hospitalized: s.H,
      deceased: s.D,
      vaccinated: s.V,
      prevalence: N > 0 ? s.I / N : 0,
      incidencePer100k: N > 0 ? (s.newInfections / N) * 100000 : 0,
      attackRate: N > 0 ? s.cumulativeInfected / N : 0,
      mortalityRate: N > 0 ? s.cumulativeDeaths / N : 0,
      Rt,
      R0,
      hospitalUtilization: capacity > 0 ? s.H / capacity : 0,
      newInfections: s.newInfections,
      newDeaths: s.newDeaths,
      newHospitalizations: s.newHospitalizations,
      importedToday: s.importedToday,
    }
  }

  computeGlobalMetrics(): GlobalMetrics {
    let S = 0, E = 0, I = 0, R = 0, H = 0, D = 0, V = 0
    let cumInf = 0, cumDead = 0, newInf = 0, newDead = 0
    let pop = 0
    let infectedRegions = 0
    let activeRegions = 0
    let weightedRt = 0
    let weightedR0 = 0
    for (const r of REGIONS) {
      const s = this.states.get(r.id)!
      S += s.S; E += s.E; I += s.I; R += s.R; H += s.H; D += s.D; V += s.V
      cumInf += s.cumulativeInfected
      cumDead += s.cumulativeDeaths
      newInf += s.newInfections
      newDead += s.newDeaths
      pop += r.population
      if (s.I > 0.5) infectedRegions++
      if (s.cumulativeInfected > 0.5) activeRegions++
      const m = this.computeRegionMetrics(r.id)
      weightedRt += m.Rt * r.population
      weightedR0 += m.R0 * r.population
    }
    return {
      day: this.day,
      population: pop,
      susceptible: S,
      exposed: E,
      infectious: I,
      recovered: R,
      hospitalized: H,
      deceased: D,
      vaccinated: V,
      prevalence: pop > 0 ? I / pop : 0,
      totalCases: cumInf,
      totalDeaths: cumDead,
      newInfections: newInf,
      newDeaths: newDead,
      RtGlobal: pop > 0 ? weightedRt / pop : 0,
      R0Global: pop > 0 ? weightedR0 / pop : 0,
      peakInfections: this.peakInfections,
      peakDay: this.peakDay,
      infectedRegions,
      activeRegions,
    }
  }

  // ─── Snapshot ──────────────────────────────────────────────────────────────

  snapshot(): SimulationSnapshot {
    const metrics: Record<string, RegionMetrics> = {}
    const regions: Record<string, RegionState> = {}
    for (const id of this.states.keys()) {
      metrics[id] = this.computeRegionMetrics(id)
      const s = this.states.get(id)!
      regions[id] = { ...s }
    }
    return {
      day: this.day,
      config: this.config,
      regions,
      metrics,
      global: this.computeGlobalMetrics(),
      events: [...this.events],
      interventions: this.interventions.map((iv) => ({ ...iv })),
      variants: [...this.variants],
      RtHistory: [...this.rtHistory],
      incidenceHistory: [...this.incidenceHistory],
      prevalenceHistory: [...this.prevalenceHistory],
      deathsHistory: [...this.deathsHistory],
    }
  }

  // ─── Run-to-completion utility (for experiments) ──────────────────────────

  run(maxDays?: number): SimulationSnapshot {
    const cap = maxDays ?? this.config.maxDays
    while (this.day < cap) {
      // Stop early only if the outbreak has truly died out (no exposed, no infectious).
      const g = this.computeGlobalMetrics()
      if (g.infectious === 0 && g.exposed === 0 && this.day > 0) break
      this.stepDay()
    }
    return this.snapshot()
  }

  // ─── Intervention lifecycle ────────────────────────────────────────────────

  activateIntervention(id: string): void {
    const iv = this.interventions.find((i) => i.id === id)
    if (iv && iv.activatedOnDay === undefined) {
      iv.activatedOnDay = this.day
      iv.active = true
      const key = `${id}`
      if (!this.interventionEventsEmitted.has(key)) {
        this.interventionEventsEmitted.add(key)
        this.events.push({
          id: `evt-${this.events.length}`,
          day: this.day,
          type: 'intervention_activated',
          regionId: iv.scope === 'global' ? null : iv.scope,
          message: `Intervention activated: ${iv.label} (coverage ${(iv.coverage * 100).toFixed(0)}%).`,
          value: iv.coverage,
        })
      }
    }
  }

  addIntervention(iv: Intervention): void {
    this.interventions.push({ ...iv })
  }

  removeIntervention(id: string): void {
    this.interventions = this.interventions.filter((i) => i.id !== id)
  }

  getIntervention(id: string): Intervention | undefined {
    return this.interventions.find((i) => i.id === id)
  }

  getRegions(): Region[] {
    return REGIONS
  }

  static get SOFTWARE_VERSION() {
    return SOFTWARE_VERSION
  }
}
