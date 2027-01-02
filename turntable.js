// Assembled at build time from the same renderer, shaders and 1EMA coordinates
// as the studio. The landing page needs only one structure and the Glint pass.
(() => {
'use strict'
const shaders = {
  vert: {textContent: `#version 300 es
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
  frag: {textContent: `#version 300 es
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
  print: {textContent: `#version 300 es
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
const $ = id => shaders[id] || document.getElementById(id)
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

const lightNet = {"train":304,"test":32,"steps":1800,"mae":[0.04776608943939209,0.0317317396402359,0.053692594170570374],"constant_mae":[0.2650711238384247,0.23339685797691345,0.23999987542629242],"size":2029,"layers":[{"k":3,"c":6,"w":[-0.2214042,0.2714086,-0.0446075,0.336461,0.2930039,0.3201291,0.0076471,-0.1825878,0.2422356,0.2565193,-0.0225041,0.0799608,0.061156,-0.0823947,-0.1532384,-0.0099579,-0.0425867,0.060992,0.078177,0.022761,0.3429265,0.3446874,0.1520647,0.2185871,-0.3147635,0.2260646,-0.0948302,-0.2323378,-0.2932375,-0.0496694,-0.4419277,-0.2282641,0.0627799,-0.0605298,-0.3660939,0.1156119,0.2156262,-0.395292,0.0049418,0.2137902,0.3212444,-0.0825708,0.1324231,0.1469784,0.1115857,-0.4076242,-0.1647091,0.2141221,-0.1954641,-0.0694544,0.4951209,-0.3798469,0.0253335,0.0889477,-0.1839465,-0.0721175,-0.0164843,-0.1960291,-0.267819,-0.3325256,-0.0726894,-0.0020062,0.1033879,-0.4032464,0.0296635,0.0103249,0.0526648,0.132557,0.4368841,-0.3913647,-0.0116932,-0.3325045,-0.5922039,0.378744,0.0150943,-0.0476454,0.2658985,0.0345307,-0.5942488,-0.0755118,-0.1278632,0.4712606,-0.1286369,-0.1286247,-0.5444221,0.2171053,0.063122,0.2842739,-0.2694277,-0.0060215,0.0320881,0.5816719,0.2011088,0.0526952,0.006839,-0.2076591,-0.3544386,0.4862615,-0.0158323,-0.3330369,0.0124557,0.3098677,-0.061215,0.3944805,-0.0837261,0.0813215,0.10945,-0.4904043,0.3225288,0.0823032,0.3045222,0.0166328,0.3742852,-0.0185291,0.0171153,-0.0800533,0.0714648,0.2255172,0.4934452,0.4358658,-0.2843137,0.2014299,0.0801071,0.2247384,-0.3356751,-0.1103095,-0.2015277,-0.2284586,-0.0274993,0.120713,-0.3816269,0.0099107,-0.084709,-0.1657517,-0.1665305,0.3053538,-0.0341039,0.3968673,-0.00363,0.0743861,-0.1043969,0.0061218,-0.1768683,-0.0236083,-0.4879553,0.5362019,0.0551596,-0.2628476,0.4467543,0.1426004,-0.0531425,0.152352,0.0787668,0.2048338,0.3194971,0.4205817,0.0586549,0.3665031,0.2224099,0.1821721,0.0805018,0.2643431,-0.0954032,-0.1443568,-0.0572885,0.300503,0.0751486,-0.3828344,-0.237259,0.1835468,0.1149877,-0.2721767,-0.3412591,-0.417005,-0.3254052,0.0603784,-0.0648104,0.3161151,0.4449374,0.1598027,0.5409368,0.1899118,-0.208679,-0.2997268,-0.1413227,-0.0686262,-0.3412066,-0.1494836,0.1290436,0.0729711,0.2392768,0.0314749,-0.4220764,0.2429444,-0.0184686,-0.3766302,-0.3135217,0.112873,0.0939893,0.0079788,0.075873,-0.0303869,0.2786597,-0.2565105,-0.1315106,-0.1474695,-0.2488631,0.0190901,-0.0406354,-0.0015418,-0.018214,-0.0227207,-0.3383061,0.2162286,-0.0764048,-0.2700799],"b":[0.167744,-0.2043398,-0.0063703,0.0571403,-0.0012638,0.0766507]},{"k":3,"c":8,"w":[0.1280098,0.0081605,-0.3643192,0.1165597,-0.1909549,-0.3622767,-0.2180038,0.1297216,-0.2341476,0.1513066,0.3534696,0.0097326,-0.0563077,0.2326491,0.3210799,0.1689029,-0.0623794,0.0507115,0.0825005,0.2407571,-0.146622,0.1462999,-0.2103941,0.0401454,0.0303453,-0.1597635,-0.03225,-0.1866409,0.1145949,0.1645868,-0.0724025,0.1364322,0.1276583,0.1639378,-0.2069505,-0.1021506,-0.324642,0.1259381,-0.1653972,0.1759731,0.0678301,-0.2844009,0.0674138,0.2617066,0.1040401,-0.3271674,0.1606533,0.2211462,0.2712413,-0.1638825,-0.5238408,0.0451392,-0.0482259,-0.0501087,-0.0229189,0.2621429,-0.3426764,-0.0582737,0.0830831,0.1101912,-0.1181421,0.0161968,-0.0608614,-0.2148679,-0.3764603,0.1994624,-0.0805867,-0.126968,-0.0351083,-0.1953205,-0.1979283,-0.1120121,0.2796262,-0.4017212,0.0377959,-0.1338625,0.0553823,-0.0800527,0.1583045,0.0115418,0.0540046,-0.3972567,0.0069826,-0.2152192,-0.2471741,0.2613054,-0.1426136,-0.0319577,-0.0960723,-0.1565614,0.0762884,0.1134711,0.0086237,0.0818685,-0.1617119,-0.2656316,0.0847451,-0.0513744,-0.1140068,-0.3278468,-0.0421279,0.3355645,-0.2595986,0.204242,-0.0466115,0.2900282,0.2590197,0.3179423,-0.3647097,0.0438738,0.1791783,-0.3267243,0.155747,0.1357735,-0.1803376,0.020166,0.3260718,0.0538322,0.0686856,-0.2534363,0.1322825,-0.1092946,0.0358355,-0.1737863,0.5441321,0.1459057,-0.3987269,0.2261037,-0.043726,-0.0826562,-0.132821,-0.0379398,0.1313486,0.1052046,-0.2167155,0.0293827,0.2247491,-0.1045652,-0.2131449,0.0738837,-0.0193194,0.0390499,-0.0178168,0.0194007,0.0780676,0.1392117,0.1230953,0.0562011,-0.2514275,-0.0472082,0.2320157,-0.2218039,0.1721171,-0.2005182,0.423496,0.0016587,-0.2060641,0.1198688,-0.3981843,0.1643777,-0.1780734,0.2706915,0.1019243,-0.3950742,0.2281528,-0.3599726,-0.059914,0.0109289,0.0939117,0.2158029,-0.1301413,-0.1165659,0.1640773,0.2012063,0.0816622,-0.0862741,0.0869023,0.0575436,-0.0573,0.1243654,0.029638,-0.0521827,0.0639927,0.1605867,0.044818,-0.1950518,-0.0608501,0.2304161,-0.0559347,0.0506562,-0.1096311,-0.0342423,0.093087,0.1248602,0.2052332,-0.1337077,-0.172518,-0.1110701,-0.3646019,-0.0470482,0.0302658,0.0878013,-0.1266865,-0.2942659,-0.0915662,0.2225967,-0.0532088,0.3496621,-0.297694,-0.1743965,0.0512202,-0.3874715,-0.0059654,-0.1010506,0.102018,0.3210809,-0.1018891,0.1989013,0.1955479,0.1327358,-0.0831742,0.1369184,-0.0011742,0.1051097,0.1989501,0.175358,-0.0277057,-0.1751586,0.1220055,0.0766964,0.1879794,-0.0767188,0.0352645,0.0402898,-0.2090877,0.2734468,-0.2272432,-0.2380599,-0.0420571,0.0263061,-0.3946322,-0.1010206,-0.2937856,0.0131303,-0.2026067,0.1124576,-0.1251528,0.4945869,0.1258573,0.2800017,-0.3107786,0.2908782,-0.2424162,-0.1218713,0.2104932,-0.2005755,0.1408074,0.1270445,0.2388741,0.0995373,0.0695662,-0.0617614,0.279118,-0.2226367,-0.1685045,-0.1092979,0.0537999,-0.0861112,0.1258459,-0.0136926,-0.2756512,-0.0414101,-0.3377542,-0.2682454,0.2575275,0.0353328,-0.1471208,0.1517892,-0.5475608,-0.0055931,-0.2902672,0.051801,0.2256529,-0.2959474,-0.2288607,0.0429945,0.182175,-0.0278115,-0.1056096,-0.0219395,0.535099,0.3170445,0.4154189,-0.3143404,-0.0075019,-0.1970045,-0.221293,-0.3366854,-0.0639606,-0.1664283,-0.4122208,-0.0612642,-0.1609435,0.3117141,0.1152265,-0.2670794,-0.1140875,0.0486032,0.1181423,0.1015758,-0.1770756,0.0523829,0.0118864,0.2898101,0.0287933,0.0215699,-0.2879224,-0.1029546,0.3289703,-0.0082944,0.1044678,-0.1291925,0.1812604,0.4610009,-0.0989941,-0.2277911,0.0752627,-0.0423035,-0.1922925,0.0587334,-0.1371027,-0.1618587,0.0874528,0.040523,0.032419,0.2889113,-0.1850319,0.094724,-0.0511832,-0.0352695,0.3534169,-0.0940937,0.2173186,-0.142924,0.2329184,-0.3153509,-0.3661053,0.1426075,-0.4269148,0.2694888,-0.3400472,0.0783987,0.0894551,0.1069097,-0.0960587,0.3902797,-0.0284945,0.1596528,0.0671545,-0.2777341,-0.1825321,0.1621524,0.1444758,-0.1790647,-0.1580181,-0.0749703,0.1749863,-0.0878178,0.0378277,-0.1528222,0.3189015,0.1224259,0.2415902,-0.0422205,0.1827268,0.0696248,0.007091,0.1777338,0.0678705,-0.0374771,-0.1001344,0.0588544,-0.2387282,-0.0097196,-0.2722794,-0.0712856,0.4526593,0.2531504,-0.1186094,0.0178873,0.0961723,0.0235768,0.1613341,0.1172908,-0.1881548,0.2169152,0.0983231,0.0045156,0.214853,-0.1581209,0.3901139,-0.1507562,0.0001764,-0.1957047,0.1589626,-0.071354,0.2194414,-0.1640711,-0.0163189,0.1689171,-0.0532981,0.2142384,-0.1336093,0.1375131,0.2195015,-0.0653554,-0.3124527,-0.2120757,-0.1281343,0.058723,0.0149798,0.0387923,-0.2719201,0.0723234,0.0067908,0.1884561,-0.000135,-0.1723472,-0.3385347,-0.2209652,0.1090211,0.0914026],"b":[-0.0005727,-0.0027544,-0.1563246,0.0284626,0.364886,0.0320577,0.0455085,0.0941473]},{"k":3,"c":8,"w":[0.2089079,-0.0051837,-0.1190693,0.1547903,-0.0389943,0.2556353,0.3603385,-0.1507726,0.2465455,0.3131071,-0.0693454,0.0589865,0.2299938,0.0442478,-0.0650968,-0.1021421,0.1084436,-0.090908,-0.1966032,-0.3397995,0.0143472,0.3053024,0.2538504,-0.0374914,-0.0197917,0.2662425,-0.1580652,-0.0495754,0.0883702,-0.2011475,0.2437206,-0.0688918,-0.0331689,-0.220952,0.0397051,0.0867127,0.4062611,0.0684316,0.054861,0.1031489,-0.1363665,0.0611437,0.0217362,0.0749429,-0.1294626,-0.1343119,0.3381435,-0.1678924,0.4091785,0.1673023,-0.446295,0.150434,-0.092418,0.2877473,-0.3666281,-0.3003953,0.0558439,0.0210011,-0.296282,-0.2523619,0.1130201,-0.1238563,0.0116902,0.001615,0.1261115,-0.2529001,-0.3732778,-0.1780407,-0.2143514,-0.1138614,0.3216463,0.095913,0.2562222,0.2717108,0.2007085,-0.1706199,-0.1388817,0.0477991,0.01572,0.1614111,0.0347749,-0.0367588,-0.1802343,-0.1429795,-0.2322851,0.2259207,-0.2881864,0.2112559,0.2609746,0.169947,-0.0344565,-0.388847,-0.0035322,-0.022997,0.141986,-0.0471335,-0.0923665,0.1685998,-0.030536,0.0955458,0.1223311,-0.1564808,-0.243684,0.3175958,0.0953341,0.2469183,0.1455197,-0.0540889,0.113088,-0.1802914,-0.103709,-0.0848726,0.4101623,0.0797207,0.1628439,-0.3732238,0.2137969,0.5710668,-0.2965204,-0.1106075,0.0210381,0.1281962,-0.4322936,0.1227151,0.3159343,-0.0488657,-0.0099294,0.1316138,0.2603276,-0.0842315,0.048778,-0.0688573,0.0166347,0.1283318,0.144926,0.0762304,0.2546673,0.2363268,0.1714602,-0.0233925,0.2392864,0.2401269,0.0042838,-0.0082475,0.1184894,-0.0463854,-0.2864081,-0.2995473,0.0686367,0.1497527,0.232605,0.1888607,0.1288451,-0.0031495,-0.0682961,-0.0158277,-0.1616177,-0.2264198,-0.2420585,0.051709,-0.2906622,0.1767064,0.3514208,0.3361468,-0.1518255,-0.1643004,-0.1071623,0.249247,0.0483679,0.2216264,0.0655513,-0.0945094,-0.1034214,-0.1029764,0.1073361,-0.0014387,-0.0749029,0.3548347,0.5685974,-0.607083,0.0460987,0.3019768,0.369289,0.0730474,0.4140517,-0.0548518,-0.4843231,0.0995808,0.1206727,0.3702303,0.0287266,0.0847857,0.3488482,-0.2143055,-0.2221493,0.0755316,-0.1666725,-0.0083229,0.154305,-0.2114435,0.0073031,0.222701,0.06775,-0.4807962,0.2227445,0.1279816,0.0413251,0.1679017,0.1596616,0.2862006,-0.2522736,-0.2027182,-0.0424968,-0.0529575,0.4089063,0.0328742,0.0584524,0.0033313,-0.1868681,-0.0953705,0.1816826,0.1339699,0.2821226,-0.1092944,0.3908712,-0.2325672,-0.0586002,0.1717899,0.2387981,0.0979824,0.0183737,0.1920859,-0.305425,-0.2846349,0.1415682,0.2007676,0.2306927,0.3123819,-0.2445008,-0.1890932,0.3112082,0.2199898,-0.0529428,0.2934878,0.0169987,-0.0952864,-0.306468,0.0819385,-0.0625269,0.1146071,-0.3277667,-0.1548214,0.1595457,-0.2343392,-0.29852,-0.2176762,0.218283,0.0927614,-0.2069121,-0.0481977,-0.2254321,0.2160374,0.2250553,-0.0325439,0.2436683,0.0964636,-0.2426666,-0.3122805,0.1540854,0.0358109,-0.3008306,-0.0831566,0.1497509,-0.3021975,-0.4392552,-0.3211545,-0.1971073,0.1133945,0.3816807,-0.1576781,0.1282855,0.1839604,-0.0348251,0.046849,0.1786421,-0.0056342,-0.0858566,0.0188365,0.1376239,0.0169215,-0.4220693,0.3868405,0.1640715,0.3039021,0.3154873,0.4662917,0.0904454,-0.0146912,0.0506756,-0.1969733,-0.1256606,-0.318577,-0.0540988,-0.2771246,0.5948141,0.0860193,-0.1321047,-0.0641687,-0.0081106,0.19887,-0.7907646,0.1500297,-0.1059202,-0.0856132,-0.5035291,-0.2286291,-0.1397741,-0.2292995,-0.4505576,0.0670522,0.1277769,-0.3709199,-0.0453278,-0.1533996,0.2976823,0.067929,-0.0298759,-0.3239065,0.190769,-0.0170423,-0.3021942,-0.2647989,0.1281981,0.1198651,-0.235925,0.0089356,0.427408,-0.1707412,-0.1238017,-0.1705218,0.0129871,0.2389321,0.182493,0.0711809,0.0241349,0.0747551,0.0518944,0.1411947,-0.0946839,-0.1382607,0.0893655,-0.1522935,0.0025351,-0.196191,-0.1072828,0.3833267,0.2293217,-0.0910862,-0.0765551,0.1577587,0.0526127,0.0961651,0.0334365,-0.0471445,0.0450129,-0.502666,0.0338645,0.0881078,0.099025,0.0755518,0.4099958,-0.4896285,0.1396474,0.1134579,0.0028504,-0.1184859,-0.0645904,0.17308,-0.3995651,-0.0725251,0.2825093,0.2156508,-0.0232181,-0.0749024,0.3190461,-0.0374386,-0.2113786,-0.1658626,0.0761413,-0.2939022,-0.0334094,-0.2034207,-0.1335618,0.2861569,0.0513059,0.0687477,0.1241963,-0.2199816,0.1563216,0.0432446,0.1391492,-0.0008835,-0.0323894,-0.0148672,0.1479312,-0.1203844,0.2270582,-0.1943555,0.0150092,0.0953496,0.2109267,0.0199227,-0.1688531,-0.047257,-0.0979346,0.1177347,0.1698706,-0.0351038,0.2243158,0.1237335,0.2362613,-0.2772255,0.0298303,0.1539591,0.0557066,0.1815648,0.1726494,0.0461731,0.1272777,-0.1872819,0.1537278,-0.13123,0.2334365,0.0082769,0.0599007,0.0430961,0.1322723,-0.1545002,-0.1186216,-0.0070953,-0.1125085,0.100952,-0.041366,0.2618124,-0.156087,-0.0399645,-0.2000916,0.1578449,0.2139891,-0.3572027,-0.1346394,-0.0938868,0.0140647,0.0553853,0.073371,-0.1094922,0.1265159,0.2554559,-0.0495107,0.1173761,-0.1007444,2.88e-05,-0.153943,0.1965592,0.1861559,-0.0392263,0.1889808,0.1159145,-0.0158439,-0.3635336,0.0358466,-0.3668625,-0.2004786,-0.0540767,-0.1178976,-0.0027499,-0.0641067,-0.0889017,0.1158952,0.1340443,0.05801,0.2063123,0.1663178,0.3981559,0.191959,0.0643594,0.0191374,0.1564785,-0.1616396,0.1410749,0.0017984,0.0914429,-0.0922964,0.0542012,-0.0393866,0.0098507,0.0646436,-0.1551549,-0.0877037,-0.0512697,0.071592,0.0395526,-0.19601,0.0152734,-0.2271169,-0.0647407,-0.1220165,0.2358008,0.3593013,-0.15934,-0.1921765,-0.0182595,0.0007441,0.1668724,0.0877711,-0.3943889,-0.1741102,0.1966974,0.001804,0.0264001,0.1991032,0.2462101,-0.1206882,-0.1717733,0.2304148,0.0562322,-0.0179324,-0.0161474,0.0477006,-0.2503675,-0.1469509,0.0836397,-0.1014859,0.2152705,0.0909943,0.0273991,0.1493505,0.0967603,-0.4122487,-0.12444,-0.2806887,0.2022398,-0.2031171,0.034107,0.1930703,0.5869716,0.0977535,0.2844584,0.1675453,0.1168009,-0.0328721,0.1809648,0.0123009,-0.2800159,0.1632661,-0.1115483,0.0523999,0.2464643,0.1603977,0.0801117,0.032123,-0.1475862,0.0154766,-0.0936745,0.3975942,0.2288067,0.1920529,-0.10445,-0.0214936,0.0434659,-0.352457,-0.1251964,0.1202168,0.2408595,-0.0683291,0.1162043],"b":[0.0932115,0.0814844,-0.0377786,0.108749,0.1740615,-0.0295952,0.0994422,0.0565646]},{"k":3,"c":6,"w":[0.0682913,-0.1121224,0.007943,-0.2785551,0.1772982,0.0741788,-0.1111209,0.0122893,-0.0472479,-0.0702449,0.0189591,0.0179,-0.2649013,-0.1035966,-0.0177061,-0.0481727,-0.1597826,-0.063119,0.231013,0.1638503,0.1231606,0.1039667,0.140573,0.1532709,-0.0594034,-0.0659992,0.0101998,-0.1223702,-0.0970926,-0.1973471,0.1124572,-0.3237575,0.0836558,0.142955,-0.0513535,0.0513888,-0.1341401,-0.2074682,0.0557763,-0.1442927,0.057813,-0.18474,-0.0190834,0.0693502,-0.1159433,0.3358526,-0.0022641,0.123351,-0.1555947,0.1163936,0.2808869,-0.0909642,0.1071827,0.2224642,0.2634194,0.1015061,0.0559621,-0.018635,0.3335817,0.0436925,0.078776,-0.2519723,0.0009828,0.0035925,-0.2022825,-0.0496221,-0.0335973,0.2600852,0.0120842,0.0537891,0.128897,-0.1168702,0.118248,-0.0103681,0.1064413,0.1717483,0.0183958,-0.1236866,-0.1087656,-0.3588086,-0.1849645,-0.2248696,-0.1475117,-0.124408,0.174682,0.1162796,0.2247347,0.0684203,0.2054155,-0.2701489,0.0054784,-0.1642433,-0.0906795,0.0194851,0.1272121,0.0273434,-0.2213029,-0.1064138,-0.1526537,-0.063071,-0.1281354,-0.0359687,-0.0160186,-0.0340101,-0.0889921,0.1595155,-0.0349959,0.1798549,0.429636,0.1859296,-0.1537613,-0.0809769,0.0357946,-0.1012071,-0.2775272,-0.0782096,0.0487815,-0.1007487,-0.1231492,0.0593398,0.0258368,-0.2430861,0.0537474,-0.3165046,-0.0979769,-0.2410595,-0.0193093,0.118464,0.0383294,-0.0803663,-0.0587523,0.0851736,0.1535044,0.2346524,0.1119819,-0.0174902,0.1444699,0.1103257,-0.0490329,0.1703202,0.1292641,0.0587283,-0.0832945,-0.1392177,-0.0132367,-0.1090281,0.105739,0.2219416,-0.0216738,0.0488151,-0.0388211,-0.0894177,-0.0929954,0.0393972,-0.050009,-0.0421824,0.0660434,-0.2279999,0.0725361,0.0148794,0.2595909,-0.4191195,0.2036139,-0.1102468,-0.0532453,0.0588635,-0.123429,0.0377947,0.1546288,0.0762058,0.0172822,0.1838519,0.0216089,-0.0023079,-0.1743204,-0.1482444,-0.0006825,0.0883526,-0.1383392,0.1617016,-0.3074022,0.2556968,-0.2252925,-0.0413777,-0.0457238,0.2413923,-0.1307401,0.0470026,-0.1611353,0.1761669,-0.0013078,-0.1751515,0.0974051,-0.0035908,0.3226652,-0.2761128,0.1031585,-0.1151617,0.0242032,0.0559102,-0.1009354,0.1830402,0.2359136,0.082415,0.1000997,-0.3820536,0.117699,-0.1493513,-0.0465251,-0.189357,-0.0273517,-0.05843,-0.0601743,0.0634987,-0.1692202,0.0348972,0.0484249,0.0738443,0.2908482,0.1004758,0.0250553,0.302548,-0.1694877,0.1752874,0.076366,-0.0331993,0.0361033,-0.0359328,-0.1454305,-0.1497942,-0.0943124,0.0606716,-0.1637289,-0.138708,-0.1304367,-0.1258892,-0.0147349,0.1848434,0.0659413,-0.0563045,0.0079741,-0.1494677,-0.1213419,-0.0036209,-0.075454,-0.1211319,0.036294,-0.0196164,0.1340038,-0.0220904,-0.094407,0.0529635,0.0549014,0.0395199,0.0543011,-0.2717547,0.093096,0.0519702,0.0849889,0.1189675,0.1023808,0.1670952,-0.2579723,0.0555195,-0.0405652,-0.0296465,-0.217514,-0.0970222,-0.1586369,-0.0148731,-0.0280568,-0.0420054,-0.1303808,0.0772873,-0.0062433,-0.1190176,0.3050108,-0.0913019,0.0310041,-0.0243035,-0.0601176,-0.1301715,-0.0782546,0.0891628,-0.0774938,0.034902,0.0560844,-0.2250386,0.0490852,-0.2988408,-0.1966026,-0.062918,0.0097733,-0.1109861,0.1048581,-0.0931584,0.0695033,0.0958583,-0.0591655,0.1062056,-0.0014129,0.1088929,-0.216348,0.16836,-0.1296783,0.1100172,0.0024135,0.2189905,0.1642162,0.1529773,-0.114675,0.112352,0.0699195,-0.1689526,-0.1269169,0.0327521,-0.15578,-0.0340122,0.0534724,0.34635,0.1976922,0.0040848,0.0893,-0.1185485,0.0677581,-0.2354757,-0.0831458,0.0373315,0.0453257,-0.2209262,0.0752978,-0.3718599,-0.0278944,-0.1236953,-0.1525247,-0.0242541,0.0825003,-0.0121642,-0.165748,-0.2477578,-0.103026,-0.4150659,-0.0558672,0.086906,-0.0861524,-0.0294406,-0.0970545,-0.1058941,-0.0979565,-0.2510903,0.078761,-0.1740828,-0.350582,-0.1555571,-0.0633919,0.0800427,0.1069286,0.1064054,0.1580648,0.0461016,-0.1757678,0.2096864,0.0476798,-0.0484946,0.1208204,0.089822,0.1719444,0.1659732,-0.0189668,-0.1526763,0.0297175,-0.3320712,0.0186418,-0.3025703,-0.0669359,-0.3301425,0.0120577,-0.2507289,-0.1500623,0.1754622,-0.1341929,-0.0612319,-0.0105537,0.1257626,-0.0154793,0.173783,0.1132809,0.156546,-0.1601906,0.2034011,-0.0653723,0.1938641,0.3216703,-0.1691881,0.0824254,0.2768114,-0.0912333,-0.3113517,-0.0381366,0.089188,-0.1399138,-0.228337,-0.0165406,0.0974695,-0.0639426,0.0514739,0.0579895,-0.0906122,0.0268089,-0.2829426,-0.0675532,0.1203405,0.0697542,-0.3233207,-0.1510292,-0.3384695,-0.0997265,-0.2882595,-0.2377136,-0.1593991,0.104892,0.0625136,0.0555268,0.063718,0.0203933,-0.2107304,-0.035947,-0.0831913,-0.0392547,-0.0373045,-0.0747987,-0.0003185,-0.2493149,-0.075377,-0.0211232,-0.1421148,-0.1074606,-1.77e-05,-0.1128497,0.0250186,0.2514176,-0.0108811,-0.2794384,-0.1376382,0.0929454,0.065749,-0.0697233,-0.1904745,-0.0899547,-0.0270351,-0.0740034,0.0144254,0.1267577,0.0754295,-0.0446462,-0.1103787,0.018428,-0.3236892,-0.0566797,-0.1654059,0.0165561,-0.2130908,-0.1537719,0.1224862,0.0907735,-0.0144712,-0.069624,0.0754161,-0.0829831,0.4272358,0.1594739,-0.071147,-0.0569096,0.2475598,0.2626816,0.395539,-0.0233749,-0.0072653,-0.050945,-0.1178847,-0.1029581,-0.0982083,-0.1665399,0.2586987,-0.3248836,0.0350227,-0.02568,-0.2001245,0.0486624,0.0462163,-0.0197099,0.0060971,-0.0407356,-0.1753606,0.1954861,0.0282973,0.1967024,-0.3687262,0.1631659,-0.1411493,-0.0951218,-0.1410127,-0.0487584,0.2589117,0.0877283,0.0659921,0.1033604,-0.3078333,0.2862639,-0.038919,-0.1616122,0.0464578,0.0796538,-0.0436794,0.1467548,0.0784875,-0.1855236,-0.1159186,0.0328915,0.0840013,-0.0213958,0.1812032,-0.1402824,-0.1059251,-0.1633103,-0.1254647,-0.031804,0.1096544,0.0796462,-0.015897,-0.1315863,0.0015649,0.0140252,-0.0500326,-0.0103887,0.1653984,-0.1380672,0.2254683,-0.2309298,-0.1536666,0.014761,-0.0612222,0.066832,-0.0883702,-0.0328011,-0.1661184,-0.1298156,0.0550485,-0.1182847,-0.0571672,-0.1287477,-0.0875274,0.1230348,-0.0097932,-0.0521212,-0.1451163,-0.1758002,0.2136789,0.2166503,0.2408163,0.1904206,0.074719,-0.0721927,-0.1119983,0.0781689,-0.0667782,0.0074619,0.1700431,-0.0616434,0.0201942,0.1201122,0.5547228,0.1501243,0.0644399,0.1805636,0.0587957,0.0663999,-0.2783453,-0.0950863,-0.0383969,0.1549765,-0.1789959,0.0810638,-0.1089087,-0.1851858,-0.2703686,-0.0077866,0.1444354,0.1533165,-0.0684234,0.0090808,-0.1744196,-0.0961561,0.0316691,0.1187561,0.2512672,0.0233266,0.0684778,-0.068004,-0.1293713,-0.2348439,-0.0536333,0.0620687,0.2285498,-0.0938817,0.0360671,-0.0893204,-0.0312959,-0.0220166,0.1668173,-0.0636084,-0.111173,-0.0630615,0.0239131,0.0934229,-8.89e-05,-0.1160537,-0.0044706,0.0634933,-0.0139259,-0.1905721,-0.0108476,0.0697536,-0.0195029,-0.0290198,-0.4971414,-0.1250296,-0.0361173,0.0324965,-0.2879491,-0.108278,0.0825107,0.0429825,0.1249726,-0.0706005,-0.0705754,0.0684523,0.1046534,0.1947529,-0.0232494,-0.105801,0.2667958,0.0911842,0.1782364,0.1042417,0.0856598,0.0877675,0.1537064,-0.0727979,-0.1060406,-0.1692675,0.0269572,-0.1166376,0.0925575,0.0434024,0.2355343,0.2065867,0.0444252,0.0689227,-0.1165302,0.040724,-0.1807997,-0.0049996,0.1345187,0.0044163,-0.2768069,-0.1147278,-0.2205677,-0.3192529,-0.0553302,-0.1016054,-0.0268066,0.0680375,0.0417464,0.0104865,0.0831799,0.1681172,0.0912159,0.0921895,-0.0096005,0.0171355,-0.007896,0.0809124,-0.1335963,-0.2012406,-0.0318869,0.1340167,-0.1831887,-0.1414675,0.0423393,-0.0613936,-0.0567162,-0.1240613,0.3467575,0.119708,0.0268471,-0.0144027,0.1354068,0.1271978,-0.2950492,0.1104458,0.0541965,0.007545,-0.0747629,0.2916815,0.1626566,-0.1459921,-0.0118355,-0.1333893,-0.1736893,0.0962474,-0.1760369,-0.0575348,-0.0966761,0.0326115,-0.000671,0.2039569,-0.2269283,-0.2452345,0.0264172,-0.1430398,0.1567121,0.0695082,0.1199793,-0.0464984,0.1784631,-0.0261996,0.1349405,-0.0035459,-0.1024649,-0.0511646,0.1015802,0.1608377,0.0323223,-0.1097433,-0.0375108,-0.0691031,0.0894525,-0.0110984,0.1693089,-0.0362554,-0.1441714,-0.0743115,0.1907461,-0.1085919,-0.0774732,0.0353064,0.1385396,0.0064849,-0.1517879,-0.1371087,-0.3121659,-0.1470478,0.0084904,0.0198216,-0.0084125],"b":[-0.032348,0.0170733,-0.0760509,0.1793905,-0.1197174,-0.1251408]},{"k":1,"c":3,"w":[-0.4943588,0.2744475,-0.1449009,-0.1288931,0.5998851,-0.9035633,-0.8041573,-0.2344899,-0.7146798,-0.1785697,0.3269441,0.0583907,-1.4861146,-0.5058183,0.1789814,0.466833,-0.8291488,-0.3741397],"b":[0.0014624,0.0245987,-0.1152785]}]}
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

// Each residue lists a colour group followed by element and XYZ in 0.001 Å.
// Build a display model using the same centres and radii as a PDB import.
function readReference(entry){
  const atoms=[];
  entry.rows.forEach((row,res)=>{
    for(let i=1;i<row.length;i+=4){
      const element=row[i],xyz=[row[i+1]*.001,row[i+2]*.001,row[i+3]*.001];
      atoms.push({xyz,element,radius:radii.get(element)||1.7,res,slot:row[0]});
    }
  });
  const model=centreModel(atoms,[],entry.rows.length);
  model.galleryID=entry.id;
  return model;
}

function frameModel(data,n,extent,view,radius=1){
 // A fixed camera for a full turn. The envelope of each atom's horizontal
 // orbit encloses every intermediate angle, even between animation frames.
 let rad=0,bottom=Infinity,top=-Infinity;
 for(let j=1;j<=n;j++){
   const k=j*16,r=data[k+3]*radius,p=c=>data[k]*view[c]+data[k+1]*view[c+3]+data[k+2]*view[c+6];
   rad=Math.max(rad,Math.hypot(p(0),p(2))+r);
   bottom=Math.min(bottom,p(1)-r);top=Math.max(top,p(1)+r);
 }
 const units=.449/Math.max(rad,(top-bottom)*.5);
 return {view,zoom:units*extent/.417,x:0,y:-.5*(top+bottom)*units,pitch:0,yaw:0};
}


// Both the plugin and standalone HTML use a single renderer and one camera.
// Palette banks follow the user between structures. A source change does
// not alter the selection or coordinates in PyMOL.
let collection=[],molecules=[],initialScene,imported,reference=null,grouping='segments',galleryMode='reference';
function galleryProfile(n){
  const values=printProfile(n);
  for(const k of [...keys,'lighting'])delete values[k];
  return values;
}
let sceneDetail=null,previousProfile=null;
function fitGallery(count,first){
  const next=galleryProfile(count);
  if(first){
    sceneDetail=Object.fromEntries([...Object.keys(next),'period'].map(k=>[k,opt[k]]));
    opt.period=8;
  }
  // Update size-dependent defaults without discarding edited sliders.
  for(const [k,v] of Object.entries(next)){
    if(first||opt[k]===previousProfile?.[k])opt[k]=v;
  }
  previousProfile=next;
}
function sources(){
  const select=$('protein'),previous=select.value;
  select.replaceChildren();
  if(initialScene)select.append(new Option(initialScene.name,'initial'));
  if(imported)select.append(new Option(imported.name,'file'));
  const group=document.createElement('optgroup');
  group.label=tr('Proteins','Белки')+' · '+collection.length;
  for(const [i,p] of collection.entries()){
    group.append(new Option(String(i+1).padStart(2,'0')+' · '+p.id+' · '+galleryName(p.name),String(i)));
  }
  if(molecules.length){
    const small=document.createElement('optgroup');
    small.label=tr('Small molecules','Малые молекулы')+' · '+molecules.length;
    molecules.forEach((m,i)=>small.append(new Option(moleculeName(m.name)+' · '+formulaText(m.formula),'mol'+i)));
    select.append(small);
  }
  if(collection.length)select.append(group);
  if(previous)select.value=previous;
  const count=collection.length+molecules.length;
  $('prev').hidden=$('next').hidden=!count;
  $('sourceLabel').textContent=count?tr('Gallery','Галерея')+' · '+count:tr('Source','Источник');
  $('sources').hidden=!count&&!(initialScene&&imported);
}
function formulaText(formula){
  return formula.replace(/\d/g,n=>'₀₁₂₃₄₅₆₇₈₉'[n]);
}
let moleculeMode='element';
function pickSource(value,saved=null){
  const source=value==='file'?imported:value==='initial'?initialScene:
    value.startsWith('mol')?moleculeScene(molecules[+value.slice(3)]):null;
  const data=source?.print?null:source;
  if(data)prepareMolecule(data);
  const wasSmall=!!scene?.small,small=!!data?.small;
  const resume=playing;
  pause();
  if(reference)galleryMode=opt.mode;
  else if(scene&&!wasSmall)grouping=opt.mode;
  if(wasSmall)moleculeMode=opt.mode;
  if(saved){
    opt=saved.options;
    $('layout').value=saved.layout;
    $('track').value=saved.track;
  }
  if(data){
    if(!saved&&!opt.profiles){
      if(reference&&sceneDetail)Object.assign(opt,sceneDetail);
      opt.mode=small?moleculeMode:grouping;
    }
    reference=null;
    setScene(data,!!saved);
  }else{
    const entry=source?.print||collection[Number(value)];
    if(!entry)return;
    const first=!reference;
    reference=entry;
    scene={name:entry.id+' · '+entry.name,view:entry.view};
    model=readReference(entry);
    if(saved){
      sceneDetail=null;
      previousProfile=galleryProfile(model.atoms.length);
    }else if(!opt.profiles){
      opt.mode=galleryMode;
      fitGallery(model.atoms.length,first);
    }
    updateGrouping(false);
    reload();sync();resetView();
  }
  $('protein').value=value;
  if(saved?.camera){
    const {fit,...camera}=saved.camera;
    Object.assign(pose,camera);
    if(reference&&fit)Object.assign(renderer.fit,fit);
  }
  if(resume&&!saved)start();
}
function stepSource(step){
  const value=$('protein').value;
  if(molecules.length&&(value.startsWith('mol')||!collection.length)){
    const index=value.startsWith('mol')?+value.slice(3):step>0?-1:0;
    pickSource('mol'+((index+step+molecules.length)%molecules.length));return;
  }
  if(!collection.length)return;
  const index=reference&&value!=='file'?Number(value):step>0?-1:0;
  pickSource(String((index+step+collection.length)%collection.length));
}
function updateGrouping(hasPyMOL){
  for(const item of $('mode').options){
    item.disabled=item.value==='pymol'?!hasPyMOL:item.value==='reference'?!reference:
      item.value==='chains'?!!(reference||scene.small):item.value==='segments'&&!!scene.small;
  }
  $('structure').hidden=!!reference||!!scene.small;
  if(opt.profiles){
    const modes=availableModes();
    for(const row of [opt,...opt.profiles])resolveMode(row,row,modes);
  }
  if($('mode').querySelector('[value="'+opt.mode+'"]').disabled)opt.mode=reference?'reference':scene.small?'element':'segments';
}
function mountSources(){
  molecules=JSON.parse($('molecules').textContent);
  collection=JSON.parse($('library').textContent);
  const data=JSON.parse($('data').textContent);
  initialScene=data?.pdb?{...parsePDB(data.pdb,data.name),view:data.view}:data;
  sources();
  $('protein').onchange=e=>pickSource(e.target.value);
  $('prev').onclick=()=>stepSource(-1);$('next').onclick=()=>stepSource(1);
  $('layout').onchange=()=>{
    const leavingRibbon=opt.press===3&&$('layout').value!=='single';
    if($('layout').value!=='single'&&![1,2].includes(opt.press))setFinish(opt,1);
    if($('layout').value==='light')opt.autoML=true;
    if(leavingRibbon)reload();else refreshModel();
    sync();
  };
  for(const i of [0,1])$('pane'+i).onclick=()=>choosePress(i+1);
  $('angle').oninput=e=>{
    if(!pose)return;
    pause();response.clear();pose.yaw=+e.target.value*TAU/360;wake();
  };
  window.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.altKey||e.metaKey||e.target.closest('button,input,select,summary,dialog')||$('download').open)return;
    if(e.key==='ArrowRight')stepSource(1);
    if(e.key==='ArrowLeft')stepSource(-1);
  });
  if(initialScene)pickSource('initial');
  else if(collection.length){
    opt.press=1;$('layout').value='duet';pickSource('0');
    if(!window.matchMedia('(prefers-reduced-motion: reduce)').matches)start();
  }else if(molecules.length)pickSource('mol0');
  else updateCaption();
}
function paneOptions(o,layout){
  if(layout==='duet')return [forPress(o,1),forPress(o,2)];
  const current=forPress(o);
  if(layout==='light')return [{...current,autoML:false},current];
  return [current];
}
function layoutLabels(){
  const layout=$('layout').value,dual=layout!=='single';
  $('canvas').hidden=dual;$('pair').hidden=!dual;
  $('stage').classList.toggle('dual',dual);
  if(!dual)return;
  for(const [i,o] of paneOptions(opt,layout).entries()){
    const name=o.press===1?'Riso':'Raster · '+$('rasterLight').options[2-o.rasterLight].text;
    const label=layout!=='light'?name:i===0||!o.autoML?
      tr('No correction','Без коррекции'):tr('Correction','Коррекция')+' '+$('lightingVal').value;
    const button=$('pane'+i);
    button.textContent=label;button.disabled=layout==='light';
    button.setAttribute('aria-pressed',String(layout==='duet'&&o.press===opt.press));
    $(i?'right':'left').setAttribute('aria-label',label);
  }
}
function drawStage(moving){
  const layout=$('layout').value,options=paneOptions(opt,layout);
  const c=$('viewport'),w=c.clientWidth,h=c.clientHeight;
  const angle=pose.yaw===TAU?360:((pose.yaw*360/TAU)%360+360)%360;
  $('angle').value=angle;$('degrees').value=Math.round(angle)+'°';
  if(layout==='single'){
    const ratio=Math.min(2,Math.max(moving?1:1.55,devicePixelRatio),(moving?1100:1750)/Math.max(w,h));
    renderer.resize(Math.max(1,Math.round(w*ratio)),Math.max(1,Math.round(h*ratio)));
    renderer.draw(pose,options[0]);return;
  }
  const pair=$('pair'),style=getComputedStyle(pair);
  const side=Math.max(1,Math.floor(Math.min((pair.clientWidth-2*parseFloat(style.paddingLeft)-parseFloat(style.columnGap))/2,
      pair.clientHeight-parseFloat(style.paddingTop)-44)));
  pair.style.setProperty('--side',side+'px');
  const size=Math.max(128,Math.min(moving?732:1350,Math.round(side*Math.min(2,devicePixelRatio))));
  renderer.resize(size,size);
  for(const [i,o] of options.entries()){
    const pad=$(i?'right':'left');
    if(pad.width!==size||pad.height!==size){pad.width=size;pad.height=size;}
    renderer.draw(pose,o);
    pad.getContext('2d',{alpha:false}).drawImage(renderer.canvas,0,0);
  }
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


const entry = {"id":"1EMA","name":"GFP","view":[-0.6264676,0.325256,-0.708341,-0.7739169,-0.367627,0.5156575,-0.0926847,0.87124,0.4820275],"rows":[[0,"N",28888,9409,52301,"C",27638,10125,52516,"C",26499,9639,51644,"O",26606,8656,50915,"C",27783,11635,52378,"O",27690,12033,51012],[0,"N",25418,10403,51731,"C",24141,10191,51036,"C",24214,10266,49497,"O",24107,9258,48774,"C",23127,11240,51521,"C",21768,10697,51949,"C",20681,11781,51987,"C",20711,12655,53243,"N",20816,14103,52953],[0,"N",24318,11495,49015,"C",24297,11798,47605,"C",25425,11206,46796,"O",25234,10923,45619],[1,"N",26606,11082,47420,"C",27821,10598,46726,"C",27523,9590,45616,"O",27850,9803,44444,"C",28873,10053,47718,"C",30337,10461,47425,"C",31311,9584,48170,"O",31508,9677,49381,"O",31839,8653,47403],[1,"N",26883,8499,46017,"C",26479,7410,45150,"C",25561,7837,43979,"O",25479,7142,42955,"C",25780,6330,45992,"C",25260,6893,47338],[1,"N",24864,8966,44138,"C",23954,9456,43089,"C",24693,10061,41917,"O",24152,10250,40836,"C",23050,10548,43665,"C",21672,10058,44098,"C",21597,8536,44074,"C",21332,10591,45485],[1,"N",25944,10407,42157,"C",26740,11132,41159,"C",27818,10333,40427,"O",28590,10856,39600,"C",27309,12376,41820,"C",26222,13355,42163,"C",25726,14227,41189,"C",25672,13378,43447,"C",24712,15137,41499,"C",24661,14290,43772,"C",24192,15170,42794],[1,"N",27798,9074,40699,"C",28704,8122,40175,"C",28709,7998,38636,"O",29642,7452,38062,"C",28447,6795,40892,"O",29629,6330,41527,"C",27801,5779,39959],[1,"N",27690,8510,37956,"C",27689,8458,36507,"C",27144,9746,35914,"O",27011,10729,36617],[1,"N",26835,9719,34629,"C",26209,10863,33971,"C",24758,11020,34479,"O",23972,10062,34456,"C",26173,10664,32467,"C",25912,11980,31734,"C",27480,10048,32015],[2,"N",24417,12227,34931,"C",23080,12561,35433,"C",22407,13624,34516,"O",23007,14639,34179,"C",23270,13077,36839,"C",22000,13662,37422,"C",23781,11936,37728],[2,"N",21180,13382,34066,"C",20493,14382,33265,"C",20116,15589,34141,"O",19797,15468,35337,"C",19225,13707,32745,"C",19043,12422,33550,"C",20315,12195,34340],[2,"N",20196,16766,33557,"C",19893,17991,34266,"C",18768,18760,33596,"O",18724,18878,32399,"C",21109,18905,34325,"C",22271,18169,35015,"C",20783,20207,35084,"C",23642,18836,34738],[2,"N",17899,19307,34421,"C",16811,20136,33955,"C",16915,21474,34685,"O",17080,21509,35901,"C",15462,19450,34285,"C",14412,19541,33199,"C",13279,20440,33679,"C",15008,20098,31913],[2,"N",16885,22556,33919,"C",16964,23905,34479,"C",15716,24727,34063,"O",15347,24748,32904,"C",18273,24668,34098,"C",18226,26075,34691,"C",19520,23945,34628],[2,"N",15059,25317,35060,"C",13904,26144,34870,"C",14086,27474,35571,"O",14331,27524,36765,"C",12650,25402,35344,"C",12436,24178,34447,"C",11865,24573,33105,"O",11160,25557,32950,"O",12220,23766,32127],[2,"N",13990,28571,34805,"C",14116,29914,35401,"C",12962,30855,35057,"O",12585,30978,33917,"C",15426,30630,35005,"C",15533,32049,35579,"C",16740,32182,36489,"C",15682,33033,34438],[2,"N",12480,31551,36082,"C",11476,32577,35940,"C",12098,33896,36360,"O",12486,34044,37493,"C",10234,32305,36847,"C",9305,31262,36282,"O",9337,31189,34949,"O",8572,30587,36989],[2,"N",12178,34863,35471,"C",12784,36101,35908,"C",12048,37385,35538,"O",11240,37443,34628],[2,"N",12401,38407,36286,"C",11908,39737,36112,"C",13039,40683,36424,"O",13517,40742,37569,"C",10701,40036,37040,"C",10230,41491,37022,"O",10878,42407,36557,"O",9062,41658,37604],[2,"N",13464,41393,35397,"C",14524,42388,35542,"C",14010,43780,35154,"O",13769,44062,33955,"C",15803,42012,34750,"C",16861,43127,34896,"C",16365,40710,35297],[2,"N",13823,44641,36166,"C",13319,45993,35908,"C",11987,45958,35142,"O",11774,46730,34187,"C",14344,46831,35096,"C",15374,47607,35938,"O",15795,47183,37024,"N",15829,48723,35389],[2,"N",11118,45024,35519,"C",9831,44919,34848,"C",9832,44111,33573,"O",8780,43868,33024],[1,"N",11000,43691,33071,"C",11042,42840,31877,"C",10981,41373,32316,"O",11898,40850,32951,"C",12268,43060,30958,"C",12313,44382,30218,"N",12917,45514,30758,"C",11876,44716,28971,"C",12801,46497,29867,"N",12185,46050,28778],[1,"N",9872,40728,32028,"C",9675,39355,32446,"C",10154,38361,31429,"O",10027,38576,30232,"C",8230,39069,32863,"C",7873,39770,34166,"C",6369,39914,34400,"C",6008,41000,35421],[1,"N",10703,37250,31910,"C",11164,36236,30978,"C",11273,34863,31619,"O",11293,34722,32842,"C",12495,36638,30287,"C",13599,36826,31311,"C",13722,38029,32005,"C",14490,35791,31612,"C",14747,38234,32931,"C",15487,35963,32579,"C",15621,37187,33234],[1,"N",11370,33857,30752,"C",11492,32479,31186,"C",12579,31749,30379,"O",12699,31933,29167,"C",10143,31702,31086,"O",9510,31678,32353],[1,"N",13335,30902,31073,"C",14361,30093,30435,"C",14258,28614,30817,"O",14058,28266,31987,"C",15768,30570,30839,"C",16826,29599,30234,"C",15989,32001,30357],[1,"N",14462,27781,29824,"C",14535,26351,30011,"C",15917,25818,29571,"O",16398,26157,28513,"C",13471,25603,29202,"O",12249,25667,29882],[1,"N",16480,24926,30364,"C",17718,24321,29977,"C",17737,22816,30249,"O",17149,22324,31176],[1,"N",18459,22112,29433,"C",18622,20670,29570,"C",20079,20297,29262,"O",20734,20946,28456,"C",17761,19893,28543,"C",16264,20187,28618,"C",15501,19547,27468,"O",15996,18767,26698,"O",14292,20022,27337],[1,"N",20534,19207,29822,"C",21860,18687,29518,"C",22236,17602,30467,"O",21390,16919,31011],[1,"N",23525,17453,30702,"C",23971,16450,31621,"C",25220,16874,32367,"O",25926,17760,31944,"C",24180,15114,30927,"C",24948,15261,29624,"C",24879,14020,28796,"O",23653,13719,28430,"O",25861,13352,28534],[1,"N",25461,16222,33485,"C",26611,16502,34315,"C",27293,15192,34662,"O",26650,14161,34750],[1,"N",28594,15238,34860,"C",29367,14061,35221,"C",30396,14505,36233,"O",31469,15004,35879,"C",30032,13457,33948,"C",30681,12066,34075,"O",30587,11515,35248,"O",31236,11519,33141],[0,"N",30015,14402,37490,"C",30818,14846,38582,"C",32181,14145,38637,"O",33084,14604,39331,"C",30070,14741,39916],[0,"N",32307,13016,37945,"C",33581,12280,37943,"C",34705,13114,37335,"O",35850,13069,37775,"C",33462,10898,37299,"O",32543,10146,38067,"C",34821,10213,37355],[0,"N",34323,13920,36347,"C",35210,14837,35675,"C",34874,16291,35991,"O",35454,17177,35410,"C",35156,14582,34180,"C",35426,13137,33929,"C",36715,12633,34065,"C",34392,12249,33642,"C",36982,11276,33828,"C",34635,10885,33435,"C",35943,10410,33570,"O",36199,9070,33364],[1,"N",33935,16525,36929,"C",33474,17879,37266,"C",32952,18600,36004,"O",33068,19830,35829],[1,"N",32380,17823,35092,"C",31954,18335,33842,"C",30414,18554,33703,"O",29617,17693,34085,"C",32360,17357,32827,"C",32099,17771,31419,"C",32521,16644,30481,"C",32690,17068,29032,"N",33113,15954,28147],[1,"N",30049,19684,33069,"C",28643,20064,32794,"C",28456,20422,31330,"O",29240,21168,30787,"C",28223,21300,33621,"C",28007,21061,35082,"C",27894,22406,35782,"C",26732,20243,35295],[1,"N",27395,19914,30672,"C",27103,20275,29282,"C",25636,20666,29186,"O",24811,19818,29442,"C",27351,19140,28317,"O",28692,18743,28415,"C",27073,19675,26917],[1,"N",25327,21934,28830,"C",23944,22409,28847,"C",23589,23307,27668,"O",24416,23989,27107,"C",23725,23275,30125,"C",23369,22584,31456,"C",21869,22381,31601,"C",24083,21286,31650],[1,"N",22294,23331,27339,"C",21752,24224,26358,"C",20534,24913,26957,"O",19665,24248,27530,"C",21409,23560,25060,"C",20878,24556,24045,"C",20486,23863,22746,"C",19574,24688,21842,"N",19318,24024,20555],[1,"N",20535,26236,26910,"C",19463,27048,27451,"C",18759,27718,26343,"O",19386,28093,25360,"C",19934,28101,28473,"C",20773,27495,29552,"C",22132,27268,29337,"C",20209,27121,30774,"C",22924,26693,30331,"C",20979,26524,31767,"C",22340,26309,31540],[1,"N",17440,27845,26498,"C",16588,28453,25479,"C",15645,29460,26118,"O",15039,29162,27148,"C",15737,27386,24801,"C",16585,26271,24291,"C",15024,28002,23641,"C",16639,26293,22805],[1,"N",15564,30653,25561,"C",14681,31635,26170,"C",13323,31352,25628,"O",13122,31513,24453,"C",15063,33116,25885,"S",13913,34268,26712],[1,"N",12424,30871,26484,"C",11101,30458,26042,"C",10106,31572,25803,"O",9150,31407,25061,"C",10537,29417,26972,"O",10387,29989,28258,"C",11512,28226,27022],[1,"N",10314,32693,26447,"C",9416,33810,26283,"C",9836,34711,25126,"O",9228,35763,24904,"C",9251,34611,27589,"O",10512,34980,28118,"C",8507,33773,28602],[1,"N",10881,34282,24372,"C",11394,35059,23239,"C",12865,35542,23427,"O",13779,34737,23701],[1,"N",13087,36862,23282,"C",14416,37460,23416,"C",14827,37726,24861,"O",14140,38420,25620,"C",14577,38714,22582,"C",15772,38649,21644],[1,"N",15983,37190,25250,"C",16439,37430,26596,"C",16717,38932,26775,"O",17392,39539,25973,"C",17705,36567,26845,"C",18100,36435,28302,"C",17048,35621,29053,"C",19440,35718,28368],[1,"N",16197,39525,27817,"C",16324,40962,28092,"C",17638,41414,28707,"O",17865,42609,28861,"C",15268,41265,29139,"C",14832,39933,29720,"C",15318,38855,28779],[1,"N",18435,40455,29161,"C",19746,40716,29711,"C",20688,39868,28973,"O",20268,39035,28219,"C",19814,40409,31147,"C",18864,41340,31851,"C",19402,38959,31397],[0,"N",21963,40070,29167,"C",22911,39258,28447,"C",23059,37834,29038,"O",23067,37631,30254,"C",24231,40062,28420,"C",23851,41478,28849,"C",22525,41379,29578],[0,"N",23202,36848,28158,"C",23354,35458,28595,"C",24411,35239,29700,"O",24178,34586,30709,"C",23604,34535,27406,"C",22335,34237,26641,"C",21999,34714,25426,"C",21281,33327,27013,"N",20784,34200,25018,"C",20315,33354,25963,"C",21052,32521,28129,"C",19148,32583,26007,"C",19887,31767,28170,"C",18945,31818,27128],[2,"N",25594,35800,29518,"C",26629,35616,30503,"C",26241,36010,31878,"O",26760,35467,32825,"C",27833,36441,30040,"C",27597,36748,28582,"C",26137,36432,28278],[2,"N",25336,36977,32021,"C",24976,37366,33357,"C",24228,36258,34137,"O",24174,36261,35367,"C",24187,38691,33384,"O",22895,38480,32844,"C",24917,39731,32542],[2,"N",23686,35304,33427,"C",22899,34248,34073,"C",23657,32944,34385,"O",23118,32027,35042,"C",21645,33914,33203,"C",20728,35111,33042,"C",19620,34775,32062,"C",20142,35456,34394],[2,"N",24893,32837,33917,"C",25656,31587,34094,"C",25678,31013,35496,"O",25385,29805,35743,"C",27050,31643,33406,"C",27888,30396,33805,"C",26890,31745,31876],[2,"N",26053,31843,36442,"C",26178,31421,37808,"C",24862,30954,38410,"O",24801,30163,39352,"C",26816,32520,38660,"O",26103,33744,38453,"C",28297,32708,38225],[2,"N",23814,31547,37910,"C",22457,31212,38388,"C",22033,29830,37865,"O",21499,28984,38604,"C",21458,32312,37925,"O",21785,33498,38602,"C",20024,31897,38296],[2,"N",22250,29620,36583,"C",21895,28371,35995,"C",22774,27253,36518,"O",22313,26147,36761,"C",22114,28438,34513,"C",21233,29357,33750,"C",19899,29563,34106,"C",21724,29954,32593,"C",19077,30375,33317,"C",20936,30792,31805,"C",19597,30983,32171],[2,"N",24077,27513,36610,"C",25011,26478,37078,"C",25931,26035,35930,"C",25155,25422,34796,"O",26679,27129,35461,"C",25730,27106,38245,"N",26975,27732,38216,"N",25274,27124,39509,"C",26043,27875,40370,"O",26022,27962,41566,"C",27197,28245,39512,"C",23919,26721,39842,"C",23745,25326,40360,"O",22885,25116,41193,"C",28329,28822,39960,"C",29437,29370,39124,"C",29541,29103,37742,"C",30487,30110,39805,"C",30707,29546,37033,"C",31614,30563,39085,"C",31718,30300,37721,"O",32894,30804,36971],[2,"N",24535,24383,39849,"C",24396,23004,40299,"C",25784,22448,40725,"O",26351,21531,40123,"C",23757,22184,39195,"C",22295,22590,39007,"C",24520,22418,37918],[2,"N",26264,23042,41793,"C",27465,22764,42394,"C",27749,21366,42893,"O",28876,21026,43154,"C",27929,23852,43414,"C",28202,25174,42615,"C",28216,26385,43520,"O",27433,26476,44448,"N",29151,27300,43241],[2,"N",26703,20540,42906,"C",26862,19171,43287,"C",27611,18391,42175,"O",28036,17242,42367,"C",25476,18584,43596,"S",24325,19012,42251],[2,"N",27801,19029,41005,"C",28525,18419,39883,"C",30041,18754,39876,"O",30753,18481,38916,"C",27951,18771,38523,"C",26669,18016,38303,"C",26693,16642,38050,"C",25434,18660,38453,"C",25506,15931,37866,"C",24238,17961,38300,"C",24282,16598,37990],[2,"N",30500,19370,40938,"C",31889,19715,41075,"C",32689,18446,41357,"O",32256,17566,42122,"C",32075,20672,42257,"O",31361,21874,42038],[2,"N",33905,18358,40794,"C",34695,17212,41117,"C",35414,17426,42443,"O",36182,18376,42599,"C",35694,16817,40013,"C",36549,15616,40460,"C",37489,15093,39381,"N",38743,15859,39260,"C",39756,15777,40127,"N",39688,15004,41195,"N",40865,16504,39918],[2,"N",35151,16561,43424,"C",35861,16659,44690,"C",36946,15566,44721,"O",36658,14387,44558,"C",34978,16528,45934,"C",34395,17850,46402,"C",33455,18546,45631,"C",34799,18399,47618,"C",32901,19756,46059,"C",34261,19612,48058,"C",33294,20276,47298,"O",32829,21507,47738],[2,"N",38181,15947,44902,"C",39213,14940,44995,"C",38958,13993,46175,"O",38373,14361,47174,"C",40514,15681,45196,"C",40242,17158,44868,"C",38742,17306,44694],[2,"N",39433,12756,46038,"C",39269,11770,47062,"C",39581,12280,48431,"O",38862,12042,49389,"C",40083,10507,46790,"C",39826,9432,47825,"O",38732,8743,47584,"O",40523,9268,48817],[2,"N",40647,12984,48561,"C",40978,13418,49877,"C",40117,14507,50397,"O",40205,14826,51551,"C",42435,13806,50042,"C",42743,15035,49322,"N",42925,15028,47953,"C",42925,16295,49774,"C",43203,16289,47593,"N",43213,17069,48668],[2,"N",39277,15069,49565,"C",38412,16140,50026,"C",36920,15774,50066,"O",36070,16636,50260,"C",38596,17331,49121,"C",39803,18177,49406,"SE",39987,19608,48117,"C",38874,20873,49044],[2,"N",36606,14509,49856,"C",35216,14061,49853,"C",34406,14449,51082,"O",33186,14652,51025,"C",35152,12581,49612,"C",35859,12225,48317,"C",35159,11134,47535,"C",35796,10881,46181,"N",35084,11549,45080],[2,"N",35069,14542,52213,"C",34365,14874,53434,"C",33898,16311,53481,"O",33251,16717,54467,"C",35155,14549,54700,"C",36204,15620,55034,"C",36964,15344,56335,"N",36551,16230,57415,"C",37398,16882,58192,"N",38714,16758,58040,"N",36917,17679,59155],[2,"N",34275,17121,52473,"C",33903,18547,52499,"C",32841,18883,51486,"O",32557,20043,51295,"C",35129,19472,52283,"C",36221,19224,53305,"N",36127,19701,54618,"C",37392,18535,53202,"C",37218,19308,55265,"N",37991,18603,54452],[2,"N",32298,17843,50841,"C",31358,18011,49769,"C",29922,18148,50259,"O",29175,17195,50243,"C",31480,16917,48730,"C",30642,17209,47518,"O",29870,18134,47459,"O",30938,16466,46507],[2,"N",29566,19353,50705,"C",28220,19634,51201,"C",27154,19333,50168,"O",26116,18733,50503,"C",28077,21106,51666,"C",26624,21613,51805,"C",25946,21498,53021,"C",25968,22236,50734,"C",24635,21960,53156,"C",24650,22690,50840,"C",24001,22575,52068],[2,"N",27432,19784,48921,"C",26515,19693,47809,"C",25893,18332,47602,"O",24674,18200,47534,"C",27085,20265,46513,"C",27630,21645,46721,"C",26781,22753,46752,"C",29001,21845,46890,"C",27276,24041,46969,"C",29520,23129,47073,"C",28650,24221,47137],[2,"N",26738,17330,47482,"C",26294,15985,47283,"C",25657,15371,48547,"O",24773,14509,48429,"C",27434,15089,46757,"C",27873,15372,45323,"C",28969,14381,44888,"C",29766,14819,43662,"N",30319,16185,43773],[2,"N",26119,15795,49752,"C",25610,15267,50998,"C",24156,15639,51240,"O",23452,14979,52013,"C",26448,15661,52208,"O",26308,17042,52495],[2,"N",23705,16698,50582,"C",22333,17138,50762,"C",21337,16399,49870,"O",20162,16557,50040,"C",22204,18647,50632],[2,"N",21835,15536,48976,"C",21007,14796,48035,"C",20496,13448,48579,"O",21109,12876,49457,"C",21848,14593,46791,"C",22263,15891,46131,"SE",20737,16894,45394,"C",21318,18684,45748],[2,"N",19363,12930,48084,"C",18552,13475,47008,"C",17572,14611,47385,"O",17085,15301,46493,"C",17733,12294,46494,"C",17726,11261,47607,"C",18844,11642,48560],[1,"N",17278,14795,48695,"C",16348,15838,49157,"C",16701,17229,48645,"O",15833,18042,48368,"C",16031,15816,50682,"C",15782,14403,51228,"C",17071,13641,51447,"O",18179,14151,51342,"O",16875,12373,51749],[1,"N",17977,17509,48510,"C",18394,18769,47906,"C",18673,19911,48839,"O",18769,19764,50055],[1,"N",18861,21086,48225,"C",19143,22266,48994,"C",18575,23478,48347,"O",18270,23483,47144,"C",20678,22488,49278,"C",21546,22468,48012,"C",21620,23576,47166,"C",22317,21350,47683,"C",22404,23561,46006,"C",23067,21300,46504,"C",23156,22424,45683,"O",23944,22393,44517],[1,"N",18447,24504,49189,"C",18025,25822,48778,"C",19281,26666,48625,"O",20172,26625,49451,"C",17073,26480,49791,"C",16855,27937,49413,"C",15716,25764,49771],[1,"N",19361,27345,47521,"C",20480,28195,47227,"C",19948,29583,46998,"O",19153,29788,46061,"C",21232,27727,45934,"C",22361,28708,45469,"C",23431,27999,44632,"O",23805,26879,44946,"N",23719,28527,43449],[1,"N",20396,30531,47820,"C",19974,31899,47643,"C",21149,32804,47398,"O",22206,32623,47985,"C",19277,32427,48878,"C",18009,31684,49215,"C",17657,32016,50622,"O",17574,33166,51011,"O",17764,30987,51423],[1,"N",20929,33838,46601,"C",21978,34783,46342,"C",21510,36195,46206,"O",20389,36488,45806,"C",22582,34463,44967,"C",23495,33247,44929,"C",24615,33453,43908,"N",25411,32277,43766,"C",25434,31493,42693,"N",24684,31709,41615,"N",26236,30430,42714],[1,"N",22470,37068,46344,"C",22368,38424,45935,"C",23593,38688,45084,"O",24686,38347,45485,"C",22282,39442,47066,"O",21225,39101,47945,"C",22038,40804,46445],[0,"N",23396,39219,43899,"C",24486,39526,42977,"C",24533,41017,42686,"O",23628,41566,42075,"C",24385,38752,41660,"C",24480,37236,41890,"C",25457,39231,40679,"C",23875,36431,40738],[0,"N",25613,41678,43110,"C",25719,43098,42896,"C",26514,43441,41699,"O",27696,43164,41700,"C",26401,43770,44084,"C",25638,43624,45356,"C",25863,42524,46189,"C",24698,44585,45743,"C",25176,42400,47400,"C",23992,44469,46946,"C",24235,43369,47771],[0,"N",25906,44085,40704,"C",26679,44522,39554,"C",27294,45855,39872,"O",26599,46775,40308,"C",25927,44572,38226,"C",25537,43183,37764,"C",24426,42538,38325,"C",26317,42484,36843,"C",24087,41230,37975,"C",25965,41192,36435,"C",24852,40567,37014],[0,"N",28603,45946,39737,"C",29270,47179,40085,"C",28732,48349,39287,"O",28658,48304,38072,"C",30784,47069,39950,"C",31518,48252,40551,"C",33036,48060,40534,"C",33797,49116,41332],[0,"N",28353,49403,39997,"C",27805,50618,39368,"C",26559,50356,38549,"O",26292,51061,37586,"C",28840,51369,38516,"C",30109,51629,39296,"O",29886,52200,40464,"O",31206,51233,38931],[0,"N",25813,49328,38933,"C",24602,48949,38233,"C",23608,48284,39189,"O",23749,48431,40409,"C",24899,48085,36995,"C",23946,48387,35860,"O",22774,48809,36283,"O",24238,48274,34688],[0,"N",22612,47542,38646,"C",21598,46900,39498,"C",22055,45619,40180,"O",23202,45211,40085],[0,"N",21125,44967,40872,"C",21425,43703,41510,"C",20399,42620,41181,"O",19255,42911,40824,"C",21605,43840,43001,"C",20359,44366,43697,"O",19565,43601,44259,"N",20178,45674,43659],[0,"N",20826,41365,41328,"C",19966,40219,41156,"C",19763,39543,42475,"O",20678,39404,43281,"C",20547,39128,40246,"C",20619,39398,38793,"C",19952,40458,38178,"C",21373,38524,38006,"C",20038,40632,36793,"C",21481,38692,36628,"C",20814,39751,36025,"O",20970,39931,34670],[0,"N",18538,39115,42709,"C",18194,38349,43897,"C",17619,37037,43397,"O",16704,37010,42562,"C",17217,39063,44823,"C",17860,39631,46060,"C",18528,40974,45793],[0,"N",18205,35951,43835,"C",17774,34658,43352,"C",17463,33696,44468,"O",18043,33734,45582,"C",18847,34034,42410,"O",20064,33791,43137,"C",19123,34968,41264],[0,"N",16560,32804,44154,"C",16212,31751,45048,"C",15939,30498,44254,"O",15239,30509,43249,"C",15069,32100,45959,"C",14767,30995,46932,"C",13400,31160,47610,"N",12821,29854,47883,"C",12968,29244,49035,"N",13630,29815,50046,"N",12432,28041,49195],[0,"N",16577,29414,44635,"C",16377,28207,43870,"C",16346,26979,44734,"O",16829,26965,45869,"C",17465,28059,42822],[0,"N",15770,25939,44176,"C",15741,24655,44823,"C",16438,23678,43926,"O",16086,23545,42771,"C",14303,24123,44993,"C",13744,24242,46399,"C",12247,24280,46372,"O",11589,23843,45432,"O",11742,24956,47380],[0,"N",17438,22965,44457,"C",18063,21978,43631,"C",17968,20630,44261,"O",18271,20438,45432,"C",19428,22358,43012,"C",19966,23704,43487,"C",20452,21232,43078],[0,"N",17415,19732,43516,"C",17175,18421,44045,"C",16822,17485,42931,"O",16695,17893,41808,"C",16032,18497,45036,"C",14792,19084,44376,"C",13509,18321,44703,"C",12526,19134,45528,"N",12379,20518,45036],[0,"N",16683,16208,43267,"C",16325,15175,42317,"C",14806,14975,42181,"O",14110,14878,43160,"C",16866,13838,42838,"C",18231,13536,42338,"C",18403,13009,41056,"C",19344,13795,43139,"C",19673,12708,40572,"C",20627,13500,42665,"C",20780,12953,41387],[0,"N",14354,14819,40966,"C",12978,14473,40642,"C",13121,13193,39906,"O",13434,13207,38730,"C",12348,15481,39667,"C",11856,16747,40376,"C",10742,16460,41342,"O",10181,15395,41431,"O",10460,17461,42079],[1,"N",13005,12087,40585,"C",13225,10861,39869,"C",14727,10767,39641,"O",15516,10922,40570],[1,"N",15137,10564,38439,"C",16572,10462,38233,"C",17237,11677,37598,"O",18423,11672,37265,"C",17055,9074,37733,"C",16624,8677,36348,"O",16230,9468,35495,"O",16805,7391,36130],[1,"N",16463,12729,37493,"C",16889,13981,36910,"C",17186,14988,37976,"O",16498,15064,38996,"C",15806,14497,35952,"O",15552,13508,34990,"C",16217,15793,35275],[1,"N",18284,15681,37805,"C",18679,16706,38759,"C",18036,17992,38269,"O",18194,18368,37091,"C",20243,16815,38839,"C",20845,17678,39951,"C",20701,19167,39669,"C",20366,17311,41333],[1,"N",17230,18595,39170,"C",16466,19797,38859,"C",16929,21039,39587,"O",17135,21039,40762,"C",14939,19566,39082,"C",14133,20790,38642,"C",14501,18351,38246],[1,"N",17067,22111,38839,"C",17424,23405,39400,"C",16301,24382,39060,"O",16195,24802,37934,"C",18753,23928,38791,"C",19201,25261,39367,"O",18773,25654,40461,"N",20124,25938,38670],[1,"N",15470,24706,40029,"C",14348,25610,39825,"C",14622,26946,40498,"O",14749,27011,41723,"C",13068,25025,40417,"C",12478,23921,39589,"C",11282,23244,40281],[1,"N",14663,27992,39680,"C",15030,29340,40095,"C",13991,30450,39835,"O",13370,30535,38765,"C",16296,29757,39292,"C",17316,28585,39180,"C",16944,30993,39918,"C",17652,28242,37743],[1,"N",13953,31358,40793,"C",13189,32572,40700,"C",14168,33713,40811,"O",14919,33797,41780,"C",12028,32677,41751,"C",12387,33337,43089],[1,"N",14183,34550,39808,"C",15092,35654,39767,"C",14420,37011,39722,"O",13563,37267,38893,"C",15976,35533,38510,"C",17003,36683,38375,"C",18302,36083,37849,"C",16511,37732,37367],[1,"N",14890,37897,40554,"C",14391,39260,40579,"C",15563,40276,40445,"O",16489,40246,41246,"C",13611,39487,41877,"C",12853,40786,41923,"C",11366,40601,41675,"C",10652,41929,41521,"N",11229,42988,42367],[1,"N",15514,41127,39411,"C",16551,42151,39121,"C",16012,43572,39272,"O",14981,43908,38693],[1,"N",16706,44404,40070,"C",16282,45787,40243,"C",17405,46789,40196,"O",18562,46496,40429,"C",15482,46052,41504,"C",16408,45888,42701,"C",14272,45120,41577,"C",15824,46391,44013],[0,"N",16999,48002,39918,"C",17861,49124,39882,"C",18864,49086,38801,"O",19949,49632,38953,"C",18498,49407,41253,"C",17545,50077,42226,"O",16653,50842,41883,"O",17770,49740,43475],[0,"N",18510,48493,37693,"C",19433,48459,36563,"C",19330,49732,35756,"O",18242,50318,35623,"C",19248,47223,35657,"C",19809,45980,36312,"C",19021,45210,37171,"C",21126,45572,36073,"C",19536,44074,37801,"C",21665,44445,36703,"C",20867,43703,37575],[0,"N",20464,50169,35218,"C",20477,51371,34400,"C",20105,51045,32992,"O",20695,50169,32343,"C",21796,52109,34438,"C",22153,52633,35813,"C",23646,52886,35975],[0,"N",19116,51751,32509,"C",18623,51484,31189,"C",19710,51514,30140,"O",19617,50862,29101,"C",17374,52331,30830],[0,"N",20752,52254,30438,"C",21883,52442,29525,"C",23224,51861,30049,"O",24299,52243,29572,"C",22063,53946,29332,"C",22109,54642,30670,"O",21408,54314,31624,"O",23047,55552,30739],[0,"N",23159,50970,31053,"C",24349,50376,31639,"C",24845,49228,30803,"O",24360,48990,29685],[0,"N",25807,48486,31341,"C",26339,47370,30563,"C",25372,46199,30406,"O",25485,45430,29461,"C",27665,46883,31139,"C",28743,47943,31108,"O",28969,48595,30078,"N",29423,48095,32239],[0,"N",24444,46052,31362,"C",23494,44924,31368,"C",22331,45086,30384,"O",22178,44313,29395,"C",23078,44500,32804,"C",24230,43728,33423,"C",21899,43543,32770,"C",25346,44596,33935],[2,"N",21543,46117,30640,"C",20394,46415,29815,"C",20828,46875,28470,"O",20181,46619,27488,"C",19442,47430,30490,"C",18828,46852,31762,"C",17856,47837,32415,"C",18118,45554,31424],[2,"N",21979,47527,28432,"C",22510,48033,27187,"C",23157,46959,26368,"O",23600,47202,25264],[2,"N",23246,45756,26903,"C",23859,44655,26148,"C",25301,44929,25616,"O",25605,44745,24439,"C",22931,44207,25018,"C",21708,43551,25550,"N",21666,42182,25785,"C",20525,44092,25927,"C",20474,41918,26275,"N",19766,43044,26382],[2,"N",26187,45311,26525,"C",27569,45638,26197,"C",28600,44537,26560,"O",29824,44730,26391,"C",27977,46937,26911,"C",27269,48217,26445,"C",27234,49254,27582,"C",26924,50696,27169,"N",27112,51663,28284],[2,"N",28116,43403,27115,"C",28987,42296,27559,"C",29366,41401,26427,"O",28526,41087,25620,"C",28313,41488,28676,"C",27979,42352,29875,"C",27700,41469,31070,"C",29116,43310,30182],[2,"N",30644,40987,26346,"C",31040,40059,25311,"C",30462,38691,25641,"O",30175,38393,26787,"C",32558,39866,25204,"C",33290,41077,24624,"C",34787,41003,24825,"O",35340,40098,25420,"O",35430,42015,24321],[2,"N",30365,37873,24632,"C",29837,36542,24764,"C",30925,35559,25049,"O",31327,34792,24193,"C",29035,36118,23498,"C",28187,34857,23674,"C",27040,34859,24472,"C",28512,33684,22986,"C",26257,33708,24615,"C",27735,32530,23104,"C",26603,32551,23914,"O",25861,31432,24035],[2,"N",31392,35597,26251,"C",32428,34703,26689,"C",32433,34675,28193,"O",31637,35369,28837,"C",33823,35038,26068,"C",34310,36445,26374,"O",34150,36951,27488,"N",34891,37085,25382],[2,"N",33311,33876,28773,"C",33343,33765,30195,"C",34765,33458,30730,"O",35510,32751,30090,"C",32404,32627,30571,"C",31698,32916,31826,"C",30515,33658,31808,"C",32188,32419,33030,"C",29860,33948,32999,"C",31544,32707,34235,"C",30375,33469,34206,"O",29730,33735,35376],[2,"N",35086,33931,31933,"C",36415,33737,32560,"C",36426,32618,33589,"O",35395,32043,33848,"C",36844,35062,33235,"C",37013,36147,32215,"O",37533,35890,31105,"N",36547,37349,32553],[2,"N",37630,32338,34201,"C",37804,31320,35266,"C",37769,31999,36575,"O",38219,33125,36671,"C",39148,30540,35129,"O",39212,29980,33828],[2,"N",37195,31365,37583,"C",37090,31998,38850,"C",37346,31038,39949,"O",37328,29844,39754,"C",35648,32608,39067,"C",35215,33554,37972,"N",34548,33121,36836,"C",35403,34887,37851,"C",34389,34178,36060,"N",34882,35242,36647],[2,"N",37534,31579,41125,"C",37626,30805,42345,"C",36409,31157,43205,"O",36099,32320,43387,"C",38890,31093,43184,"C",40148,30822,42424,"O",40993,31713,42281,"N",40210,29641,41818],[2,"N",35773,30144,43741,"C",34588,30262,44552,"C",34910,29806,45943,"O",35257,28665,46147,"C",33482,29382,43914,"C",32252,29297,44765,"C",33172,29791,42464],[2,"N",34796,30716,46900,"C",35139,30440,48275,"C",34003,29917,49117,"O",32963,30536,49239,"C",35793,31681,48920,"C",37025,32033,48141,"C",38200,31315,48355,"C",37003,32989,47127,"C",39360,31550,47619,"C",38151,33234,46369,"C",39325,32512,46618,"O",40449,32737,45877],[2,"N",34250,28791,49753,"C",33255,28159,50572,"C",33619,28056,52000,"O",34728,27703,52336,"C",32979,26776,50060,"C",32431,26875,48638,"C",32017,26078,51021,"C",32377,25559,47949],[2,"N",32623,28278,52841,"C",32789,28162,54269,"C",31534,27648,54916,"O",30433,27831,54396,"C",33145,29490,54855,"C",34010,30302,53957,"SE",34060,32117,54524,"C",33463,31798,56330],[2,"N",31733,26983,56053,"C",30669,26389,56796,"C",29820,27401,57552,"O",30274,28457,57960,"C",31224,25336,57744],[2,"N",28566,27063,57726,"C",27669,27887,58484,"C",26976,27019,59511,"O",25898,26492,59274,"C",26659,28617,57597,"C",26140,29851,58247,"O",26595,30297,59277,"O",25187,30422,57565],[2,"N",27646,26816,60629,"C",27116,25954,61654,"C",25750,26369,62224,"O",25012,25520,62703,"C",28147,25612,62725],[2,"N",25398,27655,62138,"C",24119,28135,62670,"C",22891,27767,61817,"O",21778,27547,62325],[2,"N",23095,27725,60506,"C",22040,27386,59593,"C",22235,25985,59040,"O",21447,25524,58226],[2,"N",23303,25294,59502,"C",23582,23944,59012,"C",23755,24002,57500,"O",23223,23167,56754,"C",22431,22952,59367,"C",22842,21485,59428,"O",23850,21121,60054,"N",22003,20620,58854],[2,"N",24474,25044,57062,"C",24686,25247,55663,"C",26055,25791,55433,"O",26960,25664,56271],[2,"N",26200,26395,54277,"C",27442,26975,53909,"C",27200,28354,53395,"O",26118,28680,52962,"C",28129,26117,52864,"C",27237,26016,51619,"C",28351,24735,53445,"C",28009,25614,50350],[2,"N",28226,29169,53471,"C",28187,30508,52948,"C",29216,30524,51857,"O",30249,29875,51991,"C",28480,31540,54055,"C",27221,31963,54796,"C",27493,32787,56039],[2,"N",28911,31176,50759,"C",29798,31201,49629,"C",29928,32610,49103,"O",28944,33318,48983,"C",29249,30268,48532,"C",30105,30277,47261,"C",29029,28852,49077],[2,"N",31146,32999,48733,"C",31382,34310,48195,"C",32396,34271,47050,"O",33268,33386,46988,"C",31732,35325,49308,"C",33196,35697,49330,"O",34020,34987,49929,"N",33515,36831,48700],[2,"N",32244,35207,46109,"C",33133,35301,44953,"C",32751,36445,44071,"O",31686,37020,44251,"C",33207,33960,44187,"C",31862,33486,43622,"C",30978,32757,44413,"C",31510,33749,42293,"C",29774,32282,43893,"C",30300,33297,41759,"C",29426,32572,42573],[2,"N",33641,36799,43132,"C",33417,37864,42162,"C",33603,37344,40774,"O",34602,36727,40470,"C",34387,39055,42249,"C",34573,39688,43573,"C",35540,40875,43454,"C",35272,41966,44476,"N",34823,41435,45782],[2,"N",32703,37704,39911,"C",32768,37340,38558,"C",33203,38542,37823,"O",32811,39640,38170,"C",31379,36929,38005,"C",30909,35624,38669,"C",31423,36786,36472,"C",31773,34415,38344],[0,"N",34005,38299,36815,"C",34500,39308,35945,"C",33948,39122,34528,"O",34278,38156,33836,"C",36024,39287,35944,"C",36580,39632,37321,"C",37894,38910,37601,"N",38380,38191,36416,"C",38764,36926,36416,"N",38795,36192,37527,"N",39192,36375,35271],[0,"N",33090,40064,34098,"C",32505,40025,32758,"C",33214,41001,31839,"O",33306,42203,32121,"C",30970,40374,32760,"C",30097,39474,33573,"N",29724,38246,33111,"C",29474,39695,34764,"C",28892,37718,34031,"N",28734,38566,35063],[0,"N",33691,40513,30737,"C",34349,41368,29812,"C",33356,42224,29067,"O",32386,41701,28537,"C",35110,40550,28755,"C",36245,39717,29312,"O",36702,38752,28684,"N",36695,40073,30480],[0,"N",33662,43527,28947,"C",32848,44460,28168,"C",33459,44638,26791,"O",34643,44596,26642,"C",32713,45804,28842,"C",32089,45617,30193,"C",31852,46727,27997,"C",32630,46599,31229],[0,"N",32632,44818,25804,"C",33034,44933,24420,"C",34110,45967,24147,"O",34776,45898,23125,"C",31813,45165,23509,"C",31122,46531,23786,"C",29871,46783,22933,"O",29415,45970,22156,"O",29370,47982,23149],[1,"N",34277,46934,25034,"C",35292,47978,24852,"C",36651,47624,25455,"O",37561,48451,25518,"C",34822,49319,25401,"C",34743,49358,26912,"O",34949,48196,27504,"O",34406,50355,27513],[1,"N",36766,46410,25956,"C",38019,45994,26537,"C",38012,46090,28044,"O",38927,45585,28709],[1,"N",36972,46767,28598,"C",36898,46931,30034,"C",36296,45728,30765,"O",36136,44655,30175,"C",36288,48235,30450,"O",36360,48316,31865],[1,"N",35963,45912,32051,"C",35415,44826,32864,"C",34191,45204,33703,"O",34159,46254,34334,"C",36477,44285,33818,"C",35847,43344,34827,"C",37532,43536,33035],[1,"N",33234,44269,33787,"C",32048,44430,34647,"C",32102,43457,35813,"O",32027,42243,35634,"C",30709,44283,33872,"C",29468,44294,34828,"C",29108,45678,35361,"O",28759,46588,34574,"N",29128,45821,36690],[1,"N",32227,43993,37018,"C",32313,43180,38181,"C",30954,42786,38712,"O",30033,43608,38753,"C",33089,43896,39293,"C",34286,43110,39815,"C",33831,42087,40852,"C",35018,42426,38648],[1,"N",30869,41550,39171,"C",29652,41033,39754,"C",29932,40277,41040,"O",30337,39119,41028,"C",28853,40197,38731],[1,"N",29694,40946,42155,"C",29897,40407,43480,"C",28802,39460,43891,"O",27651,39844,43987,"C",29934,41509,44509,"C",31285,41902,44935,"O",31981,41206,45655,"O",31574,43121,44560],[1,"N",29173,38242,44197,"C",28213,37223,44575,"C",28218,36897,46049,"O",29255,36580,46607,"C",28450,35915,43769,"C",28077,35972,42328,"N",28606,36926,41455,"C",27279,35146,41606,"C",28093,36678,40269,"N",27314,35594,40316],[1,"N",27029,36897,46668,"C",26848,36518,48062,"C",25871,35393,48089,"O",24819,35520,47532,"C",26359,37664,48934,"C",27421,38693,49062,"C",28389,38616,50064,"C",27521,39715,48120,"C",29418,39559,50147,"C",28532,40674,48197,"C",29480,40594,49216,"O",30461,41534,49308],[1,"N",26246,34277,48686,"C",25410,33104,48583,"C",25289,32311,49863,"O",26260,32174,50623,"C",25984,32219,47422,"C",25651,30688,47457,"C",26411,29884,46389,"O",26975,30454,45456,"N",26361,28553,46473],[1,"N",24080,31739,50055,"C",23760,30829,51168,"C",23033,29582,50658,"O",22219,29640,49747,"C",22949,31444,52330,"C",23364,32855,52768,"C",22312,33517,53657,"O",21159,33054,53752,"N",22689,34625,54286],[1,"N",23418,28446,51207,"C",22831,27155,50887,"C",22421,26463,52166,"O",23176,26402,53172,"C",23761,26212,50119,"C",24110,26696,48748,"O",24704,27758,48592,"N",23830,25868,47763],[1,"N",21227,25941,52139,"C",20707,25227,53288,"C",19976,24010,52824,"O",19389,23991,51730,"C",19856,26100,54206,"O",18874,26752,53446,"C",20753,27121,54903],[1,"N",20101,22951,53620,"C",19504,21683,53269,"C",17988,21757,53288,"O",17390,22518,54071,"C",19977,20682,54337,"C",20840,21449,55338,"C",20786,22918,54949],[1,"N",17382,20957,52453,"C",15907,20855,52407,"C",15470,19766,53389,"O",14596,19966,54202,"C",15385,20574,50991,"C",15555,21775,50102,"C",13916,20141,50981,"C",15139,21471,48660],[1,"N",16142,18618,53352,"C",15833,17531,54283,"C",16339,17817,55702,"O",17016,18810,55967],[1,"N",16003,16928,56617,"C",16392,17047,58021,"C",17556,16115,58338,"O",18083,16100,59463,"C",15195,16734,58955,"C",14592,15365,58686,"O",14088,15240,57470,"O",14599,14466,59514],[1,"N",17921,15312,57323,"C",19015,14347,57419,"C",20359,15044,57587,"O",20452,16266,57438],[1,"N",21402,14264,57905,"C",22737,14834,58100,"C",23444,15274,56787,"O",23323,14648,55740,"C",23583,13764,58825,"C",22739,12501,58915,"C",21330,12863,58448],[1,"N",24193,16363,56892,"C",24964,16902,55792,"C",26380,17108,56249,"O",26663,17189,57443,"C",24449,18245,55256,"C",23059,18118,54632,"C",24497,19322,56346],[1,"N",27253,17241,55277,"C",28654,17438,55516,"C",29006,18930,55571,"O",28907,19615,54591,"C",29412,16806,54327,"C",29994,15423,54542,"C",29227,14642,55595,"C",30048,14672,53211],[1,"N",29453,19430,56713,"C",29881,20808,56785,"C",31389,20837,56579,"O",32161,20152,57281,"C",29489,21525,58072,"C",28055,21349,58444,"C",27937,21508,59941,"C",27225,22395,57726],[1,"N",31789,21610,55597,"C",33177,21666,55154,"C",34080,22623,55892,"O",33635,23588,56490,"C",33054,22265,53752,"C",31761,23104,53735,"C",30910,22567,54861],[0,"N",35379,22410,55716,"C",36364,23370,56134,"C",36556,24295,54931,"O",36251,23913,53800,"C",37711,22730,56446,"C",37690,21913,57687,"O",36912,22117,58608,"O",38634,21006,57694],[2,"N",37062,25501,55168,"C",37254,26470,54118,"C",37974,25889,52971,"O",38958,25236,53134,"C",38013,27704,54614,"C",37236,28504,55632,"O",36107,28174,55961,"N",37854,29556,56150],[2,"N",37462,26125,51801,"C",38071,25627,50616,"C",37496,26357,49450,"O",36757,27295,49643,"C",37988,24103,50471,"C",36597,23628,50218,"N",35695,23491,51244,"C",35987,23282,49048,"C",34561,23052,50688,"N",34716,22905,49364],[2,"N",37879,25998,48247,"C",37334,26689,47100,"C",37207,25824,45870,"O",37793,24751,45768,"C",38030,28011,46779,"C",39382,27745,46202,"C",39543,27526,44835,"C",40473,27605,47057,"C",40800,27222,44317,"C",41739,27314,46559,"C",41896,27132,45186,"O",43153,26820,44703],[2,"N",36393,26309,44946,"C",36147,25680,43678,"C",36753,26532,42593,"O",36619,27753,42610,"C",34628,25518,43354,"C",33749,25027,44480,"C",32293,24938,43954,"C",34196,23635,44927],[2,"N",37407,25868,41651,"C",38047,26490,40528,"C",37222,26189,39294,"O",36919,25038,38996,"C",39485,25987,40442,"O",40067,26353,39228],[2,"N",36798,27241,38601,"C",35879,27067,37499,"C",36417,27521,36195,"O",37192,28472,36114,"C",34565,27892,37757,"O",34911,29260,37780,"C",33935,27557,39093],[2,"N",35913,26883,35164,"C",36173,27271,33807,"C",34956,26980,32921,"O",34334,25932,33056,"C",37475,26696,33237,"C",37271,25371,32518,"C",38588,24722,32193,"O",39011,24716,31035,"N",39276,24241,33235],[2,"N",34619,27913,32021,"C",33447,27762,31172,"C",33654,28307,29783,"O",34282,29337,29581,"C",32197,28445,31758,"O",32121,28406,33177],[2,"N",33065,27630,28827,"C",33079,28029,27426,"C",31623,28192,26924,"O",30809,27306,27139,"C",33751,26936,26596],[2,"N",31335,29320,26263,"C",30036,29617,25706,"C",30070,29445,24235,"O",31014,29840,23576,"C",29580,31057,26004,"C",29744,31493,27457,"C",28955,32790,27707,"C",29268,30406,28400],[0,"N",29011,28863,23698,"C",28914,28692,22270,"C",27449,28852,21794,"O",26548,29085,22594,"C",29495,27367,21822,"O",28769,26311,22431],[0,"N",27242,28738,20485,"C",25907,28828,19906,"C",25637,27610,19031,"O",26578,27004,18502,"C",25783,30100,19082,"C",24746,31055,19606,"C",25262,31964,20666,"C",24370,33159,20896,"N",23565,33067,22116],[0,"N",24347,27241,18912,"C",23890,26159,18038,"C",23465,26793,16705,"O",22468,27514,16605,"C",22744,25361,18691,"C",22197,24249,17839,"O",22333,24185,16631,"O",21499,23400,18535],[0,"N",24306,26618,15708,"C",24120,27224,14397,"C",22733,26982,13770,"O",22253,27782,12959,"C",25197,26620,13500,"C",25782,25418,14255,"C",25158,25405,15647],[0,"N",22102,25868,14140,"C",20808,25515,13592,"C",19642,25894,14497,"O",18485,25518,14263,"C",20788,24028,13236,"C",21883,23678,12230],[0,"N",19947,26675,15520,"C",18953,27080,16478,"C",18485,28527,16241,"O",19247,29475,16324,"C",19535,26878,17894,"C",18594,27326,18995,"C",17229,26703,18853,"O",17223,25423,19122,"O",16238,27334,18508],[2,"N",17223,28713,15963,"C",16721,30081,15726,"C",16252,30778,16982,"O",16130,32016,17032,"C",15653,30197,14606,"C",16153,29816,13209,"C",16752,30979,12431],[2,"N",15947,30028,18014,"C",15518,30726,19209,"C",16719,31382,19892,"O",17848,31075,19572,"C",14808,29804,20159,"C",13660,29067,19475,"C",13220,27806,20205,"N",14107,26668,19929,"C",14022,25473,20543,"N",13074,25215,21455,"N",14893,24514,20225],[2,"N",16466,32275,20830,"C",17556,32895,21617,"C",18047,31817,22607,"O",17261,31214,23350,"C",17066,34169,22383,"C",18138,35140,22893,"O",19342,34900,22441,"O",17869,36079,23620],[2,"N",19332,31537,22589,"C",19813,30482,23433,"C",21313,30614,23723,"O",22014,31471,23163,"C",19587,29168,22690,"C",20525,29025,21542,"N",20463,29871,20449,"C",21589,28172,21361,"C",21457,29524,19635,"N",22152,28501,20151],[2,"N",21794,29725,24576,"C",23186,29642,24887,"C",23560,28198,25094,"O",22822,27446,25751,"C",23539,30421,26172,"C",24809,30004,26907,"SE",25267,31128,28434,"C",24039,30502,29781],[2,"N",24727,27824,24558,"C",25309,26518,24782,"C",26473,26689,25753,"O",27280,27604,25585,"C",25774,25883,23498,"C",26330,24495,23824,"C",24599,25766,22512],[2,"N",26523,25836,26783,"C",27490,25939,27850,"C",28206,24643,28184,"O",27592,23577,28324,"C",26807,26545,29100,"C",27624,26578,30402,"C",28433,27875,30483,"C",26663,26556,31586],[2,"N",29570,24758,28273,"C",30498,23666,28697,"C",31309,24178,29887,"O",31846,25267,29857,"C",31382,23102,27549,"C",32580,22257,28045,"C",32149,20868,28496,"C",33571,22109,26911],[2,"N",31316,23446,30963,"C",31936,23929,32144,"C",32548,22803,32951,"O",32072,21662,32966,"C",30836,24762,32896,"C",31092,25119,34364,"C",29895,25891,34934,"O",29128,26477,34240,"O",29752,25789,36207],[2,"N",33687,23123,33542,"C",34476,22227,34373,"C",34711,22864,35722,"O",35028,24055,35828,"C",35847,21919,33684,"C",35703,21134,32431,"C",35570,19747,32469,"C",35750,21750,31184,"C",35481,19010,31287,"C",35667,21032,29995,"C",35521,19648,30050],[2,"N",34542,22081,36765,"C",34708,22587,38080,"C",35324,21553,39010,"O",34848,20418,39137,"C",33370,23078,38662,"C",33622,23736,40022,"C",32674,24048,37697],[2,"N",36380,21965,39676,"C",37026,21099,40617,"C",37366,21798,41927,"O",37702,23002,41962,"C",38162,20279,40014,"O",39288,20337,40822,"C",38468,20722,38631],[2,"N",37222,21065,43011,"C",37478,21595,44352,"C",38969,21558,44677,"O",39687,20699,44199,"C",36695,20847,45444],[2,"N",39395,22490,45479,"C",40789,22550,45871,"C",40987,23299,47170,"O",40042,23715,47840,"C",41557,23246,44760],[2,"N",42245,23476,47523,"C",42616,24292,48658,"C",42805,23562,49939,"O",42948,24201,51009],[0,"N",42803,22231,49842,"C",43006,21375,50998,"C",44016,20291,50633,"O",45090,20176,51246,"C",41691,20772,51519,"C",40890,21807,52325,"C",41990,19549,52392,"C",39386,21715,52092]]}
const canvas = $('gfp')
const region = $('figure')
const button = $('spin')
const dial = $('angle')
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const engine = new Inertia()
let renderer, options, camera
let frame = 0, last = 0, elapsed = 0, base = 0, yaw = 0, pitch = 0
let visible = false, failed = false, playing = !reduced.matches, drag = null

function fallback() {
  failed = true
  region.classList.remove('live')
  $('transport').hidden = true
  cancelAnimationFrame(frame)
}

function start() {
  const model = readReference(entry)
  const config = {...finishDefaults(), ...galleryProfile(model.atoms.length),
    mode:'reference', palettes:readPalettes({}), line:1, ghost:.75, pixel:4,
    squares:.9, strength:.77}
  renderer = new Renderer(canvas)
  renderer.load(model,config)
  options = forPress(config)
  camera = frameModel(renderer.cloud,model.atoms.length,model.extent,entry.view)
  camera.zoom *= 1.064
  canvas.addEventListener('webglcontextlost', fallback)
  $('transport').hidden = false
  button.dataset.running = String(playing)
  paint(0)
  region.classList.add('live')
}

function paint(time) {
  const size = Math.min(1080, Math.round(canvas.clientWidth *
    Math.max(1.35,Math.min(devicePixelRatio,2))))
  if (size < 2) return
  renderer.resize(size,size)
  renderer.draw({...camera,yaw,pitch,lag:engine.sample(time,1.15)}, options, true)
  dial.value = Math.round(((yaw / TAU % 1) + 1) % 1 * 360)
  dial.style.setProperty('--pos', dial.value / 3.6 + '%')
  $('degrees').value = dial.value + '°'
}

function wake() {
  if (!frame && !failed && visible && !document.hidden && !$('film').open)
    frame = requestAnimationFrame(tick)
}

function tick(timestamp) {
  frame = 0
  if (!visible || document.hidden || $('film').open) { last = 0; return }
  // Limit work on high-refresh displays, and avoid jumps after scrolling away.
  if (last && playing && timestamp - last < 24) { wake(); return }
  const time = timestamp / 1000
  try {
    if (playing) {
      if (last) elapsed += Math.min(.09,(timestamp-last)/1000)
      const moving = motion(elapsed % 16,'turn',16)
      yaw = base + moving.yaw
      engine.update(time,moving.v)
    }
    last = timestamp
    paint(time)
  } catch { fallback(); return }
  if (playing || engine.events.length) wake()
}

function setPlaying(value) {
  playing = value
  button.dataset.running = String(value)
  last = elapsed = 0
  base = yaw
  engine.clear()
  wake()
}

button.addEventListener('click', () => setPlaying(!playing))
dial.addEventListener('input', () => {
  setPlaying(false)
  yaw = +dial.value * TAU / 360
  if (+dial.value === 360) yaw = TAU - .00001
})
canvas.addEventListener('pointerdown', e => {
  if (!e.isPrimary || e.button !== 0) return
  setPlaying(false)
  canvas.setPointerCapture(e.pointerId)
  drag = {x:e.clientX, y:e.clientY, yaw, pitch}
})
canvas.addEventListener('pointermove', e => {
  if (!drag || !canvas.hasPointerCapture(e.pointerId)) return
  const factor = 4.7 / canvas.clientWidth
  const next = drag.yaw + (e.clientX - drag.x) * factor
  const tilt = Math.max(-1.35,Math.min(1.35,drag.pitch + (e.clientY - drag.y) * factor))
  engine.update(performance.now()/1000, [(next-yaw)*18,(tilt-pitch)*18,0,0])
  yaw = next
  pitch = tilt
  wake()
})
canvas.addEventListener('lostpointercapture', () => {
  drag = null
  engine.update(performance.now()/1000, [0,0,0,0])
  wake()
})
reduced.addEventListener('change', () => setPlaying(!reduced.matches))
document.addEventListener('visibilitychange', () => { last = 0; wake() })
$('film').addEventListener('close', () => { last = 0; wake() })
new ResizeObserver(wake).observe(canvas)
new IntersectionObserver(([event]) => {
  visible = event.isIntersecting
  last = 0
  if (visible && !renderer && !failed) {
    try { start() } catch { fallback() }
  }
  wake()
}).observe(region)
})()
