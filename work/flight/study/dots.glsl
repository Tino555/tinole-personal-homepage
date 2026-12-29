// Codrops / Niccolò Fanton. Retain the pattern's original screen order
// (the published lookup is column-major), knock-out and grayscale response.
// See dithering.LICENSE. Grid is measured in actual framebuffer pixels.
float orderedThreshold(vec2 cell) {
  const float order[16]=float[16](16.,8.,14.,6.,5.,12.,2.,10.,13.,4.,15.,7.,1.,9.,3.,11.);
  ivec2 xy=ivec2(mod(cell,4.));
  return order[xy.x+xy.y*4]/17.;
}
// The body and its surroundings use a registered print screen. Retain the
// continuous luminance inside each cell to preserve small cloud filaments.
float printedTone(float value,vec2 cell){
 return step(orderedThreshold(cell),value)*pow(clamp(value,0.,1.),.4545);
}
