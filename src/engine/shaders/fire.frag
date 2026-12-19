in vec3 at;
uniform vec3 source;
uniform float time;
uniform int count;
out vec4 color;
float rand(vec3 v){
    v=fract(v*.1031);
    v+=dot(v,v.yxz+33.33);
    return fract((v.x+v.y)*v.z);
}
float field(vec3 p){
    vec3 i=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    vec2 a=mix(vec2(rand(i),rand(i+vec3(0,0,1))),vec2(rand(i+vec3(1,0,0)),rand(i+vec3(1,0,1))),f.x);
    vec2 b=mix(vec2(rand(i+vec3(0,1,0)),rand(i+vec3(0,1,1))),vec2(rand(i+vec3(1,1,0)),rand(i+vec3(1))),f.x);
    vec2 c=mix(a,b,f.y);
    return mix(c.x,c.y,f.z);
}
void main(){
    vec3 p=at-source;
    vec3 ray=normalize(at-cameraPosition);
    vec3 edge=mix(vec3(-1.04,0.,-1.04),vec3(1.04,1.89,1.04),step(0.,ray));
    vec3 remain=(edge-p)/(ray+vec3(.0001));
    float stride=min(remain.x,min(remain.y,remain.z))/float(count);
    vec3 flame=vec3(0.);
    float trans=1.;
    p+=ray*stride*rand(vec3(gl_FragCoord.xy,1.));
    for(int j=0;j<30;j++){
        if(j>=count||trans<.022)break;
        vec3 q=p;
        q.x-=.171*q.y*q.y+.08*sin(4.8*q.y-time*3.36);
        vec3 f=vec3(3.91,2.01,4.01)*q-vec3(.41,3.241,.11)*time;
        float turbulence=field(f)+.42*field(f*2.33-vec3(0.,time*.79,0.));
        float shape=(.663-turbulence)*.701+length(q.xz)+q.y*.338;
        float density=(1.-smoothstep(.362,.664,shape))*(1.-smoothstep(.981,1.88,q.y));
        float hot=1.-smoothstep(.143,.639,shape+.081*q.y);
        vec3 c=mix(vec3(1.72,.127,.006),vec3(7.3,2.068,.086),hot);
        c+=vec3(1.1,2.22,.842)*hot*hot;
        float alpha=1.-exp(-density*stride*3.4);
        flame+=trans*c*alpha;
        trans*=1.-alpha;
        p+=ray*stride;
    }
    color=emission(flame,1.);
}
