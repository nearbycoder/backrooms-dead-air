import { Euler, Matrix4 } from 'three'
import { type V, add } from '../../src/world/math'
import { type Rect, type Room } from '../../src/world/room'
import { material } from '../../src/world/surfaces'

// Small Blender parts mostly share the probes. Give the solver the large
// silhouettes and the open space beneath the furniture. Rectangles are
// two-sided in the BVH. They neither consume atlas space nor ship as meshes.
export function shadowShapes(r: Room) {
  const shapes: Rect[] = []
  for (const { kind, p, pitch, yaw, roll, scale, tint } of r.models) {
    const rot = new Matrix4().makeRotationFromEuler(new Euler(pitch, yaw, roll, 'YXZ')).elements
    const vector = (x: number, y: number, z: number): V => {
      const u = x * scale[0],
        v = y * scale[1],
        w = z * scale[2]
      return [
        rot[0] * u + rot[4] * v + rot[8] * w,
        rot[1] * u + rot[5] * v + rot[9] * w,
        rot[2] * u + rot[6] * v + rot[10] * w,
      ]
    }
    const wood = tint ?? 0x916544,
      metal = 0x575556
    function quad(x: number, y: number, z: number, u: V, v: V, color = wood) {
      shapes.push({
        p: add(p, vector(x, y, z)),
        u: vector(...u),
        v: vector(...v),
        m: material(color),
        map: false,
        trace: true,
        density: 1,
      })
    }
    function top(x: number, y: number, z: number, w: number, d: number, color = wood) {
      quad(x, y, z, [w, 0, 0], [0, 0, d], color)
    }
    function post(x: number, y: number, z: number, d: number, h: number, color = metal) {
      quad(x, y, z, [d, 0, 0], [0, h, 0], color)
      quad(x, y, z, [0, 0, d], [0, h, 0], color)
    }
    function legs(w: number, d: number, h: number, thickness: number) {
      for (const s of [-1, 1]) for (const k of [-1, 1]) post((s * w) / 2, h / 2, (k * d) / 2, thickness, h)
    }
    switch (kind) {
      case 'chair':
        top(0, 0.451, 0, 0.417, 0.39)
        quad(0, 0.756, -0.206, [0.424, 0, 0], [0, 0.202, -0.031])
        legs(0.348, 0.312, 0.454, 0.024)
        break
      case 'officechair':
        top(0, 0.481, 0, 0.533, 0.497, metal)
        quad(0, 0.777, -0.231, [0.468, 0, 0], [0, 0.484, -0.082], metal)
        post(0, 0.239, 0, 0.089, 0.443)
        break
      case 'table':
      case 'desk': {
        const desk = kind === 'desk',
          w = desk ? 1.44 : 1.16,
          h = desk ? 0.732 : 0.719
        top(0, h, 0, w, desk ? 0.713 : 0.774)
        legs(w - 0.12, 0.594, h, 0.05)
        break
      }
      case 'bench':
      case 'sofa': {
        const deep = kind === 'sofa'
        top(0, 0.432, 0, 1.81, deep ? 0.77 : 0.49)
        quad(0, 0.642, deep ? -0.353 : -0.216, [1.79, 0, 0], [0, 0.357, -0.061])
        if (!deep) legs(1.55, 0.392, 0.426, 0.066)
        break
      }
      case 'stool':
        top(0, 0.645, 0, 0.31, 0.314)
        post(0, 0.318, 0, 0.059, 0.64)
        break
      case 'lamp':
        post(0, 0.751, 0, 0.041, 1.47)
        top(0, 1.418, 0, 0.352, 0.341, 0xc3a071)
        break
      case 'fan':
        post(0, 0.642, 0, 0.046, 1.25)
        quad(0, 1.32, 0, [0.426, 0, 0], [0, 0.383, 0], metal)
        break
      case 'plant':
        post(0, 0.234, 0, 0.293, 0.449, 0x74563b)
        post(0, 0.826, 0, 0.214, 0.719, 0x465b32)
        break
      case 'crt':
      case 'register':
        post(0, 0.179, 0, 0.386, 0.349, 0x504944)
        top(0, 0.347, 0, 0.412, 0.359, 0x666257)
        break
      case 'carton':
        top(0, 0.374, 0, 0.524, 0.437, 0x906c47)
        post(0, 0.186, 0, 0.486, 0.373, 0xa77c54)
        break
      case 'file':
      case 'locker': {
        const h = kind === 'locker' ? 1.92 : 1.418
        top(0, h, 0, 0.515, 0.531, 0x84817c)
        post(0, h * 0.5, 0, 0.536, h, 0x797362)
        break
      }
      case 'car':
        top(0, 1.272, -0.109, 1.581, 2.257, 0x434347)
        top(0, 0.72, 0, 1.732, 4.032, 0x434347)
        quad(0, 0.72, 0, [0, 0, 3.897], [0, 0.921, 0], 0x444545)
        break
    }
  }
  return shapes
}
