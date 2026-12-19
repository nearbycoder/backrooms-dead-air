// The first 4x4 reduction stores scene-referred highlight energy and
// log luminance. Keep the meter away from the display curve and grain.
in vec2 vUv;
out vec4 outColor;
uniform sampler2D source;
uniform int scale;
void main(){
    vec2 px=1./vec2(textureSize(source,0));
    vec4 sum=vec4(0.);
    for(int i=0;i<4;i++){
        vec2 p=vUv+vec2((i%2)*2-1,(i/2)*2-1)*px;
        vec4 t=texture(source,p);
        if(scale==1){
            t.rgb=readLight(t.rgb);
            float peak=max(t.x,max(t.y,t.z));
            float gate=clamp(peak-.35,0.,.68);
            float luminance=dot(t.rgb,vec3(.2126,.7152,.0722));
            float fraction=max(gate*gate/1.36,peak-.69)/max(.001,peak);
            sum.rgb+=t.rgb*fraction;
            sum.a+=(log2(.028+luminance)+6.)/12.;
        }else sum+=vec4(t.rgb*glareRange,t.a);
    }
    outColor=vec4(min(sum.rgb*.25,vec3(CAPTURE_LIMIT))/glareRange,sum.a*.25);
}
