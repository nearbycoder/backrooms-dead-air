// Project the solar disc onto an orthographic shadow map. The blocker
// depth is relative to the receiver plane at each sample, so a sloping
// surface cannot widen its own shadow. Keep the reconstruction fixed in
// light space. There is no frame-to-frame noise or temporal history.
#ifndef PHONE
uniform float uSunRadius;
vec2 blocker(sampler2D depth,vec3 p,vec2 slope,vec2 xy){
    float gap=p.z+dot(slope,xy-p.xy)-textureLod(depth,xy,0.).r;
    return vec2(step(gap,0.),max(0.,gap));
}
float solarVisibility(sampler2D depth,vec3 clip,float bias,vec2 slope,mat4 projection){
    if(uLevel<3.||uPass>1.5||uSunRadius<=0.)return shadow(depth,clip,bias,slope);
    vec3 p=clip*.5+.5;
    if(any(lessThan(p,vec3(0)))||any(greaterThan(p,vec3(1))))return 1.;
    p.z-=bias;
    float size=float(textureSize(depth,0).x);
    vec2 tex=p.xy*size;
    vec2 part=fract(tex),center=floor(tex)+.5;
    vec2 a=.5*(1.-part)*(1.-part),c=.5*part*part;
    vec2 mid=1.-a-c;
    vec3 xw=vec3(a.x,mid.x,c.x),yw=vec3(a.y,mid.y,c.y);
    // Reconstruct all 13 receivers around the same texel center. Constant
    // offsets are folded into texture instructions by the graphics driver.
    vec2 at=center/size;
    float z=p.z+dot(slope,at-p.xy);
    vec2 dz=slope/size;
    vec3 row=vec3(z-dz.x,z,z+dz.x);
    vec3 t0=row-dz.y-vec3(textureLodOffset(depth,at,0.,ivec2(-1,-1)).r,
                          textureLodOffset(depth,at,0.,ivec2(0,-1)).r,
                          textureLodOffset(depth,at,0.,ivec2(1,-1)).r);
    vec3 t1=row-vec3(textureLodOffset(depth,at,0.,ivec2(-1,0)).r,
                     textureLod(depth,at,0.).r,
                     textureLodOffset(depth,at,0.,ivec2(1,0)).r);
    vec3 t2=row+dz.y-vec3(textureLodOffset(depth,at,0.,ivec2(-1,1)).r,
                          textureLodOffset(depth,at,0.,ivec2(0,1)).r,
                          textureLodOffset(depth,at,0.,ivec2(1,1)).r);
    vec4 t3=z+2.*vec4(dz,-dz)-vec4(textureLodOffset(depth,at,0.,ivec2(2,0)).r,
                                    textureLodOffset(depth,at,0.,ivec2(0,2)).r,
                                    textureLodOffset(depth,at,0.,ivec2(-2,0)).r,
                                    textureLodOffset(depth,at,0.,ivec2(0,-2)).r);
    vec3 v0=step(t0,vec3(0)),v1=step(t1,vec3(0)),v2=step(t2,vec3(0));
    float hard=dot(v0*yw.x+v1*yw.y+v2*yw.z,xw);
    vec2 found;
    found.x=dot(v0+v1+v2,vec3(1))+dot(step(t3,vec4(0)),vec4(1));
    if(found.x<.5||found.x>12.5)return hard;
    found.y=dot(max(vec3(0),t0)+max(vec3(0),t1)+max(vec3(0),t2),vec3(1))+dot(max(vec4(0),t3),vec4(1));
    mat3 m=transpose(mat3(projection));
    float scale=size*uSunRadius*sqrt(dot(m[0],m[0])/max(1.e-9,dot(m[2],m[2])));
    float radius=scale*found.y/(13.-found.x);
    if(radius<=.93)return hard;
    // A bounded disk protects thin window tracery and wires. The skirt
    // of the kernel reaches zero before a texel leaves its support.
    float r=min(2.43,.813+.486*radius);
    float sum=0.,total=0.;
    for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){
        vec2 at=center+vec2(x,y);
        float d=dot(at-tex,at-tex)/(r*r);
        float w=max(.0,1.-d);
        sum+=w*blocker(depth,p,slope,at/size).x;
        total+=w;
    }
    return mix(hard,sum/max(.001,total),smoothstep(.93,2.41,radius));
}
#else
#define solarVisibility(depth,clip,bias,slope,projection) shadow(depth,clip,bias,slope)
#endif
