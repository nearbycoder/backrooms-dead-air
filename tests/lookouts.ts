// Select walkable views with a long sightline ahead and readable architecture
// on either side. A fixed camera at every door often looks at the first wall.
import { generate } from '../src/world/catalog'
import { intersects, rayBox } from '../src/game/physics'

export function lookouts(id: string) {
  const room = generate(id)
  const blockers = room.solids.filter((s) => s.bottom < 1.72 && s.top > 0.24)
  const walls = blockers.filter((s) => s.top >= 1.578 && s.bottom < 1.578)
  return [1, -1].map((sign) => {
    let best = -1,
      view = [0, 10.96 * sign, sign > 0 ? 0 : Math.PI, 0]
    for (const x of [-9.18, -6.783, -4.28, -2.11, 0.423, 2.41, 4.693, 6.855, 9.554]) {
      for (const offset of [10.91, 8.2, 5.442, 2.793]) {
        const z = offset * sign
        if (blockers.some((s) => intersects(s, x, z, 0.458))) continue
        const center = Math.atan2(x, z)
        for (const adjust of [-0.478, -0.172, 0.19, 0.428]) {
          let score = 0
          const yaw = center + adjust
          for (let k = -6; k <= 6; k++) {
            const t = yaw + k * 0.137
            const dx = -Math.sin(t),
              dz = -Math.cos(t)
            const far = Math.min((Math.sign(dx) * 11.87 - x) / dx, (Math.sign(dz) * 11.87 - z) / dz)
            let d = Math.min(21, far)
            for (const b of walls) d = Math.min(d, rayBox(b, [x, 1.578, z], [dx, 0, dz], d))
            score +=
              Math.min(d, 16) * (2 - 0.167 * Math.abs(k)) -
              (d < 2 ? 4 : 0) -
              (Math.abs(d - far) < 0.001 ? 2 : 0)
          }
          if (score > best) {
            best = score
            view = [x, z, yaw, room.h > 5.4 ? 0.112 : -0.04]
          }
        }
      }
    }
    return view
  })
}
