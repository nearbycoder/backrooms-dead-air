// Integrate a hemisphere independent of the viewer. Its inverse projection
// packs the zenith at the center and the entire horizon along the borders.
precision highp sampler3D;
uniform sampler3D bank;
uniform vec2 offset;
uniform float budget;
in vec2 vUv;
out vec4 result;
void main(){
    vec2 xy=vUv*2.-1.;
    vec2 dir=vec2(xy.x+xy.y,xy.x-xy.y)*.5;
    vec3 rd=normalize(vec3(dir.x,max(0.,1.-abs(dir.x)-abs(dir.y)),dir.y));
    // Allow for curvature as the distance to the layer's base increases.
    float slope=sqrt(rd.y*rd.y+.009);
    float path=2./(slope+rd.y);
    vec2 origin=rd.xz*(.206*path)+offset;
    vec2 delta=rd.xz*(.133/slope);
    float lengthPx=length(delta)*float(textureSize(bank,0).x);
    float count=ceil(mix(13.,32.,budget)+mix(16.,55.,budget)*smoothstep(.15,1.04,length(delta)));
    float lod=clamp(log2(max(1.,lengthPx/count))-.442,0.,2.5);
    float stride=8.3/(count*slope);
    float through=1.;
    vec3 sum=vec3(0.);
    float start=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    for(int i=0;i<88;i++){
        if(float(i)>=count||through<.003)break;
        float y=(float(i)+start)/count;
        vec2 uv=origin+delta*y;
        vec3 cell=textureLod(bank,vec3(uv,y),lod).rgb;
        float density=cell.r;
        if(density<.0045)continue;
        if(budget>.24&&density<.82){
            // Fine breakup advects at a slightly different speed.
            float fine=textureLod(bank,vec3(uv*4.21-offset*.335,.29+.41*y),lod+.29).r;
            density*=clamp(.865+.83*fine,.865,1.43);
        }
        float absorb=1.-exp(-density*stride);
        // Diffuse, sunlit and mean-height components can be re-lit from
        // the moving eye. Preserve the unscattered ray in alpha.
        sum+=vec3(.31+.51*cell.b+.09*y,cell.g,y)*(through*absorb);
        through*=1.-absorb;
    }
    result=vec4(sum,through);
}
