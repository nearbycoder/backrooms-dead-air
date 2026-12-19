// The lens has to integrate changes much smaller than one half-float
// step at 120 Hz. Two adjacent RGBA8 texels hold the high and low digits
// of exposure and white balance. All four values start at zero.
const vec4 meterRange=vec4(2.25,2.,2.,2.);
vec4 readMeter(sampler2D history){
    return meterRange*(texelFetch(history,ivec2(0),0)+texelFetch(history,ivec2(1,0),0)/255.);
}
