import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import type { SimulationConfig, Intervention, ExperimentSummary } from '@/lib/sim/types'

export const runtime = 'nodejs'

interface TimeSeriesPoint { day: number; value: number }

/**
 * Downsample a time-series to at most ~150 points by sampling at a regular interval.
 * Keeps the first and last points for visual continuity.
 */
function downsample(series: TimeSeriesPoint[], maxPoints = 150): TimeSeriesPoint[] {
  if (series.length <= maxPoints) return series
  const step = Math.ceil(series.length / maxPoints)
  const out: TimeSeriesPoint[] = []
  for (let i = 0; i < series.length; i += step) out.push(series[i])
  // Always include the last point
  if (out[out.length - 1] !== series[series.length - 1]) out.push(series[series.length - 1])
  return out
}

// GET /api/experiments — list all saved experiments
export async function GET() {
  const rows = await db.experiment.findMany({
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      name: true,
      description: true,
      scenarioId: true,
      durationDays: true,
      softwareVersion: true,
      summaryJson: true,
      createdAt: true,
    },
  })
  const data = rows.map((r) => ({
    id: r.id,
    name: r.name,
    description: r.description ?? undefined,
    scenarioId: r.scenarioId,
    durationDays: r.durationDays,
    softwareVersion: r.softwareVersion,
    summary: JSON.parse(r.summaryJson) as ExperimentSummary,
    createdAt: r.createdAt.toISOString(),
  }))
  return NextResponse.json({ experiments: data })
}

// POST /api/experiments — save a new experiment (now with time-series history)
export async function POST(req: NextRequest) {
  const body = await req.json() as {
    name: string
    description?: string
    scenarioId: string
    config: SimulationConfig
    interventions: Intervention[]
    summary: ExperimentSummary
    durationDays: number
    softwareVersion: string
    // Optional time-series for comparison overlays
    rtHistory?: TimeSeriesPoint[]
    incidenceHistory?: TimeSeriesPoint[]
    prevalenceHistory?: TimeSeriesPoint[]
    deathsHistory?: TimeSeriesPoint[]
  }
  if (!body.name || !body.config || !body.summary) {
    return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
  }
  const created = await db.experiment.create({
    data: {
      name: body.name,
      description: body.description ?? null,
      scenarioId: body.scenarioId,
      configJson: JSON.stringify(body.config),
      interventionsJson: JSON.stringify(body.interventions),
      summaryJson: JSON.stringify(body.summary),
      durationDays: body.durationDays,
      softwareVersion: body.softwareVersion,
      rtHistoryJson: body.rtHistory ? JSON.stringify(downsample(body.rtHistory)) : null,
      incidenceHistoryJson: body.incidenceHistory ? JSON.stringify(downsample(body.incidenceHistory)) : null,
      prevalenceHistoryJson: body.prevalenceHistory ? JSON.stringify(downsample(body.prevalenceHistory)) : null,
      deathsHistoryJson: body.deathsHistory ? JSON.stringify(downsample(body.deathsHistory)) : null,
    },
  })
  return NextResponse.json({ id: created.id, createdAt: created.createdAt.toISOString() })
}
