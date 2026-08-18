'use client'

import { useEpiLab, REGIONS_BY_ID } from '@/lib/sim/store'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Beaker, Sigma, Activity, Hash, AlertTriangle, FileText, Code } from 'lucide-react'
import { SimulationEngine } from '@/lib/sim/engine'
import { cn } from '@/lib/utils'

export function ScientificPanel() {
  const snapshot = useEpiLab((s) => s.snapshot)
  const selectedId = useEpiLab((s) => s.selectedRegionId)
  if (!snapshot) {
    return <Placeholder text="Start a simulation to inspect the underlying science." />
  }
  const cfg = snapshot.config
  const p = cfg.pathogen
  const g = snapshot.global
  const selectedRegion = selectedId ? REGIONS_BY_ID[selectedId] : null
  const regionMetrics = selectedId ? snapshot.metrics[selectedId] : null

  const betaEff = (regionMetrics?.R0 ?? g.R0Global) * (1 / p.infectiousDays)
  const gamma = 1 / p.infectiousDays
  const sigma = 1 / p.incubationDays
  const R0 = p.beta / gamma

  return (
    <div className="flex h-full flex-col bg-card">
      <div className="flex items-center justify-between border-b border-border px-3 py-2">
        <div className="flex items-center gap-2">
          <Beaker className="h-4 w-4 text-amber-300" />
          <span className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">Scientific View</span>
        </div>
        <span className="rounded-sm border border-amber-500/30 bg-amber-950/40 px-1.5 py-0.5 text-[9px] uppercase tracking-wider text-amber-200/80">
          Educational simulation
        </span>
      </div>
      <ScrollArea className="flex-1">
        <div className="space-y-3 p-3 text-[11px]">
          {/* Model */}
          <Section icon={<Activity className="h-3.5 w-3.5" />} title="Compartmental model">
            <div className="font-mono text-foreground">
              {cfg.model === 'SIR' && 'S → I → R'}
              {cfg.model === 'SEIR' && 'S → E → I → R'}
              {cfg.model === 'SEIRD' && 'S → E → I → R / D'}
            </div>
            <p className="mt-1.5 text-muted-foreground">
              {cfg.model === 'SIR' && 'Susceptible → Infectious → Recovered. No incubation, no hospitalization tracking.'}
              {cfg.model === 'SEIR' && 'Adds an Exposed (infected but not yet infectious) compartment to model incubation. The full SEIRD-like flow with H/D is integrated.'}
              {cfg.model === 'SEIRD' && 'Full SEIR + Deaths as a separate compartment.'}
            </p>
            <div className="mt-2 rounded-sm bg-muted/40 p-2 font-mono text-[10px] text-foreground">
              <div>dS/dt = -β_eff·I_eff/N · S - ν·S + ω·R</div>
              <div>dE/dt = β_eff·I_eff/N · S − σ·E</div>
              <div>dI_symp/dt = σ·E·(1−a) − γ·I_symp</div>
              <div>dI_asymp/dt = σ·E·a − γ·I_asymp</div>
              <div>dH/dt = γ·I_symp·h − δ·H</div>
              <div>dR/dt = γ·I_symp·(1−h) + γ·I_asymp + δ·H·(1−μ·Ω) − ω·R</div>
              <div>dD/dt = δ·H·μ·Ω</div>
              <div>dV/dt = ν·S (vaccination)</div>
              <div className="mt-1 border-t border-border/50 pt-1 text-[9px] text-muted-foreground">
                β_eff = β · (1−β_red) · (1−contact_red) · Φ(t) · Α(age)<br />
                Φ(t) = 1 + A·cos(2π·(t−φ)/365) (seasonal forcing; A=0 disables)<br />
                Α(age) = age-structured contact multiplier (children 1.3×, adults 1.0×, elderly 0.6×)<br />
                Ω = 1 + max(0, H/C−1)·2 (healthcare-overwhelm mortality multiplier)<br />
                ω = 1/immunityDays (waning immunity; 0 if lifelong)
              </div>
            </div>
          </Section>

          {/* Parameters */}
          <Section icon={<Sigma className="h-3.5 w-3.5" />} title="Parameters">
            <ParamRow k="β (transmission)" v={p.beta.toFixed(3)} />
            <ParamRow k="γ (1/infectiousDays)" v={gamma.toFixed(4)} hint={`1 / ${p.infectiousDays}d`} />
            <ParamRow k="σ (1/incubationDays)" v={sigma.toFixed(4)} hint={`1 / ${p.incubationDays}d`} />
            <ParamRow k="R₀ = β/γ" v={R0.toFixed(2)} hint="basic reproduction number" />
            <ParamRow k="a (asymp. fraction)" v={p.asymptomaticFraction.toFixed(2)} />
            <ParamRow k="rel. asymp. infectiousness" v={p.asymptomaticRelativeInfectiousness.toFixed(2)} />
            <ParamRow k="h (hospitalization rate)" v={p.hospitalizationRate.toFixed(2)} />
            <ParamRow k="μ (CFR hospitalized)" v={p.mortalityRate.toFixed(2)} />
            <ParamRow k="δ (1/hospitalDays)" v={(1 / p.hospitalDays).toFixed(3)} hint={`1 / ${p.hospitalDays}d`} />
            <ParamRow k="ω (waning rate)" v={Number.isFinite(p.immunityDays) ? (1 / p.immunityDays).toFixed(5) : '0 (lifelong)'} hint={p.immunityDays === Infinity ? '∞ immunity' : `${p.immunityDays}d`} />
            <ParamRow k="Immunity duration" v={p.immunityDays === Infinity ? '∞ (lifelong)' : `${p.immunityDays}d`} />
            <ParamRow k="A (seasonal amplitude)" v={(cfg.seasonalAmplitude ?? 0).toFixed(2)} hint={cfg.seasonalAmplitude ? `±${Math.round(cfg.seasonalAmplitude * 100)}% β swing` : 'no seasonality'} />
            <ParamRow k="φ (seasonal phase)" v={`d${cfg.seasonalPhase ?? 0}`} hint="day of peak β" />
            <ParamRow k="μ_mut (mutation rate)" v={p.mutationRate.toFixed(4)} hint={`${(p.mutationRate * 365).toFixed(1)} variants/year expected`} />
            <ParamRow k="Δβ (mutation magnitude)" v={`${(p.mutationMagnitude * 100).toFixed(0)}%`} hint="β change per variant" />
            <ParamRow k="ε (immune escape)" v={`${(p.immuneEscape * 100).toFixed(0)}%`} hint="immunity lost per variant" />
            <ParamRow k="Age-structured" v={cfg.ageStructured ? 'enabled' : 'disabled'} hint={cfg.ageStructured ? 'hosp/mort scaled by age distribution' : 'uniform severity across ages'} />
            {selectedRegion && regionMetrics && (
              <>
                <div className="my-2 border-t border-border" />
                <div className="mb-1 text-[10px] uppercase tracking-wider text-muted-foreground">
                  Effective in {selectedRegion.name}
                  {cfg.ageStructured && <span className="ml-1 text-foreground">(median age {selectedRegion.medianAge})</span>}
                </div>
                <ParamRow k="β_eff (after interventions)" v={betaEff.toFixed(3)} />
                <ParamRow k="R₀ effective" v={regionMetrics.R0.toFixed(2)} />
                <ParamRow k="R_t = R₀ · S/N" v={regionMetrics.Rt.toFixed(2)} hint={`${(regionMetrics.susceptible / regionMetrics.population * 100).toFixed(0)}% susceptible`} />
                <ParamRow k="Ω (overwhelm mult.)" v={regionMetrics.hospitalUtilization > 1 ? (1 + (regionMetrics.hospitalUtilization - 1) * 2).toFixed(2) : '1.00'} hint={regionMetrics.hospitalUtilization > 1 ? `H/C = ${regionMetrics.hospitalUtilization.toFixed(2)} → mortality amplified` : 'within capacity'} />
              </>
            )}
          </Section>

          {/* Numerical method */}
          <Section icon={<Code className="h-3.5 w-3.5" />} title="Numerical method">
            <ParamRow k="Solver" v="RK4 (Runge–Kutta 4th order)" />
            <ParamRow k="Substeps / day" v={cfg.substepsPerDay.toFixed(0)} />
            <ParamRow k="Effective dt" v={`${(1 / cfg.substepsPerDay).toFixed(3)} day`} />
            <ParamRow k="Simulation mode" v={cfg.mode} />
            <ParamRow k="Software version" v={SimulationEngine.SOFTWARE_VERSION} />
            <p className="mt-1.5 text-muted-foreground">
              RK4 evaluates the derivative four times per step and weights them as (k₁ + 2k₂ + 2k₃ + k₄)/6, giving O(dt⁴) local truncation error. Auxiliary flows (incidence, hospitalizations, deaths) are integrated with the same weighting so daily counters remain consistent with state.
            </p>
          </Section>

          {/* Random seed + reproducibility */}
          <Section icon={<Hash className="h-3.5 w-3.5" />} title="Reproducibility">
            <ParamRow k="Random seed" v={String(cfg.seed)} />
            <ParamRow k="RNG" v="mulberry32 (deterministic PRNG)" />
            <ParamRow k="Stochastic jitter" v={cfg.stochastic ? 'on' : 'off'} />
            <p className="mt-1.5 text-muted-foreground">
              Deterministic runs reproduce exactly given the same config (model, parameters, seed, interventions, scenario). Save the seed to reproduce this experiment.
            </p>
          </Section>

          {/* Assumptions */}
          <Section icon={<FileText className="h-3.5 w-3.5" />} title="Assumptions">
            <ul className="ml-4 list-disc space-y-1 text-muted-foreground">
              <li><b className="text-foreground">Homogeneous mixing</b> within each region: every susceptible has equal probability of contacting any infectious individual.</li>
              <li><b className="text-foreground">Synthetic population</b>: country-level compartments represent aggregate counts, not individual agents. Demographics are stylized.</li>
              <li><b className="text-foreground">Mass-action incidence</b>: force of infection is β·I_eff/N · S.</li>
              <li><b className="text-foreground">Simplified mobility</b>: a fixed graph of ~60 directed travel edges with daily fractional flow capped at 0.5% of population.</li>
              <li><b className="text-foreground">Hospital model</b>: beds = baseline beds/1000 × population × capacity multiplier. Mortality increases when utilization exceeds 1.0 (not yet implemented — kept simple).</li>
              <li><b className="text-foreground">No waning immunity</b> within a single simulation run (R stays immune for the configured immunityDays; in practice the run is shorter than that horizon).</li>
              <li><b className="text-foreground">Interventions act on β, contacts, mobility, isolation, vaccination, capacity, or detection</b> with linear ramp-up over implementation delay.</li>
            </ul>
          </Section>

          {/* Limitations */}
          <Section icon={<AlertTriangle className="h-3.5 w-3.5" />} title="Limitations — what this model does NOT do">
            <ul className="ml-4 list-disc space-y-1 text-muted-foreground">
              <li>It does <b className="text-foreground">not</b> forecast real-world pandemics. Parameters are educational baselines, not fitted to real data.</li>
              <li>No age-structured contact networks, households, schools, or workplaces — only region-level homogeneous mixing.</li>
              <li>No seasonality, no pathogen evolution/mutation, no multi-strain dynamics.</li>
              <li>No sub-national geography below the country level (region granularity = country).</li>
              <li>No supply chains, behaviour change beyond interventions, or economic feedback.</li>
              <li>Healthcare capacity overwhelm does not yet raise mortality (linear in current engine).</li>
              <li>Travel assumes pre-pandemic baseline × mobility restriction; does not model reactive travel behaviour.</li>
            </ul>
          </Section>

          {/* Disclaimer */}
          <div className="rounded-sm border border-amber-500/30 bg-amber-950/30 p-2 text-[10px] text-amber-200/80">
            <b className="text-amber-100">SIMULATED DATA.</b> All numbers in EpiLab are produced by this computational model from the parameters above. They do not represent real-world epidemiology or forecasts. See the Limitations section before interpreting any output.
          </div>
        </div>
      </ScrollArea>
    </div>
  )
}

function Placeholder({ text }: { text: string }) {
  return (
    <div className="flex h-full flex-col items-center justify-center bg-card p-4 text-center text-xs text-muted-foreground">
      <Beaker className="mb-2 h-5 w-5" />
      {text}
    </div>
  )
}

function Section({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-sm border border-border bg-background p-2">
      <div className="mb-1.5 flex items-center gap-1.5">
        <span className="text-amber-300">{icon}</span>
        <span className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">{title}</span>
      </div>
      {children}
    </div>
  )
}

function ParamRow({ k, v, hint }: { k: string; v: string; hint?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-2 py-0.5">
      <span className="text-muted-foreground">{k}</span>
      <span className="text-right">
        <span className="font-mono text-foreground">{v}</span>
        {hint && <span className="ml-2 text-[10px] text-muted-foreground">{hint}</span>}
      </span>
    </div>
  )
}
