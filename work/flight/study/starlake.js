// 星落湖畔. Local +Z is up, -Y faces out of the open bay. Keep the little
// theatre in a single indexed mesh so the normal/depth pass and picking see
// exactly the same surfaces, including the airborne ends of the scarf.
function starLake({T,power}){
 const vertices=[],tints=[],pulses=[],indices=[];
 let seed=8193;
 const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 const choose=list=>list[Math.floor(random()*list.length)];
 const rgb=(c,n)=>c>>n&255;
 function mix(a,b,t){
  const channel=n=>Math.round(rgb(a,n)*(1-t)+rgb(b,n)*t);
  return channel(16)<<16|channel(8)<<8|channel(0);
 }
 // Colours are authored in display space, like the original pixel art. Paint
 // the sides and undersides separately, preserving the dark fur at full power.
 const front=1,right=2,back=4,left=8,top=16,bottom=32;
 function quad(a,b,c,d,ink,light=1,pulse=0){
  const start=vertices.length/3;
  vertices.push(...a,...b,...c,...d);
  const r=rgb(ink,16)*light,g=rgb(ink,8)*light,bv=rgb(ink,0)*light;
  for(let i=0;i<4;i++){tints.push(r,g,bv);pulses.push(pulse)}
  indices.push(start,start+1,start+2,start,start+2,start+3);
 }
 const shade=[.95,.70,.65,.84,1.10,.50],glow=[1,.91,.87,.98,1.06,.81];
 function block(ink,x,y,z,w,d,h,faces=63,pulse=0,light=shade){
  const l=x-w/2,r=x+w/2,f=y-d/2,b=y+d/2,u=z+h/2,v=z-h/2;
  const a=[l,f,v],e=[r,f,v],j=[r,b,v],k=[l,b,v];
  const A=[l,f,u],E=[r,f,u],J=[r,b,u],K=[l,b,u];
  if(faces&front)quad(a,e,E,A,ink,light[0],pulse);
  if(faces&right)quad(e,j,J,E,ink,light[1],pulse);
  if(faces&back)quad(j,k,K,J,ink,light[2],pulse);
  if(faces&left)quad(k,a,A,K,ink,light[3],pulse);
  if(faces&top)quad(A,E,J,K,ink,light[4],pulse);
  if(faces&bottom)quad(k,j,e,a,ink,light[5],pulse);
 }
 // Sample a solid on a padded grid. Only its outward-facing quads survive.
 function solid(radius,voxel,emit){
  const w=2*radius+3,plane=w*w,cells=new Uint32Array(plane*w);
  const origin=(radius+1)*(plane+w+1);
  for(let k=-radius;k<=radius;k++)for(let j=-radius;j<=radius;j++)for(let i=-radius;i<=radius;i++){
   cells[origin+i+j*w+k*plane]=voxel(i,j,k);
  }
  for(let n=0;n<cells.length;n++)if(cells[n]){
   const faces=(!cells[n-w]*front)|(!cells[n+1]*right)|(!cells[n+w]*back)|
               (!cells[n-1]*left)|(!cells[n+plane]*top)|(!cells[n-plane]*bottom);
   if(faces)emit(n%w-radius-1,Math.floor(n/w)%w-radius-1,Math.floor(n/plane)-radius-1,cells[n],faces);
  }
 }
 function star(x,y,z,s,ink,phase){
  // Six tapered rays read as four-point glints from either side of the island.
  const pitch=.6*s,lift=.74*s;
  solid(4,(i,j,k)=>{
   const d=Math.abs(i)+Math.abs(j)+Math.abs(k);
   if(d>3&&!(d===4&&Math.max(Math.abs(i),Math.abs(j),Math.abs(k))===4))return 0;
   if(Math.abs(i)+Math.abs(k)<=1&&j!==0)return 0xfffeed;
   return k<0?mix(ink,0xff9950,.32):k>1?mix(ink,0xffffba,.4):ink;
  },(i,j,k,c,faces)=>block(c,x+i*pitch,y+j*pitch,z+k*lift,pitch,pitch,lift,faces,phase,glow));
 }
 // A curved, stepped vault. The edges wrap forward around the ridgeline.
 const vault=x=>51-24*(x/68)**2;
 const cap=x=>10+4*Math.round(18*Math.sqrt(Math.max(0,1-(x/68)**2)));
 const sky=[0xffab91,0xff99a4,0xeb86b2,0xcb74b9,0xb76ac0,0x985cc0,0x8455bd,0x714bb6,0x5c43a6,0x4d3c9f,0x42378f,0x363282,0x2d2b72,0x272662,0x211f56,0x1d1a4b,0x181641,0x161439,0x141235,0x100f2e];
 const moonX=-30,moonZ=52;
 // Reverse of the vault: the same shoreline under a cat constellation.
 // Use a separate seed so scenery on the lake and the cat never changes.
 let nightSeed=412;
 const dust=()=>((nightSeed=Math.imul(1664525,nightSeed)+1013904223>>>0)/4294967296);
 const dusk=[0x302c68,0x463b91,0x6854bb,0xb077d0,0xffaa96,0xe47fa8,0x9d60bc,0x6947a8,0x49388c,0x372e7c,0x30286c,0x272362,0x211e59,0x1c194a,0x181641,0x151339,0x131138,0x100f31,0x100e30,0x191342];
 function horizon(x,z){
  const a=Math.abs(x),ridge=Math.max(35-Math.abs(x-44)*.91,32-Math.abs(x+48)*.8,23-Math.abs(x+20)*.62,20-Math.abs(x-14)*.47);
  const base=dusk[(z-4)/4];
  if(z<18)return mix(base,0xffb5aa,Math.exp(-x*x/145)*(.33+.53*dust()));
  if(z<ridge)return z>ridge-4?0xcc7ba8:0x674799;
  const milky=Math.exp(-((z-47+x*.54)**2)/92)*(.29+.48*dust());
  const band=mix(base,0xb794ff,milky);
  const mask=z>=32&&z<=68&&a<=Math.min(22,11+(z-32)*1.53)&&(z<60||a>=8+z-60);
  return mask?mix(band,0x100f36,.73):band;
 }
 for(let i=-16;i<=16;i++){
  const x=i*4,zmax=cap(x);
  const y0=vault(x-2),y1=vault(x+2),thick=5;
  for(let z=2;z<zmax;z+=4){
   const halo=Math.exp(-((x-moonX)**2+(z+2-moonZ)**2)/440);
   const band=Math.exp(-((x-1.27*(z-50))**2)/180)*(.1+random()*.17);
   const ink=mix(mix(sky[(z-2)/4],0x9f7ef0,band),0xffb1a9,.89*halo);
   quad([x-2,y0,z],[x+2,y1,z],[x+2,y1,z+4],[x-2,y0,z+4],ink);
   quad([x+2,y1+thick,z],[x-2,y0+thick,z],[x-2,y0+thick,z+4],[x+2,y1+thick,z+4],horizon(x,z+2));
   if(z>=cap(x-4)||i===-16)quad([x-2,y0+thick,z],[x-2,y0,z],[x-2,y0,z+4],[x-2,y0+thick,z+4],0x674699);
   if(z>=cap(x+4)||i===16)quad([x+2,y1,z],[x+2,y1+thick,z],[x+2,y1+thick,z+4],[x+2,y1,z+4],0x4b3682);
  }
  quad([x-2,y0,zmax],[x+2,y1,zmax],[x+2,y1+thick,zmax],[x-2,y0+thick,zmax],0x8770ca);
  quad([x-2,y0+thick,2],[x+2,y1+thick,2],[x+2,y1,2],[x-2,y0,2],0x201651);
 }
 // Follow the actual facets of the curved wall. The luminous inlay, raised
 // star nodes and pine silhouettes have different depths when seen edge-on.
 function reverseY(x){
  const a=Math.floor((x+2)/4)*4-2;
  return 5+T.MathUtils.lerp(vault(a),vault(a+4),(x-a)/4);
 }
 function inlay(x,z,w,h,c,depth=.14,phase=0){
  const l=x-w/2,r=x+w/2,b=z-h/2,u=z+h/2;
  const yl=reverseY(l)+depth,yr=reverseY(r)+depth;
  const lb=[l,yl,b],rb=[r,yr,b],lt=[l,yl,u],rt=[r,yr,u];
  quad(rb,lb,lt,rt,c,1,phase);
  if(depth<.5)return;
  const a=[l,yl-depth,b],d=[r,yr-depth,b],A=[l,yl-depth,u],D=[r,yr-depth,u];
  quad(A,D,rt,lt,c,1.12,phase);quad(lb,rb,d,a,c,.51,phase);
  quad(lb,a,A,lt,c,.72,phase);quad(d,rb,rt,D,c,.81,phase);
 }
 for(let i=0;i<160;i++){
  const x=dust()*126-63,z=24+dust()*55;
  if(z>=cap(x)-2||(z<34&&Math.abs(x)>30)||(Math.abs(x)<27&&z<72))continue;
  const s=.48+1.06*dust()**3;
  inlay(x,z,s,s,dust()<.28?0xffd682:0xc2baff,.18,1+dust()*6);
 }
 for(let i=0;i<39;i++){
  const x=dust()*62-31,z=6+dust()*10;
  inlay(x,z,1.75+dust()*6,.65,Math.abs(x)<10?0xffdeb3:0xc69bf7,.25,-1-dust()*6);
 }
 for(const side of [-1,1]){
  for(let i=0;i<14;i++){
   const x=side*(12+4*i),base=15-Math.floor(i*.66),high=16+Math.round(i*.48+dust()*3);
   inlay(x,(base+high)/2,4,high-base,0x31256b,1.18);
   inlay(x,base+.45,4,.9,0x8862b4,1.39);
   if(i<3||i%2===0)continue;
   const size=Math.min(8+(3*i+side)%7,cap(x)-high-1);
   for(let j=0;j<4;j++)inlay(x,high+size*(j*.3-.13),(4-j)*1.6,size*.38,[0x191743,0x221950,0x292262,0x392b77][j],2.4+j*.16);
  }
 }
 function beacon(x,z,s,phase){
  inlay(x,z,2.7*s,2.7*s,0xffb543,1.55);
  inlay(x,z,4.4*s,1.25*s,0xffeb7d,1.88,phase);
  inlay(x,z,1.25*s,5.7*s,0xfff397,2.08,phase);
  inlay(x,z,1.55*s,1.55*s,0xffffe0,2.35);
 }
 // A stepped line between each pair of stars traces the ears and cheeks.
 for(const side of [-1,1]){
  const nodes=[[0,30],[14,32],[24,42],[21,68],[9,58],[0,58]];
  for(let j=1;j<nodes.length;j++){
   const [a,b]=nodes[j-1],[x,z]=nodes[j],dx=x-a,dz=z-b;
   const count=Math.max(1,Math.ceil(Math.min(Math.abs(dx),Math.abs(dz))/1.45));
   for(let k=0;k<count;k++){
    const t=(k+.5)/count;
    inlay(side*(a+dx*t),b+dz*t,Math.abs(dx)/count+1.31,Math.abs(dz)/count+1.31,0xffc680,.77);
   }
   if(x)beacon(x*side,z,j===3?1.55:1.01,3+j*1.4+side);
  }
  beacon(9*side,47,1.76,4.1);
  inlay(14.5*side,41,4.6,1.7,0xff8a99,.9);
  inlay(34*side,46,8,1.2,0xd4acfd,.7);
  inlay(32*side,40,6,1.2,0xd4acfd,.7);
  inlay(2*side,40.8,2.6,1.68,0xffdda1,.83);
  inlay(3.9*side,42.1,1.44,1.68,0xffdda1,.84);
 }
 inlay(0,42.1,1.7,1.68,0xffdda1,.9);
 beacon(0,30,1.2,2.8);
 for(const [x,z,s] of [[-49,41,.82],[-33,58,.91],[0,73,.72],[32,63,.85],[46,51,1.03],[36,32,.65]])beacon(x,z,s,1+dust()*6);
 for(let i=0;i<145;i++){
  const x=random()*126-63,z=25+random()*55;
  if(z>cap(x)-2||Math.hypot(x-moonX,z-moonZ)<16)continue;
  const r=.42+random()**3*1.05;
  block(choose([0xc29be8,0x998ede,0xffe4ac,0xe4d8ff]),x,vault(x)-1.5-random()*2,z,r,r,r,63,1+random()*6.28);
 }
 for(const [x,z,r,depth] of [[-53,44,.85,11],[-52,57,.86,9],[-7,75,.68,8],[13,50,1.05,13],[35,56,.8,9],[51,49,1.13,15],[23,36,.69,8],[-4,36,.64,11]]){
  star(x,vault(x)-depth,z,r,0xffe7ac,1+random()*6.28);
 }
 // Full moon. The craters follow the surface on both hemispheres, with a
 // one-voxel recess in the larger basins and a warm, stepped terminator.
 const lunar=[0xda777d,0xf79474,0xffb26b,0xffcc78,0xffde90,0xffecaa,0xfff5c2,0xfffbd8,0xffffe5];
 const craters=[[-4,-8,3,2.2],[-2,-7,6,1.46],[4,-8,4,1.15],[6,-7,0,1.45],[-2,-8,-4,1.8],[3,-8,-4,1.06],
  [8,2,4,2.1],[9,4,-1,1.3],[-8,2,-3,2],[0,9,1,2.4],[-4,6,6,1.5],[1,1,9,1.6]];
 solid(9,(i,j,k)=>{
  const r2=i*i+j*j+k*k;
  if(r2>9.48**2)return 0;
  if(r2<7.4**2)return lunar[0];
  const r=Math.sqrt(r2);
  let tone=Math.max(0,Math.min(8,Math.floor(4.7+(-.54*i-.69*j+.48*k)*4.6/r)));
  for(const [a,b,c,size] of craters){
   const dist=(i-a)**2+(j-b)**2+(k-c)**2;
   if(dist>size*size+.6)continue;
   if(size>=1.8&&dist<=2&&r2>78)return 0;
   tone=Math.max(0,tone-(dist<size*size?3:1));break;
  }
  return lunar[tone];
 },(i,j,k,c,faces)=>block(c,moonX+i*1.52,24+j*1.52,moonZ+4+k*1.52,1.52,1.52,1.52,faces,0,glow));
 for(const [x,y,z,w] of [[-43,30,37,32],[-13,29,32,24],[39,32,41,32],[56,22,36,17]]){
  block(0xf5a0c1,x,y,z,w,2,1.15);
  block(0xcb74bb,x+2,y+.3,z+1.52,w*.65,2,1.9);
  block(0xef96c5,x-1,y+.4,z+3.05,w*.38,1.8,1.15);
  block(0xffb0b2,x-w*.31,y,z-2.7,w*.46,1.3,.85);
 }
 // Layer the two mountain ranges with broken, moonlit ridges.
 for(const [cx,cy,h,span,tone,light] of [[-48,31,30,16,0x725088,0xf697aa],[-29,35,21,23,0x9760a1,0xf8a1ae],[-3,39,29,24,0x8556a0,0xffaeab],[33,34,34,29,0x704a90,0xed94ad],[60,23,27,14,0x68478d,0xc67ec1],[-52,21,20,20,0x392e6b,0x9460a2],[14,28,21,28,0x443477,0xb672ae]]){
  for(let k=-span+2;k<span;k+=4){
   const height=Math.max(3,Math.round((h*(1-Math.abs(k)/span)+random()*2)/2)*2);
   const x=cx+k,y=cy+Math.abs(k)*.09;
   if(Math.abs(x)>64)continue;
   block(k>0?tone:mix(tone,light,.29),x,y,height*.5,4,5,height);
   block(mix(tone,light,k>1?.39:.93),x,y-.1,height-.3,4,5.3,1.1);
  }
 }
 // Stepped shore and the deep cut of the floating island. Only emit exposed
 // rock faces. The lake surface is a mosaic with broken vertical reflections.
 const edge=11,cell=5.8,columns=new Map();
 const index=(x,y)=>(y+edge)*32+x+edge;
 for(let j=-edge;j<=edge;j++)for(let i=-edge;i<=edge;i++){
  const radius=Math.hypot(i,j*1.055);
  if(radius>11.62)continue;
  const x=i*cell,y=j*cell;
  const knoll=(x>6+Math.sin(j*.73)*4&&y<-10+Math.sin(i*.58)*6)||x>40+y*.5;
  const dry=knoll||y>24+5*Math.sin(i*.68)||x<-47-3*Math.sin(j*.7)||x< -27&&y<-41+(x+27)*-.53;
  const height=dry?(knoll?6:3)+Math.floor(random()*2)*1.5:0;
  const base=-7-Math.round((11.7-radius)*.55+random()*4)*1.5;
  columns.set(index(i,j),{x,y,i,j,height,base,dry,knoll});
 }
 const flowers=[];
 for(const {x,y,i,j,height,base,dry,knoll} of columns.values()){
  const neighbours=[[0,-1,front],[1,0,right],[0,1,back],[-1,0,left]];
  let wall=0;
  for(const [di,dj,side] of neighbours){
   const adj=columns.get(index(i+di,j+dj));
   if(!adj||adj.height<height||adj.base>base)wall|=side;
  }
  const stone=choose([0x171637,0x241c49,0x362161,0x252051,0x201c45]);
  block(stone,x,y,(base+height-3)/2,cell,cell,height-base-3,wall|bottom);
  if(!columns.has(index(i,j-1))&&dry){
   block(mix(stone,0x956fbf,.32),x,y-.51*cell,height-3.65,cell,.22,1.9);
   if(i%3)block(0x513674,x+.91,y-.51*cell,height-6.35,1.95,.25,2.6);
  }
  if(dry){
   const turf=choose([0x392d71,0x46357d,0x51438e,0x3c327d,0x2f286a]);
   block(turf,x,y,height-1.5,cell,cell,3,wall|top);
   if((y< -31||x< -44||x>43)&&random()>.32)flowers.push([x,y,height]);
  }else{
   const reflection=Math.exp(-((x+25-.075*y)**2)/(42+(34-y)*1.7));
   const blue=mix(0x394fae,0xb969ba,(j+11)/18);
   const ink=mix(blue,0xffad94,reflection*(.52+.31*random()));
   block(ink,x,y,-1.5,cell,cell,3,wall|top);
   if(random()<.65||reflection>.5){
    const hue=reflection>.4?choose([0xffd697,0xfffcd9,0xffce95]):choose([0x9eabff,0x739eff,0xe5a2ea]);
    block(hue,x,y+random()*3-1.5,.16+i*.009,cell*(.32+random()*1.72),.67+random()*.83,.19,top|front|right|left,-1-random()*6.28);
   }
   if(!columns.has(index(i,j-1))){
    // Cool, faceted glass on the exposed section of the lake.
    const face=y-cell*.5;
    block(0x4b4ca0,x,face,-4.8,cell,.28,8.6);
    block(0x96caff,x,face-.2,-.96,cell,.24,1.44,63,-1-random()*6);
    block(0x6a7ccf,x-1,face-.21,-3.4,2.2,.26,3.78+2*Math.cos(2*x));
   }
  }
 }
 // Pine clusters, pitched roofs and the few lights across the water.
 function pine(x,y,z,h,near){
  const needles=near?[0x171744,0x23245d,0x353578,0x5651a0]:[0x483275,0x553b80,0x714a9a,0x8158ac];
  block(0x302049,x,y,z+h*.15,h*.07,h*.07,h*.32);
  for(let k=0;k<6;k++){
   const size=h*[.44,.31,.37,.245,.18,.086][k];
   block(needles[Math.floor(k*.6)],x,y,z+h*(.225+.14*k),size,size,h*.15);
  }
 }
 for(let i=0;i<22;i++)pine(i*5-53,24+random()*4,3,8+random()*10,false);
 for(const [x,y,h] of [[-55,13,31],[-48,20,36],[-60,0,24],[-53,-5,18],[41,20,38],[55,9,41],[61,1,25],[47,7,22],[-53,-23,14]])pine(x,y,3,h,true);
 function lodge(x,y,s){
  const part=(ink,a,b,c,w,d,h)=>block(ink,x+a*s,y+b*s,2+c*s,w*s,d*s,h*s);
  part(0x58325b,0,0,3,13,10,10);
  part(0x40224b,4,1,12,2,2,7);
  for(let k=0;k<5;k++){
   part(0xa4547c,0,0,8+k*1.5,16-3*k,13,1.55);
   if(k<4)part(0x462555,0,-6.5,8+k*1.5,12-3*k,.55,1.55);
  }
  for(const a of [-3,3]){
   part(0xffab5c,a,-5,4,2.9,.8,4.1);
   part(0xffefa4,a,-5.5,4.45,1.65,.45,2.5);
  }
  part(0xffda87,0,-7,10,1.8,.5,2.2);
  for(let k=0;k<3;k++)block(0xffbd79,x,y-(8+3.1*k)*s,.41,(5-k)*s,.87,.23,63,-2-k);
 }
 lodge(-38,17,1.1);lodge(-22,25,.68);lodge(-8,23,.81);
 for(const [x,y,s] of [[-31,-9,.78],[-16,-31,.66],[-6,-15,.46]]){
  const phase=-3+.06*x-.17*Math.abs(y);
  block(0xffefac,x,y,.68,s*6,s,.55,63,phase);
  block(0xfff6d4,x,y,1.51,s,s,s*4.6,63,phase);
 }
 for(const [x,y,z] of flowers){
  const h=2+random()*3.2;
  for(let n=0;n<3;n++)block(choose([0x6960b6,0x47418e,0x343071]),x+n*1.4-1.4,y+n*.25,z+h*.34,1,1,h*(.35+random()*.72));
  if(random()<.59){
   block(0x6656a5,x,y,z+h*.5,1.05,1,h);
   block(choose([0xff95b1,0xffbd69,0xb997ff,0x90cbff]),x,y,z+h,2.15,2.15,2.15,63,1+random()*6);
  }
 }
 for(const [x,y,z] of [[-49,-36,18],[-37,-30,9],[-61,-12,34],[-4,-44,19],[49,-27,13],[61,-8,25],[-9,-19,12],[45,2,42]]){
  block(0xffe096,x,y,z,1.44,1.44,1.44,63,1+random()*6);
 }
 // Cat from the second row of cat.png. The seated body, haunch, paws and
 // cheeks use short stepped profiles with real depth on the far side too.
 function round(ink,x,y,z,w,d,h,cut,edge){
  block(ink,x,y,z,w-2*cut,d,h,front|back|top|bottom);
  for(const side of [-1,1]){
   const shade=side<0?edge:mix(ink,0x544382,.2);
   block(shade,x+side*(w-cut)*.5,y,z,cut,d-2*cut,h);
   const sx=x+side*(w*.5-cut),face=side===1?right:left;
   for(const end of [-1,1])block(shade,sx-side*.11,y+end*(d-cut)*.5,z,.22,cut,h,face);
  }
 }
 const cx=23,cy=-24,fur=0x100f2b;
 round(0x28204d,cx+2,cy-1,7.55,38,28,.44,5,0x35285a);
 round(0x181434,cx+1,cy,13,30,20,11,4,0x67508e);
 round(0x181436,cx,cy,22,26,19,9,4,0x695297);
 round(0x221a44,cx-1,cy,28,20,17,6,3,0xe18aad);
 round(0x15122e,cx+10,cy-4,13,15,16,10,3,0x302356);
 round(0x1c193e,cx+9,cy-4,18,12,14,5,3,0x382858);
 for(const dx of [-9,0]){
  round(0x15112f,cx+dx,cy-9,16,7,8,15,1.6,0x543b70);
  round(0x302550,cx+dx-.6,cy-11,9.5,9,9,4,2,0x805999);
  block(0x93649e,cx+dx-2,cy-15.4,11,2.8,1.1,1.3);
 }
 round(0xb01b46,cx-.3,cy,29.5,28,23,5,4,0xfc4262);
 round(0xff3751,cx-1,cy,32.4,30,24,4,4,0xff8466);
 block(0xffab71,cx-7,cy-12,33.6,13,1.2,1.3);
 block(0xd82044,cx+13,cy-6,32,7,9,7);
 block(0xff684e,cx+13,cy-7,34.7,6,7,2.5);
 const headStart=vertices.length;
 for(const [z,w,d,h,cut,ink,edge] of [
  [-11,25,19,4,4,0x191435,0xbc6e9e],[-8,33,23,4,4,0x14102f,0x864e87],
  [-4,39,25,5,5,fur,0x543767],[1,41,25,6,5,fur,0x644276],
  [6,37,24,5,4,fur,0x664677],[10,33,21,4,4,0x171435,0x92528e],
  [13,26,16,3,4,0x2a204b,0xec88a2]
 ])round(ink,0,0,z,w,d,h,cut,edge);
 for(const side of [-1,1]){
  for(let k=0;k<6;k++){
   const w=13-2*k,x=side*(12+k*1.12),z=10+k*2.35;
   block(0x21183f,x,0,z,w,14-1.33*k,2.5);
   if(k>0&&k<5)block(k<3?0x98466d:0xe47990,x+side*.35,-7+k*.665,z,w-3.2,.75,2.38);
   const edge=side===-1?0xf19898:0xc679ae;
   block(edge,x+side*(w*.5-.35),-6.96+k*.665,z,.95,1.44,2.34);
   block(edge,x-side*(w*.5-.46),-6.94+k*.665,z+.61,1.36,1.38,1.2);
  }
  block(0xd86d89,side*11.6,-12.7,-4,4.7,.76,1.69);
 }
 for(const [x,z] of [[-3,-1],[-1.52,-2.25],[0,-1],[1.52,-2.25],[3,-1]])block(0xffddab,x,-12.89,z,1.6,.95,1.36);
 // Only the last section of the position buffer moves. Keep the original
 // rest points to evaluate any clock value directly, without drift.
 const eyeStart=vertices.length;
 for(const side of [-1,1]){
  const x=side*8.4;
  block(0xffbf42,x,-12.84,1.9,5,1.12,6.25);
  block(0xffe27a,x,-13.53,2.55,5,.42,4.92);
  block(0xfffeed,x-.99,-13.89,3.91,2.65,.4,2.55);
 }
 const eyeEnd=vertices.length;
 const head=new T.Matrix4().makeRotationFromEuler(new T.Euler(-.29,-.04,-.114,'ZXY'));
 head.setPosition(cx-2,cy-1,46);
 const point=new T.Vector3();
 for(let i=headStart;i<eyeEnd;i+=3)point.fromArray(vertices,i).applyMatrix4(head).toArray(vertices,i);
 const sections=[];
 function moving(kind,k,fn){
  const start=vertices.length;fn();sections.push({kind,k,start,end:vertices.length});
 }
 for(let k=0;k<10;k++)moving('tail',k/9,()=>{
  const x=cx+13+3.14*k,y=cy-8+.66*k,z=12.5+17*(k/9)**2;
  block(0x161233,x,y,z,4.1,5.9,6.2);
  block(0x9861a7,x,y,z+2.77,4.14,6.1,1.25);
 });
 for(let k=0;k<12;k++)moving('silk',k/11,()=>{
  const x=cx+15.3+3.08*k,y=cy-3+.93*k,z=32+14*(k/11)**3;
  block(0xc91a45,x,y,z-1,3.12,4.12,5.6);
  block(0xff404d,x,y-.48,z+.4,3.12,4,4.1);
  block(0xff8960,x,y-.5,z+2.65,3.12,4,1.1);
  if(k<8)block(0xe02a50,x,y+1,z-5.8+Math.abs(k-3)*.52,3.12,2.75,2.95);
 });
 // A falling star moves diagonally across the vault. Trail samples follow
 // the same path with a time offset and fade separately at each end.
 for(let i=0;i<=17;i++)moving('streak',i,()=>{
  if(!i)star(0,0,0,1.81,0xffce53,0);
  else{
   // Each link has a bright spine and shoulders tapering in both axes.
   const u=i/17,r=1.37-1.08*u,core=mix(0xfff8bb,0xd5baff,u),edge=mix(0xffb447,0x957cde,u);
   const piece=(c,y,z,d,h,mask)=>block(c,0,y*r,z*r,2.35,d*r,h*r,mask,0,glow);
   piece(core,0,0,1.4,1.4,left|right);
   piece(core,0,1.05,1.4,.7,63^bottom);
   piece(edge,0,-1.05,1.4,.7,63^top);
   piece(mix(core,edge,.42),-1.05,0,.7,1.4,63^back);
   piece(edge,1.05,0,.7,1.4,63^front);
   if(i%3===1)block(mix(0xffe493,0xeecaff,u),0,i%2?-3:3,-2.5-r,1.14,.96,1.06,63,0,glow);
  }
 });
 const geometry=new T.BufferGeometry();
 const position=new T.Float32BufferAttribute(vertices,3).setUsage(T.DynamicDrawUsage);
 geometry.setAttribute('position',position);
 geometry.setAttribute('color',new T.Uint8BufferAttribute(new Uint8ClampedArray(tints),3,true));
 geometry.setAttribute('pulse',new T.Float32BufferAttribute(pulses,1));
 geometry.setIndex(indices);
 vertices.length=tints.length=pulses.length=indices.length=0;
 const time={value:-1};
 const material=new T.ShaderMaterial({vertexColors:true,uniforms:{power,time,tag:{value:7/255}},
  vertexShader:`attribute float pulse;uniform float time,power;varying vec3 ink;
   void main(){
    float glint=1.;
    if(pulse>0.)glint=.79+.55*pow(.5+.5*sin(2.5*time+pulse),3.);
    if(pulse<0.)glint=.88+.19*sin(3.1*time+pulse);
    ink=color*glint*(.66+.34*power);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
  fragmentShader:`uniform float tag;varying vec3 ink;void main(){gl_FragColor=vec4(ink,tag);}`
 });
 geometry.translate(0,0,22);
 const rest=position.array.slice(eyeStart);
 const exhibit=new T.Mesh(geometry,material);
 exhibit.name='星落湖畔';exhibit.userData.slot=0;
 function animate(t){
  if(t===time.value)return;
  time.value=t;
  const close=Math.max(0,1-Math.abs((t+1.7)%5.4-4.85)*7.5);
  const out=position.array;
  for(let i=eyeStart;i<eyeEnd;i+=3){
   const dz=(rest[i+2-eyeStart]-72.16)*close*.92;
   out[i+1]=rest[i+1-eyeStart]-.30*dz;
   out[i+2]=rest[i+2-eyeStart]-dz;
  }
  for(const {kind,k,start,end} of sections){
   let dx=0,dy=0,dz=0,scale=1;
   if(kind==='tail'){
    dz=k*3.2*Math.sin(t*1.83-1.9*k);dx=-k*dz*.62;dy=k*2*Math.sin(t*1.6);
   }else if(kind==='silk'){
    dz=k*(3.6*Math.sin(3*t-5*k)+1.25*Math.sin(4.6*t-8*k));
    dy=1.7*k*Math.cos(2.2*t-4*k);
   }else{
    // Preserve the incoming velocity through the moon's silhouette. Each
    // sample only shrinks between x=-49 and the outer shore at x=-64.
    const f=((t+.88)%4.7-k*.055)/1.88;
    const u=Math.min(1.60,Math.max(0,f));
    scale=T.MathUtils.smoothstep(f,0,.16)*(1-T.MathUtils.smoothstep(f,1.37,1.60));
    dx=40-u*65;dy=31-28*u;dz=81-34*u+22*(1-scale);
   }
   for(let i=start;i<end;i+=3){
    const q=i-eyeStart;
    out[i]=rest[q]*scale+dx;out[i+1]=rest[q+1]*scale+dy;out[i+2]=rest[q+2]*scale+dz;
   }
  }
  position.clearUpdateRanges();position.addUpdateRange(eyeStart,out.length-eyeStart);position.needsUpdate=true;
 }
 animate(0);geometry.computeBoundingSphere();geometry.boundingSphere.radius+=8;
 return {exhibit,animate};
}
