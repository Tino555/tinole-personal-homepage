// The final page is a graphite star atlas. The drawing is anchored to the
// scene's orbital centre, while both contrails follow projected engine mounts.
uniform sampler2D spiral;
uniform vec2 exhaust[2],jetAxis[2];
vec3 departure(vec3 paper,float stars){
 float portrait=1.-step(.96,viewport.x/viewport.y);
 float size=min(viewport.x,viewport.y);
 float recede=smoothstep(2.48,3.,t);
 vec2 center=mix(vec2(.335,.457),vec2(.489,.603),portrait);
 vec2 q=(v-center)*viewport/size-pointer*.012;
 float tilt=.27-.38*(1.-recede);
 mat2 roll=mat2(cos(tilt),sin(tilt),-sin(tilt),cos(tilt));
 vec2 squash=vec2(1.,mix(.586,.82,1.-recede));
 vec2 plane=(q*roll)/squash;
 float radius=mix(.554,.581,portrait)*mix(3.17,1.,recede);
 vec2 pos=plane/radius;
 float r=length(pos);
 // Differential drift keeps the arms intact while inner knots orbit faster.
 float rotation=.77*(1.-recede)+.035*skyTime+.14*sin(.21*skyTime)*exp(-r*3.);
 mat2 spin=mat2(cos(rotation),sin(rotation),-sin(rotation),cos(rotation));
 pos*=spin;
 vec2 at=.5+.5*pos;
 vec3 plate=texture2D(spiral,at).rgb;
 float grain=hash(gl_FragCoord.xy)-.5;
 float safe=portrait>.5?smoothstep(.314,.464,v.y):1.-smoothstep(.432,.574,v.x);
 safe*=smoothstep(.047,.203,min(v.y,1.-v.y));
 float shadow=plate.r;
 float ink=sat(shadow*1.12+.12*grain)*safe*(1.-smoothstep(.95,1.07,r));
 float angle=atan(q.y,q.x);
 float orbit=length((q*roll)/vec2(1.,.58))/radius;
 float tick=abs(fract(144.*angle/6.283185+.5)-.5);
 float marks=.32*hair((orbit-.994)*radius*size)+.19*hair((orbit-1.021)*radius*size);
 float rim=(length(q)-.79*radius)*size;
 marks+=.27*hair(rim)+.144*hair(rim+4.);
 marks+=.54*(1.-smoothstep(.016,.062,tick))*step(0.,rim)*step(rim,4.+6.*step(.85,cos(18.*angle)));
 vec3 stock=paper-vec3(.46,.44,.41)*safe*(marks+.46*stars);
 if(r<1.08){
  // Pigment, young blue stars and pink nebulae are independent atlas channels.
  vec3 mist=texture2D(spiral,at,2.32).rgb;
  float blue=plate.g,rose=plate.b;
  vec3 night=vec3(.033,.033,.104)+vec3(.081,.07,.129)*mist.r+.05*grain;
  night+=vec3(.068,.31,.49)*mist.g+vec3(.21,.85,1.21)*blue;
  night+=vec3(1.11,.052,.29)*rose+vec3(.73,.012,.095)*mist.b;
  float young=smoothstep(.49,.95,blue+.42*rose);
  night+=vec3(.47,.46,.41)*young;
  stock=mix(stock,night,ink);
  float fade=safe*(1.-smoothstep(.87,1.07,r));
  vec2 pin=plane*size;
  vec2 cluster=pos*radius*size;
  vec2 foreground=cluster-((pointer*roll)/squash)*spin*(size*.044);
  float blink=.69+.31*sin(.98*skyTime+hash(floor(foreground/23.))*6.283);
  float starsNear=starField(foreground,23.,.64)*blink;
  float distant=starField(cluster,7.,.41);
  vec3 light=vec3(1.,.94,.77)*starsNear+vec3(.77,.906,1.)*distant*(.42+blue);
  stock+=light*fade*(.24+shadow);
  float core=r*(1.+.045*sin(1.43*skyTime));
  float gold=exp(-core*5.4);
  stock+=vec3(1.,.497,.17)*gold*1.24*fade;
  stock=mix(stock,vec3(1.,.943,.704),fade*sat(exp(-core*core*67.)*1.08));
  stock+=fade*vec3(1.,.868,.55)*(.94*exp(-23.*core)+.87*exp(-abs(pin.y)*.87-core*6.));
 }
 float wake=0.,tracer=0.;
 for(int k=0;k<2;k++){
   vec2 diff=(v-exhaust[k])*viewport/size;
   vec2 along=jetAxis[k];
   float x=dot(diff,along);
   float side=dot(diff,vec2(-along.y,along.x));
   float y=(side+.53*x*x)*size;
   float extent=smoothstep(2.68,2.99,t)*mix(.81,.90,portrait);
   float tail=step(0.,x)*(1.-smoothstep(.08*extent+.001,extent+.01,x));
   wake+=tail*(.86*hair(y/(1.35+5.*x))+.18*exp(-abs(y)*.12));
   tracer+=tail*hair((y-3.-x*12.));
 }
 stock=mix(stock,vec3(.91,.34,.105),sat(wake)*smoothstep(2.68,2.82,t));
 stock-=vec3(.32,.29,.24)*tracer*smoothstep(2.68,2.82,t);
 return stock;
}
