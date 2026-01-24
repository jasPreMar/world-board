import { useRef, useState, useEffect } from 'react'
import * as THREE from 'three'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { OrbitControls, Stars } from '@react-three/drei'
import { SphereSurface } from './MorphingSphere'
import { DrawingLayer } from './DrawingLayer'
import { ToolPalette } from './ToolPalette'
import { useDrawing } from '../hooks/useDrawing'
import { useShapeStore } from '../stores/shapeStore'
import { SPHERE_RADIUS } from '../utils/coordinates'

// Component to track camera distance
interface CameraTrackerProps {
  onDistanceChange: (distance: number) => void
}

function CameraTracker({ onDistanceChange }: CameraTrackerProps) {
  const { camera } = useThree()
  
  useFrame(() => {
    onDistanceChange(camera.position.length())
  })
  
  return null
}

// Main scene content
interface SceneContentProps {
  cameraDistance: number
}

function SceneContent({ cameraDistance }: SceneContentProps) {
  const { handlePointerDown, handlePointerMove, handlePointerUp } = useDrawing(cameraDistance)
  const selectedTool = useShapeStore((state) => state.selectedTool)
  const controlsRef = useRef<any>(null)
  const { camera, gl } = useThree()

  // Handle wheel events manually: rotate by default, zoom only with Command
  useEffect(() => {
    const canvas = gl.domElement
    
    const handleWheel = (e: WheelEvent) => {
      e.preventDefault()
      e.stopPropagation()
      
      if (e.metaKey || e.ctrlKey) {
        // Command/Ctrl held: zoom
        const zoomSpeed = 0.001
        const delta = e.deltaY * zoomSpeed
        const newDistance = camera.position.length() * (1 + delta)
        
        // Clamp to min/max distance - allow deep zoom into the flat view
        const clampedDistance = Math.max(0.3, Math.min(15, newDistance))
        camera.position.normalize().multiplyScalar(clampedDistance)
      } else {
        // No modifier: rotate the sphere (orbit camera around it)
        const rotateSpeed = 0.005
        
        // Get current spherical coordinates
        const spherical = new THREE.Spherical().setFromVector3(camera.position)
        
        // Apply rotation based on scroll delta
        spherical.theta += e.deltaX * rotateSpeed  // horizontal scroll = horizontal rotation
        spherical.phi += e.deltaY * rotateSpeed    // vertical scroll = vertical rotation
        
        // Clamp phi to prevent flipping
        spherical.phi = Math.max(0.1, Math.min(Math.PI - 0.1, spherical.phi))
        
        // Apply new position
        camera.position.setFromSpherical(spherical)
        camera.lookAt(0, 0, 0)
      }
    }
    
    canvas.addEventListener('wheel', handleWheel, { passive: false })
    
    return () => {
      canvas.removeEventListener('wheel', handleWheel)
    }
  }, [camera, gl])

  return (
    <>
      {/* Lighting */}
      <ambientLight intensity={0.8} />
      <directionalLight position={[5, 5, 5]} intensity={0.5} />
      <directionalLight position={[-5, -5, -5]} intensity={0.2} />
      
      {/* The sphere surface (whiteboard wrapped around a sphere) */}
      <SphereSurface
        cameraDistance={cameraDistance}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
      />
      
      {/* Drawing layer - strokes on the sphere */}
      <DrawingLayer cameraDistance={cameraDistance} />
      
      {/* Orbit Controls - only render when pan tool is selected */}
      {selectedTool === 'pan' && (
        <OrbitControls
          ref={controlsRef}
          enablePan={false}
          enableZoom={false}
          minDistance={0.3}
          maxDistance={15}
          rotateSpeed={0.5}
          enableDamping
          dampingFactor={0.05}
        />
      )}
      
      {/* Stars background */}
      <Stars
        radius={100}
        depth={50}
        count={3000}
        factor={4}
        saturation={0}
        fade
        speed={0.3}
      />
    </>
  )
}

export function WorldCanvas() {
  const [cameraDistance, setCameraDistance] = useState(8)
  const { selectedTool, setTool } = useShapeStore()

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'KeyP') setTool('pen')
      else if (e.code === 'KeyE') setTool('eraser')
      else if (e.code === 'Space') {
        e.preventDefault()
        setTool('pan')
      }
    }
    
    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        setTool('pen')
      }
    }
    
    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('keyup', handleKeyUp)
    
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('keyup', handleKeyUp)
    }
  }, [setTool])

  // Handle global pointer up (in case pointer leaves canvas)
  useEffect(() => {
    const handleGlobalPointerUp = () => {
      useShapeStore.getState().endStroke()
    }
    
    window.addEventListener('pointerup', handleGlobalPointerUp)
    return () => window.removeEventListener('pointerup', handleGlobalPointerUp)
  }, [])

  return (
    <div style={{ position: 'fixed', inset: 0, background: '#0a0a0f' }}>
      <Canvas
        camera={{ position: [0, 0, 8], fov: 45, near: 0.01, far: 1000 }}
        gl={{ antialias: true, logarithmicDepthBuffer: true }}
        style={{ cursor: selectedTool === 'pan' ? 'grab' : 'crosshair' }}
      >
        <CameraTracker onDistanceChange={setCameraDistance} />
        <SceneContent cameraDistance={cameraDistance} />
      </Canvas>
      
      <ToolPalette cameraDistance={cameraDistance} />
    </div>
  )
}
