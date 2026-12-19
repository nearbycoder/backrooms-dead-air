// Each active block contains one strip of lighting differences, with a
// gutter for hardware filtering. Interpolate irradiance after decoding the
// square-root lightmaps, including for the probes that shade the door.
uniform sampler2D uSwing;
#ifdef AQUATIC
const float uDoorFrame=-1.;
#else
uniform float uDoorFrame;
#endif
vec3 hingeLight(vec3 encoded, vec2 texel){
    if(uDoorFrame<0.0)return encoded*encoded;
    const float pitch = HINGE_BLOCK+2.;
    vec2 tile=floor(texel/HINGE_BLOCK);
    vec2 key=round(texelFetch(uSwing,ivec2(tile),0).rg*255.);
    float index=key.x+key.y*256.-1.;
    if(index<0.)return encoded*encoded;
    float frame=min(floor(uDoorFrame),HINGE_COUNT-2.);
    vec2 corner=vec2(pitch*(mod(index,HINGE_COLUMNS)*HINGE_COUNT+frame),HINGE_HEADER+pitch*floor(index/HINGE_COLUMNS));
    vec2 uv=corner+vec2(1.)+(texel-tile*HINGE_BLOCK);
    vec2 scale=1./vec2(textureSize(uSwing,0));
    vec3 a=encoded+(textureLod(uSwing,uv*scale,0.).rgb-vec3(128./255.));
    vec3 b=encoded+(textureLod(uSwing,(uv+vec2(pitch,0.))*scale,0.).rgb-vec3(128./255.));
    return mix(a*a,b*b,uDoorFrame-frame);
}
