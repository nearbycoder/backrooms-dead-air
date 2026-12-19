const vec3 LUMA=vec3(.2126,.7152,.0722);
// Work in a slightly wider camera gamut through the toe and shoulder.
// Filter the light before tone mapping so a bulb can expose its neighbors.
vec3 develop(vec3 signal) {
    vec3 x=max(signal,vec3(0.));
    float luma=dot(x,LUMA);
    vec3 crossTalk=vec3(.044,.032,.043)+.087*smoothstep(.32,1.94,luma);
    x=mix(x,vec3(luma),crossTalk);
    vec3 curve=(x*(2.345*x+.055))/(x*(2.316*x+.584)+.163);
    curve*=vec3(1.,1.006,.995);
    float dark=1.-smoothstep(.0,.138,luma);
    curve+=dark*vec3(.00051,.00112,.00162);
    return clamp(curve,0.,1.);
}
vec3 encodeDisplay(vec3 c) {
    return mix(c*12.92,1.055*pow(max(c,vec3(0.)),vec3(1./2.4))-.055,
               step(vec3(.0031308),c));
}
vec3 lens(vec3 radiance,vec2 uv,float r2,float strength) {
    vec3 tight=texture(uBloom,uv).rgb;
    vec3 wide=texture(uVeil,uv).rgb;
    // A little more wide-angle scatter at long wavelengths.
    vec3 glow=tight*vec3(.102,.106,.104)+wide*vec3(.073,.066,.061);
    radiance+=glow;
    vec4 meter=texture(uAdapt,vec2(.5));
    radiance*=uEV*meter.r*(2.*meter.gba);
    float vignette=smoothstep(.027,.56,r2)*(.158+.316*strength+.37*uPressure);
    return radiance*(1.-vignette);
}
