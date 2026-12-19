uniform bool uFilter;
float response(vec3 c){
    float v=dot(c,vec3(.21,.72,.07));
    return v/(v+.171);
}
// Mix in a bounded space and return to linear light before applying
// the lens and exposure. A narrow fluorescent tube can otherwise bleach
// several pixels beside it. The weights are functions of this frame alone.
vec3 mapDown(vec3 c){
    return c/(dot(c,vec3(.21,.72,.07))+.12);
}
vec3 restore(vec3 c){
    return c*.12/max(.000001,1.-dot(c,vec3(.21,.72,.07)));
}
vec3 edgeFilter(vec2 uv,vec3 center){
    if(!uFilter||uAO<1)return center;
    vec2 h=vec2(uPixel.x*.912,0.),v=vec2(0.,uPixel.y*.912);
    vec3 left=readLight(texture(uScene,uv-h).rgb),right=readLight(texture(uScene,uv+h).rgb);
    vec3 top=readLight(texture(uScene,uv+v).rgb),bottom=readLight(texture(uScene,uv-v).rgb);
    float a=response(left),b=response(right),c=response(top),d=response(bottom);
    float mid=response(center);
    float peak=max(max(a,b),max(c,d)),floorLight=min(min(a,b),min(c,d));
    float range=max(peak,mid)-min(floorLight,mid);
    if(range<max(.047,.148*peak))return center;
    vec2 tangent=vec2(c-d,a-b);
    float strength=max(abs(tangent.x),abs(tangent.y));
    tangent*=uPixel*(.842/max(.044,strength));
    float contrast=abs(.25*(a+b+c+d)-mid)/range;
    float directional=smoothstep(.069,.157,strength);
    vec3 x=readLight(textureLod(uScene,uv-tangent,0.).rgb);
    vec3 y=readLight(textureLod(uScene,uv+tangent,0.).rgb);
    vec3 along=(mapDown(x)+mapDown(y))*.5;
    vec3 soft=.25*(mapDown(left)+mapDown(right)+mapDown(top)+mapDown(bottom));
    vec3 color=mix(mapDown(center),along,.48*directional);
    color=mix(color,soft,.63*smoothstep(.094,.583,contrast));
    return min(restore(color),center*1.7+.091);
}
