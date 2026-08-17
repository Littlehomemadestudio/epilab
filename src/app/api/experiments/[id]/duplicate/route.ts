import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'

export const runtime = 'nodejs'

// POST /api/experiments/[id]/duplicate — create a copy with "(copy)" suffix
export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const row = await db.experiment.findUnique({ where: { id } })
  if (!row) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const created = await db.experiment.create({
    data: {
      name: `${row.name} (copy)`,
      description: row.description,
      scenarioId: row.scenarioId,
      configJson: row.configJson,
      interventionsJson: row.interventionsJson,
      summaryJson: row.summaryJson,
      durationDays: row.durationDays,
      softwareVersion: row.softwareVersion,
    },
  })
  return NextResponse.json({ id: created.id })
}
