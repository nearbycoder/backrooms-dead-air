precision highp sampler2DArray;
in vec3 vP;
in vec3 vLocal;
in vec3 vObject;
uniform mat4 modelMatrix;
uniform bool uMobileProp;
in vec3 vLocalN;
in vec3 vN;
in vec3 vIrradiance;
in vec3 vDirect;
in vec2 vUv;
in vec2 vMap;
in vec3 vTint;
in vec4 vSurface;
in vec4 vResponse;
out vec4 outColor;
uniform sampler2DArray uAlbedo;
uniform sampler2DArray uNormal;
uniform sampler2D uBake;
uniform bool uFirstHall;
#include <hinge>
uniform sampler2D uPlayback;
uniform sampler2D uReach;
uniform sampler2D uSigns;
uniform sampler2D uSunDepth;
uniform sampler2D uMotionDepth;
uniform sampler2D uTorchDepth;
uniform sampler2D uBounceGrid;
uniform sampler2D uMirror;
uniform samplerCube uCube;
uniform samplerCube uCube2;
uniform vec3 uProbe2;
uniform float uSecond;
uniform float uViewFog;
uniform vec3 uViewHaze;
uniform float uTime;
uniform vec4 uWakes[6];
uniform vec2 uDrips[8];
uniform int uDripCount;
uniform float uBounce;
uniform float uGain;
uniform float uHeight;
uniform float uSeed;
uniform float uFlicker;
#ifdef REFLECTED
const float uPass=1.;
#else
uniform float uPass;
#endif
uniform int uHaunting;
uniform vec4 uBreaker;
#ifdef PHONE
const float uLevel=0.;
#else
uniform float uLevel;
#endif
uniform float uFog;
uniform float uWaterLine;
uniform float uRadius;
#ifdef BUILDING
const bool uFire=false;
const float uDepthPool=0.;
const float uPool=0.;
#else
uniform bool uFire;
uniform float uDepthPool;
#endif
uniform float uMirrorLine;
uniform float uRange;
uniform float uCubePower;
uniform float uMirrorPower;
uniform float uFlash;
uniform float uTorchGI;
uniform float uSunMap;
uniform float uMotionMap;
uniform vec4 uMotionBounds;
#ifndef BUILDING
uniform float uPool;
#endif
uniform float uWorn;
uniform vec3 uHaze;
uniform vec3 uSun;
#ifdef WINDOWLESS
const vec3 uDay=vec3(0.);
#else
uniform vec3 uDay;
#endif
uniform vec3 uProbe;
uniform vec3 uTorchOrigin;
uniform vec3 uGridOrigin;
#ifdef BUILDING
const vec4 uGlass=vec4(0.);
#else
uniform vec4 uGlass;
#endif
uniform mat4 uSunMatrix;
uniform mat4 uMotionMatrix;
uniform mat4 uMirrorMatrix;
uniform mat4 uTorchMatrix;
uniform mat4 uWorldRoom;
uniform vec2 uRoll;
uniform vec3 uLocalSun;
const float PI=3.141592654;
float sat(float v){return clamp(v,0.,1.);}
float pow5(float a){return a*a*a*a*a;}
float hash(vec2 p){
    vec3 h=fract(p.xyx*.1031);
    h+=dot(h,h.yzx+33.33);
    return fract((h.x+h.y)*h.z);
}
float noise(vec2 p){
    vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float grain(vec2 p){
#ifdef PHONE
    return noise(p)*.698+noise(p*2.23+3.14)*.302;
#else
    return noise(p)*.58+noise(p*2.23+3.14)*.29+noise(p*5.1)*.13;
#endif
}
float smoothLine(float x,float w,float aa){return 1.-smoothstep(w-aa,w+aa,abs(x));}
#include <skylight>
vec3 transmission(vec3 p){
    if(uGlass.z<=0.||p.y>uGlass.w)return vec3(1);
    vec2 q=(p.xz+uLocalSun.xz*((uGlass.w-p.y)/uLocalSun.y)-uGlass.xy)/uGlass.z;
    return skylight(q);
}
// Reconstruct the receiver's depth at the centre of each sampled texel.
// The two sun projections are orthographic with mutually perpendicular rows.
vec2 planeSlope(mat4 vp,vec3 normal){
    mat3 m=transpose(mat3(vp));
    vec3 q=(normal*m)/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]));
    return abs(q.z)>.0001?clamp(-q.xy/q.z,-8.,8.):vec2(0.);
}
float tap(sampler2D depth,vec3 uvz,vec2 off,vec2 slope,vec2 size){
    vec2 center=(floor(uvz.xy*size+off)+.5)/size;
    return step(uvz.z+dot(slope,center-uvz.xy),texture(depth,center).x);
}
float shadow(sampler2D depth,vec3 p,float bias,vec2 slope){
    vec3 b=p*.5+.5;
    if(any(lessThan(b,vec3(0)))||any(greaterThan(b,vec3(1))))return 1.;
    b.z-=bias;
    vec2 size=vec2(textureSize(depth,0));
    if(uLevel<3.){
        // Bilinear weights on visibility, never on raw depth. Low resolutions
        // need this interpolation the most, especially on shallow sunlight.
        vec2 t=fract(b.xy*size-.5);
        float a=tap(depth,b,vec2(-.5),slope,size);
        float c=tap(depth,b,vec2(.5,-.5),slope,size);
        float d=tap(depth,b,vec2(-.5,.5),slope,size);
        float e=tap(depth,b,vec2(.5),slope,size);
        return mix(mix(a,c,t.x),mix(d,e,t.x),t.y);
    }
    // A quadratic B-spline reconstruction has continuous weight and gradient
    // when a pixel centre crosses from one shadow texel to the next.
    vec2 t=fract(b.xy*size);
    vec2 a=.5*(1.-t)*(1.-t),c=.5*t*t;
    vec2 mid=1.-a-c;
    float vis=0.;
    for(int i=0;i<3;i++){
        float y=float(i)-1.;
        float row=tap(depth,b,vec2(-1.,y),slope,size)*a.x;
        row+=tap(depth,b,vec2(0.,y),slope,size)*mid.x;
        row+=tap(depth,b,vec2(1.,y),slope,size)*c.x;
        vis+=row*(i==0?a.y:i==1?mid.y:c.y);
    }
    return vis;
}
#include <penumbra>
#include <transport>
#include <passages>
#include <hunter>
#ifdef PHONE
#include <phone>
#else
#include <relief>
#include <interior>
#include <ceramic>
#include <fluorescent>
#endif
#include <dial>
#include <visibility>
#include <crt>
#include <motor>
vec3 specular(vec3 N,vec3 V,vec3 L,vec3 f,float rough){
    vec3 H=normalize(V+L);
    float nv=max(dot(N,V),.01),nl=max(dot(N,L),0.),nh=max(dot(N,H),.0),vh=max(dot(V,H),0.);
    float a=max(.035,rough*rough),a2=a*a;
    float d=nh*nh*(a2-1.)+1.;
    float k=(rough+1.)*(rough+1.)*.125;
    float denom=(nv*(1.-k)+k)*(nl*(1.-k)+k);
    return mix(f,vec3(1),pow5(1.-vh))*(a2*nl)/max(.000005,4.*d*d*denom);
}
#ifndef PHONE
#include <luminaires>
vec3 gridRead(ivec3 p){
    return texelFetch(uBounceGrid,ivec2(p.x+p.z*12,p.y),0).rgb;
}
vec3 flashlightBounce(vec3 pos){
    vec3 coord=(pos-uGridOrigin)/vec3(1.22,.82,1.22)+vec3(5.5,3.5,5.5);
    vec3 edge=min(coord,vec3(11,7,11)-coord);
    float m=sat(min(min(edge.x,edge.z),edge.y));
    if(m==0.)return vec3(0);
    ivec3 i=ivec3(coord);vec3 f=fract(coord);
    vec3 a=mix(mix(gridRead(i),gridRead(i+ivec3(1,0,0)),f.x),
               mix(gridRead(i+ivec3(0,1,0)),gridRead(i+ivec3(1,1,0)),f.x),f.y);
    i.z+=1;
    vec3 b=mix(mix(gridRead(i),gridRead(i+ivec3(1,0,0)),f.x),
               mix(gridRead(i+ivec3(0,1,0)),gridRead(i+ivec3(1,1,0)),f.x),f.y);
    return mix(a,b,f.z)*m;
}
#include <environment>
#else
uniform float uProbeRange;
#endif
#include <exits>
float wave(vec2 x){
    float t=uTime;
    return sin(dot(x,vec2(2.7,4.1))+t*.94)*.38+sin(dot(x,vec2(-4.7,3.3))+t*1.34)*.28
         + sin(dot(x,vec2(9.3,-6.7))-t*1.93)*.17+noise(x*3.3+t*.13)*.38;
}
#include <water>
// Slopes are in world XZ. The front travels at roughly sqrt(g * depth),
// with a shorter, slower wave train behind it. Fade the crests before they alias.
vec2 wakeNormal(float aa){
    vec2 slope=vec2(0.);
    float strength=1.-smoothstep(.024,.114,aa);
    if(strength<.001)return slope;
    for(int i=0;i<6;i++){
        float age=uTime-uWakes[i].z;
        if(age>2.52||(uLevel<1.&&i==3))break;
        vec2 delta=vP.xz-uWakes[i].xy;
        float radius=length(delta);
        float front=radius-.111-age*1.47;
        if(front>.32||front< -1.32)continue;
        float fade=smoothstep(.0,.086,age)*(1.-smoothstep(.32,2.52,age))/(.87+radius*.96);
        float phase=front*22.-front*front*9.07;
        float width=front*mix(1.46,6.4,step(0.,front));
        float crest=sin(phase)*exp(-width*width);
        slope+=delta/max(.16,radius)*(.233*uWakes[i].w*fade*crest);
    }
    for(int i=0;i<8;i++){
        if(i==uDripCount||(uLevel<1.&&i==3))break;
        vec2 delta=vLocal.xz-uDrips[i];
        float radius=length(delta);
        if(radius>1.14)continue;
        float impact=sin(32.*radius-uTime*16.+float(i))*exp(-3.87*radius);
        slope+=(transpose(mat3(uWorldRoom))*vec3(delta.x,0.,delta.y)).xz*(.69/max(radius,.24))*impact;
    }
    return slope*strength;
}
vec3 sceneColor(vec3 c){
    // A coarse probe mip covers whole rows of windows. Averaging
    // compressed highlights here would discard much of their light.
#ifdef BYTE_LIGHT
    if(uPass==2.)return c/glareRange;
#endif
    // The shop's monochrome security feeds use their own display curve.
    return uPass>2.5?c:storeLight(c);
}
void main(){
    if(uPass==1.&&(vP.y<=uMirrorLine+.006||vResponse.x==9.||vResponse.x==23.))discard;
    vec3 baseN=normalize(vN)*(gl_FrontFacing?1.:-1.);
    vec3 V=cameraPosition-vP;
    float dist=length(V);V/=max(.0001,dist);
    vec3 localNormal=normalize(vLocalN);
    // The probe samples the object's current position in the room. Preserve
    // the grain of a swinging door or moving prop in its own coordinates.
    mat3 toTexture=mat3(uWorldRoom);
    vec3 axis=abs(localNormal);
    if(uMobileProp){
        toTexture=transpose(mat3(normalize(modelMatrix[0].xyz),normalize(modelMatrix[1].xyz),normalize(modelMatrix[2].xyz)));
        axis=abs(toTexture*baseN);
    }
    vec3 eye=toTexture*V;
    vec2 projected=axis.y>max(axis.x,axis.z)?vec2(eye.x,-eye.z):
                   axis.z>axis.x?eye.xy:vec2(-eye.z,eye.y);
    vec2 tex=axis.y>max(axis.x,axis.z)?vec2(vObject.x,-vObject.z):
             (axis.z>axis.x?vObject.xy:vec2(-vObject.z,vObject.y));
#ifdef POOL_MATERIAL
    const int style=POOL_MATERIAL;
#else
    int style=int(vResponse.x+.5);
#endif
    float metal=vResponse.y;
    float rough=vSurface.z;
#ifdef MEADOW
    style=49;
    baseN=normalize(vN);
    rough=.875;
    metal=0.;
#endif
    float wet=0.;
    float water=(style==9||style==23)?1.:0.;
    vec3 receiverP=vP;
    vec3 col=vTint;
    if(style==17){
        float grain=hash(floor(vUv*vec2(541,284))+floor(uTime*14.));
        vec2 uv=vUv+vec2(.0014*sin(vUv.y*461.+uTime*3.64),0.);
        vec3 past=texture(uPlayback,uv).rgb;
        float lum=dot(past,vec3(.2126,.7152,.0722));
        float scan=.86+.14*sin(vUv.y*1341.+uTime*7.42);
        vec3 film=mix(past,vec3(lum),.71)*vec3(.77,.86,1.)*2.19;
        outColor=vec4(sceneColor((film+.031+.067*grain)*scan),1.);
        return;
    }
    if(style==13){
        float glass=grain(vUv*vec2(15,7));
        float sky=smoothstep(.015,.27,vUv.y);
        col*=mix(vec3(1.,.85,.61),vec3(.84,.93,1.),sky)*(.6+.54*glass);
        outColor=vec4(sceneColor(col*vResponse.w),1.);
        return;
    }
    if(style==11){
        vec3 glass=transmission(vLocal-vec3(0,.001,0));
        float glassNoise=noise(vLocal.xz*9.)*.24+.88;
        outColor=vec4(sceneColor(glass*glassNoise*(glass.r+glass.g+glass.b<.23?.8:2.61)),1.);
        return;
    }
    if(vSurface.x<.01&&baseN.y>.96){tex=(transpose(mat3(uWorldRoom))*vLocal).xz+uRoll;projected=V.xz;}
    bool actor=uMobileProp&&vMap.x< -1.5;
    if(actor)tex=vUv;
    float variation=actor?0.:uSeed*step(.1,vSurface.x);
    vec2 rep=tex/vSurface.y+vec2(.47,.29)*variation;
    vec2 dx=dFdx(rep),dy=dFdy(rep);
    vec2 footprint=(abs(dx)+abs(dy))*vSurface.y;
    float aa=clamp(max(footprint.x,footprint.y),.0002,.2);
    float nv=sat(dot(V,baseN));
    if(!actor)rep=reliefUV(rep,projected,nv,aa,dist);
    vec3 uvw=vec3(rep,vSurface.x);
    vec3 albedo=textureGrad(uAlbedo,uvw,dx,dy).rgb;
    vec3 maps=textureGrad(uNormal,uvw,dx,dy).rgb;
    vec2 b=(maps.rg*2.-1.)*vSurface.w;
    float grain1=grain(tex*.79+variation);
    float grain2=noise(tex*3.51+variation);
    float stain=grain1*.73+.27*grain2;
    float joint=0.;
    float occlusion=1.;
    col*=pow(max(albedo,vec3(.02))*(255./166.),vec3(1.7));
    rough=clamp(rough+.26*(maps.b-.58),.065,1.);
    if(actor){
        skinMaterial(style,rep,aa,nv,maps.b,col,b,rough);
        occlusion*=.23+.77*sat(vMap.y);
    }
    if(style==41||style==42){
        // No conifer is in a room with a swinging stockroom panel.
        vec3 twig=texture(uSwing,vUv).rgb;
        float snow=style==42?smoothstep(.413,.989,twig.g+.48*grain2-.249):0.;
        if(max(twig.r,snow)<.332)discard;
        float glow=.34+twig.b*1.34+.27*grain2;
        col=vTint*glow*(.58+.71*vUv.y);
        col=mix(col,vec3(.566,.674,.743)*(.74+.26*grain1),snow);
        rough=.916;
        b+=vec2(.39*twig.r-.21,.29*grain2-.15);
    }else if(style==20){
        float paint=texture(uSigns,vUv).r;
        if(paint<.34+.27*grain2+.17*noise(tex*61.))discard;
        col=mix(col,vTint,.5)*(.66+.46*grain1);
    }else if(style==21){
        vec2 q=vUv;
        float stain=grain(vec2(q.x*26.+.24*noise(q*5.),q.y*1.57)+uSeed);
        float k=pow(1.-min(1.,abs(q.x-.5)*2.),.32)*pow(q.y,.49);
        if(stain*k<.243+.161*noise(q*21.))discard;
        col*=.61+1.14*stain;
    }else if(style==18){
        float leaves=grain(tex*16.4+vLocal.y*.34)*.73+noise(tex*37.)*.27;
        if(leaves<.449)discard;
        col*=.37+1.86*smoothstep(.461,.797,leaves);
        rough=.94;
        b+=(vec2(grain2,leaves)-.56)*.541;
    }else if(style==7&&axis.y>.9){
        vec2 q=fract(mat2(.5,-.5,.5,.5)*tex/.73)-.5;
        float radius=length(q),alpha=atan(q.y,q.x);
        float flower=smoothLine(radius-.132-.064*cos(alpha*6.),.017,.008+aa);
        float border=smoothLine(abs(q.x)+abs(q.y)-.487,.014,.008+aa);
        float diamond=smoothLine(abs(q.x)+abs(q.y)-.323,.005,.005+aa);
        float gold=sat(flower+.78*border+.57*diamond);
        col=mix(col,vec3(.46,.259,.085),gold*.74)*(.81+.38*stain);
    }else if(style==1||style==7){
        wallPaper(style,tex,projected,nv,aa,stain,grain1,grain2,col,b,rough);
    }else if(style==2){
        ceilingGrid(tex,projected,nv,aa,grain1,grain2,col,b,rough,metal);
    }else if(style==3||style==8){
        joint=ceramic(style,tex,projected,nv,footprint,grain1,grain2,axis.y<.1,col,b,rough,occlusion);
    }else if(style==6){
        vec2 q=fract(tex/.457)-.5;
        float line=smoothLine(q.y+q.x*.42-.14,.018,.008)+smoothLine(q.x-.26,.01,.007);
        col=mix(col,vec3(.137,.247,.237),line*.39);
        col=mix(col,vec3(.48,.196,.068),smoothLine(length(q+vec2(.1,.17))-.051,.008,.009)*.58);
    }else if(style==10){
        col=vTint*pow(texture(uSigns,vUv).rgb,vec3(2.2));
        b=vec2(0);
    }else if(style>=45&&style<=48){
        bodyFinish(style,axis,nv,aa,stain,grain2,col,b,rough,metal);
    }else if(style==44){
        col=dial(vUv);
        b*=.1;
    }else if(style==43){
        col=fluorescent(V,nv);
        b=vec2(0.);
        rough=.56;
    }else if(style==12){
        vec2 uv=vUv;
        float fluting=sin(uv.y*471.)*.067*sin(uv.x*1009.)+.85;
        float ends=smoothstep(.0,.052,min(uv.x,1.-uv.x));
        col=vTint*mix(.54,1.,ends)*fluting*(.74+.26*abs(sin(uv.y*PI*2.)));
    }else if(style==15){
        vec2 pixel=fwidth(vUv);
        col=television(vUv,vMap.x<0.?vMap.y:0.,max(pixel.x,pixel.y));
        b*=.084;
        rough=.132+.039*grain2;
    }
    if(vSurface.x<.01){
        broadloom(tex,projected,nv,stain,grain1,aa,col,b,rough);
    }
    if(vMap.x>=0.&&abs(vLocalN.y)<.08){
        occlusion*=.67+.33*smoothstep(0.,.28,vLocal.y);
        occlusion*=.82+.18*smoothstep(0.,.15,abs(uHeight-vLocal.y));
    }else if(vMap.x<0.&&vP.y<.46&&style!=23){
        float datum=uRadius>13.?min(0.,uWaterLine):0.;
        occlusion*=.45+.55*smoothstep(datum,datum+.39,vP.y);
    }
    if(vResponse.z>0.&&baseN.y>.92){
        float p=grain(tex*.48+uSeed)*.75+.25*noise(tex*2.56);
        // A dark damp fringe surrounds the smoother continuous water.
        // The thin edge leaves the mortar and chips visible through it.
        float pool=p+vResponse.z*.61;
        float edge=smoothstep(.717,.789,pool);
        wet=smoothstep(.776,.822,pool)*(1.-joint*.71*(1.-smoothstep(.808,.858,pool)));
        float lip=4.*wet*(1.-wet);
        col*=1.-.288*edge+.091*wet;
        b=b*(1.-.952*wet)+vec2(grain2-.5,grain1-.5)*.121*lip;
        rough=mix(rough,.07+.058*grain2,wet);
    }
    if(style==40){
        vec2 edge=min(vUv,1.-vUv);
        float loose=noise(tex*1.7)*.082+grain2*.041;
        if(min(edge.x,edge.y*3.)+.018<loose)discard;
        col*=.971+.321*grain1;
    }
    if(style==37){
        vec2 q=tex/vec2(.668,.397);
        q.x+=.5*mod(floor(q.y),2.);
        float shape=hash(floor(q));
        vec2 gap=.5-abs(fract(q)-.5);
        float seam=1.-smoothstep(.008,.036+aa*.8,min(gap.x,gap.y)+.014*(grain2-.5));
        col*=.732+.433*shape;
        col*=1.-.49*seam;
        b+=sign(.5-fract(q))*.13*seam;
    }
    if(style==38){
        if(length(vUv-.5)>.5)discard;
        float a=wave(vLocal.xz*1.847);
        b=vec2(wave(vLocal.xz*1.847+vec2(.047,0))-a,wave(vLocal.xz*1.847+vec2(0,.047))-a)*.51;
        col=vTint*(.38+.2*a+.31*grain1);
        rough=.096;
        wet=.859;
    }
    if(style==39){
        float foam=.976+.47*sin(vLocal.y*71.+uTime*11.74+vLocal.x*7.331);
        col=vTint*foam;
        rough=.096;
        wet=.912;
    }
    if(style==35){
        vec2 p=vLocal.xz-vec2(0.,2.283);
        float d=abs(p.x)+abs(p.y)-13.817;
        float basepaths=1.-smoothstep(1.282,1.349,abs(d)+.107*(grain2-.53));
        float clay=max(basepaths,1.-smoothstep(2.414,2.58,length(p)));
        clay=max(clay,1.-smoothstep(3.751,3.842,length(p-vec2(0.,13.817))));
        clay=max(clay,1.-smoothstep(1.798,1.94,length(abs(p)-vec2(13.817,0.))));
        clay=max(clay,1.-smoothstep(1.819,1.977,length(p+vec2(0.,13.817))));
        clay=max(clay,smoothstep(32.47,32.68,max(abs(vLocal.x),abs(vLocal.z))));
        float stripe=sin((p.x+p.y)*1.341)*.73+sin((p.x-p.y)*1.341)*.31;
        col*=.878+.148*tanh(stripe*9.)+.169*stain;
        col=mix(col,vec3(.393,.146,.055)*(.483+.48*grain1+.38*grain2)*albedo*1.62,clay);
    }
    if(style==36){
        vec2 q=vec2(tex.x+tex.y,tex.x-tex.y)*6.483;
        vec2 span=max(fwidth(q),vec2(.021));
        vec2 gap=abs(fract(q)-.5);
        float wire=max(1.-smoothstep(.014,.031+span.x*.192,gap.x),1.-smoothstep(.015,.031+span.y*.192,gap.y));
        if(wire<.51||max(span.x,span.y)>.78)discard;
    }
    if(style==31&&axis.y<.2){
        // Street blocks share a draw call. Vary occupancy by office suite so
        // lit windows continue in plausible groups past adjacent mullions.
        vec2 cell=tex/vec2(vSurface.y,3.12);
        float phase=dot(vLocal.xz,localNormal.xz);
        cell.x+=floor(phase)*.137;
        vec2 w=abs(fract(cell)-.5),id=floor(cell)+floor(phase);
        float occupancy=hash(floor(id/vec2(3.,1.)));
        float room=hash(id);
        float mask=1.-smoothstep(.374-aa*.21,.415+aa*.21,max(w.x,1.38*w.y));
        float floorLight=hash(vec2(id.y,floor(phase)));
        float outOfHours=step(.664,occupancy*.62+room*.214+floorLight*.166);
        vec3 lamp=mix(vec3(.384,.581,.91),vec3(1.,.528,.232),step(.337,room));
        float brightness=.094+.81*hash(id+vec2(16.,5.));
        float blinds=(.69+.31*sin(tex.y*23.))*(.89+.11*(1.-step(.37,w.x)));
        blinds*=1.-.66*step(hash(id+.35),.273)*step(.153,w.y);
        blinds*=.51+.49*smoothstep(.038,.066,w.x);
        vec3 apartment=lamp*brightness*outOfHours*blinds*1.097+vec3(.007,.011,.021);
        apartment*=.91+.09*step(.077,w.x);
        col=mix(col*.338,apartment,mask);
        float floorBand=1.-smoothstep(.006,.031,abs(w.y-.491));
        col+=vec3(.026,.057,.113)*floorBand*step(.769,hash(vec2(phase,2.)));
        float haze=1.-exp(-pow(dist*uFog,1.912)*.288);
        vec3 skyline=mix(col,uHaze,haze);
        outColor=vec4(sceneColor(mix(skyline,uHaze,smoothstep(131.,164.,dist))),1.);
        return;
    }
    if(style==32){
        float blink=smoothstep(.746,.936,cos(uTime*3.18+hash(floor(vLocal.xz))*.14));
        col*=.102+.899*blink;
    }
    if(style==33){
        vec2 st=vUv;
        float i=floor(st.x*7.);
        vec3 bars=vec3(i==0.||i==1.||i==4.||i==5.,i<4.,i==0.||i==2.||i==4.||i==6.);
        if(st.y<.22)bars=mix(vec3(.047),vec3(.923),step(3.,i));
        col=mix(vec3(.008),bars,.911)*(.877+.123*sin(st.y*691.));
    }
    if(style==34){
        vec2 q=(vUv-.5)*19.418;
        float ring=smoothLine(length(q)-8.171,.246,.039);
        float bar=max(smoothLine(abs(q.x)-1.723,.511,.011)*smoothLine(q.y,3.942,.019),
                      smoothLine(q.x,1.81,.021)*smoothLine(q.y,.546,.011));
        col=mix(col,vec3(.85,.761,.529),max(ring,bar)*(.67+.39*grain2));
    }
    if(style==30){
        float u=vUv.x-.5;
        if(abs(u)+grain(tex*6.79)*.246>.519)discard;
        float lug=sin(tex.y*38.-abs(u)*5.371);
        col*=.914+.16*lug+grain2*.14;
        b.y+=.14*lug;
    }
    if(style==25){
        float rib=noise(vec2(tex.x*66.,tex.y*4.23));
        float green=smoothstep(.067,.89,vLocal.y);
        col=mix(vTint,col,.329)*(.64+.33*green+.34*rib);
        b*=.42;
    }
    if(style==27){
        float h=vLocal.y;
        float seam=grain(tex*vec2(.144,.11))+.22*(grain2-.5);
        float ridge=abs(2.*grain(vec2(tex.x*.68+stain,tex.y*.267))-1.);
        seam=seam*.687+.387*ridge;
        float slope=baseN.y+seam*.618;
        float cover=smoothstep(.725,.961,slope+.17*smoothstep(4.,26.,h));
        col=mix(col*vec3(.563,.692,.719),vec3(.816,.872,.921)*(.74+.29*seam),cover);
    }
    if(style==28){
        float shelf=vLocal.y+grain(tex*.24)*.371;
        float rust=sin(shelf*6.)*.063+sin(shelf*2.43)*.127+.092*sin(shelf*.872);
        col*=vec3(1.,.879,.868)*(.741+rust+.219*grain1);
    }
    if(style==26){
        float glitter=noise(tex*167.);
        float snow=grain(tex*.793);
        float rim=sat(.48+.62*dot(V,baseN));
        col=vTint*mix(vec3(.542,.624,.73),vec3(.948,1.,1.012),.228+.632*snow);
        b*=.72;
        rough=.677-.41*rim*step(.85,glitter)*(1.-smoothstep(1.,5.,dist));
    }
    if(style==24){
        float wind=.31*noise(vec2(tex.x,tex.y*.5)-vec2(.5,.2)*uTime);
        float blade=noise(vec2(tex.x*74.,tex.y*16.+wind*13.));
        float close=1.-smoothstep(4.,19.,dist);
        col*=mix(vec3(.46,.49,.37),vec3(1.59,1.33,.85),grain1)*(.95+.17*wind+close*(blade-.39)*.89);
        b+=close*.18*(blade-.39);
    }
#ifndef BUILDING
    if(style==23){
        vec2 q=vLocal.xz;
        // Eight independent wave vectors. The slope changes with the
        // local current, which breaks up long parallel lines in reflection.
        float detail=1.-smoothstep(7.,58.,dist);
        float time=uTime;
        vec2 current=vec2(noise(q*.29-.09*time),noise(q*.447+.153*time))-.5;
        vec2 p=q+current*.713;
        vec2 slope=vec2(0.);
        float swell=0.;
        float k=.531;
        float attenuation=.062;
        vec2 d=vec2(.37,.91);
        for(int i=0;i<9;i++){
            float phase=k*dot(p,d)-sqrt(k*9.81)*time*.624;
            float reach=1.-smoothstep(.7,2.11,k*aa);
            float wavelet=sin(phase);
            slope+=attenuation*reach*d*cos(phase)*(1.+.32*wavelet);
            swell+=wavelet*attenuation*(2.72-float(i)*.211);
            d=mat2(-.612,.791,-.791,-.612)*d;
            p+=wavelet*d*.11;
            k*=1.591;attenuation*=.938;
            if(uLevel<2.&&i==5)break;
        }
        b=vec2(-slope.x,slope.y)*(.58+.53*detail)+current*.068;
        wet=1.;rough=.094+.081*(1.-detail);
        float foam=smoothstep(.39,.68,swell+detail*.33*(grain2-.53));
        col=mix(vTint*vec3(.316,.592,.71)*(.88+.56*swell),vec3(.58,.7,.77),foam*(.32+.42*detail)*grain2);
    }else if(style==9){
        if(uWaterLine<0.){
            float poolMask=grain(vLocal.xz*.58+vec2(3.8,1.65))+.06*noise(vLocal.xz*7.86);
            if(poolMask<.531)discard;
        }
        vec3 ripple;
        if(uWetField){
            vec2 slope=surfaceField(vLocal.xz,aa).xy;
            ripple=vec3(slope.x,0.,slope.y)*.627;
        }else{
            float h=wave(vLocal.xz);
            ripple=vec3(wave(vLocal.xz+vec2(.032,0))-h,0.,wave(vLocal.xz+vec2(0,.032))-h)*.281;
        }
        b=(transpose(mat3(uWorldRoom))*ripple).xz;
        if(dist<11.&&uPass<.5&&(uDripCount>0||uTime-uWakes[0].z<2.52))b+=wakeNormal(aa);
        wet=1.;rough=.071;
        // Trace the refracted view to the tiled bottom before evaluating its glaze.
        float depth=uDepthPool>0.?uDepthPool:uWaterLine<0.?.116:max(.05,uWaterLine);
        vec3 path=refract(-V,normalize(vec3(b.x,1.,b.y)),.7519);
        vec3 ray=mat3(uWorldRoom)*path;
        vec3 hit=reservoir(ray,depth,vLocal.xz);
        vec2 floorP=hit.xy;
        float submersion=max(.0,-ray.y*hit.z);
        bool wall=submersion<depth-.001;
        bool endWall=abs(floorP.y)>7.496;
        vec2 chart=wall?vec2(endWall?floorP.x:floorP.y,submersion):floorP;
        vec2 t=chart/.161;
        vec2 j=abs(fract(t)-.5);
        float grout=smoothstep(.47-aa*1.2,.493+aa*1.2,max(j.x,j.y));
        float discoloration=hash(floor(t));
        // Trace the sunlight back through the water to the point where
        // it crosses the surface. Shadows then follow the submerged tiles.
        vec3 transmitted=refract(-uLocalSun,vec3(0.,1.,0.),.75188);
        vec2 rayStart=floorP-transmitted.xz*submersion/max(.2,-transmitted.y);
        if(gl_FrontFacing&&uWaterLine>=0.) {
            vec2 drift=rayStart-vLocal.xz;
            receiverP+=transpose(mat3(uWorldRoom))*vec3(drift.x,0.,drift.y);
        }
        float focus=refractedLight(rayStart,aa);
        vec3 tile=mix(vec3(.246,.429,.435),vec3(.082,.121,.109),grout*.74);
        col=tile*(.736+.168*discoloration);
        if(uDepthPool>0.){
            float laneX=abs(mod(floorP.x+8.5,2.975)-1.4875);
            float stripe=max(smoothLine(laneX,.103,.026)*smoothLine(floorP.y,6.5,.031),
                             smoothLine(laneX,.565,.025)*smoothLine(abs(floorP.y)-6.44,.075,.021));
            col=mix(col*vec3(1.43,1.118,1.08),vec3(.007,.041,.067),stripe*.987);
            if(wall){
                float line=smoothLine(submersion-.31,.077,.012);
                col=mix(vec3(.546,.644,.585),vec3(.021,.088,.157),line)*(.87+.15*discoloration-.41*grout);
            }
            if(!gl_FrontFacing)col=mix(vec3(.049,.227,.236),vec3(.608,.918,1.),min(1.,focus*.136+.32));
        }else if(uGlass.z>0.){
            // The tesserae are laid below the surface, so the rosette moves
            // in parallax with the glass above, in addition to the ripples.
            vec2 pos=(floor(floorP/.071)+.5)*.071;
            float radius=length(pos),angle=atan(pos.y,pos.x);
            float petal=2.21+1.74*cos(angle*8.);
            float line=max(smoothLine(radius-petal,.087,.032),smoothLine(radius-4.129,.08,.035));
            vec3 pigment=mix(vec3(.88,.79,.59),vec3(.022,.143,.196),float(radius<petal));
            if(radius<.621||radius>4.392&&radius<4.697)pigment=vec3(.733,.341,.065);
            if(radius>4.802)pigment=vec3(.39,.567,.575);
            vec2 mortar=abs(fract(floorP/.071)-.5);
            float edge=smoothstep(.43,.516,max(mortar.x,mortar.y));
            col=mix(col,mix(pigment,vec3(.736,.392,.115),line)*(.902-.39*edge),.83);
        }else if(uWaterLine<0.){
            float lane=1.-smoothstep(.094,.12,abs(floorP.x-3.44*round(floorP.x/3.44)));
            col*=mix(vec3(.69,.73,.67),vec3(.1,.15,.158),lane);
            b*=.22;
        }
        float density=uDepthPool>0.?.73:.357;
        col=waterTint(col*mix(1.,clamp(focus,.35,4.6),density),hit.z);
        b*=vec2(1.,-1.)*(uWetField?1.04:1.31);
    }
#endif
    // Apply slopes along the axes actually used for the scan. A section
    // turned by ninety degrees must rotate its material detail with it.
    vec3 change=axis.y>max(axis.x,axis.z)?vec3(b.x,0,-b.y):
                (axis.z>axis.x?vec3(b,0.):vec3(0.,b.y,-b.x));
    change=transpose(toTexture)*change;
    if(actor)change=skinSlope(baseN,dx,dy,b);
    if(vSurface.x<.01&&baseN.y>.96)change=vec3(b.x,0.,b.y);
    if(water>.5)change=vec3(b.x,0.,-b.y);
#ifdef MEADOW
    change=vec3(0.);
    col=vTint;
    occlusion=1.;
    wet=0.;
#endif
    vec3 N=normalize(baseN+change-baseN*dot(baseN,change));
    vec3 direct=vIrradiance;
    vec3 primary=max(vec3(0),vDirect);
    float sunlit=.9,cavity=0.;
    if(vMap.x>=0.){
        direct=surfaceLight(vMap,localNormal,N,sunlit,cavity,primary);
        // Keep the occlusion from nearby geometry subtle. Indirect light
        // already includes its long-range shadowing in the path integral.
        occlusion*=1.-.39*cavity;
    }
    vec3 f=mix(vec3(mix(.035,.021,wet)),vTint,metal);
    if(style==50)f=vec3(.013);
    if(style==54)f=vec3(.001);
    vec3 gloss=vec3(0);
#ifndef PHONE
    bool shine=uPass<.5&&uLevel>=1.&&rough<.82&&dist<19.&&uLamps[0].w>=0.;
    bool shade=uAreaCount>0&&uPass<1.5&&dist<23.&&vResponse.w<.1&&dot(primary,primary)>.000003;
    if(shine||shade){
        vec4 weights;
        uvec4 masks=fixtureVisibility(localNormal,weights);
        vec4 occluded=vec4(0.);
        if(shade)
            direct-=shadowEnergy(N,localNormal,primary,masks,weights,occluded)*(1.-smoothstep(16.,23.,dist));
        if(shine)gloss=fixtureSpecular(N,V,f,rough,masks,weights,dist,occluded);
    }
#endif
    if(uTube.w>=0.&&uFilm.x!=-1.&&style!=15&&dist<16.){
        vec3 change=tubeLight(localNormal,N)*(1.-smoothstep(11.,16.,dist));
        direct+=max(-.96*primary,change);
    }
    float flicker=uFlicker*(1.+.004*sin(uTime*83.+uSeed));
    float mains=1.,fixturePower=1.;
    if(uBreaker.w>.0&&uPass<1.5&&dot(uDay,uDay)<.0001){
        vec2 offset=vP.xz-uBreaker.xy;
        float radius=uBreaker.z;
        float edge=length(offset)-radius;
        float row=length(round(offset/4.8)*4.8)-radius;
        // A breaker reaches whole banks of lamps at once. Reflected energy
        // blends over a larger distance than the luminaires themselves.
        mains=1.-uBreaker.w*.978*(1.-smoothstep(-3.3,3.3,edge));
        fixturePower=1.-uBreaker.w*.99968*(1.-smoothstep(-.67,.67,row));
    }
    direct*=uGain*flicker*mains;
    if(uFire){
        vec3 pit=vec3(-.78,.687,5.723)-vLocal;
        float d2=dot(pit,pit);
        if(d2<128.){
            float pulse=sin(uTime*16.953)+.71*sin(uTime*28.771)+.77*cos(uTime*5.39);
            direct*=1.+.083*pulse/(1.+d2*.062);
            direct+=vec3(1.,.257,.054)*1.78*(1.+.163*pulse)*max(.0,dot(N,normalize(pit)))/(.48+d2);
        }
    }
    if(uTransfer>0.){
        if(uBounce>0.&&vResponse.w<.01)
            passageLight(direct,localNormal,mains*flicker*uGain);
    }else if(uRadius<13.&&vSurface.x<.01&&style==0&&vMap.x>=0.){
        // The southern door in the first hall shares its lighting with the shop.
        float edge=max(abs(vLocal.x),uFirstHall?-vLocal.z:abs(vLocal.z));
        float rim=1.-smoothstep(0.,1.32,12.-edge);
        direct=mix(direct,(vec3(.055,.042,.024)+uBounce*vec3(.159,.103,.036))*flicker*mains,rim);
    }
    gloss*=flicker*mains;
    if(uExitRay.w>0.)exitLight(direct,gloss,N,V,f,rough);
    if(dot(uDay,uDay)>.0&&(dot(N,uSun)>0.||style==25)){
        if(uSunMap>.5){
            vec3 p=(uSunMatrix*vec4(receiverP+baseN*.014,1.)).xyz;
            sunlit=solarVisibility(uSunDepth,p,.000111,planeSlope(uSunMatrix,baseN),uSunMatrix);
        }
        if(uMotionMap>.5){
            vec3 at=(uMotionMatrix*vec4(receiverP+baseN*.016,1.)).xyz;
            if(all(greaterThanEqual(at.xy,uMotionBounds.xy))&&all(lessThanEqual(at.xy,uMotionBounds.zw))){
                float local=solarVisibility(uMotionDepth,at,uMotionMap>1.5?.000081:.00047,planeSlope(uMotionMatrix,baseN),uMotionMatrix);
                if(uMotionMap>1.5)sunlit=mix(local,sunlit,smoothstep(.67,.986,max(abs(at.x),abs(at.y))));
                else sunlit*=local;
            }
        }
        vec3 filterAt=vLocal+mat3(uWorldRoom)*(receiverP-vP);
        vec3 beam=uDay*transmission(filterAt)*sunlit;
#ifdef MEADOW
        float through=pow5(sat(dot(-V,uSun)));
        direct+=beam*(.17+.84*max(dot(uSun,N),0.)+.454*through*vUv.y);
#else
        float cosine=dot(uSun,N);
        if(style==25)direct+=beam*vec3(.791,1.,.46)*(.18+.539*max(0.,-cosine));
        direct+=beam*max(cosine,0.);
#endif
        gloss+=beam*specular(N,V,uSun,f,rough);
    }
    if(uPool>.5&&water<.5&&vP.y<1.38){
        float lift=1.-smoothstep(.0,1.38,vP.y);
        float caustic=refractedLight(vLocal.xz+vP.y*vec2(.177,.291),aa);
        direct*=vec3(.952,1.,1.014)*(1.+clamp(caustic-1.,-.62,2.25)*.354*lift);
    }
    if(uFlash>0.&&dist<24.){
        vec4 q=uTorchMatrix*vec4(vP+baseN*.012,1.);
        vec3 p=q.xyz/max(.001,q.w);
        float r=length(p.xy);
        if(r<1.&&q.w>0.){
            vec3 to=uTorchOrigin-vP;
            float d2=max(.068,dot(to,to));
            vec3 L=to*inversesqrt(d2);
            float spot=(.71*exp(-5.7*r*r)+.29*(1.-smoothstep(.58,.989,r))+.056*smoothLine(r-.58,.024,.056));
            float vis=shadow(uTorchDepth,p,.00018+.00045*(1.-sat(dot(baseN,L))),vec2(0.));
            vec3 energy=vec3(1.,.954,.849)*spot*vis*uFlash*23./(d2+.66);
            direct+=energy*sat(dot(N,L));
            gloss+=energy*specular(N,V,L,f,rough);
        }
#ifndef PHONE
        if(uTorchGI>.5&&uBounce>.0)direct+=flashlightBounce(vP+baseN*.21)*uFlash*uBounce;
#endif
    }
    vec4 ghost=vec4(0.);
#ifdef PHONE
    if(rough<.8)gloss+=mains*uHaze*.024*mix(f,max(vec3(1.-rough),f),pow5(1.-sat(dot(N,V))))*(1.-.54*rough);
#else
    if(rough<.8)gloss+=mains*fresnelEnv(N,V,f,rough,wet,water,ghost);
#endif
    if(water>.5){
        direct*=.979-.842*pow5(1.-sat(dot(V,N)));
        gloss*=1.27;
    }
    if(actor)gloss*=(.26+.74*sat(vMap.y))*(style==54?.075:1.);
    vec3 result=col*direct*occlusion*(1.-.62*metal)+gloss;
    if(uDepthPool>0.&&vLocal.x<3.4&&vLocal.y<-.05&&abs(vLocal.z)<7.51){
        float focus=refractedLight(vLocal.xz-uLocalSun.xz*vLocal.y*.85,aa);
        float path=min(6.,dist*.52);
        result=waterTint(result*(.712+.288*min(focus,3.)),path);
    }
    if(style==15){
        result=vec3(.009,.011,.013)*direct+gloss;
        result+=col*vResponse.w*flicker*fixturePower*(1.-.68*pow5(1.-nv));
    }else if(vResponse.w>0.)result+=col*vResponse.w*flicker*fixturePower;
    result=mix(result,ghost.rgb*.44+gloss*.19,.914*ghost.a);
    // Integrate the fragment's room only up to the portal the sightline uses.
    // The rest of the segment sees the local mixture at the viewer's eye.
    vec2 ray=(mat3(uWorldRoom)*V).xz;
    vec2 extent=mix(vec2(-uRadius),vec2(uRadius),step(vec2(0),ray));
    vec2 exitDist=(extent-vLocal.xz)/(ray+vec2(1e-7));
    float inside=clamp(min(exitDist.x,exitDist.y),0.,dist);
    float outer=(dist-inside)*uViewFog;
    float path=inside*uFog+outer;
    float haze=1.-exp(-pow(path,1.8)*.51);
    float farFade=smoothstep(uRange*.76,uRange,dist);
    vec3 air=mix(uHaze,uViewHaze,outer/max(.0001,path));
    result=mix(mix(result,air*max(.13,mains),haze),uViewHaze,farFade);
    float alpha=uHaunting==2?0.:1.;
    if(style==22){
        float fresnel=pow5(1.-abs(dot(V,baseN)));
        vec2 margin=.5-abs(vUv-.5);
        float seal=1.-smoothstep(.011,.03,min(margin.x,margin.y));
        alpha=.207+.49*fresnel+.287*seal;
        result=vec3(.014,.298,.342)*(.85+.19*wave(vLocal.zy))+gloss*2.81+vec3(.03,.048,.041)*seal;
    }
    // Static probe captures store the radial hit distance in the otherwise
    // unused alpha channel. The mirror camera still needs its ghost mask.
    if(uPass>1.5)alpha=clamp(dist/uProbeRange,.0001,1.);
    outColor=vec4(sceneColor(clamp(result,vec3(0),vec3(48))),alpha);
}
