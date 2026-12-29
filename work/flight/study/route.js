import * as T from 'three';
export const ramp=(a,b,x)=>T.MathUtils.smoothstep(x,a,b);
const rad=T.MathUtils.degToRad;
// Orbiter coordinates: +X nose, +Y wing, +Z open deck. Camera bearing
// determines the visible faces; roll independently sets the screen heading.
const origin=new T.Vector3(),forward=new T.Vector3(),up=new T.Vector3(),
      right=new T.Vector3(),cross=new T.Vector3(),basis=new T.Matrix4();
function curve(t,keys){
 const j=Math.min(2,Math.floor(t)),f=t-j,a=keys[j],b=keys[j+1];
 const left=j===0?b-a:(b-keys[j-1])/2;
 const right=j===2?b-a:(keys[j+2]-a)/2;
 return a+(b-a)*f*f*(3-2*f)+f*(1-f)*((1-f)*left-f*right);
}
// Only closed or fully open at chapter rests. Complete the opening before
// descending into the macro shot, and clear the deck before closing it.
export function flight(t){
 const inside=ramp(1.38,2,t)*(1-ramp(2,2.47,t));
 const doors=ramp(1.08,1.52,t)*(1-ramp(2.40,2.68,t));
 return {t,port:doors,starboard:doors,inside,light:inside};
}
const mix=T.MathUtils.lerp;
export function compose(camera,{t,inside},w,h,mx,my){
 const portrait=w/h<.96;
 const depart=ramp(2.42,3,t),home=1-ramp(0,1,t);
 const focus=camera.userData.focusX??26;
 const slide=camera.userData.lift??0;
 // Ease out of the gallery with its original tangent (0.44). The broad
 // roll blends into the much gentler bank of the outbound arc.
 const u=Math.min(1,Math.max(0,(t-2)/.66));
 const orbit=t<1?t:t<2?t+.56*(t-1)**2*(2-t):2+u*u*(3-2*u)+.66*.44*u*(1-u)**2;
 const dx=portrait?.236:.16,dy=portrait?.101:.205;
 // Follow a quadratic arc in screen pixels. The nose is tangent to it,
 // independent of aspect ratio. Tilt the wings as the ship banks away.
 const escape=ramp(2.60,3,t),bend=Math.min(.235,.7*dy*h/(dx*w),.7*dx*w/(dy*h));
 const bow=bend*escape*(1-escape);
 const heading=540-T.MathUtils.radToDeg(Math.atan2(dy*h,dx*w)+Math.atan(bend));
 const steer=T.MathUtils.radToDeg(Math.atan(bend)-Math.atan(bend*(1-2*escape)));
 // Pitch the nose down to the right at the opening, blending into the
 // existing roof pass with unchanged bearing and speed at the aft shot.
 const bank=curve(orbit,portrait?[29,147,338,heading]:[30,151,298,heading])+steer-56*home;
 const aft=ramp(.54,1,t)*(1-ramp(1,1.66,t));
 // Cross the dorsal side (+Z), then slip just below the engines. Both
 // sides of the aft viewpoint meet at a stationary camera bearing.
 const pitch=rad(t<=1?mix(41,-61,ramp(0,1,t)):
  curve(orbit,[-5,-61,-5,-34])-20*escape);
 // Hold the bank at the final frame. Rotating around the nose-to-tail
 // axis keeps the projected flight path independent of the wing angle.
 const roll=-45*ramp(2.66,3,t);
 const azimuth=rad(t<=1?mix(44,205,ramp(0,1,t)):
  curve(orbit,[-239,-155,-239,-248])+38*escape+roll);
 // A slow relative roll about the floating exhibit keeps the deck above it.
 // Bind it to the gallery clock so it freezes in reduced-motion mode.
 const drift=Math.sin((camera.userData.bayTime??0)*.62)*inside;
 const a=rad(bank+inside*slide*7+.75*drift);
 const b=pitch+rad(inside*slide*3);
 const g=azimuth+rad(-inside*slide*12+1.15*drift);
 const sb=Math.sin(b),cb=Math.cos(b),cg=Math.cos(g),sg=Math.sin(g);
 const ca=Math.cos(a),sa=Math.sin(a);
 const z=camera.position;
 z.set(sb,-cb*cg,cb*sg);
 forward.set(cb,sb*cg,-sb*sg);
 cross.crossVectors(z,forward);
 right.copy(forward).multiplyScalar(ca).addScaledVector(cross,-sa);
 up.copy(forward).multiplyScalar(sa).addScaledVector(cross,ca);
 camera.quaternion.setFromRotationMatrix(basis.makeBasis(right,up,z));
 // Keep the neighbours within reach even with the exhibit raised off its base.
 const full=portrait?Math.max(2720,(1980-195*home)*h/w):Math.max(1,1.47*h/w)*(1890-380*home);
 const pass=1+.23*Math.sin(Math.PI*ramp(.03,.97,t))**2;
 const close=(portrait?Math.max(442,336*h/w):Math.max(310,419*h/w))*(1+.115*slide);
 const distant=portrait?Math.max(7200,5250*h/w):Math.max(1,1.43*h/w)*5200;
 // Tighten the lens during the log-distance approach to the open deck.
 const height=Math.exp(mix(mix(Math.log(full*pass*(1-.12*aft)),Math.log(close),inside),Math.log(distant),depart));
 const fov=(portrait?42:38-9*inside)+5*(1-ramp(1,1.9,t));
 camera.far=48000;camera.fov=fov;
 const distance=height/(2*Math.tan(rad(fov/2)));
 origin.set(mix(52+home*32-90*aft-52*ramp(2.15,2.62,t),focus-(portrait?0:33)*(1-slide),inside),0,mix(12*(1-ramp(2.15,2.62,t)),111-36*slide,inside));
 z.multiplyScalar(distance).add(origin);
 // Leave space for the tail fin on the underside pass.
 const underside=ramp(.56,.99,t)*(1-ramp(1.18,1.55,t));
 // Truck the framing, leaving the approved bearing, lens and departure
 // tangent untouched. Reach the open deck before the close-up fills it.
 const crossPass=ramp(.09,.90,t)-ramp(1.12,1.81,t);
 const outbound=ramp(2.25,2.60,t);
 const weave=Math.sin(Math.PI*t)**2;
 const pan=portrait?.055*crossPass+.069*Math.sin(2*Math.PI*t)*weave*(1-outbound)
                   :.282*crossPass+.224*outbound;
 const lift=portrait?.106*weave*(1-outbound):.044*Math.sin(Math.PI*t)*weave*(1-outbound);
 // Truck along the screen axes so nearby surfaces travel farther than the
 // deck. Keep the neutral shot and ease into the tighter nose-side margin.
 let capX=mix(.086+.017*depart,portrait?.077:.052,inside);
 let capY=mix((portrait?.071:.098)+.014*depart,portrait?.055:.064,inside);
 if(!portrait){
  // Reserve the outside edge for the nose and the right-hand copy on the
  // engine pass. Release the limits as the viewport opens up beside it.
  const wide=ramp(1.65,2.16,w/h);
  if(mx>0){
   capX=mix(capX,T.MathUtils.clamp(.242-.32*h/w,.026,.086),home);
   capX=mix(capX,.043+.043*wide,aft);
  }else capX*=1-.46*(1-ramp(1.44,1.62,w/h))*(home+inside);
  if(my<0)capY=mix(capY,.038+.06*wide,aft);
 }
 const viewX=capX*Math.tanh(mx*.125/capX)*Math.min(1,2.1*h/w);
 const viewY=capY*Math.tanh(my*.137/capY);
 // At the focus plane the lens shift cancels only the excess truck. The
 // remaining depth difference separates the floating exhibit from its socket.
 const truckX=viewX*mix(1,portrait?3.6:2.45,inside);
 const truckY=viewY*mix(1,2.6,inside);
 z.addScaledVector(right,-truckX*height*w/h).addScaledVector(up,-truckY*height);
 const cx=(portrait?.50:.685)-underside*(portrait?0:.072)-pan+viewX-truckX-escape*dx+bow*dy*h/w;
 const cy=(portrait?.337:.50)-underside*(portrait?.027:.075)+lift-viewY+truckY-escape*dy-bow*dx*w/h;
 camera.setViewOffset(w,h,w*(.5-cx),h*(.5-cy),w,h);
 camera.updateMatrixWorld();
}
