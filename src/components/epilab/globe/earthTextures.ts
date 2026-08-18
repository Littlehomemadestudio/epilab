'use client'

/**
 * Generates a procedural Earth texture using canvas.
 * Draws the ocean as a deep blue gradient, then draws each country from
 * the topojson data with a realistic land color.
 * Also generates a night-side version and a bump map.
 */

import type { FeatureCollection } from 'topojson-client'
import type { GeometryCollection } from 'topojson-specification'

export interface EarthTextures {
  day: string   // data URL for day texture
  night: string // data URL for night texture (city lights on dark land)
  bump: string  // data URL for bump map (elevation)
}

/**
 * Generate procedural Earth textures from topojson country data.
 * Returns data URLs for day, night, and bump maps.
 */
export async function generateEarthTextures(topoJsonUrl: string = '/world-110m.json'): Promise<EarthTextures> {
  const W = 4096
  const H = 2048

  // Fetch topojson
  const res = await fetch(topoJsonUrl)
  const topo = await res.json()
  const { feature } = await import('topojson-client')
  const fc = feature(topo, topo.objects.countries as GeometryCollection) as unknown as FeatureCollection

  // Equirectangular projection: lng [-180, 180] → x [0, W], lat [90, -90] → y [0, H]
  const projectLng = (lng: number) => ((lng + 180) / 360) * W
  const projectLat = (lat: number) => ((90 - lat) / 180) * H

  // === DAY MAP ===
  const dayCanvas = document.createElement('canvas')
  dayCanvas.width = W
  dayCanvas.height = H
  const dctx = dayCanvas.getContext('2d')!

  // Ocean gradient (deep blue, slightly lighter near equator)
  const oceanGrad = dctx.createLinearGradient(0, 0, 0, H)
  oceanGrad.addColorStop(0, '#0a1a3a')
  oceanGrad.addColorStop(0.4, '#0d2855')
  oceanGrad.addColorStop(0.5, '#0e3055')
  oceanGrad.addColorStop(0.6, '#0d2855')
  oceanGrad.addColorStop(1, '#0a1a3a')
  dctx.fillStyle = oceanGrad
  dctx.fillRect(0, 0, W, H)

  // Add subtle ocean noise
  const imgData = dctx.getImageData(0, 0, W, H)
  for (let i = 0; i < imgData.data.length; i += 4) {
    const noise = (Math.random() - 0.5) * 8
    imgData.data[i] = Math.max(0, Math.min(255, imgData.data[i] + noise))
    imgData.data[i + 1] = Math.max(0, Math.min(255, imgData.data[i + 1] + noise))
    imgData.data[i + 2] = Math.max(0, Math.min(255, imgData.data[i + 2] + noise))
  }
  dctx.putImageData(imgData, 0, 0)

  // Draw countries
  for (const f of fc.features) {
    const coords = extractCoords(f)
    dctx.beginPath()
    for (const ring of coords) {
      for (let i = 0; i < ring.length; i++) {
        const [lng, lat] = ring[i]
        const x = projectLng(lng)
        const y = projectLat(lat)
        if (i === 0) dctx.moveTo(x, y)
        else dctx.lineTo(x, y)
      }
      dctx.closePath()
    }

    // Land color: warm green-brown with slight variation
    const latNorm = Math.abs(coords[0]?.[0]?.[1] ?? 0) / 90
    const r = 34 + Math.random() * 20 - latNorm * 10
    const g = 45 + Math.random() * 25 - latNorm * 5
    const b = 30 + Math.random() * 15 - latNorm * 10
    // Deserts (near ±25° latitude) are more yellow/brown
    if (latNorm > 0.2 && latNorm < 0.45) {
      dctx.fillStyle = `rgb(${60 + Math.random() * 15}, ${55 + Math.random() * 15}, ${35 + Math.random() * 10})`
    } else if (latNorm > 0.6) {
      // Polar: white/gray
      dctx.fillStyle = `rgb(${180 + Math.random() * 20}, ${185 + Math.random() * 20}, ${190 + Math.random() * 20})`
    } else {
      dctx.fillStyle = `rgb(${r.toFixed(0)}, ${g.toFixed(0)}, ${b.toFixed(0)})`
    }
    dctx.fill()

    // Subtle border lines
    dctx.strokeStyle = 'rgba(20, 25, 35, 0.3)'
    dctx.lineWidth = 0.5
    dctx.stroke()
  }

  // === NIGHT MAP ===
  const nightCanvas = document.createElement('canvas')
  nightCanvas.width = W
  nightCanvas.height = H
  const nctx = nightCanvas.getContext('2d')!
  // Dark ocean
  nctx.fillStyle = '#020308'
  nctx.fillRect(0, 0, W, H)
  // Land = slightly lighter dark, with "city lights" as small yellow dots
  for (const f of fc.features) {
    const coords = extractCoords(f)
    nctx.beginPath()
    for (const ring of coords) {
      for (let i = 0; i < ring.length; i++) {
        const [lng, lat] = ring[i]
        const x = projectLng(lng)
        const y = projectLat(lat)
        if (i === 0) nctx.moveTo(x, y)
        else nctx.lineTo(x, y)
      }
      nctx.closePath()
    }
    nctx.fillStyle = '#080a10'
    nctx.fill()

    // City lights: scatter small bright dots within the country bounds
    const bounds = getBounds(coords)
    const numLights = Math.max(3, Math.min(50, Math.floor((bounds.width * bounds.height) / 100000)))
    nctx.fillStyle = 'rgba(255, 220, 120, 0.8)'
    for (let i = 0; i < numLights; i++) {
      const x = bounds.minX + Math.random() * bounds.width
      const y = bounds.minY + Math.random() * bounds.height
      nctx.fillRect(x, y, 2, 2)
    }
  }

  // === BUMP MAP ===
  const bumpCanvas = document.createElement('canvas')
  bumpCanvas.width = W
  bumpCanvas.height = H
  const bctx = bumpCanvas.getContext('2d')!
  // Ocean = flat (gray)
  bctx.fillStyle = '#808080'
  bctx.fillRect(0, 0, W, H)
  // Land = lighter with noise
  for (const f of fc.features) {
    const coords = extractCoords(f)
    bctx.beginPath()
    for (const ring of coords) {
      for (let i = 0; i < ring.length; i++) {
        const [lng, lat] = ring[i]
        const x = projectLng(lng)
        const y = projectLat(lat)
        if (i === 0) bctx.moveTo(x, y)
        else bctx.lineTo(x, y)
      }
      bctx.closePath()
    }
    const latNorm = Math.abs(coords[0]?.[0]?.[1] ?? 0) / 90
    const elev = 140 + Math.random() * 60 - latNorm * 20
    bctx.fillStyle = `rgb(${elev.toFixed(0)}, ${elev.toFixed(0)}, ${elev.toFixed(0)})`
    bctx.fill()
  }

  return {
    day: dayCanvas.toDataURL('image/jpeg', 0.92),
    night: nightCanvas.toDataURL('image/jpeg', 0.85),
    bump: bumpCanvas.toDataURL('image/jpeg', 0.85),
  }
}

/** Extract coordinate rings from a GeoJSON feature */
function extractCoords(feature: any): number[][][] {
  const geom = feature.geometry
  if (!geom) return []
  if (geom.type === 'Polygon') return geom.coordinates as number[][][]
  if (geom.type === 'MultiPolygon') return (geom.coordinates as number[][][][]).flat() as number[][][]
  return []
}

/** Get bounding box of coordinate rings */
function getBounds(coords: number[][][]): { minX: number; maxX: number; minY: number; maxY: number; width: number; height: number } {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity
  for (const ring of coords) {
    for (const [lng, lat] of ring) {
      const x = ((lng + 180) / 360) * 4096
      const y = ((90 - lat) / 180) * 2048
      if (x < minX) minX = x
      if (x > maxX) maxX = x
      if (y < minY) minY = y
      if (y > maxY) maxY = y
    }
  }
  return { minX, maxX, minY, maxY, width: maxX - minX, height: maxY - minY }
}
