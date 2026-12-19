import { frame } from './outside/frame'
import { doorAt, faces } from './outside/destinations'
import { landmarkAt, bathsAt } from './sites'
import { hash, random, turn, Q } from './math'
import { Room } from './room'
import { steel, dark, recolor, concrete, brass, tarnish, wood } from './surfaces'
import { local } from './architecture'

// Every cell has a path toward the origin. The space behind the latched
// stockroom door takes a three-edge detour through the east corridor.
export function parent(seed: number, x: number, z: number) {
  if (x === 0 && z === 1) return [1, 1]
  if (x === 1 && z === 1) return [1, 0]
  return z === 0 || (x !== 0 && hash(seed, x, z, 523) & 1) ? [x - Math.sign(x), z] : [x, z - Math.sign(z)]
}
export function passages(seed: number, x: number, z: number, nx: number, nz: number) {
  if (x === 0 && nx === 0 && Math.min(z, nz) === 0 && Math.max(z, nz) === 1) return 0
  if (x === nx && x === 0 && Math.min(z, nz) >= -2 && Math.max(z, nz) <= 0) return 2
  if (bathsAt(x, z) && bathsAt(nx, nz)) return x === nx ? 2 : 7
  const a = landmarkAt(seed, x, z),
    b = landmarkAt(seed, nx, nz)
  if (a && b && a.u === b.u && a.v === b.v) return 7
  const [px, pz] = parent(seed, x, z),
    [qx, qz] = parent(seed, nx, nz)
  const mandatory = (px === nx && pz === nz) || (qx === x && qz === z)
  const h = hash(seed, Math.min(x, nx), Math.min(z, nz), x === nx ? 12 : 31)
  if (!mandatory && h % 100 > 52) return 0
  const mask = [1, 2, 4, 3, 5, 6, 7, 2, 1, 4][(h >>> 8) % 10]
  if (z === 0 && nz === 0 && Math.min(x, nx) === 0 && Math.max(x, nx) === 1) return mask | 2
  // Reserve the centre lane on both sides. A mandatory connection is moved
  // to one of the side lanes, so the spanning tree can never be severed.
  if (faces(doorAt(seed, x, z), nx, nz) || faces(doorAt(seed, nx, nz), x, z))
    return mask & 5 || (h & 1 ? 1 : 4)
  return mask
}
export function thresholdWalls(seed: number, x: number, z: number, rotation: number, source: Room) {
  const r = new Room('links', source.spec)
  if (!source.ports.length) return r
  const zone = r.spec.zone,
    door = doorAt(seed, x, z)
  const industry = zone === 'garage' || zone === 'pipes' || zone === 'arcade'
  let j = 0
  for (const port of source.ports) {
    const { x: cx, z: cz, a, w, h } = port
    const [px, pz] = turn(cx, cz, rotation * Q)
    const dx = Math.abs(px) > 11 ? Math.sign(px) : 0,
      dz = dx === 0 ? Math.sign(pz) : 0
    const lane = Math.round((dx === 0 ? px : pz) / 7.2) + 1
    const mask = passages(seed, x, z, x + dx, z + dz)
    const k = hash(seed, 2 * x + dx, 2 * z + dz, lane, 246)
    const rng = random(k)
    const position = local(cx, cz, a)
    const wall = (x: number, width: number, offset = 0.018) => {
      const m = r.spec.wall
      r.box(...position(x, h * 0.5, offset), width, h, 0.222, m, a, false, false, 15)
      const [wx, , wz] = position(x, 0, offset)
      r.block(wx, wz, width, 0.228, 0, h, a)
      if (r.spec.base !== null)
        r.box(...position(x, 0.054, offset), width + 0.007, 0.108, 0.241, r.spec.base ?? wood, a)
      r.shade(wx, wz, width * 0.71, 0.397, 0.58, 0.009, a)
    }
    if ((mask & (1 << lane)) === 0) {
      wall(0, w)
      if (lane === 1 && faces(door, x + dx, z + dz)) {
        const [fx, , fz] = position(0, 0, 0.478)
        frame(r, { x: fx, z: fz, a, y: 0 })
      } else if (industry && rng() < 0.31) {
        const m = steel(0x605d55, 0.52)
        r.box(...position(0, 1.158, 0.156), w - 0.39, 2.313, 0.054, m, a)
        for (let i = 0; i < 19; i++)
          r.box(...position(0, 0.056 + i * 0.12, 0.195), w - 0.421, 0.019, 0.037, steel(0x8d8f87, 0.39), a)
        for (const s of [-1, 1])
          r.box(...position(s * (w / 2 - 0.169), 1.162, 0.172), 0.103, 2.311, 0.136, dark, a)
        r.box(...position(0, 0.116, 0.224), 0.293, 0.112, 0.071, tarnish, a)
      } else if (zone !== 'pool' && rng() < 0.163) {
        const panel = industry ? recolor(concrete, 0x4b5b54) : wood
        r.box(...position(0, 1.062, 0.159), 1.103, 2.123, 0.062, dark, a)
        r.box(...position(0, 1.023, 0.196), 0.976, 2.025, 0.031, panel, a)
        r.box(...position(-0.381, 1.054, 0.226), 0.057, 0.173, 0.038, brass, a)
        r.box(...position(-0.31, 1.069, 0.268), 0.172, 0.031, 0.049, brass, a)
        r.box(...position(0, 1.592, 0.215), 0.242, 0.099, 0.019, recolor(tarnish, 0x746749), a)
      }
    } else {
      // Paired jambs agree about the clear width at both ends of the portal.
      const jamb = rng() < 0.36 ? (w - rng.range(1.24, 2.16)) * 0.5 : 0
      r.ports.push({ ...port, w: jamb > 0.2 ? w - 2 * jamb : w })
      if (jamb > 0.2) {
        for (const sign of [-1, 1]) {
          wall((w - jamb) * 0.5 * sign, jamb)
          r.box(
            ...position((w / 2 - jamb + 0.032) * sign, h * 0.5, 0.149),
            0.065,
            h,
            0.047,
            industry ? tarnish : (r.spec.base ?? dark),
            a,
          )
        }
      }
      if (k % 8 < 3 || zone === 'pool' || zone === 'night') {
        const finish =
          industry || zone === 'night' ? steel(0x837e6e, 0.56) : zone === 'hotel' ? brass : r.spec.wall
        r.box(...position(0, 0.004, -0.043), w - 2 * jamb, 0.008, 0.162, finish, a)
        for (const s of [-1, 1])
          r.box(...position(0, 0.011, -0.041 + s * 0.063), w - 2 * jamb, 0.012, 0.008, dark, a)
      }
    }
    j++
  }
  return r
}
