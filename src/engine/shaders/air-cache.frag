// Average the six directional lobes at a probe to estimate incident
// radiance in the air. Decode before interpolation. For the two rooms at
// the staff door, add the light change of that particular door angle.
uniform sampler2D uBake;
uniform mat4 local;
uniform float height;
uniform float density;
uniform float bounce;
#include <hinge>
out vec4 color;
vec3 energy(ivec2 xz, int y){
    int start=textureSize(uBake,0).y-16;
    ivec2 pixel=xz+ivec2(y*16,start);
    vec3 e=vec3(0.);
    for(int i=0;i<6;i++){
        vec3 a=texelFetch(uBake,pixel+ivec2(i*96,0),0).rgb;
        vec3 b=texelFetch(uBake,pixel+ivec2(i*96+576,0),0).rgb;
        e+=a*a+b*b*bounce;
    }
    e*=4./6.;
    if(uDoorFrame>=0.){
        int k=xz.x+16*(xz.y+16*y);
        vec2 p=vec2(k%512,k/512)+.5;
        vec3 a=texelFetch(uBake,ivec2(p),0).rgb;
        vec3 b=texelFetch(uBake,ivec2(p)+ivec2(512,0),0).rgb;
        e+=4.*(hingeLight(a,p)-a*a+bounce*(hingeLight(b,p+vec2(0,start))-b*b));
    }
    return max(vec3(0),e);
}
void main(){
    // In each slice the nine rooms share their edge texels, so filtering
    // continues through a doorway even if the next room is rotated.
    vec2 w=mod(gl_FragCoord.xy,16.)-8.;
    vec2 p=(mat3(local)*vec3(w.x,0,w.y)).xz;
    ivec2 u=ivec2(clamp(8.+p,vec2(.5),vec2(15.5)));
    float h=floor(gl_FragCoord.y/48.);
    float y=clamp(5.*(h-.18)/(min(9.,height)-.36),0.,5.);
    int j=min(4,int(y));
    vec3 light=mix(energy(u,j),energy(u,j+1),y-float(j));
    float fade=1.-smoothstep(height-.12,height+.84,h);
    color=vec4(sqrt(light*.5),density*fade);
}
