'use client'

import * as React from 'react'
import * as THREE from 'three'
import { useEpiLab, REGIONS, REGIONS_BY_ID } from '@/lib/sim/store'
import { cn } from '@/lib/utils'

export type DataMode = 'population' | 'density' | 'mobility' | 'healthcare' | 'vaccination' | 'outbreak' | 'cases' | 'deaths'

interface Globe3DProps {
  width: number
  height: number
}

const TEXTURE_URLS = {
  day: '/earth-blue-marble.jpg',
  night: '/earth-night.jpg',
  bump: '/earth-topology.jpg',
  specular: '/earth-water.jpg',
  clouds: '/earth-clouds.jpg',
}

export function Globe3D({ width, height }: Globe3DProps) {
  const mountRef = React.useRef<HTMLDivElement>(null)
  const sceneRef = React.useRef<THREE.Scene | null>(null)
  const rendererRef = React.useRef<THREE.WebGLRenderer | null>(null)
  const cameraRef = React.useRef<THREE.PerspectiveCamera | null>(null)
  const earthGroupRef = React.useRef<THREE.Group | null>(null)
  const earthRef = React.useRef<THREE.Mesh | null>(null)
  const cloudsRef = React.useRef<THREE.Mesh | null>(null)
  const clouds2Ref = React.useRef<THREE.Mesh | null>(null)
  const raycasterRef = React.useRef<THREE.Raycaster>(new THREE.Raycaster())
  const clockRef = React.useRef<THREE.Clock>(new THREE.Clock())

  const [isDragging, setIsDragging] = React.useState(false)
  const dragStartRef = React.useRef<{ x: number; y: number }>({ x: 0, y: 0 })
  const rotationRef = React.useRef<{ x: number; y: number }>({ x: 0, y: -0.35 })
  const rotationVelocityRef = React.useRef<{ x: number; y: number }>({ x: 0.0004, y: 0 })
  const zoomRef = React.useRef<number>(1)
  const targetZoomRef = React.useRef<number>(1)

  const snapshot = useEpiLab((s) => s.snapshot)
  const selectRegion = useEpiLab((s) => s.selectRegion)
  const [dataMode, setDataMode] = React.useState<DataMode>('population')
  const [hoveredCountry, setHoveredCountry] = React.useState<string | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [textures, setTextures] = React.useState<{
    day: THREE.Texture; night: THREE.Texture; bump: THREE.Texture
    specular: THREE.Texture; clouds: THREE.Texture
  } | null>(null)

  // === COUNTRY PICKING ===
  const checkHover = React.useCallback((e: MouseEvent, camera: THREE.PerspectiveCamera) => {
    const renderer = rendererRef.current; if (!renderer || !earthGroupRef.current) return
    const rect = renderer.domElement.getBoundingClientRect()
    const mouse = new THREE.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1,
    )
    raycasterRef.current.setFromCamera(mouse, camera)
    const intersects = raycasterRef.current.intersectObject(earthGroupRef.current, true)
    for (const hit of intersects) {
      if (hit.object.name === 'earth') {
        const point = hit.point.clone()
        point.applyMatrix4(earthGroupRef.current.matrixWorld.clone().invert())
        const lat = Math.asin(point.y / 5) * (180 / Math.PI)
        const lng = Math.atan2(point.z, point.x) * (180 / Math.PI) - (rotationRef.current.x * 180 / Math.PI)
        setHoveredCountry(findNearestCountry(lng, lat)); return
      }
    }
    setHoveredCountry(null)
  }, [])

  const checkClick = React.useCallback((e: MouseEvent, camera: THREE.PerspectiveCamera) => {
    const renderer = rendererRef.current; if (!renderer || !earthGroupRef.current) return
    const rect = renderer.domElement.getBoundingClientRect()
    const mouse = new THREE.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1,
    )
    raycasterRef.current.setFromCamera(mouse, camera)
    const intersects = raycasterRef.current.intersectObject(earthGroupRef.current, true)
    for (const hit of intersects) {
      if (hit.object.name === 'earth') {
        const point = hit.point.clone()
        point.applyMatrix4(earthGroupRef.current.matrixWorld.clone().invert())
        const lat = Math.asin(point.y / 5) * (180 / Math.PI)
        const lng = Math.atan2(point.z, point.x) * (180 / Math.PI) - (rotationRef.current.x * 180 / Math.PI)
        const cid = findNearestCountry(lng, lat); if (cid) selectRegion(cid); return
      }
    }
  }, [selectRegion])

  // === LOAD TEXTURES ===
  React.useEffect(() => {
    const loader = new THREE.TextureLoader()
    Promise.all([
      loadTexture(loader, TEXTURE_URLS.day),
      loadTexture(loader, TEXTURE_URLS.night),
      loadTexture(loader, TEXTURE_URLS.bump),
      loadTexture(loader, TEXTURE_URLS.specular),
      loadTexture(loader, TEXTURE_URLS.clouds),
    ]).then(([day, night, bump, specular, clouds]) => {
      day.colorSpace = THREE.SRGBColorSpace
      night.colorSpace = THREE.SRGBColorSpace
      clouds.colorSpace = THREE.SRGBColorSpace
      const maxAniso = rendererRef.current?.capabilities.getMaxAnisotropy() ?? 16
      ;[day, night, bump, specular, clouds].forEach(t => {
        t.anisotropy = maxAniso; t.wrapS = THREE.RepeatWrapping
        t.minFilter = THREE.LinearMipmapLinearFilter
        t.magFilter = THREE.LinearFilter
        t.generateMipmaps = true
      })
      setTextures({ day, night, bump, specular, clouds })
      setLoading(false)
    }).catch(err => { console.error('Failed to load Earth textures:', err); setLoading(false) })
  }, [])

  // === INIT SCENE ===
  React.useEffect(() => {
    if (!mountRef.current || width === 0 || height === 0) return

    const scene = new THREE.Scene()
    scene.background = new THREE.Color('#000002')
    sceneRef.current = scene

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 5000)
    camera.position.set(0, 0, 16)
    cameraRef.current = camera

    // High-quality renderer with max antialiasing
    const renderer = new THREE.WebGLRenderer({
      antialias: true, alpha: false, powerPreference: 'high-performance',
      stencil: false, depth: true,
    })
    renderer.setSize(width, height)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.2
    renderer.outputColorSpace = THREE.SRGBColorSpace
    mountRef.current.appendChild(renderer.domElement)
    rendererRef.current = renderer

    // === REALISTIC LIGHTING ===
    // Sun: warm, intense, positioned like real sunlight
    const sunLight = new THREE.DirectionalLight(0xfff4e0, 3.0)
    sunLight.position.set(15, 5, 10)
    sunLight.intensity = 3.0
    scene.add(sunLight)

    // Ambient: very dark, cool blue (simulates starlight)
    const ambient = new THREE.AmbientLight(0x1a2233, 0.15)
    scene.add(ambient)

    // Atmosphere bounce light: soft blue from behind (simulates atmospheric scattering on dark side)
    const atmoBounce = new THREE.DirectionalLight(0x3a5a8a, 0.3)
    atmoBounce.position.set(-12, 0, -8)
    scene.add(atmoBounce)

    // Subtle hemisphere light for fill
    const hemiLight = new THREE.HemisphereLight(0x4477aa, 0x081020, 0.15)
    scene.add(hemiLight)

    // === STARFIELD ===
    createStarfield(scene, 12000)

    // === EARTH GROUP ===
    const earthGroup = new THREE.Group()
    earthGroup.rotation.x = -0.35
    earthGroup.name = 'earthGroup'
    scene.add(earthGroup)
    earthGroupRef.current = earthGroup

    // === ANIMATION LOOP ===
    let frameId = 0
    const animate = () => {
      frameId = requestAnimationFrame(animate)
      const dt = clockRef.current.getDelta()

      if (!isDragging) {
        rotationRef.current.x += rotationVelocityRef.current.x
        rotationRef.current.y += rotationVelocityRef.current.y
        rotationVelocityRef.current.x *= 0.95
        rotationVelocityRef.current.y *= 0.95
        if (Math.abs(rotationVelocityRef.current.x) < 0.0002) rotationVelocityRef.current.x = 0.0002
      }

      // Smooth zoom
      zoomRef.current += (targetZoomRef.current - zoomRef.current) * 0.1
      camera.position.z = 16 / zoomRef.current

      if (earthGroupRef.current) {
        earthGroupRef.current.rotation.y = rotationRef.current.x
        earthGroupRef.current.rotation.x = Math.max(-1.4, Math.min(1.4, rotationRef.current.y))
      }

      // Clouds rotate at slightly different speeds for parallax effect
      if (cloudsRef.current) {
        cloudsRef.current.rotation.y = rotationRef.current.x * 1.06
        // Subtle cloud drift
        const t = clockRef.current.elapsedTime
        cloudsRef.current.rotation.x = rotationRef.current.y + Math.sin(t * 0.02) * 0.003
      }
      if (clouds2Ref.current) {
        clouds2Ref.current.rotation.y = rotationRef.current.x * 1.12
        clouds2Ref.current.rotation.x = rotationRef.current.y - Math.sin(clockRef.current.elapsedTime * 0.015) * 0.002
      }

      renderer.render(scene, camera)
    }
    animate()

    // === INTERACTION ===
    const canvas = renderer.domElement
    canvas.style.touchAction = 'none'

    const onPointerDown = (e: PointerEvent) => {
      setIsDragging(true)
      dragStartRef.current = { x: e.clientX, y: e.clientY }
      rotationVelocityRef.current = { x: 0, y: 0 }
      canvas.setPointerCapture(e.pointerId)
    }
    const onPointerMove = (e: PointerEvent) => {
      if (isDragging) {
        const dx = e.clientX - dragStartRef.current.x
        const dy = e.clientY - dragStartRef.current.y
        rotationRef.current.x += dx * 0.005
        rotationRef.current.y += dy * 0.005
        rotationVelocityRef.current.x = dx * 0.005
        rotationVelocityRef.current.y = dy * 0.005
        dragStartRef.current = { x: e.clientX, y: e.clientY }
      } else { checkHover(e, camera) }
    }
    const onPointerUp = (e: PointerEvent) => {
      setIsDragging(false)
      try { canvas.releasePointerCapture(e.pointerId) } catch {}
    }
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      targetZoomRef.current = Math.max(0.4, Math.min(10, targetZoomRef.current + e.deltaY * 0.001))
    }
    const onClick = (e: MouseEvent) => { if (!isDragging) checkClick(e, camera) }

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
      if (mountRef.current && renderer.domElement) { try { mountRef.current.removeChild(renderer.domElement) } catch {} }
      renderer.dispose()
    }
  }, [width, height, isDragging, checkHover, checkClick])

  // === BUILD HIGH-QUALITY EARTH ===
  React.useEffect(() => {
    if (!textures || !sceneRef.current || !earthGroupRef.current) return

    const earthGroup = earthGroupRef.current
    earthGroup.clear()

    // === EARTH — ultra-detailed sphere ===
    const earthGeo = new THREE.SphereGeometry(5, 512, 512)
    const earthMat = new THREE.MeshPhongMaterial({
      map: textures.day,
      bumpMap: textures.bump,
      bumpScale: 0.15,        // Stronger terrain relief
      specularMap: textures.specular,
      specular: new THREE.Color(0x3a5a7a),
      shininess: 50,          // Shinier oceans for realistic reflections
      emissiveMap: textures.night,
      emissive: new THREE.Color(0xffcc88),
      emissiveIntensity: 0.45,
    })
    const earth = new THREE.Mesh(earthGeo, earthMat)
    earth.name = 'earth'
    earthGroup.add(earth)
    earthRef.current = earth

    // === INNER ATMOSPHERE — thin, bright blue at the surface ===
    const innerAtmoGeo = new THREE.SphereGeometry(5.05, 256, 256)
    const innerAtmoMat = new THREE.ShaderMaterial({
      uniforms: {
        glowColor: { value: new THREE.Color(0x88bbff) },
        power: { value: 4.0 },
        intensity: { value: 0.8 },
      },
      vertexShader: `
        varying vec3 vNormal;
        varying vec3 vPos;
        void main() {
          vNormal = normalize(normalMatrix * normal);
          vPos = normalize((modelViewMatrix * vec4(position, 1.0)).xyz);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 glowColor;
        uniform float power;
        uniform float intensity;
        varying vec3 vNormal;
        varying vec3 vPos;
        void main() {
          float fresnel = 1.0 - abs(dot(vNormal, -vPos));
          fresnel = pow(fresnel, power);
          gl_FragColor = vec4(glowColor, fresnel * intensity);
        }
      `,
      blending: THREE.AdditiveBlending,
      side: THREE.FrontSide,
      transparent: true,
      depthWrite: false,
    })
    const innerAtmo = new THREE.Mesh(innerAtmoGeo, innerAtmoMat)
    innerAtmo.name = 'innerAtmo'
    earthGroup.add(innerAtmo)

    // === OUTER ATMOSPHERE — broad, deep blue glow ===
    const outerAtmoGeo = new THREE.SphereGeometry(5.4, 256, 256)
    const outerAtmoMat = new THREE.ShaderMaterial({
      uniforms: {
        glowColor: { value: new THREE.Color(0x4477cc) },
        power: { value: 2.5 },
        intensity: { value: 1.2 },
      },
      vertexShader: innerAtmoMat.vertexShader,
      fragmentShader: innerAtmoMat.fragmentShader,
      blending: THREE.AdditiveBlending,
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
    })
    const outerAtmo = new THREE.Mesh(outerAtmoGeo, outerAtmoMat)
    outerAtmo.name = 'outerAtmo'
    earthGroup.add(outerAtmo)

    // === CLOUD LAYER 1 — main clouds ===
    const cloud1Geo = new THREE.SphereGeometry(5.03, 256, 256)
    const cloud1Mat = new THREE.MeshLambertMaterial({
      map: textures.clouds,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    })
    const clouds1 = new THREE.Mesh(cloud1Geo, cloud1Mat)
    clouds1.name = 'clouds'
    earthGroup.add(clouds1)
    cloudsRef.current = clouds1

    // === CLOUD LAYER 2 — wispy upper atmosphere clouds ===
    const cloud2Geo = new THREE.SphereGeometry(5.06, 128, 128)
    const cloud2Mat = new THREE.MeshLambertMaterial({
      map: textures.clouds,
      transparent: true,
      opacity: 0.25,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
    const clouds2 = new THREE.Mesh(cloud2Geo, cloud2Mat)
    clouds2.name = 'clouds2'
    earthGroup.add(clouds2)
    clouds2Ref.current = clouds2

    // === OUTBREAK MARKERS ===
    const markersGeo = new THREE.BufferGeometry()
    const markersMat = new THREE.PointsMaterial({
      size: 0.25,
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
      sizeAttenuation: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    const markers = new THREE.Points(markersGeo, markersMat)
    markers.name = 'markers'
    earthGroup.add(markers)

    return () => {
      earthGroup.clear()
      earthGeo.dispose(); earthMat.dispose()
      innerAtmoGeo.dispose(); innerAtmoMat.dispose()
      outerAtmoGeo.dispose(); outerAtmoMat.dispose()
      cloud1Geo.dispose(); cloud1Mat.dispose()
      cloud2Geo.dispose(); cloud2Mat.dispose()
      markersGeo.dispose(); markersMat.dispose()
    }
  }, [textures])

  // === UPDATE OUTBREAK MARKERS ===
  React.useEffect(() => {
    if (!snapshot || !earthGroupRef.current) return
    const markers = earthGroupRef.current.getObjectByName('markers') as THREE.Points | null
    if (!markers) return

    const positions: number[] = []
    const colors: number[] = []
    for (const r of REGIONS) {
      const rs = snapshot.regions[r.id]
      if (!rs || rs.I < 1) continue
      const latRad = r.lat * Math.PI / 180
      const lngRad = r.lng * Math.PI / 180
      const radius = 5.04
      positions.push(
        radius * Math.cos(latRad) * Math.cos(lngRad),
        radius * Math.sin(latRad),
        radius * Math.cos(latRad) * Math.sin(lngRad),
      )
      const prev = rs.I / r.population
      const intensity = Math.min(1, Math.log10(prev * 1e6 + 1) / 5)
      colors.push(1.0, 1.0 - intensity * 0.8, 1.0 - intensity)
    }
    markers.geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    markers.geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
    markers.geometry.attributes.position.needsUpdate = true

    if (earthRef.current) {
      const mat = earthRef.current.material as THREE.MeshPhongMaterial
      const prev = snapshot.global.infectious / snapshot.global.population
      mat.emissiveIntensity = 0.3 + Math.min(1.5, prev * 200)
    }
  }, [snapshot])

  // === RENDER ===
  return (
    <div className="relative h-full w-full overflow-hidden bg-[#000002]" ref={mountRef}>
      {loading && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#000002]">
          <div className="flex flex-col items-center gap-4">
            <div className="relative h-16 w-16">
              <div className="absolute inset-0 animate-spin rounded-full border-2 border-white/10 border-t-blue-400" style={{ animationDuration: '1.2s' }} />
              <div className="absolute inset-3 rounded-full bg-blue-900/40" />
            </div>
            <span className="font-mono text-xs uppercase tracking-wider text-white/50">Loading Earth textures…</span>
          </div>
        </div>
      )}

      {/* Data mode selector */}
      <div className="absolute top-3 left-1/2 -translate-x-1/2 z-10 flex items-center gap-0.5 rounded-sm border border-white/10 bg-black/70 p-0.5 backdrop-blur">
        {(['population', 'density', 'mobility', 'healthcare', 'vaccination', 'outbreak', 'cases', 'deaths'] as DataMode[]).map((mode) => (
          <button key={mode} onClick={() => setDataMode(mode)}
            className={cn('rounded-[2px] px-2 py-1 text-[9px] font-mono uppercase tracking-wider transition-colors',
              dataMode === mode ? 'bg-primary text-primary-foreground' : 'text-white/40 hover:text-white/70')}>
            {mode}
          </button>
        ))}
      </div>

      {/* Country hover label */}
      {hoveredCountry && REGIONS_BY_ID[hoveredCountry] && (
        <div className="absolute bottom-12 left-1/2 -translate-x-1/2 z-10 rounded-sm border border-white/20 bg-black/85 px-4 py-2 text-center backdrop-blur">
          <div className="text-sm font-semibold text-white">{REGIONS_BY_ID[hoveredCountry].name}</div>
          <div className="text-[10px] text-white/50">pop {(REGIONS_BY_ID[hoveredCountry].population / 1e6).toFixed(1)}M · age {REGIONS_BY_ID[hoveredCountry].medianAge} · {REGIONS_BY_ID[hoveredCountry].bedsPer1000.toFixed(1)} beds/1k</div>
        </div>
      )}

      <div className="absolute bottom-3 right-3 z-10 text-[9px] text-white/25">Drag to rotate · Scroll to zoom · Click country to select</div>
      <div className="absolute top-3 right-3 z-10 rounded-sm border border-amber-500/30 bg-amber-950/40 px-2 py-1 text-[10px] font-mono uppercase tracking-wider text-amber-200/80 backdrop-blur">Simulated data · Synthetic population</div>
    </div>
  )
}

function loadTexture(loader: THREE.TextureLoader, url: string): Promise<THREE.Texture> {
  return new Promise((resolve, reject) => { loader.load(url, resolve, undefined, reject) })
}

function createStarfield(scene: THREE.Scene, count: number): void {
  // Main star field — small distant stars
  const geo = new THREE.BufferGeometry()
  const positions = new Float32Array(count * 3)
  const colors = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) {
    const r = 200 + Math.random() * 800
    const theta = Math.random() * Math.PI * 2
    const phi = Math.acos(Math.random() * 2 - 1)
    positions[i * 3] = r * Math.sin(phi) * Math.cos(theta)
    positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta)
    positions[i * 3 + 2] = r * Math.cos(phi)
    const t = Math.random()
    if (t < 0.5) { colors[i*3]=0.85+Math.random()*0.15; colors[i*3+1]=0.9+Math.random()*0.1; colors[i*3+2]=1.0 }
    else if (t < 0.8) { colors[i*3]=1.0; colors[i*3+1]=0.92; colors[i*3+2]=0.82 }
    else { colors[i*3]=1.0; colors[i*3+1]=0.6+Math.random()*0.2; colors[i*3+2]=0.35+Math.random()*0.15 }
  }
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  const mat = new THREE.PointsMaterial({
    size: 0.8, vertexColors: true, transparent: true, opacity: 0.85,
    sizeAttenuation: true, blending: THREE.AdditiveBlending, depthWrite: false,
  })
  scene.add(new THREE.Points(geo, mat))

  // Bright foreground stars — fewer, larger, more visible
  const brightGeo = new THREE.BufferGeometry()
  const brightPos = new Float32Array(200 * 3)
  const brightCol = new Float32Array(200 * 3)
  for (let i = 0; i < 200; i++) {
    const r = 150 + Math.random() * 300
    const theta = Math.random() * Math.PI * 2
    const phi = Math.acos(Math.random() * 2 - 1)
    brightPos[i * 3] = r * Math.sin(phi) * Math.cos(theta)
    brightPos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta)
    brightPos[i * 3 + 2] = r * Math.cos(phi)
    brightCol[i * 3] = 0.9 + Math.random() * 0.1
    brightCol[i * 3 + 1] = 0.92 + Math.random() * 0.08
    brightCol[i * 3 + 2] = 0.95 + Math.random() * 0.05
  }
  brightGeo.setAttribute('position', new THREE.BufferAttribute(brightPos, 3))
  brightGeo.setAttribute('color', new THREE.BufferAttribute(brightCol, 3))
  const brightMat = new THREE.PointsMaterial({
    size: 2.5, vertexColors: true, transparent: true, opacity: 1.0,
    sizeAttenuation: true, blending: THREE.AdditiveBlending, depthWrite: false,
  })
  scene.add(new THREE.Points(brightGeo, brightMat))

  // Milky Way band — subtle dense band of stars across the sky
  const mwGeo = new THREE.BufferGeometry()
  const mwPos = new Float32Array(5000 * 3)
  const mwCol = new Float32Array(5000 * 3)
  for (let i = 0; i < 5000; i++) {
    const r = 400 + Math.random() * 600
    const bandAngle = Math.random() * Math.PI * 2
    const bandWidth = (Math.random() - 0.5) * 0.4 // narrow band
    const theta = bandAngle
    const phi = Math.PI / 2 + bandWidth
    mwPos[i * 3] = r * Math.sin(phi) * Math.cos(theta)
    mwPos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta)
    mwPos[i * 3 + 2] = r * Math.cos(phi)
    const brightness = 0.3 + Math.random() * 0.4
    mwCol[i * 3] = brightness * 0.9
    mwCol[i * 3 + 1] = brightness * 0.85
    mwCol[i * 3 + 2] = brightness
  }
  mwGeo.setAttribute('position', new THREE.BufferAttribute(mwPos, 3))
  mwGeo.setAttribute('color', new THREE.BufferAttribute(mwCol, 3))
  const mwMat = new THREE.PointsMaterial({
    size: 0.4, vertexColors: true, transparent: true, opacity: 0.5,
    sizeAttenuation: true, blending: THREE.AdditiveBlending, depthWrite: false,
  })
  scene.add(new THREE.Points(mwGeo, mwMat))
}

function findNearestCountry(lng: number, lat: number): string | null {
  let minDist = Infinity; let nearest: string | null = null
  for (const r of REGIONS) {
    const dLng = r.lng - lng; const dLat = r.lat - lat
    const dist = dLng * dLng + dLat * dLat
    if (dist < minDist) { minDist = dist; nearest = r.id }
  }
  return minDist < 225 ? nearest : null
}
