#version 300 es
precision highp float;
uniform highp sampler2D depthTex,inkTex;
uniform vec2 size,lag;
uniform vec3 sheet,ink,coral;
uniform float bgAlpha;
uniform bool solidBackground;
out vec4 color;
float noiseAt(vec2 p){
 vec3 h=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
 h+=dot(h,h.yzx+33.33);
 return fract((h.x+h.y)*h.z);
}
const vec2 dirs[8]=vec2[](vec2(1,0),vec2(-1,0),vec2(0,1),vec2(0,-1),
 vec2(.707,.707),vec2(-.707,.707),vec2(.707,-.707),vec2(-.707,-.707));
float zAt(vec2 p){return texture(depthTex,p/size).r;}
void main(){
 vec2 p=gl_FragCoord.xy;
 float sc=min(size.x,size.y)/900.;
 float fibre=(noiseAt(p)-.5)+.57*(noiseAt(floor(p*.45))-.5);
 vec3 paper=solidBackground?sheet:sheet+fibre*.038;
 vec3 key=ink+fibre*.052;
 float z=zAt(p);
 bool bg=z>.94;
 vec3 c=bg?paper:texture(inkTex,p/size).rgb;
 float contour=0.,fold=0.;
 bool offset=zAt(p+(vec2(-3.3,4.7)-lag)*sc)<.94;
 if(bg&&offset)c=mix(c,coral,.42);
 for(int i=0;i<8;i++){
  float t=zAt(p+dirs[i]*max(1.,1.75*sc));
  float d=abs(z-t);
  if(bg!=(t>.94))contour+=1.;
  else fold=max(fold,smoothstep(.027,.092,d));
 }
 float line=max(.91*fold,min(1.,contour*.67));
 c=mix(c,key,line);
 if(bg&&bgAlpha==0.){
  float alpha=line+(offset?.42:0.)*(1.-line);
  c=mix(coral,key,line/max(alpha,.001));
  color=vec4(c,alpha);
 }else color=vec4(c,1.);
}
