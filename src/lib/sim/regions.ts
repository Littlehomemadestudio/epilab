// EpiLab — Synthetic world regions dataset.
// Real country-level population/healthcare/geography figures (rounded, ~2023 estimates).
// Region `id` matches ISO numeric codes used in world-atlas topojson for map join.

import type { Region, TravelEdge } from './types'

// 60 major countries spanning all continents — enough for a believable global sim.
export const REGIONS: Region[] = [
  // North America
  { id: '840', name: 'United States', iso2: 'US', population: 331_000_000, lat: 39.8, lng: -98.5, density: 36, contactRate: 12, bedsPer1000: 2.8, baselineVaccination: 0.55, medianAge: 38, urbanization: 0.83, continent: 'North America' },
  { id: '124', name: 'Canada', iso2: 'CA', population: 38_000_000, lat: 56.1, lng: -106.3, density: 4, contactRate: 9, bedsPer1000: 2.5, baselineVaccination: 0.65, medianAge: 41, urbanization: 0.81, continent: 'North America' },
  { id: '484', name: 'Mexico', iso2: 'MX', population: 128_000_000, lat: 23.6, lng: -102.5, density: 66, contactRate: 11, bedsPer1000: 1.4, baselineVaccination: 0.45, medianAge: 29, urbanization: 0.81, continent: 'North America' },
  { id: '320', name: 'Guatemala', iso2: 'GT', population: 17_000_000, lat: 15.7, lng: -90.2, density: 160, contactRate: 13, bedsPer1000: 0.6, baselineVaccination: 0.35, medianAge: 22, urbanization: 0.51, continent: 'North America' },
  { id: '192', name: 'Cuba', iso2: 'CU', population: 11_000_000, lat: 21.5, lng: -77.7, density: 100, contactRate: 11, bedsPer1000: 5.0, baselineVaccination: 0.60, medianAge: 42, urbanization: 0.77, continent: 'North America' },
  // South America
  { id: '076', name: 'Brazil', iso2: 'BR', population: 213_000_000, lat: -14.2, lng: -51.9, density: 25, contactRate: 12, bedsPer1000: 2.0, baselineVaccination: 0.50, medianAge: 33, urbanization: 0.87, continent: 'South America' },
  { id: '032', name: 'Argentina', iso2: 'AR', population: 45_000_000, lat: -38.4, lng: -63.6, density: 16, contactRate: 10, bedsPer1000: 5.0, baselineVaccination: 0.55, medianAge: 33, urbanization: 0.92, continent: 'South America' },
  { id: '604', name: 'Peru', iso2: 'PE', population: 33_000_000, lat: -9.2, lng: -75.0, density: 26, contactRate: 12, bedsPer1000: 1.5, baselineVaccination: 0.40, medianAge: 29, urbanization: 0.81, continent: 'South America' },
  { id: '152', name: 'Chile', iso2: 'CL', population: 19_000_000, lat: -35.6, lng: -71.0, density: 26, contactRate: 11, bedsPer1000: 2.2, baselineVaccination: 0.60, medianAge: 36, urbanization: 0.88, continent: 'South America' },
  { id: '170', name: 'Colombia', iso2: 'CO', population: 51_000_000, lat: 4.6, lng: -74.3, density: 46, contactRate: 12, bedsPer1000: 1.5, baselineVaccination: 0.45, medianAge: 31, urbanization: 0.81, continent: 'South America' },
  { id: '862', name: 'Venezuela', iso2: 'VE', population: 28_000_000, lat: 6.4, lng: -66.6, density: 32, contactRate: 12, bedsPer1000: 0.8, baselineVaccination: 0.30, medianAge: 29, urbanization: 0.88, continent: 'South America' },
  // Europe
  { id: '826', name: 'United Kingdom', iso2: 'GB', population: 67_000_000, lat: 55.3, lng: -3.4, density: 280, contactRate: 13, bedsPer1000: 2.5, baselineVaccination: 0.62, medianAge: 41, urbanization: 0.84, continent: 'Europe' },
  { id: '250', name: 'France', iso2: 'FR', population: 65_000_000, lat: 46.2, lng: 2.2, density: 119, contactRate: 12, bedsPer1000: 3.2, baselineVaccination: 0.60, medianAge: 42, urbanization: 0.81, continent: 'Europe' },
  { id: '276', name: 'Germany', iso2: 'DE', population: 84_000_000, lat: 51.2, lng: 10.5, density: 240, contactRate: 12, bedsPer1000: 4.9, baselineVaccination: 0.58, medianAge: 46, urbanization: 0.78, continent: 'Europe' },
  { id: '380', name: 'Italy', iso2: 'IT', population: 59_000_000, lat: 41.9, lng: 12.6, density: 200, contactRate: 12, bedsPer1000: 3.4, baselineVaccination: 0.55, medianAge: 47, urbanization: 0.71, continent: 'Europe' },
  { id: '724', name: 'Spain', iso2: 'ES', population: 47_000_000, lat: 40.5, lng: -3.7, density: 94, contactRate: 12, bedsPer1000: 3.0, baselineVaccination: 0.55, medianAge: 45, urbanization: 0.81, continent: 'Europe' },
  { id: '620', name: 'Portugal', iso2: 'PT', population: 10_000_000, lat: 39.4, lng: -8.2, density: 112, contactRate: 11, bedsPer1000: 3.4, baselineVaccination: 0.65, medianAge: 44, urbanization: 0.67, continent: 'Europe' },
  { id: '528', name: 'Netherlands', iso2: 'NL', population: 17_000_000, lat: 52.1, lng: 5.3, density: 510, contactRate: 13, bedsPer1000: 3.3, baselineVaccination: 0.60, medianAge: 43, urbanization: 0.93, continent: 'Europe' },
  { id: '752', name: 'Sweden', iso2: 'SE', population: 10_000_000, lat: 60.1, lng: 18.6, density: 25, contactRate: 11, bedsPer1000: 2.5, baselineVaccination: 0.60, medianAge: 41, urbanization: 0.88, continent: 'Europe' },
  { id: '578', name: 'Norway', iso2: 'NO', population: 5_500_000, lat: 60.5, lng: 8.5, density: 15, contactRate: 10, bedsPer1000: 3.5, baselineVaccination: 0.62, medianAge: 39, urbanization: 0.83, continent: 'Europe' },
  { id: '246', name: 'Finland', iso2: 'FI', population: 5_500_000, lat: 61.9, lng: 25.7, density: 18, contactRate: 10, bedsPer1000: 3.5, baselineVaccination: 0.60, medianAge: 43, urbanization: 0.86, continent: 'Europe' },
  { id: '616', name: 'Poland', iso2: 'PL', population: 38_000_000, lat: 51.9, lng: 19.1, density: 124, contactRate: 12, bedsPer1000: 3.2, baselineVaccination: 0.45, medianAge: 41, urbanization: 0.60, continent: 'Europe' },
  { id: '643', name: 'Russia', iso2: 'RU', population: 144_000_000, lat: 61.5, lng: 105.3, density: 9, contactRate: 11, bedsPer1000: 3.4, baselineVaccination: 0.42, medianAge: 40, urbanization: 0.75, continent: 'Europe' },
  { id: '792', name: 'Turkey', iso2: 'TR', population: 85_000_000, lat: 38.9, lng: 35.2, density: 110, contactRate: 12, bedsPer1000: 2.5, baselineVaccination: 0.45, medianAge: 32, urbanization: 0.76, continent: 'Europe' },
  { id: '300', name: 'Greece', iso2: 'GR', population: 10_000_000, lat: 39.1, lng: 21.8, density: 83, contactRate: 11, bedsPer1000: 3.3, baselineVaccination: 0.55, medianAge: 45, urbanization: 0.80, continent: 'Europe' },
  { id: '203', name: 'Czechia', iso2: 'CZ', population: 10_500_000, lat: 49.8, lng: 15.5, density: 139, contactRate: 12, bedsPer1000: 3.4, baselineVaccination: 0.50, medianAge: 43, urbanization: 0.74, continent: 'Europe' },
  { id: '348', name: 'Hungary', iso2: 'HU', population: 9_600_000, lat: 47.2, lng: 19.5, density: 107, contactRate: 11, bedsPer1000: 3.4, baselineVaccination: 0.50, medianAge: 44, urbanization: 0.72, continent: 'Europe' },
  { id: '642', name: 'Romania', iso2: 'RO', population: 19_000_000, lat: 45.9, lng: 24.9, density: 84, contactRate: 11, bedsPer1000: 2.5, baselineVaccination: 0.40, medianAge: 43, urbanization: 0.55, continent: 'Europe' },
  { id: '705', name: 'Slovenia', iso2: 'SI', population: 2_100_000, lat: 46.2, lng: 14.9, density: 103, contactRate: 11, bedsPer1000: 3.8, baselineVaccination: 0.55, medianAge: 44, urbanization: 0.55, continent: 'Europe' },
  // Middle East
  { id: '784', name: 'United Arab Emirates', iso2: 'AE', population: 9_900_000, lat: 23.4, lng: 53.8, density: 118, contactRate: 13, bedsPer1000: 1.4, baselineVaccination: 0.65, medianAge: 35, urbanization: 0.87, continent: 'Asia' },
  { id: '682', name: 'Saudi Arabia', iso2: 'SA', population: 35_000_000, lat: 23.9, lng: 45.1, density: 16, contactRate: 11, bedsPer1000: 2.2, baselineVaccination: 0.55, medianAge: 31, urbanization: 0.84, continent: 'Asia' },
  { id: '364', name: 'Iran', iso2: 'IR', population: 88_000_000, lat: 32.4, lng: 53.7, density: 54, contactRate: 12, bedsPer1000: 1.7, baselineVaccination: 0.35, medianAge: 32, urbanization: 0.76, continent: 'Asia' },
  { id: '400', name: 'Jordan', iso2: 'JO', population: 11_000_000, lat: 30.6, lng: 36.2, density: 122, contactRate: 12, bedsPer1000: 1.4, baselineVaccination: 0.45, medianAge: 24, urbanization: 0.91, continent: 'Asia' },
  { id: '422', name: 'Lebanon', iso2: 'LB', population: 6_800_000, lat: 33.9, lng: 35.9, density: 668, contactRate: 13, bedsPer1000: 2.0, baselineVaccination: 0.40, medianAge: 30, urbanization: 0.89, continent: 'Asia' },
  { id: '376', name: 'Israel', iso2: 'IL', population: 9_400_000, lat: 31.0, lng: 34.9, density: 430, contactRate: 13, bedsPer1000: 3.4, baselineVaccination: 0.70, medianAge: 30, urbanization: 0.93, continent: 'Asia' },
  { id: '748', name: 'Zimbabwe', iso2: 'ZW', population: 15_000_000, lat: -19.0, lng: 29.2, density: 39, contactRate: 11, bedsPer1000: 0.5, baselineVaccination: 0.25, medianAge: 19, urbanization: 0.32, continent: 'Africa' },
  // Africa
  { id: '818', name: 'Egypt', iso2: 'EG', population: 104_000_000, lat: 26.8, lng: 30.8, density: 104, contactRate: 13, bedsPer1000: 1.4, baselineVaccination: 0.30, medianAge: 25, urbanization: 0.49, continent: 'Africa' },
  { id: '12', name: 'Algeria', iso2: 'DZ', population: 44_000_000, lat: 28.0, lng: 1.6, density: 18, contactRate: 11, bedsPer1000: 1.8, baselineVaccination: 0.30, medianAge: 29, urbanization: 0.74, continent: 'Africa' },
  { id: '504', name: 'Morocco', iso2: 'MA', population: 37_000_000, lat: 31.8, lng: -7.1, density: 83, contactRate: 12, bedsPer1000: 1.0, baselineVaccination: 0.35, medianAge: 30, urbanization: 0.64, continent: 'Africa' },
  { id: '231', name: 'Ethiopia', iso2: 'ET', population: 118_000_000, lat: 9.1, lng: 40.5, density: 115, contactRate: 12, bedsPer1000: 0.3, baselineVaccination: 0.20, medianAge: 20, urbanization: 0.22, continent: 'Africa' },
  { id: '404', name: 'Kenya', iso2: 'KE', population: 54_000_000, lat: -0.0, lng: 37.9, density: 96, contactRate: 12, bedsPer1000: 1.4, baselineVaccination: 0.25, medianAge: 20, urbanization: 0.28, continent: 'Africa' },
  { id: '710', name: 'South Africa', iso2: 'ZA', population: 60_000_000, lat: -30.6, lng: 22.9, density: 50, contactRate: 12, bedsPer1000: 1.8, baselineVaccination: 0.35, medianAge: 28, urbanization: 0.68, continent: 'Africa' },
  { id: '566', name: 'Nigeria', iso2: 'NG', population: 213_000_000, lat: 9.1, lng: 8.7, density: 233, contactRate: 13, bedsPer1000: 0.5, baselineVaccination: 0.20, medianAge: 18, urbanization: 0.53, continent: 'Africa' },
  { id: '834', name: 'Tanzania', iso2: 'TZ', population: 63_000_000, lat: -6.4, lng: 34.9, density: 73, contactRate: 11, bedsPer1000: 0.3, baselineVaccination: 0.20, medianAge: 18, urbanization: 0.36, continent: 'Africa' },
  { id: '454', name: 'Zambia', iso2: 'ZM', population: 19_000_000, lat: -13.1, lng: 27.8, density: 26, contactRate: 10, bedsPer1000: 0.4, baselineVaccination: 0.20, medianAge: 17, urbanization: 0.44, continent: 'Africa' },
  // Asia
  { id: '356', name: 'India', iso2: 'IN', population: 1_408_000_000, lat: 20.6, lng: 79.0, density: 481, contactRate: 13, bedsPer1000: 0.7, baselineVaccination: 0.40, medianAge: 28, urbanization: 0.36, continent: 'Asia' },
  { id: '156', name: 'China', iso2: 'CN', population: 1_412_000_000, lat: 35.0, lng: 104.2, density: 153, contactRate: 12, bedsPer1000: 4.3, baselineVaccination: 0.45, medianAge: 38, urbanization: 0.64, continent: 'Asia' },
  { id: '392', name: 'Japan', iso2: 'JP', population: 125_000_000, lat: 36.2, lng: 138.2, density: 347, contactRate: 12, bedsPer1000: 4.5, baselineVaccination: 0.62, medianAge: 48, urbanization: 0.92, continent: 'Asia' },
  { id: '410', name: 'South Korea', iso2: 'KR', population: 51_000_000, lat: 35.9, lng: 127.8, density: 530, contactRate: 13, bedsPer1000: 4.2, baselineVaccination: 0.62, medianAge: 44, urbanization: 0.81, continent: 'Asia' },
  { id: '496', name: 'Mongolia', iso2: 'MN', population: 3_400_000, lat: 46.9, lng: 103.8, density: 2, contactRate: 8, bedsPer1000: 2.5, baselineVaccination: 0.40, medianAge: 28, urbanization: 0.69, continent: 'Asia' },
  { id: '704', name: 'Vietnam', iso2: 'VN', population: 97_000_000, lat: 14.1, lng: 108.3, density: 314, contactRate: 13, bedsPer1000: 2.0, baselineVaccination: 0.40, medianAge: 32, urbanization: 0.38, continent: 'Asia' },
  { id: '764', name: 'Thailand', iso2: 'TH', population: 70_000_000, lat: 15.9, lng: 100.9, density: 137, contactRate: 12, bedsPer1000: 1.0, baselineVaccination: 0.45, medianAge: 40, urbanization: 0.52, continent: 'Asia' },
  { id: '360', name: 'Indonesia', iso2: 'ID', population: 274_000_000, lat: -2.5, lng: 118.0, density: 151, contactRate: 12, bedsPer1000: 1.0, baselineVaccination: 0.40, medianAge: 30, urbanization: 0.57, continent: 'Asia' },
  { id: '458', name: 'Malaysia', iso2: 'MY', population: 33_000_000, lat: 4.2, lng: 109.5, density: 99, contactRate: 13, bedsPer1000: 1.8, baselineVaccination: 0.55, medianAge: 30, urbanization: 0.78, continent: 'Asia' },
  { id: '702', name: 'Singapore', iso2: 'SG', population: 5_700_000, lat: 1.35, lng: 103.8, density: 8358, contactRate: 15, bedsPer1000: 2.5, baselineVaccination: 0.70, medianAge: 42, urbanization: 1.00, continent: 'Asia' },
  { id: '586', name: 'Pakistan', iso2: 'PK', population: 231_000_000, lat: 30.4, lng: 69.3, density: 295, contactRate: 13, bedsPer1000: 0.6, baselineVaccination: 0.25, medianAge: 22, urbanization: 0.37, continent: 'Asia' },
  { id: '050', name: 'Bangladesh', iso2: 'BD', population: 171_000_000, lat: 23.7, lng: 90.4, density: 1265, contactRate: 14, bedsPer1000: 0.5, baselineVaccination: 0.30, medianAge: 27, urbanization: 0.39, continent: 'Asia' },
  { id: '144', name: 'Sri Lanka', iso2: 'LK', population: 22_000_000, lat: 7.9, lng: 80.8, density: 335, contactRate: 12, bedsPer1000: 1.5, baselineVaccination: 0.45, medianAge: 32, urbanization: 0.19, continent: 'Asia' },
  { id: '104', name: 'Myanmar', iso2: 'MM', population: 54_000_000, lat: 21.9, lng: 95.9, density: 80, contactRate: 12, bedsPer1000: 0.8, baselineVaccination: 0.25, medianAge: 29, urbanization: 0.32, continent: 'Asia' },
  { id: '116', name: 'Cambodia', iso2: 'KH', population: 17_000_000, lat: 12.6, lng: 104.9, density: 94, contactRate: 12, bedsPer1000: 0.8, baselineVaccination: 0.35, medianAge: 26, urbanization: 0.25, continent: 'Asia' },
  { id: '608', name: 'Philippines', iso2: 'PH', population: 113_000_000, lat: 12.9, lng: 121.8, density: 378, contactRate: 13, bedsPer1000: 1.0, baselineVaccination: 0.40, medianAge: 26, urbanization: 0.48, continent: 'Asia' },
  { id: '158', name: 'Taiwan', iso2: 'TW', population: 23_500_000, lat: 23.7, lng: 121.0, density: 651, contactRate: 13, bedsPer1000: 3.4, baselineVaccination: 0.60, medianAge: 42, urbanization: 0.79, continent: 'Asia' },
  // Oceania
  { id: '036', name: 'Australia', iso2: 'AU', population: 26_000_000, lat: -25.3, lng: 133.8, density: 3, contactRate: 11, bedsPer1000: 3.8, baselineVaccination: 0.62, medianAge: 38, urbanization: 0.86, continent: 'Oceania' },
  { id: '554', name: 'New Zealand', iso2: 'NZ', population: 5_100_000, lat: -41.0, lng: 174.8, density: 19, contactRate: 10, bedsPer1000: 2.6, baselineVaccination: 0.65, medianAge: 38, urbanization: 0.87, continent: 'Oceania' },
  // Greenland (extreme low density for completeness)
  { id: '304', name: 'Greenland', iso2: 'GL', population: 56_000, lat: 71.7, lng: -42.6, density: 0.03, contactRate: 6, bedsPer1000: 5.0, baselineVaccination: 0.50, medianAge: 34, urbanization: 0.88, continent: 'Europe' },
]

export const REGIONS_BY_ID: Record<string, Region> = Object.fromEntries(
  REGIONS.map((r) => [r.id, r])
)

export function regionById(id: string): Region | undefined {
  return REGIONS_BY_ID[id]
}

// ─── Mobility network ────────────────────────────────────────────────────────
// Bidirectional travel edges between major hubs. travelersPerDay is the
// pre-pandemic baseline; interventions scale this down.

export const TRAVEL_EDGES: TravelEdge[] = [
  // North Atlantic
  { fromId: '840', toId: '826', travelersPerDay: 18000 },
  { fromId: '826', toId: '840', travelersPerDay: 16000 },
  { fromId: '840', toId: '250', travelersPerDay: 9000 },
  { fromId: '250', toId: '840', travelersPerDay: 8000 },
  { fromId: '826', toId: '250', travelersPerDay: 12000 },
  { fromId: '250', toId: '826', travelersPerDay: 11000 },
  { fromId: '840', toId: '124', travelersPerDay: 14000 },
  { fromId: '124', toId: '840', travelersPerDay: 13000 },
  { fromId: '826', toId: '792', travelersPerDay: 8000 },
  { fromId: '792', toId: '826', travelersPerDay: 7000 },
  { fromId: '826', toId: '784', travelersPerDay: 9000 },
  { fromId: '784', toId: '826', travelersPerDay: 8000 },
  { fromId: '250', toId: '784', travelersPerDay: 7000 },
  { fromId: '784', toId: '250', travelersPerDay: 6000 },
  // Europe internal
  { fromId: '250', toId: '276', travelersPerDay: 14000 },
  { fromId: '276', toId: '250', travelersPerDay: 13000 },
  { fromId: '276', toId: '616', travelersPerDay: 9000 },
  { fromId: '616', toId: '276', travelersPerDay: 8000 },
  { fromId: '528', toId: '276', travelersPerDay: 8000 },
  { fromId: '276', toId: '528', travelersPerDay: 7000 },
  { fromId: '724', toId: '250', travelersPerDay: 6000 },
  { fromId: '250', toId: '724', travelersPerDay: 6000 },
  { fromId: '724', toId: '620', travelersPerDay: 4000 },
  { fromId: '620', toId: '724', travelersPerDay: 4000 },
  { fromId: '380', toId: '250', travelersPerDay: 5000 },
  { fromId: '250', toId: '380', travelersPerDay: 5000 },
  { fromId: '380', toId: '616', travelersPerDay: 3000 },
  { fromId: '616', toId: '380', travelersPerDay: 3000 },
  // Middle East hubs
  { fromId: '784', toId: '682', travelersPerDay: 5000 },
  { fromId: '682', toId: '784', travelersPerDay: 5000 },
  { fromId: '784', toId: '356', travelersPerDay: 12000 },
  { fromId: '356', toId: '784', travelersPerDay: 11000 },
  { fromId: '784', toId: '156', travelersPerDay: 4000 },
  { fromId: '156', toId: '784', travelersPerDay: 3000 },
  { fromId: '784', toId: '586', travelersPerDay: 3000 },
  { fromId: '586', toId: '784', travelersPerDay: 2000 },
  { fromId: '784', toId: '818', travelersPerDay: 4000 },
  { fromId: '818', toId: '784', travelersPerDay: 3000 },
  // Asia
  { fromId: '392', toId: '410', travelersPerDay: 8000 },
  { fromId: '410', toId: '392', travelersPerDay: 7000 },
  { fromId: '392', toId: '156', travelersPerDay: 4000 },
  { fromId: '156', toId: '392', travelersPerDay: 3000 },
  { fromId: '156', toId: '356', travelersPerDay: 1000 },
  { fromId: '356', toId: '156', travelersPerDay: 1000 },
  { fromId: '356', toId: '050', travelersPerDay: 2000 },
  { fromId: '050', toId: '356', travelersPerDay: 1500 },
  { fromId: '356', toId: '586', travelersPerDay: 1500 },
  { fromId: '586', toId: '356', travelersPerDay: 1000 },
  { fromId: '356', toId: '144', travelersPerDay: 1000 },
  { fromId: '144', toId: '356', travelersPerDay: 500 },
  { fromId: '704', toId: '156', travelersPerDay: 2000 },
  { fromId: '156', toId: '704', travelersPerDay: 1500 },
  { fromId: '704', toId: '764', travelersPerDay: 1500 },
  { fromId: '764', toId: '704', travelersPerDay: 1000 },
  { fromId: '764', toId: '360', travelersPerDay: 2000 },
  { fromId: '360', toId: '764', travelersPerDay: 1500 },
  { fromId: '392', toId: '158', travelersPerDay: 3000 },
  { fromId: '158', toId: '392', travelersPerDay: 2500 },
  { fromId: '410', toId: '158', travelersPerDay: 2000 },
  { fromId: '158', toId: '410', travelersPerDay: 1500 },
  { fromId: '702', toId: '360', travelersPerDay: 4000 },
  { fromId: '360', toId: '702', travelersPerDay: 4000 },
  { fromId: '702', toId: '458', travelersPerDay: 3000 },
  { fromId: '458', toId: '702', travelersPerDay: 2500 },
  { fromId: '702', toId: '764', travelersPerDay: 3000 },
  { fromId: '764', toId: '702', travelersPerDay: 2500 },
  // Americas
  { fromId: '840', toId: '484', travelersPerDay: 12000 },
  { fromId: '484', toId: '840', travelersPerDay: 10000 },
  { fromId: '840', toId: '076', travelersPerDay: 6000 },
  { fromId: '076', toId: '840', travelersPerDay: 5000 },
  { fromId: '076', toId: '170', travelersPerDay: 2000 },
  { fromId: '170', toId: '076', travelersPerDay: 1500 },
  { fromId: '076', toId: '032', travelersPerDay: 2000 },
  { fromId: '032', toId: '076', travelersPerDay: 1500 },
  { fromId: '840', toId: '076', travelersPerDay: 6000 },
  { fromId: '124', toId: '826', travelersPerDay: 6000 },
  { fromId: '826', toId: '124', travelersPerDay: 5500 },
  // Africa
  { fromId: '566', toId: '231', travelersPerDay: 1500 },
  { fromId: '231', toId: '566', travelersPerDay: 1000 },
  { fromId: '566', toId: '818', travelersPerDay: 1500 },
  { fromId: '818', toId: '566', travelersPerDay: 1000 },
  { fromId: '818', toId: '710', travelersPerDay: 2000 },
  { fromId: '710', toId: '818', travelersPerDay: 1500 },
  { fromId: '710', toId: '834', travelersPerDay: 1000 },
  { fromId: '834', toId: '710', travelersPerDay: 800 },
  { fromId: '710', toId: '454', travelersPerDay: 800 },
  { fromId: '454', toId: '710', travelersPerDay: 600 },
  // Oceania
  { fromId: '036', toId: '554', travelersPerDay: 3000 },
  { fromId: '554', toId: '036', travelersPerDay: 2500 },
  { fromId: '036', toId: '702', travelersPerDay: 3000 },
  { fromId: '702', toId: '036', travelersPerDay: 2500 },
  { fromId: '036', toId: '360', travelersPerDay: 2000 },
  { fromId: '360', toId: '036', travelersPerDay: 1500 },
  // Cross-continental key routes
  { fromId: '826', toId: '036', travelersPerDay: 4000 },
  { fromId: '036', toId: '826', travelersPerDay: 3500 },
  { fromId: '840', toId: '036', travelersPerDay: 3500 },
  { fromId: '036', toId: '840', travelersPerDay: 3000 },
  { fromId: '250', toId: '818', travelersPerDay: 3000 },
  { fromId: '818', toId: '250', travelersPerDay: 2500 },
  { fromId: '250', toId: '12', travelersPerDay: 2500 },
  { fromId: '12', toId: '250', travelersPerDay: 2000 },
  { fromId: '784', toId: '840', travelersPerDay: 4000 },
  { fromId: '840', toId: '784', travelersPerDay: 3500 },
  { fromId: '392', toId: '840', travelersPerDay: 5000 },
  { fromId: '840', toId: '392', travelersPerDay: 4500 },
  { fromId: '410', toId: '840', travelersPerDay: 3000 },
  { fromId: '840', toId: '410', travelersPerDay: 2500 },
  { fromId: '643', toId: '578', travelersPerDay: 1500 },
  { fromId: '578', toId: '643', travelersPerDay: 1200 },
  { fromId: '643', toId: '356', travelersPerDay: 800 },
  { fromId: '356', toId: '643', travelersPerDay: 500 },
]

// Outbound and inbound edge index for fast lookup.
export const OUTBOUND_EDGES: Map<string, TravelEdge[]> = (() => {
  const m = new Map<string, TravelEdge[]>()
  for (const e of TRAVEL_EDGES) {
    const list = m.get(e.fromId) ?? []
    list.push(e)
    m.set(e.fromId, list)
  }
  return m
})()

export const INBOUND_EDGES: Map<string, TravelEdge[]> = (() => {
  const m = new Map<string, TravelEdge[]>()
  for (const e of TRAVEL_EDGES) {
    const list = m.get(e.toId) ?? []
    list.push(e)
    m.set(e.toId, list)
  }
  return m
})()
