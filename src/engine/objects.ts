import * as T from 'three'
import { byteUnlit, emission } from './radiance'
import { casterLayer } from './fixture-shadows'
import { Apparatus } from './installation'
import { resolve, type Body } from '../game/physics'
import type { Obstacle } from '../world/room'
import { Room, type Spot } from '../world/room'
import { profiles } from '../world/profiles'
import { material, light, paint, steel, dark, steelPipe, type Finish } from '../world/surfaces'
import { Batch } from './geometry'
import { root } from './models'
import { type Plate } from './plate'
import { type Signs } from './signs'
import { type V, add, mul, random, sub, cross, unit, TAU } from '../world/math'
export function parts(make: (r: Room) => void, signs?: Signs) {
  const r = new Room('item', profiles.yellow)
  make(r)
  const batch = new Batch()
  for (const f of r.rects) batch.rect(f, signs!, 1)
  for (const t of r.tubes) batch.tube(t)
  return batch.finish()
}
export function mobileMaterial(p: Plate) {
  // Share the transport uniforms. Only the coordinate source changes for a
  // moving object. Cloning the shader would duplicate the room's texture maps.
  return p.register(
    new T.ShaderMaterial({
      glslVersion: T.GLSL3,
      side: T.DoubleSide,
      vertexShader: p.shader.vertexShader,
      fragmentShader: p.shader.fragmentShader,
      uniforms: { ...p.shader.uniforms, uMobileProp: { value: true } },
    }),
  )
}
export function torus(b: Batch, R: number, r: number, palette: Finish[], n = 32, m = 12) {
  for (let j = 0; j < n; j++) {
    const finish = palette[Math.floor((j * palette.length) / n)]
    for (let k = 0; k < m; k++) {
      const start = b.count
      for (let i = 0; i < 4; i++) {
        const a = ((j + (i === 2 || i === 3 ? 1 : 0)) * TAU) / n,
          t = ((k + (i === 1 || i === 2 ? 1 : 0)) * TAU) / m
        const c = Math.cos(a),
          s = Math.sin(a)
        const nx = c * Math.cos(t),
          ny = Math.sin(t),
          nz = s * Math.cos(t)
        b.write(R * c + nx * r, ny * r, R * s + nz * r, nx, ny, nz, a, t, -1, 0, finish)
      }
      b.quad(start)
    }
  }
}
// Revolve an inflatable panel from one end of its seam to the other. Each band
// gets its own normals to preserve the shallow scallop between vinyl panels.
function balloon(b: Batch, center: V, scale: V, palette: Finish[], tilt = 0, n = 24, m = 12) {
  const ct = Math.cos(tilt),
    st = Math.sin(tilt)
  for (let i = 0; i < n; i++) {
    const skin = palette[Math.floor((i * palette.length) / n)]
    for (let j = 0; j < m; j++) {
      const index = b.count
      for (let k = 0; k < 4; k++) {
        const u = (i + Number(k === 1 || k === 2)) / n,
          v = (j + Number(k > 1)) / m
        const a = TAU * u,
          r = (v - 0.5) * Math.PI
        const nx = Math.cos(a) * Math.cos(r),
          ny = Math.sin(r),
          nz = Math.sin(a) * Math.cos(r)
        const y = ny * scale[1],
          z = nz * scale[2]
        const N = unit([nx / scale[0], ny / scale[1], nz / scale[2]])
        b.write(
          center[0] + nx * scale[0],
          center[1] + y * ct - z * st,
          center[2] + y * st + z * ct,
          N[0],
          N[1] * ct - N[2] * st,
          N[1] * st + N[2] * ct,
          u,
          v,
          -1,
          0,
          skin,
        )
      }
      b.quad(index, true)
    }
  }
}
const swan = (b: Batch) => {
  const white = material(0xedeee6, 'tile', 0.96, 0.236, 0.019),
    cream = paint(0xd6d6ce)
  const orange = paint(0xfb6f18),
    eye = paint(0x1a1816)
  torus(b, 0.625, 0.228, [white], 56, 16)
  balloon(b, [0, 0.056, 0], [0.453, 0.072, 0.453], [cream])
  for (const sign of [-1, 1]) {
    balloon(b, [sign * 0.553, 0.26, -0.03], [0.264, 0.267, 0.709], [white], 0.24)
    for (let k = 0; k < 4; k++) {
      balloon(
        b,
        [sign * (0.744 - k * 0.022), 0.264 + k * 0.069, -0.164 - 0.075 * k],
        [0.103, 0.085, 0.423 - 0.038 * k],
        [white],
        0.333,
        14,
        7,
      )
    }
    balloon(b, [sign * 0.184, 0.267, -0.65], [0.225, 0.173, 0.422], [white], 0.558)
  }
  const path = new T.CatmullRomCurve3(
    [
      [0, 0.093, 0.602],
      [0, 0.334, 0.756],
      [0, 0.624, 0.703],
      [0, 0.943, 0.525],
      [0, 1.272, 0.463],
      [0, 1.383, 0.66],
    ].map((p) => new T.Vector3(...p)),
  )
  const { normals, binormals } = path.computeFrenetFrames(26, false)
  for (let i = 0; i < 26; i++) {
    const j = b.count
    for (const l of [i, i + 1]) {
      const h = l / 26,
        R = 0.116 + 0.084 * (1 - h) ** 3 + 0.036 * h ** 4,
        pos = path.getPointAt(h)
      for (let k = 0; k <= 16; k++) {
        const a = (k / 16) * TAU
        const N = normals[l].clone().multiplyScalar(Math.sin(a)).addScaledVector(binormals[l], Math.cos(a)),
          v = pos.clone().addScaledVector(N, R)
        b.write(v.x, v.y, v.z, N.x, N.y, N.z, k / 16, h, -1, 0, white)
      }
    }
    for (let k = 0; k < 16; k++) {
      const p = j + k
      b.reserve(6)
      b.ids.set([p, p + 17, p + 18, p, p + 18, p + 1], b.at)
      b.at += 6
    }
  }
  balloon(b, [0, 1.37, 0.708], [0.164, 0.158, 0.223], [white], 0.119)
  balloon(b, [0, 1.342, 0.912], [0.124, 0.103, 0.112], [eye], 0.3)
  balloon(b, [0, 1.29, 1.026], [0.112, 0.063, 0.17], [orange], 0.285)
  for (const s of [-1, 1]) {
    balloon(b, [s * 0.147, 1.398, 0.784], [0.021, 0.036, 0.039], [eye], 0.15, 12, 8)
    balloon(b, [s * 0.165, 1.415, 0.79], [0.007, 0.012, 0.008], [white], 0, 10, 6)
  }
}

export const floatGeometry = (n: number, sculpture = false) => {
  const b = new Batch()
  const red = material(0xdc3921, 'tile', 0.92, 0.24, 0.04),
    ivory = material(0xf3edce, 'tile', 0.83, 0.23, 0.02)
  if (sculpture) swan(b)
  else if (n % 4 === 2) {
    const colors = [red, ivory, paint(0x63b4c3), ivory, paint(0xffb633), ivory]
    balloon(b, [0, 0.105, 0], [0.287, 0.287, 0.287], colors, 0.316, 42, 16)
    balloon(b, [0, 0.372, 0.087], [0.061, 0.019, 0.061], [ivory], 0.316, 16, 6)
  } else
    torus(
      b,
      0.358,
      0.104,
      n % 2
        ? [red, ivory, red, ivory, red, ivory, red, ivory]
        : [material(0xffb943, 'tile', 0.93, 0.214, 0.018)],
      48,
      16,
    )
  return b.finish()
}
export function cassette() {
  const bright = material(0xf4b927, 'tile', 1, 0.4, 0.14, 0, 0, 0, 0.36),
    pale = paint(0xf1e7c9),
    strip = paint(0x171919)
  return parts((r) => {
    r.box(0, 0.021, 0, 0.246, 0.041, 0.143, dark)
    r.box(0, 0.022, 0.068, 0.246, 0.038, 0.023, bright)
    r.box(0, 0.044, -0.006, 0.116, 0.006, 0.069, pale)
    for (const s of [-1, 1]) {
      r.box(0.088 * s, 0.042, -0.005, 0.052, 0.003, 0.064, steel(0x70675a))
      r.tube([s * 0.087, 0.043, -0.004], [s * 0.087, 0.046, -0.004], 0.018, pale, 16)
      r.tube([s * 0.087, 0.046, -0.004], [s * 0.087, 0.047, -0.004], 0.009, strip, 12)
    }
    for (let i = 0; i < 3; i++)
      r.box(-0.008, 0.048, -0.014 + i * 0.011, 0.074 - 0.013 * i, 0.002, 0.004, strip)
    r.box(-0.034, 0.021, 0.081, 0.094, 0.021, 0.002, pale)
    r.box(0.093, 0.024, 0.081, 0.016, 0.012, 0.003, light(0xff3621, 2.74, 0))
  })
}
export function masterReel() {
  const b = new Batch(),
    nickel = steel(0xb0a179, 0.32),
    ring = material(0xff8e15, 'iron', 0.26, 0.24, 0.28, 0, 0.12, 0, 2.576)
  torus(b, 0.291, 0.027, [nickel])
  torus(b, 0.254, 0.016, [ring])
  torus(b, 0.088, 0.043, [nickel])
  const r = new Room('spool', profiles.yellow)
  r.tube([0, -0.04, 0], [0, 0.041, 0], 0.051, steelPipe, 18)
  for (let i = 0; i < 5; i++) {
    const a = (TAU * i) / 5
    r.box(Math.sin(a) * 0.192, 0.013, Math.cos(a) * 0.192, 0.063, 0.052, 0.197, nickel, a)
  }
  for (const rect of r.rects) b.rect(rect, undefined!, 1)
  for (const tube of r.tubes) b.tube(tube)
  return b.finish()
}
export function marker(seed: number) {
  const r = random(seed),
    chalk = material(0xf9edc6, 'wall', 0.451, 0.94, 0.66, 0, 0, 0, 0.074)
  return parts((m) => {
    for (const s of [-1, 1])
      for (let i = 0; i < 4; i++) {
        const n = r.range(-0.026, 0.026)
        const a: V = [-0.167, n + s * 0.184, 0.0035]
        const b: V = [0.159, r.range(-0.013, 0.012) - s * 0.163, 0.004]
        const diff = sub(b, a),
          side = mul(unit(cross([0, 0, 1], diff)), r.range(0.007, 0.022))
        m.rect(mul(add(a, b), 0.5), diff, side, chalk, false)
      }
  })
}
function haloMaterial() {
  return new T.ShaderMaterial({
    glslVersion: T.GLSL3,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
    uniforms: { time: { value: 0 } },
    vertexShader: `out vec2 q;
      void main(){q=uv-.5;vec4 p=modelViewMatrix*vec4(0,0,0,1);p.xy+=position.xy;gl_Position=projectionMatrix*p;}`,
    fragmentShader: `in vec2 q;out vec4 color;uniform float time;
      void main(){float k=length(q);float f=(.62+.38*sin(time*3.45));color=emission(vec3(1.,.58,.106),f*(.23*exp(-k*k*32.)+1.89*exp(-k*k*641.)));}`,
  })
}
const mistShader = {
  vertexShader: `uniform float uTime;
  uniform float uBase;
  uniform float uTop;
  out float intensity;
  void main(){
    float f=fract(position.y+uTime*(.98+position.x*.6));
    vec3 p=vec3(position.x*(1.+f),mix(uTop,uBase,f*f),position.z*(1.+f));
    vec4 wp=modelViewMatrix*vec4(p,1.);
    gl_Position=projectionMatrix*wp;
    gl_PointSize=clamp(11./max(1.,-wp.z),1.,6.);
    intensity=.32*(1.-f*f);
  }`,
  fragmentShader: `in float intensity;out vec4 color;
  void main(){vec2 p=gl_PointCoord-.5;float a=1.-smoothstep(.02,.5,length(p*vec2(2.2,1.)));color=emission(vec3(.753,.912,1.),a*intensity);}`,
}
// A weak restoring current keeps toys near their authored position. Resolve in
// the plate's local coordinates so the same pool can be visited at any rotation.
class Float {
  radius: number
  vx = 0
  vz = 0
  angle = 0
  roll = 0
  x: number
  z: number
  y: number
  walls: Obstacle[]
  here?: Room['waterSurfaces'][number]
  constructor(
    public mesh: T.Object3D,
    public spot: Spot,
    index: number,
    room: Room,
  ) {
    this.radius = room.id === 'lantern-bath' ? 0.62 : index % 4 === 2 ? 0.288 : 0.457
    this.x = spot.x
    this.z = spot.z
    this.y = spot.y
    this.walls = room.solids.filter(
      (b) =>
        b.top > this.y - 0.067 &&
        b.bottom < this.y + 0.211 &&
        Math.abs(b.x - spot.x) < b.sx + b.sz + 3.5 &&
        Math.abs(b.z - spot.z) < b.sx + b.sz + 3.5,
    )
    this.here = room.waterSurfaces.find(
      (w) =>
        Math.abs(w.x - spot.x) < w.w / 2 && Math.abs(w.z - spot.z) < w.d / 2 && Math.abs(spot.y - w.y) < 0.22,
    )
  }
  drift(time: number, dt: number, body?: Body) {
    const { mesh, spot } = this,
      t = time * 0.76 + spot.x
    const cx = spot.x + 0.256 * Math.sin(t * 0.53),
      cz = spot.z + 0.24 * Math.cos(t * 0.6)
    if (!body) {
      this.x = cx
      this.z = cz
    } else if (dt > 0) {
      const dx = this.x - body.x,
        dz = this.z - body.z,
        r = Math.hypot(dx, dz)
      if (r < 1.42 && Math.abs(body.y - spot.y) < 0.65) {
        const impulse = Math.max(0, this.radius + 0.273 - r) * 72 + Math.pow(1 - r / 1.42, 2) * 2.75
        this.vx += (dx / Math.max(0.022, r)) * impulse * dt
        this.vz += (dz / Math.max(0.022, r)) * impulse * dt
        this.roll += impulse * dt * 0.071
        this.angle += impulse * dt * 0.21 * Math.sin(spot.z + dx + 0.51)
      }
      const drag = Math.exp(-dt * 1.92)
      this.vx = (this.vx + (cx - this.x) * dt * 1.28) * drag
      this.vz = (this.vz + (cz - this.z) * dt * 1.28) * drag
      const step = Math.min(1, 1.87 / Math.max(0.01, Math.hypot(this.vx, this.vz))) * dt
      this.x += this.vx * step
      this.z += this.vz * step
      for (const b of this.walls)
        if (resolve(this, b, this.radius)) {
          this.vx *= 0.46
          this.vz *= 0.46
        }
      if (this.here) {
        const { x, z, w, d } = this.here
        this.x = T.MathUtils.clamp(this.x, x - w * 0.5 + this.radius, x + w * 0.5 - this.radius)
        this.z = T.MathUtils.clamp(this.z, z - d * 0.5 + this.radius, z + d * 0.5 - this.radius)
      }
      const maxDrift = 2.49 / Math.max(0.01, Math.hypot(this.x - cx, this.z - cz))
      if (maxDrift < 1) {
        this.x = cx + (this.x - cx) * maxDrift
        this.z = cz + (this.z - cz) * maxDrift
      }
      this.roll = Math.min(0.27, this.roll * drag)
    }
    mesh.position.set(
      this.x,
      spot.y + 0.027 * Math.cos(t * 2.19) + 0.183 * this.roll * Math.cos(9 * t),
      this.z,
    )
    mesh.rotation.set(
      0.055 * Math.sin(t * 2.05) + this.roll * Math.sin(t * 8),
      spot.a + 0.201 * Math.sin(t) + this.angle,
      0.08 * Math.cos(t * 0.99) + 0.067 * this.vx,
    )
  }
}
export class Decorations {
  mobile: T.ShaderMaterial
  group = new T.Group()
  apparatus?: Apparatus
  objects: Float[] = []
  private visitor = new T.Vector3()
  private previous = 0
  beacons: T.Mesh[] = []
  reels: T.Mesh[] = []
  halo = haloMaterial()
  sprays: T.Points[] = []
  private own: T.BufferGeometry[] = []
  private print?: T.MeshBasicMaterial
  constructor(
    public plate: Plate,
    private have: ReadonlySet<string>,
    masters: ReadonlySet<string> = new Set(),
  ) {
    const { room } = plate
    this.mobile = mobileMaterial(plate)
    emission(this.halo, plate.byteLighting)
    if (room.installation)
      this.apparatus = new Apparatus(room.installation, plate.data.movements, this.group, this.mobile)
    plate.scene.add(this.group)
    const rng = random(plate.place.seed)
    const mesh = (g: T.BufferGeometry, p: Spot, mat = this.mobile, layer = 2) => {
      const m = new T.Mesh(g, mat)
      this.own.push(g)
      m.position.set(p.x, p.y, p.z)
      m.rotation.y = p.a
      m.layers.set(layer)
      this.group.add(m)
      return m
    }
    if (room.postcard && !have.has(room.id)) {
      const spot = room.postcard
      const paper = mesh(
        parts((r) => {
          r.box(0, 0, 0, 0.299, 0.284, 0.008, paint(0xfbe9d7))
          r.box(0, 0.023, 0.006, 0.273, 0.213, 0.004, paint(0x302c29))
          r.box(0, -0.103, 0.006, 0.16, 0.003, 0.003, paint(0x75644a))
        }),
        spot,
      )
      paper.position.y -= 0.133
      paper.rotateX(-0.219)
      const picture = new T.TextureLoader().load(root + 'media/photos/' + room.id + '.webp')
      picture.colorSpace = T.SRGBColorSpace
      const mat = (this.print = new T.MeshBasicMaterial({ map: picture }))
      if (plate.byteLighting) byteUnlit(mat)
      const g = new T.PlaneGeometry(0.264, 0.198)
      const print = new T.Mesh(g, mat)
      print.position.set(0, 0.023, 0.009)
      print.layers.set(1)
      paper.add(print)
      this.own.push(g)
      const glow = mesh(new T.PlaneGeometry(0.514, 0.514), spot, this.halo, 1)
      glow.position.y += 0.083
      this.beacons.push(paper, glow)
    }
    if (!have.has(room.spec.zone))
      for (const spot of room.tapes) {
        const tape = mesh(cassette(), spot)
        tape.rotation.y += 0.129
        const glow = mesh(new T.PlaneGeometry(0.44, 0.44), spot, this.halo, 1)
        glow.position.y += 0.087
        this.beacons.push(tape, glow)
      }
    if (!masters.has(room.spec.zone))
      for (const spot of room.reels) {
        const reel = mesh(masterReel(), spot)
        const glow = mesh(new T.PlaneGeometry(1.1, 1.1), spot, this.halo, 1)
        glow.position.y += 0.15
        this.reels.push(reel, glow)
      }
    room.floats.forEach((spot, i) => {
      const floating = mesh(floatGeometry(i, room.id === 'lantern-bath'), spot)
      floating.layers.enable(casterLayer)
      this.objects.push(new Float(floating, spot, i, room))
    })
    if (room.leaks.length) {
      const g = new T.BufferGeometry(),
        p = []
      for (let i = 0; i < 149; i++) p.push(rng.range(-0.054, 0.054), rng(), rng.range(-0.054, 0.054))
      g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
      this.own.push(g)
      for (const spot of room.leaks) {
        const mat = new T.ShaderMaterial({
          glslVersion: T.GLSL3,
          ...mistShader,
          transparent: true,
          depthWrite: false,
          blending: T.AdditiveBlending,
          uniforms: { uTime: { value: 0 }, uBase: { value: room.spec.water ?? 0 }, uTop: { value: spot.y } },
        })
        emission(mat, plate.byteLighting)
        const pts = new T.Points(g, mat)
        pts.layers.set(1)
        pts.position.set(spot.x, 0, spot.z)
        pts.frustumCulled = false
        this.group.add(pts)
        this.sprays.push(pts)
      }
    }
  }
  update(time: number, collected: boolean, simple: boolean, master = false, body?: Body) {
    this.halo.uniforms.time.value = time
    if (this.apparatus) {
      const point = body ? this.visitor.set(body.x, body.y, body.z).applyMatrix4(this.plate.inv) : undefined
      this.apparatus.update(time, point)
    }
    for (const object of this.reels) object.visible = !master
    if (this.reels[0]) {
      this.reels[0].rotation.y = 0.42 * time
      this.reels[0].position.y = 1.132 + 0.054 * Math.cos(time * 1.35)
    }
    const { room, deck } = this.plate
    collected ||= this.have.has(room.postcard ? room.id : room.spec.zone)
    deck?.tick(time, collected)
    for (const object of this.beacons) object.visible = !collected
    if (this.objects.length) {
      const local = body ? this.visitor.set(body.x, body.y, body.z).applyMatrix4(this.plate.inv) : undefined
      const dt = T.MathUtils.clamp(time - this.previous, 0, 0.1)
      this.previous = time
      for (const toy of this.objects) toy.drift(time, dt, local)
    }
    for (let i = 0; i < this.sprays.length; i++) {
      const pts = this.sprays[i]
      pts.visible = !simple || i < 3
      ;(pts.material as T.ShaderMaterial).uniforms.uTime.value = time * i * 0.016 + time
    }
  }
  dispose() {
    this.group.removeFromParent()
    for (const g of this.own) g.dispose()
    for (const pts of this.sprays) (pts.material as T.Material).dispose()
    this.print?.map?.dispose()
    this.print?.dispose()
    this.mobile.dispose()
    this.halo.dispose()
  }
}
