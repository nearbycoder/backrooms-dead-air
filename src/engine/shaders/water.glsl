precision highp sampler3D;
uniform sampler3D uRipples;
uniform bool uWetField;
vec3 readWater(vec2 uv, float frame){
    vec3 dimensions=vec3(textureSize(uRipples,0));
    vec3 t=textureLod(uRipples,vec3(uv,frame)+.5/dimensions,0.).rgb;
    return vec3((255.*t.rg-128.)/540.,9.21556*t.b*t.b);
}
vec3 surfaceField(vec2 p,float footprint){
    // Two different paths around a periodic field suppress both the grid
    // and a visible time loop in large pools.
    vec3 field=readWater(p/3.73,uTime*.1077);
    if(uLevel>0.){
        mat2 rotate=mat2(.83907,-.54402,.54402,.83907);
        vec3 second=readWater(rotate*p/5.71,uTime*.0711+.312);
        field.xy=field.xy*.784+transpose(rotate)*second.xy*.512;
        field.z=mix(field.z,second.z,.316);
    }
    float strength=1.-smoothstep(.017,.17,footprint);
    return mix(vec3(0.,0.,1.),field,strength);
}
float refractedLight(vec2 p,float footprint){
    if(uWetField)return surfaceField(p,footprint).z;
    float q=sin(9.74*wave(p*1.16)+1.21*sin(p.y*3.57));
    return .83+.34*q*q;
}
vec3 waterTint(vec3 bed,float distanceInWater){
    // Selective loss along the ray plus light scattered into the view.
    vec3 clarity=exp(-vec3(.529,.149,.094)*distanceInWater);
    return mix(vec3(.025,.116,.154),bed,clarity);
}
vec3 reservoir(vec3 ray,float depth,vec2 start){
    // The deep pool has real walls on four sides. Stop the ray at a wall
    // if it reaches one before the floor, including at shallow angles.
    vec2 bounds=mix(vec2(-8.5,-7.5),vec2(3.4,7.5),step(vec2(0.),ray.xz));
    vec2 walls=(bounds-start)/(ray.xz+vec2(.000001));
    float travel=depth/max(.12,-ray.y);
    if(uDepthPool>.0)travel=min(travel,max(.0,min(walls.x,walls.y)));
    return vec3(start+travel*ray.xz,travel);
}
