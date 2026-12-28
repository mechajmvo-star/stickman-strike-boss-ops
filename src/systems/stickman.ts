import * as THREE from 'three';
import type { HitZone, SkinId, SoldierCosmetic, StickmanAnimState, WeaponId } from '../types';
import type { AssetLibrary } from './assets';

// Shared geometries for zero-bloat articulated 3D stickmen
const HEAD_GEO = new THREE.SphereGeometry(0.24, 20, 16);
const TORSO_GEO = new THREE.CapsuleGeometry(0.125, 0.46, 8, 14);
const UPPER_LIMB_GEO = new THREE.CapsuleGeometry(0.072, 0.24, 6, 12);
const LOWER_LIMB_GEO = new THREE.CapsuleGeometry(0.065, 0.24, 6, 12);
const JOINT_GEO = new THREE.SphereGeometry(0.074, 10, 8);
const HAND_GEO = new THREE.SphereGeometry(0.076, 10, 8);
const FOOT_GEO = new THREE.BoxGeometry(0.12, 0.085, 0.24);
const EYE_GEO = new THREE.BoxGeometry(0.10, 0.04, 0.04);
const SHADOW_GEO = new THREE.PlaneGeometry(1.15, 1.15);
SHADOW_GEO.rotateX(-Math.PI / 2);

const CONTACT_SHADOW_MAT = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  polygonOffset: true,
  polygonOffsetFactor: -1,
  uniforms: { uOpacity: { value: 0.46 } },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform float uOpacity;
    varying vec2 vUv;
    void main() {
      float d = length(vUv - 0.5) * 2.0;
      float alpha = (1.0 - smoothstep(0.12, 1.0, d)) * uOpacity;
      gl_FragColor = vec4(0.02, 0.03, 0.06, alpha);
    }
  `,
});

export interface StickmanOptions {
  entityId: string;
  cosmetic: SoldierCosmetic;
  scale?: number;
  isBoss?: boolean;
  bossAccentColor?: number;
  hasShield?: boolean;
  assets: AssetLibrary;
}

export class StickmanRig {
  public readonly root = new THREE.Group();
  public readonly bodyPivot = new THREE.Group();
  public readonly headPivot = new THREE.Group();
  public readonly leftArmPivot = new THREE.Group();
  public readonly leftForearmPivot = new THREE.Group();
  public readonly rightArmPivot = new THREE.Group();
  public readonly rightForearmPivot = new THREE.Group();
  public readonly leftLegPivot = new THREE.Group();
  public readonly leftShinPivot = new THREE.Group();
  public readonly rightLegPivot = new THREE.Group();
  public readonly rightShinPivot = new THREE.Group();
  public readonly weaponMount = new THREE.Group();
  public readonly shieldMount = new THREE.Group();

  public readonly hitMeshes: THREE.Mesh[] = [];
  public readonly bodyMaterial: THREE.MeshPhysicalMaterial;
  private helmetObj: THREE.Object3D | null = null;
  private vestObj: THREE.Object3D | null = null;
  private weaponObj: THREE.Object3D | null = null;
  private bossAura: THREE.Mesh | null = null;
  private assets: AssetLibrary;
  private entityId: string;
  private animTime = 0;
  private recoilKick = 0;
  private hitFlash = 0;
  private deathProgress = 0;
  public readonly scale: number;

  constructor(opts: StickmanOptions) {
    this.assets = opts.assets;
    this.entityId = opts.entityId;
    this.scale = opts.scale ?? 1.0;

    // Glossy black clearcoat stickman material matching reference art
    this.bodyMaterial = new THREE.MeshPhysicalMaterial({
      color: opts.cosmetic.bodyColor,
      roughness: 0.2,
      metalness: 0.14,
      clearcoat: 0.92,
      clearcoatRoughness: 0.12,
      emissive: 0x000000,
      emissiveIntensity: 0,
    });

    this.root.scale.setScalar(this.scale);

    // Contact shadow decal
    const shadow = new THREE.Mesh(SHADOW_GEO, CONTACT_SHADOW_MAT);
    shadow.position.y = 0.025;
    shadow.renderOrder = 1;
    this.root.add(shadow);

    // Hip / pelvis root at y = 0.80 so feet touch ground cleanly
    this.bodyPivot.position.set(0, 0.80, 0);
    this.root.add(this.bodyPivot);

    // Torso
    const torso = this.makePart(TORSO_GEO, 'body');
    torso.position.set(0, 0.30, 0);
    this.bodyPivot.add(torso);

    // Head pivot at top of torso
    this.headPivot.position.set(0, 0.77, 0);
    this.bodyPivot.add(this.headPivot);
    const head = this.makePart(HEAD_GEO, 'head');
    this.headPivot.add(head);

    // Boss glowing menacing eyes & ground aura
    if (opts.isBoss) {
      const eyeColor = opts.bossAccentColor ?? 0xff3b47;
      const eyeMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: eyeColor,
        emissiveIntensity: 2.2,
        roughness: 0.1,
      });
      const eyeL = new THREE.Mesh(EYE_GEO, eyeMat);
      eyeL.position.set(-0.085, 0.02, -0.21);
      eyeL.rotation.z = -0.22;
      const eyeR = new THREE.Mesh(EYE_GEO, eyeMat);
      eyeR.position.set(0.085, 0.02, -0.21);
      eyeR.rotation.z = 0.22;
      this.headPivot.add(eyeL, eyeR);

      const auraGeo = new THREE.RingGeometry(0.65, 0.92, 32);
      auraGeo.rotateX(-Math.PI / 2);
      const auraMat = new THREE.MeshBasicMaterial({
        color: eyeColor,
        transparent: true,
        opacity: 0.5,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      this.bossAura = new THREE.Mesh(auraGeo, auraMat);
      this.bossAura.position.y = 0.05;
      this.root.add(this.bossAura);
    }

    // Left Arm (seamless shoulder -> upper -> elbow -> lower -> hand)
    this.leftArmPivot.position.set(-0.18, 0.52, 0);
    this.bodyPivot.add(this.leftArmPivot);
    this.leftArmPivot.add(this.makePart(JOINT_GEO, 'arm'));
    const lUpper = this.makePart(UPPER_LIMB_GEO, 'arm');
    lUpper.position.set(0, -0.15, 0);
    this.leftArmPivot.add(lUpper);

    this.leftForearmPivot.position.set(0, -0.29, 0);
    this.leftArmPivot.add(this.leftForearmPivot);
    this.leftForearmPivot.add(this.makePart(JOINT_GEO, 'arm'));
    const lLower = this.makePart(LOWER_LIMB_GEO, 'arm');
    lLower.position.set(0, -0.15, 0);
    this.leftForearmPivot.add(lLower);
    const lHand = this.makePart(HAND_GEO, 'arm');
    lHand.position.set(0, -0.29, 0);
    this.leftForearmPivot.add(lHand);

    // Shield mount on left forearm
    this.shieldMount.position.set(-0.12, -0.18, -0.18);
    this.leftForearmPivot.add(this.shieldMount);
    if (opts.hasShield) {
      const shield = this.assets.cloneGear('boss_shield');
      shield.scale.setScalar(0.65);
      this.shieldMount.add(shield);
    }

    // Right Arm (Weapon Hand)
    this.rightArmPivot.position.set(0.18, 0.52, 0);
    this.bodyPivot.add(this.rightArmPivot);
    this.rightArmPivot.add(this.makePart(JOINT_GEO, 'arm'));
    const rUpper = this.makePart(UPPER_LIMB_GEO, 'arm');
    rUpper.position.set(0, -0.15, 0);
    this.rightArmPivot.add(rUpper);

    this.rightForearmPivot.position.set(0, -0.29, 0);
    this.rightArmPivot.add(this.rightForearmPivot);
    this.rightForearmPivot.add(this.makePart(JOINT_GEO, 'arm'));
    const rLower = this.makePart(LOWER_LIMB_GEO, 'arm');
    rLower.position.set(0, -0.15, 0);
    this.rightForearmPivot.add(rLower);
    const rHand = this.makePart(HAND_GEO, 'arm');
    rHand.position.set(0, -0.29, 0);
    this.rightForearmPivot.add(rHand);

    // Weapon Mount attached directly to right hand
    this.weaponMount.position.set(0, -0.29, -0.04);
    this.rightForearmPivot.add(this.weaponMount);

    // Left Leg (seamless hip -> thigh -> knee -> shin -> foot)
    this.leftLegPivot.position.set(-0.11, 0.04, 0);
    this.bodyPivot.add(this.leftLegPivot);
    this.leftLegPivot.add(this.makePart(JOINT_GEO, 'leg'));
    const lThigh = this.makePart(UPPER_LIMB_GEO, 'leg');
    lThigh.position.set(0, -0.18, 0);
    this.leftLegPivot.add(lThigh);

    this.leftShinPivot.position.set(0, -0.36, 0);
    this.leftLegPivot.add(this.leftShinPivot);
    this.leftShinPivot.add(this.makePart(JOINT_GEO, 'leg'));
    const lShin = this.makePart(LOWER_LIMB_GEO, 'leg');
    lShin.position.set(0, -0.18, 0);
    this.leftShinPivot.add(lShin);
    const lFoot = this.makePart(FOOT_GEO, 'leg');
    lFoot.position.set(0, -0.37, -0.05);
    this.leftShinPivot.add(lFoot);

    // Right Leg
    this.rightLegPivot.position.set(0.11, 0.04, 0);
    this.bodyPivot.add(this.rightLegPivot);
    this.rightLegPivot.add(this.makePart(JOINT_GEO, 'leg'));
    const rThigh = this.makePart(UPPER_LIMB_GEO, 'leg');
    rThigh.position.set(0, -0.18, 0);
    this.rightLegPivot.add(rThigh);

    this.rightShinPivot.position.set(0, -0.36, 0);
    this.rightLegPivot.add(this.rightShinPivot);
    this.rightShinPivot.add(this.makePart(JOINT_GEO, 'leg'));
    const rShin = this.makePart(LOWER_LIMB_GEO, 'leg');
    rShin.position.set(0, -0.18, 0);
    this.rightShinPivot.add(rShin);
    const rFoot = this.makePart(FOOT_GEO, 'leg');
    rFoot.position.set(0, -0.37, -0.05);
    this.rightShinPivot.add(rFoot);

    this.applyCosmetic(opts.cosmetic);
  }

  private makePart(geo: THREE.BufferGeometry, zone: HitZone): THREE.Mesh {
    const mesh = new THREE.Mesh(geo, this.bodyMaterial);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData.entityId = this.entityId;
    mesh.userData.hitZone = zone;
    this.hitMeshes.push(mesh);
    return mesh;
  }

  public applyCosmetic(cosmetic: SoldierCosmetic): void {
    this.bodyMaterial.color.setHex(cosmetic.bodyColor);
    if (this.helmetObj) {
      this.headPivot.remove(this.helmetObj);
      this.helmetObj = null;
    }
    if (cosmetic.helmetStyle !== 'none') {
      const h = this.assets.cloneGear('helmet', cosmetic.helmetColor);
      h.position.set(0, 0.02, 0);
      if (cosmetic.helmetStyle === 'heavy') h.scale.set(1.12, 1.15, 1.12);
      this.headPivot.add(h);
      this.helmetObj = h;
    }

    if (this.vestObj) {
      this.bodyPivot.remove(this.vestObj);
      this.vestObj = null;
    }
    if (cosmetic.hasVest) {
      const v = this.assets.cloneGear('vest', cosmetic.vestColor);
      v.position.set(0, 0.34, 0);
      this.bodyPivot.add(v);
      this.vestObj = v;
    }
  }

  public equipWeapon(weaponId: WeaponId, skinId: SkinId = 'tactical_black'): void {
    if (this.weaponObj) {
      this.weaponMount.remove(this.weaponObj);
      this.weaponObj = null;
    }
    const w = this.assets.cloneWeapon(weaponId, skinId);
    // Align weapon barrel straight forward along arm's -Y (world -Z when aimed) with optic upright
    w.rotation.set(-Math.PI * 0.5, 0, 0);
    w.position.set(0, -0.02, -0.04);
    this.weaponMount.add(w);
    this.weaponObj = w;
  }

  public getMuzzleWorldPosition(target = new THREE.Vector3()): THREE.Vector3 {
    this.weaponMount.updateWorldMatrix(true, false);
    target.set(0, -0.62, -0.08);
    return this.weaponMount.localToWorld(target);
  }

  public getHeadWorldPosition(target = new THREE.Vector3()): THREE.Vector3 {
    this.headPivot.updateWorldMatrix(true, false);
    return this.headPivot.getWorldPosition(target);
  }

  public triggerRecoil(amount = 0.25): void {
    this.recoilKick = Math.min(0.65, this.recoilKick + amount);
  }

  public triggerHitFlash(): void {
    this.hitFlash = 1.0;
  }

  public updateAnimation(
    dt: number,
    state: StickmanAnimState,
    moveSpeedRatio: number,
    aimPitch = 0
  ): void {
    this.animTime += dt;
    this.recoilKick = Math.max(0, this.recoilKick - dt * 4.5);

    if (this.hitFlash > 0) {
      this.hitFlash = Math.max(0, this.hitFlash - dt * 6.5);
      this.bodyMaterial.emissive.setHex(0xff2a3c);
      this.bodyMaterial.emissiveIntensity = this.hitFlash * 1.4;
    } else if (this.bodyMaterial.emissiveIntensity !== 0) {
      this.bodyMaterial.emissiveIntensity = 0;
    }

    if (this.bossAura) {
      this.bossAura.rotation.z += dt * 1.2;
      const pulse = 1 + Math.sin(this.animTime * 4) * 0.08;
      this.bossAura.scale.setScalar(pulse);
    }

    if (state === 'death') {
      this.deathProgress = Math.min(1, this.deathProgress + dt * 2.4);
      const ease = 1 - Math.pow(1 - this.deathProgress, 3);
      this.bodyPivot.position.y = 0.80 * (1 - ease * 0.82);
      this.bodyPivot.rotation.x = -ease * (Math.PI * 0.48);
      this.leftArmPivot.rotation.set(0.3 * ease, 0, -0.9 * ease);
      this.rightArmPivot.rotation.set(0.2 * ease, 0, 0.8 * ease);
      this.leftLegPivot.rotation.set(-0.2 * ease, 0, -0.2 * ease);
      this.rightLegPivot.rotation.set(0.2 * ease, 0, 0.2 * ease);
      return;
    }
    this.deathProgress = 0;

    const t = this.animTime;
    const isCrouch = state === 'crouch' || state === 'slide';
    const baseHipY = isCrouch ? 0.56 : 0.80;
    const strideFreq = state === 'sprint' ? 12.5 : state === 'run' ? 9.5 : 6.5;
    const strideAmp =
      state === 'sprint' ? 0.95 : state === 'run' ? 0.72 : state === 'walk' ? 0.42 : 0.0;

    const phase = t * strideFreq;
    const sinP = Math.sin(phase);
    const cosP = Math.cos(phase);

    // Torso bob & lean
    const bob = strideAmp > 0 ? Math.abs(sinP) * 0.055 * moveSpeedRatio : Math.sin(t * 2.4) * 0.015;
    this.bodyPivot.position.y = baseHipY + bob;
    this.bodyPivot.rotation.x =
      state === 'sprint' ? -0.18 : isCrouch ? -0.25 : state === 'hit' ? 0.24 : -0.04;
    this.bodyPivot.rotation.y = state === 'victory' ? Math.sin(t * 4) * 0.25 : 0;

    // Legs
    if (state === 'jump') {
      this.leftLegPivot.rotation.set(0.55, 0, 0);
      this.leftShinPivot.rotation.set(-0.75, 0, 0);
      this.rightLegPivot.rotation.set(-0.25, 0, 0);
      this.rightShinPivot.rotation.set(-0.55, 0, 0);
    } else if (isCrouch) {
      this.leftLegPivot.rotation.set(0.75 + sinP * 0.25 * moveSpeedRatio, 0, 0);
      this.leftShinPivot.rotation.set(-1.15, 0, 0);
      this.rightLegPivot.rotation.set(0.75 - sinP * 0.25 * moveSpeedRatio, 0, 0);
      this.rightShinPivot.rotation.set(-1.15, 0, 0);
    } else if (strideAmp > 0.05) {
      this.leftLegPivot.rotation.set(sinP * strideAmp, 0, 0);
      this.leftShinPivot.rotation.set(Math.min(0, -cosP * strideAmp * 0.95 - 0.15), 0, 0);
      this.rightLegPivot.rotation.set(-sinP * strideAmp, 0, 0);
      this.rightShinPivot.rotation.set(Math.min(0, cosP * strideAmp * 0.95 - 0.15), 0, 0);
    } else {
      this.leftLegPivot.rotation.set(0.04, 0, -0.04);
      this.leftShinPivot.rotation.set(-0.06, 0, 0);
      this.rightLegPivot.rotation.set(-0.04, 0, 0.04);
      this.rightShinPivot.rotation.set(-0.06, 0, 0);
    }

    // Arms & Weapon Aiming
    const pitchClamp = THREE.MathUtils.clamp(aimPitch, -0.7, 0.7);
    if (state === 'victory') {
      this.rightArmPivot.rotation.set(2.4 + Math.sin(t * 7) * 0.2, 0, 0.35);
      this.rightForearmPivot.rotation.set(0.3, 0, 0);
      this.leftArmPivot.rotation.set(2.4 - Math.sin(t * 7) * 0.2, 0, -0.35);
      this.leftForearmPivot.rotation.set(0.3, 0, 0);
    } else if (state === 'reload') {
      this.rightArmPivot.rotation.set(0.95 + Math.sin(t * 8) * 0.15, -0.25, 0);
      this.rightForearmPivot.rotation.set(0.85, 0, 0);
      this.leftArmPivot.rotation.set(1.0 + Math.cos(t * 10) * 0.35, 0.45, 0);
      this.leftForearmPivot.rotation.set(0.95, 0, 0);
    } else {
      // Tactical two-handed aim pose
      const sway = Math.sin(t * 2.2) * 0.025;
      this.rightArmPivot.rotation.set(1.38 + pitchClamp + this.recoilKick + sway, -0.08, 0.04);
      this.rightForearmPivot.rotation.set(0.18 + this.recoilKick * 0.35, 0, 0);

      this.leftArmPivot.rotation.set(1.22 + pitchClamp + this.recoilKick * 0.7, 0.42, -0.06);
      this.leftForearmPivot.rotation.set(0.45, 0.22, 0);
    }

    this.headPivot.rotation.set(pitchClamp * 0.45, 0, 0);
  }
}
