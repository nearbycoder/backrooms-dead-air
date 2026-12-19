// Each quadrant records the light's view downwards. Values are (coverage,
// sum of depth, sum of depth squared), stored directly or packed into RGBA8.
uniform int uAreaCount;
uniform sampler2D uAreaMap;
uniform vec4 uAreaLight[4];
uniform vec4 uAreaShape[4];
uniform vec3 uAreaFlux[4];

vec3 momentsAt(vec2 point, float lod, float extent) {
    vec4 s=textureLod(uAreaMap,point,lod);
#ifdef BYTE_LIGHT
    // E[d^2] = E[d] - E[d(1-d)]. Decode the coverage-weighted
    // values before dividing by the fraction of opaque samples.
    float d=s.y+s.w/255.;
    return vec3(s.x,d*extent,(d-.25*s.z)*extent*extent);
#else
    return s.xyz;
#endif
}
float castCoverage(vec2 point, float lod, float receiver, float extent) {
    vec3 s=momentsAt(point,lod,extent);
    if(s.x<.0006)return 0.;
    vec2 m=s.yz/s.x;
    float delta=max(0.,receiver-m.x);
    // Half precision can introduce a little positive variance on flat
    // faces. Subtract its error bound before the visibility estimate.
    float variance=max(.000026,m.y-m.x*m.x-.00082*m.x*m.x);
    return s.x*delta*delta/(variance+delta*delta);
}
float fixtureCoverage(vec3 offset, vec3 n, vec4 shape, float extent) {
    float depth=offset.y;
    if(depth<=.112)return 0.;
    vec2 uv=-offset.xz*vec2(.25,-.25)/depth;
    float edge=max(abs(uv.x),abs(uv.y));
    if(edge>=.493)return 0.;
    float res=float(textureSize(uAreaMap,0).x)*.5;
    vec2 atlas=vec2(mod(shape.z,2.),floor(shape.z*.5));
    vec2 p=(uv+.5+atlas)*.5;
    float room=max(1.,(.5-edge)*res);
    // An emitter's physical extent bounds the first blocker search.
    float initial=min(room*.58,clamp(.174*max(shape.x,shape.y)*res/depth,1.,res*.061));
    vec3 sample0=momentsAt(p,max(0.,log2(initial)),extent);
    if(sample0.x<.00017)return 0.;
    vec2 m=sample0.yz/sample0.x;
    float spread=sqrt(max(0.,m.y-m.x*m.x-.0009*m.x*m.x));
    float blocker=clamp(m.x-.361*spread,.171,depth);
    // A ray through either end of the light has the same UV at contact.
    // Farther from the blocker the two rays project farther apart, even
    // when the viewer and the receiver have not moved.
    vec2 radius=clamp(.25*shape.xy*(1./blocker-1./depth)*res,vec2(.49),vec2(min(room*.446,res*.071)));
    float slope=1.-abs(n.y);
    float bias=.009+depth*(.0017+2.33*slope/res);
    float receiver=depth-bias;
    float level=max(.0,log2(max(.91,1.12*min(radius.x,radius.y))));
    float center=castCoverage(p,level,receiver,extent);
    if(uLevel>2.5&&max(radius.x,radius.y)>.851){
        vec2 offset0=radius*(.294/res);
        vec2 offset1=offset0*vec2(1.,-1.);
        float sum=castCoverage(p+offset0,level,receiver,extent)+castCoverage(p-offset0,level,receiver,extent);
        sum+=castCoverage(p+offset1,level,receiver,extent)+castCoverage(p-offset1,level,receiver,extent);
        center=(sum+center*1.67)/5.67;
    }
    return center*shape.w*(1.-smoothstep(.38,.493,edge));
}

// Remove only this light's direct contribution, bounded by what the
// offline solver actually saw here. A skylight or an indirect bounce is
// never darkened by a shadow from a different luminaire.
vec3 shadowEnergy(vec3 normal,vec3 geometric,vec3 direct,uvec4 masks,vec4 weights,out vec4 occluded){
    occluded=vec4(0.);
    vec3 loss=vec3(0.);
    vec3 n=mat3(uWorldRoom)*normal;
    for(int i=0;i<4;i++){
        if(i>=uAreaCount)break;
        vec4 lamp=uAreaLight[i];
        vec3 offset=lamp.xyz-vLocal;
        float d2=dot(offset,offset),angle=dot(n,offset);
        if(angle<=.0||d2>136.||offset.y<=.112||max(abs(offset.x),abs(offset.z))>1.972*offset.y)continue;
        uint bit=1u<<uint(lamp.w);
        float vis=dot(vec4(notEqual(masks&uvec4(bit),uvec4(0))),weights);
        if(vis<.003)continue;
        vec4 shape=uAreaShape[i];
        float block=fixtureCoverage(offset,geometric,shape,lamp.y+.89);
        occluded[i]=block;
        float area=4.*shape.x*shape.y;
        float power=vis*block*offset.y*angle/(d2*(PI*d2+.18*area));
        loss+=uAreaFlux[i]*(power*(1.-smoothstep(93.,136.,d2)));
    }
    return min(direct*.927,loss*.866);
}
