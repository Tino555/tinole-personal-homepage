// Original display maquettes. Each exhibit occupies a 165-unit socket and
// is built in deck coordinates, so a future replacement keeps its own pivot.
function mountWorlds(T,model,mergeGeometries){
 const colors=['#ffe7ab','#fb8c31','#90eddb','#247377','#40798b','#2c2224','#ee5441','#fff6c6'];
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
  const unfinished=slot!==0;
  const custom=build({T,power,piece,box,cylinder,ring});
  // Put the pivot on the underside. Stowed miniatures sit flat, with no
  // slanted base cutting through the mount. Each signal has a distinct ID.
  for(const part of parts)part.translate(0,0,22).rotateZ(slot===2?.48:0);
  const exhibit=custom?.exhibit??batch(slot+3);
  group.add(socket,exhibit);group.position.x=x;deck.add(group);
  return {group,exhibit,socket,power,unfinished,animate:custom?.animate,center:new T.Vector3(x,0,0)};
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
 make(2,236,({box,piece,cylinder})=>{
   cylinder(3,-16,53,59,15,8);
   for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
    if(i*i+j*j>6)continue;
    const h=15+((i*27+j*17+113)%33)+(i===0&&j===0?39:0);
    box((i+j)%2===0?4:5,18*i,18*j,h*.5-7,13,13,h);
    box(i===0?1:2,18*i,18*j,h-6,13,13,2);
    for(let k=2;k<h-6;k+=7){
      box(0,18*i,18*j-6.7,k-4,7,.6,1.5);
      box(2,18*i-6.7,18*j,k-4,.6,8,1.5);
    }
    box(5,18*i,18*j,h-4,8,8,2);
    box(1,18*i+2,18*j,h-2,2,4,1.8);
   }
   box(0,0,0,83,2,2,24);piece(new T.SphereGeometry(3),6,0,0,95);
 })];
 const rad=T.MathUtils.degToRad;
 const tilt=new T.Quaternion(),axis=new T.Vector3(1,0,0),normal=new T.Vector3();
 function pose(t,selection,portrait,clock=0){
  const smooth=(lo,hi,v)=>T.MathUtils.smoothstep(v,lo,hi);
  // Reveal the cradles first, then unfold the exhibits once the doors clear.
  const rise=smooth(1.39,1.62,t)*(1-smooth(2.28,2.49,t));
  const release=smooth(1.64,1.98,t)*(1-smooth(2.02,2.30,t));
  deck.visible=rise>0;
  for(let i=0;i<items.length;i++){
   const {group,exhibit,power,center}=items[i];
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
   if(deck.visible)items[i].animate?.(clock);
   // Leave enough space for the five echoes while the model is in focus.
   if(items[i].unfinished){
    const extension=level*level;
    exhibit.position.x-=3*extension;
    exhibit.position.y-=(portrait?5:22)*extension;
    exhibit.position.z+=(portrait?25:43)*extension;
   }
   exhibit.updateMatrix();
   center.set(0,0,i===1?46:i===0?47:25).applyMatrix4(exhibit.matrix).add(group.position);
   power.value=level;
  }
 }
 return {items,pose,deck};
}
