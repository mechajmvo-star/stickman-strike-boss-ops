import type { SkinId, UpgradeStatKey, WeaponDef, WeaponId, WeaponSkinDef, WeaponUpgradeLevels } from '../types';

export const WEAPON_LIST: WeaponDef[] = [
  {
    id: 'pistol',
    name: 'M9 TACTICAL PISTOL',
    slot: 1,
    unlockCost: 0,
    damage: 24,
    fireRate: 4.8,
    reloadTime: 1.25,
    magSize: 15,
    reserveAmmo: 90,
    spread: 0.014,
    recoil: 0.022,
    critMult: 2.4,
    range: 75,
    pellets: 1,
    auto: false,
    zoomFov: 56,
    tracerColor: 0xffd166,
  },
  {
    id: 'assault_rifle',
    name: 'M416 ASSAULT RIFLE',
    slot: 2,
    unlockCost: 0,
    damage: 28,
    fireRate: 9.2,
    reloadTime: 1.7,
    magSize: 30,
    reserveAmmo: 150,
    spread: 0.018,
    recoil: 0.018,
    critMult: 2.3,
    range: 110,
    pellets: 1,
    auto: true,
    zoomFov: 48,
    tracerColor: 0xffb347,
  },
  {
    id: 'smg',
    name: 'VECTOR-9 SMG',
    slot: 3,
    unlockCost: 180,
    damage: 19,
    fireRate: 14.5,
    reloadTime: 1.4,
    magSize: 36,
    reserveAmmo: 180,
    spread: 0.028,
    recoil: 0.014,
    critMult: 2.0,
    range: 70,
    pellets: 1,
    auto: true,
    zoomFov: 54,
    tracerColor: 0xffe066,
  },
  {
    id: 'shotgun',
    name: 'M870 BREACHER SHOTGUN',
    slot: 4,
    unlockCost: 300,
    damage: 18,
    fireRate: 1.5,
    reloadTime: 2.1,
    magSize: 8,
    reserveAmmo: 48,
    spread: 0.068,
    recoil: 0.055,
    critMult: 1.85,
    range: 42,
    pellets: 7,
    auto: false,
    zoomFov: 58,
    tracerColor: 0xff7b29,
  },
  {
    id: 'sniper',
    name: 'AWP PHANTOM SNIPER',
    slot: 5,
    unlockCost: 450,
    damage: 98,
    fireRate: 0.9,
    reloadTime: 2.4,
    magSize: 6,
    reserveAmmo: 36,
    spread: 0.002,
    recoil: 0.065,
    critMult: 3.1,
    range: 200,
    pellets: 1,
    auto: false,
    zoomFov: 20,
    isSniper: true,
    tracerColor: 0x7ce2ff,
  },
  {
    id: 'lmg',
    name: 'M249 TITAN LMG',
    slot: 6,
    unlockCost: 650,
    damage: 32,
    fireRate: 10.5,
    reloadTime: 2.8,
    magSize: 75,
    reserveAmmo: 225,
    spread: 0.032,
    recoil: 0.025,
    critMult: 2.1,
    range: 120,
    pellets: 1,
    auto: true,
    zoomFov: 50,
    tracerColor: 0xff9f1c,
  },
  {
    id: 'plasma_rifle',
    name: 'X-99 PLASMA PULSE',
    slot: 7,
    unlockCost: 950,
    damage: 44,
    fireRate: 7.5,
    reloadTime: 1.6,
    magSize: 40,
    reserveAmmo: 200,
    spread: 0.01,
    recoil: 0.012,
    critMult: 2.6,
    range: 150,
    pellets: 1,
    auto: true,
    zoomFov: 44,
    isPlasma: true,
    tracerColor: 0x34d8ff,
  },
];

export const WEAPONS_BY_ID: Record<WeaponId, WeaponDef> = Object.fromEntries(
  WEAPON_LIST.map((w) => [w.id, w])
) as Record<WeaponId, WeaponDef>;

export const WEAPON_SKINS: WeaponSkinDef[] = [
  { id: 'tactical_black', name: 'Tactical Black', cost: 0, color: 0x20252d, metalness: 0.55, roughness: 0.42 },
  { id: 'camo', name: 'Military Camo', cost: 120, color: 0x4b5d3b, metalness: 0.25, roughness: 0.65 },
  { id: 'red_fire', name: 'Red Fire', cost: 220, color: 0xc92a2a, metalness: 0.5, roughness: 0.35, emissive: 0x4a0808, emissiveIntensity: 0.5 },
  { id: 'blue_neon', name: 'Blue Neon', cost: 280, color: 0x123456, metalness: 0.65, roughness: 0.28, emissive: 0x00b4ff, emissiveIntensity: 0.75 },
  { id: 'gold', name: 'Solid Gold', cost: 400, color: 0xe6b83a, metalness: 0.88, roughness: 0.2 },
  { id: 'diamond', name: 'Diamond Alloy', cost: 600, color: 0xbef2ff, metalness: 0.92, roughness: 0.14, emissive: 0x2c6e85, emissiveIntensity: 0.35 },
  { id: 'legendary', name: 'Legendary Core', cost: 850, color: 0xff6b2b, metalness: 0.8, roughness: 0.2, emissive: 0xff3b00, emissiveIntensity: 0.9, animated: true },
];

export const SKINS_BY_ID: Record<SkinId, WeaponSkinDef> = Object.fromEntries(
  WEAPON_SKINS.map((s) => [s.id, s])
) as Record<SkinId, WeaponSkinDef>;

export const UPGRADE_LABELS: Record<UpgradeStatKey, string> = {
  damage: 'Damage',
  fireRate: 'Fire Rate',
  reloadSpeed: 'Reload Speed',
  magazine: 'Magazine Size',
  accuracy: 'Accuracy',
  recoil: 'Recoil Control',
  critDamage: 'Critical Damage',
  range: 'Effective Range',
};

export function createDefaultUpgrades(): WeaponUpgradeLevels {
  return {
    damage: 1,
    fireRate: 1,
    reloadSpeed: 1,
    magazine: 1,
    accuracy: 1,
    recoil: 1,
    critDamage: 1,
    range: 1,
  };
}

export function getUpgradeCost(currentLevel: number): { coins: number; parts: number } {
  return {
    coins: Math.round(55 + currentLevel * 38 + currentLevel * currentLevel * 6),
    parts: Math.max(1, Math.floor(currentLevel * 0.75)),
  };
}

export function getEffectiveWeaponStats(id: WeaponId, upg: WeaponUpgradeLevels): WeaponDef {
  const base = WEAPONS_BY_ID[id];
  const l = (k: UpgradeStatKey) => Math.max(0, Math.min(19, (upg[k] || 1) - 1));
  return {
    ...base,
    damage: Math.round(base.damage * (1 + l('damage') * 0.085)),
    fireRate: Number((base.fireRate * (1 + l('fireRate') * 0.035)).toFixed(2)),
    reloadTime: Number(Math.max(0.55, base.reloadTime * (1 - l('reloadSpeed') * 0.028)).toFixed(2)),
    magSize: Math.round(base.magSize * (1 + l('magazine') * 0.06)),
    spread: Math.max(0.001, base.spread * (1 - l('accuracy') * 0.032)),
    recoil: Math.max(0.004, base.recoil * (1 - l('recoil') * 0.032)),
    critMult: Number((base.critMult + l('critDamage') * 0.09).toFixed(2)),
    range: Math.round(base.range * (1 + l('range') * 0.045)),
  };
}
