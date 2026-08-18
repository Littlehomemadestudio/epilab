'use client'

import { useEpiLab, REGIONS } from '@/lib/sim/store'
import { PATHOGENS } from '@/lib/sim/pathogens'
import { SCENARIOS } from '@/lib/sim/scenarios'
import { Slider } from '@/components/ui/slider'
import { Switch } from '@/components/ui/switch'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Label } from '@/components/ui/label'
import { ChevronDown, ChevronRight, Microscope, MapPin, Biohazard, FlaskConical, Settings2 } from 'lucide-react'
import * as React from 'react'
import { cn } from '@/lib/utils'

export function SetupPanel() {
  const scenario = useEpiLab((s) => s.scenario)
  const config = useEpiLab((s) => s.config)
  const advancedMode = useEpiLab((s) => s.advancedMode)
  const setScenario = useEpiLab((s) => s.setScenario)
  const setPathogen = useEpiLab((s) => s.setPathogen)
  const setOriginRegion = useEpiLab((s) => s.setOriginRegion)
  const setInitialInfected = useEpiLab((s) => s.setInitialInfected)
  const setSeed = useEpiLab((s) => s.setSeed)
  const setMaxDays = useEpiLab((s) => s.setMaxDays)
  const setEnableTravel = useEpiLab((s) => s.setEnableTravel)
  const setStochastic = useEpiLab((s) => s.setStochastic)
  const setSubstepsPerDay = useEpiLab((s) => s.setSubstepsPerDay)
  const setModel = useEpiLab((s) => s.setModel)
  const toggleAdvanced = useEpiLab((s) => s.toggleAdvanced)
  const overridePathogenParam = useEpiLab((s) => s.overridePathogenParam)

  const [openSections, setOpenSections] = React.useState<Record<string, boolean>>({
    scenario: true,
    pathogen: true,
    origin: true,
    advanced: false,
  })
  const toggle = (k: string) => setOpenSections((s) => ({ ...s, [k]: !s[k] }))

  const pathogen = config.pathogen

  return (
    <div className="flex h-full flex-col bg-card text-sm">
      <div className="flex items-center justify-between border-b border-border px-3 py-2">
        <div className="flex items-center gap-2">
          <FlaskConical className="h-4 w-4 text-muted-foreground" />
          <span className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">Setup</span>
        </div>
        <button
          onClick={toggleAdvanced}
          className={cn(
            'flex items-center gap-1 rounded-sm border border-border px-1.5 py-0.5 text-[10px] font-medium',
            advancedMode ? 'bg-amber-500/20 text-amber-200' : 'text-muted-foreground hover:text-foreground',
          )}
        >
          <Settings2 className="h-3 w-3" /> Advanced
        </button>
      </div>

      <div className="flex-1 overflow-y-auto">
        {/* Scenario */}
        <Section open={openSections.scenario} onToggle={() => toggle('scenario')} icon={<MapPin className="h-3.5 w-3.5" />} label="Scenario" defaultOpen>
          <div className="space-y-2">
            {SCENARIOS.map((s) => (
              <button
                key={s.id}
                onClick={() => setScenario(s.id)}
                className={cn(
                  'w-full rounded-sm border px-2.5 py-2 text-left transition-colors',
                  scenario.id === s.id
                    ? 'border-primary bg-primary/10'
                    : 'border-border hover:border-primary/40 hover:bg-accent',
                )}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium">{s.name}</span>
                  <span className="text-[9px] uppercase tracking-wider text-muted-foreground">{s.difficulty}</span>
                </div>
                <div className="mt-0.5 text-[11px] italic text-muted-foreground">{s.tagline}</div>
                {scenario.id === s.id && (
                  <div className="mt-1.5 text-[11px] text-foreground">{s.description}</div>
                )}
              </button>
            ))}
            <div className="rounded-sm border border-amber-500/30 bg-amber-950/30 p-2 text-[10px] text-amber-200/80">
              <span className="font-mono uppercase tracking-wider">Objective</span>
              <div className="mt-0.5 text-amber-100/90">{scenario.objective}</div>
            </div>
          </div>
        </Section>

        {/* Pathogen */}
        <Section open={openSections.pathogen} onToggle={() => toggle('pathogen')} icon={<Biohazard className="h-3.5 w-3.5" />} label="Pathogen">
          <div className="space-y-3">
            <div>
              <Label className="text-[10px] uppercase tracking-wider text-muted-foreground">Pathogen family</Label>
              <Select value={pathogen.id} onValueChange={(v) => setPathogen(v)}>
                <SelectTrigger className="mt-1 h-8 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {PATHOGENS.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      <span className="text-xs">{p.name}</span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="rounded-sm bg-muted/40 p-2 text-[11px] text-muted-foreground">
              {pathogen.description}
            </div>

            {!advancedMode ? (
              <div className="space-y-3">
                <SliderParam
                  label="Transmissibility (β)"
                  value={pathogen.beta}
                  min={0.05}
                  max={2}
                  step={0.01}
                  onChange={(v) => overridePathogenParam('beta', v)}
                  format={(v) => v.toFixed(2)}
                  hint="Higher = faster spread. R₀ = β / γ."
                />
                <SliderParam
                  label="Infectious period (days)"
                  value={pathogen.infectiousDays}
                  min={1}
                  max={21}
                  step={0.5}
                  onChange={(v) => overridePathogenParam('infectiousDays', v)}
                  format={(v) => v.toFixed(1)}
                  hint="How long an infectious person can transmit."
                />
                <SliderParam
                  label="Incubation (days)"
                  value={pathogen.incubationDays}
                  min={0.5}
                  max={14}
                  step={0.5}
                  onChange={(v) => overridePathogenParam('incubationDays', v)}
                  format={(v) => v.toFixed(1)}
                  hint="Latent period before becoming infectious."
                />
                <SliderParam
                  label="Hospitalization rate"
                  value={pathogen.hospitalizationRate}
                  min={0}
                  max={0.6}
                  step={0.01}
                  onChange={(v) => overridePathogenParam('hospitalizationRate', v)}
                  format={(v) => `${(v * 100).toFixed(0)}%`}
                  hint="Fraction of symptomatic cases needing hospital care."
                />
                <SliderParam
                  label="Case fatality (hospitalized)"
                  value={pathogen.mortalityRate}
                  min={0}
                  max={0.8}
                  step={0.01}
                  onChange={(v) => overridePathogenParam('mortalityRate', v)}
                  format={(v) => `${(v * 100).toFixed(0)}%`}
                  hint="Fraction of hospitalized cases that die."
                />
                <SliderParam
                  label="Mutation rate"
                  value={pathogen.mutationRate * 1000}
                  min={0}
                  max={20}
                  step={1}
                  onChange={(v) => overridePathogenParam('mutationRate', v / 1000)}
                  format={(v) => v.toFixed(0)}
                  hint="Higher = more frequent variant emergence. 0 = stable pathogen."
                />
              </div>
            ) : (
              <div className="space-y-3">
                <AdvancedParamRow label="β (transmission rate)" value={pathogen.beta} min={0.01} max={3} step={0.01} fmt={(v) => v.toFixed(3)} onChange={(v) => overridePathogenParam('beta', v)} />
                <AdvancedParamRow label="γ (1/infectiousDays)" value={1 / pathogen.infectiousDays} min={0.02} max={1} step={0.01} fmt={(v) => v.toFixed(3)} onChange={(v) => overridePathogenParam('infectiousDays', 1 / v)} />
                <AdvancedParamRow label="σ (1/incubationDays)" value={1 / pathogen.incubationDays} min={0.05} max={2} step={0.01} fmt={(v) => v.toFixed(3)} onChange={(v) => overridePathogenParam('incubationDays', 1 / v)} />
                <AdvancedParamRow label="Asymptomatic fraction" value={pathogen.asymptomaticFraction} min={0} max={1} step={0.01} fmt={(v) => v.toFixed(2)} onChange={(v) => overridePathogenParam('asymptomaticFraction', v)} />
                <AdvancedParamRow label="Asymp. relative infectiousness" value={pathogen.asymptomaticRelativeInfectiousness} min={0} max={1} step={0.05} fmt={(v) => v.toFixed(2)} onChange={(v) => overridePathogenParam('asymptomaticRelativeInfectiousness', v)} />
                <AdvancedParamRow label="Hospitalization rate" value={pathogen.hospitalizationRate} min={0} max={1} step={0.01} fmt={(v) => v.toFixed(2)} onChange={(v) => overridePathogenParam('hospitalizationRate', v)} />
                <AdvancedParamRow label="Mortality (hospitalized)" value={pathogen.mortalityRate} min={0} max={1} step={0.01} fmt={(v) => v.toFixed(2)} onChange={(v) => overridePathogenParam('mortalityRate', v)} />
                <AdvancedParamRow label="Hospital LOS (days)" value={pathogen.hospitalDays} min={1} max={30} step={1} fmt={(v) => v.toFixed(0)} onChange={(v) => overridePathogenParam('hospitalDays', v)} />
                <AdvancedParamRow label="Immunity duration (days)" value={pathogen.immunityDays === Infinity ? 9999 : pathogen.immunityDays} min={30} max={9999} step={30} fmt={(v) => v >= 9999 ? '∞' : v.toFixed(0)} onChange={(v) => overridePathogenParam('immunityDays', v >= 9999 ? Infinity : v)} />
                <AdvancedParamRow label="Mutation rate (per day)" value={pathogen.mutationRate} min={0} max={0.02} step={0.001} fmt={(v) => v.toFixed(4)} onChange={(v) => overridePathogenParam('mutationRate', v)} />
                <AdvancedParamRow label="Mutation magnitude (β change)" value={pathogen.mutationMagnitude} min={0} max={0.5} step={0.05} fmt={(v) => `${(v * 100).toFixed(0)}%`} onChange={(v) => overridePathogenParam('mutationMagnitude', v)} />
                <AdvancedParamRow label="Immune escape per variant" value={pathogen.immuneEscape} min={0} max={1} step={0.05} fmt={(v) => `${(v * 100).toFixed(0)}%`} onChange={(v) => overridePathogenParam('immuneEscape', v)} />
                <div className="rounded-sm border border-border bg-muted/30 p-2 text-[11px] text-muted-foreground">
                  <span className="font-mono text-foreground">R₀ = β / γ = {(pathogen.beta / (1 / pathogen.infectiousDays)).toFixed(2)}</span>
                  <span className="mx-2 text-border">·</span>
                  <span className="font-mono text-foreground">inc = {pathogen.incubationDays.toFixed(1)}d</span>
                  <span className="mx-2 text-border">·</span>
                  <span className="font-mono text-foreground">inf = {pathogen.infectiousDays.toFixed(1)}d</span>
                </div>
              </div>
            )}
          </div>
        </Section>

        {/* Origin */}
        <Section open={openSections.origin} onToggle={() => toggle('origin')} icon={<MapPin className="h-3.5 w-3.5" />} label="Origin">
          <div className="space-y-3">
            <div>
              <Label className="text-[10px] uppercase tracking-wider text-muted-foreground">Patient Zero region</Label>
              <Select value={config.originRegionId} onValueChange={(v) => setOriginRegion(v)}>
                <SelectTrigger className="mt-1 h-8 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent className="max-h-72">
                  {REGIONS.map((r) => (
                    <SelectItem key={r.id} value={r.id}>
                      <span className="text-xs">{r.name}</span>
                      <span className="ml-2 text-[10px] text-muted-foreground">pop {(r.population / 1e6).toFixed(1)}M</span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <SliderParam
              label="Initial infected"
              value={config.initialInfected}
              min={1}
              max={100}
              step={1}
              onChange={(v) => setInitialInfected(v)}
              format={(v) => v.toFixed(0)}
              hint="Number of cases introduced at day 0."
            />
            <SliderParam
              label="Simulation horizon (days)"
              value={config.maxDays}
              min={30}
              max={730}
              step={10}
              onChange={(v) => setMaxDays(v)}
              format={(v) => v.toFixed(0)}
              hint="Maximum days before auto-pause."
            />
            <SliderParam
              label="Seasonal forcing amplitude"
              value={(config.seasonalAmplitude ?? 0) * 100}
              min={0}
              max={60}
              step={5}
              onChange={(v) => useEpiLab.setState((s) => ({ config: { ...s.config, seasonalAmplitude: v / 100 } }))}
              format={(v) => `${v.toFixed(0)}%`}
              hint="β swings ±this% over a 365-day cycle. 0 = no seasonality. 40% = strong winter/summer pattern."
            />
            <SliderParam
              label="Seasonal phase (peak day)"
              value={config.seasonalPhase ?? 0}
              min={0}
              max={365}
              step={15}
              onChange={(v) => useEpiLab.setState((s) => ({ config: { ...s.config, seasonalPhase: v } }))}
              format={(v) => `d${v.toFixed(0)}`}
              hint="Day of peak β. 0 = peak at start. ~180 = peak mid-year."
            />
            <div className="flex items-center justify-between">
              <Label htmlFor="travel-toggle" className="text-xs">International travel</Label>
              <Switch id="travel-toggle" checked={config.enableTravel} onCheckedChange={setEnableTravel} />
            </div>
            <div className="flex items-center justify-between">
              <Label htmlFor="stoch-toggle" className="text-xs">Stochastic jitter</Label>
              <Switch id="stoch-toggle" checked={config.stochastic} onCheckedChange={setStochastic} />
            </div>
            <div className="flex items-center justify-between">
              <Label htmlFor="age-toggle" className="text-xs">Age-structured severity</Label>
              <Switch
                id="age-toggle"
                checked={config.ageStructured ?? false}
                onCheckedChange={(v) => useEpiLab.setState((s) => ({ config: { ...s.config, ageStructured: v } }))}
              />
            </div>
            <div className="text-[10px] text-muted-foreground">
              When enabled, elderly populations have higher hospitalization/mortality rates, children have more contacts but less severe outcomes. Derived from each region's median age.
            </div>
          </div>
        </Section>

        {/* Advanced numerical */}
        {advancedMode && (
          <Section open={openSections.advanced} onToggle={() => toggle('advanced')} icon={<Microscope className="h-3.5 w-3.5" />} label="Numerical">
            <div className="space-y-3">
              <div>
                <Label className="text-[10px] uppercase tracking-wider text-muted-foreground">Compartmental model</Label>
                <Select value={config.model} onValueChange={(v: any) => setModel(v)}>
                  <SelectTrigger className="mt-1 h-8 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="SIR">SIR — no incubation</SelectItem>
                    <SelectItem value="SEIR">SEIR — with Exposed</SelectItem>
                    <SelectItem value="SEIRD">SEIRD — with Deaths</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <SliderParam
                label="RK4 substeps per day"
                value={config.substepsPerDay}
                min={1}
                max={16}
                step={1}
                onChange={(v) => setSubstepsPerDay(v)}
                format={(v) => v.toFixed(0)}
                hint="Higher = more accurate, slower."
              />
              <div className="flex items-center justify-between">
                <Label htmlFor="seed" className="text-xs">Random seed</Label>
                <input
                  id="seed"
                  type="number"
                  value={config.seed}
                  onChange={(e) => setSeed(parseInt(e.target.value) || 0)}
                  className="h-7 w-24 rounded-sm border border-border bg-background px-2 font-mono text-xs"
                />
              </div>
              <div className="rounded-sm border border-border bg-muted/30 p-2 text-[10px] text-muted-foreground">
                <div className="font-mono text-foreground">Solver: RK4</div>
                <div className="font-mono text-foreground">Mode: {config.mode}</div>
                <div className="font-mono text-foreground">Seed: {config.seed}</div>
              </div>
            </div>
          </Section>
        )}
      </div>
    </div>
  )
}

function Section({ open, onToggle, icon, label, children, defaultOpen }: {
  open: boolean
  onToggle: () => void
  icon: React.ReactNode
  label: string
  children: React.ReactNode
  defaultOpen?: boolean
}) {
  // use open prop directly (controlled)
  return (
    <div className="border-b border-border">
      <button
        onClick={onToggle}
        className="flex w-full items-center justify-between px-3 py-2 text-left hover:bg-accent/50"
      >
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground">{icon}</span>
          <span className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground">{label}</span>
        </div>
        {open ? <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" /> : <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />}
      </button>
      {open && <div className="px-3 pb-3 pt-1">{children}</div>}
    </div>
  )
}

function SliderParam({ label, value, min, max, step, onChange, format, hint }: {
  label: string
  value: number
  min: number
  max: number
  step: number
  onChange: (v: number) => void
  format: (v: number) => string
  hint?: string
}) {
  return (
    <div>
      <div className="flex items-center justify-between">
        <Label className="text-[11px] text-foreground">{label}</Label>
        <span className="font-mono text-[11px] text-foreground">{format(value)}</span>
      </div>
      <Slider
        value={[value]}
        min={min}
        max={max}
        step={step}
        onValueChange={(v) => onChange(v[0])}
        className="mt-1"
      />
      {hint && <div className="mt-1 text-[10px] text-muted-foreground">{hint}</div>}
    </div>
  )
}

function AdvancedParamRow({ label, value, min, max, step, fmt, onChange }: {
  label: string
  value: number
  min: number
  max: number
  step: number
  fmt: (v: number) => string
  onChange: (v: number) => void
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <Label className="text-[11px] text-foreground">{label}</Label>
      <div className="flex items-center gap-2">
        <input
          type="number"
          value={value}
          min={min}
          max={max}
          step={step}
          onChange={(e) => onChange(parseFloat(e.target.value) || 0)}
          className="h-7 w-20 rounded-sm border border-border bg-background px-2 font-mono text-[11px]"
        />
        <span className="font-mono text-[10px] text-muted-foreground w-10">{fmt(value)}</span>
      </div>
    </div>
  )
}

// (end of file)
