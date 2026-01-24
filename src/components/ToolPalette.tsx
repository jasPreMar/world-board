import { useShapeStore } from '../stores/shapeStore'
import { calculateZoomLevel, SPHERE_RADIUS } from '../utils/coordinates'

interface ToolPaletteProps {
  cameraDistance: number
}

const COLORS = [
  '#000000', // Black
  '#ef4444', // Red
  '#f97316', // Orange
  '#eab308', // Yellow
  '#22c55e', // Green
  '#3b82f6', // Blue
  '#8b5cf6', // Purple
  '#ec4899', // Pink
]

const WIDTHS = [2, 4, 6, 8]

export function ToolPalette({ cameraDistance }: ToolPaletteProps) {
  const { 
    selectedTool, 
    setTool, 
    currentColor, 
    setColor, 
    currentWidth, 
    setWidth,
    clearAll,
    strokes,
  } = useShapeStore()

  const zoomLevel = calculateZoomLevel(cameraDistance)
  // Calculate how close we are to the surface (as percentage)
  const distanceFromSurface = cameraDistance - SPHERE_RADIUS
  const maxViewDistance = 12
  const zoomPercent = Math.round((1 - distanceFromSurface / maxViewDistance) * 100)

  return (
    <>
      {/* Main Tool Palette */}
      <div
        style={{
          position: 'fixed',
          left: 16,
          top: '50%',
          transform: 'translateY(-50%)',
          zIndex: 1000,
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
          background: 'rgba(20, 20, 35, 0.9)',
          backdropFilter: 'blur(10px)',
          padding: 12,
          borderRadius: 12,
          border: '1px solid rgba(255, 255, 255, 0.1)',
        }}
      >
        {/* Drawing Tools */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <ToolButton
            active={selectedTool === 'pen'}
            onClick={() => setTool('pen')}
            title="Pen (P)"
          >
            <PenIcon />
          </ToolButton>
          <ToolButton
            active={selectedTool === 'eraser'}
            onClick={() => setTool('eraser')}
            title="Eraser (E)"
          >
            <EraserIcon />
          </ToolButton>
          <ToolButton
            active={selectedTool === 'pan'}
            onClick={() => setTool('pan')}
            title="Pan / Rotate (Space)"
          >
            <PanIcon />
          </ToolButton>
        </div>

        <Divider />

        {/* Colors */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          {COLORS.map((color) => (
            <ColorButton
              key={color}
              color={color}
              active={currentColor === color}
              onClick={() => setColor(color)}
            />
          ))}
        </div>

        <Divider />

        {/* Stroke Width */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'center' }}>
          {WIDTHS.map((width) => (
            <WidthButton
              key={width}
              width={width}
              active={currentWidth === width}
              onClick={() => setWidth(width)}
            />
          ))}
        </div>

        <Divider />

        {/* Clear button */}
        <ToolButton onClick={clearAll} title="Clear All">
          <TrashIcon />
        </ToolButton>
      </div>

      {/* Zoom Indicator */}
      <div
        style={{
          position: 'fixed',
          bottom: 20,
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 1000,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 8,
        }}
      >
        <div
          style={{
            background: 'rgba(20, 20, 35, 0.9)',
            backdropFilter: 'blur(10px)',
            padding: '8px 16px',
            borderRadius: 20,
            color: 'white',
            fontFamily: 'system-ui, -apple-system, sans-serif',
            fontSize: 12,
            fontWeight: 500,
            border: '1px solid rgba(255, 255, 255, 0.1)',
          }}
        >
          Zoom: {zoomLevel.toFixed(1)} | {strokes.length} strokes
        </div>
        
        {/* Zoom bar */}
        <div
          style={{
            width: 200,
            height: 4,
            background: 'rgba(255, 255, 255, 0.2)',
            borderRadius: 2,
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              width: `${Math.max(0, Math.min(100, zoomPercent))}%`,
              height: '100%',
              background: zoomLevel > 7 ? '#22c55e' : zoomLevel > 4 ? '#3b82f6' : '#8b5cf6',
              borderRadius: 2,
              transition: 'width 0.1s ease, background 0.3s ease',
            }}
          />
        </div>
      </div>

      {/* Instructions */}
      <div
        style={{
          position: 'fixed',
          bottom: 80,
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 1000,
          background: 'rgba(20, 20, 35, 0.7)',
          backdropFilter: 'blur(10px)',
          padding: '8px 16px',
          borderRadius: 8,
          color: 'rgba(255, 255, 255, 0.7)',
          fontFamily: 'system-ui, -apple-system, sans-serif',
          fontSize: 11,
          textAlign: 'center',
          border: '1px solid rgba(255, 255, 255, 0.05)',
        }}
      >
        ⌘/Ctrl + Scroll to zoom | Click and drag to draw | Hold Space + drag to rotate
      </div>
    </>
  )
}

// Tool Button Component
interface ToolButtonProps {
  active?: boolean
  onClick: () => void
  title?: string
  children: React.ReactNode
}

function ToolButton({ active, onClick, title, children }: ToolButtonProps) {
  return (
    <button
      onClick={onClick}
      title={title}
      style={{
        width: 36,
        height: 36,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: active ? 'rgba(59, 130, 246, 0.8)' : 'rgba(255, 255, 255, 0.1)',
        border: 'none',
        borderRadius: 8,
        cursor: 'pointer',
        color: 'white',
        transition: 'all 0.15s ease',
      }}
    >
      {children}
    </button>
  )
}

// Color Button Component
interface ColorButtonProps {
  color: string
  active: boolean
  onClick: () => void
}

function ColorButton({ color, active, onClick }: ColorButtonProps) {
  return (
    <button
      onClick={onClick}
      style={{
        width: 24,
        height: 24,
        borderRadius: '50%',
        background: color,
        border: active ? '2px solid white' : '2px solid transparent',
        cursor: 'pointer',
        boxShadow: active ? '0 0 0 2px rgba(59, 130, 246, 0.5)' : 'none',
        transition: 'all 0.15s ease',
      }}
    />
  )
}

// Width Button Component
interface WidthButtonProps {
  width: number
  active: boolean
  onClick: () => void
}

function WidthButton({ width, active, onClick }: WidthButtonProps) {
  return (
    <button
      onClick={onClick}
      style={{
        width: 28,
        height: 28,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: active ? 'rgba(59, 130, 246, 0.3)' : 'transparent',
        border: 'none',
        borderRadius: 6,
        cursor: 'pointer',
        padding: 0,
      }}
    >
      <div
        style={{
          width: width * 2,
          height: width * 2,
          borderRadius: '50%',
          background: 'white',
        }}
      />
    </button>
  )
}

// Divider Component
function Divider() {
  return (
    <div
      style={{
        width: '100%',
        height: 1,
        background: 'rgba(255, 255, 255, 0.1)',
        margin: '4px 0',
      }}
    />
  )
}

// Icons
function PenIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M12 19l7-7 3 3-7 7-3-3z" />
      <path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z" />
      <path d="M2 2l7.586 7.586" />
    </svg>
  )
}

function EraserIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M20 20H7L3 16c-.6-.6-.6-1.5 0-2.1L13.1 3.8c.6-.6 1.5-.6 2.1 0l5 5c.6.6.6 1.5 0 2.1L11 20" />
      <path d="M6 11L11 16" />
    </svg>
  )
}

function PanIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M18 11V6a2 2 0 0 0-2-2v0a2 2 0 0 0-2 2v0" />
      <path d="M14 10V4a2 2 0 0 0-2-2v0a2 2 0 0 0-2 2v2" />
      <path d="M10 10.5V6a2 2 0 0 0-2-2v0a2 2 0 0 0-2 2v8" />
      <path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15" />
    </svg>
  )
}

function TrashIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M3 6h18" />
      <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
      <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
    </svg>
  )
}
