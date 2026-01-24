import { create } from 'zustand'

export interface StrokePoint {
  lat: number
  long: number
}

export interface Stroke {
  id: string
  points: StrokePoint[]
  color: string
  width: number
  zoomLevel: number // The zoom level at which this stroke was created
}

interface ShapeStore {
  strokes: Stroke[]
  currentStroke: Stroke | null
  selectedTool: 'pen' | 'eraser' | 'pan'
  currentColor: string
  currentWidth: number
  
  // Actions
  startStroke: (point: StrokePoint, zoomLevel: number) => void
  addPoint: (point: StrokePoint) => void
  endStroke: () => void
  deleteStroke: (id: string) => void
  clearAll: () => void
  setTool: (tool: 'pen' | 'eraser' | 'pan') => void
  setColor: (color: string) => void
  setWidth: (width: number) => void
  
  // Get visible strokes based on zoom level
  getVisibleStrokes: (currentZoomLevel: number) => Stroke[]
}

let strokeIdCounter = 0

export const useShapeStore = create<ShapeStore>((set, get) => ({
  strokes: [],
  currentStroke: null,
  selectedTool: 'pen' as const,
  currentColor: '#000000',
  currentWidth: 3,
  
  startStroke: (point: StrokePoint, zoomLevel: number) => {
    const id = `stroke-${++strokeIdCounter}-${Date.now()}`
    const newStroke: Stroke = {
      id,
      points: [point],
      color: get().currentColor,
      width: get().currentWidth,
      zoomLevel,
    }
    set({ currentStroke: newStroke })
  },
  
  addPoint: (point: StrokePoint) => {
    const { currentStroke } = get()
    if (!currentStroke) return
    
    set({
      currentStroke: {
        ...currentStroke,
        points: [...currentStroke.points, point],
      },
    })
  },
  
  endStroke: () => {
    const { currentStroke, strokes } = get()
    if (!currentStroke) return
    
    // Only add stroke if it has more than 1 point
    if (currentStroke.points.length > 1) {
      set({
        strokes: [...strokes, currentStroke],
        currentStroke: null,
      })
    } else {
      set({ currentStroke: null })
    }
  },
  
  deleteStroke: (id: string) => {
    set((state) => ({
      strokes: state.strokes.filter((s) => s.id !== id),
    }))
  },
  
  clearAll: () => {
    set({ strokes: [], currentStroke: null })
  },
  
  setTool: (tool) => set({ selectedTool: tool }),
  setColor: (color) => set({ currentColor: color }),
  setWidth: (width) => set({ currentWidth: width }),
  
  getVisibleStrokes: (currentZoomLevel: number) => {
    const { strokes } = get()
    // Show strokes within 3 zoom levels of current
    return strokes.filter((stroke) => {
      const diff = Math.abs(stroke.zoomLevel - currentZoomLevel)
      return diff <= 3
    })
  },
}))
