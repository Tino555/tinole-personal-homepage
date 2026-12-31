// Shared material for the entry lockup, the lost probe and the local study.
function signalPass(T,renderer,mark){
 const flat=new T.OrthographicCamera(-1,1,1,-1,0,2);
 const quad=new T.PlaneGeometry(2,2),u=value=>({value});
 const prior=new T.WebGLRenderTarget(1,1);
 const fx={geom:u(null),other:u(null),clock:u(0),viewport:u(new T.Vector2()),center:u(new T.Vector2(.5,.5)),
  emphasis:u(0),wakeVisible:u(false),room:u(1),tear:u(new T.Vector2()),power:u(0),mode:u(0),phase:u(0)};
 const pass=new T.Mesh(quad,new T.ShaderMaterial({
  uniforms:fx,fragmentShader:effects,defines:{SIGNAL_RGBA:1},
  vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
  transparent:true,depthTest:false,depthWrite:false
 }));
 pass.frustumCulled=false;
 // Reproject five copies away from the transmitter. Each exposure snaps
 // into place, holds, then drops out in reverse order at 4x speed.
 const trail=new T.Scene(),beats=[0,.098,.225,.314,.441];
 const copies=beats.map((_,i)=>{
  const material=new T.ShaderMaterial({
   uniforms:{ink:u(null),stepIndex:u(i/4),travel:u(0),drift:u(new T.Vector2())},
   transparent:true,depthWrite:false,depthTest:false,
   vertexShader:`varying vec2 v;uniform float travel;uniform vec2 drift;
    void main(){v=uv;gl_Position=vec4(position.xy*(1.-.25*travel)+drift*travel,0.,1.);}`,
   fragmentShader:`varying vec2 v;uniform sampler2D ink;uniform float stepIndex;
    void main(){
     vec4 c=texture2D(ink,v);
     vec3 tint=mix(vec3(.07,.96,1.),vec3(.63,.21,1.),stepIndex);
     float light=dot(c.rgb,vec3(.3,.58,.12));
     gl_FragColor=vec4(tint*(.6+.65*light),c.a*(.92-.44*stepIndex));
    }`
  });
  const copy=new T.Mesh(quad,material);
  copy.frustumCulled=false;copy.renderOrder=5-i;trail.add(copy);
  return copy;
 });
 function expose(plate,t,logo){
  const back=t>.707,clock=back?.457-4*(t-.707):t;
  let nearest=Infinity;
  copies.forEach((mesh,i)=>{
   const age=clock-beats[i],a=Math.min(1,age/.016);
   mesh.visible=age>0;
   if(!mesh.visible)return;
   const p=mesh.material.uniforms;
   p.ink.value=plate;p.travel.value=(i+(back?a*a:a*(2-a)))/5;
   p.drift.value.set(logo?.43:.48,logo?.59:.4);
   nearest=Math.min(nearest,Math.abs(back?.016-age:age));
  });
  fx.wakeVisible.value=clock>0;
  fx.tear.value.set(Math.floor(t*10),nearest<.043?1:.17);
  renderer.setRenderTarget(prior);renderer.render(trail,flat);
 }
 // Rasterize the actual pixel lockup once. Transparent padding reserves
 // space for the slices, including their furthest red/blue displacement.
 function signature(alternate){
  const image=document.createElement('canvas');
  image.width=1280;image.height=720;
  const g=image.getContext('2d');
  g.drawImage(mark,240,205,800,310);
  if(alternate){
   g.globalCompositeOperation='source-in';g.fillStyle=getComputedStyle(root).getPropertyValue('--accent');
   g.fillRect(0,0,image.width,image.height);
  }
  const tex=new T.CanvasTexture(image);tex.premultiplyAlpha=true;
  return tex;
 }
 const ink=mark?signature(false):null,offset=mark?signature(true):null;
 function sample(time,mode,phase,probeTexture){
  const logo=!probeTexture,active=mode>0;
  const source=logo?ink:probeTexture;
  fx.geom.value=source;fx.clock.value=time;fx.mode.value=mode;fx.phase.value=phase;
  fx.center.value.set(.5,.5);
  fx.viewport.value.set(logo?706:768,logo?397:668);
  fx.power.value=active?(logo?.85:1.12)*Math.min(1,phase*16,Math.max(0,((mode===1?.95:1.08)-phase)*9)):0;
  fx.wakeVisible.value=false;
  if(mode===1)expose(source,phase,logo);
  fx.other.value=logo&&mode===4?offset:prior.texture;
  renderer.setRenderTarget(null);
 }
 function dispose(){
  ink?.dispose();offset?.dispose();prior.dispose();
  for(const copy of copies)copy.material.dispose();
  pass.material.dispose();quad.dispose();
 }
 return {sample,pass,flat,prior,dispose};
}
