// Transform into the opening's own right-handed frame. Solar rays arrive
// from negative Z. The floor receives the same sun at every view angle.
uniform vec4 uExitPlane;
uniform vec4 uExitRay;
uniform vec4 uExitPower;
uniform vec3 uExitSky;
uniform vec3 uExitBounce;
const vec2 aperture=vec2(1.946,2.32);
float exitVisible(vec2 uv,float dist){
    vec3 hit=textureLod(uSwing,clamp(uv,0.,1.),0.).rgb;
    float depth=dot(hit.rg,vec2(256.,1.))*(18./257.);
    return hit.b*smoothstep(dist-.055,dist-.007,depth);
}
void exitLight(inout vec3 light,inout vec3 spec,vec3 N,vec3 V,vec3 f,float rough){
    vec2 axis=uExitPlane.zw;
    vec2 across=vec2(axis.y,-axis.x);
    vec2 delta=vLocal.xz-uExitPlane.xy;
    vec3 p=vec3(dot(across,delta),vLocal.y-.021,dot(axis,delta));
    if(p.z<=.001||p.z>17.||p.y>5.8)return;
    vec3 local=mat3(uWorldRoom)*N;
    vec3 n=vec3(dot(across,local.xz),local.y,dot(axis,local.xz));
    if(abs(p.x)<3.58&&p.z<4.85){
        vec3 toward=vec3(0.,aperture.y*.5,0.)-p;
        float fade=1.-smoothstep(3.5,4.85,p.z);
        fade*=(1.-smoothstep(2.9,3.58,abs(p.x)))*(1.-smoothstep(3.36,5.8,p.y));
        float reach=1.-smoothstep(uExitRay.w+.018,uExitRay.w+.106,p.z);
#ifdef PHONE
        float unitArea=aperture.x*aperture.y/3.14159265;
        float form=sat(dot(n,normalize(toward)))*unitArea/(unitArea+dot(toward,toward));
#else
        vec3 tangent=normalize(cross(n,abs(n.x)<.9?vec3(1.,0.,0.):vec3(0.,1.,0.)));
        mat3 basis=transpose(mat3(tangent,cross(n,tangent),n));
        float form=panelIntegral(basis*toward,basis[0]*(.5*aperture.x),basis[1]*(.5*aperture.y));
        if(uTransfer>1.&&vMap.x>=0.&&p.z>.7){
            // The chart describes the original opening in the outer wall.
            // Attenuate the analytic form using its measured visibility.
            vec2 field=textureLod(uReach,vec2(vMap.x,vMap.y*2.),0.).rg*(255./252.);
            float support=mix(field.y*field.y,field.x*field.x,.22);
            float visible=sat((support*2.55+.0001)/max(form,.0001));
            reach=mix(reach,visible,(uTransfer-1.)*smoothstep(.7,1.44,p.z));
        }
#endif
        light+=(uExitSky+uExitBounce*uBounce)*(form*fade*reach);
    }
    vec3 sun=uExitRay.xyz;
    float cosine=dot(n,sun);
    if(sun.z>=-.001||cosine<=0.)return;
    float d=-p.z/sun.z;
    vec2 q=p.xy+sun.xy*d;
    vec2 uv=q/aperture+vec2(.5,0.);
    vec2 edge=aperture*(.5-abs(uv-.5));
    // The solar disk subtends about half a degree. Widen its footprint
    // with distance to the jamb and filter subpixel edges on the carpet.
    float radius=.008+.00465*d;
    float weight=smoothstep(-radius,radius,min(edge.x,edge.y))*(1.-smoothstep(14.,17.,d));
    if(weight<=0.)return;
    if(uExitPower.a>0.){
#ifdef PHONE
        weight*=exitVisible(uv,d);
#else
        vec2 r=(.005+.46*radius)/aperture;
        weight*=.25*(exitVisible(uv+r,d)+exitVisible(uv-r,d)+
                    exitVisible(uv+vec2(-r.x,r.y),d)+exitVisible(uv+vec2(r.x,-r.y),d));
#endif
    }else if(uExitPower.a<0.)weight*=1.-smoothstep(uExitRay.w,uExitRay.w+.08,p.z);
    vec3 power=uExitPower.rgb*weight;
    light+=power*cosine;
    vec2 plan=across*sun.x+axis*sun.z;
    vec3 direction=transpose(mat3(uWorldRoom))*vec3(plan.x,sun.y,plan.y);
    spec+=power*specular(N,V,direction,f,rough);
}
