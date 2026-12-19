// The bottom strip is a sequence of 16x16 slices. XZ filtering is handled
// by the sampler. Y and the six signed basis weights are evaluated here.
vec3 hemisphere(vec2 uv, float y, float face, float blend) {
    uv.x+=16.*(face*6.+y);
    vec2 scale=1./vec2(textureSize(uBake,0));
    vec3 a=textureLod(uBake,uv*scale,0.).rgb;
    vec3 b=textureLod(uBake,(uv+vec2(16.,0.))*scale,0.).rgb;
    return mix(a*a,b*b,blend)*4.;
}
vec3 ambientCube(vec3 at,vec3 normal,float faces) {
    float scale=12./uRadius;
    at*=scale;
    vec2 xz=clamp((at.xz+12.)/1.5,vec2(.5),vec2(15.5));
    float h=clamp(5.*(at.y-.18)/(min(9.,uHeight*scale)-.36),0.,5.);
    float slice=min(4.,floor(h));
    float f=h-slice;
    vec2 uv=xz+vec2(0.,float(textureSize(uBake,0).y-16));
    vec3 axes=faces+vec3(0,2,4)+vec3(lessThan(normal,vec3(0.)));
    vec3 w=normal*normal;
    return hemisphere(uv,slice,axes.x,f)*w.x+
           hemisphere(uv,slice,axes.y,f)*w.y+
           hemisphere(uv,slice,axes.z,f)*w.z;
}
