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
