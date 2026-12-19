uint lightBits(ivec2 p) {
    uvec4 m=uvec4(texelFetch(uBake,p,0)*255.+.5);
    return m.x|(m.y<<8u)|(m.z<<16u)|(m.w<<24u);
}
// Interpolate the four visibility decisions rather than the packed bytes.
// On a moving model use the mask inside the nearest directional probe.
uvec4 fixtureVisibility(vec3 n,out vec4 weights){
    ivec2 size=textureSize(uBake,0);
    weights=vec4(1.,0.,0.,0.);
    if(size.x<1280)return uvec4(0xffffffffu);
    int height=size.y-16;
    if(vMap.x<0.){
        float scale=12./uRadius;
        vec3 point=(vLocal+n*.29)*scale;
        ivec2 cell=ivec2(clamp(floor((point.xz+12.)/1.5),vec2(0),vec2(15)));
        int y=int(clamp(round(5.*(point.y-.18)/(min(uHeight*scale,9.)-.36)),0.,5.));
        return uvec4(lightBits(ivec2(1152+16*y+cell.x,height+cell.y)));
    }
    vec2 pixel=vMap*vec2(512.,2.*float(height));
    if(size.x==1280){
        ivec2 cell=min(ivec2(pixel*.5),ivec2(255,height/2-1));
        return uvec4(lightBits(ivec2(1024,height/2)+cell));
    }
    pixel.x+=1536.;
    if(uLevel<2.)return uvec4(lightBits(ivec2(pixel)));
    ivec2 p=ivec2(pixel-.5);
    vec2 f=fract(pixel-.5);
    weights=vec4(1.-f.x,f.x,1.-f.x,f.x)*vec4(1.-f.y,1.-f.y,f.y,f.y);
    return uvec4(lightBits(p),lightBits(p+ivec2(1,0)),lightBits(p+ivec2(0,1)),lightBits(p+ivec2(1,1)));
}
