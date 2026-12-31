#version 300 es
precision highp float;
precision highp int;
uniform highp sampler2D atoms;
uniform mat3 view;
uniform vec2 windowSize,shift;
uniform float span,scale,radius;
uniform int atomCount;
flat out vec4 sphere;
flat out vec3 label,axis;
out vec2 uv;
void main(){
    int id=gl_InstanceID+1;
    ivec2 at=ivec2((id%256)*4,id/256);
    vec4 a=texelFetch(atoms,at,0);
    sphere=vec4(view*a.xyz,a.w*radius);
    label=vec3(id&255,(id>>8)&255,id>>16)/255.;
    uv=vec2((gl_VertexID&1)*2-1,(gl_VertexID>>1)*2-1);
    axis=vec3(0);
    if(id>atomCount){
        sphere.w=a.w;
        axis=view*(texelFetch(atoms,at+ivec2(1,0),0).xyz-a.xyz);
        // Enclose the projection of both ends of a cylinder.
        uv=(axis.xy*.5+uv*(abs(axis.xy)*.5+a.w))/a.w;
    }
    vec2 p=shift+scale*(sphere.xy+uv*sphere.w);
    gl_Position=vec4(p*2./windowSize,-sphere.z/span,1.);
}
