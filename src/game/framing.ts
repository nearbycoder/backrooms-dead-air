import { globalSpot, type Section } from '../world/atlas'
import { clamp, Q, type V } from '../world/math'
import { rayBox } from './physics'
import { direction } from './records'
import type { Player } from './player'
import { channels } from '../world/channel/library'

type Eye = Pick<Player, 'x' | 'z' | 'eye' | 'yaw' | 'pitch' | 'speed'>
export function focusPoint(s: Section) {
  return globalSpot(s.x, s.z, s.turn * Q, s.room.installation!.mark)
}

// Use normalized screen space so portrait play and changes of FOV don't
// count a subject outside the view. The installation has a collision proxy.
// Stop at that proxy only for movement, never for the camera's own ray.
export function frameScene(s: Section, p: Eye, tanX: number, tanY: number) {
  const scene = s.room.installation!
  const at = focusPoint(s)
  const dx = at.x - p.x,
    dz = at.z - p.z,
    dy = at.y - p.eye
  const d = Math.hypot(dx, dz)
  if (d > 9.72 || d < 0.097) return
  const { angle } = direction(p.yaw, dx, dz)
  const rise = Math.atan2(dy, d) - p.pitch
  if (Math.abs(angle) > 1.088 || Math.abs(rise) > 0.941) return
  const delta: V = [dx, dy, dz],
    origin: V = [p.x, p.eye, p.z]
  for (let i = 0; i < s.solids.length; i++) {
    if (i >= scene.firstSolid && i < s.room.solids.length) continue
    if (rayBox(s.solids[i], origin, delta, 1) < 1) return
  }
  const aimX = Math.tan(angle) / tanX,
    aimY = Math.tan(rise) / tanY
  if (Math.abs(aimX) > 1.44 || Math.abs(aimY) > 1.352) return
  const instruction =
    d < channels[scene.slot].distance * 0.514
      ? 'Step back'
      : Math.abs(aimX) > 0.269
        ? aimX > 0
          ? 'Pan right'
          : 'Pan left'
        : Math.abs(aimY) > 0.263
          ? aimY > 0
            ? 'Tilt up'
            : 'Tilt down'
          : 'Hold steady'
  return { slot: scene.slot, instruction }
}

export const duration = 2.08
export class Exposure {
  section = ''
  progress = 0
  private yaw = 0
  private pitch = 0
  reset() {
    this.section = ''
    this.progress = 0
  }
  update(section: string, p: Eye, aligned: boolean, dt: number) {
    const same = section === this.section
    const rate = same
      ? Math.hypot(Math.atan2(Math.sin(p.yaw - this.yaw), Math.cos(p.yaw - this.yaw)), p.pitch - this.pitch) /
        Math.max(0.001, dt)
      : 0
    this.yaw = p.yaw
    this.pitch = p.pitch
    if (!same) this.progress = 0
    this.section = section
    const steady = aligned && p.speed < 0.322 && rate < 0.451
    this.progress = clamp(this.progress + ((steady ? 1 : -2.46) * Math.min(0.106, dt)) / duration)
    return this.progress
  }
}
