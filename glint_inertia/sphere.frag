#version 300 es
precision highp float;
uniform float span;
flat in vec4 sphere;
flat in vec3 label,axis;
in vec2 uv;
out vec4 value;
void main(){
    float z;
    if(dot(axis,axis)==0.){
        float h=1.-dot(uv,uv);
        if(h<0.) discard;
        z=sphere.z+sqrt(h)*sphere.w;
    }else{
        // Orthographic ray / finite cylinder, including the flat end caps.
        vec2 q=uv*sphere.w;
        float len=length(axis.xy);
        if(len<.00001){
            if(length(uv)>1.)discard;
            z=sphere.z+max(0.,axis.z);
        }else{
            vec2 dir=axis.xy/len;
            float x=dot(q,dir),y=dot(q,vec2(-dir.y,dir.x));
            float h=sphere.w*sphere.w-y*y;
            if(h<0.)discard;
            float mid=x*axis.z/len,halfZ=sqrt(h)*length(axis)/len;
            float front=mid+halfZ;
            if(abs(axis.z)<.00001){
                if(x<0.||x>len)discard;
            }else{
                float s=-x*len/axis.z,t=s+dot(axis,axis)/axis.z;
                front=min(front,max(s,t));
                if(front<max(mid-halfZ,min(s,t)))discard;
            }
            z=sphere.z+front;
        }
    }
    gl_FragDepth=.5-.5*z/span;
    value=vec4(label,1.);
}
