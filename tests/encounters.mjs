// Probe the game's own spawn selection in streamed rooms, at marching speed.
// Runs quickly in the real renderer without waiting for the normal cooldown.
import { browser, monitor, local } from './browser.mjs'
import assert from 'node:assert/strict'
const b = await browser()
try {
  const p = await b.newPage({ viewport: { width: 1196, height: 660 } })
  const errors = monitor(p)
  await p.goto(local)
  await p.evaluate(() =>
    localStorage.setItem('deadair.settings', JSON.stringify({ quality: 0, audio: false })),
  )
  await p.reload()
  await p.click('#play')
  await p.waitForSelector('#hud:not([hidden])')
  const data = await p.evaluate(
    async ([count, defend]) => {
      const { random } = await import('/src/world/math.ts')
      const { onScreen } = await import('/src/game/sight.ts')
      const { snapshot } = await import('/src/game/save.ts')
      const g = game
      const state = snapshot(g)
      Object.assign(state, { seed: 65451, elapsed: 60, time: 63 })
      Object.assign(state.player, { x: 0, z: 8, y: 0 })
      await g.begin(() => {}, state)
      cancelAnimationFrame(g.frameId)
      const r = random(8918),
        c = g.engine.camera
      const stats = {
        samples: 0,
        perches: 0,
        hidden: 0,
        noSpawn: 0,
        unseen: 0,
        chases: 0,
        catch: 0,
        contact: 0,
        gaps: 0,
        retreats: 0,
        stopped: 0,
        byType: {},
        ms: [],
      }
      for (let i = 0; i < count; i++) {
        g.hunt.end()
        const row = Math.floor(i / 3)
        if (i % 3 === 0) await g.stream.enter(24 * ((row % 6) - 3), 24 * (Math.floor(row / 6) - 2))
        const s = g.engine.active.place
        const player = g.player
        player.reset(false)
        for (let k = 0; k < 140; k++) {
          const x = s.x * 24 + r.range(-8, 8),
            z = s.z * 24 + r.range(-8, 8)
          const y = g.world.floor(x, z, 0)
          if (!g.world.free(x, z, y, 0.49, 1.78)) continue
          Object.assign(player, { x, z, y, rise: y, yaw: r.range(-Math.PI, Math.PI), torch: r() > 0.54 })
          break
        }
        c.aspect = [390 / 844, 16 / 9, 32 / 9][i % 3]
        g.prefs.fov = [54, 69, 95][Math.floor(i / 3) % 3]
        player.apply(c, g.time, g.prefs)
        c.updateProjectionMatrix()
        c.updateMatrixWorld()
        const kind = ['listener', 'spool', 'attendant'][(i + row) % 3]
        const start = performance.now()
        if (!g.hunt.spawn(kind)) {
          stats.noSpawn++
          continue
        }
        stats.samples++
        stats.ms.push(performance.now() - start)
        const h = g.hunt.hunter
        if (h.lift > 0) stats.perches++
        if (!onScreen(c, g.world, h, h.lift, kind === 'spool')) stats.hidden++
        let saw = false,
          chase = false,
          lost = false
        const group = (stats.byType[kind] ??= { attempts: 0, chases: 0, caught: 0, seen: 0 })
        group.attempts++
        const dt = 1 / 20
        let time = 0
        for (; time < 32; time += dt) {
          // Half the trials run past the first turn. The others stay in the
          // room and occasionally turn to look toward the source of the sound.
          if (defend && time > 0.9) {
            const dx = h.x - player.x,
              dz = h.z - player.z
            const angle = Math.atan2(-dx, -dz)
            const yaw = player.yaw - angle
            const ahead = Math.atan2(h.eye - player.eye, Math.hypot(dx, dz))
            const limit = 2.8 * dt
            const quiet = kind === 'listener'
            const retreat = kind === 'attendant' && h.perceive().watched && time < 5.5
            const turn = Math.atan2(Math.sin(yaw), Math.cos(yaw))
            player.torch = kind === 'spool'
            player.move(
              dt,
              {
                x: 0,
                z: retreat ? 0.86 : 0,
                run: false,
                duck: quiet,
                pitch: Math.min(limit, Math.max(-limit, player.pitch - ahead)),
                yaw: Math.min(limit, Math.max(-limit, turn)),
              },
              g.world,
              () => {},
              g.stream.ready,
            )
          } else if (i % 2) {
            player.move(
              dt,
              {
                x: 0,
                z: -1,
                run: true,
                duck: false,
                pitch: 0,
                yaw: player.speed < 0.1 ? 0.139 : Math.sin(time * 2) * 0.087,
              },
              g.world,
              () => {},
              g.stream.ready,
            )
          } else if (time > 3 && Math.cos(time) > 0.17) player.yaw += 0.063
          player.apply(c, g.time, g.prefs)
          const prev = [h.x, h.z, h.y],
            pinned = kind === 'attendant' && h.perceive().watched && h.mode !== 'retreat'
          if (!h.tick(dt)) {
            lost = true
            break
          }
          if (h.mode === 'caught') {
            stats.catch++
            group.caught++
            if (time < 2.91 || !g.world.clear(h, player, kind === 'spool' ? 0.41 : 0.78, 0.096))
              stats.contact++
            break
          }
          if (pinned && h.mode !== 'retreat' && Math.hypot(prev[0] - h.x, prev[1] - h.z) > 0.001) stats.gaps++
          if (h.mode === 'chasing') chase = true
          if (h.perceive().watched) saw = true
        }
        if (lost) stats.retreats++
        if (!saw) stats.unseen++
        if (time >= 32) stats.stopped++
        if (chase) {
          stats.chases++
          group.chases++
        }
        if (saw) group.seen++
      }
      stats.ms.sort((a, b) => a - b)
      stats.spawnP95 = stats.ms[Math.floor(stats.ms.length * 0.95)]
      delete stats.ms
      return stats
    },
    [Number(process.env.COUNT ?? 72), Boolean(process.env.DEFEND)],
  )
  console.log(data)
  assert.ok(data.samples >= Number(process.env.COUNT ?? 72) * 0.9)
  assert.equal(data.samples, data.hidden)
  assert.ok(data.perches && data.chases && (data.catch || process.env.DEFEND) && data.retreats)
  assert.equal(data.contact + data.gaps, 0)
  assert.equal(errors.length, 0)
} finally {
  await b.close()
}
