// Reconstruct in metres, including off-axis cameras on the far side of a
// doorway. Standard and oblique perspective differ only in the depth row.
vec3 receiver(vec2 uv,float depth){
    vec2 ray=(2.*uv-1.)*vec2(uInvP[0].x,uInvP[1].y)+uInvP[3].xy;
    return vec3(ray,-1.)*depth;
}
vec3 neighbor(vec2 uv,vec2 stepSize,vec3 center){
    vec3 a=receiver(uv+stepSize,zAt(uv+stepSize))-center;
    vec3 b=center-receiver(uv-stepSize,zAt(uv-stepSize));
    // Ignore the neighbor across a silhouette when estimating the plane.
    return abs(a.z)<abs(b.z)?a:b;
}
float obscurance(vec2 uv,float z,float rng){
    if(z>21.||z<.03||uAO<1)return 1.;
    // Filtering the color is fine, but all depth reads have to be centred
    // on the pixel whose position is being reconstructed.
    uv=(floor(uv/uPixel)+.5)*uPixel;
    vec3 point=receiver(uv,z);
    vec3 dx=neighbor(uv,vec2(uPixel.x,0.),point);
    vec3 dy=neighbor(uv,vec2(0.,uPixel.y),point);
    vec3 normal=cross(dx,dy);
    normal*=inversesqrt(max(1.e-25,dot(normal,normal)));
    vec2 radius=.293/(max(z,.63)*vec2(uInvP[0].x,uInvP[1].y));
    radius*=min(1.,.155/radius.y);
    float phase=(rng-.5)*1.112;
    vec2 heading=vec2(cos(phase),sin(phase));
    float sum=0.;
    float bias=.001+.00045*z;
    // The projected spiral includes several very short rays for contact
    // under chair legs. A receiver in the same plane contributes nothing.
    int count=max(5,uAO);
    for(int i=0;i<16;i++){
        if(i>=count)break;
        float s=(float(i)+.29+.413*rng)/float(count);
        vec2 q=uv+heading*radius*s*(.593+.407*s);
        heading=mat2(-.73736888,.67549029,-.67549029,-.73736888)*heading;
        vec2 p=(floor(q/uPixel)+.5)*uPixel;
        vec3 delta=receiver(p,zAt(p))-point;
        float d2=dot(delta,delta);
        float fall=max(0.,1.-d2*2.04);
        float cosTheta=(dot(delta,normal)-bias)*inversesqrt(.000019+d2);
        sum+=max(0.,cosTheta-.044)*fall*fall;
    }
    float gain=1.-smoothstep(12.,21.,z);
    return 1.-min(.53,sum*2.24/float(count))*gain;
}
