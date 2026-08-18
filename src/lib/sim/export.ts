// EpiLab — Data export utilities.
// Converts simulation snapshots and saved experiments into CSV and JSON formats
// for external research use (spreadsheet analysis, R/Python pipelines, etc.).

import type { SimulationSnapshot, ExperimentRecord, ExperimentSummary, SimulationConfig, Intervention } from './types'

/**
 * Convert a simulation snapshot into a CSV time-series.
 * One row per day (or per downsampled point), columns for each metric.
 */
export function snapshotToCSV(snapshot: SimulationSnapshot): string {
  const days = snapshot.RtHistory.map((p) => p.day)
  const rows: string[] = []
  rows.push('day,new_infections,active_infections,cumulative_cases,cumulative_deaths,R_t')
  for (let i = 0; i < days.length; i++) {
    const day = days[i]
    const inc = snapshot.incidenceHistory[i]?.value ?? 0
    const prev = snapshot.prevalenceHistory[i]?.value ?? 0
    const deaths = snapshot.deathsHistory[i]?.value ?? 0
    const rt = snapshot.RtHistory[i]?.value ?? 0
    // Cases = sum of incidence up to this day (approximate from cumulative counters)
    // We don't store cumulative cases per day, so approximate: prevalence + recovered + deaths
    rows.push(`${day},${inc.toFixed(2)},${prev.toFixed(2)},${(prev + deaths).toFixed(2)},${deaths.toFixed(2)},${rt.toFixed(4)}`)
  }
  return rows.join('\n')
}

/**
 * Convert a simulation snapshot into a full JSON document (for research reproducibility).
 */
export function snapshotToJSON(snapshot: SimulationSnapshot): string {
  return JSON.stringify({
    format: 'epilab-snapshot-v1',
    day: snapshot.day,
    config: snapshot.config,
    global: snapshot.global,
    events: snapshot.events,
    interventions: snapshot.interventions,
    timeSeries: {
      rt: snapshot.RtHistory,
      incidence: snapshot.incidenceHistory,
      prevalence: snapshot.prevalenceHistory,
      deaths: snapshot.deathsHistory,
    },
    regions: Object.entries(snapshot.regions).map(([id, r]) => ({
      regionId: id,
      ...r,
    })),
    metrics: Object.entries(snapshot.metrics).map(([id, m]) => ({
      regionId: id,
      ...m,
    })),
  }, null, 2)
}

/**
 * Convert per-region final state into CSV (one row per region).
 */
export function regionsToCSV(snapshot: SimulationSnapshot): string {
  const rows: string[] = []
  rows.push('region_id,S,E,I,I_sympt,I_asympt,R,H,D,V,cumulative_infected,cumulative_deaths,new_infections,R_t,R_0,prevalence,attack_rate,hospital_utilization')
  for (const [id, r] of Object.entries(snapshot.regions)) {
    const m = snapshot.metrics[id]
    if (!m) continue
    rows.push([
      id, r.S.toFixed(2), r.E.toFixed(2), r.I.toFixed(2), r.I_sympt.toFixed(2), r.I_asympt.toFixed(2),
      r.R.toFixed(2), r.H.toFixed(2), r.D.toFixed(2), r.V.toFixed(2),
      r.cumulativeInfected.toFixed(2), r.cumulativeDeaths.toFixed(2),
      r.newInfections.toFixed(2), m.Rt.toFixed(4), m.R0.toFixed(4),
      m.prevalence.toFixed(6), m.attackRate.toFixed(6), m.hospitalUtilization.toFixed(4),
    ].join(','))
  }
  return rows.join('\n')
}

/**
 * Full experiment export as JSON (config + interventions + summary + time-series).
 */
export function experimentToJSON(experiment: ExperimentRecord & {
  rtHistory?: Array<{ day: number; value: number }>
  incidenceHistory?: Array<{ day: number; value: number }>
  prevalenceHistory?: Array<{ day: number; value: number }>
  deathsHistory?: Array<{ day: number; value: number }>
}): string {
  return JSON.stringify({
    format: 'epilab-experiment-v1',
    id: experiment.id,
    name: experiment.name,
    description: experiment.description,
    scenarioId: experiment.scenarioId,
    durationDays: experiment.durationDays,
    softwareVersion: experiment.softwareVersion,
    createdAt: experiment.createdAt,
    config: experiment.config,
    interventions: experiment.interventions,
    summary: experiment.summary,
    timeSeries: {
      rt: experiment.rtHistory ?? [],
      incidence: experiment.incidenceHistory ?? [],
      prevalence: experiment.prevalenceHistory ?? [],
      deaths: experiment.deathsHistory ?? [],
    },
  }, null, 2)
}

/**
 * Trigger a browser download of a text file.
 */
export function downloadFile(filename: string, content: string, mimeType: string = 'text/plain'): void {
  if (typeof window === 'undefined') return
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  setTimeout(() => URL.revokeObjectURL(url), 100)
}

/**
 * Sanitize a string for use as a filename.
 */
export function sanitizeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9-_]/g, '_').slice(0, 60)
}
