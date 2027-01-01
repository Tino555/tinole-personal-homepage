// Inline in the loading document. This timeline does not depend on the
// flight module, model downloads or completion of the signature transition.
function entrySignal(){
 const mark=document.querySelector('#entry-mark img'),canvas=document.createElement('canvas');
 const reduce=matchMedia('(prefers-reduced-motion: reduce)');
 const events=new AbortController(),options={signal:events.signal};
 const sequence=cargoSequence(),beats=[0,.098,.225,.314,.441],trail=new Float32Array(5);
 let gl,uniforms,pending,raf=0,last=0,time=0,waveX=0,waveY=0,waveStart=-Infinity,scale=1;
 canvas.id='entry-signal';canvas.hidden=true;canvas.setAttribute('aria-hidden','true');
 function setup(){
  gl=canvas.getContext('webgl2',{alpha:true,premultipliedAlpha:false,preserveDrawingBuffer:true,depth:false,antialias:false});
  if(!gl)throw Error('WebGL 2 unavailable');
  const parallel=gl.getExtension('KHR_parallel_shader_compile');
  const program=gl.createProgram();
  function attach(type,source){
   const shader=gl.createShader(type);
   gl.shaderSource(shader,source);gl.compileShader(shader);
   gl.attachShader(program,shader);gl.deleteShader(shader);
  }
  attach(gl.VERTEX_SHADER,`#version 300 es
   out vec2 v;
   void main(){
    v=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
    gl_Position=vec4(v*2.-1.,0.,1.);
   }`);
  attach(gl.FRAGMENT_SHADER,`#version 300 es
   precision highp float;
   #define SIGNAL_RGBA
   #define ENTRY_SIGNAL
   #define varying in
   #define texture2D texture
   out vec4 resultColor;
   #define gl_FragColor resultColor
   `+effects);
  gl.linkProgram(program);
  gl.flush();
  return {program,parallel};
 }
 function prepareMark(program){
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  uniforms={};
  for(const name of ['geom','other','viewport','center','room','clock','mode','phase','power','exposure','wakeVisible','tear','markWave','emphasis']){
   uniforms[name]=gl.getUniformLocation(program,name);
  }
  gl.uniform2f(uniforms.viewport,706,397);gl.uniform2f(uniforms.center,.5,.5);
  // Keep the shared shader's selection rim off for the signature.
  gl.uniform1f(uniforms.emphasis,0);
  gl.uniform1f(uniforms.room,1);gl.uniform1i(uniforms.other,1);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
  const ink=document.createElement('canvas');ink.width=1024;ink.height=576;
  const g=ink.getContext('2d');
  g.drawImage(mark,192,164,640,248);
  for(const unit of [0,1]){
   if(unit){
    g.globalCompositeOperation='source-in';
    g.fillStyle=getComputedStyle(mark).getPropertyValue('--accent').trim();
    g.fillRect(0,0,ink.width,ink.height);
   }
   gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,ink);gl.generateMipmap(gl.TEXTURE_2D);
  }
  canvas.addEventListener('webglcontextlost',stop,options);
  mark.after(canvas);
  resize();window.addEventListener('resize',resize,options);
  // Skip only the initial quiet interval. Every subsequent gap stays random.
  sequence.advance(sequence.duration+.055);
 }
 function resize(){
  const width=Math.min(1024,Math.ceil(mark.offsetWidth*1.13*1.6*Math.max(1.8,devicePixelRatio)));
  canvas.width=width;canvas.height=Math.round(width*9/16);
  gl.viewport(0,0,canvas.width,canvas.height);
  draw();
 }
 function show(active){
  if(canvas.hidden===!active)return;
  mark.style.opacity=active?'0':'';canvas.hidden=!active;
 }
 function pulse(x,y,rect){
  // The signal plate is 1.6 times wider than the mark, with a 16:9 crop.
  waveX=(x-rect.left-rect.width*.5)/(rect.width*1.6);
  waveY=(y-rect.top-rect.height*.5)/(rect.width*.9);
  waveStart=time;
 }
 function draw(){
  const {mode,elapsed:t,duration}=sequence;
  const age=Math.min(3,time-waveStart);
  if((!mode&&age>=1.6)||reduce.matches){show(false);return}
  gl.uniform3f(uniforms.markWave,.5+waveX/scale,.5-waveY/scale,age);
  gl.uniform1i(uniforms.mode,mode);gl.uniform1f(uniforms.phase,t);gl.uniform1f(uniforms.clock,time);
  gl.uniform1f(uniforms.power,mode?.85*Math.min(1,t*16,(duration-t)*9):0);
  if(mode===1){
   const back=t>.707,clock=back?.457-4*(t-.707):t;
   let nearest=Infinity;
   for(let i=0;i<5;i++){
    const age=clock-beats[i],a=Math.min(1,age/.016);
    trail[i]=age>0?(i+(back?a*a:a*(2-a)))/5:0;
    if(age>0)nearest=Math.min(nearest,Math.abs(back?.016-age:age));
   }
   gl.uniform1fv(uniforms.exposure,trail);
   gl.uniform1i(uniforms.wakeVisible,clock>0);
   gl.uniform2f(uniforms.tear,Math.floor(t*10),nearest<.043?1:.17);
  }
  gl.drawArrays(gl.TRIANGLES,0,3);show(true);
 }
 function tick(now){
  const dt=last?Math.min(.1,(now-last)/1000):0;
  last=now;time+=dt;sequence.advance(dt);draw();
  raf=requestAnimationFrame(tick);
 }
 function sync(){
  cancelAnimationFrame(raf);last=0;
  if(document.hidden||reduce.matches||!mark.naturalWidth){waveStart=-Infinity;show(false);return}
  try{
   if(!gl)pending=setup();
   if(pending){
    const {program,parallel}=pending;
    if(gl.isContextLost())return stop();
    if(parallel&&!gl.getProgramParameter(program,parallel.COMPLETION_STATUS_KHR)){
     raf=requestAnimationFrame(sync);return;
    }
    prepareMark(program);pending=null;
   }
   tick(performance.now());
  }catch(error){console.warn('Entry signal unavailable',error);stop()}
 }
 function stop(){
  if(events.signal.aborted)return;
  events.abort();cancelAnimationFrame(raf);show(false);canvas.remove();
  gl?.getExtension('WEBGL_lose_context')?.loseContext();
 }
 document.addEventListener('visibilitychange',sync,options);
 reduce.addEventListener('change',sync,options);
 if(mark.complete)sync();else mark.addEventListener('load',sync,options);
 return {stop,pulse,setScale(gain){scale=gain}};
}
