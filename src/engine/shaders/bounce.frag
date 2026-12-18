// Reflective shadow map. Integrate a moving grid of virtual patch lights.
// Reject a contribution when the segment leaves the visible half-space of
// the depth field between a surface sample and the probe.
uniform sampler2D uDepth;
uniform sampler2D uColor;
uniform mat4 uInverse;
uniform mat4 uVP;
uniform vec3 uOrigin;
uniform vec3 uGrid;
uniform int uSamples;
out vec4 outColor;
vec3 unproject(vec2 uv,float z){
    vec4 w=uInverse*vec4(vec3(uv,z)*2.-1.,1.);
    return w.xyz/w.w;
}
bool visible(vec3 p){
    vec4 q=uVP*vec4(p,1.);
    vec3 ndc=q.xyz/max(q.w,.001);
    if(max(abs(ndc.x),abs(ndc.y))>1.)return true;
    return texture(uDepth,ndc.xy*.5+.5).r+.00047>=ndc.z*.5+.5;
}
void main(){
    int j=int(gl_FragCoord.x);
    vec3 p=uGrid+(vec3(j%12,int(gl_FragCoord.y),j/12)-vec3(5.5,3.5,5.5))*vec3(1.22,.82,1.22);
    vec3 result=vec3(0);
    for(int i=0;i<64;i++){
        if(i>=uSamples)break;
        float r=sqrt((float(i)+.5)/float(uSamples));
        vec2 uv=.5+.487*r*vec2(cos(float(i)*2.399963),sin(float(i)*2.399963));
        float z=texture(uDepth,uv).r;
        if(z>.9999)continue;
        vec3 s=unproject(uv,z);
        vec3 d=p-s;
        float dist=dot(d,d);
        if(dist>38.)continue;
        vec2 e=1./vec2(textureSize(uDepth,0));
        vec2 ux=uv+vec2(e.x,0),uy=uv+vec2(0,e.y);
        vec3 right=unproject(ux,texture(uDepth,ux).r)-s;
        vec3 up=unproject(uy,texture(uDepth,uy).r)-s;
        vec3 n=normalize(cross(right,up));
        float cosine=dot(n,d)*inversesqrt(dist+.0005);
        if(cosine<=0.||!visible(mix(s,p,.42))||!visible(mix(s,p,.86)))continue;
        vec3 flux=texture(uColor,uv).rgb;
        float falloff=.77*exp(-5.*r*r)+.23*(1.-smoothstep(.58,.99,r));
        result+=flux*(falloff*cosine/(.58+dist));
    }
    outColor=vec4(result*vec3(2.81,2.69,2.48)/float(uSamples),1.);
}
