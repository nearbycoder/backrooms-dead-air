// The same lead lines and pigments filter surfaces, shafts and dust.
vec3 skylight(vec2 q){
    float r=length(q);if(r>1.)return vec3(1);
    float a=atan(q.y,q.x),arc=.48+.26*cos(a*8.);
    if(abs(r-arc)<.018||abs(r-.83)<.015||abs(r-.15)<.02||abs(sin(8.*a))*r<.026)return vec3(.04,.03,.03);
    if(r<.15||r>.83)return vec3(1,.52,.064);
    if(r<arc)return vec3(.12,.46,1);
    return cos(a*8.)<0.?vec3(.08,.9,.61):vec3(1,.135,.22);
}
vec3 throughGlass(mat4 pane, vec3 world){
    if(pane[3].w<.5)return vec3(1.);
    vec3 at=(pane*vec4(world,1.)).xyz;
    return at.z>=0.?skylight(at.xy):vec3(1.);
}
