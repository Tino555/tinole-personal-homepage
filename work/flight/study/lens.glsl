varying vec2 v;
uniform sampler2D frame,geom;
uniform vec2 viewport,waveAt;
uniform float impact,age;
void main(){
 float size=clamp(min(viewport.x,viewport.y)*.081,38.,84.);
 vec2 w=(v-waveAt)*viewport;
 float r=length(w);
 // Carry a short wave out across the hit surface. Let the silhouette
 // bend too, without disturbing the star field behind the ship.
 float travel=r/size-age*3.6;
 float pulse=impact*exp(-1.32*travel*travel-age*1.85)*sin(travel*10.)*smoothstep(0.,9.,r);
 vec2 shift=normalize(w+.001)*pulse*size*.18/viewport;
 float surface=step(.008,max(texture2D(geom,v).a,texture2D(geom,v+shift).a));
 vec2 uv=v+shift*surface;
 // The offscreen alpha can carry coverage. The finished sky stays opaque.
 gl_FragColor=vec4(texture2D(frame,uv).rgb,1.);
}
