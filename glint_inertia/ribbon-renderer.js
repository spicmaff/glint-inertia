// Ordered from shadow to highlight, matching the six voxel light levels.
const balanceSteps=[
  ['#263e53','#305969','#437884','#639399','#8bb7b4','#b1d6c3'],
  ['#153649','#1b535f','#1f7279','#268b89','#56b7a4','#9be1bf'],
  ['#887f84','#b7a492','#dbc7a8','#f3dfbc','#fff1d2','#fffbe7'],
  ['#393567','#454699','#6064cc','#8688f1','#a8b2fd','#d0d5ff'],
  ['#873752','#b83f53','#e7584b','#fa744e','#ff9d5c','#ffda91']
].flat();
// Exposed voxel faces are instanced quads. Ligands have their own draw call:
// hiding them exposes the intact backbone and never changes framing or depth.
class RibbonRenderer{
  constructor(gl,program){
    this.gl=gl;
    this.shader=program(`#version 300 es
      layout(location=0) in vec4 face;
      uniform mat3 turn;
      uniform vec2 scale, shift;
      uniform float depthScale;
      uniform vec3 palette[15];
      uniform bool byElement, balance;
      uniform vec3 steps[30];
      flat out vec3 pigment;
      void main(){
        int code=int(face.w), axis=(code%6)/2, ink=code/6;
        vec3 corner=vec3(0);
        corner[axis]=float(code&1);
        corner[(axis+1)%3]=float(gl_VertexID&1);
        corner[(axis+2)%3]=float(gl_VertexID>>1);
        vec3 pt=turn*((face.xyz+corner)*vec3(1,-1,1));
        gl_Position=vec4(pt.xy*scale+shift,-pt.z/512.,1);
        vec3 c=turn*((face.xyz+.5)*vec3(1,-1,1));
        float z=(c.z+.5)*depthScale;
        if(balance && ink<30){
          pigment=mix(vec3(.055,.105,.17),steps[ink],.72+.28*smoothstep(-10.,4.7,z));
          return;
        }
        if(byElement){
          // Six discrete light levels per element. Preserve hue in deep shadows.
          float level=float(ink%6)/5.;
          vec3 dye=palette[ink/6];
          vec3 shade=dye*mix(vec3(.44,.49,.59),vec3(1.),min(1.,level*1.6));
          pigment=mix(shade,vec3(1.,.976,.91),.37*smoothstep(.61,1.,level));
          pigment*=.71+.29*smoothstep(-9.,4.,z);
          return;
        }
        float back=.839*(1.-smoothstep(-10.,4.7,z))*(ink<6?1.:.13);
        pigment=mix(palette[ink],palette[0],back);
        if(ink<6)pigment*=.945+.105*smoothstep(2.,13.,z);
      }`,`#version 300 es
      precision highp float;
      flat in vec3 pigment;
      out vec4 colour;
      void main(){colour=vec4(pigment,1.);}
    `);
    this.vao=gl.createVertexArray();
    this.buffer=gl.createBuffer();
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER,this.buffer);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0,4,gl.SHORT,false,0,0);
    gl.vertexAttribDivisor(0,1);
    gl.bindVertexArray(null);
    this.fb=gl.createFramebuffer();
    this.color=gl.createRenderbuffer();
    this.depth=gl.createRenderbuffer();
  }
  load(model,view){
    if(model===this.model)return;
    const gl=this.gl,mesh=Ribbon.build(model,view);
    this.body=mesh.body.length/4;
    this.total=this.body+mesh.ligand.length/4;
    this.pitch=mesh.pitch;this.span=mesh.span;this.depthScale=mesh.pitch/mesh.depth;
    gl.bindBuffer(gl.ARRAY_BUFFER,this.buffer);
    gl.bufferData(gl.ARRAY_BUFFER,this.total*8,gl.STATIC_DRAW);
    if(this.body)gl.bufferSubData(gl.ARRAY_BUFFER,0,mesh.body);
    if(this.total>this.body)gl.bufferSubData(gl.ARRAY_BUFFER,this.body*8,mesh.ligand);
    this.model=model;
  }
  target(w,h){
    const gl=this.gl;
    if(this.w!==w||this.h!==h){
      this.w=w;this.h=h;
      const samples=Math.min(4,gl.getParameter(gl.MAX_SAMPLES));
      this.msaa=samples>1&&w*h<=4200000;
      if(this.msaa){
        gl.bindFramebuffer(gl.FRAMEBUFFER,this.fb);
        for(const [buffer,format,point] of [[this.color,gl.RGBA8,gl.COLOR_ATTACHMENT0],
                                             [this.depth,gl.DEPTH_COMPONENT24,gl.DEPTH_ATTACHMENT]]){
          gl.bindRenderbuffer(gl.RENDERBUFFER,buffer);
          gl.renderbufferStorageMultisample(gl.RENDERBUFFER,samples,format,w,h);
          gl.framebufferRenderbuffer(gl.FRAMEBUFFER,point,gl.RENDERBUFFER,buffer);
        }
        this.msaa=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;
      }
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.msaa?this.fb:null);
  }
  draw(p,o,transparent,fit){
    const gl=this.gl,w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
    this.target(w,h);
    gl.enable(gl.DEPTH_TEST);
    gl.clearColor(...paperRGB(o),transparent?0:1);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    const {p:program,uniforms:u}=this.shader;
    gl.useProgram(program);
    const side=2*Math.min(w,h),scale=side*this.pitch*p.zoom/(this.span*(fit?.zoom||1));
    gl.uniformMatrix3fv(u.turn,false,orientation(identity,p.yaw,p.pitch));
    gl.uniform2f(u.scale,scale/w,scale/h);
    gl.uniform2f(u.shift,side*p.x/w,side*(p.y-(fit?.y||0))/h);
    gl.uniform1f(u.depthScale,this.depthScale);
    const palette=this.model.small?{...o,ligands:moleculeAccent(o)}:o;
    const mode=this.model.elementPalette;
    gl.uniform1i(u.byElement,!!mode);
    gl.uniform1i(u.balance,mode==='balance');
    if(mode==='balance')gl.uniform3fv(u['steps[0]'],balanceSteps.flatMap(rgb));
    gl.uniform3fv(u['palette[0]'],(mode?elementPalette(mode,3):Ribbon.colours(palette)).flatMap(rgb));
    gl.bindVertexArray(this.vao);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,o.ligands==='hidden'?this.body:this.total);
    gl.bindVertexArray(null);
    if(this.msaa){
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,null);
      gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.COLOR_BUFFER_BIT,gl.NEAREST);
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    }
    gl.disable(gl.DEPTH_TEST);
  }
}
