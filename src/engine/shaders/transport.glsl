// Four slabs per row. Unfiltered visibility bits cannot share a filtered
// lookup with the irradiance. Gloss and moving shadows share that mask.
vec3 surfaceLight(vec2 uv,vec3 geometric,vec3 shaded,out float sunlit,out float cavity,out vec3 lampEnergy){
    vec2 size=vec2(textureSize(uBake,0));
    bool directional=size.x>=1280.;
    float height=directional?size.y-16.:size.y*.5;
    vec2 px=uv*vec2(512.,height*2.);
    vec2 a=px/size;
    vec2 b=directional?a+vec2(512./size.x,0.):uv+vec2(0.,.5);
    vec4 one=textureLod(uBake,a,0.);
    vec4 two=textureLod(uBake,b,0.);
    vec3 direct=one.rgb*one.rgb;
    vec3 indirect=two.rgb*two.rgb;
    sunlit=sat((one.a-.498)*2.);
    if(uDoorFrame>=0.){
        direct=hingeLight(one.rgb,px);
        indirect=hingeLight(two.rgb,px+vec2(0.,height));
    }
    if(directional){
        cavity=sat((1.-two.a)*(255./126.));
        vec2 detail=px;
        if(size.x==1280.){
            detail=min(detail*.5,vec2(255.5,floor(height*.5)-.5));
        }
        vec4 flow=(textureLod(uBake,(detail+vec2(1024.,0.))/size,0.)*255.-128.)*(1./16.);
        vec3 t=normalize(cross(abs(geometric.y)>.8?vec3(0,0,-1):vec3(0,1,0),geometric));
        vec3 s=mat3(uWorldRoom)*shaded;
        vec2 gradient=vec2(dot(s,t),dot(s,cross(geometric,t)));
        float cosine=max(.62,abs(dot(s,geometric)));
        direct*=clamp(cosine+dot(gradient,flow.rg),.04,2.35);
        indirect*=clamp(mix(1.,cosine,.36)+dot(gradient,flow.ba),.31,1.86);
    }else cavity=0.;
    lampEnergy=4.*direct;
    return 4.*(direct+indirect*uBounce);
}
