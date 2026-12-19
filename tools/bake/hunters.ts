import { HunterRig, idle, type Pose } from '../../src/engine/hunter-rig'
import { creatures, poseCount, signature } from '../../src/engine/hunter-light'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'

const walk: Pose = { ...idle, time: 1.83, speed: 2.9, alert: 1 }
export const poses: Pose[] = [
  idle,
  { ...idle, perch: 1, time: 0.91 },
  { ...walk, speed: 0.13, attack: 1 },
  ...Array.from({ length: 4 }, (_, k) => ({ ...walk, phase: (k * Math.PI) / 2 })),
]
export function poseMeshes() {
  const counts: number[] = []
  const buffers: Buffer[] = []
  for (const species of creatures) {
    const rig = new HunterRig(species)
    const geometry = rig.bind()
    const count = geometry.getAttribute('position').count
    counts.push(count)
    const indices = Uint32Array.from(geometry.index!.array)
    const header = Buffer.alloc(12)
    header.writeUInt32LE(count)
    header.writeUInt32LE(indices.length / 3, 4)
    header.writeUInt32LE(poseCount, 8)
    buffers.push(header, Buffer.from(indices.buffer))
    for (const pose of poses) {
      rig.pose(pose)
      const data = new Float32Array(count * 6)
      const points = geometry.getAttribute('position'),
        normals = geometry.getAttribute('normal')
      for (let i = 0; i < count; i++)
        data.set(
          [points.getX(i), points.getY(i), points.getZ(i), normals.getX(i), normals.getY(i), normals.getZ(i)],
          6 * i,
        )
      buffers.push(Buffer.from(data.buffer))
    }
    geometry.dispose()
  }
  const meshes = Buffer.concat(buffers)
  const stamp = createHash('sha256').update(readFileSync('tools/bake/contact.py')).update(meshes).digest()
  const header = Buffer.alloc(32)
  header.writeUInt32LE(signature)
  stamp.copy(header, 4, 0, 16)
  for (let i = 0; i < counts.length; i++) header.writeUInt32LE(counts[i], 20 + 4 * i)
  return { header, meshes, counts }
}
