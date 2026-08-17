import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import type { SimulationConfig, Intervention, ExperimentSummary, ExperimentRecord } from '@/lib/sim/types'

export const runtime = 'nodejs'

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const row = await db.experiment.findUnique({ where: { id } })
  if (!row) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const record: ExperimentRecord = {
    id: row.id,
    name: row.name,
    description: row.description ?? undefined,
    scenarioId: row.scenarioId,
    config: JSON.parse(row.configJson) as SimulationConfig,
    interventions: JSON.parse(row.interventionsJson) as Intervention[],
    summary: JSON.parse(row.summaryJson) as ExperimentSummary,
    durationDays: row.durationDays,
    softwareVersion: row.softwareVersion,
    createdAt: row.createdAt.toISOString(),
  }
  return NextResponse.json({ experiment: record })
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  await db.experiment.delete({ where: { id } })
  return NextResponse.json({ ok: true })
}
