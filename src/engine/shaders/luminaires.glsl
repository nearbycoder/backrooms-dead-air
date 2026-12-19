uniform vec4 uLamps[8];
uniform vec4 uLampU[8];
uniform vec4 uLampV[8];
uniform vec3 uLampEnergy[8];

#include <fixtureShadows>
#include <panels>
vec3 finishResponse(vec3 f,float nv,float rough);
vec3 fixtureSpecular(vec3 N,vec3 V,vec3 f,float rough,uvec4 masks,vec4 weights,float dist,vec4 occluded){
    float nv=sat(dot(N,V));
    vec3 n=mat3(uWorldRoom)*N;
    vec3 v=mat3(uWorldRoom)*V;
    mat3 basis=panelBasis(n,v,nv,rough);
    vec3 result=vec3(0.);
    uint visible=masks.x|masks.y|masks.z|masks.w;
    for(int j=0;j<8;j++){
        vec4 light=uLamps[j];
        if(light.w<-.5)break;
        uint info=uint(light.w);
        uint bit=1u<<(info&31u);
        if((visible&bit)==0u)continue;
        vec3 offset=light.xyz-vLocal;
        float d2=dot(offset,offset);
        if(d2>122.)continue;
        vec4 u=uLampU[j],w=uLampV[j];
        float side=-dot(offset,cross(u.xyz,w.xyz));
        if(side<=.001)continue;
        float vis=dot(vec4(notEqual(masks&uvec4(bit),uvec4(0))),weights);
        int slot=int(info>>5u);
        if(slot>0)vis*=1.-occluded[slot-1];
        if(vis<.003)continue;
        float form=panelIntegral(basis*offset,basis*(u.xyz*u.w),basis*(w.xyz*w.w));
        result+=uLampEnergy[j]*(form*vis*(1.-smoothstep(69.,122.,d2)));
    }
    return result*finishResponse(f,nv,rough)*(1.-smoothstep(14.,19.,dist))*(1.-smoothstep(.63,.82,rough));
}
