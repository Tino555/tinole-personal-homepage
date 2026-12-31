// 格点工厂 · 01-01 第一块铁板. Deck coordinates, +Z up, -Y front.
// Named subassemblies share an indexed mesh. The animated tail also drives
// ray casting, so the hoist, press and plates remain selectable in motion.
function gridworks({T,power,slot=2}){
 const ink=0x151a1f,iron=0x323b42,slate=0x596870,alloy=0x9cabb1,
       shell=0xe7eded,white=0xfcfcf7,yellow=0xffdf03,gold=0xe79b00,mint=0x67ffbf;
 const xyz=[],normals=[],rgb=[],indices=[],groups=[],motion=[];
 const pi=Math.PI,up=new T.Vector3(0,0,1);
 const v=(...p)=>new T.Vector3(...p);
 const origin=v(),a=v(),b=v(),n=v();
 function face(color,points){
  const start=xyz.length/3;
  n.crossVectors(a.subVectors(points[1],points[0]),b.subVectors(points[2],points[0])).normalize();
  for(const point of points){
   xyz.push(point.x,point.y,point.z);
   normals.push(n.x,n.y,n.z);
   rgb.push((color>>16)/255,((color>>8)&255)/255,(color&255)/255);
  }
  for(let j=2;j<points.length;j++)indices.push(start,start+j-1,start+j);
 }
 // Extrude convex sections with a hard edge at every fold. Rotation is
 // around the extrusion centre, including for inclined trusses and pipes.
 function prism(c,x,y,z,h,profile,rotation,taper=1){
  const low=[],high=[];
  origin.set(x,y,z);
  for(const [u,w] of profile){
   const p=v(u,w,-h/2),q=v(u*taper,w*taper,h/2);
   if(rotation){p.applyQuaternion(rotation);q.applyQuaternion(rotation)}
   low.push(p.add(origin));high.push(q.add(origin));
  }
  for(let i=0;i<low.length;i++){
   const j=(i+1)%low.length;
   face(c,[low[i],low[j],high[j],high[i]]);
  }
  face(c,high);face(c,low.reverse());
 }
 function box(c,x,y,z,w,d,h,r=0,q,taper){
  w/=2;d/=2;
  const section=r?[[-w+r,-d],[w-r,-d],[w,-d+r],[w,d-r],[w-r,d],[-w+r,d],[-w,d-r],[-w,-d+r]]:
    [[-w,-d],[w,-d],[w,d],[-w,d]];
  prism(c,x,y,z,h,section,q,taper);
 }
 const around=(axis,angle)=>new T.Quaternion().setFromAxisAngle(axis,angle);
 const across=around(v(1,0,0),pi/2);
 function drum(c,x,y,z,r,h,q,segments=20){
  const section=Array.from({length:segments},(_,i)=>[r*Math.cos(i*2*pi/segments),r*Math.sin(i*2*pi/segments)]);
  prism(c,x,y,z,h,section,q);
 }
 function beam(c,start,end,w,d=w){
  const [x,y,z]=start,delta=v(...end).sub(v(...start));
  box(c,x+delta.x/2,y+delta.y/2,z+delta.z/2,w,d,delta.length(),0,new T.Quaternion().setFromUnitVectors(up,delta.normalize()));
 }
 function part(name,build,move){
  const first=xyz.length,index=indices.length;
  build();
  const group={name,first,last:xyz.length,index,count:indices.length-index};
  groups.push(group);
  if(move)motion.push({...group,move});
 }
 function stripes(x,y,z,count,step=3){
  for(let i=0;i<count;i++)beam(ink,[x+i*step-1,y,z-1.45],[x+i*step+1,y,z+1.45],1.35,.35);
 }
 function rail(x,y,len,z){
  for(const end of [x-len/2,x,x+len/2])box(iron,end,y,z+3,.8,.8,6);
  box(yellow,x,y,z+6,len+.8,.9,.85);
  box(iron,x,y,z+3,len,.55,.55);
 }
 function turbine(x,y,z,r){
  drum(iron,x,y,z,r,1.4);drum(alloy,x,y,z+.8,r*.88,.6);
  drum(ink,x,y,z+1.12,r*.8,.2);drum(shell,x,y,z+1.95,r*.22,1.4);
 }
 part('Foundation',()=>{
  box(ink,0,0,3,108,90,6,9);
  box(slate,0,0,6,113,95,4,10);
  box(ink,0,0,8,114,96,2.5,10);
  box(shell,0,0,10,114,96,2,10);
  box(alloy,0,0,11,108,90,.45,9);
  for(let i=-3;i<=3;i++)for(let j=-2;j<=2;j++){
   if(Math.abs(i)===3&&Math.abs(j)===2)continue;
   box((i+j)%3?0xd4dede:0xcad5d7,i*15,j*17,11.27,14.66,16.66,.32,.4);
  }
  for(const sign of [-1,1]){
   for(const x of [-36,36]){
    box(iron,x,sign*46.8,6.7,17,3.5,5,1);
    box(yellow,x,sign*48.6,7,14,.26,3.6);
    stripes(x-4.5,sign*48.85,7,4);
   }
   for(const y of [-29,0,29]){
    box(iron,sign*56,y,7,3.5,13,4.6,.6);
    box(yellow,sign*57.8,y,7,.35,9,1.45);
   }
   for(let i=-3;i<=3;i++)box(slate,i*4,sign*47.6,6.8,2.4,1,2);
  }
  // Recessed underside, visible as the island rolls clear of the ship.
  box(iron,0,0,.25,88,72,1,8);
  for(const x of [-36,-28,28,36])box(slate,x,0,0,3,58,1);
  drum(ink,0,0,.2,24,2);drum(slate,0,0,-.7,20,1);drum(yellow,0,0,-1.2,14,.5);
 });
 part('Heat exchange',()=>{
  box(iron,-24,27,19,52,29,15,3);
  box(slate,-24,27,28,53,30,3,3);
  box(shell,-24,27,30,52,29,1.8,3);
  rail(-24,40,43,31);
  for(const [x,r,top] of [[-37,8.4,92],[-15,6.6,75]]){
   const y=26;
   drum(ink,x,y,35,r+2,9);
   drum(alloy,x,y,39,r+1,2);
   drum(shell,x,y,(top+40)/2,r,top-40);
   drum(iron,x,y,top-2,r+.55,4);
   drum(slate,x,y,top+.15,r+.1,.5);
   drum(ink,x,y,top+.44,r-1.1,.22);
   drum(yellow,x,y,top-11,r+.18,6);
   drum(iron,x,y,top-14.5,r+.27,1.15);
   drum(iron,x,y,(top+37)/2,r+.4,2);
   for(let j=0;j<6;j++){
    const t=j*pi/3;
    box(iron,x+(r+.3)*Math.cos(t),y+(r+.3)*Math.sin(t),36,2.4,1.7,9,0,around(up,t));
   }
   beam(alloy,[x,21,44],[x,7,44],3.5);
   beam(alloy,[x,7,44],[x,7,19],3.5);
   box(iron,x,7,39,4.5,4.5,2);
  }
  for(let j=0;j<8;j++)box(ink,-45+j*5.9,12.4,20,3.7,.7,7);
  for(const x of [-48,-26,-4])box(alloy,x,42,19,2,1.5,12);
  box(white,-24,42,22,34,.8,4);box(yellow,-11,42.5,22,7,.4,3);
  for(let j=-1;j<=1;j++){
   const z=17+j*3;
   beam(j?slate:yellow,[-37,7,z],[7,7,z],1.8);
  }
 });
 // A through-feed rolling mill. The two end hoods hide the recycle
 // boundary of the moving billets and sheets.
 const line=-18;
 part('Feed and take-up',()=>{
  box(iron,0,line,15,111,18,7,1.8);
  box(ink,0,line,19,110,16,2);
  for(const y of [line-8,line+8]){
   box(alloy,0,y,19,111,2,4);
   box(yellow,0,y,21.1,110,1.9,.7);
  }
  for(const x of [-49,49]){
   box(ink,x,line,16,13,23,9,1.6);
   for(const y of [line-9.5,line+9.5])box(shell,x,y,25.75,12,4.5,16.5,.65);
   box(iron,x,line,33.5,13,24,4,1.1);
   box(x<0?white:yellow,x,line,35.85,12,22,1.3,.8);
   box(ink,x,line,36.65,7,1.3,.45);
   box(slate,x+Math.sign(x)*5.5,line,26.5,2,20,12);
   for(let k=-1;k<=1;k++)box(slate,x+3*k,line-11.88,25,1.45,.4,5);
  }
  for(const x of [-39,-26,23,37])
   box(slate,x,line,14.9,3,20,7);
  for(const x of [-38,-30,-22,21,29,37]){
   drum(slate,x,line-9.3,16,2.3,1,across,12);
   drum(alloy,x,line-10,16,1,.5,across,8);
  }
 });
 part('Mill frame',()=>{
  for(const y of [line-14,line+14]){
   box(ink,-2,y,25,39,9,26,2);
   for(const x of [-17,13]){
    box(alloy,x,y,26,8,10,29,1.4);
    box(white,x,y,29,7,11,15,1);
    box(iron,x,y,15,9,12,6,1);
    box(mint,x,y,22,7.2,11.2,2,1);
   }
  }
  box(ink,-2,line,43,41,40,10,3);
  box(yellow,-2,line,43,42,41,7,3);
  box(white,-2,line,49,43,42,4,3);
  box(iron,-2,line,51.5,39,38,1.7,3);
  box(shell,-2,line,52.8,34,33,1.5,2.6);
  turbine(-2,line,54,13);
  stripes(8,-38.67,43,3);
  // 01 is the first production contract.
  for(const x of [-16.7,-13.4,-9.9])box(iron,x,-38.7,43,1.25,.5,4.8);
  for(const z of [41.1,44.9])box(iron,-15,-38.7,z,4,.5,1);
  box(ink,-2,-37.2,26,21,1,21);
  for(const z of [21,31]){
   drum(alloy,-2,-38,z,4.6,1.8,across);
   drum(iron,-2,-39,z,3.6,1.2,across);
   drum(shell,-2,-39.9,z,1.4,.9,across,8);
  }
  for(const y of [line-12,line+12])for(const x of [-22,18])
   box(slate,x,y,31,2,3,10);
  // Collar and two port faces. The material change happens behind these.
  box(ink,-1,line,29.5,18,17,19);
  for(const x of [-12,8])drum(slate,x,line,35,2.3,10);
 });

 part('Gantry and boom',()=>{
  const x=15,y=29;
  box(iron,x,y,19,21,22,15,2);
  box(shell,x,y,25,20,21,6,2);
  drum(ink,x,y,29,10,3);drum(yellow,x,y,31,9,2);
  // Triangulated mast with a service ladder on the reverse.
  for(const dx of [-5,5])for(const dy of [-5,5])box(yellow,x+dx,y+dy,56,2,2,49);
  for(let j=0;j<4;j++){
   const z=32+12*j;
   for(const s of [-5,5]){
    beam(gold,[x-5,y+s,z],[x+5,y+s,z+12],1.45);
    beam(yellow,[x+s,y-5,z],[x+s,y+5,z+12],1.35);
   }
   box(j===2?iron:yellow,x,y,z,12,12,1.6);
  }
  for(let j=0;j<13;j++)box(iron,x,35,35+3.5*j,5,1,.68);
  for(const dx of [-2.5,2.5])box(iron,x+dx,35,56,.65,.65,47);
  box(iron,x,y,79,17,16,4,1);
  box(ink,x,20,74,12,7,12,1);
  box(white,x,19,78,13,8,2,.7);box(yellow,x,19,69,13,8,4,.7);
  box(slate,x,16.3,74,9,.55,4);
  box(yellow,29,y,85,64,10,9,1);
  box(iron,29,y,80.4,64,7,1);
  box(0xfff385,29,y,89.65,64,9,.55);
  box(iron,0,y,83,10,11,13,.75);
  for(const end of [0,56]){
   beam(iron,[x,y,105],[end,y,90],1.2);
   box(iron,end,y,90,3,3,1.8);
  }
  for(const dx of [-5,5])beam(yellow,[x+dx,y,89],[x,y,105],2.7);
  box(ink,x,y,105,3.8,3.8,2,.5);
  box(0xff5931,x,y,107,2.35,2.35,2,.5);
  box(iron,60,y,85,3,10.4,9.5);
  stripes(47,23.9,85,4);
  for(const k of [-1,1]){
   box(iron,23,y+5.07*k,85,22,.25,2.9);
   for(let j=0;j<3;j++)box(white,15+4*j,y+5.28*k,85,1.5,.2,1.5);
  }
 });
 // Shipping units share the same bands and feet on the rack and the hook.
 function crate(x,y,z,color){
  box(ink,x,y,z+.8,13,11.5,1.6,.5);
  box(color,x,y,z+6.1,12.6,11.1,9.3,.85);
  box(white,x,y,z+10.85,12.9,11.5,1,.6);
  for(const dx of [-3.6,3.6])box(iron,x+dx,y,z+6,1.3,11.7,11.2);
  box(yellow,x,y,z+1.65,13.1,11.8,1.05,.5);
  box(iron,x,y-5.62,z+6.9,4,.32,2.4);
  box(white,x-.5,y-5.83,z+6.9,2,.23,1);
  for(const dx of [-6.4,6.4])box(iron,x+dx,y,z+6, .35,6,1.6);
 }
 function bundle(x,y,z){
  for(const dx of [-3.5,3.5])box(ink,x+dx,y,z+.6,2.25,11,1.2);
  box(gold,x,y,z+1.55,12,11.8,.85,.45);
  box(iron,x,y,z+4.85,10.8,10,6);
  for(let k=0;k<3;k++)
   box(k===2?white:0xbecfd9,x,y,z+2.85+2.35*k,11.7,11.2,1.65,.65);
  for(const dx of [-3.35,3.35]){
   box(iron,x+dx,y,z+5.15,1.34,11.48,6.85);
   box(yellow,x+dx,y-4,z+8.68,1.48,2,.35);
  }
 }
 part('High bay storage',()=>{
  box(iron,42,29,12,30,17,1.4,1.3);
  for(const x of [27,42,57])for(const y of [21.5,36.5])
   box(ink,x,y,26,1.5,1.45,29);
  for(const z of [12.5,26.5,40.5]){
   box(slate,42,29,z,31,16.7,1.5,.6);
   box(yellow,42,20.55,z,31,.55,1.5);
   for(const x of [27,42,57])box(ink,x,20.2,z,2,.3,1.6);
  }
  for(const z of [13.25,27.25]){
   beam(slate,[57.5,22,z],[57.5,36,z+12],1.15);
   beam(slate,[57.5,36,z],[57.5,22,z+12],1.15);
  }
  crate(34.5,29,13.25,alloy);crate(49.5,29,13.25,white);
  crate(34.5,29,27.25,white);crate(49.5,29,27.25,yellow);
 });
 part('Dispatch',()=>{
  box(iron,32,-37,12.1,17,13.8,1.2,1);
  bundle(32,-37,12.7);
  box(slate,-34,-37,12.1,17,14,1.2,1);
  for(const dx of [-3.4,3.4])box(alloy,-34+dx,-37,15.5,6,11,5.6,.65,undefined,.8);
  for(const dy of [-3.3,3.3])box(iron,-34,-37+dy,15.55,12.3,1.25,6);

 });
 // Moving ranges are packed after the static structure to keep uploads small.
 const fixed=xyz.length;
 const smooth=(t,l,h)=>T.MathUtils.smoothstep(t,l,h);
 const phase=t=>t%2/2;
 // Horizontal travel starts after lift. The gripper briefly clears
 // the package while it is resting on each of the two shelf positions.
 const traverse=t=>{const f=t%10;return 15*(smooth(f,1.68,3.60)-smooth(f,6.68,8.60))};
 const lift=t=>{const f=t%5;return 11*(smooth(f,.35,1.65)-smooth(f,3.62,4.65))};
 const grip=t=>{const f=t%5;return lift(t)+4*(1-smooth(f,0,.34)+smooth(f,4.66,5))};
 part('Trolley',()=>{
  box(ink,34.5,29,78.6,10,11,3.4,.6);
  box(white,34.5,29,76,8,8,2.2);
  for(const x of [31.5,37.5])drum(slate,x,23.3,79,1.6,1,across,12);
 },t=>[traverse(t),0,0]);
 part('Suspension',()=>{
  for(const x of [31.5,37.5])box(ink,x,29,67,.68,.68,16);
 },t=>[traverse(t),0,0,1-grip(t)/16]);
 part('Lifting magnet',()=>{
  box(iron,34.5,29,58,10,6,3,1);
  box(yellow,34.5,29,55,9,8,3,.5);
  box(ink,34.5,29,53.45,13,12,1.2);
 },t=>[traverse(t),0,grip(t)]);
 part('Suspended pallet',()=>crate(34.5,29,41.25,white),t=>[traverse(t),0,lift(t)]);
 part('Roof extractor',()=>{
  for(let j=0;j<7;j++){
   const angle=j*2*pi/7;
   box(alloy,-2+6*Math.cos(angle),line+6*Math.sin(angle),55.5,7,2.4,.55,.3,around(up,angle+.34));
  }
 },t=>[0,0,0,1,t*pi*.8]);
 part('Press ram',()=>{
  box(iron,-2,line,37.2,27,15,4,1);
  box(yellow,-2,line,35.2,27.5,15.5,2,1);
  box(alloy,-2,line,33.4,25,14,3,1);
 },t=>[0,0,-2.7*(smooth(phase(t),.72,.86)-smooth(phase(t),.89,1))]);
 part('Drive belt',()=>{
  for(let j=-12;j<12;j++)box(slate,j*4,line,20.04,.92,13.8,.25);
 },t=>[(8*t)%4,0,0]);
 for(let i=0;i<3;i++){
  const feed=t=>[16*phase(t),0,0];
  part('Iron billet '+(i+1),()=>{
   const x=-47+i*16;
   box(slate,x,line,20.98,10.7,11,1.6,.5);
   box(0xadc4d5,x,line,25.4,10.6,10.4,7.3,1.2,undefined,.72);
   box(shell,x,line,29.1,6.9,6.7,.35,.6);
  },feed);
  part('Rolled plate '+(i+1),()=>{
   bundle(i*16-1.5,line,20.2);
  },feed);
 }
 const geometry=new T.BufferGeometry();
 const position=new T.Float32BufferAttribute(xyz,3).setUsage(T.DynamicDrawUsage);
 geometry.setAttribute('position',position);
 geometry.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
 geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
 geometry.setIndex(indices);
 geometry.computeBoundingSphere();
 const material=new T.ShaderMaterial({vertexColors:true,uniforms:{power},
  vertexShader:`
   varying vec3 tint;
   void main(){
    // Local key light keeps the two sides distinct throughout the flight.
    float sky=dot(normal,normalize(vec3(-.47,-.57,.86)));
    float light=.71+.33*sky+.09*normal.z;
    float seam=1.-.15*exp(-abs(position.z-11.5)*.45)*(1.-abs(normal.z));
    if(position.z>10.8&&position.z<11.6){
     vec2 p=position.xy;
     vec2 mill=abs(p-vec2(-2.,-18.))-vec2(19.,18.);
     vec2 vent=abs(p-vec2(-24.,27.))-vec2(26.,14.5);
     vec2 tower=abs(p-vec2(15.,29.))-vec2(10.,11.);
     vec2 belt=abs(p-vec2(0.,-18.))-vec2(55.,9.);
     float gap=min(min(length(max(mill,0.)),length(max(vent,0.))),min(length(max(tower,0.)),length(max(belt,0.))));
     seam*=1.-.21*exp(-gap*.20);
    }
    float signal=step(.86,color.r)*step(.55,color.g)*(1.-step(.15,color.b));
    tint=color*mix(light,.74+.29*light,signal)*seam;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
  fragmentShader:`
   varying vec3 tint;
   uniform float power;
   void main(){gl_FragColor=vec4(tint*(.62+.38*power),5./255.);}
  `});
 const exhibit=new T.Mesh(geometry,material);
 exhibit.name='格点工厂';exhibit.userData.slot=slot;
 let lastTime=-1;
 function animate(t){
  if(lastTime===t)return;
  lastTime=t;
  const p=position.array;
  for(const {first,last,move} of motion){
   const [dx,dy,dz,length=1,angle=0]=move(t),cs=Math.cos(angle),sn=Math.sin(angle);
   for(let j=first;j<last;j+=3){
    const x=xyz[j]+2,y=xyz[j+1]-line;
    p[j]=dx-2+cs*x-sn*y;
    p[j+1]=dy+line+sn*x+cs*y;
    p[j+2]=dz+75+(xyz[j+2]-75)*length;
   }
  }
  position.clearUpdateRanges();
  position.addUpdateRange(fixed,xyz.length-fixed);
  position.needsUpdate=true;
 }
 return {exhibit,animate,pivotZ:45,groups,motion};
}
