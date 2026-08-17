import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import type { SimulationConfig, Intervention, ExperimentSummary } from '@/lib/sim/types'

export const runtime = 'nodejs'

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

// POST /api/experiments — save a new experiment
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
    },
  })
  return NextResponse.json({ id: created.id, createdAt: created.createdAt.toISOString() })
}
