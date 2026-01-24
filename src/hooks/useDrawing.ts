import { useCallback, useRef } from 'react'
import * as THREE from 'three'
import { useShapeStore } from '../stores/shapeStore'
import { positionToLatLong, calculateZoomLevel } from '../utils/coordinates'

export function useDrawing(cameraDistance: number) {
  const isDrawingRef = useRef(false)
  const { 
    selectedTool, 
    startStroke, 
    addPoint, 
    endStroke,
    strokes,
    deleteStroke,
  } = useShapeStore()

  const zoomLevel = calculateZoomLevel(cameraDistance)

  const handlePointerDown = useCallback(
    (event: THREE.Event & { point: THREE.Vector3 }) => {
      if (selectedTool === 'pan') return
      
      event.stopPropagation?.()
      isDrawingRef.current = true

      const { lat, long } = positionToLatLong(event.point)

      if (selectedTool === 'pen') {
        startStroke({ lat, long }, zoomLevel)
      } else if (selectedTool === 'eraser') {
        // Find and delete strokes near this point
        const threshold = 0.1 // Adjust based on zoom level
        strokes.forEach((stroke) => {
          for (const point of stroke.points) {
            const dist = Math.sqrt(
              Math.pow(point.lat - lat, 2) + Math.pow(point.long - long, 2)
            )
            if (dist < threshold * 10) {
              deleteStroke(stroke.id)
              break
            }
          }
        })
      }
    },
    [selectedTool, startStroke, zoomLevel, strokes, deleteStroke]
  )

  const handlePointerMove = useCallback(
    (event: THREE.Event & { point: THREE.Vector3 }) => {
      if (!isDrawingRef.current || selectedTool !== 'pen') return

      const { lat, long } = positionToLatLong(event.point)
      addPoint({ lat, long })
    },
    [selectedTool, addPoint]
  )

  const handlePointerUp = useCallback(() => {
    if (isDrawingRef.current && selectedTool === 'pen') {
      endStroke()
    }
    isDrawingRef.current = false
  }, [selectedTool, endStroke])

  return {
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
    isDrawing: isDrawingRef.current,
    zoomLevel,
  }
}
