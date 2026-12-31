// Each input has different alpha semantics. Only the model contributes,
// never the socket, the radio pulse or the projected trail.
const vec3 selectionInk=vec3(.86,.95,1.);
#ifdef FLIGHT_TYPE
uniform vec3 worldLight;
#endif
float selectionMask(float a){
 #ifdef PROBE_RIPPLE
 return a;
 #elif defined(FLIGHT_TYPE)
 float id=floor(a*255.+.5);
 return id==7.?worldLight.x:id==4.?worldLight.y:id==5.?worldLight.z:0.;
 #else
 return step(.008,a);
 #endif
}
// Sample a short ring in CSS pixels to keep the line weight consistent.
float selectionEdge(sampler2D image,vec2 p,vec2 radius){
 float edge=0.;
 for(int i=0;i<12;i++){
  float a=float(i)*.523598776;
  edge=max(edge,selectionMask(texture2D(image,p+radius*vec2(cos(a),sin(a))).a));
 }
 return .92*edge;
}
