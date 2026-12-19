// Each instance ID names one physical chip inside a stable cluster. The CPU
// can cut the tail of this sequence when smaller chips become sub-pixel.
in vec4 groupPos;
in float groupSize;
uniform sampler2D uBake;
uniform float uBounce;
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
uint scramble(uint x){
    x=(x^(x>>16))*0x7feb352du;
    x=(x^(x>>15))*0x846ca68bu;
    return x^(x>>16);
}
float unit(uint x){return float(scramble(x))/4294967296.;}
void main(){
    int index=gl_InstanceID%int(groupSize);
    uint key=floatBitsToUint(groupPos.x)^scramble(uint(index+1));
    float phi=6.283185*unit(key+1u);
    vec2 base=groupPos.xz+vec2(sin(phi),cos(phi))*sqrt(unit(key+2u))*groupPos.w;
    float angle=6.283185*unit(key+3u);
    mat2 rot=mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
    float w=.00018+.010/(1.+float(index)*.017);
    vec3 shape=position*vec3(w,w*(.36+.64*unit(key+4u)),w*(.51+.65*unit(key+5u)));
    vec2 end=base+rot*shape.xz;
    vLocal=vec3(end.x,groupPos.y+shape.y,end.y);
    vObject=vLocal;
    vLocalN=normal;
    vLocalN.xz=rot*normal.xz;
    vP=(modelMatrix*vec4(vLocal,1.)).xyz;
    vN=mat3(modelMatrix)*vLocalN;
    vUv=position.xz;
    vMap=vec2(-1);
    vTint=mix(vec3(.096,.124,.102),vec3(.614,.598,.484),unit(key+6u));
    if(unit(key+7u)<.143)vTint*=vec3(.33,.84,1.);
    vSurface=vec4(4.,.437,.52,.26);
    vResponse=vec4(0.,0.,.084,0.);
    // Nearest probe is sufficient at this scale.
    ivec2 uv=ivec2(clamp(floor((base+12.)/1.5),vec2(0),vec2(15)));
    ivec2 p=ivec2(uv.x+16*uv.y,0);
    vec3 direct=texelFetch(uBake,p,0).rgb;
    vec3 bounced=texelFetch(uBake,p+(textureSize(uBake,0).x>=1280?ivec2(512,0):ivec2(0,textureSize(uBake,0).y/2)),0).rgb;
    vDirect=4.*direct*direct*(1.12+.74*vLocalN.y);
    vIrradiance=vDirect+4.*bounced*bounced*uBounce;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(vLocal,1.);
}
