#version 300 es
precision highp float;
uniform float span;
flat in vec4 sphere;
flat in vec3 label;
in vec2 uv;
out vec4 value;
void main(){
    float h=1.-dot(uv,uv);
    if(h<0.) discard;
    gl_FragDepth=.5-.5*(sphere.z+sqrt(h)*sphere.w)/span;
    value=vec4(label,1.);
}
