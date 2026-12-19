uniform float uProbeRange;

// Split-sum image lighting. The final normal-array slice holds a 64x64
// integral of the visible microfacets. The two 16-bit quantities are linear,
// so hardware interpolation can run before recovering the values.
vec3 finishResponse(vec3 f,float nv,float rough) {
    ivec3 size=textureSize(uNormal,0);
    vec2 cell=vec2(sqrt(nv),rough)*63.+.5;
    vec4 codes=textureLod(uNormal,vec3(cell/vec2(size.xy),float(size.z-1)),0.);
    vec2 dfg=(256.*codes.rb+codes.ga)/257.;
    vec3 single=f*dfg.r+(1.-f)*dfg.g;
    // Return internal reflections between microfacets. A perfect conductor
    // reflects the full energy of an all-white room at any roughness.
    return single*(1.+f*(1./max(.21,dfg.x)-1.));
}
float reachBox(vec3 direction){
    vec3 d=mat3(uWorldRoom)*direction;
    vec3 limit=mix(vec3(-uRadius,0.,-uRadius),vec3(uRadius,uHeight,uRadius),step(vec3(0),d));
    vec3 times=(limit-vLocal)/(d+vec3(.00001));
    return max(.1,min(times.x,min(times.y,times.z)));
}
vec3 readProbe(samplerCube capture,vec3 center,vec3 ray,float reach,float rough){
    vec3 offset=vP-center;
    vec3 dir=offset+ray*reach;
    float width=float(textureSize(capture,0).x);
    float lod=log2(max(1.,width*rough*rough*.732));
    if(uLevel>=3.&&rough<.563){
        // Intersect the reflected ray with a sphere at the captured depth.
        // A wall in front of the nominal room boundary shortens the ray.
        float depth=textureLod(capture,dir,clamp(lod-.85,.3,2.4)).a*uProbeRange;
        float along=dot(offset,ray);
        float closest=max(0.,dot(offset,offset)-along*along);
        float span=depth*depth-closest;
        float hit=sqrt(max(0.,span))-along;
        float weight=smoothstep(.0,.29,span)*smoothstep(.01,.51,hit);
        weight*=1.-smoothstep(.31,.563,rough);
        weight*=1.-smoothstep(.82,.971,depth/uProbeRange);
        dir=offset+ray*mix(reach,min(reach,max(.08,hit)),weight);
    }
    return glareRange*textureLod(capture,dir,lod).rgb;
}
vec3 fresnelEnv(vec3 N,vec3 V,vec3 f,float rough,float wet,float water,out vec4 ghost){
    ghost=vec4(0.);
    float nv=sat(dot(N,V));
    vec3 R=reflect(-V,N);
    vec3 env=uHaze*.024;
    if(uCubePower>.0&&uPass<.5){
        float reach=reachBox(R);
        vec3 nearby=readProbe(uCube,uProbe,R,reach,rough);
        if(uSecond>.0){
            vec3 other=readProbe(uCube2,uProbe2,R,reach,rough);
            float d=distance(vP,uProbe),e=distance(vP,uProbe2);
            nearby=mix(nearby,other,smoothstep(-5.,5.,d-e)*uSecond);
        }
        env=mix(env,nearby,uCubePower);
    }
    if(uMirrorPower>.0&&uPass<.5&&vN.y>.9&&abs(vP.y-uMirrorLine)<.36){
        vec4 p=uMirrorMatrix*vec4(vP,1.);
        vec2 coord=p.xy/p.w*.5+.5;
        vec2 warp=N.xz*(.017+.036*water)/max(.55,nv);
        float mask=sat(min(min(coord.x,1.-coord.x),min(coord.y,1.-coord.y))*19.);
        vec4 image=textureLod(uMirror,clamp(coord+warp,.005,.995),rough*3.7);
        image.rgb=readLight(image.rgb);
        // A reflection-only figure blots out the tiles behind it. Preserve
        // the moving surface normal, depth clipping and roughness of the water.
        if(uHaunting==1&&water>.5)ghost=vec4(image.rgb,uMirrorPower*mask*(1.-smoothstep(.024,.93,image.a)));
        env=mix(env,image.rgb,uMirrorPower*mask*max(wet,1.-smoothstep(.29,.64,rough)));
    }
    return env*finishResponse(f,nv,rough);
}
