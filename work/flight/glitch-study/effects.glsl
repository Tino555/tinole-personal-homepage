varying vec2 v;
#ifdef STUDY_WAVE
varying float lift;
uniform float wave;
#endif
uniform sampler2D geom,other;
uniform vec2 viewport,center;
uniform float power,phase,room;
uniform float emphasis;
// Follow the dominant slice before it is combined with the echoes.
vec2 outlineUV;
bool alternate=false;
uniform bool wakeVisible;
uniform vec2 tear;
uniform int mode;
float hash(vec2 p){
 vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
 q+=dot(q,q.yzx+33.33);
 return fract((q.x+q.y)*q.z);
}
uniform float clock;
// RGB is already display-referred. A nonzero material ID denotes coverage.
vec4 readInk(sampler2D tex,vec2 p){
 vec4 c=texture2D(tex,p);
 #ifdef SIGNAL_RGBA
 // On the entry chart the probe and signature use premultiplied coverage
 // rather than the cargo pass's material IDs. Preserve their fine edges.
 c.rgb/=max(.001,c.a);
 #else
 c.a=step(.008,c.a);
 #endif
 return c;
}
vec4 ink(vec2 p){return readInk(geom,p);}
vec4 splitInk(vec2 p,vec2 d){
 vec4 a=ink(p-d),b=ink(p),c=ink(p+d);
 return vec4(a.r,b.g,c.b,max(a.a,max(b.a,c.a)));
}
float windowAt(float pos,float halfWidth,float feather){return 1.-smoothstep(halfWidth,halfWidth+feather,abs(pos));}
vec2 unit;
#ifdef ENTRY_SIGNAL
uniform vec3 markWave;
// The loading page can reproject a flat signature directly from its texture.
// No Three.js, 3D model or second render pass is required for these echoes.
uniform float exposure[5];
vec4 signatureTrail(vec2 p){
 vec4 layers=vec4(0.);
 for(int i=4;i>=0;i--){
  float t=exposure[i];
  if(t<=0.)continue;
  vec2 uv=(p-.5-vec2(.215,.295)*t)/(1.-.25*t)+.5;
  vec4 c=texture2D(geom,uv);
  float k=float(i)*.25;
  vec3 tint=mix(vec3(.07,.96,1.),vec3(.63,.21,1.),k);
  float light=dot(c.rgb,vec3(.3,.58,.12));
  float alpha=c.a*(.92-.44*k);
  layers=mix(layers,vec4(tint*(.6+.65*light),1.),alpha);
 }
 return layers;
}
#endif
// Slice the warped projection of the exhibit and its echoes together.
vec4 sheets(vec2 p,vec2 xy,float a){
 float h=xy.y-xy.x*.25,tick=floor(14.*clock);
 float gate=hash(vec2(floor(h/19.),tick));
 float row=hash(vec2(floor(h/4.5),tick));
 vec2 axis=vec2(1.,.25)*unit;
 vec2 jump=axis*a*mix(.5,1.,room)*((row-.5)*14.+step(.85,gate)*sign(row-.55)*28.);
 outlineUV=p+jump;
 vec4 front=ink(outlineUV);
 vec4 wake=vec4(0.);
 if(wakeVisible&&front.a<.5){
  // Resample a few misregistered strips and drop fragments of adjacent rows.
  // The plate and fixed source retain their own uninterrupted timing.
  float band=hash(vec2(floor(h/16.),tear.x));
  float block=hash(vec2(floor(h/7.)+tear.x*37.,floor(xy.x/48.)));
  float fault=min(1.,tear.y);
  float shear=step(.69,band)*sign(band-.84)*(23.+block*29.);
  vec2 shift=axis*shear*tear.y*mix(.62,1.,room);
  #ifdef ENTRY_SIGNAL
  wake=signatureTrail(p+jump*.25+shift);
  #else
  wake=texture2D(other,p+jump*.25+shift);
  #endif
  wake*=1.-fault*(.86*step(.83,block)+.12*step(.69,band));
 }
 float mask=front.a+(1.-front.a)*wake.a;
 vec3 rgb=mix(wake.rgb/max(.001,wake.a),front.rgb,front.a);
 float line=windowAt(h-265.+mod(clock*285.,560.),3.,1.5);
 rgb+=min(a,1.)*(line*vec3(.8,.92,1.)+vec3(.52,.7,1.)*step(.92,row)*.42)*mask;
 return vec4(rgb,mask);
}
// A fast, thin rolling tear with scanline dropout, folded rows and jitter.
vec4 tracking(vec2 p,vec2 xy,float a){
 float tick=floor(19.*clock),row=floor(xy.y/2.1);
 float sync=mod(xy.y+clock*234.+145.,535.)-267.5;
 float roll=windowAt(sync,5.,73.);
 float grit=hash(vec2(row,tick));
 float band=hash(vec2(floor(xy.y/13.),floor(clock*11.)));
 float bend=sin(xy.y*.053+clock*11.)*(12.+roll*37.)+sin(xy.y*.013-clock*10.)*17.;
 p.x+=unit.x*a*(bend+(grit-.5)*(9.+roll*70.)+step(.875,band)*sin(row*.8)*38.);
 outlineUV=p;
 vec4 c=splitInk(p,unit*vec2((3.+roll*10.)*a,0.));
 float cut=step(.88,grit)*.52+step(.967,band)*.63;
 c.rgb=mix(c.rgb,c.rgb*vec3(.52,1.,1.36)+vec3(.005,.105,.185)*c.a,.55*min(a,1.));
 c.rgb*=1.-min(a,1.)*(.26*(.5+.5*sin(xy.y*2.7))+cut);
 c.rgb+=vec3(.2,.71,.96)*c.a*roll*grit*grit*a;
 return c;
}
// Coarse, irregular channel registration. The broken blocks lock for a few
// frames so that the eye sees the exposed colours instead of white noise.
vec4 registerShift(vec2 p,vec2 xy,float a){
 float t=floor(5.*clock);
 float band=hash(vec2(floor(xy.y/17.),t));
 vec2 block=floor(xy/vec2(54.,11.));
 float d=hash(block+t);
 float displacement=step(.54,band)*(band-.72)*212.+step(.79,d)*(d-.89)*302.;
 p.x+=unit.x*a*displacement;
 vec2 drift=vec2(18.+12.*step(.86,d),1.7*sin(t+xy.y*.012))*unit*a;
 outlineUV=p;
 vec4 c=splitInk(p,drift);
 if(d>.903){
  vec4 strip=ink(p+vec2(a*42.*unit.x,0.));
  c.rgb=mix(c.rgb,strip.gbr,a*.46);c.a=max(c.a,strip.a*min(1.,a));
 }
 c.rgb*=1.+.12*min(a,1.);return c;
}
// Short, abrupt cuts between two real exhibits, with a few broad slices of
// the outgoing frame left hanging before the new object becomes whole.
vec4 splice(vec2 p,vec2 xy,float a){
 float tick=floor(phase*13.),row=floor((xy.y+26.)/37.);
 float id=hash(vec2(row,tick)),thin=hash(vec2(floor(xy.y/4.),tick));
 float shift=sign(id-.5)*(15.+id*64.)*step(.43,id)+step(.93,thin)*60.;
 vec2 offset=vec2(shift,(thin-.4)*6.)*unit*a;
 float depart=step(phase+id*.57,.56)*step(.001,power);
 vec4 next=ink(p+offset),prior=readInk(other,p-offset*.61);
 vec4 result=mix(next,prior,depart);
 float ghost=step(.82,thin)*min(a,1.);
 alternate=depart>.5||ghost>.5;
 outlineUV=alternate?p-offset*.61:p+offset;
 result=mix(result,vec4(prior.bgr,prior.a),ghost);
 float y=dot(result.rgb,vec3(.25,.65,.1));
 vec3 duotone=mix(vec3(.12,.09,.135),vec3(1.,.87,.74),y)*result.a;
 if(id>.90)duotone=(vec3(1.,.54,.33)-duotone*.67)*result.a;
 result.rgb=mix(result.rgb,duotone,min(1.,a*1.27));
 return result;
}
float rimAt(sampler2D image){
 if(texture2D(image,outlineUV).a>=.008)return 0.;
 vec2 radius=clamp(min(viewport.x,viewport.y)*.0024,1.4,2.2)/viewport;
 return selectionEdge(image,outlineUV,radius);
}
void main(){
 vec2 p=v;
 #ifdef ENTRY_SIGNAL
 // Distort the complete image, including echoes, from the contact point.
 if(markWave.z<1.6)p+=rippleOffset((v-markWave.xy)*viewport,92.,markWave.z,1.)/viewport;
 #endif
 outlineUV=p;
 #ifdef SIGNAL_RGBA
 unit=1./viewport;
 #else
 unit=min(viewport.x,viewport.y)/760./viewport;
 #endif
 vec2 xy=(p-center)/unit;
 float packet=windowAt(phase-.51,.22,.29);
 vec4 c=ink(p);
 if(power>.001){
  if(mode==1)c=sheets(p,xy,power*(.17+.83*packet));
  if(mode==2)c=tracking(p,xy,power*(.28+.72*packet));
  if(mode==3)c=registerShift(p,xy,power*(.40+.60*packet));
  if(mode==4&&phase<1.08)c=splice(p,xy,power*windowAt(phase-.43,.18,.47));
 }
 #ifdef STUDY_WAVE
 if(wave>.001){
  vec2 delta=unit*lift*wave*vec2(16.,12.);
  vec4 red=ink(v+delta),blue=ink(v-delta*.57);
  if(mode==1&&wakeVisible){
   float a=power*(.17+.83*packet);
   red=sheets(v+delta,xy+delta/unit,a);
   blue=sheets(v-delta*.57,xy-delta*.57/unit,a);
  }
  float edge=max(red.a,blue.a);
  c.rb=mix(c.rb,vec2(red.r,blue.b),.7*wave);
  c.a=max(c.a,wave*edge);
 }
 #endif
 if(emphasis>0.){
  float rim=emphasis*(alternate?rimAt(other):rimAt(geom));
  c=mix(c,vec4(selectionInk,1.),rim);
 }
 gl_FragColor=c;
}
