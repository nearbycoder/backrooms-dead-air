float hand(vec2 p,float angle,float radius,float width,float aa){
    vec2 axis=vec2(sin(angle),cos(angle));
    return smoothLine(length(p-axis*clamp(dot(p,axis),-.05,radius)),width,aa);
}
vec3 dial(vec2 uv){
    vec2 q=uv-.5;
    float radius=length(q), a=atan(q.x,q.y);
    float aa=clamp(fwidth(radius),.001,.024);
    if(radius>.497)discard;
    float seconds=floor(uTime*2.)+smoothstep(.73,.94,fract(uTime*2.));
    float minute=seconds*PI/30.;
    float hour=minute/12.-1.693;
    float etched=smoothLine(sin(6.*a)*radius,.026,aa*4.)*smoothstep(.341,.368,radius);
    etched=max(etched,smoothLine(sin(30.*a)*radius,.045,aa*15.)*smoothstep(.406,.423,radius));
    float hands=max(hand(q,hour,.237,.016,aa),hand(q,minute,.357,.011,aa));
    vec3 face=vTint*(1.-.43*smoothstep(.389,.486,radius));
    face=mix(face,vec3(.009),max(hands,etched));
    float red=max(hand(q,uTime*3.142,.43,.0037,aa),smoothLine(radius,.026,aa));
    return mix(face,vec3(.646,.014,.004),red);
}
