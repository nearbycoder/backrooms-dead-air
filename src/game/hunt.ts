import { Creature, type Species } from '../engine/creature'
import type { Session } from './session'
import { type Body } from './physics'
import { framed, onScreen, perchLift } from './sight'
import { Pathfinder } from './navigation'
import { direction } from './records'
import { clamp, hash, mix, random, smooth, TAU, type Rng } from '../world/math'
import { where } from '../world/atlas'

type State = 'perched' | 'dropping' | 'stalking' | 'chasing' | 'searching' | 'retreat' | 'caught'
const separation = (a: Body, b: Body) => Math.hypot(a.x - b.x, a.z - b.z)
const copy = (a: Body) => ({ x: a.x, y: a.y, z: a.z })
const aim = (a: Body, b: Body) => Math.atan2(b.x - a.x, b.z - a.z)
const angleDiff = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a))
export class Hunter {
  mode: State = 'perched'
  model: Creature
  x: number
  y: number
  z: number
  yaw: number
  nextPlan = 0
  time = 0
  age = 0
  path: Body[] = []
  routeRefresh = 0
  lost = 0
  quiet = 0
  stunned = 0
  lastStun = -5
  phase = 0
  currentSpeed = 0
  lastStride = 0
  nextTick = 0
  anger = 0
  last: Body
  goal: Body
  lift = 0
  maxLift = 0
  locator = new Pathfinder()
  rng: Rng
  redirection = 0
  warning = false
  lastVisible = 0
  constructor(
    public g: Session,
    public species: Species,
    source: Body,
    perch: boolean,
  ) {
    this.x = source.x
    this.z = source.z
    this.y = source.y
    this.rng = random(hash(g.seed, Math.round(g.elapsed), Math.round(this.z)))
    const plate = g.engine.plates.get(where(this.x, this.z))!
    this.model = new Creature(species, g.exploration.decorations.get(plate.place.key)!.mobile)
    this.model.attach(g.engine.scene)
    const p = g.player
    this.yaw = aim(this, p)
    this.last = copy(p)
    this.goal = copy(this)
    if (perch) this.maxLift = this.lift = perchLift(g.world.section(this.x, this.z), source)
    if (!this.maxLift) this.mode = 'stalking'
    this.animate(0, false)
  }
  get height() {
    return this.species === 'spool' ? 0.81 : 1.75
  }
  get eye() {
    return this.y + this.lift + (this.species === 'spool' ? 0.49 : this.mode === 'perched' ? 0.83 : 1.7)
  }
  setState(state: State) {
    this.mode = state
    this.age = 0
    this.nextPlan = 0
    this.routeRefresh = 0
    this.path = []
  }
  heard(d: number, visible: boolean) {
    const p = this.g.player
    const loud = p.running && p.speed > 2.85
    const concrete = ['garage', 'pipes', 'pool'].includes(this.g.current.room.spec.zone)
    return (
      d <
      (p.speed < 0.15 ? 1.17 : p.crouch ? 1.95 : loud ? 16.5 : 6.5) *
        (concrete ? 1.19 : 1) *
        (visible ? 1 : 0.52)
    )
  }
  move(dt: number, speed: number) {
    const physics = this.g.world,
      target = this.goal
    const dist = separation(this, target)
    if (dist < 0.16 || speed === 0) {
      this.currentSpeed *= Math.exp(-dt * 16)
      return
    }
    if (this.time >= this.nextPlan) {
      this.nextPlan = this.time + 0.265
      const straight =
        physics.clear(this, target, this.height * 0.47, 0.212) &&
        physics.clear(this, target, 0.272, 0.212) &&
        Math.abs(this.y - target.y) < 0.36
      if (straight) this.path = []
      else if (this.time >= this.routeRefresh || !this.path.length) {
        this.routeRefresh = this.time + 0.75
        this.path = this.locator.route(physics, this, target, this.height)
      }
    }
    while (this.path.length && separation(this, this.path[0]) < 0.171) this.path.shift()
    const dest = this.path[0] ?? target
    const dir = aim(this, dest)
    this.yaw += angleDiff(this.yaw, dir) * (1 - Math.exp(-dt * 9))
    const travel = Math.min(speed * dt, separation(this, dest))
    const displacement = physics.move(
      this,
      Math.sin(dir) * travel,
      Math.cos(dir) * travel,
      this.height,
      0.204,
    )
    this.currentSpeed = mix(this.currentSpeed, displacement / Math.max(0.001, dt), 1 - Math.exp(-dt * 14))
    this.phase += displacement * (this.species === 'spool' ? 3.98 : 2.87)
  }
  animate(dt: number, seen: boolean) {
    const d = this.g.exploration.decorations.get(where(this.x, this.z))
    if (!d) {
      this.model.body.visible = this.model.shade.visible = false
      return
    }
    const m = this.model
    m.body.visible = m.shade.visible = true
    m.body.material = d.mobile
    const attack = this.mode === 'caught' ? smooth(this.age / 0.423) : 0
    const active = this.mode === 'chasing' || this.mode === 'caught'
    this.anger = mix(this.anger, active ? 1 : 0, 1 - Math.exp(-dt * 5.44))
    m.place(this.x, this.y, this.z, this.yaw, this.lift)
    m.pose({
      time: this.time,
      phase: this.phase,
      speed: this.currentSpeed,
      perch: this.maxLift ? clamp(this.lift / this.maxLift) : 0,
      alert: this.anger,
      attack,
      recoil: smooth(this.stunned / 0.34),
      watch: Number(seen),
    })
  }
  wander(escape: boolean) {
    const rng = this.rng,
      p = this.g.player
    for (let i = 0; i < 10; i++) {
      const a = escape ? aim(p, this) + rng.range(-0.89, 0.89) : rng() * TAU
      const d = rng.range(2.8, escape ? 9.6 : 6.4)
      const x = this.x + Math.sin(a) * d,
        z = this.z + Math.cos(a) * d
      const y = this.g.world.floor(x, z, this.y)
      if (this.g.world.free(x, z, y, 0.32, this.height)) {
        this.goal = { x, z, y }
        return
      }
    }
  }
  perceive() {
    const g = this.g,
      p = g.player,
      dx = this.x - p.x,
      dz = this.z - p.z
    const d = Math.max(0.001, Math.hypot(dx, dz))
    const sight = d < 26 && !isFinite(g.world.ray([p.x, p.eye, p.z], [this.x, this.eye, this.z], 0.021))
    const dot = (-Math.sin(p.yaw) * dx - Math.cos(p.yaw) * dz) / d
    const vertical = Math.atan2(this.eye - p.eye, d)
    const angle = dot * Math.cos(vertical) * Math.cos(p.pitch) + Math.sin(p.pitch) * Math.sin(vertical)
    const camera = g.engine.camera
    camera.updateMatrixWorld()
    const watched =
      sight &&
      (framed(camera, this.x, this.eye, this.z, 0.15) ||
        framed(camera, this.x, this.eye - (this.species === 'spool' ? 0.17 : 0.624), this.z, 0.18))
    const light = p.torch && sight && angle > 0.918 && d < 14
    return { sight, watched, light, d, pan: direction(p.yaw, dx, dz).pan }
  }
  tick(dt: number) {
    const game = this.g,
      p = game.player
    this.time += dt
    this.age += dt
    if (this.mode === 'caught') {
      this.seize(dt)
      return true
    }
    const { d, sight, watched, light, pan } = this.perceive()
    if (watched) this.lastVisible = this.time
    if ((d > 30 && this.time - this.lastVisible > 1.6) || !game.engine.plates.has(where(this.x, this.z)))
      return false
    const sound = game.sound
    const listener = this.species === 'listener',
      spool = this.species === 'spool'
    const audible = this.heard(d, sight)
    const rear = -(this.x - p.x) * Math.sin(p.yaw) - (this.z - p.z) * Math.cos(p.yaw) < -0.42 * d
    const bearing = rear
      ? pan < -0.25
        ? 'behind you on the left'
        : pan > 0.25
          ? 'behind you on the right'
          : 'behind you'
      : pan < -0.32
        ? 'on the left'
        : pan > 0.32
          ? 'on the right'
          : 'up ahead'
    const facing = Math.cos(aim(this, p) - this.yaw) > -0.14
    const seen = sight && (d < 1.75 || light || (facing && d < (p.crouch ? 4.51 : p.torch ? 16.75 : 11.6)))
    const evidence = seen || audible
    this.stunned = Math.max(0, this.stunned - dt)
    if (this.mode !== 'retreat') {
      if (evidence) {
        this.last = copy(p)
        this.lost = 0
      } else this.lost += dt
    }
    if (this.time >= this.nextTick) {
      const volume = clamp(1 - d / 24, 0.104, 1) * (sight ? 1 : 0.61)
      if (listener && this.mode === 'perched') {
        sound.ticking(volume, pan)
        this.nextTick = this.time + this.rng.range(1.43, 3.11)
        if (!this.warning) {
          this.warning = true
          game.caption('Dry ticking overhead, ' + bearing + '.', 4)
        }
      } else {
        if (spool) sound.scrabble(volume, pan)
        else sound.one('noise', listener ? 276 : 616, 143, volume * 0.114, 0.746, pan, 0, 3, 0.08)
        if (!this.warning) {
          this.warning = true
          game.caption(
            (spool
              ? 'Tiny feet patter '
              : listener
                ? 'Fingernails drag along the wall '
                : 'A desk bell rings ') +
              bearing +
              '.',
            3.7,
          )
          if (!spool) sound.ring(pan)
        }
        this.nextTick = this.time + this.rng.range(1.5, 3.7)
      }
    }
    if (this.mode === 'perched') {
      this.yaw += angleDiff(this.yaw, aim(this, p)) * (1 - Math.exp(-dt * 1.9))
      // Motion at the very edge of vision is a warning. Walking away quietly
      // is always a valid response, including when the player is very close.
      const disturbed = light || audible || (sight && d < 3.25 && !p.crouch)
      this.quiet = clamp(this.quiet + (disturbed ? dt : -dt * 0.63), 0, 2)
      if (this.age > 2.03 && this.quiet > 0.695) {
        this.setState('dropping')
        game.caption('The ceiling shifts.')
        sound.ticking(1, pan)
      } else if (this.age > 9.7 && this.lost > 6.3 && !watched) return false
      else if (this.age > 18 && d > 6 && (!p.crouch || p.torch)) {
        this.setState('dropping')
      }
    } else if (this.mode === 'dropping') {
      const fallTime = Math.sqrt(this.maxLift / 4.46)
      this.lift = this.maxLift * (1 - clamp((this.age / fallTime) ** 2))
      if (this.age > fallTime) {
        this.setState('stalking')
        this.lift = 0
        sound.alarm(false, pan)
      }
    } else {
      if (this.mode !== 'retreat') {
        if (evidence && this.mode !== 'chasing' && this.time > (listener ? 1.62 : 2.73) && this.age > 0.46) {
          this.setState('chasing')
          sound.alarm(false, pan)
          game.caption(watched ? 'It lunges.' : 'Footsteps accelerate ' + bearing + '.', 2.38)
          game.pips = Math.max(game.pips, 0.291)
        } else if (this.mode === 'chasing' && this.lost > 2.12) {
          this.setState('searching')
        }
        if (this.mode === 'chasing' || this.mode === 'stalking') {
          this.goal = copy(this.last)
          if (this.mode === 'stalking' && this.age > 8) this.setState('searching')
        }
        if (this.mode === 'searching') {
          if (separation(this, this.goal) < 0.47 || (this.age > 3 && this.currentSpeed < 0.081))
            this.wander(false)
          if (this.lost > 9.6 || this.age > 14.2) {
            this.setState('retreat')
            this.wander(true)
          }
        }
      }
      if (spool && light && this.time - this.lastStun > 5.2 && this.mode !== 'retreat') {
        this.lastStun = this.time
        this.stunned = 2.32
        game.caption('It shies away from the beam.')
        sound.scrabble(0.89, pan)
      }
      // A flash buys a moment to run. Tracking the Spool through its recoil
      // drives it off. The Attendant only yields when watched while backing up.
      const backing = p.vx * (p.x - this.x) + p.vz * (p.z - this.z) > 0.62 * d
      const hold = spool ? light : this.species === 'attendant' && watched && backing
      this.redirection = Math.max(0, this.redirection + dt * (hold ? 1 : -1.47))
      if (this.mode !== 'retreat' && this.redirection > (spool ? 1.42 : 1.68)) {
        this.setState('retreat')
        this.stunned = 0
        this.wander(true)
        if (spool) sound.scrabble(0.45, pan)
        else sound.ring(pan)
        game.caption(spool ? 'The legs fold away from the light.' : 'The mask turns away.', 2.25)
      }
      if (this.mode === 'retreat') {
        if (this.time - this.lastVisible > 1.9 && this.age > 1.21) return false
        if (
          separation(this, this.goal) < 0.51 ||
          (this.age > 0.92 && this.currentSpeed < 0.055 && this.time >= this.nextPlan)
        )
          this.wander(true)
      }
      const pinned = this.species === 'attendant' && watched && this.mode !== 'retreat'
      const speed =
        this.stunned > 0 || pinned
          ? 0
          : this.mode === 'chasing'
            ? (spool ? 4.83 : listener ? 3.83 : 4.28) * (0.47 + 0.53 * smooth(this.age / 1.8))
            : this.mode === 'searching'
              ? 1.28
              : this.mode === 'retreat'
                ? 3.26
                : 1.76
      this.move(dt, speed)
      if (pinned) this.yaw += angleDiff(this.yaw, aim(this, p)) * (1 - Math.exp(-dt * 1.77))
      if (this.phase - this.lastStride > Math.PI) {
        this.lastStride = this.phase
        const volume = clamp(1 - d / 23) * (sight ? 0.18 : 0.071)
        sound.one('noise', spool ? 1217 : 232, spool ? 674 : 59, volume, 0.26, pan)
        sound.one('sine', spool ? 232 : 123, 45, volume * 0.73, 0.19, pan, 0.026)
      }
      if (
        this.mode === 'chasing' &&
        this.time > 3 &&
        this.age > 0.73 &&
        d < 0.97 &&
        Math.abs(this.y - p.y) < 0.77 &&
        sight &&
        speed > 0 &&
        game.world.clear(this, p, this.species === 'spool' ? 0.41 : 0.78, 0.096)
      ) {
        this.yaw = aim(this, p)
        this.setState('caught')
        sound.alarm(true, pan)
        game.caption('The tape snags.')
      }
    }
    game.hunt.pan = pan
    const pursuit = this.mode === 'chasing'
    const pressure =
      clamp(1.04 - d / 19) * (pursuit ? 1 : this.mode === 'retreat' ? 0.13 : watched ? 0.62 : 0.32)
    game.fx.pressure = mix(game.fx.pressure, pressure, 1 - Math.exp(-dt * 3.58))
    if (game.prefs.flashes && this.age < 2.41 && pursuit)
      game.fx.flicker = 1 - (0.43 + 0.37 * sinSeq(this.age)) * Math.exp(-this.age * 1.48)
    this.animate(dt, watched)
    return true
  }
  seize(dt: number) {
    const g = this.g,
      p = g.player,
      a = this.age
    this.animate(dt, true)
    const faceDistance = 0.701 - 0.222 * smooth(a / 0.49)
    const stepBack = this.model.head.z + faceDistance - separation(this, p)
    this.model.body.position.x -= Math.sin(this.yaw) * stepBack
    this.model.body.position.z -= Math.cos(this.yaw) * stepBack
    const point = this.model.head
      .clone()
      .applyQuaternion(this.model.body.quaternion)
      .add(this.model.body.position)
    point.y += this.species === 'spool' ? 0.03 : 0.008
    const dx = point.x - p.x,
      dz = point.z - p.z
    const m = smooth(a / 0.217)
    const camera = g.engine.camera
    const yaw = p.yaw + angleDiff(p.yaw, Math.atan2(-dx, -dz)) * m
    const pitch = mix(p.pitch, Math.atan2(point.y - p.eye, Math.max(0.22, Math.hypot(dx, dz))), m)
    camera.rotation.set(pitch, yaw, Math.sin(a * 15) * 0.069 * g.prefs.bob, 'YXZ')
    camera.position.set(p.x, p.eye, p.z)
    camera.position.y -= 0.119 * smooth(a / 0.48) * g.prefs.bob
    g.fx.pressure = 1
    g.fx.glitch = g.prefs.flashes ? 0.19 + 0.64 * smooth((a - 0.361) / 0.42) : 0.086
    g.fx.flicker = g.prefs.flashes ? 0.76 + 0.32 * sinSeq(a) : 1
    g.fx.fade = smooth((a - 0.597) / 0.29)
    if (a > 1.17) g.finish(false)
  }
}
const sinSeq = (t: number) => Math.sin(t * 19.1) * 0.72 + Math.sin(t * 49.7) * 0.28

export class Hunt {
  hunter?: Hunter
  rng = random(1)
  next = 0
  pan = 0
  count = 0
  encountered = new Set<Species>()
  escaped = 0
  last?: Species
  constructor(public g: Session) {}
  reset() {
    this.end()
    this.encountered.clear()
    this.count = this.escaped = 0
    this.last = undefined
    this.rng = random(hash(this.g.seed, 1988))
    this.next = this.rng.range(50, 76)
  }
  end() {
    this.hunter?.model.dispose()
    this.hunter = undefined
    this.pan = 0
    this.g.fx.pressure = 0
    this.g.fx.flicker = 1
  }
  evade() {
    if (this.hunter) this.escaped++
    this.end()
    this.next = this.g.elapsed + this.rng.range(91, 179) - Math.min(28, this.g.tapes.size * 3.54)
  }
  choose(): Species {
    if (this.count === 0) return 'listener'
    const z = this.g.current.room.spec.zone
    const local: Species = ['hotel', 'office', 'arcade'].includes(z)
      ? 'attendant'
      : z === 'garage' || z === 'pipes'
        ? 'spool'
        : 'listener'
    const types: Species[] = [local, local, 'listener', 'spool', 'attendant']
    return this.rng.pick(types.filter((t) => t !== this.last))
  }
  // A nearby ceiling, shelf or dark turn that can be reached without crossing
  // geometry. Reject visible candidates so a monster cannot materialize on screen.
  spawnPoint(species: Species) {
    const g = this.g,
      p = g.player,
      rng = this.rng
    let best: Body | undefined,
      top = -Infinity
    const camera = g.engine.camera
    camera.updateMatrixWorld()
    const consider = (x: number, z: number, bonus: number) => {
      const d = Math.hypot(x - p.x, z - p.z)
      if (d < 6.8 || d > 17 || !g.exploration.decorations.has(where(x, z))) return
      const area = g.world.section(x, z),
        y = g.world.floor(x, z, p.y)
      if (!g.world.free(x, z, y, 0.514, species === 'spool' ? 1.06 : 2.32) || Math.abs(y - p.y) > 0.49) return
      const facing = (-(x - p.x) * Math.sin(p.yaw) - (z - p.z) * Math.cos(p.yaw)) / d
      const at = { x, y, z },
        lift = species === 'listener' ? perchLift(area, at) : 0
      const canSee = g.world.clear(p, at, 1.35)
      if ((canSee && facing > -0.14) || onScreen(camera, g.world, at, lift, species === 'spool')) return
      const r =
        bonus +
        (canSee ? 1.65 : facing * 1.31) +
        rng() * 0.71 -
        Math.abs(d - 10) * 0.137 -
        (species === 'listener' ? (!lift ? 3.34 : lift > 3.24 ? 1.64 : 0) : 0)
      if (r > top) {
        top = r
        best = { x, y, z }
      }
    }
    if (species === 'listener')
      for (const sec of g.world.around(p.x, p.z, 16)) {
        for (const pt of sec.perches) consider(pt.x, pt.z, 1.745)
      }
    for (let i = 0; i < 57; i++) {
      const a = TAU * rng(),
        d = rng.range(7.11, 16.3)
      consider(p.x + d * Math.cos(a), p.z + d * Math.sin(a), 0)
    }
    return best
  }
  spawn(species: Species, at = this.spawnPoint(species), perch = species === 'listener') {
    if (!at) return false
    this.end()
    this.hunter = new Hunter(this.g, species, at, perch)
    this.last = species
    this.count++
    this.encountered.add(species)
    return true
  }
  tick(dt: number) {
    const g = this.g
    g.fx.flicker = 1
    if (!this.hunter) {
      if (g.elapsed >= this.next && !g.exploration.shifting) {
        if (!this.spawn(this.choose())) this.next = g.elapsed + 4.8
      }
    } else if (!this.hunter.tick(dt)) this.evade()
  }
}
