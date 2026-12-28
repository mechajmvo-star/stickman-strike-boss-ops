import * as THREE from 'three';
import type {
  BossArchetype,
  EnemyArchetype,
  SoldierCosmetic,
  StickmanAnimState,
  WeaponId,
} from '../types';
import type { AssetLibrary } from './assets';
import { StickmanRig } from './stickman';

export interface Combatant {
  id: string;
  name: string;
  team: 'ally' | 'enemy' | 'ffa';
  isBoss: boolean;
  archetype?: EnemyArchetype;
  bossArchetype?: BossArchetype;
  rig: StickmanRig;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  yaw: number;
  hp: number;
  maxHp: number;
  damage: number;
  speed: number;
  fireCooldown: number;
  fireRate: number;
  weaponId: WeaponId;
  alive: boolean;
  deathTimer: number;
  slowTimer: number;
  aiState: 'patrol' | 'chase' | 'strafe' | 'cover' | 'reload';
  aiTimer: number;
  strafeDir: number;
  ammo: number;
  maxAmmo: number;
  bossPhase: number;
  bossSpecialTimer: number;
  bossTelegraphTimer: number;
  score: number;
  xpReward: number;
  coinReward: number;
  labelEl: HTMLDivElement | null;
}

const ARCHETYPE_CFG: Record<
  EnemyArchetype,
  {
    name: string;
    hp: number;
    speed: number;
    dmg: number;
    rate: number;
    weapon: WeaponId;
    cosmetic: SoldierCosmetic;
    xp: number;
    coins: number;
  }
> = {
  normal: {
    name: 'Trooper',
    hp: 75,
    speed: 4.5,
    dmg: 8,
    rate: 2.2,
    weapon: 'assault_rifle',
    cosmetic: { bodyColor: 0x111318, helmetStyle: 'none', helmetColor: 0x444444, vestColor: 0x333333, hasVest: false },
    xp: 25,
    coins: 18,
  },
  fast: {
    name: 'Rusher',
    hp: 60,
    speed: 6.8,
    dmg: 7,
    rate: 3.4,
    weapon: 'smg',
    cosmetic: { bodyColor: 0x181014, helmetStyle: 'tactical', helmetColor: 0xd93838, vestColor: 0x2a1e22, hasVest: false },
    xp: 32,
    coins: 22,
  },
  armored: {
    name: 'Armored Guard',
    hp: 155,
    speed: 3.6,
    dmg: 12,
    rate: 1.8,
    weapon: 'shotgun',
    cosmetic: { bodyColor: 0x111318, helmetStyle: 'heavy', helmetColor: 0x455568, vestColor: 0x344252, hasVest: true },
    xp: 45,
    coins: 30,
  },
  sniper: {
    name: 'Marksman',
    hp: 70,
    speed: 4.1,
    dmg: 22,
    rate: 0.75,
    weapon: 'sniper',
    cosmetic: { bodyColor: 0x12161c, helmetStyle: 'tactical', helmetColor: 0x4b5d3b, vestColor: 0x39472c, hasVest: true },
    xp: 48,
    coins: 32,
  },
  heavy: {
    name: 'Heavy Gunner',
    hp: 190,
    speed: 3.2,
    dmg: 11,
    rate: 4.5,
    weapon: 'lmg',
    cosmetic: { bodyColor: 0x141214, helmetStyle: 'heavy', helmetColor: 0xc97b28, vestColor: 0x4a3420, hasVest: true },
    xp: 55,
    coins: 38,
  },
  elite: {
    name: 'Elite Spec-Ops',
    hp: 145,
    speed: 5.5,
    dmg: 14,
    rate: 3.2,
    weapon: 'plasma_rifle',
    cosmetic: { bodyColor: 0x0d121a, helmetStyle: 'heavy', helmetColor: 0x189ad3, vestColor: 0x182a3d, hasVest: true },
    xp: 65,
    coins: 45,
  },
  commander: {
    name: 'Enemy Commander',
    hp: 240,
    speed: 5.0,
    dmg: 16,
    rate: 3.6,
    weapon: 'assault_rifle',
    cosmetic: { bodyColor: 0x1a0d10, helmetStyle: 'heavy', helmetColor: 0xe6b83a, vestColor: 0x5c1820, hasVest: true },
    xp: 85,
    coins: 60,
  },
};

export function createEnemyCombatant(
  id: string,
  archetype: EnemyArchetype,
  pos: THREE.Vector3,
  levelScale: number,
  team: 'ally' | 'enemy' | 'ffa',
  assets: AssetLibrary,
  customName?: string
): Combatant {
  const cfg = ARCHETYPE_CFG[archetype];
  const cosmetic: SoldierCosmetic =
    team === 'ally'
      ? { bodyColor: 0x11151d, helmetStyle: 'tactical', helmetColor: 0x2e86de, vestColor: 0x234c75, hasVest: true }
      : { ...cfg.cosmetic };

  const rig = new StickmanRig({
    entityId: id,
    cosmetic,
    scale: archetype === 'heavy' || archetype === 'commander' ? 1.12 : 1.0,
    assets,
  });
  rig.equipWeapon(cfg.weapon, team === 'ally' ? 'blue_neon' : 'tactical_black');
  rig.root.position.copy(pos);

  const hp = Math.round(cfg.hp * (1 + (levelScale - 1) * 0.1));
  return {
    id,
    name: customName || cfg.name,
    team,
    isBoss: false,
    archetype,
    rig,
    position: pos.clone(),
    velocity: new THREE.Vector3(),
    yaw: 0,
    hp,
    maxHp: hp,
    damage: Math.round(cfg.dmg * (1 + (levelScale - 1) * 0.06)),
    speed: cfg.speed,
    fireCooldown: 0.7 + Math.random() * 0.8,
    fireRate: cfg.rate,
    weaponId: cfg.weapon,
    alive: true,
    deathTimer: 0,
    slowTimer: 0,
    aiState: 'chase',
    aiTimer: 1.5 + Math.random() * 2,
    strafeDir: Math.random() < 0.5 ? 1 : -1,
    ammo: 18,
    maxAmmo: 18,
    bossPhase: 1,
    bossSpecialTimer: 5,
    bossTelegraphTimer: 0,
    score: 0,
    xpReward: cfg.xp,
    coinReward: cfg.coins,
    labelEl: null,
  };
}

export function createBossCombatant(
  id: string,
  bossInfo: {
    archetype: BossArchetype;
    name: string;
    hp: number;
    damage: number;
    speed: number;
    scale: number;
    accentColor: number;
  },
  pos: THREE.Vector3,
  assets: AssetLibrary
): Combatant {
  const weaponMap: Record<BossArchetype, WeaponId> = {
    melee_giant: 'shotgun',
    fast_ranged: 'smg',
    shield_titan: 'lmg',
    sniper_boss: 'sniper',
    heavy_boss: 'lmg',
    final_boss: 'plasma_rifle',
  };
  const weapon = weaponMap[bossInfo.archetype];
  const rig = new StickmanRig({
    entityId: id,
    cosmetic: {
      bodyColor: 0x0b0c10,
      helmetStyle: 'heavy',
      helmetColor: bossInfo.accentColor,
      vestColor: 0x20242c,
      hasVest: true,
    },
    scale: bossInfo.scale,
    isBoss: true,
    bossAccentColor: bossInfo.accentColor,
    hasShield: bossInfo.archetype === 'shield_titan',
    assets,
  });
  rig.equipWeapon(weapon, 'legendary');
  rig.root.position.copy(pos);

  return {
    id,
    name: bossInfo.name,
    team: 'enemy',
    isBoss: true,
    bossArchetype: bossInfo.archetype,
    rig,
    position: pos.clone(),
    velocity: new THREE.Vector3(),
    yaw: 0,
    hp: bossInfo.hp,
    maxHp: bossInfo.hp,
    damage: bossInfo.damage,
    speed: bossInfo.speed,
    fireCooldown: 1.2,
    fireRate: bossInfo.archetype === 'sniper_boss' ? 0.9 : 3.2,
    weaponId: weapon,
    alive: true,
    deathTimer: 0,
    slowTimer: 0,
    aiState: 'chase',
    aiTimer: 2.5,
    strafeDir: 1,
    ammo: 40,
    maxAmmo: 40,
    bossPhase: 1,
    bossSpecialTimer: 6.5,
    bossTelegraphTimer: 0,
    score: 0,
    xpReward: 260,
    coinReward: 220,
    labelEl: null,
  };
}

export function getAnimStateForCombatant(c: Combatant, speedRatio: number): StickmanAnimState {
  if (!c.alive) return 'death';
  if (c.aiState === 'reload') return 'reload';
  if (speedRatio > 0.7) return 'sprint';
  if (speedRatio > 0.15) return 'run';
  return 'idle';
}
