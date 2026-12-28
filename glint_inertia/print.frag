#version 300 es
precision highp float;
precision highp int;
uniform highp sampler2D atoms,ids,depthMap;
uniform mat3 view;
uniform vec2 windowSize,shift;
uniform float span,scale,radius,angle,bgAlpha;
uniform vec4 gridLag,inkLag,fineLag,etchLag;
uniform vec3 sand,coral,teal,paper,ink,gold;
uniform float contrast,relief,squares,size,ghost,line,pixel,strength,strain,flow;
out vec4 outColor;
const float tau=6.28318530718;
const vec3 cream=vec3(1.,.945,.812);
const vec2 dirs[8]=vec2[](vec2(1,0),vec2(-1,0),vec2(0,1),vec2(0,-1),
 vec2(.707,.707),vec2(-.707,.707),vec2(.707,-.707),vec2(-.707,-.707));
float S(float a,float b,float x){float q=clamp((x-a)/(b-a),0.,1.);return q*q*(3.-2.*q);}
float sat(float f){return clamp(f,0.,1.);}
vec4 atom(int id,int k){return texelFetch(atoms,ivec2(4*(id%256)+k,id/256),0);}
int at(vec2 p){
  if(any(lessThan(p,vec2(0)))||any(greaterThanEqual(p,windowSize)))return -1;
  ivec3 a=ivec3(texelFetch(ids,ivec2(p),0).rgb*255.+.5);
  return a.x+(a.y<<8)+(a.z<<16);
}
float zAt(vec2 p){
  ivec2 q=ivec2(clamp(p,vec2(0),windowSize-1.));
  return (1.-2.*texelFetch(depthMap,q,0).x)*span;
}
vec3 pigment(int k){return k==0?sand:k==1?coral:teal;}
vec3 tone(vec3 c,float l){
  vec3 dark=c*vec3(.52,.46,.44);
  vec3 light=mix(c,cream,.61)+vec3(.05,.024,0.);
  return mix(mix(dark,c,sat(l*2.)),light,sat(2.*l-1.));
}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
vec2 inertia(vec4 v,vec3 p){
  // Tangential angular acceleration plus acceleration of the screen translation.
  vec2 orbit=vec2(p.z,-p.z)/sqrt(p.z*p.z+vec2(81.));
  return clamp(orbit*v.xy+v.zw,-1.,1.);
}
float box(vec2 p,float r,float w,float aa){
  vec2 d=abs(p);
  return S(w+aa,w-aa,abs(max(d.x,d.y)-r));
}
float cells(vec2 p,float d){
  const float b[16]=float[](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);
  ivec2 i=ivec2(floor(p/d))&3;
  return (b[i.x+4*i.y]-7.5)/16.;
}
void main(){
  vec2 px=gl_FragCoord.xy;
  int id=at(px);
  float unit=min(windowSize.x,windowSize.y)/448.;
  float thick=line*max(.77*unit,.120*scale);
  if(id<=0){
    float cover=0.;
    if(line>0.){
      for(int k=0;k<8;k++){
        if(at(px+dirs[k]*max(.81,thick))>0)cover=1.;
      }
    }
    outColor=vec4(mix(paper,ink,cover),mix(bgAlpha,1.,cover));
    return;
  }
  vec4 a=atom(id,0), info=atom(id,1), custom=atom(id,2), rnd=atom(id,3);
  vec3 center=view*a.xyz;
  float r=a.w*radius, z=zAt(px), R=r*scale;
  vec2 uv=(px-windowSize*.5-shift-center.xy*scale)/R;
  vec3 n=normalize(vec3(uv,(z-center.z)/r));
  vec3 world=transpose(view)*n;
  int col=int(info.x);
  float seed=info.w;
  vec3 base=custom.r<0.?pigment(col):custom.rgb;
  float dep=S(-.13,.77,z/span);
  float occlusion=0.,edge=0.,glaze=0.,reliefShadow=0.,lip=0.;
  float wobble=.97+.14*sin(.91*a.x+uv.y*2.+n.x)+.1*cos(1.14*a.y+n.z*3.2);
  // Depth discontinuities and changes of pigment receive the strongest ink.
  // Shallow contacts between atoms in the same residue remain almost welded.
  for(int k=0;k<8;k++){
    vec2 d=dirs[k];
    vec2 farPt=px+d*max(1.,R*.61);
    float hz=zAt(farPt)-z;
    float nearZ=zAt(px+d*max(1.,R*.26))-z;
    occlusion+=.125*max(S(.19,1.9,hz),S(.13,1.06,nearZ));
    reliefShadow=max(reliefShadow,S(.25,1.4,nearZ)*sat(dot(d,vec2(-.65,.76))));
    float stepSize=max(1.,1.32*thick*wobble);
    vec2 q=px+d*stepSize;
    int j=at(q);
    if(j==id||j<0)continue;
    float gap=z-zAt(q);
    float jump=S(.23,1.91,abs(gap));
    bool junction=j==0||custom.w!=atom(j,2).w;
    bool res=info.y!=atom(j,1).y;
    float width=j==0?1.26:junction?(.57+.41*jump):res?(.22+.39*jump):(.10+.19*jump);
    float opacity=junction?.83+.17*jump:res?.23+.49*jump:.10+.27*jump;
    float reach=width*thick*wobble;
    float hit=at(px+d*max(.72,reach))==id?0.:1.;
    if(stepSize>1.5 && hit==0. && at(px+d*max(1.,reach+.65))!=id)hit=.40;
    float pen=opacity*hit*S(0.,.78,reach);
    edge=max(edge,pen);
    if(j!=0)glaze=max(glaze,(.56-.30*hit)*jump*sat(dot(d,vec2(.65,-.76))));
    // A warm lip on the illuminated side of a thick printed edge.
    if(pen>.0 && reach>1.3 && at(px+d*max(.6,reach*.68))==id){
      lip=max(lip,pen*sat(dot(d,vec2(.65,-.76))));
    }
  }
  vec2 lag=inertia(gridLag,center+n*r), dir=lag/max(length(lag),.00001);
  float pitch=max(1.,pixel*unit);
  float pos=dot(uv*R,dir);
  float amount=.498-.785*strain*S(0.,2.86*pitch+.22*R,abs(pos));
  vec2 offset=lag*amount*pitch;
  vec2 cell=(floor((px-offset)/pitch)+.5)*pitch+offset;
  // Never reuse another atom's pigment or sample the background.
  float pixWeight=strength*(1.-edge)*S(.8,2.1,pitch);
  if(at(cell)!=id)cell=mix(px,cell,.46);
  if(at(cell)!=id)cell=px;
  vec2 nuv=uv+(cell-px)/R;
  vec3 coarse=normalize(vec3(nuv,sqrt(max(.0,1.-dot(nuv,nuv)))));
  vec3 skin=normalize(mix(n,coarse,pixWeight*.85));
  float lambert=dot(skin,vec3(-.40,.51,.67));
  float lum=.395+.296*dep+info.z+.301*lambert-.308*occlusion-.065*reliefShadow+
    .07*S(.67,.97,dot(skin,vec3(-.53,.61,.59)))+.031*sin(dot(a.xyz,vec3(.13,.36,.45))+2.*angle);
  lum=sat(.5+(lum-.5)*contrast);
  vec3 color=tone(base,lum);
  vec2 dye=uv-inertia(inkLag,center+n*r)*.245;
  vec2 trace=uv-inertia(fineLag,center+n*r)*.298;
  float phase1=dot(a.xyz,vec3(.27,-.21,.118)), phase2=.39*a.z+.21*a.y;
  float theta=phase1+angle*3.+.46*sin(phase2+angle*4.)+.43*(seed-.5);
  float b=phase2-2.*angle+.82*sin(phase1+4.*angle);
  vec2 slope=vec2(cos(theta)*.37+.24*sin(b),sin(theta)*.31+.166*cos(b));
  float level=.66+.24*sin(b+.37*phase1)+.15*cos(2.*theta);
  float arc=sqrt(max(.0,1.-dot(trace,trace)))-level+dot(trace,slope)+.16*sin(3.*b)*trace.x*trace.y;
  float curl=sin(5.*dot(world,vec3(.4,.72,.28))+phase2);
  float boundary=dot(dye,vec2(cos(theta),sin(theta)))+.097*curl-.50-.20*rnd.z;
  float dyeEdge=S(-.074,.074,boundary)*flow*(.14+.72*S(.35,.9,rnd.y));
  vec3 secondary=custom.r<0.?pigment((col+(rnd.w>.5?1:2))%3):mix(base,cream,.45);
  color=mix(color,tone(secondary,lum),dyeEdge);
  color=mix(color,tone(base,lum+.125),ghost*.24*S(-.08,.03,arc));
  color*=1.-relief*(.084*reliefShadow+.046*ghost*S(.12,.0,abs(arc+.12)));
  float band=S(.026+.88/R,.011-.55/R,abs(arc))*(.12+.60*rnd.w)*S(.18,.84,rnd.x);
  float sub=S(.021+.72/R,.01-.51/R,abs(boundary+.19))*.53;
  float glimmer=S(.015+.94/R,.012-.52/R,abs(boundary));
  vec3 tracer=col==0?mix(ink,base,.38):cream;
  color=mix(color,tracer,sat(ghost*(.61*band+.28*sub+.39*glimmer)));
  color=mix(color,cream,sat(glaze*line*.64));
  float l=dot(color,vec3(.279,.606,.115)), stepL=.068;
  float quant=l/stepL+cells(px-offset,pitch*.5)*.49;
  color+=vec3((stepL*(floor(quant)+S(.32,.68,fract(quant)))-l)*.85*pixWeight);
  // Quiet etched tiles on a plane chosen in object coordinates.
  vec2 plate=rot(.36*seed)*vec2(world.x+.34*world.z,world.y-.23*world.z);
  vec2 grid=plate*3.5+vec2(seed,rnd.w);
  float patchMask=S(.21,.70,sin(dot(a.xyz,vec3(.4,.24,.31))+world.z*.8));
  float etch=box(fract(grid)-.5,.245,.042,min(.14,1.25/R));
  float engraving=patchMask*etch*.21*S(13.,38.,R)*min(1.,squares);
  color=mix(color,l>.6?ink:cream,engraving);
  // One stable fold per active atom. The parent square resolves into 2,3,5 or 6
  // individually sized tiles with their own tangent offsets, then reforms.
  float t=fract(angle/tau*3.+rnd.w);
  float wave=S(.0,.32,t)*S(.71,.34,t);
  float activeMark=S(.0,.085,t)*S(.71,.59,t)*S(seed-.035,seed+.035,squares*.185);
  float mark=0.,foil=0.,shadow=0.,bevel=0.;
  if(activeMark>0. && squares>0.){
    vec2 p=uv-.048*inertia(etchLag,center+n*r);
    float spin=tau*rnd.y+.22*sin(angle*2.+phase1);
    vec2 axis=vec2(cos(spin),sin(spin));
    vec2 origin=axis*(.898-.77*wave);
    edge*=1.-.94*activeMark*S(.69,.85,dot(uv,axis));
    float split=S(.28,.92,wave);
    float aa=.60/R;
    float width=.204*size;
    float parent=box(rot(.28*spin)*(p-origin),width,.051*size,aa);
    mark=parent*(1.-split);
    int pieces=rnd.x<.25?2:rnd.x<.5?3:rnd.x<.75?5:6;
    for(int j=0;j<6;j++){
      if(j>=pieces)break;
      float fj=float(j);
      float ang=spin+fj*2.39996323+.29*sin(seed*103.+fj);
      float factor=j==0?1.:.40+.39*fract(rnd.z*19.+fj*.63);
      float rr=width*factor*(j==0?.93:.83);
      float dist=(j==0?.19:.36+.17*fract(seed+fj*.62))*split;
      vec2 p0=origin+dist*vec2(cos(ang),sin(ang));
      mat2 m=rot(.21*sin(ang)+.39*split*cos(fj+phase1)+.28*sin(angle));
      vec2 q=m*(p-p0);
      float w=max(.55/R,.027*size*(.62+factor*.48));
      float e=box(q,rr,w,aa)*split;
      shadow=max(shadow,box(q+vec2(-.023,.030),rr,w+.014,aa+.022)*split);
      float inner=box(q+vec2(.010,-.014),rr,w,aa);
      bevel=max(bevel,max(0.,e-inner*split));
      if(j==1 && rnd.z>.42)foil=e;
      else mark=max(mark,e);
    }
    color*=1.-.26*relief*activeMark*shadow;
  }
  if(rnd.x>.962 && squares>.0){
    vec2 p=rot(5.*rnd.w)*uv;p.x*=1.24;
    float ring=S(.039+.48/R,.031-.46/R,abs(length(p)-.419));
    if(rnd.y>.84)ring=max(ring,S(.31,.28,length(p)));
    color=mix(color,ink,ring*min(1.,squares)*.91);
  }
  vec3 raised=mix(ink,cream,relief*.25*lip);
  color=mix(color,raised,sat(edge));
  color=mix(color,ink,sat(activeMark*mark));
  color=mix(color,gold,sat(activeMark*foil));
  color=mix(color,cream,sat(relief*activeMark*bevel*.38));
  outColor=vec4(clamp(color,0.,1.),1.);
}
