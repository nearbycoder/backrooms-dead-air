import { type Room, type Spot } from '../room'
import { local } from '../architecture'
import { steel, paint, light, dark, brass } from '../surfaces'
import { width, height } from './destinations'
export function frame(r: Room, p: Spot, standalone = false) {
  const { x, y, z, a } = p,
    t = local(x, z, a)
  const metal = steel(0x5f635a, 0.49),
    enamel = paint(0xbfbca3)
  if (standalone) {
    r.mass(...t(0, y + height / 2, -0.279), width + 0.274, height + 0.227, 0.277, metal, a)
    r.box(...t(0, y + height * 0.5, -0.454), width - 0.19, height - 0.209, 0.131, enamel, a)
  }
  r.box(...t(0, y + height * 0.5, -0.117), width + 0.06, height, 0.104, dark, a)
  for (const s of [-1, 1]) {
    const side = s * (width * 0.5 + 0.081)
    r.box(...t(side, y + height / 2, -0.094), 0.161, height + 0.124, 0.499, metal, a, false, true)
    r.box(...t(side, y + height / 2, 0.158), 0.117, height + 0.076, 0.036, enamel, a)
    r.box(...t(s * (width * 0.5 + 0.007), y + height / 2, 0.056), 0.041, height + 0.019, 0.122, brass, a)
    for (const h of [0.221, 1.21, 2.06]) r.box(...t(side, y + h, 0.177), 0.03, 0.031, 0.016, dark, a)
    const [cx, , cz] = t(side, y, 0)
    r.block(cx, cz, 0.159, 0.355, y, y + height, a)
  }
  r.box(...t(0, y + height + 0.064, -0.072), width + 0.344, 0.153, 0.527, metal, a, false, true)
  r.box(...t(0, y + height + 0.051, 0.173), width + 0.34, 0.112, 0.037, enamel, a)
  r.box(...t(0, y + height + 0.067, 0.204), 0.316, 0.047, 0.037, light(0xff7138, 2.912, 0), a)
  r.box(...t(0, y + 0.009, 0.04), width, 0.017, 0.491, metal, a)
  for (let j = 0; j < 4; j++) r.box(...t(0, y + 0.019, 0.058 * j + 0.027), width, 0.016, 0.009, brass, a)
}
