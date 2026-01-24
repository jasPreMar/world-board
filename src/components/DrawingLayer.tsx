import { useMemo } from 'react'
import { Line } from '@react-three/drei'
import { useShapeStore, Stroke, StrokePoint } from '../stores/shapeStore'
import { latLongToPosition, calculateZoomLevel, SPHERE_RADIUS } from '../utils/coordinates'

interface DrawingLayerProps {
  cameraDistance: number
}

interface StrokeLineProps {
  stroke: Stroke
  opacity: number
  scaledWidth: number
  cameraDistance: number
}

function StrokeLine({ stroke, opacity, scaledWidth, cameraDistance }: StrokeLineProps) {
  const points = useMemo(() => {
    if (stroke.points.length < 2) return []
    
    // Calculate stroke radius - stays slightly above sphere surface, 
    // but when camera is close, render closer to camera for visibility
    let strokeRadius = SPHERE_RADIUS + 0.02
    
    // When camera is very close, render strokes between camera and sphere center
    // This ensures strokes are always in front of the camera
    if (cameraDistance < SPHERE_RADIUS + 0.5) {
      // Render strokes at 80% of the distance from origin to camera
      strokeRadius = Math.min(cameraDistance * 0.8, SPHERE_RADIUS + 0.02)
    }
    
    return stroke.points.map((point: StrokePoint) => {
      // Get direction from sphere center
      const direction = latLongToPosition(point.lat, point.long, 1) // Unit sphere
      // Scale to stroke radius
      return direction.multiplyScalar(strokeRadius)
    })
  }, [stroke.points, cameraDistance])

  if (points.length < 2) return null

  return (
    <Line
      points={points}
      color={stroke.color}
      lineWidth={scaledWidth}
      opacity={opacity}
      transparent={opacity < 1}
      depthWrite={false}
    />
  )
}

export function DrawingLayer({ cameraDistance }: DrawingLayerProps) {
  const { strokes, currentStroke } = useShapeStore()
  const currentZoomLevel = calculateZoomLevel(cameraDistance)
  
  // Scale line width based on zoom - thicker lines at deep zoom for visibility
  const getScaledWidth = (baseWidth: number, strokeZoomLevel: number): number => {
    // If zoomed in past where stroke was made, scale up the width
    if (currentZoomLevel > strokeZoomLevel) {
      const zoomDiff = currentZoomLevel - strokeZoomLevel
      const scale = 1 + (zoomDiff * 0.3) // Increase width by 30% per zoom level difference
      return baseWidth * Math.min(scale, 5) // Cap at 5x original width
    }
    return baseWidth
  }

  // Calculate opacity for each stroke based on zoom level difference
  // Strokes remain visible when zooming deeper past them (like zooming into your drawing)
  const getStrokeOpacity = (strokeZoomLevel: number): number => {
    // If we're zoomed in past where the stroke was made, keep it visible
    // (you can always see strokes made at lower zoom levels when zoomed in)
    if (currentZoomLevel >= strokeZoomLevel) {
      const diff = currentZoomLevel - strokeZoomLevel
      if (diff <= 4) return 1
      if (diff <= 8) return 0.8
      return 0.6 // Always somewhat visible when zoomed past
    }
    
    // Zoomed out past where stroke was made - fade it
    const diff = strokeZoomLevel - currentZoomLevel
    if (diff <= 2) return 1
    if (diff <= 4) return 0.6
    if (diff <= 6) return 0.3
    return 0.1
  }

  // Filter strokes to show - always show strokes from lower zoom levels
  const visibleStrokes = strokes.filter((stroke) => {
    // Always show strokes made at same or lower zoom levels
    if (currentZoomLevel >= stroke.zoomLevel) return true
    // For strokes made at higher zoom levels, only show if within range
    const diff = stroke.zoomLevel - currentZoomLevel
    return diff <= 8
  })

  return (
    <group>
      {/* Render completed strokes */}
      {visibleStrokes.map((stroke) => (
        <StrokeLine
          key={stroke.id}
          stroke={stroke}
          opacity={getStrokeOpacity(stroke.zoomLevel)}
          scaledWidth={getScaledWidth(stroke.width, stroke.zoomLevel)}
          cameraDistance={cameraDistance}
        />
      ))}
      
      {/* Render current stroke being drawn */}
      {currentStroke && currentStroke.points.length >= 2 && (
        <StrokeLine
          stroke={currentStroke}
          opacity={1}
          scaledWidth={currentStroke.width}
          cameraDistance={cameraDistance}
        />
      )}
    </group>
  )
}
