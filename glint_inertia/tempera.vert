#version 300 es
precision highp float;
layout(location=0) in vec3 pos;
layout(location=1) in vec3 normal;
layout(location=2) in vec2 data;
layout(location=3) in vec4 strip;
out vec4 uv4;
uniform vec4 view; // yaw and pitch sine/cosine
layout(location=4) in float slot;
flat out int element;
uniform vec2 zoom,shift;
out vec3 localPos,v,n;
out vec2 fields;
vec3 transform(vec3 p){
 float a=p.x*view.x+p.z*view.y,b=-p.x*view.y+p.z*view.x;
 return vec3(a,p.y*view.z-b*view.w,b*view.z+p.y*view.w);
}
void main(){
 element=int(slot);
 v=transform(pos);
 localPos=pos;
 n=transform(normal);
 fields=data;
 uv4=strip;
 gl_Position=vec4(zoom*v.xy+shift,-v.z*.70,1.);
}
