import type { PerspectiveCamera } from 'three'
import type { Section } from '../world/atlas'
import { SIZE } from '../world/room'
import { turn, Q } from '../world/math'
import type { Body, Physics } from './physics'

// Work in eye space. A fixed dot-product cone would let the Attendant move
// while visibly in frame on ultrawide screens, or pin it off-screen on phones.
export function framed(camera: PerspectiveCamera, x: number, y: number, z: number, pad = 0) {
  const m = camera.matrixWorldInverse.elements
  const depth = -(m[2] * x + m[6] * y + m[10] * z + m[14])
  if (depth < camera.near || depth > camera.far) return false
  const u = m[0] * x + m[4] * y + m[8] * z + m[12],
    v = m[1] * x + m[5] * y + m[9] * z + m[13]
  const lens = camera.projectionMatrix.elements
  return (Math.abs(u) - pad) * lens[0] <= depth && (Math.abs(v) - pad) * lens[5] <= depth
}

// Intersect the vertical line above a perch with the actual underside of a
// roof, stair landing or beam. Skylights and open air have no contact plane.
export function perchLift(section: Section, at: Body) {
  const [x, z] = turn(at.x - section.x * SIZE, at.z - section.z * SIZE, -section.turn * Q)
  let underside = Infinity
  for (const { p, u, v, trace, sky } of section.room.rects) {
    if (!trace || sky || p[1] < at.y + 2.25 || p[1] >= underside) continue
    const det = u[0] * v[2] - u[2] * v[0]
    if (det < 0.012 || Math.abs(u[1]) + Math.abs(v[1]) > 0.002) continue
    const dx = x - p[0],
      dz = z - p[2]
    if (Math.abs(dx * v[2] - dz * v[0]) > 0.5 * det || Math.abs(dz * u[0] - dx * u[2]) > 0.5 * det) continue
    underside = p[1]
  }
  return underside - at.y <= 8.7 ? underside - at.y - 1.156 : 0
}

export function onScreen(camera: PerspectiveCamera, world: Physics, at: Body, lift: number, low: boolean) {
  const { position: eye } = camera
  const width = low ? 0.49 : 0.48
  const top = at.y + lift + (low ? 0.85 : lift ? 1.14 : 2.27)
  const foot = at.y + lift + (lift ? -0.21 : 0.09)
  const m = camera.matrixWorld.elements
  for (const y of [top, (top + foot) * 0.5, foot]) {
    if (!framed(camera, at.x, y, at.z, 0.79)) continue
    for (const side of [0, -width, width]) {
      if (!Number.isFinite(world.ray([eye.x, eye.y, eye.z], [at.x + m[0] * side, y, at.z + m[2] * side])))
        return true
    }
  }
  return false
}
