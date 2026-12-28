import * as THREE from 'three';

interface Particle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  gravity: number;
  spin: number;
}

interface Tracer {
  line: THREE.Mesh;
  life: number;
  maxLife: number;
}

export class VfxSystem {
  private readonly scene: THREE.Scene;
  private particles: Particle[] = [];
  private particlePool: THREE.Mesh[] = [];
  private tracers: Tracer[] = [];

  // Two pooled PointLights always visible=true, intensity toggled to avoid shader recompiles
  private muzzleLight: THREE.PointLight;
  private muzzleLightTimer = 0;
  private explosionLight: THREE.PointLight;
  private explosionLightTimer = 0;

  private readonly sparkGeo = new THREE.BoxGeometry(0.08, 0.08, 0.08);
  private readonly shellGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.06, 6);
  private readonly flashGeo = new THREE.OctahedronGeometry(0.22, 0);
  private readonly tracerGeo = new THREE.CylinderGeometry(0.016, 0.016, 1.0, 5);

  private readonly bloodMat = new THREE.MeshBasicMaterial({ color: 0xe6192e });
  private readonly sparkMat = new THREE.MeshBasicMaterial({ color: 0xffc847 });
  private readonly fireMat = new THREE.MeshBasicMaterial({ color: 0xff551a });
  private readonly shellMat = new THREE.MeshStandardMaterial({ color: 0xe8b83a, metalness: 0.85, roughness: 0.25 });
  private readonly flashMat = new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.92 });
  private readonly plasmaMat = new THREE.MeshBasicMaterial({ color: 0x34d8ff, transparent: true, opacity: 0.95 });

  public readonly warmupObjects: THREE.Object3D[] = [];

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.tracerGeo.rotateX(Math.PI / 2);

    this.muzzleLight = new THREE.PointLight(0xffb84d, 0, 14, 2);
    this.muzzleLight.visible = true;
    this.scene.add(this.muzzleLight);

    this.explosionLight = new THREE.PointLight(0xff5226, 0, 28, 2);
    this.explosionLight.visible = true;
    this.scene.add(this.explosionLight);

    // Pre-allocate particle pool
    for (let i = 0; i < 120; i++) {
      const m = new THREE.Mesh(this.sparkGeo, this.sparkMat);
      m.visible = false;
      m.frustumCulled = false;
      this.scene.add(m);
      this.particlePool.push(m);
    }

    // Warmup sample meshes for materials
    for (const mat of [this.bloodMat, this.sparkMat, this.fireMat, this.shellMat, this.flashMat, this.plasmaMat]) {
      const sample = new THREE.Mesh(this.sparkGeo, mat);
      sample.visible = false;
      this.warmupObjects.push(sample);
    }
  }

  public spawnMuzzleFlash(pos: THREE.Vector3, dir: THREE.Vector3, isPlasma = false): void {
    this.muzzleLight.position.copy(pos);
    this.muzzleLight.color.setHex(isPlasma ? 0x34d8ff : 0xffb84d);
    this.muzzleLight.intensity = 6.5;
    this.muzzleLightTimer = 0.055;

    // Flash burst particle
    this.emitParticle(
      pos,
      dir.clone().multiplyScalar(1.2),
      this.flashGeo,
      isPlasma ? this.plasmaMat : this.flashMat,
      0.06,
      0,
      12,
      1.15
    );

    // Eject brass shell casing
    if (!isPlasma) {
      const right = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize();
      const shellVel = right
        .multiplyScalar(2.4 + Math.random() * 1.2)
        .add(new THREE.Vector3(0, 2.2 + Math.random(), 0));
      this.emitParticle(pos, shellVel, this.shellGeo, this.shellMat, 0.75, 11, 16, 1.0);
    }
  }

  public spawnTracer(start: THREE.Vector3, end: THREE.Vector3, colorHex: number, slowMo = false): void {
    const dist = start.distanceTo(end);
    if (dist < 0.2) return;
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: slowMo ? 0.95 : 0.78,
    });
    const mesh = new THREE.Mesh(this.tracerGeo, mat);
    mesh.position.lerpVectors(start, end, 0.5);
    mesh.scale.set(slowMo ? 2.2 : 1.0, slowMo ? 2.2 : 1.0, dist);
    mesh.lookAt(end);
    this.scene.add(mesh);
    this.tracers.push({ line: mesh, life: slowMo ? 0.55 : 0.11, maxLife: slowMo ? 0.55 : 0.11 });
  }

  public spawnHitBurst(pos: THREE.Vector3, isFlesh: boolean, isCrit = false): void {
    const count = isCrit ? 18 : isFlesh ? 11 : 7;
    const mat = isFlesh ? this.bloodMat : this.sparkMat;
    for (let i = 0; i < count; i++) {
      const vel = new THREE.Vector3(
        (Math.random() - 0.5) * (isCrit ? 11 : 7),
        2.0 + Math.random() * (isCrit ? 7 : 4.5),
        (Math.random() - 0.5) * (isCrit ? 11 : 7)
      );
      this.emitParticle(
        pos,
        vel,
        this.sparkGeo,
        mat,
        0.35 + Math.random() * 0.28,
        14,
        10,
        isCrit ? 1.5 : 1.0
      );
    }
  }

  public spawnExplosion(pos: THREE.Vector3): void {
    this.explosionLight.position.copy(pos).add(new THREE.Vector3(0, 1.2, 0));
    this.explosionLight.intensity = 18;
    this.explosionLightTimer = 0.28;

    for (let i = 0; i < 28; i++) {
      const vel = new THREE.Vector3(
        (Math.random() - 0.5) * 16,
        3.5 + Math.random() * 11,
        (Math.random() - 0.5) * 16
      );
      const mat = i % 2 === 0 ? this.fireMat : this.sparkMat;
      this.emitParticle(
        pos,
        vel,
        this.flashGeo,
        mat,
        0.45 + Math.random() * 0.4,
        15,
        8,
        1.2 + Math.random() * 1.4
      );
    }
  }

  private emitParticle(
    pos: THREE.Vector3,
    vel: THREE.Vector3,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    life: number,
    gravity: number,
    spin: number,
    scale: number
  ): void {
    let mesh = this.particlePool.pop();
    if (!mesh) {
      if (this.particles.length === 0) return;
      const oldest = this.particles.shift()!;
      mesh = oldest.mesh;
    }
    mesh.geometry = geo;
    mesh.material = mat;
    mesh.position.copy(pos);
    mesh.scale.setScalar(scale);
    mesh.visible = true;
    this.particles.push({ mesh, vel, life, maxLife: life, gravity, spin });
  }

  public update(dt: number): void {
    if (this.muzzleLightTimer > 0) {
      this.muzzleLightTimer -= dt;
      if (this.muzzleLightTimer <= 0) this.muzzleLight.intensity = 0;
    }
    if (this.explosionLightTimer > 0) {
      this.explosionLightTimer -= dt;
      this.explosionLight.intensity = Math.max(0, (this.explosionLightTimer / 0.28) * 18);
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        p.mesh.visible = false;
        this.particlePool.push(p.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      p.vel.y -= p.gravity * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      if (p.mesh.position.y < 0.05) {
        p.mesh.position.y = 0.05;
        p.vel.y *= -0.35;
        p.vel.x *= 0.7;
        p.vel.z *= 0.7;
      }
      p.mesh.rotation.x += p.spin * dt;
      p.mesh.rotation.y += p.spin * dt * 0.7;
      const ratio = p.life / p.maxLife;
      p.mesh.scale.multiplyScalar(0.96 + ratio * 0.04);
    }

    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const tr = this.tracers[i];
      tr.life -= dt;
      if (tr.life <= 0) {
        this.scene.remove(tr.line);
        (tr.line.material as THREE.Material).dispose();
        this.tracers.splice(i, 1);
        continue;
      }
      const m = tr.line.material as THREE.MeshBasicMaterial;
      m.opacity = (tr.life / tr.maxLife) * 0.85;
    }
  }
}
