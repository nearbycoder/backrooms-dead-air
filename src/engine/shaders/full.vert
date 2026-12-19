out vec2 vUv;
#ifdef EXPOSURE
uniform sampler2D uAdapt;
flat out vec4 vMeter;
#endif
void main(){
    vUv=uv;
#ifdef EXPOSURE
    vMeter=readMeter(uAdapt);
#endif
    gl_Position=vec4(position.xy,0.,1.);
}
