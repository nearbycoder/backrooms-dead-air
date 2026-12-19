import type { MeshBasicMaterial, ShaderMaterial } from 'three'
import transfers from './shaders/radiance.glsl?raw'

// Cube probes and bloom mips must average linear radiance. Use the same
// range for their clear color, bright-pass ceiling and packed texels.
export const linearRange = 12
export const radiance = `#define CAPTURE_LIMIT ${linearRange}.0\n` + transfers

// Pre-multiply before the knee for translucent lights. This preserves
// the soft edge of a spray or a halo when only the core is bright.
export function emission(mat: ShaderMaterial, byteLighting: boolean) {
  mat.fragmentShader =
    radiance +
    `
vec4 emission(vec3 value, float alpha){
#ifdef BYTE_LIGHT
    return vec4(storeLight(value*clamp(alpha,0.,1.)),1.);
#else
    return vec4(value,alpha);
#endif
}
` +
    mat.fragmentShader
  if (byteLighting) mat.defines.BYTE_LIGHT = 1
}

// The photograph print and the player's chalk are the only two built-in
// unlit materials drawn into the scene buffer.
export function byteUnlit(mat: MeshBasicMaterial) {
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader =
      '#define BYTE_LIGHT 1\n' +
      radiance +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        'outgoingLight = storeLight(outgoingLight);\n#include <opaque_fragment>',
      )
  }
  return mat
}
