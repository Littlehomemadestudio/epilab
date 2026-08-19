'use client'

import * as React from 'react'
import * as THREE from 'three'
import { useEpiLab, REGIONS, REGIONS_BY_ID } from '@/lib/sim/store'

interface Globe3DProps {
  width: number
  height: number
}

const TEXTURE_URLS = {
  day: '/earth-blue-marble.jpg',
  night: '/earth-night.jpg',
  bump: '/earth-topology.png',
  specular: '/earth-water.png',
  clouds: '/earth-clouds.png',
}

// Atmosphere shader strings (defined outside component so they're stable)
const ATMO_VERT = `
  varying vec3 vNormal;
  varying vec3 vPos;
  void main() {
    vNormal = normalize(normalMatrix * normal);
    vPos = normalize((modelViewMatrix * vec4(position, 1.0)).xyz);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`
const ATMO_FRAG = `
  uniform vec3 glow;
  uniform float power;
  uniform float intensity;
  varying vec3 vNormal;
  varying vec3 vPos;
  void main() {
    float fresnel = 1.0 - abs(dot(vNormal, -vPos));
    fresnel = pow(fresnel, power);
    gl_FragColor = vec4(glow, fresnel * intensity);
  }
`

export function Globe3D({ width, height }: Globe3DProps) {
  const mountRef = React.useRef<HTMLDivElement>(null)
  const rendererRef = React.useRef<THREE.WebGLRenderer | null>(null)
  const earthGroupRef = React.useRef<THREE.Group | null>(null)
  const earthRef = React.useRef<THREE.Mesh | null>(null)
  const raycasterRef = React.useRef<THREE.Raycaster>(new THREE.Raycaster())
  const clockRef = React.useRef<THREE.Clock>(new THREE.Clock())
  const animationRef = React.useRef<boolean>(true)
  const cameraRef = React.useRef<THREE.PerspectiveCamera | null>(null)

  // Interaction state in refs (so the animation loop never needs React re-renders)
  const isDraggingRef = React.useRef(false)
  const dragStartRef = React.useRef({ x: 0, y: 0 })
  const rotationRef = React.useRef({ x: 0, y: -0.35 })
  const rotationVelRef = React.useRef({ x: 0.0003, y: 0 })
  const targetZoomRef = React.useRef(1)
  const currentZoomRef = React.useRef(1)

  const snapshot = useEpiLab((s) => s.snapshot)
  const selectRegion = useEpiLab((s) => s.selectRegion)
  const [hoveredCountry, setHoveredCountry] = React.useState<string | null>(null)
  const [loading, setLoading] = React.useState(true)

  // === INIT SCENE + GLOBE (runs once on mount) ===
  React.useEffect(() => {
    if (!mountRef.current || width === 0 || height === 0) return

    const scene = new THREE.Scene()
    scene.background = new THREE.Color('#000003')

    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 5000)
    camera.position.set(0, 0, 16)
    cameraRef.current = camera

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
    renderer.setSize(width, height)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.25
    renderer.outputColorSpace = THREE.SRGBColorSpace
    mountRef.current.appendChild(renderer.domElement)
    rendererRef.current = renderer

    // === LIGHTING ===
    const sun = new THREE.DirectionalLight(0xfff5e6, 3.2)
    sun.position.set(15, 5, 10)
    scene.add(sun)
    scene.add(new THREE.AmbientLight(0x1a2233, 0.12))
    const rim = new THREE.DirectionalLight(0x3a5a8a, 0.35)
    rim.position.set(-12, 0, -8)
    scene.add(rim)
    scene.add(new THREE.HemisphereLight(0x4477aa, 0x081020, 0.12))

    // === STARS ===
    createStars(scene)

    // === EARTH GROUP ===
    const earthGroup = new THREE.Group()
    earthGroup.rotation.x = -0.35
    earthGroup.name = 'earthGroup'
    scene.add(earthGroup)
    earthGroupRef.current = earthGroup

    // === ANIMATION LOOP ===
    animationRef.current = true
    const animate = () => {
      if (!animationRef.current) return
      requestAnimationFrame(animate)
      const t = clockRef.current.getElapsedTime()

      // Inertial rotation
      if (!isDraggingRef.current) {
        rotationRef.current.x += rotationVelRef.current.x
        rotationRef.current.y += rotationVelRef.current.y
        rotationVelRef.current.x *= 0.95
        rotationVelRef.current.y *= 0.95
        if (Math.abs(rotationVelRef.current.x) < 0.00015) rotationVelRef.current.x = 0.00015
      }

      // Smooth zoom
      currentZoomRef.current += (targetZoomRef.current - currentZoomRef.current) * 0.1
      camera.position.z = 16 / currentZoomRef.current

      // Apply rotation
      earthGroup.rotation.y = rotationRef.current.x
      earthGroup.rotation.x = Math.max(-1.4, Math.min(1.4, rotationRef.current.y))

      // Cloud drift
      const clouds = earthGroup.getObjectByName('clouds')
      if (clouds) { clouds.rotation.y = rotationRef.current.x * 1.06; clouds.rotation.x = rotationRef.current.y + Math.sin(t * 0.02) * 0.002 }

      renderer.render(scene, camera)
    }
    animate()

    // === INTERACTION ===
    const canvas = renderer.domElement
    canvas.style.touchAction = 'none'
    canvas.style.cursor = 'grab'

    const getMouseNDC = (e: MouseEvent | PointerEvent) => {
      const rect = canvas.getBoundingClientRect()
      return new THREE.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1,
      )
    }

    const pickCountry = (mouse: THREE.Vector2) => {
      if (!earthGroupRef.current) return null
      raycasterRef.current.setFromCamera(mouse, camera)
      const hits = raycasterRef.current.intersectObject(earthGroupRef.current, true)
      for (const h of hits) {
        if (h.object.name === 'earth') {
          // Transform world hit point into the Earth's local (unrotated) space
          const p = h.point.clone()
          p.applyMatrix4(earthGroupRef.current.matrixWorld.clone().invert())
          // In Three.js SphereGeometry UV mapping:
          //   +X axis = longitude 0° (Greenwich)
          //   +Z axis = longitude -90° (Americas)
          //   -X axis = longitude 180°
          //   -Z axis = longitude +90° (Asia)
          // So longitude = atan2(-z, x)
          const lat = Math.asin(Math.max(-1, Math.min(1, p.y / 5))) * (180 / Math.PI)
          const lng = Math.atan2(-p.z, p.x) * (180 / Math.PI)
          return findNearestCountry(lng, lat)
        }
      }
      return null
    }

    let lastClickTime = 0
    let dragMoved = false

    const onPointerDown = (e: PointerEvent) => {
      isDraggingRef.current = true
      dragMoved = false
      dragStartRef.current = { x: e.clientX, y: e.clientY }
      rotationVelRef.current = { x: 0, y: 0 }
      canvas.style.cursor = 'grabbing'
      canvas.setPointerCapture(e.pointerId)
    }

    const onPointerMove = (e: PointerEvent) => {
      if (isDraggingRef.current) {
        const dx = e.clientX - dragStartRef.current.x
        const dy = e.clientY - dragStartRef.current.y
        if (Math.abs(dx) > 2 || Math.abs(dy) > 2) dragMoved = true
        rotationRef.current.x += dx * 0.005
        rotationRef.current.y += dy * 0.005
        rotationVelRef.current.x = dx * 0.005
        rotationVelRef.current.y = dy * 0.005
        dragStartRef.current = { x: e.clientX, y: e.clientY }
      } else {
        const mouse = getMouseNDC(e)
        const cid = pickCountry(mouse)
        setHoveredCountry(cid)
      }
    }

    const onPointerUp = (e: PointerEvent) => {
      isDraggingRef.current = false
      canvas.style.cursor = 'grab'
      try { canvas.releasePointerCapture(e.pointerId) } catch {}

      if (!dragMoved && Date.now() - lastClickTime > 200) {
        lastClickTime = Date.now()
        const mouse = getMouseNDC(e)
        const cid = pickCountry(mouse)
        if (cid) selectRegion(cid)
      }
    }

    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      targetZoomRef.current = Math.max(0.4, Math.min(12, targetZoomRef.current + e.deltaY * 0.001))
    }

    canvas.addEventListener('pointerdown', onPointerDown)
    canvas.addEventListener('pointermove', onPointerMove)
    canvas.addEventListener('pointerup', onPointerUp)
    canvas.addEventListener('wheel', onWheel, { passive: false })

    // === LOAD TEXTURES AND BUILD EARTH ===
    const loader = new THREE.TextureLoader()
    Promise.all([
      loadTex(loader, TEXTURE_URLS.day),
      loadTex(loader, TEXTURE_URLS.night),
      loadTex(loader, TEXTURE_URLS.bump),
      loadTex(loader, TEXTURE_URLS.specular),
      loadTex(loader, TEXTURE_URLS.clouds),
    ]).then(([day, night, bump, specular, clouds]) => {
      day.colorSpace = THREE.SRGBColorSpace
      night.colorSpace = THREE.SRGBColorSpace
      clouds.colorSpace = THREE.SRGBColorSpace
      const maxAniso = renderer.capabilities.getMaxAnisotropy()
      ;[day, night, bump, specular, clouds].forEach(t => {
        t.anisotropy = maxAniso
        t.wrapS = THREE.RepeatWrapping
        t.minFilter = THREE.LinearMipmapLinearFilter
        t.generateMipmaps = true
      })

      // Build the Earth mesh with all textures
      earthGroup.clear()

      // EARTH — 512-segment sphere for ultra-smooth surface
      const earthGeo = new THREE.SphereGeometry(5, 512, 512)
      const earthMat = new THREE.MeshPhongMaterial({
        map: day, bumpMap: bump, bumpScale: 0.2,
        specularMap: specular, specular: new THREE.Color(0x3a5a7a), shininess: 60,
        emissiveMap: night, emissive: new THREE.Color(0xffcc88), emissiveIntensity: 0.4,
      })
      const earth = new THREE.Mesh(earthGeo, earthMat)
      earth.name = 'earth'
      earthGroup.add(earth)
      earthRef.current = earth

      // INNER ATMOSPHERE
      const atmo1 = new THREE.Mesh(
        new THREE.SphereGeometry(5.06, 256, 256),
        new THREE.ShaderMaterial({
          uniforms: { glow: { value: new THREE.Color(0x88bbff) }, power: { value: 4.0 }, intensity: { value: 0.6 } },
          vertexShader: ATMO_VERT, fragmentShader: ATMO_FRAG,
          blending: THREE.AdditiveBlending, side: THREE.FrontSide, transparent: true, depthWrite: false,
        })
      )
      atmo1.name = 'innerAtmo'
      earthGroup.add(atmo1)

      // OUTER ATMOSPHERE
      const atmo2 = new THREE.Mesh(
        new THREE.SphereGeometry(5.4, 256, 256),
        new THREE.ShaderMaterial({
          uniforms: { glow: { value: new THREE.Color(0x4477cc) }, power: { value: 2.5 }, intensity: { value: 1.2 } },
          vertexShader: ATMO_VERT, fragmentShader: ATMO_FRAG,
          blending: THREE.AdditiveBlending, side: THREE.BackSide, transparent: true, depthWrite: false,
        })
      )
      atmo2.name = 'outerAtmo'
      earthGroup.add(atmo2)

      // CLOUDS
      const cloudsMesh = new THREE.Mesh(
        new THREE.SphereGeometry(5.03, 256, 256),
        new THREE.MeshLambertMaterial({ map: clouds, transparent: true, opacity: 0.18, depthWrite: false })
      )
      cloudsMesh.name = 'clouds'
      earthGroup.add(cloudsMesh)

      // OUTBREAK MARKERS
      const markers = new THREE.Points(
        new THREE.BufferGeometry(),
        new THREE.PointsMaterial({ size: 0.25, vertexColors: true, transparent: true, opacity: 0.9, sizeAttenuation: true, blending: THREE.AdditiveBlending, depthWrite: false })
      )
      markers.name = 'markers'
      earthGroup.add(markers)

      setLoading(false)
    }).catch(err => { console.error('Texture load failed:', err); setLoading(false) })

    // === CLEANUP ===
    return () => {
      animationRef.current = false
      canvas.removeEventListener('pointerdown', onPointerDown)
      canvas.removeEventListener('pointermove', onPointerMove)
      canvas.removeEventListener('pointerup', onPointerUp)
      canvas.removeEventListener('wheel', onWheel)
      if (mountRef.current && canvas) { try { mountRef.current.removeChild(canvas) } catch {} }
      renderer.dispose()
    }
  }, [width, height, selectRegion])

  // === UPDATE MARKERS FROM SIM ===
  React.useEffect(() => {
    if (!snapshot || !earthGroupRef.current) return
    const markers = earthGroupRef.current.getObjectByName('markers') as THREE.Points | null
    if (!markers) return
    const pos: number[] = []; const col: number[] = []
    for (const r of REGIONS) {
      const rs = snapshot.regions[r.id]
      if (!rs || rs.I < 1) continue
      const latRad = r.lat * Math.PI / 180; const lngRad = r.lng * Math.PI / 180
      pos.push(5.04 * Math.cos(latRad) * Math.cos(lngRad), 5.04 * Math.sin(latRad), 5.04 * Math.cos(latRad) * Math.sin(lngRad))
      const intensity = Math.min(1, Math.log10(rs.I / r.population * 1e6 + 1) / 5)
      col.push(1.0, 1.0 - intensity * 0.8, 1.0 - intensity)
    }
    markers.geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    markers.geometry.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
    if (earthRef.current) {
      const mat = earthRef.current.material as THREE.MeshPhongMaterial
      mat.emissiveIntensity = 0.3 + Math.min(1.2, (snapshot.global.infectious / snapshot.global.population) * 200)
    }
  }, [snapshot])

  // === RENDER — clean, globe owns the screen, no overlay clutter ===
  return (
    <div className="relative h-full w-full overflow-hidden bg-[#000003]" ref={mountRef}>
      {loading && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-[#000003]">
          <div className="flex flex-col items-center gap-4">
            <div className="relative h-14 w-14">
              <div className="absolute inset-0 animate-spin rounded-full border-2 border-white/10 border-t-blue-400" style={{ animationDuration: '1.2s' }} />
              <div className="absolute inset-3 rounded-full bg-blue-900/40" />
            </div>
            <span className="font-mono text-xs uppercase tracking-wider text-white/40">Loading Earth…</span>
          </div>
        </div>
      )}

      {/* Only the hover label — no other overlays */}
      {hoveredCountry && REGIONS_BY_ID[hoveredCountry] && (
        <div className="pointer-events-none absolute bottom-4 left-1/2 z-20 -translate-x-1/2 rounded-sm border border-white/15 bg-black/80 px-3 py-1.5 text-center backdrop-blur">
          <div className="text-xs font-semibold text-white">{REGIONS_BY_ID[hoveredCountry].name}</div>
          <div className="text-[9px] text-white/40">
            pop {(REGIONS_BY_ID[hoveredCountry].population / 1e6).toFixed(1)}M · age {REGIONS_BY_ID[hoveredCountry].medianAge} · {REGIONS_BY_ID[hoveredCountry].bedsPer1000.toFixed(1)} beds/1k
          </div>
        </div>
      )}
    </div>
  )
}

// === Helpers ===
function loadTex(loader: THREE.TextureLoader, url: string): Promise<THREE.Texture> {
  return new Promise((res, rej) => loader.load(url, res, undefined, rej))
}

function createStars(scene: THREE.Scene): void {
  // Main star field
  const g1 = new THREE.BufferGeometry()
  const p1 = new Float32Array(12000 * 3), c1 = new Float32Array(12000 * 3)
  for (let i = 0; i < 12000; i++) {
    const r = 200 + Math.random() * 800, th = Math.random() * Math.PI * 2, ph = Math.acos(Math.random() * 2 - 1)
    p1[i*3] = r*Math.sin(ph)*Math.cos(th); p1[i*3+1] = r*Math.sin(ph)*Math.sin(th); p1[i*3+2] = r*Math.cos(ph)
    const t = Math.random()
    if (t < 0.5) { c1[i*3]=0.85+Math.random()*0.15; c1[i*3+1]=0.9+Math.random()*0.1; c1[i*3+2]=1.0 }
    else if (t < 0.8) { c1[i*3]=1.0; c1[i*3+1]=0.92; c1[i*3+2]=0.82 }
    else { c1[i*3]=1.0; c1[i*3+1]=0.6+Math.random()*0.2; c1[i*3+2]=0.35+Math.random()*0.15 }
  }
  g1.setAttribute('position', new THREE.BufferAttribute(p1, 3)); g1.setAttribute('color', new THREE.BufferAttribute(c1, 3))
  scene.add(new THREE.Points(g1, new THREE.PointsMaterial({ size: 0.8, vertexColors: true, transparent: true, opacity: 0.85, sizeAttenuation: true, blending: THREE.AdditiveBlending, depthWrite: false })))

  // Bright foreground stars
  const g2 = new THREE.BufferGeometry()
  const p2 = new Float32Array(200 * 3), c2 = new Float32Array(200 * 3)
  for (let i = 0; i < 200; i++) {
    const r = 150 + Math.random() * 300, th = Math.random() * Math.PI * 2, ph = Math.acos(Math.random() * 2 - 1)
    p2[i*3] = r*Math.sin(ph)*Math.cos(th); p2[i*3+1] = r*Math.sin(ph)*Math.sin(th); p2[i*3+2] = r*Math.cos(ph)
    c2[i*3] = 0.9+Math.random()*0.1; c2[i*3+1] = 0.92+Math.random()*0.08; c2[i*3+2] = 0.95+Math.random()*0.05
  }
  g2.setAttribute('position', new THREE.BufferAttribute(p2, 3)); g2.setAttribute('color', new THREE.BufferAttribute(c2, 3))
  scene.add(new THREE.Points(g2, new THREE.PointsMaterial({ size: 2.5, vertexColors: true, transparent: true, opacity: 1.0, sizeAttenuation: true, blending: THREE.AdditiveBlending, depthWrite: false })))
}

function findNearestCountry(lng: number, lat: number): string | null {
  let minDist = Infinity, nearest: string | null = null
  for (const r of REGIONS) {
    const d = (r.lng - lng) ** 2 + (r.lat - lat) ** 2
    if (d < minDist) { minDist = d; nearest = r.id }
  }
  return minDist < 225 ? nearest : null
}
