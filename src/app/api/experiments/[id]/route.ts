import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import type { SimulationConfig, Intervention, ExperimentSummary, ExperimentRecord } from '@/lib/sim/types'

export const runtime = 'nodejs'

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const row = await db.experiment.findUnique({ where: { id } })
  if (!row) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const record: ExperimentRecord & {
    rtHistory?: Array<{ day: number; value: number }>
    incidenceHistory?: Array<{ day: number; value: number }>
    prevalenceHistory?: Array<{ day: number; value: number }>
    deathsHistory?: Array<{ day: number; value: number }>
  } = {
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
    rtHistory: row.rtHistoryJson ? JSON.parse(row.rtHistoryJson) : undefined,
    incidenceHistory: row.incidenceHistoryJson ? JSON.parse(row.incidenceHistoryJson) : undefined,
    prevalenceHistory: row.prevalenceHistoryJson ? JSON.parse(row.prevalenceHistoryJson) : undefined,
    deathsHistory: row.deathsHistoryJson ? JSON.parse(row.deathsHistoryJson) : undefined,
  }
  return NextResponse.json({ experiment: record })
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  await db.experiment.delete({ where: { id } })
  return NextResponse.json({ ok: true })
}
