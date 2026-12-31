// Original display maquettes. Each exhibit occupies a 165-unit socket and
// is built in deck coordinates, so a future replacement keeps its own pivot.
const exhibitZoom=1.20;
function mountWorlds(T,model,mergeGeometries,worlds){
 const accent=getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();
 const colors=['#ffe7ab',accent,'#90eddb','#247377','#40798b','#2c2224','#ee5441','#fff6c6'];
 const deck=new T.Group();model.subject.add(deck);
 const make=(slot,x,build)=>{
  const group=new T.Group(),parts=[];
  function piece(geometry,index,x,y,z,rot=[0,0,0]){
   geometry.rotateX(rot[0]).rotateY(rot[1]).rotateZ(rot[2]).translate(x,y,z);
   const length=geometry.getAttribute('position').count;
   const tone=new Float32Array(length*3),color=new T.Color(colors[index]);
   for(let i=0;i<length;i++)color.toArray(tone,i*3);
   geometry.setAttribute('color',new T.BufferAttribute(tone,3));
   parts.push(geometry.index?geometry.toNonIndexed():geometry);
  }
  const box=(c,x,y,z,w,l,h,r)=>piece(new T.BoxGeometry(w,l,h),c,x,y,z,r);
  const cylinder=(c,z,top,base,h,n=40)=>piece(new T.CylinderGeometry(top,base,h,n),c,0,0,z,[Math.PI/2,0,0]);
  const ring=(c,z,r,b,rot)=>piece(new T.TorusGeometry(r,b,6,72),c,0,0,z,rot);
  cylinder(5,-53,72,64,29);cylinder(4,-34,75,72,9);cylinder(5,-26,70,71,7);
  ring(1,-24,72,2.5);ring(0,-22,66,.9);
  // The plinth stays bolted to the deck. Its unbroken rim is also a hit
  // target when only a sliver of the neighbouring station is in frame.
  cylinder(5,-21,64,64,3);ring(4,-19,53,1.2);ring(3,-19,47,.7);
  for(let j=0;j<48;j++){
   const a=j*Math.PI/24;
   box(j%6===0?1:4,59*Math.cos(a),59*Math.sin(a),-19,j%6===0?8:4,1.4,1,[0,0,a]);
  }
  const power={value:0};
  function batch(tag){
   const geometry=mergeGeometries(parts);
   parts.forEach(p=>p.dispose());parts.length=0;
   const material=new T.ShaderMaterial({vertexColors:true,uniforms:{power,tag:{value:tag/255}},
    vertexShader:`varying vec3 n,paint;void main(){n=normalMatrix*normal;paint=color;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 n,paint;uniform float power,tag;
     void main(){
       vec3 N=normalize(n);
       float light=.29+.80*max(0.,dot(N,normalize(vec3(-.45,.73,.62))));
       vec3 c=pow(paint*light,vec3(.48))*(.63+.45*power);
       c+=vec3(.22,.135,.05)*power*pow(1.-abs(N.z),2.);
       gl_FragColor=vec4(c,tag);
     }`});
   const mesh=new T.Mesh(geometry,material);mesh.userData.slot=slot;
   return mesh;
  }
  const socket=batch(9);
  const unfinished=worlds?!worlds[slot].dataset.href:slot===1;
  const custom=build({T,power,slot,piece,box,cylinder,ring});
  // Put the pivot on the underside. Stowed miniatures sit flat, with no
  // slanted base cutting through the mount. Each signal has a distinct ID.
  for(const part of parts)part.translate(0,0,22);
  const exhibit=custom?.exhibit??batch(slot+3);
  group.add(socket,exhibit);group.position.x=x;deck.add(group);
  return {group,exhibit,socket,power,unfinished,animate:custom?.animate,center:new T.Vector3(x,0,0),
   pivotZ:custom?.pivotZ??(slot===0?47:46),magnification:1,emphasis:0};
 };
 const items=[
 make(0,-184,starLake),
 make(1,26,({piece,ring})=>{
   // Latitude bands are separate rings of faces on the same globe.
   const bands=[1,1,1,0,1,1,0,1,6,1,1,0,1,0,1,1,1,6,1,0,1,1,1,1];
   bands.forEach((c,k)=>piece(new T.SphereGeometry(41,48,2,0,2*Math.PI,k*Math.PI/24,Math.PI/24),c,0,0,24,[-.55,.32,-.71]));
   const rot=[.88,.37,-.87];
   for(const [r,width,c] of [[50,1,0],[54,2,2],[60,3.4,0],[65,1,1],[69,1,2]])ring(c,24,r,width,rot);
   for(const [x,y,r] of [[-45,42,10],[49,-32,7]])piece(new T.IcosahedronGeometry(r,1),2,x,y,30);
 }),
 make(2,236,gridworks)];
 const rad=T.MathUtils.degToRad;
 const tilt=new T.Quaternion(),axis=new T.Vector3(1,0,0),normal=new T.Vector3();
 function pose(t,selection,portrait,clock=0,hoverLevels){
  const smooth=(lo,hi,v)=>T.MathUtils.smoothstep(v,lo,hi);
  // Reveal the cradles first, then unfold the exhibits once the doors clear.
  const rise=smooth(1.39,1.62,t)*(1-smooth(2.28,2.49,t));
  const release=smooth(1.64,1.98,t)*(1-smooth(2.02,2.30,t));
  deck.visible=rise>0;
  for(let i=0;i<items.length;i++){
   const {group,exhibit,power,center,pivotZ}=items[i];
   const level=selection[i]*release;
   const drift=items[i].unfinished?0:Math.sin(clock*1.12)*level;
   group.position.z=-86*(1-rise);
   exhibit.scale.setScalar(.79+.45*level);
   // Keep the antenna below deck until the cradle clears the bay floor.
   exhibit.scale.z*=.01+.99*rise;
   // Arc away from the dock into open space, then gently turn the facade
   // towards the viewer. Offset the tilted platform so its centre stays put.
   const pitch=(i===1?0:-.79)*smooth(.12,.92,level);
   const yaw=rad(portrait?22:62)+.045*drift;
   exhibit.rotation.set(pitch,0,yaw,'ZXY');
   tilt.setFromAxisAngle(axis,rad(-31)*level);
   exhibit.quaternion.premultiply(tilt);
   const lift=level*(i===1?78:99)+drift*2.6;
   exhibit.position.set(portrait?0:-33*level,0,-19+lift);
   const travel=level*level*(i===1?46:25)*exhibit.scale.x;
   exhibit.position.addScaledVector(normal.set(0,0,1).applyQuaternion(exhibit.quaternion),-travel);
   exhibit.position.z+=travel;
   if(i===0){
    // Tip the lake up towards the viewer and frame the taller skyline. The
    // cradle and the flight camera keep their original transforms.
    const open=smooth(.04,1,level);
    exhibit.rotateZ(-.29).rotateX(-.36*open).rotateY(-.16*open);
    if(portrait)exhibit.scale.multiplyScalar(1+.17*open);
    exhibit.position.addScaledVector(normal.set(0,0,1).applyQuaternion(exhibit.quaternion),-22*open*exhibit.scale.x);
   }
   if(i===2){
    // The crane and rolling mill read from a three-quarter view. Turn
    // the whole island around its centre as it clears the cradle.
    const open=smooth(.04,1,level);
    exhibit.rotateX(-.21*open).rotateZ(-.575);
    exhibit.position.addScaledVector(normal.set(0,0,1).applyQuaternion(exhibit.quaternion),-17*open*exhibit.scale.x);
   }
   if(deck.visible)items[i].animate?.(clock);
   // Leave enough space for the five echoes while the model is in focus.
   if(items[i].unfinished){
    const extension=level*level;
    exhibit.position.x-=3*extension;
    exhibit.position.y-=(portrait?5:22)*extension;
    exhibit.position.z+=(portrait?25:43)*extension;
   }
   // Enlarge about the floating model's centre, not its underside. Keep
   // the socket fixed and let ray picking use the same enlarged geometry.
   items[i].emphasis=(hoverLevels?.[i]??0)*release;
   const zoom=items[i].magnification=1+(exhibitZoom-1)*items[i].emphasis;
   if(zoom!==1){
    normal.set(0,0,pivotZ*exhibit.scale.z).applyQuaternion(exhibit.quaternion);
    exhibit.position.addScaledVector(normal,1-zoom);
    exhibit.scale.multiplyScalar(zoom);
   }
   exhibit.updateMatrix();
   center.set(0,0,pivotZ).applyMatrix4(exhibit.matrix).add(group.position);
   power.value=level;
  }
 }
 return {items,pose,deck};
}

// Keep a sparse set of silhouette vertices per mesh. Project these through
// the current flight camera, without including the animated signal copies.
function cargoFrames(T,camera){
 const contours=new WeakMap(),clip=new T.Matrix4(),v=new T.Vector3();
 function contour(geometry){
  if(contours.has(geometry))return contours.get(geometry);
  const a=geometry.attributes.position.array,indices=new Set();
  for(let k=0;k<72;k++){
   const z=1-(2*k+1)/72,r=Math.sqrt(1-z*z);
   const x=r*Math.cos(k*2.39996323),y=r*Math.sin(k*2.39996323);
   let far=-Infinity,at=0;
   for(let i=0;i<a.length;i+=3){
    const dot=x*a[i]+y*a[i+1]+z*a[i+2];
    if(dot>far){far=dot;at=i}
   }
   indices.add(at);
  }
  const points=Array.from(indices,i=>new T.Vector3().fromArray(a,i));
  contours.set(geometry,points);
  return points;
 }
 function project(node,scale=1,pivotZ=0){
  clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(node.matrixWorld);
  let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
  for(const point of contour(node.geometry)){
   v.copy(point).multiplyScalar(scale);
   v.z+=pivotZ*(1-scale);
   v.applyMatrix4(clip);
   if(v.z < -1||v.z>1)continue;
   const x=(1+v.x)*innerWidth/2,y=(1-v.y)*innerHeight/2;
   left=Math.min(left,x);right=Math.max(right,x);
   top=Math.min(top,y);bottom=Math.max(bottom,y);
  }
  return {left,right,top,bottom};
 }
 const padding=()=>Math.min(20,innerWidth*.025);
 function bounds(node){
  let {left,right,top,bottom}=project(node);
  // A neighbouring world can be only partly visible at the screen edge.
  left=Math.max(0,left);right=Math.min(innerWidth,right);
  top=Math.max(0,top);bottom=Math.min(innerHeight,bottom);
  if(right<=left||bottom<=top)return null;
  return {node,x:(left+right)/2,y:(top+bottom)/2,width:right-left,height:bottom-top,
   reach:22,gain:1,padding:padding(),direct:true};
 }
 const header=document.querySelector('header'),footer=document.querySelector('footer'),copy=document.querySelector('main');
 function frameBay(items,levels,t,portrait){
  const i=levels.findIndex(level=>level>.76);
  if(i<0)return;
  const {smoothstep,clamp,lerp}=T.MathUtils;
  const weight=smoothstep(levels[i],.76,1)*(1-smoothstep(Math.abs(t-2),.035,.2));
  // Reserve the selected silhouette at full hover size before clipping.
  // This keeps the camera independent of selection and prevents feedback
  // between zoom, pointer hit testing and the frame's navigation limits.
  const {exhibit,magnification,pivotZ}=items[i];
  exhibit.updateWorldMatrix(true,false);
  const b=project(exhibit,exhibitZoom/magnification,pivotZ);
  const w=innerWidth,h=innerHeight;
  const width=(b.right-b.left)*magneticZoom,height=(b.bottom-b.top)*magneticZoom;
  const cx=(b.left+b.right)/2,cy=(b.top+b.bottom)/2;
  const text=copy.getBoundingClientRect(),gap=padding()+Math.min(16,w*.026);
  const left=(portrait?0:text.right)+gap,right=w-gap;
  const top=header.getBoundingClientRect().bottom+gap;
  const bottom=(portrait?text.top:footer.getBoundingClientRect().top)-gap;
  if(width<=0||height<=0||right<=left||bottom<=top)return;
  const fit=Math.min(1,(right-left)/width,(bottom-top)/height);
  const x=clamp(cx,left+width*fit/2,right-width*fit/2);
  const y=clamp(cy,top+height*fit/2,bottom-height*fit/2);
  if(fit===1&&cx===x&&cy===y)return;
  // compose() restores the authored view every frame. Shift the entire
  // shot in film coordinates so the deck, effects and picking stay aligned.
  const view=camera.view,s=lerp(1,fit,weight);
  camera.setViewOffset(w,h,view.offsetX+cx-lerp(cx,x,weight)/s,
   view.offsetY+cy-lerp(cy,y,weight)/s,w/s,h/s);
 }
 return {bounds,frameBay,project};
}

// Bake the type once, after the homepage font has loaded. Project the real
// silhouette, never the signal echoes or the clipped edge of a neighbour.
function cargoStamps(T,items,worlds,project){
 const layer=new T.Group(),plane=new T.PlaneGeometry(1,1);
 const family=getComputedStyle(document.documentElement).fontFamily;
 // Fit the rotated rectangle's full horizontal span to the model.
 const angle=.19,ratio=.25,span=Math.cos(angle)+ratio*Math.sin(angle);
 const stamps=[];
 worlds.forEach((button,i)=>{
  const label=button.getAttribute('aria-description');
  if(!label)return;
  const paper=document.createElement('canvas');
  paper.width=1024;paper.height=paper.width*ratio;
  const ink=paper.getContext('2d');
  ink.fillStyle='#ce202c';ink.fillRect(0,0,paper.width,paper.height);
  ink.strokeStyle=ink.fillStyle='#fff';ink.lineWidth=5;
  ink.strokeRect(16,16,paper.width-32,paper.height-32);
  ink.font='400 160px '+family;ink.textAlign='center';
  const metrics=ink.measureText(label);
  const baseline=(paper.height+metrics.actualBoundingBoxAscent-metrics.actualBoundingBoxDescent)/2;
  Array.from(label).forEach((ch,j)=>ink.fillText(ch,paper.width/2+(j-(label.length-1)/2)*236,baseline));
  const map=new T.CanvasTexture(paper);
  map.colorSpace=T.SRGBColorSpace;
  const stamp=new T.Mesh(plane,new T.MeshBasicMaterial({
   map,transparent:true,toneMapped:false,depthTest:false,depthWrite:false
  }));
  stamp.rotation.z=angle;
  layer.add(stamp);
  stamps.push({item:items[i],stamp});
 });
 return function drawStamps(renderer,ortho,time){
  const bob=Math.sin(time*Math.PI/2);
  let visible=false;
  for(const {item,stamp} of stamps){
   const opacity=T.MathUtils.smoothstep(item.power.value,.35,.87);
   stamp.visible=opacity>0;
   if(!stamp.visible)continue;
   const {left,right,top,bottom}=project(item.exhibit);
   const w=right-left,h=bottom-top;
   if(!(w>0&&h>0)){stamp.visible=false;continue}
   const size=w/span;
   const lift=Math.min(h*.014,8)*bob;
   stamp.position.set((left+right-innerWidth)/2,(innerHeight-top-bottom)/2+lift,-1);
   stamp.scale.set(size,ratio*size,1);
   stamp.material.opacity=opacity;
   visible=true;
  }
  if(!visible)return;
  layer.scale.set(2/innerWidth,2/innerHeight,1);
  const clear=renderer.autoClear;
  renderer.autoClear=false;
  renderer.render(layer,ortho);
  renderer.autoClear=clear;
 };
}
