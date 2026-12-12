import * as THREE from 'three';

/**
 * Procedural studio environment (no network): a dark plum room with softboxes —
 * a big warm top light, a front-left key (the classic balloon highlight), a pink rim
 * back-left, a white strip back-right and a warm low fill. PMREM-filtered for PBR.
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
        vec3 floorC = vec3(0.05, 0.012, 0.03);
        vec3 skyC = vec3(0.10, 0.05, 0.075);
        vec3 c = mix(floorC, skyC, smoothstep(0.2, 0.9, up));
        // faint pink horizon band
        c += vec3(0.35, 0.05, 0.16) * exp(-pow((vDir.y + 0.05) * 5.0, 2.0)) * 0.35;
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

  panel(16, 9, '#fff3ec', 2.4, [0, 14, 3]); // big soft top
  panel(7, 7, '#ffffff', 5.5, [-8, 7, 11], true); // key softbox, front upper-left
  panel(3, 3, '#ffffff', 9, [6, 8, 12], true); // small catchlight, front upper-right
  panel(4, 16, '#ff3d8f', 6, [-13, 1, -8]); // pink rim, back-left
  panel(1.6, 14, '#fff6f2', 7, [12, 2, -7]); // white strip, back-right
  panel(10, 4, '#f3dfc1', 1.3, [10, -4, 9]); // warm low fill
  panel(24, 24, '#ff2e88', 0.22, [0, -14, 0]); // pink floor bounce

  const pmrem = new THREE.PMREMGenerator(renderer);
  const rt = pmrem.fromScene(scene, 0.03);
  pmrem.dispose();
  disposables.forEach((d) => d.dispose());

  return {
    texture: rt.texture,
    dispose: () => rt.dispose(),
  };
}
