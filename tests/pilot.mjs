import { beside } from '/src/game/records.ts'
import { relative } from '/src/world/outside/destinations.ts'

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a))
const distance = (p, t) => Math.hypot(p.x - t.x, p.z - t.z)
const limit = (n, l) => Math.max(-l, Math.min(l, n))
export function journey(g, { dt, interval, bonus }) {
  const p = g.player,
    c = g.controls,
    e = g.exploration
  let lastUse = -1,
    frames = 0,
    ticks = 0,
    seen = 0,
    waits = 0,
    previous = g.current.key
  let checkpoint = { x: p.x, z: p.z, t: 0 },
    issue,
    aim
  const use = () => {
    if (g.time - lastUse < 0.4) return
    lastUse = g.time
    g.action('use')
  }
  const steer = (goal, look = goal) => {
    aim = goal
    const yaw = Math.atan2(p.x - look.x, p.z - look.z)
    const offset = wrap(yaw - p.yaw)
    const turn = limit(offset, dt * 5.4)
    c.dx = -turn / (0.0022 * g.prefs.sensitivity)
    const dir = Math.atan2(p.x - goal.x, p.z - goal.z) - p.yaw - turn
    const rate = Math.min(1, distance(goal, p) * 3)
    c.tx = -Math.sin(dir) * rate
    c.tz = -Math.cos(dir) * rate
  }
  const staff = (back) => {
    if (g.stockroom.state === 'shut' && g.stockroom.near && p.z < 13.4) use()
    const clear = g.stockroom.state === 'open' || g.stockroom.state === 'closing'
    steer({ x: 0, z: clear ? (back ? 17 : 7.9) : back ? 10.5 : 13.19 })
  }
  function drive() {
    c.tx = c.tz = 0
    c.keys.clear()
    const lift = g.lift,
      ending = e.ending
    if (g.hunt.hunter?.mode === 'caught') return
    if (ending) {
      if (ending.exitTime >= 0) return steer({ x: -10, z: 28.38 })
      if (ending.returned && !ending.extra) return
      if (ending.near) return use()
    } else if (g.world.inStore) return staff(g.fallen)
    if (!g.fallen) throw Error('Lost opening state')
    if (g.world.car) {
      const at = lift.view.door
      if (!lift.arrived) return steer(beside(at, 1.59), at)
      if (lift.phase === 'open') return steer(beside(at, -3.32))
      return
    }
    if (lift.active && !lift.arrived) {
      if (!lift.view) return
      const d = lift.view.door
      const [x, z] = relative(d, p.x, p.z)
      if (lift.phase === 'open' && Math.abs(x) < 0.22 && z < 1.8) return steer(beside(d, -0.94))
      return steer(beside(d, 1.07), d)
    }
    if (!e.tracking) g.action('signal')
    if (bonus && g.tapes.size === 8 && g.reels.size < 8 && !e.bonus) e.tune(true)
    const t = e.target
    if (!t) throw Error('Receiver has no target')
    const d = distance(p, t.point)
    const spot = e.nearby()
    if (spot?.kind === t.kind && spot.section === t.section && d < 1.56) return use()
    const goal = e.guide?.steer(g.seed, g.current, p, t) ?? t.point
    const hunter = g.hunt.hunter
    if (hunter) {
      const h = distance(hunter, p)
      if (hunter.species === 'listener') {
        if (p.torch) g.action('torch')
        if (hunter.mode === 'perched' && h < 10) c.keys.add('KeyC')
        else if (hunter.mode === 'chasing' || hunter.mode === 'dropping') c.keys.add('ShiftLeft')
      } else if (h < 12 && hunter.mode !== 'retreat') {
        if (hunter.species === 'spool' && !p.torch) g.action('torch')
        return steer(goal, hunter)
      }
    } else if (p.torch) g.action('torch')
    steer(goal)
  }
  return async function advance(seconds) {
    const end = g.time + seconds
    while (g.time < end && !g.gameOver && !issue) {
      drive()
      g.tick(dt)
      const changed = previous !== g.current.key
      if (changed) {
        seen++
        previous = g.current.key
      }
      if (g.stream.blocked) waits++
      if (++ticks % interval === 0 || changed || g.stream.blocked) {
        g.draw()
        frames++
        if (frames % 4 === 0 || changed || g.stream.blocked) await new Promise(requestAnimationFrame)
        if (g.engine.gl.getContext().isContextLost()) throw Error('Lost graphics context')
      }
      if (changed || distance(checkpoint, p) > 1.41 || g.world.car || e.ending?.returned || g.stream.blocked)
        checkpoint = { x: p.x, z: p.z, t: g.time }
      if (g.time - checkpoint.t > 7) issue = 'stuck'
      if (g.paused && !g.gameOver) issue = 'paused'
      if (g.fx.fade > 0 && g.hunt.hunter?.mode !== 'caught' && !g.gameOver) issue = 'cut'
    }
    const round = Math.round
    return {
      s: round(g.time),
      dist: round(p.dist),
      seen,
      tapes: g.tapes.size,
      reels: g.reels.size,
      called: e.called,
      goal: e.target?.kind,
      here: g.current.key,
      zone: g.current.room.id,
      foes: g.hunt.count,
      escaped: g.hunt.escaped,
      frames,
      waits,
      done: g.gameOver,
      won: g.won,
      issue,
      detail:
        issue || (g.gameOver && !g.won)
          ? {
              p: [p.x, p.z, p.y, p.yaw],
              hint: e.target,
              aim,
              door: g.stockroom.state,
              car: g.lift.phase,
              enemy: g.hunt.hunter?.species,
            }
          : undefined,
    }
  }
}
