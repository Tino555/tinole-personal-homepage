// Draw each signal once per shuffled deck. The next deck cannot start with
// the signal that just finished. Zero is an unfiltered, full-colour interval.
function cargoSequence(random=Math.random){
 const bag=[],gap=()=>.2+random()*.2;
 let last=0;
 const state={mode:0,elapsed:0,duration:gap(),variant:0,reset,advance};
 function reset(){
  if(!state.mode&&!state.elapsed)return;
  state.mode=0;state.elapsed=0;state.duration=gap();
 }
 function advance(dt){
  state.elapsed+=dt;
  while(state.elapsed>=state.duration){
   state.elapsed-=state.duration;
   if(state.mode){state.mode=0;state.duration=gap();continue}
   if(!bag.length)bag.push(1,2,3,4);
   const choices=bag.filter(n=>n!==last);
   last=choices[Math.floor(random()*choices.length)];
   bag.splice(bag.indexOf(last),1);
   state.mode=last;state.duration=last===1?.95:1.08;
   if(last===1)state.variant=random()<.5?0:1;
  }
 }
 return state;
}

// Only the focused exhibit is isolated. Its actual mesh still handles picking.
// The splice uses a temporary copy at the same berth, never a world change.
function cargoEffects(T,gallery,renderer,camera,depth,studyWave){
 const uni=value=>({value}),vec=()=>new T.Vector2();
 const target=()=>new T.WebGLRenderTarget(1,1,{minFilter:T.NearestFilter,magFilter:T.NearestFilter});
 const live=target(),other=target(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,2);
 const fx={geom:uni(live.texture),other:uni(other.texture),dimensions:uni(vec()),viewport:uni(vec()),center:uni(vec()),room:uni(1),wakeVisible:uni(false),tear:uni(vec()),power:uni(1),mode:uni(0),phase:uni(0),clock:uni(0)};
 const pass=(fragmentShader,uniforms,vertexShader,segments)=>new T.Mesh(new T.PlaneGeometry(2,2,segments,segments),new T.ShaderMaterial({uniforms,fragmentShader,vertexShader,depthTest:false,depthWrite:false,transparent:true}));
 // Only the standalone comparison tool supplies a deformation shader.
 const flat='varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
 const demo=pass(effects,fx,studyWave?.vertexShader??flat,studyWave?100:1);
 fx.emphasis=uni(0);
 if(studyWave){fx.wave=studyWave.strength;demo.material.defines.STUDY_WAVE=1}
 const trail=new T.Group();
 const layers=gallery.items.map(item=>item.exhibit);
 const copies=layers.map(mesh=>{
  const copy=new T.Mesh(mesh.geometry,mesh.material.clone());
  copy.material.uniforms.power.value=1;
  copy.matrixAutoUpdate=false;
  return copy;
 });
 const poses=[false,true].map(portrait=>{
  gallery.pose(2,[0,1,1],portrait,0);
  return layers.map(mesh=>mesh.matrix.clone());
 });
 gallery.pose(2,[0,0,0],false);
 const docks=gallery.items.map(({group,exhibit,center})=>({
  center:center.clone().sub(group.position),scale:exhibit.scale.x
 }));
 trail.matrixAutoUpdate=false;
 const depthOnly=new T.MeshBasicMaterial({transparent:true,colorWrite:false,depthWrite:true,blending:T.NoBlending});
 const echoes=Array.from({length:5},(_,i)=>{
  const material=new T.ShaderMaterial({
   vertexColors:true,transparent:true,depthWrite:false,depthFunc:T.EqualDepth,
   uniforms:{bayDepth:uni(depth),dimensions:fx.dimensions,progress:uni(0),opacity:uni(0)},
   vertexShader:`varying vec3 n,viewPos,paint;
    void main(){
     vec4 mv=modelViewMatrix*vec4(position,1.);
     n=normalMatrix*normal;viewPos=-mv.xyz;paint=color;
     gl_Position=projectionMatrix*mv;
    }`,
   fragmentShader:`varying vec3 n,viewPos,paint;
    uniform sampler2D bayDepth;uniform vec2 dimensions;uniform float progress,opacity;
    void main(){
     if(gl_FragCoord.z>texture2D(bayDepth,gl_FragCoord.xy/dimensions).r+.000001)discard;
     vec3 N=normalize(n);
     float rim=pow(1.-clamp(dot(N,normalize(viewPos)),0.,1.),2.);
     float sun=max(0.,dot(N,normalize(vec3(-.45,.73,.62))));
     float tone=dot(sqrt(paint),vec3(.35,.5,.15));
     vec3 tint=mix(vec3(.52,.18,1.),vec3(.09,.94,1.),smoothstep(.10,.91,progress));
     vec3 light=tint*(.10+.42*sun+.35*tone)*(.65+.55*progress);
     light+=rim*(tint*.94+vec3(.37,.47,.66));
     gl_FragColor=vec4(light,opacity*min(1.,.32+.25*progress+.90*rim));
    }`
  });
  // Prime depth for each sample before blending it. The back surfaces of
  // a city block or the far side of a ring should not shine through it.
  const solid=new T.Mesh(layers[1].geometry,depthOnly),ink=new T.Mesh(layers[1].geometry,material);
  solid.renderOrder=i*2;ink.renderOrder=i*2+1;
  solid.matrixAutoUpdate=ink.matrixAutoUpdate=false;
  trail.add(solid,ink);
  return {solid,ink,uniforms:material.uniforms};
 });
 const source=new T.Vector3(),pivot=new T.Vector3(),position=new T.Vector3(),scale=new T.Vector3();
 // Near-to-far launch times. Each echo travels one gap and locks in place.
 const starts=[[0,.098,.225,.314,.441],[0,.127,.211,.341,.428]];
 const snap=.016,holdDuration=.25,returnSpeed=4;
 function drawTrail(world,station,time,pulse){
  const t=time,strength=fx.power.value;
  const {exhibit}=gallery.items[world],dock=docks[world];
  pivot.subVectors(exhibit.position,source);
  const beats=starts[pulse],duration=beats[beats.length-1]+snap;
  const returnAt=duration+holdDuration;
  // Reverse the same sequence, including its pauses, on a faster clock.
  const returning=t>=returnAt,clock=returning?duration-(t-returnAt)*returnSpeed:t;
  let lastHit=Infinity,hitId=0;
  for(let i=0;i<echoes.length;i++){
   const {solid,ink,uniforms}=echoes[i];
   const index=echoes.length-1-i,age=clock-beats[index];
   const sinceHit=returning?snap-age:age;
   if(sinceHit>=0&&sinceHit<lastHit){lastHit=sinceHit;hitId=returning?echoes.length+i:index}
   solid.visible=ink.visible=age>0;
   if(!solid.visible)continue;
   fx.wakeVisible.value=true;
   const phase=Math.min(1,age/snap);
   const travel=returning?phase*phase:phase*(2-phase);
   const u=(index+travel)/echoes.length;
   const ratio=T.MathUtils.lerp(1,dock.scale/exhibit.scale.x,u);
   // Uniform scale about the actual centre, not the underside pivot. With
   // a fixed orientation each vertex follows a straight 3D line to the bay.
   position.lerpVectors(source,dock.center,u).addScaledVector(pivot,ratio);
   solid.geometry=ink.geometry=exhibit.geometry;
   solid.matrix.copy(exhibit.matrix).scale(scale.setScalar(ratio)).setPosition(position);
   ink.matrix.copy(solid.matrix);
   uniforms.progress.value=1-u;
   uniforms.opacity.value=strength*(phase<.25?.34:phase<.60?.69:1);
  }
  if(fx.wakeVisible.value){
   fx.tear.value.set(pulse*20+hitId,strength*(lastHit<.043?1:.17));
   // Force propagation to both passes after writing the local matrices by hand.
   trail.matrix.copy(station.group.matrixWorld);trail.matrixWorldNeedsUpdate=true;
   renderer.setRenderTarget(other);renderer.render(trail,camera);
  }
 }
 const projected=new T.Vector3(),splicePose=new T.Matrix4(),spliceScale=new T.Vector3();
 function project(slot,matrix,station,target){
  const copy=copies[slot];
  copy.matrix.multiplyMatrices(station.group.matrixWorld,matrix);
  copy.matrixWorldNeedsUpdate=true;
  renderer.setRenderTarget(target);renderer.render(copy,camera);
 }
 function draw(world,station,sequence,clock,portrait=false,power=1,room=1){
  const destination=renderer.getRenderTarget();
  const {mode,elapsed,variant}=sequence;
  const {exhibit}=gallery.items[world];
  const {width,height,clientWidth:w,clientHeight:h}=renderer.domElement;
  const scale=Math.min(1,Math.sqrt(2097152/(width*height)));
  const rw=Math.round(width*scale),rh=Math.round(height*scale);
  live.setSize(rw,rh);other.setSize(rw,rh);
  fx.viewport.value.set(w,h);fx.dimensions.value.set(rw,rh);
  fx.mode.value=mode;fx.clock.value=clock;fx.phase.value=elapsed;
  fx.emphasis.value=station.emphasis;
  fx.power.value=power;fx.room.value=room;fx.wakeVisible.value=false;
  source.set(0,0,station.pivotZ).applyMatrix4(exhibit.matrix);
  projected.copy(source).applyMatrix4(station.group.matrixWorld).project(camera);
  fx.center.value.set(.5+.5*projected.x,.5+.5*projected.y);
  if(mode===1&&power>0)drawTrail(world,station,elapsed,variant);
  if(mode===4&&power>0){
   const alternate=3-world;
   // The sliced-in alternate must match the hover scale of the live model.
   splicePose.copy(poses[+portrait][alternate]);
   const zoom=station.magnification;
   splicePose.scale(spliceScale.setScalar(zoom));
   splicePose.setPosition(projected.set(0,0,gallery.items[alternate].pivotZ*(1-zoom)).applyMatrix4(poses[+portrait][alternate]));
   project(alternate,splicePose,station,other);
  }
  project(world,exhibit.matrix,station,live);
  renderer.setRenderTarget(destination);
  renderer.autoClear=false;
  renderer.render(demo,ortho);
  renderer.autoClear=true;
 }
 return {draw,fx,echoes,docks,trail,live,other,copies};
}
