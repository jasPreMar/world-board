import * as THREE from 'three'

// Radius of the sphere
export const SPHERE_RADIUS = 2

// Convert latitude/longitude to 3D position on sphere
export function latLongToPosition(lat: number, long: number, radius: number = SPHERE_RADIUS): THREE.Vector3 {
  // Convert degrees to radians
  const phi = (90 - lat) * (Math.PI / 180) // polar angle from north pole
  const theta = (long + 180) * (Math.PI / 180) // azimuthal angle

  const x = -radius * Math.sin(phi) * Math.cos(theta)
  const y = radius * Math.cos(phi)
  const z = radius * Math.sin(phi) * Math.sin(theta)

  return new THREE.Vector3(x, y, z)
}

// Convert 3D position to latitude/longitude
export function positionToLatLong(position: THREE.Vector3): { lat: number; long: number } {
  const radius = position.length()
  if (radius === 0) return { lat: 0, long: 0 }

  // Normalize the position
  const normalized = position.clone().normalize()

  // Calculate latitude (from y component)
  const lat = 90 - Math.acos(normalized.y) * (180 / Math.PI)

  // Calculate longitude (from x and z components)
  let long = Math.atan2(normalized.z, -normalized.x) * (180 / Math.PI) - 180
  
  // Normalize longitude to -180 to 180 range
  while (long < -180) long += 360
  while (long > 180) long -= 360

  return { lat, long }
}

// Convert lat/long to UV coordinates (0-1 range)
export function latLongToUV(lat: number, long: number): { u: number; v: number } {
  const u = (long + 180) / 360
  const v = (90 - lat) / 180
  return { u, v }
}

// Convert UV coordinates to lat/long
export function uvToLatLong(u: number, v: number): { lat: number; long: number } {
  const long = u * 360 - 180
  const lat = 90 - v * 180
  return { lat, long }
}

// Convert lat/long to flat position (for when zoomed in)
// The flat plane faces the camera (is perpendicular to Z axis)
export function latLongToFlat(lat: number, long: number, scale: number = 4): THREE.Vector3 {
  const { u, v } = latLongToUV(lat, long)
  return new THREE.Vector3(
    (u - 0.5) * scale,
    (0.5 - v) * scale * 0.5, // Maintain aspect ratio, y is up
    0
  )
}

// Interpolate between sphere and flat positions
export function getMorphedPosition(
  lat: number,
  long: number,
  flatness: number,
  radius: number = SPHERE_RADIUS,
  flatScale: number = 4
): THREE.Vector3 {
  const spherePos = latLongToPosition(lat, long, radius)
  const flatPos = latLongToFlat(lat, long, flatScale)
  
  return new THREE.Vector3().lerpVectors(spherePos, flatPos, flatness)
}

// Calculate flatness based on camera distance
export function calculateFlatness(cameraDistance: number): number {
  const sphereThreshold = 5 // Start flattening at this distance (full sphere above this)
  const flatThreshold = 3   // Fully flat view (complete flat below this)
  
  if (cameraDistance >= sphereThreshold) return 0
  if (cameraDistance <= flatThreshold) return 1
  
  // Smooth interpolation using smoothstep
  const t = (sphereThreshold - cameraDistance) / (sphereThreshold - flatThreshold)
  return smoothstep(0, 1, t)
}

// Smoothstep function for smooth transitions
function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)))
  return t * t * (3 - 2 * t)
}

// Calculate zoom level (0-20 scale, higher = more zoomed in)
// Uses logarithmic scale for smooth deep zooming
export function calculateZoomLevel(cameraDistance: number): number {
  const maxDistance = 12
  const minDistance = 0.3
  // Use log scale for more even distribution across zoom range
  const logMax = Math.log(maxDistance)
  const logMin = Math.log(minDistance)
  const logCurrent = Math.log(Math.max(minDistance, cameraDistance))
  const normalized = 1 - (logCurrent - logMin) / (logMax - logMin)
  return Math.max(0, Math.min(20, normalized * 20))
}
