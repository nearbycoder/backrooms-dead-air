import type { Session } from './session'
import { doorAt, places } from '../world/outside/destinations'
import { where, cell } from '../world/grid'
import { zones } from '../world/distribution'

const storageKey = 'deadair.run.1'
export function snapshot(g: Session) {
  const p = g.player,
    e = g.exploration,
    h = g.hunt,
    m = h.hunter
  return {
    version: 1,
    seed: g.seed,
    time: g.time,
    elapsed: g.elapsed,
    player: {
      x: p.x,
      y: p.y,
      z: p.z,
      yaw: p.yaw,
      pitch: p.pitch,
      dist: p.dist,
      torch: p.torch,
      fatigue: p.fatigue,
      winded: p.winded,
      crouch: p.crouch,
    },
    reels: [...g.reels],
    tapes: [...g.tapes],
    studied: [...g.studied],
    outside: g.crossings.returnDoor,
    seen: [...g.crossings.seen],
    photos: [...g.crossings.photos],
    beyond: e.beyond,
    tracking: e.tracking,
    called: e.called,
    atWork: !!e.ending,
    delivered: !!(e.ending?.extra && e.ending.returned),
    bonus: e.bonus,
    broadcast: e.broadcast,
    pairs: [...e.pairs],
    marks: [...e.marks],
    hunt: { next: h.next, count: h.count, escaped: h.escaped, last: h.last },
    encountered: [...h.encountered],
    enemy: m
      ? {
          x: m.x,
          y: m.y,
          z: m.z,
          species: m.species,
          mode: m.mode,
          yaw: m.yaw,
          time: m.time,
          age: m.age,
          goal: m.goal,
          last: m.last,
          lost: m.lost,
          quiet: m.quiet,
          lift: m.lift,
          maxLift: m.maxLift,
          phase: m.phase,
          lastStride: m.lastStride,
          redirection: m.redirection,
          lastVisible: m.lastVisible,
          stunned: m.stunned,
          lastStun: m.lastStun,
        }
      : undefined,
  }
}
export type Save = ReturnType<typeof snapshot>

export function saveRun(g: Session) {
  g.archive.flush()
  if (!g.live || !g.fallen || g.gameOver) return false
  // Resume on solid ground if this frame straddles two moving leaves,
  // or if closing the shop door on reload would trap the player outside.
  if (g.world.car || (g.world.inStore && (!g.exploration.ending || g.player.x < -7.65))) return !!readRun()
  if (g.hunt.hunter?.mode === 'caught') {
    forgetRun()
    return false
  }
  try {
    localStorage.setItem(storageKey, JSON.stringify(snapshot(g)))
    return true
  } catch {
    return false
  }
}

export function forgetRun() {
  try {
    localStorage.removeItem(storageKey)
  } catch {
    /* Storage may be disabled. */
  }
}
export function readRun(): Save | undefined {
  try {
    const s = JSON.parse(localStorage.getItem(storageKey) || 'null') as Save | null
    if (
      !s ||
      s.version !== 1 ||
      !Number.isInteger(s.seed) ||
      !s.player ||
      !s.hunt ||
      s.enemy?.mode === 'caught'
    )
      return
    const p = s.player
    if (![p.x, p.y, p.z, p.yaw, p.pitch, p.dist, s.time, s.elapsed].every(Number.isFinite)) return
    if (Math.abs(p.x) > 1e7 || Math.abs(p.z) > 1e7 || Math.abs(p.y) > 31) return
    if (![s.tapes, s.reels, s.marks, s.studied, s.pairs].every(Array.isArray)) return
    if ([...s.tapes, ...s.reels].some((k) => !zones.some((z) => k === z))) return
    if (
      s.marks.some(
        ([k, marks]) =>
          typeof k !== 'string' ||
          !Array.isArray(marks) ||
          marks.some((m) => !Array.isArray(m?.p) || !Array.isArray(m?.n)),
      )
    )
      return
    if ([...(s.seen ?? []), ...(s.photos ?? [])].some((id) => !places.has(id))) return
    if (s.called && new Set(s.tapes).size !== 8) return
    if (s.atWork && (!s.called || s.enemy || s.outside || Math.abs(p.x) > 8 || p.z < 12 || p.z > 32)) return
    if (s.outside) {
      const o = s.outside
      const gate = doorAt(s.seed, cell(o.x), cell(o.z))
      if (!gate || gate.id !== o.id || gate.x !== o.x || gate.z !== o.z || gate.a !== o.a || s.enemy) return
      if (Math.max(Math.abs(p.x), Math.abs(p.z)) > 35) return
    }
    if ((s.encountered ?? []).some((k) => !['listener', 'attendant', 'spool'].includes(k))) return
    if (s.enemy && !['listener', 'attendant', 'spool'].includes(s.enemy.species)) return
    return s
  } catch {
    return
  }
}

export async function restore(g: Session, s: Save) {
  g.elapsed = s.elapsed
  g.time = s.time
  g.tapes = new Set(s.tapes)
  g.reels = new Set(s.reels)
  g.studied = new Set(s.studied)
  for (const id of g.plans.survey(g.seed, g.studied)) g.archive.collect(id)
  const e = g.exploration
  e.pairs = new Map(s.pairs)
  e.marks = new Map(s.marks)
  g.crossings.seen = new Set(s.seen)
  g.crossings.photos = new Set(s.photos)
  e.beyond = s.beyond ?? false
  e.bonus = s.bonus
  e.broadcast = s.broadcast === true && !g.filming.album.complete
  e.tracking = s.tracking
  e.called = s.called ?? false
  e.lastHint = s.elapsed
  Object.assign(g.hunt, s.hunt)
  g.hunt.encountered = new Set(s.encountered ?? (s.hunt.last ? [s.hunt.last] : []))
  const p = g.player,
    epoch = g.epoch
  Object.assign(p, s.player, { rise: s.player.y, duck: s.player.crouch ? 1 : 0 })
  g.sound.nextCreak = g.time + 14
  if (s.atWork) await g.stream.shop()
  else if (s.outside) await g.crossings.restore(s.outside)
  else await g.stream.enter(p.x, p.z)
  if (epoch !== g.epoch) return
  g.fallen = true
  g.stockroom.state = 'latched'
  if (s.atWork) g.stockroom.finishReturn(s.delivered)
  if (s.enemy) {
    const target = s.enemy
    if (!g.engine.plates.has(where(target.x, target.z))) {
      const section = g.world.section(target.x, target.z)
      g.stream.wanted.add(section.key)
      await g.stream.ensure(section)
      if (epoch !== g.epoch) return
    }
    g.hunt.spawn(target.species, target, target.maxLift > 0)
    Object.assign(g.hunt, s.hunt)
    Object.assign(g.hunt.hunter!, target)
    g.hunt.hunter!.animate(0, false)
  }
  if (e.tracking) e.scan()
  document.querySelector('[data-pad=torch]')?.classList.toggle('active', p.torch)
  document.querySelector('[data-pad=signal]')?.classList.toggle('active', e.tracking)
  g.fx.torch = p.torch
  g.location = g.current.room.spec.name
}
