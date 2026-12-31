// Atlas projected into the camera's distant sky. The stars, planet and
// dust rotate at different rates, always behind the first visible surface.
uniform sampler2D moon;
float starField(vec2 p,float tile,float density){
 vec2 id=floor(p/tile),uv=fract(p/tile);
 float h=hash(id);
 vec2 q=(uv-.12-.76*vec2(hash(id+71.),hash(id-134.)))*tile;
 float r=length(q);
 float star=1.-smoothstep(.12,1.04+h*h*.65,r);
 if(h>.947)star+=.78*exp(-min(abs(q.x),abs(q.y))*2.3-r*.34);
 return step(1.-density,h)*star*(.26+h*.7);
}
float hair(float distance){return 1.-smoothstep(.09,.95,abs(distance));}
uniform float skyTime;
// DEPARTURE
// Distances are expressed in short viewport edges. Apparent radius and
// parallax share the same depth so each flyby can be scrubbed backwards.
mat2 planeTurn(float angle){float c=cos(angle),s=sin(angle);return mat2(c,s,-s,c);}
float disc(float r,float pxRadius){return 1.-smoothstep(-.68,.68,(r-1.)*pxRadius);}
float atlas(vec2 q,float size,float angle,float a,float ratio){
 vec2 orbit=(q*planeTurn(angle))/vec2(1.,ratio);
 float r=length(orbit),delta=(r-a)*size*ratio;
 float lines=.25*hair(delta)+.15*hair(delta-5.);
 if(abs(delta)<13.){
  float phase=atan(orbit.y,orbit.x);
  float marks=abs(fract(144.*phase/6.283185+.5)-.5);
  lines+=.45*(1.-smoothstep(.009,.065,marks))*step(5.,delta)*step(delta,8.+4.*step(.9,cos(phase*18.)));
 }
 return lines;
}
// A narrow plane of individually lit faceted fragments, passing faster
// than either the parent orbit or the two much more distant star layers.
float fragments(vec2 p,float size,float a,float tilt){
 vec2 ring=(p*planeTurn(tilt))/vec2(1.,.405);
 float d=length(ring)-a;
 if(abs(d)>.13)return 0.;
 float angle=atan(ring.y,ring.x)+3.141593;
 float dust=starField(p*size,7.,.66)*exp(-63.*abs(d));
 float cell=floor(angle*6.366198);
 float id=hash(vec2(cell,97.));
 float theta=(cell+.5)*.15707963-3.14159265;
 vec2 offset=ring-(a+.14*(hash(vec2(4.,cell))-.5))*vec2(cos(theta),sin(theta));
 vec2 uv=offset*vec2(1.,.405)/(.002+.013*id*id);
 uv.y+=.34*uv.x;
 float face=max(abs(.83*uv.x-.32*uv.y),max(abs(.58*uv.x+.73*uv.y),abs(uv.y-.24*uv.x)));
 return dust+(1.-smoothstep(.78,1.,face))*(.22+.25*step(.0,-uv.x+uv.y)+.37*smoothstep(.55,.84,face));
}
float satellite(vec2 p,float r,float size){
 vec2 uv=p/r;float d=length(uv);
 float light=dot(vec3(uv,sqrt(sat(1.-d*d))),vec3(-.76,.5,.14));
 return disc(d,r*size)*(.095+.56*smoothstep(-.04,.52,light))+.58*hair((d-1.)*r*size);
}
uniform sampler2D storm,ringProfile;
uniform vec4 primary;

// ESA/Hubble heic1914b, monochrome crop. Full attribution in the scene credits.
// UVs use longitude and latitude, including foreshortening at the limb.
float giant(vec2 p,float rp,float size,float a,float ink){
 vec2 m=p*planeTurn(a)/rp;
 float d=length(m),radius=rp*size;
 if(d>2.55)return ink;
 float cover=disc(d,radius);
 if(cover>0.){
  float z=sqrt(sat(1.-d*d));
  vec2 ll=vec2(atan(m.x,z),asin(clamp(m.y,-1.,1.)));
  float wind=skyTime*.21;
  ll.x+=.127*sin(wind*.44)+.32*(t-1.);
  vec2 eye=vec2(-.12,-.301),stretch=vec2(.129,.076);
  vec2 delta=(ll-eye)/stretch;
  float pressure=dot(delta,delta);
  float vortex=exp(-.61*pressure);
  ll.x+=(1.-vortex)*(.011*sin(wind+ll.y*28.)+.006*sin(47.*ll.y-.53*wind));
  ll+=(delta*planeTurn(.96*sin(wind)*vortex)-delta)*stretch;
  vec2 at=vec2(.5,.3546875)+(ll-eye)*vec2(.239,.3824);
  float cloud=texture2D(storm,at,-.55).r;
  float high=texture2D(storm,at+vec2(-.00047,.00072),-.55).r;
  float relief=(cloud-high)*.44;
  float light=smoothstep(-.27,.77,dot(vec3(m,z),vec3(.79,.58,.25)));
  float shade=.009+(.757-.72*cloud-relief)*(.72+.28*light)+.097*(1.-light);
  // A projected penumbra falls just below the particle plane.
  float shadow=length((m+vec2(.024,.095))/vec2(1.,.417595));
  if(m.y<0.)shade+=.094*(smoothstep(1.28,1.45,shadow)-smoothstep(1.86,2.12,shadow));
  shade=mix(shade,.075,.74*pow(1.-z,4.));
  ink=mix(ink,shade,cover);
 }
 ink+=.14*hair((d-1.)*radius);
 // Unresolved dust in the gaps between individual orbiting rocks. Vary
 // density in azimuth, not just with radius. No unbroken orbit strokes.
 vec2 plane=m/vec2(1.,.417595);
 float ring=length(plane);
 if(ring>1.16&&ring<2.52&&(m.y<0.||cover<1.)){
  vec2 detail=plane*planeTurn(-(.052*skyTime+2.35*(t-1.))/pow(ring,1.5));
  float profile=texture2D(ringProfile,vec2((ring-1.16)/1.36,.5)).r;
  float drift=noise(14.*detail)+noise(detail*58.)*.58;
  float dust=(.046+.22*drift)*profile*(.33+hash(floor(detail*radius*1.7)));
  dust*=smoothstep(1.16,1.22,ring)*(1.-smoothstep(2.34,2.52,ring));
  ink+=dust*(m.y<0.?1.:1.-cover);
 }
 return ink;
}
// Anchored arches: the magnetic loop lifts, then strands of luminous gas
// travel from the first footpoint over the apex and drain into the second.
vec2 prominence(vec2 q,float bearing,float span,float cycle,float offset){
 vec2 p=q*planeTurn(bearing);
 if(p.x<.81||abs(p.y)>.74)return vec2(0.);
 float age=fract(skyTime/cycle+offset);
 float rise=smoothstep(.03,.41,age)*(1.-smoothstep(.46,.94,age));
 float burst=smoothstep(.2,.38,age)*(1.-smoothstep(.38,.67,age));
 float arcHeight=.119+span*rise;
 float u=(p.y+.31*(p.x-.96)*rise)/(.19+.094*rise);
 float f=noise(p*13.-vec2(skyTime*.93,skyTime*.23));
 float x=p.x-.959+.047*(f-.5);
 vec2 pos=vec2(x/arcHeight,u);
 float d=length(pos),path=atan(pos.y,max(.001,pos.x));
 float wave=.5+.5*cos(path*5.8-skyTime*6.9+6.*offset+f*.86);
 float thread=abs(d-.96+.049*sin(path*5.+f+skyTime*2.));
 float arch=exp(-thread*21.)+.43*exp(-abs(d-.79)*27.);
 float light=(.17+.83*rise)*smoothstep(-.08,.06,x);
 float filament=light*(.43+wave*wave*1.68)*arch;
 float haze=light*exp(-thread*4.6)*(.51+.53*f);
 // An ejected veil separates from the arch and dissolves into the corona.
 float front=abs(x-.18-1.37*(age-.2)+.24*u*u+.17*(f-.5));
 haze+=burst*exp(-front*13.-abs(u)*1.48)*(.5+f);
 return vec2(filament,haze);
}
vec3 photosphere(vec2 q,float r){
 float z=sqrt(sat(1.-r*r));
 vec2 uv=q/(.68+.32*z);
 float time=skyTime;
 // Coherent rotation, differential wind and recirculating active regions.
 vec2 drift=vec2(-time*.125*(1.-.23*q.y*q.y),.18*sin(time*.71));
 vec2 flow=vec2(noise(uv*2.7+drift+vec2(0.,time*.21)),noise(uv*4.4-drift*.73));
 vec2 gas=uv*5.6+flow*1.25+drift*4.;
 float f=noise(gas)+.53*noise(gas*2.45-drift*3.4)+.27*noise(gas*5.6+flow);
 float cells=abs(noise(uv*44.+flow*3.3+drift*8.)-.52);
 float heat=sat(.046+.36*z+.64*(f-.59)+.68*cells);
 vec3 color=mix(vec3(.69,.068,.012),vec3(1.,.59,.069),smoothstep(.03,.63,heat));
 return mix(color,vec3(1.,.983,.78),smoothstep(.47,.99,heat));
}
// Reconstruct the visible hemisphere in the sky pass. The stellar centre
// is the origin, so the lit crescent follows the sun through conjunction.
vec3 transitMoon(vec3 skyColor,vec2 q,vec2 center,float radius,float sunPx){
 vec2 m=(q-center)/radius;
 float d=length(m),pxRadius=radius*sunPx;
 float coverage=disc(d,pxRadius);
 if(coverage<=0.)return skyColor;
 float z=sqrt(sat(1.-dot(m,m)));
 vec3 n=vec3(m,z),light=normalize(vec3(-center,-1.85));
 // Reuse the lunar plate. Compress its projected features near the limb
 // and sample the sunward slope to pick out crater walls in grazing light.
 mat2 spin=planeTurn(.45*t+radius*1.72);
 vec2 uv=vec2(.393,.587)+.30*(m*spin)/(.69+.31*z);
 // Explicit mip level keeps crater detail stable across the limb cutoff.
 float lod=log2(.21*float(textureSize(moon,0).x)/(pxRadius*(.65+.35*z)));
 float rock=textureLod(moon,uv,lod).r;
 float slope=rock-textureLod(moon,uv+.007*(light.xy*spin),lod).r;
 float grain=clamp(.32+3.1*rock+1.6*slope,.24,1.55);
 float incidence=dot(n,light);
 float sunlit=smoothstep(-.32,.71,incidence+.32*slope);
 float rim=pow(1.-z,3.);
 float facing=smoothstep(-.66,.50,dot(m,light.xy));
 float falloff=1./(1.+.05*dot(center,center));
 float bounce=sat(.37+.49*z+.47*m.y-.27*m.x);
 vec3 rockColor=vec3(.022,.021,.042)+vec3(.16,.18,.23)*grain*bounce;
 rockColor+=vec3(.14,.19,.30)*rim*(1.-facing);
 rockColor+=falloff*(vec3(.87,.34,.094)*sunlit*grain
             +vec3(1.,.57,.22)*facing*(.68*exp(-3.9*z)+.67*rim));
 return mix(skyColor,rockColor,coverage);
}
vec3 sky(vec3 base,float style){
 bool phone=viewport.x<.96*viewport.y;
 float size=min(viewport.x,viewport.y);
 vec2 aspect=viewport/size,p=v*aspect;
 float leg=smoothstep(.0,1.,t),approach=smoothstep(1.,2.,t),exitLeg=smoothstep(2.,2.67,t);
 vec2 travel=vec2(-.28*leg+.38*approach-.23*exitLeg,-.115*t+.093*sin(t*3.141593));
 vec2 horizon=(v-.5)*aspect;
 // Apply the screen-space offset before the sky rotates on the flight path.
 vec2 farStars=(horizon-pointer*.0025)*planeTurn(.08*t)+travel*.42;
 vec2 nearStars=(horizon-pointer*.010)*planeTurn(.21*t)+travel*1.48;
 float stars=.80*starField(nearStars*size,45.,.67)+.54*starField(farStars*size,21.,.33);
 stars*=.92+.08*sin(skyTime*1.28+floor(v.x*64.)*2.3+floor(v.y*64.));
 if(style>2.5)return departure(base,stars);
 vec2 sun=(phone?vec2(.25,.64):vec2(.449,.745))+leg*(phone?vec2(-.05,-.205):vec2(.095,-.434))+approach*(phone?vec2(.105,-.026):vec2(-.415,.458))+exitLeg*vec2(.16,-.26);
 float radius=mix(phone?.024:.018,phone?.139:.107,approach)*(1.-.60*exitLeg);
 vec2 local=(v-sun)*aspect-pointer*(.007+.008*approach);
 float d=length(local),r=d/radius;
 // Thin eccentric orbits share the moving sun as a focus.
 float tilt=.34+.03*sin(skyTime*.24)-.74*leg+.67*approach-.78*exitLeg;
 vec2 path=local-vec2(.1,-.06);
 float chart=atlas(path,size,tilt,.45+.18*approach,.55)+atlas(path,size,tilt,.81+.12*approach,.55);
 vec2 debris=(v-(phone?vec2(.5,.666):vec2(.66,.52)))*aspect+travel*1.89-pointer*.145;
 float rocks=fragments(debris,size,.71+.31*leg-.38*approach,tilt-.085+.42*t+.024*skyTime);
 float ink=stars*.74+chart*.84;
 vec3 warm=vec3(1.,.55,.24);
 float spike=exp(-abs(local.y)*size*1.19-d*8.)+.7*exp(-abs(local.x)*size*1.27-d*10.);
 float corona=0.,body=disc(r,radius*size);
 // Keep the same contacts through totality. Continue the near body's
 // trajectory beyond the solar limb, including across the corona and sky.
 float sunPx=radius*size,coverPx=sunPx+1.35;
 float offset=smoothstep(.04,.61,t)-1.+smoothstep(1.315,1.865,t);
 vec2 cover=vec2(.97134,.23770)*(2.*coverPx*offset);
 float passBy=max(0.,(t-1.63)/.37);
 cover+=(phone?vec2(.78,.24):vec2(.18,.53))*size*passBy*passBy;
 if(r<6.){
   vec2 ray=local/max(d,.0001);
   float age=skyTime*.112;
   float plume=noise(ray*14.+age+.49*r)+.56*noise(ray*39.-age+.88*r)+.31*noise(ray*108.+r);
   float height=max(0.,r-1.);
   corona=plume*(.65*exp(-height*5.)+.18*exp(-height*1.45))+.14*exp(-.54*height);
   if(style>1.5&&r>.97&&r<3.1){
    float wind=skyTime*1.08;
    float stream=noise(ray*22.+vec2(height*3.7-wind,wind*.13));
    float pulse=noise(ray*6.+vec2(height*2.26-wind*.86,-wind*.21));
    corona*=1.+(.84*(stream-.5)+1.37*(pulse-.5))*(1.-smoothstep(1.8,3.1,r));
    corona+=1.29*pow(pulse,3.)*exp(-height*1.72)*smoothstep(.14,.72,stream)*(1.-smoothstep(2.56,3.1,r));
   }
   corona*=1.-smoothstep(4.5,6.,r);
 }
 if(style>1.5){
   vec3 space=base+ink*vec3(.86,.58,.38)+vec3(1.,.39,.093)*(corona+spike*.31);
   vec2 q=local/radius;
   if(body>0.)space=mix(space,photosphere(q,r),body);
   if(r>.88&&r<2.08){
    vec2 arcs=prominence(q,-.34,.57,4.83,.19)+prominence(q,2.92,.47,6.14,.63)
             +prominence(q,-2.16,.33,3.79,.96);
    float edge=smoothstep(.88,1.05,r)*(1.-smoothstep(1.87,2.08,r));
    space+=edge*(vec3(1.,.58,.16)*arcs.x+vec3(1.,.218,.026)*arcs.y);
   }
   if(t<2.)space=transitMoon(space,q,cover/sunPx,coverPx/sunPx,sunPx);
   vec2 transit=pointer*.135+vec2(-.43+9.*(t-2.)+.57*sin(.21*skyTime),.30+.86*(t-2.)+.12*cos(.24*skyTime));
   space=transitMoon(space,q,transit,.335,sunPx);
   return space+warm*(.66*rocks);
 }
 ink=mix(ink,.86,body)+.62*corona+spike*.63;
 // Ink is light on cobalt and dark on paper. Mask the sun here so the
 // planets, ring particles and the hull retain their original depth order.
 float limb=length(local*size-cover)-coverPx;
 float shadow=1.-smoothstep(-.60,.60,limb);
 if(t>1.315&&limb<.68){
  // The same foreground limb on paper and in colour during the palette wipe.
  vec3 paper=vec3(1.-ink*(1.-body));
  vec3 eclipse=transitMoon(paper,local/radius,cover/sunPx,coverPx/sunPx,sunPx);
  ink=mix(ink*(1.-body*(1.-shadow)),1.-dot(eclipse,vec3(.21,.72,.07)),smoothstep(1.315,1.42,t));
 }else ink*=1.-body*(style<.5?shadow:1.-shadow);
 // The near moon sweeps past the starboard window, revealing a far moon.
 if(t<.89){
  float z=max(.21,1.-1.04*t);
  vec2 center=phone?vec2(.77,.756):vec2(.826,.70);
  vec2 m=((v-center)*aspect*z-vec2(.27*t+.67*t*t,.20*t)-pointer*.019)/(phone?.177:.178);
  float dist=length(m),rad=size*.178/z;
  if(dist<1.05){
   vec2 lunar=m*planeTurn(.057*sin(.17*skyTime));
   float albedo=texture2D(moon,.5+.5*lunar).r;
   float height=texture2D(moon,.5+.5*lunar+vec2(.003,.003)).r;
   albedo+=.68*(albedo-height);
   float lines=1.-smoothstep(.17,.46,abs(fract(dot(p*size,vec2(.116,.32)))-.5));
   float rim=hair((dist-1.)*rad);
   ink=mix(ink,(.08+.95*albedo)*(.57+.43*lines),disc(dist,rad))+.48*rim+.2*hair((dist-1.)*rad-4.);
  }
  ink+=satellite((v-center)*aspect-vec2(-.25+.61*t+.025*sin(.26*skyTime),.08+.34*t+.038*sin(.2*skyTime))-pointer*.009,.033+.017*t,size);
 }
 if(t>.18&&t<1.76){
  float presence=smoothstep(.18,.39,t)*(1.-smoothstep(1.57,1.76,t));
  ink=mix(ink,giant((v-primary.xy)*aspect,primary.z,size,primary.w,ink),presence);
 }
 float reserve=phone?smoothstep(.295,.54,v.y):mix(smoothstep(.23,.49,v.x),1.-smoothstep(.51,.78,v.x),leg-approach);
 ink=sat((ink+rocks*.64)*(.14+.86*reserve));
 ink*=1.-.86*smoothstep(.82,.934,v.y);
 if(style<.5)return mix(base,ivory,ink);
 return base-vec3(.74*ink);
}
