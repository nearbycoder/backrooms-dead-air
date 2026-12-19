// Most devices can render into a half-float texture. On WebGL 2 devices
// without either color-buffer extension, the hardware sRGB transfer still
// gives us small steps in dark areas. Keep the first quarter linear and
// fit the highlights above it into the remaining range with a smooth knee.
// Preserve alpha for probe distance, ambient visibility and the light meter.
#ifdef BYTE_LIGHT
const float glareRange=CAPTURE_LIMIT;
vec3 storeLight(vec3 value){
    vec3 high=max(value-.25,vec3(0.));
    return min(value,vec3(.25))+.75*high/(.75+high);
}
vec3 readLight(vec3 value){
    return min(value,vec3(.25))+.75*max(value-.25,vec3(0.))/max(vec3(.0117),1.-value);
}
#else
const float glareRange=1.;
vec3 storeLight(vec3 value){return value;}
vec3 readLight(vec3 value){return value;}
#endif
