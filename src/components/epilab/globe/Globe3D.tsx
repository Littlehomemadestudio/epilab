'use client'

import * as React from 'react'
import * as THREE from 'three'
import { useEpiLab, REGIONS, REGIONS_BY_ID } from '@/lib/sim/store'
import type { Region } from '@/lib/sim/types'
import { generateEarthTextures, type EarthTextures } from './earthTextures'
import { cn } from '@/lib/utils'

interface CountryObject {
  id: string
  name: string
  region?: Region
  mesh: THREE.Mesh | null
  // Epidemiology data slots (filled by simulation later)
  epidemiology?: {
    susceptible: number
    exposed: number
    infectious: number
    recovered: number
    hospitalized: number
    deaths: number
  }
}

export type DataMode = 'population' | 'density' | 'mobility' | 'healthcare' | 'vaccination' | 'outbreak' | 'cases' | 'deaths'

interface Globe3DProps {
  width: number
  height: number
}

export function Globe3D({ width, height }: Globe3DProps) {
  const mountRef = React.useRef<HTMLDivElement>(null)
  const sceneRef = React.useRef<THREE.Scene | null>(null)
  const rendererRef = React.useRef<THREE.WebGLRenderer | null>(null)
  const cameraRef = React.useRef<THREE.PerspectiveCamera | null>(null)
  const earthRef = React.useRef<THREE.Mesh | null>(null)
  const atmosphereRef = React.useRef<THREE.Mesh | null>(null)
  const cloudsRef = React.useRef<THREE.Mesh | null>(null)
  const raycasterRef = React.useRef<THREE.Raycaster>(new THREE.Raycaster())
  const mouseRef = React.useRef<{ x: number; y: number }>({ x: 0, y: 0 })
  const countryObjectsRef = React.useRef<Map<string, CountryObject>>(new Map())
  const selectedCountryRef = React.useRef<string | null>(null)

  // Interaction state
  const [isDragging, setIsDragging] = React.useState(false)
  const dragStartRef = React.useRef<{ x: number; y: number }>({ x: 0, y: 0 })
  const rotationRef = React.useRef<{ x: number; y: number }>({ x: 0, y: 0 })
  const rotationVelocityRef = React.useRef<{ x: number; y: number }>({ x: 0, y: 0 })
  const zoomRef = React.useRef<number>(1)

  // Store connections
  const snapshot = useEpiLab((s) => s.snapshot)
  const selectedRegionId = useEpiLab((s) => s.selectedRegionId)
  const selectRegion = useEpiLab((s) => s.selectRegion)
  const [dataMode, setDataMode] = React.useState<DataMode>('population')
  const [hoveredCountry, setHoveredCountry] = React.useState<string | null>(null)
  const [textures, setTextures] = React.useState<EarthTextures | null>(null)
  const [loading, setLoading] = React.useState(true)

  // === HOVER/COUNTRY PICKING === (defined before init effect so they're available)
  const checkHover = React.useCallback((e: MouseEvent, camera: THREE.PerspectiveCamera, scene: THREE.Scene) => {
    const renderer = rendererRef.current
    if (!renderer) return
    const rect = renderer.domElement.getBoundingClientRect()
    const mouse = new THREE.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1,
    )
    raycasterRef.current.setFromCamera(mouse, camera)
    const intersects = raycasterRef.current.intersectObjects(scene.children, true)

    for (const hit of intersects) {
      if (hit.object.name === 'earth' || hit.object.name === 'clouds') {
        const point = hit.point.clone()
        point.sub(camera.position)
        const lat = Math.asin(point.y / point.length()) * (180 / Math.PI)
        const lng = Math.atan2(point.z, -point.x) * (180 / Math.PI)
        const adjLng = lng - (rotationRef.current.x * 180 / Math.PI)
        const countryId = findNearestCountry(adjLng, lat)
        setHoveredCountry(countryId)
        return
      }
    }
    setHoveredCountry(null)
  }, [])

  const checkClick = React.useCallback((e: MouseEvent, camera: THREE.PerspectiveCamera, scene: THREE.Scene) => {
    const renderer = rendererRef.current
    if (!renderer) return
    const rect = renderer.domElement.getBoundingClientRect()
    const mouse = new THREE.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1,
    )
    raycasterRef.current.setFromCamera(mouse, camera)
    const intersects = raycasterRef.current.intersectObjects(scene.children, true)

    for (const hit of intersects) {
      if (hit.object.name === 'earth' || hit.object.name === 'clouds') {
        const point = hit.point.clone()
        point.sub(camera.position)
        const lat = Math.asin(point.y / point.length()) * (180 / Math.PI)
        const lng = Math.atan2(point.z, -point.x) * (180 / Math.PI)
        const adjLng = lng - (rotationRef.current.x * 180 / Math.PI)
        const countryId = findNearestCountry(adjLng, lat)
        if (countryId) {
          selectRegion(countryId)
          selectedCountryRef.current = countryId
        }
        return
      }
    }
  }, [selectRegion])

  // === INIT SCENE ===
  React.useEffect(() => {
    if (!mountRef.current || width === 0 || height === 0) return

    // Scene
    const scene = new THREE.Scene()
    scene.background = new THREE.Color('#000005')
    sceneRef.current = scene

    // Camera
    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 1000)
    camera.position.set(0, 0, 15)
    cameraRef.current = camera

    // Renderer
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    renderer.setSize(width, height)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.2
    mountRef.current.appendChild(renderer.domElement)
    rendererRef.current = renderer

    // Lights
    const ambientLight = new THREE.AmbientLight(0x404060, 0.5)
    scene.add(ambientLight)

    const dirLight = new THREE.DirectionalLight(0xffffff, 1.5)
    dirLight.position.set(10, 5, 10)
    scene.add(dirLight)

    // Subtle rim light
    const rimLight = new THREE.DirectionalLight(0x4488ff, 0.3)
    rimLight.position.set(-10, -5, -10)
    scene.add(rimLight)

    // Starfield
    createStarfield(scene)

    // Animation loop
    let frameId = 0
    const animate = () => {
      frameId = requestAnimationFrame(animate)

      // Apply inertial rotation
      if (!isDragging) {
        rotationRef.current.x += rotationVelocityRef.current.x
        rotationRef.current.y += rotationVelocityRef.current.y
        rotationVelocityRef.current.x *= 0.95
        rotationVelocityRef.current.y *= 0.95
      }

      // Apply rotation to Earth group
      if (earthRef.current) {
        earthRef.current.rotation.y = rotationRef.current.x
        earthRef.current.rotation.x = Math.max(-1.2, Math.min(1.2, rotationRef.current.y))
      }

      // Rotate clouds slightly faster
      if (cloudsRef.current) {
        cloudsRef.current.rotation.y = rotationRef.current.x * 1.05
      }

      renderer.render(scene, camera)
    }
    animate()

    // === INTERACTION HANDLERS ===
    const canvas = renderer.domElement

    const onPointerDown = (e: PointerEvent) => {
      setIsDragging(true)
      dragStartRef.current = { x: e.clientX, y: e.clientY }
      rotationVelocityRef.current = { x: 0, y: 0 }
    }

    const onPointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect()
      mouseRef.current = {
        x: ((e.clientX - rect.left) / rect.width) * 2 - 1,
        y: -((e.clientY - rect.top) / rect.height) * 2 + 1,
      }

      if (isDragging) {
        const dx = e.clientX - dragStartRef.current.x
        const dy = e.clientY - dragStartRef.current.y
        rotationRef.current.x += dx * 0.005
        rotationRef.current.y += dy * 0.005
        rotationVelocityRef.current.x = dx * 0.005
        rotationVelocityRef.current.y = dy * 0.005
        dragStartRef.current = { x: e.clientX, y: e.clientY }
      } else {
        // Hover detection via raycasting
        checkHover(e, camera, scene)
      }
    }

    const onPointerUp = () => {
      setIsDragging(false)
    }

    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const delta = e.deltaY * 0.001
      zoomRef.current = Math.max(0.5, Math.min(5, zoomRef.current + delta))
      camera.position.z = 15 / zoomRef.current
    }

    const onClick = (e: MouseEvent) => {
      if (isDragging) return
      // Country selection via raycasting
      checkClick(e, camera, scene)
    }

    canvas.addEventListener('pointerdown', onPointerDown)
    canvas.addEventListener('pointermove', onPointerMove)
    canvas.addEventListener('pointerup', onPointerUp)
    canvas.addEventListener('wheel', onWheel, { passive: false })
    canvas.addEventListener('click', onClick)

    return () => {
      cancelAnimationFrame(frameId)
      canvas.removeEventListener('pointerdown', onPointerDown)
      canvas.removeEventListener('pointermove', onPointerMove)
      canvas.removeEventListener('pointerup', onPointerUp)
      canvas.removeEventListener('wheel', onWheel)
      canvas.removeEventListener('click', onClick)
      if (mountRef.current && renderer.domElement) {
        mountRef.current.removeChild(renderer.domElement)
      }
      renderer.dispose()
    }
  }, [width, height, isDragging])

  // === GENERATE TEXTURES ===
  React.useEffect(() => {
    generateEarthTextures().then(tex => {
      setTextures(tex)
      setLoading(false)
    }).catch(err => {
      console.error('Failed to generate Earth textures:', err)
      setLoading(false)
    })
  }, [])

  // === BUILD EARTH ===
  React.useEffect(() => {
    if (!textures || !sceneRef.current) return

    const scene = sceneRef.current

    // Remove existing Earth
    const oldEarth = scene.getObjectByName('earth')
    if (oldEarth) scene.remove(oldEarth)
    const oldAtmo = scene.getObjectByName('atmosphere')
    if (oldAtmo) scene.remove(oldAtmo)
    const oldClouds = scene.getObjectByName('clouds')
    if (oldClouds) scene.remove(oldClouds)

    // Earth texture
    const textureLoader = new THREE.TextureLoader()
    const dayTexture = textureLoader.load(textures.day)
    dayTexture.colorSpace = THREE.SRGBColorSpace
    const bumpTexture = textureLoader.load(textures.bump)
    const nightTexture = textureLoader.load(textures.night)
    nightTexture.colorSpace = THREE.SRGBColorSpace

    // Earth mesh
    const earthGeo = new THREE.SphereGeometry(5, 128, 128)
    const earthMat = new THREE.MeshPhongMaterial({
      map: dayTexture,
      bumpMap: bumpTexture,
      bumpScale: 0.05,
      emissiveMap: nightTexture,
      emissive: new THREE.Color(0x88aaff),
      emissiveIntensity: 0.8,
      shininess: 15,
      specular: new THREE.Color(0x333355),
    })
    const earth = new THREE.Mesh(earthGeo, earthMat)
    earth.name = 'earth'
    scene.add(earth)
    earthRef.current = earth

    // Atmosphere glow
    const atmoGeo = new THREE.SphereGeometry(5.15, 128, 128)
    const atmoMat = new THREE.ShaderMaterial({
      vertexShader: `
        varying vec3 vNormal;
        void main() {
          vNormal = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec3 vNormal;
        void main() {
          float intensity = pow(0.65 - dot(vNormal, vec3(0.0, 0.0, 1.0)), 2.0);
          gl_FragColor = vec4(0.3, 0.5, 0.9, 1.0) * intensity;
        }
      `,
      blending: THREE.AdditiveBlending,
      side: THREE.BackSide,
      transparent: true,
    })
    const atmosphere = new THREE.Mesh(atmoGeo, atmoMat)
    atmosphere.name = 'atmosphere'
    scene.add(atmosphere)
    atmosphereRef.current = atmosphere

    // Cloud layer
    const cloudCanvas = document.createElement('canvas')
    cloudCanvas.width = 2048
    cloudCanvas.height = 1024
    const cctx = cloudCanvas.getContext('2d')!
    cctx.fillStyle = 'rgba(0,0,0,0)'
    cctx.fillRect(0, 0, 2048, 1024)
    // Generate procedural cloud patterns
    for (let i = 0; i < 200; i++) {
      const x = Math.random() * 2048
      const y = Math.random() * 1024
      const radius = 20 + Math.random() * 80
      const opacity = 0.15 + Math.random() * 0.25
      const grad = cctx.createRadialGradient(x, y, 0, x, y, radius)
      grad.addColorStop(0, `rgba(255, 255, 255, ${opacity})`)
      grad.addColorStop(1, 'rgba(255, 255, 255, 0)')
      cctx.fillStyle = grad
      cctx.beginPath()
      cctx.arc(x, y, radius, 0, Math.PI * 2)
      cctx.fill()
    }
    const cloudTexture = new THREE.CanvasTexture(cloudCanvas)
    const cloudGeo = new THREE.SphereGeometry(5.05, 64, 64)
    const cloudMat = new THREE.MeshPhongMaterial({
      map: cloudTexture,
      transparent: true,
      opacity: 0.4,
      depthWrite: false,
    })
    const clouds = new THREE.Mesh(cloudGeo, cloudMat)
    clouds.name = 'clouds'
    scene.add(clouds)
    cloudsRef.current = clouds

    // Build country objects for data lookup
    countryObjectsRef.current.clear()
    for (const r of REGIONS) {
      countryObjectsRef.current.set(r.id, {
        id: r.id,
        name: r.name,
        region: r,
        mesh: null,
      })
    }

    return () => {
      scene.remove(earth)
      scene.remove(atmosphere)
      scene.remove(clouds)
      earthGeo.dispose()
      earthMat.dispose()
      atmoGeo.dispose()
      atmoMat.dispose()
      cloudGeo.dispose()
      cloudMat.dispose()
      dayTexture.dispose()
      bumpTexture.dispose()
      nightTexture.dispose()
      cloudTexture.dispose()
    }
  }, [textures])

  // === UPDATE GLOBE COLORS BASED ON DATA MODE ===
  React.useEffect(() => {
    if (!earthRef.current || !snapshot) return
    const earthMat = earthRef.current.material as THREE.MeshPhongMaterial

    // For now, adjust emissive intensity based on outbreak severity
    const inf = snapshot.global.infectious
    const pop = snapshot.global.population
    const prevalence = inf / pop

    if (dataMode === 'outbreak' || dataMode === 'cases') {
      // Increase emissive on areas with more infections
      earthMat.emissiveIntensity = 0.8 + Math.min(2, prevalence * 100)
    } else {
      earthMat.emissiveIntensity = 0.8
    }
  }, [snapshot, dataMode])

  // === RENDER ===
  return (
    <div className="relative h-full w-full overflow-hidden bg-[#000005]" ref={mountRef}>
      {loading && (
        <div className="absolute inset-0 flex items-center justify-center text-sm text-white/50">
          <div className="flex flex-col items-center gap-3">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-white/20 border-t-white/80" />
            <span className="font-mono text-xs uppercase tracking-wider">Generating Earth textures…</span>
          </div>
        </div>
      )}

      {/* Data mode selector — top center */}
      <div className="absolute top-3 left-1/2 -translate-x-1/2 z-10 flex items-center gap-0.5 rounded-sm border border-white/10 bg-black/70 p-0.5 backdrop-blur">
        {(['population', 'density', 'mobility', 'healthcare', 'vaccination', 'outbreak', 'cases', 'deaths'] as DataMode[]).map((mode) => (
          <button
            key={mode}
            onClick={() => setDataMode(mode)}
            className={cn(
              'rounded-[2px] px-2 py-1 text-[9px] font-mono uppercase tracking-wider transition-colors',
              dataMode === mode
                ? 'bg-primary text-primary-foreground'
                : 'text-white/50 hover:text-white/80',
            )}
          >
            {mode}
          </button>
        ))}
      </div>

      {/* Country hover label */}
      {hoveredCountry && (
        <div className="absolute bottom-12 left-1/2 -translate-x-1/2 z-10 rounded-sm border border-white/20 bg-black/80 px-4 py-2 text-center backdrop-blur">
          <div className="text-sm font-semibold text-white">{REGIONS_BY_ID[hoveredCountry]?.name ?? hoveredCountry}</div>
          {REGIONS_BY_ID[hoveredCountry] && (
            <div className="text-[10px] text-white/50">
              pop {(REGIONS_BY_ID[hoveredCountry].population / 1e6).toFixed(1)}M · age {REGIONS_BY_ID[hoveredCountry].medianAge} · {REGIONS_BY_ID[hoveredCountry].bedsPer1000.toFixed(1)} beds/1k
            </div>
          )}
        </div>
      )}

      {/* Controls hint */}
      <div className="absolute bottom-3 right-3 z-10 text-[9px] text-white/30">
        Drag to rotate · Scroll to zoom · Click country to select
      </div>

      {/* Simulated data watermark */}
      <div className="absolute top-3 right-3 z-10 rounded-sm border border-amber-500/30 bg-amber-950/40 px-2 py-1 text-[10px] font-mono uppercase tracking-wider text-amber-200/80 backdrop-blur">
        Simulated data · Synthetic population
      </div>
    </div>
  )
}

// === HELPER FUNCTIONS ===

function createStarfield(scene: THREE.Scene): void {
  const starGeo = new THREE.BufferGeometry()
  const starCount = 5000
  const positions = new Float32Array(starCount * 3)
  const colors = new Float32Array(starCount * 3)

  for (let i = 0; i < starCount; i++) {
    const r = 100 + Math.random() * 200
    const theta = Math.random() * Math.PI * 2
    const phi = Math.acos(Math.random() * 2 - 1)
    positions[i * 3] = r * Math.sin(phi) * Math.cos(theta)
    positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta)
    positions[i * 3 + 2] = r * Math.cos(phi)

    const intensity = 0.3 + Math.random() * 0.7
    colors[i * 3] = intensity
    colors[i * 3 + 1] = intensity
    colors[i * 3 + 2] = intensity * (0.8 + Math.random() * 0.2)
  }

  starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  starGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3))

  const starMat = new THREE.PointsMaterial({
    size: 0.5,
    vertexColors: true,
    transparent: true,
    opacity: 0.8,
    sizeAttenuation: true,
  })

  const stars = new THREE.Points(starGeo, starMat)
  scene.add(stars)
}

/** Find the nearest country to a given lng/lat by centroid distance */
function findNearestCountry(lng: number, lat: number): string | null {
  let minDist = Infinity
  let nearest: string | null = null
  for (const r of REGIONS) {
    const dLng = r.lng - lng
    const dLat = r.lat - lat
    const dist = dLng * dLng + dLat * dLat
    if (dist < minDist) {
      minDist = dist
      nearest = r.id
    }
  }
  // Only return if within reasonable distance (~15°)
  if (minDist < 225) return nearest
  return null
}
