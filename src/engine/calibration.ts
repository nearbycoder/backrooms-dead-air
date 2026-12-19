// One brief fill-rate check while the loading screen is up. Use elapsed
// time only. We never need an adapter name, a fingerprint or a stored score.
import type { WebGLRenderer } from 'three'
import { FullPass, target } from './optics'
const workload = `
in vec2 vUv;
out vec4 outColor;
uniform float phase;
void main(){
  vec3 p=vec3(vUv,phase);
  for(int i=0;i<55;i++){
    p=fract(p*vec3(2.46,2.11,2.097)+p.zyx*.43);
    p*=.67+.21*inversesqrt(.342+dot(p,p));
  }
  outColor=vec4(p,1.);
}`

export function timing(gl: WebGLRenderer) {
  const pass = new FullPass(workload, { phase: 0 })
  const previous = gl.getRenderTarget(),
    rt = target(576, 324, false)
  const result = new Uint8Array(4)
  function fill(phase: number) {
    pass.set({ phase })
    const t = performance.now()
    pass.draw(gl, rt)
    // Block on one pixel, so we time completion rather than submission.
    gl.readRenderTargetPixels(rt, 171, 137, 1, 1, result)
    return performance.now() - t
  }
  try {
    fill(0.3) // discard compilation and framebuffer allocation
    const first = fill(0.407)
    return first < 2 ? first : Math.min(first, fill(0.514))
  } finally {
    gl.setRenderTarget(previous)
    pass.dispose()
    rt.dispose()
  }
}
