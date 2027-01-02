#version 300 es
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
