// Each open passage receives the directional irradiance measured in its
// actual neighbor. The two sides have different occlusion fields but the
// same floor illuminance at the shared sill. RGB is linear, W is clear width.
uniform vec4 uIncoming[12];
uniform vec4 uSill[12];
uniform float uTransfer;
void passageLight(inout vec3 light,vec3 normal,float power){
    vec2 magnitude=abs(vLocal.xz);
    float depth=12.-max(magnitude.x,magnitude.y);
    if(depth>=4.85||vLocal.y>6.)return;
    bool side=magnitude.x>magnitude.y;
    float along=side?vLocal.z:vLocal.x;
    int lane=int(round(along/7.2));
    float shift=along-7.2*float(lane);
    if(abs(lane)>1||abs(shift)>3.6)return;
    int face=side?(vLocal.x>0.?3:1):(vLocal.z>0.?2:0);
    int slot=face*3+lane+1;
    vec4 incident=uIncoming[slot];
    if(incident.w<=0.)return;

    float offset=abs(shift)-.5*incident.w;
    vec4 sill=uSill[slot];
    float transfer=0.;
    // Small GPUs and objects without charts use a widening cone clipped
    // by the first partition. The CPU traces its center ray once on entry.
    if(uTransfer<2.||vMap.x<0.){
        float opening=1.-smoothstep(-.15-.17*depth,.17+.28*depth,offset);
        float toEdge=side?normal.x*sign(vLocal.x):normal.z*sign(vLocal.z);
        float cosine=.055+max(0.,normal.y*.42+toEdge*.62);
        float reach=sill.w;
        float fade=(1.-smoothstep(reach+.025,reach+.124,depth))*(1.-smoothstep(3.52,4.85,depth));
        fade*=1.-smoothstep(2.17,3.47,vLocal.y);
        float falloff=incident.w/(incident.w+depth*depth);
        transfer=opening*cosine*fade*falloff;
    }
#ifndef PHONE
    if(uTransfer>1.&&vMap.x>=0.){
        vec2 samplePair=textureLod(uReach,vec2(vMap.x,vMap.y*2.),0.).rg*(255./252.);
        vec2 area=samplePair*samplePair;
        float full=lane==0?4.5:3.;
        float width=sat((incident.w-1.24)/(full-1.24));
        float projected=mix(area.y,area.x,width);
        transfer=mix(transfer,projected,uTransfer-1.);
    }
#endif
    light+=incident.rgb*transfer*(power*uBounce);
    if(depth<.55&&normal.y>.96&&abs(vLocal.y)<.06){
        float seam=(1.-smoothstep(.025,.55,depth))*(1.-smoothstep(-.077,.094,offset));
        light=mix(light,sill.rgb*power,seam*uBounce);
    }
}
