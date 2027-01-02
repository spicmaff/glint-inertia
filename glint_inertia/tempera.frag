#version 300 es
precision highp float;
precision highp int;
uniform highp usampler2D indexMap;
uniform highp sampler2D seeds;
uniform vec4 params; // tracer lag, dye lag, facet weight, engraving
uniform vec4 style; // cell width, molecular facets, short side in pixels, vertical lag
uniform vec4 view;
in vec3 localPos,v,n;
in vec2 fields;
in vec4 uv4;
uniform highp sampler3D pigment;
out vec4 tempera;
flat in int element;
uniform bool smallMolecule,byElement,cpk;
uniform vec3 elements[15];
uniform vec3 paper,ink,coral,teal,sand,gold;
uniform float pigmentBias;

// Translate the two original tonal scales to the chosen pigments. Keep
// the hand-tuned highlights and shadows at the original swatch settings.
vec3 pigmentScale(vec3 tone,vec3 anchor,vec3 dye){
 const vec3 luma=vec3(.27,.53,.20);
 float l=dot(tone,luma),m=dot(anchor,luma);
 vec3 shadow=mix(ink,dye*.30,.63);
 vec3 high=mix(vec3(1.),paper,.29);
 vec3 tint=mix(shadow,dye,smoothstep(.04,m,l));
 tint=mix(tint,high,smoothstep(m,.94,l));
 return mix(tone,tint,smoothstep(.003,.19,length(dye-anchor)));
}
const vec3 vermilion=vec3(221.,50.,32.)/255.;
const vec3 turquoise=vec3(8.,117.,113.)/255.;
uniform float definition;
float sat(float v){return clamp(v,0.,1.);}
vec3 local(vec3 p){
 float b=-p.y*view.w+p.z*view.z;
 return vec3(p.x*view.x-b*view.y,p.y*view.z+p.z*view.w,p.x*view.y+b*view.x);
}
float fibre(vec2 p){
 vec3 h=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
 h+=dot(h,h.yzx+33.33);
 return fract((h.x+h.y)*h.z);
}
float pattern(float value,float thickness,float grad){
 float r=abs(fract(value+.5)-.5);
 float w=max(.001,grad);
 return mix(1.-smoothstep((thickness-.54)*w,(thickness+.54)*w,r),min(1.,thickness*2.*w),smoothstep(.275,.8,w));
}
float diff(float v){return length(vec2(dFdx(v),dFdy(v)));}
float latitude(vec3 p){
 return pigmentBias+.82*p.y-.46*p.x+.38*p.z+.167*sin(dot(p,vec3(3.9,6.31,5.3))+.1)+.23*sin(dot(p,vec3(3.7,-2.61,-4.46))-.25)+.078*sin(dot(p,vec3(-7.,9.,6.)));
}
void main(){
 vec3 N=normalize(n),objn=local(N);
 vec3 pp=localPos;
 ivec3 cell=clamp(ivec3((pp+1.)*20.),ivec3(0),ivec3(39));
 ivec2 uv=ivec2(cell.x*3,cell.y+40*cell.z);
 vec4 best=vec4(0.),axis=vec4(0.);
 float first=10.,second=10.;
 for(int i=0;i<3;i++){
  uvec4 ids=texelFetch(indexMap,uv+ivec2(i,0),0);
  for(int j=0;j<4;j++){
   uint id=ids[j];
   ivec2 st=ivec2(int(id&255u)*2,int(id>>8));
   vec4 q=texelFetch(seeds,st,0);
   vec4 a=texelFetch(seeds,st+ivec2(1,0),0);
   vec3 gap=pp-q.xyz;
   float x=dot(gap,a.xyz),y=dot(gap,cross(objn,a.xyz));
   float r=dot(gap,gap)-.77*min(x*x,y*y);
   if(r<first){second=first;first=r;best=q;axis=a;}
   else if(r<second)second=r;
  }
 }
 float aa=clamp(length(vec2(length(dFdx(pp)),length(dFdy(pp))))/style.x,.013,1.);
 float d=(sqrt(second)-sqrt(first))/style.x;
 float g=axis.w,r=best.w;
 float shell=fields.x,relief=fields.y;
 vec3 offset=.020*local(vec3(params.y,style.w,0.))*v.z;
 vec3 q=best.xyz+offset;
 float z=latitude(q);
 float z1=latitude(pp+offset);
 float wave=.65*sin(8.*q.y+5.*q.z-2.*q.x)+.62*cos(6.*q.x+5.*q.y-3.*q.z)+.42*cos(9.*q.z+3.*q.x);
 float seedval=(r-.5)*.8+(g-.5)*.34;
 float scatter=.68*seedval+.33*(shell-.55);
 float light=dot(N,normalize(vec3(-.44+.23*params.y,.63,.61)));
 float shade=sat(.26+.53*shell+.29*light+.135*v.z);
 float border=z+.22*mix(0.,scatter,params.z)+.05;
 float coast=1.-smoothstep(.074,.10,abs(border-.04));
 float resolution=style.z/900.;
 float turn=params.x*(.78*v.x+.77*v.y+.38)+style.w*(.51*v.x-.63*v.y+.4);
 float shore=abs(z1+.065)/max(.0001,diff(z1));
 float grain=fibre(gl_FragCoord.xy)+.48*fibre(floor(gl_FragCoord.xy/2.5))-.74;
 vec3 mainN=normalize(local(N)),bN=normalize(uv4.xyz);
 vec3 light0=local(normalize(vec3(-.44,.63,.61)));
 float bend=clamp(uv4.w,-1.7,1.7);
 float nearL=dot(mainN,light0),broadL=dot(bN,light0);
 float micro=nearL-broadL;
 float edge=pow(1.-sat(N.z),1.85);
 float val=sat(.178+.401*shell+.29*broadL+.13*v.z+.31*micro+.111*bend-.10*edge);
 float mid=4.*val*(1.-val);
 float lag=params.x*(.72+.35*mainN.y)+.4*style.w;
 vec4 stain=(texture(pigment,pp*.1137)-.5)*1.95;
 vec4 daub=(texture(pigment,pp*.405+stain.xyz*.011)-.5)*1.97;
 vec4 dry=(texture(pigment,pp*1.35+daub.yzx*.014)-.5)*2.;
 vec4 dust=(texture(pigment,pp*3.93+dry.zxy*.006)-.5)*2.;
 float speckle=.31*daub.z+.55*dry.x+.46*dust.w;
 float crisp=definition;
 float tooth=.012*dry.x+.006*daub.z+.006*dust.y;
 float hair=.029+.060*crisp+.021*(g-.5)+.011*lag;
 float joint=1.-smoothstep(hair-.65*aa,hair+.65*aa,d+tooth);
 joint=mix(joint,.16,smoothstep(.22,.62,aa));
 if(smallMolecule){
  // Pigment II. Anchor the strokes to each atom's frame, not the camera.
  float a=floor(uv4.w);
  float facets=style.y;
  vec3 lightVec=normalize(vec3(-.57,.79,.64));
  float sun=dot(N,lightVec);
  vec3 pole=normalize(uv4.xyz);
  vec3 transverse=normalize(cross(pole,abs(pole.z)>.94?vec3(0.,1.,0.):vec3(0.,0.,1.)));
  float rot=a*2.399963+.3;
  vec3 across=cos(rot)*transverse+sin(rot)*cross(pole,transverse);
  vec3 dir=normalize(.85*pole+.64*across);
  vec3 bdir=normalize(cross(dir,pole));
  vec3 cdir=cross(dir,bdir);
  vec3 pos=vec3(dot(dir,objn),dot(bdir,objn),dot(cdir,objn));
  vec3 brush=pos+vec3(.030*lag+.055*params.y,.016*lag,.014*params.y);
  brush.x+=.105*brush.z*brush.y+.038*sin(4.7*brush.y+a);
  vec3 off=fract(vec3(a*.3887,a*.6251,a*.1256));
  vec4 mass=texture(pigment,off+brush*vec3(.048,.025,.032))*2.-1.;
  vec4 swipe=texture(pigment,off.gbr+brush*vec3(.126,.027,.063)+mass.xyz*.005)*2.-1.;
  vec4 bristle=texture(pigment,off.brg+brush*vec3(.47,.043,.144)+swipe.yzw*.009)*2.-1.;
  float grit=.51*bristle.x+.29*dry.x+.31*dust.y+.32*grain;
  float raw=sun+.12*v.z-.52*fields.x-.08*(1.-N.z);
  float value=sat(.407+.492*raw+.047*mass.x+.042*swipe.y+.018*grit);
  float banding=value+.075*swipe.z+.066*mass.w+.048*bristle.y+(.04+.29*facets)*seedval;
  float w=.095-.072*crisp;
  float quant=.06+.145*smoothstep(.13-w,.13+w,banding)
     +.175*smoothstep(.30-w,.30+w,banding)
     +.22*smoothstep(.53-w,.53+w,banding)
     +.164*smoothstep(.70-w,.70+w,banding)
     +.168*smoothstep(.88-w,.88+w,banding);
  float tone=sat(mix(value,quant,.29+.57*crisp)+.025*grit+.035*swipe.w+(.012+.134*facets)*seedval);
  vec3 darkInk=vec3(.043,.134,.167);
  vec3 deep=mix(darkInk,elements[element],.22);
  vec3 lake=elements[element];
  vec3 wash=mix(lake,paper,.38);
  vec3 lightWash=mix(lake,paper,.7);
  if(cpk){
    deep=mix(ink,lake,.51);
  } else if(element==1){
    deep=vec3(.029,.144,.207);lake=vec3(.005,.404,.410);
    wash=vec3(.16,.625,.559);lightWash=vec3(.719,.825,.647);
  } else if(element==4){
    deep=vec3(.47,.060,.115);lake=vec3(.881,.151,.089);
    wash=vec3(.982,.331,.13);lightWash=vec3(1.,.701,.346);
  } else if(element==3){
    deep=vec3(.103,.111,.345);lake=vec3(.273,.303,.724);
    wash=vec3(.45,.541,.889);lightWash=vec3(.79,.75,.91);
  } else if(element==2){
    deep=vec3(.53,.395,.262);lake=vec3(.882,.791,.608);
    wash=vec3(.976,.921,.761);lightWash=vec3(1.,.971,.867);
  } else if(element==5){
    deep=vec3(.48,.239,.088);lake=vec3(.89,.59,.056);
    wash=vec3(1.,.781,.187);lightWash=vec3(1.,.937,.546);
  }
  vec3 coat=mix(deep,lake,smoothstep(.01,.53,tone));
  coat=mix(coat,wash,smoothstep(.47,.74,tone));
  coat=mix(coat,lightWash,smoothstep(.696,.966,tone));
  // Original follows the two editable pigments. Balance keeps the element
  // colours, allowing a light tint when the palette is changed.
  vec3 tint=coat;
  if(element==1)tint=pigmentScale(coat,turquoise,teal);
  if(element==4)tint=pigmentScale(coat,vermilion,coral);
  if(!byElement)coat=mix(tint,element==1?teal:element==4?coral:lake,.15);
  else if(!cpk)coat=mix(coat,tint,.24);
  // A few matte, ragged, high-value planes. Leave the contour open on the lit edge.
  float ground=smoothstep(.834,.954,tone+.086*swipe.y+.192*bristle.w);
  coat=mix(coat,paper,ground*.82);
  float veil=smoothstep(.34,.75,.49*swipe.x+.45*mass.z+.32*bristle.w);
  coat=mix(coat,mix(lightWash,paper,.4),veil*(.20+.23*crisp));
  float fell=smoothstep(.42,.91,.75*swipe.w+.31*bristle.y+.22*mass.z-.21);
  coat=mix(coat,deep,.55*fell);
  // Dry transverse strokes cut across the shaded planes. Controlled loss of edges
  // on the curvature keeps these strokes away from silhouettes.
  float phase=brush.x*(2.87+.34*sin(rot*1.6))+.052*swipe.w+.137*mass.x+.10*sin(pos.z*3.1+rot)+.20*sin(rot+1.62*pos.z)+a*.13;
  float grad=diff(phase);
  float sharp=smoothstep(.04,.40,N.z);
  float hold=smoothstep(-.22,.47,swipe.z*.51+mass.y*.70+.34*bristle.z+.12*grain);
  float scratch=pattern(phase,(.40+1.46*crisp)*resolution*(1.+.46*mass.z),grad);
  float inner=pattern(phase-.118,(.34+.42*crisp)*resolution,grad);
  float arcs=scratch*(.88+.08*grit)+inner*.56;
  float show=sharp*hold*(1.-smoothstep(.17,.43,grad));
  vec3 reserve=mix(lightWash,paper,.8);
  coat=mix(coat,reserve,arcs*show*(.39+.61*crisp)*(1.-.75*facets));
  float hatch=pattern(phase*3.4+.03*bristle.w,(.36+.44*crisp)*resolution,grad*3.4);
  coat=mix(coat,deep,hatch*show*(1.-smoothstep(.41,.70,tone))*.75*crisp);
  // The interaction between grain, thin washes and one broken edge remains visible up close.
  float broken=joint*smoothstep(-.48,.61,.1+.53*mass.x+.30*bristle.w-.22*swipe.x+.20*crisp);
  coat=mix(coat,mix(deep,reserve,smoothstep(.04,.44,value)),broken*(.15+.81*crisp)*facets);
  float swipeEdge=pattern(phase+.19,(.78+1.65*crisp)*resolution,grad);
  float tilt=smoothstep(.12,.77,.41*swipe.w+.41*mass.z+.38*bristle.y+.12*dry.y);
  coat=mix(coat,mix(lightWash,paper,.32),swipeEdge*tilt*(.66-.38*facets)*sharp);
  float toothy=smoothstep(.32,.68,.59*mass.w+.53*swipe.y+.36*bristle.z);
  coat=mix(coat,deep,toothy*crisp*.27);
  float flecks=smoothstep(.78,.93,g)*smoothstep(.17,.61,.49*mass.y+.34*swipe.z+.4*bristle.z+.12*grain+.075+.135*facets);
  coat=mix(coat,mix(gold,sand,.37),flecks*(.61+.28*crisp));
  float ridge=.30+.066*mass.z+.02*grit+.038*lag;
  float grazing=1.-smoothstep(.005,.065+.24*diff(N.z),abs(N.z-ridge));
  coat=mix(coat,mix(sand,paper,.5),grazing*sat(.28-.55*sun+.42*swipe.y)*(.24+.54*crisp));
  coat=mix(coat,deep,smoothstep(.16,.9,fields.x)*.58);
  coat+=.028*grit+.064*grain+.022*dust.w;
  if (element==0){
    // A narrow, matte stroke with darker ends. The double bond retains a paper gap.
    float along=fields.y;
    float socket=smoothstep(.06,.27,min(along,1.-along)+.029*daub.x);
    float lum=.42+.29*sun+.065*stain.z+.055*swipe.x+.032*grit;
    float paint=smoothstep(.20,.72,lum);
    vec3 stroke=mix(vec3(.111,.235,.213),vec3(.76,.696,.515),paint);
    stroke=mix(stroke,vec3(.927,.84,.654),smoothstep(.64,.74,lum)*.72);
    coat=mix(vec3(.082,.154,.157),stroke,(.38+.62*socket));
    if(cpk)coat=mix(coat,mix(teal,coral,paint),.17);
    if(cpk)coat=mix(coat,vec3(lum),.68);
    coat+=.065*grain+.04*dry.x;
  }
  // Nonzero object IDs separate touching atoms in the outline pass.
  tempera=vec4(clamp(coat,0.,1.),(1.+mod(a-1.,255.))/255.);
  return;
 }
 vec3 seed=best.xyz;
 float territory=latitude(pp)+.053;
 float pooled=.38*wave+.39*stain.z+.19*daub.x;
 float spread=latitude(seed)+.050+seedval*.133;
 float layer=territory+.047*stain.w+.015*daub.z+.007*dry.y+.008*params.y;
 float washSplit=smoothstep(-.126,.132,layer);
 float blockSplit=smoothstep(-.057,.05,spread);
 float reliefMix=sat(.38+.45*mid+.32*pooled);
 float block=reliefMix*(.76+.18*stain.w+.10*dry.x);
 float red=mix(washSplit,blockSplit,block);
 float dryEdge=1.-smoothstep(.043-.54*aa,.089+.5*aa,d+.029*dry.z+.020*dust.w);
 float translucent=1.-smoothstep(.005,.15,abs(layer-.012));
 float blush=sat(val+.307*seedval*block+.066*pooled+.075*stain.x+.031*daub.y+.022*dry.z-.019*dryEdge);
 // Three density ranges for each pigment, with cool colours in the reflected light.
 vec3 cold=mix(vec3(.031,.105,.133),vec3(.018,.373,.38),smoothstep(.025,.56,blush));
 cold=mix(cold,vec3(.207,.635,.582),smoothstep(.49,.785,blush));
 cold=mix(cold,vec3(.915,.888,.73),smoothstep(.70,1.05,blush));
 vec3 warm=mix(vec3(.246,.040,.105),vec3(.709,.101,.099),smoothstep(-.04,.47,blush));
 warm=mix(warm,vec3(.946,.307,.136),smoothstep(.38,.687,blush));
 warm=mix(warm,vec3(1.,.823,.568),smoothstep(.64,1.08,blush));
 float transfer=smoothstep(.35,.76,red);
 vec3 body=mix(pigmentScale(cold,turquoise,teal),pigmentScale(warm,vermilion,coral),transfer);
 float broken=sat(.37+pooled+.55*seedval+.28*dry.z+.55*val);
 vec3 softPaper=mix(sand*vec3(.72,.49,.5),paper,smoothstep(.12,.79,val+.21*stain.z+.15*seedval));
 float lightInk=1.-smoothstep(.010,.135,abs(mix(layer,spread,.49)-.009));
 body=mix(body,softPaper,sat(mix(translucent,lightInk,.72)*broken*1.19));
 // Offset underprinting inside the colour, with only patches of the perimeter visible.
 float veil=smoothstep(.08,.27, .23*stain.z+.19*wave+.21*seedval+.055*dry.x+.09*daub.x-.115*mainN.y+.03*params.y);
 vec3 over=mix(teal,gold,smoothstep(.08,.78,blush-.28*red+.20*stain.z));
 body=mix(body,over,veil*(.16+.292*mid));
 float sparks=smoothstep(.86,1.14,g+.18*seedval+.19*daub.y+.14*dry.x)*mid;
 vec3 accent=mix(coral*.49,gold,step(.36,r));
 body=mix(body,accent,sparks*.65);
 // Flakes of dry ink and lost edges. No registration marks, no drawn colour border.
 float diluted=sat(.46*val+.40*wave+.53*stain.x+.27*daub.y+.11*dry.z+.06*dust.w);
 float translucentPaper=smoothstep(.46,1.05,diluted)*smoothstep(.23,.85,val);
 body=mix(body,paper,translucentPaper*.50);
 vec3 shadowHue=mix(mix(ink,teal,.12),mix(ink,coral,.17),red);
 body=mix(shadowHue,body,.66+.34*smoothstep(-.10,.29,val));
 float pigmentBreak=smoothstep(.12,.72,.305+.30*wave+.41*stain.y+.24*daub.x+.18*dry.y+.12*dust.x+.36*val-.13*abs(bend));
 float outline=dryEdge*pigmentBreak*mid*sat(.80+.57*lag);
 vec3 lip=mix(shadowHue,paper,smoothstep(.03,.64,val+.28*seedval+.26*stain.x));
 body=mix(body,lip,1.03*outline);
 // Grain and staccato accents travel in the local tangent frame.
 float pick=smoothstep(.39,.72,speckle+.16*seedval)*smoothstep(.08,.44,val);
 body=mix(body,mix(paper,gold,smoothstep(.13,.74,pooled+.24)),.58*pick);
 body*=1.-.24*smoothstep(.44,.67,-speckle);
 float chisel=smoothstep(.49,.74,.52*dust.z+.44*dry.w+.32*daub.w)*mid;
 body=mix(body,mix(gold,teal,red),chisel*.91);
 // Broken engraved arcs bend across each fold. Their strength follows acceleration.
 float ridge=relief*23.4+1.36*dot(pp,vec3(.7,.61,-.35))+1.68*bend+.18*stain.z;
 float rf=diff(ridge);
 float engrave=pattern(ridge, (.95+.66*lag)*resolution,rf);
 float show=smoothstep(.01,.54, (.28+.67*micro+.4*pooled+.35*stain.w-.09*bend+.18*daub.z));
 float viewEdge=smoothstep(.35,.92,1.-N.z+.48*abs(micro));
 float aLine=show*engrave*sat(.82+.49*lag);
 vec3 trace=mix(ink,paper,smoothstep(-.15,.42,micro+.24*stain.x+.13*mainN.y));
 body=mix(body,trace,aLine*.85*params.w);
 float twin=pattern(ridge-.115, (.44+.24*lag)*resolution,rf)*smoothstep(.1,.45,.20*stain.y+.4*mid+.3*daub.x-.16);
 body=mix(body,gold,twin*show*.72*params.w);
 float etch=2.76*ridge+.77*mainN.x+.024*daub.y;
 float fineStroke=pattern(etch,.49*resolution,diff(etch));
 float hatchArea=smoothstep(.08,.56,-micro+.46*stain.x+.3*wave+.20*daub.w+.15*viewEdge)*mid;
 body=mix(body,mix(ink,paper,smoothstep(.56,.86,val)),fineStroke*hatchArea*.64*params.w);
 float grazing=1.-smoothstep(.006,.036,abs(N.z-.205+micro*.26));
 body=mix(body,ink,grazing*smoothstep(.015,.23,-micro+.17*stain.x)*.58*params.w);
 body*=1.-.165*edge;
 body+=grain*.080+(.039*dry.y+.049*dust.x);
 // Matte, broken underprint. Build a fresh colour from the original planes,
 // the broad lighting of the wash, and a dry relief-dependent key line.
 float exposed=smoothstep(.04,.40,val)*(1.-smoothstep(.72,.99,val));
 float vkey=sat(.835*val+.127*shade+.002+.042*stain.y+.038*micro);
 float vigour=sat(.38+.47*exposed+.29*wave+.15*stain.w-.09*abs(bend));
 float facet=sat(.33+.49*crisp+.27*vigour);
 float stepTone=sat(vkey+.048*wave+.028*stain.x+seedval*(.23+.225*crisp)*facet);
 float warmSide=mix(red,smoothstep(-.012,.025,border),.56+.21*exposed);
 vec3 carmine=mix(vec3(.228,.037,.089),vec3(.69,.100,.095),smoothstep(.012,.455,stepTone));
 carmine=mix(carmine,vec3(.929,.25,.129),smoothstep(.40,.706,stepTone));
 carmine=mix(carmine,vec3(1.,.72,.47),smoothstep(.68,1.055,stepTone));
 vec3 peacock=mix(vec3(.026,.106,.147),vec3(.024,.394,.387),smoothstep(-.05,.51,stepTone));
 peacock=mix(peacock,vec3(.205,.618,.551),smoothstep(.43,.75,stepTone));
 peacock=mix(peacock,vec3(.86,.864,.709),smoothstep(.69,1.06,stepTone));
 vec3 printDye=mix(pigmentScale(peacock,turquoise,teal),pigmentScale(carmine,vermilion,coral),smoothstep(.175,.79,warmSide));
 float lift=mix(translucent,coast,sat(.49+crisp*.34+.13*stain.w));
 vec3 ochre=mix(sand*vec3(.58,.32,.23),sand,smoothstep(.10,.79,vkey+.33*seedval));
 vec3 buff=mix(ochre,paper,smoothstep(-.40,.24,wave+.9*seedval+.65*val-.245+.13*stain.y));
 printDye=mix(printDye,buff,lift*sat(.79+.29*val+.12*pooled));
 printDye=mix(printDye,ochre,(1.-smoothstep(.025,.070,g))*.92);
 printDye=mix(printDye,ink,smoothstep(.962,.995,g)*.71);
 printDye=mix(printDye,paper,.28*smoothstep(.78,1.04,vkey+.29*seedval+.13*pooled));
 // Edges taper before the highlight and in deep shade, without a second contour.
 float inkHold=clamp(.079+.44*wave+.34*stain.y+.24*vigour+.15*daub.x+.255*exposed,0.,1.);
 float coverage=smoothstep(.035,.48,inkHold+.36*(crisp-.50));
 vec3 reserve=mix(shadowHue,paper,smoothstep(.00,.67,vkey+.044*seedval+.12*stain.z));
 float keep=sat(.105+.205*crisp+.54*exposed+.14*lag);
 float planes=clamp(.13+.38*crisp+.14*vigour+.20*exposed-.16*abs(bend),.18,.88);
 vec3 painted=mix(body,printDye,planes);
 painted=mix(painted,reserve,joint*coverage*keep);
 // Select long, restrained strokes from the forms. Keep the more finely etched ridges beneath.
 float drawPhase=24.2*relief+2.55*v.z+.54*v.x+.49*bend+.03+.48*turn;
 float fw2=diff(drawPhase);
 float primary=1.-step(.5,mod(floor(drawPhase+.5),4.));
 float nib=(.49+.71*primary+.14*lag)*resolution;
 float curveLine=pattern(drawPhase,nib,fw2);
 float choose=sat(.53-.32*wave+.16*stain.z-.14*daub.x+.25*primary+.26*abs(micro));
 vec3 keyInk=mix(ink,paper,(1.-primary)*smoothstep(.115,.53,vkey));
 painted=mix(painted,keyInk,curveLine*choose*(.68+.31*crisp));
 float exposedEdge=smoothstep(.07,.58,.21-.27*wave+.33*stain.x-.14*daub.z+.34*abs(micro));
 float cut=1.-smoothstep(.23*resolution,1.48*resolution,shore);
 painted=mix(painted,ink,cut*exposedEdge*.80);
 painted*=1.-.109*edge*planes;
 painted+=planes*(grain*.099+dry.y*.014+dust.x*.017);
 tempera=vec4(clamp(painted,0.,1.),1.);

}
