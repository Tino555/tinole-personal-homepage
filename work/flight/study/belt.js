// The distant debris plane and the fly-through share a short-edge scale.
// Seeded dust, two middle distances and three scanned foreground meshes, fixed initial conditions and a reversible travel offset.
function asteroidBelt(T,screen,U){
 const primary=new T.Vector4();U.primary={value:primary};
 const bytes=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0));
 const ring=bytes(ringData),profile=new T.DataTexture(ring,ring.length,1,T.RedFormat);
 profile.magFilter=profile.minFilter=T.LinearFilter;profile.needsUpdate=true;U.ringProfile={value:profile};
 const data=bytes(rockData).buffer;
 let cursor=0;
 function read(Type,count){
  const result=new Type(data,cursor,count);cursor+=result.byteLength;return result;
 }
 function scan(){
  const [count,faces]=read(Uint16Array,2),geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.BufferAttribute(read(Int16Array,3*count),3,true));
  geometry.setAttribute('uv',new T.BufferAttribute(read(Uint16Array,2*count),2,true));
  geometry.setIndex(new T.BufferAttribute(read(Uint16Array,faces),1));
  geometry.setAttribute('normal',new T.BufferAttribute(read(Int8Array,3*count),3,true));
  cursor+=cursor%2;
  return geometry;
 }
 let seed=482719;
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const material=new T.ShaderMaterial({uniforms:U,transparent:true,depthTest:true,depthWrite:true,
  vertexShader:`attribute vec4 orbit,stone;
   uniform vec4 primary;uniform vec2 viewport,pointer;uniform float t,skyTime;
   varying vec3 fragmentPos,rockUV,rockNormal;varying float depth,weight,nearby;
   mat2 turn(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
   void main(){
    float time=skyTime*.052,travel=t-1.,runPhase=0.;
    float a=orbit.y+(2.35*travel+time)/pow(max(orbit.x,1.),1.5);
    vec3 center=vec3(orbit.x*cos(a),orbit.z,orbit.x*sin(a));
    // Project the same plane as the sky pass: sin(.4308) = .4176.
    center.yz=turn(.4308)*center.yz;
    center.xy=turn(primary.w)*center.xy+.016*pointer*max(-1.,center.z);
    nearby=step(orbit.x,0.);
    if(nearby>.5){
      // Staggered lanes cross in front of the wings. Wrap only outside
      // the frustum; these boulders travel several times faster than dust.
      float run=fract(orbit.y+travel*(.89+.51*stone.w)+time*(.18+.18*stone.w));
      runPhase=run;float x=(run-.5)*3.8;
      center=vec3(x,orbit.z+.205*x+.041*sin(run*6.28+orbit.w),2.51+stone.w*.22);
      center.xy+=vec2(.12,.16)*sin(travel*4.8);
      // Perspective grows as a boulder crosses the camera plane.
      center.z+=.064*cos(run*6.28);
    }
    vec3 pt=position;
    float crag=0.;
    if(nearby<.5&&stone.x>.008){
     crag=.15*sin(dot(pt,vec3(3.6,2.8,1.4))+orbit.w)+.10*cos(dot(pt,vec3(9.,-3.,4.))+orbit.y*16.);
    }
    pt*=stone.xyz*(1.+crag)*(1.+nearby*(.24*cos(6.28*runPhase)+.035));
    rockUV=position+orbit.w;
    if(nearby>.5)rockUV=vec3((uv.x-orbit.x-1.)/3.,1.-uv.y,0.);
    mat2 pitch=turn(orbit.w+2.*t+time*1.42);
    mat2 roll=turn(orbit.w*3.+(t+time*2.8)*(stone.w*3.-1.5));
    pt.yz=pitch*pt.yz;pt.xy=roll*pt.xy;
    rockNormal=normal/stone.xyz;rockNormal.yz=pitch*rockNormal.yz;rockNormal.xy=roll*rockNormal.xy;
    vec3 world=pt+center;
    fragmentPos=world;depth=center.z;weight=stone.w;
    vec2 aspect=viewport/min(viewport.x,viewport.y);
    vec2 uv=primary.xy+world.xy*primary.z/aspect;
    if(nearby>.5){
      vec2 anchor=aspect.x<.96*aspect.y?vec2(.50,.64):vec2(.35,.46);
      // Keep front/back lane membership stable while sliding past the hull.
      vec2 offset=pointer*(.175+.065*stone.w);
      uv=anchor+(world.xy+offset)/vec2(min(aspect.x,1.64),aspect.y);
    }
    gl_Position=vec4(uv*2.-1.,-.30*world.z,1.);
   }`,
  fragmentShader:`${screenDots}
   uniform float gridSize;uniform sampler2D geom,basalt;uniform vec4 primary;uniform vec2 viewport,px;uniform float t;
   varying vec3 fragmentPos,rockUV,rockNormal;varying float depth,weight,nearby;
   void main(){
    vec3 n=normalize(cross(dFdx(fragmentPos),dFdy(fragmentPos)));
    vec2 uv=gl_FragCoord.xy*px;
    float behind=step(nearby,.5);
    float approach=smoothstep(.72,.93,t)*(1.-smoothstep(1.07,1.30,t));
    if(depth<0.&&length(fragmentPos.xy)<1.)discard;
    if(texture2D(geom,uv).a>.007&&(behind>.5||fragmentPos.y>.03))discard;
    if(nearby>.5)n=normalize(rockNormal);
    float light=max(0.,dot(n,normalize(vec3(-.44,.86,.26))));
    float rim=pow(1.-min(abs(n.z),1.),3.);
    float value=.235+.63*light+.115*rim;
    if(nearby>.5){
      float granite=texture2D(basalt,rockUV.xy,-.4).r;
      value=.195+.72*light+.51*(granite-.46)+.25*rim;
    }
    value=clamp(value,.04,.995);
    float tone=printedTone(value,floor(gl_FragCoord.xy/gridSize));
    float film=mix(value,tone,.60+.35*nearby);
    float phase=t-.30*(uv.x-.5)-.085*(uv.y-.5);
    float day=smoothstep(.386,.614,phase)-smoothstep(1.32,1.68,phase);
    vec3 night=mix(vec3(.22,.34,.77),vec3(.85,.54,.26),step(1.,phase));
    vec3 pigment=mix(mix(night*.5,vec3(1.,.97,.86),value),vec3(film),day);
    float strength=(.36+.64*smoothstep(.67,1.98,depth))*(.86+.14*weight);
    float header=smoothstep(.025,.16,min(uv.y,1.-uv.y));
    float route=smoothstep(.32,.61,t)*(1.-smoothstep(1.39,1.62,t));
    bool portrait=viewport.x<.96*viewport.y;
    float safe=portrait?smoothstep(.29,.47,uv.y):1.-smoothstep(.52,.642,uv.x);
    if(nearby>.5){
     // Leave the engine cluster open when the ship comes to rest.
     vec2 hull=(uv-(portrait?vec2(.47,.65):vec2(.35,.55)))*viewport/min(viewport.x,viewport.y);
     strength*=smoothstep(.105,.26,length(hull))*smoothstep(.45,.95,approach);
    }
    float alpha=strength*header*route*safe;
    if(alpha<.007)discard;
    gl_FragColor=vec4(pigment,alpha);
   }`});
 const group=new T.Group();screen.add(group);
 // Sample a common radial density for the fine particles and rocky clumps.
 // All particles use the same orbital clock as the projected dust sheet.
 function radius(){
  let u;
  do{u=random()}while(random()>.062+.938*(ring[Math.floor(u*ring.length)]/255)**1.8);
  return 1.16+u*1.36;
 }
 function batch(base,orbit,size,order){
  const geometry=new T.InstancedBufferGeometry().copy(base);
  geometry.instanceCount=orbit.length/4;
  geometry.setAttribute('orbit',new T.InstancedBufferAttribute(new Float32Array(orbit),4));
  geometry.setAttribute('stone',new T.InstancedBufferAttribute(new Float32Array(size),4));
  const rocks=new T.Mesh(geometry,material);rocks.frustumCulled=false;rocks.renderOrder=order;
  group.add(rocks);
 }
 function debris(count,detail,lo,hi,spread){
  const orbit=[],size=[];
  let arc=0,a=0;
  for(let k=0;k<count;k++){
   if(detail>0||k%7===0){a=radius();arc=random()*Math.PI*2}
   const r=lo+(hi-lo)*random()**2;
   orbit.push(a+.041*(random()-.5),arc+.067*(random()-.5),(random()-.5)*spread,random()*6.28);
   size.push(r,r*(.51+.55*random()),r*(.52+.76*random()),random());
  }
  batch(detail<0?new T.OctahedronGeometry(1):new T.IcosahedronGeometry(1,detail),orbit,size,detail+3);
 }
 debris(23520,-1,.0019,.009,.085);
 debris(3300,0,.005,.021,.22);
 debris(405,1,.011,.041,.38);
 debris(76,3,.017,.059,.61);
 const lanes=[.26,-.25,.178,-.19,.267,-.36,.116,-.136];
 for(let id=0;id<3;id++){
  const orbit=[],size=[];
  for(let k=id;k<18;k+=3){
   const r=.038+.061*random();
   orbit.push(-1-id,k/18+.042,lanes[k%8],random()*6.28);
   size.push(r,r*(.83+.42*random()),r*(.92+.28*random()),random());
  }
  batch(scan(),orbit,size,8+id);
 }
 return (t,mx,my,portrait)=>{
  const u=t-1,side=Math.min(innerWidth,innerHeight);
  const distance=1+5.6*u*u;
  primary.set((portrait?.24:.17)+(.016*mx-2.52*u*u+.13*u)*side/innerWidth,
              (portrait?.93:.981)+(.016*my-1.23*u*u+.08*u)*side/innerHeight,
              (portrait?.71:.725)/distance,.225+.47*u+.009*my);
  group.visible=t>.32&&t<1.62;return group;
 };
}
