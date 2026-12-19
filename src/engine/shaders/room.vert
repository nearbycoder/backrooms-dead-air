in vec2 lux;
in vec3 tint;
in vec4 surface;
in vec4 response;
uniform sampler2D uBake;
#include <hinge>
uniform float uTime;
uniform float uHeight;
uniform float uRadius;
uniform float uBounce;
uniform mat4 uWorldRoom;
uniform bool uMobileProp;
out vec3 vP;
out vec3 vN;
out vec3 vLocal;
out vec3 vObject;
out vec3 vLocalN;
out vec3 vIrradiance;
out vec3 vDirect;
out vec2 vUv;
out vec2 vMap;
out vec3 vTint;
out vec4 vSurface;
out vec4 vResponse;
#include <probes>
vec3 pointLight(int x,int y,int z,int offset) {
    int k=x+16*(z+y*16);
    ivec2 pixel=ivec2(k%512,k/512+offset);
    bool cube=textureSize(uBake,0).x>=1280;
    ivec2 point=cube?ivec2(k%512+(offset>0?512:0),k/512):pixel;
    vec3 a=texelFetch(uBake,point,0).rgb;
    if(cube)return (hingeLight(a,vec2(pixel)+.5)-a*a)*4.;
    return a*a*4.;
}
vec3 lightSlice(ivec3 p,ivec3 t,vec3 f,int y,int start) {
    return mix(mix(pointLight(p.x,y,p.z,start),pointLight(t.x,y,p.z,start),f.x),
               mix(pointLight(p.x,y,t.z,start),pointLight(t.x,y,t.z,start),f.x),f.z);
}
vec3 trilinearLight(vec3 at,int start){
    float scale=12./uRadius;
    at*=scale;
    vec3 f=clamp(vec3((at.x+12.)/1.5-.5,5.*(at.y-.18)/(min(9.,uHeight*scale)-.36),(at.z+12.)/1.5-.5),
                 vec3(0),vec3(15,5,15));
    ivec3 p=ivec3(f), t=min(p+1,ivec3(15,5,15));f=fract(f);
    return mix(lightSlice(p,t,f,p.y,start),lightSlice(p,t,f,t.y,start),f.y);
}
void main(){
    vec3 vertex=position;
    if(response.x==19.){
        float theta=.131*uTime;
        float r=sin(uTime*1.17+.76*position.y+position.x*.36);
        vertex.xz=mat2(cos(theta),sin(theta),-sin(theta),cos(theta))*position.xz;
        vertex.y+=.438*r;
        vertex.xz+=.116*r;
    }
    if(response.x==25.){
        float gust=sin(position.z*.744+position.x*.81-uTime*2.134);
        vertex.xz+=vec2(.044,.028)*gust*gust*max(0.,min(position.y,2.6));
    }
    if(response.x==18.)vertex.x+=.029*sin(uTime*1.723+position.y*.781+position.z*1.53);
    vec4 world=modelMatrix*vec4(vertex,1.);
    vP=world.xyz;
    vObject=position;
    vN=normalize(mat3(modelMatrix)*normal);
    vLocal=uMobileProp?(uWorldRoom*world).xyz:position;
    vLocalN=uMobileProp?mat3(uWorldRoom)*vN:normal;
    vUv=uv;
    vMap=lux;
    vTint=tint;
    vSurface=surface;
    vResponse=response;
    vIrradiance=vec3(0);
    vDirect=vec3(0);
    if(lux.x<0. && response.w<.01){
        bool cube=textureSize(uBake,0).x>=1280;
        vec3 at=vLocal+vLocalN*.28;
        if(cube){
            vDirect=ambientCube(at,vLocalN,0.);
            vIrradiance=vDirect;
            if(uBounce>.0)vIrradiance+=ambientCube(at,vLocalN,6.)*uBounce;
        }
        if(!cube||(uDoorFrame>=0.&&abs(vP.x)<5.&&abs(vP.z-11.82)<5.)){
            int start=cube?textureSize(uBake,0).y-16:textureSize(uBake,0).y/2;
            vec3 direct=trilinearLight(at,0);
            vec3 indirect=trilinearLight(at,start);
            vDirect+=direct*(1.09+.94*vN.y);
            vIrradiance+=direct*(1.09+.94*vN.y)+indirect*(.96+.24*vN.y)*uBounce;
        }
        vIrradiance=max(vec3(0.),vIrradiance);
    }
    gl_Position=projectionMatrix*modelViewMatrix*vec4(vertex,1.);
}
