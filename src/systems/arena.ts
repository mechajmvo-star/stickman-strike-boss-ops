import * as THREE from 'three';
import type { MapDef } from '../types';
import type { AssetLibrary } from './assets';

export interface BoxCollider {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

export interface ExplosiveBarrel {
  id: string;
  mesh: THREE.Group;
  position: THREE.Vector3;
  hp: number;
  exploded: boolean;
}

export interface MedkitPickup {
  mesh: THREE.Group;
  position: THREE.Vector3;
  active: boolean;
  respawnTimer: number;
}

export class ArenaBuilder {
  public readonly group = new THREE.Group();
  public readonly colliders: BoxCollider[] = [];
  public readonly solidMeshes: THREE.Object3D[] = [];
  public readonly barrels: ExplosiveBarrel[] = [];
  public readonly medkits: MedkitPickup[] = [];
  public readonly spawnPoints: THREE.Vector3[] = [];
  public readonly coverPoints: THREE.Vector3[] = [];
  public arenaHalfSize = 32;

  private readonly skyMat: THREE.ShaderMaterial;
  private readonly skyDome: THREE.Mesh;
  public readonly sunLight: THREE.DirectionalLight;
  public readonly hemiLight: THREE.HemisphereLight;
  public readonly rimLight: THREE.DirectionalLight;
  private readonly scene: THREE.Scene;
  private readonly assets: AssetLibrary;

  constructor(scene: THREE.Scene, assets: AssetLibrary) {
    this.scene = scene;
    this.assets = assets;
    this.scene.add(this.group);

    // Atmospheric gradient Sky Dome
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uZenith: { value: new THREE.Color(0x1e60b8) },
        uHorizon: { value: new THREE.Color(0x9bd2ff) },
        uGround: { value: new THREE.Color(0x627080) },
      },
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldDir = normalize(mat3(modelMatrix) * position);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uZenith;
        uniform vec3 uHorizon;
        uniform vec3 uGround;
        varying vec3 vWorldDir;
        void main() {
          float h = clamp(vWorldDir.y, -1.0, 1.0);
          vec3 col = h >= 0.0
            ? mix(uHorizon, uZenith, pow(max(h, 1e-4), 0.52))
            : mix(uHorizon, uGround, pow(max(-h, 1e-4), 0.45));
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
    this.skyDome = new THREE.Mesh(new THREE.SphereGeometry(220, 24, 16), this.skyMat);
    this.scene.add(this.skyDome);

    // Constant 3-point world lighting rig (never added/removed mid-game)
    this.hemiLight = new THREE.HemisphereLight(0x9fd0ff, 0x5d646c, 1.35);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff5e0, 2.7);
    this.sunLight.position.set(28, 44, 24);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 120;
    const d = 38;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight(0x8bc8ff, 0.65);
    this.rimLight.position.set(-26, 22, -28);
    this.scene.add(this.rimLight);

    // Keep Fog always attached to avoid shader recompiles
    this.scene.fog = new THREE.Fog(0x9ec8e8, 45, 135);
  }

  public buildMap(map: MapDef): void {
    this.clear();
    this.arenaHalfSize = map.arenaSize * 0.5;

    // Update sky, fog, and lights
    this.skyMat.uniforms.uZenith.value.setHex(map.skyTop);
    this.skyMat.uniforms.uHorizon.value.setHex(map.skyHorizon);
    this.skyMat.uniforms.uGround.value.setHex(map.skyGround);
    if (this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.color.setHex(map.fogColor);
      this.scene.fog.near = map.fogNear;
      this.scene.fog.far = map.fogFar;
    }
    this.sunLight.color.setHex(map.sunColor);
    this.sunLight.intensity = map.sunIntensity;
    this.hemiLight.color.setHex(map.hemiSky);
    this.hemiLight.groundColor.setHex(map.hemiGround);
    this.hemiLight.intensity = map.hemiIntensity;

    const groundMat = new THREE.MeshStandardMaterial({
      map: this.assets.groundTex,
      color: map.groundTint,
      roughness: 0.78,
      metalness: 0.08,
    });
    const wallMat = new THREE.MeshStandardMaterial({
      map: this.assets.concreteTex,
      color: map.wallTint,
      roughness: 0.68,
      metalness: 0.12,
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: map.accentTint,
      roughness: 0.45,
      metalness: 0.3,
    });

    // Main Arena Floor
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(map.arenaSize + 8, map.arenaSize + 8), groundMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.group.add(floor);
    this.solidMeshes.push(floor);

    // Outer distant cityscape / silhouette ring for depth layering
    const bgMat = new THREE.MeshStandardMaterial({ color: map.skyGround, roughness: 0.9, metalness: 0.05 });
    for (let i = 0; i < 18; i++) {
      const ang = (i / 18) * Math.PI * 2;
      const dist = this.arenaHalfSize + 18 + (i % 3) * 9;
      const h = 10 + ((i * 7 + map.layoutSeed * 5) % 18);
      const w = 8 + ((i * 3) % 7);
      const bldg = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), bgMat);
      bldg.position.set(Math.cos(ang) * dist, h * 0.5 - 0.5, Math.sin(ang) * dist);
      this.group.add(bldg);
    }

    // Perimeter Fortress Walls
    const hs = this.arenaHalfSize;
    const wallH = 6.5;
    this.addBlock(0, wallH / 2, -hs, map.arenaSize, wallH, 1.8, wallMat);
    this.addBlock(0, wallH / 2, hs, map.arenaSize, wallH, 1.8, wallMat);
    this.addBlock(-hs, wallH / 2, 0, 1.8, wallH, map.arenaSize, wallMat);
    this.addBlock(hs, wallH / 2, 0, 1.8, wallH, map.arenaSize, wallMat);

    // Tactical Modular Structures (clean open sightline from player spawn at z = +20 toward center/north!)
    const s = map.layoutSeed;
    const isBossMap = map.id === 'boss_arena';

    // Flanking low cover walls near spawn
    this.addBlock(-7.5, 0.8, 12, 4.2, 1.6, 1.2, wallMat);
    this.addBlock(7.5, 0.8, 12, 4.2, 1.6, 1.2, wallMat);

    // Mid-field cover crates & pillars (keeping center sightline open!)
    const pillars: Array<[number, number, number, number, number]> = isBossMap
      ? [
          [-14, -10, 3.2, 5.5, 3.2],
          [14, -10, 3.2, 5.5, 3.2],
          [-14, 6, 3.2, 5.5, 3.2],
          [14, 6, 3.2, 5.5, 3.2],
          [-6, -2, 3.0, 1.6, 1.2],
          [6, -2, 3.0, 1.6, 1.2],
        ]
      : [
          [-12, 0, 4.5, 3.2, 4.5],
          [12, 0, 4.5, 3.2, 4.5],
          [-18, -14, 5.5, 4.2, 3.2],
          [18, -14, 5.5, 4.2, 3.2],
          [-5.5, -9, 3.4, 1.7, 1.3],
          [5.5, -9, 3.4, 1.7, 1.3],
          [0, -18, 8.0, 3.0, 2.4],
        ];

    for (const [x, z, w, h, d] of pillars) {
      const jitter = ((s * 3) % 5) - 2;
      const px = x + (Math.abs(x) > 8 ? jitter * 0.4 : 0);
      this.addBlock(px, h / 2, z, w, h, d, wallMat);
      // Colored tactical stripe trim
      const trim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.25, d + 0.08), accentMat);
      trim.position.set(px, h - 0.35, z);
      this.group.add(trim);
      this.coverPoints.push(new THREE.Vector3(px, 0, z + d * 0.5 + 1.5));
      this.coverPoints.push(new THREE.Vector3(px, 0, z - d * 0.5 - 1.5));
    }

    // Elevated corner sniper bunker platforms with step blocks
    this.addBlock(-hs + 6, 1.4, -hs + 6, 8, 2.8, 8, wallMat);
    this.addBlock(-hs + 6, 0.7, -hs + 11.5, 4, 1.4, 3, wallMat);
    this.addBlock(hs - 6, 1.4, -hs + 6, 8, 2.8, 8, wallMat);
    this.addBlock(hs - 6, 0.7, -hs + 11.5, 4, 1.4, 3, wallMat);

    // Explosive Red Barrels (matching reference images!)
    const barrelCoords: Array<[number, number]> = [
      [-4.2, 4.5],
      [4.2, 4.5],
      [-9.5, -6.5],
      [9.5, -6.5],
      [0, -13.5],
      [-15, 11],
      [15, 11],
    ];
    barrelCoords.forEach(([bx, bz], idx) => {
      const mesh = this.assets.cloneBarrel();
      mesh.position.set(bx, 0, bz);
      const id = `barrel_${idx}`;
      mesh.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.userData.barrelId = id;
        }
      });
      this.group.add(mesh);
      this.barrels.push({
        id,
        mesh,
        position: new THREE.Vector3(bx, 0.6, bz),
        hp: 40,
        exploded: false,
      });
    });

    // Medkit pickups
    const medCoords: Array<[number, number]> = [
      [-18, 2],
      [18, 2],
      [0, 14],
    ];
    for (const [mx, mz] of medCoords) {
      const mesh = this.assets.cloneGear('medkit');
      mesh.position.set(mx, 0.12, mz);
      this.group.add(mesh);
      this.medkits.push({
        mesh,
        position: new THREE.Vector3(mx, 0.4, mz),
        active: true,
        respawnTimer: 0,
      });
    }

    // Enemy / Multiplayer spawn points
    this.spawnPoints.push(
      new THREE.Vector3(-12, 0, -22),
      new THREE.Vector3(12, 0, -22),
      new THREE.Vector3(0, 0, -24),
      new THREE.Vector3(-22, 0, -6),
      new THREE.Vector3(22, 0, -6),
      new THREE.Vector3(-18, 0, -18),
      new THREE.Vector3(18, 0, -18),
      new THREE.Vector3(-22, 0, 10),
      new THREE.Vector3(22, 0, 10)
    );
  }

  private addBlock(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    mat: THREE.Material
  ): void {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.group.add(mesh);
    this.solidMeshes.push(mesh);
    this.colliders.push({
      minX: x - w / 2,
      maxX: x + w / 2,
      minY: y - h / 2,
      maxY: y + h / 2,
      minZ: z - d / 2,
      maxZ: z + d / 2,
    });
  }

  public resolveCylinderMove(
    pos: THREE.Vector3,
    radius: number,
    height: number
  ): { groundedY: number } {
    const bound = this.arenaHalfSize - 1.2 - radius;
    pos.x = THREE.MathUtils.clamp(pos.x, -bound, bound);
    pos.z = THREE.MathUtils.clamp(pos.z, -bound, bound);

    let groundedY = 0;

    for (const c of this.colliders) {
      // Check if standing on top of block
      if (
        pos.x + radius > c.minX &&
        pos.x - radius < c.maxX &&
        pos.z + radius > c.minZ &&
        pos.z - radius < c.maxZ
      ) {
        if (pos.y >= c.maxY - 0.55) {
          groundedY = Math.max(groundedY, c.maxY);
          continue;
        }
        if (pos.y + height <= c.minY) continue;

        // Horizontal push-out along minimum penetration axis
        const penLeft = pos.x + radius - c.minX;
        const penRight = c.maxX - (pos.x - radius);
        const penFront = pos.z + radius - c.minZ;
        const penBack = c.maxZ - (pos.z - radius);
        const minPen = Math.min(penLeft, penRight, penFront, penBack);

        if (minPen === penLeft) pos.x = c.minX - radius;
        else if (minPen === penRight) pos.x = c.maxX + radius;
        else if (minPen === penFront) pos.z = c.minZ - radius;
        else pos.z = c.maxZ + radius;
      }
    }
    return { groundedY };
  }

  public update(dt: number, elapsed: number): void {
    for (const mk of this.medkits) {
      if (mk.active) {
        mk.mesh.rotation.y = elapsed * 1.6;
        mk.mesh.position.y = 0.14 + Math.sin(elapsed * 3.2) * 0.08;
      } else {
        mk.respawnTimer -= dt;
        if (mk.respawnTimer <= 0) {
          mk.active = true;
          mk.mesh.visible = true;
        }
      }
    }
  }

  public clear(): void {
    while (this.group.children.length > 0) {
      this.group.remove(this.group.children[0]);
    }
    this.colliders.length = 0;
    this.solidMeshes.length = 0;
    this.barrels.length = 0;
    this.medkits.length = 0;
    this.spawnPoints.length = 0;
    this.coverPoints.length = 0;
  }
}
