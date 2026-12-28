export type GameScreen = 'title' | 'playing' | 'gameover';

export type GameMode = 'campaign' | 'boss' | 'tdm' | 'ffa' | 'coop_boss' | 'survival';

export type WeaponId =
  | 'pistol'
  | 'assault_rifle'
  | 'smg'
  | 'sniper'
  | 'shotgun'
  | 'lmg'
  | 'plasma_rifle';

export type SkinId =
  | 'tactical_black'
  | 'gold'
  | 'red_fire'
  | 'blue_neon'
  | 'camo'
  | 'diamond'
  | 'legendary';

export type UpgradeStatKey =
  | 'damage'
  | 'fireRate'
  | 'reloadSpeed'
  | 'magazine'
  | 'accuracy'
  | 'recoil'
  | 'critDamage'
  | 'range';

export type GraphicsQuality = 'low' | 'medium' | 'high' | 'ultra';

export type EnemyArchetype =
  | 'normal'
  | 'fast'
  | 'armored'
  | 'sniper'
  | 'heavy'
  | 'elite'
  | 'commander';

export type BossArchetype =
  | 'melee_giant'
  | 'fast_ranged'
  | 'shield_titan'
  | 'sniper_boss'
  | 'heavy_boss'
  | 'final_boss';

export type StickmanAnimState =
  | 'idle'
  | 'walk'
  | 'run'
  | 'sprint'
  | 'jump'
  | 'crouch'
  | 'slide'
  | 'shoot'
  | 'reload'
  | 'hit'
  | 'death'
  | 'victory';

export type HitZone = 'head' | 'body' | 'arm' | 'leg';

export interface WeaponDef {
  id: WeaponId;
  name: string;
  slot: number;
  unlockCost: number;
  damage: number;
  fireRate: number; // shots per second
  reloadTime: number; // seconds
  magSize: number;
  reserveAmmo: number;
  spread: number; // radians
  recoil: number;
  critMult: number;
  range: number;
  pellets: number;
  auto: boolean;
  zoomFov: number;
  isSniper?: boolean;
  isPlasma?: boolean;
  tracerColor: number;
}

export interface WeaponSkinDef {
  id: SkinId;
  name: string;
  cost: number;
  color: number;
  metalness: number;
  roughness: number;
  emissive?: number;
  emissiveIntensity?: number;
  animated?: boolean;
}

export interface SoldierCosmetic {
  bodyColor: number;
  helmetStyle: 'none' | 'tactical' | 'heavy';
  helmetColor: number;
  vestColor: number;
  hasVest: boolean;
}

export interface WeaponUpgradeLevels {
  damage: number;
  fireRate: number;
  reloadSpeed: number;
  magazine: number;
  accuracy: number;
  recoil: number;
  critDamage: number;
  range: number;
}

export interface PlayerSaveData {
  schemaVersion: number;
  playerName: string;
  playerId: string;
  level: number;
  xp: number;
  coins: number;
  parts: number;
  campaignLevel: number;
  totalKills: number;
  totalHeadshots: number;
  bossVictories: number;
  unlockedWeapons: WeaponId[];
  equippedWeapon: WeaponId;
  weaponUpgrades: Record<WeaponId, WeaponUpgradeLevels>;
  unlockedSkins: SkinId[];
  weaponSkins: Record<WeaponId, SkinId>;
  soldier: SoldierCosmetic;
  lastDailyClaim: string;
  dailyStreak: number;
  settings: {
    graphics: GraphicsQuality;
    fpsCap: 30 | 60 | 90;
    bgmVolume: number;
    sfxVolume: number;
    vibration: boolean;
    sensitivity: number;
  };
}

export interface MapDef {
  id: string;
  name: string;
  subtitle: string;
  skyTop: number;
  skyHorizon: number;
  skyGround: number;
  fogColor: number;
  fogNear: number;
  fogFar: number;
  groundTint: number;
  wallTint: number;
  accentTint: number;
  sunColor: number;
  sunIntensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  arenaSize: number;
  layoutSeed: number;
}

export interface GameHandle {
  state: {
    screen: GameScreen;
    mode: GameMode;
    score: number;
    lives: number;
    hp: number;
    armor: number;
    kills: number;
    headshots: number;
    enemiesRemaining: number;
    bossActive: boolean;
    bossHp: number;
    campaignLevel: number;
    weapon: WeaponId;
    ammo: number;
    player: { x: number; y: number; z: number };
  };
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  startMode(mode: GameMode): void;
}

declare global {
  interface Window {
    game?: GameHandle;
  }
}
