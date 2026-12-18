in vec2 vUv;
out vec4 outColor;
uniform sampler2D uScene;
uniform sampler2D uDepth;
uniform sampler2D uBloom;
uniform sampler2D uFineLight;
uniform sampler2D uAdapt;
uniform sampler2D uTorchMap;
uniform sampler2D uSunMap;
uniform vec3 uSunCenter;
uniform float uSunReach;
uniform bool uHasSun2;
uniform sampler2D uSunMap2;
uniform mat4 uSunVP2;
uniform vec3 uSun2;
uniform vec3 uSunPower2;
uniform vec3 uSunCenter2;
uniform mat4 uInvVP;
#ifdef DOOR_PASS
uniform mat4 uInvP;
#endif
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
float zAt(vec2 uv){
    float z=texture(uDepth,uv).x;
#ifdef DOOR_PASS
    vec4 eye=uInvP*vec4(uv*2.-1.,z*2.-1.,1.);
    return -eye.z/eye.w;
#else
    return uNear*uFar/(uFar-z*(uFar-uNear));
#endif
}
#ifndef RECONSTRUCT
float obscurance(vec2 uv,float z,float rng){
    if(z>21.||uAO<1)return 1.;
    float sum=0.;
    vec2 px=vec2(uPixel.x/uPixel.y,1.);
    for(int i=0;i<16;i++){
        if(i>=uAO)break;
        // Stratify angular jitter within the spiral. Adjacent pixels now
        // read nearby depth texels instead of unrelated sides of the kernel.
        float phi=2.399963*float(i)+(rng-.5)*6.283185/float(uAO);
        float r=(float(i)+.33+.58*rng)/float(uAO);
        vec2 tap=vec2(cos(phi),sin(phi))*px*clamp(.18/z,.006,.09)*r;
        float d1=z-zAt(uv+tap),d2=z-zAt(uv-tap);
        float w=1.-smoothstep(.23,.73,min(abs(d1),abs(d2)));
        float edge=clamp((d1+d2-.012)/(.12*r+.014),0.,1.);
        sum+=edge*w;
    }
    return 1.-.39*sum/float(uAO);
}
vec3 sunShaft(vec3 p,vec3 dir,sampler2D depth,mat4 vp,vec3 center,vec3 sun,vec3 power){
    vec2 d=abs(p.xz-center.xz);
    if(max(d.x,d.y)>uSunReach)return vec3(0);
    vec3 q=(vp*vec4(p,1.)).xyz*.5+.5;
    if(q.z<1.&&all(greaterThan(q.xy,vec2(0)))&&all(lessThan(q.xy,vec2(1)))){
        float vis=step(q.z-.0005,texture(depth,q.xy).r);
        return power*vis*(.0016+.0058*pow(max(dot(dir,sun),0.),4.));
    }
    return vec3(0);
}
vec3 scatter(vec2 uv,float rng){
    if(uSteps==0||(!uHasSun&&uFlash<.01))return vec3(0);
    vec4 wp=uInvVP*vec4(uv*2.-1.,texture(uDepth,uv).x*2.-1.,1.);
    vec3 ray=wp.xyz/wp.w-uCamera;
    float lengthRay=min(length(ray),23.);
    vec3 dir=normalize(ray);
    float stepSize=lengthRay/float(uSteps);
    vec3 p=uCamera+dir*stepSize*(rng-1.);
    vec3 light=vec3(0);
    for(int i=0;i<16;i++){
        if(i>=uSteps)break;
        p+=dir*stepSize;
        if(uHasSun)light+=sunShaft(p,dir,uSunMap,uSunVP,uSunCenter,uSun,uSunPower);
        if(uHasSun2)light+=sunShaft(p,dir,uSunMap2,uSunVP2,uSunCenter2,uSun2,uSunPower2);
        if(uFlash>.01){
            vec4 q=uTorchVP*vec4(p,1.);
            vec3 clip=q.xyz/max(.001,q.w);
            float r=dot(clip.xy,clip.xy);
            if(r<1.&&q.w>.25){
                float vis=step(clip.z*.5+.49993,texture(uTorchMap,clip.xy*.5+.5).r);
                light+=vec3(.012,.011,.0098)*uFlash*exp(-4.3*r)*vis/(1.+q.w*.27);
            }
        }
    }
    return light*stepSize;
}
#endif

#ifdef LIGHT_PASS
// Anchor each sample at an actual full-resolution depth texel. Sampling the
// boundary between four pixels can change the chosen surface as the eye moves.
void main(){
    vec2 uv=(2.*gl_FragCoord.xy-.5)*uPixel;
    float rnd=hash(gl_FragCoord.xy+vec2(floor(uTime*48.),0));
    float ao=obscurance(uv,zAt(uv),hash(gl_FragCoord.xy));
    outColor=vec4(scatter(uv,rnd),ao);
}
#elif defined(DOOR_PASS)
// The far side needs its own depth, sunlight and torch map. Combine those
// before compositing the doorway. Exposure and the lens still run only once.
void main(){
    float rnd=hash(gl_FragCoord.xy+vec2(floor(uTime*48.),0));
    float ao=obscurance(vUv,zAt(vUv),hash(gl_FragCoord.xy));
    outColor=vec4(texture(uScene,vUv).rgb*ao+scatter(vUv,rnd),1.);
}
#else
#ifdef RECONSTRUCT
// Depth-aware bilinear reconstruction. Reject shafts on the far side of
// a column when evaluating a near pixel. Preserve full-resolution geometry,
// specular response, reflections and the camera's lens distortion.
vec4 lightingAt(vec2 uv,float z){
    vec2 coord=(uv/uPixel-.5)*.5;
    vec2 frac=fract(coord);
    ivec2 base=ivec2(floor(coord));
    ivec2 edge=textureSize(uFineLight,0)-1;
    vec4 accum=vec4(0.);
    float weight=0.;
    float scale=1./(.025+.012*z);
    for(int i=0;i<4;i++){
        ivec2 o=ivec2(i&1,i>>1);
        ivec2 point=clamp(base+o,ivec2(0),edge);
        vec2 xy=mix(1.-frac,frac,vec2(o));
        float raw=texelFetch(uDepth,2*point,0).x;
        float depth=uNear*uFar/(uFar-raw*(uFar-uNear));
        float separation=(depth-z)*scale;
        float w=xy.x*xy.y/(1.+separation*separation);
        accum+=w*texelFetch(uFineLight,point,0);
        weight+=w;
    }
    vec4 light=accum/max(.0001,weight);
    return mix(vec4(0.,0.,0.,1.),light,smoothstep(.0003,.012,weight));
}
#endif
vec3 filmic(vec3 x){
    return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);
}
void main(){
    vec2 p=vUv-.5;
    float r2=dot(p,p);
    vec2 uv=.5+p*(1.-.032*uFilm+.067*r2*uFilm);
    float rnd=hash(gl_FragCoord.xy+vec2(floor(uTime*48.),0));
    float tear=hash(vec2(4.,floor(uv.y*96.)+floor(uTime*25.)));
    uv.x+=uGlitch*(tear-.5)*(.036+.085*step(.88,tear))+.00022*(rnd-.5)*uFilm;
    uv=clamp(uv,.001,.999);
    vec2 shift=p*(.00285*r2*uFilm+.027*uGlitch+.007*uPressure);
    vec3 c=texture(uScene,uv).rgb;
    if(uFilm+uGlitch+uPressure>0.){
        c.r=texture(uScene,uv+shift).r;
        c.b=texture(uScene,uv-shift).b;
    }
    float z=zAt(uv);
#ifdef RECONSTRUCT
    vec4 atmosphere=lightingAt(uv,z);
    c=c*atmosphere.a+atmosphere.rgb;
#else
    c*=obscurance(uv,z,hash(gl_FragCoord.xy));
    c+=scatter(uv,rnd);
#endif
    vec3 glow=texture(uBloom,uv).rgb;
    c+=glow*.092;
    float adaptation=texture(uAdapt,vec2(.5)).r;
    c*=uEV*adaptation;
    c*=1.-smoothstep(.035,.535,r2)*(.16+.31*uFilm+.37*uPressure);
    c*=vec3(1.01,1.,.972);
    vec3 display=filmic(c);
    display=mix(vec3(dot(display,vec3(.21,.72,.07))),display,1.056-uPressure*.4);
    display=pow(max(vec3(0),display),vec3(.454545));
    display+=vec3(.002,.006,.009);
    float line=.5+.5*cos(3.14159265*gl_FragCoord.y);
    display+=(rnd-.5)*(.008+uFilm*.053+uGlitch*.29+.045*uPressure);
    display*=1.-.025*uFilm*line;
    display=display*(1.-.36*uGlitch)+uGlitch*(tear-.3)*.6;
    if(uHDR){
        vec3 highlights=sqrt(clamp((c-1.12)*.154,0.,1.));
        display=clamp(display,0.,1.)*.77+highlights*.23;
    }
    outColor=vec4(max(display,vec3(0))*(1.-uBlack),1.);
}
#endif
