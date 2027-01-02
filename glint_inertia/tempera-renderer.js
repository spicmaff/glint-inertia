class TemperaRenderer{
  constructor(gl,program){
    this.gl=gl;
    this.paint=program($('temperaVert').textContent,$('temperaFrag').textContent);
    this.post=program(`#version 300 es
      void main(){gl_Position=vec4(vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.,0,1);}`,
      $('temperaPost').textContent);

    // Units 0–3 belong to the shared atom, colour, depth and lighting passes.
    const texture=(unit,target=gl.TEXTURE_2D)=>{
      gl.activeTexture(gl.TEXTURE0+unit);
      gl.bindTexture(target,gl.createTexture());
      for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(target,k,gl.NEAREST);
    };
    texture(5);texture(6);
    const t=gl.TEXTURE_3D;
    texture(4,t);
    const rng=new Uint32Array(64**3);
    for(let i=0;i<rng.length;i++){
      let h=i+1;
      h=Math.imul(h^(h>>>16),0x7feb352d);
      h=Math.imul(h^(h>>>15),0x846ca68b);
      rng[i]=h^(h>>>16);
    }
    gl.texImage3D(t,0,gl.RGBA8,64,64,64,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(rng.buffer));
    gl.texParameteri(t,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(t,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.generateMipmap(t);

    this.vao=gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    this.buffer=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,this.buffer);
    let offset=0;
    for(const [i,n] of [3,3,2,4,1].entries()){
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i,n,gl.FLOAT,false,52,offset);
      offset+=n*4;
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
    gl.bindVertexArray(null);
  }
  load(model,view){
    const key=view.join(',');
    if(this.model===model&&key===this.view)return;
    const gl=this.gl;
    const {data,triangles,map,seeds}=TemperaMesh.build(model,view);
    gl.bindBuffer(gl.ARRAY_BUFFER,this.buffer);
    gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,triangles,gl.STATIC_DRAW);
    gl.activeTexture(gl.TEXTURE5);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA16UI,120,1600,0,gl.RGBA_INTEGER,gl.UNSIGNED_SHORT,map);
    gl.activeTexture(gl.TEXTURE6);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,512,seeds.length/2048,0,gl.RGBA,gl.FLOAT,seeds);
    this.count=triangles.length;
    this.model=model;
    this.view=key;
  }
  draw(renderer,p,o,transparent){
    const {gl,w,h,model,fb}=renderer;
    const side=Math.min(w,h),fit=model.galleryID?renderer.fit:null;
    const scale=(model.small?.9701:.936)*side*p.zoom/(fit?.zoom||1);
    const [,dye,line]=p.lag;
    const dx=line[0]+line[2],dy=line[1]+line[3];
    gl.bindVertexArray(this.vao);
    this.load(model,p.view);
    gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
    gl.enable(gl.DEPTH_TEST);
    gl.clearColor(0,0,0,0);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.useProgram(this.paint.p);
    const u=this.paint.uniforms;
    gl.uniform1i(u.indexMap,5);gl.uniform1i(u.seeds,6);gl.uniform1i(u.pigment,4);
    gl.uniform4f(u.view,Math.cos(p.yaw),Math.sin(p.yaw),Math.cos(p.pitch),Math.sin(p.pitch));
    gl.uniform2f(u.zoom,scale/w,scale/h);
    gl.uniform2f(u.shift,2*side*p.x/w,2*side*(p.y-(fit?.y||0))/h);
    gl.uniform4f(u.params,dx,dye[0]+dye[2]-.4*(dye[1]+dye[3]),1,1);
    gl.uniform1i(u.smallMolecule,!!model.small);
    gl.uniform4f(u.style,.049,o.facets,side,dy);
    gl.uniform1f(u.definition,model.small?o.moleculeGraphic:o.graphic);
    gl.uniform1f(u.pigmentBias,o.partition*.009);
    gl.uniform1i(u.byElement,!!model.elementPalette);
    gl.uniform1i(u.cpk,model.elementPalette==='cpk');
    if(model.small)gl.uniform3fv(u['elements[0]'],elementPalette(model.elementPalette||'balance',4).flatMap(rgb));
    for(const k of keys)gl.uniform3fv(u[k],rgb(o[k]));
    gl.drawElements(gl.TRIANGLES,this.count,gl.UNSIGNED_INT,0);
    gl.bindVertexArray(null);

    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    gl.disable(gl.DEPTH_TEST);
    gl.useProgram(this.post.p);
    const a=this.post.uniforms;
    gl.uniform1i(a.smallMolecule,!!model.small);
    gl.uniform1i(a.depthTex,2);gl.uniform1i(a.inkTex,1);
    gl.uniform2f(a.size,w,h);gl.uniform2f(a.lag,dx,dy);
    gl.uniform3fv(a.sheet,paperRGB(o));gl.uniform3fv(a.ink,rgb(o.ink));gl.uniform3fv(a.coral,rgb(o.coral));
    gl.uniform1i(a.solidBackground,!!o.paint.background);
    gl.uniform1f(a.bgAlpha,transparent?0:1);
    gl.drawArrays(gl.TRIANGLES,0,3);
  }
}
