# EpiLab — Scientific Global Epidemiology Sandbox

Project worklog. Append new sections below, separated by `---`.

---
Task ID: 0
Agent: main
Task: Project bootstrap and architecture planning for EpiLab.

Work Log:
- Inspected existing Next.js 16 + TypeScript + Tailwind 4 + shadcn/ui scaffold. Default page is the placeholder logo. Prisma configured with SQLite at `db/custom.db`.
- Installed geo packages: `d3-geo`, `topojson-client`, `world-atlas`, plus TypeScript types. Copied `countries-110m.json` (108KB) to `public/world-110m.json` for client-side fetch.
- Designed architecture: simulation engine as pure TypeScript in `src/lib/sim/` (framework-agnostic, can run in Web Worker later); world map as SVG rendered with d3-geo projection; main page is a "scientific command center" layout with map dominating and resizable side panels.
- Vertical slice to build first: WORLD → OUTBREAK → SEIR SIMULATION → REGION SPREAD → TRAVEL → TIME → INTERVENTION → CONSEQUENCES → SCIENTIFIC INSPECTION → EXPERIMENT AGAIN.

Stage Summary:
- Geo data ready at `/public/world-110m.json`.
- Next: build simulation engine (types, RNG, SEIR/RK4, regions, mobility, interventions, metrics, events, scenarios, pathogens, WHY), then world map renderer, then integrated UI, then experiments persistence.

---
Task ID: 1
Agent: main
Task: Build EpiLab vertical slice — full WORLD → OUTBREAK → INTERVENTION → SCIENCE loop.

Work Log:
- Built simulation engine in `src/lib/sim/`: types, seeded RNG (mulberry32), multi-region SEIR with RK4 integration, 60 countries with real population/healthcare/geography data, ~90 directed travel edges, 13 intervention presets with real β/contacts/mobility/isolation/vaccination levers, 5 pathogen presets (flu/COVID/measles/SARS/Ebola-like), 6 scenarios (Patient Zero, The School, City Outbreak, Global Spread, Public Health Director, Open Sandbox), event detection (first infection, local transmission, outbreak detection, imported case, healthcare strain/overwhelm, Rt crossing 1 up/down, containment, extinction), metrics engine (R0, Rt, prevalence, incidence/100k, attack rate, mortality, hospital utilization), WHY? analysis engine that explains outbreak dynamics from actual sim variables, experiment persistence.
- Fixed two engine bugs found via runtime testing: (1) `add()` helper missing default `scale=1` argument → NaN propagation; (2) daily incidence was being inferred from S-drops which conflated with travel — refactored to accumulate the actual infection/hospitalization/death flows during RK4 substeps with the same weighting.
- Built world map renderer in `src/components/epilab/map/WorldMap.tsx`: SVG with d3-geo Natural Earth projection, 177 country paths loaded from world-110m topojson, pan/zoom (pointer + wheel), country coloring by prevalence (log-scale heat: yellow→orange→red→dark red), travel routes drawn as curved arcs colored by traffic, outbreak hotspot pulsing markers, region centroids, legend, "Simulated data · Synthetic population" watermark.
- Built Zustand store driving the simulation loop via requestAnimationFrame with fractional-day accumulation so 1×/5×/25×/100× speeds all work smoothly.
- Built all UI panels: TopBar (live metrics + time controls + tab switcher), SetupPanel (scenario/pathogen/origin/advanced params with progressive disclosure), InterventionsPanel (13 interventions with coverage/compliance/delay sliders + deploy-now button), RegionInspector (per-region compartments + metrics + region profile), ScientificPanel (model equations, parameters β/γ/σ/R₀/Rt, RK4 numerical method, assumptions, limitations, SIMULATED DATA disclaimer), WhyPanel (analyzes actual sim state and explains drivers vs suppressors with contribution bars + recommendation), ExperimentsPanel (save/list/duplicate/run-again/compare via API), Timeline (incidence + Rt sparkline + event markers + recent events log).
- Persisted experiments via Prisma (`Experiment` model with config/interventions/summary JSON) + 3 API routes: `POST /api/experiments` (save), `GET /api/experiments` (list), `GET/DELETE /api/experiments/[id]`, `POST /api/experiments/[id]/duplicate`.
- Hit and fixed one critical React/D3 bug: d3-geo projection objects are functions, so `setProjection(proj)` was being interpreted by React's `useState` as a state-updater call (`proj(prev)`) → TypeError "Cannot read properties of null (reading '0')". Wrapped with `setProjection(() => proj)`.
- Verified end-to-end with agent-browser: start outbreak → R_t=2.02 (red) → exponential growth → 43M cases across 19 regions at day 365 → red/orange outbreak markers visible on map in multiple continents → Why? panel explains factors grounded in sim variables → Science panel shows dS/dt equations, β/γ/σ/R₀, RK4, assumptions, limitations → reset → add Mass Vaccination → deploy → R_t drops to 0.21 (green) → 56 total cases vs 43M baseline → containment event fired on day 200 → save experiment → API returns summary with peakInfections, interventionCost, etc.

Stage Summary:
- The first vertical slice is fully functional: WORLD → OUTBREAK → TRANSMISSION → TRAVEL → TIME → INTERVENTION → CONSEQUENCES → SCIENTIFIC EXPLANATION → EXPERIMENT AGAIN.
- All displayed metrics come from the actual SEIR/RK4 simulation — nothing is faked.
- Three-layer accessibility confirmed: teenager sees "43,043,315 cases", intermediate sees "R_t = 2.02", advanced student sees "β=0.5, γ=0.143, σ=0.2, R₀=3.5, SEIR, RK4, seed #42".
- Known minor issues to address in next phase: (1) React duplicate-key warnings from world-110m topojson (some countries share IDs); (2) no healthcare-overwhelm mortality amplification yet (mortality stays linear); (3) no agent-based depth (section 10 — deferred per spec); (4) no parameter-sweep/Monte-Carlo batch tools yet; (5) no Web Worker yet (sim runs in main thread, fine for 60 regions but should move off-thread for larger sims).
- Files: `src/lib/sim/{types,rng,regions,pathogens,interventions,scenarios,engine,why,store}.ts`, `src/components/epilab/{AppShell,ErrorBoundary}.tsx`, `src/components/epilab/panels/{TopBar,SetupPanel,InterventionsPanel,RegionInspector,ScientificPanel,WhyPanel,ExperimentsPanel,Timeline}.tsx`, `src/components/epilab/map/WorldMap.tsx`, `src/app/api/experiments/{route,[id]/route,[id]/duplicate/route}.ts`, `prisma/schema.prisma` (Experiment model), `public/world-110m.json`.

---
Task ID: 2
Agent: main
Task: Final verification, polish, and cron setup.

Work Log:
- Fixed React duplicate-key warnings in WorldMap by deduplicating topojson features that share ISO numeric IDs (e.g. parent country + offshore islands).
- End-to-end browser verification confirmed via agent-browser + VLM:
  - Fresh start → click "Start outbreak" → simulation advances smoothly at 1× (1 day/sec), R_t=2.02 displayed in red.
  - At 100× speed: outbreak grows to 43M cases across 19 regions by day 365, red/orange outbreak markers visible across multiple continents on the map, travel routes visible.
  - Why? panel: correctly identifies R_t as primary driver (+70), susceptibility (+20), contacts (+40), imports (+40), immunity as suppressor (-20), with grounded recommendations.
  - Science panel: full SEIR differential equations (dS/dt through dV/dt), β/γ/σ/R₀/Rt parameters with current values, RK4 documentation, assumptions (homogeneous mixing, synthetic population, simplified mobility), limitations (no real-world forecasting, no age structure, etc.), SIMULATED DATA disclaimer.
  - Interventions: added Mass Vaccination → deployed → R_t dropped from 2.02 to 0.21 (green), cases dropped from 43M to 56 — full CONSEQUENCES loop proven.
  - Containment event fired on day 200 (R_t < 0.9, active infections < 5% of peak).
  - Experiments API: saved experiment returned full summary (totalCases=56, peakInfections=3.66 on day 86, finalRt=0.21, interventionCost=3899).
- Set up recurring 15-minute webDevReview cron job (id 327169) to continue development autonomously: QA via agent-browser, fix bugs if any, or propose new features per the original spec sections not yet implemented (agent-based depth, parameter sweeps, Monte Carlo, healthcare-overwhelm mortality, Web Worker off-threading, etc.).
- Lint passes cleanly (`bun run lint` exit 0). Dev server stable on port 3000.

Stage Summary:
- EpiLab v0.1 is functionally complete for the first vertical slice.
- All displayed metrics come from the actual SEIR/RK4 simulation — nothing is faked.
- Three-layer accessibility verified: teenager (case counts) / intermediate (R_t) / advanced (β, γ, σ, R₀, RK4, seed) all inspect the same underlying simulation.
- Recommended next-phase work (for the cron job to pick up): agent-based city-level depth (spec §10), parameter sweeps / Monte Carlo batch runs (spec §18), healthcare-overwhelm mortality amplification, waning immunity over long horizons, Web Worker off-threading of the engine, more scenarios (e.g. multi-wave, vaccination+booster), a global "leaderboard" of saved experiments with side-by-side charts, real-world dataset import for serious research use.
