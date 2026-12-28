#version 300 es
precision highp float;
precision highp int;
uniform highp sampler2D atoms;
uniform mat3 view;
uniform vec2 windowSize,shift;
uniform float span,scale,radius;
flat out vec4 sphere;
flat out vec3 label;
out vec2 uv;
void main(){
    int id=gl_InstanceID+1;
    vec4 a=texelFetch(atoms,ivec2((id%256)*4,id/256),0);
    sphere=vec4(view*a.xyz,a.w*radius);
    label=vec3(id&255,(id>>8)&255,id>>16)/255.;
    uv=vec2((gl_VertexID&1)*2-1,(gl_VertexID>>1)*2-1);
    vec2 p=shift+scale*(sphere.xy+uv*sphere.w);
    gl_Position=vec4(p*2./windowSize,-sphere.z/span,1.);
}
