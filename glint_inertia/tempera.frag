#version 300 es
precision highp float;
precision highp int;
uniform highp usampler2D indexMap;
uniform highp sampler2D seeds;
uniform vec4 params; // tracer lag, dye lag, facet weight, engraving
uniform vec4 style; // cell width, spare, short side in pixels, vertical lag
uniform vec4 view;
in vec3 localPos,v,n;
in vec2 fields;
in vec4 uv4;
uniform highp sampler3D pigment;
out vec4 tempera;
flat in int element;
uniform bool byElement;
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
 float crisp=definition;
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
 float tooth=.012*dry.x+.006*daub.z+.006*dust.y;
 float hair=.029+.060*crisp+.021*(g-.5)+.011*lag;
 float joint=1.-smoothstep(hair-.65*aa,hair+.65*aa,d+tooth);
 joint=mix(joint,.16,smoothstep(.22,.62,aa));
 vec3 reserve=mix(shadowHue,paper,smoothstep(.00,.67,vkey+.044*seedval+.12*stain.z));
 float keep=sat(.105+.205*crisp+.54*exposed+.14*lag);
 float planes=clamp(.13+.38*crisp+.14*vigour+.20*exposed-.16*abs(bend),.18,.88);
 vec3 painted=mix(body,printDye,planes);
 if(byElement){
  vec3 dye=elements[element];
  float tone=sat(.66*val+.34*stepTone+.08*speckle);
  vec3 pigmentBody=mix(ink,dye,.47+.53*smoothstep(.03,.53,tone));
  pigmentBody=mix(pigmentBody,paper,.54*smoothstep(.52,.98,tone));
  painted=mix(pigmentBody,painted,.086+.10*crisp);
 }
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
