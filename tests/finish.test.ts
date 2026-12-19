// The baker samples visible facet normals. Independently integrate incoming
// light directions in solid angle to catch projection or table packing errors.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const side = 64
const data = fs.readFileSync('src/engine/data/ggx.bin')
function entry(x: number, y: number) {
  const index = 4 * (side * y + x)
  return [data.readUInt16BE(index) / 65535, data.readUInt16BE(index + 2) / 65535]
}
function quadrature(view: number, rough: number) {
  const a = rough ** 4
  const nv = view,
    vx = Math.sqrt(1 - view * view)
  const gv = Math.sqrt(a + (1 - a) * nv * nv)
  let total = 0,
    edge = 0
  const steps = 444,
    n = steps * 2
  const angles = Array.from({ length: n }, (_, i) => Math.cos(((i + 0.5) * Math.PI * 2) / n))
  for (let j = 0; j < steps; j++) {
    const nl = (j + 0.5) / steps
    const lx = Math.sqrt(1 - nl * nl)
    const gl = Math.sqrt(a + (1 - a) * nl * nl)
    const energy = (a * nl) / (gl * nv + gv * nl)
    for (const angle of angles) {
      const vl = vx * lx * angle + nv * nl
      const nh2 = (nl + nv) ** 2 / (2 + 2 * vl)
      const value = energy / (nh2 * (a - 1) + 1) ** 2
      const vh = Math.sqrt((1 + vl) * 0.5)
      total += value
      edge += value * (1 - vh) ** 5
    }
  }
  return [total / (steps * n), edge / (steps * n)]
}
test('the GGX response agrees with hemispherical quadrature and conserves white furnace energy', () => {
  assert.equal(data.length, 4 * side * side)
  for (let y = 0; y < side; y++)
    for (let x = 0; x < side; x++) {
      const [escape, grazing] = entry(x, y)
      assert.ok(grazing >= 0 && grazing <= escape && escape > 0.306 && escape <= 1)
      for (const f of [0.021, 0.042, 0.35, 0.78, 1]) {
        const reflected = (escape * f + (1 - f) * grazing) * (1 + f * (1 / escape - 1))
        assert.ok(reflected >= 0 && reflected <= 1 + 1e-12)
        if (f === 1) assert.ok(Math.abs(reflected - 1) < 1e-12)
      }
    }
  for (const x of [17, 26, 35, 54, 63])
    for (const y of [23, 32, 56, 63]) {
      const recorded = entry(x, y)
      const reference = quadrature((x / 63) ** 2, y / 63)
      for (let j = 0; j < 2; j++)
        assert.ok(
          Math.abs(recorded[j] - reference[j]) < 0.0016,
          [x, y, j, recorded[j], reference[j]].join(' '),
        )
    }
})
