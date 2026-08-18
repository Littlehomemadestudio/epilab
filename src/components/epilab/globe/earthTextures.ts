'use client'

/**
 * High-quality procedural Earth texture generator.
 * Generates 8K textures with realistic ocean, land, clouds, specular, and bump maps.
 */

import type { FeatureCollection } from 'topojson-client'
import type { GeometryCollection } from 'topojson-specification'

export interface EarthTextures {
  day: string
  night: string
  bump: string
  specular: string  // ocean reflectivity map (white = reflective ocean, black = land)
  clouds: string
}

// Simple noise function for texture detail
function noise2D(x: number, y: number): number {
  const n = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453
  return n - Math.floor(n)
}

// Fractal Brownian Motion for terrain-like patterns
function fbm(x: number, y: number, octaves: number = 4): number {
  let value = 0
  let amplitude = 0.5
  let frequency = 1.0
  for (let i = 0; i < octaves; i++) {
    value += amplitude * noise2D(x * frequency, y * frequency)
    amplitude *= 0.5
    frequency *= 2.0
  }
  return value
}

export async function generateEarthTextures(topoJsonUrl: string = '/world-110m.json'): Promise<EarthTextures> {
  const W = 8192
  const H = 4096

  const res = await fetch(topoJsonUrl)
  const topo = await res.json()
  const { feature } = await import('topojson-client')
  const fc = feature(topo, topo.objects.countries as GeometryCollection) as unknown as FeatureCollection

  const projectLng = (lng: number) => ((lng + 180) / 360) * W
  const projectLat = (lat: number) => ((90 - lat) / 180) * H

  // Helper: draw all polygons for a feature
  const drawFeature = (ctx: CanvasRenderingContext2D, feature: any) => {
    const coords = extractCoords(feature)
    ctx.beginPath()
    for (const ring of coords) {
      for (let i = 0; i < ring.length; i++) {
        const [lng, lat] = ring[i]
        const x = projectLng(lng)
        const y = projectLat(lat)
        if (i === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
      ctx.closePath()
    }
    return coords
  }

  // === DAY MAP (8K) ===
  const dayCanvas = document.createElement('canvas')
  dayCanvas.width = W
  dayCanvas.height = H
  const dctx = dayCanvas.getContext('2d')!

  // Deep ocean with depth variation
  const oceanGrad = dctx.createLinearGradient(0, 0, 0, H)
  oceanGrad.addColorStop(0, '#061528')     // Arctic dark
  oceanGrad.addColorStop(0.15, '#0a2540')  // Sub-arctic
  oceanGrad.addColorStop(0.3, '#0d3358')   // Temperate deep
  oceanGrad.addColorStop(0.5, '#0f3d68')    // Equatorial deep
  oceanGrad.addColorStop(0.7, '#0d3358')   // Temperate deep
  oceanGrad.addColorStop(0.85, '#0a2540') // Sub-antarctic
  oceanGrad.addColorStop(1, '#061528')     // Antarctic dark
  dctx.fillStyle = oceanGrad
  dctx.fillRect(0, 0, W, H)

  // Add ocean current-like noise patterns
  const oceanImg = dctx.getImageData(0, 0, W, H)
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const idx = (y * W + x) * 4
      const latNorm = Math.abs(90 - (y / H) * 180) / 90
      const n = fbm(x * 0.002, y * 0.002, 3) * 12
      const swirl = fbm(x * 0.001 + Math.sin(y * 0.01) * 5, y * 0.003, 2) * 8
      oceanImg.data[idx] = Math.max(0, Math.min(255, oceanImg.data[idx] + n + swirl - 10))
      oceanImg.data[idx + 1] = Math.max(0, Math.min(255, oceanImg.data[idx + 1] + n + swirl - 5))
      oceanImg.data[idx + 2] = Math.max(0, Math.min(255, oceanImg.data[idx + 2] + n + swirl))
    }
  }
  dctx.putImageData(oceanImg, 0, 0)

  // Draw countries with realistic biome colors
  for (const f of fc.features) {
    const coords = drawFeature(dctx, f)

    // Determine biome from latitude
    const centerLat = coords[0]?.[0]?.[1] ?? 0
    const absLat = Math.abs(centerLat)
    const latNorm = absLat / 90

    let r: number, g: number, b: number

    if (latNorm > 0.75) {
      // Polar: ice/snow
      const ice = 200 + Math.random() * 30
      r = ice; g = ice + 5; b = ice + 10
    } else if (latNorm > 0.55) {
      // Boreal forest / tundra
      r = 40 + Math.random() * 15
      g = 55 + Math.random() * 20
      b = 35 + Math.random() * 10
    } else if (latNorm > 0.2 && latNorm < 0.45) {
      // Desert (around 25° latitude)
      r = 180 + Math.random() * 25
      g = 155 + Math.random() * 20
      b = 95 + Math.random() * 15
    } else if (latNorm < 0.15) {
      // Tropical rainforest
      r = 25 + Math.random() * 15
      g = 60 + Math.random() * 25
      b = 20 + Math.random() * 10
    } else {
      // Temperate grassland/forest
      r = 50 + Math.random() * 25
      g = 70 + Math.random() * 25
      b = 35 + Math.random() * 15
    }

    // Add per-country variation
    const hash = Math.abs(centerLat * 31 + (coords[0]?.[0]?.[0] ?? 0) * 7) % 20
    r += hash - 10
    g += hash - 8
    b += hash - 12

    dctx.fillStyle = `rgb(${Math.max(0, Math.min(255, r | 0))}, ${Math.max(0, Math.min(255, g | 0))}, ${Math.max(0, Math.min(255, b | 0))})`
    dctx.fill()

    // Add terrain texture noise on land
    dctx.save()
    dctx.clip()
    const bounds = getBounds(coords, W, H)
    const landImg = dctx.getImageData(Math.max(0, bounds.minX | 0), Math.max(0, bounds.minY | 0), Math.min(W, bounds.width | 0) || 1, Math.min(H, bounds.height | 0) || 1)
    for (let i = 0; i < landImg.data.length; i += 4) {
      const noise = (fbm(i * 0.01, i * 0.013, 3) - 0.5) * 25
      landImg.data[i] = Math.max(0, Math.min(255, landImg.data[i] + noise))
      landImg.data[i + 1] = Math.max(0, Math.min(255, landImg.data[i + 1] + noise))
      landImg.data[i + 2] = Math.max(0, Math.min(255, landImg.data[i + 2] + noise * 0.7))
    }
    dctx.putImageData(landImg, Math.max(0, bounds.minX | 0), Math.max(0, bounds.minY | 0))
    dctx.restore()
  }

  // Coastline highlights
  for (const f of fc.features) {
    drawFeature(dctx, f)
    dctx.strokeStyle = 'rgba(0, 0, 0, 0.15)'
    dctx.lineWidth = 1
    dctx.stroke()
  }

  // === SPECULAR MAP (ocean = white, land = black) ===
  const specCanvas = document.createElement('canvas')
  specCanvas.width = W
  specCanvas.height = H
  const sctx = specCanvas.getContext('2d')!
  sctx.fillStyle = '#ffffff' // Ocean = reflective
  sctx.fillRect(0, 0, W, H)
  for (const f of fc.features) {
    drawFeature(sctx, f)
    sctx.fillStyle = '#000000' // Land = non-reflective
    sctx.fill()
    // Add some specular variation in ocean near coasts
    sctx.strokeStyle = 'rgba(180, 180, 180, 0.3)'
    sctx.lineWidth = 2
    sctx.stroke()
  }

  // === BUMP MAP ===
  const bumpCanvas = document.createElement('canvas')
  bumpCanvas.width = W
  bumpCanvas.height = H
  const bctx = bumpCanvas.getContext('2d')!
  bctx.fillStyle = '#808080' // Ocean = flat
  bctx.fillRect(0, 0, W, H)
  for (const f of fc.features) {
    const coords = drawFeature(bctx, f)
    const centerLat = coords[0]?.[0]?.[1] ?? 0
    const absLat = Math.abs(centerLat) / 90
    // Higher elevation for mountains, lower for coastal/desert
    let elev = 128
    if (absLat > 0.75) elev = 160 // Ice caps
    else if (absLat > 0.55) elev = 145 // Boreal
    else if (absLat > 0.2 && absLat < 0.45) elev = 135 // Desert (relatively flat)
    else elev = 140 + Math.random() * 30 // Temperate with hills
    bctx.fillStyle = `rgb(${elev | 0}, ${elev | 0}, ${elev | 0})`
    bctx.fill()

    // Add mountain range noise
    bctx.save()
    bctx.clip()
    const bounds = getBounds(coords, W, H)
    const bumpImg = bctx.getImageData(Math.max(0, bounds.minX | 0), Math.max(0, bounds.minY | 0), Math.min(W, bounds.width | 0) || 1, Math.min(H, bounds.height | 0) || 1)
    for (let i = 0; i < bumpImg.data.length; i += 4) {
      const mountain = fbm(i * 0.003, i * 0.005, 4) * 60
      bumpImg.data[i] = Math.max(0, Math.min(255, bumpImg.data[i] + mountain - 30))
      bumpImg.data[i + 1] = bumpImg.data[i]
      bumpImg.data[i + 2] = bumpImg.data[i]
    }
    bctx.putImageData(bumpImg, Math.max(0, bounds.minX | 0), Math.max(0, bounds.minY | 0))
    bctx.restore()
  }

  // === NIGHT MAP ===
  const nightCanvas = document.createElement('canvas')
  nightCanvas.width = W
  nightCanvas.height = H
  const nctx = nightCanvas.getContext('2d')!
  nctx.fillStyle = '#020308'
  nctx.fillRect(0, 0, W, H)
  for (const f of fc.features) {
    const coords = drawFeature(nctx, f)
    nctx.fillStyle = '#050810'
    nctx.fill()

    // City lights: denser near coasts and major population centers
    const bounds = getBounds(coords, W, H)
    const area = bounds.width * bounds.height
    const numLights = Math.max(5, Math.min(200, Math.floor(area / 50000)))
    nctx.fillStyle = 'rgba(255, 200, 100, 0.9)'
    for (let i = 0; i < numLights; i++) {
      const x = bounds.minX + Math.random() * bounds.width
      const y = bounds.minY + Math.random() * bounds.height
      const size = 1 + Math.random() * 3
      const brightness = 0.3 + Math.random() * 0.7
      nctx.fillStyle = `rgba(255, ${200 + Math.random() * 55}, ${80 + Math.random() * 80}, ${brightness})`
      nctx.fillRect(x, y, size, size)
    }
  }

  // === CLOUD MAP ===
  const cloudCanvas = document.createElement('canvas')
  cloudCanvas.width = 4096
  cloudCanvas.height = 2048
  const cctx = cloudCanvas.getContext('2d')!
  cctx.fillStyle = 'rgba(0, 0, 0, 0)'
  cctx.fillRect(0, 0, 4096, 2048)
  // Generate realistic cloud bands using FBM
  const cloudImg = cctx.getImageData(0, 0, 4096, 2048)
  for (let y = 0; y < 2048; y++) {
    for (let x = 0; x < 4096; x++) {
      const latNorm = Math.abs(90 - (y / 2048) * 180) / 90
      // Cloud bands: more clouds near equator and at ~60° (jet streams)
      const bandFactor = 0.3 + 0.4 * Math.exp(-Math.pow((latNorm - 0.0) * 3, 2)) + 0.3 * Math.exp(-Math.pow((latNorm - 0.65) * 4, 2))
      const n = fbm(x * 0.002, y * 0.003, 5)
      const cloudVal = Math.max(0, (n - 0.45) * 2.5 * bandFactor)
      const idx = (y * 4096 + x) * 4
      cloudImg.data[idx] = 255
      cloudImg.data[idx + 1] = 255
      cloudImg.data[idx + 2] = 255
      cloudImg.data[idx + 3] = Math.min(255, cloudVal * 255 * 0.8)
    }
  }
  cctx.putImageData(cloudImg, 0, 0)

  return {
    day: dayCanvas.toDataURL('image/jpeg', 0.95),
    night: nightCanvas.toDataURL('image/jpeg', 0.9),
    bump: bumpCanvas.toDataURL('image/jpeg', 0.9),
    specular: specCanvas.toDataURL('image/jpeg', 0.9),
    clouds: cloudCanvas.toDataURL('image/png'),
  }
}

function extractCoords(feature: any): number[][][] {
  const geom = feature.geometry
  if (!geom) return []
  if (geom.type === 'Polygon') return geom.coordinates as number[][][]
  if (geom.type === 'MultiPolygon') return (geom.coordinates as number[][][][]).flat() as number[][][]
  return []
}

function getBounds(coords: number[][][], W: number, H: number): { minX: number; maxX: number; minY: number; maxY: number; width: number; height: number } {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity
  for (const ring of coords) {
    for (const [lng, lat] of ring) {
      const x = ((lng + 180) / 360) * W
      const y = ((90 - lat) / 180) * H
      if (x < minX) minX = x
      if (x > maxX) maxX = x
      if (y < minY) minY = y
      if (y > maxY) maxY = y
    }
  }
  return { minX, maxX, minY, maxY, width: maxX - minX, height: maxY - minY }
}
