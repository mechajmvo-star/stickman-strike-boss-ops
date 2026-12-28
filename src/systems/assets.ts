import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { SkinId, WeaponId } from '../types';
import { SKINS_BY_ID } from '../data/weapons';

export class AssetLibrary {
  private readonly gltfLoader = new GLTFLoader();
  private readonly texLoader = new THREE.TextureLoader();

  public concreteTex!: THREE.Texture;
  public groundTex!: THREE.Texture;

  private weaponPrototypes = new Map<string, THREE.Object3D>();
  private gearPrototypes = new Map<string, THREE.Object3D>();
  private barrelPrototype: THREE.Object3D | null = null;

  public async loadAll(onProgress?: (pct: number, msg: string) => void): Promise<void> {
    onProgress?.(25, 'LOADING TACTICAL TEXTURES...');
    const [concreteTex, groundTex, weaponsGltf, gearGltf, barrelGltf] = await Promise.all([
      this.loadTexture('assets/textures/concrete_block.png', 2),
      this.loadTexture('assets/textures/ground_tactical.png', 16),
      this.gltfLoader.loadAsync('assets/models/weapons.glb'),
      this.gltfLoader.loadAsync('assets/models/gear.glb'),
      this.gltfLoader.loadAsync('assets/models/barrel.glb'),
    ]);

    this.concreteTex = concreteTex;
    this.groundTex = groundTex;

    onProgress?.(60, 'ASSEMBLING 3D WEAPONS & GEAR...');
    weaponsGltf.scene.children.forEach((child) => {
      this.enableShadows(child);
      this.weaponPrototypes.set(child.name, child);
    });

    gearGltf.scene.children.forEach((child) => {
      this.enableShadows(child);
      this.gearPrototypes.set(child.name, child);
    });

    this.enableShadows(barrelGltf.scene);
    this.barrelPrototype = barrelGltf.scene;
    onProgress?.(80, 'WARMING UP SHADERS...');
  }

  private async loadTexture(url: string, repeat: number): Promise<THREE.Texture> {
    const tex = await this.texLoader.loadAsync(url);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat, repeat);
    tex.anisotropy = 4;
    return tex;
  }

  private enableShadows(root: THREE.Object3D): void {
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
  }

  public cloneWeapon(weaponId: WeaponId, skinId: SkinId = 'tactical_black'): THREE.Group {
    const group = new THREE.Group();
    const proto = this.weaponPrototypes.get(weaponId);
    const skin = SKINS_BY_ID[skinId] || SKINS_BY_ID.tactical_black;

    if (proto) {
      const cloned = proto.clone(true);
      cloned.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          const applySkin = (mat: THREE.Material): THREE.Material => {
            if (mat instanceof THREE.MeshStandardMaterial && mat.name === 'WeaponBody') {
              const m = mat.clone();
              m.color.setHex(skin.color);
              m.metalness = skin.metalness;
              m.roughness = skin.roughness;
              if (skin.emissive !== undefined) {
                m.emissive.setHex(skin.emissive);
                m.emissiveIntensity = skin.emissiveIntensity ?? 0.6;
              }
              return m;
            }
            return mat;
          };
          if (Array.isArray(obj.material)) {
            obj.material = obj.material.map(applySkin);
          } else {
            obj.material = applySkin(obj.material);
          }
        }
      });
      group.add(cloned);
    }
    return group;
  }

  public cloneGear(name: 'helmet' | 'vest' | 'boss_shield' | 'medkit', tintHex?: number): THREE.Group {
    const group = new THREE.Group();
    const proto = this.gearPrototypes.get(name);
    if (proto) {
      const cloned = proto.clone(true);
      if (tintHex !== undefined) {
        cloned.traverse((obj) => {
          if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshStandardMaterial) {
            if (obj.material.name !== 'GearGlow' && obj.material.name !== 'MedRed') {
              const m = obj.material.clone();
              m.color.setHex(tintHex);
              obj.material = m;
            }
          }
        });
      }
      group.add(cloned);
    }
    return group;
  }

  public cloneBarrel(): THREE.Group {
    const group = new THREE.Group();
    if (this.barrelPrototype) {
      group.add(this.barrelPrototype.clone(true));
    }
    return group;
  }
}
