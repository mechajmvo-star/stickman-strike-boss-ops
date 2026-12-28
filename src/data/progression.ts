import { loadState, saveState } from '@pillowfort/web-kit/platform';
import type { BossArchetype, PlayerSaveData, WeaponId, WeaponUpgradeLevels } from '../types';
import { createDefaultUpgrades, WEAPON_LIST } from './weapons';

const SAVE_KEY = 'stickman_strike_save_v1';

export function createDefaultSave(): PlayerSaveData {
  const upgrades = {} as Record<WeaponId, WeaponUpgradeLevels>;
  const skins = {} as Record<WeaponId, 'tactical_black'>;
  for (const w of WEAPON_LIST) {
    upgrades[w.id] = createDefaultUpgrades();
    skins[w.id] = 'tactical_black';
  }
  return {
    schemaVersion: 1,
    playerName: 'STRIKER-01',
    playerId: 'OP-' + Math.floor(1000 + Math.random() * 9000),
    level: 1,
    xp: 0,
    coins: 250,
    parts: 15,
    campaignLevel: 1,
    totalKills: 0,
    totalHeadshots: 0,
    bossVictories: 0,
    unlockedWeapons: ['pistol', 'assault_rifle'],
    equippedWeapon: 'assault_rifle',
    weaponUpgrades: upgrades,
    unlockedSkins: ['tactical_black'],
    weaponSkins: skins,
    soldier: {
      bodyColor: 0x111318,
      helmetStyle: 'tactical',
      helmetColor: 0x2f6cb0,
      vestColor: 0x2a313c,
      hasVest: true,
    },
    lastDailyClaim: '',
    dailyStreak: 0,
    settings: {
      graphics: 'high',
      fpsCap: 60,
      bgmVolume: 0.45,
      sfxVolume: 0.75,
      vibration: true,
      sensitivity: 1.0,
    },
  };
}

export async function loadPlayerSave(): Promise<PlayerSaveData> {
  const def = createDefaultSave();
  const raw = await loadState<Partial<PlayerSaveData> | null>(SAVE_KEY, null);
  if (!raw || typeof raw !== 'object') return def;

  const merged: PlayerSaveData = {
    ...def,
    ...raw,
    level: Number.isFinite(raw.level) && (raw.level as number) >= 1 ? (raw.level as number) : def.level,
    xp: Number.isFinite(raw.xp) ? (raw.xp as number) : def.xp,
    coins: Number.isFinite(raw.coins) ? (raw.coins as number) : def.coins,
    parts: Number.isFinite(raw.parts) ? (raw.parts as number) : def.parts,
    campaignLevel: Number.isFinite(raw.campaignLevel) && (raw.campaignLevel as number) >= 1 ? (raw.campaignLevel as number) : 1,
    unlockedWeapons: Array.isArray(raw.unlockedWeapons) && raw.unlockedWeapons.length > 0 ? raw.unlockedWeapons : def.unlockedWeapons,
    unlockedSkins: Array.isArray(raw.unlockedSkins) && raw.unlockedSkins.length > 0 ? raw.unlockedSkins : def.unlockedSkins,
    weaponUpgrades: { ...def.weaponUpgrades, ...(raw.weaponUpgrades || {}) },
    weaponSkins: { ...def.weaponSkins, ...(raw.weaponSkins || {}) },
    soldier: { ...def.soldier, ...(raw.soldier || {}) },
    settings: { ...def.settings, ...(raw.settings || {}) },
  };
  return merged;
}

export async function persistPlayerSave(data: PlayerSaveData): Promise<void> {
  await saveState(SAVE_KEY, data);
}

export function xpForNextLevel(level: number): number {
  return Math.round(120 + level * 85 + level * level * 12);
}

export function addPlayerXp(save: PlayerSaveData, amount: number): boolean {
  save.xp += amount;
  let leveledUp = false;
  while (save.xp >= xpForNextLevel(save.level)) {
    save.xp -= xpForNextLevel(save.level);
    save.level += 1;
    save.coins += 75 + save.level * 10;
    save.parts += 4;
    leveledUp = true;
  }
  return leveledUp;
}

export function getPlayerRank(level: number): string {
  if (level >= 50) return 'SUPREME COMMANDER';
  if (level >= 35) return 'TITAN SLAYER';
  if (level >= 25) return 'ELITE COLONEL';
  if (level >= 15) return 'STRIKE CAPTAIN';
  if (level >= 8) return 'TACTICAL SERGEANT';
  if (level >= 4) return 'FIELD CORPORAL';
  return 'OPERATIVE RECRUIT';
}

export function getBossForLevel(level: number): {
  archetype: BossArchetype;
  name: string;
  hp: number;
  damage: number;
  speed: number;
  scale: number;
  accentColor: number;
} {
  const tier = Math.max(1, Math.floor(level / 5));
  const scaleMult = 1 + (level - 5) * 0.055;
  if (level <= 5) {
    return {
      archetype: 'melee_giant',
      name: 'IRON CRUSHER (MINI-BOSS)',
      hp: Math.round(750 * Math.max(1, scaleMult)),
      damage: 24,
      speed: 5.4,
      scale: 2.15,
      accentColor: 0xff3b47,
    };
  }
  if (level <= 10) {
    return {
      archetype: 'fast_ranged',
      name: 'PHANTOM STALKER BOSS',
      hp: Math.round(1150 * scaleMult),
      damage: 22,
      speed: 7.2,
      scale: 2.25,
      accentColor: 0x34d8ff,
    };
  }
  if (level <= 15) {
    return {
      archetype: 'shield_titan',
      name: 'AEGIS SHIELD TITAN',
      hp: Math.round(1650 * scaleMult),
      damage: 28,
      speed: 4.8,
      scale: 2.45,
      accentColor: 0xff9c2a,
    };
  }
  if (level <= 20) {
    return {
      archetype: 'sniper_boss',
      name: 'DEADEYE OVERLORD',
      hp: Math.round(1900 * scaleMult),
      damage: 42,
      speed: 5.8,
      scale: 2.35,
      accentColor: 0xc55eff,
    };
  }
  if (level <= 40) {
    return {
      archetype: 'heavy_boss',
      name: `WARMACHINE MK-${tier}`,
      hp: Math.round(2500 * scaleMult),
      damage: 34,
      speed: 5.2,
      scale: 2.6,
      accentColor: 0xff6229,
    };
  }
  return {
    archetype: 'final_boss',
    name: `OMEGA TITAN LV.${level}`,
    hp: Math.round(3600 * scaleMult),
    damage: 40,
    speed: 6.2,
    scale: 2.85,
    accentColor: 0xff1e42,
  };
}
