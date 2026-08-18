// EpiLab — Intervention preset bundles.
// Pre-configured sets of interventions that represent common public-health strategies.

import type { Intervention, InterventionType } from './types'
import { createIntervention } from './interventions'

export interface InterventionBundle {
  id: string
  name: string
  description: string
  icon: string  // emoji or short text for display
  color: string  // tailwind color class
  interventions: () => Intervention[]
}

export const INTERVENTION_BUNDLES: InterventionBundle[] = [
  {
    id: 'flatten-the-curve',
    name: 'Flatten the Curve',
    description: 'Moderate distancing + masking + case isolation. Delays and reduces the peak to protect healthcare capacity.',
    icon: '📉',
    color: 'text-sky-300',
    interventions: () => [
      createIntervention('gathering_restriction'),
      createIntervention('masking'),
      createIntervention('isolation'),
    ],
  },
  {
    id: 'test-trace-isolate',
    name: 'Test-Trace-Isolate',
    description: 'Aggressive testing, contact tracing, and isolation. Targets silent transmission chains.',
    icon: '🔍',
    color: 'text-emerald-300',
    interventions: () => [
      createIntervention('testing'),
      createIntervention('contact_tracing'),
      createIntervention('isolation'),
      createIntervention('quarantine'),
    ],
  },
  {
    id: 'vaccination-campaign',
    name: 'Vaccination Campaign',
    description: 'Mass vaccination + booster for high-risk groups. Directly reduces susceptibility.',
    icon: '💉',
    color: 'text-sky-400',
    interventions: () => [
      createIntervention('vaccination'),
      createIntervention('targeted_vaccination'),
      createIntervention('booster_vaccination'),
    ],
  },
  {
    id: 'hard-lockdown',
    name: 'Hard Lockdown',
    description: 'School + workplace closures + gathering bans + travel restrictions. Maximum social disruption, maximum transmission reduction.',
    icon: '🔒',
    color: 'text-red-300',
    interventions: () => [
      createIntervention('school_closure'),
      createIntervention('workplace_restriction'),
      createIntervention('gathering_restriction'),
      createIntervention('travel_restriction'),
      createIntervention('masking'),
    ],
  },
  {
    id: 'border-shield',
    name: 'Border Shield',
    description: 'Travel restrictions + border screening + targeted vaccination. Prevents import-driven seeding.',
    icon: '🛡️',
    color: 'text-amber-300',
    interventions: () => [
      createIntervention('travel_restriction'),
      createIntervention('border_screening'),
      createIntervention('targeted_vaccination'),
    ],
  },
  {
    id: 'healthcare-surge',
    name: 'Healthcare Surge',
    description: 'Capacity expansion + antiviral treatment + prophylaxis for healthcare workers. Protects the healthcare system.',
    icon: '🏥',
    color: 'text-emerald-400',
    interventions: () => [
      createIntervention('healthcare_expansion'),
      createIntervention('antiviral_treatment'),
      createIntervention('prophylaxis'),
    ],
  },
]

export function bundleById(id: string): InterventionBundle | undefined {
  return INTERVENTION_BUNDLES.find((b) => b.id === id)
}
