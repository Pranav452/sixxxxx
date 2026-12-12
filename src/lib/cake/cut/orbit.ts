import * as THREE from 'three';

/**
 * Damped orbit camera: azimuth / polar / distance around a fixed target.
 * No pan, no wheel zoom of its own (the page keeps scrolling) — callers feed it deltas.
 */
export class OrbitRig {
  readonly target = new THREE.Vector3();
  az = 0;
  polar = 1;
  dist = 5;
  goalAz = 0;
  goalPolar = 1;
  goalDist = 5;
  /** user zoom factor on top of the framing distance */
  zoomK = 1;
  baseDist = 5;
  minPolar = THREE.MathUtils.degToRad(20);
  maxPolar = THREE.MathUtils.degToRad(75);
  minZoom = 0.62;
  maxZoom = 1.45;
  private camera: THREE.PerspectiveCamera;

  constructor(camera: THREE.PerspectiveCamera, position: THREE.Vector3, target: THREE.Vector3) {
    this.camera = camera;
    this.target.copy(target);
    const off = position.clone().sub(target);
    const s = new THREE.Spherical().setFromVector3(off);
    this.az = this.goalAz = s.theta;
    this.polar = this.goalPolar = THREE.MathUtils.clamp(s.phi, this.minPolar, this.maxPolar);
    this.baseDist = s.radius;
    this.dist = this.goalDist = s.radius;
  }

  setBase(dist: number, target?: THREE.Vector3): void {
    this.baseDist = dist;
    if (target) this.target.copy(target);
    this.goalDist = this.baseDist * this.zoomK;
  }

  rotate(dxPx: number, dyPx: number, heightPx: number): void {
    const k = (Math.PI * 1.15) / Math.max(320, heightPx);
    this.rate = 7.5;
    this.goalAz -= dxPx * k;
    this.goalPolar = THREE.MathUtils.clamp(this.goalPolar - dyPx * k, this.minPolar, this.maxPolar);
  }

  zoomBy(f: number): void {
    this.zoomK = THREE.MathUtils.clamp(this.zoomK * f, this.minZoom, this.maxZoom);
    this.goalDist = this.baseDist * this.zoomK;
    this.rate = 7.5;
  }

  /** slow cinematic move to a new polar angle (radians) */
  glide(polar: number, rate = 1.8): void {
    this.goalPolar = THREE.MathUtils.clamp(polar, this.minPolar, this.maxPolar);
    this.rate = rate;
  }

  /** current damping rate (temporarily lowered by glide) */
  rate = 7.5;

  update(dt: number): void {
    if (this.rate < 7.5 && !this.moving) this.rate = 7.5;
    const a = 1 - Math.exp(-dt * this.rate);
    this.az += (this.goalAz - this.az) * a;
    this.polar += (this.goalPolar - this.polar) * a;
    this.dist += (this.goalDist - this.dist) * a;
    const s = new THREE.Spherical(this.dist, this.polar, this.az);
    this.camera.position.setFromSpherical(s).add(this.target);
    this.camera.lookAt(this.target);
  }

  get moving(): boolean {
    return (
      Math.abs(this.goalAz - this.az) > 1e-4 ||
      Math.abs(this.goalPolar - this.polar) > 1e-4 ||
      Math.abs(this.goalDist - this.dist) > 1e-4
    );
  }
}
