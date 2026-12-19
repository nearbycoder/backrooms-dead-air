import { Room, type Spot } from './room'
import { brass, dark, material, steel, light, timber, paint, steelPipe } from './surfaces'
import { landing } from './details'
import { Q, turn } from './math'
import type { Passage } from './outside/destinations'

export const CAR = 'service-car'
export const gap = 1.798
// Lift spots mark the call button. The doorway plane starts at the sill.
export const landingHeight = (at: Spot) => at.y - 1.35
export function liftDoor(at: Spot): Passage {
  const [dx, dz] = turn(0, -0.104, at.a)
  return { id: CAR, x: at.x + dx, z: at.z + dz, y: landingHeight(at), a: at.a }
}

export function serviceCar() {
  const metal = steel(0xa6987e, 0.47),
    trim = steel(0x65594c, 0.31),
    walnut = timber(0x74452d)
  const floor = material(0x674944, 'carpet', 1.6, 0.83, 0.44)
  const r = new Room(CAR, {
    zone: 'hotel',
    name: 'Service elevator',
    h: 2.67,
    wall: walnut,
    top: metal,
    floor,
    base: trim,
    tint: 0xb08c6b,
    fog: 0.01,
    reverb: 0.34,
  })
  r.ground(0, 0, 2.74, 3.54)
  r.ground(0, 0, 2.78, 3.44, metal, r.h, true)
  r.wall(0, -1.61, 2.78, 0.112)
  r.box(0, 0.081, -1.54, 2.74, 0.138, 0.05, trim)
  for (const s of [-1, 1]) {
    r.wall(s * 1.407, 0.017, 0.114, 3.37)
    r.box(s * 1.26, 1.34, 1.635, 0.225, 2.68, 0.275, trim)
    r.box(s * 1.33, 1.32, -1.519, 0.072, 2.64, 0.093, metal)
    for (const z of [-1.124, -0.47, 0.217, 0.904, 1.34]) {
      r.box(s * 1.343, 1.33, z, 0.018, 2.66, 0.03, trim)
    }
    for (const y of [0.33, 2.31]) {
      r.box(s * 0.634, y, -1.548, 1.29, 0.026, 0.024, brass)
      r.box(s * 1.34, y, 0, 0.026, 0.026, 3.15, brass)
    }
    r.box(s * 1.334, 0.081, 0, 0.044, 0.14, 3.2, metal)
    r.tube([s * 1.23, 0.92, -1.392], [s * 1.23, 0.92, 0.919], 0.034, brass, 16)
    for (const z of [-1.331, -0.268, 0.841]) r.tube([s * 1.225, 0.92, z], [s * 1.378, 0.92, z], 0.019, metal)
    r.box(s * 0.705, 2.634, -0.19, 1.25, 0.048, 2.961, dark)
    r.box(s * 0.674, 2.59, -0.18, 0.083, 0.169, 3.01, trim)
    for (let k = 0; k < 3; k++) r.box(s * 0.678, 2.563, -1.209 + k * 1.066, 1.299, 0.084, 0.067, metal)
    for (const x of [0.285, 0.912]) r.box(s * x, 1.319, -1.553, 0.026, 2.65, 0.025, trim)
    r.box(s * 1.089, 0.006, 0.021, 0.029, 0.01, 2.579, brass)
    r.box(0, 0.006, s * 1.264, 2.18, 0.009, 0.029, brass)
    for (let i = 0; i < 22; i++) r.box(s * 1.333, 2.463, -0.91 + i * 0.077, 0.018, 0.114, 0.029, dark)
  }
  for (const z of [-0.678, 0.34]) r.lamp(0, z, 1.68, 0xffedc2, 2.53, 0, 1.135, 0.86)
  r.tube([-1.218, 0.922, -1.414], [1.218, 0.922, -1.414], 0.033, brass, 16)
  for (const x of [-1.131, 0, 1.131]) r.tube([x, 0.922, -1.418], [x, 0.922, -1.558], 0.023, trim)
  r.box(0, 1.655, -1.534, 1.222, 0.442, 0.068, metal)
  r.box(0, 1.651, -1.493, 1.182, 0.398, 0.022, dark)
  r.sign('carName', 0, 1.727, -1.476, 0.825, 0.143, 0, 0.16)
  r.sign('capacity', 0, 1.562, -1.478, 0.789, 0.079, 0, 0.083)
  // Passenger panel, call grilles, warning label and inspection certificate.
  r.box(-1.318, 1.321, 0.76, 0.076, 1.688, 0.48, metal)
  for (let i = 0; i < 12; i++) {
    const z = 0.643 + (i % 2) * 0.198,
      y = 0.778 + Math.floor(i / 2) * 0.142
    r.tube([-1.285, y, z], [-1.26, y, z], 0.052, trim, 14)
    r.tube([-1.261, y, z], [-1.245, y, z], 0.036, i === 9 ? light(0xeb4918, 1.2, 0) : paint(0x372d2b), 14)
    r.box(-1.24, y, z, 0.005, 0.016, 0.011, i % 3 ? brass : steelPipe)
  }
  r.box(-1.267, 1.702, 0.762, 0.035, 0.184, 0.358, dark)
  for (let j = 0; j < 7; j++) r.box(-1.243, 1.702, 0.62 + j * 0.047, 0.014, 0.078, 0.028, steel(0x392c1d))
  for (let j = 0; j < 5; j++) r.box(-1.269, 1.951 + j * 0.03, 0.766, 0.025, 0.009, 0.203, dark)
  r.sign('carNotice', 1.327, 1.694, 0.84, 0.626, 0.266, -Q, 0.06)
  r.box(0, 0.016, 1.327, 1.831, 0.032, 0.339, metal)
  for (let i = 0; i < 4; i++) r.box(0, 0.035, 1.204 + i * 0.068, 1.831, 0.007, 0.017, trim)
  landing(r, 0, 1.85, Math.PI)
  return r
}
