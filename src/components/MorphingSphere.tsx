import { useRef, useMemo, useEffect } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { SPHERE_RADIUS, calculateZoomLevel } from '../utils/coordinates'

interface SphereSurfaceProps {
  cameraDistance: number
  onPointerDown?: (event: THREE.Event & { point: THREE.Vector3; uv?: THREE.Vector2 }) => void
  onPointerMove?: (event: THREE.Event & { point: THREE.Vector3; uv?: THREE.Vector2 }) => void
  onPointerUp?: (event: THREE.Event) => void
}

// Grid layer configuration - each has a zoom level where it's most visible
interface GridLayer {
  divisions: number
  color: string
  lineWidth: number
  zoomLevel: number // The zoom level where this grid is at full opacity
}

const GRID_LAYERS: GridLayer[] = [
  { divisions: 4, color: '#a0a0a0', lineWidth: 4, zoomLevel: 0 },      // Coarse - visible when zoomed out
  { divisions: 16, color: '#b0b0b0', lineWidth: 3, zoomLevel: 4 },     // Medium
  { divisions: 64, color: '#c0c0c0', lineWidth: 3, zoomLevel: 8 },     // Fine  
  { divisions: 128, color: '#d0d0d0', lineWidth: 3, zoomLevel: 12 },   // Extra fine - for deep zoom
]

// Create the base whiteboard texture (just the background)
function createBaseTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  const size = 2048
  canvas.width = size
  canvas.height = size / 2 // Equirectangular aspect ratio
  
  const ctx = canvas.getContext('2d')!
  
  // Fill with off-white background
  ctx.fillStyle = '#f8f8f5'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  
  const texture = new THREE.CanvasTexture(canvas)
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.ClampToEdgeWrapping
  texture.colorSpace = THREE.SRGBColorSpace
  
  return texture
}

// Create a grid texture for a single layer (transparent background with grid lines)
// skipFactor: skip lines that would overlap with coarser grids (e.g., skipFactor=4 means skip every 4th line)
function createGridTexture(layer: GridLayer, skipFactor: number = 1): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  const size = 2048
  canvas.width = size
  canvas.height = size / 2 // Equirectangular aspect ratio
  
  // Explicitly request alpha channel support
  const ctx = canvas.getContext('2d', { alpha: true })!
  
  // Clear to fully transparent
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  
  // Draw grid lines with full opacity (material will control fade)
  ctx.strokeStyle = layer.color
  ctx.lineWidth = layer.lineWidth
  
  // Vertical lines (longitude) - skip lines that overlap with coarser grid
  for (let i = 0; i <= layer.divisions; i++) {
    // Skip if this line would be drawn by a coarser grid
    if (skipFactor > 1 && i % skipFactor === 0) continue
    
    const x = (i / layer.divisions) * canvas.width
    ctx.beginPath()
    ctx.moveTo(x, 0)
    ctx.lineTo(x, canvas.height)
    ctx.stroke()
  }
  
  // Horizontal lines (latitude) - skip lines that overlap with coarser grid
  const latDivisions = layer.divisions / 2
  const latSkipFactor = skipFactor / 2
  for (let i = 0; i <= latDivisions; i++) {
    // Skip if this line would be drawn by a coarser grid
    if (latSkipFactor > 1 && i % latSkipFactor === 0) continue
    
    const y = (i / latDivisions) * canvas.height
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(canvas.width, y)
    ctx.stroke()
  }
  
  const texture = new THREE.CanvasTexture(canvas)
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.ClampToEdgeWrapping
  texture.colorSpace = THREE.SRGBColorSpace
  // Ensure proper alpha handling
  texture.premultiplyAlpha = false
  
  return texture
}

// Calculate grid layer opacity based on current zoom level
// Grids stay visible when zooming past them (you're zooming into the grid)
function getGridOpacity(layerZoomLevel: number, currentZoomLevel: number, isFinestGrid: boolean): number {
  // If we're zoomed past this grid's level, keep it visible (fading slightly)
  if (currentZoomLevel >= layerZoomLevel) {
    const diff = currentZoomLevel - layerZoomLevel
    if (isFinestGrid) return 1 // Finest grid always full opacity when zoomed past
    if (diff <= 4) return 1
    if (diff <= 8) return 0.6
    return 0.3 // Always somewhat visible when zoomed past
  }
  
  // Zoomed out from this grid's level - fade it out
  const diff = layerZoomLevel - currentZoomLevel
  if (diff <= 2) return 1
  if (diff <= 4) return 0.5
  return 0 // Hide if zoomed out too far
}

// Individual grid layer component that updates its own opacity
interface GridLayerProps {
  layer: GridLayer
  index: number
  texture: THREE.CanvasTexture
  cameraDistance: number
  isFinestGrid: boolean
}

function GridLayer({ layer, index, texture, cameraDistance, isFinestGrid }: GridLayerProps) {
  const materialRef = useRef<THREE.MeshBasicMaterial>(null)
  
  // Update opacity on every frame based on camera distance
  useFrame(() => {
    if (materialRef.current) {
      const currentZoomLevel = calculateZoomLevel(cameraDistance)
      const targetOpacity = getGridOpacity(layer.zoomLevel, currentZoomLevel, isFinestGrid)
      materialRef.current.opacity = targetOpacity
      materialRef.current.visible = targetOpacity > 0
    }
  })

  return (
    <mesh renderOrder={index + 1}>
      <sphereGeometry args={[SPHERE_RADIUS + 0.002 * (index + 1), 256, 128]} />
      <meshBasicMaterial 
        ref={materialRef}
        map={texture} 
        transparent={true}
        depthWrite={false}
        side={THREE.DoubleSide}
      />
    </mesh>
  )
}

// Interaction plane for deep zoom - captures pointer events when camera is close to/inside sphere
interface InteractionPlaneProps {
  onPointerDown?: (event: THREE.Event & { point: THREE.Vector3 }) => void
  onPointerMove?: (event: THREE.Event & { point: THREE.Vector3 }) => void
  onPointerUp?: (event: THREE.Event) => void
  cameraDistance: number
}

function InteractionPlane({ onPointerDown, onPointerMove, onPointerUp, cameraDistance }: InteractionPlaneProps) {
  const planeRef = useRef<THREE.Mesh>(null)
  const { camera } = useThree()
  
  // Update plane position and orientation every frame to face camera
  useFrame(() => {
    if (planeRef.current) {
      const cameraPos = camera.position.clone()
      const cameraDir = cameraPos.clone().normalize()
      
      // Position plane at the sphere surface in the direction the camera is looking
      // This makes drawing feel natural - you draw on the visible surface
      const planePosition = cameraDir.clone().multiplyScalar(SPHERE_RADIUS * 0.99)
      
      planeRef.current.position.copy(planePosition)
      planeRef.current.lookAt(cameraPos)
    }
  })
  
  // Convert plane intersection to sphere surface point
  const convertToSpherePoint = (planePoint: THREE.Vector3, cameraPos: THREE.Vector3): THREE.Vector3 => {
    // Cast a ray from camera through the click point to find where it hits the sphere
    const rayDirection = planePoint.clone().sub(cameraPos).normalize()
    
    // Ray-sphere intersection
    // Sphere at origin with radius SPHERE_RADIUS
    const a = rayDirection.dot(rayDirection)
    const b = 2 * cameraPos.dot(rayDirection)
    const c = cameraPos.dot(cameraPos) - SPHERE_RADIUS * SPHERE_RADIUS
    
    const discriminant = b * b - 4 * a * c
    
    if (discriminant >= 0) {
      // Find the intersection point (use the closer one if outside, farther if inside)
      const sqrtDisc = Math.sqrt(discriminant)
      const t1 = (-b - sqrtDisc) / (2 * a)
      const t2 = (-b + sqrtDisc) / (2 * a)
      
      // If camera is outside sphere, use closer intersection; if inside, use farther
      const t = cameraPos.length() > SPHERE_RADIUS ? Math.min(t1, t2) : Math.max(t1, t2)
      
      if (t > 0) {
        return cameraPos.clone().add(rayDirection.multiplyScalar(t))
      }
    }
    
    // Fallback: project click point direction to sphere surface
    return planePoint.clone().normalize().multiplyScalar(SPHERE_RADIUS)
  }
  
  const handlePointerDown = (event: THREE.Event & { point: THREE.Vector3 }) => {
    event.stopPropagation?.()
    if (onPointerDown) {
      const spherePoint = convertToSpherePoint(event.point, camera.position.clone())
      onPointerDown({ ...event, point: spherePoint })
    }
  }
  
  const handlePointerMove = (event: THREE.Event & { point: THREE.Vector3 }) => {
    event.stopPropagation?.()
    if (onPointerMove) {
      const spherePoint = convertToSpherePoint(event.point, camera.position.clone())
      onPointerMove({ ...event, point: spherePoint })
    }
  }
  
  return (
    <mesh
      ref={planeRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={onPointerUp}
      renderOrder={999}
    >
      <planeGeometry args={[20, 20]} />
      <meshBasicMaterial 
        transparent 
        opacity={0} 
        side={THREE.DoubleSide}
        depthWrite={false}
        depthTest={false}
      />
    </mesh>
  )
}

export function SphereSurface({ cameraDistance, onPointerDown, onPointerMove, onPointerUp }: SphereSurfaceProps) {
  const meshRef = useRef<THREE.Mesh>(null)
  
  // Determine if we need the interaction plane (when camera is close to or inside the sphere)
  // Activate early because sphere raycasting becomes unreliable near the surface
  const needsInteractionPlane = cameraDistance < SPHERE_RADIUS + 0.3
  
  // Create base texture once
  const baseTexture = useMemo(() => createBaseTexture(), [])
  
  // Create grid textures once
  // Each finer grid skips lines that overlap with the coarser grid (ratio is 4x between layers)
  const gridTextures = useMemo(() => 
    GRID_LAYERS.map((layer, index) => {
      // First layer draws all lines, subsequent layers skip every 4th (overlapping with previous)
      const skipFactor = index === 0 ? 1 : 4
      return createGridTexture(layer, skipFactor)
    }), 
  [])
  
  // Clean up textures on unmount
  useEffect(() => {
    return () => {
      baseTexture.dispose()
      gridTextures.forEach(t => t.dispose())
    }
  }, [baseTexture, gridTextures])

  return (
    <group>
      {/* Base whiteboard surface */}
      <mesh
        ref={meshRef}
        onPointerDown={!needsInteractionPlane ? onPointerDown : undefined}
        onPointerMove={!needsInteractionPlane ? onPointerMove : undefined}
        onPointerUp={!needsInteractionPlane ? onPointerUp : undefined}
      >
        <sphereGeometry args={[SPHERE_RADIUS, 256, 128]} />
        <meshBasicMaterial map={baseTexture} side={THREE.DoubleSide} />
      </mesh>
      
      {/* Interaction plane for deep zoom */}
      {needsInteractionPlane && (
        <InteractionPlane
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          cameraDistance={cameraDistance}
        />
      )}
      
      {/* Grid layers - each fades based on zoom level */}
      {GRID_LAYERS.map((layer, index) => (
        <GridLayer
          key={layer.divisions}
          layer={layer}
          index={index}
          texture={gridTextures[index]}
          cameraDistance={cameraDistance}
          isFinestGrid={index === GRID_LAYERS.length - 1}
        />
      ))}
    </group>
  )
}

// Keep the old export name for compatibility
export { SphereSurface as MorphingSphere }
