// Height lives in normal.a. Travel down from the face along the viewing ray.
// The final intersection is inside the crossing interval, not on a step.
// The original footprint selects mip levels even at a self-occlusion.
vec2 reliefUV(vec2 uv, vec2 view, float nv, float aa, float dist){
    if(uLevel<2.||uPass>.5||dist>6.||aa>.022||vSurface.w<.23||
       textureSize(uNormal,0).x<512||vMap.x<0.)return uv;
    float layer=vSurface.x;
    float height=(layer==0.? .009 : layer==11.? .022 : layer==13.? .007 :
                  layer==1.? .0025 : layer==2.? .0036 : layer==3.? .004 :
                  layer==4.||layer==5.||layer==10.? .006 : .0018);
    float close=(1.-smoothstep(2.4,6.,dist))*(1.-smoothstep(.005,.022,aa));
    vec2 delta=view*(close*height/(vSurface.y*max(.29,nv)));
    float pixels=length(delta)*512.;
    if(pixels<.065)return uv;
    float lod=clamp(log2(aa*380./vSurface.y),0.,3.);
    int count=int(clamp(2.+pixels*1.12,2.,uLevel<3.?3.:uLevel<4.?5.:8.));
    float stepSize=1./float(count);
    float before=0.;
    for(int i=0;i<=8;i++){
        float t=float(i)*stepSize;
        vec2 q=uv-delta*t;
        float surface=(1.-textureLod(uNormal,vec3(q,layer),lod).a)*(255./160.);
        float after=surface-t;
        if(after<=.0||i==count){
            float f=clamp(-after/max(before-after,.0001),0.,1.);
            return uv-delta*max(0.,t-f*stepSize)*smoothstep(.065,.42,pixels);
        }
        before=after;
    }
    return uv;
}
