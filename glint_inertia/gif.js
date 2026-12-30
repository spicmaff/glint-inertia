// GIF89a. One weighted median-cut palette for the loop, including selected exact
// swatches. No frame-to-frame dithering. Readback from WebGL is bottom-up.
class GifLoop{
  constructor(w,h,swatches){
    this.w=w;this.h=h;
    this.chunks=[];
    this.hist=new Map();
    this.swatches=swatches.map(s=>rgb(s).map(v=>Math.round(v*255)));
    this.lut=new Int16Array(65536).fill(-1);
  }
  key(a,b,c){return (a>>3)*2048+(b>>2)*32+(c>>3);}
  observe(frame){
    for(let i=0;i<frame.length;i+=4){
      const a=frame[i],b=frame[i+1],c=frame[i+2],key=this.key(a,b,c);
      let k=this.hist.get(key);
      if(!k){k=[0,0,0,0];this.hist.set(key,k);}
      k[0]+=a;k[1]+=b;k[2]+=c;k[3]++;
    }
  }
  chunk(...args){this.chunks.push(Uint8Array.from(args));}
  text(s){this.chunks.push(new TextEncoder().encode(s));}
  prepare(){
    const stats=rows=>{
      const lo=[256,256,256],hi=[0,0,0],sum=[0,0,0];
      let total=0;
      for(const row of rows){
        for(let i=0;i<3;i++){
          lo[i]=Math.min(lo[i],row[i]);hi[i]=Math.max(hi[i],row[i]);sum[i]+=row[3]*row[i];
        }
        total+=row[3];
      }
      const scores=hi.map((c,i)=>(c-lo[i])*[.97,1.22,.81][i]);
      const range=Math.max(...scores);
      return {rows,score:range*Math.sqrt(total),axis:scores.indexOf(range),total,mean:sum.map(c=>Math.round(c/total))};
    };
    const rows=[...this.hist.values()].map(([r,g,b,n])=>[r/n,g/n,b/n,Math.pow(n,.75)]);
    const boxes=[stats(rows)];
    while(boxes.length<256-this.swatches.length){
      boxes.sort((a,b)=>b.score-a.score);
      const box=boxes[0];
      if(!box.score)break;
      const list=box.rows.sort((a,b)=>a[box.axis]-b[box.axis]);
      let count=0,i=0;
      while(i<list.length-1 && count<box.total*.5)count+=list[i++][3];
      boxes[0]=stats(list.slice(0,i));boxes.push(stats(list.slice(i)));
    }
    const p=this.palette=[...this.swatches,...boxes.map(b=>b.mean)];
    this.text('GIF89a');
    this.chunk(this.w,this.w>>8,this.h,this.h>>8,247,5,0);
    const table=new Uint8Array(768);table.set(p.flat());this.chunks.push(table);
    this.chunk(33,255,11);this.text('NETSCAPE2.0');this.chunk(3,1,0,0,0);
    this.swatches.forEach(([a,b,c],i)=>{this.lut[this.key(a,b,c)]=i;});
  }
  index(r,g,b){
    const key=this.key(r,g,b);
    let best=this.lut[key];
    if(best>=0)return best;
    let dist=Infinity;
    for(let i=0;i<this.palette.length;i++){
      const c=this.palette[i];
      const d=(r-c[0])**2+1.6*(g-c[1])**2+.80*(b-c[2])**2;
      if(d<dist){best=i;dist=d;}
    }
    this.lut[key]=best;
    return best;
  }
  add(frame,delay){
    const w=this.w,h=this.h;
    this.chunk(33,249,4,4,delay,delay>>8,0,0,44,0,0,0,0,w,w>>8,h,h>>8,0,8);
    const out=new Uint8Array(w*h*2+32);
    let width=9,next=258,bits=0,buf=0,at=0;
    const dict=new Map();
    function emit(code){
      buf|=code<<bits;bits+=width;
      while(bits>=8){out[at++]=buf&255;buf>>>=8;bits-=8;}
    }
    emit(256);
    let prefix=-1;
    for(let y=h-1;y>=0;y--)for(let i=y*w*4;i<(y+1)*w*4;i+=4){
      const c=this.index(frame[i],frame[i+1],frame[i+2]);
      if(prefix===-1){prefix=c;continue;}
      const k=(prefix<<8)|c;
      const word=dict.get(k);
      if(word!==undefined){prefix=word;continue;}
      emit(prefix);
      if(next===(1<<width)&&width<12)width++;
      if(next<4096)dict.set(k,next++);
      else{emit(256);dict.clear();width=9;next=258;}
      prefix=c;
    }
    emit(prefix);
    if(next===(1<<width)&&width<12)width++;
    emit(257);
    if(bits)out[at++]=buf;
    const blocks=new Uint8Array(at+Math.ceil(at/255)+1);
    for(let k=0,pos=0;k<at;k+=255){
      const n=Math.min(255,at-k);blocks[pos++]=n;
      blocks.set(out.subarray(k,k+n),pos);pos+=n;
    }
    this.chunks.push(blocks);
  }
  finish(){this.chunk(59);return new Blob(this.chunks,{type:'image/gif'});}
}

// Supersample the printed ink and transparent cut-outs before quantization.
function halfSize(raw,w,h){
  const res=new Uint8Array(w*h*4), stride=8*w;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    let i=y*stride*2+x*8;
    const dest=(y*w+x)*4;
    for(let k=0;k<3;k++,i++)res[dest+k]=(raw[i]+raw[i+4]+raw[i+stride]+raw[i+stride+4]+2)>>2;
    res[dest+3]=255;
  }
  return res;
}
