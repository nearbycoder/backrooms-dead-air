import { clamp, mix, TAU } from '../world/math'
import { STORE_START } from '../world/store'
import { ARRIVAL } from '../world/threshold'
import type { Controls } from './controls'
import type { Physics } from './physics'
import type { PerspectiveCamera } from 'three'
import type { Preferences } from '../ui/config'
export class Player {
  x = 0
  z = 0
  y = 0
  yaw = 0
  pitch = 0
  vx = 0
  vz = 0
  fatigue = 0
  winded = false
  speed = 0
  pace = 0
  duck = 0
  sway = 0
  rise = 0
  jolt = 0
  lean = 0
  eye = 1.6
  stride = 0
  dist = 0
  torch = false
  crouch = false
  running = false
  constructor() {
    this.reset(true)
  }
  reset(shop: boolean) {
    Object.assign(this, shop ? STORE_START : ARRIVAL)
    this.vx =
      this.vz =
      this.y =
      this.rise =
      this.lean =
      this.jolt =
      this.duck =
      this.pace =
      this.fatigue =
      this.speed =
      this.sway =
      this.stride =
        0
    this.winded = this.crouch = this.running = this.torch = false
    this.eye = 1.6
    if (shop) this.dist = 0
  }
  move(
    dt: number,
    input: ReturnType<Controls['sample']>,
    physics: Physics,
    step: () => void,
    ready?: (x: number, z: number) => boolean,
  ) {
    const { x, z, run, duck } = input
    this.yaw -= input.yaw
    this.pitch = clamp(this.pitch - input.pitch, -1.47, 1.47)
    this.crouch = duck || !physics.free(this.x, this.z, this.y, 0.22, 1.71)
    this.running = run && !this.crouch && !this.winded && Math.hypot(x, z) > 0.32
    const wet = physics.inWater(this)
    const speed = (this.crouch ? 1.22 : this.running ? 5.17 : 2.54) * (wet ? 0.83 : 1)
    const s = Math.sin(this.yaw),
      c = Math.cos(this.yaw)
    const easing = 1 - Math.exp(-dt * (this.running ? 9 : 16))
    this.vx = mix(this.vx, (x * c + z * s) * speed, easing)
    this.vz = mix(this.vz, (z * c - x * s) * speed, easing)
    const prevX = this.x,
      prevZ = this.z,
      prevY = this.y
    let distance = physics.move(this, this.vx * dt, this.vz * dt, this.crouch ? 1.08 : 1.74)
    if (ready && !ready(this.x, this.z)) {
      this.x = prevX
      this.z = prevZ
      this.y = prevY
      distance = this.vx = this.vz = 0
    }
    this.speed = distance / Math.max(dt, 0.001)
    this.dist += distance
    this.fatigue = clamp(this.fatigue + (this.running && this.speed > 3 ? 0.106 : -0.069) * dt)
    if (this.fatigue >= 0.998) this.winded = true
    if (this.fatigue < 0.53) this.winded = false
    this.pace = mix(this.pace, Math.min(this.speed / 2.4, 1.48), 1 - Math.exp(-dt * 9))
    const phase = distance / (this.crouch ? 0.61 : this.running ? 1.12 : 0.829)
    const last = this.stride
    this.stride += phase
    this.jolt *= Math.exp(-dt * 17)
    if (Math.floor(this.stride) > Math.floor(last)) {
      this.jolt = this.running ? 0.033 : this.crouch ? 0.009 : 0.021
      step()
    }
    this.rise = mix(this.rise, this.y, 1 - Math.exp(-dt * 14))
    this.duck = mix(this.duck, this.crouch ? 1 : 0, 1 - Math.exp(-dt * 12))
    this.lean = mix(this.lean, x * 0.015 + clamp(input.yaw, -0.06, 0.06) * 0.115, 1 - Math.exp(-dt * 6))
  }
  apply(cam: PerspectiveCamera, time: number, prefs: Preferences, offset = 0, roll = 0) {
    const bob =
      (Math.sin(this.stride * TAU - 0.64) * 0.021 * this.pace -
        this.jolt +
        Math.sin(time * (1.64 + this.fatigue * 2.35)) * (0.004 + 0.016 * this.fatigue)) *
      prefs.bob
    this.eye = this.rise + 1.6 - 0.65 * this.duck + bob
    const shift = Math.sin(this.stride * Math.PI) * 0.024 * this.pace * prefs.bob
    cam.position.set(
      this.x + Math.cos(this.yaw) * shift,
      this.eye + offset,
      this.z - Math.sin(this.yaw) * shift,
    )
    cam.rotation.set(this.pitch + bob * 0.19, this.yaw, roll + (-this.lean + 0.29 * shift) * prefs.bob, 'YXZ')
    const fov = prefs.fov + clamp(this.speed - 3, 0, 2) * 1.34 * prefs.bob
    if (Math.abs(cam.fov - fov) > 0.01) {
      cam.fov = fov
      cam.updateProjectionMatrix()
    }
  }
}
