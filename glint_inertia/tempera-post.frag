#version 300 es
precision highp float;
uniform highp sampler2D depthTex,inkTex;
uniform vec2 size,lag;
uniform vec3 sheet,ink,coral;
uniform float bgAlpha;
uniform bool solidBackground,smallMolecule;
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
 vec4 paint=texture(inkTex,p/size);
 vec3 c=bg?paper:paint.rgb;
 float contour=0.,fold=0.,joint=0.;
 vec3 underInk=coral;
 float opacity=0.;
 if(bg){
  if(smallMolecule){
   vec4 under=texture(inkTex,(p+(vec2(-3.3,4.)-lag*4.8)*sc)/size);
   if(under.a>.0001){
    underInk=mix(vec3(.94,.48,.21),vec3(.13,.45,.43),smoothstep(.0,.13,under.g-under.r));
    opacity=clamp(.39+.19*fibre+.08*length(lag),.12,.62);
   }
  }else if(zAt(p+(vec2(-3.3,4.7)-lag)*sc)<.94)opacity=.42;
  c=mix(c,underInk,opacity);
 }
 for(int i=0;i<8;i++){
  float t=zAt(p+dirs[i]*max(1.,(smallMolecule?1.28:1.75)*sc));
  float d=abs(z-t);
  if(smallMolecule&&!bg&&t<=.94){
   float other=texture(inkTex,(p+dirs[i]*max(1.,1.02*sc))/size).a;
   if(abs(paint.a-other)>.002)joint+=1.;
  }
  if(bg!=(t>.94))contour+=1.;
  else fold=max(fold,smoothstep(.027,.092,d));
 }
 float line=max(.91*fold,min(1.,contour*.67));
 if(smallMolecule){
  line=max(line,min(1.,joint*.44)*.94);
  float lost=1.-step(.94,zAt(p+vec2(-2.2,2.4)*sc));
  line*=clamp(.63+.31*lost+.18*fibre+.14*joint,0.,1.);
  key=mix(ink,vec3(.095,.157,.177),.7);
 }
 c=mix(c,key,line);
 if(bg&&bgAlpha==0.){
  float alpha=line+opacity*(1.-line);
  c=mix(underInk,key,line/max(alpha,.001));
  color=vec4(c,alpha);
 }else color=vec4(c,1.);
}
