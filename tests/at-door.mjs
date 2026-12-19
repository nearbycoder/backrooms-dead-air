// Find a real run whose nearest portal leads to the requested location.
export async function atDoor(p, name, level, approach = 1.76) {
  await p.evaluate(
    async ({ name, level, approach }) => {
      const g = game
      const { snapshot } = await import('/src/game/save.ts')
      const { doorAt } = await import('/src/world/outside/destinations.ts')
      const { beside } = await import('/src/game/records.ts')
      const { Physics } = await import('/src/game/physics.ts')
      const { Atlas } = await import('/src/world/atlas.ts')
      const s = snapshot(g)
      let d
      for (let seed = 1; seed < 10000; seed++) {
        d = doorAt(seed, 1, 0)
        if (d?.id === name) {
          // Portal placement only guarantees the first stride. Further
          // back a camera can be looking at a wall or standing inside one.
          const physics = new Physics(new Atlas(seed))
          physics.inStore = false
          for (let z = 0.91; z <= approach + 0.105; z += 0.1) {
            const b = beside(d, z)
            if (!physics.free(b.x, b.z, b.y, 0.4)) {
              d = undefined
              break
            }
          }
          if (!d) continue
          s.seed = seed
          break
        }
      }
      if (d?.id !== name) throw Error('Missing doorway')
      Object.assign(s, { time: 12, elapsed: 3, outside: undefined, tracking: false, enemy: undefined })
      Object.assign(s.player, beside(d, 1.7), { yaw: d.a, pitch: -0.042, torch: false })
      Object.assign(g.prefs, { quality: level, film: 0, bob: 0 })
      await g.begin(() => {}, s)
    },
    { name, level, approach },
  )
  await p.waitForFunction(() => game.crossings.view?.frames > 1)
  await p.evaluate(() => cancelAnimationFrame(game.frameId))
}
