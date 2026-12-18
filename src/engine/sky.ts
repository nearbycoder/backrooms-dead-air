import * as T from 'three'
import { uniforms } from './optics'
import fragmentShader from './shaders/sky.frag?raw'
import type { Destination } from '../world/outside/destinations'
type Grade = [number, number, number, number, number, number]
const grades: Record<Destination['id'], Grade> = {
  'last-fill': [0x5985b5, 0xffd39a, 0xffdfb7, 0.234, 1.518, 0],
  'hollow-point': [0x53617b, 0xffd8b0, 0xb0bcc8, 0.796, 0.86, 0],
  'last-train': [0x739bcf, 0xffefdb, 0xe1edff, 0.602, 1.362, 0],
  farrow: [0x4c8bca, 0xffecc6, 0xfff8ee, 0.363, 1.64, 0],
  relay: [0x101735, 0x884259, 0x643c5b, 0.54, 0.294, 1],
  innings: [0x2b3975, 0xff935f, 0xc38499, 0.33, 0.871, 0],
  camp: [0x06142c, 0x39518c, 0x1e2d43, 0.186, 0.364, 1],
  'bell-square': [0x3979d8, 0xdbe9ff, 0xf5f6fa, 0.188, 1.819, 0],
}
export function sky(id: string, sun: T.Vector3, daylight: T.Vector3) {
  const [top, rim, clouds, opacity, value, night] = grades[id as Destination['id']]
  const rgb = (n: number) => new T.Color(n).multiplyScalar(value)
  const mat = new T.ShaderMaterial({
    glslVersion: T.GLSL3,
    side: T.BackSide,
    depthWrite: false,
    uniforms: uniforms({
      zenith: rgb(top),
      horizon: rgb(rim),
      overcast: rgb(clouds),
      sun,
      sunColor: daylight,
      opacity,
      night,
      time: 0,
      level: 2,
    }),
    vertexShader: `out vec3 vDirection;
    void main(){
      vDirection=position;
      vec4 clip=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
      gl_Position=clip.xyww;
    }`,
    fragmentShader,
  })
  const mesh = new T.Mesh(new T.BoxGeometry(2, 2, 2), mat)
  mesh.frustumCulled = false
  mesh.renderOrder = 90
  mesh.layers.set(1)
  return mesh
}
