import * as THREE from 'three';

/**
 * Procedural studio environment (no network), matched to the app screen: a slate-navy room lit
 * by a big warm softbox overhead-left (the same key as the book and the cake), a small round
 * catchlight front-right for balloon highlights, a neutral strip behind and a low warm bounce
 * from the "paper". No coloured rim lights. PMREM-filtered for PBR.
 */
export function createFxEnvironment(renderer: THREE.WebGLRenderer): { texture: THREE.Texture; dispose(): void } {
  const scene = new THREE.Scene();
  const disposables: { dispose(): void }[] = [];

  const roomGeo = new THREE.SphereGeometry(30, 32, 16);
  const roomMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {},
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        float up = vDir.y * 0.5 + 0.5;
        // linear-light navy: #394065 floor → #474d6f walls → a touch lighter overhead
        vec3 floorC = vec3(0.028, 0.032, 0.075);
        vec3 wallC = vec3(0.06, 0.068, 0.15);
        vec3 c = mix(floorC, wallC, smoothstep(0.15, 0.6, up));
        c = mix(c, vec3(0.1, 0.1, 0.16), smoothstep(0.75, 1.0, up));
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  scene.add(new THREE.Mesh(roomGeo, roomMat));
  disposables.push(roomGeo, roomMat);

  const panel = (w: number, h: number, color: string, intensity: number, pos: [number, number, number], round = false) => {
    const geo = round ? new THREE.CircleGeometry(w * 0.5, 32) : new THREE.PlaneGeometry(w, h);
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(intensity),
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    const m = new THREE.Mesh(geo, mat);
    m.position.set(...pos);
    m.lookAt(0, 0, 0);
    scene.add(m);
    disposables.push(geo, mat);
  };

  panel(14, 9, '#fff4e6', 2.6, [-5, 13, 5]); // big warm softbox, overhead-left (the key)
  panel(6, 6, '#ffffff', 4.2, [-8, 6, 11], true); // its bright core, front-left → the classic balloon highlight
  panel(2.6, 2.6, '#ffffff', 6, [7, 7, 12], true); // small catchlight, front-right
  panel(1.6, 14, '#f3f1ec', 3.2, [12, 2, -7]); // neutral strip, back-right (edge definition, not coloured)
  panel(14, 4, '#f0e2c8', 1.2, [3, -6, 9]); // low warm bounce from the paper
  panel(24, 24, '#394065', 0.5, [0, -14, 0]); // the navy floor

  const pmrem = new THREE.PMREMGenerator(renderer);
  const rt = pmrem.fromScene(scene, 0.03);
  pmrem.dispose();
  disposables.forEach((d) => d.dispose());

  return {
    texture: rt.texture,
    dispose: () => rt.dispose(),
  };
}
