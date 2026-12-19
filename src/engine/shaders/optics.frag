in vec2 vUv;
out vec4 outColor;
uniform sampler2D uScene;
uniform sampler2D uDepth;
uniform sampler2D uBloom;
uniform sampler2D uVeil;
uniform sampler2D uFineLight;
uniform sampler2D uScattered;
uniform sampler2D uTorchMap;
uniform sampler2D uSunMap;
uniform mat4 uPane;
uniform mat4 uPane2;
uniform sampler2D uAir;
uniform bool uHasAir;
uniform vec2 uVolumeCenter;
uniform float uAirFlicker;
uniform vec4 uBlackout;
uniform vec3 uSunCenter;
uniform float uSunReach;
uniform bool uHasSun2;
uniform sampler2D uSunMap2;
uniform mat4 uSunVP2;
uniform vec3 uSun2;
uniform vec3 uSunPower2;
uniform vec3 uSunCenter2;
uniform mat4 uInvVP;
uniform mat4 uInvP;
uniform mat4 uSunVP;
uniform mat4 uTorchVP;
uniform vec3 uCamera;
uniform vec3 uSun;
uniform vec3 uSunPower;
uniform float uNear;
uniform float uFar;
uniform float uTime;
uniform float uGlitch;
uniform float uBlack;
uniform float uFilm;
uniform float uFlash;
uniform float uPressure;
uniform float uEV;
uniform int uAO;
uniform int uSteps;
uniform bool uHDR;
uniform bool uHasSun;
uniform vec2 uPixel;
float hash(vec2 uv){return fract(52.982*fract(dot(uv,vec2(.06711056,.00583715))));}
float depthAt(vec2 uv,float z){
#ifdef DOOR_PASS
    vec4 eye=uInvP*vec4(uv*2.-1.,z*2.-1.,1.);
    // The far plane of an oblique projection can cross infinity. Sky
    // texels then have negative homogeneous w. Keep them at the horizon.
    return eye.w<=.0?uFar:min(uFar,-eye.z/eye.w);
#else
    return uNear*uFar/(uFar-z*(uFar-uNear));
#endif
}
float zAt(vec2 uv){return depthAt(uv,texture(uDepth,uv).x);}
#ifndef RECONSTRUCT
#include <contact>
#include <skylight>
#include <exitBeam>
// Clip the camera ray to the actual prism of incoming sunlight before
// integrating. A low sample count must still catch a narrow shaft.
vec3 openingShaft(vec3 dir,float limit,float rng){
    vec3 p=(uBeamProject*vec4(uCamera,1.)).xyz;
    vec3 d=mat3(uBeamProject)*dir;
    vec3 inverse=1./mix(d,vec3(1.e-7),lessThan(abs(d),vec3(1.e-7)));
    vec3 a=-p*inverse,b=(vec3(1.,1.,uBeamSun.w)-p)*inverse;
    vec3 start=min(a,b),end=max(a,b);
    float near=max(max(0.,start.z),max(start.x,start.y));
    float far=min(min(limit,end.z),min(end.x,end.y));
    if(far<=near)return vec3(0.);
    float lit=1.;
    if(uBeamPower.w>0.){
        lit=0.;
        for(int i=0;i<6;i++){
            vec3 q=p+d*mix(near,far,(float(i)+rng)/6.);
            lit+=beamMask(q)/6.;
        }
    }
    float phase=.0016+.0058*pow(max(dot(dir,uBeamSun.xyz),0.),4.);
    return (far-near)*uBeamPower.rgb*(phase*lit);
}
vec3 sunShaft(vec3 p,vec3 dir,sampler2D depth,mat4 vp,vec3 center,vec3 sun,vec3 power,mat4 pane){
    vec2 d=abs(p.xz-center.xz);
    if(max(d.x,d.y)>uSunReach)return vec3(0);
    vec3 q=(vp*vec4(p,1.)).xyz*.5+.5;
    if(q.z<1.&&all(greaterThan(q.xy,vec2(0)))&&all(lessThan(q.xy,vec2(1)))){
        float vis=step(q.z-.0005,texture(depth,q.xy).r);
        return power*throughGlass(pane,p)*vis*(.0016+.0058*pow(max(dot(dir,sun),0.),4.));
    }
    return vec3(0);
}
// Ten horizontal slices, one metre apart. Sample the irradiance at
// each point along the visible segment, including the next room.
vec4 airAt(vec3 p){
    vec2 q=(p.xz-uVolumeCenter)/72.+.5;
    if(max(abs(q.x-.5),abs(q.y-.5))>.5||p.y>9.)return vec4(0.);
    float height=clamp(p.y,0.,9.);
    float slice=min(8.,floor(height));
    q=clamp(q,vec2(.5/48.),vec2(47.5/48.));
    q.y=(q.y+slice)*.1;
    vec4 a=textureLod(uAir,q,0.);
    vec4 b=textureLod(uAir,q+vec2(0.,.1),0.);
    vec4 field=mix(a,b,height-slice);
    vec3 power=field.rgb*field.rgb*2.;
    if(uBlackout.w>0.){
        float d=length(p.xz-uBlackout.xy)-uBlackout.z;
        power*=1.-uBlackout.w*.978*(1.-smoothstep(-3.3,3.3,d));
    }
    return vec4(power*uAirFlicker,field.a*.012);
}
int volumeCount(){
    // A solar shaft can cross many thin pieces of window trim. In a
    // sealed room the underlying light grid is spaced 1.5 metres apart.
    return uHasSun?min(48,4*uSteps):min(18,2*uSteps);
}
vec4 scatter(vec2 uv,float rng,int samples){
    if(uSteps==0||(!uHasSun&&uFlash<.01&&!uHasAir&&uBeamSun.w==0.))return vec4(0.,0.,0.,1.);
    vec4 wp=uInvVP*vec4(uv*2.-1.,texture(uDepth,uv).x*2.-1.,1.);
#ifdef DOOR_PASS
    // Keep the direction of the outgoing ray even where the oblique
    // depth row puts the cleared depth value behind the camera.
    vec3 ray=wp.xyz-wp.w*uCamera;
    float lengthRay=min(length(ray)/max(.00001,wp.w),23.);
#else
    vec3 ray=wp.xyz/wp.w-uCamera;
    float lengthRay=min(length(ray),23.);
#endif
    vec3 dir=normalize(ray);
    float stepSize=lengthRay/float(samples);
    vec3 p=uCamera+dir*stepSize*(rng-1.);
    vec3 light=vec3(0);
    float through=1.;
    for(int i=0;i<48;i++){
        if(i>=samples)break;
        p+=dir*stepSize;
        if(uHasAir){
            vec4 fog=airAt(p);
            float tau=stepSize*fog.a;
            float loss=tau/(1.+.5*tau);
            light+=fog.rgb*(through*loss/stepSize);
            through*=1.-loss;
        }
        if(uHasSun)light+=through*sunShaft(p,dir,uSunMap,uSunVP,uSunCenter,uSun,uSunPower,uPane);
        if(uHasSun2)light+=through*sunShaft(p,dir,uSunMap2,uSunVP2,uSunCenter2,uSun2,uSunPower2,uPane2);
        if(uFlash>.01){
            vec4 q=uTorchVP*vec4(p,1.);
            vec3 clip=q.xyz/max(.001,q.w);
            float r=dot(clip.xy,clip.xy);
            if(r<1.&&q.w>.25){
                float vis=step(clip.z*.5+.49993,texture(uTorchMap,clip.xy*.5+.5).r);
                light+=through*vec3(.012,.011,.0098)*uFlash*exp(-4.3*r)*vis/(1.+q.w*.27);
            }
        }
    }
    light*=stepSize;
    if(uBeamSun.w>0.)light+=openingShaft(dir,lengthRay,rng)*mix(1.,through,.5);
    return vec4(light,through);
}
#endif

#if defined(RECONSTRUCT) || defined(LIGHT_PASS)
// Depth-aware bilinear reconstruction. Reject shafts on the far side of
// a column when evaluating a near pixel. Preserve full-resolution geometry,
// specular response, reflections and the camera's lens distortion.
vec4 lightingAt(vec2 uv,float z,sampler2D inputLight,int stride,vec2 tolerance){
    vec2 coord=(uv/uPixel-.5)/float(stride);
    vec2 frac=fract(coord);
    ivec2 base=ivec2(floor(coord));
    // The projected doorway can occupy only part of the main light
    // buffers. Bound the reads by the viewport that was just written.
    ivec2 edge=(textureSize(uDepth,0)-1)/stride;
    vec4 accum=vec4(0.);
    float weight=0.;
    float scale=1./(tolerance.x+tolerance.y*z);
    for(int i=0;i<4;i++){
        ivec2 o=ivec2(i&1,i>>1);
        ivec2 point=clamp(base+o,ivec2(0),edge);
        vec2 xy=mix(1.-frac,frac,vec2(o));
        float raw=texelFetch(uDepth,stride*point,0).x;
        float depth=depthAt((vec2(stride*point)+.5)*uPixel,raw);
        float separation=(depth-z)*scale;
        float w=xy.x*xy.y/(1.+separation*separation);
        accum+=w*texelFetch(inputLight,point,0);
        weight+=w;
    }
#ifdef LIGHT_PASS
    // A railing thinner than the four-pixel grid can miss every sample.
    // Trace that one ray at the hit depth instead of borrowing the wall
    // behind the railing. Ordinary planar surfaces stay on the fast path.
    if(weight<.052)return scatter(uv,hash(gl_FragCoord.xy),volumeCount());
#endif
    vec4 light=accum/max(.0001,weight);
    return mix(vec4(0.,0.,0.,1.),light,smoothstep(.0003,.012,weight));
}
#endif

#ifdef VOLUME_PASS
// Adjacent tiles cover four interleaved phases of the ray. Keep the
// scramble fixed in screen space so shafts settle with the camera.
void main(){
    vec2 uv=(4.*gl_FragCoord.xy-1.5)*uPixel;
    vec2 cell=mod(floor(gl_FragCoord.xy),2.);
    float phase=2.*mod(cell.x+cell.y,2.)+cell.x;
    float jitter=.29*(hash(gl_FragCoord.xy)-.5);
    outColor=scatter(uv,(phase+.5+jitter)*.25,volumeCount());
}
#elif defined(LIGHT_PASS)
// Anchor each sample at an actual full-resolution depth texel. Sampling the
// boundary between four pixels can change the chosen surface as the eye moves.
void main(){
    vec2 uv=(2.*gl_FragCoord.xy-.5)*uPixel;
    float z=zAt(uv);
    float ao=obscurance(uv,z,hash(gl_FragCoord.xy));
    vec4 air=lightingAt(uv,z,uScattered,4,vec2(.083,.028));
    outColor=vec4(air.rgb,ao*air.a);
}
#elif defined(DOOR_PASS)
// The far side needs its own depth, sunlight and torch map. Combine those
// before compositing the doorway. Exposure and the lens still run only once.
void main(){
#ifdef RECONSTRUCT
    vec4 air=lightingAt(vUv,zAt(vUv),uFineLight,2,vec2(.025,.012));
#else
    float rnd=hash(gl_FragCoord.xy);
    vec4 air=scatter(vUv,rnd,uSteps);
    air.a*=obscurance(vUv,zAt(vUv),rnd);
#endif
    outColor=vec4(storeLight(readLight(texture(uScene,vUv).rgb)*air.a+air.rgb),1.);
}
#else
flat in vec4 vMeter;
#include <stock>
#include <edges>
void main(){
    vec2 p=vUv-.5;
    float r2=dot(p,p);
    vec2 uv=.5+p*(1.-.032*uFilm+.067*r2*uFilm);
    float rnd=hash(gl_FragCoord.xy+vec2(floor(uTime*48.),0));
    float tear=hash(vec2(4.,floor(uv.y*96.)+floor(uTime*25.)));
    uv.x+=uGlitch*(tear-.5)*(.036+.085*step(.88,tear))+.00022*(rnd-.5)*uFilm;
    uv=clamp(uv,.001,.999);
    vec2 shift=p*(.00285*r2*uFilm+.027*uGlitch+.007*uPressure);
    vec3 center=readLight(texture(uScene,uv).rgb);
    vec3 c=edgeFilter(uv,center);
    if(uFilm+uGlitch+uPressure>0.){
        c.r=max(.0,c.r+readLight(texture(uScene,uv+shift).rgb).r-center.r);
        c.b=max(.0,c.b+readLight(texture(uScene,uv-shift).rgb).b-center.b);
    }
    float z=zAt(uv);
#ifdef RECONSTRUCT
    vec4 atmosphere=lightingAt(uv,z,uFineLight,2,vec2(.025,.012));
    c=c*atmosphere.a+atmosphere.rgb;
#else
    c*=obscurance(uv,z,hash(gl_FragCoord.xy));
    vec4 air=scatter(uv,hash(gl_FragCoord.xy),uSteps);
    c=c*air.a+air.rgb;
#endif
    c=lens(c,uv,r2,uFilm);
    vec3 printColor=develop(c);
    printColor=mix(vec3(dot(printColor,LUMA)),printColor,1.-uPressure*.42);
    vec3 display=encodeDisplay(printColor);
    float line=.5+.5*cos(3.14159265*floor(gl_FragCoord.y));
    float value=dot(display,LUMA);
    float grainGain=.6+1.6*value*(1.-value);
    display+=(rnd-.5)*(.0055+uFilm*.047+uGlitch*.29+.045*uPressure)*grainGain;
    display*=1.-.014*uFilm*line;
    display=display*(1.-.36*uGlitch)+uGlitch*(tear-.3)*.6;
    if(uHDR){
        vec3 highlights=sqrt(clamp((c-1.12)*.154,0.,1.));
        display=clamp(display,0.,1.)*.77+highlights*.23;
    }
    outColor=vec4(max(display,vec3(0))*(1.-uBlack),1.);
}
#endif
