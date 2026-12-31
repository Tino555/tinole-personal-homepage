// A frozen copy of the *current* flight, including the DOM lettering. Read the
// WebGL canvas synchronously with draw(): the renderer need not preserve frames.
function flightPrint(canvas){
 const plate=document.createElement('canvas'),g=plate.getContext('2d',{alpha:false});
 plate.width=canvas.width;plate.height=canvas.height;
 g.drawImage(canvas,0,0);g.scale(plate.width/innerWidth,plate.height/innerHeight);
 const logo=$('#brand img:not([hidden])'),r=logo.getBoundingClientRect();
 if(logo.naturalWidth)g.drawImage(logo,r.x,r.y,r.width,r.height);
 const accent=getComputedStyle(root).getPropertyValue('--accent'),range=document.createRange();
 function text(str,css,x,y,baseline='middle'){
  g.font=`${css.fontStyle} ${css.fontWeight} ${css.fontSize} ${css.fontFamily}`;
  g.letterSpacing=css.letterSpacing==='normal'?'0px':css.letterSpacing;
  g.textBaseline=baseline;g.fillStyle=css.color;g.fillText(str,x,y);
 }
 const walk=document.createTreeWalker($('#interface'),NodeFilter.SHOW_TEXT);
 while(walk.nextNode()){
  const node=walk.currentNode,el=node.parentElement;
  if(!node.data.trim()||el.closest('section'))continue;
  range.selectNodeContents(node);const rect=range.getBoundingClientRect();if(!rect.width)continue;
  const style=getComputedStyle(el);g.globalAlpha=+getComputedStyle(el.closest('h1,.tag')||el).opacity;
  const anchor=el.closest('h1')&&el.querySelector('i');
  if(anchor)text(node.data,style,rect.x,anchor.getBoundingClientRect().y,'alphabetic');
  else text(node.data.trim(),style,rect.x,rect.y+rect.height*.5);
 }
 g.globalAlpha=1;
 for(const el of document.querySelectorAll('#open-atlas,.tag a,.meta,nav [aria-current],#bay button')){
  const b=el.getBoundingClientRect();if(!b.width)continue;
  const after=el.matches('a,#open-atlas'),style=getComputedStyle(el,after?'::after':'::before');
  const y=b.y+b.height/2;
  if(el.matches('.meta')){g.fillStyle=accent;g.fillRect(b.x,y-1,parseFloat(style.width),2)}
  else if(el.matches('nav button')){
   g.fillStyle=accent;g.beginPath();g.arc(b.x+parseFloat(style.left)+3,b.y+parseFloat(style.top)+3,3,0,Math.PI*2);g.fill();
  }else if(el.id==='open-atlas'&&style.display!=='none'){
   // The four-point icon is a shape, including in the frozen glass plate.
   const w=parseFloat(style.width);
   g.save();g.translate(b.right-w,y-w/2);g.scale(w/100,w/100);
   g.fillStyle=accent;g.fill(new Path2D('M50 0L63 37 100 50 63 63 50 100 37 63 0 50 37 37Z'));g.restore();
  }else if(style.content!=='none'&&style.display!=='none'){
   const label=style.content.slice(1,-1);text(label,style,after?b.right-parseFloat(style.fontSize):b.x,y);
  }
  if(el.matches('[aria-pressed=true]')){g.fillStyle=accent;g.fillRect(b.left,b.bottom-4,b.width,2)}
 }
 for(const el of document.querySelectorAll('.arrows button,.meter i,.meter b,.tag i')){
  const b=el.getBoundingClientRect(),css=getComputedStyle(el);if(!b.width)continue;
  if(el.tagName==='BUTTON'){
   g.globalAlpha=+css.opacity;g.strokeStyle=css.borderColor;g.beginPath();g.arc(b.x+b.width/2,b.y+b.height/2,b.width/2-.5,0,Math.PI*2);g.stroke();g.globalAlpha=1;
  }else{g.fillStyle=el.matches('.tag i')?css.color:css.backgroundColor;g.fillRect(b.x,b.y,b.width,b.height)}
 }
 return plate;
}

// Work in CSS pixels, y down. Independent break distances on either side of
// each radial fault give T junctions and long, uneven splinters at the edges.
function fractureGeometry(T,w,h,x,y,seed){
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const unit=Math.min(w,h),far=Math.hypot(Math.max(x,w-x),Math.max(y,h-y));
 const data={position:[],pivot:[],push:[],turn:[],rim:[],hinge:[]};
 let count=0,area=0;
 function cut(poly,k,bound,sign){
  const out=[];
  for(let i=0;i<poly.length;i++){
   const a=poly[i],b=poly[(i+1)%poly.length];
   const u=(a[k]-bound)*sign,v=(b[k]-bound)*sign;
   if(u>=0)out.push(a);
   if(u*v<0){const f=u/(u-v);out.push([a[0]+f*(b[0]-a[0]),a[1]+f*(b[1]-a[1])])}
  }
  return out;
 }
 function piece(points,cluster,chip=false){
  const p=chip?points:cut(cut(cut(cut(points,0,0,1),0,w,-1),1,0,1),1,h,-1);
  if(p.length<3)return;
  let cx=0,cy=0,size=0;
  for(let i=0;i<p.length;i++){
   const a=p[i],b=p[(i+1)%p.length];cx+=a[0];cy+=a[1];size+=a[0]*b[1]-a[1]*b[0];
  }
  size=Math.abs(size)*.5;if(size<.04)return;
  cx/=p.length;cy/=p.length;
  if(!chip){area+=size;count++}
  const dist=Math.hypot(cx-x,cy-y),near=Math.exp(-dist/(unit*.25));
  const mass=Math.min(1,Math.sqrt(size)/(.19*unit));
  // A large shard can catch on a window edge. Adjacent pieces share part
  // of the delay but their mass and independent grip decide the final slip.
  const border=p.filter(([a,b])=>Math.min(a,w-a,b,h-b)<.001);
  const held=border.length>=2&&!chip;
  const grip=held?.24+.76*rand()**.65:0;
  const lag=mass*(.065+.18*cluster+grip*(.15+.21*rand()));
  const release=chip?rand()*.017:Math.min(.60,.20*dist/far+lag+rand()*(.012+.056*mass));
  const kick=chip?2.9+rand()*4.8:(.15+near*(2.1+rand()*2.9))*(1-.54*mass);
  const angle=Math.atan2(cy-y,cx-x)+(rand()-.5)*(chip?.86:.52);
  const speed=(chip?21+rand()*18:3.5+15*near+rand()*6.4-2.2*mass)*(rand()<.5?-1:1);
  const axis=angle+Math.PI*.5+(rand()-.5)*2.1;
  const spin=[Math.cos(axis),Math.sin(axis),(rand()-.5)*1.28,speed];
  const force=[kick*Math.cos(angle)*unit,(kick*Math.sin(angle)-.06-rand()*.24)*unit,
    (chip?2.5+rand()*3:(.24+rand()*.52+near*(1.4+rand()*2.3))*(1-.48*mass))*unit,rand()];
  const anchor=held?border[Math.floor(rand()*border.length)]:[cx,cy];
  const hinge=[anchor[0]-cx,anchor[1]-cy,grip*mass,near];
  const emit=(a,z,d,side,nx,ny)=>{
   data.position.push(a[0],a[1],z);data.pivot.push(cx,cy,release,chip?1:0);
   data.push.push(...force);data.turn.push(...spin);data.rim.push(d,side,nx,ny);data.hinge.push(...hinge);
  };
  const back=-Math.min(3.2,unit*.0042,Math.sqrt(size)*.16);
  for(let i=0;i<p.length;i++){
   const a=p[i],b=p[(i+1)%p.length],dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy);
   if(length<.001)continue;
   const nx=dy/length,ny=-dx/length,d=Math.abs((a[0]-cx)*nx+(a[1]-cy)*ny);
   emit([cx,cy],0,d,0,nx,ny);emit(a,0,0,0,nx,ny);emit(b,0,0,0,nx,ny);
   if(chip)continue;
   for(const [q,z] of [[a,0],[b,0],[a,back],[a,back],[b,0],[b,back]])emit(q,z,0,1,nx,ny);
  }
 }
 const n=24+Math.floor(rand()*6),tau=Math.PI*2,offset=rand()*tau;
 const directions=Array.from({length:n},(_,i)=>offset+(i+.78*rand())*tau/n);
 const ray=(a,r)=>[x+r*Math.cos(a),y+r*Math.sin(a)];
 for(let i=0;i<n;i++){
  const a=directions[i],b=directions[(i+1)%n],cluster=rand()**1.6;
  let u=[x,y],v=u,r=unit*(.009+rand()*.023);
  while(true){
   const last=r>=far*1.38;
   const left=ray(a,last?2*far:r*(.68+rand()*.49));
   const right=ray(b,last?2*far:r*(.68+rand()*.49));
   if(u===v)piece([u,left,right],cluster);
   else if(rand()<(r>unit*.55?.52:.29)){piece([u,left,right],cluster);piece([u,right,v],cluster)}
   else piece([u,left,right,v],cluster);
   if(last)break;
   u=left;v=right;r*=1.76+.65*rand();
  }
 }
 for(let i=0;i<176;i++){
  const a=rand()*tau,pt=ray(a,unit*.033*rand()),s=unit*(.001+rand()**3*.0065);
  piece([pt,[pt[0]+s,pt[1]-.44*s],[pt[0]+s*.56,pt[1]+s*1.88]],0,true);
 }
 const geometry=new T.BufferGeometry();
 for(const [key,values] of Object.entries(data))geometry.setAttribute(key,new T.Float32BufferAttribute(values,key==='position'?3:4));
 geometry.userData={count,area,far};return geometry;
}

// One draw for all the fragments. Local spin, release velocity and gravity
// are evaluated at absolute times, independent of refresh rate.
function glassSheet(T){
 return new T.ShaderMaterial({
  uniforms:{resolution:{value:new T.Vector2()},plate:{value:null},impact:{value:new T.Vector3()},extent:{value:new T.Vector2()},cracks:{value:0},blast:{value:0}},
  side:T.DoubleSide,toneMapped:false,
  vertexShader:`
   attribute vec4 pivot, push, turn, rim, hinge;
   uniform vec3 impact;
   uniform vec2 extent;
   uniform float blast;
   varying vec2 paper;
   varying vec3 face;
   varying vec4 edge, state;
   vec3 rotateAxis(vec3 p,vec3 n,float a){
    float c=cos(a);
    return p*c+cross(n,p)*sin(a)+n*dot(n,p)*(1.-c);
   }
   void main(){
    float age=max(0.,blast-pivot.z);
    float touch=length(pivot.xy-impact.xy)/impact.z;
    float hit=max(0.,blast-touch*.074);
    float flex=smoothstep(0.,.04,hit)*exp(-11.*hit)*sin(hit*49.)*(push.w-.5)*.18;
    float pry=smoothstep(-.16,0.,blast-pivot.z)*hinge.z*.23*sign(turn.w)*smoothstep(0.,.05,hit);
    float spin=flex+pry+turn.w*age;
    vec3 axis=normalize(turn.xyz);
    face=rotateAxis(vec3(0.,0.,1.),axis,spin);
    vec3 local=vec3(position.xy-pivot.xy,position.z);
    // Integrate an impulse with exponential drag, plus a slower coast.
    float path=.34*age+.066*(1.-exp(-10.*age));
    vec3 pin=vec3(hinge.xy,0.);
    vec3 p=rotateAxis(local,axis,spin)+vec3(pivot.xy,0.)+push.xyz*path;
    p+=(pin-rotateAxis(pin,axis,flex+pry))*(1.-smoothstep(0.,.24,age));
    if(pivot.w>.5){
     vec2 dir=normalize(push.xy);
     p.xy+=dir*dot(local.xy,dir)*5.*exp(-22.*age);
    }
    p.y+=4.65*extent.y*age*age;
    p.xy+=vec2(sin(99.*blast),-.8*sin(134.*blast))*min(extent.x,extent.y)*.009*exp(-25.*blast);
    float depth=p.z/(1.37*max(extent.x,extent.y));
    // Project the burst around the click, including when it is near a corner.
    vec2 screen=2.*p.xy/extent-1.-(2.*impact.xy/extent-1.)*depth;
    gl_Position=vec4(screen.x,-screen.y,-depth*.39,1.-depth);
    paper=position.xy;
    edge=rim;
    state=vec4(age,pivot.w,push.w,hinge.w);
   }`,
  fragmentShader:`
   uniform float cracks,blast;
   uniform vec3 impact;
   uniform vec2 extent;
   uniform sampler2D plate;
   uniform vec2 resolution;
   varying vec2 paper;
   varying vec3 face;
   varying vec4 edge,state;
   void main(){
    float age=state.x,seed=state.z;
    float d=length(paper-impact.xy)/impact.z;
    float fracture=smoothstep(0.,.125,cracks-.875*d);
    if(state.y>.5){
     if(age<=0.||age>.16+seed*.24)discard;
     gl_FragColor=vec4(mix(vec3(.34,.52,.79),vec3(1.2,1.15,.98),abs(face.z)),1.);
     return;
    }
    vec3 n=face*sign(face.z);
    float tilt=1.-abs(face.z);
    float loose=smoothstep(.0,.16,age);
    vec2 uv=paper/extent;
    vec2 bend=n.xy*(.022+.027*tilt)*min(extent.x,extent.y)/extent;
    vec2 at=(uv+bend)*vec2(1.,-1.)+vec2(0.,1.);
    vec3 ink=texture2D(plate,at).rgb;
    float chip=abs(dot(edge.zw,normalize(vec2(-.65,-.9))));
    float bevel=1.-smoothstep(.17,.87+fwidth(edge.x)*.63,edge.x);
    float glint=pow(max(0.,dot(n,normalize(vec3(.36,-.55,.83)))),14.);
    vec3 frost=mix(vec3(.29,.57,.84),vec3(1.,.87,.64),seed);
    // Cool dark reflections on the underside, long highlights that run
    // across the face as it tumbles. Mirror the lake's warm horizon in the cut.
    vec2 ray=(gl_FragCoord.xy/resolution-.5)*vec2(.88,-.58);
    vec3 reflected=reflect(normalize(vec3(ray,-1.)),n);
    float strip=reflected.y+.23*reflected.x;
    float sky=smoothstep(-.24,.71,-strip);
    float gleam=smoothstep(.926,.998,cos(11.*strip+1.35));
    vec3 reflection=mix(vec3(.052,.11,.25),vec3(.71,.91,1.),sky);
    reflection+=vec3(.93,.86,.72)*gleam+vec3(.34,.1,.24)*exp(-abs(strip-.135)*14.);
    ink*=1.+fracture*(seed-.5)*.084;
    ink=mix(ink,reflection,.59*tilt+.17*loose)+(.055*fracture+.62*glint)*frost*loose;
    vec3 wall=mix(vec3(.05,.08,.19),vec3(.82,.96,1.),.13+.8*chip*chip);
    float engrave=fracture*(1.-smoothstep(.54,2.13,edge.x));
    ink=mix(ink,ink*.32+vec3(.026,.037,.083),.87*engrave);
    ink=mix(ink,wall+.31*glint+.28*gleam,edge.y*fracture);
    ink+=loose*vec3(.22,.36,.45)*exp(-.43*edge.x);
    ink+=fracture*bevel*(1.-edge.y)*(.54+.52*chip+.7*glint)*frost;
    float flash=smoothstep(0.,.012,blast)*exp(-20.*blast);
    ink+=vec3(.8,.94,1.)*flash*(2.4*state.w*state.w+bevel*.82);
    float opacity=1.-loose*(.14+.15*tilt)*(1.-edge.y);
    gl_FragColor=vec4(min(ink,vec3(1.))*opacity,opacity);
   }`
 });
}

// The two transitions share the same glass physics and shaders.
// Only the printed surface and the view underneath change at each entry.
function breakGlass(T,renderer,image,x,y,seed,complete,material=glassSheet(T),onReveal){
 const w=innerWidth,h=innerHeight;
 const texture=new T.CanvasTexture(image);
 texture.generateMipmaps=false;texture.minFilter=T.LinearFilter;
 const geometry=fractureGeometry(T,w,h,x,y,seed);
 material.uniforms.plate.value=texture;
 material.uniforms.resolution.value.set(image.width,image.height);
 material.uniforms.impact.value.set(x,y,geometry.userData.far);
 material.uniforms.extent.value.set(w,h);
 const stage=new T.Scene(),view=new T.Camera();
 const mesh=new T.Mesh(geometry,material);mesh.frustumCulled=false;stage.add(mesh);
 let raf,fullAt,disposed=false;
 function dispose(){
  if(disposed)return;
  disposed=true;cancelAnimationFrame(raf);
  geometry.dispose();texture.dispose();material.dispose();
 }
 function finish(){dispose();renderer.clear();complete()}
 function tick(now){
  if(disposed)return;
  const cracks=Math.min(1,Math.max(0,(now-start)/160));
  // Hold the first fully cracked frame for 100 ms, even on slow GPUs.
  if(cracks===1&&fullAt===undefined)fullAt=now;
  const blast=fullAt===undefined?0:Math.max(0,now-fullAt-100)*.001;
  if(blast>=1.24||reduce.matches){finish();return}
  material.uniforms.cracks.value=cracks;material.uniforms.blast.value=blast;
  // The centre is clear while a few large shards still cross the edges.
  if(onReveal&&blast>=.26){onReveal();onReveal=null}
  renderer.render(stage,view);raf=requestAnimationFrame(tick);
 }
 renderer.setRenderTarget(null);renderer.render(stage,view);
 const start=performance.now();raf=requestAnimationFrame(tick);
 return {dispose,stats:geometry.userData};
}

// A submitted WebGL draw may still be queued on the GPU. Poll without
// blocking the main thread, so progress and the signature stay animated.
async function frameReady(renderer){
 const gl=renderer.getContext(),sync=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
 // Some drivers cannot provide a fence. Only on that path, synchronise
 // by reading one pixel instead of rejecting an otherwise working scene.
 function fallback(){
  if(gl.isContextLost())throw Error('First frame unavailable');
  gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
 }
 if(!sync)return fallback();
 gl.flush();
 const started=performance.now();
 try{
  for(;;){
   await new Promise(requestAnimationFrame);
   const status=gl.clientWaitSync(sync,0,0);
   if(status===gl.WAIT_FAILED||gl.isContextLost()||performance.now()-started>4000)return fallback();
   if(status!==gl.TIMEOUT_EXPIRED)return;
  }
 }finally{gl.deleteSync(sync)}
}

// Render the probe and then its shards on one short-lived transparent surface.
// The flight beneath keeps its original renderer, input smoothing and sky clock.
async function startOrbit(T,renderer,draw,wake,beginLook){
 const panel=$('#loading'),scene=$('#scene'),button=$('#enter-orbit'),mark=$('#entry-art');
 let layer,probe,sheet,glass,keyboard=false;
 function release(){
  probe?.stop();probe=null;
  sheet?.dispose();sheet=null;
  glass?.dispose();glass=null;
  if(layer){layer.domElement.remove();layer.dispose();layer.forceContextLoss();layer=null}
 }
 function activate(){
  if(panel.hidden)return;
  mark.removeEventListener('click',enter);
  button.removeEventListener('click',enter);
  window.removeEventListener('keydown',onKey);
  panel.hidden=true;stopEntryEffects();orbitChart.dispose();
  scene.inert=false;
  if(keyboard)$('#brand').focus({preventScroll:true});
  wake();
 }
 function finish(){
  window.removeEventListener('pagehide',onPageHide);
  release();
  scene.classList.remove('opening');
  if(!panel.hidden){draw();activate()}
 }
 function enter(event){
  if(panel.hidden||panel.hasAttribute('data-opening'))return;
  keyboard=!event.detail;
  if(reduce.matches||!layer){finish();return}
  const b=(event.currentTarget===mark?mark:layer.domElement).getBoundingClientRect();
  const x=keyboard?Math.min(innerWidth,Math.max(0,b.x+b.width/2)):event.clientX;
  const y=keyboard?b.y+b.height/2:event.clientY;
  try{
   const plate=probe.print();stopEntryEffects();probe.stop();probe=null;
   const overlay=layer.domElement;
   overlay.id='entry-fragments';document.body.append(overlay);
   layer.setSize(renderer.domElement.width,renderer.domElement.height,false);
   sheet=breakGlass(T,layer,plate,x,y,Math.random()*4294967296,finish,glass,activate);
   glass=null; // The running sheet now owns this material.
   panel.dataset.opening='';scene.classList.add('opening');
   beginLook(event);
  }catch(error){console.warn('Entry transition unavailable',error);finish()}
 }
 function onKey(event){
  if(event.key==='Enter'&&!event.repeat&&!mark.disabled&&document.activeElement===document.body){
   // With reduced motion, focus moves to the home button in this same keydown.
   event.preventDefault();
   (button.hidden?mark:button).click();
  }
 }
 function onPageHide(){if(sheet)finish()}
 if(performance.getEntriesByType('navigation')[0]?.type==='back_forward'&&history.state?.fromOrbit){finish();return}
 async function prepareEntry(){
  const geometry=await voyagerMesh(T);
  // The lens also samples the probe between its slower idle frames.
  layer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
  probe=voyagerFlight(T,geometry,layer,button);
  if(!reduce.matches){
   // Keep the linked program on the same context. The crack geometry and
   // texture still depend on the actual click and that instant's artwork.
   glass=glassSheet(T);
   const mesh=new T.Mesh(new T.BufferGeometry(),glass);
   await Promise.all([layer.compileAsync(mesh,new T.Camera()),frameReady(layer)]);
  }else await frameReady(layer);
  orbitGlass.followProbe(probe);
 }
 meter.value=95;
 const entry=prepareEntry().catch(error=>{
  // The signature remains available even without a probe renderer.
  console.warn('Probe unavailable',error);release();
 });
 try{
  const canvas=renderer.domElement;
  let w,h;
  do{
   w=canvas.width;h=canvas.height;
   await frameReady(renderer);
  }while(w!==canvas.width||h!==canvas.height);
  meter.value=98;
  await entry;
 }catch(error){await entry;release();throw error}
 mark.addEventListener('click',enter);
 button.addEventListener('click',enter);
 window.addEventListener('keydown',onKey);window.addEventListener('pagehide',onPageHide);
 probe?.play();
 mark.disabled=false;
 panel.dataset.ready='';$('#launch-pad').setAttribute('aria-hidden','true');
 meter.value=100;
}

function worldPortal(T,renderer,expose,resume){
 const scene=$('#scene'),style=document.createElement('style');
 style.textContent=arrivalCSS;document.head.append(style);
 const lake=document.createElement('div');lake.className='lake-arrival';
 lake.style.visibility='hidden';lake.setAttribute('aria-hidden','true');
 const mill=document.createElement('div');mill.className='mill-arrival';
 mill.style.visibility='hidden';mill.setAttribute('aria-hidden','true');
 document.body.insertBefore(lake,scene);
 document.body.insertBefore(mill,scene);
 let overlay=null,sheet,timeout;
 function reset(){
  clearTimeout(timeout);
  if(!overlay)return;
  scene.classList.remove('fractured');overlay.removeAttribute('id');overlay.style.visibility='hidden';
  overlay.setAttribute('aria-hidden','true');overlay.replaceChildren();overlay=null;
  sheet?.dispose();sheet=null;
  resume();
 }
 function launch(x,y,href,seed=Math.random()*4294967296,chapter){
  if(overlay)return;
  function leave(){
   // Navigation can be cancelled. Never keep an unresponsive page behind it.
   timeout=setTimeout(reset,12000);location.assign(href);
  }
  try{
   expose();
   const image=flightPrint(renderer.domElement);
   overlay=chapter==='#gridworks'?mill:lake;overlay.id='portal';overlay.style.visibility='visible';overlay.removeAttribute('aria-hidden');
   overlay.setAttribute('role','status');
   overlay.innerHTML=overlay===mill?
    gridworksMark+'<b>GRIDWORKS</b><span>正在进入格点工厂</span>':
    '<i aria-hidden="true"></i><span>正在前往湖畔</span>';
   scene.classList.add('fractured');
   sheet=breakGlass(T,renderer,image,x,y,seed,leave);
   return sheet.stats;
  }catch(error){console.warn('Glass transition unavailable',error);reset();leave()}
 }
 addEventListener('pagehide',reset);
 return {launch,reset,get active(){return !!overlay}};
}
