// A pair of low-pressure tubes recessed behind a prismatic acrylic panel.
// The diffuser is fixed to the luminaire. Its two blurred pools of light
// shift a little with the eye, as seen through the triangular flutes.
vec3 fluorescent(vec3 view, float incidence){
    vec2 size=vec2(1.16,.56);
    vec2 uv=vUv;
    vec2 footprint=max(fwidth(uv),vec2(1.e-5));
    vec2 edge=min(uv,1.-uv)*size;
    float rim=min(edge.x,edge.y);
    float filterWidth=max(footprint.x*size.x,footprint.y*size.y);
    float AA=min(.024,filterWidth*.62+.0003);
    vec2 localEye=(mat3(uWorldRoom)*view).xz;
    // The derivatives carry the actual U/V basis of rotated fixtures.
    vec2 a=dFdx(uv),b=dFdy(uv);
    float determinant=a.x*b.y-a.y*b.x;
    if(abs(determinant)>1.e-12){
        vec3 dx=dFdx(vP),dy=dFdy(vP);
        vec3 u=normalize((dx*b.y-dy*a.y)*sign(determinant));
        vec3 v=normalize((dy*a.x-dx*b.x)*sign(determinant));
        localEye=vec2(dot(view,u),dot(view,v));
    }
    vec2 z=uv*vec2(154.,74.);
    vec2 prism=abs(fract(z)-.5)*2.;
    float structure=1.-smoothstep(.36,1.26,filterWidth*132.);
    float rib=(max(prism.x,prism.y)-.667)*structure;
    float y=uv.y-localEye.y*(.043+.047*(1.-incidence))+.013*rib;
    float tube=min(abs(y-.265),abs(y-.735));
    float phosphor=exp(-tube*tube*174.);
    float halo=exp(-tube*tube*32.);
    float ends=smoothstep(.009-AA,.081+AA,edge.x);
    float line=1.-smoothstep(.022-AA,.046+AA,tube);
    float electrode=exp(-abs(edge.x-.047)*58.)*line;
    float diffuse=.032+.071*halo+.114*phosphor+.393*line;
    float age=noise(uv*vec2(6.7,2.11)+uSeed);
    float blackening=1.-.74*exp(-rim*26.);
    float socket=1.-.78*electrode;
    float gain=diffuse*(.19+.81*ends)*socket*blackening*(1.+.45*rib);
    gain*=.93+.14*age;
    float cover=smoothstep(.003-AA,.009+AA,rim);
    vec3 tint=mix(vTint,vec3(1.),.79*phosphor);
    return mix(vec3(.004,.0045,.0042),tint*gain,cover);
}
