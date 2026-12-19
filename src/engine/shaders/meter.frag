out vec4 outColor;
uniform sampler2D source;
uniform sampler2D meter;
uniform sampler2D previous;
uniform float delta;
uniform float hold;
uniform float base;
void main(){
    float sum=0.,weight=0.;
    vec3 balance=vec3(0.);
    for(int i=0;i<128;i++){
        vec2 uv=(vec2(i%16,i/16)+.5)/vec2(16.,8.);
        // A broad, center-weighted reading, after filtering the logarithm.
        // A single ceiling tube passing one tap can't pump the exposure.
        float k=1.-1.23*dot(uv-.5,uv-.5);
        float l=texture(meter,uv).a;
        sum+=k*l;
        weight+=k;
        vec3 sampleRGB=readLight(texture(source,uv).rgb);
        float gray=dot(sampleRGB,vec3(.33333));
        balance+=k*(sampleRGB+.04)/(gray+.04);
    }
    float lum=exp2(12.*sum/weight-6.);
    float value=base*clamp(.157/max(lum,.001),.36,2.28);
    // The camera never completely neutralizes the local color of the air.
    vec3 correction=clamp(vec3(1.)-.158*(balance/weight-1.),.81,1.23);
    vec4 last=readMeter(previous);
    float dt=clamp(delta,0.,1.);
    float t=1.-exp(-dt*(value<last.r?5.:1.45));
    vec4 target=vec4(value,correction);
    vec4 rate=vec4(t,vec3(1.-exp(-dt*.89)))*(1.-hold);
    vec4 measured=last.r<.001?target:mix(last,target,rate);
    vec4 digits=255.*clamp(measured/meterRange,0.,1.);
    outColor=gl_FragCoord.x<1.?floor(digits)/255.:fract(digits);
}
