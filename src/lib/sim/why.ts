// EpiLab — "WHY?" analysis engine.
// Inspects actual simulation state and produces explanations grounded in real
// variables: contact rate, susceptibility, imports, vaccination, mobility, etc.

import type { SimulationSnapshot, WhyReport, WhyFactor } from './types'
import { REGIONS_BY_ID } from './regions'
import { leverReductions } from './interventions'
import { presetByType } from './interventions'

/**
 * Build a "Why is the outbreak [growing / shrinking / static]?" report for one region
 * (or globally if regionId is null).
 *
 * The contribution of each factor is signed: positive drives outbreak growth,
 * negative suppresses it. Magnitudes are heuristic but rooted in sim variables.
 */
export function analyzeWhy(snapshot: SimulationSnapshot, regionId: string | null): WhyReport {
  const cfg = snapshot.config
  const day = snapshot.day

  if (regionId === null) {
    return analyzeGlobalWhy(snapshot)
  }

  const region = REGIONS_BY_ID[regionId]
  if (!region) return analyzeGlobalWhy(snapshot)

  const m = snapshot.metrics[regionId]
  if (!m) return analyzeGlobalWhy(snapshot)

  const levers = leverReductions(snapshot.interventions, day)
  const p = cfg.pathogen
  const factors: WhyFactor[] = []

  // 1. R_t
  const Rt = m.Rt
  factors.push({
    label: 'Effective R_t',
    value: Rt.toFixed(2),
    contribution: Rt > 1.1 ? 0.7 : Rt < 0.9 ? -0.7 : 0,
    detail: `R_t = R₀ × (S/N). With ${Math.round((m.susceptible / m.population) * 100)}% of the population still susceptible, R_t = ${Rt.toFixed(2)}. Above 1.0 means the outbreak is growing.`,
  })

  // 2. Susceptibility
  const suscFrac = m.susceptible / m.population
  factors.push({
    label: 'Population susceptibility',
    value: `${Math.round(suscFrac * 100)}% susceptible`,
    contribution: suscFrac > 0.6 ? 0.5 : suscFrac > 0.3 ? 0.2 : -0.3,
    detail: `${Math.round((1 - suscFrac) * 100)}% of the population is immune (recovered or vaccinated). The outbreak can only infect the remaining susceptible pool.`,
  })

  // 3. Vaccination
  const vaccFrac = m.vaccinated / m.population + m.recovered / m.population
  factors.push({
    label: 'Immune population',
    value: `${Math.round(vaccFrac * 100)}% immune`,
    contribution: vaccFrac > 0.5 ? -0.5 : vaccFrac > 0.25 ? -0.2 : 0.2,
    detail: `Vaccinated: ${Math.round(m.vaccinated).toLocaleString()}. Recovered (natural immunity): ${Math.round(m.recovered).toLocaleString()}.`,
  })

  // 4. Contact rate / density
  const baseContact = region.contactRate
  const contactMod = 1 - levers.contacts
  factors.push({
    label: 'Contact intensity',
    value: `${(baseContact * contactMod).toFixed(1)} contacts/day`,
    contribution: baseContact * contactMod > 11 ? 0.4 : baseContact * contactMod > 8 ? 0.1 : -0.2,
    detail: `Baseline ${baseContact} contacts/day × interventions (${Math.round(levers.contacts * 100)}% reduction) = ${(baseContact * contactMod).toFixed(1)} effective contacts/day.`,
  })

  // 5. Imported infections
  if (m.importedToday > 0) {
    factors.push({
      label: 'Imported infections',
      value: `${m.importedToday.toFixed(1)} imported today`,
      contribution: 0.4,
      detail: `Travel brought ${m.importedToday.toFixed(1)} infected individuals into ${region.name} today. Travel restrictions are ${levers.mobility > 0 ? `${Math.round(levers.mobility * 100)}%` : 'not'} in effect.`,
    })
  }

  // 6. Healthcare pressure
  const util = m.hospitalUtilization
  if (util > 0.7) {
    factors.push({
      label: 'Healthcare pressure',
      value: `${Math.round(util * 100)}% beds occupied`,
      contribution: util > 1 ? 0.5 : 0.2,
      detail: `Hospital utilization is ${Math.round(util * 100)}% of capacity${util > 1 ? ' — OVERWHELMED, which raises mortality' : ''}. Capacity expansion: ${Math.round((levers.hospitalCapacityMult - 1) * 100)}% above baseline.`,
    })
  }

  // 7. Active interventions on transmission
  const betaIntervs = snapshot.interventions.filter((i) => i.activatedOnDay !== undefined && presetByType(i.type).lever === 'beta')
  if (betaIntervs.length > 0) {
    factors.push({
      label: 'Transmission-reduction measures',
      value: `${Math.round(levers.beta * 100)}% β reduction`,
      contribution: -0.3,
      detail: `Active measures reducing transmission probability by ${Math.round(levers.beta * 100)}%: ${betaIntervs.map((i) => i.label).join(', ')}.`,
    })
  }

  // 8. Isolation of infectious
  if (levers.isolation > 0) {
    factors.push({
      label: 'Case isolation',
      value: `${Math.round(levers.isolation * 100)}% isolated`,
      contribution: -0.4,
      detail: `${Math.round(levers.isolation * 100)}% of symptomatic infectious individuals are removed from circulation (isolation/quarantine).`,
    })
  }

  // Headline + summary
  const dominant = [...factors].sort((a, b) => Math.abs(b.contribution) - Math.abs(a.contribution))[0]
  let headline: string
  let summary: string
  if (Rt > 1.1) {
    headline = `The outbreak in ${region.name} is GROWING (R_t = ${Rt.toFixed(2)}).`
    summary = `Primary driver: ${dominant?.label.toLowerCase() ?? 'transmission dynamics'}. To reverse growth, push R_t below 1.0 — typically by reducing effective contacts, reducing susceptibility through vaccination, or isolating infectious individuals.`
  } else if (Rt < 0.9) {
    headline = `The outbreak in ${region.name} is RECEDING (R_t = ${Rt.toFixed(2)}).`
    summary = `Primary factor: ${dominant?.label.toLowerCase() ?? 'depleted susceptibles'}. Continue current measures; premature relaxation can re-raise R_t above 1.`
  } else {
    headline = `The outbreak in ${region.name} is roughly STABLE (R_t = ${Rt.toFixed(2)}).`
    summary = `The system is near the epidemic threshold. Small changes in susceptibility, contacts, or imports can tip it either way.`
  }

  // Recommendation
  let recommendation: string
  if (Rt > 1.1) {
    if (suscFrac > 0.5 && m.vaccinated / m.population < 0.3) {
      recommendation = 'Vaccination is the highest-leverage action here: it directly reduces the susceptible pool and thus R_t. Pair with masking or gathering restrictions to bend the curve faster.'
    } else if (levers.isolation < 0.3) {
      recommendation = 'Case isolation is under-deployed. Symptomatic isolation and contact tracing can cut effective transmission without broad social disruption.'
    } else if (levers.mobility === 0 && m.importedToday > 1) {
      recommendation = 'Imported cases are seeding new clusters. Travel restrictions on incoming routes will reduce import pressure.'
    } else {
      recommendation = 'Layered interventions are most effective: combine a transmission-reduction measure (masking/gatherings) with a susceptibility-reduction measure (vaccination).'
    }
  } else if (Rt < 0.9) {
    recommendation = 'Hold current measures until active infections drop below 5% of peak. Lifting too early risks resurgence (R_t can climb back above 1).'
  } else {
    recommendation = 'Push R_t decisively below 1.0 with one more lever — either isolate more cases or reduce effective contacts.'
  }

  return {
    regionId,
    day,
    headline,
    summary,
    factors,
    recommendation,
  }
}

function analyzeGlobalWhy(snapshot: SimulationSnapshot): WhyReport {
  const g = snapshot.global
  const day = snapshot.day
  const factors: WhyFactor[] = []
  const levers = leverReductions(snapshot.interventions, day)

  factors.push({
    label: 'Global R_t',
    value: g.RtGlobal.toFixed(2),
    contribution: g.RtGlobal > 1.1 ? 0.7 : g.RtGlobal < 0.9 ? -0.7 : 0,
    detail: `Population-weighted average R_t across ${g.activeRegions} affected regions. Above 1.0 the global outbreak is expanding; below 1.0 it is receding.`,
  })
  factors.push({
    label: 'Global susceptibility',
    value: `${Math.round((g.susceptible / g.population) * 100)}% susceptible`,
    contribution: g.susceptible / g.population > 0.6 ? 0.4 : -0.3,
    detail: `Of ${g.population.toLocaleString()} simulated people, ${Math.round((g.susceptible / g.population) * 100)}% remain susceptible. The outbreak ceiling is set by this pool.`,
  })
  factors.push({
    label: 'Geographic spread',
    value: `${g.infectedRegions} regions with active cases`,
    contribution: g.infectedRegions > 10 ? 0.4 : g.infectedRegions > 3 ? 0.2 : 0,
    detail: `${g.infectedRegions} of ~60 simulated regions currently have active infections. More regions means harder to extinguish and more import pressure.`,
  })
  if (g.infectedRegions > 1 && snapshot.config.enableTravel) {
    factors.push({
      label: 'International mobility',
      value: `${Math.round(levers.mobility * 100)}% travel reduction`,
      contribution: levers.mobility > 0.5 ? -0.3 : 0.3,
      detail: `Travel restrictions are reducing international flows by ${Math.round(levers.mobility * 100)}%. Mobility is the primary driver of multi-region seeding.`,
    })
  }
  factors.push({
    label: 'Peak vs current',
    value: g.peakInfections > 0 ? `peak ${Math.round(g.peakInfections).toLocaleString()} → now ${Math.round(g.infectious).toLocaleString()}` : 'no peak yet',
    contribution: g.peakInfections > 0 && g.infectious < g.peakInfections * 0.5 ? -0.3 : 0.2,
    detail: g.peakInfections > 0
      ? `Outbreak peaked on day ${g.peakDay} at ${Math.round(g.peakInfections).toLocaleString()} active infections. Currently ${Math.round(g.infectious).toLocaleString()}.`
      : `Infections have not yet peaked. Growth phase.`,
  })

  const dominant = [...factors].sort((a, b) => Math.abs(b.contribution) - Math.abs(a.contribution))[0]
  let headline: string
  let summary: string
  if (g.RtGlobal > 1.1) {
    headline = `Global outbreak is GROWING (R_t = ${g.RtGlobal.toFixed(2)}).`
    summary = `Primary driver: ${dominant?.label.toLowerCase() ?? 'transmission'}. ${g.infectedRegions} regions have active cases; the susceptible pool is still ${Math.round((g.susceptible / g.population) * 100)}% of the global population.`
  } else if (g.RtGlobal < 0.9) {
    headline = `Global outbreak is RECEDING (R_t = ${g.RtGlobal.toFixed(2)}).`
    summary = `Primary factor: ${dominant?.label.toLowerCase() ?? 'interventions'}. ${Math.round(g.infectious).toLocaleString()} active infections remain; outbreak peaked at ${Math.round(g.peakInfections).toLocaleString()}.`
  } else {
    headline = `Global outbreak is near the THRESHOLD (R_t = ${g.RtGlobal.toFixed(2)}).`
    summary = `The system is balanced around R_t = 1.0. ${dominant?.label ?? 'Small changes'} will determine the trajectory.`
  }

  let recommendation: string
  if (g.RtGlobal > 1.1) {
    recommendation = 'Coordinate globally: travel measures slow geographic seeding while vaccination + local measures push regional R_t below 1. Act before peak — interventions after peak save far fewer lives.'
  } else if (g.RtGlobal < 0.9) {
    recommendation = 'Maintain measures until active infections fall below 5% of peak and no region has R_t > 1. Premature relaxation historically causes second waves.'
  } else {
    recommendation = 'Identify the regions where R_t is highest (use the region inspector) and target interventions there first — global averages hide local outbreaks.'
  }

  return {
    regionId: 'global',
    day,
    headline,
    summary,
    factors,
    recommendation,
  }
}
