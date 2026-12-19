uniform mat4 uBeamProject;
uniform vec4 uBeamSun;
uniform vec4 uBeamPower;
uniform sampler2D uBeamMask;
float beamMask(vec3 q){
    if(uBeamPower.w<=0.)return 1.;
    vec3 hit=textureLod(uBeamMask,q.xy,0.).rgb;
    float depth=dot(hit.rg,vec2(256.,1.))*(18./257.);
    return hit.b*smoothstep(q.z-.026,q.z+.026,depth);
}
