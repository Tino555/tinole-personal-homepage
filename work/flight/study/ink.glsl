varying vec2 v;
uniform sampler2D geom, zbuf;
uniform vec2 px, viewport;

uniform float t, gridSize;
uniform vec2 pointer;
#ifdef FLIGHT_TYPE
uniform bool writeCoverage;
uniform sampler2D lettering;
uniform vec4 letterBox;
uniform float letterAlpha;
#endif
const vec3 cobalt = vec3(23.,44.,170.)/255.;
const vec3 ivory = vec3(1.,.985,.926);
float sat(float val) {return clamp(val,0.,1.);}
float hash(vec2 p){
  vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float noise(vec2 p){
  vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float mask(vec4 g) {return step(.04,g.a);}
// SKY
// The second difference of inverse depth rejects planar slopes. Only the
// nearest surface participates, so concealed parts do not bleed through.
float invZ(vec2 p) {return 1.-texture2D(zbuf,p).x*(47999./48000.);}
float edgePair(vec4 c,vec4 a,vec4 b,float z,vec2 uv,vec2 d){
  float nz=abs(invZ(uv-d)+invZ(uv+d)-2.*z)/max(z,.0001);
  float bend=length(a.rgb+b.rgb-2.*c.rgb);
  float seam=max(abs(a.a-c.a),abs(b.a-c.a));
  return max(max(smoothstep(.0025,.012,nz),smoothstep(.086,.26,bend)),.85*smoothstep(.082,.33,seam));
}
vec2 contour(vec2 uv) {
  vec2 w=max(px,.94/viewport);
  vec2 dx=vec2(w.x,0.),dy=vec2(0.,w.y);
  vec4 c=texture2D(geom,uv);
  vec4 l=texture2D(geom,uv-dx),r=texture2D(geom,uv+dx),a=texture2D(geom,uv-dy),b=texture2D(geom,uv+dy);
  float sky=abs(4.*mask(c)-mask(l)-mask(r)-mask(a)-mask(b));
  float crease=0.;
  if(mask(c)>.5){
    float z=invZ(uv);
    crease=max(edgePair(c,l,r,z,uv,dx),edgePair(c,a,b,z,uv,dy));
  }
  return vec2(sat(sky),crease);
}
vec3 outline(){
  vec2 edge=contour(v);
  return mix(mask(texture2D(geom,v))>0.?cobalt:sky(cobalt,0.),ivory,max(edge.x,.91*edge.y));
}
// SCREEN_DOTS
// Light the shuttle like a polished object in a studio. A wide softbox, two
// narrow strips and the backlight carve out alternating light and dark fields.
float exposure(vec2 uv,vec4 g){
  vec3 n=normalize(2.*g.rgb-1.);
  // The portrait layout places the body higher in the frame. Keep the
  // reflection centred on the shuttle instead of the physical screen.
  bool compact=viewport.x<.96*viewport.y;
  vec2 anchor=compact?vec2(.52,.65):vec2(.70,.52);
  vec3 eye=normalize(vec3((uv-anchor)*vec2(1.,.72),-1.));
  vec3 r=reflect(eye,n);
  float strip=r.x*.74-r.y*.67+pointer.x*.13;
  float key=1.-smoothstep(.03,.25,abs(strip+.53));
  float slit=1.-smoothstep(.02,.07,abs(strip-.67));
  float frost=smoothstep(.27,.72,r.y+.33*r.x-pointer.y*.18);
  float rim=pow(1.-abs(dot(n,eye)),3.);
  float diffuse=sat(dot(n,normalize(vec3(.52,.64,.72))));
  float paint=sat((g.a-.105)/.795);
  float reflection=key*.65+slit*.67+.33*frost;
  float surface=(.235+.57*diffuse)*(.48+.52*paint)+reflection*(.45+.30*paint);
  // Raking light on the dark thermal tiles, with a narrow white reflection
  // along the convex leading edges. Preserve the existing ordered dots.
  float underside=smoothstep(.49,.88,t)*(1.-smoothstep(1.1,1.5,t));
  float fill=sat(dot(n,normalize(vec3(-.73,-.56,.31))));
  float edgeLight=1.-smoothstep(.035,.20,abs(dot(r,vec3(.6,.8,0.))+.34));
  surface+=underside*(.32*fill+.25*edgeLight)*(1.-.55*paint);
  surface=mix(surface,min(compact?.85:.94,surface),underside);
  float crease=contour(uv).y;
  return sat(surface*(1.-.38*crease)+rim*.38+step(.94,g.a));
}
vec3 dither(){
  float pitch=gridSize;
  vec2 cell=floor(gl_FragCoord.xy/pitch);
  // Only quantize the threshold. Sample edges, paint and lighting at
  // framebuffer resolution, even when a dot spans several pixels.
  vec2 uv=v;
  vec4 g=texture2D(geom,uv);
  if(g.a<.008){
    float paper=clamp(sky(vec3(1.),1.).r,0.,1.);
    float film=printedTone(.22+.78*paper,cell);
    return vec3(mix(paper,film,.47*smoothstep(.056,.194,1.-v.y)));
  }
  float value=g.a<.04?dot(g.rgb,vec3(.21,.72,.07)):exposure(uv,g);
  return vec3(printedTone(value,cell));
}
// Warm display lights in the open bay. Reserved alpha IDs store the
// display colour of a physical maquette, still tested against ship depth.
vec3 gallery(){
 vec4 g=texture2D(geom,v);
 vec3 night=vec3(.025,.027,.052);
 if(g.a<.008)return sky(night,2.);
 // Integer IDs in the shared nearest-filtered geometry buffer: 4 is the
 // ring, 5 the mill, 7 the lake, 9 a socket. Keep every other surface clean.
 if(g.a<.04)return g.rgb;
 vec3 n=g.rgb*2.-1.;
 float lit=sat(dot(n,normalize(vec3(-.55,.46,.64))));
 float rim=pow(1.-abs(n.z),3.);
 float edge=contour(v).y;
 vec3 amber=vec3(1.,.56,.18);
 float shine=pow(sat(dot(n,normalize(vec3(-.2,.26,.93)))),29.);
 vec3 metal=mix(vec3(.10,.10,.13),vec3(.37,.30,.24),g.a);
 vec3 col=night+metal*(.76*lit+.21)+amber*(.33*shine+.28*edge+.17*rim);
 if(g.a>.94)col=mix(vec3(1.,.47,.12),vec3(1.,.94,.75),step(.98,g.a));
 vec2 delta=(v-vec2(.685,.5))*viewport/min(viewport.x,viewport.y);
 float safe=viewport.x<viewport.y*.96?smoothstep(.30,.55,v.y):smoothstep(.33,.54,v.x);
 col*=mix(.23,1.,safe)*(.60+.40*exp(-2.*length(delta)));
 return col;
}
// Compensate for individual facet orientation with broken strokes at three
// scales. A deterministic field keeps the tooth of the paper still on screen.
float hatch(vec2 p,vec2 dir,float pitch,float width){
  vec2 pen=vec2(dot(p,dir),dot(p,vec2(-dir.y,dir.x)));
  float wobble=noise(pen*vec2(.016,.095))-.5;
  float path=pen.y/pitch+ .56*wobble;
  float row=floor(path);
  float pressure=noise(vec2(.027*pen.x,row));
  float center=.345+.27*hash(vec2(row,3.));
  float delta=abs(fract(path)-center);
  return (1.-smoothstep(width*.65,width+.16,delta))*(.22+.92*pressure);
}
// The pencil study uses a Sobel filter on all three components of the
// perturbed normal plus material value, separate from the contour renderer.
float sketchEdge(vec2 p,vec2 stepUV){
  vec2 x=vec2(stepUV.x,0.),y=vec2(0.,stepUV.y);
  vec4 a=texture2D(geom,p-x-y),b=texture2D(geom,p-y),c=texture2D(geom,p+x-y);
  vec4 d=texture2D(geom,p-x),f=texture2D(geom,p+x);
  vec4 g=texture2D(geom,p-x+y),h=texture2D(geom,p+y),i=texture2D(geom,p+x+y);
  vec4 dx=c+2.*f+i-a-2.*d-g,dy=g+2.*h+i-a-2.*b-c;
  vec4 grad=dx*dx+dy*dy;
  return sqrt(dot(grad,vec4(.26,.26,.26,.42)));
}
float occlusion(vec2 uv,vec2 offset,float z){
  float dz=invZ(uv+offset/viewport)/z-1.;
  return smoothstep(.004,.03,dz)*(1.-smoothstep(.06,.21,dz));
}
vec3 graphite(){
  vec2 paper=v*viewport,unit=1./viewport;
  float tooth=hash(gl_FragCoord.xy)-.5;
  float pulp=noise(paper*.41)-.5;
  float cloud=noise(paper*.043)-.5;
  float fibre=noise(paper*vec2(.095,1.55))-.5;
  vec2 waviness=vec2(noise(paper*.062),noise(paper*.069+4.2))-.5;
  float contrast=.68+.46*noise(paper*.11)+.32*tooth;
  float patina=tooth*.077+pulp*.054+cloud*.024+fibre*.044+.042*(noise(paper*.0085)-.5);
  vec3 stock=vec3(.878,.798,.68)+patina;
  vec2 loose=v+(waviness*3.6+vec2(tooth,-pulp)*1.3)*unit;
  vec2 uv=v+(waviness*1.8+.55*vec2(pulp,tooth))*unit;
  float wide=sketchEdge(loose,1.25*unit);
  vec4 g=texture2D(geom,uv);
  if(g.a>.008&&g.a<.04)return stock*(.4+.6*dot(g.rgb,vec3(.21,.72,.07)));
  if(g.a<.04&&wide<.01){
    // Flecks of graphite and the faint trace of a second, lighter gesture.
    vec2 ghost=loose+unit*vec2(3.+cloud*3.,-2.);
    return sky(stock,3.)*(1.-.25*mask(texture2D(geom,ghost))*(.5+tooth));
  }
  float thin=sketchEdge(uv,max(px,.61*unit));
  vec3 n=2.*g.rgb-1.;
  float depth=invZ(uv);
  float ao=.25*(occlusion(uv,vec2(5.,8.),depth)+occlusion(uv,vec2(9.,-6.),depth)
          +occlusion(uv,vec2(-6.,-3.),depth)+occlusion(uv,vec2(-7.,8.),depth));
  float light=dot(n,normalize(vec3(-.61,.88,.32)));
  float white=sat(.48+.62*light)*(.51+.49*g.a);
  float intensity=sat(white-.45*ao+.058*cloud);
  float dark=1.-intensity;
  vec2 p=paper+.52*vec2(tooth,pulp)+waviness*.75;
  float h1=hatch(p,vec2(.57,.822),4.2,.105);
  float h2=hatch(p,vec2(-.862,.506),3.75,.091);
  float h3=hatch(p,vec2(.74,-.673),2.16,.122);
  float crossHatch=.44*h1*smoothstep(.11,.54,dark)+.44*h2*smoothstep(.38,.76,dark)+.32*h3*smoothstep(.55,.99,dark);
  float pencil=dark*(.35+.21*dark)+crossHatch;
  float polish=smoothstep(.52,.96,intensity)*(.45+.65*h3+.16*tooth);
  vec3 chalk=mix(stock,vec3(1.,.986,.913)+.066*tooth,sat(polish)*mask(g));
  float graphite=sat(pencil*mask(g)*(.94+.31*tooth+.25*pulp));
  float contourInk=.29*smoothstep(.084,.93,wide)+.74*smoothstep(.116,.67,thin);
  graphite=sat(graphite+(1.-graphite)*contrast*contourInk);
  vec3 lead=vec3(.103,.096,.113)+.06*tooth;
  return mix(chalk,lead,graphite);
}
void main() {
  float phase=t-.3*(v.x-.5)-.085*(v.y-.5);
  vec3 col=vec3(0.);
  if(phase<.614)col=outline();
  if(phase>=.386&&phase<1.68){
    vec3 dots=dither();
    col=phase<.614?mix(col,dots,smoothstep(.386,.614,phase)):dots;
  }
  if(phase>=1.32&&phase<2.62){
    vec3 bay=gallery();
    col=phase<1.68?mix(col,bay,smoothstep(1.32,1.68,phase)):bay;
  }
  if(phase>=2.38){
    vec3 pencil=graphite();
    col=phase<2.62?mix(col,pencil,smoothstep(2.38,2.62,phase)):pencil;
  }
  // Reserve a quiet band behind the controls on compact open-bay views.
  float margin=clamp(68./viewport.y,.095,.172);
  float veil=smoothstep(1.-margin,1.,v.y)+1.-smoothstep(0.,margin,v.y);
  col*=1.-.78*veil*(1.-smoothstep(.24,.46,abs(t-2.)));
  #ifdef FLIGHT_TYPE
  // Empty samples alone can see the type plane. This includes the gaps
  // between wings and doors, and preserves the sockets' small material IDs.
  if(letterAlpha>0.){
    vec2 uv=(v*viewport-letterBox.xy)/letterBox.zw;
    if(min(uv.x,uv.y)>0.&&max(uv.x,uv.y)<1.&&texture2D(geom,v).a<.008){
      vec4 glyph=texture2D(lettering,uv);
      float lightPage=step(.50,phase)-step(1.50,phase)+step(2.50,phase);
      vec3 ink=mix(ivory,mix(vec3(.075,.075,.086),vec3(.184,.141,.122),step(2.5,phase)),lightPage);
      vec3 dotColor=vec3(%ACCENT_RGB%)/255.;
      col=mix(col,mix(dotColor,ink,glyph.g),glyph.a*letterAlpha);
    }
  }
  float selection=0.;
  if(any(greaterThan(worldLight,vec3(0.)))&&selectionMask(texture2D(geom,v).a)==0.){
    vec2 radius=clamp(min(viewport.x,viewport.y)*.0024,1.4,2.2)/viewport;
    selection=selectionEdge(geom,v,radius);
    col=mix(col,selectionInk,selection);
  }
  // Treat the outside of the rim as part of the moving surface.
  gl_FragColor=vec4(col,writeCoverage?max(selection,step(.008,texture2D(geom,v).a)):1.);
  #else
  gl_FragColor=vec4(col,1.);
  #endif
}
