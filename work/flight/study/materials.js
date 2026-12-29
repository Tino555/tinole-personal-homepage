// One depth-tested geometry pass shared by every print style. Store view-space
// normals in RGB and surface tone in alpha. Reserve 0 for sky, >.94 for lights.
function prepareSurfaces(T, ship) {
  const vertexShader = `varying vec3 n; varying vec2 at;
    void main() {
      n = normalMatrix * normal;
      at = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);
    }`;
  const fragmentShader = `varying vec3 n; varying vec2 at;
    uniform float tone; uniform sampler2D paper;
    void main() {
      float shade = tone;
      #ifdef HAS_IMAGE
        float y = dot(texture2D(paper,at).rgb,vec3(.2126,.7152,.0722));
        shade = .105 + .795 * sqrt(max(y,0.));
      #endif
      gl_FragColor = vec4(normalize(n)*.5+.5,shade);
    }`;
  const painted = new Map();
  function replace(source) {
    if (painted.has(source)) return painted.get(source);
    const {r,g,b} = source.color;
    let tone = .105 + .795 * Math.sqrt(.2126*r + .7152*g + .0722*b);
    if (source.isMeshBasicMaterial) tone = r > b ? .96 : 1;
    if (source.isMeshPhysicalMaterial) tone = .925; // lens, below emitters
    const custom = new T.ShaderMaterial({
      vertexShader,fragmentShader,side:source.side,blending:T.NoBlending,
      uniforms:{tone:{value:tone},paper:{value:source.map}},
      defines:source.map ? {HAS_IMAGE:1} : {}
    });
    painted.set(source,custom);
    return custom;
  }
  ship.traverse(mesh=>{
    if (mesh.isMesh) mesh.material = Array.isArray(mesh.material) ? mesh.material.map(replace) : replace(mesh.material);
  });
}

