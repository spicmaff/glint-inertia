// The same Glint pass as Studio. No network request is needed for the models.
(() => {
'use strict'
const shaders={
  vert:{textContent:`#version 300 es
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
`},
  frag:{textContent:`#version 300 es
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
`},
  print:{textContent:`#version 300 es
precision highp float;
precision highp int;
uniform highp sampler2D atoms,ids,depthMap;
uniform mat3 view;
uniform vec2 windowSize,shift;
uniform bool small,byElement,balance;
uniform vec3 dyes[15];
uniform float span,scale,radius,angle,bgAlpha;
uniform vec4 gridLag,inkLag,fineLag,etchLag;
uniform highp sampler2D lightMap;
uniform float neuralLight;
uniform vec3 sand,coral,teal,paper,ink,gold;
uniform vec4 pearl0,pearl1,pearl2;
uniform vec3 lab0,lab1,lab2;
vec3 fromOKLab(vec3 q){
  vec3 u=vec3(q.x+.3963377774*q.y+.2158037573*q.z,
              q.x-.1055613458*q.y-.0638541728*q.z,
              q.x-.0894841775*q.y-1.291485548*q.z);
  u=u*u*u;
  vec3 v=clamp(vec3(dot(u,vec3(4.0767416621,-3.3077115913,.2309699292)),
                    dot(u,vec3(-1.2684380046,2.6097574011,-.3413193965)),
                    dot(u,vec3(-.0041960863,-.7034186147,1.707614701))),0.,1.);
  return mix(v*12.92,1.055*pow(v,vec3(1./2.4))-.055,step(.0031308,v));
}
uniform float contrast,relief,squares,size,ghost,line,pixel,strength,strain,flow;
out vec4 outColor;
const float tau=6.28318530718;
uniform vec3 cream,shadeTint,warmth;
uniform vec3 risoA,risoB,risoSheet,screenA,screenB;
uniform vec3 keyInk,rasterSheet,disc,litPaper,glossTint,glossCore;
uniform vec3 background,fade0,fade1,fade2;
uniform bvec3 fadeOverride;
uniform bool customBackground,showDisc,showGrain,customDisc,customRaster;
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
  vec3 dark=c*shadeTint;
  vec3 light=mix(c,cream,.61)+warmth;
  if(balance){
    dark=c*shadeTint*vec3(.81,1.,1.16)+vec3(.012,.009,.038);
    light=mix(c,cream,.42)+warmth*.20;
  }
  return mix(mix(dark,c,sat(l*2.)),light,sat(2.*l-1.));
}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
vec2 inertia(vec4 v,vec3 p){
  // Tangential angular acceleration plus acceleration of the screen translation.
  vec2 orbit=vec2(p.z,-p.z)/sqrt(p.z*p.z+vec2(small?1.:81.));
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
// Poster inks share Glint's lit surface. Only the ink deposition changes.
// 0 keeps the original print path intact. 1 uses two inks, 2 uses a key plate.
uniform int press,atomCount;
uniform int rasterLight; // 0 is Hybrid gloss, 1 matte, 2 screened light
uniform float pressMix,pressDots,pressInk;
float grainAt(vec2 p){
  vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float fibre(vec2 px){
  return (grainAt(px)-.5)*.8+(grainAt(px+11.7)-.5)*.4+(grainAt(floor(px/2.5))-.5)*.30;
}
float ruling(vec2 p,float inkAmount,float spacing,float a){
  // Screen is continuous across the silhouette, without an origin per atom.
  vec2 v=(rot(a)*p)*tau/spacing;
  float field=(cos(v.x)+cos(v.y))*.231+.5;
  float aa=clamp(.65/spacing,.045,.22);
  return mix(inkAmount,S(field-aa,field+aa,inkAmount),S(1.7,3.8,spacing));
}
float circleMask(vec2 px){
  if(!showDisc)return 0.;
  float unit=min(windowSize.x,windowSize.y);
  vec2 q=(px-.5*windowSize)/unit-vec2(.298,-.015);
  return 1.-S(.305-.6/unit,.305+.6/unit,length(q));
}
vec3 risoPrint(vec3 shaded,vec2 px,vec3 p,float R,int element){
  vec3 c=clamp(shaded,0.,1.);
  float u=min(windowSize.x,windowSize.y)/1350.;
  float g=fibre(px);
  vec2 flowD=inertia(inkLag,p),flowF=inertia(fineLag,p);
  vec2 plane=p.xy/span;
  // A soft change of ink balance across the model still respects Glint's group colours.
  float field=.6*plane.x-.6*plane.y+.15*sin(plane.y*6.-2.*plane.x+.5)+p.z/span*.26;
  float hue=S(-.25,.42,field);
  vec3 coloured,screen;
  // Separate the actual shaded A/B colour into two ink densities.
  float blue=sat((1.-c.r)*1.15+.18*(.52-hue)+.035);
  float rose=sat((1.-c.g)*1.36-.79*blue+.24*(hue-.44)-.015);
  float stepB=max(2.4,5.25*u)*pressDots;
  float stepR=max(2.4,5.57*u)*pressDots;
  float b=ruling(px+g*u*1.3-.13*R*flowF,blue,stepB,.35);
  float h=ruling(px+vec2(-4.,2.)*u-g*u*1.6-.23*R*flowD,rose,stepR,1.34);
  float mixB=mix(blue,b,.48),mixR=mix(rose,h,.50);
  vec3 sheet=risoSheet;
  coloured=sheet*mix(vec3(1.),risoA,mixB)*mix(vec3(1.),risoB,mixR);
  coloured+=g*(.05+.154*max(blue,rose));
  screen=c+screenA*(blue-b)+screenB*(rose-h)+g*.115;
  if(balance&&element>0){
    // Keep the pale cyan reserved for N clear of the indigo carbon ink.
    vec3 overprint=mix(c,coloured,element==1?.38:element==4?.41:.095);
    if(element==1)overprint=mix(overprint,risoA,.14);
    if(element==4)overprint=mix(overprint,risoB,.14);
    coloured=overprint+screenA*(blue-b)*.90+screenB*(rose-h)*.95+g*.19;
  }else if(element>0){
    // Print the colour separations on a plate tinted by the atom.
    vec3 textureInk=screenA*(blue-b)+screenB*(rose-h);
    vec3 plate=mix(c,coloured,element==1?.38:.31);
    if(element==3)plate=mix(plate,risoA,.30);
    if(element==4)plate=mix(plate,risoB,.30);
    coloured=plate+textureInk*.95+g*.162;
  }
  return mix(shaded,clamp(mix(screen,coloured,pressInk),0.,1.),pressMix);
}

// Two continuous ink ramps carry the form. A single 45-degree screen
// covers the midtones, with neither white holes in shadows nor dots in highlights.
vec3 rasterPrint(vec3 shaded,vec2 px,float value,float spot,int element){
  float L=sat(.5+(value-.5)*contrast);
  vec3 cool,warm;
  if(customRaster){
    // Rebuild both ramps from the user's inks, including reverse prints.
    cool=mix(keyInk,litPaper,S(.035,.83,L));
    warm=mix(keyInk,rasterSheet,S(.085,.56,L));
    warm=mix(warm,litPaper,S(.61,.91,L));
  }else{
    cool=mix(vec3(28,62,81),vec3(58,110,126),S(.07,.395,L))/255.;
    cool=mix(cool,vec3(168,199,181)/255.,S(.325,.60,L));
    cool=mix(cool,litPaper,S(.565,.82,L));
    warm=mix(vec3(71,80,73),vec3(205,133,44),S(.16,.405,L))/255.;
    warm=mix(warm,vec3(255,189,49)/255.,S(.395,.60,L));
    warm=mix(warm,litPaper,S(.63,.91,L));
  }
  vec3 body=mix(cool,warm,.95*S(.18,.84,1.-spot)*S(.139,.49,L));
  body=mix(keyInk,body,.275+.725*S(.025,.31,L));
  if(element>0){
    // Keep the element colour legible on both faces of the molecule.
    vec3 dyed=mix(keyInk,shaded,.24+.76*S(.03,.48,L));
    body=mix(dyed,litPaper,(element==2?.46:.18)*S(.55,.93,L));
  }
  float side=min(windowSize.x,windowSize.y);
  float pitch=max(3.35,side*(small?.0092:.0074))*pressDots;
  vec2 v=rot(.78539816)*px*(tau/pitch);
  float field=.5+.246*(cos(v.x)+cos(v.y));
  float area=.58*S(.65,.14,L);
  float aa=clamp(.95/pitch,.145,.32);
  float dotMask=mix(area,S(field-aa,field+aa,area),S(1.7,3.8,pitch));
  float hatch=dotMask*S(.08,.22,L)*S(.72,.46,L)*(small?.472:.59);
  vec3 colour=mix(shaded,body,pressInk);
  colour=mix(colour,mix(ink,keyInk,pressInk),hatch);
  return mix(shaded,colour,pressMix);
}

float rasterValue(vec2 px,vec3 surface,vec3 pos,vec3 n,float R,float dep,
                  float occ,float shadow,float glaze){
  float z=surface.z;
  float cavity=0.,shelf=0.;
  for(int j=0;j<8;j++){
    vec2 d=dirs[j]*R;
    cavity+=.125*S(.56,4.52,zAt(px+d*1.39)-z);
    if(!small)shelf+=.125*S(2.,6.5,zAt(px+d*2.9)-z);
  }
  float key=dot(n,normalize(vec3(-.51,.64,.65)));
  float L;
  if(small){
    L=.28+.38*dep+.286*key-relief*(.25*occ+.075*cavity);
  }else{
    L=.452+.236*dep+.334*key-relief*(.35*occ+.08*shadow+.128*cavity+.11*shelf)+.033*glaze;
    L+=.028*sin(dot(pos,vec3(.13,.36,.45))+1.9*angle);
  }
  if(neuralLight>0.){
    vec3 fields=texture(lightMap,surface.xy/((span-3.)*2.3)+.5).rgb;
    float broad=.38*(fields.r-.42)+.146*(fields.g-.29)+.075*(fields.b-.32);
    L+=neuralLight*clamp(broad,-.155,.195)*(1.-.52*occ);
  }
  if(rasterLight==2){
    float shine=S(.923,.982,dot(n,normalize(vec3(-.33,.463,.83))));
    float glare=S(.84,.981,dot(n,normalize(vec3(-.6,.72,.345))));
    float sheen=(.72+.28*cos(dot(surface,vec3(.195,.143,.089))+.75*angle))*(1.-occ);
    L+=sheen*(.16*shine+.098*glare);
  }
  return small?.028+.949*L:L+.014;
}

void main(){
  vec2 px=gl_FragCoord.xy;
  int id=at(px);
  float unit=min(windowSize.x,windowSize.y)/448.;
  float thick=line*max(.77*unit,(small?.026:.120)*scale);
  if(id<=0){
    float cover=0.;
    if(line>0.){
      for(int k=0;k<8;k++){
        if(at(px+dirs[k]*max(.81,thick))>0)cover=1.;
      }
    }
    // A user background replaces the stock without tinting the protein.
    vec3 page=customBackground?background:paper;
    if(press==1&&!customBackground)page=mix(page,risoSheet,pressMix*pressInk);
    if(press==2){
      float circle=(customBackground||customDisc)?1.:pressMix*pressInk;
      page=mix(background,disc,circle*circleMask(px));
      if(showGrain)page+=fibre(px)*.075*pressMix;
    }
    outColor=vec4(mix(page,ink,cover),mix(bgAlpha,1.,cover));
    return;
  }
  if(id>atomCount){
    vec4 rod=atom(id,0);
    vec3 a=view*rod.xyz,b=view*atom(id,1).xyz;
    vec3 point=vec3((px-windowSize*.5-shift)/scale,zAt(px));
    vec3 axis=b-a;
    float t=clamp(dot(point-a,axis)/dot(axis,axis),0.,1.);
    vec3 n=normalize(point-mix(a,b,t));
    float l=sat(.49+.36*dot(n,vec3(-.44,.55,.71))+.12*n.z);
    float ridge=S(.74,.97,dot(n,vec3(-.35,.48,.8)));
    vec3 c=mix(ink,cream,.10+.54*l+.26*ridge);
    if(balance)c=mix(c,dyes[0],.37);
    if(press==1)c=risoPrint(c,px,point,rod.w*scale,0);
    if(press==2){
      float d=S(-.76,.78,point.z/(span-3.));
      float value=.19+.462*l+.11*d+(rasterLight==1?0.:.10*ridge);
      c=rasterPrint(c,px,value,.08+.17*d,byElement?1:0);
    }
    float rim=0.;
    if(thick>0.)for(int k=0;k<8;k++){
      if(at(px+dirs[k]*max(.65,.82*thick))!=id)rim=.86;
    }
    outColor=vec4(mix(c,ink,rim),1.);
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
  int element=byElement?int(custom.w):0;
  if(balance)base=dyes[element];
  float dep=small?S(-.75,.85,z/(span-3.)):S(-.13,.77,z/span);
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
    bool junction=small||j==0||custom.w!=atom(j,2).w;
    bool res=info.y!=atom(j,1).y;
    float width=j==0?1.26:junction?(.57+.41*jump):res?(.22+.39*jump):(.10+.19*jump);
    float opacity=junction?.83+.17*jump:res?.23+.49*jump:.10+.27*jump;
    float reach=width*thick*wobble;
    float hit=at(px+d*max(.72,reach))==id?0.:1.;
    if(stepSize>1.5 && hit==0. && at(px+d*max(1.,reach+.65))!=id)hit=.40;
    float pen=opacity*hit*S(0.,.78,reach);
    edge=max(edge,pen);
    if(j!=0)glaze=max(glaze,(.56-.30*hit)*jump*sat(dot(d,vec2(.65,-.76))));
    // A tinted lip on the illuminated side of a thick printed edge.
    if(pen>.0 && reach>1.3 && at(px+d*max(.6,reach*.68))==id){
      lip=max(lip,pen*sat(dot(d,vec2(.65,-.76))));
    }
  }
  vec4 tintB=col==0?pearl0:col==1?pearl1:pearl2;
  float accent=0.;
  bool printed=press!=0;
  if(printed){
    vec3 surface=center+n*r;
    vec2 slip=inertia(inkLag,surface);
    float bright=dot(n,normalize(vec3(-.43,.57,.72)));
    float phi=dot(surface,normalize(vec3(.86,.43,.28)))*(10.8/span)
             +.78*dot(world,vec3(.22,.62,.65))+
              1.16*sin(angle*2.+float(col)*.86)+.42*slip.x;
    float wave=.5+.5*cos(phi+2.4*(1.-n.z)+.68*n.y);
    float facing=S(-.25,.84,bright);
    float glow=S(.24,.98,wave)*(.56+.44*facing);
    float graze=S(.18,.88,1.-n.z)*(.25+.75*facing);
    float beam=.5+.5*cos(angle*2.0+dot(surface,vec3(.67,.46,.15))*(5.2/span));
    float t=sat(max(glow,graze*.80)+flow*.48*beam*facing);
    t*=tintB.w*(1.-.85*occlusion)*(1.-.44*edge);
    vec3 aLab=col==0?lab0:col==1?lab1:lab2;
    // The accent is a small, soft highlight. A broad moving window keeps
    // only a few neighbouring surface patches active at once.
    if(byElement)base=mix(base,cream,(balance?.085:.12)*t);
    else if(custom.r<0.)base=fromOKLab(mix(aLab,tintB.rgb,.54*t));
    else base=mix(base,fadeOverride[col]?fromOKLab(tintB.rgb):mix(base,cream,.36),.54*t);
    vec2 uvObj=surface.xy/span;
    float arcLight=cos(dot(uvObj,vec2(8.7,10.4))+.92*sin(uvObj.x*5.+angle)+1.15*sin(2.*angle)-.76);
    float focus=S(.42,.93,arcLight);
    vec3 halfVec=normalize(vec3(-.31,.45,.86));
    float lens=dot(n,halfVec);
    float peak=S(.918,.992,lens);
    float freeLight=(1.-.84*occlusion)*(1.-.78*edge);
    accent=peak*focus*freeLight*min(1.,tintB.w/.65);
    if(press==2 && rasterLight!=0)accent*=1.-S(0.,.70,pressMix);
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
  if(printed && neuralLight>0. && press!=2){
    vec2 sampleUV=(center+n*r).xy/((span-3.)*2.3)+.5;
    vec3 fields=texture(lightMap,sampleUV).rgb;
    float broad=.36*(fields.r-.42)+.10*(fields.g-.29)+.075*(fields.b-.32);
    lum+=neuralLight*clamp(broad,-.155,.195)*(1.-.52*occlusion);
  }
  lum=sat(.5+(lum-.5)*contrast);
  if(printed)lum=.5+.79*(lum-.5);
  if(balance){
    // Leave room for the light to travel across the surface. The light
    // nitrogen plate must stay distinct from carbon on the far side.
    float slope=element==3?.62:element==2?.59:.84;
    lum=mix(element==1?.38:.56,lum,slope);
  }else if(byElement)lum=clamp(lum,.18,.72);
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
  if(!printed){
    float dyeEdge=S(-.074,.074,boundary)*flow*(.14+.72*S(.35,.9,rnd.y));
    vec3 secondary=custom.r<0.?pigment((col+(rnd.w>.5?1:2))%3):mix(base,cream,.45);
    if(balance){
      secondary=element==1?vec3(.245,.610,.507):element==3?vec3(.584,.55,.872):
        element==4?vec3(1.,.51,.255):mix(base,cream,.22);
    }
    else if(byElement)secondary=mix(base,cream,.19);
    else if(fadeOverride[col])secondary=col==0?fade0:col==1?fade1:fade2;
    color=mix(color,tone(secondary,lum),dyeEdge);
  }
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
  // In Raster the screened ink covers Glint's relief marks too.
  float detail=press==2?squares*(1.-pressMix*pressInk):squares;
  float engraving=patchMask*etch*.21*S(13.,38.,R)*min(1.,detail);
  color=mix(color,l>.6?ink:cream,engraving);
  // One stable fold per active atom. The parent square resolves into 2,3,5 or 6
  // individually sized tiles with their own tangent offsets, then reforms.
  float t=fract(angle/tau*3.+rnd.w);
  float wave=S(.0,.32,t)*S(.71,.34,t);
  float activeMark=S(.0,.085,t)*S(.71,.59,t)*S(seed-.035,seed+.035,detail*.185);
  if(press==2)activeMark*=1.-pressMix*pressInk;
  float mark=0.,foil=0.,shadow=0.,bevel=0.;
  if(activeMark>0. && detail>0.){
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
  if(rnd.x>.962 && detail>.0){
    vec2 p=rot(5.*rnd.w)*uv;p.x*=1.24;
    float ring=S(.039+.48/R,.031-.46/R,abs(length(p)-.419));
    if(rnd.y>.84)ring=max(ring,S(.31,.28,length(p)));
    color=mix(color,ink,ring*min(1.,detail)*.91);
  }
  if(printed){
    if(press==1){
      color=risoPrint(color,px,center+n*r,R,element);
    }else{
      vec3 surface=center+n*r;
      vec3 p=surface/span;
      float spot=S(-.22,.54,-.58*p.x+.32*p.y+.45*p.z+.09*cos(3.*p.y+angle*.6));
      float value=rasterValue(px,surface,a.xyz,n,R,dep,occlusion,reliefShadow,glaze);
      color=rasterPrint(color,px,value,spot,element);
      edge*=mix(1.,.815+.16*lip,pressMix*(1.-S(.65,.97,edge)));
    }
    vec3 gleam=mix(fromOKLab(tintB.rgb),glossTint,.75);
    vec3 core=mix(gleam,glossCore,S(.38,.98,accent)*.96);
    color=mix(color,core,sat(accent*1.14));
  }
  vec3 raised=mix(ink,cream,relief*.25*lip);
  color=mix(color,raised,sat(edge));
  color=mix(color,ink,sat(activeMark*mark));
  color=mix(color,gold,sat(activeMark*foil));
  color=mix(color,cream,sat(relief*activeMark*bevel*.38));
  outColor=vec4(clamp(color,0.,1.),1.);
}
`}
}
const $=id=>shaders[id]||document.getElementById(id)
// Atom rows follow the order emitted by snapshot() in __init__.py.
const LIMIT = 200000;
const identity = [1,0,0, 0,1,0, 0,0,1];
const radii = new Map(Object.entries({
  C:1.70, N:1.55, O:1.52, S:1.80, P:1.80, F:1.47, SE:1.90, CL:1.75, BR:1.85, I:1.98,
  FE:1.72, MG:1.73, ZN:1.39, CA:1.94, NA:2.27, H:1.2, D:1.2
}));
function parsePDB(text,name){
  const atoms=[],ranges=[],serial=new Map(),edges=new Map(),remark350=[];
  let model=false,done=false;
  for(const s of text.split(/\r?\n/)){
    const rec=s.slice(0,6).trim();
    if(s.startsWith('REMARK 350 '))remark350.push(s.slice(11).trim());
    if(rec==='ENDMDL'){done=true;continue;}
    if(rec==='CONECT'&&atoms.length<=256){
      const i=serial.get(s.slice(6,11).trim());
      if(i==null)continue;
      for(let pos=11;pos<31;pos+=5){
        const j=serial.get(s.slice(pos,pos+5).trim());
        if(j==null||i===j)continue;
        const key=Math.min(i,j)*256+Math.max(i,j);
        if(!edges.has(key))edges.set(key,[0,0]);
        edges.get(key)[i<j?0:1]++;
      }
    }
    if(done)continue;
    if(rec==='HELIX'||rec==='SHEET'){
      const h=rec==='HELIX',start=h?21:22;
      ranges.push({chain:s[h?19:21]?.trim(),lo:+s.slice(start,start+4),hi:+s.slice(33,37),ss:h?'H':'S'});
    }
    if(rec==='MODEL'){if(model || atoms.length)break; model=true;}
    if(rec!=='ATOM' && rec!=='HETATM')continue;
    const field=(i,j)=>s.slice(i,j).trim(), atom=field(12,16);
    const symbol=s.slice(12,14).toUpperCase();
    const halogen=rec==='HETATM'&&['CL','BR'].includes(symbol)?symbol:'';
    const el=field(76,78)||halogen||atom.replace(/^[0-9]+/,'')[0]||'C';
    const xyz=[30,38,46].map(i=>Number(field(i,i+8)||NaN));
    if(!xyz.every(Number.isFinite))throw Error('Invalid atom coordinates in the PDB file.');
    const id=field(6,11);
    if(id&&atoms.length<256)serial.set(id,atoms.length);
    atoms.push([...xyz,el.toUpperCase(),field(21,22),field(22,27),field(17,20),atom,
      field(16,17),Number(rec==='HETATM'),'',null,field(72,76)]);
    if(atoms.length>LIMIT)throw Error('Over 200,000 atoms. Send a smaller selection from PyMOL.');
  }
  if(!atoms.length)throw Error('No PDB atoms found.');
  for(const a of atoms){
    if(a[7]!=='CA')continue;
    const pos=parseInt(a[5],10);
    a[13]=ranges.find(r=>r.chain===a[4]&&pos>=r.lo&&pos<=r.hi)?.ss||'';
  }
  const scene={atoms,name,view:identity,remark350};
  if(edges.size)scene.bonds=Array.from(edges,([key,counts])=>
    [Math.floor(key/256),key%256,Math.min(3,Math.max(...counts))]);
  return scene;
}
function chainName(a,multiple){
  return (multiple?a[10]+'/':'')+(a[4]||a[12]||'–');
}
function filterAtoms(scene,opts){
  // Keep a single alternate per site. Prefer an unlabelled site, then A.
  const uniq=new Map(),chains=new Set(),residues=new Map();
  const objects=new Set(scene.atoms.map(a=>a[10]));
  const atoms=scene.selection?.atoms||scene.atoms;
  const alternates=scene.small?new Set(scene.atoms.filter(a=>a[8]).map(a=>a[7])):null;
  const hydrogen=scene.small?showHydrogens(scene,opts.smallHydrogen):opts.hydrogen;
  // Filter supplied H/D sites before remapping bond endpoints. Never add atoms.
  let polar;
  if(scene.small&&opts.smallHydrogen==='polar'&&!atoms.every(a=>/^[HD]$/.test(a[3]))){
    polar=new Set();
    for(const [i,j] of scene.bonds){
      if(/^[ONS]$/.test(atoms[i][3]))polar.add(j);
      if(/^[ONS]$/.test(atoms[j][3]))polar.add(i);
    }
  }
  for(const [index,a] of atoms.entries()){
    if(!opts.water && /^(HOH|WAT|DOD|H2O)$/.test(a[6]))continue;
    if(/^[HD]$/.test(a[3])&&(polar?!polar.has(index):!hydrogen))continue;
    if(!scene.small && !opts.hetero && a[9] && !/^(MSE|CRO|SEC|SEP|TPO|PTR)$/.test(a[6]))continue;
    // MOL and PyMOL may repeat unlabelled names in the same residue.
    const k=scene.small&&!alternates.has(a[7])?index:JSON.stringify([a[10],a[12],a[4],a[5],a[6],a[7]]);
    const prev=atoms[uniq.get(k)];
    if(!prev || (prev[8] && (!a[8] || a[8]==='A')))uniq.set(k,index);
  }
  if(!uniq.size)throw Error('No atoms left. Enable water, hydrogen or ligands under Structure.');
  const result=[],indices=scene.small?new Map():null;
  for(const index of uniq.values()){
    const a=atoms[index];
    const ch=chainName(a,objects.size>1);
    const key=JSON.stringify([a[10],a[12],a[4],a[5],a[6]]);
    if(!residues.has(key))residues.set(key,residues.size);
    chains.add(ch);
    if(scene.small)indices.set(index,result.length);
    result.push({xyz:a.slice(0,3),radius:radii.get(a[3])||1.7,element:a[3],
      ch,atomName:a[7],resName:a[6],ss:a[13],polymer:JSON.stringify([a[10],a[12],a[4]]),
      res:residues.get(key),resi:a[5],colour:a[11],isHet:a[9]});
  }
  const model=centreModel(result,[...chains],residues.size);
  // Keep the chain's palette slot when its neighbours are hidden.
  if(scene.selection)model.chainOrder=scene.selection.order;
  return scene.small?moleculeModel(model,scene,indices,opts):model;
}
function centreModel(result,chains,residues){
  const lo=[Infinity,Infinity,Infinity], hi=lo.map(v=>-v);
  for(const {xyz} of result){
    for(let i=0;i<3;i++){lo[i]=Math.min(lo[i],xyz[i]);hi[i]=Math.max(hi[i],xyz[i]);}
  }
  const center=lo.map((x,i)=>(x+hi[i])/2);
  let extent=0;
  for(const a of result){
    a.xyz=a.xyz.map((x,j)=>x-center[j]);
    extent=Math.max(extent,Math.hypot(...a.xyz)+a.radius);
  }
  return {atoms:result,extent,chains,residues};
}
function random2(x,y=0){
  let w=(Math.imul(x,0x7d36fd95)^Math.imul(y,0xab93c51f))+0x6265ac5f|0;
  w^=w>>>16;w=Math.imul(w,0x7feb352d);w^=w>>>15;w=Math.imul(w,0x846ca68b);
  return ((w^(w>>>16))&0xffffff)/16777216;
}
const hex=values=>'#'+values.map(v=>Math.round(v*255).toString(16).padStart(2,'0')).join('');
function rgb(hex){return [1,3,5].map(k=>parseInt(hex.slice(k,k+2),16)/255);}
// Four RGBA texels per atom. No limits on residue numbering or chain letters.
function atomData(model,opt){
  const texels=new Float32Array(4096*Math.ceil((model.atoms.length+(model.rods?.length||0)+1)/256));
  const chains=new Map((model.chainOrder||model.chains).map((c,i)=>[c,i]));
  // Composition of the original print in normalized sequence coordinates.
  const bands=[[.011,0],[.042,1],[.100,2],[.153,1],[.166,0],[.237,1],
    [.246,0],[.378,2],[.414,1],[.493,0],[.551,1],[.586,0],[.723,2],
    [.746,0],[.852,1],[.856,0],[.900,2],[.927,0],[.993,2],[1,0]];
  model.atoms.forEach((a,i)=>{
    const [x,y,z]=a.xyz, t=a.res/Math.max(1,model.residues);
    let col=bands.find(stop=>t<stop[0])[1];
    let base=null;
    if(model.elementPalette){
      col=a.element==='C'?2:a.element==='O'?1:0;
      base=rgb(cpkPalette[cpkIndex(a.element)]);
    }else if(opt.mode==='reference'){
      col=a.slot;
    }else if(opt.mode==='chains'){
      const j=chains.get(a.ch);col=j%3;
      if(Object.hasOwn(opt.overrides,a.ch))base=rgb(opt.overrides[a.ch]);
    }else if(opt.mode==='domains'){
      const f=18/model.extent;
      const u=Math.sin(f*(.27*x-.22*y+.12*z))+.5*Math.cos(f*(.31*z+.17*y));
      col=u<-.34?1:u>.38?2:0;
    }else if(opt.mode==='element'){
      col=a.element==='C'?0:a.element==='O'?1:2;
      if(model.small){
        col=2-col;
        if(/^[HD]$/.test(a.element))base=[.96,.927,.838];
      }
    }else if(opt.mode==='pymol' && a.colour){
      const value=hex(a.colour.map(v=>v/255));
      base=rgb(opt.remap?.[value]||value);
      col=0;
    }else if(opt.mode==='mono'){col=0;}
    const lum=model.small?-.025+.085*(random2(i+35)-.5):
      .078*(random2(a.res+121)-.5)+.058*(random2(i+35)-.5)-
      (a.element==='O'?.117:a.element==='N'?.064:a.element==='C'?0:.149);
    const seed=random2(i+812);
    const group=model.elementPalette?cpkIndex(a.element):
      base ? 3+Math.round(base[0]*255)*65536+Math.round(base[1]*255)*256+Math.round(base[2]*255) : col;
    texels.set([x,y,z,a.radius, col,a.res,lum,seed, ...(base||[-1,-1,-1]),group,
      random2(i,28),random2(i,72),random2(i,15),random2(i,33)],(i+1)*16);
  });
  // Bond cylinders follow the atom rows, sharing the depth and ID buffers.
  model.rods?.forEach(({a,b,r},i)=>texels.set([...a,r,...b],(model.atoms.length+i+1)*16));
  return texels;
}

// Column-major rotations compatible with PyMOL and GLSL.
const TAU=2*Math.PI;
function mul(m,n){
  return n.map((_,i)=>{const a=i%3,b=i-a;return m[a]*n[b]+m[a+3]*n[b+1]+m[a+6]*n[b+2];});
}
function orientation(view,yaw,pitch){
  const c=Math.cos(yaw),s=Math.sin(yaw),u=Math.cos(pitch),v=Math.sin(pitch);
  return mul([1,0,0,0,u,v,0,-v,u],mul([c,0,-s,0,1,0,s,0,c],view));
}
// Finite signed impulse responses for pixel grid, dye, tracer, and engraving.
// Each has one negative lobe. A constant velocity generates no impulses.
const kernels=[[.175,.064,.130,4.7],[.290,.119,.190,3.8],[.320,.142,.220,3.35],[.105,.034,.084,6.1]];
function kernel(t,[end,tau,half,gain]){
  const g=Math.min(1,Math.max(0,(end-t)/(.27*end)));
  return Math.exp(-t/tau)*Math.sin(Math.PI*t/half)*g*g*(3-2*g)*gain;
}
class Inertia{
  constructor(){this.clear();}
  clear(){this.events=[];this.v=[0,0,0,0];}
  update(t,vel){
    const dv=vel.map((v,i)=>v-this.v[i]);
    if(dv.some(x=>Math.abs(x)>1e-6))this.events.push({t,dv});
    this.v=vel;
  }
  sample(t,gain=1){
    this.events=this.events.filter(e=>t-e.t<.32);
    return kernels.map(k=>{
      const v=[0,0,0,0];
      for(const e of this.events){
        const w=kernel(t-e.t,k);
        for(let i=0;i<4;i++)v[i]-=w*e.dv[i];
      }
      return v.map(x=>Math.tanh(x*gain));
    });
  }
}
// Exact integral of a raised-cosine acceleration. t in seconds.
function easeMotion(t,d,r){
  const T=d-2*r, norm=T+r;
  if(t<=0)return [0,0];
  if(t>=d)return [1,0];
  if(t>d-r){const [x,v]=easeMotion(d-t,d,r);return [1-x,v];}
  if(t>=r)return [(t-.5*r)/norm,1/norm];
  const a=t/r;
  return [r*(.5*a*a+(Math.cos(TAU*a)-1)/(TAU*TAU))/norm,(a-Math.sin(TAU*a)/TAU)/norm];
}
function motion(t,kind,period){
  const slot=period/2, step=Math.min(1,Math.floor(t/slot)),pan=kind==='shift';
  const d=slot-Math.min(.62,slot*.22), r=Math.min(.29,d/5);
  const [x,v]=easeMotion(t-step*slot,d,r);
  if(pan)return {yaw:0,x:(step?1-x:x)*.36-.18,v:[0,0,(step?-1:1)*v*2.7,0]};
  if(kind==='steady')return {yaw:TAU*t/period,x:0,v:[0,0,0,0]};
  return {yaw:(step+x)*Math.PI,x:0,v:[v*3.1,0,0,0]};
}

const lightNet={"train":304,"test":32,"steps":1800,"mae":[0.04776608943939209,0.0317317396402359,0.053692594170570374],"constant_mae":[0.2650711238384247,0.23339685797691345,0.23999987542629242],"size":2029,"layers":[{"k":3,"c":6,"w":[-0.2214042,0.2714086,-0.0446075,0.336461,0.2930039,0.3201291,0.0076471,-0.1825878,0.2422356,0.2565193,-0.0225041,0.0799608,0.061156,-0.0823947,-0.1532384,-0.0099579,-0.0425867,0.060992,0.078177,0.022761,0.3429265,0.3446874,0.1520647,0.2185871,-0.3147635,0.2260646,-0.0948302,-0.2323378,-0.2932375,-0.0496694,-0.4419277,-0.2282641,0.0627799,-0.0605298,-0.3660939,0.1156119,0.2156262,-0.395292,0.0049418,0.2137902,0.3212444,-0.0825708,0.1324231,0.1469784,0.1115857,-0.4076242,-0.1647091,0.2141221,-0.1954641,-0.0694544,0.4951209,-0.3798469,0.0253335,0.0889477,-0.1839465,-0.0721175,-0.0164843,-0.1960291,-0.267819,-0.3325256,-0.0726894,-0.0020062,0.1033879,-0.4032464,0.0296635,0.0103249,0.0526648,0.132557,0.4368841,-0.3913647,-0.0116932,-0.3325045,-0.5922039,0.378744,0.0150943,-0.0476454,0.2658985,0.0345307,-0.5942488,-0.0755118,-0.1278632,0.4712606,-0.1286369,-0.1286247,-0.5444221,0.2171053,0.063122,0.2842739,-0.2694277,-0.0060215,0.0320881,0.5816719,0.2011088,0.0526952,0.006839,-0.2076591,-0.3544386,0.4862615,-0.0158323,-0.3330369,0.0124557,0.3098677,-0.061215,0.3944805,-0.0837261,0.0813215,0.10945,-0.4904043,0.3225288,0.0823032,0.3045222,0.0166328,0.3742852,-0.0185291,0.0171153,-0.0800533,0.0714648,0.2255172,0.4934452,0.4358658,-0.2843137,0.2014299,0.0801071,0.2247384,-0.3356751,-0.1103095,-0.2015277,-0.2284586,-0.0274993,0.120713,-0.3816269,0.0099107,-0.084709,-0.1657517,-0.1665305,0.3053538,-0.0341039,0.3968673,-0.00363,0.0743861,-0.1043969,0.0061218,-0.1768683,-0.0236083,-0.4879553,0.5362019,0.0551596,-0.2628476,0.4467543,0.1426004,-0.0531425,0.152352,0.0787668,0.2048338,0.3194971,0.4205817,0.0586549,0.3665031,0.2224099,0.1821721,0.0805018,0.2643431,-0.0954032,-0.1443568,-0.0572885,0.300503,0.0751486,-0.3828344,-0.237259,0.1835468,0.1149877,-0.2721767,-0.3412591,-0.417005,-0.3254052,0.0603784,-0.0648104,0.3161151,0.4449374,0.1598027,0.5409368,0.1899118,-0.208679,-0.2997268,-0.1413227,-0.0686262,-0.3412066,-0.1494836,0.1290436,0.0729711,0.2392768,0.0314749,-0.4220764,0.2429444,-0.0184686,-0.3766302,-0.3135217,0.112873,0.0939893,0.0079788,0.075873,-0.0303869,0.2786597,-0.2565105,-0.1315106,-0.1474695,-0.2488631,0.0190901,-0.0406354,-0.0015418,-0.018214,-0.0227207,-0.3383061,0.2162286,-0.0764048,-0.2700799],"b":[0.167744,-0.2043398,-0.0063703,0.0571403,-0.0012638,0.0766507]},{"k":3,"c":8,"w":[0.1280098,0.0081605,-0.3643192,0.1165597,-0.1909549,-0.3622767,-0.2180038,0.1297216,-0.2341476,0.1513066,0.3534696,0.0097326,-0.0563077,0.2326491,0.3210799,0.1689029,-0.0623794,0.0507115,0.0825005,0.2407571,-0.146622,0.1462999,-0.2103941,0.0401454,0.0303453,-0.1597635,-0.03225,-0.1866409,0.1145949,0.1645868,-0.0724025,0.1364322,0.1276583,0.1639378,-0.2069505,-0.1021506,-0.324642,0.1259381,-0.1653972,0.1759731,0.0678301,-0.2844009,0.0674138,0.2617066,0.1040401,-0.3271674,0.1606533,0.2211462,0.2712413,-0.1638825,-0.5238408,0.0451392,-0.0482259,-0.0501087,-0.0229189,0.2621429,-0.3426764,-0.0582737,0.0830831,0.1101912,-0.1181421,0.0161968,-0.0608614,-0.2148679,-0.3764603,0.1994624,-0.0805867,-0.126968,-0.0351083,-0.1953205,-0.1979283,-0.1120121,0.2796262,-0.4017212,0.0377959,-0.1338625,0.0553823,-0.0800527,0.1583045,0.0115418,0.0540046,-0.3972567,0.0069826,-0.2152192,-0.2471741,0.2613054,-0.1426136,-0.0319577,-0.0960723,-0.1565614,0.0762884,0.1134711,0.0086237,0.0818685,-0.1617119,-0.2656316,0.0847451,-0.0513744,-0.1140068,-0.3278468,-0.0421279,0.3355645,-0.2595986,0.204242,-0.0466115,0.2900282,0.2590197,0.3179423,-0.3647097,0.0438738,0.1791783,-0.3267243,0.155747,0.1357735,-0.1803376,0.020166,0.3260718,0.0538322,0.0686856,-0.2534363,0.1322825,-0.1092946,0.0358355,-0.1737863,0.5441321,0.1459057,-0.3987269,0.2261037,-0.043726,-0.0826562,-0.132821,-0.0379398,0.1313486,0.1052046,-0.2167155,0.0293827,0.2247491,-0.1045652,-0.2131449,0.0738837,-0.0193194,0.0390499,-0.0178168,0.0194007,0.0780676,0.1392117,0.1230953,0.0562011,-0.2514275,-0.0472082,0.2320157,-0.2218039,0.1721171,-0.2005182,0.423496,0.0016587,-0.2060641,0.1198688,-0.3981843,0.1643777,-0.1780734,0.2706915,0.1019243,-0.3950742,0.2281528,-0.3599726,-0.059914,0.0109289,0.0939117,0.2158029,-0.1301413,-0.1165659,0.1640773,0.2012063,0.0816622,-0.0862741,0.0869023,0.0575436,-0.0573,0.1243654,0.029638,-0.0521827,0.0639927,0.1605867,0.044818,-0.1950518,-0.0608501,0.2304161,-0.0559347,0.0506562,-0.1096311,-0.0342423,0.093087,0.1248602,0.2052332,-0.1337077,-0.172518,-0.1110701,-0.3646019,-0.0470482,0.0302658,0.0878013,-0.1266865,-0.2942659,-0.0915662,0.2225967,-0.0532088,0.3496621,-0.297694,-0.1743965,0.0512202,-0.3874715,-0.0059654,-0.1010506,0.102018,0.3210809,-0.1018891,0.1989013,0.1955479,0.1327358,-0.0831742,0.1369184,-0.0011742,0.1051097,0.1989501,0.175358,-0.0277057,-0.1751586,0.1220055,0.0766964,0.1879794,-0.0767188,0.0352645,0.0402898,-0.2090877,0.2734468,-0.2272432,-0.2380599,-0.0420571,0.0263061,-0.3946322,-0.1010206,-0.2937856,0.0131303,-0.2026067,0.1124576,-0.1251528,0.4945869,0.1258573,0.2800017,-0.3107786,0.2908782,-0.2424162,-0.1218713,0.2104932,-0.2005755,0.1408074,0.1270445,0.2388741,0.0995373,0.0695662,-0.0617614,0.279118,-0.2226367,-0.1685045,-0.1092979,0.0537999,-0.0861112,0.1258459,-0.0136926,-0.2756512,-0.0414101,-0.3377542,-0.2682454,0.2575275,0.0353328,-0.1471208,0.1517892,-0.5475608,-0.0055931,-0.2902672,0.051801,0.2256529,-0.2959474,-0.2288607,0.0429945,0.182175,-0.0278115,-0.1056096,-0.0219395,0.535099,0.3170445,0.4154189,-0.3143404,-0.0075019,-0.1970045,-0.221293,-0.3366854,-0.0639606,-0.1664283,-0.4122208,-0.0612642,-0.1609435,0.3117141,0.1152265,-0.2670794,-0.1140875,0.0486032,0.1181423,0.1015758,-0.1770756,0.0523829,0.0118864,0.2898101,0.0287933,0.0215699,-0.2879224,-0.1029546,0.3289703,-0.0082944,0.1044678,-0.1291925,0.1812604,0.4610009,-0.0989941,-0.2277911,0.0752627,-0.0423035,-0.1922925,0.0587334,-0.1371027,-0.1618587,0.0874528,0.040523,0.032419,0.2889113,-0.1850319,0.094724,-0.0511832,-0.0352695,0.3534169,-0.0940937,0.2173186,-0.142924,0.2329184,-0.3153509,-0.3661053,0.1426075,-0.4269148,0.2694888,-0.3400472,0.0783987,0.0894551,0.1069097,-0.0960587,0.3902797,-0.0284945,0.1596528,0.0671545,-0.2777341,-0.1825321,0.1621524,0.1444758,-0.1790647,-0.1580181,-0.0749703,0.1749863,-0.0878178,0.0378277,-0.1528222,0.3189015,0.1224259,0.2415902,-0.0422205,0.1827268,0.0696248,0.007091,0.1777338,0.0678705,-0.0374771,-0.1001344,0.0588544,-0.2387282,-0.0097196,-0.2722794,-0.0712856,0.4526593,0.2531504,-0.1186094,0.0178873,0.0961723,0.0235768,0.1613341,0.1172908,-0.1881548,0.2169152,0.0983231,0.0045156,0.214853,-0.1581209,0.3901139,-0.1507562,0.0001764,-0.1957047,0.1589626,-0.071354,0.2194414,-0.1640711,-0.0163189,0.1689171,-0.0532981,0.2142384,-0.1336093,0.1375131,0.2195015,-0.0653554,-0.3124527,-0.2120757,-0.1281343,0.058723,0.0149798,0.0387923,-0.2719201,0.0723234,0.0067908,0.1884561,-0.000135,-0.1723472,-0.3385347,-0.2209652,0.1090211,0.0914026],"b":[-0.0005727,-0.0027544,-0.1563246,0.0284626,0.364886,0.0320577,0.0455085,0.0941473]},{"k":3,"c":8,"w":[0.2089079,-0.0051837,-0.1190693,0.1547903,-0.0389943,0.2556353,0.3603385,-0.1507726,0.2465455,0.3131071,-0.0693454,0.0589865,0.2299938,0.0442478,-0.0650968,-0.1021421,0.1084436,-0.090908,-0.1966032,-0.3397995,0.0143472,0.3053024,0.2538504,-0.0374914,-0.0197917,0.2662425,-0.1580652,-0.0495754,0.0883702,-0.2011475,0.2437206,-0.0688918,-0.0331689,-0.220952,0.0397051,0.0867127,0.4062611,0.0684316,0.054861,0.1031489,-0.1363665,0.0611437,0.0217362,0.0749429,-0.1294626,-0.1343119,0.3381435,-0.1678924,0.4091785,0.1673023,-0.446295,0.150434,-0.092418,0.2877473,-0.3666281,-0.3003953,0.0558439,0.0210011,-0.296282,-0.2523619,0.1130201,-0.1238563,0.0116902,0.001615,0.1261115,-0.2529001,-0.3732778,-0.1780407,-0.2143514,-0.1138614,0.3216463,0.095913,0.2562222,0.2717108,0.2007085,-0.1706199,-0.1388817,0.0477991,0.01572,0.1614111,0.0347749,-0.0367588,-0.1802343,-0.1429795,-0.2322851,0.2259207,-0.2881864,0.2112559,0.2609746,0.169947,-0.0344565,-0.388847,-0.0035322,-0.022997,0.141986,-0.0471335,-0.0923665,0.1685998,-0.030536,0.0955458,0.1223311,-0.1564808,-0.243684,0.3175958,0.0953341,0.2469183,0.1455197,-0.0540889,0.113088,-0.1802914,-0.103709,-0.0848726,0.4101623,0.0797207,0.1628439,-0.3732238,0.2137969,0.5710668,-0.2965204,-0.1106075,0.0210381,0.1281962,-0.4322936,0.1227151,0.3159343,-0.0488657,-0.0099294,0.1316138,0.2603276,-0.0842315,0.048778,-0.0688573,0.0166347,0.1283318,0.144926,0.0762304,0.2546673,0.2363268,0.1714602,-0.0233925,0.2392864,0.2401269,0.0042838,-0.0082475,0.1184894,-0.0463854,-0.2864081,-0.2995473,0.0686367,0.1497527,0.232605,0.1888607,0.1288451,-0.0031495,-0.0682961,-0.0158277,-0.1616177,-0.2264198,-0.2420585,0.051709,-0.2906622,0.1767064,0.3514208,0.3361468,-0.1518255,-0.1643004,-0.1071623,0.249247,0.0483679,0.2216264,0.0655513,-0.0945094,-0.1034214,-0.1029764,0.1073361,-0.0014387,-0.0749029,0.3548347,0.5685974,-0.607083,0.0460987,0.3019768,0.369289,0.0730474,0.4140517,-0.0548518,-0.4843231,0.0995808,0.1206727,0.3702303,0.0287266,0.0847857,0.3488482,-0.2143055,-0.2221493,0.0755316,-0.1666725,-0.0083229,0.154305,-0.2114435,0.0073031,0.222701,0.06775,-0.4807962,0.2227445,0.1279816,0.0413251,0.1679017,0.1596616,0.2862006,-0.2522736,-0.2027182,-0.0424968,-0.0529575,0.4089063,0.0328742,0.0584524,0.0033313,-0.1868681,-0.0953705,0.1816826,0.1339699,0.2821226,-0.1092944,0.3908712,-0.2325672,-0.0586002,0.1717899,0.2387981,0.0979824,0.0183737,0.1920859,-0.305425,-0.2846349,0.1415682,0.2007676,0.2306927,0.3123819,-0.2445008,-0.1890932,0.3112082,0.2199898,-0.0529428,0.2934878,0.0169987,-0.0952864,-0.306468,0.0819385,-0.0625269,0.1146071,-0.3277667,-0.1548214,0.1595457,-0.2343392,-0.29852,-0.2176762,0.218283,0.0927614,-0.2069121,-0.0481977,-0.2254321,0.2160374,0.2250553,-0.0325439,0.2436683,0.0964636,-0.2426666,-0.3122805,0.1540854,0.0358109,-0.3008306,-0.0831566,0.1497509,-0.3021975,-0.4392552,-0.3211545,-0.1971073,0.1133945,0.3816807,-0.1576781,0.1282855,0.1839604,-0.0348251,0.046849,0.1786421,-0.0056342,-0.0858566,0.0188365,0.1376239,0.0169215,-0.4220693,0.3868405,0.1640715,0.3039021,0.3154873,0.4662917,0.0904454,-0.0146912,0.0506756,-0.1969733,-0.1256606,-0.318577,-0.0540988,-0.2771246,0.5948141,0.0860193,-0.1321047,-0.0641687,-0.0081106,0.19887,-0.7907646,0.1500297,-0.1059202,-0.0856132,-0.5035291,-0.2286291,-0.1397741,-0.2292995,-0.4505576,0.0670522,0.1277769,-0.3709199,-0.0453278,-0.1533996,0.2976823,0.067929,-0.0298759,-0.3239065,0.190769,-0.0170423,-0.3021942,-0.2647989,0.1281981,0.1198651,-0.235925,0.0089356,0.427408,-0.1707412,-0.1238017,-0.1705218,0.0129871,0.2389321,0.182493,0.0711809,0.0241349,0.0747551,0.0518944,0.1411947,-0.0946839,-0.1382607,0.0893655,-0.1522935,0.0025351,-0.196191,-0.1072828,0.3833267,0.2293217,-0.0910862,-0.0765551,0.1577587,0.0526127,0.0961651,0.0334365,-0.0471445,0.0450129,-0.502666,0.0338645,0.0881078,0.099025,0.0755518,0.4099958,-0.4896285,0.1396474,0.1134579,0.0028504,-0.1184859,-0.0645904,0.17308,-0.3995651,-0.0725251,0.2825093,0.2156508,-0.0232181,-0.0749024,0.3190461,-0.0374386,-0.2113786,-0.1658626,0.0761413,-0.2939022,-0.0334094,-0.2034207,-0.1335618,0.2861569,0.0513059,0.0687477,0.1241963,-0.2199816,0.1563216,0.0432446,0.1391492,-0.0008835,-0.0323894,-0.0148672,0.1479312,-0.1203844,0.2270582,-0.1943555,0.0150092,0.0953496,0.2109267,0.0199227,-0.1688531,-0.047257,-0.0979346,0.1177347,0.1698706,-0.0351038,0.2243158,0.1237335,0.2362613,-0.2772255,0.0298303,0.1539591,0.0557066,0.1815648,0.1726494,0.0461731,0.1272777,-0.1872819,0.1537278,-0.13123,0.2334365,0.0082769,0.0599007,0.0430961,0.1322723,-0.1545002,-0.1186216,-0.0070953,-0.1125085,0.100952,-0.041366,0.2618124,-0.156087,-0.0399645,-0.2000916,0.1578449,0.2139891,-0.3572027,-0.1346394,-0.0938868,0.0140647,0.0553853,0.073371,-0.1094922,0.1265159,0.2554559,-0.0495107,0.1173761,-0.1007444,2.88e-05,-0.153943,0.1965592,0.1861559,-0.0392263,0.1889808,0.1159145,-0.0158439,-0.3635336,0.0358466,-0.3668625,-0.2004786,-0.0540767,-0.1178976,-0.0027499,-0.0641067,-0.0889017,0.1158952,0.1340443,0.05801,0.2063123,0.1663178,0.3981559,0.191959,0.0643594,0.0191374,0.1564785,-0.1616396,0.1410749,0.0017984,0.0914429,-0.0922964,0.0542012,-0.0393866,0.0098507,0.0646436,-0.1551549,-0.0877037,-0.0512697,0.071592,0.0395526,-0.19601,0.0152734,-0.2271169,-0.0647407,-0.1220165,0.2358008,0.3593013,-0.15934,-0.1921765,-0.0182595,0.0007441,0.1668724,0.0877711,-0.3943889,-0.1741102,0.1966974,0.001804,0.0264001,0.1991032,0.2462101,-0.1206882,-0.1717733,0.2304148,0.0562322,-0.0179324,-0.0161474,0.0477006,-0.2503675,-0.1469509,0.0836397,-0.1014859,0.2152705,0.0909943,0.0273991,0.1493505,0.0967603,-0.4122487,-0.12444,-0.2806887,0.2022398,-0.2031171,0.034107,0.1930703,0.5869716,0.0977535,0.2844584,0.1675453,0.1168009,-0.0328721,0.1809648,0.0123009,-0.2800159,0.1632661,-0.1115483,0.0523999,0.2464643,0.1603977,0.0801117,0.032123,-0.1475862,0.0154766,-0.0936745,0.3975942,0.2288067,0.1920529,-0.10445,-0.0214936,0.0434659,-0.352457,-0.1251964,0.1202168,0.2408595,-0.0683291,0.1162043],"b":[0.0932115,0.0814844,-0.0377786,0.108749,0.1740615,-0.0295952,0.0994422,0.0565646]},{"k":3,"c":6,"w":[0.0682913,-0.1121224,0.007943,-0.2785551,0.1772982,0.0741788,-0.1111209,0.0122893,-0.0472479,-0.0702449,0.0189591,0.0179,-0.2649013,-0.1035966,-0.0177061,-0.0481727,-0.1597826,-0.063119,0.231013,0.1638503,0.1231606,0.1039667,0.140573,0.1532709,-0.0594034,-0.0659992,0.0101998,-0.1223702,-0.0970926,-0.1973471,0.1124572,-0.3237575,0.0836558,0.142955,-0.0513535,0.0513888,-0.1341401,-0.2074682,0.0557763,-0.1442927,0.057813,-0.18474,-0.0190834,0.0693502,-0.1159433,0.3358526,-0.0022641,0.123351,-0.1555947,0.1163936,0.2808869,-0.0909642,0.1071827,0.2224642,0.2634194,0.1015061,0.0559621,-0.018635,0.3335817,0.0436925,0.078776,-0.2519723,0.0009828,0.0035925,-0.2022825,-0.0496221,-0.0335973,0.2600852,0.0120842,0.0537891,0.128897,-0.1168702,0.118248,-0.0103681,0.1064413,0.1717483,0.0183958,-0.1236866,-0.1087656,-0.3588086,-0.1849645,-0.2248696,-0.1475117,-0.124408,0.174682,0.1162796,0.2247347,0.0684203,0.2054155,-0.2701489,0.0054784,-0.1642433,-0.0906795,0.0194851,0.1272121,0.0273434,-0.2213029,-0.1064138,-0.1526537,-0.063071,-0.1281354,-0.0359687,-0.0160186,-0.0340101,-0.0889921,0.1595155,-0.0349959,0.1798549,0.429636,0.1859296,-0.1537613,-0.0809769,0.0357946,-0.1012071,-0.2775272,-0.0782096,0.0487815,-0.1007487,-0.1231492,0.0593398,0.0258368,-0.2430861,0.0537474,-0.3165046,-0.0979769,-0.2410595,-0.0193093,0.118464,0.0383294,-0.0803663,-0.0587523,0.0851736,0.1535044,0.2346524,0.1119819,-0.0174902,0.1444699,0.1103257,-0.0490329,0.1703202,0.1292641,0.0587283,-0.0832945,-0.1392177,-0.0132367,-0.1090281,0.105739,0.2219416,-0.0216738,0.0488151,-0.0388211,-0.0894177,-0.0929954,0.0393972,-0.050009,-0.0421824,0.0660434,-0.2279999,0.0725361,0.0148794,0.2595909,-0.4191195,0.2036139,-0.1102468,-0.0532453,0.0588635,-0.123429,0.0377947,0.1546288,0.0762058,0.0172822,0.1838519,0.0216089,-0.0023079,-0.1743204,-0.1482444,-0.0006825,0.0883526,-0.1383392,0.1617016,-0.3074022,0.2556968,-0.2252925,-0.0413777,-0.0457238,0.2413923,-0.1307401,0.0470026,-0.1611353,0.1761669,-0.0013078,-0.1751515,0.0974051,-0.0035908,0.3226652,-0.2761128,0.1031585,-0.1151617,0.0242032,0.0559102,-0.1009354,0.1830402,0.2359136,0.082415,0.1000997,-0.3820536,0.117699,-0.1493513,-0.0465251,-0.189357,-0.0273517,-0.05843,-0.0601743,0.0634987,-0.1692202,0.0348972,0.0484249,0.0738443,0.2908482,0.1004758,0.0250553,0.302548,-0.1694877,0.1752874,0.076366,-0.0331993,0.0361033,-0.0359328,-0.1454305,-0.1497942,-0.0943124,0.0606716,-0.1637289,-0.138708,-0.1304367,-0.1258892,-0.0147349,0.1848434,0.0659413,-0.0563045,0.0079741,-0.1494677,-0.1213419,-0.0036209,-0.075454,-0.1211319,0.036294,-0.0196164,0.1340038,-0.0220904,-0.094407,0.0529635,0.0549014,0.0395199,0.0543011,-0.2717547,0.093096,0.0519702,0.0849889,0.1189675,0.1023808,0.1670952,-0.2579723,0.0555195,-0.0405652,-0.0296465,-0.217514,-0.0970222,-0.1586369,-0.0148731,-0.0280568,-0.0420054,-0.1303808,0.0772873,-0.0062433,-0.1190176,0.3050108,-0.0913019,0.0310041,-0.0243035,-0.0601176,-0.1301715,-0.0782546,0.0891628,-0.0774938,0.034902,0.0560844,-0.2250386,0.0490852,-0.2988408,-0.1966026,-0.062918,0.0097733,-0.1109861,0.1048581,-0.0931584,0.0695033,0.0958583,-0.0591655,0.1062056,-0.0014129,0.1088929,-0.216348,0.16836,-0.1296783,0.1100172,0.0024135,0.2189905,0.1642162,0.1529773,-0.114675,0.112352,0.0699195,-0.1689526,-0.1269169,0.0327521,-0.15578,-0.0340122,0.0534724,0.34635,0.1976922,0.0040848,0.0893,-0.1185485,0.0677581,-0.2354757,-0.0831458,0.0373315,0.0453257,-0.2209262,0.0752978,-0.3718599,-0.0278944,-0.1236953,-0.1525247,-0.0242541,0.0825003,-0.0121642,-0.165748,-0.2477578,-0.103026,-0.4150659,-0.0558672,0.086906,-0.0861524,-0.0294406,-0.0970545,-0.1058941,-0.0979565,-0.2510903,0.078761,-0.1740828,-0.350582,-0.1555571,-0.0633919,0.0800427,0.1069286,0.1064054,0.1580648,0.0461016,-0.1757678,0.2096864,0.0476798,-0.0484946,0.1208204,0.089822,0.1719444,0.1659732,-0.0189668,-0.1526763,0.0297175,-0.3320712,0.0186418,-0.3025703,-0.0669359,-0.3301425,0.0120577,-0.2507289,-0.1500623,0.1754622,-0.1341929,-0.0612319,-0.0105537,0.1257626,-0.0154793,0.173783,0.1132809,0.156546,-0.1601906,0.2034011,-0.0653723,0.1938641,0.3216703,-0.1691881,0.0824254,0.2768114,-0.0912333,-0.3113517,-0.0381366,0.089188,-0.1399138,-0.228337,-0.0165406,0.0974695,-0.0639426,0.0514739,0.0579895,-0.0906122,0.0268089,-0.2829426,-0.0675532,0.1203405,0.0697542,-0.3233207,-0.1510292,-0.3384695,-0.0997265,-0.2882595,-0.2377136,-0.1593991,0.104892,0.0625136,0.0555268,0.063718,0.0203933,-0.2107304,-0.035947,-0.0831913,-0.0392547,-0.0373045,-0.0747987,-0.0003185,-0.2493149,-0.075377,-0.0211232,-0.1421148,-0.1074606,-1.77e-05,-0.1128497,0.0250186,0.2514176,-0.0108811,-0.2794384,-0.1376382,0.0929454,0.065749,-0.0697233,-0.1904745,-0.0899547,-0.0270351,-0.0740034,0.0144254,0.1267577,0.0754295,-0.0446462,-0.1103787,0.018428,-0.3236892,-0.0566797,-0.1654059,0.0165561,-0.2130908,-0.1537719,0.1224862,0.0907735,-0.0144712,-0.069624,0.0754161,-0.0829831,0.4272358,0.1594739,-0.071147,-0.0569096,0.2475598,0.2626816,0.395539,-0.0233749,-0.0072653,-0.050945,-0.1178847,-0.1029581,-0.0982083,-0.1665399,0.2586987,-0.3248836,0.0350227,-0.02568,-0.2001245,0.0486624,0.0462163,-0.0197099,0.0060971,-0.0407356,-0.1753606,0.1954861,0.0282973,0.1967024,-0.3687262,0.1631659,-0.1411493,-0.0951218,-0.1410127,-0.0487584,0.2589117,0.0877283,0.0659921,0.1033604,-0.3078333,0.2862639,-0.038919,-0.1616122,0.0464578,0.0796538,-0.0436794,0.1467548,0.0784875,-0.1855236,-0.1159186,0.0328915,0.0840013,-0.0213958,0.1812032,-0.1402824,-0.1059251,-0.1633103,-0.1254647,-0.031804,0.1096544,0.0796462,-0.015897,-0.1315863,0.0015649,0.0140252,-0.0500326,-0.0103887,0.1653984,-0.1380672,0.2254683,-0.2309298,-0.1536666,0.014761,-0.0612222,0.066832,-0.0883702,-0.0328011,-0.1661184,-0.1298156,0.0550485,-0.1182847,-0.0571672,-0.1287477,-0.0875274,0.1230348,-0.0097932,-0.0521212,-0.1451163,-0.1758002,0.2136789,0.2166503,0.2408163,0.1904206,0.074719,-0.0721927,-0.1119983,0.0781689,-0.0667782,0.0074619,0.1700431,-0.0616434,0.0201942,0.1201122,0.5547228,0.1501243,0.0644399,0.1805636,0.0587957,0.0663999,-0.2783453,-0.0950863,-0.0383969,0.1549765,-0.1789959,0.0810638,-0.1089087,-0.1851858,-0.2703686,-0.0077866,0.1444354,0.1533165,-0.0684234,0.0090808,-0.1744196,-0.0961561,0.0316691,0.1187561,0.2512672,0.0233266,0.0684778,-0.068004,-0.1293713,-0.2348439,-0.0536333,0.0620687,0.2285498,-0.0938817,0.0360671,-0.0893204,-0.0312959,-0.0220166,0.1668173,-0.0636084,-0.111173,-0.0630615,0.0239131,0.0934229,-8.89e-05,-0.1160537,-0.0044706,0.0634933,-0.0139259,-0.1905721,-0.0108476,0.0697536,-0.0195029,-0.0290198,-0.4971414,-0.1250296,-0.0361173,0.0324965,-0.2879491,-0.108278,0.0825107,0.0429825,0.1249726,-0.0706005,-0.0705754,0.0684523,0.1046534,0.1947529,-0.0232494,-0.105801,0.2667958,0.0911842,0.1782364,0.1042417,0.0856598,0.0877675,0.1537064,-0.0727979,-0.1060406,-0.1692675,0.0269572,-0.1166376,0.0925575,0.0434024,0.2355343,0.2065867,0.0444252,0.0689227,-0.1165302,0.040724,-0.1807997,-0.0049996,0.1345187,0.0044163,-0.2768069,-0.1147278,-0.2205677,-0.3192529,-0.0553302,-0.1016054,-0.0268066,0.0680375,0.0417464,0.0104865,0.0831799,0.1681172,0.0912159,0.0921895,-0.0096005,0.0171355,-0.007896,0.0809124,-0.1335963,-0.2012406,-0.0318869,0.1340167,-0.1831887,-0.1414675,0.0423393,-0.0613936,-0.0567162,-0.1240613,0.3467575,0.119708,0.0268471,-0.0144027,0.1354068,0.1271978,-0.2950492,0.1104458,0.0541965,0.007545,-0.0747629,0.2916815,0.1626566,-0.1459921,-0.0118355,-0.1333893,-0.1736893,0.0962474,-0.1760369,-0.0575348,-0.0966761,0.0326115,-0.000671,0.2039569,-0.2269283,-0.2452345,0.0264172,-0.1430398,0.1567121,0.0695082,0.1199793,-0.0464984,0.1784631,-0.0261996,0.1349405,-0.0035459,-0.1024649,-0.0511646,0.1015802,0.1608377,0.0323223,-0.1097433,-0.0375108,-0.0691031,0.0894525,-0.0110984,0.1693089,-0.0362554,-0.1441714,-0.0743115,0.1907461,-0.1085919,-0.0774732,0.0353064,0.1385396,0.0064849,-0.1517879,-0.1371087,-0.3121659,-0.1470478,0.0084904,0.0198216,-0.0084125],"b":[-0.032348,0.0170733,-0.0760509,0.1793905,-0.1197174,-0.1251408]},{"k":1,"c":3,"w":[-0.4943588,0.2744475,-0.1449009,-0.1288931,0.5998851,-0.9035633,-0.8041573,-0.2344899,-0.7146798,-0.1785697,0.3269441,0.0583907,-1.4861146,-0.5058183,0.1789814,0.466833,-0.8291488,-0.3741397],"b":[0.0014624,0.0245987,-0.1152785]}]}
// A small U-Net for broad lighting. Inputs are in object-normalized camera
// coordinates so neither zoom nor a change in canvas size shifts the light.
for(const l of lightNet.layers){ l.w=Float32Array.from(l.w);l.b=Float32Array.from(l.b); }
const lightBanks=new Map();
function lightingMemory(key,n){
  if(!lightBanks.has(key))lightBanks.set(key,new Float32Array(n));
  return lightBanks.get(key);
}
function conv(idx,v,N,C){
  const {w,b,k,c}=lightNet.layers[idx],half=k>>1;
  const out=lightingMemory(idx,N*N*c);
  for(let y=0,d=0;y<N;y++)for(let x=0;x<N;x++,d+=c){
    for(let j=0;j<c;j++)out[d+j]=b[j];
    for(let u=0;u<k;u++){
      let row=y+u-half;
      if(row<0||row>=N)continue;
      let first=Math.max(0,half-x),end=Math.min(k,N+half-x);
      let h=(u*k+first)*C*c,base=(row*N+x+first-half)*C;
      let stop=base+(end-first)*C;
      for(let pos=base;pos<stop;pos++){
        let f=v[pos];for(let j=0;j<c;j++)out[d+j]+=w[h++]*f;
      }
    }
    if(idx!==4)for(let j=0;j<c;j++)if(out[d+j]<0)out[d+j]*=.09;
  }
  return out;
}
function lightForward(input){
  const enc=conv(0,input,48,4),pool=lightingMemory('pool',24*24*6);
  for(let y=0,t=0;y<24;y++)for(let x=0;x<24;x++)for(let j=0;j<6;j++){
    const i=(96*y+x*2)*6+j;
    pool[t++]=(enc[i]+enc[i+6]+enc[i+288]+enc[i+294])*.25;
  }
  const dec=conv(2,conv(1,pool,24,6),24,8),joined=lightingMemory('merge',48*48*14);
  for(let y=0,t=0,d=0;y<48;y++)for(let x=0;x<48;x++){
    let i=((y>>1)*24+(x>>1))*8;
    for(let j=0;j<6;j++)joined[t++]=enc[d++];
    for(let j=0;j<8;j++)joined[t++]=dec[i++];
  }
  return conv(4,conv(3,joined,48,14),48,6);
}
function lightTexture(data,n,extent,rot,radius){
  const input=lightingMemory('in',48*48*4);
  const D=48/2.3;
  for(let y=0,t=0;y<48;y++)for(let x=0;x<48;x++){
    input[t++]=0;input[t++]=0;input[t++]=(x-23.5)/D;input[t++]=(y-23.5)/D;
  }
  // Rasterize a soft silhouette / depth proxy in a fixed-size buffer.
  for(let i=16;i<=(n*16);i+=16){
    const x=data[i]/extent,y=data[i+1]/extent,z=data[i+2]/extent;
    const r=data[i+3]*radius/extent;
    const u=(rot[0]*x+rot[3]*y+rot[6]*z)*D+23.5;
    const v=(rot[1]*x+rot[4]*y+rot[7]*z)*D+23.5;
    const h=(rot[2]*x+rot[5]*y+rot[8]*z+r)*.5+.5;
    const R=r*D+1.35;
    for(let yy=Math.max(0,Math.ceil(v-R));yy<=Math.min(47,v+R);yy++){
      for(let xx=Math.max(0,Math.ceil(u-R));xx<=Math.min(47,u+R);xx++){
        const d=Math.sqrt((xx-u)**2+(yy-v)**2)-r*D;
        if(d>1.35)continue;
        const j=(yy*48+xx)*4,f=Math.min(1,(1.35-d)/1.57);
        input[j+1]=Math.max(input[j+1],f);
        input[j]=Math.max(input[j],(h-.11*Math.max(0,d)**2)*Math.min(1,2.2*f));
      }
    }
  }
  const out=lightForward(input),bytes=new Uint8ClampedArray(48*48*4);
  for(let i=0,k=0;i<bytes.length;i+=4){
    for(let c=0;c<3;c++)bytes[i+c]=255*out[k++];
    bytes[i+3]=255;
  }
  return new Uint8Array(bytes.buffer);
}


function okLab(c){
  const [r,g,b]=c.map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
  const l=Math.cbrt(.41222147*r+.53633254*g+.05144599*b);
  const m=Math.cbrt(.2119035*r+.68069955*g+.10739696*b);
  const s=Math.cbrt(.08830246*r+.28171884*g+.6299787*b);
  return [.21045426*l+.79361779*m-.00407205*s,1.9779985*l-2.4285922*m+.4505937*s,.025904*l+.78277177*m-.80867577*s];
}

function lightStrength(count){
  return count>5000 ? .49 : count<500 ? .27 : .38;
}

// 04 Ribbon. Bake the pigment and the stepped silhouette into a molecular
// coordinate system once per structure. Only the camera moves during a turn.
const Ribbon=(()=>{
  const plus=(a,b)=>a.map((v,k)=>v+b[k]), minus=(a,b)=>a.map((v,k)=>v-b[k]);
  const times=(a,s)=>a.map(v=>v*s);
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const length=a=>Math.sqrt(dot(a,a));
  const unit=a=>times(a,1/Math.max(1e-8,length(a)));
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const reject=(v,n)=>minus(v,times(n,dot(v,n)));
  const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
  function smooth(l,h,x){
    const t=clamp((x-l)/(h-l),0,1);
    return t*t*(3-2*t);
  }
  function middle(points){
    const lo=[Infinity,Infinity,Infinity],hi=lo.map(v=>-v);
    for(const p of points)for(let k=0;k<3;k++){
      lo[k]=Math.min(lo[k],p[k]);hi[k]=Math.max(hi[k],p[k]);
    }
    return times(plus(lo,hi),.5);
  }
  function interpolate(points,t,a,b){
    const i=clamp(Math.floor(t),a,b-1),f=t-i;
    const A=points[Math.max(i-1,a)],B=points[i],C=points[i+1],D=points[Math.min(i+2,b)];
    return B.map((y,j)=>{
      const x=A[j],z=C[j],w=D[j];
      return y+.5*f*(z-x+f*(2*x-5*y+4*z-w+f*(3*(y-z)+w-x)));
    });
  }

  // Gallery residues have elements and ordered coordinates but no atom names.
  // ribbon.json contains inclusive, zero-based ranges in the displayed CA trace.
  function trace(model,view){
    const id=model.galleryID||'',ref=ribbonRanges[id];
    const roll=({'1EMA':-21,'2ZTA':-22,'1CAG':-25,'6XRY':-24}[id]||0)*Math.PI/180;
    const u=Math.cos(roll),v=Math.sin(roll);
    const rows=[],ca=[],carbonyl=[],ss=[],chain=[],groups=[],all=[];
    for(const atom of model.atoms){
      const [x,y,z]=atom.xyz;
      const X=x*view[0]+y*view[3]+z*view[6],Y=-(x*view[1]+y*view[4]+z*view[7]);
      const p=[u*X-v*Y,v*X+u*Y,x*view[2]+y*view[5]+z*view[8]];
      (rows[atom.res]??=[]).push({...atom,p});
      if(id==='1EMA')all.push(p);
    }
    function append(a,c,o){
      if(!a)return;
      ca.push(a.p);chain.push(a.polymer);
      carbonyl.push(c&&o?minus(o.p,c.p):null);
      ss.push(a.ss||'');
    }
    rows.forEach((row,i)=>{
      const first=row[0],name=first.resName;
      const get=key=>row.find(a=>a.atomName===key);
      if(ref){
        const code=row.slice(0,4).map(a=>a.element).join('');
        if(code==='NCCO'){append(row[1],row[2],row[3]);return;}
        if(id==='1EMA'&&i===63)for(const j of [1,10,11])append(row[j]);
        else if(id==='1ATP'&&i===182){append(row[1],row[9],row[10]);return;}
        else if(id==='1FHA'&&(code==='CCO'||code==='NCC')){append(row[code==='CCO'?0:1]);return;}
        else if(['1DPX','1TEN','2JU4','2ZTA'].includes(id))return;
      }else if(name==='CRO'){
        for(const key of ['CA1','CA2','CA3'])append(get(key));
      }else{
        const a=get('CA');
        if(a&&a.element==='C'&&(!a.isHet||get('N')||/^(MSE|SEC|SEP|TPO|PTR|HYP)$/.test(name))){
          append(a,get('C'),get('O'));return;
        }
        if(!first.isHet)return;
      }
      groups.push(row);
    });
    if(ref&&ca.length!==ref.count)throw Error('Ribbon annotation does not match '+id);
    const center=middle(id==='1EMA'?all:ca.length?ca:groups.flat().map(a=>a.p));
    if(id==='1EMA'){center[0]-=.075;center[1]-=.075;}
    for(const p of new Set([...ca,...groups.flat().map(a=>a.p)])){
      for(let j=0;j<3;j++)p[j]-=center[j];
    }
    const ranges=ref||classify(ca,chain,ss);
    return {id,ca,carbonyl,groups,...ranges};
  }

  // Respect PyMOL/PDB secondary structure. For unannotated CA traces,
  // approximate local turns and extended runs without bridging chain breaks.
  function classify(ca,chain,ss){
    const chains=[],helices=[],strands=[];
    const dist=(i,j)=>length(minus(ca[i],ca[j]));
    for(let i=0;i<ca.length;i++){
      if(!i||chain[i]!==chain[i-1]||dist(i,i-1)>4.65||dist(i,i-1)<1)
        chains.push([i,i]);
      else chains[chains.length-1][1]=i;
    }
    for(const [a,b] of chains){
      if(!ss.slice(a,b+1).some(Boolean)){
        for(let i=a;i+3<=b;i++){
          const d=dist(i,i+3);
          if(d>4.5&&d<6.45&&dist(i,i+2)<6.08)ss[i+1]=ss[i+2]='H';
          if(d>9.15&&dist(i,i+2)>6.35)ss[i+1]=ss[i+2]='S';
        }
      }
      for(let i=a,j;i<=b;i=j){
        for(j=i+1;j<=b&&ss[j]===ss[i];j++);
        if(ss[i]==='S'&&j-i>=2)strands.push([i,j-1]);
        if(ss[i]==='H'&&j-i>=3)helices.push([i,j-1]);
      }
    }
    return {chains,helices,strands};
  }

  // One short per occupied cell: nearest sample in the high bits, pigment
  // index in the low bits. Emit only faces that border empty space.
  class Volume{
    constructor(pitch,bounds){
      this.pitch=pitch;
      this.off=Math.ceil(bounds/pitch)+2;
      this.n=this.off*2;
      this.grid=new Uint16Array(this.n**3);
      this.used=[];
    }
    cell(x){return Math.floor(x/this.pitch)+this.off;}
    coord(x){return (x-this.off+.5)*this.pitch;}
    put(i,score,colour){
      if(!this.grid[i])this.used.push(i);
      this.grid[i]=Math.min(2047,score)*32+colour+1;
    }
    faces(colourMask=31){
      const {n,off,grid,used}=this,step=[-1,1,-n,n,-n*n,n*n];
      let data=new Int16Array(Math.max(100,used.length*8)),i=0,radius=0;
      for(const q of used){
        const x=q%n-off,y=Math.floor(q/n)%n-off,z=Math.floor(q/(n*n))-off;
        const col=(grid[q]&colourMask)-1;
        radius=Math.max(radius,Math.hypot(Math.abs(x+.5)+.5,Math.abs(z+.5)+.5),Math.abs(y+.5)+.5);
        for(let k=0;k<6;k++)if(!grid[q+step[k]]){
          if(i===data.length){const grown=new Int16Array(i*2);grown.set(data);data=grown;}
          data[i++]=x;data[i++]=y;data[i++]=z;data[i++]=col*6+k;
        }
      }
      return {data:data.subarray(0,i),radius:radius*this.pitch};
    }
  }

  function directions(m,back){
    const {ca,carbonyl,helices,strands}=m,axis=[],strand=[],helix=[];
    for(const [index,[a,b]] of strands.entries()){
      for(let i=a;i<=b;i++){
        strand[i]=index;
        const tangent=unit(minus(back[Math.min(b,i+1)],back[Math.max(a,i-1)]));
        const raw=carbonyl[i]||cross(tangent,ca[i]);
        let w=unit(reject(raw,tangent));
        if(i>a&&dot(w,axis[i-1])<0)w=times(w,-1);
        axis[i]=w;
      }
      const smooth=[];
      let sign=0;
      for(let i=a;i<=b;i++){
        let w=[0,0,0];
        for(let j=-3;j<=3;j++)w=plus(w,times(axis[clamp(i+j,a,b)],Math.exp(-j*j/2.2)));
        smooth[i]=unit(w);
        sign+=dot(cross(w,minus(back[Math.min(b,i+1)],back[Math.max(a,i-1)])),ca[i]);
      }
      for(let i=a;i<=b;i++)axis[i]=times(smooth[i],sign<0?-1:1);
    }
    for(const [index,[a,b]] of helices.entries()){
      const center=i=>{
        let p=[0,0,0];
        for(let j=-5;j<=5;j++)p=plus(p,times(ca[clamp(i+j,a,b)],Math.exp(-j*j/3.81)));
        return p;
      };
      for(let i=a;i<=b;i++){
        helix[i]=index;
        axis[i]=unit(minus(center(Math.min(i+1,b)),center(Math.max(a,i-1))));
      }
    }
    return {axis,strand,helix};
  }

  function sweep(m,V,span,depth){
    const {id,ca,chains,helices,strands}=m,gfp=id==='1EMA';
    const scale=clamp(.895+span*.00171,.94,1.12);
    const width=gfp?1.685:1.685*scale,thick=gfp?.76:.76*scale;
    const loop=({'1EMA':.95,'1CAG':1.36,'6XRY':1.34,'2JU4':1.34,'1IGT':1.18})[id]||.943*scale;
    const back=ca.slice(),kind=[];
    for(const [a,b] of helices)for(let i=a;i<=b;i++)kind[i]=1;
    for(const [a,b] of strands)for(let i=a;i<=b;i++)kind[i]=2;
    for(const [a,b] of chains){
      for(let pass=0;pass<3;pass++){
        const src=back.slice(a,b+1);
        for(let i=a;i<=b;i++){
          if(pass&&(i===a||i===b))continue;
          const w=kind[i]===2?(pass?.168:.255):(!gfp&&kind[i]===1?(pass?.015:.046):(pass?.046:.162));
          const j=i-a;
          back[i]=plus(times(src[j],1-2*w),times(plus(src[j-1]||src[j],src[j+1]||src[j]),w));
        }
      }
    }
    const {axis,strand,helix}=directions(m,back);
    const shade=[.05,-.068,.087,-.049,.077,-.055,.084,-.062,.085,-.065,.044];
    const barrel=unit([-.106546,1,.279064]),h=V.pitch,n=V.n;
    for(const [chain,[a,b]] of chains.entries()){
      const path=t=>a===b?ca[a]:interpolate(back,clamp(t,a,b),a,b);
      const steps=clamp(Math.ceil(6.5/h),6,32);
      for(let k=0;k<=(b-a)*steps;k++){
        const t=k/steps+a,phase=t+(gfp?2:0),p=path(t),[x,y,z]=p;
        const T=a===b?[1,0,0]:unit(minus(path(t+.105),path(t-.105)));
        const normal=gfp?unit(reject(minus(p,[.25777,0,-.04804]),barrel)):unit(p);
        const j=Math.round(t),s=strand[j],l=helix[j];
        const S=s!=null&&strands[s],H=l!=null&&helices[l];
        const beta=S&&t>=S[0]-.25&&t<=S[1]+.25;
        const hel=H&&t>=H[0]-.25&&t<=H[1]+.25;
        const ribbon=beta||(!gfp&&hel);
        let W=cross(T,normal);
        if(ribbon&&!gfp){
          const [start,end]=beta?S:H;
          W=reject(interpolate(axis,clamp(t,start,end),start,end),T);
        }
        if(length(W)<.001)W=cross(T,Math.abs(T[0])<.9?[1,0,0]:[0,1,0]);
        W=unit(W);
        const N=unit(cross(W,T));
        let w=loop,d=loop,flare=0;
        if(beta){
          const u=S[1]+.25-t,tip=Math.min(1.77,(S[1]-S[0]+.5)*.51);
          flare=1-smooth(tip-.02,tip+.02,u);
          w=loop+(width-loop)*smooth(0,.52,t-S[0]+.25);
          w=w*(1-flare)+flare*((width*1.72-.12)*Math.min(1,u/tip)+.12);
          d=thick;
        }else if(hel){
          const f=smooth(0,.64,Math.min(t-H[0]+.25,H[1]+.25-t));
          w=gfp?loop*1.13:loop+(1.635*scale-loop)*f;
          d=gfp?w:loop+(.68*scale-loop)*f;
        }
        const light=Math.max(dot(N,[-.42,-.45,.78]),dot(N,[.47,-.39,-.78]));
        const alt=beta?shade[s%11]:hel?shade[(l+3)%11]*.78:0;
        const grain=.46*Math.sin(.41*x+.32*y+.21*z)+.29*Math.sin(.61*y-.34*x+.38*z)+.19*Math.sin(.85*x+.87*y-.62*z);
        const base=.442+.179*light+alt-.0065*y/depth+.035*Math.sin(phase*.79)+.018*grain+(gfp?0:.018+.04*Math.sin(chain*2.7));
        const bias=.443-.0037*y/depth+.042*Math.sin(.69*phase)+(hel?.043:0)+(gfp?0:.057*Math.cos(2.6*chain));
        const radius=Math.ceil((Math.max(w,d)+.39)/h)+1;
        const X=V.cell(x),Y=V.cell(y),Z=V.cell(z);
        for(let iz=Z-radius;iz<=Z+radius;iz++)for(let iy=Y-radius;iy<=Y+radius;iy++){
          const dy=V.coord(iy)-y,dz=V.coord(iz)-z,proj=dy*T[1]+dz*T[2];
          for(let ix=X-radius;ix<=X+radius;ix++){
            const dx=V.coord(ix)-x,along=Math.abs(dx*T[0]+proj);
            if(a!==b&&along>Math.max(.26,h*.57))continue;
            const u=(dx*W[0]+dy*W[1]+dz*W[2])/w,f=(dx*N[0]+dy*N[1]+dz*N[2])/d;
            const distance=ribbon?Math.max(Math.abs(u),Math.abs(f))+.34*Math.max(0,Math.abs(u)+Math.abs(f)-1.68):
              Math.sqrt(u*u+f*f+(a===b?along*along:0));
            if(distance>1)continue;
            const index=(iz*n+iy)*n+ix,score=Math.round((distance+5.3*along)*380);
            if(V.grid[index]&&score>=(V.grid[index]>>5))continue;
            let tone;
            if(ribbon){
              tone=base+.134*(smooth(-.85,.64,u)-.5)+.083*flare+.060*(1-f*f);
              if(flare>.8&&f>.28)tone+=.087;
              if(f<-.35)tone=.155+.27*tone;
              if(Math.abs(u)>.79)tone+=u>0?.13:-.225;
              if(f<.58&&Math.abs(u)>.52)tone-=.127;
            }else{
              const key=Math.max(-.45*dx-.58*dy+.65*dz,.44*dx-.56*dy-.63*dz);
              tone=bias+(.244*key+.118*(dx*normal[0]+dy*normal[1]+dz*normal[2]))/Math.max(.001,Math.sqrt(dx*dx+dy*dy+dz*dz));
            }
            V.put(index,score,tone<.215?0:tone<.36?1:tone<.51?2:tone<.68?3:tone<.845?4:5);
          }
        }
      }
    }
  }

  // Geometry is shared between Copper and Jade. Only the metal ramp changes.
  // Slot 0..5 is the backbone, 6..10 the rim, 11..14 the small ion highlights.
  const ramps={
    copper:['#393042','#76504c','#b7805e','#e2ad71','#ffdd9d'],
    jade:['#33394c','#3e6567','#669180','#c3c698','#f8dfa1']
  };
  const amber=['#9d503c','#dc7546','#ffac5d','#ffde96'];
  const ocean=['#25253e','#30455a','#3e6f73','#649888','#a3c3a6','#e5ddb0'];
  const metalFields=style=>ramps[style].map((_,i)=>style+i);
  const amberFields=amber.map((_,i)=>'amber'+i);
  const fields={...Object.fromEntries(amberFields.map((k,i)=>[k,amber[i]]))};
  for(const [style,ramp] of Object.entries(ramps)){
    metalFields(style).forEach((k,i)=>fields[k]=ramp[i]);
  }
  function colours(o){
    const material=o.ligands==='jade'?'jade':'copper';
    return [...keys.map(k=>o[k]),...[...metalFields(material),...amberFields].map(k=>o.paint[k]||fields[k])];
  }

  function decorate(m,V){
    const {pitch:h,n}=V;
    function sample(c,r,fn){
      const size=Math.ceil(r/h),[x,y,z]=c.map(t=>V.cell(t));
      for(let i=x-size;i<=x+size;i++)for(let j=y-size;j<=y+size;j++)for(let k=z-size;k<=z+size;k++){
        const d=[V.coord(i)-c[0],V.coord(j)-c[1],V.coord(k)-c[2]];
        if(dot(d,d)<=r*r)fn(d,(k*n+j)*n+i);
      }
    }
    function rod(a,b,r,slot,priority=0){
      const line=minus(b,a),den=dot(line,line),mid=times(plus(a,b),.5);
      sample(mid,r+Math.sqrt(den)/2,(d,i)=>{
        const q=den?minus(d,times(line,clamp(dot(d,line)/den,-.5,.5))):d;
        const t=length(q)/r;
        if(t>1)return;
        const score=Math.round((2-priority+t)*300);
        if(V.grid[i]&&score>=V.grid[i]>>5)return;
        const normal=unit(q);
        let v=Math.max(dot(normal,[-.44,-.78,.44]),dot(normal,[.38,-.81,-.4]));
        if(slot!==11)v=.5*v+.24;
        V.put(i,score,slot+(v<-.16?0:v<.32?1:v<.78?2:3));
      });
    }
    // A flat four-lobed heme glyph in the plane of the four coordinating N atoms.
    // It intentionally omits side groups and is not a bond diagram.
    function heme(c,nitrogens){
      const u=unit(minus(nitrogens[0].p,c));
      const v=unit(nitrogens.map(a=>minus(a.p,c)).sort((a,b)=>Math.abs(dot(a,u))-Math.abs(dot(b,u)))[0]);
      const normal=unit(cross(u,v));
      if(length(normal)<.9)return false;
      sample(c,5.25,(delta,i)=>{
        const d=reject(delta,normal),r=length(d),a=Math.abs(dot(delta,normal));
        if(r<2.1||r>5.19||a>.61)return;
        const N=unit(d),sector=Math.atan2(dot(N,u),dot(N,v))*2/Math.PI;
        const align=Math.abs(sector-Math.round(sector));
        const outer=4.62-.98*clamp((align-.16)*3.1,0,1),inner=2.39+.32*align;
        if(r>outer||r<inner)return;
        const side=dot(N,[-.46,-.72,.35]);
        let ix=side>-.12?2:1;
        if(align<=.16)ix++;
        if(r>outer-.39)ix=side>.27?4:side>-.2?2:0;
        if(r<inner+.34)ix=side<-.25?3:1;
        if(a>.43&&align>.14)ix=Math.max(0,ix-1);
        V.put(i,0,6+ix);
      });
      rod(c,c,1.235,11,2);
      return true;
    }
    const singles=[];
    for(const group of m.groups){
      const iron=group.find(a=>a.element==='FE');
      if(iron){
        const N=group.filter(a=>a.element==='N'&&length(minus(a.p,iron.p))<2.6);
        if(N.length===4&&heme(iron.p,N))continue;
      }
      const core=group.filter(a=>/^(C|N|O|P|S|F|CL|BR|I|B|SE)$/.test(a.element));
      const metal=group.filter(a=>!/^(C|N|O|P|S|F|CL|BR|I|B|SE)$/.test(a.element));
      for(const {p} of metal){
        const r=Math.max(h,.96);
        rod(p,p,r,6,1);
        rod(p,p,.76*r,11,2);
      }
      if(core.length===1){singles.push(core[0]);continue;}
      // Short local sticks for the ring and linker skeleton. Spatial bins
      // keep large nonstandard groups linear in the usual sparse case.
      const bins=new Map(),edges=[],degree=new Uint32Array(core.length);
      for(const [i,a] of core.entries()){
        const [x,y,z]=a.p.map(v=>Math.floor(v/2.1));
        for(let l=x-1;l<=x+1;l++)for(let j=y-1;j<=y+1;j++)for(let k=z-1;k<=z+1;k++){
          for(const b of bins.get(l+','+j+','+k)||[]){
            const d=length(minus(a.p,core[b].p));
            if(d<.8||d>(/[PS]/.test(a.element+core[b].element)?2.05:1.82))continue;
            edges.push([i,b]);degree[i]++;degree[b]++;
          }
        }
        const key=x+','+y+','+z;
        if(!bins.has(key))bins.set(key,[]);
        bins.get(key).push(i);
      }
      const chromophore=group[0].resName==='CRO'||m.id==='1EMA';
      for(const [i,j] of edges){
        if(core.length>6&&edges.length>5&&(degree[i]===1||degree[j]===1))continue;
        rod(core[i].p,core[j].p,Math.max(h,chromophore?.54:.47),chromophore?8:6);
      }
      core.forEach(({p,element},i)=>{
        if(element==='P'||!degree[i]||(chromophore&&element==='O'))rod(p,p,Math.max(.56,h),11,1);
      });
    }
    for(const {p} of singles)rod(p,p,Math.max(.64,h),11,1);
  }

  // Small molecules use the same voxel grid, palette and stepped lighting as
  // the protein print. Keep every visible atom and the actual bond geometry.
  function smallPrint(model,view){
    const R=model.extent,pitch=R/91,V=new Volume(pitch,R+.25);
    const turn=p=>[0,1,2].map(k=>(k===1?-1:1)*(p[0]*view[k]+p[1]*view[k+3]+p[2]*view[k+6]));
    function fill(a,b,r,element){
      const d=minus(b,a),dd=dot(d,d);
      const slot=model.elementPalette&&element?cpkIndex(element):0;
      const lo=a.map((x,k)=>V.cell(Math.min(x,b[k])-r));
      const hi=a.map((x,k)=>V.cell(Math.max(x,b[k])+r));
      for(let z=lo[2];z<=hi[2];z++)for(let y=lo[1];y<=hi[1];y++)for(let x=lo[0];x<=hi[0];x++){
        const i=(z*V.n+y)*V.n+x;
        const q=[V.coord(x)-a[0],V.coord(y)-a[1],V.coord(z)-a[2]];
        const v=dd?minus(q,times(d,clamp(dot(q,d)/dd,0,1))):q;
        if(dot(v,v)>r*r)continue;
        const n=unit(v);
        const light=Math.max(dot(n,[-.44,-.64,.63]),dot(n,[.42,-.64,-.63]));
        const tone=clamp(.37+.54*light+.07*Math.abs(n[2]),0,.999);
        let ink=Math.floor(tone*6);
        if(model.elementPalette)ink+=slot*6;
        else if(!element)ink=1+Math.floor(tone*4);
        else if(element==='O')ink=11+Math.floor(tone*4);
        else if(/^[HD]$/.test(element))ink=3+Math.floor(tone*3);
        else if(element!=='C')ink=6+Math.floor(tone*5);
        V.put(i,0,ink);
      }
    }
    for(const {a,b,r} of model.rods)fill(turn(a),turn(b),Math.max(pitch*.8,r));
    for(const atom of model.atoms){
      const p=turn(atom.xyz);
      fill(p,p,atom.radius,atom.element);
    }
    // This grid has no priority scores. Use the high bits for additional inks.
    return {body:V.faces(65535).data,ligand:new Int16Array(),span:R/.445,pitch,depth:R/14};
  }

  function build(model,view){
    if(model.small)return smallPrint(model,view);
    const m=trace(model,view);
    let r=0;
    for(const [x,y,z] of [...m.ca,...m.groups.flat().map(a=>a.p)])r=Math.max(r,Math.hypot(x,z),Math.abs(y));
    const gfp=m.id==='1EMA';
    const span=gfp?59.5:(r+2.9)*2/.831,depth=clamp(span/59.5,.54,3.8);
    const pitch=gfp?.314:Math.max((r+9)/211,clamp(span/202,.20,.508));
    const grid=new Volume(pitch,r+9);
    sweep(m,grid,span,depth);
    const body=grid.faces();
    for(const i of grid.used)grid.grid[i]=0;
    grid.used.length=0;
    decorate(m,grid);
    const ligand=grid.faces();
    const radius=Math.max(body.radius,ligand.radius,1);
    return {pitch,depth,body:body.data,ligand:ligand.data,span:gfp?59.5:2*radius/.85};
  }
  return {build,trace,colours,fields,metalFields,amberFields,ocean};
})();

// The transition colours for the Reef palette used in the two print finishes.
// Other pigments fade towards a lighter version of the user's chosen colour.
const reef = ['#e0b57c','#d85b35','#24786f'];
const transition = ['#ffdb98','#f78961','#49aca0'];
function transitionColour(key,i){
  return key.toLowerCase()===reef[i]?rgb(transition[i]):rgb(key).map(v=>v+.36*(1-v));
}

const sets={
  'Glint Pixel':['#e0b57c','#d85b35','#24786f','#211c17','#ffbf43','#fbf8ef'],
  'Indigo':['#d0cded','#515eb1','#e68360','#13172c','#efbe4b','#f2f1f8'],
  'Jade':['#dbdbad','#87ba88','#195758','#102929','#ffb673','#f4f4e9'],
  'Oxide':['#d1a493','#ae4240','#444e70','#231f29','#fbc796','#f5ede6'],
  'Night print':['#ebc789','#c47584','#439a9f','#211c33','#ffe798','#142328'],
  'Graphite':['#d8d6cc','#999994','#565e5e','#181a18','#d8cc99','#faf9f4']
};
// Seam, positive pigment, negative pigment, key, accent, paper.
const pigments={
  'Vermilion · Teal':['#f9bd5e','#dd3220','#087571','#10231f','#ffac38','#f8f0dd'],
  'Rose · Indigo':['#ffac80','#eb426a','#3939a0','#231e49','#ffa538','#fff2e4'],
  'Saffron · Cobalt':['#ede8cc','#ee9214','#1547b7','#13244c','#e94a29','#edefee'],
  'Quince · Pine':['#ffd692','#db991d','#28563e','#162f23','#e86127','#f4f0d7'],
  'Jade · Plum':['#ffc372','#46b997','#833b74','#241b37','#ff805d','#eae6ed'],
  'Chalk · Graphite':['#bac0bb','#d8cdbc','#454c55','#181a20','#e44a27','#f2f0eb']
};
const labels={sand:'I',coral:'II',teal:'III',ink:'Outline',gold:'Foil',paper:'Paper'};
const keys=Object.keys(labels);

// Store only explicit overrides. Keep the original shader's precision until
// the user edits a swatch, including the fractional values between 8-bit codes.
const stock={
  cream:[1,.945,.812], shadeTint:[.52,.46,.44], warmth:[.05,.024,0],
  risoA:[.108,.203,.70], risoB:[1,.165,.485], risoSheet:[.978,.947,.877],
  screenA:[.21,.105,.03], screenB:[.01,.21,.115],
  keyInk:rgb('#131f2b'), rasterSheet:rgb('#f5c152'), disc:rgb('#ffe4a0'),
  litPaper:rgb('#fdf4cc'), glossTint:[1,.815,.32], glossCore:[1,.982,.866]
};
const fades=['fade0','fade1','fade2'];
const isHex=s=>typeof s==='string'&&/^#[a-f0-9]{6}$/i.test(s);
function readMap(input){
  const out=Object.create(null);
  for(const [k,v] of Object.entries(input||{}))if(isHex(v))out[k]=v.toLowerCase();
  return out;
}
function readPalette(s,press=0){
  const o=s&&typeof s==='object'?s:{};
  const colours=Object.fromEntries(keys.map((k,i)=>[k,isHex(o[k])?o[k].toLowerCase():(press===4?pigments['Vermilion · Teal']:press===3?Ribbon.ocean:sets['Glint Pixel'])[i]]));
  const paint={};
  for(const k of [...Object.keys(stock),...Object.keys(Ribbon.fields),...fades,'background']){
    if(isHex(o.paint?.[k]))paint[k]=o.paint[k].toLowerCase();
  }
  return {...colours,paint,showDisc:o.showDisc!==false,showGrain:o.showGrain!==false,
          overrides:readMap(o.overrides),remap:readMap(o.remap)};
}
function readPalettes(s){
  // Legacy styles use one flat palette. Each finish gets an independent copy.
  return [0,1,2,3,4].map(i=>readPalette(s.palettes?.[i]??(i>=3?null:s),i));
}
function forPress(o,press=o.press){
  const saved=press===o.press?null:o.profiles?.[press];
  return {...o,...saved,...o.palettes[press],press};
}
function transitionRGB(o,i){
  const key=o[keys[i]];
  if(!o.press)return rgb(o[keys[(i+1)%3]]);
  return transitionColour(key,i);
}
// The molecule sits on the dark half of the Raster print. The ink swatch
// remains gold. A saved stock or background takes precedence on either side.
function darkStock(o,small){
  return small&&o.press===2&&o.atomColours==='style'&&!o.paint.rasterSheet&&!o.paint.background;
}
function paperRGB(o,small=false){
  if(o.paint.background)return rgb(o.paint.background);
  if(o.press===3)return rgb('#f8f7f3');
  const p=rgb(o.paper);
  if(!o.press||o.press===4)return p;
  const sheet=o.press===1?'risoSheet':'rasterSheet';
  const base=darkStock(o,small)?rgb('#152635'):o.paint[sheet]?rgb(o.paint[sheet]):stock[sheet];
  const amount=o.pressInk*o.pressMix;
  const coverage=o.press===2?amount*(2-amount):amount;
  return p.map((v,i)=>v+(base[i]-v)*coverage);
}
function swatch(o,k,small=false){
  if(k==='background')return hex(paperRGB(o,small));
  if(keys.includes(k))return o[k];
  if(o.paint[k])return o.paint[k];
  if(k==='disc'&&darkStock(o,small))return '#203a4b';
  if(Ribbon.fields[k])return Ribbon.fields[k];
  if(fades.includes(k))return hex(transitionRGB(o,fades.indexOf(k)));
  return hex(stock[k]);
}
function applyColours(gl,u,o,small=false){
  const paint=o.paint;
  for(const k of keys)gl.uniform3fv(u[k],rgb(o[k]));
  for(const k of Object.keys(stock))gl.uniform3fv(u[k],paint[k]?rgb(paint[k]):stock[k]);
  if(darkStock(o,small)&&!paint.disc)gl.uniform3fv(u.disc,rgb(swatch(o,'disc',small)));
  gl.uniform1i(u.customRaster,['keyInk','rasterSheet','litPaper'].some(k=>paint[k]&&paint[k]!==hex(stock[k])));
  gl.uniform3fv(u.background,paperRGB(o,small));
  gl.uniform1i(u.customBackground,!!paint.background);
  gl.uniform1i(u.customDisc,!!paint.disc);
  gl.uniform1i(u.showDisc,o.showDisc);
  gl.uniform1i(u.showGrain,o.showGrain);
  gl.uniform3iv(u.fadeOverride,fades.map(k=>+!!paint[k]));
  for(const [i,k] of fades.entries()){
    const fade=paint[k]?rgb(paint[k]):transitionRGB(o,i);
    gl.uniform3fv(u[k],fade);
    if(o.press){
      gl.uniform3fv(u['lab'+i],okLab(rgb(o[keys[i]])));
      gl.uniform4fv(u['pearl'+i],[...okLab(fade),.72]);
    }
  }
}

const paintLabels={
  background:'Background',disc:'Circle',cream:'Highlights',shadeTint:'Shadows',warmth:'Warmth',
  fade0:'I',fade1:'II',fade2:'III',glossTint:'Glint',glossCore:'Glint core',
  risoA:'Ink A',risoB:'Ink B',risoSheet:'Stock',screenA:'Screen A',screenB:'Screen B',
  keyInk:'Dot ink',rasterSheet:'Stock',litPaper:'Light paper'
};
for(const style of ['copper','jade'])Ribbon.metalFields(style).forEach((k,i)=>paintLabels[k]='Rim '+(i+1));
Ribbon.amberFields.forEach((k,i)=>paintLabels[k]='Metal '+(i+1));
function paletteFields(press){
  if(press===4)return {backdrop:['background']};
  if(press===3)return {backdrop:['background'],metalRamp:Object.keys(Ribbon.fields)};
  return {
    printInks:[[],['risoA','risoB','risoSheet'],['keyInk','rasterSheet','litPaper']][press],
    backdrop:press===2?['background','disc']:['background'],
    transitions:fades,
    details:['cream','shadeTint','warmth',...(press?['glossTint','glossCore']:[]),
             ...(press===1?['screenA','screenB']:[])]
  };
}
function mountSwatch(group,k,title){
  const base=keys.includes(k);
  const label=document.createElement(base?'label':'div'),c=document.createElement('input');
  label.className='swatch';
  c.type='color';c.id=k;c.title=title;c.setAttribute('aria-label',title);
  label.append(c,title);$(group).append(label);
  function edit(value){
    const row=opt.palettes[opt.press];
    if(base)row[k]=value;
    else row.paint[k]=value;
    syncColours();wake();
  }
  c.oninput=()=>edit(c.value);
  if(!base){
    const input=document.createElement('input');
    input.type='text';input.id=k+'Hex';input.maxLength=7;
    input.pattern='#?[a-fA-F0-9]{6}';input.spellcheck=false;
    input.setAttribute('aria-label',title+' hex');
    input.onfocus=()=>input.select();
    input.onchange=()=>{
      const v='#'+input.value.trim().replace(/^#/,'').toLowerCase();
      if(isHex(v))edit(v);
      input.value=c.value;
    };
    input.onkeydown=e=>{
      if(e.key==='Escape')input.value=c.value;
      if(e.key==='Escape'||e.key==='Enter'){e.preventDefault();input.blur();}
    };
    label.append(input);
  }
}
function mountPalette(){
  optionList($('pigments'),[...Object.keys(pigments),'Custom']);
  for(const item of $('pigments').options)item.dataset.ru=ruColours[item.value];
  $('pigments').lastElementChild.disabled=true;
  $('pigments').onchange=()=>{
    keys.forEach((key,i)=>opt.palettes[4][key]=pigments[$('pigments').value][i]);
    syncColours();wake();
  };
  $('swapPigments').onclick=()=>{
    const row=opt.palettes[4];
    [row.coral,row.teal]=[row.teal,row.coral];
    syncColours();wake();
  };
  optionList($('preset'),[...Object.keys(sets),'Custom']);
  for(const item of $('preset').options)if(ruColours[item.value])item.dataset.ru=ruColours[item.value];
  $('preset').lastElementChild.disabled=true;
  $('preset').onchange=()=>{
    keys.forEach((key,i)=>opt.palettes[opt.press][key]=sets[$('preset').value][i]);
    syncColours();wake();
  };
  for(const key of keys)mountSwatch('palette',key,labels[key]);
  for(const p of [0,1,2,3]){
    for(const [group,list] of Object.entries(paletteFields(p))){
      for(const k of list)if(!$(k))mountSwatch(group,k,paintLabels[k]);
    }
  }
  $('autoFade').onclick=()=>{
    for(const k of fades)delete opt.palettes[opt.press].paint[k];
    syncColours();wake();
  };
  $('autoPaper').onclick=()=>{
    const row=opt.palettes[opt.press];
    delete row.paint.background;delete row.paint.disc;row.showDisc=row.showGrain=true;
    syncColours();wake();
  };
  $('clearPalette').onclick=()=>{
    if(opt.press===3){
      applyRibbonStyle(opt,defaultRibbon);
      syncColours();wake();return;
    }
    opt.palettes[opt.press]=readPalette(null,opt.press);applyOptions();
  };
  for(const k of ['showDisc','showGrain'])$(k).onchange=()=>{
    opt.palettes[opt.press][k]=$(k).checked;syncColours();wake();
  };
  for(const [id,picker,remove,map] of [['chain','chroma','unset','overrides'],['original','replace','undo','remap']]){
    $(id).onchange=syncColours;
    $(picker).oninput=()=>{
      opt.palettes[opt.press][map][$(id).value]=$(picker).value;
      refreshModel();
    };
    $(remove).onclick=()=>{delete opt.palettes[opt.press][map][$(id).value];refreshModel();};
  }
}
function labelSwatch(k,name){
  const input=$(k),label=colourName(name);
  input.nextSibling.data=label;
  input.title=label;
  input.setAttribute('aria-label',label);
  const field=$(k+'Hex');
  if(field)field.setAttribute('aria-label',label+' HEX');
}
function translateSwatches(){
  for(const [k,name] of Object.entries(paintLabels))labelSwatch(k,name);
}
function updateColourLabels(o){
  $('metalOptions').querySelector('summary').textContent=model?.small?
    tr('Accent colours','Акцентные цвета'):tr('Ligand colours','Цвета лигандов');
  keys.forEach((k,i)=>{
    const name=o.press===4?['Seam','A','B','Ink','Accent','Paper'][i]:
      o.press===3?['Deep','Ink','Teal','Leaf','Light','Cream'][i]:
      model?.small&&o.mode==='element'&&i<3?['Other','O','C'][i]:labels[k];
    labelSwatch(k,name);
  });
  $('autoFade').textContent=fades.some(k=>o.paint[k])?tr('Recalculate','Пересчитать'):tr('Auto','Авто');
}
function syncColours(){
  syncFinish();
  const o=forPress(opt);
  for(const k of keys)$(k).value=o[k];
  $('preset').value=Object.keys(sets).find(s=>keys.every((k,i)=>o[k]===sets[s][i]))||'Custom';
  const fields=paletteFields(o.press),visible=Object.values(fields).flat();
  const ribbon=o.press===3;
  if(o.press===4){
    $('pigments').value=Object.keys(pigments).find(s=>keys.every((k,i)=>o[k]===pigments[s][i]))||'Custom';
    for(const node of [$('fxTempera'),$('partition')]){
      node.style.setProperty('--chip1',o.teal);
      node.style.setProperty('--chip2',o.coral);
    }
  }
  $('printInks').hidden=!o.press||ribbon||o.press===4;
  $('metalOptions').hidden=!ribbon||(!model?.small&&o.ligands==='hidden');
  updateColourLabels(o);
  const material=model?.small?moleculeAccent(o):o.ligands;
  if(ribbon)for(const k of Ribbon.metalFields(material==='jade'?'copper':'jade')){
    visible.splice(visible.indexOf(k),1);
  }
  for(const k of Object.keys(paintLabels)){
    $(k).parentNode.hidden=!visible.includes(k);
    if(!visible.includes(k))continue;
    const value=swatch(o,k,model?.small);
    $(k).value=value;
    if(document.activeElement!==$(k+'Hex'))$(k+'Hex').value=value;
  }
  $('paperOptions').hidden=o.press!==2;
  for(const k of ['showDisc','showGrain'])$(k).checked=o[k];
  for(const k of ['disc','discHex'])$(k).disabled=!o.showDisc;
  const page=paperRGB(o,model?.small);
  $('stage').style.setProperty('--paper',hex(page));
  $('stage').style.setProperty('--caption',page[0]*.299+page[1]*.587+page[2]*.114>.54?'#302a25':'#fff9ec');
  $('chains').hidden=ribbon||o.press===4||model?.elementPalette||o.mode!=='chains';
  $('imports').hidden=ribbon||o.press===4||model?.elementPalette||o.mode!=='pymol';
  const slot=model?.chainOrder?.indexOf($('chain').value)??$('chain').selectedIndex;
  $('chroma').value=o.overrides[$('chain').value]||o[keys[Math.max(0,slot)%3]];
  const orig=$('original').value;
  $('replace').value=o.remap[orig]||orig||'#000000';
}

function finishDefaults(){
  return {press:0,pressMix:.87,pressDots:1,pressInk:1,rasterLight:2,lighting:null,autoML:true};
}
function activePress(o){return o.press>=3||o.pressMix>0 ? o.press : 0;}

function printProfile(n){
  return {
    radius:1,
    sand:reef[0],coral:reef[1],teal:reef[2],ink:'#211c17',gold:'#ffbf43',paper:'#fbf8ef',
    contrast:1,flow:.48,size:1,strain:1,lighting:lightStrength(n),
    line:n>=15000?.55:n>=5000?.65:n>=2500?.75:n<500?.95:.85,
    ghost:n>=5000?.25:n<500?.65:.5,squares:n>5000?0:n>2000?.05:.15,
    pixel:n<500?5:n>3000?2:3,strength:n>5000?.45:.7,relief:n>5000?.8:.95
  };
}

class Renderer{
  constructor(canvas){
    const gl=this.gl=canvas.getContext('webgl2',{alpha:true,antialias:false,preserveDrawingBuffer:true,premultipliedAlpha:false});
    if(!gl)throw Error('WebGL 2 is unavailable. Enable graphics acceleration or try a WebGL 2 browser.');
    this.canvas=canvas;
    this.max=Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE),gl.getParameter(gl.MAX_RENDERBUFFER_SIZE));
    function shader(type,src){
      const s=gl.createShader(type);
      gl.shaderSource(s,src.trim()); gl.compileShader(s);
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
      return s;
    }
    function program(vs,fs){
      const p=gl.createProgram();
      gl.attachShader(p,shader(gl.VERTEX_SHADER,vs));
      gl.attachShader(p,shader(gl.FRAGMENT_SHADER,fs));
      gl.linkProgram(p);
      if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
      const uniforms={};
      for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){
        const key=gl.getActiveUniform(p,i).name;
        uniforms[key]=gl.getUniformLocation(p,key);
      }
      return {p,uniforms};
    }
    this.makeTempera=()=>new TemperaRenderer(gl,program);
    this.makeRibbon=()=>new RibbonRenderer(gl,program);
    this.depth=program($('vert').textContent,$('frag').textContent);
    this.print=program(`#version 300 es
    void main(){gl_Position=vec4(vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.,0,1);}`,$('print').textContent);
    this.fb=gl.createFramebuffer();
    this.illum=gl.createTexture();
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D,this.illum);
    for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR);
    for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,48,48,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    this.tex=[0,1,2].map(n=>{
      const t=gl.createTexture();
      gl.activeTexture(gl.TEXTURE0+n);
      gl.bindTexture(gl.TEXTURE_2D,t);
      for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST);
      for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);
      return t;
    });
  }
  load(model,opt,pair=false){
    const gl=this.gl;
    this.model=model;this.lightKey=null;
    this.variants=new Map();
    // Different groupings or per-atom overrides need separate textures.
    const split=pair&&splitAtomData(opt);
    for(const press of split?[1,2]:[opt.press]){
      const data=atomData(model,forPress(opt,press));
      let tex=this.tex[0];
      if(this.variants.size){
        if(!this.variant)this.variant=gl.createTexture();
        tex=this.variant;
      }else this.cloud=data;
      this.variants.set(press,tex);
      gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);
      for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,1024,data.length/4096,0,gl.RGBA,gl.FLOAT,data);
    }
  }
  resize(w,h){
    const gl=this.gl,c=this.canvas;
    if(this.w===w&&this.h===h)return;
    if(w>this.max||h>this.max)throw Error('Image exceeds this device’s texture limit.');
    c.width=w;c.height=h;
    gl.viewport(0,0,w,h);
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.fb);
    gl.activeTexture(gl.TEXTURE1);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,this.tex[1],0);
    gl.activeTexture(gl.TEXTURE2);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,w,h,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,this.tex[2],0);
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('GPU memory limit. Choose a smaller image.');
    this.w=w;this.h=h;
  }
  draw(p,o,transparent=false){
    if(o.press===4){
      this.tempera??=this.makeTempera();
      return this.tempera.draw(this,p,o,transparent);
    }
    if(o.press===3){
      this.ribbon??=this.makeRibbon();
      this.ribbon.load(this.model,p.view);
      return this.ribbon.draw(p,o,transparent,this.model.galleryID?this.fit:null);
    }
    const gl=this.gl, w=this.w,h=this.h, side=Math.min(w,h);
    const extent=this.model.extent;
    if(this.variants.size>1){
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D,this.variants.get(o.press));
    }
    const scale=(this.model.small?.445:.417)*side*p.zoom/extent;
    const rot=orientation(p.view,p.yaw,p.pitch);
    // A zero mix keeps the original print path.
    const press=activePress(o);
    for(const pass of [this.depth,this.print]){
      gl.useProgram(pass.p);
      const u=pass.uniforms;
      gl.uniform1i(u.atoms,0);gl.uniformMatrix3fv(u.view,false,rot);
      gl.uniform2f(u.windowSize,w,h);gl.uniform2f(u.shift,side*p.x,side*p.y);
      gl.uniform1f(u.span,extent+3);gl.uniform1f(u.scale,scale);gl.uniform1f(u.radius,o.radius);
      gl.uniform1i(u.atomCount,this.model.atoms.length);
      if(pass===this.depth){
        gl.bindFramebuffer(gl.FRAMEBUFFER,this.fb);
        gl.enable(gl.DEPTH_TEST);gl.clearColor(0,0,0,0);
        gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,this.model.atoms.length+(this.model.rods?.length||0));
      }else{
        gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.disable(gl.DEPTH_TEST);
        gl.uniform1i(u.small,this.model.small||false);
        const balance=this.model.elementPalette==='balance';
        gl.uniform1i(u.byElement,!!this.model.elementPalette);
        gl.uniform1i(u.balance,balance);
        if(balance)gl.uniform3fv(u['dyes[0]'],balancePalettes[o.press].flatMap(rgb));
        gl.uniform1i(u.press,press);
        gl.uniform1f(u.pressMix,o.pressMix);
        gl.uniform1f(u.pressDots,o.pressDots);
        gl.uniform1f(u.pressInk,o.pressInk);
        gl.uniform1i(u.rasterLight,o.rasterLight);
        applyColours(gl,u,o,this.model.small);
        gl.uniform1i(u.lightMap,3);
        const power=press && o.autoML ? (o.lighting ?? lightStrength(this.model.atoms.length)) : 0;
        gl.uniform1f(u.neuralLight,power);
        if(power>0){
          const key=rot.join(',')+':'+o.radius;
          if(key!==this.lightKey){
            const bytes=lightTexture(this.cloud,this.model.atoms.length,extent,rot,o.radius);
            gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,this.illum);
            gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,48,48,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
            this.lightKey=key;
          }
        }
        gl.uniform1i(u.ids,1);gl.uniform1i(u.depthMap,2);
        for(const [i,name] of ['gridLag','inkLag','fineLag','etchLag'].entries())gl.uniform4fv(u[name],p.lag[i]);
        for(const key of ['contrast','relief','squares','size','ghost','line','pixel','strength','strain','flow'])gl.uniform1f(u[key],o[key]);
        gl.uniform1f(u.angle,p.yaw+p.pitch*.74);
        gl.uniform1f(u.bgAlpha,transparent?0:1);
        gl.drawArrays(gl.TRIANGLES,0,3);
      }
    }
  }
  pixels(){
    const gl=this.gl, bytes=new Uint8Array(this.w*this.h*4);
    gl.readPixels(0,0,this.w,this.h,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
    if(gl.getError()!==gl.NO_ERROR||gl.isContextLost())throw Error('GPU readback failed. Try a smaller export.');
    return bytes;
  }
}

// Read the packed protein atoms in deposition coordinates (thousandths
// of an angstrom). Each row is a residue, with a zero-based Cα index.
const add3=(a,b)=>a.map((v,i)=>v+b[i])
const sub3=(a,b)=>a.map((v,i)=>v-b[i])
const mul3=(v,f)=>v.map(x=>x*f)
const unit3=v=>mul3(v,1/Math.hypot(...v))
const cross3=([x,y,z],[X,Y,Z])=>[y*Z-z*Y,z*X-x*Z,x*Y-y*X]
const dot3=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0)
const mean3=points=>mul3(points.reduce(add3),1/points.length)
function transformPoint(m,p) {
  return [0,4,8].map(i=>m[i]*p[0]+m[i+1]*p[1]+m[i+2]*p[2]+m[i+3])
}

function hemoglobinModel(entry,assembled) {
  const names=assembled?entry.assembly:Object.keys(entry.chains)
  const atoms=[]
  let res=0
  for(const name of names) {
    const source=name.split('-')[0]
    for(const [elements,,...coords] of entry.chains[source]) {
      for(let i=0;i<elements.length;i++) {
        const element=elements[i],xyz=coords.slice(i*3,i*3+3).map(n=>n/1000)
        atoms.push({xyz:name===source?xyz:transformPoint(entry.mate,xyz),
          ch:name,element,radius:radii.get(element),res})
      }
      res++
    }
  }
  return centreModel(atoms,names,res)
}

// Orient homologous tetramers by their four chain centroids. For 1HV4 the
// deposited view also needs to separate the two tetramers horizontally.
function plateView(model,assembled) {
  const centres=m=>m.chains.map(key=>mean3(m.atoms.filter(a=>a.ch===key).map(a=>a.xyz)))
  const [a,b,c,d]=centres(assembled)
  let x=unit3(add3(sub3(b,a),sub3(c,d)))
  let z=unit3(cross3(x,sub3(add3(a,b),add3(c,d))))
  let y=cross3(z,x)
  if(model.chains.length===8) {
    const points=centres(model)
    const span=unit3(sub3(mean3(points.slice(4)),mean3(points.slice(0,4))))
    const horizontal=unit3(sub3(span,mul3(z,.35)))
    y=unit3(cross3(add3(z,mul3(x,.1)),horizontal))
    x=horizontal
    z=cross3(x,y)
  }
  return x.flatMap((v,i)=>[v,y[i],z[i]])
}

// Look down the deposited twofold axis. Its positive eigenvector is a
// nonzero column of I + R. For a half turn, t/2 lies on the fixed line.
function symmetryDiagram(entry) {
  const m=entry.mate
  const axis=unit3([1+m[0],m[4],m[8]])
  const origin=mul3([m[3],m[7],m[11]],.5)
  const x=unit3(cross3([0,0,1],axis)),y=cross3(axis,x)
  const traces=Object.values(entry.chains).map(rows=>rows.map(([,ca,...coords])=>{
    const point=sub3(coords.slice(3*ca,3*ca+3).map(v=>v/1000),origin)
    return [dot3(x,point),dot3(y,point)]
  }))
  const [u,v]=mean3(traces.flat())
  const angle=Math.atan2(u,-v)
  const scale=142/Math.max(...traces.flat().map(p=>Math.hypot(...p)))
  return traces.map(path=>path.map(([x,y])=>[
    scale*(x*Math.cos(angle)+y*Math.sin(angle)),
    scale*(y*Math.cos(angle)-x*Math.sin(angle))
  ]))
}

const entries=[{"id":"1OUT","chains":{"A":[["NCCOCO",1,40758,26314,54669,41320,25044,55143,40118,24062,55192,39366,24058,56170,41996,24986,56497,43323,24480,56436],["NCCOCCCC",1,40001,23345,54079,38888,22400,53979,39105,21175,54844,40152,20516,54830,38639,22032,52496,38272,23265,51647,38118,22891,50196,36979,23905,52194],["NCCOCOC",1,38094,20924,55673,38146,19713,56489,37477,18625,55658,36796,18873,54637,37417,19875,57819,36020,20108,57557,38001,21045,58598],["NCCOC",1,37571,17369,56130,36926,16277,55348,35413,16471,55362,34771,16251,54320,37399,14911,55787],["NCCOCCCCN",1,34833,16978,56444,33403,17267,56509,33025,18327,55484,32031,18165,54755,33027,17774,57897,31557,18101,58098,31401,19334,58989,31766,20610,58232,32244,21696,59150],["NCCOCCOO",1,33862,19400,55438,33589,20424,54435,33520,19765,53048,32585,20001,52276,34649,21520,54388,34712,22386,55628,33685,22628,56295,35836,22878,55926],["NCCOCCCCN",1,34547,18945,52743,34576,18305,51420,33404,17370,51155,32891,17270,50004,35882,17532,51266,37106,18391,51651,38172,17447,52193,39478,17607,51446,40449,18486,52169],["NCCOCO",1,32938,16664,52201,31799,15749,51947,30533,16569,51715,29757,16253,50790,31698,14720,53053,30922,15200,54129],["NCCOCCC",1,30350,17664,52452,29207,18550,52225,29213,19151,50834,28221,19070,50069,29200,19685,53261,28155,20721,52893,28945,19063,54636],["NCCOCCC",1,30332,19712,50416,30438,20310,49057,30095,19273,48015,29303,19504,47072,31851,20908,48907,32212,21275,47501,31967,22143,49825],["NCCOCCCCN",1,30630,18056,48153,30354,16953,47230,28889,16481,47239,28290,16320,46147,31248,15780,47551,32680,15754,47139,33344,14505,47775,34748,14314,47229,35680,15414,47645],["NCCOC",1,28251,16320,48395,26829,15930,48407,25947,17002,47777,24972,16658,47064,26398,15611,49842],["NCCOCCCCCCC",1,26230,18301,48011,25455,19404,47445,25667,19573,45940,24757,19821,45127,25836,20749,48130,25052,21941,47639,23669,21938,47842,25626,23022,46981,22876,22991,47422,24833,24082,46552,23461,24089,46780],["NCCOCCCCNCCCCC",1,26919,19402,45512,27249,19536,44122,26603,18502,43230,26137,18818,42116,28781,19411,43925,29304,19728,42580,29683,21008,42176,29579,18864,41479,30154,20968,40879,30098,19657,40431,29428,17497,41256,30466,19129,39196,29787,16968,40024,30307,17787,39014],["NCCO",1,26561,17240,43718,25905,16211,42856,24474,16660,42549,23964,16534,41427],["NCCOCCCCN",1,23794,17239,43547,22450,17745,43428,22324,18972,42554,21252,19172,41966,21887,18099,44823,21722,16832,45674,21071,17208,47017,21311,16062,48013,22594,16232,48757],["NCCOCCCC",1,23362,19788,42463,23312,21025,41675,23852,20924,40288,23516,21771,39440,24123,22070,42516,23082,22969,43195,25157,22894,41810,22249,22235,44212],["NCCOCO",1,24706,19953,40005,25397,19831,38723,24572,19986,37472,25136,20599,36509,26238,18551,38679,25700,17476,39435],["NCCO",1,23324,19596,37327,22593,19832,36100,22297,21273,35748,22097,21595,34552],["NCCOCCCCN",1,22223,22181,36705,21922,23581,36451,23113,24525,36563,22932,25734,36740,20873,24025,37510,19574,23250,37386,18451,24138,36874,17918,25036,37986,16720,25805,37539],["NCCOC",1,24320,24006,36457,25551,24758,36643,25773,25865,35644,26304,26960,35928,26706,23749,36624],["NCCOCCOO",1,25339,25643,34410,25477,26672,33375,24550,27830,33673,24930,29004,33541,25204,26008,32022,26503,25357,31525,27585,25698,32073,26411,24532,30594],["NCCOCCC",1,23334,27435,34120,22326,28441,34487,22812,29250,35695,22748,30486,35773,20970,27781,34742,20006,28638,35539,20323,27475,33384],["NCCOCCC",1,23353,28496,36656,23890,29104,37875,25048,30014,37490,25006,31224,37843,24160,28014,38900,24770,28528,40193,22840,27285,39315],["NCCO",1,26040,29587,36707,27147,30431,36306,26670,31705,35632,27024,32851,35965],["NCCOC",1,25861,31490,34585,25361,32625,33791,24753,33669,34693,25053,34854,34632,24336,32095,32779],["NCCOCCCOO",1,23848,33195,35586,23188,34128,36495,24117,34725,37543,23910,35926,37873,21997,33481,37216,21364,34521,38169,20049,33972,38710,19639,32899,38198,19461,34627,39598],["NCCOC",1,25103,34011,38063,25970,34641,39122,26840,35734,38553,26989,36863,39111,26689,33499,39825],["NCCOCCCC",1,27380,35494,37330,28169,36512,36633,27302,37740,36355,27682,38872,36568,28690,35992,35282,30109,36238,34812,30186,36483,33296,30793,37406,35524],["NCCO",1,26076,37462,35854,25144,38535,35498,24862,39418,36709,24893,40641,36625],["NCCOCCCNCNN",1,24595,38760,37832,24302,39420,39108,25500,40250,39556,25388,41445,39887,23863,38372,40156,22434,37867,39916,21988,36942,41095,20630,36458,40705,19523,37158,40987,19617,38291,41687,18324,36730,40578],["NCCOCCSC",1,26707,39675,39503,27905,40415,39857,28107,41683,39042,28464,42749,39598,29147,39486,39665,30430,40326,39839,31943,39347,39650,32092,39316,37878],["NCCOCCCC",1,27909,41637,37721,28165,42807,36866,27194,43932,37112,27525,45130,37117,28047,42377,35382,29222,41462,34968,28916,40800,33627,30516,42269,34922],["NCCOCOC",1,25949,43507,37348,24879,44456,37632,24866,45010,39040,24570,46183,39218,23528,43714,37392,23618,43147,36085,22375,44684,37516],["NCCOC",1,25098,44200,40090,25007,44721,41447,26318,45267,41937,26381,46002,42923,24533,43600,42409],["NCCOCCCCCCCO",1,27413,44864,41286,28785,45284,41646,29449,45787,40393,30327,45145,39788,29502,44035,42228,28829,43463,43484,27796,42547,43483,29200,43974,44732,27183,42105,44657,28607,43570,45910,27593,42615,45857,27034,42230,47071],["NCCOCCC",1,29043,46957,39898,29471,47511,38619,30936,47815,38472,31453,47850,37334,28557,48699,38308,27974,49037,39651,28026,47792,40516],["NCCOCCCON",1,31719,47825,39522,33156,47971,39486,33815,46771,38803,34954,46855,38312,33696,48093,40930,33859,46730,41594,33665,46772,43098,34654,46644,43850,32419,46965,43514],["NCCOCOC",1,33110,45632,38744,33720,44456,38120,33536,44514,36622,34255,43804,35892,33081,43166,38696,31710,43247,38336,33218,43196,40222],["NCCOCCCCN",1,32648,45409,36164,32432,45604,34735,33698,46099,34028,33847,46000,32792,31366,46675,34501,29900,46282,34681,29063,47534,34519,27585,47458,34578,26979,47208,35916],["NCCOCOC",1,34638,46670,34801,35859,47203,34252,36656,46093,33571,37376,46418,32603,36757,47944,35250,37079,47059,36333,36115,49203,35823],["NCCOCCCCCCCO",1,36564,44838,33992,37322,43828,33271,36646,43352,32003,37298,42533,31310,37580,42575,34147,38431,42987,35334,39816,43091,35202,37816,43320,36528,40584,43514,36269,38580,43737,37596,39948,43832,37455,40723,44228,38538],["NCCOCCCCCCC",1,35391,43697,31724,34744,43117,30517,34341,44212,29573,33231,44173,29027,33515,42260,30954,33833,41189,31959,33856,41478,33319,34155,39907,31523,34194,40480,34226,34432,38881,32427,34461,39169,33777],["NCCOCO",1,35185,45233,29399,34813,46384,28548,34846,46140,27048,34229,46946,26306,35637,47611,28943,37016,47459,28684],["NCCOCCNCCN",1,35443,45074,26540,35449,44693,25168,34128,43988,24769,33870,43925,23572,36501,43653,24796,36618,42390,25545,36855,42266,26900,36601,41103,25061,36935,40995,27230,36787,40263,26121],["NCCOCCCCNCCCCC",1,33424,43420,25743,32201,42690,25489,31099,43691,25089,30910,44703,25742,31590,41881,26629,32261,40648,27097,33360,40047,26547,31882,39829,28229,33697,38926,27278,32803,38765,28310,30876,39927,29193,32754,37810,29321,30816,38973,30203,31755,37935,30261],["NCCOC",1,30345,43236,24098,29254,44007,23540,28133,44334,24502,27587,45433,24494,28677,43197,22356],["NCCOCCOO",1,27716,43323,25263,26619,43403,26202,27010,42709,27514,27439,41567,27502,25333,42739,25710,24092,43275,26408,24129,44322,27083,23002,42686,26256],["NCCOCCCC",1,26844,43485,28584,27207,43021,29918,25987,42786,30795,26052,42458,31992,28166,44042,30536,29471,44303,29779,30221,45486,30395,30368,43076,29754],["NCCOCO",1,24809,42891,30158,23546,42671,30803,23312,41183,31106,23787,40256,30464,22355,43155,29957,22173,42243,28865],["NCCOCCC",1,22533,41026,32164,22110,39713,32636,21329,39090,31487,20391,39690,30932,21260,39900,33881,21357,41393,34151,21919,42102,32947],["NCCO",1,21759,37907,31072,21055,37265,29948,21773,37530,28636,21393,36872,27653],["NCCOCO",1,22774,38421,28579,23458,38590,27274,24300,37353,26973,24723,36601,27863,24253,39898,27256,25531,39723,27813],["NCCO",1,24592,37093,25696,25400,35981,25238,26761,35890,25896,27148,34865,26486],["NCCOCCC",1,27548,36969,25802,28880,37056,26396,28767,36546,27830,29339,35519,28161,29375,38500,26280,28341,39164,25413,27200,38215,25119],["NCCOCCC",1,27908,37168,28617,27630,36808,29999,27241,35361,30232,27821,34617,31054,26500,37739,30523,26147,37386,31965,26961,39179,30410],["NCCOCCCCN",1,26219,34899,29540,25734,33527,29620,26835,32579,29233,27145,31613,29944,24513,33499,28704,23814,32229,28399,23001,31668,29564,22837,30151,29453,22255,29543,30685],["NCCOCCCCN",1,27615,32878,28158,28682,31934,27821,29802,31861,28838,30330,30819,29237,29326,32277,26470,30021,30982,25997,30788,31195,24723,32061,31999,24956,32807,32205,23672],["NCCOCCNCCN",1,30243,33092,29223,31352,33172,30175,30962,32577,31515,31763,31765,32031,31897,34597,30320,33198,34561,31080,34295,33835,30630,33552,35154,32247,35263,34002,31514,34858,34795,32512],["NCCO",1,29765,32861,32049,29341,32216,33298,29360,30684,33294,29651,30101,34365],["NCCO",1,29026,30010,32196,29088,28540,32211,30545,28097,32269,30900,27131,32951],["NCCOCCCC",1,31426,28828,31580,32873,28554,31613,33380,28664,33051,34072,27754,33499,33716,29507,30747,33460,29258,29248,35201,29348,31048,34047,30381,28376],["NCCOCCCC",1,33019,29761,33751,33487,29873,35131,32914,28768,36004,33702,28185,36793,33196,31276,35696,34157,32265,35040,33317,31341,37221,33768,33714,35361],["NCCOCCSC",1,31622,28444,35926,31036,27388,36773,31693,26024,36560,31935,25225,37471,29519,27210,36530,28689,27882,37628,29255,27409,39249,27959,27808,40347],["NCCO",1,32001,25802,35274,32687,24615,34820,33999,24429,35566,34236,23397,36192],["NCCOC",1,34813,25477,35550,36091,25415,36276,35816,25146,37731,36531,24325,38345,36824,26730,36001],["NCCOCCCC",1,34791,25748,38339,34528,25458,39767,34098,24015,39994,34518,23392,40981,33494,26414,40376,34127,27832,40473,33054,25982,41759,33090,28927,40483],["NCCO",1,33280,23448,39102,32831,22065,39234,34058,21147,39161,34165,20157,39908],["NCCOCCCCN",1,34997,21538,38287,36266,20823,38182,36968,20916,39535,37461,19897,40014,37183,21397,37130,37247,20653,35810,38399,21192,34954,39751,20791,35551,40765,21883,35442],["NCCOC",1,36954,22091,40166,37587,22230,41478,37007,21304,42532,37734,20925,43478,37497,23674,41964],["NCCOCCC",1,35743,20899,42460,35182,19982,43472,35953,18669,43475,36229,18111,44556,33681,19783,43285,33148,18791,44329,32949,21091,43467],["NCCO",1,36384,18192,42318,37226,17033,42142,38675,17297,42575,39377,16328,42938],["NCCOCCCC",1,39166,18542,42586,40521,18838,43023,40648,19308,44450,41717,19846,44848,41098,20001,42149,41161,19684,40659,41687,20871,39874,42016,18444,40436],["NCCOCCSC",1,39653,19137,45312,39726,19727,46650,40916,19369,47483,41244,20089,48462,38400,19432,47371,37226,20272,46829,35801,20116,47924,35149,18515,47517],["NCCOCCOO",1,41630,18296,47186,42797,17877,47972,43983,18783,47706,44817,19086,48568,43066,16409,47637,42204,15435,48426,41380,15850,49273,42361,14202,48221],["NCCOCCOO",1,44035,19291,46475,45126,20189,46099,44634,21161,45041,44653,20998,43830,46315,19342,45670,47497,20268,45378,47682,21206,46189,48116,20007,44329],["NCCOCCCC",1,44008,22190,45613,43397,23268,44830,44494,24179,44307,44508,24458,43112,42376,23960,45723,41026,23248,45879,40193,23951,46940,40294,23188,44541],["NCCOCCC",1,45432,24576,45167,46587,25383,44782,47289,24771,43575,47455,25389,42525,47585,25530,45946,48907,26167,45546,46922,26368,47049],["NCCO",1,47642,23485,43722,48252,22733,42632,47241,22477,41526,47627,22545,40336],["NCCO",1,45982,22199,41872,44965,21911,40843,44596,23114,39995,44391,23040,38768],["NCCOCCSC",1,44483,24275,40634,44187,25562,40083,45376,26311,39467,45223,27419,38926,43689,26513,41220,42363,26100,41837,41288,25369,40612,40074,26613,40281],["NCCOCO",1,46575,25780,39582,47812,26358,39110,47776,27075,37777,48129,28259,37716,48873,25225,39051,50136,25777,39385],["NCCOC",1,47377,26464,36684,47324,27035,35359,46319,28158,35185,46543,29099,34404,46926,25945,34332],["NCCOCCCC",1,45196,28060,35882,44180,29148,35774,44581,30385,36564,44238,31555,36287,42890,28454,36198,41603,28835,35489,40991,30034,36221,41791,29183,34021],["NCCOCO",1,45408,30202,37610,45971,31189,38472,46932,32029,37635,46896,33242,37476,46789,30539,39626,47398,31673,40335],["NCCOCCOO",1,47786,31237,36962,48788,31796,36064,48137,32762,35095,48587,33902,34934,49539,30660,35353,50826,30375,36127,51782,31149,35873,50859,29465,36977],["NCCOCCCC",1,47049,32348,34497,46261,33095,33541,45660,34376,34120,45634,35434,33507,45111,32163,33114,44260,32389,31896,42782,32054,32225,44364,33779,31296],["NCCOCCNCCN",1,45072,34218,35305,44419,35328,35962,45513,36283,36429,45370,37503,36351,43546,34797,37118,42208,34371,36581,42045,33152,35952,41021,35011,36520,40795,33079,35508,40133,34157,35889],["NCCOC",1,46642,35697,36872,47742,36464,37403,48544,37236,36380,48894,38334,36748,48749,35552,38123],["NCCOCCCCCCC",1,48869,36642,35240,49722,37266,34252,49104,37717,32977,49664,38566,32271,50875,36256,33883,51591,35910,35187,52136,36934,35969,51602,34619,35660,52736,36643,37166,52220,34303,36857,52783,35325,37611],["NCCOCCCCN",1,47964,37163,32623,47331,37557,31342,46248,38582,31615,46259,39739,31183,46788,36276,30740,47773,35240,30254,48397,34456,31384,48868,33066,30997,49995,32636,31897],["NCCOCCCC",1,45295,38101,32443,44131,38935,32786,44425,39981,33834,43897,41100,33723,42954,38003,33162,42561,36904,32160,41640,35871,32788,41897,37497,30915],["NCCOCCCNCNN",1,45264,39743,34835,45580,40716,35889,44314,41225,36601,44066,42430,36797,46417,41832,35341,47616,41357,34513,48658,40805,35484,49905,41498,35304,51055,41455,35923,51313,40673,36955,52014,42275,35450],["NCCOCCC",1,43507,40243,37026,42265,40542,37750,42562,40708,39246,43094,39792,39921,41190,39455,37519,40010,39643,38487,40712,39492,36090],["NCCOCCOO",1,42243,41896,39793,42492,42070,41235,41780,40937,41980,40560,40714,41807,42003,43428,41754,42401,43543,43224,43560,43908,43464,41608,43212,44110],["NCCOCCC",1,42515,40203,42805,42045,39083,43585,40822,39317,44442,39959,38437,44622,43231,38688,44506,44396,39203,43754,43951,40433,42997],["NCCO",1,40631,40516,44978,39460,40916,45732,38170,40731,44952,37087,40557,45545],["NCCOCCON",1,38203,40711,43612,37001,40431,42819,36558,38983,42946,35391,38629,42714,37286,40772,41358,37492,42303,41230,36524,43049,41400,38716,42761,40974],["NCCOCCCCCCC",1,37452,38073,43374,37069,36679,43537,36034,36559,44632,35107,35725,44458,38270,35786,43854,39244,35717,42710,38826,35921,41400,40591,35502,42958,39720,35893,40350,41500,35477,41912,41062,35657,40599],["NCCOCCCCN",1,36167,37381,45677,35137,37215,46758,33780,37733,46341,32703,37319,46800,35683,37903,48018,37052,37322,48424,37796,38268,49368,38805,39151,48644,39061,40476,49285],["NCCOCCCC",1,33771,38734,45431,32511,39307,44967,31750,38267,44171,30546,38076,44327,32827,40545,44109,33590,41533,45021,31557,41120,43513,33732,42925,44449],["NCCOCCCC",1,32510,37589,43288,31893,36569,42454,31306,35526,43416,30161,35200,43217,32856,35849,41543,32488,35441,40119,33290,34201,39735,31006,35261,39841],["NCCOCO",1,32146,35081,44375,31700,34062,45323,30374,34407,45973,29475,33573,45973,32731,33808,46453,33910,33299,45778],["NCCOCCNCCN",1,30255,35621,46525,28988,36062,47101,27863,35984,46091,26778,35475,46433,29138,37515,47617,27814,38130,47977,27172,37802,49160,27012,38992,47304,26019,38458,49206,25916,39217,48110],["NCCOCCON",1,28043,36410,44837,26955,36296,43828,26597,34875,43463,25452,34558,43035,27367,37173,42621,27255,38653,43023,26133,39162,43154,28366,39330,43292],["NCCOCCCC",1,27530,33926,43643,27270,32497,43427,26368,31975,44539,25446,31181,44305,28558,31675,43378,29177,31824,41975,28341,30201,43710,30678,31505,41965],["NCCOCCCC",1,26638,32383,45785,25794,31942,46903,24378,32462,46752,23396,31725,46920,26438,32379,48214,27832,31780,48488,28367,32334,49809,27800,30273,48553],["NCCOCCC",1,24195,33728,46389,22894,34322,46148,22136,33514,45091,20940,33200,45272,22998,35792,45687,21594,36276,45301,23584,36702,46760],["NCCOCOC",1,22784,33176,43985,22129,32374,42922,21783,30963,43377,20703,30441,43068,23064,32356,41701,23410,33766,41506,22470,31705,40478],["NCCOCCCC",1,22655,30329,44173,22396,29005,44721,21181,29052,45628,20281,28225,45473,23644,28496,45470,24821,28222,44501,26094,27910,45271,24464,27093,43561],["NCCOC",1,21055,30044,46514,19907,30206,47374,18588,30296,46596,17525,29804,47008,20013,31550,48149],["NCCOCCCC",1,18691,31057,45492,17590,31294,44605,17138,29991,43939,15947,29705,44005,17913,32291,43480,17861,33725,44022,16930,32145,42299,18373,34667,42939],["NCCOCCNCCN",1,18047,29274,43299,17663,28056,42595,17513,26869,43475,16851,25882,43099,18735,27725,41505,18705,28773,40426,17836,28767,39368,19431,29925,40294,18035,29835,38620,19007,30557,39153],["NCCOCCCCCCC",1,18123,26812,44676,18111,25636,45555,17929,25992,47005,18743,25618,47875,19515,24929,45442,19857,24571,44020,19275,23463,43425,20684,25378,43263,19533,23161,42102,20917,25098,41929,20347,23996,41346],["NCCOCCC",1,16915,26773,47308,16585,27321,48601,16419,26314,49716,16669,26675,50863,15238,28110,48475,14686,27515,47197,15888,27172,46326],["NCCOCO",1,15945,25127,49414,15718,24041,50313,16991,23223,50578,17154,22713,51673,14704,23018,49734,13395,23440,50073],["NCCOCCOO",1,17788,23091,49520,19039,22372,49600,20158,23231,50157,21138,22683,50663,19490,21921,48185,18459,20916,47666,18247,19835,48279,17821,21294,46668],["NCCOCCCCCCC",1,19995,24558,50018,21060,25487,50449,20876,25950,51877,20495,27060,52215,21173,26652,49481,22358,27548,49733,23652,27219,49364,22159,28780,50343,24713,28102,49600,23195,29659,50574,24492,29331,50199],["NCCOCOC",1,21145,24992,52767,21041,25148,54190,22279,25869,54713,23308,26045,54037,20948,23774,54902,22147,23003,54684,19780,22918,54391],["NCCOCCC",1,22207,26234,55978,23297,26876,56686,24562,26034,56581,25661,26521,56289,22830,26964,58157,21322,27109,57932,21025,26092,56815],["NCCOCCCOO",1,24402,24725,56807,25484,23760,56783,26111,23693,55398,27327,23604,55232,24939,22362,57106,24383,22149,58472,22936,22418,58756,22050,22628,57895,22617,22395,59994],["NCCOCCC",1,25210,23713,54396,25708,23705,53012,26397,25047,52760,27430,25108,52096,24580,23488,52008,24953,23968,50622,24199,21993,51965],["NCCOCCNCCN",1,25786,26114,53309,26255,27463,53152,27698,27661,53611,28512,28182,52826,25412,28464,53953,25684,29915,53677,24676,30816,53999,26727,30681,53217,25111,32059,53758,26341,31993,53278],["NCCOCCCC",1,27965,27317,54869,29304,27492,55420,30348,26691,54646,31403,27267,54315,29387,27130,56916,30781,27543,57441,29132,25659,57138,30998,27356,58931],["NCCOC",1,30091,25428,54332,31051,24624,53578,31368,25159,52194,32535,25267,51775,30477,23175,53469],["NCCOCCC",1,30359,25519,51403,30540,26037,50061,31244,27391,50105,32032,27762,49211,29179,26122,49337,29301,27061,48135,28686,24736,48894],["NCCOCCOO",1,30964,28153,51162,31643,29457,51309,33130,29229,51508,33997,29930,50953,31057,30158,52537,31515,31606,52600,31627,32181,51496,31738,32101,53724],["NCCOCCCCN",1,33479,28217,52327,34886,27911,52593,35580,27452,51332,36695,27811,50924,34988,26829,53702,35007,27496,55101,35073,26346,56154,36477,25747,56040,36980,25136,57294],["NCCOCCCCCCC",1,34872,26596,50589,35419,26059,49352,35631,27116,48304,36519,27019,47447,34382,25040,48865,34511,24657,47429,35615,23914,47021,33507,24956,46520,35731,23518,45700,33606,24553,45199,34727,23836,44795],["NCCOCCCC",1,34708,28092,48305,34807,29160,47269,35964,30042,47684,36780,30500,46879,33482,29872,47135,32375,29169,46337,31154,30081,46144,32888,28738,44954],["NCCOC",1,36100,30168,49029,37236,30983,49511,38540,30272,49162,39498,30916,48724,37123,31291,50995],["NCCOC",1,38545,28938,49302,39782,28202,48981,40066,28209,47501,41250,28234,47115,39699,26799,49589],["NCCOCCC",1,39060,28224,46619,39316,28298,45170,39879,29702,44866,40780,29845,44035,38078,27973,44321,38293,28299,42836,37623,26504,44366],["NCCOCO",1,39371,30727,45547,39827,32105,45383,41298,32161,45754,42125,32607,44948,38994,33088,46242,37617,32935,45722],["NCCOC",1,41640,31633,46915,43010,31564,47388,43968,30859,46424,45105,31341,46162,43032,30851,48755],["NCCOC",1,43519,29764,45841,44301,28968,44900,44605,29743,43644,45677,29690,43040,43457,27724,44578],["NCCOCCCC",1,43596,30481,43192,43657,31306,42000,44559,32530,42208,45250,33013,41304,42250,31810,41647,41330,30947,40813,39957,31587,40719,41916,30723,39417],["NCCOC",1,44523,33063,43437,45332,34213,43831,46805,33910,44097,47714,34753,44055,44718,34712,45153],["NCCOCCOO",1,47109,32646,44382,48390,32137,44751,49612,32601,43986,50673,32873,44590,48369,30565,44686,49548,30106,45565,49441,30330,46787,50519,29562,45025],["NCCOCCCCN",1,49534,32666,42665,50658,33021,41827,50717,34491,41479,51522,34871,40589,50571,32262,40477,50224,30817,40478,51342,29874,40848,50838,28433,40982,50454,28079,42387],["NCCOCCCCCCCO",1,49886,35325,42104,49874,36736,41686,51161,37508,41863,51524,38398,41071,48763,37476,42471,47522,37524,41606,46904,36292,41319,47005,38676,41075,45748,36227,40564,45854,38617,40287,45232,37400,40042,44061,37355,39288],["NCCOCCCNCNNO",1,51805,37200,42993,53055,37908,43293,53961,37059,44178,53544,35910,44557,52704,39269,43907,51969,39209,45227,51737,40595,45845,51276,40392,47236,51287,41314,48197,51729,42564,48047,50806,40914,49375,55092,37550,44463]],"B":[["NCCOCCC",1,21465,59683,51125,22148,59456,49790,21226,59909,48675,20030,60142,48953,22615,58000,49667,22372,57321,48325,24122,57949,49995],["NCCOCCCOO",1,21766,60058,47452,20832,60474,46384,20183,59201,45814,20786,58267,45323,21426,61402,45366,21473,62882,45749,20180,63521,46189,19080,62938,46013,20248,64657,46740],["NCCOCCCCNCCCCC",1,18872,59183,46042,17985,58137,45683,16901,58678,44732,16374,59762,44956,17209,57553,46882,18053,56903,47920,18405,57419,49136,18670,55613,47844,19186,56540,49827,19367,55416,49053,18651,54574,46897,20087,54254,49315,19344,53409,47168,20065,53278,48367],["NCCOCOC",1,16592,57841,43756,15519,58213,42831,14235,57652,43427,14299,56747,44266,15759,57621,41449,15657,56185,41499,17165,58009,40972],["NCCOCCOO",1,13107,58141,42951,11822,57627,43405,11648,56170,43031,11067,55396,43800,10655,58456,42821,10533,59677,43754,11335,60601,43551,9721,59598,44697],["NCCOC",1,12190,55778,41881,12078,54374,41454,12838,53451,42405,12431,52335,42710,12604,54208,40041],["NCCOCCCOO",1,13983,53955,42874,14797,53192,43820,14041,52987,45127,13949,51932,45757,16076,54012,44053,17090,53725,42929,18340,54570,43174,18205,55674,43743,19428,54088,42811],["NCCOCCCCN",1,13423,54102,45530,12626,54162,46746,11483,53179,46625,11265,52374,47543,12191,55610,46996,13416,56517,47160,13189,57532,48262,12644,58853,47782,13633,59700,47043],["NCCOCO",1,10842,53142,45453,9765,52165,45238,10190,50725,45301,9470,49835,45779,9196,52434,43811,8383,53610,43959],["NCCOCOC",1,11377,50458,44749,11925,49092,44712,12166,48549,46102,11730,47464,46485,13236,49126,43903,12918,49427,42528,13967,47800,43959],["NCCOCCCC",1,12847,49391,46912,13153,49028,48292,11876,48829,49091,11786,47819,49840,14090,50048,48956,15499,49971,48383,14134,49795,50452,16065,48656,47987],["NCCOCO",1,10881,49703,48877,9621,49505,49657,8900,48265,49193,8407,47387,49951,8833,50834,49617,8224,50933,48335],["NCCOC",1,8883,48011,47891,8299,46784,47342,8952,45534,47891,8288,44520,48208,8485,46931,45821],["NCCOCCC",1,10286,45510,48044,10991,44325,48577,10629,44120,50041,10262,43051,50507,12519,44484,48473,13260,43387,49268,13015,44466,47042],["NCCOCCCCNCCCCC",1,10731,45235,50798,10421,45197,52222,8954,44863,52427,8609,44236,53429,10765,46497,52917,10959,46425,54392,12024,45873,55053,10084,46933,55408,11880,45982,56432,10688,46648,56671,8871,47609,55382,10120,47005,57887,8313,47965,56582,8903,47644,57809],["NCCO",1,8083,45183,51468,6667,44808,51607,6443,43301,51643,5573,42805,52365],["NCCOCCCCN",1,7223,42548,50887,7147,41094,50807,7984,40391,51869,8040,39144,51927,7701,40683,49424,7025,41390,48265,7928,41467,47057,8389,40092,46588,7256,39114,46542],["NCCOCCC",1,8703,41192,52682,9522,40534,53705,8723,40175,54946,7996,40982,55543,10730,41452,54026,11437,41024,55302,11703,41425,52844],["NCCOCCON",1,8832,38917,55393,8194,38486,56627,9283,38532,57732,10080,37612,57883,7550,37118,56573,6951,36743,57928,6966,37528,58903,6437,35522,58010],["NCCOCCCC",1,9239,39589,58524,10158,39840,59629,10300,38647,60532,11431,38290,60885,9687,41115,60366,10388,42346,59771,9917,41084,61855,10698,42246,58294],["NCCOCCOO",1,9203,37961,60864,9157,36790,61693,9897,35589,61135,10361,34684,61851,7659,36347,61906,6979,37383,62793,7612,37895,63748,5808,37749,62520],["NCCOCCCOO",1,9973,35537,59798,10684,34372,59212,12110,34771,58881,13090,34092,59211,9864,33905,58027,10228,32663,57274,9677,32656,55850,9417,33747,55277,9521,31541,55304],["NCCOCCCC",1,12255,35926,58234,13580,36359,57775,14556,36789,58818,15771,36527,58616,13360,37433,56671,12633,36703,55514,14666,38049,56235,12570,37485,54234],["NCCO",1,14149,37397,59920,15136,37860,60939,15884,36690,61536,17117,36577,61471],["NCCOCCC",1,15156,35798,62202,15670,34578,62782,16602,33815,61847,17663,33323,62251,14461,33658,63137,13325,34644,63127,13691,35875,62316],["NCCOCCCC",1,16174,33570,60601,16979,32877,59619,18286,33600,59306,19354,32985,59232,16205,32754,58282,15018,31767,58393,14344,31610,57049,15480,30440,58979],["NCCOC",1,18177,34903,59108,19333,35729,58766,20318,35751,59931,21499,35494,59725,18911,37131,58427],["NCCOCCCC",1,19788,36013,61128,20645,36083,62290,21319,34749,62607,22521,34764,62942,19906,36548,63567,20845,36812,64758,21863,37905,64404,20067,37177,66022],["NCCOC",1,20535,33690,62520,21065,32363,62856,22068,31895,61829,23062,31275,62202,19907,31408,63003],["NCCOCCCNCNN",1,21860,32258,60568,22809,31886,59501,24118,32643,59656,25170,32088,59291,22155,32097,58134,22780,31396,56957,21985,31598,55681,21014,30493,55490,21171,29567,54539,22229,29656,53725,20286,28593,54395],["NCCOCCC",1,24120,33877,60161,25320,34649,60436,26186,33987,61520,27427,33848,61459,24912,36062,60897,25971,36739,61740,24654,36950,59670],["NCCOCCCC",1,25525,33559,62589,26176,32893,63703,26774,31545,63315,27784,31180,63958,25213,32683,64866,24796,33964,65614,23911,33567,66804,26017,34753,66053],["NCCOCCCC",1,26209,30891,62326,26741,29601,61875,27844,29777,60839,28898,29118,60889,25585,28769,61268,24602,28353,62364,26138,27574,60503,23329,27748,61829],["NCCOCCC",1,27645,30645,59839,28646,30826,58777,29869,31601,59174,30979,31419,58600,27951,31425,57533,28945,31621,56392,26813,30477,57119],["NCCOCCCCCCCO",1,29783,32526,60123,30826,33378,60707,30761,33230,62226,30284,34077,62979,30568,34868,60373,30436,34976,58856,31571,34903,58054,29193,34982,58254,31461,34900,56679,29064,34985,56881,30214,34961,56095,30084,34972,54714],["NCCOCCC",1,31190,32064,62701,31027,31615,64075,31653,32499,65114,31131,32517,66256,31404,30121,64144,32152,29924,62853,31739,30991,61868],["NCCOCCCCNCCCCC",1,32595,33373,64764,33150,34320,65729,32140,35376,66153,32297,35974,67263,34433,34978,65223,34369,35600,63870,34179,36928,63550,34512,34884,62619,34191,37088,62174,34432,35843,61592,34749,33546,62283,34535,35479,60255,34866,33196,60949,34764,34175,59947],["NCCOCOC",1,31060,35625,65380,30050,36609,65830,29245,36100,67029,28459,36817,67673,29083,36964,64694,28413,35726,64326,29791,37456,63450],["NCCOCCCON",1,29421,34833,67455,28739,34276,68586,29220,34899,69878,28531,34820,70904,29034,32774,68684,28413,32005,67500,28942,30569,67525,29560,30183,68534,28735,29839,66452],["NCCOCCCNCNN",1,30392,35529,69830,30992,36087,71043,30202,37157,71740,30490,37467,72935,32406,36521,70668,32546,37994,70340,34059,38312,70307,34327,39595,70940,34370,40743,70270,34182,40709,68951,34602,41863,70947],["NCCOCCCCCCCO",1,29222,37771,71099,28344,38763,71648,27060,38149,72215,26279,38869,72836,27842,39705,70524,28948,40266,69663,29842,41189,70189,29095,39858,68354,30865,41745,69423,30108,40394,67564,30979,41320,68099,31993,41845,67324],["NCCOCCCCCCC",1,26798,36877,71931,25560,36213,72312,25656,35178,73408,24992,34126,73463,25005,35557,71003,24706,36687,70043,23704,37592,70376,25485,36904,68933,23433,38673,69554,25185,37955,68078,24162,38846,68386],["NCCO",1,26531,35526,74357,26842,34736,75523,25644,34543,76451,25349,33411,76867],["NCCOCO",1,24919,35627,76721,23736,35566,77566,22564,34818,76949,21618,34479,77682,23300,36990,77943,23435,37863,76830],["NCCOCCCCCCC",1,22577,34486,75672,21543,33792,74963,21530,32296,75185,20694,31640,74581,21718,33949,73414,21269,35315,72976,21256,36390,73856,20857,35534,71678,20861,37652,73470,20445,36787,71276,20456,37852,72167],["NCCO",1,22495,31823,75943,22644,30423,76225,23551,29788,75166,24516,30392,74705],["NCCOCCON",1,23191,28576,74789,23932,27774,73855,23681,28123,72394,22682,27761,71770,23618,26281,74075,24189,25362,73018,25150,25706,72325,23582,24181,72846],["NCCOCCC",1,24707,28778,71856,24768,29160,70450,25991,28467,69841,26675,29048,69008,24856,30676,70257,23543,31331,70686,26019,31278,71032],["NCCOCO",1,26255,27233,70268,27403,26482,69830,27332,25883,68436,28269,25928,67645,27629,25244,70759,27760,25701,72094],["NCCOCOC",1,26229,25166,68223,26036,24436,66971,24873,24969,66194,24039,25679,66757,25752,22974,67388,24538,22953,68155,26919,22470,68224],["NCCOCCC",1,24793,24621,64932,23733,25047,64030,22388,24706,64653,21525,25549,64867,23955,24351,62679,25421,23998,62754,25765,23790,64224],["NCCOC",1,22289,23438,65025,21147,22798,65670,20744,23588,66912,19576,23927,67064,21480,21349,66025],["NCCOC",1,21742,23915,67740,21521,24729,68915,21113,26139,68481,20149,26730,68935,22801,24805,69739],["NCCOCCCC",1,21887,26676,67517,21650,28053,67076,20251,28241,66535,19523,29162,66938,22721,28501,66056,24029,28820,66785,22245,29704,65253,25286,28538,65997],["NCCOCCSC",1,19871,27343,65630,18592,27349,64948,17388,27087,65836,16264,27436,65404,18574,26341,63780,19184,26862,62494,18686,28561,62070,16876,28310,62114],["NCCO",1,17565,26553,67045,16409,26381,67927,16438,27368,69102,15549,27355,69972],["NCCOCCON",1,17456,28218,69163,17533,29162,70304,16529,30276,70108,16593,31045,69145,18971,29609,70394,19266,30507,71560,18487,31413,71900,20434,30264,72142],["NCCOCCC",1,15567,30388,71012,14506,31351,71042,14936,32801,71143,14353,33758,70608,13650,31065,72320,14485,30075,73081,15529,29472,72182],["NCCOCCCCN",1,16005,32998,71911,16589,34333,72121,17235,34792,70821,17163,35965,70450,17534,34244,73312,16712,34129,74614,17636,33834,75784,18385,35103,76216,18864,34999,77633],["NCCOCCC",1,17759,33817,70064,18315,34125,68747,17211,34633,67823,17296,35706,67191,19005,32900,68129,19283,33098,66643,20300,32632,68904],["NCCOC",1,16152,33850,67750,14997,34158,66907,14433,35518,67283,14276,36392,66435,13928,33085,67048],["NCCOC",1,14196,35698,68592,13683,36979,69057,14610,38071,68589,14121,39056,68010,13566,36987,70572],["NCCOCCNCCN",1,15928,37908,68803,16852,38988,68393,16842,39222,66886,16949,40377,66438,18299,38757,68883,19088,40045,68798,18587,41204,69346,20266,40387,68230,19436,42201,69126,20465,41721,68432],["NCCO",1,16699,38137,66120,16626,38266,64677,15454,39185,64305,15610,40026,63399],["NCCOCCCCN",1,14303,39028,64951,13162,39919,64665,13467,41366,65001,13122,42371,64355,11994,39431,65517,11297,38215,64935,10460,37564,66028,10242,36080,65864,9856,35473,67193],["NCCOCCC",1,14169,41552,66136,14535,42905,66518,15441,43517,65457,15225,44615,64985,15330,42921,67841,16032,44250,68087,14342,42563,68949],["NCCOCCC",1,16526,42805,65124,17474,43431,64176,16834,43791,62848,17007,44895,62283,18706,42528,64002,19588,42996,62847,19460,42498,65336],["NCCOCS",1,16067,42849,62335,15395,42992,61041,14288,44004,61121,13986,44769,60190,14964,41560,60693,14417,41336,59012],["NCCO",1,13645,44084,62305,12597,45091,62479,13156,46487,62370,12528,47347,61725],["NCCOC",1,14346,46759,62918,15064,48017,62898,15363,48547,61504,15555,49759,61313,16385,47867,63684],["NCCOCCCC",1,15339,47683,60476,15533,48080,59087,14313,48872,58602,14435,49775,57741,15803,46921,58163,17149,46520,57627,18329,47095,58400,17290,44976,57607],["NCCOCCOO",1,13134,48622,59192,11959,49394,58804,12230,50883,58789,11747,51572,57875,10782,49141,59755,9496,49790,59263,9034,49446,58144,8939,50642,59993],["NCCOCCCCN",1,12951,51390,59792,13226,52826,59821,14152,53189,58648,13947,54267,58097,13856,53354,61096,13740,52548,62377,14625,53178,63464,15341,52122,64299,16441,52734,65118],["NCCOC",1,15124,52322,58308,15955,52663,57146,15033,52754,55919,15018,53744,55178,17064,51659,56848],["NCCOCCC",1,14231,51693,55757,13287,51612,54632,12403,52850,54592,12166,53395,53513,12418,50347,54680,11264,50439,53690,13244,49102,54399],["NCCOCCCCN",1,11919,53335,55748,11066,54521,55716,11788,55842,55725,11086,56866,55498,9996,54379,56834,8915,53373,56339,8197,52687,57493,7063,51792,57008,7561,50623,56221],["NCCOCCON",1,13109,55996,55860,13805,57281,55812,14895,57305,54769,15982,57861,55044,14537,57594,57154,13530,58095,58175,13109,59254,58075,13147,57200,59081],["NCCOCCSC",1,14693,56824,53565,15779,56762,52585,16503,58061,52342,17684,58086,51872,15234,56070,51336,15250,54532,51559,14834,53751,50008,16429,53486,49251],["NCCO",1,15995,59230,52679,16793,60462,52493,17849,60567,53594,18970,60992,53292],["NCCOCCON",1,17506,60237,54843,18483,60364,55906,18683,59138,56787,18402,59167,57980,18205,61566,56809,16812,61706,57330,15836,61501,56593,16690,62076,58609],["NCCOCCCC",1,19318,58131,56175,19630,56915,56943,20730,57197,57954,20630,56766,59117,19932,55773,55975,18626,55371,55237,20527,54582,56719,18839,54519,53999],["NCCOCCCC",1,21755,57970,57613,22834,58296,58529,22313,58766,59875,22589,58158,60920,23745,59395,57947,25173,58961,57630,25895,58468,58882,25185,57867,56557],["NCCOC",1,21493,59811,59810,20919,60408,61011,19927,59507,61711,19874,59506,62957,20292,61764,60654],["NCCOCOC",1,19160,58685,60988,18203,57796,61650,18880,56733,62500,18301,56188,63474,17326,57088,60586,16625,58074,59818,16336,56123,61238],["NCCOCCCCCCCO",1,20136,56380,62136,20773,55285,62896,21929,55712,63755,22682,54889,64312,21165,54198,61891,20063,53282,61427,19036,52806,62232,20085,52831,60109,18066,51931,61748,19132,51950,59616,18114,51501,60445,17186,50664,59897],["NCCOCCCCN",1,22113,57020,63899,23182,57594,64709,23255,56978,66099,24207,56388,66611,22890,59092,64879,24088,59876,65409,23677,60748,66592,24836,61625,67050,25350,62452,65904],["NCCOCO",1,22119,57119,66782,21976,56568,68109,22259,55080,68151,22906,54504,69032,20491,56809,68525,20386,56587,69921],["NCCOCCCC",1,21699,54312,67192,21893,52859,67180,23368,52498,67003,23881,51510,67576,21064,52190,66079,19996,51190,66484,19420,50493,65237,20498,50128,67460],["NCCOCO",1,24029,53299,66160,25455,53145,65873,26298,53394,67130,27237,52623,67400,25889,54072,64733,27333,54010,64665],["NCCOCCCOO",1,25934,54369,67959,26626,54616,69221,26400,53505,70242,27356,53186,70994,26187,55964,69800,26492,57211,68972,25658,58413,69424,24676,58204,70188,25978,59542,69000],["NCCOCOC",1,25215,52843,70323,25122,51769,71345,25951,50576,70880,26584,49860,71667,23698,51362,71763,23274,50101,71263,22765,52449,71273],["NCCOCCNCCN",1,25980,50377,69561,26772,49260,69014,28256,49508,69232,28976,48551,69607,26382,49010,67544,25095,48204,67410,23822,48740,67465,24947,46882,67179,22929,47732,67310,23577,46605,67117],["NCCOC",1,28688,50781,69083,30096,51084,69237,30568,51172,70674,31683,50781,71027,30395,52460,68585],["NCCOCCON",1,29717,51797,71496,30079,52066,72870,29490,51180,73937,30011,51254,75080,29664,53536,73220,30349,54516,72290,31559,54453,72019,29588,55457,71736],["NCCOCCCCN",1,28411,50450,73674,27866,49635,74762,28036,48183,74384,28347,47349,75245,26410,49975,75107,26271,51428,75562,25153,51706,76509,25583,51873,77960,24481,51600,78949],["NCCOCCCC",1,27873,47889,73080,27981,46476,72718,29316,46079,72155,29620,44876,72081,26858,46065,71737,25437,46500,72135,24539,46520,70915,24889,45601,73231],["NCCOCCCCCCC",1,30089,47044,71685,31401,46820,71094,31412,45816,69965,32318,44985,69903,32432,46363,72170,32499,47478,73219,33081,48683,72918,31894,47279,74449,33104,49701,73869,31919,48282,75408,32524,49498,75108],["NCCOCCC",1,30419,45914,69068,30339,45058,67897,31281,45586,66824,31333,46798,66476,28887,44949,67375,28814,44135,66094,27961,44260,68422],["NCCOCCOO",1,32135,44691,66331,33028,45082,65216,32080,45439,64066,31180,44645,63684,33887,43866,64894,34896,44088,63784,34788,45074,63017,35865,43287,63688],["NCCOCCC",1,32205,46612,63469,31373,47113,62400,31511,46312,61135,30626,46281,60255,31739,48605,62162,33118,48638,62761,33221,47588,63862],["NCCOCCOO",1,32596,45524,61008,32673,44683,59784,31604,43608,59850,31158,43018,58852,34086,44114,59664,34172,43373,58325,34090,44066,57293,34225,42132,58357],["NCCOCCON",1,31118,43286,61052,30060,42354,61321,28764,42816,60644,27982,41940,60216,29769,42156,62829,30853,41370,63528,31821,40857,62940,30699,41232,64839],["NCCOCCCCCCC",1,28562,44142,60515,27351,44607,59833,27397,44251,58357,26370,44068,57696,27178,46126,59983,27200,46594,61420,26442,45921,62369,27967,47697,61811,26426,46306,63698,27939,48077,63145,27186,47402,64084],["NCCOCCCNCNN",1,28629,44198,57811,28792,43808,56411,28451,42347,56162,27692,42022,55207,30234,44145,55969,30474,43557,54556,31986,43883,54301,32743,43015,55247,32864,41711,54998,32293,41227,53893,33493,40838,55777],["NCCOCCC",1,28909,41402,56980,28528,39998,56674,27056,39768,56947,26414,38921,56286,29441,38984,57347,30886,39380,57015,29272,38884,58844],["NCCOCCCC",1,26442,40527,57869,25021,40367,58134,24192,40769,56903,23222,40096,56590,24483,41198,59323,22963,40840,59532,22725,40624,60992,22113,41940,58922],["NCCOC",1,24606,41893,56304,23981,42426,55109,24027,41423,53970,23059,41181,53251,24771,43682,54712],["NCCOCCOO",1,25192,40762,53840,25334,39719,52819,24443,38527,53055,23794,38014,52108,26814,39269,52744,27637,40307,51965,27075,41194,51284,28879,40221,52048],["NCCOCCC",1,24430,38068,54312,23608,36909,54675,22105,37194,54563,21329,36356,54075,23958,36364,56076,23098,35163,56449,25452,36017,56133],["NCCOCCCC",1,21660,38376,54996,20262,38780,54875,19840,38719,53403,18823,38205,52975,20100,40221,55318,18929,40794,56058,18816,42311,55770,17615,40092,55778],["NCCOCOC",1,20717,39312,52577,20493,39317,51123,20331,37885,50634,19465,37622,49778,21672,40028,50424,21696,41432,50812,21580,39900,48913],["NCCOCCCC",1,21186,36978,51155,21110,35573,50730,19800,34891,51122,19248,34088,50341,22317,34749,51248,23551,35187,50434,22085,33261,51040,24872,34768,51005],["NCCOCCC",1,19284,35180,52305,18024,34616,52827,16846,35180,52035,15925,34477,51599,17917,34944,54327,16570,34608,54944,19038,34226,55110],["NCCOCCCC",1,16917,36506,51788,15892,37151,50959,15857,36494,49594,14781,36075,49127,16129,38673,50888,15805,39254,52279,15265,39282,49796,15855,40780,52355],["NCCOC",1,16986,36309,48914,17017,35631,47623,16373,34242,47698,15592,33872,46807,18464,35504,47110],["NCCOC",1,16682,33453,48744,16114,32136,48911,14593,32251,49024,13904,31371,48488,16586,31410,50171],["NCCOCCCCN",1,14111,33270,49748,12652,33357,49898,12003,33993,48686,10867,33607,48406,12211,34127,51136,12959,33858,52428,12255,32771,53242,13048,31475,53172,12297,30321,53765],["NCCOCCCCCCC",1,12641,34929,47978,11901,35516,46845,12083,34730,45567,11303,34894,44618,12384,36945,46629,11956,37925,47671,11531,37547,48928,11967,39290,47354,11158,38486,49875,11579,40234,48289,11180,39839,49552],["NCCO",1,13185,33971,45511,13515,33255,44280,13745,34222,43128,14164,35386,43261],["NCCOC",1,13381,33775,41927,13517,34542,40697,12950,35942,40692,13383,36791,39893,12823,33749,39584],["NCCOCO",1,11996,36266,41570,11501,37635,41634,12595,38509,42226,12471,39747,42172,10251,37722,42510,10582,37077,43750],["NCCOCCCCCCC",1,13655,37964,42835,14766,38815,43302,15670,38966,42070,16654,38230,41875,15472,38230,44520,16325,39197,45309,15718,40303,45889,17702,39059,45471,16453,41224,46630,18444,39992,46197,17825,41083,46807],["NCCOCOC",1,15311,39843,41129,16092,40027,39892,17419,40714,40167,17497,41476,41142,15326,40958,38930,15246,42268,39543,13924,40431,38657],["NCCOCCC",1,18389,40625,39264,19691,41257,39327,19576,42755,39532,20310,43399,40288,20394,40949,37994,19767,39584,37669,18297,39700,38100],["NCCOCCCOO",1,18538,43305,38873,18282,44737,38987,17783,45084,40380,18111,46138,40922,17241,45195,37970,17671,45225,36538,17934,43887,35883,17366,42857,36313,18726,43903,34891],["NCCOCCCC",1,16959,44169,40925,16438,44448,42280,17556,44288,43300,17694,45112,44213,15251,43557,42629,14019,44048,41831,14951,43629,44137,12766,43227,42148],["NCCOCCCON",1,18342,43210,43074,19475,42951,43965,20457,44103,43929,21016,44488,44965,20143,41621,43613,21500,41457,44266,22349,40364,43652,21858,39620,42800,23613,40286,44094],["NCCOC",1,20674,44734,42769,21555,45907,42675,21023,47073,43503,21800,47765,44190,21682,46324,41214],["NCCOCOC",1,19672,47273,43468,19179,48399,44296,19220,48036,45764,19561,48905,46563,17753,48814,43936,17789,49067,42525,17374,50073,44723],["NCCOCCCCNCCCCC",1,18883,46769,46066,18961,46315,47476,20377,46443,48001,20606,46792,49183,18414,44855,47525,18578,44273,48893,19619,43488,49339,17717,44476,50014,19434,43181,50677,18284,43795,51116,16559,45240,50206,17713,43829,52373,15977,45272,51465,16551,44559,52526],["NCCOCCCON",1,21414,46209,47171,22820,46264,47596,23288,47697,47794,24081,47964,48703,23732,45482,46659,25230,45795,46786,25862,45305,48064,27010,45669,48397,25149,44480,48838],["NCCOCCCCN",1,22710,48626,47039,23059,50040,47255,22515,50477,48614,23164,51129,49434,22488,50794,46079,22866,52240,45993,22038,52943,44889,21976,54409,45327,21156,55275,44482],["NCCOCCCCCCC",1,21286,50066,48921,20626,50340,50194,21364,49688,51352,21696,50285,52397,19191,49811,50074,18366,49840,51324,17982,51023,51948,17922,48627,51856,17208,50996,53113,17146,48595,53013,16782,49778,53639],["NCCOCCSC",1,21702,48392,51195,22456,47693,52251,23726,48498,52565,24091,48758,53714,22827,46291,51822,21868,45116,51993,20820,45234,53446,22013,45581,54720],["NCCOCCCCN",1,24460,48928,51551,25701,49680,51745,25532,50963,52542,26469,51320,53270,26313,50081,50398,27117,49012,49728,27271,49307,48220,28496,50196,48017,28351,51485,48765],["NCCOCCC",1,24436,51689,52329,24183,52920,53106,23878,52491,54542,24396,53031,55528,23007,53699,52475,22585,54898,53309,23328,54189,51061],["NCCOCCC",1,23047,51429,54716,22714,50959,56065,23949,50535,56836,24146,50885,58028,21691,49816,56013,21532,49124,57370,20362,50430,55598],["NCCOCCC",1,24779,49728,56173,26027,49296,56841,26893,50466,57257,27439,50543,58372,26794,48345,55898,28262,48265,56311,26109,46978,55934],["NCCOC",1,27065,51417,56335,27875,52615,56577,27280,53419,57720,27995,53962,58577,27909,53417,55286],["NCCOC",1,25956,53515,57770,25264,54243,58839,25474,53563,60182,25755,54175,61223,23772,54275,58487],["NCCOCCSC",1,25379,52225,60218,25589,51478,61479,27014,51621,61961,27335,51647,63167,25245,50017,61218,23740,49708,61226,22953,50148,62813,23716,48962,63910],["NCCO",1,27987,51809,61004,29366,51936,61514,29895,53318,61641,31103,53518,61875],["NCCOCO",1,29057,54326,61515,29421,55734,61510,29776,56402,62810,30379,57492,62809,28212,56518,60882,27064,56305,61722],["NCCOCCCNCNN",1,29371,55834,63952,29684,56496,65215,30771,55737,65934,30914,55989,67129,28426,56720,66048,27498,57694,65278,27400,58981,66058,28075,60042,65332,28608,61089,65962,28589,61158,67288,29232,61997,65227],["NCCOCCCCCCCO",1,31595,54976,65202,32734,54311,65850,33941,55251,65904,34508,55593,64865,33141,53020,65123,32229,51848,65412,30926,51830,64909,32662,50797,66193,30078,50772,65183,31824,49703,66455,30541,49726,65965,29680,48670,66160],["NCCOCCCCCCCO",1,34294,55759,67099,35428,56649,67253,36402,56100,68294,37482,56706,68413,35028,58060,67691,34150,58583,66540,34721,58845,65322,32785,58631,66673,33948,59255,64261,31995,59044,65609,32567,59358,64396,36037,55085,68928]]},"assembly":["A","B","A-2","B-2"],"mate":[-0.5,-0.8660254038,0,94.92,-0.8660254038,0.5,0,54.8020875515,0,0,-1,104.2466666667]},{"id":"2HHB","chains":{"A":[["NCCOCCC",1,19206,29437,42865,20110,30509,42509,21574,30054,42655,21994,29507,43686,19814,31639,43472,20401,32947,42947,18302,31741,43687],["NCCOCCCC",1,22335,30304,41625,23767,29999,41741,24466,31151,42512,24394,32313,42102,24356,29942,40319,23838,28827,39434,24511,28781,38041,23961,27502,40173],["NCCOCO",1,25097,30830,43596,25917,31795,44340,27177,32080,43524,27480,31366,42566,26324,31129,45666,27293,30131,45459],["NCCOCCC",1,27921,33144,43839,29160,33480,43102,30189,32378,43244,30922,32089,42288,29757,34739,43736,28637,35287,44598,27574,34193,44794],["NCCOC",1,30178,31768,44449,31077,30658,44691,30672,29489,43756,31563,28854,43176,31057,30260,46195],["NCCOCCOO",1,29334,29236,43597,28956,28212,42606,29515,28538,41226,30011,27597,40571,27474,28020,42459,26835,27416,43695,27429,26523,44312,25744,27888,44010],["NCCOCCCCN",1,29414,29820,40855,29902,30162,39484,31402,29955,39303,31851,29469,38247,29496,31578,39153,28000,31747,39328,27619,33202,39102,26300,33501,39770,26058,34929,39589],["NCCOCOC",1,32135,30260,40395,33588,30031,40367,33915,28549,40206,34799,28190,39419,34180,30597,41674,34016,31993,41653,35646,30294,41784],["NCCOCCON",1,33167,27706,40948,33319,26260,40908,33010,25639,39516,33700,24749,39048,32455,25601,41999,32988,25894,43416,34125,26330,43623,32149,25662,44397],["NCCOCCC",1,31935,26073,38908,31553,25572,37597,32604,26013,36551,33018,25217,35693,30159,26101,37286,29753,25723,35877,29112,25624,38253],["NCCOCCCCN",1,33007,27277,36640,34051,27790,35683,35371,27030,35828,36052,26717,34833,34293,29255,35882,33101,29950,35344,33130,31438,35596,31900,32062,34918,31864,33514,35156],["NCCOC",1,35650,26659,37051,36924,26041,37197,36852,24599,36718,37757,24073,36062,37263,26045,38686],["NCCOC",1,35755,23956,37017,35702,22564,36590,35576,22426,35042,36096,21494,34396,34457,21981,37272],["NCCOCCCCNCCCCC",1,34797,23355,34486,34494,23179,33070,35743,23612,32284,36058,23115,31188,33234,24014,32771,32672,23660,31417,32829,24352,30196,31885,22532,31133,32135,23653,29182,31582,22555,29738,31432,21507,31932,30855,21583,29091,30688,20517,31278,30419,20552,29898],["NCCO",1,36458,24519,32935,37754,24962,32401,38638,23733,32185,39218,23594,31097],["NCCOCCCCN",1,38710,22879,33192,39477,21620,33123,38953,20715,32007,39734,19947,31436,39468,20820,34448,40463,19645,34380,41950,20069,34354,42881,18897,33999,42533,17719,34792],["NCCOCCC",1,37642,20820,31734,37006,19878,30836,37600,20246,29485,38063,19358,28777,35485,19934,30877,34900,19479,29562,34846,19252,32113],["NCCO",1,37650,21563,29279,38289,22159,28106,37803,21492,26823,36628,21623,26439],["NCCOC",1,38739,20759,26258,38650,20377,24848,38013,19001,24711,37662,18553,23611,40059,20414,24212],["NCCOCCNCCN",1,37809,18364,25837,37173,17055,25868,35657,17219,25966,34969,16219,26174,37590,16340,27127,39072,15991,27099,39628,15072,26182,40057,16484,27893,41000,15006,26441,41266,15873,27495],["NCCOC",1,35203,18450,25825,33801,18690,26190,32897,17798,25318,31965,17161,25809,33446,20188,26178],["NCCO",1,33221,17698,24064,32382,16920,23189,32468,15423,23424,31495,14715,23202],["NCCOCCCOO",1,33618,14937,23802,33797,13497,24042,33021,13164,25348,32440,12088,25494,35320,13384,24167,35962,12022,24285,37432,12325,24655,37792,12028,25816,38158,12927,23831],["NCCOCCCCCCCO",1,33066,14083,26280,32380,13899,27548,30877,13954,27309,30154,13193,27957,32722,14947,28631,34167,14785,29166,34680,15618,30129,34948,13768,28665,35997,15456,30565,36257,13598,29086,36778,14464,30032,38128,14445,30285],["NCCO",1,30437,14911,26471,29011,14985,26060,28521,13657,25465,27420,13190,25765],["NCCOC",1,29272,13035,24569,28830,11769,24043,28785,10609,25050,27918,9733,25036,29781,11336,22978],["NCCOCCCOO",1,29786,10603,25915,29823,9566,26932,28614,9715,27865,28008,8704,28213,31167,9716,27687,31231,8715,28822,32530,8804,29655,32443,8537,30850,33601,9083,29103],["NCCOC",1,28253,10934,28267,27088,11108,29153,25821,10619,28444,24917,10046,29059,26909,12581,29488],["NCCOCCCC",1,25730,10921,27117,24537,10376,26375,24494,8852,26410,23436,8263,26664,24533,10847,24877,24384,12349,24750,24693,12740,23317,22932,12670,25093],["NCCOCCCOO",1,25631,8213,26099,25649,6748,26119,25343,6185,27517,24677,5157,27618,26991,6286,25624,27142,4805,25766,28425,4363,25035,29332,5191,24834,28498,3168,24724],["NCCOCCCNCNN",1,25823,6881,28564,25477,6460,29931,23967,6524,30171,23417,5570,30763,26212,7241,30986,27709,6912,31003,28434,7812,31999,29917,7541,32134,30433,6503,32765,29678,5610,33415,31750,6331,32660],["NCCOCCSC",1,23390,7625,29685,21954,7806,29819,21161,6717,29077,20221,6121,29623,21566,9196,29326,20080,9521,29480,19647,11131,28804,19880,10730,27082],["NCCOCCCCCCC",1,21486,6449,27841,20717,5424,27059,20826,4050,27657,19881,3287,27551,21219,5296,25653,21045,6584,24844,19909,7342,24937,22069,6991,24000,19770,8513,24193,21932,8179,23249,20788,8932,23346],["NCCOCCCC",1,21975,3743,28328,22098,2400,28917,21443,2351,30305,20895,1315,30669,23543,2052,29125,24279,1824,27828,25776,1499,28005,23564,744,27075],["NCCOCO",1,21519,3434,31094,21077,3329,32471,19584,3584,32583,18911,3096,33502,21733,4414,33333,23065,4042,33567],["NCCOCCCCCCC",1,19130,4419,31641,17727,4889,31578,17171,4716,30171,16993,5718,29424,17587,6359,32034,18303,6627,33368,19501,7310,33382,17733,6152,34548,20166,7501,34590,18397,6345,35769,19605,7005,35784],["NCCOCCC",1,16843,3513,29855,16412,3173,28471,15195,3925,27984,15015,4094,26765,16236,1676,28410,16294,1205,29840,16952,2332,30657],["NCCOCOC",1,14399,4442,28905,13219,5183,28409,13631,6424,27620,12868,6927,26798,12313,5575,29613,13011,6284,30585,11793,4252,30185],["NCCOCOC",1,14822,6928,27882,15255,8141,27167,15487,7874,25663,15500,8802,24870,16529,8677,27809,17640,7760,27764,16314,9072,29267],["NCCOCCCCN",1,15602,6641,25303,15849,6309,23915,14588,6586,23068,14661,6626,21851,16176,4801,23769,17540,4298,24227,17434,2843,23860,17865,1913,24881,17725,558,24357],["NCCOCOC",1,13437,6751,23703,12212,7046,22971,12302,8402,22269,11477,8717,21391,10997,7028,23910,11133,8047,24886,10746,5682,24565],["NCCOCCCCCCCO",1,13249,9267,22649,13341,10556,21936,14327,10496,20736,14402,11472,19989,13819,11595,22902,12721,11868,23939,11684,12732,23678,12775,11211,25162,10700,12945,24616,11779,11438,26106,10742,12302,25830,9773,12522,26769],["NCCOCCCCCCC",1,15069,9369,20624,16057,9218,19553,15789,7991,18691,16724,7265,18342,17425,9127,20196,17844,10390,20995,17491,10504,22327,18547,11403,20410,17858,11623,23054,18930,12549,21127,18574,12645,22474],["NCCOCCC",1,14571,7757,18263,14296,6570,17420,14939,6730,16000,15161,5794,15249,12805,6543,17308,12435,8029,17337,13379,8615,18369],["NCCOCCNCCN",1,15314,7894,15638,15922,8158,14318,17450,8129,14320,18038,8452,13288,15495,9570,13875,15809,10732,14839,15413,10710,16196,16498,11909,14601,15844,11897,16789,16524,12652,15790],["NCCOCCCCCCC",1,18081,7782,15494,19527,7728,15621,20012,6292,15616,19354,5362,16118,19983,8306,16971,20277,9800,16937,21120,10348,17875,19720,10615,15994,21397,11694,17885,19992,11991,15990,20832,12544,16939],["NCCOCCOO",1,21213,6163,15060,21942,4914,15347,22533,5105,16756,23423,5937,16930,23088,4830,14344,23921,3581,14559,23529,2634,15247,24995,3574,13964],["NCCOCCCC",1,22007,4385,17674,22495,4518,19012,23555,3482,19350,23746,3203,20542,21356,4442,20054,20326,5563,19919,19153,5323,20893,20876,6942,20032],["NCCOCO",1,24257,2957,18352,25304,2020,18753,26532,2802,19216,26703,4006,18940,25559,965,17684,25833,1600,16479],["NCCOCCNCCN",1,27358,2102,20002,28482,2780,20621,29378,3415,19573,29779,2727,18619,29307,1705,21356,30590,2288,21956,30575,3334,22868,31897,1928,21736,31869,3649,23215,32688,2777,22512],["NCCO",1,29641,4663,19728,30605,5370,18896,29995,5912,17602,30720,6416,16736],["NCCOCO",1,28688,5802,17481,28085,6318,16235,28332,7803,16060,28380,8611,16997,26597,6055,16200,25898,7082,16835],["NCCOC",1,28491,8172,14805,28690,9585,14477,27527,10481,14963,27772,11626,15344,28757,9700,12937],["NCCOCCCON",1,26290,9919,14966,25146,10753,15342,25259,11104,16827,24922,12250,17160,23843,9954,15165,23292,10128,13749,22368,8997,13303,22653,7819,13529,21379,9359,12492],["NCCOCCC",1,25642,10090,17632,25795,10344,19096,26977,11264,19408,26875,12210,20192,25900,8996,19825,26306,9164,21291,24578,8296,19706],["NCCOCCCCN",1,28106,11000,18767,29240,11896,18938,28897,13314,18545,29275,14261,19250,30471,11397,18196,31004,10077,18737,32355,9815,18003,33170,8576,18446,34412,8509,17627],["NCCO",1,28209,13435,17404,27805,14758,16918,26872,15459,17915,27089,16634,18259],["NCCOCCNCCN",1,25894,14697,18397,24959,15318,19351,25646,15668,20709,25378,16735,21283,23786,14370,19494,22659,15033,20304,22105,16252,19971,22047,14573,21420,21153,16525,20935,21120,15495,21810],["NCCO",1,26530,14808,21131,27369,15049,22368,28095,16385,22312,28110,17190,23269],["NCCOCCCCN",1,28672,16663,21134,29404,17944,20914,28453,19112,20963,28802,20155,21505,30071,17934,19530,31041,19067,19262,31626,18824,17852,32793,19737,17398,33407,19155,16124],["NCCOCCCCN",1,27268,18913,20407,26287,20011,20435,25823,20285,21851,25681,21467,22184,25030,19712,19632,25231,19885,18125,23976,19362,17453,24023,19465,15943,22941,18623,15396],["NCCOCCC",1,25656,19203,22591,25221,19385,24007,26286,20154,24830,26020,21160,25506,24868,18015,24570,24656,18054,26090,23538,17634,23935],["NCCOC",1,27481,19674,24636,28666,20251,25288,28894,21701,24892,29181,22531,25756,29846,19330,24922],["NCCOCCOO",1,28716,22082,23623,28882,23506,23306,27844,24399,23952,28172,25493,24405,28825,23730,21801,30133,23227,21157,31073,22860,21895,30160,23165,19922],["NCCOC",1,26601,23922,24002,25566,24646,24702,25921,24793,26194,25692,25859,26769,24234,23896,24518],["NCCOCCCC",1,26473,23758,26788,26853,23910,28196,27994,24911,28321,28019,25780,29214,27236,22590,28817,26016,21668,29025,26375,20239,29375,24886,22225,29890],["NCCOCOC",1,28903,24802,27409,29987,25794,27422,29466,27236,27271,29889,28173,27986,30960,25474,26293,31568,24232,26507,31999,26571,26115],["NCCOCCON",1,28521,27421,26364,27862,28739,26242,27208,29156,27569,27294,30330,27932,26790,28663,25150,26054,29998,24916,26601,31068,25091,24836,29938,24404],["NCCOC",1,26586,28207,28309,25901,28644,29513,26918,28973,30604,26630,29875,31384,25060,27488,29983],["NCCOCCC",1,28036,28224,30692,29079,28592,31697,29651,29976,31387,29871,30744,32317,30139,27526,31690,31412,27865,32464,29582,26191,32212],["NCCOC",1,29821,30298,30091,30311,31605,29675,29355,32700,30092,29818,33807,30369,30486,31688,28173],["NCCOCCNCCN",1,28070,32405,30109,27091,33437,30376,26251,33071,31578,25030,33218,31501,26122,33562,29193,26937,33956,27965,27197,35294,27644,27538,33170,27008,27973,35307,26485,28200,34008,26069],["NCCOCCC",1,26902,32625,32624,26198,32051,33745,25304,33090,34384,24265,32728,34931,27256,31380,34629,28132,32324,35438,26732,30220,35461],["NCCOCCOO",1,25642,34364,34226,24860,35443,34834,23625,35809,34009,22795,36604,34460,25769,36687,34985,26820,36419,36081,26378,36080,37176,28042,36510,35847],["NCCOCCOO",1,23494,35236,32851,22455,35574,31859,21981,34356,31042,21793,34390,29813,23195,36483,30884,22176,37273,30099,21248,37813,30728,22311,37299,28866],["NCCOCCSC",1,21806,33281,31705,21494,32013,31000,20164,32047,30236,20118,31558,29112,21407,30900,32033,22773,30357,32339,22597,28682,33004,22700,29050,34735],["NCCOCCC",1,19089,32563,30812,17870,32795,30041,18134,33385,28651,17631,32787,27686,16924,33629,30910,17747,34037,32122,18874,33036,32199],["NCCOCCON",1,18911,34461,28536,19094,35087,27218,20022,34211,26413,19815,34006,25215,19702,36480,27249,18630,37462,27653,18439,37726,28853,17882,37905,26657],["NCCOC",1,20968,33645,27109,21970,32911,26353,21430,31626,25671,21839,31301,24560,23117,32598,27305],["NCCOCCCC",1,20530,30927,26325,19944,29642,25856,18550,29853,25197,17807,28884,25013,19795,28681,27056,21127,28255,27663,20938,27377,28907,21966,27538,26596],["NCCOCO",1,18191,31093,24849,16810,31382,24453,16395,30504,23259,15281,29938,23195,16805,32885,24099,15453,33264,23963],["NCCOC",1,17342,30335,22332,17064,29598,21121,16797,28146,21497,15874,27531,20947,18207,29720,20117],["NCCOCCCC",1,17602,27635,22414,17466,26204,22777,16220,25963,23618,15586,24917,23447,18661,25818,23633,19511,24693,23096,19433,24627,21583,20961,24818,23618],["NCCOCO",1,15854,26904,24486,14596,26718,25190,13409,26740,24229,12479,26015,24567,14256,27726,26324,15017,28862,26111],["NCCOCCOO",1,13446,27569,23159,12279,27553,22226,12230,26197,21525,11160,25628,21415,12366,28643,21147,12088,30050,21693,11241,30145,22573,12647,31041,21183],["NCCOCCCC",1,13396,25672,21129,13479,24421,20394,12960,23249,21227,12212,22382,20745,14942,24229,19985,15171,22913,19307,14445,22851,17984,16645,22571,19086],["NCCOCCNCCN",1,13364,23231,22513,12867,22109,23301,11369,22285,23634,10645,21288,23717,13701,21961,24594,15070,21321,24285,16104,22099,23787,15540,20004,24403,17165,21264,23605,16853,19969,23975],["NCCOC",1,10952,23548,23856,9530,23735,24233,8579,23519,23039,7502,22969,23232,9252,25091,24885],["NCCOCCNCCN",1,8986,23947,21853,8022,23944,20740,8165,22829,19715,7201,22454,19030,8074,25298,20072,7716,26378,21101,6668,26221,22047,8302,27608,21302,6618,27384,22827,7625,28214,22352],["NCCOCCCCN",1,9323,22274,19621,9575,21230,18637,9871,19875,19293,9096,18934,19116,10735,21689,17727,10380,22989,16969,9082,22840,16157,8749,24058,15293,7481,23794,14571],["NCCOCCCC",1,10896,19799,20132,11366,18498,20573,10414,17950,21640,10071,16768,21599,12791,18611,21194,13775,19087,20144,15131,19271,20754,13809,18124,18966],["NCCOCCCNCNN",1,10063,18817,22550,9036,18540,23607,9367,17343,24471,8553,16421,24668,7651,18349,22949,7091,19615,22368,6579,19122,21024,5345,19634,20726,4893,19369,19489,5603,18732,18544,3676,19680,19296],["NCCOCCC",1,10569,17346,24993,11044,16271,25840,10432,16441,27213,10420,17550,27763,12546,16389,25930,13055,15439,26997,13196,16168,24547],["NCCOCCOO",1,9877,15371,27771,9250,15569,29098,10357,16017,30102,11461,15508,30056,8671,14258,29563,7872,14491,30841,6660,14653,30737,8458,14553,31923],["NCCOCCC",1,10065,16940,30955,11027,17538,31875,11758,16525,32733,12870,16799,33185,10218,18432,32779,9184,18951,31811,8805,17699,31017],["NCCOCCC",1,11134,15383,32967,11755,14449,33883,13109,13989,33343,14038,13662,34092,10748,13286,34057,10631,12396,32844,11141,12421,35183],["NCCOCCON",1,13240,13980,32032,14456,13409,31401,15662,14338,31555,16759,13792,31468,14254,13122,29891,13131,12101,29745,13395,10906,29893,11886,12577,29477],["NCCOCCCCCCC",1,15475,15616,31842,16589,16534,32072,17390,16108,33327,18625,16206,33348,16114,17988,32192,15668,18490,30834,16577,19212,30106,14400,18218,30351,16232,19674,28875,14050,18686,29087,14974,19408,28363],["NCCOCCCCN",1,16684,15610,34310,17286,15093,35575,18141,13902,35293,19224,13832,35868,16223,14852,36668,15541,16206,36788,14478,16372,37854,13343,15351,37753,12378,15648,38840],["NCCOCCCC",1,17714,13049,34360,18465,11838,34052,19732,12177,33277,20782,11657,33609,17591,10879,33280,16259,10581,33942,15342,9697,33052,16506,9828,35224],["NCCOCCCC",1,19691,13061,32309,20901,13448,31592,21852,14223,32535,23075,14051,32479,20471,14282,30392,21693,14822,29625,22665,13756,29168,21252,15727,28467],["NCCOCO",1,21309,15064,33421,22150,15789,34386,22959,14822,35278,24186,15065,35481,21232,16719,35232,20698,17815,34478],["NCCOCCNCCN",1,22278,13783,35814,22911,12744,36623,24068,12110,35832,25200,11939,36320,21873,11764,37178,22579,10632,37917,22554,9364,37413,23297,10601,39088,23289,8603,38241,23759,9318,39294],["NCCOCS",1,23805,11814,34550,24854,11095,33759,25982,12026,33385,27104,11555,33234,24249,10432,32527,23138,9076,32889],["NCCOCCCC",1,25725,13315,33271,26820,14237,32966,27677,14381,34236,28908,14420,34163,26099,15541,32571,26705,16496,31539,26893,15834,30211,25735,17667,31331],["NCCOCCCC",1,27020,14396,35391,27758,14487,36675,28640,13252,36889,29836,13371,37276,26631,14625,37680,26772,15521,38813,27219,16939,38474,25475,15429,39587],["NCCOCCC",1,28099,12065,36574,28851,10838,36611,30028,10888,35655,31120,10438,35999,27953,9648,36291,28773,8423,35968,26954,9359,37440],["NCCOCOC",1,29841,11462,34488,30922,11462,33492,32033,12368,34017,33226,12038,33935,30316,11954,32119,29378,11011,31580,31414,12022,31091],["NCCOCCCC",1,31629,13546,34571,32630,14486,35070,33405,13825,36235,34639,13934,36336,31929,15738,35522,31708,16844,34489,31957,16548,33053,30521,17694,34774],["NCCOC",1,32656,13156,37102,33335,12530,38254,34404,11520,37828,35497,11396,38395,32268,11823,39073],["NCCOC",1,34088,10752,36791,34957,9723,36251,36200,10287,35552,37116,9507,35368,34250,8797,35259],["NCCOCCNCCN",1,36182,11555,35172,37257,12132,34368,38025,13198,35122,39123,13539,34652,36743,12785,33040,36417,11746,32001,37440,11259,31174,35182,11149,31690,36769,10282,30346,35390,10220,30664],["NCCOCCCC",1,37450,13708,36199,38112,14838,36908,38358,14435,38359,37798,15077,39236,37229,16065,36955,36930,16731,35594,36287,18112,35768,38160,16851,34704],["NCCOCCC",1,39144,13416,38621,39431,12881,39980,39868,14044,40901,39329,14179,41994,40545,11867,39753,41167,12217,38416,39951,12712,37645],["NCCOC",1,40762,14947,40465,41227,15967,41451,40231,17103,41726,40213,17704,42805,42518,16565,40945],["NCCOCCCOO",1,39433,17445,40757,38568,18653,40846,37146,18377,41379,36455,19320,41746,38398,19210,39419,39637,19876,38835,40544,18835,38187,40187,17660,38087,41636,19210,37747],["NCCOCCCCCCC",1,36707,17144,41356,35361,16758,41786,35201,16625,43322,34857,15575,43873,34942,15482,41041,33413,15253,41000,32623,15989,40135,32836,14321,41845,31252,15782,40103,31457,14108,41831,30676,14844,40950],["NCCOCOC",1,35389,17736,43993,35260,17750,45435,33782,17856,45759,32999,18187,44876,35950,18991,45969,35347,20248,45451,37359,19015,45712],["NCCOCCC",1,33420,17642,47011,32050,17811,47486,31472,19155,47113,30339,19260,46661,32114,17620,49015,33281,16654,49156,34283,17131,48102],["NCCOC",1,32248,20203,47303,31702,21507,47022,31523,21684,45502,30562,22299,45045,32527,22646,47649],["NCCOCCC",1,32376,21142,44738,32233,21326,43293,31080,20459,42781,30288,20921,41961,33535,21022,42546,33373,20862,41027,34644,22041,42821],["NCCOCCNCCN",1,30977,19255,43281,29820,18366,42981,28514,19122,43240,27600,19072,42416,30022,17120,43849,28995,16004,43777,29194,14792,44432,27800,15972,43100,28074,13970,44166,27189,14701,43331],["NCCOC",1,28427,19761,44379,27236,20484,44738,26962,21611,43726,25817,21765,43262,27330,21026,46155],["NCCOCO",1,28036,22329,43372,27898,23457,42478,27505,22944,41087,26635,23571,40452,29170,24281,42397,29384,24910,43671],["NCCOCCCC",1,28104,21852,40688,27761,21396,39337,26339,20880,39269,25703,21020,38216,28676,20275,38912,30076,20674,38491,30997,19477,38469,30026,21343,37150],["NCCOCCOO",1,25858,20233,40345,24482,19677,40328,23509,20859,40241,22485,20875,39553,24254,18861,41602,22933,18080,41572,22708,17357,40623,22094,18214,42447],["NCCOCCCCN",1,23850,21906,40965,22980,23034,40983,23026,23757,39618,22002,24211,39078,23486,23733,42246,22791,24911,42664,23354,25187,44082,22849,26604,44288,23497,27255,45390],["NCCOCCCCCCC",1,24169,23819,39031,24273,24392,37691,23443,23607,36667,22725,24241,35878,25742,24442,37297,25961,24827,35836,25699,26095,35359,26417,23872,34990,25940,26367,34025,26668,24130,33664,26436,25370,33186],["NCCOCCCC",1,23507,22286,36717,22798,21492,35708,21301,21608,35958,20523,21608,34998,23251,20033,35742,24668,19832,35202,25197,18449,35471,24645,20129,33699],["NCCOC",1,20913,21750,37210,19486,22010,37516,19020,23344,36924,17910,23461,36394,19234,21932,39030],["NCCOCO",1,19847,24372,36970,19447,25677,36430,19375,25618,34910,18437,26223,34343,20470,26756,36750,20351,26941,38122],["NCCOCCC",1,20351,24938,34319,20248,24824,32848,18920,24135,32521,18220,24628,31619,21481,24098,32306,21391,23639,30853,22714,24982,32449],["NCCOCO",1,18610,23038,33244,17386,22258,32983,16135,23138,33174,15187,23046,32386,17348,21072,33928,18347,20164,33565],["NCCOCOC",1,16150,24009,34165,15048,24887,34391,14906,25882,33273,13793,26183,32861,15303,25607,35726,15101,24691,36744,14326,26739,35992],["NCCOCCC",1,15980,26414,32751,15862,27407,31689,15412,26666,30423,14576,27190,29683,17235,28086,31501,17397,28836,30190,17637,28952,32703],["NCCOCCCC",1,15901,25452,30178,15478,24797,28927,14003,24348,28930,13408,24043,27878,16362,23598,28589,17804,23877,28173,18526,22568,27994,17977,24834,26997],["NCCOCOC",1,13420,24294,30113,12012,23839,30264,11074,25014,30515,9872,24819,30665,12090,22881,31466,12299,21572,31053,11588,23124,32833],["NCCOCO",1,11616,26213,30523,10960,27463,30883,9701,27809,30098,8761,28367,30672,11917,28627,30593,12302,28866,31827],["NCCOCCCCN",1,9767,27498,28834,8746,27988,27910,7822,26859,27519,7125,27017,26532,9407,28577,26677,10217,29799,27040,11173,30054,25900,11888,31378,26038,12783,31477,24864],["NCCOCCCCCCCO",1,7826,25766,28250,7016,24613,27851,5512,24873,27944,4748,24277,27171,7281,23374,28665,8418,22473,28179,8259,21102,28249,9603,22983,27693,9253,20233,27834,10635,22101,27269,10439,20725,27341,11375,19887,26861],["NCCOCCCNCNNO",1,5112,25735,28840,3668,26041,28946,3454,27426,29542,4403,27965,30124,2899,24956,29664,3346,24743,31112,2351,23783,31742,2848,23575,33082,2141,22897,33995,1017,22222,33695,2631,22827,35217,2341,27937,29423]],"B":[["NCCOCCC",1,16354,-7934,42428,15844,-7567,41088,16042,-8685,40045,15733,-9889,40217,16406,-6204,40576,15376,-5052,40650,17744,-5766,41178],["NCCOCCNCCN",1,16531,-8199,38969,16788,-8936,37762,18062,-8419,37066,18089,-7498,36224,15598,-8720,36838,16069,-9266,35497,16357,-8404,34381,16313,-10602,35171,16787,-9273,33322,16760,-10629,33816],["NCCOCCCC",1,19143,-9024,37458,20390,-8696,36777,20800,-9920,35956,20604,-11061,36391,21443,-8367,37857,21162,-7017,38529,21874,-6889,39850,21573,-5856,37649],["NCCOCOC",1,21312,-9659,34777,21919,-10764,34060,23184,-11233,34779,23713,-10509,35608,22283,-10250,32666,23359,-9314,32741,21099,-9633,31908],["NCCOCCC",1,23670,-12442,34549,24817,-12939,35295,26042,-12075,35050,26920,-12003,35931,25066,-14360,34849,24029,-14692,33790,23053,-13529,33749],["NCCOCCCOO",1,26026,-11461,33870,27149,-10600,33493,27096,-9317,34326,28142,-8726,34702,27183,-10278,31986,25838,-10422,31243,25276,-11859,31150,26046,-12828,31190,24044,-12004,31078],["NCCOCCCOO",1,25853,-8926,34551,25620,-7705,35341,25974,-7980,36799,26669,-7182,37418,24216,-7176,35177,23990,-6449,33826,22577,-5898,33788,22419,-4761,33305,21666,-6614,34240],["NCCOCCCCN",1,25528,-9083,37310,25826,-9460,38677,27353,-9570,38867,27928,-9043,39831,25132,-10818,38903,25431,-11311,40312,25131,-12795,40510,25655,-13289,41871,25460,-14768,41967],["NCCOCO",1,28050,-10235,37940,29480,-10401,38125,30215,-9039,38025,31209,-8792,38734,30035,-11460,37135,30337,-10689,35977],["NCCOC",1,29700,-8106,37217,30322,-6794,37167,30158,-6007,38499,31080,-5318,38965,29637,-6034,36059],["NCCOCCC",1,28978,-6134,39116,28738,-5414,40391,29678,-5935,41491,30327,-5174,42224,27263,-5605,40729,27007,-5342,42195,26365,-4723,39862],["NCCOCOC",1,29713,-7245,41569,30470,-8033,42563,31961,-7762,42437,32627,-7457,43419,30120,-9475,42249,28888,-9705,42848,31109,-10498,42705],["NCCOC",1,32451,-7803,41240,33856,-7589,40945,34325,-6218,41399,35314,-6160,42114,34093,-7732,39432],["NCCOCCCC",1,33636,-5129,41025,34023,-3783,41473,33878,-3630,42986,34657,-2942,43647,33010,-2885,40749,33389,-1448,40587,34809,-1070,40271,32264,-410,40645],["NCCOCCCCNCCCCC",1,32854,-4271,43535,32624,-4021,44961,33734,-4613,45836,33962,-4104,46944,31281,-4580,45391,30860,-4055,46791,30898,-4718,48008,30348,-2790,47041,30430,-3905,49020,30087,-2702,48425,30100,-1726,46198,29561,-1580,49023,29585,-590,46800,29323,-527,48170],["NCCO",1,34389,-5625,45280,35504,-6299,45972,36684,-5366,46133,37572,-5651,46954],["NCCOCCCCN",1,36641,-4284,45390,37678,-3282,45465,37323,-2103,46355,38145,-1176,46473,37968,-2715,44091,38237,-3884,43145,38649,-3338,41800,39140,-4377,40804,39742,-3561,39743],["NCCOCCC",1,36160,-2121,46953,35638,-965,47714,36042,-981,49184,35907,-2024,49822,34127,-1000,47611,33507,-117,48689,33755,-482,46201],["NCCOCCON",1,36573,128,49707,36740,246,51177,35408,777,51710,35083,1964,51514,37819,1275,51480,38066,1469,52974,37195,1285,53837,39318,1859,53233],["NCCOCCC",1,34708,-140,52312,33287,127,52645,33202,1301,53618,32376,2189,53455,32583,-1182,53109,31150,-925,53544,32552,-2227,52000],["NCCOCCOO",1,34113,1386,54550,34090,2443,55551,34354,3778,54874,33652,4766,55138,35159,2188,56623,34726,1206,57728,33586,715,57667,35517,987,58665],["NCCOCCCOO",1,35323,3812,53992,35669,5129,53410,34596,5640,52430,34198,6813,52481,36967,4916,52692,37188,5947,51615,38482,5597,50865,38421,4907,49832,39558,5929,51388],["NCCOCCC",1,34156,4731,51560,33081,5057,50609,31779,5415,51342,31012,6285,50876,32908,3878,49639,31625,4022,48828,34155,3865,48721],["NCCO",1,31556,4731,52452,30370,5018,53268,30366,6475,53792,29381,7230,53689],["NCCO",1,31499,6872,54408,31706,8235,54885,31584,9254,53757,30977,10303,53916],["NCCOCCCOO",1,32156,8934,52619,32156,9873,51497,30734,10078,50959,30367,11249,50719,33050,9351,50400,33347,10515,49425,34274,9991,48342,34089,10194,47097,35163,9292,48847],["NCCOC",1,30024,8983,50834,28695,9073,50193,27696,9761,51124,26929,10615,50683,28259,7668,49863],["NCCOCCCC",1,27727,9387,52416,26838,10083,53364,27194,11563,53474,26341,12456,53521,26740,9421,54734,25541,10023,55482,24206,9580,54891,25569,9495,56899],["NCCO",1,28493,11887,53516,28768,13295,53618,28412,14065,52334,27928,15193,52406],["NCCOCCCNCNN",1,28664,13494,51197,28303,14244,50006,26779,14336,49916,26318,15345,49382,28833,13568,48752,30300,13914,48431,30743,13225,47131,32183,13216,46986,32863,13979,46134,32269,14806,45325,34171,13955,46121],["NCCOCCCC",1,26050,13319,50401,24591,13462,50450,24249,14739,51216,23431,15553,50794,23930,12222,51043,22432,12351,51261,21742,12305,49918,21899,11313,52234],["NCCOCCCC",1,24917,14948,52342,24486,16020,53192,24957,17362,52664,24409,18412,53045,25130,15834,54579,24355,15047,55616,23451,13980,55168,25240,14531,56759],["NCCOCCC",1,25990,17328,51857,26497,18566,51241,25709,18970,49970,25421,20173,49827,27978,18398,50882,28545,19504,49998,28784,18331,52153],["NCCOCCC",1,25466,18011,49100,24831,18347,47795,23336,18590,48009,22796,19465,47343,25082,17195,46857,24433,17397,45487,26583,17033,46698],["NCCOCCCCCCCO",1,22726,17860,48941,21281,17989,49210,21070,18323,50693,20701,17408,51439,20560,16652,48872,20848,16213,47427,20317,16904,46356,21645,15123,47182,20599,16511,45049,21932,14740,45882,21421,15431,44820,21860,15141,43544],["NCCOCCC",1,21298,19556,51090,21419,19909,52484,20133,19661,53264,20193,19587,54481,21815,21382,52588,21898,21899,51195,21735,20688,50273],["NCCOCCCCNCCCCC",1,18994,19510,52636,17833,19249,53458,17849,17847,54129,17118,17572,55102,16602,19483,52563,16523,18700,51255,15880,17480,51066,17049,19066,50000,16000,17115,49759,16707,18061,49094,17780,20169,49585,17052,18078,47745,18112,20200,48228,17766,19184,47344],["NCCOCOC",1,18738,16979,53653,18884,15648,54251,19515,15742,55626,19528,14729,56321,19726,14743,53392,20984,15275,53186,19094,14632,52010],["NCCOCCCON",1,20040,16910,55936,20679,17237,57268,19660,17195,58393,20045,17046,59545,21420,18576,57251,22668,18513,56403,23363,19875,56433,23124,20651,57362,24222,20092,55430],["NCCOCCCNCNN",1,18376,17292,58032,17234,17277,58969,17264,16113,59982,16803,16301,61096,15982,17345,58109,15197,16078,58038,14213,16125,56863,13062,16875,57279,12146,16359,58098,12148,15063,58362,11147,17175,58518],["NCCOCCCCCCC",1,17843,14967,59706,17773,13779,60581,18959,13744,61575,18948,12920,62457,17945,12520,59675,16776,12463,58708,16975,12794,57386,15514,12096,59163,15906,12763,56495,14441,12059,58266,14659,12402,56924],["NCCOCCCCCCC",1,19916,14635,61367,21286,14521,61869,21671,15718,62740,22860,15937,62940,22288,14387,60678,21991,13123,59863,21587,13199,58532,22108,11888,60432,21289,12040,57817,21811,10725,59715,21387,10809,58380],["NCCOCCCOO",1,20776,16486,63293,21340,17590,64131,21958,17147,65486,22743,17848,66120,20332,18737,64242,18946,18355,64797,17899,19482,64626,18162,20485,63939,16808,19313,65181],["NCCOCO",1,21716,15931,65909,22437,15303,67042,23945,15205,66717,24789,14978,67574,21707,13955,67078,22340,12828,67482],["NCCOCCCCCCC",1,24315,15361,65449,25663,15037,65014,26643,16216,65118,27810,16036,64770,25615,14526,63559,25176,13080,63240,25532,12552,62029,24431,12310,64089,25158,11273,61676,24057,11025,63745,24425,10510,62533],["NCCO",1,26252,17397,65561,27262,18455,65724,27359,19387,64506,26358,19792,63900],["NCCOCCOO",1,28576,19708,64174,28834,20772,63194,28758,20222,61769,29564,19343,61392,30239,21280,63470,30540,22526,62638,31734,22855,62601,29619,23140,62051],["NCCOCCCC",1,27720,20745,61098,27375,20446,59708,27357,21764,58890,26760,21893,57821,26037,19684,59656,26036,18260,60257,24694,17546,60040,27158,17345,59785],["NCCOCO",1,28090,22771,59328,27873,24120,58740,28603,24350,57428,28171,25198,56644,28355,25180,59710,29766,24953,59949],["NCCOCOC",1,29697,23653,57206,30371,23772,55921,30696,22381,55357,30557,21379,56081,31659,24543,56102,32596,23681,56730,31556,25895,56838],["NCCOCCC",1,31067,22320,54080,31435,21077,53439,32530,20355,54204,32428,19143,54504,31847,21481,52048,30979,22672,51754,31016,23409,53074],["NCCOCCOO",1,33555,21145,54552,34677,20571,55303,34208,20007,56648,34639,18928,57062,35832,21573,55410,36571,21662,54055,36732,20658,53348,36957,22773,53688],["NCCOC",1,33339,20706,57319,32849,20209,58633,32061,18898,58500,32160,17955,59293,31933,21283,59200],["NCCOCCC",1,31252,18851,57474,30488,17642,57202,31427,16495,56870,31287,15392,57421,29523,17865,56001,28828,16579,55569,28523,18982,56200],["NCCOCCSC",1,32360,16735,55956,33125,15602,55454,34029,15070,56570,34354,13880,56538,33976,15954,54218,33147,16353,52980,31856,15153,52533,32796,13741,52082],["NCCO",1,34366,15943,57509,35271,15584,58604,34559,15142,59894,35179,14672,60839],["NCCOCCON",1,33267,15200,59926,32529,14881,61137,32482,13382,61379,32002,12587,60579,31115,15373,60936,30297,15180,62196,30164,14101,62751,29748,16275,62631],["NCCOCCC",1,32951,12988,62515,33114,11569,62832,31801,10807,62987,31808,9594,62750,33959,11558,64102,33828,12920,64717,33525,13880,63571],["NCCOCCCCN",1,30757,11533,63370,29424,10911,63446,28869,10612,62057,28261,9554,61815,28513,11869,64132,28341,11367,65519,28997,12337,66444,28751,11908,67892,29035,13062,68742],["NCCOCCC",1,29119,11568,61203,28714,11335,59806,29466,10128,59235,28894,9231,58601,28982,12556,58980,29016,12233,57485,28063,13718,59318],["NCCOCCCCN",1,30770,10082,59468,31563,8922,58985,31055,7600,59595,30852,6581,58922,32987,9152,59438,33686,10227,58656,35077,10482,59279,36080,11021,58249,37312,11423,58969],["NCCOC",1,30752,7634,60871,30229,6396,61511,28865,5965,60952,28624,4776,60775,30077,6643,63004],["NCCOCCNCCN",1,28005,6939,60698,26692,6576,60153,26878,6020,58750,26247,5024,58356,25719,7730,60237,24300,7240,59912,23609,6217,60680,23482,7634,58869,22355,6046,60046,22280,6890,58969],["NCCO",1,27787,6632,58059,28008,6204,56647,28491,4764,56571,28163,3958,55706],["NCCOCCCCN",1,29277,4452,57541,29782,3106,57579,28720,2075,57913,28734,955,57415,30857,3209,58655,31188,1865,59183,32045,1930,60447,31638,701,61284,32376,661,62580],["NCCOCCCCN",1,27832,2451,58739,26789,1571,59130,25777,1388,57964,25309,255,57694,26086,2204,60350,24857,1430,60786,24326,1860,62152,24322,611,63084,23657,893,64375],["NCCOCCC",1,25464,2519,57317,24549,2436,56109,25200,1612,54991,24607,650,54485,24200,3866,55673,23649,3973,54243,23337,4549,56725],["NCCOCCCC",1,26441,1888,54670,27049,1114,53573,27358,-376,53874,27421,-1225,52975,28262,1918,53189,28500,2197,51708,29416,1138,51143,27315,2545,50831],["NCCO",1,27603,-717,55120,27789,-2089,55517,26481,-2891,55314,26518,-4030,54824],["NCCOC",1,25337,-2267,55680,24081,-2917,55343,23862,-3038,53838,23357,-4052,53340,22931,-2156,55944],["NCCOCCCCCCC",1,24210,-1977,53140,24173,-2057,51678,25025,-3247,51172,24551,-4058,50354,24632,-698,51126,24572,-623,49594,23438,-137,48979,25649,-1038,48823,23344,-51,47609,25561,-961,47450,24403,-466,46849],["NCCOCO",1,26217,-3360,51684,27186,-4372,51211,26598,-5784,51394,26588,-6681,50498,28584,-4130,51911,29517,-5054,51450],["NCCOCCOO",1,26067,-5931,52580,25484,-7237,52945,24271,-7534,52038,23972,-8679,51653,25225,-7252,54472,26499,-7178,55370,27671,-7309,54942,26287,-6952,56565],["NCCO",1,23574,-6508,51609,22479,-6674,50634,22931,-7142,49243,22144,-7778,48511],["NCCOCCCC",1,24219,-6841,48872,24684,-7245,47560,24816,-8747,47499,24897,-9265,46397,26058,-6730,47203,26083,-5237,47147,27472,-4635,46878,24994,-4571,46323],["NCCOC",1,24826,-9407,48649,24861,-10858,48621,23463,-11440,48383,23392,-12648,48200,25309,-11397,49979],["NCCOCCNCCN",1,22389,-10622,48391,21016,-11150,48339,20242,-10397,47274,19083,-10060,47479,20350,-10924,49684,21060,-11731,50787,21806,-11149,51830,21094,-13114,50926,22291,-12177,52618,21853,-13374,52060],["NCCOCCCC",1,20912,-10161,46172,20310,-9380,45092,19021,-10046,44608,18137,-9309,44161,21293,-9285,43958,22009,-7921,43873,21720,-6811,44881,23470,-8085,43526],["NCCOCCOO",1,18915,-11368,44801,17728,-12161,44438,16541,-11876,45338,15472,-12374,45054,17967,-13640,44681,18789,-14211,43555,19377,-15263,43786,18789,-13642,42455],["NCCOCCON",1,16754,-11191,46420,15662,-10976,47384,16004,-9787,48301,16210,-9924,49498,15454,-12335,48074,14680,-12372,49384,13508,-11971,49440,15408,-12822,50411],["NCCOCCCC",1,16062,-8624,47722,16319,-7425,48538,15129,-7134,49439,15297,-6648,50562,16521,-6290,47557,17787,-6394,46726,17768,-5435,45550,19045,-6172,47548],["NCCOCCCCN",1,13902,-7435,48936,12761,-6990,49737,12744,-7748,51044,12463,-7175,52094,11455,-7201,49001,11174,-6024,48077,10039,-6362,47121,8843,-6795,47925,7687,-7168,47051],["NCCO",1,13073,-9007,50961,13068,-9762,52224,14239,-9345,53124,14094,-9310,54359],["NCCOCOC",1,15363,-9057,52469,16592,-8690,53214,16363,-7370,53945,16869,-7239,55056,17809,-8603,52285,18029,-9893,51680,19080,-8222,52982],["NCCOCCCCCCC",1,15574,-6446,53348,15493,-5091,53897,14159,-4802,54558,13912,-3651,54910,15768,-4021,52840,17240,-3989,52469,17688,-4437,51237,18133,-3533,53403,19050,-4403,50915,19491,-3502,53068,19953,-3933,51822],["NCCOC",1,13342,-5834,54696,11965,-5642,55250,11948,-5047,56646,11220,-4096,56886,11180,-6958,55275],["NCCOCOC",1,12742,-5552,57553,12745,-4932,58888,13352,-3533,58843,12859,-2664,59556,13638,-5719,59880,13283,-7062,59829,13324,-5296,61325],["NCCOCCCC",1,14424,-3346,58046,14949,-1980,58019,13919,-1018,57409,13864,157,57796,16251,-1943,57246,17466,-2393,58026,18666,-2229,57124,17673,-1484,59233],["NCCOCO",1,13105,-1518,56475,12077,-634,55888,11077,-131,56951,10760,1070,57082,11389,-1452,54786,10331,-655,54229],["NCCOCCCOO",1,10569,-1104,57676,9667,-850,58830,10227,188,59805,9599,1203,60147,9331,-2202,59534,8649,-3127,58526,8192,-4428,59212,7403,-4325,60157,8687,-5510,58862],["NCCOCCCC",1,11467,-58,60166,12116,844,61063,12241,2264,60514,11998,3262,61215,13473,198,61321,14206,1151,62210,13702,1004,63667,15718,961,62105],["NCCOCCNCCN",1,12638,2341,59256,12830,3701,58736,11467,4456,58574,11428,5684,58651,13501,3607,57370,15032,3476,57457,15643,2270,57709,16002,4439,57291,16999,2563,57711,17223,3859,57454],["NCCOCS",1,10410,3728,58300,9109,4359,58287,8590,4650,59728,8327,5799,60046,8148,3403,57526,6420,4039,57528],["NCCOCCOO",1,8427,3642,60563,7634,3817,61781,8411,4588,62840,7856,5355,63633,7352,2460,62377,6333,1678,61577,5653,2279,60752,6243,468,61812],["NCCOCCCCN",1,9678,4397,62861,10416,5013,63963,11296,6149,63496,11389,7132,64206,11302,3940,64610,10460,2866,65296,9620,3503,66414,8859,2414,67157,7896,3031,68053],["NCCOCCCC",1,11989,6041,62353,12877,7111,61977,12238,8208,61103,12804,9296,60978,14099,6489,61317,14802,5341,62107,15885,4727,61191,15445,5979,63359],["NCCOCCNCCN",1,11091,7920,60492,10366,8905,59639,11219,9435,58480,11210,10643,58206,9842,10097,60466,9272,9541,61783,8128,8741,61787,9754,9685,63076,7882,8376,63106,8871,8953,63886],["NCCOCCC",1,11895,8538,57774,12763,9027,56692,11947,8908,55353,11586,7815,54939,13995,8155,56623,14831,8454,55399,14916,8272,57851],["NCCOCCOO",1,11720,10012,54691,11004,10039,53385,11888,9182,52469,13084,9436,52346,11051,11505,52950,10454,11761,51576,10284,12961,51253,10124,10755,50905],["NCCOCCC",1,11346,8196,51843,12120,7265,50971,12789,7961,49780,13669,7352,49146,11159,6213,50510,9923,6396,51381,9958,7789,51966],["NCCOCCCOO",1,12414,9216,49499,13161,9923,48432,14638,10066,48828,15502,10049,47959,12508,11250,48170,13160,12062,47083,12931,11383,45724,12009,10571,45534,13725,11745,44868],["NCCOCCON",1,14949,10098,50151,16341,10139,50554,17100,8900,50108,18308,9047,49848,16413,10234,52089,15933,11595,52609,16583,12601,52389,14815,11624,53349],["NCCOCCCCCCC",1,16494,7742,50015,17212,6571,49571,17623,6740,48087,18680,6252,47682,16420,5289,49740,15835,5080,51141,16617,5383,52237,14554,4613,51310,16113,5221,53507,14044,4445,52593,14845,4757,53686],["NCCOCCCNCNN",1,16783,7391,47310,17113,7538,45898,18258,8523,45716,19133,8322,44858,15871,8086,45162,14783,7006,45135,13363,7578,44979,12400,6501,44692,11219,6812,44074,10790,8113,43987,10448,5804,43593],["NCCOCCCC",1,18163,9626,46477,19242,10631,46476,20561,9949,46895,21598,10194,46254,18948,11746,47443,17774,12692,47071,17595,13715,48198,18003,13414,45753],["NCCOCCCC",1,20505,9117,47935,21763,8441,48342,22274,7526,47232,23471,7501,46930,21581,7735,49644,22842,7043,50171,23969,7994,50491,22489,6205,51341],["NCCO",1,21421,6811,46579,21854,5898,45555,22508,6685,44419,23516,6205,43877],["NCCOCCON",1,21984,7873,44084,22640,8615,42982,23996,9212,43415,24941,9194,42630,21698,9684,42489,20665,9034,41561,20793,7888,41061,19686,9870,41339],["NCCOCCC",1,24115,9656,44666,25402,10092,45145,26384,8947,45241,27587,9135,44963,25206,10799,46499,26548,11009,47137,24481,12160,46311],["NCCOCCCC",1,25898,7759,45637,26769,6578,45682,27354,6292,44285,28547,6001,44150,26011,5380,46250,26887,4097,46341,28152,4249,47191,26146,2923,46919],["NCCOCCC",1,26515,6334,43264,26998,6137,41906,28089,7161,41553,29107,6809,40927,25780,6102,40971,26220,6160,39519,25004,4798,41193],["NCCOCS",1,27899,8430,41902,28891,9484,41608,30168,9159,42366,31247,9362,41802,28517,10889,41969,27124,11512,40920],["NCCOCCC",1,30008,8702,43566,31195,8320,44321,31958,7174,43712,33198,7271,43658,30868,8020,45796,32037,7442,46551,30508,9291,46522],["NCCOCCCC",1,31263,6158,43245,31975,5063,42640,32682,5549,41386,33793,5078,41088,31020,3963,42379,30481,3274,43650,29350,2326,43344,31566,2565,44424],["NCCOC",1,31996,6445,40661,32597,6936,39436,33884,7718,39743,34895,7631,39034,31546,7795,38789],["NCCOCCNCCN",1,33834,8484,40791,35025,9297,41144,36169,8397,41625,37329,8637,41281,34590,10209,42226,35634,11209,42712,35930,11333,44064,36413,12091,41991,36917,12335,44176,37217,12803,42892],["NCCOCCNCCN",1,35821,7374,42406,36804,6431,42883,37426,5554,41821,38617,5307,41955,36182,5421,43827,36461,5783,45259,35999,7033,45798,37159,5048,46215,36413,7061,47158,37126,5831,47418],["NCCOCCCCCCC",1,36622,5075,40841,37073,4060,39902,37447,4636,38544,38078,3899,37772,36053,2975,39858,36108,2152,41144,35040,2135,42007,37232,1408,41440,35101,1385,43171,37294,666,42586,36245,648,43458],["NCCO",1,37090,5913,38312,37448,6564,37010,36964,5699,35856,35834,5151,35835],["NCCOCCCCN",1,37881,5477,34976,37489,4781,33711,37055,3321,33853,36408,2814,32932,38590,4856,32641,39724,3964,33041,40809,3801,31979,41761,2718,32525,42765,2294,31549],["NCCOCCCOO",1,37343,2671,34966,36806,1350,35201,35280,1349,35432,34613,306,35311,37460,832,36455,37967,-558,36276,38420,-1103,37628,37839,-2124,38088,39383,-514,38141],["NCCOCCCCCCC",1,34754,2529,35782,33307,2638,36011,32655,2874,34641,32253,3975,34293,33049,3768,37023,31644,3641,37628,31295,2552,38411,30746,4628,37375,30021,2422,38954,29455,4509,37919,29103,3404,38701],["NCCOCOC",1,32591,1848,33843,32157,2086,32459,30630,2285,32393,29949,1973,33351,32539,895,31601,31972,-290,32051,34032,664,31472],["NCCOCCC",1,30117,2766,31303,28647,2862,31065,27903,1581,31434,26903,1749,32158,28451,3355,29635,29778,4075,29348,30847,3255,30091],["NCCOCCC",1,28304,375,31017,27595,-863,31359,27640,-1172,32859,26653,-1668,33424,28235,-2012,30605,28861,-1306,29436,29366,11,30012],["NCCOCCC",1,28760,-896,33472,28879,-1063,34905,28014,-43,35650,27320,-417,36600,30353,-881,35305,30480,-973,36805,31194,-1989,34664],["NCCOCCCON",1,28038,1221,35253,27073,2189,35798,25629,1681,35699,24874,1719,36663,27190,3546,35135,26102,4437,35675,26101,5743,34926,26936,6004,34060,25137,6533,35283],["NCCOC",1,25228,1232,34520,23878,722,34336,23482,-383,35329,22372,-342,35860,23695,291,32861],["NCCOC",1,24394,-1297,35582,24185,-2395,36527,24033,-1817,37937,23085,-2207,38638,25354,-3350,36444],["NCCOCCCCCCCO",1,24901,-880,38293,24758,-293,39638,23493,548,39773,22949,648,40875,25998,548,39953,27051,-292,40702,27018,-394,42075,28035,-950,39997,27950,-1168,42752,28986,-1745,40668,28931,-1847,42049,29852,-2641,42734],["NCCOCCCON",1,23049,1185,38693,21780,1894,38751,20627,983,39115,19827,1384,39969,21481,2585,37436,22489,3699,37225,22273,5035,37967,23098,5912,37746,21256,5268,38764],["NCCOCCCCN",1,20639,-201,38523,19597,-1149,38832,19668,-1533,40313,18628,-1578,40981,19714,-2357,37969,19266,-2075,36534,19399,-3386,35814,19105,-3277,34328,19247,-4658,33819],["NCCOCCC",1,20907,-1765,40815,21051,-2190,42201,20599,-1109,43188,19833,-1407,44137,22480,-2640,42448,22693,-2859,43937,22744,-3956,41717],["NCCOCCC",1,21005,137,42890,20637,1168,43783,19147,1456,43710,18552,1766,44742,21374,2484,43727,22814,2239,44063,21213,3279,42436],["NCCOC",1,18529,1369,42549,17071,1540,42552,16349,389,43291,15331,606,43963,16646,1645,41104],["NCCO",1,16887,-803,43192,16320,-2021,43845,16396,-1902,45368,15415,-2215,46033],["NCCOCCC",1,17549,-1452,45866,17705,-1207,47281,16728,-143,47776,16074,-339,48812,19171,-848,47560,19318,-440,48999,19991,-2082,47260],["NCCOC",1,16575,944,47047,15705,2040,47463,14256,1568,47540,13487,1871,48452,15786,3163,46444],["NCCOCCON",1,13912,869,46482,12567,194,46426,12303,-742,47588,11196,-717,48119,12473,-758,45251,12327,129,44035,11863,1256,44179,12729,-353,42863],["NCCOC",1,13317,-1558,47912,13187,-2532,48981,13051,-1785,50310,12302,-2182,51205,14377,-3510,48977],["NCCOCCCC",1,13775,-726,50491,13683,-11,51748,12366,769,51826,11959,1173,52921,14874,939,51922,16149,321,52481,17240,1378,52465,16007,-124,53931],["NCCOC",1,11737,1032,50698,10516,1814,50756,9261,888,50852,8133,1378,51040,10404,2744,49530],["NCCOCCNCCN",1,9481,-400,50740,8370,-1335,50449,7329,-1471,51594,6134,-1715,51401,9054,-2655,50170,8023,-3708,49823,7799,-4803,50678,7197,-3746,48695,6766,-5556,50018,6405,-4892,48798],["NCCOCCCCN",1,7787,-1300,52787,6912,-1483,53940,6409,-141,54466,5784,-112,55528,7710,-2333,54962,7739,-3857,54609,6677,-4639,55428,6725,-6209,55482,7194,-6787,56803],["NCCOCCCCCCCO",1,6651,956,53785,6043,2266,54150,4505,2194,54049,3955,1495,53192,6617,3425,53364,7963,3938,53932,8069,5206,54478,9063,3112,53900,9279,5662,54987,10303,3538,54413,10419,4819,54952,11655,5281,55335],["NCCOCCNCCNO",1,3841,2836,54978,2345,2936,55067,1914,4182,55836,2791,4835,56434,1778,1727,55808,2270,1567,57265,1740,622,58119,3237,2214,57965,2387,700,59386,3313,1705,59250,699,4443,55870]],"C":[["NCCOCCC",1,5764,30548,33914,5523,32009,33851,4037,32262,33572,3422,31738,32620,6485,32712,32898,5796,33683,31930,7563,33438,33706],["NCCOCCCC",1,3466,33059,34465,2020,33179,34464,1621,34304,33511,2007,35444,33760,1487,33481,35858,1771,32353,36849,1234,32726,38211,1153,31058,36382],["NCCOCO",1,906,33946,32470,354,34932,31537,-777,35691,32240,-1321,35272,33279,-159,34163,30328,-1402,33544,30658],["NCCOCCC",1,-1115,36862,31729,-2254,37615,32233,-3524,36748,32269,-4336,36822,33193,-2441,38809,31300,-1199,38851,30423,-417,37558,30641],["NCCOC",1,-3673,35913,31276,-4845,35042,31329,-4730,34073,32511,-5714,33751,33155,-5011,34211,30053],["NCCOCCOO",1,-3550,33560,32717,-3384,32604,33837,-3745,33298,35152,-4399,32699,36027,-1933,32108,33912,-1590,31067,32836,-2431,30235,32394,-408,31087,32487],["NCCOCCCCN",1,-3302,34557,35252,-3551,35311,36521,-5002,35532,36757,-5483,35392,37880,-2835,36643,36511,-1351,36329,36419,-504,37564,36725,723,37459,35879,1519,38654,36096],["NCCOCOC",1,-5657,35865,35616,-7121,36089,35676,-7821,34821,36107,-8717,34888,36950,-7620,36612,34296,-7026,37847,34095,-9094,36856,34258],["NCCOCCON",1,-7380,33658,35537,-7940,32328,35820,-7747,31947,37271,-8701,31475,37909,-7390,31267,34880,-8015,31287,33483,-9066,31873,33245,-7320,30704,32563],["NCCOCCC",1,-6558,32235,37765,-6314,31902,39156,-7100,32798,40155,-7623,32258,41130,-4782,31967,39416,-4497,31665,40900,-4046,30922,38588],["NCCOCCCCN",1,-7163,34123,39910,-7951,35009,40765,-9408,34651,40668,-10115,34662,41670,-7726,36457,40405,-6290,36932,40585,-6179,38414,40193,-4757,38939,40362,-4241,39412,39030],["NCCOC",1,-9850,34268,39500,-11252,33879,39482,-11600,32646,40312,-12540,32655,41136,-11705,33646,38064],["NCCOC",1,-10812,31597,40057,-11002,30317,40735,-10869,30464,42249,-11725,29966,43006,-10036,29266,40195],["NCCOCCCCNCCCCC",1,-9790,31098,42655,-9498,31217,44107,-10539,32120,44787,-10927,31896,45944,-8105,31775,44267,-7631,31400,45651,-7549,32251,46756,-7194,30129,46049,-7088,31516,47861,-6894,30210,47429,-7079,28935,45352,-6522,29118,48192,-6678,27814,46113,-6408,27920,47502],["NCCO",1,-11022,33080,44019,-12142,33936,44390,-13369,33115,44788,-13901,33314,45893],["NCCOCCCCN",1,-13781,32208,43917,-14954,31336,44194,-14600,30377,45364,-15474,29749,45964,-15385,30617,42892,-16886,30786,42542,-17724,29821,43401,-19217,29666,43033,-19804,28651,43941],["NCCOCCC",1,-13333,30296,45749,-13038,29402,46879,-13476,30134,48134,-14232,29616,48985,-11573,28925,46860,-11079,28560,48240,-11396,27771,45862],["NCCO",1,-13018,31375,48120,-13371,32380,49124,-13169,31836,50525,-12065,31420,50933],["NCCOC",1,-14293,31822,51176,-14283,31451,52597,-14071,29963,52891,-13810,29594,54046,-15601,31918,53207],["NCCOCCNCCN",1,-14169,29084,51892,-13963,27629,52175,-12502,27192,52083,-12200,26014,52269,-14707,26828,51099,-16185,27208,51116,-16992,26787,52188,-16934,27967,50199,-18300,27302,51929,-18239,28020,50700],["NCCOC",1,-11655,28161,51769,-10227,27945,51524,-9580,27016,52572,-8900,26042,52240,-9571,29322,51359],["NCCO",1,-9848,27289,53815,-9395,26487,54929,-9923,25067,54861,-9159,24127,55038],["NCCOCCCOO",1,-11196,24873,54631,-11753,23538,54558,-11135,22737,53385,-10841,21530,53501,-13237,23717,54385,-13998,22423,54405,-15409,22900,54042,-16037,22309,53143,-15801,23940,54593],["NCCOCCCCCCCO",1,-10946,23433,52281,-10305,22751,51139,-8811,22428,51385,-8304,21449,50869,-10447,23603,49913,-11873,23903,49436,-12068,24779,48371,-12960,23297,50055,-13371,25051,47927,-14266,23561,49622,-14459,24444,48556,-15754,24732,48141],["NCCO",1,-8088,23269,52117,-6722,22973,52468,-6627,21704,53326,-5770,20822,53112],["NCCOC",1,-7486,21549,54309,-7482,20330,55112,-7786,19085,54254,-7220,18011,54412,-8494,20450,56280],["NCCOCCCOO",1,-8791,19232,53343,-9167,18065,52517,-7986,17668,51630,-7700,16460,51509,-10340,18463,51639,-10783,17261,50821,-11989,17650,49943,-12043,17255,48765,-12871,18345,50474],["NCCOC",1,-7308,18678,51066,-6140,18404,50203,-5067,17637,50991,-4520,16679,50446,-5597,19722,49693],["NCCOCCCC",1,-4826,18036,52256,-3845,17292,53117,-4272,15852,53345,-3482,14937,53226,-3707,18004,54477,-3007,19310,54353,-3034,19987,55685,-1590,19144,53868],["NCCOCCCOO",1,-5533,15632,53659,-6061,14322,53925,-5908,13493,52671,-5498,12339,52800,-7518,14397,54404,-8024,12997,54633,-9382,13041,55348,-9946,14123,55520,-9834,11970,55719],["NCCOCCCNCNN",1,-6255,14111,51516,-6103,13364,50258,-4631,12930,50082,-4383,11762,49746,-6555,14221,49130,-8070,14308,49087,-8509,15206,47932,-9976,15364,47881,-10791,14458,47350,-10342,13334,46775,-12078,14660,47474],["NCCOCCSC",1,-3714,13842,50345,-2253,13584,50218,-1783,12482,51168,-1068,11593,50713,-1468,14870,50427,6,14640,50271,916,16116,50700,654,16109,52487],["NCCOCCCCCCC",1,-2197,12536,52442,-1750,11501,53384,-2275,10116,53026,-1572,9123,53261,-2167,11845,54792,-1610,13152,55322,-293,13425,55118,-2390,14023,56046,274,14593,55577,-1832,15193,56497,-501,15484,56259],["NCCOCCCC",1,-3478,10014,52464,-4025,8664,52091,-3462,8184,50752,-3172,6991,50595,-5561,8693,51941,-6297,8966,53269,-7825,8943,53109,-5878,7969,54348],["NCCOCO",1,-3320,9096,49769,-2867,8650,48446,-1364,8445,48343,-915,7659,47513,-3195,9720,47397,-4593,9865,47248],["NCCOCCCCCCC",1,-569,9202,49144,907,9237,49118,1446,9190,50555,1917,10174,51144,1372,10519,48475,757,10724,47085,-144,11764,46908,1074,9876,46019,-727,11980,45666,497,10095,44790,-401,11149,44611],["NCCOCCC",1,1365,8013,51099,1640,7780,52514,3057,8213,52912,3311,8464,54088,1445,6300,52768,1010,5690,51469,901,6810,50455],["NCCOCOC",1,3949,8314,51972,5373,8707,52276,5346,10136,52845,6199,10543,53654,6168,8512,50929,5974,9660,50141,5405,7579,50002],["NCCOCOC",1,4340,10933,52474,4246,12332,52971,3982,12392,54479,4280,13396,55135,3178,13139,52218,1820,12650,52431,3533,13082,50703],["NCCOCCCCN",1,3469,11328,55044,3177,11361,56527,4456,11367,57347,4372,11639,58541,2443,10090,56932,1020,9946,56371,832,8452,56571,-473,7849,56461,-186,6524,57026],["NCCOCOC",1,5583,11054,56711,6854,11003,57466,7225,12403,57984,8089,12504,58874,8015,10467,56593,8281,11322,55513,7812,9099,56048],["NCCOCCCCCCCO",1,6605,13498,57460,6953,14843,57893,6041,15282,59025,6230,16370,59566,6819,15831,56776,7861,15515,55697,9156,15992,55865,7535,14775,54558,10134,15724,54910,8504,14516,53602,9820,14992,53779,10790,14793,52815],["NCCOCCCCCCC",1,5098,14428,59364,4095,14809,60421,3932,13735,61508,2794,13370,61855,2722,15082,59731,2685,16235,58718,3029,16008,57376,2281,17512,59102,3001,17052,56442,2254,18546,58172,2613,18341,56840],["NCCOCCC",1,5050,13258,62088,4995,12183,63077,4337,12710,64368,3786,11938,65145,6458,11768,63293,7245,13018,62991,6441,13718,61881],["NCCOCCNCCN",1,4325,14000,64544,3747,14629,65755,2272,15022,65640,1735,15643,66565,4531,15897,66052,4571,16925,64893,5086,16609,63627,4141,18245,64884,4957,17740,62868,4377,18756,63626],["NCCOCCCCCCC",1,1645,14671,64525,246,14981,64393,-616,13725,64520,-187,12614,64220,-42,15492,62969,144,16960,62657,-610,17558,61684,1052,17706,63316,-429,18891,61384,1229,19011,63027,494,19628,62047],["NCCOCCOO",1,-1864,13922,64954,-2914,12948,64770,-3457,13138,63332,-3980,14215,63028,-4008,13324,65771,-5116,12274,65749,-5157,11489,64803,-5964,12298,66645],["NCCOCCCC",1,-3257,12149,62469,-3653,12307,61033,-5005,11656,60729,-5392,11465,59563,-2591,11678,60128,-1230,12337,60168,-181,11526,59417,-1216,13801,59723],["NCCOCO",1,-5752,11321,61791,-7026,10620,61661,-7990,11581,61032,-7802,12813,61041,-7545,9940,62971,-7605,10826,64029],["NCCOCCNCCN",1,-9013,10953,60424,-10024,11764,59740,-10694,12732,60739,-11150,12300,61798,-11044,10870,59002,-12035,11799,58350,-13409,11802,58737,-11865,12751,57390,-14022,12776,57971,-13075,13367,57134],["NCCO",1,-10694,14028,60408,-11374,15044,61181,-10450,15704,62194,-10868,16571,62969],["NCCOCO",1,-9205,15294,62190,-8202,15839,63172,-8086,17369,63147,-7911,17972,62080,-6861,15198,62869,-5846,15959,63515],["NCCOC",1,-8239,17990,64321,-8091,19462,64448,-6721,19931,63975,-6588,21061,63469,-8291,19921,65903],["NCCOCCCON",1,-5738,19059,64193,-4362,19471,63820,-4253,19640,62284,-3591,20565,61781,-3332,18451,64310,-3068,18540,65798,-2073,17457,66222,-2344,16272,66039,-926,17873,66749],["NCCOCCC",1,-4905,18718,61602,-4848,18743,60119,-5682,19931,59651,-5295,20635,58728,-5322,17402,59534,-5517,17498,58024,-4337,16306,59857],["NCCOCCCCN",1,-6814,20154,60311,-7683,21242,59907,-6972,22552,60080,-7093,23450,59245,-8916,21249,60773,-9953,20209,60338,-11324,20651,60940,-12441,19639,60684,-13521,19885,61673],["NCCO",1,-6216,22608,61165,-5528,23841,61507,-4398,24156,60527,-4166,25312,60097],["NCCOCCNCCN",1,-3688,23082,60227,-2594,23187,59248,-3158,23526,57855,-2603,24336,57135,-1858,21869,59227,-611,22035,58376,347,22981,58707,-249,21354,57248,1302,22858,57686,959,21862,56771],["NCCO",1,-4268,22937,57520,-4945,23196,56242,-5278,24673,56080,-5048,25250,54998],["NCCOCCCCN",1,-5742,25260,57187,-6067,26685,57196,-4808,27545,57019,-4783,28520,56269,-6837,27029,58488,-7317,28470,58331,-7894,28999,59635,-8305,30457,59451,-7101,31313,59376],["NCCOCCCCN",1,-3698,27170,57621,-2466,27913,57314,-1960,27828,55841,-1485,28851,55312,-1371,27364,58222,-1644,27849,59628,-724,27134,60551,-848,27647,61978,-204,26600,62803],["NCCOCCC",1,-2070,26592,55264,-1645,26375,53909,-2477,27227,52965,-1978,27944,52069,-1741,24878,53617,-1654,24547,52150,-638,24149,54368],["NCCOC",1,-3764,27147,53266,-4730,27876,52417,-4481,29377,52504,-4545,30104,51518,-6183,27545,52805],["NCCOCCOO",1,-4204,29852,53686,-4087,31306,53817,-2803,31745,53123,-2789,32824,52546,-4026,31777,55289,-5299,31646,56123,-6377,31426,55574,-5154,31689,57344],["NCCOC",1,-1728,30939,53203,-523,31333,52428,-799,31415,50905,-238,32278,50228,525,30292,52628],["NCCOCCCC",1,-1674,30504,50378,-2014,30455,48919,-2846,31693,48579,-2660,32328,47533,-2735,29156,48551,-1777,27947,48482,-2515,26657,48442,-784,28005,47372],["NCCOCOC",1,-3742,32024,49500,-4554,33258,49366,-3613,34448,49281,-3798,35295,48403,-5502,33381,50572,-6447,32310,50543,-6222,34729,50450],["NCCOCCON",1,-2603,34472,50145,-1592,35525,50106,-809,35491,48783,-517,36554,48171,-657,35388,51316,540,36374,51320,398,37543,51004,1744,35964,51717],["NCCOC",1,-507,34290,48337,219,34209,47018,-625,34732,45854,-78,35361,44941,662,32783,46720],["NCCOCCC",1,-1913,34418,45875,-2823,34917,44775,-2872,36457,44798,-2745,37085,43748,-4222,34292,44892,-5188,34910,43904,-4197,32775,44702],["NCCOC",1,-3009,37042,45958,-3026,38532,46113,-1747,39197,45615,-1743,40352,45205,-3280,38883,47551],["NCCOCCNCCN",1,-679,38467,45606,646,39004,45304,1252,38253,44159,2479,37990,44164,1609,38808,46495,1138,39701,47644,1551,41050,47808,260,39383,48651,913,41533,48944,105,40502,49482],["NCCOCCC",1,417,37872,43241,971,36952,42278,2110,37570,41439,2897,36795,40861,-176,36374,41447,-725,37452,40585,236,35131,40665],["NCCOCCOO",1,2217,38915,41403,3286,39571,40608,4551,39712,41440,5558,40211,40960,2838,40980,40206,1643,40920,39246,1651,40124,38312,711,41705,39408],["NCCOCCOO",1,4479,39296,42668,5617,39498,43591,5625,38395,44652,5738,38645,45862,5352,40892,44185,6484,41449,45026,7661,41462,44595,6119,41857,46134],["NCCOCCSC",1,5504,37158,44155,5442,36002,45057,6707,35757,45879,6546,35428,47070,5062,34753,44260,3567,34625,44023,3187,32919,43455,4116,32894,41921],["NCCOCCC",1,7905,35869,45302,9130,35599,46073,9223,36388,47399,9666,35897,48442,10279,35909,45096,9702,35800,43711,8250,36236,43905],["NCCOCCON",1,8791,37620,47398,8886,38433,48618,7727,38100,49546,7915,37965,50760,8925,39969,48333,9074,40769,49655,10124,40784,50274,8036,41403,50166],["NCCOC",1,6539,37952,48978,5405,37617,49843,5585,36306,50629,5106,36212,51767,4143,37448,49008],["NCCOCCCC",1,6251,35337,49998,6417,33998,50593,7831,33798,51177,8167,32668,51543,6199,32940,49496,4780,32914,48867,4662,31833,47796,3807,32606,49965],["NCCOCO",1,8628,34891,51289,10032,34828,51737,10200,34066,53055,11023,33158,53160,10530,36269,51894,11940,36225,51970],["NCCOC",1,9398,34402,54037,9607,33739,55321,9232,32252,55282,9814,31433,55998,8790,34478,56369],["NCCOCCCC",1,8234,31905,54431,7884,30501,54286,8942,29734,53479,9164,28542,53773,6578,30448,53494,5345,30215,54329,3981,30169,53597,5439,29828,55805],["NCCOCO",1,9565,30392,52462,10714,29691,51824,11844,29505,52815,12508,28477,52718,11469,30374,50683,10576,31261,50188],["NCCOCCOO",1,12120,30508,53698,13158,30280,54705,12808,29113,55600,13662,28304,55951,13274,31474,55595,13875,32681,54900,14545,32580,53866,13633,33746,55465],["NCCOCCCC",1,11516,29034,55934,11065,28046,56880,11221,26638,56318,11723,25722,56970,9590,28335,57265,9029,27435,58373,9785,27556,59706,7546,27745,58551],["NCCOCCNCCN",1,10792,26464,55085,10859,25104,54561,12330,24723,54235,12733,23565,54415,9943,25017,53308,8445,25014,53701,7793,26168,54047,7531,23969,53812,6463,25849,54359,6304,24541,54208],["NCCOC",1,13091,25719,53773,14470,25445,53403,15376,25076,54598,16221,24180,54462,15086,26608,52649],["NCCOCCNCCN",1,15223,25802,55678,16178,25721,56800,15666,24982,58020,16509,24521,58811,16729,27128,57170,17318,27793,55917,18298,27204,55117,16983,28985,55400,18532,28082,54092,17738,29177,54252],["NCCOCCCCN",1,14385,24799,58153,13893,24145,59339,13132,22857,58999,13595,21777,59390,13061,25083,60201,12562,24362,61472,11901,25381,62447,11811,24904,63916,11613,26083,64824],["NCCOCCCC",1,12010,22977,58242,11213,21811,57920,11946,20826,56991,11866,19611,57179,9964,22361,57272,9256,23296,58193,8043,23926,57504,8829,22458,59371],["NCCOCCCNCNN",1,12600,21353,55968,13467,20611,55067,12728,19436,54397,13207,18319,54303,14733,20233,55821,15720,21404,55983,16589,20865,57079,17689,21638,57434,18020,21407,58748,17088,21017,59716,19222,21786,59037],["NCCOCCC",1,11531,19751,53897,10709,18801,53145,11305,18564,51749,11561,19507,50990,9327,19469,52974,8427,18586,52108,8695,19826,54307],["NCCOCCOO",1,11470,17311,51387,12019,17053,50070,11087,17623,49006,9852,17516,49095,12213,15533,49840,13052,15269,48583,14241,14985,48758,12519,15376,47452],["NCCOCCC",1,11727,18294,48033,11019,19035,46937,10021,18183,46186,9033,18747,45750,12088,19520,45982,13309,19588,46839,13171,18546,47941],["NCCOCCC",1,10208,16830,46110,9247,15972,45437,7844,16067,46018,6837,15937,45294,9758,14533,45401,11151,14553,44756,9758,13786,46714],["NCCOCCON",1,7777,16370,47320,6472,16323,47955,5541,17478,47556,4303,17392,47717,6715,16289,49423,7417,14973,49822,6801,13884,49800,8714,15072,50152],["NCCOCCCCCCC",1,6170,18540,47066,5389,19714,46685,4432,19345,45522,3284,19820,45469,6305,20896,46379,6884,21453,47678,6238,22516,48294,7997,20920,48256,6706,23066,49478,8486,21480,49467,7845,22549,50074],["NCCOCCCCN",1,4947,18493,44675,4163,18136,43490,2949,17314,43916,1883,17351,43278,5131,17501,42471,4722,16112,42181,5729,15197,41471,5022,13850,41278,5952,12703,41267],["NCCOCCCC",1,3167,16586,45026,2114,15639,45505,999,16477,46147,-178,16219,45904,2650,14586,46476,3840,13824,45985,4292,12809,47035,3477,13081,44720],["NCCOCCCC",1,1359,17477,46958,313,18279,47560,-407,19069,46450,-1629,19254,46542,936,19235,48579,-67,20142,49232,-1240,19330,49802,573,21050,50246],["NCCOCO",1,355,19539,45455,-207,20400,44425,-1272,19573,43676,-2354,20154,43421,897,20851,43474,1775,21815,44070],["NCCOCCNCCN",1,-977,18304,43357,-1964,17459,42688,-3201,17336,43562,-4325,17432,43054,-1330,16138,42459,-2289,15093,41912,-2654,13963,42650,-2933,15044,40729,-3503,13258,41833,-3705,13869,40658],["NCCOCS",1,-3000,17149,44876,-4142,16960,45799,-4997,18218,45942,-6220,18123,46134,-3765,16374,47169,-3116,14676,47031],["NCCOCCCC",1,-4351,19350,45869,-5107,20547,45854,-5952,20633,44580,-7123,21057,44633,-4096,21688,45859,-4455,22943,46598,-4439,22685,48104,-3385,23978,46261],["NCCOCCCC",1,-5329,20298,43474,-6114,20358,42189,-7316,19453,42276,-8382,19888,41840,-5212,19960,41016,-4757,20936,39977,-4795,22436,40260,-3505,20423,39358],["NCCOCCC",1,-7130,18234,42763,-8231,17274,42956,-9364,17855,43826,-10556,17772,43496,-7725,15957,43507,-8888,15069,43855,-6837,15247,42505],["NCCOCOC",1,-8971,18505,44893,-9928,19087,45818,-10703,20207,45101,-11923,20318,45283,-9129,19650,47034,-8436,18577,47640,-10042,20278,48071],["NCCOCCCC",1,-10018,21029,44361,-10703,22143,43692,-11650,21543,42659,-12755,22064,42548,-9716,23089,43047,-8872,23922,43996,-7778,24715,43300,-9607,24610,45102],["NCCOC",1,-11191,20504,41920,-12014,19824,40895,-13330,19325,41519,-14411,19455,40915,-11222,18665,40271],["NCCOC",1,-13202,18775,42751,-14311,18118,43442,-15331,19152,43970,-16466,18758,44246,-13745,17260,44573],["NCCOCCNCCN",1,-14901,20399,44123,-15741,21426,44697,-16127,22515,43717,-17019,23277,44061,-15064,22147,45865,-15080,21265,47100,-13987,20424,47424,-16061,21108,48061,-14302,19765,48584,-15549,20164,48994],["NCCOCCCC",1,-15484,22637,42629,-15833,23657,41653,-16206,23014,40326,-15505,23343,39379,-14606,24429,41361,-14106,25206,42521,-12898,26006,41989,-15184,26046,43187],["NCCOCCC",1,-17294,22292,40254,-17754,21537,39053,-17766,22582,37888,-17153,22470,36824,-19100,20979,39505,-19627,22063,40455,-18373,22397,41258],["NCCOC",1,-18297,23761,38064,-18287,24657,36920,-17077,25495,36613,-16944,25918,35460,-19415,25667,37043],["NCCOCCCOO",1,-16239,25782,37541,-15138,26739,37327,-13908,26005,36796,-13073,26634,36142,-14678,27246,38711,-15759,27148,39842,-16914,28101,39591,-16706,29035,38802,-18007,27882,40139],["NCCOCCCCCCC",1,-13835,24709,37091,-12681,23869,36774,-12641,23407,35323,-12644,22217,35043,-12622,22682,37724,-11207,22064,37869,-10171,22742,38492,-10965,20802,37341,-8891,22142,38595,-9717,20194,37419,-8667,20880,38061],["NCCOCOC",1,-12591,24360,34428,-12503,24202,32974,-11092,23690,32650,-10175,23747,33485,-12681,25690,32589,-14028,26045,32335,-11721,26401,31771],["NCCOCCC",1,-10927,23122,31523,-9570,22760,31046,-8565,23920,31152,-7437,23737,31617,-9758,22192,29629,-11218,21659,29642,-11989,22641,30557],["NCCOC",1,-8956,25100,30720,-8040,26221,30742,-7706,26659,32165,-6560,27124,32420,-8645,27417,30006],["NCCOCCC",1,-8705,26552,33017,-8521,26944,34417,-7623,25909,35101,-6773,26331,35868,-9848,27191,35154,-9666,27231,36672,-10446,28495,34632],["NCCOCCNCCN",1,-7824,24637,34783,-6996,23538,35290,-5533,23808,34911,-4635,23707,35757,-7577,22303,34680,-6898,20988,35001,-7427,19762,34596,-5715,20741,35710,-6589,18763,35038,-5544,19353,35722],["NCCOC",1,-5323,24248,33679,-3926,24447,33245,-3281,25598,34033,-2166,25479,34523,-3911,24706,31745],["NCCOCO",1,-4041,26666,34201,-3510,27841,34899,-3280,27493,36383,-2295,27977,36935,-4521,28992,34839,-4782,29466,33475],["NCCOCCCC",1,-4203,26778,36992,-3971,26428,38400,-2708,25559,38602,-1916,25721,39543,-5201,25707,38880,-6338,26659,39282,-7631,25881,39514,-5994,27590,40458],["NCCOCCOO",1,-2474,24633,37698,-1337,23712,37805,-71,24553,37631,922,24325,38305,-1449,22646,36735,-427,21511,37004,-368,21057,38130,332,21158,36118],["NCCOCCCCN",1,-95,25553,36754,1085,26398,36574,1296,27249,37818,2467,27449,38247,940,27391,35398,1100,26694,34080,866,27657,32910,1912,28773,32800,1750,29586,31558],["NCCOCCCCCCC",1,201,27711,38324,321,28537,39514,883,27738,40718,1788,28276,41405,-1031,29185,39853,-1128,29794,41272,-498,30987,41563,-1843,29127,42224,-623,31504,42835,-1954,29657,43507,-1346,30847,43797],["NCCOCCCC",1,369,26508,40960,930,25679,42100,2405,25306,41895,3202,25253,42850,131,24437,42303,-1254,24841,42809,-2219,23686,42844,-1214,25528,44161],["NCCOC",1,2761,25075,40635,4183,24877,40314,5064,26086,40604,6236,25989,41071,4334,24502,38868],["NCCOCO",1,4543,27233,40259,5284,28481,40605,5377,28677,42138,6461,29078,42591,4582,29729,40027,4630,29633,38615],["NCCOCCC",1,4287,28432,42864,4390,28497,44332,5451,27524,44907,6271,27910,45781,3039,28271,44969,3197,28081,46508,2053,29421,44660],["NCCOCO",1,5389,26282,44373,6333,25235,44708,7770,25662,44447,8625,25418,45313,6060,23912,44001,4850,23442,44573],["NCCOCOC",1,8001,26243,43302,9360,26744,42945,9848,27804,43951,11004,27763,44406,9302,27297,41497,9127,26189,40665,10584,27979,41016],["NCCOCCC",1,8959,28737,44290,9385,29779,45258,9702,29090,46603,10741,29406,47188,8310,30880,45390,8512,31888,46513,8107,31606,44079],["NCCOCCCC",1,8794,28203,47074,8971,27660,48416,10254,26803,48521,10709,26521,49650,7795,26783,48764,6512,27559,49039,5528,26578,49681,6770,28718,50011],["NCCOCOC",1,10812,26390,47356,12018,25511,47418,13258,26280,46916,14335,25699,46821,11850,24204,46605,11529,24532,45205,10854,23312,47137],["NCCOCO",1,13087,27535,46590,14123,28457,46093,15408,28522,46918,16431,28844,46323,13553,29897,46213,13167,30022,44914],["NCCOCCCCN",1,15304,28312,48224,16448,28637,49094,17064,27394,49721,17808,27480,50684,15909,29616,50106,15821,30980,49402,15033,31867,50328,14961,33332,49913,14005,33785,50939],["NCCOCCCCCCCO",1,16712,26263,49140,17074,24974,49719,18563,24761,49682,19071,24091,50603,16354,23801,48995,15024,23383,49660,14785,22078,49944,14052,24319,49989,13590,21704,50532,12843,23949,50586,12609,22640,50850,11432,22224,51398],["NCCOCCCNCNNO",1,19177,25306,48616,20635,25119,48506,21297,26222,47666,20533,27027,47160,20981,23716,48030,20504,23367,46654,21067,22007,46269,20512,21691,44940,20983,20761,44118,21870,19853,44508,20388,20692,42928,22528,26283,47556]],"D":[["NCCOCCC",1,-1854,-5319,41102,-1538,-4531,42312,-2349,-5089,43472,-3258,-5930,43332,-1922,-3024,42235,-977,-2133,41436,-3364,-2752,41825],["NCCOCCNCCN",1,-2003,-4533,44597,-2652,-4984,45822,-3615,-3948,46440,-3193,-2919,47027,-1540,-5447,46797,-2119,-5712,48205,-2048,-4684,49245,-2774,-6857,48722,-2661,-5217,50418,-3108,-6554,50094],["NCCOCCCC",1,-4921,-4325,46312,-5954,-3504,46898,-6628,-4286,48018,-6892,-5482,47883,-7068,-3114,45923,-6642,-2229,44731,-7887,-1632,44083,-5756,-1084,45114],["NCCOCOC",1,-6955,-3579,49070,-7782,-4139,50128,-9183,-4372,49550,-9500,-3786,48521,-7798,-3124,51282,-8650,-2004,51024,-6415,-2663,51734],["NCCOCCC",1,-10016,-5221,50069,-11299,-5450,49344,-12204,-4205,49394,-13155,-3992,48630,-11898,-6691,50024,-11207,-6817,51386,-9819,-6175,51191],["NCCOCCCOO",1,-11870,-3333,50311,-12706,-2132,50357,-12195,-1046,49355,-12961,-236,48843,-12930,-1697,51826,-11714,-1618,52767,-10961,-2936,53128,-11509,-4033,53291,-9744,-2829,53277],["NCCOCCCOO",1,-10932,-1088,49043,-10440,-303,47910,-10979,-914,46605,-11363,-161,45706,-8917,-375,47858,-8335,422,49048,-6823,379,49050,-6321,1481,49335,-6163,-643,48726],["NCCOCCCCN",1,-10973,-2246,46512,-11435,-2886,45243,-12911,-2580,45004,-13416,-2269,43917,-11203,-4417,45254,-11578,-4840,43815,-11364,-6309,43430,-12163,-6665,42152,-12022,-8111,41842],["NCCOCO",1,-13649,-2602,46070,-15014,-2350,45794,-15263,-863,45556,-16219,-560,44833,-15899,-3015,46870,-16295,-2149,47897],["NCCOC",1,-14428,3,46161,-14580,1417,45854,-14335,1690,44352,-15063,2480,43738,-13511,2185,46579],["NCCOCCC",1,-13302,1034,43805,-12871,1302,42424,-13919,804,41453,-14323,1551,40557,-11552,597,42192,-11290,445,40721,-10415,1400,42871],["NCCOCOC",1,-14354,-420,41748,-15407,-1138,40929,-16724,-380,40888,-17339,-213,39820,-15581,-2520,41606,-14509,-3318,41165,-16841,-3245,41261],["NCCOC",1,-17165,102,42029,-18467,781,42081,-18502,2062,41277,-19474,2332,40570,-18816,1165,43485],["NCCOCCCC",1,-17425,2845,41433,-17414,4143,40802,-17349,3909,39289,-17978,4625,38497,-16173,4844,41389,-16092,6350,41352,-15409,6925,40165,-17326,7104,41812],["NCCOCCCCNCCCCC",1,-16598,2855,38933,-16307,2684,37496,-17587,2213,36792,-17763,2503,35614,-15137,1698,37302,-14584,1779,35884,-14848,905,34837,-13681,2765,35402,-14160,1338,33691,-13442,2491,34023,-13089,3853,36028,-12634,3265,33209,-12242,4640,35220,-12028,4344,33847],["NCCO",1,-18516,1576,37499,-19769,1224,36781,-20600,2425,36317,-21488,2267,35460],["NCCOCCCCN",1,-20359,3593,36898,-21043,4844,36586,-20306,5681,35507,-20725,6780,35093,-21039,5703,37839,-21637,5115,39074,-21699,6398,39841,-22197,6371,41256,-22830,7717,41430],["NCCOCCC",1,-19126,5212,35076,-18300,6074,34178,-18765,5805,32751,-18898,4628,32427,-16834,5780,34353,-16027,6320,33209,-16258,6252,35713],["NCCOCCON",1,-19106,6874,32017,-19266,6785,30579,-17878,6823,30003,-17270,7889,29925,-20090,7934,29982,-20324,7803,28460,-19478,7366,27661,-21468,8308,28008],["NCCOCCC",1,-17436,5677,29576,-16003,5617,29131,-15659,6537,27954,-14569,7117,27843,-15688,4149,28817,-14621,3970,27761,-15389,3354,30083],["NCCOCCOO",1,-16614,6687,27091,-16330,7490,25905,-16131,8957,26288,-15126,9573,25893,-17462,7291,24903,-17566,5870,24297,-16819,4919,24622,-18415,5748,23410],["NCCOCCCOO",1,-17076,9484,27067,-17040,10846,27574,-15815,11138,28528,-15127,12168,28460,-18400,11056,28276,-18348,12190,29302,-19735,12748,29695,-20218,12518,30826,-20335,13426,28843],["NCCOCCC",1,-15594,10287,29490,-14461,10527,30440,-13127,10375,29700,-12167,11097,29963,-14595,9524,31591,-13310,9324,32342,-15719,10008,32507],["NCCO",1,-13068,9448,28793,-11855,9194,27996,-11460,10444,27180,-10316,10904,27222],["NCCO",1,-12414,11010,26432,-12204,12242,25642,-11810,13409,26510,-10888,14151,26146],["NCCOCCCOO",1,-12486,13508,27683,-12070,14558,28622,-10617,14409,29150,-9878,15397,29134,-13035,14669,29805,-13866,15880,29517,-13683,16654,30794,-13172,17799,30781,-14166,16077,31786],["NCCOC",1,-10286,13192,29538,-8973,12942,30122,-7839,13189,29132,-6846,13865,29453,-8883,11580,30774],["NCCOCCCC",1,-8015,12663,27931,-7002,12863,26878,-6883,14336,26519,-5783,14869,26324,-7349,12060,25617,-6117,12070,24717,-4899,11425,25408,-6389,11406,23422],["NCCO",1,-8056,15012,26381,-8059,16422,26033,-7309,17275,27070,-6520,18161,26708],["NCCOCCCNCNN",1,-7635,16997,28323,-7010,17742,29405,-5508,17450,29428,-4730,18369,29680,-7719,17414,30734,-8964,18280,30940,-10130,17687,31699,-10457,18549,32731,-11107,19630,33037,-12378,19948,33010,-10363,20292,33887],["NCCOCCCC",1,-5100,16270,29150,-3654,16008,29111,-2966,16907,28088,-1904,17482,28335,-3434,14525,28727,-1991,14124,28628,-1354,13874,29997,-1844,12909,27752],["NCCOCCCC",1,-3619,17018,26938,-2977,17766,25888,-3013,19265,26123,-2179,20003,25540,-3744,17463,24654,-3362,16263,23822,-2386,15224,24214,-4477,15798,22895],["NCCOCCC",1,-3995,19683,26981,-4088,21126,27335,-3127,21479,28469,-2432,22507,28422,-5528,21447,27747,-5661,22817,28379,-6438,21371,26507],["NCCOCCC",1,-3144,20661,29486,-2432,21088,30692,-938,20818,30549,-124,21500,31157,-3042,20373,31899,-2240,20477,33179,-4467,20851,32161],["NCCOCCCCCCCO",1,-599,19801,29795,796,19397,29514,1028,19330,27992,1117,18225,27425,1059,17996,30074,715,17908,31559,1494,18597,32455,-353,17162,32013,1229,18570,33823,-648,17120,33370,138,17826,34289,-259,17914,35626],["NCCOCCC",1,1141,20482,27364,1043,20573,25901,2169,19869,25143,1996,19622,23949,951,22066,25635,1458,22754,26884,1125,21800,27982],["NCCOCCCCNCCCCC",1,3294,19541,25817,4378,18844,25141,3925,17444,24753,4511,16825,23847,5639,18840,26014,5488,18333,27463,5672,17025,27883,5139,19074,28616,5488,16947,29222,5172,18190,29703,4833,20412,28810,4939,18555,31030,4557,20806,30137,4627,19890,31221],["NCCOCOC",1,2847,16965,25423,2313,15646,25085,1667,15624,23681,1392,14546,23110,1281,15185,26126,158,16051,26203,1918,14968,27483],["NCCOCCCON",1,1374,16816,23155,857,16910,21778,1842,16375,20724,1427,16110,19612,648,18379,21480,-465,18885,22382,-710,20360,22120,-194,20911,21136,-1500,20961,23016],["NCCOCCCNCNN",1,3110,16221,21093,4206,15630,20327,3754,14367,19573,4268,14035,18476,5006,15155,21526,6232,14476,21255,7041,14436,22554,8344,14529,21975,8824,13536,21273,8366,12308,21499,9876,13829,20507],["NCCOCCCCCCC",1,2834,13618,20200,2464,12298,19624,1241,12373,18691,830,11319,18196,2119,11286,20710,3345,11099,21651,3351,11705,22902,4428,10365,21230,4453,11533,23713,5538,10203,22056,5532,10795,23299],["NCCOCCCCCCC",1,699,13557,18517,-608,13562,17903,-650,14597,16797,-1686,15275,16623,-1678,13894,18935,-1750,12816,20027,-1212,13117,21290,-2315,11578,19770,-1242,12154,22288,-2345,10621,20747,-1800,10909,22026],["NCCOCCCOO",1,467,14764,16067,274,15902,15104,-537,15672,13829,-822,16647,13145,1479,16599,14647,2717,15802,14764,3538,16977,15289,2903,18034,15444,4773,16893,15454],["NCCOCO",1,-848,14400,13662,-1791,13864,12673,-3217,14206,13085,-4161,13968,12349,-1510,12381,12671,-2593,11563,12884],["NCCOCCCCCCC",1,-3433,14819,14254,-4823,14912,14758,-5554,16201,14431,-6740,16281,14768,-4870,14811,16276,-4955,13383,16794,-5470,13137,18044,-4522,12332,16050,-5549,11825,18529,-4597,11025,16521,-5112,10765,17764],["NCCO",1,-4943,17102,13864,-5781,18233,13600,-5309,19446,14409,-4114,19594,14715],["NCCOCCOO",1,-6297,20257,14695,-6029,21547,15322,-6036,21349,16843,-7080,20933,17374,-7167,22468,14868,-7081,23874,15449,-8154,24507,15472,-5987,24321,15846],["NCCOCCCC",1,-4874,21644,17447,-4658,21425,18915,-4207,22721,19627,-3609,22730,20718,-3594,20359,19095,-4052,18965,18672,-2895,17979,18909,-5358,18542,19330],["NCCOCO",1,-4529,23811,18936,-3878,25103,19240,-4531,25848,20427,-3842,26550,21183,-3889,25994,17983,-5230,26434,17712],["NCCOCOC",1,-5831,25691,20612,-6477,26270,21819,-7205,25174,22593,-7517,24118,22031,-7542,27319,21399,-8716,26711,20796,-6951,28396,20494],["NCCOCCC",1,-7453,25412,23864,-8253,24510,24698,-9562,24102,24037,-10028,22959,24093,-8526,25261,26001,-7418,26281,26104,-6917,26563,24670],["NCCOCCOO",1,-10201,25021,23366,-11545,24652,22817,-11391,23764,21576,-12176,22839,21375,-12273,25951,22467,-12298,26784,23749,-13138,26459,24597,-11391,27630,23930],["NCCOC",1,-10352,24042,20817,-10027,23203,19696,-9616,21807,20186,-10098,20818,19658,-8868,23814,18935],["NCCOCCC",1,-8742,21681,21158,-8417,20317,21649,-9647,19548,22183,-9845,18357,21851,-7376,20423,22760,-7080,19011,23332,-6109,21128,22319],["NCCOCCSC",1,-10483,20201,23002,-11603,19494,23650,-12688,19100,22629,-13381,18086,22803,-12222,20330,24795,-11201,20664,25873,-10261,19288,26620,-11587,18335,27274],["NCCO",1,-12818,19886,21590,-13834,19518,20601,-13244,18706,19425,-13964,18314,18511],["NCCOCCON",1,-11952,18456,19395,-11363,17679,18310,-11862,16238,18322,-11747,15487,19275,-9861,17742,18413,-9159,17061,17249,-9350,15879,16923,-8223,17802,16738],["NCCOCCC",1,-12445,15815,17243,-13025,14490,17207,-11974,13357,17241,-12303,12277,17771,-13855,14442,15927,-13232,15523,15056,-12706,16568,16008],["NCCOCCCCN",1,-10783,13592,16727,-9777,12510,16794,-9263,12331,18239,-8907,11194,18604,-8632,12778,15821,-8993,12396,14385,-7976,12993,13441,-7867,12301,12074,-8562,13096,11051],["NCCOCCC",1,-9274,13464,18981,-8927,13390,20431,-9973,12564,21178,-9636,11663,21973,-8786,14781,21005,-8695,14732,22546,-7635,15545,20360],["NCCOCCCCN",1,-11266,12874,20900,-12381,12113,21527,-12302,10636,21193,-12407,9810,22096,-13753,12647,21170,-13881,14104,21599,-15334,14517,21384,-15625,16013,21600,-17026,16274,21244],["NCCOC",1,-12054,10319,19938,-12015,8914,19493,-10882,8142,20160,-11077,7009,20619,-11841,8958,17989],["NCCOCCNCCN",1,-9744,8829,20251,-8595,8101,20793,-8722,7988,22302,-8315,6946,22849,-7349,8860,20459,-6047,8173,20892,-5728,6915,20443,-5072,8640,21736,-4492,6635,21054,-4125,7691,21813],["NCCO",1,-9247,9085,22878,-9564,9070,24300,-10406,7852,24682,-10181,7181,25688],["NCCOCCCCN",1,-11373,7566,23833,-12253,6413,24113,-11538,5059,23965,-11785,4139,24756,-13354,6558,23086,-14188,5328,23021,-15057,5418,21742,-15408,3981,21309,-16720,3914,20622],["NCCOCCCCN",1,-10629,4976,22999,-9820,3779,22758,-8943,3491,23986,-8861,2355,24471,-9046,4023,21441,-8403,2833,20767,-8127,3042,19238,-7536,1683,18689,-6754,1856,17426],["NCCOCCC",1,-8291,4538,24477,-7366,4357,25605,-8126,3999,26870,-7740,3084,27595,-6629,5700,25739,-6042,5847,27145,-5698,5974,24540],["NCCOCCCC",1,-9259,4656,27151,-9901,4328,28451,-10615,2980,28377,-10848,2303,29376,-10971,5347,28773,-10778,6198,29995,-12085,6866,30339,-10297,5490,31221],["NCCO",1,-11002,2612,27142,-11522,1260,26894,-10511,185,27292,-10870,-761,27999],["NCCOC",1,-9271,353,26889,-8231,-646,27245,-7942,-566,28742,-7650,-1577,29429,-6982,-315,26408],["NCCOCCCCCCC",1,-8040,675,29219,-7881,907,30676,-9001,146,31419,-8741,-526,32426,-7814,2416,30967,-7708,2736,32465,-6457,2986,33004,-8831,2773,33261,-6318,3250,34360,-8706,3038,34625,-7431,3273,35175],["NCCOCO",1,-10217,166,30873,-11335,-507,31522,-11073,-1974,31638,-11323,-2590,32684,-12680,-396,30838,-13049,947,30809],["NCCOCCOO",1,-10591,-2462,30513,-10346,-3900,30449,-9330,-4333,31503,-9416,-5455,31980,-9915,-4331,29036,-11007,-4089,27984,-12154,-3699,28308,-10646,-4246,26796],["NCCO",1,-8414,-3458,31928,-7426,-3797,32957,-8032,-3747,34376,-7520,-4336,35330],["NCCOCCCC",1,-9130,-3055,34523,-9727,-3057,35849,-10313,-4424,36148,-10625,-4732,37302,-10849,-2042,35818,-10458,-715,36441,-8991,-440,36375,-11252,404,35853],["NCCOC",1,-10463,-5175,35082,-11051,-6512,35162,-9973,-7528,35486,-10310,-8676,35773,-11734,-6848,33857],["NCCOCCNCCN",1,-8713,-7095,35492,-7555,-8002,35769,-6488,-7307,36635,-5281,-7368,36372,-6891,-8485,34467,-7895,-9069,33469,-8478,-8276,32448,-8408,-10346,33366,-9381,-9087,31693,-9325,-10357,32278],["NCCOCCCC",1,-7004,-6677,37684,-6250,-5944,38647,-5210,-6831,39319,-4223,-6341,39856,-7280,-5353,39616,-7278,-3822,39776,-6768,-3022,38601,-8620,-3335,40303],["NCCOCCOO",1,-5388,-8127,39278,-4356,-8974,39874,-3197,-9272,38909,-2163,-9840,39299,-4971,-10322,40202,-5747,-10262,41521,-6647,-11118,41713,-5391,-9412,42368],["NCCOCCON",1,-3366,-8904,37645,-2168,-9129,36823,-2103,-8137,35650,-2207,-8420,34465,-2025,-10630,36597,-2078,-11101,35166,-1025,-11480,34609,-3328,-11061,34685],["NCCOCCCC",1,-1904,-6919,36075,-1815,-5833,35150,-661,-6035,34146,-831,-5817,32942,-1669,-4578,35974,-2943,-4201,36740,-2733,-2940,37528,-4114,-3975,35821],["NCCOCCCCN",1,499,-6471,34610,1599,-6739,33682,1224,-7694,32546,1508,-7408,31385,2768,-7313,34483,3499,-6150,35082,4660,-6551,35989,5113,-5319,36787,5693,-5856,38027],["NCCO",1,572,-8806,32856,283,-9753,31789,-795,-9193,30874,-689,-9406,29649],["NCCOCOC",1,-1761,-8450,31470,-2837,-7887,30619,-2276,-6874,29598,-2787,-6801,28487,-3849,-7146,31507,-4330,-8042,32469,-5040,-6465,30795],["NCCOCCCCCCC",1,-1297,-6077,30018,-861,-4924,29182,468,-5217,28436,1014,-4318,27806,-667,-3672,30062,-2030,-3056,30411,-2549,-3182,31694,-2743,-2373,29449,-3812,-2640,32011,-3989,-1836,29748,-4529,-1971,31037],["NCCOC",1,1031,-6426,28512,2369,-6728,27888,2404,-6362,26398,3358,-5729,25910,2699,-8235,28008],["NCCOCOC",1,1341,-6722,25694,1360,-6430,24247,1373,-4924,23929,2165,-4436,23107,155,-7081,23564,177,-8460,23861,250,-6945,22055],["NCCOCCCC",1,457,-4224,24571,393,-2761,24427,1669,-2095,24957,2107,-1066,24409,-830,-2194,25150,-2154,-2553,24498,-3269,-2047,25392,-2251,-2030,23069],["NCCOCO",1,2270,-2688,26022,3564,-2149,26545,4639,-2135,25446,5308,-1143,25114,4053,-2999,27714,5258,-2434,28190],["NCCOCCCOO",1,4809,-3292,24841,5704,-3451,23696,5319,-2554,22496,6188,-1986,21865,5580,-4942,23348,6815,-5467,22706,6416,-6897,22298,6497,-7154,21093,5916,-7657,23145],["NCCOCCCC",1,4064,-2379,22181,3707,-1475,21115,4097,-1,21389,4619,726,20515,2176,-1572,20966,1537,-570,19978,1898,-903,18517,16,-529,20099],["NCCOCCNCCN",1,3790,423,22628,4075,1857,22913,5620,2087,22967,6054,3193,22661,3474,2223,24268,1956,2496,24169,1043,1436,24117,1252,3681,24124,-235,2023,24041,-130,3370,24024],["NCCOCS",1,6404,1048,23288,7880,1203,23244,8394,1134,21787,8962,2120,21295,8540,151,24131,10369,361,24034],["NCCOCCOO",1,8137,-21,21157,8839,-353,19874,8251,390,18684,8967,796,17784,8730,-1833,19569,9529,-2717,20514,10396,-2144,21181,9257,-3939,20584],["NCCOCCCCN",1,6976,579,18656,6351,1256,17481,6044,2700,17752,6254,3526,16874,5071,509,17042,5490,-900,16541,6610,-716,15471,7224,-1947,14798,8220,-1437,13755],["NCCOCCCC",1,5559,3040,18985,5055,4393,19135,6100,5326,19760,5927,6546,19638,3743,4430,19962,2620,3528,19441,1435,3339,20423,2139,4031,18096],["NCCOCCNCCN",1,7054,4765,20470,8142,5560,21067,7605,6568,22094,8060,7717,22116,8956,6301,20012,9424,5374,18881,10194,4244,19097,9171,5473,17538,10438,3615,17875,9799,4388,16930],["NCCOCCC",1,6640,6126,22932,6064,7041,23922,6804,6942,25255,6839,5865,25833,4613,6642,24154,3991,7388,25360,3859,6856,22814],["NCCOCCOO",1,7405,8020,25701,8028,8040,27069,6957,7654,28087,5902,8300,28165,8448,9485,27283,9237,9756,28578,9799,10892,28646,9305,8809,29401],["NCCOCCC",1,7240,6640,28850,6296,6151,29856,5957,7201,30930,4938,6980,31585,6797,4822,30370,8189,4655,29829,8428,5791,28819],["NCCOCCCOO",1,6736,8295,31042,6328,9352,31947,4921,9885,31575,4135,10291,32462,7370,10459,31960,6925,11647,32839,6843,11358,34361,7491,10422,34849,6112,12118,35026],["NCCOCCON",1,4574,9829,30280,3211,10227,29801,2088,9379,30436,978,9914,30657,3119,10039,28308,3984,11106,27639,3636,12278,27722,5097,10675,27023],["NCCOCCCCCCC",1,2340,8116,30736,1328,7243,31398,950,7776,32795,-231,7720,33204,1779,5780,31525,2202,5202,30160,1477,5527,29000,3286,4368,30078,1836,5030,27765,3657,3857,28822,2940,4187,27684],["NCCOCCCNCNN",1,1994,8287,33486,1841,8895,34833,1021,10187,34769,131,10377,35608,3220,9147,35488,3924,7813,35649,5337,8016,36219,6000,6749,36594,7342,6784,36809,8042,7895,36534,8011,5737,37280],["NCCOCCCC",1,1335,11018,33806,600,12269,33637,-869,11946,33350,-1753,12532,33972,1213,13095,32526,2621,13631,32780,3165,14418,31604,2722,14479,34056],["NCCOCCCC",1,-1127,10990,32460,-2555,10745,32142,-3272,10177,33357,-4416,10529,33589,-2616,9746,30993,-4066,9432,30633,-4830,10616,30093,-4049,8305,29640],["NCCO",1,-2582,9366,34162,-3154,8778,35400,-3630,9916,36320,-4731,9907,36868],["NCCOCCON",1,-2812,10944,36440,-3149,12027,37350,-4258,12918,36786,-5164,13358,37523,-1911,12871,37709,-1026,12131,38733,-1464,11241,39490,161,12651,38741],["NCCOCCC",1,-4193,13146,35499,-5308,13861,34859,-6598,13070,34981,-7608,13693,35281,-4966,14144,33386,-6163,14723,32620,-3812,15140,33315],["NCCOCCCC",1,-6558,11753,34800,-7781,10991,34948,-8352,11130,36361,-9579,11156,36567,-7513,9567,34586,-8650,8625,34859,-9832,8919,33977,-8166,7205,34568],["NCCOCCC",1,-7455,11202,37375,-7991,11368,38758,-8687,12734,38901,-9728,12823,39575,-6875,11161,39787,-7295,11615,41188,-6426,9680,39805],["NCCOCS",1,-8100,13766,38260,-8678,15092,38246,-10096,15069,37666,-10992,15720,38211,-7850,16084,37489,-6493,16560,38560],["NCCOCCC",1,-10221,14296,36598,-11449,14245,35780,-12528,13519,36573,-13669,13962,36635,-11202,13605,34412,-12509,13173,33792,-10428,14539,33432],["NCCOCCCC",1,-12173,12421,37228,-13087,11678,38080,-13572,12588,39211,-14755,12651,39499,-12376,10446,38609,-12125,9394,37532,-11346,8223,38169,-13449,8905,36860],["NCCOC",1,-12681,13299,39851,-13062,14271,40912,-14001,15341,40381,-14956,15614,41077,-11820,14964,41514],["NCCOCCNCCN",1,-13705,15905,39223,-14525,16939,38605,-15942,16433,38286,-16964,17122,38503,-13846,17321,37312,-14566,18513,36673,-14913,18511,35341,-14977,19707,37228,-15542,19700,35028,-15584,20442,36200],["NCCOCCNCCN",1,-15960,15218,37792,-17215,14600,37375,-18072,14154,38557,-19270,14429,38556,-16881,13427,36468,-18116,12857,35792,-18506,13337,34547,-19003,11876,36208,-19660,12620,34208,-19955,11742,35211],["NCCOCCCCCCC",1,-17501,13473,39542,-18249,12880,40673,-18327,13759,41934,-19091,13433,42857,-17615,11532,41036,-17914,10521,39904,-16905,10075,39066,-19202,10055,39705,-17140,9178,38029,-19476,9150,38662,-18445,8714,37820],["NCCO",1,-17570,14845,42000,-17727,15730,43144,-17426,14992,44478,-16488,14195,44631],["NCCOCCCCN",1,-18297,15234,45443,-18034,14844,46808,-18059,13336,46926,-17589,12823,47923,-19059,15485,47754,-20438,14921,47493,-21313,14764,48739,-22722,14329,48269,-23622,14045,49413],["NCCOCCCOO",1,-18515,12620,45927,-18509,11163,45959,-17077,10602,45813,-16788,9454,46178,-19351,10663,44752,-19811,9249,44901,-20664,8776,43715,-20707,7555,43558,-21190,9598,42955],["NCCOCCCCCCC",1,-16211,11415,45235,-14834,10991,45020,-14028,11375,46275,-13235,12342,46331,-14334,11677,43779,-13040,11049,43240,-13085,9816,42655,-11819,11709,43351,-11931,9223,42163,-10648,11136,42866,-10714,9885,42271],["NCCOCOC",1,-14302,10600,47293,-13707,10938,48609,-12238,10578,48645,-11760,9837,47796,-14428,10114,49662,-14164,8747,49438,-15985,10322,49622],["NCCOCCC",1,-11555,11117,49651,-10130,10852,49847,-9811,9365,49764,-8827,9033,49113,-9744,11568,51148,-10745,12688,51219,-12032,12050,50701],["NCCOCCC",1,-10546,8452,50412,-10228,7050,50316,-10399,6476,48909,-9645,5579,48514,-11191,6376,51248,-11566,7403,52267,-11558,8679,51505],["NCCOCCC",1,-11412,7003,48197,-11645,6510,46817,-10465,6977,45926,-9973,6205,45082,-13058,6976,46308,-13218,6526,44859,-14113,6333,47202],["NCCOCCCON",1,-10067,8267,46150,-8923,8781,45417,-7699,7893,45637,-6999,7513,44665,-8646,10236,45687,-7337,10656,45006,-6864,12025,45506,-7592,12747,46193,-5705,12401,45037],["NCCOC",1,-7475,7543,46913,-6295,6732,47268,-6280,5435,46472,-5223,5036,45985,-6313,6437,48767],["NCCOC",1,-7467,4862,46348,-7576,3563,45669,-7294,3757,44166,-6597,2933,43556,-8937,2934,45908],["NCCOCCCCCCCO",1,-7877,4791,43594,-7624,5090,42182,-6158,5438,41928,-5626,5146,40850,-8526,6196,41707,-9808,5550,41151,-9808,5107,39849,-10946,5395,41906,-10939,4488,39279,-12098,4769,41347,-12090,4318,40052,-13203,3684,39541],["NCCOCCCON",1,-5511,6034,42915,-4090,6424,42675,-3260,5157,42596,-2340,5084,41793,-3487,7325,43758,-4079,8695,43867,-3621,9715,42799,-4246,10756,42790,-2684,9462,41921],["NCCOCCCCN",1,-3625,4163,43403,-2848,2915,43341,-3089,2252,41981,-2186,1724,41373,-3274,1949,44429,-2845,2412,45833,-3359,1368,46817,-3327,1796,48275,-3690,587,49051],["NCCOCCC",1,-4288,2336,41487,-4601,1691,40218,-3888,2387,39067,-3299,1716,38224,-6129,1731,39986,-6469,1416,38530,-6852,838,41020],["NCCOCCC",1,-3978,3680,38983,-3349,4300,37797,-1800,4139,37820,-1192,3981,36759,-3774,5768,37697,-5258,5986,37546,-3230,6620,38854],["NCCOC",1,-1185,4158,39005,256,3894,39176,548,2454,38680,1562,2209,38020,635,4001,40648],["NCCO",1,-371,1536,39011,-265,146,38616,-288,18,37085,549,-684,36474],["NCCOCCC",1,-1273,718,36506,-1452,668,35048,-240,1293,34377,272,700,33428,-2768,1326,34576,-2846,1473,33047,-3902,508,35187],["NCCOC",1,241,2426,34868,1411,3059,34248,2591,2121,34315,3357,1965,33381,1769,4381,34970],["NCCOCCON",1,2735,1513,35436,3836,614,35635,3796,-595,34694,4814,-1040,34122,3558,26,36965,4886,233,37581,5617,-783,37618,5119,1576,37779],["NCCOC",1,2577,-1130,34608,2278,-2256,33687,2616,-1871,32240,3210,-2695,31554,810,-2659,33747],["NCCOCCCC",1,2267,-686,31810,2526,-268,30424,4034,29,30170,4532,34,29036,1664,1001,30197,268,800,29598,-153,2173,29169,409,-51,28303],["NCCOC",1,4784,345,31212,6203,639,31059,7099,-586,31190,8292,-470,30911,6606,1603,32144],["NCCOCCNCCN",1,6519,-1720,31574,7255,-2906,31945,8093,-3487,30805,9193,-3960,31095,6292,-3902,32560,7015,-5098,33133,6884,-6331,32510,7856,-5174,34260,7697,-7214,33292,8291,-6491,34371],["NCCOCCCCN",1,7628,-3383,29558,8390,-3977,28445,9279,-3030,27651,9765,-3360,26566,7497,-4880,27616,7172,-6067,28561,6751,-7285,27805,7072,-8603,28513,6734,-9737,27590],["NCCOCCCCCCCO",1,9556,-1881,28235,10455,-952,27612,11883,-1461,27779,12226,-1994,28838,10302,451,28228,9136,1247,27618,9364,2385,26862,7846,804,27812,8339,3093,26310,6783,1518,27252,7029,2661,26506,5966,3391,25957],["NCCOCCNCCNO",1,12644,-1215,26736,14047,-1589,26640,14824,-670,25685,14239,203,25035,14085,-3030,26136,13613,-3081,24670,14387,-3678,23677,12463,-2601,24077,13715,-3570,22479,12511,-2899,22696,16063,-807,25663]]},"assembly":["A","B","C","D"]},{"id":"1HV4","chains":{"A":[["NCCOCCC",1,50477,17846,26910,50912,18466,28201,50038,19679,28502,49618,19883,29642,52399,18949,28150,53298,17855,27571,52511,20232,27332],["NCCOCCCC",1,49784,20469,27458,48980,21694,27501,49686,22895,28118,49993,22911,29309,47648,21453,28214,46669,20540,27467,45291,20647,28096,46599,20941,25999],["NCCOCO",1,49937,23903,27285,50607,25122,27718,49711,25934,28645,48611,25508,29010,50979,25974,26505,49818,26451,25865],["NCCOC",1,50188,27112,29025,49410,27975,29896,48228,28504,29092,47076,28449,29545,50265,29118,30383],["NCCOC",1,48536,28996,27890,47547,29555,26975,46469,28529,26643,45268,28802,26705,48241,30002,25699],["NCCOCCOO",1,46917,27343,26263,46000,26273,25918,45028,26051,27078,43815,25900,26877,46797,24997,25612,47523,25066,24292,48566,24403,24149,47049,25774,23386],["NCCOCCCCN",1,45569,26047,28294,44759,25846,29490,43748,26979,29626,42566,26753,29914,45631,25827,30748,46562,24640,30918,47011,24542,32380,48220,23636,32583,49448,24278,32052],["NCCOCOC",1,44227,28202,29427,43381,29381,29532,42229,29356,28534,41071,29617,28888,44202,30654,29320,45192,30749,30349,43313,31880,29367],["NCCOCCON",1,42544,29039,27286,41517,28984,26260,40513,27899,26580,39317,28130,26515,42132,28731,24886,43009,29871,24424,43395,29935,23262,43336,30772,25332],["NCCOCCC",1,40999,26711,26921,40104,25608,27264,39140,26069,28368,37921,25940,28240,40903,24367,27757,39946,23288,28264,41771,23821,26620],["NCCOCCCCN",1,39692,26617,29445,38871,27096,30538,37845,28095,30033,36668,28022,30386,39745,27746,31607,40299,26772,32641,41328,27459,33522,41718,26596,34699,40516,26250,35519],["NCCO",1,38295,29025,29198,37395,30033,28660,36149,29486,27985,35034,29756,28415],["NCCOCCC",1,36333,28705,26927,35212,28146,26173,34346,27220,27024,33168,26973,26727,35719,27401,24908,36656,26279,25311,34541,26879,24099],["NCCOCCCCCCC",1,34922,26700,28092,34136,25838,28947,33277,26692,29866,32233,26244,30342,35044,24898,29743,35153,23531,29140,34204,22555,29425,36155,23243,28206,34246,21317,28785,36205,22005,27557,35248,21045,27849],["NCCOCO",1,33711,27927,30102,32955,28831,30957,31663,29185,30236,30622,29329,30863,33754,30110,31260,33798,30995,30148],["NCCOCCCCN",1,31731,29316,28912,30550,29665,28126,29570,28512,27979,28365,28735,27833,30926,30141,26719,31390,31570,26606,32888,31699,26766,33385,32986,26129,34855,33030,26230],["NCCOCCCC",1,30064,27279,28001,29145,26177,27823,28678,25620,29133,27660,24928,29176,29740,25025,26988,30864,24351,27759,30220,25550,25635,31332,23081,27119],["NCCOCO",1,29409,25910,30206,28999,25411,31518,27521,25775,31677,27068,26833,31206,29824,26051,32647,29442,27402,32892],["NCCO",1,26766,24903,32330,25355,25172,32482,24610,24686,31251,23547,25187,30911],["NCCOCCNCCN",1,25171,23698,30570,24526,23149,29387,24930,21700,29188,24571,21079,28183,24898,23969,28154,24219,25298,28092,22855,25426,27930,24707,26557,28200,22533,26709,27942,23638,27415,28105],["NCCOC",1,25679,21168,30153,26125,19786,30091,24977,18938,29552,25048,18407,28448,26539,19306,31479],["NCCOCCCOO",1,23907,18846,30329,22733,18076,29953,22406,18221,28470,22410,17248,27724,21549,18537,30808,20162,18062,30370,19850,16658,30813,20181,16322,31975,19260,15900,30010],["NCCOCCCOO",1,22156,19451,28041,21779,19727,26655,22812,19406,25573,22506,18711,24596,21344,21189,26527,20848,21561,25133,20479,23035,25006,20271,23498,23859,20393,23723,26052],["NCCOCCCCCCCO",1,24025,19920,25738,25092,19695,24768,25553,18233,24704,25659,17650,23620,26263,20627,25095,25884,22086,24980,26766,23098,25372,24639,22456,24458,26418,24438,25241,24282,23779,24332,25170,24767,24719,24799,26083,24570],["NCCO",1,25812,17644,25872,26247,16260,25921,25295,15389,25125,25710,14541,24335],["NCCOC",1,24000,15606,25332,22988,14836,24633,23097,15065,23136,22874,14148,22347,21616,15229,25116],["NCCOCCCOO",1,23451,16288,22746,23568,16625,21326,24813,16038,20655,24750,15518,19545,23569,18140,21138,22810,18581,19902,23261,19918,19387,23226,20908,20151,23656,19969,18207],["NCCOCOC",1,25949,16106,21326,27139,15574,20716,26996,14066,20544,27455,13500,19555,28397,15873,21556,28686,14752,22381,28188,17076,22445],["NCCOCCCC",1,26365,13411,21510,26181,11964,21444,25314,11578,20267,25643,10661,19515,25530,11423,22720,26437,11253,23925,25649,10650,25070,27597,10351,23550],["NCCOCCCOO",1,24209,12292,20109,23276,12005,19037,23879,12265,17660,23527,11602,16681,22006,12824,19226,20836,12305,18425,19617,13178,18581,19280,13490,19754,19011,13543,17534],["NCCOCCCNCNN",1,24780,13237,17585,25440,13551,16329,26473,12459,16029,26718,12106,14873,26117,14921,16428,25125,16065,16446,25769,17438,16400,24751,18449,16108,24281,18712,14889,24744,18047,13834,23336,19630,14721],["NCCOCCSC",1,27070,11918,17089,28065,10864,16946,27422,9610,16389,27929,9032,15435,28721,10537,18292,29776,9432,18179,30793,9225,19657,29859,8062,20552],["NCCOCCCCCCC",1,26308,9191,16990,25614,7993,16530,25066,8181,15124,24972,7234,14348,24459,7620,17472,24897,7305,18866,25986,6466,19091,24213,7830,19963,26397,6146,20390,24611,7521,21266,25708,6673,21482],["NCCOCOC",1,24717,9414,14794,24145,9714,13494,25144,9811,12336,24826,9442,11201,23354,11018,13555,22299,10888,14515,22780,11351,12174],["NCCOC",1,26344,10312,12623,27371,10461,11602,28419,9335,11631,29082,9062,10625,28044,11813,11757],["NCCOCCCCCCCO",1,28579,8699,12787,29527,7602,12947,28757,6450,13572,29083,5988,14671,30673,8011,13870,31476,9167,13343,31363,10430,13908,32310,9010,12242,32063,11519,13385,33013,10085,11707,32888,11341,12283,33588,12415,11772],["NCCOCCC",1,27727,5961,12862,26841,4863,13276,27510,3636,13908,26977,3029,14842,26094,4523,11985,27072,4917,10916,27577,6234,11420],["NCCOCCCON",1,28674,3265,13404,29361,2112,13936,29687,2282,15417,29958,1309,16119,30641,1845,13135,31718,2927,13229,31546,4063,12222,32422,4913,12095,30424,4083,11509],["NCCOCOC",1,29661,3512,15909,29977,3713,17317,28855,3162,18187,29025,2999,19392,30202,5216,17654,29022,5962,17345,31358,5784,16848],["NCCOCCCCN",1,27712,2874,17564,26540,2348,18272,26901,1052,18992,26479,794,20126,25406,2093,17272,24693,3342,16757,24016,3039,15444,23068,4134,15048,21983,4268,16065],["NCCOCOC",1,27685,247,18290,28198,-1030,18762,28549,-1069,20243,28504,-2133,20868,29449,-1385,17965,29063,-2031,16748,30379,-2265,18769],["NCCOCCCCCCCO",1,28905,81,20807,29276,139,22213,28109,361,23155,28290,301,24368,30321,1232,22434,31707,918,21878,32713,393,22700,32019,1175,20542,33987,143,22203,33284,925,20039,34263,413,20869,35527,184,20365],["NCCOCCCCCCC",1,26918,623,22614,25748,842,23474,24541,-14,23081,23466,517,22798,25325,2323,23469,26438,3277,23784,27329,3678,22790,26612,3762,25075,28379,4547,23080,27662,4633,25374,28545,5024,24376],["NCCOCCC",1,24695,-1347,23073,23552,-2184,22700,22427,-1958,23684,21253,-1991,23314,24104,-3606,22802,25608,-3421,22646,25842,-2179,23468],["NCCOCCNCCN",1,22801,-1699,24933,21825,-1486,25979,21277,-80,26068,20699,291,27091,22427,-1858,27317,23617,-1034,27679,24681,-854,26822,23917,-347,28808,25587,-92,27411,25148,229,28617],["NCCOCCCCCCC",1,21446,710,25015,20939,2074,25053,19741,2362,24165,19596,1803,23072,22042,3071,24709,22755,3623,25903,23266,4916,25878,22950,2844,27044,23968,5428,26975,23652,3345,28144,24163,4638,28108],["NCCOCCOO",1,18892,3249,24676,17686,3743,24012,18268,4821,23086,18558,5939,23526,16760,4363,25088,15410,4810,24546,15298,5938,24017,14445,4027,24657],["NCCOCCCC",1,18462,4486,21814,19059,5440,20875,18123,6394,20117,18588,7242,19350,19965,4686,19890,21470,4690,20238,21685,4527,21736,22184,3588,19466],["NCCOCCCON",1,16817,6265,20336,15845,7144,19688,16139,8585,20113,16310,8875,21308,14400,6759,20081,14273,5900,21352,14705,4446,21132,15462,3868,21926,14218,3849,20050],["NCCOCCNCCN",1,16210,9477,19129,16490,10887,19373,15860,11436,20652,14669,11250,20900,16030,11720,18175,15771,13159,18504,16618,13910,19295,14762,13989,18146,16141,15137,19411,15016,15212,18723],["NCCO",1,16677,12108,21461,16188,12703,22694,15840,11738,23814,15076,12083,24714],["NCCOCO",1,16406,10535,23775,16139,9533,24811,16664,9980,26177,17608,10770,26260,16794,8196,24444,18168,8179,24806],["NCCOC",1,16060,9459,27240,16474,9809,28595,17884,9303,28842,18689,9956,29503,15514,9203,29620],["NCCOCCCON",1,18176,8124,28312,19499,7543,28469,20554,8472,27875,21488,8894,28569,19556,6179,27789,19088,5052,28683,19285,3689,28040,18539,3298,27133,20303,2960,28500],["NCCOCCCC",1,20392,8798,26594,21321,9684,25914,21515,10990,26680,22641,11480,26812,20837,9974,24502,21109,8751,23616,21534,11200,23966,20520,8839,22228],["NCCOCCCCN",1,20423,11545,27200,20507,12789,27962,21337,12585,29217,22280,13335,29501,19115,13291,28364,18219,13655,27185,16902,14283,27631,16039,14636,26418,14728,15256,26783],["NCCOC",1,20986,11547,29958,21661,11248,31204,23144,11032,30967,23992,11591,31674,21029,10023,31845],["NCCOCCNCCN",1,23457,10227,29960,24847,9950,29634,25524,11211,29098,26659,11533,29479,24939,8833,28599,26281,8179,28559,26878,7644,29682,27169,8020,27551,28076,7188,29367,28278,7404,28080],["NCCO",1,24821,11925,28218,25373,13145,27667,25891,13989,28808,27069,14350,28859],["NCCOCCCCN",1,24996,14284,29742,25334,15081,30913,26587,14550,31633,27451,15327,32039,24131,15097,31870,24273,16015,33077,23009,15979,33932,23190,16742,35247,22020,16579,36174],["NCCOCCCCN",1,26692,13231,31768,27821,12614,32459,29133,12827,31752,30165,13111,32375,27580,11120,32613,26364,10795,33453,26684,10822,34934,26844,9403,35439,25673,8567,35026],["NCCOCCC",1,29088,12662,30436,30255,12849,29590,30885,14229,29759,32041,14358,30158,29865,12675,28131,31017,13081,27226,29455,11228,27887],["NCCOCCC",1,30122,15268,29448,30643,16623,29573,30972,16975,31031,31910,17741,31309,29649,17634,28952,28263,17053,28980,29713,18976,29685],["NCCOC",1,30213,16401,31962,30448,16647,33379,31886,16262,33692,32570,16944,34470,29481,15814,34235],["NCCOC",1,32331,15171,33065,33683,14641,33240,34750,15490,32556,35852,15675,33093,33745,13228,32714],["NCCOCCCC",1,34429,15986,31360,35360,16831,30616,35570,18083,31453,36691,18611,31549,34777,17202,29249,34598,16067,28237,33655,16474,27125,35940,15709,27678],["NCCOCCC",1,34477,18541,32070,34518,19721,32925,35426,19416,34099,36345,20180,34413,33125,20082,33455,33241,21184,34514,32238,20535,32295],["NCCOCCCOO",1,35168,18280,34733,35969,17857,35864,37454,17898,35496,38290,18318,36298,35568,16443,36304,36054,16097,37696,35528,17067,38734,36206,17254,39768,34435,17640,38520],["NCCOC",1,37774,17480,34273,39153,17468,33807,39707,18869,33702,40886,19098,33952,39239,16780,32472],["NCCOCCC",1,38859,19819,33334,39323,21200,33219,39720,21754,34589,40713,22473,34716,38246,22123,32592,38792,23547,32446,37825,21580,31231],["NCCOCCON",1,38955,21411,35619,39268,21889,36958,40631,21373,37392,41359,22042,38124,38195,21442,37939,36808,21937,37545,36655,23062,37053,35787,21105,37773],["NCCOCCNCCN",1,40980,20184,36918,42265,19586,37246,43086,19464,35966,43810,18482,35755,42043,18213,37873,41083,18231,39021,39806,18742,38914,41211,17805,40300,39188,18629,40078,40019,18064,40935],["NCCOCCCC",1,42971,20479,35115,43681,20497,33849,45192,20349,34012,45928,20392,33034,43393,21805,33074,43666,21592,31588,44269,22947,33605,43272,22766,30740],["NCCOCCOO",1,45657,20180,35242,47083,20039,35480,47438,18578,35710,48607,18195,35634,47502,20877,36687,46989,22311,36609,45853,22567,37078,47719,23179,36069],["NCCOCCOO",1,46418,17764,35975,46608,16340,36222,45432,15549,35648,44735,14833,36373,46716,16083,37725,47251,14705,38042,47305,14359,39244,47623,13974,37093],["NCCOCCCC",1,45224,15688,34340,44142,15007,33635,44151,13506,33914,43099,12889,34102,44262,15252,32116,44245,16753,31847,43117,14582,31365,44307,17096,30390],["NCCOC",1,45347,12924,33935,45496,11497,34204,44863,11171,35553,43909,10387,35629,46970,11117,34213],["NCCO",1,45394,11786,36609,44865,11557,37942,43363,11751,37959,42613,10888,38423],["NCCOC",1,42931,12885,37421,41522,13235,37368,40653,12184,36696,39496,12003,37082,41349,14570,36658],["NCCOCCCC",1,41197,11478,35707,40399,10484,35000,40930,9063,35066,40504,8199,34295,40237,10911,33540,39659,12318,33362,40547,13129,32435,38250,12222,32818],["NCCOCO",1,41842,8808,35995,42411,7471,36137,41339,6377,36190,41471,5336,35554,43276,7410,37400,42626,8073,38473],["NCCOCCCCN",1,40277,6619,36943,39208,5646,37086,38492,5395,35754,38009,4290,35491,38213,6147,38142,37486,5062,38931,36596,4195,38036,36936,2706,38186,38363,2388,37809],["NCCOCCCC",1,38424,6413,34905,37745,6256,33626,38614,5627,32545,38098,5065,31576,37214,7598,33143,36051,8182,33945,35824,9611,33488,34792,7346,33754],["NCCOCO",1,39931,5727,32690,40813,5118,31706,40792,3607,31928,41000,2834,31006,42242,5679,31817,42778,5562,33120],["NCCOCCOO",1,40530,3190,33160,40446,1771,33465,39259,1280,32683,39346,361,31880,40144,1533,34948,41390,1337,35790,41228,881,36941,42516,1635,35323],["NCCOCCCC",1,38140,1930,32943,36883,1591,32324,36937,1528,30787,36514,539,30179,35835,2613,32772,34365,2202,32819,33573,3468,32909,33932,1410,31598],["NCCOCCNCCN",1,37459,2579,30157,37490,2627,28694,38596,1810,28052,38471,1410,26897,37563,4088,28191,36315,4886,28440,36003,5422,29671,35282,5208,27619,34834,6038,29598,34374,5923,28364],["NCCOC",1,39668,1558,28797,40800,794,28276,40735,-680,28652,40491,-1520,27794,42115,1399,28754],["NCCOCCCON",1,40939,-995,29930,40916,-2386,30411,39581,-3102,30255,39538,-4250,29834,41306,-2434,31885,42648,-1809,32191,43804,-2728,31842,44972,-2317,31881,43489,-3988,31509],["NCCOCCCCN",1,38494,-2416,30587,37160,-3014,30543,36463,-3079,29181,36325,-4157,28608,36266,-2291,31549,34876,-2880,31719,34850,-4030,32712,33406,-4442,33018,32615,-3340,33662],["NCCOCCCC",1,36024,-1927,28674,35324,-1819,27384,36194,-2023,26138,35677,-2344,25061,34686,-438,27282,33772,18,28424,33463,1492,28259,32483,-793,28423],["NCCOCCCNCNN",1,37506,-1835,26304,38508,-1910,25227,38020,-1027,24075,37812,-1513,22958,38714,-3333,24683,38670,-4487,25669,39714,-4441,26771,41106,-4510,26325,42077,-5111,27014,41810,-5712,28161,43328,-5071,26584],["NCCOCCC",1,37818,264,24342,37351,1169,23298,38463,1466,22317,39584,1832,22710,36870,2510,23855,36454,3426,22697,35719,2282,24818],["NCCOCCOO",1,38143,1299,21038,39102,1555,19972,39438,3034,20002,38547,3894,19886,38504,1199,18616,39536,1219,17514,40368,2154,17502,39511,309,16654],["NCCOCCC",1,40728,3357,20157,41205,4744,20209,40686,5615,19067,40635,6840,19184,42725,4590,20200,42933,3322,19503,41855,2426,20056],["NCCOCCC",1,40277,4980,17976,39745,5708,16832,38419,6425,17101,38185,7482,16538,39538,4784,15628,38226,4035,15768,39556,5597,14353],["NCCOCCON",1,37562,5855,17958,36264,6461,18282,36354,7730,19095,35430,8542,19071,35368,5491,19031,34915,4333,18172,35359,3206,18358,34028,4603,17226],["NCCOCCCCCCC",1,37451,7903,19826,37619,9117,20609,37674,10305,19667,37231,11406,20014,38863,9029,21491,38657,8186,22725,38161,8746,23895,38853,6808,22684,37859,7952,24997,38548,6009,23791,38047,6586,24947],["NCCOCCCCN",1,38196,10089,18463,38221,11160,17479,36776,11560,17146,36426,12730,17230,38921,10702,16207,40438,10782,16245,41028,9859,15177,42541,9727,15289,43042,8689,14330],["NCCOCCCCCCC",1,35935,10592,16787,34543,10885,16443,33830,11712,17497,33118,12656,17165,33746,9604,16251,34385,8624,15333,34247,7264,15558,35124,9046,14244,34848,6334,14702,35724,8132,13388,35587,6774,13617],["NCCOCCCC",1,34005,11361,18768,33326,12097,19830,33821,13530,19987,33022,14449,20156,33452,11352,21153,32482,11812,22240,32108,10627,23098,33108,12926,23057],["NCCO",1,35135,13726,19922,35678,15073,20044,35195,15958,18905,34904,17153,19086],["NCCOCCNCCN",1,35107,15355,17724,34657,16039,16518,33246,16574,16677,32968,17742,16437,34666,15067,15361,34262,15679,14065,34859,16815,13566,33358,15286,13138,34342,17093,12384,33431,16181,12101],["NCCOCS",1,32347,15690,17068,30981,16083,17259,30883,17150,18336,30114,18108,18188,30154,14863,17607,30034,13751,16192],["NCCOCCCCCCC",1,31659,17006,19408,31631,18016,20459,31929,19429,19889,31219,20403,20186,32644,17681,21528,32573,18576,22724,33629,19435,23039,31465,18534,23570,33585,20240,24196,31409,19332,24724,32473,20185,25038],["NCCOCCCC",1,32971,19539,19070,33323,20817,18472,32185,21309,17593,31920,22514,17524,34596,20675,17658,35787,20280,18530,36871,19640,17676,36294,21513,19272],["NCCOCCC",1,31497,20384,16930,30371,20772,16088,29270,21409,16939,28677,22424,16560,29798,19561,15331,28354,19834,14915,30652,19296,14094],["NCCOCCC",1,29014,20810,18099,27987,21305,19014,28334,22699,19520,27488,23600,19486,27766,20320,20217,26930,20978,21311,27042,19076,19732],["NCCOCCC",1,29564,22888,19986,29978,24210,20453,29863,25247,19299,29378,26367,19504,31433,24162,21012,31945,25560,21304,31468,23361,22285],["NCCOC",1,30288,24860,18093,30219,25755,16941,28797,26249,16665,28579,27422,16340,30762,25065,15708],["NCCOCCCC",1,27831,25353,16785,26450,25723,16550,25858,26660,17615,25094,27564,17284,25563,24475,16442,25918,23707,15168,24110,24880,16474,24988,22605,14818],["NCCOCCNCCN",1,26212,26472,18883,25653,27324,19929,26493,28519,20379,25952,29515,20841,25293,26478,21149,24330,25369,20847,23665,24669,21832,23931,24829,19671,22900,23747,21275,23042,23823,19965],["NCCOCCNCCN",1,27809,28440,20264,28630,29555,20699,29740,29819,19708,30915,29828,20064,29228,29274,22073,28211,29132,23168,27238,28154,23164,28063,29803,24334,26540,28225,24283,27022,29216,25011],["NCCOCCC",1,29369,30062,18445,30263,30337,17322,31266,31452,17576,32316,31519,16929,29296,30665,16198,28128,31220,16915,27973,30280,18046],["NCCOCO",1,30944,32326,18515,31845,33416,18857,32837,32937,19909,33947,33450,20018,31049,34582,19413,30142,34108,20391],["NCCOC",1,32424,31950,20688,33273,31406,21727,34325,30482,21147,35357,30265,21767,32421,30648,22740],["NCCOCCCC",1,34060,29949,19954,34969,29019,19306,35864,29645,18239,35868,29218,17081,34187,27857,18690,35067,26679,18249,35773,26071,19472,34226,25634,17534],["NCCOCOC",1,36634,30653,18630,37542,31279,17687,38589,30225,17316,38777,29253,18049,38202,32524,18317,39050,32142,19407,37132,33451,18856],["NCCOC",1,39259,30407,16183,40265,29452,15728,41346,29137,16762,41856,28022,16813,40916,29959,14443],["NCCOCCCOO",1,41696,30116,17582,42725,29922,18587,42255,28909,19615,42965,27959,19955,43051,31252,19255,44533,31464,19493,44856,32887,19892,44346,33345,20933,45622,33547,19164],["NCCOCCC",1,41047,29105,20108,40499,28171,21070,40410,26798,20404,40817,25795,20982,39110,28638,21551,38495,27601,22479,39244,29972,22273],["NCCOCCNCCN",1,39898,26764,19177,39779,25517,18410,41053,24655,18499,41003,23444,18637,39486,25842,16944,39129,24651,16114,38593,24765,14853,39210,23327,16368,38355,23563,14365,38721,22671,15265],["NCCOC",1,42204,25286,18427,43417,24531,18511,43646,24084,19962,44036,22944,20206,44585,25366,17995],["NCCOCO",1,43399,24962,20928,43610,24586,22332,42684,23436,22719,43075,22539,23456,43342,25767,23267,44178,26865,22982],["NCCOCCCC",1,41455,23477,22218,40484,22444,22517,40903,21124,21902,40731,20054,22502,39102,22820,21981,38040,23308,22973,36655,23267,22309,38067,22426,24209],["NCCOCCOO",1,41454,21197,20698,41884,19996,20010,43010,19280,20739,43022,18047,20810,42297,20341,18598,42575,19127,17778,43774,18827,17600,41599,18479,17321],["NCCOCCCCN",1,43945,20043,21295,45056,19445,22030,44532,18849,23342,45048,17838,23848,46141,20488,22339,46644,21266,21132,47945,21993,21431,48179,23091,20402,47706,22708,19026],["NCCOCCCCCCC",1,43501,19486,23889,42902,19039,25129,42279,17657,24937,42517,16739,25716,41836,20044,25569,41127,19664,26835,41816,19621,28042,39776,19308,26808,41176,19226,29202,39124,18909,27970,39824,18866,29167],["NCCOCCCC",1,41478,17526,23888,40809,16274,23578,41767,15139,23204,41544,14002,23613,39802,16498,22454,38734,17532,22790,37841,17793,21588,37930,17029,23988],["NCCOCS",1,42821,15414,22431,43751,14333,22091,44397,13891,23420,44601,12704,23646,44816,14789,21046,45051,13684,19546],["NCCOC",1,44673,14843,24311,45272,14531,25612,44334,13659,26425,44727,12653,26984,45565,15806,26382],["NCCOCCC",1,43083,14065,26493,42078,13324,27230,41933,11926,26637,42112,10925,27335,40723,14076,27194,39588,13163,27569,40787,15266,28134],["NCCO",1,41619,11855,25350,41474,10565,24704,42713,9706,24899,42603,8483,25010],["NCCOCOC",1,43894,10326,24932,45111,9547,25132,44982,8834,26460,44967,7626,26490,46380,10405,25157,46725,10788,23822,47523,9619,25754],["NCCOCCC",1,44863,9593,27544,44708,9044,28889,43596,7985,29015,43774,6967,29683,44442,10198,29912,43977,9640,31238,45705,11019,30116],["NCCOCCCC",1,42460,8219,28369,41337,7288,28448,41522,5947,27769,40680,5065,27903,40056,7944,27928,39332,8869,28915,38869,8087,30140,40273,9966,29359],["NCCOCOC",1,42603,5801,27016,42927,4535,26353,44371,4295,26750,44853,3168,26801,42868,4620,24792,43776,5624,24312,41472,4944,24323],["NCCOC",1,45032,5404,27061,46444,5461,27434,46995,4341,28270,48212,4196,28328,46777,6812,28127],["NCCOCCCCN",1,46143,3565,28935,46670,2474,29747,47841,1892,28943,48846,1434,29513,45594,1400,29995,45899,428,31159,46089,1174,32494,44852,2006,32876,45080,2915,34043],["NCCOCCCCCCCO",1,47704,1971,27614,48704,1484,26661,49896,2465,26498,50619,2401,25504,48050,1236,25276,46527,1027,25258,45706,1824,24449,45913,20,26018,44312,1627,24395,44513,-187,25965,43724,622,25150,42358,431,25085],["NCCOCCCNCNNO",1,50084,3370,27463,51177,4358,27450,51663,4700,28858,51310,3975,29826,50753,5679,26792,51459,6001,25483,50826,5238,24305,49442,5644,24050,48389,5252,24765,48530,4428,25794,47183,5703,24456,52393,5719,28951]],"B":[["NCCOCCC",1,29524,5202,-4603,28641,5255,-3402,27164,5414,-3797,26822,5696,-4952,29055,6428,-2454,28252,6378,-1153,30547,6340,-2139],["NCCOCCNCCN",1,26292,5219,-2822,24865,5329,-3042,24334,6537,-2244,24575,6650,-1042,24217,4011,-2599,22730,4076,-2473,22085,4050,-1254,21756,4176,-3412,20781,4134,-1446,20554,4213,-2746],["NCCOCCCCNCCCCC",1,23638,7452,-2909,23096,8621,-2212,21579,8554,-2088,20873,8532,-3095,23461,9936,-2932,24928,10192,-3040,25751,9827,-4067,25767,10787,-2046,27055,10153,-3768,27091,10743,-2533,25531,11347,-791,28173,11238,-1805,26609,11841,-68,27911,11782,-576],["NCCOCO",1,21071,8528,-860,19627,8494,-677,19100,9821,-1234,19821,10818,-1269,19253,8312,809,19620,9424,1602],["NCCOC",1,17853,9825,-1693,17253,11023,-2273,17259,12241,-1348,17270,13379,-1824,15836,10717,-2723],["NCCOCCCOO",1,17238,12012,-38,17257,13117,910,18686,13601,1045,18937,14808,1068,16721,12682,2270,16583,11178,2415,15584,10589,1425,15969,9691,636,14413,11031,1444],["NCCOCCCOO",1,19632,12669,1130,21026,13069,1237,21305,14145,197,21919,15177,498,21952,11876,1019,22184,11084,2274,23076,9900,2046,23455,9252,3049,23394,9618,867],["NCCOCCCCN",1,20833,13916,-1025,21051,14890,-2080,20341,16190,-1705,20935,17267,-1726,20541,14340,-3416,21244,13059,-3832,20925,12641,-5264,21663,11343,-5627,21505,10944,-7060],["NCCOCCCON",1,19069,16073,-1348,18254,17221,-942,19005,18029,123,19282,19213,-63,16925,16709,-378,16017,17751,234,15173,17167,1365,15435,17414,2551,14164,16373,1002],["NCCOCCCC",1,19325,17367,1234,20056,17972,2343,21272,18772,1880,21511,19888,2350,20552,16881,3295,19648,16311,4388,19320,17419,5370,18386,15717,3778],["NCCOCCCC",1,22034,18179,962,23255,18775,432,23050,19958,-502,23596,21036,-275,24124,17690,-287,24694,16727,748,25256,18336,-1083,25314,15508,154],["NCCOCOC",1,22271,19771,-1555,22055,20855,-2508,21348,22089,-1932,21592,23216,-2376,21275,20358,-3720,20037,19787,-3280,22089,19313,-4472],["NCCO",1,20467,21885,-959,19783,23015,-364,20805,23872,351,20995,25040,14],["NCCOCCCC",1,21478,23280,1336,22500,23980,2113,23521,24622,1171,24011,25721,1414,23210,23003,3061,24005,23673,4187,23037,24267,5173,24900,22675,4897],["NCCOCCCCNCCCCC",1,23833,23928,87,24794,24455,-865,24394,25864,-1311,25211,26785,-1294,24894,23537,-2086,25900,24027,-3056,25707,24304,-4379,27274,24311,-2778,26881,24743,-4941,27859,24755,-3981,28068,24231,-1625,29208,25119,-4068,29405,24591,-1709,29963,25029,-2925],["NCCO",1,23125,26012,-1689,22594,27288,-2153,22777,28455,-1195,22883,29612,-1620],["NCCOCCCCN",1,22805,28159,101,23008,29190,1109,24487,29527,1332,24827,30679,1588,22440,28751,2451,20978,29011,2657,20125,27862,2169,18731,28004,2740,18795,28071,4224],["NCCOCCC",1,25358,28525,1227,26789,28702,1482,27538,29839,815,27553,29976,-402,27586,27436,1163,29013,27598,1643,26932,26253,1800],["NCCOCCON",1,28187,30635,1649,28991,31737,1185,30385,31122,1063,31147,31119,2032,28991,32832,2240,29780,34038,1821,30770,33916,1112,29361,35214,2271],["NCCOCCC",1,30720,30589,-110,32024,29949,-288,33197,30839,142,34230,30352,586,32248,29473,-1770,31026,28721,-2283,32554,30647,-2665],["NCCOC",1,33027,32145,28,34077,33092,387,34461,33061,1856,35620,32853,2193,33646,34506,1],["NCCOCCOO",1,33486,33298,2726,33718,33295,4163,34046,31906,4692,35015,31724,5438,32487,33826,4889,32309,35318,4707,32905,35867,3754,31571,35936,5511],["NCCOCS",1,33232,30926,4311,33452,29563,4769,34809,29027,4320,35589,28519,5135,32313,28660,4286,30716,29033,5074],["NCCO",1,35093,29159,3027,36359,28690,2494,37566,29265,3209,38531,28557,3469],["NCCOC",1,37511,30550,3538,38619,31222,4214,38730,30741,5637,39817,30409,6100,38411,32732,4189],["NCCOCCCOO",1,37596,30728,6325,37513,30268,7689,38140,28875,7795,38928,28589,8699,36045,30174,8078,35816,29883,9534,36032,31113,10359,35072,31914,10463,37162,31288,10873],["NCCOC",1,37782,28006,6856,38285,26643,6851,39805,26491,6654,40504,25957,7521,37535,25841,5812],["NCCOCCCC",1,40328,26949,5524,41752,26806,5285,42551,27444,6410,43632,26982,6760,42142,27455,3974,43464,26900,3460,43179,25592,2738,44122,27889,2545],["NCCOC",1,42019,28517,6975,42696,29186,8071,42823,28190,9229,43932,27834,9643,41897,30405,8499],["NCCOCCCNCNN",1,41675,27727,9730,41645,26777,10840,42536,25563,10609,43179,25085,11552,40207,26327,11129,39364,27410,11790,37913,26995,11924,37120,28044,12553,37142,28320,13851,37913,27625,14661,36392,29288,14343],["NCCOCCCC",1,42597,25063,9371,43450,23909,9113,44877,24282,9444,45545,23563,10189,43389,23455,7658,44322,22272,7323,43678,20954,7711,44624,22268,5838],["NCCOCCCC",1,45335,25414,8908,46699,25844,9152,46958,26089,10630,48021,25747,11148,47027,27104,8342,46846,27048,6813,47100,28396,6240,47771,26066,6185],["NCCOCCCC",1,45986,26654,11327,46171,26942,12744,46171,25741,13704,47016,25641,14596,45133,27975,13189,45386,29264,12401,45225,28216,14698,44226,30232,12365],["NCCOCCC",1,45236,24826,13513,45151,23658,14371,46214,22595,14090,46790,22037,15011,43759,23039,14261,43668,21768,15104,42737,24068,14690],["NCCOCCCCCCCO",1,46467,22324,12813,47441,21323,12395,48571,22018,11665,48716,21915,10449,46768,20300,11489,45469,19783,12068,45431,19202,13336,44280,19874,11350,44246,18724,13871,43086,19394,11877,43081,18819,13137,41912,18326,13649],["NCCOCCC",1,49411,22715,12422,50569,23481,11978,51400,22908,10841,51783,23643,9940,51381,23623,13253,50340,23653,14291,49427,22566,13883],["NCCOCCCCNCCCCC",1,51686,21608,10875,52532,21005,9847,52032,21217,8439,52825,21212,7515,52745,19508,10114,51515,18663,10047,50979,18065,8946,50656,18340,11134,49835,17388,9276,49610,17541,10616,50666,18648,12509,48586,17047,11417,49653,18159,13301,48625,17366,12756],["NCCOCOC",1,50724,21415,8276,50144,21646,6947,50682,22921,6290,50632,23070,5068,48611,21776,7006,48258,22809,7930,47978,20475,7411],["NCCOCCCON",1,51174,23840,7113,51725,25084,6613,52824,24828,5583,53019,25608,4657,52289,25897,7765,51241,26548,8604,51840,27285,9772,52952,27807,9688,51099,27347,10871],["NCCOCCCNCNN",1,53529,23720,5745,54610,23369,4850,54242,23401,3372,55056,23796,2544,55136,21989,5200,56602,21821,4916,57025,20445,5291,56853,19516,4186,57836,19186,3356,59043,19724,3519,57629,18294,2392],["NCCOCCCCCCC",1,53031,22978,3035,52602,22975,1639,52208,24349,1111,51913,24493,-67,51415,22039,1440,51701,20609,1790,51544,20150,3093,52101,19710,805,51775,18816,3405,52332,18387,1104,52167,17937,2410],["NCCOCCCCCCC",1,52196,25352,1979,51815,26696,1579,52898,27726,1876,52619,28855,2276,50512,27086,2281,49357,26214,1917,48724,25433,2878,48917,26138,599,47675,24585,2537,47863,25289,246,47245,24511,1222],["NCCOCO",1,54140,27328,1677,55258,28216,1927,55154,29449,1027,55633,30527,1364,56559,27460,1659,56500,26804,401],["NCCOCO",1,54498,29284,-111,54354,30365,-1066,53333,31411,-670,53006,32277,-1477,53951,29800,-2423,52600,29374,-2398],["NCCOCCCCCCC",1,52812,31345,549,51806,32317,953,52350,33384,1868,51612,34150,2458,50610,31629,1603,49795,30793,657,48513,30377,1009,50315,30379,-565,47756,29555,160,49569,29555,-1424,48282,29144,-1053],["NCCO",1,53655,33449,1994,54205,34488,2838,53986,34285,4321,54178,33192,4836],["NCCOCCON",1,53566,35337,5012,53378,35237,6443,52248,34356,6898,51111,34450,6429,53180,36601,7091,53262,36529,8609,54353,36509,9180,52109,36461,9266],["NCCOCCCC",1,52603,33511,7853,51709,32569,8493,52310,32519,9891,52246,31514,10588,51812,31209,7808,51420,31218,6334,51686,29858,5726,49939,31603,6199],["NCCOCO",1,52908,33640,10274,53578,33763,11555,52690,33608,12776,53156,33151,13818,54307,35107,11641,55063,35192,12846],["NCCOCO",1,51423,33992,12668,50532,33879,13816,49093,33574,13429,48684,33795,12292,50577,35169,14637,49931,36225,13955],["NCCOCCC",1,48301,33066,14381,46911,32749,14068,46297,33938,13370,45961,33899,12195,46283,32535,15441,47416,32042,16255,48552,32932,15822],["NCCOCOC",1,46180,35013,14127,45578,36236,13633,46278,36752,12363,45669,37455,11542,45563,37301,14769,44673,38359,14418,46966,37848,15029],["NCCOC",1,47546,36390,12190,48275,36808,11001,47813,35966,9820,48063,36302,8675,49758,36628,11214],["NCCOCCCC",1,47134,34861,10108,46639,33945,9074,45213,34259,8619,44903,34161,7434,46675,32468,9570,48120,32025,9782,45956,31553,8584,48260,30588,10203],["NCCOCCCC",1,44342,34616,9559,42968,34924,9203,42986,35990,8129,42237,35914,7156,42174,35441,10414,41842,34526,11602,41452,33149,11090,43030,34438,12534],["NCCO",1,43867,36970,8310,43972,38073,7374,44590,37788,6019,44164,38341,5009],["NCCOCCON",1,45602,36936,5985,46254,36614,4725,45227,36328,3623,44478,35354,3687,47198,35427,4920,48014,35123,3680,49006,34408,3740,47591,35653,2549],["NCCOCCC",1,45190,37187,2595,44313,37156,1427,44576,36025,463,43760,35739,-411,44582,38501,780,46029,38670,1023,46126,38317,2487],["NCCOCCSC",1,45743,35412,589,46116,34285,-262,45439,33049,312,44999,32149,-417,47631,34112,-249,48351,34948,-1285,48440,34082,-2824,46630,33872,-3242],["NCCOCCC",1,45378,33027,1641,44732,31969,2398,43251,32091,2064,42613,31141,1627,44931,32194,3912,44097,31218,4703,46399,32039,4269],["NCCOCCCNCNN",1,42720,33292,2252,41318,33570,1983,40936,33247,538,39885,32666,269,41019,35038,2310,41264,35402,3780,40872,36842,4082,39494,37093,3685,38431,36572,4293,38587,35770,5345,37208,36828,3830],["NCCOC",1,41794,33623,-393,41546,33350,-1797,41464,31846,-2065,40461,31352,-2576,42649,33980,-2643],["NCCOCCNCCN",1,42530,31128,-1715,42618,29681,-1903,41487,28978,-1157,40945,27971,-1627,43967,29187,-1381,44216,27732,-1620,44508,27222,-2866,44167,26672,-781,44618,25907,-2786,44415,25547,-1531],["NCCO",1,41146,29516,16,40074,28959,810,38807,28838,-16,38203,27765,-78],["NCCOCCCCN",1,38399,29926,-666,37190,29892,-1478,37385,29022,-2720,36434,28410,-3220,36771,31301,-1905,37631,31894,-3013,36850,32899,-3865,35791,32206,-4718,34982,33187,-5497],["NCCOCCCCN",1,38610,28966,-3228,38859,28147,-4407,38622,26677,-4032,37950,25935,-4756,40289,28350,-4914,40437,28155,-6419,41894,27945,-6832,42774,29172,-6597,42577,30220,-7631],["NCCOCCC",1,39163,26264,-2890,38988,24891,-2421,37514,24560,-2239,37058,23495,-2640,39711,24652,-1058,39047,23513,-288,41169,24314,-1298],["NCCOCCCC",1,36770,25480,-1637,35351,25253,-1361,34451,25197,-2602,33491,24426,-2650,34847,26320,-384,33461,26113,216,33302,24681,639,33281,27043,1394],["NCCOCOC",1,34755,26004,-3609,33945,25989,-4812,34157,24686,-5594,33367,24340,-6484,34254,27211,-5708,35662,27415,-5755,33605,28474,-5155],["NCCOCO",1,35221,23958,-5268,35480,22693,-5952,34364,21745,-5539,33909,20912,-6324,36827,22097,-5539,36755,21587,-4222],["NCCOCCCCCCC",1,33925,21867,-4290,32837,21030,-3810,31617,21333,-4657,30699,20527,-4747,32545,21301,-2336,33515,20646,-1404,34810,21128,-1270,33151,19512,-696,35733,20482,-440,34066,18859,131,35359,19347,258],["NCCO",1,31614,22504,-5282,30514,22868,-6156,30392,21858,-7290,29278,21555,-7724],["NCCOCCOO",1,31525,21334,-7775,31507,20340,-8852,31112,18991,-8274,30637,18106,-8989,32880,20215,-9521,33465,21548,-9889,32721,22378,-10463,34670,21759,-9610],["NCCOC",1,31330,18826,-6975,30964,17582,-6329,29447,17538,-6329,28844,16620,-6887,31501,17539,-4906],["NCCOCCC",1,28841,18552,-5721,27389,18664,-5640,26768,18588,-7034,25613,18183,-7196,26988,19988,-4990,25478,20087,-4901,27605,20084,-3610],["NCCOCCCCN",1,27564,18973,-8028,27196,18969,-9448,26588,17637,-9936,25548,17620,-10605,28453,19290,-10272,28247,20088,-11551,28060,21569,-11272,26636,21894,-10837,26199,21230,-9576],["NCCOCCON",1,27263,16536,-9601,26858,15182,-9978,27416,14228,-8929,28425,13556,-9140,27416,14831,-11364,28865,15305,-11555,29770,14911,-10808,29084,16153,-12559],["NCCOCCCC",1,26749,14182,-7789,27171,13337,-6685,27463,11882,-7085,27906,11083,-6251,26112,13386,-5575,25804,14795,-5045,24604,14752,-4121,27020,15354,-4317],["NCCOCCOO",1,27221,11539,-8350,27474,10182,-8839,28575,10209,-9883,28500,9499,-10883,26217,9593,-9482,25098,9400,-8497,25304,8656,-7509,24014,9989,-8711],["NCCOCCON",1,29612,11002,-9653,30660,11094,-10647,31914,11741,-10089,32801,12142,-10839,30119,11924,-11798,30538,11399,-13138,30402,10204,-13414,31042,12292,-13997],["NCCOCCCC",1,31979,11835,-8766,33100,12463,-8075,34467,11925,-8463,35392,12704,-8720,32928,12339,-6561,31545,12865,-6183,34012,13128,-5841,31160,12620,-4767],["NCCOCCCCN",1,34599,10603,-8504,35871,9991,-8863,36460,10570,-10149,37591,11079,-10152,35709,8472,-9006,36798,7792,-9846,36416,7748,-11345,37607,7464,-12276,38553,8618,-12395],["NCCOCCON",1,35687,10496,-11232,36130,10976,-12542,36358,12483,-12600,37202,12961,-13358,35111,10589,-13615,34581,9187,-13431,33826,8916,-12495,34979,8279,-14320],["NCCOCOC",1,35604,13227,-11800,35722,14671,-11792,36873,15186,-10934,37178,16372,-10960,34421,15321,-11303,34257,15046,-9914,33221,14764,-12063],["NCCOCCCCCCC",1,37514,14306,-10176,38629,14727,-9323,39926,13989,-9586,40902,14182,-8857,38295,14554,-7843,37399,15614,-7296,36032,15570,-7529,37923,16656,-6538,35187,16549,-7014,37092,17643,-6018,35717,17588,-6256],["NCCOC",1,39933,13135,-10605,41125,12373,-10949,42316,13318,-11125,43389,13085,-10578,40878,11573,-12228],["NCCOCCCON",1,42118,14382,-11892,43168,15373,-12129,43537,16075,-10817,44681,16509,-10625,42705,16419,-13166,41189,16447,-13449,40320,16222,-12194,40470,16910,-11181,39406,15253,-12269],["NCCOCCCC",1,42553,16191,-9925,42767,16819,-8627,43558,15870,-7731,44397,16300,-6941,41429,17164,-7953,41011,18642,-7908,42235,19515,-7627,40385,19043,-9226],["NCCOCO",1,43288,14574,-7855,44002,13579,-7054,45440,13478,-7551,46366,13329,-6765,43326,12204,-7150,43620,11563,-8373],["NCCOCCCOO",1,45613,13586,-8864,46930,13499,-9489,47974,14463,-8916,49095,14048,-8605,46806,13703,-11005,48044,13266,-11777,47708,12543,-13067,48580,11790,-13550,46586,12724,-13600],["NCCOCCCC",1,47631,15740,-8773,48605,16672,-8226,48762,16481,-6715,49882,16478,-6197,48234,18123,-8569,46914,18740,-8116,46983,19078,-6637,46654,20012,-8922],["NCCOCCNCCN",1,47654,16290,-6006,47742,16100,-4562,48516,14827,-4193,49119,14740,-3126,46342,16044,-3930,45693,17386,-3755,44728,17868,-4612,45891,18356,-2831,44361,19077,-4229,45052,19399,-3151],["NCCOCS",1,48520,13855,-5098,49168,12562,-4864,50573,12413,-5457,51549,12180,-4740,48252,11454,-5412,48820,9770,-5172],["NCCOCCOO",1,50651,12544,-6777,51894,12406,-7510,52742,13655,-7413,53964,13584,-7433,51593,12115,-8976,50544,11029,-9152,50154,10765,-10312,50109,10442,-8136],["NCCOCCCCN",1,52102,14808,-7309,52866,16043,-7220,53203,16466,-5780,54332,16263,-5332,52132,17162,-7971,52802,18543,-7910,54260,18539,-8389,55238,18598,-7207,55049,19832,-6367],["NCCOCCCC",1,52241,17037,-5055,52491,17486,-3681,52801,16358,-2700,53561,16541,-1744,51298,18283,-3143,50881,19572,-3850,52127,20326,-4309,49977,19239,-5029],["NCCOCCNCCN",1,52207,15193,-2947,52376,14021,-2082,51760,14243,-697,52340,13891,325,53858,13660,-1930,54449,13007,-3140,54993,13727,-4184,54551,11702,-3486,55404,12892,-5121,55147,11658,-4722],["NCCOCCC",1,50582,14844,-671,49905,15098,581,49493,13758,1122,49005,12913,377,48640,15942,370,47865,16075,1688,49033,17303,-202],["NCCOCCOO",1,49697,13542,2413,49284,12277,2974,47762,12317,3096,47196,13284,3605,49906,12061,4341,49817,10617,4780,50780,9858,4495,48779,10242,5384],["NCCOCCC",1,47077,11283,2606,45619,11239,2681,45051,11665,4027,43955,12221,4088,45313,9791,2342,46313,9517,1271,47590,10146,1828],["NCCOCCCOO",1,45799,11416,5101,45367,11778,6458,44950,13249,6602,44089,13579,7414,46477,11461,7460,46127,10407,8506,44989,10839,9431,43826,10870,8975,45255,11153,10615],["NCCOCCON",1,45549,14139,5818,45196,15553,5898,43878,15875,5197,43225,16845,5557,46305,16406,5310,47654,16099,5919,48434,15319,5383,47930,16705,7052],["NCCOCCCCCCC",1,43492,15075,4194,42224,15282,3481,41140,15088,4529,40185,15854,4626,42003,14247,2371,43072,14231,1307,43772,15388,973,43340,13058,599,44723,15375,-55,44276,13031,-420,44974,14192,-753],["NCCOCCCNCNN",1,41301,14043,5320,40368,13760,6379,40327,14992,7292,39255,15530,7594,40845,12511,7130,40062,12143,8394,40323,13150,9512,39733,12762,10782,40262,11871,11611,41403,11272,11299,39653,11589,12761],["NCCOCCCC",1,41502,15445,7714,41611,16593,8608,40834,17815,8143,40028,18362,8888,43080,16958,8805,43903,15940,9593,45348,16405,9763,43267,15778,10924],["NCCOCCCC",1,41077,18242,6910,40389,19397,6354,38878,19178,6316,38097,20056,6694,40892,19681,4937,40159,20824,4233,40260,22058,5088,40739,21080,2887],["NCCO",1,38476,18002,5848,37066,17683,5760,36390,17892,7092,35276,18403,7158],["NCCOCCOO",1,37070,17498,8162,36505,17654,9488,36321,19116,9835,35253,19514,10293,37386,16977,10525,37145,15486,10606,37871,14829,11383,36234,14975,9909],["NCCOCCCC",1,37347,19928,9608,37237,21347,9914,36066,21953,9137,35220,22662,9700,38550,22061,9595,39558,21691,10677,38356,23579,9529,40963,22093,10381],["NCCOCCCC",1,36005,21642,7848,34935,22124,6987,33564,21914,7646,32717,22825,7662,35020,21390,5644,34073,21779,4517,32826,20946,4629,33763,23274,4583],["NCCOCCCC",1,33353,20723,8204,32091,20420,8874,31838,21399,10018,30759,21987,10117,32070,19003,9474,32278,17959,8380,30754,18775,10182,31225,17966,7273],["NCCOCCCC",1,32835,21573,10880,32702,22477,12017,32341,23879,11549,31479,24529,12138,34006,22560,12847,34341,21199,13435,33848,23535,13984,35595,21215,14236],["NCCOCCC",1,32997,24350,10492,32727,25687,9964,31260,25822,9561,30599,26774,9938,33649,26012,8735,33160,27256,8009,35072,26267,9206],["NCCOCCCC",1,30752,24871,8791,29367,24938,8377,28474,24990,9600,27545,25795,9659,29017,23734,7504,29690,23792,6132,29392,22551,5359,29201,24993,5382],["NCCOC",1,28766,24151,10588,27978,24117,11816,27904,25472,12528,26914,25777,13192,28547,23069,12749],["NCCOC",1,28944,26285,12403,28940,27592,13048,28199,28652,12251,27761,29667,12797,30343,28055,13300],["NCCOCCNCCN",1,28042,28416,10958,27382,29383,10099,25906,29134,9891,25160,30066,9608,28112,29471,8748,29418,30207,8822,30268,30332,7744,30023,30846,9854,31342,31011,8111,31217,31334,9386],["NCCOCCCCCCC",1,25470,27890,10036,24061,27599,9851,23407,27205,11144,22259,26778,11151,23871,26502,8807,24374,26879,7458,25743,26984,7219,23488,27181,6430,26227,27388,5968,23959,27588,5164,25329,27690,4938],["NCCOC",1,24138,27363,12243,23630,27027,13580,22671,25836,13617,23005,24731,13183,22964,28231,14198],["NCCOCCCCN",1,21468,26064,14122,20490,24986,14240,19934,24417,12921,19225,23413,12927,19353,25436,15166,19869,26128,16424,18861,26146,17555,18692,24762,18183,17910,24817,19456],["NCCOCCCOO",1,20255,25037,11792,19790,24514,10512,20720,23383,10047,20444,22689,9051,19742,25628,9469,19680,25140,8029,18933,26094,7117,19154,27323,7209,18124,25605,6299],["NCCOCCCCCCC",1,21821,23206,10777,22780,22159,10467,22426,20978,11362,23087,20703,12366,24200,22641,10749,25239,21845,10055,25228,21740,8670,26208,21164,10775,26170,20961,8003,27158,20378,10122,27137,20277,8731],["NCCOCOC",1,21357,20293,10980,20828,19147,11707,21725,17926,11621,22507,17785,10684,19466,18754,11138,19632,18294,9788,18534,19954,11135],["NCCOCCC",1,21617,17022,12607,22406,15796,12654,22382,15075,11313,23426,14646,10800,21720,15016,13744,21390,16094,14709,20806,17155,13827],["NCCOCCOO",1,21196,14943,10733,21093,14284,9439,21926,15030,8420,22597,14413,7585,19655,14256,8961,18756,13562,9927,18580,14090,11049,18240,12485,9563],["NCCOCS",1,21858,16361,8484,22615,17219,7582,24124,16982,7822,24888,16767,6871,22236,18687,7821,22782,19847,6518],["NCCOCCCON",1,24553,16994,9085,25955,16758,9361,26392,15458,8710,27365,15424,7973,26227,16679,10850,27636,16188,11124,28017,16259,12580,27206,16646,13434,29260,15884,12883],["NCCOC",1,25661,14386,8978,25997,13088,8397,26137,13131,6872,27053,12530,6311,24957,12057,8787],["NCCOC",1,25238,13842,6202,25276,13931,4744,26572,14561,4227,27150,14105,3229,24078,14715,4239],["NCCOCCCCNCCCCC",1,27022,15615,4901,28253,16269,4509,29450,15428,4910,30425,15340,4173,28316,17666,5107,27369,18551,4392,26023,18638,4588,27662,19372,3262,25455,19456,3643,26439,19924,2817,28840,19695,2578,26358,20782,1720,28757,20555,1477,27523,21087,1062],["NCCOCCCON",1,29381,14801,6072,30455,13932,6491,30719,12975,5338,31851,12826,4869,30027,13133,7701,30222,13876,8977,31670,13968,9332,32017,14430,10421,32544,13521,8413],["NCCOCCCCN",1,29649,12338,4877,29733,11383,3784,30373,12031,2570,31361,11523,2034,28334,10881,3441,28282,9779,2408,26848,9315,2205,26746,8193,1184,25339,7720,1046],["NCCOCCCC",1,29813,13152,2131,30357,13859,971,31867,14066,1156,32671,13584,365,29646,15209,807,30013,16151,-344,29688,15528,-1686,29221,17430,-182],["NCCOCCC",1,32233,14770,2223,33621,15056,2556,34538,13828,2444,35652,13920,1920,33687,15660,3977,34897,15166,4720,33716,17160,3880],["NCCOCCCNCNN",1,34075,12683,2934,34868,11459,2869,34926,10897,1459,35992,10523,994,34303,10391,3795,34621,10582,5275,33657,9745,6131,33589,8350,5683,32461,7648,5575,31290,8208,5884,32504,6387,5153],["NCCOCCC",1,33791,10825,774,33792,10304,-588,34647,11189,-1502,35099,10755,-2557,32383,10240,-1181,32037,11549,-1809,32311,9160,-2223],["NCCOCCC",1,34857,12439,-1111,35680,13309,-1928,37125,12936,-1649,37882,12679,-2573,35488,14812,-1597,36236,15664,-2615,34038,15175,-1621],["NCCOC",1,37503,12899,-374,38874,12562,7,39303,11203,-527,40469,10997,-822,39018,12587,1522],["NCCOCCNCCN",1,38358,10272,-632,38641,8928,-1140,38930,9028,-2631,39634,8191,-3189,37439,8000,-923,37714,6555,-1233,38313,5697,-332,37475,5818,-2347,38429,4496,-876,37929,4542,-2098],["NCCOC",1,38370,10051,-3269,38575,10281,-4691,39940,10923,-4898,40617,10643,-5883,37477,11178,-5246],["NCCOCCCC",1,40341,11788,-3973,41642,12441,-4052,42742,11442,-3731,43743,11367,-4446,41739,13602,-3073,41067,14923,-3442,41522,15990,-2459,41444,15334,-4857],["NCCOC",1,42564,10695,-2642,43533,9677,-2240,43662,8782,-3451,44435,9091,-4343,43024,8874,-1042],["NCCOCCCNCNN",1,42887,7697,-3475,42852,6726,-4576,44095,6701,-5469,44699,5642,-5654,41571,6954,-5404,41760,7338,-6855,41896,6108,-7743,41929,6464,-9164,40927,7047,-9822,39796,7347,-9197,41058,7335,-11110],["NCCOCCCCN",1,44460,7863,-6018,45643,8044,-6876,46949,7440,-6292,47979,7386,-6980,45864,9546,-7148,46087,9940,-8621,47207,9155,-9317,46700,7818,-9861,47780,6997,-10479],["NCCOCCCCCCCO",1,46909,7001,-5031,48077,6397,-4378,47914,4879,-4417,48817,4129,-4036,48180,6855,-2915,48048,8347,-2707,49107,9106,-2234,46857,8990,-2967,48968,10469,-2026,46711,10339,-2767,47762,11079,-2294,47596,12429,-2086],["NCCOCCNCCNO",1,46739,4450,-4873,46391,3037,-4997,45475,2804,-6200,45953,2173,-7177,45695,2548,-3720,46606,1818,-2781,46315,1647,-1444,47801,1216,-2987,47294,973,-868,48207,699,-1781,44300,3255,-6151]],"C":[["NCCOCCC",1,54143,8109,28685,54813,8352,30004,55895,7304,30226,56986,7624,30698,53808,8254,31196,52543,9062,30903,53452,6791,31472],["NCCOCCCC",1,55554,6057,29886,56420,4892,30015,56584,4387,31442,57164,5059,32297,57797,5166,29401,57805,5319,27877,59237,5223,27368,56948,4218,27241],["NCCOCO",1,56068,3184,31681,56148,2540,32984,57587,2146,33313,58532,2470,32583,55279,1289,32999,55854,279,32191],["NCCOC",1,57756,1458,34436,59080,1010,34847,59515,-114,33904,60634,-111,33383,59028,505,36274],["NCCOC",1,58603,-1061,33694,58815,-2216,32832,59147,-1788,31416,60111,-2262,30807,57569,-3066,32818],["NCCOCCOO",1,58315,-906,30885,58518,-396,29554,59939,157,29446,60637,-118,28469,57483,694,29271,56101,129,29029,55110,854,29240,55993,-1038,28604],["NCCOCCCCN",1,60363,926,30449,61699,1523,30465,62768,443,30467,63779,530,29770,61911,2398,31711,61080,3665,31818,61728,4617,32834,60801,5750,33284,59679,5222,34118],["NCCOCOC",1,62539,-576,31283,63473,-1681,31408,63626,-2423,30100,64747,-2724,29687,63012,-2660,32497,63007,-1981,33758,63947,-3860,32576],["NCCOCCON",1,62499,-2726,29461,62530,-3427,28194,63235,-2598,27137,64094,-3106,26413,61122,-3760,27732,60456,-4750,28628,59418,-5312,28289,61047,-4975,29792],["NCCOCCC",1,62876,-1324,27049,63501,-444,26072,65005,-476,26274,65761,-719,25334,62989,1010,26209,63783,1932,25305,61495,1071,25868],["NCCOCCCCN",1,65444,-244,27503,66869,-263,27797,67500,-1581,27358,68569,-1590,26756,67100,-57,29292,67171,1382,29715,67183,1491,31223,67488,2913,31669,68821,3364,31161],["NCCO",1,66828,-2691,27663,67332,-4006,27303,67666,-4173,25823,68827,-4400,25457],["NCCOCCC",1,66650,-4054,24969,66826,-4216,23533,67788,-3213,22941,68330,-3423,21867,65487,-4134,22795,64816,-2799,23059,65708,-4364,21317],["NCCOCCCCCCC",1,68005,-2113,23638,68948,-1126,23147,70350,-1543,23541,71313,-1132,22909,68616,267,23693,67838,1110,22726,68497,1844,21751,66441,1094,22734,67782,2541,20799,65708,1786,21786,66378,2512,20813],["NCCOCO",1,70461,-2366,24579,71765,-2845,25017,72304,-3797,23965,73504,-3830,23720,71670,-3586,26364,71069,-4872,26253],["NCCOCCCCN",1,71404,-4570,23352,71775,-5532,22316,72132,-4896,20984,72944,-5443,20241,70658,-6543,22061,70586,-7694,23041,69661,-7387,24173,69170,-8660,24816,68150,-8331,25816],["NCCOCCCC",1,71532,-3755,20663,71850,-3128,19396,72935,-2095,19538,73538,-1712,18538,70629,-2457,18733,70190,-1245,19552,69510,-3475,18564,69133,-420,18882],["NCCOCO",1,73195,-1632,20759,74250,-628,20948,75495,-1171,20252,75747,-2382,20259,74543,-378,22440,75262,-1451,23034],["NCCO",1,76268,-286,19640,77448,-742,18934,77058,-1136,17525,77688,-1974,16910],["NCCOCCNCCN",1,75992,-536,17015,75538,-823,15661,74787,358,15073,74217,264,13989,74652,-2063,15647,75403,-3338,15859,76306,-3829,14941,75393,-4221,16886,76816,-4963,15390,76279,-5222,16569],["NCCOC",1,74798,1471,15795,74123,2674,15342,74410,2856,13859,73506,2796,13027,74619,3877,16130],["NCCOCCCOO",1,75679,3057,13536,76103,3250,12158,75389,2289,11208,74676,2704,10307,77623,3061,12082,78222,2922,10688,78417,4238,9989,78857,5197,10655,78147,4309,8773],["NCCOCCCOO",1,75561,998,11435,74967,-23,10578,73441,-83,10508,72873,-81,9414,75508,-1397,10972,75005,-2523,10089,75510,-3883,10521,74996,-4898,9995,76422,-3934,11380],["NCCOCCCCCCCO",1,72783,-157,11665,71318,-225,11735,70627,1057,11269,69685,1006,10475,70887,-565,13160,71396,-1917,13610,71228,-2362,14925,72061,-2757,12710,71712,-3602,15317,72546,-3990,13098,72370,-4406,14389,72844,-5645,14728],["NCCO",1,71095,2201,11763,70517,3464,11352,70479,3569,9841,69464,3953,9262],["NCCOC",1,71590,3220,9196,71673,3268,7743,70640,2328,7120,70038,2639,6098,73068,2882,7299],["NCCOCCCOO",1,70420,1185,7752,69482,211,7238,68024,621,7381,67217,421,6469,69688,-1127,7941,69512,-2326,7010,69119,-3608,7729,69861,-4063,8631,68058,-4157,7369],["NCCOCOC",1,67670,1184,8529,66289,1565,8727,65944,2684,7752,64837,2729,7206,66013,2032,10181,66126,3448,10240,67009,1440,11147],["NCCOCCCC",1,66902,3580,7528,66691,4711,6620,66444,4238,5221,65508,4686,4573,67885,5655,6609,67980,6642,7781,69177,7555,7569,66707,7463,7892],["NCCOCCCOO",1,67282,3314,4767,67163,2770,3428,65880,1973,3217,65343,1925,2115,68369,1910,3118,68581,1688,1638,69737,761,1382,70819,1036,1950,69561,-231,629],["NCCOCCCNCNN",1,65385,1344,4274,64156,583,4180,62994,1559,4130,61978,1302,3465,64026,-344,5380,65009,-1488,5347,64799,-2505,6460,65550,-3727,6167,65129,-4680,5342,63954,-4557,4738,65890,-5740,5105],["NCCOCCSC",1,63152,2691,4823,62114,3723,4847,61927,4353,3471,60802,4508,2996,62443,4824,5863,61375,5918,5916,61583,7110,7264,62624,8282,6581],["NCCOCCCCCCC",1,63035,4709,2829,62969,5324,1524,62483,4344,491,61850,4736,-496,64330,5851,1106,64862,6939,1990,64044,7988,2401,66191,6931,2391,64541,9017,3197,66697,7958,3188,65869,9007,3592],["NCCOCOC",1,62757,3066,731,62370,2014,-199,60921,1577,-116,60313,1256,-1138,63268,783,-23,64623,1144,-320,62836,-330,-956],["NCCOC",1,60367,1569,1093,58982,1150,1288,57988,2317,1416,56788,2160,1181,58906,252,2502],["NCCOCCCCCCCO",1,58497,3480,1806,57689,4683,1954,58420,5779,1187,58850,6779,1759,57577,5071,3425,56908,4029,4265,57636,3255,5149,55552,3769,4124,57024,2227,5878,54936,2760,4839,55674,1985,5719,55054,982,6443],["NCCOCCC",1,58571,5595,-132,59248,6518,-1055,58908,8014,-913,59777,8874,-1077,58868,5962,-2425,57534,5281,-2161,57806,4579,-881],["NCCOCCCON",1,57652,8328,-613,57255,9712,-466,58035,10418,639,58068,11637,685,55758,9803,-185,55315,9198,1139,55010,7714,1071,54475,7147,2015,55344,7084,-38],["NCCOCOC",1,58669,9660,1524,59425,10266,2611,60693,10894,2069,61356,11670,2760,59810,9229,3721,60588,8177,3148,58575,8623,4357],["NCCOCCCCN",1,61035,10552,829,62231,11092,174,62141,12617,129,63122,13320,334,62335,10544,-1244,62783,9100,-1352,62337,8533,-2692,62973,7193,-2983,64443,7347,-3077],["NCCOCOC",1,60938,13101,-152,60612,14513,-214,61344,15397,796,61569,16592,559,59117,14673,-14,58471,14483,-1273,58773,16034,575],["NCCOCCCCCCCO",1,61717,14819,1925,62389,15585,2951,63899,15618,2798,64571,16322,3524,62012,15039,4339,60587,15327,4781,60290,16433,5606,59536,14473,4410,58982,16672,6052,58236,14703,4843,57969,15799,5662,56685,16003,6070],["NCCOCCCCCCC",1,64453,14854,1876,65906,14871,1705,66334,15111,250,67056,14302,-333,66522,13555,2190,66127,13172,3581,64906,12545,3831,66974,13441,4653,64542,12195,5126,66612,13093,5956,65399,12471,6191],["NCCOCCC",1,65914,16236,-351,66318,16463,-1746,67830,16513,-1845,68423,16100,-2830,65688,17819,-2079,64569,17969,-1035,65211,17411,194],["NCCOCCNCCN",1,68445,17010,-788,69873,17172,-748,70609,15935,-318,71763,16013,86,70234,18323,186,69805,18105,1604,68507,17781,1948,70501,18163,2766,68425,17649,3259,69620,17875,3779],["NCCOCCCCCCC",1,69972,14781,-399,70672,13577,11,70997,12614,-1104,70245,12468,-2077,69876,12817,1069,70273,13134,2478,70166,12170,3468,70725,14402,2824,70506,12465,4789,71064,14708,4137,70955,13736,5123],["NCCOCCOO",1,72133,11949,-921,72657,10925,-1823,71860,9691,-1389,72182,9068,-381,74165,10753,-1537,74866,9809,-2508,74836,8577,-2314,75461,10307,-3475],["NCCOCCCC",1,70811,9349,-2129,69979,8210,-1745,70358,6820,-2278,69708,5822,-1942,68510,8526,-2068,67663,9052,-898,68470,10003,-33,66418,9730,-1436],["NCCOCCCON",1,71408,6748,-3093,71865,5469,-3635,72246,4566,-2466,72978,4980,-1564,73077,5664,-4568,73816,7001,-4411,73035,8177,-4988,72904,9231,-4354,72516,8004,-6203],["NCCOCCNCCN",1,71729,3339,-2486,71991,2359,-1441,73409,2416,-874,74383,2421,-1611,71709,953,-1972,72438,-130,-1232,72528,-161,144,73106,-1224,-1674,73220,-1224,518,73582,-1886,-566],["NCCO",1,73510,2460,450,74808,2495,1105,75595,3789,989,76814,3778,1149],["NCCOCO",1,74909,4900,727,75571,6196,591,76186,6645,1908,75737,6248,2981,74581,7257,121,73862,7794,1212],["NCCOC",1,77212,7483,1819,77886,7984,3010,76927,8851,3808,76939,8844,5039,79107,8794,2620],["NCCOCCCON",1,76099,9608,3099,75136,10467,3755,74179,9636,4603,74027,9866,5800,74366,11278,2711,75062,12558,2307,74220,13396,1384,74097,13100,195,73614,14447,1932],["NCCOCCCC",1,73540,8660,3979,72603,7806,4682,73252,7158,5903,72631,7050,6958,72056,6719,3737,70991,7327,2829,71488,5574,4525,70536,6397,1735],["NCCOCCCCN",1,74505,6731,5760,75216,6094,6867,75406,7090,7995,75070,6811,9155,76596,5578,6426,76546,4469,5404,77927,3893,5102,77823,2794,4041,79122,2180,3664],["NCCOC",1,75945,8253,7642,76215,9303,8616,74935,9704,9350,74910,9802,10583,76828,10496,7920],["NCCOCCNCCN",1,73869,9915,8588,72607,10294,9178,72049,9137,9989,71582,9327,11112,71615,10705,8093,70477,11523,8615,70671,12680,9335,69139,11330,8564,69501,13163,9709,68555,12362,9255],["NCCO",1,72097,7941,9415,71598,6779,10117,72193,6778,11511,71486,6771,12511],["NCCOCCCCN",1,73513,6806,11574,74216,6806,12842,73677,7890,13777,73467,7636,14961,75715,7012,12581,76613,6926,13797,78073,7122,13405,78983,7182,14634,80409,7510,14293],["NCCOCCCCN",1,73434,9086,13247,72943,10204,14056,71568,9928,14642,71302,10210,15806,72876,11473,13206,74213,11916,12682,74974,12718,13713,74892,14181,13364,75285,14388,11929],["NCCOCCC",1,70695,9390,13807,69347,9070,14215,69290,8163,15434,68730,8517,16459,68604,8401,13068,67275,7852,13548,68410,9403,11963],["NCCOCCC",1,69856,6977,15309,69848,6038,16411,70655,6584,17598,70328,6320,18769,70372,4656,15938,71282,4844,14768,71089,3929,17064],["NCCOC",1,71690,7366,17298,72511,7951,18356,71615,8757,19291,71798,8755,20508,73586,8848,17750],["NCCOC",1,70643,9437,18691,69680,10266,19399,68641,9439,20167,68244,9811,21277,68981,11172,18417],["NCCOCCCC",1,68192,8335,19565,67219,7456,20199,67878,6901,21450,67237,6758,22514,66844,6307,19259,66044,6677,18007,66075,5528,17030,64613,7010,18384],["NCCOCCC",1,69167,6595,21307,69957,6062,22406,70009,7132,23475,69701,6875,24647,71397,5712,21961,72258,5370,23162,71362,4544,20992],["NCCOCCCOO",1,70384,8338,23062,70466,9457,23991,69173,9569,24792,69201,9823,25992,70720,10769,23237,71230,11883,24142,72514,11487,24862,72745,12005,25975,73291,10663,24311],["NCCOC",1,68046,9363,24118,66750,9441,24767,66588,8336,25796,65939,8533,26817,65633,9360,23730],["NCCOCCC",1,67166,7169,25533,67044,6080,26490,67784,6417,27787,67302,6121,28886,67581,4757,25920,67388,3633,26940,66853,4427,24630],["NCCOCCON",1,68947,7046,27668,69704,7413,28853,68895,8376,29720,69003,8371,30949,71033,8044,28458,71856,7136,27571,71869,5918,27751,72562,7726,26613],["NCCOCCNCCN",1,68071,9190,29076,67243,10149,29789,65786,9781,29570,64928,10657,29411,67514,11559,29270,68963,11924,29273,69918,11169,28627,69623,12958,29844,71105,11724,28798,70953,12811,29533],["NCCOCCCC",1,65515,8478,29568,64164,7966,29351,63156,8505,30353,61992,8128,30325,64135,6431,29419,62905,5902,28694,64104,5972,30868,62911,4399,28517],["NCCOCCOO",1,63602,9385,31241,62711,9956,32244,62286,11374,31849,61325,11930,32386,63403,9972,33616,64018,8625,33980,65199,8400,33627,63315,7792,34604],["NCCOCCOO",1,63006,11949,30892,62718,13296,30418,63019,13381,28921,63859,14171,28482,63580,14302,31181,63119,15724,30990,63802,16640,31493,62071,15922,30341],["NCCOCCCC",1,62327,12551,28147,62499,12496,26695,62364,13879,26070,63111,14238,25154,61452,11546,26069,61601,10156,26679,61622,11463,24566,60627,9149,26110],["NCCOC",1,61401,14650,26568,61169,16001,26068,62445,16826,26234,63007,17321,25258,60020,16656,26827],["NCCO",1,62904,16964,27474,64103,17731,27722,65232,17237,26844,65908,18009,26160],["NCCOC",1,65425,15928,26856,66478,15301,26080,66428,15639,24597,67465,15740,23951,66426,13780,26268],["NCCOCCCC",1,65235,15826,24050,65125,16111,22620,64474,17448,22279,64049,17667,21151,64353,14972,21942,64968,13597,22207,63910,12650,22715,65611,13071,20940],["NCCOCO",1,64395,18344,23250,63777,19632,23010,64339,20318,21763,63597,20868,20958,63967,20523,24234,65290,20402,24716],["NCCOCCCCN",1,65652,20278,21605,66303,20906,20467,65883,20273,19139,65819,20946,18113,67822,20803,20634,68626,21943,20020,68475,22008,18501,68015,23395,18037,66682,23787,18606],["NCCOCCCC",1,65595,18979,19150,65190,18296,17929,63713,18456,17585,63328,18307,16427,65532,16814,18018,67018,16464,17983,67143,14997,18327,67642,16772,16600],["NCCOCO",1,62879,18737,18582,61451,18932,18320,61281,20301,17652,60333,20525,16905,60623,18841,19617,61093,19733,20603],["NCCOCCOO",1,62214,21209,17923,62175,22525,17314,62403,22266,15844,61607,22641,14982,63318,23401,17815,62922,24293,18974,63696,25226,19267,61861,24074,19601],["NCCOCCCC",1,63519,21605,15579,63931,21286,14234,62857,20572,13410,62514,21007,12312,65187,20431,14309,66194,20477,13162,67122,19307,13335,65520,20390,11813],["NCCOCCNCCN",1,62322,19479,13938,61332,18706,13198,59940,19300,13163,59173,19005,12249,61270,17256,13731,62503,16441,13445,63665,16567,14175,62765,15521,12482,64588,15764,13673,64068,15119,12643],["NCCOC",1,59614,20142,14140,58281,20751,14208,58233,22147,13609,57629,22345,12563,57777,20780,15661],["NCCOCCCON",1,58873,23110,14265,58904,24501,13798,59595,24717,12460,59083,25415,11598,59596,25385,14837,58960,25336,16218,57690,26161,16310,56975,26094,17313,57406,26956,15272],["NCCOCCCCN",1,60760,24105,12290,61558,24259,11069,61138,23447,9828,60636,24008,8860,63016,23960,11408,64000,24222,10287,64413,25680,10215,65565,25866,9220,66792,25102,9613],["NCCOCCCC",1,61357,22136,9860,61027,21226,8753,59524,20936,8548,59100,20532,7456,61731,19887,8984,63235,19877,9265,63660,18497,9728,63985,20277,8025],["NCCOCCCNCNN",1,58741,21142,9608,57305,20877,9633,57088,19458,9140,56390,19252,8144,56490,21825,8737,56915,23288,8666,56906,24050,9982,55594,24189,10609,55218,25263,11306,56047,26294,11441,54034,25289,11912],["NCCOCCC",1,57679,18479,9828,57535,17090,9419,56162,16589,9763,55706,16750,10902,58539,16167,10108,58275,14714,9685,59949,16579,9761],["NCCOCCOO",1,55513,15978,8776,54177,15444,8955,54267,14319,9970,55010,13352,9780,53628,14907,7635,52163,14534,7721,51789,13905,8730,51389,14857,6785],["NCCOCCC",1,53510,14436,11071,53513,13418,12121,53350,11982,11608,53767,11018,12268,52369,13874,13037,51489,14633,12146,52454,15426,11322],["NCCOCCC",1,52773,11846,10419,52539,10535,9834,53818,9789,9478,53853,8568,9544,51674,10642,8564,52537,11051,7387,50991,9319,8291],["NCCOCCON",1,54866,10514,9100,56135,9881,8720,56884,9259,9873,57695,8366,9673,57077,10872,8043,56592,11293,6701,56171,12424,6517,56637,10384,5747],["NCCOCCCCCCC",1,56643,9747,11079,57310,9194,12238,56888,7736,12378,57653,6914,12872,56966,10021,13475,57740,11296,13566,59001,11314,14141,57248,12465,13003,59770,12474,14152,58009,13631,13007,59274,13634,13583],["NCCOCCCCN",1,55685,7409,11923,55231,6033,11980,56122,5207,11056,56692,4205,11475,53781,5912,11530,52746,6181,12607,51399,6517,11940,50360,7046,12931,49148,7553,12217],["NCCOCCCCCCC",1,56263,5630,9807,57118,4905,8859,58521,4589,9386,59008,3474,9229,57288,5696,7568,56013,6160,6974,55959,7380,6308,54860,5401,7085,54774,7840,5762,53663,5849,6542,53616,7068,5882],["NCCOCCCC",1,59184,5570,9984,60527,5358,10500,60565,4389,11679,61469,3569,11764,61136,6681,10913,62641,6655,11139,63197,8018,10769,62977,6286,12583],["NCCO",1,59598,4466,12589,59610,3546,13709,59386,2119,13242,59960,1167,13773],["NCCOCCNCCN",1,58542,1983,12229,58206,694,11656,59429,17,11098,59710,-1132,11408,57215,899,10540,56785,-363,9880,56280,-1429,10588,56734,-714,8574,55934,-2385,9745,56198,-1976,8516],["NCCOCS",1,60147,737,10247,61349,214,9656,62356,-145,10736,63013,-1186,10650,61936,1232,8691,60901,1406,7245],["NCCOCCCCCCC",1,62475,691,11759,63415,402,12835,63139,-981,13448,64062,-1784,13656,63317,1472,13914,64365,1355,14982,64011,1031,16293,65709,1569,14687,64994,923,17301,66695,1464,15689,66337,1143,16992],["NCCOCCCC",1,61873,-1254,13740,61500,-2533,14307,61847,-3654,13332,62277,-4721,13748,60009,-2547,14628,59646,-1502,15677,58179,-1197,15588,60054,-1996,17056],["NCCOCCC",1,61673,-3416,12035,62013,-4427,11040,63508,-4744,11104,63908,-5913,11032,61659,-3956,9622,62480,-4717,8593,60188,-4197,9366],["NCCOCCC",1,64331,-3705,11245,65777,-3886,11322,66169,-4702,12556,66948,-5642,12445,66517,-2519,11320,67986,-2690,11722,66445,-1898,9916],["NCCOCCC",1,65632,-4358,13725,65940,-5103,14948,65487,-6569,14785,66212,-7504,15148,65247,-4449,16179,65389,-5321,17407,65882,-3103,16465],["NCCOC",1,64301,-6775,14219,63786,-8129,13997,64746,-8987,13171,64976,-10150,13483,62437,-8076,13301],["NCCOCCCC",1,65294,-8417,12106,66226,-9152,11269,67563,-9519,11951,68087,-10609,11739,66522,-8357,9990,65264,-8309,9124,67686,-8978,9241,65492,-7771,7728],["NCCOCCNCCN",1,68109,-8629,12776,69394,-8901,13421,69363,-9480,14846,70290,-10188,15250,70274,-7639,13405,70527,-7097,12033,71510,-6172,11767,69904,-7329,10852,71483,-5855,10483,70517,-6544,9905],["NCCOCCNCCN",1,68319,-9183,15612,68250,-9693,16970,66854,-10164,17289,66259,-9748,18274,68668,-8619,17972,70089,-8167,17825,70575,-7588,16672,71113,-8158,18708,71834,-7235,16852,72185,-7569,18079],["NCCOCCC",1,66319,-11063,16458,64977,-11653,16584,64648,-12200,17986,63481,-12310,18369,64984,-12752,15519,66433,-13095,15377,67123,-11775,15449],["NCCOCO",1,65683,-12556,18738,65510,-13080,20085,65380,-11906,21039,64718,-11995,22073,66723,-13922,20494,67931,-13244,20170],["NCCOC",1,66022,-10801,20688,65991,-9619,21533,64658,-8909,21435,64299,-8146,22330,67118,-8657,21148],["NCCOCCCC",1,63920,-9172,20359,62636,-8507,20131,61433,-9359,20457,60589,-9614,19602,62529,-8036,18675,61338,-7120,18401,61492,-5833,19199,61245,-6828,16927],["NCCOCOC",1,61345,-9797,21699,60218,-10621,22104,58999,-9706,22056,59158,-8493,22101,60447,-11201,23521,60494,-10143,24482,61778,-11939,23570],["NCCOC",1,57799,-10282,21953,56560,-9515,21860,56382,-8490,22977,55774,-7442,22782,55376,-10448,21828],["NCCOCCCOO",1,56902,-8792,24161,56786,-7878,25297,57597,-6625,25001,57112,-5505,25118,57299,-8554,26565,56441,-8291,27779,56786,-9192,28948,57951,-9147,29421,55885,-9943,29385],["NCCOCCC",1,58842,-6810,24607,59670,-5663,24278,59001,-4891,23136,58902,-3671,23175,61081,-6123,23872,61917,-4935,23415,61740,-6822,25061],["NCCOCCNCCN",1,58517,-5619,22135,57856,-5025,20981,56835,-3990,21412,56719,-2941,20809,57182,-6116,20154,56622,-5643,18849,56198,-6511,17866,56449,-4397,18347,55793,-5823,16814,55935,-4538,17080],["NCCOC",1,56095,-4274,22469,55101,-3324,22915,55786,-2153,23610,55420,-1000,23385,54116,-4004,23838],["NCCOCO",1,56788,-2435,24442,57486,-1358,25144,58157,-439,24134,58154,776,24289,58542,-1907,26098,57964,-2778,27041],["NCCOCCCC",1,58736,-1020,23093,59400,-209,22073,58407,681,21340,58706,1831,21013,60106,-1090,21047,61613,-1209,21168,62129,-1846,19889,62237,164,21392],["NCCOCCOO",1,57227,133,21079,56197,859,20369,55703,2085,21133,55458,3136,20537,55044,-76,20049,54023,565,19159,52991,1019,19689,54263,620,17930],["NCCOCCCCN",1,55567,1960,22453,55123,3085,23282,56249,4123,23351,56009,5322,23461,54775,2617,24705,53798,1450,24778,53196,1289,26169,52614,-115,26343,51911,-602,25112],["NCCOCCCCCCC",1,57486,3648,23294,58650,4523,23341,58660,5414,22111,58786,6630,22205,59925,3689,23369,61171,4501,23389,61483,5287,24485,62031,4487,22312,62641,6047,24507,63186,5244,22327,63494,6028,23428],["NCCOCCCC",1,58520,4792,20950,58516,5516,19693,57342,6489,19537,57531,7585,19019,58546,4514,18537,59770,3598,18555,59677,2558,17451,61029,4445,18402],["NCCOCS",1,56136,6108,19966,55004,7029,19826,55325,8211,20744,55051,9361,20409,53644,6365,20199,52223,6612,18967],["NCCOC",1,55958,7934,21879,56307,8995,22825,57311,9931,22204,57157,11146,22232,56876,8401,24104],["NCCOCCC",1,58357,9345,21648,59392,10117,20992,58810,10944,19844,58971,12162,19804,60476,9186,20466,61359,9909,19444,61294,8702,21637],["NCCO",1,58131,10276,18917,57530,10975,17791,56589,12068,18258,56475,13111,17614],["NCCOCOC",1,55906,11837,19376,54999,12855,19887,55804,14099,20162,55558,15107,19561,54283,12438,21180,53249,11495,20871,53658,13661,21853],["NCCOCCC",1,56771,14009,21060,57651,15123,21405,58300,15809,20188,58383,17045,20134,58774,14626,22377,59906,15641,22481,58171,14344,23755],["NCCOCCCC",1,58748,15020,19210,59408,15578,18031,58530,16392,17086,59033,17024,16165,60132,14480,17248,61519,14080,17775,62455,15239,17764,61389,13577,19189],["NCCOCOC",1,57223,16361,17306,56283,17141,16507,55470,17868,17546,54939,18937,17309,55309,16257,15664,54545,15404,16518,56074,15407,14677],["NCCOC",1,55436,17258,18724,54679,17714,19888,54595,19188,20127,53731,19603,20890,55188,17031,21179],["NCCOCCCCN",1,55474,19983,19522,55397,21418,19753,53897,21750,19788,53452,22650,20530,56105,22190,18627,56436,23662,18958,57341,23778,20203,58667,23032,20024,59474,22961,21282],["NCCOCCCCCCCO",1,53129,20970,19015,51672,21103,18905,50925,20458,20102,49749,20116,19987,51167,20462,17590,52207,20281,16472,52437,19015,15902,52929,21369,15954,53356,18834,14846,53855,21198,14891,54059,19926,14346,54953,19740,13305],["NCCOCCCNCNNO",1,51618,20276,21230,51046,19694,22454,51706,20239,23706,52445,21262,23637,51200,18172,22508,49896,17396,22420,49407,17289,20955,50317,16510,20113,51468,16962,19617,51873,18200,19855,52234,16159,18896,51453,19582,24743]],"D":[["NCCOCCC",1,45561,-2379,-8832,46989,-1986,-8732,47806,-2643,-9842,47334,-3537,-10556,47575,-2386,-7352,48996,-1860,-7202,46690,-1838,-6241],["NCCOCCNCCN",1,49040,-2190,-9984,49924,-2716,-10999,51093,-3415,-10298,51725,-2825,-9424,50384,-1543,-11866,51545,-1854,-12742,52801,-1331,-12525,51646,-2637,-13839,53628,-1778,-13453,52953,-2574,-14261],["NCCOCCCCNCCCCC",1,51360,-4675,-10650,52465,-5405,-10025,53626,-5633,-10995,53460,-6300,-12019,52002,-6770,-9488,50940,-6699,-8445,49595,-6752,-8646,51127,-6504,-7038,48927,-6597,-7450,49847,-6442,-6449,52250,-6372,-6219,49661,-6253,-5078,52064,-6183,-4858,50780,-6125,-4302],["NCCOCO",1,54797,-5085,-10677,55939,-5295,-11535,56239,-6804,-11505,55905,-7501,-10545,57144,-4451,-11067,57635,-4836,-9797],["NCCOC",1,56845,-7315,-12571,57156,-8736,-12664,58021,-9269,-11518,57951,-10456,-11190,57821,-9020,-13995],["NCCOCCCOO",1,58839,-8403,-10922,59701,-8813,-9819,58887,-8828,-8545,59002,-9751,-7736,60899,-7872,-9663,60786,-6594,-10463,60726,-6839,-11972,59727,-6415,-12615,61678,-7455,-12511],["NCCOCCCOO",1,58057,-7812,-8359,57215,-7780,-7175,56545,-9135,-7009,56500,-9678,-5910,56147,-6698,-7295,56639,-5326,-6902,55581,-4256,-7063,55835,-3117,-6605,54508,-4554,-7645],["NCCOCCCCN",1,56031,-9688,-8103,55381,-10989,-8031,56421,-12018,-7634,56211,-12781,-6696,54740,-11348,-9372,53701,-10328,-9821,52897,-10791,-11028,51856,-9742,-11420,50941,-10196,-12509],["NCCOCCCON",1,57549,-12016,-8338,58655,-12933,-8059,58989,-12892,-6561,58902,-13907,-5856,59871,-12505,-8883,61158,-13263,-8622,62378,-12391,-8878,63026,-11918,-7937,62683,-12150,-10156],["NCCOCCCC",1,59364,-11704,-6093,59702,-11468,-4697,58692,-12089,-3735,59070,-12706,-2740,59749,-9967,-4419,60986,-9143,-4718,62115,-9641,-3848,61340,-9253,-6192],["NCCOCCCC",1,57411,-11902,-4040,56317,-12396,-3213,56087,-13898,-3235,56047,-14530,-2182,54991,-11686,-3585,55050,-10227,-3128,53795,-12391,-2949,53940,-9360,-3684],["NCCOCOC",1,55920,-14473,-4420,55680,-15918,-4524,56850,-16794,-4042,56647,-17896,-3530,55337,-16306,-5958,56401,-15896,-6824,54039,-15641,-6378],["NCCO",1,58073,-16313,-4207,59197,-17092,-3736,59124,-17207,-2225,59028,-18305,-1683],["NCCOCCCC",1,59161,-16062,-1547,59103,-16012,-92,57897,-16803,410,57957,-17470,1443,58999,-14555,395,59331,-14343,1883,60825,-14525,2081,58935,-12976,2348],["NCCOCCCCNCCCCC",1,56804,-16725,-331,55597,-17429,45,55885,-18919,260,55493,-19499,1280,54526,-17254,-1040,53231,-17906,-660,52542,-18845,-1365,52492,-17683,540,51418,-19225,-681,51363,-18525,496,52674,-16850,1654,50416,-18562,1525,51733,-16887,2674,50618,-17738,2601],["NCCO",1,56572,-19521,-710,56916,-20933,-648,57652,-21345,608,57498,-22473,1064],["NCCOCCCCN",1,58447,-20437,1164,59199,-20719,2378,58364,-20564,3655,58521,-21330,4609,60410,-19789,2488,61661,-20242,1769,61696,-19744,351,63089,-19866,-202,64038,-19143,676],["NCCOCCC",1,57477,-19577,3668,56668,-19283,4846,55947,-20410,5551,55171,-21156,4957,55603,-18221,4543,54929,-17773,5832,56231,-17062,3827],["NCCOCCON",1,56198,-20495,6847,55538,-21468,7696,54315,-20706,8235,54387,-20032,9258,56467,-21848,8841,55881,-22910,9731,54673,-22967,9932,56735,-23751,10285],["NCCOCCC",1,53194,-20793,7538,52015,-20060,7974,51658,-20320,9440,51122,-19451,10108,50765,-20368,7075,51143,-20276,5600,50179,-21724,7422],["NCCOC",1,51973,-21504,9941,51661,-21861,11324,52358,-20998,12380,51710,-20415,13256,52000,-23311,11553],["NCCOCCOO",1,53681,-20948,12308,54471,-20158,13236,54274,-18665,13025,54006,-17928,13967,55952,-20495,13074,56301,-21852,13639,55370,-22673,13797,57500,-22103,13918],["NCCOCS",1,54406,-18220,11785,54256,-16807,11485,52871,-16300,11840,52736,-15278,12505,54559,-16544,10006,56293,-16857,9539],["NCCO",1,51845,-17025,11412,50480,-16619,11704,50192,-16456,13181,49490,-15539,13584],["NCCOC",1,50756,-17343,13992,50544,-17310,15443,51287,-16149,16044,50731,-15386,16828,51019,-18614,16073],["NCCOCCCOO",1,52553,-16044,15670,53431,-14978,16103,52767,-13610,15836,52791,-12707,16680,54726,-15056,15312,55770,-14112,15787,56438,-14639,17017,57362,-15462,16864,56028,-14258,18138],["NCCOC",1,52172,-13460,14655,51529,-12208,14283,50285,-11858,15098,50254,-10820,15762,51192,-12222,12805],["NCCOCCCC",1,49256,-12704,15058,48032,-12410,15801,48344,-12176,17279,47695,-11365,17943,47034,-13546,15672,45618,-13070,15971,45051,-12435,14704,44750,-14227,16425],["NCCOC",1,49345,-12885,17785,49733,-12721,19168,50173,-11276,19356,49575,-10513,20122,50878,-13670,19499],["NCCOCCCNCNN",1,51225,-10904,18634,51773,-9565,18725,50713,-8469,18569,50773,-7438,19251,52890,-9389,17692,54180,-10113,18067,55231,-9999,16986,56447,-10721,17330,57362,-10278,18180,57199,-9111,18775,58437,-11001,18435],["NCCOCCCC",1,49740,-8675,17688,48714,-7655,17519,47994,-7477,18838,47864,-6352,19333,47686,-8037,16450,46549,-7022,16260,47008,-5887,15353,45342,-7705,15659],["NCCOCCCC",1,47530,-8586,19414,46812,-8515,20674,47667,-7895,21759,47181,-7098,22543,46336,-9897,21110,45463,-10669,20116,45229,-12039,20638,44145,-10000,19896],["NCCOCCCC",1,48948,-8216,21789,49815,-7678,22836,50193,-6189,22744,50200,-5466,23740,51097,-8544,22946,50688,-9963,23351,52078,-7943,23960,51717,-11011,23091],["NCCOCCC",1,50502,-5731,21545,50900,-4349,21346,49722,-3371,21339,49796,-2295,21932,51697,-4231,20031,52050,-2777,19745,52942,-5107,20132],["NCCOCCCCCCCO",1,48644,-3753,20664,47459,-2924,20565,46322,-3633,21275,45413,-4167,20651,47114,-2704,19105,48292,-2252,18291,49009,-1116,18642,48710,-2978,17172,50120,-709,17900,49821,-2578,16415,50514,-1445,16790,51595,-1043,16063],["NCCOCCC",1,46360,-3621,22616,45404,-4232,23534,43934,-4162,23154,43218,-5158,23264,45687,-3506,24841,47152,-3235,24742,47289,-2744,23355],["NCCOCCCCNCCCCC",1,43476,-3001,22702,42062,-2853,22373,41530,-3875,21390,40354,-4192,21411,41762,-1434,21880,42420,-1053,20608,41947,-1253,19333,43676,-405,20471,42840,-767,18420,43909,-236,19088,44632,58,21385,45048,373,18601,45771,668,20899,45969,820,19521],["NCCOCOC",1,42398,-4407,20540,41979,-5409,19558,41438,-6671,20230,40692,-7447,19609,43142,-5843,18654,44235,-6296,19465,43582,-4706,17778],["NCCOCCCON",1,41833,-6884,21486,41375,-8055,22225,39849,-8123,22259,39261,-9193,22269,41918,-8022,23645,43384,-8351,23728,43884,-8258,25148,43122,-8461,26098,45164,-7963,25308],["NCCOCCCNCNN",1,39215,-6966,22260,37776,-6907,22293,37071,-7790,21264,36020,-8360,21552,37330,-5468,22093,36055,-5142,22812,35708,-3710,22589,34889,-3550,21399,33561,-3486,21428,32927,-3574,22597,32872,-3307,20299],["NCCOCCCCCCC",1,37631,-7895,20063,36999,-8690,19014,37228,-10186,19173,36680,-10985,18408,37508,-8273,17634,37216,-6852,17273,38094,-5833,17639,36074,-6533,16536,37843,-4514,17271,35809,-5222,16163,36698,-4208,16530],["NCCOCCCCCCC",1,38038,-10565,20156,38343,-11972,20381,37994,-12422,21792,38714,-13207,22413,39826,-12236,20098,40226,-11958,18676,41155,-10965,18383,39639,-12661,17626,41489,-10675,17069,39970,-12375,16304,40894,-11382,16028],["NCCOCO",1,36878,-11920,22298,36426,-12278,23630,36180,-13785,23717,36311,-14389,24784,35141,-11519,23930,34237,-11638,22841],["NCCOCO",1,35846,-14388,22580,35562,-15816,22511,36792,-16706,22589,36691,-17904,22370,34833,-16134,21210,35727,-16040,20110],["NCCOCCCCCCC",1,37957,-16147,22887,39159,-16977,22928,39623,-17274,24335,40746,-17764,24554,40307,-16331,22132,40086,-16317,20635,41155,-16112,19766,38802,-16469,20093,40953,-16054,18370,38586,-16412,18702,39669,-16204,17837],["NCCO",1,38766,-16972,25304,39146,-17256,26674,40265,-16389,27217,40239,-15161,27068],["NCCOCCON",1,41262,-17015,27832,42324,-16230,28434,43238,-15500,27484,43748,-16065,26522,43191,-17063,29381,44120,-16189,30229,43718,-15650,31263,45357,-16027,29775],["NCCOCCCC",1,43439,-14229,27812,44289,-13301,27094,44775,-12413,28235,45076,-11235,28064,43446,-12503,26101,42749,-13364,25051,41850,-12487,24206,43794,-14068,24182],["NCCOCO",1,44837,-13014,29415,45222,-12301,30621,46626,-11732,30616,46879,-10722,31270,45053,-13205,31845,45343,-12495,33036],["NCCOCO",1,47544,-12370,29901,48914,-11871,29882,49624,-12141,28561,49207,-13002,27779,49717,-12491,31033,49955,-13869,30803],["NCCOCCC",1,50711,-11404,28293,51439,-11617,27044,51670,-13101,26878,51094,-13750,26003,52753,-10881,27273,52367,-9792,28212,51442,-10484,29176],["NCCOCOC",1,52507,-13631,27764,52868,-15042,27752,51636,-15973,27795,51681,-17105,27299,53862,-15341,28913,54493,-16607,28684,53151,-15332,30264],["NCCOC",1,50535,-15490,28358,49329,-16286,28406,48698,-16296,27019,47819,-17118,26727,48364,-15699,29399],["NCCOCCCC",1,49149,-15370,26169,48635,-15242,24798,49412,-16059,23761,48812,-16659,22853,48612,-13762,24338,47592,-12985,25169,48258,-13671,22852,47440,-11548,24752],["NCCOCCCC",1,50737,-16066,23879,51552,-16832,22946,51062,-18276,22924,50951,-18893,21858,53026,-16820,23360,53825,-15513,23301,53440,-14734,22060,53567,-14689,24543],["NCCO",1,50750,-18794,24112,50290,-20162,24239,48891,-20469,23747,48651,-21536,23173],["NCCOCCON",1,47956,-19554,23970,46578,-19788,23545,46518,-20347,22118,46859,-19665,21161,45770,-18497,23656,44312,-18703,23342,43476,-17845,23637,43991,-19844,22734],["NCCOCCC",1,46086,-21610,21978,45935,-22387,20745,44831,-21886,19824,44764,-22276,18659,45635,-23782,21266,44778,-23481,22453,45600,-22395,23127],["NCCOCCSC",1,43945,-21056,20354,42881,-20496,19541,43495,-19334,18764,43171,-19081,17590,41758,-20005,20438,40740,-21066,20721,39458,-21086,19458,40438,-21571,17996],["NCCOCCC",1,44396,-18638,19452,45119,-17515,18894,45966,-18099,17773,45879,-17674,16619,46038,-16881,19973,46961,-15843,19345,45186,-16236,21058],["NCCOCCCNCNN",1,46769,-19097,18135,47656,-19790,17209,46901,-20369,16010,47360,-20269,14866,48406,-20895,17955,49276,-20370,19096,50059,-21496,19749,50838,-22238,18759,51893,-21746,18118,52302,-20507,18374,52522,-22478,17202],["NCCOC",1,45742,-20961,16269,44929,-21531,15204,44471,-20442,14220,44739,-20525,13012,43726,-22239,15806],["NCCOCCNCCN",1,43781,-19427,14748,43279,-18306,13946,44450,-17593,13239,44326,-17119,12097,42537,-17328,14862,41892,-16188,14137,40755,-16341,13373,42251,-14885,14025,40442,-15184,12819,41335,-14284,13198],["NCCO",1,45585,-17524,13936,46770,-16900,13383,47092,-17478,12024,47222,-16741,11048],["NCCOCCCCN",1,47205,-18804,11957,47508,-19475,10700,46352,-19351,9703,46561,-19305,8489,47832,-20956,10935,46621,-21827,11221,46844,-23267,10757,46863,-23368,9229,47136,-24754,8761],["NCCOCCCCN",1,45128,-19298,10207,43991,-19172,9311,44101,-17819,8594,43965,-17742,7361,42673,-19269,10090,41514,-19823,9262,40142,-19535,9903,39926,-20246,11243,39644,-21709,11086],["NCCOCCC",1,44369,-16763,9366,44497,-15421,8800,45605,-15373,7768,45432,-14778,6697,44810,-14347,9884,45526,-13148,9249,43522,-13872,10540],["NCCOCCCC",1,46735,-16006,8085,47886,-16001,7186,47701,-16778,5879,48172,-16349,4823,49120,-16493,7936,50461,-16288,7221,50550,-14935,6584,51576,-16460,8239],["NCCOCOC",1,47010,-17911,5938,46773,-18700,4730,45812,-17985,3772,45713,-18352,2594,46210,-20097,5077,45198,-19964,6085,47314,-21008,5590],["NCCOCO",1,45100,-16973,4272,44187,-16223,3420,45057,-15480,2400,44691,-15325,1229,43370,-15225,4248,44176,-14159,4709],["NCCOCCCCCCC",1,46223,-15028,2855,47135,-14329,1969,47513,-15278,851,47950,-14859,-215,48378,-13859,2728,48151,-12609,3530,47414,-12649,4702,48652,-11382,3089,47178,-11488,5421,48419,-10214,3805,47682,-10268,4971],["NCCO",1,47339,-16566,1113,47633,-17569,112,46759,-17341,-1110,47205,-17551,-2238],["NCCOCCOO",1,45514,-16910,-893,44600,-16643,-2007,44956,-15305,-2645,44618,-15049,-3801,43151,-16596,-1532,42794,-17768,-659,43134,-18911,-1037,42173,-17543,405],["NCCOC",1,45625,-14446,-1885,46034,-13165,-2422,47138,-13459,-3438,47016,-13092,-4603,46552,-12263,-1314],["NCCOCCC",1,48201,-14131,-2991,49323,-14504,-3855,48828,-15306,-5066,49458,-15312,-6124,50342,-15355,-3088,51500,-15724,-3986,50820,-14601,-1872],["NCCOCCCCN",1,47685,-15965,-4883,47003,-16780,-5897,46828,-16065,-7247,47134,-16622,-8302,45619,-17187,-5358,45084,-18540,-5787,45731,-19657,-4979,47134,-20017,-5486,48153,-18924,-5479],["NCCOCCON",1,46311,-14838,-7191,46060,-14003,-8365,46147,-12549,-7917,45130,-11885,-7724,44665,-14294,-8925,43618,-14461,-7824,43395,-13553,-7016,42976,-15628,-7783],["NCCOCCCC",1,47374,-12068,-7745,47618,-10703,-7304,46838,-9629,-8078,46928,-8451,-7739,49120,-10413,-7368,50005,-11356,-6563,51460,-11086,-6885,49733,-11167,-5076],["NCCOCCOO",1,46086,-10028,-9108,45287,-9086,-9912,43806,-9388,-9748,43048,-9310,-10711,45632,-9212,-11400,47052,-8817,-11700,47397,-7647,-11420,47820,-9667,-12209],["NCCOCCON",1,43378,-9703,-8532,41987,-10075,-8332,41613,-10062,-6861,40585,-10609,-6465,41805,-11485,-8879,40519,-11657,-9609,40178,-10842,-10470,39790,-12730,-9290],["NCCOCCCC",1,42462,-9442,-6055,42259,-9371,-4614,40901,-8819,-4193,40236,-9385,-3321,43367,-8532,-3973,44725,-9071,-4425,43241,-8572,-2453,45889,-8226,-4028],["NCCOCCCCN",1,40493,-7713,-4806,39210,-7104,-4481,38067,-8112,-4485,37384,-8290,-3474,38906,-5974,-5467,37425,-5598,-5567,36698,-6419,-6652,35165,-6392,-6509,34648,-7175,-5336],["NCCOCCON",1,37876,-8773,-5626,36798,-9754,-5804,36920,-10977,-4912,35914,-11559,-4515,36737,-10214,-7264,36934,-9069,-8247,38031,-8516,-8360,35870,-8703,-8957],["NCCOCOC",1,38152,-11358,-4600,38397,-12522,-3763,38258,-12246,-2260,38291,-13167,-1447,39803,-13100,-4026,40792,-12195,-3525,40032,-13293,-5517],["NCCOCCCCCCC",1,38107,-10985,-1880,37963,-10658,-462,36692,-9890,-141,36506,-9457,1000,39143,-9832,37,40372,-10625,280,41189,-11004,-774,40728,-10978,1575,42360,-11727,-547,41892,-11700,1820,42715,-12076,752],["NCCOC",1,35833,-9706,-1141,34584,-8984,-937,33828,-9578,256,33394,-8850,1155,33735,-9052,-2199],["NCCOCCCON",1,33683,-10903,259,32995,-11619,1342,33751,-11444,2658,33155,-11465,3746,32875,-13123,1021,33765,-13620,-129,35161,-12984,-145,35886,-13003,859,35538,-12417,-1295],["NCCOCCCC",1,35068,-11292,2551,35904,-11100,3723,35719,-9675,4239,35744,-9433,5452,37381,-11336,3382,38026,-12627,3892,37535,-12922,5313,37679,-13771,2965],["NCCOCO",1,35531,-8736,3315,35349,-7347,3703,33984,-7208,4343,33823,-6497,5335,35453,-6412,2487,34272,-6439,1704],["NCCOCCCOO",1,33009,-7919,3784,31632,-7879,4277,31464,-8139,5777,30766,-7386,6461,30759,-8857,3487,29271,-8610,3660,28495,-8747,2356,27393,-8159,2259,28979,-9443,1435],["NCCOCCCC",1,32090,-9189,6300,31956,-9460,7725,32798,-8490,8556,32337,-7975,9574,32314,-10920,8039,33693,-11491,7727,34696,-10986,8757,33639,-13016,7773],["NCCOCCNCCN",1,34019,-8214,8118,34869,-7296,8865,34271,-5880,8903,34512,-5121,9846,36287,-7239,8257,37152,-8407,8617,37362,-9473,7767,37847,-8685,9745,38148,-10358,8357,38457,-9905,9559],["NCCOCS",1,33476,-5541,7892,32886,-4207,7781,31453,-4081,8316,31179,-3316,9256,32939,-3766,6305,32334,-2110,5919],["NCCOCCOO",1,30549,-4837,7703,29144,-4816,8067,28866,-5606,9335,27953,-5278,10094,28319,-5388,6923,28735,-4831,5578,28196,-5298,4550,29603,-3927,5545],["NCCOCCCCN",1,29647,-6652,9570,29435,-7464,10756,30237,-6997,11971,29682,-6327,12844,29722,-8935,10442,29572,-9896,11634,28203,-9814,12328,28286,-9036,13641,29241,-9648,14619],["NCCOCCCC",1,31523,-7335,12039,32346,-6931,13184,32543,-5419,13336,32695,-4919,14461,33727,-7586,13114,33826,-9112,13111,32793,-9659,14069,33614,-9662,11710],["NCCOCCNCCN",1,32551,-4707,12204,32747,-3254,12174,34145,-2868,12650,34320,-1926,13430,31701,-2536,13039,30334,-2499,12430,29414,-3514,12594,29745,-1583,11627,28317,-3222,11918,28493,-2056,11322],["NCCOCCC",1,35142,-3616,12192,36515,-3335,12562,36868,-2022,11896,36496,-1781,10745,37471,-4423,12039,38909,-4024,12322,37147,-5759,12689],["NCCOCCOO",1,37561,-1150,12613,37940,104,11995,39119,-213,11084,40079,-873,11502,38361,1131,13043,38388,2536,12488,37340,3222,12589,39446,2937,11934],["NCCOCCC",1,39050,222,9818,40138,-30,8871,41541,195,9461,42494,-480,9077,39809,931,7734,38309,835,7677,37913,885,9149],["NCCOCCCOO",1,41660,1136,10396,42942,1444,11036,43643,204,11604,44869,157,11658,42741,2471,12157,43450,3799,11949,44963,3671,11904,45492,3156,10901,45630,4086,12873],["NCCOCCON",1,42878,-798,12033,43491,-2009,12569,44052,-2930,11484,44982,-3690,11753,42493,-2780,13416,41877,-1929,14474,40794,-1392,14285,42572,-1776,15596],["NCCOCCCCCCC",1,43484,-2878,10272,43977,-3704,9166,45407,-3254,8922,46314,-4062,8766,43176,-3479,7884,41706,-3769,8010,41230,-4732,8904,40793,-3114,7182,39863,-5038,8968,39432,-3414,7239,38967,-4378,8134],["NCCOCCCNCNN",1,45587,-1941,8895,46897,-1360,8710,47794,-1921,9814,48877,-2452,9538,46784,170,8802,48092,955,8791,48875,748,10075,50066,1586,10176,50051,2871,10515,48894,3470,10786,51195,3547,10595],["NCCOCCCC",1,47323,-1823,11061,48080,-2287,12216,48608,-3712,12082,49803,-3959,12254,47228,-2163,13472,46939,-729,13912,46093,-716,15181,48262,-37,14152],["NCCOCCCC",1,47716,-4646,11768,48091,-6041,11622,49102,-6238,10516,50095,-6961,10686,46862,-6888,11331,47187,-8359,11058,47978,-8919,12209,45908,-9142,10861],["NCCO",1,48828,-5601,9377,49715,-5691,8231,51138,-5321,8611,52105,-5966,8167],["NCCOCCOO",1,51275,-4284,9435,52591,-3853,9872,53267,-4924,10711,54428,-5247,10499,52498,-2552,10665,52392,-1325,9776,52252,-222,10343,52457,-1456,8526],["NCCOCCCC",1,52551,-5489,11667,53147,-6529,12504,53604,-7694,11624,54733,-8178,11743,52130,-6987,13587,52044,-5888,14640,52541,-8336,14208,50930,-6057,15589],["NCCOCCCC",1,52722,-8124,10734,53022,-9199,9804,54398,-8988,9142,55217,-9905,9054,51910,-9253,8761,51954,-10371,7737,52766,-9907,6552,52555,-11617,8346],["NCCOCCCC",1,54656,-7769,8685,55938,-7461,8062,57083,-7710,9018,58061,-8328,8642,56043,-5991,7625,54915,-5639,6650,57419,-5753,7023,54931,-6429,5355],["NCCOCCCC",1,56973,-7207,10242,58024,-7389,11230,58286,-8876,11479,59445,-9302,11586,57659,-6721,12574,57508,-5217,12397,58748,-6963,13595,57152,-4510,13684],["NCCOCCC",1,57215,-9665,11565,57359,-11097,11811,58168,-11752,10694,59111,-12491,10955,55974,-11797,11948,56125,-13301,11888,55342,-11435,13269],["NCCOCCCC",1,57806,-11491,9446,58556,-12053,8337,60030,-11648,8445,60920,-12476,8286,57966,-11572,7011,56584,-12173,6745,55993,-11588,5491,56704,-13679,6612],["NCCOC",1,60293,-10381,8728,61670,-9908,8865,62498,-10667,9909,63721,-10769,9787,61673,-8437,9204],["NCCOC",1,61841,-11182,10945,62550,-11911,11982,62777,-13377,11609,63693,-14018,12125,61799,-11817,13282],["NCCOCCNCCN",1,61956,-13902,10705,62083,-15285,10283,62959,-15517,9050,63530,-16594,8881,60696,-15883,10071,59970,-16163,11352,58677,-16639,11391,60362,-16033,12642,58303,-16787,12649,59308,-16427,13428],["NCCOCCCCCCC",1,63084,-14521,8186,63923,-14695,7014,65170,-13826,7096,65913,-13719,6142,63137,-14373,5751,61951,-15257,5543,60840,-15155,6361,61956,-16220,4547,59746,-16006,6188,60867,-17071,4369,59764,-16960,5193],["NCCOC",1,65389,-13210,8250,66546,-12364,8476,67000,-11603,7245,66221,-10864,6655,67676,-13178,9002],["NCCOCCCCN",1,68256,-11787,6852,68808,-11071,5700,68214,-11396,4320,68518,-10724,3341,70336,-11221,5678,70958,-10986,7053,72440,-10666,7006,72673,-9244,6536,74079,-8805,6753],["NCCOCCCOO",1,67361,-12405,4233,66737,-12735,2962,65516,-11834,2753,64882,-11835,1696,66327,-14206,2943,65308,-14557,1877,65452,-15977,1375,65618,-16890,2211,65390,-16181,141],["NCCOCCCCCCC",1,65187,-11054,3771,64060,-10141,3686,64638,-8788,3332,64760,-7905,4173,63327,-10068,5022,61959,-9533,4906,61017,-10183,4110,61604,-8366,5556,59726,-9671,3961,60318,-7843,5416,59373,-8498,4615],["NCCOCOC",1,65004,-8655,2065,65616,-7452,1515,64653,-6282,1436,63436,-6469,1385,66133,-7733,110,65026,-8011,-757,67045,-8935,122],["NCCOCCC",1,65188,-5053,1430,64378,-3839,1352,63355,-3931,235,62194,-3584,423,65415,-2770,1108,66537,-3251,1949,66605,-4718,1636],["NCCOCCOO",1,63782,-4407,-929,62866,-4550,-2053,61764,-5503,-1665,60594,-5272,-1980,63578,-5099,-3280,64699,-4226,-3707,65679,-4109,-2940,64595,-3644,-4797],["NCCOCS",1,62149,-6582,-991,61186,-7578,-536,60202,-6936,476,58978,-7101,370,61921,-8768,95,60845,-10197,369],["NCCOCCCON",1,60732,-6196,1446,59860,-5544,2396,58832,-4683,1658,57630,-4784,1906,60647,-4663,3356,59715,-3824,4210,60431,-3003,5255,61659,-3077,5387,59662,-2208,6014],["NCCOC",1,59300,-3837,750,58393,-2979,6,57292,-3760,-699,56143,-3338,-696,59170,-2165,-999],["NCCOC",1,57639,-4897,-1293,56671,-5711,-2017,55561,-6197,-1121,54397,-6197,-1512,57365,-6898,-2675],["NCCOCCCCNCCCCC",1,55913,-6630,85,54907,-7114,1026,54122,-5953,1596,52924,-6055,1807,55565,-7948,2121,55980,-9275,1577,57096,-9546,838,55194,-10473,1566,57045,-10830,355,55890,-11422,785,53960,-10834,2134,55397,-12705,557,53469,-12113,1903,54185,-13031,1121],["NCCOCCCON",1,54795,-4836,1825,54114,-3654,2321,52952,-3387,1385,51815,-3260,1800,55058,-2475,2288,55910,-2374,3501,55104,-1937,4699,55660,-1688,5769,53785,-1838,4530],["NCCOCCCCN",1,53267,-3313,103,52277,-3084,-925,51163,-4128,-833,49993,-3783,-747,52956,-3141,-2294,52069,-2813,-3472,52867,-2851,-4761,52021,-2468,-5967,52843,-2460,-7211],["NCCOCCCC",1,51520,-5405,-853,50519,-6464,-766,49599,-6214,431,48390,-6067,281,51211,-7827,-624,50383,-9119,-531,49584,-9367,-1804,51326,-10262,-295],["NCCOCCC",1,50195,-6156,1615,49479,-5928,2865,48486,-4775,2776,47363,-4883,3263,50496,-5673,4003,50009,-4594,4926,50738,-6950,4763],["NCCOCCCNCNN",1,48893,-3671,2158,48013,-2510,2013,46913,-2761,992,45753,-2475,1262,48805,-1267,1596,49609,-588,2709,50677,342,2098,50122,1233,1070,50705,1503,-100,51879,956,-419,50104,2314,-964],["NCCOCCC",1,47265,-3291,-177,46254,-3549,-1194,45224,-4544,-666,44101,-4589,-1156,46868,-4108,-2477,46997,-5606,-2375,46006,-3746,-3654],["NCCOCCC",1,45605,-5340,331,44667,-6305,891,43728,-5546,1807,42513,-5636,1667,45356,-7425,1720,44330,-8494,2087,46482,-8051,931],["NCCOC",1,44295,-4781,2732,43483,-4012,3667,42512,-3067,2944,41403,-2818,3425,44383,-3227,4604],["NCCOCCNCCN",1,42935,-2547,1791,42106,-1637,996,40928,-2419,425,39868,-1854,153,42915,-1029,-158,42200,66,-891,42179,1373,-445,41475,48,-2038,41474,2112,-1287,41036,1332,-2263],["NCCOC",1,41130,-3721,239,40095,-4591,-297,39119,-4932,813,37921,-5078,565,40713,-5856,-859],["NCCOCCCC",1,39640,-5063,2036,38808,-5355,3206,38021,-4113,3588,36820,-4191,3817,39651,-5789,4407,40157,-7225,4447,40683,-7508,5832,39045,-8191,4128],["NCCOC",1,38711,-2976,3684,38050,-1716,4013,36947,-1563,2974,35857,-2098,3163,39029,-553,3920],["NCCOCCCNCNN",1,37250,-855,1884,36329,-624,762,34840,-797,1085,34042,109,825,36745,-1521,-418,35723,-2547,-881,34782,-1965,-1926,33892,-2981,-2493,34300,-4029,-3210,35589,-4205,-3456,33421,-4908,-3680],["NCCOCCCCN",1,34478,-1957,1641,33104,-2286,2039,32420,-1202,2905,31213,-1289,3185,33091,-3619,2801,32038,-4655,2337,30604,-4118,2301,30316,-3381,992,28954,-2779,958],["NCCOCCCCCCCO",1,33187,-199,3337,32647,903,4149,32402,2108,3232,31851,3132,3656,33640,1309,5253,34195,154,6053,33913,5,7402,35008,-782,5456,34437,-1052,8128,35530,-1833,6169,35247,-1968,7503,35784,-3022,8203],["NCCOCCNCCNO",1,32837,1961,1979,32708,2987,949,32528,2346,-429,31399,2454,-967,33951,3893,941,33759,5190,1668,34816,5959,2110,32634,5855,2025,34349,7040,2710,33029,7001,2671,33504,1748,-951]],"E":[["NCCOCCC",1,37748,61749,53709,38554,61912,54961,39615,60819,55038,40766,61080,55401,37663,61805,56242,36410,62674,56100,37278,60348,56499],["NCCOCCCC",1,39192,59599,54696,40019,58388,54700,40283,57805,56088,40949,58417,56933,41349,58630,53979,41229,58841,52466,42610,58728,51834,40281,57804,51861],["NCCOCO",1,39752,56607,56308,39908,55918,57577,41343,55452,57769,42230,55757,56972,38981,54710,57630,39384,53749,56679],["NCCOC",1,41570,54707,58840,42903,54198,59118,43194,53107,58106,44259,53097,57472,42964,53637,60524],["NCCOC",1,42231,52195,57963,42328,51074,57031,42549,51557,55592,43440,51082,54886,41062,50251,57106],["NCCOCCOO",1,41716,52494,55164,41823,53052,53844,43253,53561,53637,43863,53315,52597,40816,54190,53711,39387,53694,53593,38457,54453,53963,39182,52560,53108],["NCCOCCCCN",1,43782,54267,54634,45127,54809,54544,46126,53677,54393,47035,53744,53565,45484,55606,55802,44733,56909,56025,45496,57778,57038,44655,58921,57608,43612,58393,58522],["NCCOCOC",1,45960,52643,55213,46856,51490,55194,46869,50785,53842,47932,50461,53302,46463,50488,56274,46601,51114,57555,47346,49250,56209],["NCCOCCON",1,45685,50542,53296,45598,49888,52007,46239,50751,50934,47016,50260,50135,44147,49608,51646,43505,48613,52576,42423,48094,52298,44161,48348,53695],["NCCOCCC",1,45908,52037,50912,46482,52947,49925,48008,52852,49990,48672,52639,48980,46037,54418,50185,46767,55363,49251,44524,54549,49996],["NCCOCCCCN",1,48561,53000,51186,50000,52913,51357,50514,51586,50825,51517,51536,50125,50365,53055,52832,50530,54490,53309,50659,54528,54829,51070,55896,55315,52363,56312,54689],["NCCO",1,49815,50510,51153,50235,49199,50695,50438,49085,49193,51544,48836,48727],["NCCOCCC",1,49367,49270,48430,49420,49161,46978,50389,50166,46348,50859,49992,45216,47999,49325,46366,47427,50674,46731,48056,49142,44858],["NCCOCCCCCCC",1,50696,51224,47074,51622,52186,46528,53034,51687,46764,53964,52057,46045,51407,53565,47155,50583,54485,46303,51181,55241,45306,49189,54525,46436,50411,56019,44444,48404,55301,45577,49020,56047,44577],["NCCOCO",1,53193,50827,47761,54510,50287,48061,54910,49364,46923,56075,49302,46557,54500,49510,49390,53862,48245,49273],["NCCOCCCCN",1,53932,48650,46365,54193,47718,45265,54469,48416,43949,55210,47892,43117,53025,46754,45040,52957,45572,45974,52149,45875,47221,51675,44597,47868,50796,44944,49004],["NCCOCCCC",1,53879,49588,43740,54103,50255,42473,55231,51246,42541,55749,51647,41498,52853,50986,41950,52532,52172,42856,51688,50011,41829,51497,53096,42268],["NCCOCO",1,55610,51656,43750,56721,52603,43886,57878,52034,43066,58074,50810,43005,57153,52768,45353,57872,51635,45825],["NCCO",1,58641,52913,42434,59727,52439,41605,59208,52115,40210,59761,51285,39498],["NCCOCCNCCN",1,58127,52772,39816,57554,52553,38500,56823,53797,38024,56179,53786,36967,56599,51366,38533,57291,50047,38625,58074,49550,37605,57345,49133,39624,58582,48385,37973,58155,48110,39194],["NCCOC",1,56932,54867,38811,56287,56124,38475,56439,56342,36975,55461,56292,36230,56932,57271,39258],["NCCOCCCOO",1,57678,56548,36541,57988,56769,35139,57150,55882,34217,56381,56374,33392,59484,56508,34924,59960,56405,33475,60165,57747,32820,60715,58646,33492,59795,57894,31632],["NCCOCCCOO",1,57279,54571,34387,56576,53609,33542,55049,53621,33613,54372,53712,32584,57094,52199,33836,56480,51126,32947,56957,49721,33291,56356,48746,32774,57932,49598,34072],["NCCOCCCCCCCO",1,54506,53519,34821,53057,53505,34996,52382,54833,34616,51388,54855,33878,52735,53113,36442,53220,51724,36779,53143,51228,38077,53753,50898,35785,53581,49942,38372,54196,49627,36069,54108,49152,37355,54552,47877,37609],["NCCO",1,52934,55936,35114,52379,57242,34812,52219,57408,33318,51183,57863,32835],["NCCOC",1,53253,57031,32578,53223,57138,31128,52114,56273,30544,51485,56639,29556,54549,56719,30558],["NCCOCCCOO",1,51869,55128,31170,50841,54208,30699,49422,54677,31004,48523,54571,30162,51046,52821,31316,50724,51698,30347,50373,50410,31027,51179,49922,31853,49279,49894,30722],["NCCOCOC",1,49204,55197,32204,47854,55622,32524,47480,56803,31628,46339,56916,31179,47710,56034,34001,47868,57445,34109,48766,55365,34858],["NCCOCCCC",1,48449,57675,31358,48195,58840,30521,47812,58437,29124,46843,58953,28565,49416,59746,30447,49673,60651,31647,50894,61525,31401,48457,61523,31872],["NCCOCCCOO",1,48574,57507,28564,48325,57038,27211,46989,56308,27075,46355,56349,26020,49465,56137,26761,49524,55956,25267,50618,55009,24862,51761,55202,25354,50325,54085,24060],["NCCOCCCNCNN",1,46569,55635,28141,45295,54936,28128,44162,55965,28232,43078,55792,27667,45234,53949,29294,46163,52769,29113,46021,51717,30194,46691,50484,29779,46162,49578,28957,44943,49751,28459,46853,48501,28619],["NCCOCCSC",1,44427,57046,28959,43442,58107,29124,43171,58789,27796,42009,58965,27426,43917,59160,30133,42902,60296,30323,43260,61401,31706,44283,62588,30931],["NCCOCCCCCCC",1,44240,59175,27090,44088,59841,25802,43461,58909,24777,42734,59350,23886,45432,60335,25268,46090,61359,26134,45365,62429,26638,47442,61267,26434,45981,63409,27438,48068,62231,27230,47333,63310,27734],["NCCOCOC",1,43725,57618,24921,43214,56633,23982,41752,56236,24173,41052,55939,23194,44065,55355,24032,45423,55668,23693,43508,54303,23071],["NCCOC",1,41297,56213,25426,39916,55837,25732,38999,57050,25993,37776,56962,25849,39905,54898,26922],["NCCOCCCCCCCO",1,39595,58172,26384,38850,59393,26652,39544,60494,25876,40034,61468,26456,38874,59725,28147,38230,58671,29010,39000,57823,29792,36858,58484,28991,38414,56801,30536,36253,57472,29726,37035,56628,30503,36446,55626,31259],["NCCOCCC",1,39579,60357,24541,40207,61293,23598,39960,62786,23837,40851,63619,23643,39676,60820,22244,38349,60201,22598,38692,59419,23826],["NCCOCCCON",1,38754,63129,24254,38446,64519,24488,39356,65126,25557,39471,66342,25671,36976,64669,24887,36584,64032,26226,36228,62552,26127,35768,61966,27098,36441,61948,24959],["NCCOCOC",1,40021,64295,26341,40875,64847,27380,42110,65472,26752,42847,66202,27411,41299,63764,28410,41997,62713,27740,40085,63171,29101],["NCCOCCCCN",1,42330,65177,25473,43488,65697,24731,43479,67224,24757,44513,67881,24903,43440,65202,23281,43817,63741,23077,43219,63236,21784,43786,61892,21405,45255,62010,21192],["NCCOCOC",1,42279,67761,24596,42010,69189,24626,42852,69986,25624,43096,71182,25425,40539,69408,24958,39768,69308,23755,40321,70743,25642],["NCCOCCCCCCCO",1,43293,69341,26696,44087,70032,27695,45579,70018,27413,46335,70685,28102,43820,69434,29074,42445,69745,29664,42273,70799,30573,41330,68971,29335,41036,71066,31138,40092,69232,29892,39950,70276,30792,38718,70518,31357],["NCCOCCCCCCC",1,46017,69261,26412,47445,69217,26093,47746,69502,24622,48343,68668,23939,48043,67855,26465,47765,67437,27875,46557,66831,28204,48703,67662,28883,46285,66451,29520,48446,67290,30199,47235,66683,30519],["NCCOCCC",1,47352,70684,24115,47630,70975,22708,49127,70981,22482,49613,70578,21428,47031,72365,22513,45990,72462,23610,46712,71839,24762],["NCCOCCNCCN",1,49850,71416,23502,51293,71497,23414,52028,70209,23706,53228,70237,23976,51795,72567,24360,51470,72287,25790,50196,71975,26215,52251,72285,26896,50207,71797,27524,51441,71980,27962],["NCCOCCCCCCC",1,51331,69081,23654,51994,67819,23943,52182,66898,22759,51351,66848,21844,51251,67047,25040,51776,67291,26419,51716,66287,27375,52308,68529,26773,52174,66511,28668,52769,68765,28067,52702,67757,29019],["NCCOCCOO",1,53298,66175,22813,53706,65175,21829,52903,63954,22281,53299,63260,23220,55221,64932,21983,55796,63993,20934,55743,62759,21111,56316,64498,19921],["NCCOCCCC",1,51772,63699,21631,50922,62580,22033,51193,61203,21411,50529,60223,21758,49448,62973,21848,48722,63464,23119,49640,64345,23963,47451,64214,22739],["NCCOCCCON",1,52167,61122,20507,52518,59848,19880,52955,58874,20977,53777,59217,21841,53657,60030,18850,54470,61328,18996,53700,62570,18532,53658,63600,19220,53093,62474,17354],["NCCOCCNCCN",1,52392,57669,20942,52708,56633,21919,54171,56611,22357,55079,56613,21528,52329,55262,21359,53069,54122,21995,53289,54041,23354,53631,53011,21459,53953,52930,23628,54173,52288,22495],["NCCO",1,54386,56590,23667,55736,56549,24204,56557,57821,24069,57785,57778,24121],["NCCOCO",1,55891,58959,23907,56591,60236,23775,57349,60603,25055,56981,60180,26154,55596,61354,23447,54956,61838,24616],["NCCOC",1,58396,61406,24910,59194,61825,26055,58347,62685,26974,58455,62608,28197,60422,62609,25587],["NCCOCCCON",1,57510,63520,26375,56638,64384,27152,55723,63552,28051,55704,63731,29275,55808,65259,26221,56509,66527,25811,55609,67447,25005,55340,67198,23828,55126,68512,25642],["NCCOCCCC",1,54978,62635,27441,54077,61772,28185,54804,61053,29317,54287,60954,30430,53423,60756,27250,52340,61459,26431,52840,59613,28050,51733,60611,25353],["NCCOCCCCN",1,56009,60565,29038,56789,59873,30059,57129,60821,31200,56906,60525,32378,58096,59317,29477,57905,58267,28402,59230,57642,27969,58990,56579,26885,60236,55909,26396],["NCCOC",1,57670,61970,30836,58068,62958,31812,56886,63368,32681,56983,63411,33916,58648,64154,31097],["NCCOCCNCCN",1,55765,63659,32031,54567,64060,32748,54016,62882,33558,53630,63040,34723,53509,64568,31771,52459,65399,32430,52767,66508,33186,51116,65258,32497,51659,67013,33695,50642,66273,33293],["NCCO",1,53987,61704,32936,53502,60526,33628,54197,60445,34973,53562,60423,36026],["NCCOCCCCN",1,55522,60429,34927,56334,60360,36131,55932,61437,37162,55852,61167,38361,57812,60514,35740,58806,60322,36882,60243,60475,36385,61244,60462,37530,62634,60767,37063],["NCCOCCCCN",1,55669,62651,36693,55307,63756,37582,53979,63530,38276,53826,63803,39470,55238,65059,36791,56548,65451,36176,57432,66177,37176,57399,67668,36900,57653,67929,35447],["NCCOCCC",1,53017,63052,37502,51692,62759,38013,51718,61801,39210,51302,62150,40319,50836,62140,36915,49532,61631,37496,50590,63176,35829],["NCCOCCC",1,52205,60589,38983,52262,59599,40047,53196,60046,41183,52973,59731,42360,52679,58215,39467,53487,58415,38212,53472,57417,40496],["NCCOC",1,54232,60797,40833,55169,61293,41833,54383,62096,42856,54658,62029,44052,56224,62180,41171],["NCCOC",1,53398,62844,42361,52535,63683,43184,51540,62873,44016,51281,63208,45177,51786,64646,42299],["NCCOCCCC",1,50974,61827,43410,50020,60965,44095,50768,60321,45244,50220,60147,46341,49493,59887,43146,48610,60349,41984,48495,59267,40928,47250,60695,42520],["NCCOCCC",1,52028,59975,44978,52887,59361,45982,53080,60364,47101,52856,60059,48279,54262,58994,45400,55210,58573,46532,54104,57869,44374],["NCCOCCCOO",1,53482,61570,46716,53690,62641,47675,52462,62768,48585,52600,62957,49792,53944,63965,46944,54565,65021,47838,55881,64556,48428,56244,65043,49523,56552,63705,47795],["NCCOC",1,51268,62650,48006,50035,62753,48770,49912,61618,49773,49371,61800,50860,48844,62744,47838],["NCCOCCC",1,50412,60441,49413,50330,59305,50324,51197,59552,51555,50810,59215,52674,50768,57981,49639,50631,56812,50617,49912,57723,48403],["NCCOCCON",1,52363,60151,51359,53239,60429,52488,52558,61377,53463,52772,61305,54670,54555,61027,52002,55278,60112,51024,55270,58886,51182,55915,60703,50012],["NCCOCCNCCN",1,51719,62256,52930,50999,63214,53756,49513,62909,53644,48674,63821,53583,51291,64634,53270,52752,64936,53156,53616,64163,52408,53506,65920,53700,54837,64658,52496,54799,65724,53273],["NCCOCCCC",1,49195,61618,53615,47813,61170,53491,46915,61704,54607,45736,61368,54669,47727,59627,53487,46417,59189,52840,47800,59082,54918,46312,57704,52655],["NCCOCCOO",1,47469,62530,55487,46690,63084,56584,46302,64524,56284,45402,65079,56922,47487,63019,57888,48084,61637,58142,49215,61377,57661,47415,60809,58811],["NCCOCCOO",1,46980,65116,55299,46723,66494,54895,46885,66642,53382,47703,67436,52907,47688,67438,55616,47252,68892,55536,48006,69761,56030,46156,69164,54988],["NCCOCCCC",1,46095,65870,52639,46120,65885,51176,45988,67301,50626,46685,67676,49678,44989,65005,50613,45152,63586,51146,45028,64980,49099,44124,62638,50619],["NCCOC",1,45093,68078,51228,44877,69460,50819,46201,70220,50898,46707,70708,49880,43842,70121,51725],["NCCO",1,46762,70307,52105,48018,71010,52288,49050,70517,51298,49691,71306,50601],["NCCOC",1,49182,69196,51224,50136,68551,50332,49974,68949,48878,50962,69027,48150,50022,67038,50457],["NCCOCCCC",1,48742,69212,48451,48521,69561,47055,47910,70927,46814,47431,71206,45707,47657,68485,46390,48216,67063,46528,47149,66143,47093,48705,66568,45180],["NCCOCO",1,47938,71782,47832,47374,73128,47701,47862,73852,46444,47075,74482,45741,47720,73964,48932,49075,73759,49302],["NCCOCCCCN",1,49157,73754,46162,49738,74410,44996,49171,73856,43681,49037,74579,42693,51263,74239,45030,52058,75375,44402,51780,75512,42902,51340,76939,42538,50077,77365,43246],["NCCOCCCC",1,48831,72574,43671,48299,71966,42463,46809,72198,42260,46316,72114,41133,48592,70470,42452,50059,70074,42279,50183,68585,42531,50548,70424,40883],["NCCOCO",1,46083,72479,43337,44650,72737,43203,44484,74134,42604,43495,74425,41943,43928,72615,44563,44508,73438,45560],["NCCOCCOO",1,45465,74996,42838,45427,76338,42274,45519,76138,40784,44683,76586,40016,46647,77158,42696,46406,77994,43937,47252,78876,44195,45397,77776,44652],["NCCOCCCC",1,46570,75441,40402,46851,75159,39021,45682,74514,38256,45291,74989,37183,48085,74258,38954,48980,74314,37721,49860,73091,37771,48184,74329,36429],["NCCOCCNCCN",1,45124,73436,38801,44049,72728,38106,42684,73379,38210,41835,73165,37346,43963,71260,38577,45133,70413,38162,46357,70461,38801,45275,69522,37147,47199,69638,38196,46570,69055,37188],["NCCOC",1,42477,74182,39251,41194,74854,39461,41175,76278,38918,40504,76549,37927,40833,74859,40954],["NCCOCCCON",1,41911,77182,39560,41962,78590,39149,42549,78841,37763,42005,79622,36987,42774,79405,40159,42266,79313,41586,41059,80197,41834,40422,80118,42894,40739,81056,40859],["NCCOCCCCN",1,43659,78178,37460,44353,78361,36192,43791,77616,34966,43212,78236,34075,45820,78005,36392,46713,78273,35200,47192,79713,35144,48250,79883,34037,49481,79057,34290],["NCCOCCCC",1,43966,76297,34922,43502,75458,33806,41984,75242,33718,41469,74886,32645,44153,74081,33908,45675,74016,34055,46096,72602,34458,46334,74434,32736],["NCCOCCCNCNN",1,41296,75455,34850,39848,75244,35007,39518,73846,34485,38713,73698,33556,38993,76258,34225,39484,77690,34145,39625,78386,35488,38382,78555,36241,38124,79607,37017,39009,80590,37128,37004,79655,37721],["NCCOCCC",1,40142,72820,35068,39889,71452,34628,38526,70988,35077,38187,71088,36269,40905,70450,35183,40537,69023,34698,42307,70837,34748],["NCCOCCOO",1,37752,70480,34118,36414,69984,34396,36559,68804,35338,37257,67824,35034,35731,69532,33111,34263,69220,33313,33925,68581,34332,33447,69600,32445],["NCCOCCC",1,35914,68882,36506,35961,67821,37514,35651,66432,36944,36041,65418,37523,34936,68281,38549,33998,69081,37769,34907,69884,36860],["NCCOCCC",1,34968,66383,35802,34640,65105,35186,35859,64308,34684,35840,63086,34708,33690,65286,34013,34468,65711,32783,32960,63994,33749],["NCCOCCON",1,36907,64999,34230,38112,64334,33724,38936,63648,34788,39721,62756,34471,39029,65313,32992,38434,65813,31694,38034,66967,31585,38370,64946,30705],["NCCOCCCCCCC",1,38783,64070,36041,39536,63442,37118,39081,61995,37229,39862,61112,37582,39358,64208,38435,40194,65459,38515,41489,65413,39011,39725,66666,37992,42314,66543,38978,40547,67802,37955,41844,67739,38448],["NCCOCCCCN",1,37825,61743,36891,37331,60383,36915,38115,59562,35887,38674,58519,36224,35844,60339,36577,34912,60625,37742,33540,61054,37208,32603,61559,38302,31349,62133,37703],["NCCOCCCCCCC",1,38167,60030,34640,38886,59314,33589,40301,58939,33986,40734,57814,33740,38975,60151,32334,37674,60708,31886,37622,61947,31264,36502,60003,32069,36412,62475,30831,35292,60519,31640,35246,61755,31020],["NCCOCCCC",1,41036,59868,34590,42417,59571,34978,42540,58519,36084,43394,57637,36014,43135,60850,35397,44659,60742,35449,45266,62080,35072,45103,60299,36827],["NCCO",1,41688,58610,37103,41724,57635,38186,41405,56248,37661,42001,55252,38080],["NCCOCCNCCN",1,40459,56195,36727,40027,54950,36104,41173,54251,35404,41433,53076,35603,38965,55249,35074,38418,54034,34406,37915,52965,35114,38253,53733,33098,37464,52055,34270,37656,52497,33042],["NCCOCS",1,41844,54990,34547,42953,54430,33825,44038,53985,34800,44616,52908,34626,43468,55451,32818,42253,55707,31529],["NCCOCCCCCCC",1,44304,54789,35826,45310,54403,36806,45019,53001,37389,45912,52150,37488,45346,55411,37932,46463,55195,38896,46201,54826,40210,47786,55388,38497,47255,54653,41134,48843,55219,39399,48580,54852,40723],["NCCOCCCC",1,43771,52763,37776,43384,51472,38316,43594,50384,37275,43983,49260,37604,41923,51515,38758,41710,52521,39894,40251,52918,39967,42211,51922,41211],["NCCOCCC",1,43344,50712,36012,43547,49732,34950,45025,49335,34870,45361,48157,34717,43084,50284,33589,43767,49539,32447,41572,50112,33475],["NCCOCCC",1,45902,50328,34996,47340,50099,34937,47794,49213,36085,48513,48223,35864,48135,51448,34932,49628,51208,35184,47950,52142,33586],["NCCOCCC",1,47382,49546,37306,47751,48719,38465,47220,47270,38280,47932,46300,38538,47206,49355,39791,47383,48417,40961,47947,50635,40085],["NCCOC",1,45986,47136,37799,45394,45820,37583,46233,44958,36643,46427,43760,36878,43988,45960,37028],["NCCOCCCC",1,46728,45564,35572,47539,44830,34617,48899,44385,35168,49341,43274,34884,47758,45657,33341,46427,45797,32591,48818,45009,32493,46521,46361,31228],["NCCOCCNCCN",1,49558,45225,35964,50871,44857,36491,50935,44235,37891,51864,43493,38203,51804,46060,36445,51961,46647,35076,52947,47559,34765,51242,46470,33940,52830,47917,33499,51803,47270,32976],["NCCOCCNCCN",1,49973,44527,38748,50016,43955,40076,48640,43520,40500,48145,43948,41543,50561,44968,41075,51986,45368,40824,52393,45993,39665,53084,45293,41615,53677,46292,39755,54119,45879,40929],["NCCOCCC",1,48011,42644,39700,46670,42089,39910,46453,41470,41291,45322,41344,41761,46547,41068,38784,47960,40658,38545,48678,41956,38586],["NCCOCO",1,47539,41087,41940,47447,40507,43265,47464,41627,44295,46950,41478,45400,48633,39581,43507,49835,40232,43136],["NCCOC",1,48075,42745,43928,48162,43884,44825,46852,44649,44864,46595,45374,45815,49289,44813,44379],["NCCOCCCC",1,46026,44475,43834,44764,45181,43742,43549,44357,44144,42602,44194,43362,44556,45715,42325,43400,46718,42199,43690,47953,43051,43196,47103,40748],["NCCOCOC",1,43559,43850,45371,42431,43075,45846,41247,44045,45939,41450,45265,45999,42744,42446,47219,42910,43471,48204,44023,41658,47142],["NCCOC",1,40024,43512,45940,38822,44343,45999,38802,45330,47155,38246,46418,47044,37590,43468,46057],["NCCOCCCOO",1,39415,44954,48267,39431,45816,49437,40251,47052,49139,39819,48181,49372,40005,45058,50634,39256,45310,51930,39662,44350,53032,40858,44331,53397,38783,43616,53536],["NCCOCCC",1,41442,46842,48612,42292,47969,48262,41550,48819,47221,41472,50044,47349,43645,47478,47697,44485,48651,47248,44385,46680,48761],["NCCOCCNCCN",1,40987,48161,46211,40226,48845,45167,39284,49913,45758,39169,51020,45251,39413,47819,44368,38765,48374,43135,38212,47570,42164,38607,49645,42701,37746,48320,41183,37973,49584,41485],["NCCOC",1,38604,49583,46839,37717,50547,47422,38518,51655,48121,38176,52833,48022,36792,49853,48386],["NCCOCO",1,39587,51297,48820,40377,52318,49511,40998,53274,48497,41087,54474,48741,41499,51679,50338,41001,50768,51290],["NCCOCCCC",1,41435,52730,47364,42059,53541,46338,41053,54480,45725,41374,55632,45415,42650,52671,45236,44169,52464,45201,44563,51876,43828,44874,53796,45457],["NCCOCCOO",1,39833,53988,45546,38783,54796,44954,38425,56002,45811,38207,57100,45290,37562,53938,44705,36505,54659,43930,35526,55092,44575,36658,54793,42686],["NCCOCCCCN",1,38377,55812,47123,38063,56917,48023,39234,57908,48021,39047,59118,48180,37822,56408,49461,36815,55278,49586,36338,55103,51025,35673,53739,51196,34886,53302,49989],["NCCOCCCCCCC",1,40441,57382,47844,41637,58207,47837,41599,59170,46658,41818,60371,46810,42872,57314,47741,44165,58068,47684,44593,58825,48775,44941,58050,46529,45769,59559,48722,46121,58781,46460,46537,59540,47564],["NCCOCCCC",1,41312,58623,45484,41237,59401,44260,40089,60419,44249,40272,61539,43774,41119,58455,43063,42296,57490,42925,42053,56514,41795,43570,58295,42689],["NCCOCS",1,38907,60058,44755,37818,61036,44757,38268,62171,45690,38029,63336,45407,36472,60404,45213,34989,60664,44075],["NCCOC",1,38965,61830,46771,39451,62831,47729,40449,63751,47063,40371,64963,47171,40104,62154,48923],["NCCOCCC",1,41401,63154,46375,42421,63908,45665,41763,64805,44616,41928,66023,44639,43427,62939,44997,44259,63653,43961,44327,62351,46064],["NCCO",1,41005,64200,43708,40338,64968,42674,39486,66065,43269,39360,67136,42674],["NCCOCOC",1,38888,65813,44433,38072,66845,45060,38967,68051,45306,38735,69098,44747,37463,66403,46396,36358,65526,46151,36968,67617,47163],["NCCOCCC",1,40002,67876,46119,40954,68934,46436,41524,69651,45200,41665,70883,45197,42131,68353,47287,43266,69345,47378,41651,68000,48688],["NCCOCCCC",1,41848,68891,44155,42424,69471,42937,41502,70354,42106,41945,70996,41159,43025,68378,42041,44426,67886,42432,45429,69014,42340,44403,67373,43856],["NCCOCOC",1,40222,70365,42446,39257,71222,41768,38564,71939,42911,38049,73040,42769,38182,70422,40983,37466,69568,41874,38810,69594,39893],["NCCOC",1,38605,71276,44062,37975,71717,45310,37986,73187,45617,37217,73610,46474,38560,70947,46530],["NCCOCCCCN",1,38845,73972,44971,38849,75403,45265,37373,75795,45444,37036,76673,46253,39483,76197,44109,39911,77632,44470,40920,77647,45634,42192,76845,45304,43108,76653,46471],["NCCOCCCCCCCO",1,36509,75086,44706,35052,75281,44724,34377,74633,45967,33167,74389,45961,34413,74697,43433,35336,74530,42218,35457,73290,41580,36059,75610,41688,36276,73124,40444,36881,75454,40543,36982,74206,39931,37783,74034,38815],["NCCOCCCNCNNO",1,35163,74348,47011,34669,73735,48255,35452,74199,49471,36225,75185,49368,34759,72202,48225,33417,71472,48224,32797,71434,46812,33602,70660,45863,34719,71091,45278,35195,72304,45515,35381,70291,44459,35267,73532,50517]],"F":[["NCCOCCC",1,25530,53335,16682,26992,53642,16668,27692,52989,15465,27134,52134,14765,27671,53162,17992,29125,53617,18043,26916,53719,19188],["NCCOCCNCCN",1,28922,53411,15226,29708,52888,14127,30898,52099,14705,31644,52609,15543,30169,54078,13271,31252,53745,12292,32543,54223,12413,31240,52979,11174,33276,53768,11411,32508,53009,10646],["NCCOCCCCNCCCCC",1,31067,50850,14281,32191,50054,14781,33260,49832,13716,32987,49214,12690,31723,48676,15289,30755,48728,16428,29399,48748,16342,31075,48865,17816,28848,48899,17589,29855,48975,18514,32274,48914,18535,29797,49131,19905,32218,49072,19914,30986,49179,20584],["NCCOCO",1,34474,50320,13954,35537,50107,12984,35769,48591,12926,35487,47878,13885,36818,50861,13377,37405,50352,14558],["NCCOC",1,36256,48097,11792,36481,46665,11610,37421,46045,12643,37323,44857,12934,37001,46409,10212],["NCCOCCCOO",1,38338,46841,13183,39264,46341,14191,38540,46312,15526,38655,45343,16280,40501,47227,14289,40355,48554,13562,40153,48380,12064,39123,48869,11537,41026,47752,11421],["NCCOCCCOO",1,37788,47368,15826,37045,47382,17076,36355,46037,17248,36428,45424,18316,36014,48506,17088,36606,49817,17518,35609,50929,17491,35952,52037,17969,34486,50686,16987],["NCCOCCCCN",1,35704,45564,16191,35021,44281,16266,36050,43177,16532,35894,42367,17441,34250,44020,14970,33212,45087,14683,32280,44709,13536,31245,45818,13282,30222,45467,12246],["NCCOCCCON",1,37109,43160,15736,38186,42180,15877,38651,42151,17336,38588,41115,17999,39342,42585,14959,40612,41778,15087,41844,42622,14774,42592,43022,15679,42052,42914,13489],["NCCOCCCC",1,39110,43306,17821,39582,43469,19193,38632,42843,20208,39067,42158,21134,39717,44953,19530,40973,45737,19158,42142,45170,19912,41214,45675,17666],["NCCOCCCC",1,37339,43094,20026,36300,42612,20929,36015,41122,20863,36065,40436,21881,34968,43402,20701,35134,44832,21205,33802,42722,21395,34039,45746,20775],["NCCOCOC",1,35713,40615,19679,35399,39197,19537,36552,38247,19880,36329,37134,20363,34914,38894,18123,35906,39324,17181,33606,39623,17854],["NCCO",1,37781,38675,19627,38909,37829,19957,38971,37654,21456,38893,36533,21951],["NCCOCCCC",1,39095,38768,22176,39169,38758,23640,37979,38000,24210,38101,37270,25199,39183,40189,24197,39672,40313,25649,41150,40051,25693,39385,41702,26210],["NCCOCCCCNCCCCC",1,36829,38162,23569,35632,37479,24025,35881,35977,24154,35571,35371,25178,34476,37724,23058,33227,37084,23531,32448,36197,22851,32609,37272,24808,31379,35819,23625,31452,36466,24832,32921,38044,25937,30601,36412,25944,32082,37990,27034,30933,37182,27031],["NCCO",1,36452,35392,23105,36751,33965,23086,37599,33457,24245,37487,32293,24638],["NCCOCCCCN",1,38452,34319,24790,39295,33948,25918,38587,34095,27271,38820,33312,28188,40542,34819,25968,41702,34351,25138,41645,34909,23735,42995,34746,23079,44036,35399,23920],["NCCOCCC",1,37721,35097,27390,37014,35382,28641,36287,34267,29366,35407,33610,28821,35980,36494,28472,35444,36894,29831,36593,37662,27758],["NCCOCCON",1,36656,34101,30626,36042,33120,31494,34913,33896,32168,35121,34514,33214,37056,32667,32536,36508,31618,33450,35326,31622,33750,37367,30720,33918],["NCCOCCC",1,33726,33879,31572,32611,34637,32128,32357,34344,33613,31902,35205,34357,31291,34406,31315,31547,34560,29834,30715,33050,31614],["NCCOC",1,32674,33131,34040,32479,32719,35420,33300,33515,36423,32752,34115,37342,32803,31246,35558],["NCCOCCOO",1,34615,33494,36265,35507,34224,37160,35370,35731,37018,35233,36446,38007,36956,33837,36892,37271,32427,37347,36313,31648,37559,38474,32098,37481],["NCCOCS",1,35417,36215,35786,35297,37647,35555,33956,38197,36074,33920,39181,36826,35478,37953,34059,37163,37649,33446],["NCCO",1,32863,37548,35686,31552,37986,36118,31416,38095,37621,30803,39036,38130],["NCCOC",1,31991,37137,38339,31917,37123,39792,32774,38228,40365,32341,38987,41214,32376,35771,40325],["NCCOCCCOO",1,34002,38296,39893,34948,39302,40310,34298,40685,40179,34383,41528,41077,36157,39228,39390,37297,40098,39811,38045,39488,40956,38922,38636,40682,37743,39841,42121],["NCCOC",1,33645,40914,39045,33012,42193,38777,31855,42572,39712,31914,43586,40407,32556,42229,37332],["NCCOCCCC",1,30798,41774,39733,29667,42102,40587,30112,42258,42036,29569,43068,42782,28606,41027,40504,27247,41555,40941,26622,42287,39772,26355,40424,41375],["NCCOC",1,31104,41478,42434,31622,41571,43786,32165,42987,43995,31689,43732,44856,32729,40551,43987],["NCCOCCCNCNN",1,33157,43358,43187,33773,44675,43283,32760,45818,43258,32933,46817,43969,34807,44859,42170,36087,44057,42392,37040,44163,41219,38253,43387,41443,39246,43763,42239,39174,44904,42883,40311,43001,42397],["NCCOCCCC",1,31704,45688,42455,30706,46748,42411,30114,46907,43792,30082,48027,44330,29572,46443,41433,28457,47509,41395,28861,48694,40534,27206,46894,40838],["NCCOCCCC",1,29654,45791,44371,29048,45831,45696,30027,46353,46732,29647,47136,47600,28539,44451,46109,27532,43755,45177,27256,42381,45687,26256,44513,45077],["NCCOCCCC",1,31291,45962,46641,32268,46422,47621,32698,47889,47555,32796,48563,48582,33494,45523,47577,33045,44109,47949,34591,46046,48523,33995,42998,47541],["NCCOCCC",1,32948,48386,46353,33376,49768,46177,32249,50795,46315,32435,51837,46937,34052,49931,44820,34445,51382,44597,35248,49029,44768],["NCCOCCCCCCCO",1,31091,50490,45734,29939,51379,45779,28818,50696,46553,27812,50249,45990,29497,51690,44365,30638,52104,43469,31436,53188,43795,30918,51411,42294,32484,53580,42980,31960,51796,41471,32738,52884,41822,33767,53283,41006],["NCCOCCC",1,28978,50634,47875,28081,50033,48850,26592,50178,48625,25857,49213,48785,28522,50680,50142,29977,50897,49919,30010,51436,48550],["NCCOCCCCNCCCCC",1,26133,51373,48269,24701,51603,48069,24056,50656,47076,22869,50406,47166,24429,53061,47664,24987,53479,46338,24392,53357,45105,26261,54068,46108,25222,53838,44128,26379,54281,44714,27320,54440,46947,27512,54850,44142,28449,55008,46380,28534,55208,44990],["NCCOCOC",1,24834,50121,46134,24298,49168,45150,23759,47889,45792,22941,47187,45206,25355,48747,44141,26486,48215,44840,25755,49922,43283],["NCCOCCCON",1,24236,47589,46995,23795,46414,47720,22282,46408,47894,21659,45355,47932,24459,46378,49074,25892,45981,49030,26516,46011,50396,25847,45763,51404,27809,46302,50446],["NCCOCCCNCNN",1,21694,47589,47981,20260,47720,48148,19432,46931,47141,18383,46404,47485,19865,49191,48068,18659,49534,48900,18365,50985,48771,17458,51243,47665,16142,51360,47806,15597,51235,49014,15376,51626,46748],["NCCOCCCCCCC",1,19884,46853,45896,19134,46123,44873,19309,44614,44949,18676,43883,44193,19544,46572,43471,19293,48022,43193,20245,48981,43518,18107,48424,42578,20025,50320,43232,17874,49749,42286,18836,50705,42613],["NCCOCCCCCCC",1,20170,44155,45848,20428,42733,45992,20177,42234,47409,20907,41388,47930,21870,42427,45577,22161,42752,44145,23104,43718,43814,21462,42118,43123,23346,44052,42483,21696,42445,41789,22638,43413,41470],["NCCOCO",1,19138,42761,48033,18798,42366,49385,18479,40869,49426,18648,40212,50454,17597,43186,49854,16574,43162,48873],["NCCOCO",1,18036,40336,48295,17678,38931,48202,18866,37984,48129,18686,36800,47869,16827,38701,46968,17633,38772,45804],["NCCOCCCCCCC",1,20077,38482,48342,21236,37610,48262,21788,37245,49623,22876,36691,49741,22338,38240,47400,21987,38347,45942,22981,38578,44997,20662,38244,45511,22669,38708,43627,20331,38372,44156,21345,38606,43204],["NCCO",1,21053,37558,50671,21546,37185,51974,22731,37988,52462,22747,39203,52359],["NCCOCCON",1,23739,37308,52989,24880,38017,53530,25745,38735,52530,26155,38187,51501,25786,37097,54348,26826,37878,55140,26530,38410,56211,28040,37972,54605],["NCCOCCCC",1,26031,39975,52886,26872,40873,52117,27487,41703,53230,27824,42871,53064,26012,41743,51206,25176,40962,50193,24240,41906,49452,26114,40224,49233],["NCCOCO",1,27612,41060,54385,28143,41696,55583,29578,42188,55480,29936,43160,56128,28027,40747,56782,28436,41391,57982],["NCCOCO",1,30405,41523,54685,31790,41950,54559,32374,41713,53165,31864,40909,52387,32644,41238,55606,32806,39874,55281],["NCCOCCC",1,33467,42414,52836,34069,42234,51520,34220,40761,51274,33554,40174,50438,35421,42908,51663,35162,43971,52657,34320,43262,53682],["NCCOCOC",1,35099,40165,52055,35394,38746,51937,34136,37865,52038,34097,36749,51498,36463,38344,52994,37016,37073,52647,35858,38312,54406],["NCCOC",1,33104,38375,52709,31865,37624,52841,31110,37695,51520,30190,36929,51279,31025,38207,53956],["NCCOCCCC",1,31510,38630,50663,30869,38829,49355,31524,38031,48226,30833,37496,47366,30875,40336,48954,29976,41125,49896,30423,40510,47511,29886,42580,49559],["NCCOCCCC",1,32853,37972,48219,33552,37235,47181,32997,35828,47148,32754,35277,46076,35067,37170,47456,35950,38423,47397,35508,39288,46237,35863,39186,48698],["NCCO",1,32783,35266,48334,32283,33909,48448,30832,33666,48093,30484,32627,47545],["NCCOCCON",1,29970,34614,48407,28557,34443,48111,28355,33945,46673,28670,34639,45711,27819,35763,48351,26328,35634,48179,25577,36505,48588,25890,34551,47564],["NCCOCCC",1,27824,32725,46526,27528,32010,45286,26396,32592,44473,26220,32247,43314,27181,30620,45776,26447,30917,47034,27377,31929,47682],["NCCOCCSC",1,25595,33438,45098,24479,34094,44421,25068,35266,43651,24631,35599,42542,23472,34596,45453,22440,33573,45838,21058,33644,44716,21890,33199,43086],["NCCOCCC",1,26068,35883,44273,26794,36993,43697,27527,36416,42495,27389,36897,41374,27819,37549,44715,28729,38577,44056,27092,38178,45876],["NCCOCCCNCNN",1,28289,35357,42749,29065,34674,41720,28186,34193,40564,28530,34337,39396,29832,33500,42346,30827,33929,43447,31626,32751,43988,32286,32043,42901,33297,32534,42190,33778,33744,42464,33805,31828,41180],["NCCOC",1,27039,33633,40895,26115,33162,39872,25635,34312,38985,25792,34269,37775,24919,32481,40536],["NCCOCCNCCN",1,25042,35332,39605,24520,36500,38905,25644,37192,38141,25435,37711,37035,23904,37462,39920,23246,38656,39305,22048,38579,38629,23641,39948,39228,21736,39771,38155,22686,40621,38503],["NCCO",1,26833,37199,38741,27983,37808,38100,28180,37251,36697,28294,38005,35736],["NCCOCCCCN",1,28203,35926,36572,28385,35307,35275,27163,35527,34390,27281,35622,33168,28658,33807,35412,27429,32986,35731,27544,31561,35198,27450,31518,33678,27628,30128,33156],["NCCOCCCCN",1,25987,35601,34992,24781,35819,34198,24875,37207,33531,24607,37368,32341,23535,35731,35081,22301,35233,34341,21008,35546,35099,20886,34797,36431,20483,33374,36245],["NCCOCCC",1,25268,38209,34308,25416,39560,33782,26434,39602,32657,26217,40248,31647,25881,40562,34888,26608,41754,34258,24680,41062,35681],["NCCOCCCC",1,27553,38912,32834,28621,38926,31836,28292,38204,30531,28699,38637,29458,29899,38357,32449,31185,38501,31642,31288,39891,31075,32375,38213,32547],["NCCOCOC",1,27553,37108,30612,27192,36383,29410,26190,37184,28574,25986,36892,27391,26610,34989,29742,25696,35098,30829,27712,34028,30137],["NCCOCO",1,25565,38195,29176,24611,39025,28433,25429,39787,27400,24967,40038,26283,23895,40029,29337,24770,41079,29687],["NCCOCCCCCCC",1,26645,40170,27776,27508,40857,26832,27747,39933,25644,28090,40383,24561,28833,41238,27485,28737,42448,28356,28091,42388,29582,29251,43668,27928,27956,43537,30379,29120,44817,28712,28470,44749,29942],["NCCO",1,27564,38635,25864,27725,37679,24792,26748,37996,23670,27085,37807,22497],["NCCOCCOO",1,25546,38474,24009,24545,38822,22991,24904,40168,22373,24471,40504,21261,23139,38912,23589,22802,37729,24440,23067,36593,23997,22269,37938,25550],["NCCOC",1,25684,40951,23107,26107,42237,22588,27084,41932,21464,26864,42330,20322,26787,43050,23675],["NCCOCCC",1,28149,41203,21795,29174,40824,20830,28549,40103,19637,29092,40120,18524,30216,39909,21477,31284,39530,20457,30840,40610,22669],["NCCOCCCCN",1,27396,39489,19897,26601,38748,18912,26335,39526,17600,26511,38990,16496,25264,38366,19565,24651,37053,19132,25306,35877,19821,26603,35479,19153,27649,36535,19158],["NCCOCCON",1,25898,40779,17750,25581,41674,16642,25766,43106,17138,24803,43816,17444,24135,41453,16188,23167,41290,17366,23042,42178,18223,22477,40150,17409],["NCCOCCCC",1,27020,43521,17225,27358,44854,17696,26548,45987,17032,26684,47158,17407,28866,45086,17509,29773,44056,18199,31222,44251,17781,29638,44191,19706],["NCCOCCOO",1,25709,45642,16055,24888,46636,15358,23425,46368,15642,22586,46489,14747,25104,46562,13840,26508,46940,13432,26925,48089,13726,27189,46088,12814],["NCCOCCON",1,23106,46020,16881,21725,45711,17188,21458,45698,18680,20421,45212,19126,21417,44347,16597,20056,44281,15980,19677,45153,15193,19303,43234,16317],["NCCOCCCC",1,22399,46241,19441,22315,46276,20895,21027,46863,21445,20416,46279,22345,23500,47048,21472,24792,46459,20900,23504,46957,22994,26025,47250,21215],["NCCOCCCCN",1,20613,48011,20911,19389,48658,21370,18200,47706,21414,17576,47527,22463,19053,49856,20478,17582,50289,20537,16729,49554,19486,15218,49640,19758,14777,48803,20915],["NCCOCCON",1,17898,47091,20274,16763,46172,20159,16907,44906,20993,15917,44341,21446,16552,45773,18693,16712,46939,17741,17823,47437,17536,15604,47388,17158],["NCCOCOC",1,18144,44464,21187,18404,43254,21945,18405,43468,23455,18466,42502,24209,19754,42631,21545,20810,43470,22008,19860,42492,20029],["NCCOCCCCCCC",1,18343,44719,23900,18335,45004,25338,17135,45805,25808,17072,46197,26975,19591,45761,25763,20804,44905,25874,21507,44527,24739,21252,44481,27120,22650,43739,24836,22394,43690,27234,23098,43318,26088],["NCCOC",1,16198,46062,24902,15002,46823,25244,14319,46196,26461,13978,46892,27419,14044,46865,24053],["NCCOCCCON",1,14126,44883,26421,13502,44162,27528,14374,44255,28785,13869,44233,29912,13285,42684,27157,14063,42195,25922,15482,42776,25818,16277,42684,26754,15795,43375,24668],["NCCOCCCC",1,15686,44347,28579,16629,44455,29682,16561,45859,30261,16699,46046,31469,18067,44165,29220,18702,42823,29613,18313,42480,31040,18226,41730,28684],["NCCOCO",1,16356,46849,29398,16259,48231,29861,14941,48410,30616,14880,49117,31621,16312,49214,28683,15082,49261,27983],["NCCOCCCOO",1,13897,47745,30129,12573,47830,30729,12529,47503,32224,11932,48255,33003,11594,46930,29964,10131,47229,30279,9241,47175,29050,8156,47790,29092,9618,46521,28051],["NCCOCCCC",1,13145,46397,32639,13121,46065,34058,14073,46962,34853,13720,47449,35928,13431,44578,34282,14755,43964,33834,15861,44366,34793,14626,42445,33820],["NCCOCCNCCN",1,15263,47214,34317,16217,48068,35021,15697,49505,35187,16062,50211,36130,17572,48096,34284,18425,46882,34518,18512,45843,33614,19206,46529,35569,19305,44903,34100,19739,45294,35285],["NCCOCS",1,14819,49918,34281,14279,51279,34271,12905,51454,34920,12744,52214,35877,14233,51771,32812,13658,53452,32571],["NCCOCCOO",1,11922,50746,34376,10552,50810,34854,10355,49974,36104,9542,50308,36957,9609,50314,33760,9922,50919,32399,9270,50519,31408,10817,51791,32320],["NCCOCCCCN",1,11096,48885,36220,10948,48035,37391,11880,48409,38553,11436,49046,39503,11129,46564,36993,11047,45559,38152,9752,45669,38967,9998,46378,40299,11014,45669,41157],["NCCOCCCC",1,13157,48030,38485,14093,48342,39565,14351,49835,39760,14598,50290,40876,15437,47644,39342,15475,46121,39279,14492,45541,40296,15126,45666,37873],["NCCOCCNCCN",1,14300,50588,38664,14555,52031,38679,16008,52341,39031,16296,53249,39813,13626,52743,39670,12214,52874,39190,11267,51890,39380,11600,53859,38495,10130,52263,38821,10306,53453,38276],["NCCOCCC",1,16925,51572,38459,18335,51782,38719,18700,53091,38081,18291,53360,36962,19179,50688,38078,20662,51012,38237,18825,49351,38700],["NCCOCCOO",1,19450,53926,38784,19845,55185,38180,20931,54866,37153,21891,54147,37445,20396,56142,39227,20459,57573,38721,19463,58320,38928,21495,57938,38106],["NCCOCCC",1,20781,55368,35926,21771,55118,34879,23222,55251,35341,24102,54563,34822,21397,56142,33825,19901,56092,33886,19620,56094,35384],["NCCOCCCOO",1,23463,56125,36317,24808,56348,36851,25503,55057,37318,26727,54968,37321,24745,57341,38011,25496,58641,37806,26993,58442,37648,27423,57949,36581,27742,58776,38592],["NCCOCCON",1,24735,54053,37717,25341,52804,38171,25767,51909,37018,26675,51106,37177,24386,52045,39088,23903,52895,40234,22823,53471,40186,24716,53000,41265],["NCCOCCCCCCC",1,25105,52034,35865,25461,51246,34674,26886,51664,34320,27745,50842,34029,24559,51568,33481,23096,51340,33723,22658,50348,34592,22147,52084,33022,21286,50095,34761,20782,51842,33176,20347,50846,34047],["NCCOCCCNCNN",1,27123,52963,34343,28433,53491,34072,29402,52845,35077,30438,52279,34696,28385,55024,34224,29723,55762,34138,30600,55464,35343,31828,56248,35376,31896,57514,35764,30796,58146,36154,33067,58140,35775],["NCCOCCCC",1,29051,52918,36358,29885,52374,37422,30328,50939,37186,31520,50642,37232,29154,52480,38763,28962,53903,39295,28241,53886,40629,30297,54536,39446],["NCCOCCCC",1,29367,50056,36942,29657,48649,36693,30561,48481,35471,31544,47731,35501,28354,47871,36477,28572,46403,36126,29391,45759,37222,27262,45704,35957],["NCCO",1,30213,49183,34398,30999,49108,33182,32457,49395,33458,33345,48730,32931],["NCCOCCOO",1,32706,50389,34296,34069,50732,34630,34768,49596,35349,35894,49238,35002,34110,51990,35487,33996,53256,34669,33959,54338,35291,33952,53174,33417],["NCCOCCCC",1,34118,49025,36353,34729,47925,37085,35067,46780,36117,36192,46249,36107,33798,47454,38213,33864,48494,39331,34198,46055,38717,32822,48336,40400],["NCCOCCCC",1,34097,46430,35284,34273,45379,34307,35593,45562,33552,36362,44605,33377,33077,45406,33355,32957,44335,32278,33649,44813,31035,33564,43038,32775],["NCCOCCCC",1,35862,46792,33115,37102,47073,32396,38318,46711,33245,39221,46017,32781,37240,48559,32012,36081,48996,31122,38540,48780,31306,35967,48273,29821],["NCCOCCCC",1,38346,47194,34484,39464,46918,35377,39668,45416,35526,40801,44937,35510,39236,47518,36784,39119,49023,36693,40399,47205,37686,38952,49677,38021],["NCCOCCC",1,38574,44673,35675,38666,43226,35838,39353,42589,34637,40285,41806,34792,37258,42579,36052,37335,41059,35891,36744,42899,37447],["NCCOCCCC",1,38902,42930,33436,39518,42367,32243,41001,42698,32246,41828,41830,31994,38844,42912,30991,37426,42375,30819,36756,43019,29647,37471,40900,30643],["NCCOC",1,41343,43942,32560,42741,44362,32608,43616,43517,33539,44814,43337,33292,42817,45814,33018],["NCCOC",1,43032,42997,34613,43805,42175,35544,43932,40718,35087,44850,40005,35505,43192,42222,36904],["NCCOCCNCCN",1,43021,40280,34222,43048,38910,33740,43798,38693,32435,44279,37590,32180,41619,38375,33627,40990,38078,34957,39681,37664,35090,41494,38142,36215,39407,37489,36371,40489,37772,37074],["NCCOCCCCCCC",1,43912,39725,31605,44626,39571,30352,45910,40372,30363,46580,40487,29345,43744,39996,29186,42512,39162,29043,41477,39267,29963,42403,38228,28018,40347,38450,29869,41277,37404,27914,40247,37518,28844],["NCCOC",1,46261,40916,31525,47485,41707,31666,47864,42532,30425,47083,43357,29937,48644,40811,32051],["NCCOCCCCN",1,49064,42302,29911,49542,43063,28767,48815,42821,27436,49056,43529,26463,51049,42847,28617,51783,42961,29947,53271,43234,29786,53536,44671,29338,54987,45035,29439],["NCCOCCCOO",1,47923,41839,27380,47180,41593,26146,45987,42548,26067,45291,42618,25045,46705,40140,26086,45577,39878,25102,45603,38467,24543,45796,37504,25321,45421,38321,23315],["NCCOCCCCCCC",1,45759,43284,27153,44673,44256,27211,45291,45596,26871,45533,46432,27741,44072,44299,28606,42716,44887,28643,41690,44327,27894,42462,46026,29394,40419,44895,27884,41197,46605,29396,40169,46037,28634],["NCCOCOC",1,45555,45772,25580,46176,46971,25027,45260,48179,25070,44040,48044,25098,46554,46733,23574,45359,46531,22803,47421,45498,23458],["NCCOCCC",1,45844,49384,25074,45090,50629,25107,43967,50628,24079,42833,51016,24372,46156,51653,24810,47311,51100,25553,47286,49658,25164],["NCCOCCOO",1,44274,50191,22870,43250,50145,21833,42137,49219,22278,40955,49510,22076,43827,49627,20520,44957,50469,20030,46004,50501,20716,44792,51103,18968],["NCCOCS",1,42531,48093,22870,41578,47108,23362,40713,47764,24467,39480,47703,24423,42335,45880,23888,41303,44407,24150],["NCCOCCCON",1,41351,48413,25441,40597,49067,26486,39547,49975,25874,38373,49873,26212,41496,49895,27389,40684,50766,28323,41517,51457,29369,42749,51353,29375,40849,52181,30271],["NCCOC",1,39970,50861,24974,39047,51791,24323,37860,51082,23675,36724,51542,23774,39784,52615,23287],["NCCOC",1,38117,49955,23023,37053,49209,22354,35976,48722,23324,34772,48788,23034,37649,48034,21594],["NCCOCCCCNCCCCC",1,36412,48219,24475,35471,47757,25482,34802,48935,26169,33622,48886,26474,36177,46850,26473,36475,45550,25828,37514,45266,24998,35645,44382,25844,37381,43996,24489,36242,43433,24995,34451,44051,26492,35689,42173,24779,33900,42796,26275,34521,41871,25425],["NCCOCCCON",1,35549,50001,26401,34966,51179,26995,33748,51525,26169,32649,51691,26691,35944,52330,26931,36914,52326,28061,36254,52734,29338,36927,52919,30348,34920,52888,29308],["NCCOCCCCN",1,33961,51620,24863,32895,51951,23934,31740,50974,24088,30596,51386,24301,33434,51915,22506,32458,52357,21434,33138,52347,20080,32212,52820,18968,32913,52849,17645],["NCCOCCCC",1,32036,49684,23980,31000,48661,24116,30206,48900,25399,28998,49115,25370,31641,47272,24137,30778,46009,24258,29870,45831,23054,31700,44815,24373],["NCCOCCC",1,30903,48879,26524,30300,49096,27835,29345,50303,27881,28263,50226,28471,31427,49250,28891,31079,50306,29908,31671,47921,29557],["NCCOCCCNCNN",1,29742,51411,27261,28911,52611,27245,27727,52451,26321,26616,52795,26688,29710,53830,26808,30627,54421,27872,31687,55316,27218,31097,56290,26291,31593,56584,25088,32698,55985,24646,30977,57473,24319],["NCCOCCC",1,27949,51937,25118,26836,51753,24186,25814,50768,24760,24652,50762,24364,27299,51220,22813,27365,49732,22844,26341,51652,21741],["NCCOCCC",1,26247,49922,25683,25311,48981,26277,24493,49748,27306,23270,49703,27278,26011,47799,26992,24978,46758,27396,27032,47171,26091],["NCCOC",1,25172,50462,28201,24488,51235,29235,23508,52243,28644,22472,52519,29232,25502,51952,30110],["NCCOCCNCCN",1,23842,52798,27483,22983,53773,26807,21740,53055,26307,20697,53671,26134,23713,54402,25613,22985,55555,24985,23059,56842,25477,22168,55616,23904,22322,57646,24727,21770,56927,23766],["NCCOC",1,21868,51754,26058,20754,50944,25586,19852,50599,26765,18633,50515,26622,21267,49668,24927],["NCCOCCCC",1,20460,50392,27931,19708,50079,29139,19006,51328,29638,17819,51284,29977,20626,49558,30241,21084,48106,30177,21738,47752,31500,19897,47188,29922],["NCCOC",1,19753,52432,29705,19194,53707,30141,18025,53943,29210,16943,53428,29461,20216,54830,30003],["NCCOCCCNCNN",1,18262,54695,28137,17261,55008,27110,15798,54890,27555,15028,55843,27406,17539,54145,25861,16455,53183,25437,15443,53856,24533,14464,52901,24007,14763,51869,23216,16020,51647,22852,13803,51055,22788],["NCCOCCCCN",1,15429,53724,28091,14078,53436,28597,13519,54515,29561,12338,54475,29933,14074,52071,29312,12941,51103,28909,11535,51705,29016,11166,52483,27758,9837,53141,27857],["NCCOCCCCCCCO",1,14365,55464,29968,13958,56548,30869,13698,57796,30027,13236,58823,30533,15067,56855,31889,15640,55641,32589,15453,55436,33950,16382,54712,31885,16001,54333,34580,16928,53614,32497,16742,53422,33841,17309,52318,34437],["NCCOCCNCCNO",1,14021,57688,28739,13842,58767,27769,13504,58207,26385,12343,58406,25950,15114,59621,27681,15047,60883,28481,16171,61581,28868,13988,61574,28968,15808,62644,29563,14489,62663,29638,14399,57577,25760]],"G":[["NCCOCCC",1,34503,71740,52772,35079,72301,54036,34306,73546,54459,34013,73732,55645,36574,72714,53864,37357,71605,53161,36676,74020,53081],["NCCOCCCC",1,34000,74385,53463,33269,75638,53623,34089,76768,54228,34491,76717,55391,31992,75424,54444,30909,74597,53744,29591,74768,54489,30756,75056,52293],["NCCOCO",1,34325,77796,53416,35083,78971,53833,34301,79781,54865,33222,79379,55319,35378,79863,52624,34185,80451,52138],["NCCOC",1,34855,80927,55237,34198,81802,56195,32981,82433,55516,31875,82441,56067,35157,82877,56644],["NCCOC",1,33210,82949,54309,32180,83586,53492,31029,82633,53212,29852,82973,53384,32782,84031,52194],["NCCOCCOO",1,31380,81444,52742,30392,80433,52460,29514,80227,53698,28286,80178,53586,31100,79133,52076,31697,79187,50681,32672,78451,50422,31185,79947,49836],["NCCOCCCCN",1,30151,80123,54869,29430,79916,56123,28489,81078,56393,27329,80898,56789,30393,79792,57313,31283,78551,57354,31816,78350,58782,33001,77381,58857,34225,77980,58235],["NCCOCOC",1,29006,82279,56185,28241,83491,56413,27021,83561,55519,25923,83885,55975,29108,84726,56175,30195,84718,57109,28284,85997,56350],["NCCOCCON",1,27216,83268,54242,26111,83297,53307,25077,82253,53666,23883,82544,53686,26607,83060,51890,27479,84171,51407,27760,84274,50219,27920,85021,52327],["NCCOCCC",1,25532,81038,53947,24618,79968,54313,23783,80422,55500,22553,80358,55468,25384,78673,54679,24418,77628,55238,26114,78134,53440],["NCCOCCCCN",1,24449,80895,56546,23734,81369,57720,22712,82435,57344,21575,82397,57804,24718,81933,58741,25302,80902,59680,26416,81513,60501,26859,80568,61604,25729,80248,62531],["NCCO",1,23124,83382,56504,22242,84455,56077,20917,83987,55504,19866,84271,56067],["NCCOCCC",1,20968,83261,54390,19766,82781,53720,18939,81864,54585,17755,81669,54332,20111,82066,52399,21048,80894,52652,18846,81621,51715],["NCCOCCCCCCC",1,19554,81290,55607,18808,80418,56495,18087,81272,57523,17087,80844,58096,19737,79404,57169,19725,78062,56510,18746,77126,56836,20637,77764,55495,18670,75917,56155,20574,76554,54800,19589,75630,55127],["NCCOCO",1,18589,82484,57743,17961,83390,58690,16633,83846,58106,15664,84049,58843,18844,84619,58967,18857,85545,57885],["NCCOCCCCN",1,16596,84006,56781,15383,84438,56090,14322,83357,55979,13133,83664,55956,15684,84939,54681,16186,86365,54583,17682,86418,54628,18188,87688,54016,19653,87667,53958],["NCCOCCCC",1,14730,82097,55900,13739,81046,55785,13371,80464,57125,12340,79806,57234,14197,79890,54873,15363,79131,55526,14564,80442,53498,15725,77855,54821],["NCCOCO",1,14200,80686,58144,13884,80153,59475,12444,80578,59779,12010,81674,59405,14841,80697,60556,14572,82053,60888],["NCCO",1,11693,79710,60438,10317,80049,60725,9450,79635,59557,8384,80192,59336],["NCCOCCNCCN",1,9910,78647,58800,9151,78160,57659,9466,76705,57367,8994,76146,56376,9440,79015,56434,8823,80375,56493,7460,80572,56445,9383,81605,56603,7206,81868,56521,8355,82516,56618],["NCCOC",1,10259,76096,58241,10630,74701,58080,9398,73924,57631,9355,73391,56527,11166,74141,59396],["NCCOCCCOO",1,8388,73885,58485,7156,73169,58188,6700,73392,56747,6571,72452,55978,6074,73624,59177,4632,73239,58844,4293,71830,59236,4718,71416,60334,3592,71143,58461],["NCCOCCCOO",1,6480,74647,56382,6000,74988,55048,6935,74664,53871,6521,74012,52909,5619,76471,55010,5047,76917,53673,4746,78397,53631,4464,78905,52522,4790,79045,54704],["NCCOCCCCCCCO",1,8180,75131,53942,9165,74891,52885,9552,73423,52732,9564,72897,51615,10407,75741,53144,10099,77222,53114,11066,78174,53442,8820,77672,52758,10760,79531,53415,8511,79019,52731,9473,79937,53057,9137,81264,53003],["NCCO",1,9865,72767,53848,10222,71364,53802,9167,70565,53065,9477,69735,52218],["NCCOC",1,7905,70821,53381,6807,70114,52732,6800,70402,51230,6494,69529,50423,5490,70535,53348],["NCCOCCCOO",1,7153,71630,50862,7165,72028,49469,8307,71421,48662,8108,70990,47523,7240,73547,49363,6416,74100,48201,6902,75448,47685,6995,76422,48462,7186,75526,46484],["NCCOCOC",1,9503,71384,49244,10623,70842,48512,10382,69355,48280,10696,68823,47209,11972,71044,49265,12257,69881,50028,11917,72224,50208],["NCCOCCCC",1,9814,68691,49286,9541,67259,49199,8574,66955,48093,8798,66044,47300,8970,66715,50509,9985,66427,51620,9260,65813,52819,11078,65489,51105],["NCCOCCCOO",1,7496,67724,48047,6468,67537,47040,6958,67837,45627,6484,67243,44659,5270,68402,47369,4006,67959,46674,2865,68898,46950,2636,69184,48148,2211,69344,45974],["NCCOCCCNCNN",1,7900,68765,45510,8456,69097,44214,9388,67966,43792,9478,67643,42596,9217,70414,44296,8306,71601,44473,9029,72944,44424,8057,74022,44247,7503,74359,43082,7834,73709,41971,6595,75330,43029],["NCCOCCSC",1,10069,67361,44774,10987,66258,44508,10245,65043,43990,10663,64423,43027,11778,65863,45763,12727,64680,45528,13864,64368,46899,12932,63256,47885],["NCCOCCCCCCC",1,9137,64702,44624,8378,63545,44202,7721,63790,42878,7487,62855,42118,7299,63188,45227,7840,62777,46567,8902,61882,46665,7277,63272,47735,9398,61485,47904,7764,62880,48984,8830,61982,49069],["NCCOCOC",1,7432,65055,42601,6760,65436,41367,7658,65526,40150,7230,65187,39049,6023,66777,41543,5022,66633,42562,5358,67200,40244],["NCCOC",1,8894,65975,40344,9840,66115,39241,10839,64949,39128,11409,64706,38062,10576,67425,39387],["NCCOCCCCCCCO",1,11059,64249,40237,11959,63106,40279,11178,61966,40919,11558,61453,41971,13181,63427,41120,13985,64558,40564,13987,65799,41183,14709,64408,39387,14694,66879,40636,15411,65469,38836,15403,66709,39462,16105,67774,38917],["NCCOCCC",1,10072,61551,40282,9175,60475,40731,9828,59178,41247,9335,58547,42182,8294,60236,39504,9188,60652,38356,9790,61912,38882],["NCCOCCCON",1,10937,58778,40641,11604,57569,41063,12066,57661,42521,12364,56648,43145,12791,57284,40143,13921,58309,40216,13737,59488,39297,14652,60289,39124,12562,59603,38694],["NCCOCOC",1,12131,58869,43071,12565,59023,44459,11479,58520,45407,11719,58331,46601,12897,60496,44815,11751,61314,44597,14022,61018,43962],["NCCOCCCCN",1,10282,58299,44867,9160,57794,45652,9538,56448,46264,9214,56148,47408,7931,57618,44757,7240,58907,44362,6426,58683,43102,5523,59854,42804,4527,60003,43878],["NCCOCOC",1,10221,55642,45469,10693,54326,45860,11150,54196,47316,11085,53111,47910,11837,53919,44930,11273,53344,43749,12803,52940,45607],["NCCOCCCCCCCO",1,11620,55295,47882,12101,55268,49241,11014,55512,50298,11283,55408,51489,13227,56290,49409,14536,55929,48732,15575,55297,49445,14757,56257,47393,16799,55016,48830,15970,55977,46776,16980,55366,47493,18168,55132,46861],["NCCOCCCCCCC",1,9798,55839,49881,8742,56075,50849,7465,55292,50529,6396,55871,50376,8406,57568,50940,9590,58448,51181,10427,58827,50128,9873,58910,52457,11522,59652,50350,10975,59738,52687,11796,60107,51631],["NCCOCCC",1,7552,53961,50449,6333,53212,50141,5292,53460,51224,4095,53477,50979,6807,51757,50151,8300,51850,49958,8659,53047,50771],["NCCOCCNCCN",1,5776,53670,52433,4910,53861,53563,4459,55285,53741,4004,55656,54820,5616,53393,54831,6869,54148,55134,7889,54288,54218,7273,54796,56253,8869,54989,54760,8520,55310,55995],["NCCOCCCCCCC",1,4567,56101,52708,4137,57477,52869,2895,57855,52095,2638,57352,51000,5245,58447,52481,6075,58912,53626,6657,60170,53600,6317,58087,54713,7473,60601,54646,7132,58508,55760,7711,59768,55726],["NCCOCCOO",1,2141,58768,52700,913,59341,52157,1461,60428,51235,1835,61508,51698,114,59952,53320,-1247,60479,52908,-1344,61624,52419,-2233,59741,53080],["NCCOCCCC",1,1532,60142,49937,2097,61109,48994,1153,62130,48357,1597,62988,47592,2883,60364,47910,4399,60271,48131,4733,60049,49597,4958,59152,47275],["NCCOCCCON",1,-138,62050,48674,-1116,63001,48142,-715,64408,48588,-435,64639,49772,-2537,62680,48650,-2601,61773,49886,-2243,60317,49568,-1444,59680,50271,-2841,59784,48504],["NCCOCCNCCN",1,-678,65335,47632,-309,66719,47901,-798,67252,49250,-1969,67130,49588,-831,67616,46780,-1004,69050,47187,-71,69730,47943,-1997,69936,46936,-483,70970,48140,-1649,71121,47539],["NCCO",1,112,67850,50014,-244,68409,51308,-555,67416,52418,-1242,67764,53372],["NCCOCO",1,-48,66190,52302,-279,65160,53313,393,65523,54633,1393,66253,54661,267,63811,52841,1657,63701,53100],["NCCOC",1,-151,64995,55726,393,65265,57048,1793,64689,57153,2680,65285,57769,-498,64658,58118],["NCCOCCCON",1,1984,63520,56551,3281,62873,56576,4333,63761,55922,5365,64071,56519,3203,61525,55865,2735,60404,56760,2795,59069,56075,1940,58749,55245,3820,58278,56403],["NCCOCCCC",1,4060,64184,54696,4990,65032,53966,5314,66293,54745,6468,66730,54772,4423,65402,52587,4574,64209,51636,5127,66619,52042,3832,64380,50337],["NCCOCCCCN",1,4298,66872,55383,4500,68091,56176,5420,67809,57352,6404,68524,57573,3171,68634,56722,2201,69078,55666,963,69741,56263,11,70183,55141,-1239,70841,55606],["NCCOC",1,5083,66758,58096,5845,66371,59268,7302,66081,58899,8239,66563,59560,5194,65159,59916],["NCCOCCNCCN",1,7490,65316,57825,8825,64971,57380,9521,66210,56853,10687,66463,57169,8758,63888,56303,10049,63163,56113,10708,62549,57153,10837,63009,55024,11852,62053,56715,11954,62319,55426],["NCCO",1,8796,66985,56052,9365,68196,55512,10000,68969,56645,11177,69272,56631],["NCCOCCCCN",1,9206,69272,57654,9682,70016,58807,10951,69397,59386,11893,70112,59718,8574,70054,59865,8857,70904,61088,7672,70872,62049,7989,71597,63353,6897,71466,64376],["NCCOCCCCN",1,10984,68070,59494,12141,67375,60060,13382,67575,59230,14466,67824,59767,11856,65879,60172,10703,65551,61083,11136,65517,62532,11266,64084,62978,10029,63323,62636],["NCCOCCC",1,13222,67443,57916,14324,67610,56989,15042,68941,57148,16226,68988,57454,13828,67496,55568,14919,67886,54599,13352,66081,55323],["NCCOCCC",1,14322,70026,56933,14925,71342,57061,15404,71612,58496,16413,72301,58712,13933,72431,56566,12537,71936,56727,14138,73738,57321],["NCCOC",1,14693,71043,59470,15051,71212,60877,16487,70754,61072,17258,71364,61828,14119,70398,61743],["NCCOC",1,16829,69676,60364,18160,69076,60399,19201,69915,59657,20345,70041,60105,18098,67696,59798],["NCCOCCCC",1,18810,70468,58510,19709,71299,57716,20066,72509,58567,21218,72984,58568,19013,71760,56432,18706,70690,55385,17722,71234,54382,19986,70257,54702],["NCCOCCC",1,19058,73001,59288,19231,74144,60173,20217,73736,61251,21204,74434,61504,17897,74558,60836,18150,75602,61926,16936,75089,59773],["NCCOCCCOO",1,19946,72591,61876,20817,72074,62922,22259,72055,62432,23177,72391,63176,20395,70659,63330,20971,70236,64674,20573,71194,65795,21344,71310,66770,19490,71826,65704],["NCCOC",1,22449,71676,61171,23785,71617,60591,24392,73002,60480,25600,73165,60602,23739,70957,59223],["NCCOCCC",1,23562,74007,60243,24098,75354,60133,24641,75834,61475,25689,76485,61533,23041,76346,59627,23661,77734,59476,22491,75864,58295],["NCCOCCON",1,23942,75505,62556,24398,75914,63877,25767,75312,64171,26591,75911,64858,23393,75487,64940,22011,76042,64676,21868,77179,64222,20983,75248,64968],["NCCOCCNCCN",1,26010,74126,63629,27282,73444,63828,27982,73332,62479,28606,72314,62172,27039,72049,64409,26185,72055,65634,24926,72614,65656,26406,71579,66881,24407,72483,66863,25286,71858,67627],["NCCOCCCC",1,27871,74394,61683,28462,74428,60354,29963,74205,60377,30611,74256,59341,28178,75764,59657,28329,75600,58150,29138,76833,60161,27862,76811,57355],["NCCOCCOO",1,30520,73958,61553,31956,73731,61666,32264,72238,61810,33403,71800,61638,32518,74503,62868,32078,75967,62885,30998,76263,63452,32806,76819,62320],["NCCOCCOO",1,31233,71459,62119,31377,70021,62297,30114,69324,61802,29431,68635,62562,31594,69706,63774,32077,68296,64001,32214,67898,65185,32323,67594,62990],["NCCOCCCC",1,29810,69522,60521,28631,68934,59883,28569,67427,60115,27493,66866,60375,28647,69225,58366,28687,70732,58147,27423,68639,57679,28679,71125,56689],["NCCOC",1,29730,66780,60019,29821,65338,60225,29296,64992,61618,28326,64244,61761,31260,64872,60083],["NCCO",1,29936,65549,62642,29510,65276,63997,28030,65540,64151,27273,64709,64664],["NCCOC",1,27616,66709,63684,26230,67126,63772,25261,66141,63145,24145,65986,63621,26064,68501,63128],["NCCOCCCC",1,25679,65461,62086,24775,64534,61416,25239,63085,61383,24723,62284,60607,24522,65032,59990,24008,66473,59932,24848,67267,58980,22549,66496,59517],["NCCOCO",1,26206,62744,62225,26720,61384,62258,25604,60347,62364,25623,59331,61682,27685,61233,63423,27155,61867,64569],["NCCOCCCCN",1,24624,60608,63214,23512,59687,63405,22680,59522,62125,22128,58456,61855,22622,60196,64549,21912,59114,65353,20923,58318,64503,21193,56808,64579,22564,56429,64090],["NCCOCCCC",1,22586,60577,61332,21801,60504,60109,22542,59876,58930,21911,59384,57990,21306,61894,59720,20239,62507,60616,20068,63946,60196,18914,61743,60514],["NCCOCO",1,23873,59910,58964,24650,59302,57887,24581,57781,58052,24693,57034,57086,26105,59799,57895,26723,59603,59143],["NCCOCCOO",1,24378,57333,59284,24249,55918,59553,22976,55505,58859,22948,54592,58036,24073,55656,61047,25372,55346,61754,25288,54858,62899,26467,55584,61196],["NCCOCCCC",1,21912,56203,59224,20591,55941,58702,20523,55935,57164,20053,54977,56543,19641,56990,59263,18161,56654,59427,17431,57958,59640,17595,55943,58219],["NCCOCCNCCN",1,21003,57004,56545,20939,57103,55096,21951,56260,54338,21707,55911,53176,21047,58578,54656,19857,59417,55034,19672,59919,56304,18778,59814,54313,18534,60589,56347,17972,60540,55153],["NCCOC",1,23072,55926,54982,24115,55123,54332,24011,53639,54636,23663,52849,53761,25507,55642,54711],["NCCOCCCON",1,24305,53258,55877,24253,51854,56309,22878,51210,56240,22737,50094,55770,24764,51740,57741,26162,52288,57940,27236,51333,57459,28421,51689,57416,26832,50105,57104],["NCCOCCCCN",1,21866,51930,56704,20499,51411,56750,19682,51433,55445,19428,50389,54844,19738,52149,57854,18340,51625,58128,18338,50422,59066,16903,50050,59486,16217,51161,60219],["NCCOCCCC",1,19264,52622,55024,18464,52814,53799,19221,52627,52459,18602,52370,51425,17876,54227,53810,17103,54694,55039,16867,56192,54956,15794,53939,55123],["NCCOCCCNCNN",1,20547,52764,52510,21443,52678,51361,20905,53625,50293,20578,53188,49190,21524,51265,50757,21532,50079,51700,22671,50050,52707,24007,49915,52140,24992,49229,52720,24790,48598,53870,26202,49215,52183],["NCCOCCC",1,20803,54914,50618,20282,55885,49665,21307,56167,48606,22459,56468,48916,19931,57224,50320,19470,58213,49249,18855,57035,51358],["NCCOCCOO",1,20877,56070,47354,21753,56320,46230,22181,57778,46289,21345,58680,46281,21019,56050,44919,21940,56088,43723,22776,57011,43670,21819,55204,42845],["NCCOCCC",1,23497,58024,46350,24027,59389,46414,23440,60337,45364,23442,61560,45545,25538,59180,46262,25635,57907,45512,24584,57054,46157],["NCCOCCC",1,22907,59773,44284,22342,60581,43210,21079,61347,43612,20830,62434,43116,22011,59714,41996,20688,59005,42216,21959,60573,40753],["NCCOCCON",1,20278,60778,44509,19044,61424,44951,19270,62660,45794,18397,63515,45877,18186,60473,45763,17595,59391,44945,17976,58231,45069,16646,59748,44097],["NCCOCCCCCCC",1,20418,62744,46455,20707,63908,47272,20752,65133,46361,20441,66237,46786,22021,63704,48032,21876,62817,49234,21498,63352,50461,22021,61438,49121,21258,62528,51557,21781,60604,50216,21397,61150,51436],["NCCOCCCCN",1,21117,64934,45099,21148,66042,44160,19710,66524,43969,19417,67702,44142,21728,65611,42818,23234,65650,42729,23704,64744,41567,25222,64517,41559,25607,63491,40554],["NCCOCCCCCCC",1,18807,65615,43623,17409,65990,43435,16824,66823,44582,16140,67814,44345,16541,64749,43284,17044,63789,42281,16851,62423,42461,17710,64230,41150,17319,61509,41523,18180,63323,40206,17986,61963,40391],["NCCOCCCC",1,17069,66411,45824,16526,67128,46965,17116,68513,47137,16395,69449,47437,16725,66321,48241,15896,66779,49440,15572,65568,50279,16632,67832,50242],["NCCO",1,18420,68655,46950,19018,69966,47097,18492,70914,46032,18290,72105,46266],["NCCOCCNCCN",1,18267,70369,44848,17779,71128,43713,16434,71719,44008,16202,72912,43829,17652,70205,42519,17183,70884,41279,17793,72012,40777,16177,70582,40426,17178,72376,39666,16196,71526,39429],["NCCOCS",1,15526,70863,44438,14195,71314,44774,14246,72352,45882,13541,73353,45831,13338,70130,45179,12996,69072,43781],["NCCOCCCCCCC",1,15097,72135,46869,15216,73091,47961,15533,74497,47429,14912,75491,47847,16308,72648,48938,16379,73477,50177,17480,74288,50423,15339,73448,51114,17553,75073,51607,15402,74226,52299,16511,75038,52546],["NCCOCCCC",1,16507,74582,46526,16881,75859,45938,15687,76449,45177,15460,77655,45209,18065,75670,45007,19298,75195,45764,20259,74555,44796,19931,76370,46515],["NCCOCCC",1,14915,75600,44504,13743,76085,43795,12753,76727,44768,12188,77779,44478,13043,74948,43027,11579,75306,42755,13747,74735,41718],["NCCOCCC",1,12552,76092,45921,11626,76603,46933,12083,77965,47458,11286,78896,47520,11466,75586,48104,10781,76236,49314,10630,74393,47625],["NCCOCCC",1,13360,78090,47814,13881,79351,48319,13714,80422,47234,13289,81547,47517,15388,79200,48741,16016,80549,49066,15481,78319,49966],["NCCOC",1,14023,80071,45989,13899,81020,44879,12485,81598,44770,12299,82798,44584,14285,80347,43563],["NCCOCCCC",1,11490,80738,44886,10112,81185,44805,9666,82105,45949,8928,83047,45723,9163,79979,44735,9350,79265,43398,7746,80424,44921,8315,78208,43101],["NCCOCCNCCN",1,10119,81850,47173,9691,82671,48307,10614,83818,48742,10150,84805,49307,9392,81778,49519,8350,80735,49260,7730,80033,50270,7835,80254,48104,6881,79165,49749,6926,79278,48435],["NCCOCCNCCN",1,11912,83695,48501,12828,84749,48904,13860,84986,47829,15059,84944,48078,13527,84384,50210,12602,84248,51381,11578,83324,51422,12588,84874,52579,10978,83382,52597,11572,84315,53317],["NCCOCCC",1,13395,85259,46607,14222,85521,45422,15332,86554,45634,16337,86556,44925,13193,85979,44383,12076,86530,45209,11979,85561,46340],["NCCOCO",1,15134,87440,46602,16112,88472,46908,17153,87882,47831,18307,88294,47824,15435,89653,47606,14578,89192,48648],["NCCOC",1,16737,86912,48633,17638,86291,49588,18583,85338,48902,19647,85026,49443,16851,85546,50666],["NCCOCCCC",1,18208,84888,47705,19029,83927,46961,19869,84537,45864,19755,84147,44710,18150,82834,46350,18922,81651,45773,19696,80959,46875,17968,80687,45121],["NCCOCOC",1,20718,85489,46221,21560,86123,45224,22520,85044,44729,22716,84057,45423,22317,87318,45833,23239,86863,46826,21328,88272,46486],["NCCOC",1,23091,85224,43534,24012,84250,42935,25164,83846,43833,25649,82719,43756,24563,84782,41623],["NCCOCCCOO",1,25617,84766,44677,26726,84482,45583,26267,83448,46604,26916,82430,46819,27167,85766,46282,28664,85911,46393,29089,87302,46822,28683,87741,47929,29832,87949,46044],["NCCOCCC",1,25131,83702,47228,24613,82759,48195,24404,81419,47485,24803,80372,47990,23289,83281,48795,22675,82242,49735,23565,84576,49535],["NCCOCCNCCN",1,23803,81466,46303,23529,80276,45508,24733,79355,45461,24603,78148,45554,23136,80680,44084,22640,79546,43246,21967,79741,42062,22684,78205,43432,21612,78573,41556,22034,77624,42368],["NCCOC",1,25917,79923,45317,27106,79095,45260,27445,78566,46663,27802,77399,46818,28265,79893,44676],["NCCOCO",1,27320,79413,47682,27624,78979,49039,26667,77873,49448,27062,76904,50092,27503,80136,50019,28394,81181,49686],["NCCOCCCC",1,25404,78012,49071,24415,76997,49413,24724,75683,48726,24535,74606,49300,23009,77432,49006,22096,77945,50109,20681,78010,49551,22166,77013,51335],["NCCOCCOO",1,25198,75774,47492,25495,74588,46720,26638,73769,47306,26590,72532,47315,25784,74975,45279,25927,73778,44390,27088,73386,44143,24882,73230,43959],["NCCOCCCCN",1,27662,74454,47807,28802,73769,48428,28348,73162,49768,28838,72128,50198,29960,74751,48680,30382,75564,47469,31752,76206,47655,31937,77362,46664,31369,77072,45298],["NCCOCCCCCCC",1,27406,73824,50424,26889,73358,51700,26186,72030,51500,26453,71063,52209,25899,74374,52262,25284,73956,53545,26054,73860,54691,23937,73660,53616,25490,73481,55891,23362,73275,54820,24140,73188,55959],["NCCOCCCC",1,25285,71991,50524,24531,70787,50222,25394,69618,49738,25141,68485,50123,23444,71112,49198,22450,72180,49666,21463,72538,48552,21706,71664,50904],["NCCOCS",1,26404,69871,48899,27244,68768,48430,27963,68249,49675,28124,67036,49837,28256,69209,47321,28369,68115,45778],["NCCOC",1,28347,69155,50576,29040,68762,51817,28141,67898,52665,28534,66830,53127,29450,69978,52608],["NCCOCCC",1,26926,68378,52876,25944,67641,53648,25674,66261,53030,25825,65236,53697,24648,68445,53730,23490,67564,54184,24853,69572,54688],["NCCO",1,25276,66242,51756,24999,64988,51071,26202,64059,51104,26045,62839,51139],["NCCOCOC",1,27407,64627,51084,28593,63789,51139,28545,63027,52431,28480,61828,52399,29912,64588,51084,30151,65025,49741,31086,63710,51522],["NCCOCCC",1,28562,63737,53557,28495,63143,54893,27346,62138,55057,27538,61068,55640,28365,64277,55967,27947,63720,57329,29687,65020,56077],["NCCOCCCC",1,26165,62467,54532,25005,61592,54676,25061,60268,53945,24194,59427,54136,23724,62336,54300,23109,63230,55387,22755,62424,56596,24099,64286,55792],["NCCOCOC",1,26063,60090,53094,26264,58835,52365,27716,58513,52631,28131,57366,52625,26083,58984,50830,27010,59948,50313,24685,59425,50506],["NCCOC",1,28461,59578,52907,29901,59556,53160,30462,58390,53907,31670,58205,53864,30360,60853,53866],["NCCOCCCCN",1,29633,57621,54608,30172,56477,55337,31245,55867,54417,32274,55335,54884,29064,55451,55645,29425,54414,56735,29769,55092,58074,28612,55948,58607,28979,56769,59809],["NCCOCCCCCCCO",1,31003,56008,53106,31893,55517,52049,33110,56455,51817,33714,56427,50748,31112,55358,50719,29584,55221,50826,28736,56091,50120,28986,54210,51598,27334,55962,50175,27576,54070,51660,26760,54952,50945,25382,54831,50995],["NCCOCCCNCNNO",1,33441,57291,52804,34571,58228,52729,35183,58491,54099,34876,57743,55070,34157,59587,52158,34767,59929,50815,33998,59242,49678,32622,59725,49555,31614,59358,50344,31808,58494,51322,30405,59871,50161,35966,59473,54155]],"H":[["NCCOCCC",1,10367,61417,22725,9599,61465,23999,8112,61700,23727,7702,62034,22607,10140,62590,24931,9449,62533,26290,11648,62444,25097],["NCCOCCNCCN",1,7308,61528,24762,5878,61713,24650,5489,62903,25530,5862,62947,26702,5193,60422,25107,3729,60564,25380,3195,60476,26651,2682,60771,24546,1885,60622,26585,1547,60802,25321],["NCCOCCCCNCCCCC",1,4771,63876,24969,4352,65035,25753,2846,65033,26009,2046,65078,25063,4731,66353,25055,6190,66545,24842,6907,66193,23735,7135,67068,25782,8246,66460,23927,8414,66995,25176,7031,67587,27076,9577,67421,25823,8190,68012,27719,9446,67924,27088],["NCCOCO",1,2449,64976,27280,1027,65010,27580,510,66391,27113,1274,67362,27034,771,64782,29083,1290,65823,29895],["NCCOC",1,-776,66471,26782,-1365,67715,26308,-1212,68895,27262,-1193,70046,26822,-2820,67496,25987],["NCCOCCCOO",1,-1110,68617,28560,-947,69674,29562,508,70098,29603,819,71286,29670,-1390,69203,30949,-1609,67712,31046,-2726,67211,30124,-2452,66324,29272,-3876,67702,30257],["NCCOCCCOO",1,1407,69127,29560,2823,69453,29550,3079,70550,28528,3786,71513,28807,3657,68223,29207,3940,67352,30405,4750,66136,30053,5184,65429,30991,4943,65895,28841],["NCCOCCCCN",1,2493,70403,27344,2666,71407,26304,2049,72711,26786,2694,73755,26755,2015,70942,24997,2593,69628,24484,2121,69280,23079,2758,67976,22603,2447,67643,21187],["NCCOCCCON",1,804,72637,27248,85,73799,27765,970,74522,28782,1313,75699,28607,-1214,73324,28423,-2026,74374,29153,-2797,73769,30321,-2425,73941,31490,-3864,73034,30009],["NCCOCCCC",1,1343,73797,29834,2194,74314,30898,3407,75062,30376,3753,76125,30875,2691,73166,31776,1845,72604,32915,1646,73681,33950,515,72114,32385],["NCCOCCCC",1,4053,74483,29373,5257,75048,28768,5053,76276,27895,5709,77298,28103,6001,73972,27944,6613,72945,28896,7076,74605,27064,7106,71690,28228],["NCCOCOC",1,4157,76184,26919,3913,77315,26022,3320,78550,26711,3600,79687,26325,3007,76905,24871,1783,76385,25396,3697,75857,24021],["NCCO",1,2507,78333,27733,1949,79467,28429,3063,80251,29092,3257,81437,28818],["NCCOCCCC",1,3808,79578,29959,4903,80207,30683,5864,80857,29697,6419,81935,29951,5650,79164,31547,6556,79757,32642,5669,80341,33718,7490,78724,33223],["NCCOCCCCNCCCCC",1,6052,80197,28563,6950,80711,27548,6580,82147,27185,7437,83032,27166,6901,79821,26306,7867,80264,25262,7590,80580,23964,9269,80470,25435,8736,80972,23318,9781,80912,24201,10143,80323,26515,11131,81209,24017,11495,80620,26328,11969,81056,25093],["NCCO",1,5294,82362,26908,4790,83682,26555,5159,84782,27530,5354,85921,27128],["NCCOCCCCN",1,5254,84444,28811,5596,85413,29844,7100,85679,29960,7524,86801,30220,5089,84938,31207,3660,85279,31544,2715,84200,31082,1380,84350,31773,1582,84351,33247],["NCCOCCC",1,7904,84645,29763,9348,84763,29903,10081,85895,29214,9994,86082,28006,10054,83477,29465,11535,83543,29833,9377,82286,30098],["NCCOCCON",1,10839,86628,30010,11655,87707,29505,13015,87034,29244,13873,86963,30130,11796,88769,30581,12601,89960,30120,13535,89820,29334,12256,91142,30621],["NCCOCCC",1,13215,86529,28031,14460,85843,27727,15693,86668,28082,16726,86121,28424,14534,85410,26229,13235,84739,25809,14839,86601,25346],["NCCOC",1,15582,87982,28031,16722,88855,28329,17240,88765,29760,18432,88527,29985,16359,90289,28011],["NCCOCCOO",1,16345,88980,30721,16695,88915,32135,16999,87493,32573,18025,87241,33189,15550,89462,32988,15418,90960,32886,15955,91529,31908,14775,91567,33774],["NCCOCS",1,16107,86565,32252,16302,85182,32645,17567,84599,32053,18366,84000,32774,15087,84344,32250,13572,84752,33187],["NCCO",1,17758,84783,30749,18948,84267,30086,20240,84759,30713,21197,84017,30860],["NCCOC",1,20264,86021,31110,21464,86608,31706,21677,86041,33084,22772,85609,33423,21325,88131,31779],["NCCOCCCOO",1,20608,86068,33871,20595,85549,35229,21145,84105,35246,21969,83727,36092,19165,85534,35731,19041,85181,37178,19390,86352,38044,18498,87200,38249,20552,86447,38494],["NCCOC",1,20684,83297,34298,21122,81912,34198,22607,81718,33867,23340,81123,34660,20273,81181,33185],["NCCOCCCC",1,23059,82203,32713,24460,82017,32338,25382,82570,33420,26468,82041,33668,24771,82702,31014,26008,82109,30346,25591,80840,29604,26623,83101,29383],["NCCOC",1,24951,83640,34069,25757,84225,35125,25929,83176,36225,27045,82753,36549,25061,85452,35683],["NCCOCCCNCNN",1,24800,82754,36790,24808,81764,37848,25625,80516,37499,26328,79975,38355,23367,81384,38216,22641,82458,39033,21193,82092,39283,20492,83136,40020,20631,83361,41322,21445,82612,42038,19968,84341,41909],["NCCOCCCC",1,25548,80049,36258,26329,78871,35895,27804,79180,36109,28506,78427,36777,26120,78472,34433,26957,77267,33985,26261,75975,34375,27145,77306,32475],["NCCOCCCC",1,28269,80293,35556,29663,80640,35700,30047,80813,37157,31128,80415,37560,29990,81921,34920,29657,81941,33421,29879,83308,32878,30493,80963,32677],["NCCOCCCC",1,29163,81383,37961,29492,81616,39369,29513,80386,40293,30408,80233,41140,28556,82692,39950,28791,83996,39183,28810,82872,41456,27698,85007,39320],["NCCOCCC",1,28535,79511,40124,28444,78318,40943,29426,77212,40526,30060,76575,41374,27005,77777,40905,26908,76468,41688,26055,78840,41452],["NCCOCCCCCCCO",1,29538,76983,39219,30423,75966,38693,31530,76645,37902,31563,76599,36679,29638,75020,37816,28385,74523,38472,28430,73865,39697,27137,74720,37874,27264,73417,40311,25961,74271,38477,26038,73623,39691,24896,73170,40269],["NCCOCCC",1,32478,77262,38611,33637,77993,38102,34340,77431,36881,34682,78176,35977,34564,78037,39309,33607,78095,40449,32603,77059,40066],["NCCOCCCCNCCCCC",1,34563,76124,36848,35269,75529,35723,34651,75837,34366,35352,75871,33366,35415,74014,35919,34138,73247,35922,33470,72725,34839,33373,72901,37064,32332,72077,35246,32250,72168,36610,33523,73136,38438,31299,71669,37480,32582,72641,39291,31482,71915,38812],["NCCOCOC",1,33344,76076,34330,32682,76396,33070,33237,77673,32429,33091,77889,31216,31176,76605,33261,30962,77607,34259,30503,75317,33655],["NCCOCCCON",1,33843,78527,33245,34422,79768,32741,35432,79510,31612,35600,80324,30706,35112,80517,33867,34158,81173,34805,34890,81848,35928,36022,82298,35753,34252,81936,37087],["NCCOCCCNCNN",1,36094,78366,31675,37065,78013,30672,36568,78132,29228,37331,78526,28342,37540,76590,30913,38962,76354,30487,39346,74948,30787,39044,74071,29670,39936,73725,28748,41178,74199,28827,39594,72887,27772],["NCCOCCCCCCC",1,35306,77783,28983,34767,77842,27625,34398,79252,27175,34013,79457,26027,33524,76963,27489,33766,75504,27747,33684,74990,29038,34053,74635,26693,33877,73634,29277,34249,73281,26922,34159,72779,28217],["NCCOCCCCCCC",1,34510,80219,28078,34161,81600,27764,35320,82555,28024,35133,83671,28510,32932,82033,28581,31699,81227,28288,31099,80456,29280,31165,81199,27001,29994,79667,28996,30054,80410,26709,29470,79643,27709],["NCCOCO",1,36523,82107,27700,37708,82931,27883,37599,84209,27043,38168,85245,27389,38934,82133,27460,38707,81528,26197],["NCCOCO",1,36847,84126,25949,36659,85252,25048,35719,86325,25573,35360,87229,24837,36109,84754,23714,34752,84356,23847],["NCCOCCCCCCC",1,35303,86243,26828,34371,87245,27340,35034,88254,28255,34370,89028,28960,33187,86584,28071,32247,85827,27162,30967,85485,27596,32650,85417,25889,30097,84743,26775,31790,84675,25063,30510,84339,25510],["NCCO",1,36354,88255,28254,37032,89217,29098,36900,88974,30593,37086,87846,31070],["NCCOCCON",1,36558,90018,31341,36490,89864,32781,35373,89008,33310,34216,89174,32944,36430,91208,33503,36646,91060,35013,37783,90982,35490,35554,90991,35763],["NCCOCCCC",1,35766,88104,34200,34897,87174,34885,35607,87042,36229,35523,86021,36917,34893,85848,34145,34387,85939,32710,34540,84588,32037,32927,86370,32707],["NCCOCO",1,36316,88111,36588,37103,88156,37812,36318,87993,39094,36857,87501,40077,37896,89460,37884,38735,89475,39026],["NCCOCO",1,35060,88413,39106,34268,88283,40326,32782,88050,40047,32293,88308,38940,34442,89527,41205,33800,90653,40628],["NCCOCCC",1,32047,87551,41049,30621,87305,40846,30014,88551,40250,29602,88569,39089,30105,87059,42254,31289,86477,42947,32427,87323,42451],["NCCOCOC",1,30002,89603,41059,29439,90889,40665,30050,91436,39355,29396,92182,38617,29579,91910,41834,28725,93033,41585,31029,92364,42001],["NCCOC",1,31287,91051,39061,31927,91478,37834,31323,90691,36675,31494,91056,35506,33415,91222,37908],["NCCOCCCC",1,30621,89604,37004,29988,88742,35998,28547,89134,35657,28143,89091,34483,30001,87252,36437,31440,86741,36465,29171,86403,35474,31554,85287,36803],["NCCOCCCC",1,27772,89498,36674,26389,89901,36443,26363,91018,35413,25516,91030,34511,25740,90407,37734,25473,89435,38894,25008,88098,38341,26725,89259,39730],["NCCO",1,27312,91944,35554,27406,93076,34649,27883,92804,33235,27382,93404,32285],["NCCOCCON",1,28850,91907,33083,29377,91603,31760,28249,91411,30744,27469,90465,30837,30266,90365,31823,30943,90075,30507,31895,89285,30446,30457,90709,29435],["NCCOCCC",1,28153,92328,29763,27174,92390,28673,27328,91280,27640,26434,91045,26829,27438,93761,28067,28925,93852,28180,29131,93421,29623],["NCCOCCSC",1,28480,90626,27639,28700,89525,26715,27993,88306,27303,27399,87475,26590,30192,89268,26582,30826,90086,25492,30723,89222,23914,28917,89181,23663],["NCCOCCC",1,28074,88225,28629,27450,87171,29396,25958,87342,29173,25275,86424,28711,27781,87336,30902,26962,86355,31738,29273,87105,31127],["NCCOCCCNCNN",1,25474,88545,29487,24065,88910,29346,23544,88677,27929,22435,88165,27745,23872,90374,29755,24267,90650,31206,23982,92091,31599,22593,92444,31330,21556,91961,32004,21756,91107,32999,20318,92307,31663],["NCCOC",1,24347,89043,26934,23970,88859,25540,23801,87365,25216,22732,86922,24761,25032,89480,24644],["NCCOCCNCCN",1,24863,86593,25452,24858,85153,25195,23747,84476,26018,23103,83510,25564,26231,84573,25558,26372,83113,25256,26496,82630,23973,26363,82026,26068,26555,81311,24004,26476,80917,25263],["NCCO",1,23534,84995,27229,22506,84465,28105,21174,84407,27395,20532,83358,27352],["NCCOCCCCN",1,20762,85534,26821,19495,85593,26096,19538,84766,24807,18521,84209,24375,19123,87040,25759,19920,87638,24617,19112,88707,23873,17958,88095,23076,17130,89138,22403],["NCCOCCCCN",1,20713,84684,24189,20827,83903,22969,20539,82441,23321,19731,81781,22651,22225,84052,22363,22253,83879,20846,23675,83623,20315,24624,84816,20497,24369,85931,19523],["NCCOCCC",1,21183,81945,24382,20975,80559,24819,19508,80283,25135,18978,79238,24758,21801,80213,26089,21148,79061,26848,23217,79820,25700],["NCCOCCCC",1,18859,81223,25825,17465,81065,26214,16468,81089,25053,15492,80332,25057,17103,82121,27255,15753,81929,27959,15541,80488,28335,15720,82788,29201],["NCCOCOC",1,16706,81939,24056,15802,81999,22907,15878,80718,22049,14993,80458,21218,16104,83231,22023,17520,83359,21862,15557,84494,22659],["NCCOCO",1,16930,79925,22246,17066,78684,21500,15938,77774,21969,15362,77006,21190,18418,78023,21783,18454,77468,23089],["NCCOCCCCCCC",1,15619,77862,23257,14537,77053,23797,13261,77436,23070,12292,76679,23047,14389,77273,25302,15401,76526,26120,16724,76939,26155,15031,75384,26835,17661,76227,26887,15963,74666,27570,17277,75085,27597],["NCCO",1,13271,78626,22477,12126,79086,21719,11854,78124,20574,10699,77871,20236],["NCCOCCOO",1,12916,77580,19974,12762,76628,18870,12374,75258,19422,11831,74411,18699,14054,76486,18079,14651,77808,17717,13894,78688,17259,15879,77964,17888],["NCCOC",1,12676,75031,20697,12305,73773,21311,10790,73802,21465,10102,72921,20965,12981,73618,22661],["NCCOCCC",1,10278,74830,22143,8838,74992,22364,8097,75003,21032,6914,74670,20967,8544,76308,23104,7055,76456,23345,9307,76339,24408],["NCCOCCCCN",1,8823,75397,19985,8343,75478,18601,7625,74202,18120,6530,74261,17556,9545,75772,17682,9277,76615,16448,9194,78090,16810,7832,78474,17412,7419,77769,18660],["NCCOCCON",1,8272,73058,18336,7764,71745,17946,8366,70724,18909,9322,70021,18579,8193,71428,16515,9639,71844,16233,10576,71382,16900,9825,72727,15247],["NCCOCCCC",1,7800,70662,20109,8270,69752,21141,8451,68298,20681,8903,67463,21461,7317,69814,22337,7135,71197,22968,6016,71155,24003,8439,71646,23611],["NCCOCCOO",1,8097,67995,19432,8247,66638,18883,9258,66645,17747,9065,65965,16745,6920,66134,18324,5872,65979,19382,6112,65186,20308,4816,66643,19291],["NCCOCCON",1,10346,67389,17902,11309,67490,16815,12627,68068,17285,13454,68472,16477,10720,68403,15751,10976,67912,14365,10745,66735,14064,11442,68810,13490],["NCCOCCCC",1,12807,68104,18597,14005,68661,19211,15316,68080,18693,16258,68825,18396,13942,68491,20736,12615,69058,21246,15123,69203,21394,12323,68773,22692],["NCCOCCCCN",1,15382,66756,18594,16587,66096,18105,17101,66697,16799,18246,67155,16724,16322,64602,17912,17292,63907,16953,16787,63949,15500,17889,63647,14468,18898,64745,14318],["NCCOCCON",1,16242,66699,15780,16591,67216,14453,16893,68704,14426,17707,69157,13626,15460,66928,13460,14870,65535,13632,14196,65252,14630,15126,64655,12665],["NCCOCOC",1,16233,69454,15300,16422,70896,15367,17668,71320,16153,18034,72490,16159,15189,71590,15996,15124,71277,17392,13905,71116,15326],["NCCOCCCCCCC",1,18325,70380,16819,19522,70724,17583,20749,69933,17171,21803,70052,17803,19304,70504,19077,18508,71571,19734,17124,71590,19624,19142,72558,20478,16370,72580,20252,18405,73556,21110,17010,73566,20998],["NCCOC",1,20614,69116,16131,21735,68316,15660,22958,69210,15432,24060,68897,15892,21354,67592,14371],["NCCOCCCON",1,22753,70324,14728,23826,71282,14438,24344,71911,15729,25519,72296,15833,23335,72394,13491,21817,72481,13328,21052,72235,14629,21311,72877,15650,20102,71298,14590],["NCCOCCCC",1,23450,72025,16707,23809,72590,18000,24619,71561,18782,25541,71916,19522,22555,72969,18796,22216,74457,18920,23493,75258,19135,21506,74929,17673],["NCCOCO",1,24271,70288,18617,24988,69235,19309,26372,69108,18703,27354,68916,19409,24242,67896,19197,24417,67293,17929],["NCCOCCCOO",1,26440,69245,17385,27697,69124,16653,28834,70005,17168,29952,69522,17347,27469,69396,15163,28614,68930,14281,28135,68272,12990,28912,67479,12408,26993,68546,12552],["NCCOCCCC",1,28572,71288,17404,29636,72151,17896,29922,71896,19374,31081,71826,19783,29304,73626,17637,28053,74275,18223,28276,74552,19704,27770,75589,17492],["NCCOCCNCCN",1,28875,71728,20174,29072,71472,21596,29808,70143,21834,30516,69987,22828,27719,71454,22344,27153,72814,22620,26147,73376,21860,27475,73739,23558,25876,74588,22316,26668,74833,23345],["NCCOCS",1,29660,69202,20909,30263,67876,21038,31608,67692,20325,32636,67407,20955,29252,66831,20530,29743,65098,20642],["NCCOCCOO",1,31582,67855,19007,32761,67692,18173,33683,68897,18245,34899,68764,18118,32332,67467,16725,31199,66466,16606,30687,66280,15481,30815,65866,17636],["NCCOCCCCN",1,33111,70078,18446,33932,71274,18512,34409,71620,19924,35557,71328,20264,33188,72453,17885,33939,73796,17929,35347,73744,17320,36422,73705,18411,36370,74894,19325],["NCCOCCCC",1,33549,72225,20747,33936,72598,22116,34259,71416,23025,35101,71535,23917,32843,73435,22784,32433,74762,22142,33675,75445,21604,31419,74533,21028],["NCCOCCNCCN",1,33586,70288,22794,33769,69072,23589,33296,69268,25027,33957,68848,25980,35239,68625,23594,35687,68001,22308,36171,68739,21248,35691,66709,21901,36454,67928,20244,36171,66692,20614],["NCCOCCC",1,32157,69931,25177,31593,70158,26493,31174,68796,27022,30620,67971,26286,30342,71059,26417,29700,71170,27785,30721,72427,25893],["NCCOCCOO",1,31454,68536,28289,31035,67261,28841,29531,67369,29095,29064,68338,29709,31759,66964,30156,31655,65503,30553,32568,64727,30174,30654,65133,31221],["NCCOCCC",1,28750,66395,28602,27297,66416,28799,26861,66807,30221,25797,67399,30409,26891,64993,28424,27804,64711,27267,29147,65265,27738],["NCCOCCCOO",1,27684,66478,31216,27390,66788,32620,27083,68277,32849,26350,68626,33777,28568,66366,33512,28256,65285,34535,27217,65716,35570,26024,65816,35220,27592,65960,36737],["NCCOCCON",1,27637,69158,32018,27370,70578,32189,26007,70985,31631,25414,71959,32098,28461,71416,31541,29827,71039,32020,30510,70239,31385,30237,71595,33158],["NCCOCCCCCCC",1,25509,70249,30637,24203,70559,30055,23200,70385,31185,22317,71206,31399,23840,69595,28919,24818,69575,27772,25561,70709,27429,24954,68426,26990,26422,70695,26322,25803,68401,25891,26542,69541,25554],["NCCOCCCNCNN",1,23350,69286,31901,22496,69000,33026,22606,70195,33984,21589,70765,34392,22973,67695,33694,22302,67311,35017,22692,68262,36134,22182,67862,37442,22731,66919,38202,23816,66274,37777,22203,66631,39389],["NCCOCCCC",1,23841,70573,34323,24092,71679,35239,23337,72959,34894,22645,73527,35735,25585,71966,35302,26422,70881,35970,27897,71267,35997,25907,70698,37386],["NCCOCCCC",1,23473,73414,33654,22804,74631,33204,21289,74508,33280,20602,75412,33755,23207,74949,31771,22473,76159,31194,22689,77358,32085,22971,76438,29796],["NCCO",1,20780,73381,32791,19353,73126,32824,18800,73296,34231,17708,73864,34416],["NCCOCCOO",1,19540,72812,35226,19103,72938,36605,19039,74403,37021,18047,74844,37597,20040,72176,37543,19745,70686,37590,20516,69970,38273,18752,70240,36956],["NCCOCCCC",1,20089,75167,36736,20080,76577,37104,18877,77273,36459,18131,77999,37117,21407,77239,36690,22479,76782,37672,21278,78770,36668,23854,77131,37283],["NCCOCCCC",1,18688,77020,35172,17583,77588,34428,16268,77412,35201,15474,78347,35339,17525,76913,33058,16505,77402,32048,15224,76632,32228,16285,78887,32223],["NCCOCCCC",1,16038,76211,35717,14810,75951,36475,14700,76868,37692,13662,77445,37939,14742,74513,36999,14844,73510,35846,13462,74345,37798,13711,73577,34853],["NCCOCCCC",1,15775,76982,38460,15784,77831,39632,15464,79279,39254,14703,79949,39940,17151,77800,40335,17465,76386,40819,17146,78740,41528,18780,76294,41568],["NCCOCCC",1,16043,79763,38163,15805,81134,37721,14328,81362,37431,13757,82352,37870,16643,81474,36463,16168,82772,35850,18102,81619,36840],["NCCOCCCC",1,13705,80458,36685,12293,80603,36394,11517,80637,37710,10655,81492,37906,11817,79452,35513,12380,79530,34095,11968,78312,33301,11877,80788,33426],["NCCOC",1,11837,79732,38625,11155,79695,39923,11200,81013,40700,10284,81318,41468,11737,78602,40782],["NCCOC",1,12266,81785,40515,12395,83054,41210,11645,84192,40503,11295,85188,41136,13862,83411,41376],["NCCOCCNCCN",1,11383,84039,39205,10694,85068,38449,9181,84893,38351,8447,85862,38172,11309,85175,37054,12652,85841,37043,13408,85980,35899,13370,86412,38040,14534,86606,36193,14536,86879,37486],["NCCOCCCCCCC",1,8697,83669,38469,7260,83457,38402,6693,83034,39751,5521,82676,39848,6929,82412,37343,7340,82810,35969,8678,82860,35620,6390,83175,35023,9065,83273,34349,6772,83586,33751,8107,83634,33420],["NCCOC",1,7535,83085,40785,7152,82716,42147,6132,81589,42216,6368,80501,41703,6624,83915,42878],["NCCOCCCCN",1,4993,81850,42842,3967,80826,42990,3275,80337,41706,2512,79376,41748,2926,81291,44019,3571,81875,45276,2640,81907,46472,2463,80520,47057,1812,80556,48399],["NCCOCCCOO",1,3538,80972,40570,2935,80525,39324,3767,79374,38750,3391,78727,37774,2854,81685,38330,2647,81262,36882,1874,82284,36073,2176,83493,36194,969,81872,35309],["NCCOCCCCCCC",1,4908,79118,39365,5765,78040,38922,5436,76845,39797,6172,76501,40717,7221,78426,39090,8141,77597,38289,8011,77551,36910,9137,76847,38900,8868,76765,36131,10001,76056,38136,9867,76014,36743],["NCCOCOC",1,4302,76231,39493,3783,75084,40217,4615,73830,40019,5333,73700,39030,2358,74783,39761,2372,74368,38391,1509,76019,39875],["NCCOCCC",1,4525,72883,40965,5269,71622,40900,5103,70951,39549,6068,70474,38972,4652,70817,42029,4429,71875,43055,3815,72998,42250],["NCCOCCOO",1,3873,70914,39049,3614,70311,37752,4391,71064,36704,4961,70463,35789,2141,70381,37406,1298,69684,38409,1249,70160,39566,699,68655,38044],["NCCOCS",1,4400,72386,36834,5125,73238,35901,6637,72929,35988,7296,72730,34967,4839,74719,36214,5389,75861,34935],["NCCOCCCON",1,7179,72876,37202,8587,72560,37343,8907,71247,36621,9837,71171,35832,8978,72426,38806,10374,71858,38958,10875,71844,40391,10164,72252,41314,12116,71371,40587],["NCCOC",1,8132,70213,36892,8356,68927,36256,8385,69018,34741,9232,68395,34097,7290,67947,36688],["NCCOC",1,7464,69790,34172,7382,69944,32721,8662,70537,32133,9142,70087,31096,6194,70807,32365],["NCCOCCCCNCCCCC",1,9212,71552,32786,10435,72167,32312,11623,71261,32577,12553,71195,31787,10625,73538,32953,9666,74519,32380,8347,74661,32699,9893,75361,31246,7737,75523,31827,8663,75968,30923,11020,75658,30466,8525,76849,29855,10880,76533,29408,9643,77119,29112],["NCCOCCCON",1,11593,70549,33688,12669,69621,33994,12800,68698,32803,13882,68515,32251,12307,68805,35216,12661,69483,36495,14144,69482,36713,14622,69882,37772,14891,69027,35710],["NCCOCCCCN",1,11670,68123,32414,11616,67216,31288,12174,67901,30037,13074,67377,29388,10169,66786,31066,9958,65763,29977,8492,65382,29882,8261,64300,28843,6836,63887,28804],["NCCOCCCC",1,11641,69071,29697,12115,69796,28524,13646,69932,28581,14359,69452,27710,11452,71183,28473,11764,72149,27326,11291,71602,25983,11086,73450,27634],["NCCOCCC",1,14134,70590,29625,15554,70802,29843,16391,69534,29617,17468,69592,29026,15770,71337,31277,17006,70731,31904,15885,72834,31244],["NCCOCCCNCNN",1,15909,68389,30094,16641,67131,29922,16557,66620,28488,17564,66230,27919,16105,66049,30869,16551,66157,32333,15628,65322,33245,15439,63960,32740,14269,63323,32692,13159,63918,33125,14205,62092,32193],["NCCOCCC",1,15362,66614,27903,15220,66138,26542,16052,67008,25593,16422,66569,24502,13763,66162,26083,13422,67516,25528,13533,65118,25033],["NCCOCCC",1,16354,68237,26008,17152,69116,25163,18587,68684,25292,19246,68433,24294,17062,70617,25564,17741,71472,24494,15610,71051,25711],["NCCOC",1,19070,68583,26523,20456,68179,26758,20765,66814,26133,21883,66578,25675,20744,68161,28255],["NCCOCCNCCN",1,19772,65922,26114,19935,64591,25525,20103,64741,24011,20717,63894,23358,18704,63715,25806,18876,62275,25417,19505,61353,26230,18499,61598,24305,19506,60172,25635,18902,60293,24466],["NCCOC",1,19535,65815,23460,19620,66081,22036,20990,66668,21728,21552,66408,20662,18520,67042,21614],["NCCOCCCC",1,21518,67463,22660,22842,68065,22499,23909,67003,22696,24842,66908,21906,23078,69182,23510,22448,70546,23249,23063,71550,24216,22704,70982,21825],["NCCOC",1,23785,66226,23773,24735,65150,24046,24728,64294,22787,25453,64598,21845,24288,64329,25246],["NCCOCCCNCNN",1,23894,63251,22781,23722,62327,21650,24882,62287,20647,25410,61209,20351,22389,62642,20943,22480,63076,19491,22474,61884,18550,22406,62297,17148,21382,62955,16602,20329,63280,17337,21406,63289,15315],["NCCOCCCCN",1,25265,63458,20132,26371,63616,19179,27687,62933,19620,28652,62868,18841,26639,65112,18937,26748,65552,17455,27767,64753,16636,27162,63449,16105,28154,62608,15374],["NCCOCCCCCCCO",1,27731,62443,20860,28919,61755,21388,28675,60243,21308,29561,59432,21601,29171,62148,22852,29124,63633,23124,30263,64330,23524,27935,64338,22996,30208,65690,23792,27869,65683,23257,29004,66358,23656,28919,67702,23925],["NCCOCCNCCNO",1,27452,59892,20918,27014,58506,20779,25979,58371,19655,26341,57769,18616,26410,58004,22103,27357,57190,22931,27168,56973,24280,28495,56533,22599,28150,56220,24744,28968,55939,23744,24832,58864,19820]]},"assembly":["A","B","C","D"]}]

const one=selector=>document.querySelector(selector)
const all=selector=>[...document.querySelectorAll(selector)]
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const engine=new Inertia()
const storeKey='glint-inertia.language'
const params=new URL(location.href).searchParams
let lang=params.get('lang')
if(!['ru','en'].includes(lang)) {
  try { lang=localStorage.getItem(storeKey) } catch {}
  if(!['ru','en'].includes(lang))lang=/^ru\b/i.test(navigator.language)?'ru':'en'
}
const tr=(en,ru)=>lang==='ru'?ru:en
const translations=all('[data-ru]').map(node=>[node,node.textContent])
const ariaLabels=all('[data-label]').map(node=>[node,node.getAttribute('aria-label')])
const rawTitle=[$('readingTitle').textContent,$('readingTitle').dataset.ru]
const rawText=[$('readingText').textContent,$('readingText').dataset.ru]
let assembled=params.get('view')==='assembly'
let focus='',yaw=0,pitch=0,playing=!reduced.matches,drag=null,visible=false,live=false
let frame=0,last=0
const spin=$('spin'),angle=$('yaw')
const style={hetero:false,flow:.55,ghost:.7,pixel:2,squares:.15,strength:.6,line:1.05}
const plates=entries.map((entry,i)=>{
  const unit=hemoglobinModel(entry,false)
  const whole=entry.id==='2HHB'?unit:hemoglobinModel(entry,true)
  const node=all('#models article')[i]
  const canvas=node.querySelector('canvas')
  return {entry,node,canvas,studio:node.querySelector('.caption a'),
    views:[unit,whole].map(model=>({model,view:plateView(model,whole)}))}
})
function replaceQuery() {
  const url=new URL(location.href)
  url.searchParams.set('lang',lang)
  if(assembled)url.searchParams.set('view','assembly')
  else url.searchParams.delete('view')
  history.replaceState(null,'',url)
}

function palette(model) {
  // A, C, E, G are the alpha chains. Generated symmetry mates keep the
  // parent chain letter, including A-2 and B-2 in 1OUT.
  const overrides={}
  for(const name of model.chains) {
    const alpha='ACEG'.includes(name[0])
    overrides[name]=focus&&focus!==(alpha?'alpha':'beta')?'#d2cdbd':alpha?'#32998b':'#e87549'
  }
  return {overrides}
}
function cameraFor(plate) {
  const wide=plate.model.chains.length===8
  const zoom=wide?1.36-.27*Math.abs(Math.sin(pitch)):plate.model.chains.length===2?1.01:1.10
  return {view:plate.view,x:0,y:0,yaw,pitch,zoom}
}
function studioLink(plate) {
  const url=new URL('../studio/',location.href)
  const q=url.searchParams
  q.set('pdb',plate.entry.id)
  if(assembled)q.set('assembly','1')
  q.set('render','glint')
  q.set('color','chains')
  q.set('lang',lang)
  // Studio v1 encodes only the display settings and camera in the hash.
  const extra={style:{...style,palettes:[palette(plate.model),{},{},{}]},
    camera:cameraFor(plate),layout:'single',track:'steady'}
  const bytes=new TextEncoder().encode(JSON.stringify(extra))
  url.hash='v1='+btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')
  plate.studio.href=url.href
}
function describe() {
  for(const button of all('[data-view]'))
    button.setAttribute('aria-pressed',String((button.dataset.view==='assembly')===assembled))
  for(const button of all('[data-chain]'))
    button.setAttribute('aria-pressed',String(button.dataset.chain===focus))
  for(const p of plates) {
    const n=p.model.chains.length
    const unit=tr('chains',n===8?'цепей':'цепи')
    p.node.querySelector('.caption b').textContent=n
    p.node.querySelector('.caption strong span').textContent=unit
    p.node.querySelector('img').alt=p.entry.id+' · '+n+' '+unit
    p.studio.setAttribute('aria-label',tr('Open in Studio','В студию')+' · '+p.entry.id)
    studioLink(p)
  }
  $('readingTitle').textContent=assembled?tr('Four chains per molecule','Четыре цепи в молекуле'):tr(...rawTitle)
  $('readingText').textContent=assembled?
    tr('Two α chains and two β chains form a tetramer. Each carries a heme that can bind one oxygen molecule. To show assembly 1, we add a copy of the trout pair, keep all four human chains and select one of the two goose tetramers.',
       'Две α-цепи и две β-цепи образуют тетрамер. В каждой цепи есть гем, способный связать одну молекулу кислорода. Для первой сборки мы добавили копию пары цепей у форели, оставили все четыре цепи у человека и выбрали один из двух тетрамеров у гуся.'):
    tr(...rawText)
}
function translate() {
  document.documentElement.lang=lang
  document.title=tr('Hemoglobin in three crystals','Гемоглобин в трёх кристаллах')+' · Glint Inertia'
  for(const [el,en] of translations)el.textContent=tr(en,el.dataset.ru)
  for(const [el,en] of ariaLabels)el.setAttribute('aria-label',tr(en,el.dataset.label))
  for(const el of all('.lang button'))el.setAttribute('aria-pressed',String(el.lang===lang))
  for(const el of all('.home'))el.href='../?lang='+lang
  one('.studio').href='../studio/?lang='+lang
  try { localStorage.setItem(storeKey,lang) } catch {}
  describe()
  playLabel()
}
function loadModels() {
  for(const p of plates) {
    Object.assign(p,p.views[+assembled])
    p.node.querySelector('img').src=p.entry.id+(assembled&&p.entry.id!=='2HHB'?'-1':'')+'.webp'
    const options={...finishDefaults(),...printProfile(p.model.atoms.length),...style,
      radius:1,relief:1,mode:'chains',palettes:readPalettes({palettes:[palette(p.model)]})}
    p.options=forPress(options)
    if(live)p.renderer.load(p.model,options)
  }
}
function reload() {
  try { loadModels() } catch { fallback() }
  describe()
  last=0
  wake()
}

function updateRange(input) {
  input.style.setProperty('--progress',100*input.value/input.max+'%')
  input.nextElementSibling.value=input.value+'°'
}
function playLabel() {
  const label=playing?tr('Pause rotation','Остановить вращение'):tr('Rotate models','Вращать модели')
  spin.setAttribute('aria-label',label)
  spin.title=label
  spin.querySelector('use').setAttribute('href',playing?'#pause':'#play')
  $('reset').title=$('reset').getAttribute('aria-label')
}
function play(value) {
  playing=value
  last=0
  engine.clear()
  playLabel()
  wake()
}
function wake() {
  if(live&&visible&&!document.hidden&&!frame)frame=requestAnimationFrame(tick)
}
function tick(t) {
  frame=0
  if(!live||!visible||document.hidden)return
  if(playing&&last&&t-last<31) { wake();return }
  if(playing&&last)yaw=(yaw+Math.min(t-last,94)*TAU/27000)%TAU
  last=t
  const lag=engine.sample(t/1000)
  const density=playing||drag?Math.min(1.45,devicePixelRatio):2
  try {
    for(const p of plates) {
      const w=Math.min(960,Math.max(4,Math.round(p.canvas.clientWidth*density)))
      p.renderer.resize(w,Math.round(.8*w))
      p.renderer.draw({...cameraFor(p),lag},p.options,true)
    }
  } catch { fallback();return }
  $('models').classList.add('live')
  angle.value=yaw===TAU?360:Math.round(((yaw/TAU%1)+1)%1*360)
  updateRange(angle)
  if(playing||engine.events.length)wake()
  else for(const p of plates)studioLink(p)
}
function fallback() {
  live=playing=false
  yaw=pitch=0
  focus=''
  $('models').classList.remove('live')
  one('.transport').hidden=true
  one('.fallback').hidden=false
  for(const b of all('[data-chain]'))b.disabled=true
  one('.hint').hidden=true
  loadModels()
  describe()
}
for(const button of all('.lang button'))button.onclick=()=>{
  lang=button.lang
  replaceQuery()
  translate()
}
for(const button of all('[data-view]'))button.onclick=()=>{
  assembled=button.dataset.view==='assembly'
  replaceQuery()
  reload()
}
for(const button of all('[data-chain]'))button.onclick=()=>{
  focus=focus===button.dataset.chain?'':button.dataset.chain
  reload()
}
spin.onclick=()=>play(!playing)
angle.oninput=()=>{
  play(false)
  yaw=+angle.value*TAU/360
  updateRange(angle)
}
$('reset').onclick=()=>{
  play(false)
  yaw=pitch=0
}
for(const p of plates) {
  for(const event of ['focus','pointerdown','click','contextmenu'])
    p.studio.addEventListener(event,()=>studioLink(p))
  const c=p.canvas
  c.addEventListener('webglcontextlost',fallback)
  c.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0||drag)return
    play(false)
    drag={x:e.clientX,y:e.clientY,yaw,pitch}
    c.setPointerCapture(e.pointerId)
  }
  c.onpointermove=e=>{
    if(!drag||!c.hasPointerCapture(e.pointerId))return
    const speed=4.2/c.clientWidth
    const next=drag.yaw+(e.clientX-drag.x)*speed
    const tilt=Math.max(-1.35,Math.min(1.35,drag.pitch+(e.clientY-drag.y)*speed))
    engine.update(performance.now()/1000,[(next-yaw)*18,(tilt-pitch)*18,0,0])
    yaw=next;pitch=tilt
    wake()
  }
  c.onlostpointercapture=()=>{
    drag=null
    engine.update(performance.now()/1000,[0,0,0,0])
    wake()
  }
}
document.addEventListener('visibilitychange',()=>{last=0;wake()})
reduced.addEventListener('change',()=>play(!reduced.matches))

// Project the real Cα traces along the twofold axis. In this specific
// projection a rigid turn about that axis is a rotation in the image plane.
const turn=$('turn')
let replay=0
function showRotation(degrees) {
  turn.value=Math.round(degrees)
  updateRange(turn)
  $('copy').setAttribute('transform','rotate('+degrees+')')
  $('copy').setAttribute('opacity',Math.min(1,degrees/40))
  const a=degrees*TAU/360
  $('arc').setAttribute('d','M0 -157 A157 157 0 0 1 '+157*Math.sin(a)+' '+(-157*Math.cos(a)))
}
function buildDiagram() {
  for(const [i,points] of symmetryDiagram(entries[0]).entries()) {
    const path=document.createElementNS('http://www.w3.org/2000/svg','path')
    path.setAttribute('d','M'+points.map(p=>p.map(x=>x.toFixed(2)).join(' ')).join('L'))
    path.setAttribute('stroke',i?'#fb9972':'#70d6ba')
    path.setAttribute('stroke-width','2.3')
    $('trace').append(path)
    $('copy').append(path.cloneNode())
  }
  showRotation(180)
  one('.turnTools').hidden=false
  turn.oninput=()=>{cancelAnimationFrame(replay);showRotation(+turn.value)}
  $('repeat').onclick=()=>{
    cancelAnimationFrame(replay)
    const start=performance.now()
    const step=t=>{
      const progress=Math.min(1,Math.max(0,(t-start)/2100))
      showRotation(90*(1-Math.cos(Math.PI*progress)))
      if(progress<1)replay=requestAnimationFrame(step)
    }
    replay=requestAnimationFrame(step)
  }
}
loadModels()
translate()
buildDiagram()
try {
  for(const p of plates)p.renderer=new Renderer(p.canvas)
  live=true
  loadModels()
  one('.transport').hidden=false
  new ResizeObserver(wake).observe($('models'))
  new IntersectionObserver(([event])=>{
    visible=event.isIntersecting;last=0;wake()
  }).observe($('models'))
} catch { fallback() }
})()
