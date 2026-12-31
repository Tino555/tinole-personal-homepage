// Share the same radial impulse across the signature, probe and ship.
vec2 rippleOffset(vec2 w,float size,float age,float impact){
 float r=length(w);
 float travel=r/size-age*3.6;
 float pulse=impact*exp(-1.32*travel*travel-age*1.85)*sin(travel*10.)*smoothstep(0.,9.,r);
 return normalize(w+.001)*pulse*size*.18;
}
#ifndef ENTRY_SIGNAL
varying vec2 v;
uniform sampler2D frame,geom;
uniform vec2 viewport,waveAt;
uniform float impact,age;
void main(){
 #ifdef PROBE_RIPPLE
 float size=clamp(min(viewport.x,viewport.y)*.19,20.,56.);
 #else
 float size=clamp(min(viewport.x,viewport.y)*.081,38.,84.);
 #endif
 // Carry a short wave out across the hit surface. Let the silhouette
 // bend too, without disturbing the star field behind the ship.
 vec2 shift=rippleOffset((v-waveAt)*viewport,size,age,impact)/viewport;
 #ifdef PROBE_RIPPLE
 vec2 uv=v+shift;
 vec4 body=texture2D(frame,uv);
 if(hot>0. && body.a<1.){
  // Dilate coverage in screen pixels. The rim sits behind the hardware,
  // preserving both the dish engraving and the thin aerials.
  vec2 radius=clamp(viewport.x*.004,1.05,1.65)/viewport;
  float edge=selectionEdge(frame,uv,radius);
  body+=vec4(selectionInk,1.)*(hot*edge*(1.-body.a));
 }
 vec4 light=radioLight(uv);
 gl_FragColor=body*(1.-light.a)+vec4(light.rgb,1.)*light.a;
 #else
 float surface=step(.008,max(texture2D(geom,v).a,texture2D(geom,v+shift).a));
 vec2 uv=v+shift*surface;
 // The offscreen alpha can carry coverage. The finished sky stays opaque.
 gl_FragColor=vec4(texture2D(frame,uv).rgb,1.);
 #endif
}
#endif
