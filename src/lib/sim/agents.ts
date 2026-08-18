// EpiLab — Agent-based city-level simulation.
// When the user zooms into a region, we generate a synthetic population of
// individual agents with households, workplaces/schools, and contact networks.
// This is a lightweight ABM that runs alongside the compartmental model to
// show transmission chains at the individual level.

import { Rng } from './rng'
import type { Region } from './types'

export type AgentState = 'S' | 'E' | 'I_symp' | 'I_asymp' | 'R' | 'H' | 'D' | 'V'

export interface Agent {
  id: number
  age: number
  householdId: number
  workplaceId: number | null  // null = child/elderly not in workforce
  schoolId: number | null
  state: AgentState
  dayInfected: number | null
  daysInfectious: number     // countdown
  vaccinator: boolean
  contacts: number[]         // IDs of other agents this one can infect
}

export interface TransmissionEvent {
  fromId: number
  toId: number
  day: number
  location: 'household' | 'workplace' | 'school' | 'community'
}

export interface AgentSimulationResult {
  agents: Agent[]
  transmissions: TransmissionEvent[]
  day: number
  totalInfected: number
  totalRecovered: number
  totalDeaths: number
}

const AGENT_NAMES = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'] // household labels

/**
 * Generate a synthetic population of N agents for a region.
 * Builds households, workplaces, and schools with realistic age distribution.
 */
export function generateAgents(region: Region, n: number, rng: Rng): Agent[] {
  const agents: Agent[] = []
  const householdSize = 3 // average
  const numHouseholds = Math.ceil(n / householdSize)
  const numWorkplaces = Math.ceil(n * 0.5 / 10) // ~50% in workforce, ~10 per workplace
  const numSchools = Math.ceil(n * 0.2 / 30)   // ~20% in school, ~30 per school

  for (let i = 0; i < n; i++) {
    const householdId = Math.floor(i / householdSize)
    // Age distribution: 25% <18, 55% 18-65, 20% 65+
    const ageRoll = rng.next()
    let age: number
    let workplaceId: number | null = null
    let schoolId: number | null = null
    if (ageRoll < 0.25) {
      age = Math.floor(rng.next() * 18)
      schoolId = Math.floor(rng.next() * numSchools)
    } else if (ageRoll < 0.80) {
      age = 18 + Math.floor(rng.next() * 47)
      workplaceId = Math.floor(rng.next() * numWorkplaces)
    } else {
      age = 65 + Math.floor(rng.next() * 30)
    }
    agents.push({
      id: i,
      age,
      householdId,
      workplaceId,
      schoolId,
      state: 'S',
      dayInfected: null,
      daysInfectious: 0,
      vaccinator: rng.next() < region.baselineVaccination,
    })
  }
  // Vaccinated agents start in V state
  for (const a of agents) {
    if (a.vaccinator) a.state = 'V'
  }
  // Build contact network: household members + workplace/school mates + random community contacts
  for (const a of agents) {
    a.contacts = []
    // Household contacts
    for (const other of agents) {
      if (other.id !== a.id && other.householdId === a.householdId) a.contacts.push(other.id)
    }
    // Workplace contacts (subset)
    if (a.workplaceId !== null) {
      const coworkers = agents.filter((o) => o.workplaceId === a.workplaceId && o.id !== a.id).slice(0, 5)
      a.contacts.push(...coworkers.map((c) => c.id))
    }
    // School contacts
    if (a.schoolId !== null) {
      const classmates = agents.filter((o) => o.schoolId === a.schoolId && o.id !== a.id).slice(0, 8)
      a.contacts.push(...classmates.map((c) => c.id))
    }
    // Random community contacts
    const communityN = 3 + Math.floor(rng.next() * 5)
    for (let k = 0; k < communityN; k++) {
      const r = Math.floor(rng.next() * n)
      if (r !== a.id && !a.contacts.includes(r)) a.contacts.push(r)
    }
  }
  return agents
}

/**
 * Seed an initial infection in the agent population.
 */
export function seedInfection(agents: Agent[], n: number, rng: Rng): void {
  const susceptible = agents.filter((a) => a.state === 'S')
  for (let i = 0; i < n && i < susceptible.length; i++) {
    const idx = rng.nextInt(0, susceptible.length - 1)
    const a = susceptible[idx]
    a.state = 'E'
    a.dayInfected = 0
    a.daysInfectious = 0
  }
}

/**
 * Step the agent-based simulation one day forward.
 * Simple stochastic transmission model:
 *  - E → I_symp or I_asymp after incubation
 *  - I → R/H after infectious period
 *  - H → R or D after hospital stay
 */
export function stepAgents(
  agents: Agent[],
  day: number,
  rng: Rng,
  params: {
    beta: number              // per-contact transmission probability
    incubationDays: number
    infectiousDays: number
    asympFrac: number
    hospRate: number
    mortRate: number
    hospitalDays: number
  },
  transmissions: TransmissionEvent[] = [],
): { transmissions: TransmissionEvent[]; newInfections: number } {
  let newInfections = 0
  const newStates = new Map<number, AgentState>()

  // Transition states
  for (const a of agents) {
    if (newStates.has(a.id)) continue
    if (a.state === 'E') {
      if (day - (a.dayInfected ?? 0) >= params.incubationDays) {
        const isAsymp = rng.next() < params.asympFrac
        newStates.set(a.id, isAsymp ? 'I_asymp' : 'I_symp')
        a.daysInfectious = params.infectiousDays
      }
    } else if (a.state === 'I_symp' || a.state === 'I_asymp') {
      a.daysInfectious--
      if (a.daysInfectious <= 0) {
        if (a.state === 'I_symp' && rng.next() < params.hospRate) {
          newStates.set(a.id, 'H')
          a.daysInfectious = params.hospitalDays
        } else {
          newStates.set(a.id, 'R')
        }
      }
    } else if (a.state === 'H') {
      a.daysInfectious--
      if (a.daysInfectious <= 0) {
        newStates.set(a.id, rng.next() < params.mortRate ? 'D' : 'R')
      }
    }
  }
  for (const [id, state] of newStates) {
    agents[id].state = state
  }

  // Transmission
  for (const a of agents) {
    if (a.state !== 'I_symp' && a.state !== 'I_asymp') continue
    const transmissibility = a.state === 'I_asymp' ? params.beta * 0.6 : params.beta
    for (const contactId of a.contacts) {
      const target = agents[contactId]
      if (target.state !== 'S') continue
      if (rng.next() < transmissibility) {
        target.state = 'E'
        target.dayInfected = day
        target.daysInfectious = 0
        newInfections++
        // Determine location
        let location: TransmissionEvent['location'] = 'community'
        if (target.householdId === a.householdId) location = 'household'
        else if (a.workplaceId !== null && target.workplaceId === a.workplaceId) location = 'workplace'
        else if (a.schoolId !== null && target.schoolId === a.schoolId) location = 'school'
        transmissions.push({ fromId: a.id, toId: target.id, day, location })
      }
    }
  }

  return { transmissions, newInfections }
}

/**
 * Build a transmission chain for a specific agent (who infected whom).
 */
export function buildTransmissionChain(agentId: number, transmissions: TransmissionEvent[]): TransmissionEvent[] {
  // Find all transmissions where this agent is the source
  const outgoing = transmissions.filter((t) => t.fromId === agentId)
  // Find the transmission that infected this agent
  const incoming = transmissions.find((t) => t.toId === agentId)
  const chain: TransmissionEvent[] = []
  if (incoming) chain.push(incoming)
  chain.push(...outgoing)
  return chain
}

/**
 * Run a full agent-based simulation for N days.
 */
export function runAgentSimulation(
  region: Region,
  numAgents: number,
  initialInfected: number,
  days: number,
  seed: number,
  params: {
    beta: number
    incubationDays: number
    infectiousDays: number
    asympFrac: number
    hospRate: number
    mortRate: number
    hospitalDays: number
  },
): AgentSimulationResult {
  const rng = new Rng(seed)
  const agents = generateAgents(region, numAgents, rng)
  seedInfection(agents, initialInfected, rng)
  const transmissions: TransmissionEvent[] = []

  for (let d = 1; d <= days; d++) {
    stepAgents(agents, d, rng, params, transmissions)
  }

  return {
    agents,
    transmissions,
    day: days,
    totalInfected: agents.filter((a) => a.dayInfected !== null).length,
    totalRecovered: agents.filter((a) => a.state === 'R').length,
    totalDeaths: agents.filter((a) => a.state === 'D').length,
  }
}
