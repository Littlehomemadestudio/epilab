'use client'

import { useEpiLab, INTERVENTION_PRESETS } from '@/lib/sim/store'
import { Button } from '@/components/ui/button'
import { Slider } from '@/components/ui/slider'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Plus, Trash2, Play, AlertTriangle, Coins, Ban, CalendarClock } from 'lucide-react'
import type { Intervention } from '@/lib/sim/types'
import * as React from 'react'
import { cn } from '@/lib/utils'
import { INTERVENTION_BUNDLES } from '@/lib/sim/bundles'

export function InterventionsPanel() {
  const pending = useEpiLab((s) => s.pendingInterventions)
  const snapshot = useEpiLab((s) => s.snapshot)
  const add = useEpiLab((s) => s.addPendingIntervention)
  const remove = useEpiLab((s) => s.removePendingIntervention)
  const update = useEpiLab((s) => s.updatePendingIntervention)
  const activate = useEpiLab((s) => s.activateArmedIntervention)
  const running = useEpiLab((s) => s.running)
  const day = snapshot?.global.day ?? 0
  const setPendingInterventions = useEpiLab.setState

  const applyBundle = (bundleId: string) => {
    const bundle = INTERVENTION_BUNDLES.find(b => b.id === bundleId)
    if (!bundle) return
    const newIvs = bundle.interventions()
    setPendingInterventions((s: any) => ({ pendingInterventions: [...s.pendingInterventions, ...newIvs] }))
  }

  return (
    <div className="flex h-full flex-col bg-card text-sm">
      <div className="flex items-center justify-between border-b border-border px-3 py-2">
        <span className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">Interventions</span>
        <span className="text-[10px] text-muted-foreground">{pending.length} armed</span>
      </div>

      <ScrollArea className="flex-1">
        <div className="space-y-2 p-3">
          {/* Strategy bundles */}
          <div>
            <div className="mb-1.5 text-[10px] uppercase tracking-wider text-muted-foreground">Strategy bundles</div>
            <div className="grid grid-cols-1 gap-1">
              {INTERVENTION_BUNDLES.map((b) => (
                <button
                  key={b.id}
                  onClick={() => applyBundle(b.id)}
                  className="flex items-start gap-2 rounded-sm border border-border px-2 py-1.5 text-left text-[11px] hover:border-primary/40 hover:bg-accent"
                  title={b.description}
                >
                  <span className="text-sm shrink-0">{b.icon}</span>
                  <div className="flex-1">
                    <div className={cn('font-medium', b.color)}>{b.name}</div>
                    <div className="text-[10px] text-muted-foreground">{b.description}</div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Individual interventions */}
          <div className="border-t border-border pt-2">
            <div className="mb-1.5 text-[10px] uppercase tracking-wider text-muted-foreground">Add individual intervention</div>
            <div className="grid grid-cols-2 gap-1">
              {INTERVENTION_PRESETS.map((p) => (
                <button
                  key={p.type}
                  onClick={() => add(p.type)}
                  className="flex items-center gap-1.5 rounded-sm border border-border px-2 py-1.5 text-left text-[11px] hover:border-primary/40 hover:bg-accent"
                  title={p.description}
                >
                  <Plus className="h-3 w-3 shrink-0 text-muted-foreground" />
                  <span className="truncate">{p.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Pending interventions */}
          {pending.length === 0 ? (
            <div className="rounded-sm border border-dashed border-border p-4 text-center text-[11px] text-muted-foreground">
              No interventions armed. Add one above to experiment with public-health measures.
            </div>
          ) : (
            <div className="space-y-2">
              {pending.map((iv) => (
                <InterventionCard
                  key={iv.id}
                  iv={iv}
                  day={day}
                  running={running}
                  onUpdate={(patch) => update(iv.id, patch)}
                  onRemove={() => remove(iv.id)}
                  onActivate={() => activate(iv.id)}
                />
              ))}
            </div>
          )}
        </div>
      </ScrollArea>

      {/* Footer with running totals */}
      <div className="border-t border-border px-3 py-2 text-[10px] text-muted-foreground">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1"><Coins className="h-3 w-3" />Cost/day</span>
          <span className="font-mono text-foreground">{pending.reduce((s, iv) => s + iv.cost * iv.coverage, 0).toFixed(1)}</span>
        </div>
        <div className="mt-1 flex items-center justify-between">
          <span className="flex items-center gap-1"><AlertTriangle className="h-3 w-3" />Social disruption</span>
          <span className="font-mono text-foreground">{pending.reduce((s, iv) => s + iv.socialDisruption * iv.coverage, 0).toFixed(0)}</span>
        </div>
      </div>
    </div>
  )
}

function InterventionCard({ iv, day, running, onUpdate, onRemove, onActivate }: {
  iv: Intervention
  day: number
  running: boolean
  onUpdate: (patch: Partial<Intervention>) => void
  onRemove: () => void
  onActivate: () => void
}) {
  const preset = INTERVENTION_PRESETS.find((p) => p.type === iv.type)!
  const activated = iv.activatedOnDay !== undefined
  const elapsed = activated ? day - (iv.activatedOnDay ?? 0) : 0
  const ramp = activated && preset.defaultImplementationDelay > 0
    ? Math.min(1, elapsed / preset.defaultImplementationDelay)
    : activated ? 1 : 0

  return (
    <div className={cn(
      'rounded-sm border p-2.5 transition-colors',
      activated ? 'border-emerald-500/40 bg-emerald-950/20' : 'border-border bg-background',
    )}>
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1">
          <div className="text-xs font-medium">{preset.label}</div>
          <div className="mt-0.5 text-[10px] text-muted-foreground">{preset.description}</div>
        </div>
        <button onClick={onRemove} className="text-muted-foreground hover:text-destructive" title="Remove">
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Activation state */}
      <div className="mt-2 flex items-center gap-2">
        {activated ? (
          <div className="flex flex-1 items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-sm bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-medium text-emerald-300">
              <Play className="h-2.5 w-2.5" /> Active since d{iv.activatedOnDay}
            </span>
            {ramp < 1 && (
              <span className="text-[10px] text-amber-300">Ramping up… {Math.round(ramp * 100)}%</span>
            )}
          </div>
        ) : (
          <div className="flex flex-1 items-center gap-1.5">
            <button
              onClick={onActivate}
              disabled={!running}
              className="flex items-center justify-center gap-1.5 rounded-sm border border-emerald-500/40 bg-emerald-500/10 px-2 py-1 text-[11px] font-medium text-emerald-300 hover:bg-emerald-500/20 disabled:opacity-40"
              title={running ? 'Activate now' : 'Start the simulation first'}
            >
              <Play className="h-3 w-3" /> Deploy now
            </button>
            <span className="text-[10px] text-muted-foreground">or schedule:</span>
            <input
              type="number"
              min={0}
              max={365}
              placeholder="day"
              value={iv.scheduledDay ?? ''}
              onChange={(e) => {
                const v = e.target.value
                onUpdate({ scheduledDay: v === '' ? undefined : parseInt(v) || 0 })
              }}
              className="h-7 w-14 rounded-sm border border-border bg-background px-1.5 font-mono text-[10px]"
              title="Auto-activate on this day"
            />
          </div>
        )}
      </div>

      {/* Scheduled indicator */}
      {!activated && iv.scheduledDay !== undefined && (
        <div className="mt-1 flex items-center gap-1 text-[10px] text-sky-300">
          <CalendarClock className="h-3 w-3" />
          Auto-activates on day {iv.scheduledDay}
          {day >= iv.scheduledDay && <span className="text-amber-300 ml-1">(activating now…)</span>}
        </div>
      )}

      {/* Parameters */}
      <div className="mt-2 space-y-2 border-t border-border pt-2">
        <div>
          <div className="flex items-center justify-between">
            <Label className="text-[10px] uppercase tracking-wider text-muted-foreground">Coverage</Label>
            <span className="font-mono text-[10px]">{Math.round(iv.coverage * 100)}%</span>
          </div>
          <Slider value={[iv.coverage]} min={0.05} max={1} step={0.05} onValueChange={(v) => onUpdate({ coverage: v[0] })} className="mt-1" />
        </div>
        <div>
          <div className="flex items-center justify-between">
            <Label className="text-[10px] uppercase tracking-wider text-muted-foreground">Compliance</Label>
            <span className="font-mono text-[10px]">{Math.round(iv.compliance * 100)}%</span>
          </div>
          <Slider value={[iv.compliance]} min={0.05} max={1} step={0.05} onValueChange={(v) => onUpdate({ compliance: v[0] })} className="mt-1" />
        </div>
        <div>
          <div className="flex items-center justify-between">
            <Label className="text-[10px] uppercase tracking-wider text-muted-foreground">Implementation delay (days)</Label>
            <span className="font-mono text-[10px]">{iv.implementationDelay.toFixed(0)}</span>
          </div>
          <Slider value={[iv.implementationDelay]} min={0} max={14} step={1} onValueChange={(v) => onUpdate({ implementationDelay: v[0] })} className="mt-1" />
        </div>
      </div>

      {/* Tradeoffs */}
      <div className="mt-2 flex items-center gap-3 text-[10px] text-muted-foreground">
        <span className="flex items-center gap-1"><Coins className="h-3 w-3" />{preset.costPerDay.toFixed(1)}/d</span>
        <span className="flex items-center gap-1"><AlertTriangle className="h-3 w-3" />{preset.socialDisruption}</span>
        <span className="flex items-center gap-1"><Ban className="h-3 w-3" />{(iv.effectiveness * 100).toFixed(0)}% eff.</span>
      </div>
    </div>
  )
}

// (end of file)
