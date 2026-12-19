// The instance number only identifies a tuft within one square metre.
// All randomness is anchored to that square, independent of draw order.
in vec4 patchCell;
uniform sampler2D uCover;
uniform mat4 uWorldRoom;
uniform float uTime;
uniform vec4 uSoil;
uniform vec4 uGrass;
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
uint mixBits(uint x){
    x=(x^(x>>16))*0x7feb352du;
    x=(x^(x>>15))*0x846ca68bu;
    return x^(x>>16);
}
float seed(uint key){return float(mixBits(key))*(1./4294967296.);}
void main(){
    int i=gl_InstanceID%int(patchCell.w);
    uint tile=uint(patchCell.x+36.)+uint(patchCell.y+36.)*72u;
    uint id=mixBits(tile*1009u+uint(i)+uint(patchCell.w)*83u);
    vec2 clump=patchCell.xy+vec2(seed(id),seed(id+1u));
    uint stalk=id+11u*uint(position.z)+7u;
    float angle=seed(id+2u)*6.283185+position.z*2.4;
    vec2 away=vec2(cos(angle),sin(angle));
    vec2 root=clump+.039*away*seed(stalk);
    vec3 eye=(uWorldRoom*vec4(cameraPosition,1.)).xyz;
    float d=distance(eye,vec3(root.x,0.,root.y));
    float fade=1.-smoothstep(.61*patchCell.z,patchCell.z,d);
    float growth=textureLod(uCover,root/72.+.5,0.).r;
    bool turf=uGrass.a<.05;
    vec2 p=root-vec2(0,2.283);
    if(turf) {
        float gap=min(abs(abs(p.x)+abs(p.y)-13.817)-1.347,length(p)-2.55);
        gap=min(gap,length(p-vec2(0.,13.817))-3.821);
        gap=min(gap,length(abs(p)-vec2(13.817,0.))-1.91);
        gap=min(gap,length(p+vec2(0.,13.817))-1.95);
        growth*=smoothstep(-.027,.044,min(gap,32.57-max(abs(root.x),abs(root.y))));
    }
    if(growth*fade<.043||any(greaterThan(abs(root),vec2(36.)))){
        gl_Position=vec4(2.,2.,2.,1.);
        return;
    }
    float patchiness=sin(dot(root,vec2(1.43,1.91))+sin(root.y*.841))*sin(dot(root,vec2(-2.28,.48)));
    float t=position.y;
    float height=uGrass.a*fade*growth*(.42+.53*seed(id+3u)+.39*seed(stalk+1u));
    height*=turf?.894:1.+.39*patchiness;
    float wave=sin(dot(root,vec2(.834,.537))-uTime*2.14);
    float gust=wave*wave+.39*sin(dot(root,vec2(3.441,1.93))-uTime*4.39);
    vec2 bend=away*(.212+.606*seed(stalk+2u))+vec2(.37,.157)*(.61+gust);
    float width=(turf?.00541:.00744)*(.69+.536*seed(stalk+3u))*(1.+.094*d)*sqrt(fade);
    vec2 end=root+(bend*t*t+away*t*.124)*height+vec2(-away.y,away.x)*position.x*width;
    vLocal=vec3(end.x,height*t-.0027,end.y);
    vObject=vLocal;
    vLocalN=vec3(0.,1.,0.);
    vec2 lean=away*(.676-.385*t)-t*bend*.57;
    vN=mat3(modelMatrix)*normalize(vec3(lean.x,1.,lean.y));
    vP=(modelMatrix*vec4(vLocal,1.)).xyz;
    vUv=position.xy;
    vMap=root*uSoil.xy+uSoil.zw;
    // The cut edge transmits more daylight than the dense tuft below.
    float vein=.55+.86*t;
    float dye=.64+.46*seed(id+4u)+.439*seed(stalk+4u);
    if(turf)dye*=.95+.154*tanh(9.*(.73*sin((p.x+p.y)*1.341)+.31*sin((p.x-p.y)*1.341)));
    else dye*=1.+.211*patchiness;
    vTint=uGrass.rgb*vein*dye*mix(vec3(.88,.94,.74),vec3(1.192,1.092,.871),t);
    if(!turf&&seed(stalk+6u)>.926)vTint*=vec3(1.51,1.2,.97);
    vSurface=vec4(4.,2.311,.875,.0);
    vResponse=vec4(49.,0.,0.,0.);
    vDirect=vIrradiance=vec3(0.);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(vLocal,1.);
}
