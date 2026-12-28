// src/main.ts
import * as THREE6 from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

// ../opt/pillowfort/web-kit/platform.ts
var HOST_STORAGE_TIMEOUT_MS = 2e3;
var timedOutStorages = /* @__PURE__ */ new WeakSet();
function getPillowfort() {
  return globalThis.pillowfort;
}
function callHostStorage(storage, fn) {
  if (timedOutStorages.has(storage)) {
    return Promise.reject(new Error("Host storage timed out"));
  }
  return new Promise((resolve, reject) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      timedOutStorages.add(storage);
      console.warn(
        "[web-kit] host storage timed out; falling back to localStorage for this session."
      );
      reject(new Error("Host storage timed out"));
    }, HOST_STORAGE_TIMEOUT_MS);
    Promise.resolve().then(fn).then(
      (value) => {
        clearTimeout(timer);
        if (!settled) {
          settled = true;
          resolve(value);
        }
      },
      (err) => {
        clearTimeout(timer);
        if (!settled) {
          settled = true;
          reject(err);
        }
      }
    );
  });
}
function readLocalStorage(key, defaultValue) {
  try {
    const raw = globalThis.localStorage?.getItem(key);
    if (raw === null || raw === void 0) return defaultValue;
    return JSON.parse(raw);
  } catch {
    return defaultValue;
  }
}
function writeLocalStorage(key, value) {
  try {
    if (value === void 0) {
      globalThis.localStorage?.removeItem(key);
      return;
    }
    const serialized = JSON.stringify(value);
    if (serialized !== void 0) {
      globalThis.localStorage?.setItem(key, serialized);
    }
  } catch {
  }
}
async function loadState(key, defaultValue) {
  const storage = getPillowfort()?.storage;
  if (storage?.get) {
    try {
      const value = await callHostStorage(
        storage,
        () => storage.get(key, defaultValue)
      );
      return value === null || value === void 0 ? defaultValue : value;
    } catch {
    }
  }
  return readLocalStorage(key, defaultValue);
}
async function saveState(key, value) {
  const storage = getPillowfort()?.storage;
  if (storage?.set) {
    try {
      return await callHostStorage(storage, () => storage.set(key, value));
    } catch {
    }
  }
  writeLocalStorage(key, value);
  return value;
}
function mirrorAutoSaveToLocalStorage(data, options) {
  if (data === void 0 || data === null) return;
  if (options.key) {
    writeLocalStorage(options.key, data);
  } else if (typeof data === "object" && !Array.isArray(data)) {
    for (const [k, v] of Object.entries(data)) {
      if (v !== void 0) writeLocalStorage(k, v);
    }
  }
}
async function persistAutoSaveResult(data, options) {
  if (data === void 0 || data === null) return;
  if (options.key) {
    await saveState(options.key, data);
  } else if (typeof data === "object" && !Array.isArray(data)) {
    await Promise.all(
      Object.entries(data).filter(([, v]) => v !== void 0).map(([k, v]) => saveState(k, v))
    );
  }
}
function registerAutoSave(callback, options = {}) {
  const storage = getPillowfort()?.storage;
  if (storage?.onAutoSave && !timedOutStorages.has(storage)) {
    return storage.onAutoSave(async (reason) => {
      const data = await callback(reason);
      if (timedOutStorages.has(storage)) {
        await persistAutoSaveResult(data, options);
        return void 0;
      }
      mirrorAutoSaveToLocalStorage(data, options);
      return data;
    }, options);
  }
  let disposed = false;
  const run = async (reason) => {
    if (disposed) return;
    try {
      const data = await callback(reason);
      await persistAutoSaveResult(data, options);
    } catch (error) {
      console.error("[web-kit] auto-save:", error);
    }
  };
  const abort = new AbortController();
  const listenerOpts = { signal: abort.signal };
  const doc = globalThis.document;
  const win = globalThis.window;
  doc?.addEventListener(
    "visibilitychange",
    () => {
      if (doc?.visibilityState === "hidden") void run("visibilitychange");
    },
    listenerOpts
  );
  win?.addEventListener("pagehide", () => void run("pagehide"), listenerOpts);
  const rawInterval = options.intervalMs ?? 1e4;
  let timer = null;
  if (Number.isFinite(rawInterval) && rawInterval > 0) {
    const clampedMs = Math.max(1e3, rawInterval);
    timer = setInterval(() => void run("interval"), clampedMs);
  }
  return () => {
    disposed = true;
    abort.abort();
    if (timer !== null) clearInterval(timer);
  };
}

// src/data/maps.ts
var MAPS = [
  {
    id: "training_ground",
    name: "Military Training Ground",
    subtitle: "Modular concrete block course & killhouse",
    skyTop: 1990840,
    skyHorizon: 10212095,
    skyGround: 6451328,
    fogColor: 10406120,
    fogNear: 48,
    fogFar: 135,
    groundTint: 13949406,
    wallTint: 12765390,
    accentTint: 15108654,
    sunColor: 16774624,
    sunIntensity: 2.8,
    hemiSky: 10473727,
    hemiGround: 6120556,
    hemiIntensity: 1.35,
    arenaSize: 64,
    layoutSeed: 1
  },
  {
    id: "abandoned_city",
    name: "Abandoned City",
    subtitle: "Urban concrete ruins & sniper towers",
    skyTop: 3886438,
    skyHorizon: 11976393,
    skyGround: 4541010,
    fogColor: 10397620,
    fogNear: 40,
    fogFar: 120,
    groundTint: 9409690,
    wallTint: 10788501,
    accentTint: 13191736,
    sunColor: 16770764,
    sunIntensity: 2.3,
    hemiSky: 11453144,
    hemiGround: 4869460,
    hemiIntensity: 1.25,
    arenaSize: 68,
    layoutSeed: 2
  },
  {
    id: "dark_forest",
    name: "Dark Forest Outpost",
    subtitle: "Moonlit tactical compound in pine woods",
    skyTop: 990517,
    skyHorizon: 2770278,
    skyGround: 1582366,
    fogColor: 2374484,
    fogNear: 34,
    fogFar: 112,
    groundTint: 4940619,
    wallTint: 6056048,
    accentTint: 3463423,
    sunColor: 10406655,
    sunIntensity: 2,
    hemiSky: 7248072,
    hemiGround: 2898990,
    hemiIntensity: 1.25,
    arenaSize: 68,
    layoutSeed: 3
  },
  {
    id: "desert_base",
    name: "Desert Military Base",
    subtitle: "Sun-baked sandstone bunker & fuel depot",
    skyTop: 2783428,
    skyHorizon: 16043936,
    skyGround: 10386772,
    fogColor: 15254678,
    fogNear: 46,
    fogFar: 138,
    groundTint: 14268546,
    wallTint: 13083506,
    accentTint: 14239803,
    sunColor: 16771522,
    sunIntensity: 3,
    hemiSky: 16769720,
    hemiGround: 9071944,
    hemiIntensity: 1.4,
    arenaSize: 70,
    layoutSeed: 4
  },
  {
    id: "mountain_battlefield",
    name: "Mountain Battlefield",
    subtitle: "High-altitude snow & basalt fortification",
    skyTop: 1789068,
    skyHorizon: 13362170,
    skyGround: 5991554,
    fogColor: 12638962,
    fogNear: 42,
    fogFar: 128,
    groundTint: 14477554,
    wallTint: 7240586,
    accentTint: 16743209,
    sunColor: 15923199,
    sunIntensity: 2.7,
    hemiSky: 13099775,
    hemiGround: 5398899,
    hemiIntensity: 1.45,
    arenaSize: 70,
    layoutSeed: 5
  },
  {
    id: "secret_lab",
    name: "Underground Secret Lab",
    subtitle: "Neon-lit cyber containment facility",
    skyTop: 726568,
    skyHorizon: 1915742,
    skyGround: 1120806,
    fogColor: 1453383,
    fogNear: 35,
    fogFar: 110,
    groundTint: 5070192,
    wallTint: 7373721,
    accentTint: 58879,
    sunColor: 11921151,
    sunIntensity: 2.2,
    hemiSky: 7977190,
    hemiGround: 2899023,
    hemiIntensity: 1.35,
    arenaSize: 64,
    layoutSeed: 6
  },
  {
    id: "industrial_factory",
    name: "Industrial Factory",
    subtitle: "Heavy steel foundry & crane walkways",
    skyTop: 3877930,
    skyHorizon: 12088916,
    skyGround: 4010800,
    fogColor: 10052939,
    fogNear: 40,
    fogFar: 120,
    groundTint: 7040885,
    wallTint: 8219489,
    accentTint: 16751658,
    sunColor: 16762772,
    sunIntensity: 2.5,
    hemiSky: 14395010,
    hemiGround: 4537658,
    hemiIntensity: 1.3,
    arenaSize: 68,
    layoutSeed: 7
  },
  {
    id: "boss_arena",
    name: "Titan Boss Arena",
    subtitle: "Colossal monolithic crucible under stormlight",
    skyTop: 725025,
    skyHorizon: 3557998,
    skyGround: 1448484,
    fogColor: 2437965,
    fogNear: 44,
    fogFar: 132,
    groundTint: 6055541,
    wallTint: 8819366,
    accentTint: 16726855,
    sunColor: 13952767,
    sunIntensity: 2.5,
    hemiSky: 9090280,
    hemiGround: 2830912,
    hemiIntensity: 1.4,
    arenaSize: 72,
    layoutSeed: 8
  }
];

// src/data/weapons.ts
var WEAPON_LIST = [
  {
    id: "pistol",
    name: "M9 TACTICAL PISTOL",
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
    tracerColor: 16765286
  },
  {
    id: "assault_rifle",
    name: "M416 ASSAULT RIFLE",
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
    tracerColor: 16757575
  },
  {
    id: "smg",
    name: "VECTOR-9 SMG",
    slot: 3,
    unlockCost: 180,
    damage: 19,
    fireRate: 14.5,
    reloadTime: 1.4,
    magSize: 36,
    reserveAmmo: 180,
    spread: 0.028,
    recoil: 0.014,
    critMult: 2,
    range: 70,
    pellets: 1,
    auto: true,
    zoomFov: 54,
    tracerColor: 16769126
  },
  {
    id: "shotgun",
    name: "M870 BREACHER SHOTGUN",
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
    tracerColor: 16743209
  },
  {
    id: "sniper",
    name: "AWP PHANTOM SNIPER",
    slot: 5,
    unlockCost: 450,
    damage: 98,
    fireRate: 0.9,
    reloadTime: 2.4,
    magSize: 6,
    reserveAmmo: 36,
    spread: 2e-3,
    recoil: 0.065,
    critMult: 3.1,
    range: 200,
    pellets: 1,
    auto: false,
    zoomFov: 20,
    isSniper: true,
    tracerColor: 8184575
  },
  {
    id: "lmg",
    name: "M249 TITAN LMG",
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
    tracerColor: 16752412
  },
  {
    id: "plasma_rifle",
    name: "X-99 PLASMA PULSE",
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
    tracerColor: 3463423
  }
];
var WEAPONS_BY_ID = Object.fromEntries(
  WEAPON_LIST.map((w) => [w.id, w])
);
var WEAPON_SKINS = [
  { id: "tactical_black", name: "Tactical Black", cost: 0, color: 2106669, metalness: 0.55, roughness: 0.42 },
  { id: "camo", name: "Military Camo", cost: 120, color: 4939067, metalness: 0.25, roughness: 0.65 },
  { id: "red_fire", name: "Red Fire", cost: 220, color: 13183530, metalness: 0.5, roughness: 0.35, emissive: 4851720, emissiveIntensity: 0.5 },
  { id: "blue_neon", name: "Blue Neon", cost: 280, color: 1193046, metalness: 0.65, roughness: 0.28, emissive: 46335, emissiveIntensity: 0.75 },
  { id: "gold", name: "Solid Gold", cost: 400, color: 15120442, metalness: 0.88, roughness: 0.2 },
  { id: "diamond", name: "Diamond Alloy", cost: 600, color: 12514047, metalness: 0.92, roughness: 0.14, emissive: 2911877, emissiveIntensity: 0.35 },
  { id: "legendary", name: "Legendary Core", cost: 850, color: 16739115, metalness: 0.8, roughness: 0.2, emissive: 16726784, emissiveIntensity: 0.9, animated: true }
];
var SKINS_BY_ID = Object.fromEntries(
  WEAPON_SKINS.map((s) => [s.id, s])
);
var UPGRADE_LABELS = {
  damage: "Damage",
  fireRate: "Fire Rate",
  reloadSpeed: "Reload Speed",
  magazine: "Magazine Size",
  accuracy: "Accuracy",
  recoil: "Recoil Control",
  critDamage: "Critical Damage",
  range: "Effective Range"
};
function createDefaultUpgrades() {
  return {
    damage: 1,
    fireRate: 1,
    reloadSpeed: 1,
    magazine: 1,
    accuracy: 1,
    recoil: 1,
    critDamage: 1,
    range: 1
  };
}
function getUpgradeCost(currentLevel) {
  return {
    coins: Math.round(55 + currentLevel * 38 + currentLevel * currentLevel * 6),
    parts: Math.max(1, Math.floor(currentLevel * 0.75))
  };
}
function getEffectiveWeaponStats(id, upg) {
  const base = WEAPONS_BY_ID[id];
  const l = (k) => Math.max(0, Math.min(19, (upg[k] || 1) - 1));
  return {
    ...base,
    damage: Math.round(base.damage * (1 + l("damage") * 0.085)),
    fireRate: Number((base.fireRate * (1 + l("fireRate") * 0.035)).toFixed(2)),
    reloadTime: Number(Math.max(0.55, base.reloadTime * (1 - l("reloadSpeed") * 0.028)).toFixed(2)),
    magSize: Math.round(base.magSize * (1 + l("magazine") * 0.06)),
    spread: Math.max(1e-3, base.spread * (1 - l("accuracy") * 0.032)),
    recoil: Math.max(4e-3, base.recoil * (1 - l("recoil") * 0.032)),
    critMult: Number((base.critMult + l("critDamage") * 0.09).toFixed(2)),
    range: Math.round(base.range * (1 + l("range") * 0.045))
  };
}

// src/data/progression.ts
var SAVE_KEY = "stickman_strike_save_v1";
function createDefaultSave() {
  const upgrades = {};
  const skins = {};
  for (const w of WEAPON_LIST) {
    upgrades[w.id] = createDefaultUpgrades();
    skins[w.id] = "tactical_black";
  }
  return {
    schemaVersion: 1,
    playerName: "STRIKER-01",
    playerId: "OP-" + Math.floor(1e3 + Math.random() * 9e3),
    level: 1,
    xp: 0,
    coins: 250,
    parts: 15,
    campaignLevel: 1,
    totalKills: 0,
    totalHeadshots: 0,
    bossVictories: 0,
    unlockedWeapons: ["pistol", "assault_rifle"],
    equippedWeapon: "assault_rifle",
    weaponUpgrades: upgrades,
    unlockedSkins: ["tactical_black"],
    weaponSkins: skins,
    soldier: {
      bodyColor: 1119e3,
      helmetStyle: "tactical",
      helmetColor: 3108016,
      vestColor: 2765116,
      hasVest: true
    },
    lastDailyClaim: "",
    dailyStreak: 0,
    settings: {
      graphics: "high",
      fpsCap: 60,
      bgmVolume: 0.45,
      sfxVolume: 0.75,
      vibration: true,
      sensitivity: 1
    }
  };
}
async function loadPlayerSave() {
  const def = createDefaultSave();
  const raw = await loadState(SAVE_KEY, null);
  if (!raw || typeof raw !== "object") return def;
  const merged = {
    ...def,
    ...raw,
    level: Number.isFinite(raw.level) && raw.level >= 1 ? raw.level : def.level,
    xp: Number.isFinite(raw.xp) ? raw.xp : def.xp,
    coins: Number.isFinite(raw.coins) ? raw.coins : def.coins,
    parts: Number.isFinite(raw.parts) ? raw.parts : def.parts,
    campaignLevel: Number.isFinite(raw.campaignLevel) && raw.campaignLevel >= 1 ? raw.campaignLevel : 1,
    unlockedWeapons: Array.isArray(raw.unlockedWeapons) && raw.unlockedWeapons.length > 0 ? raw.unlockedWeapons : def.unlockedWeapons,
    unlockedSkins: Array.isArray(raw.unlockedSkins) && raw.unlockedSkins.length > 0 ? raw.unlockedSkins : def.unlockedSkins,
    weaponUpgrades: { ...def.weaponUpgrades, ...raw.weaponUpgrades || {} },
    weaponSkins: { ...def.weaponSkins, ...raw.weaponSkins || {} },
    soldier: { ...def.soldier, ...raw.soldier || {} },
    settings: { ...def.settings, ...raw.settings || {} }
  };
  return merged;
}
async function persistPlayerSave(data) {
  await saveState(SAVE_KEY, data);
}
function xpForNextLevel(level) {
  return Math.round(120 + level * 85 + level * level * 12);
}
function addPlayerXp(save, amount) {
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
function getPlayerRank(level) {
  if (level >= 50) return "SUPREME COMMANDER";
  if (level >= 35) return "TITAN SLAYER";
  if (level >= 25) return "ELITE COLONEL";
  if (level >= 15) return "STRIKE CAPTAIN";
  if (level >= 8) return "TACTICAL SERGEANT";
  if (level >= 4) return "FIELD CORPORAL";
  return "OPERATIVE RECRUIT";
}
function getBossForLevel(level) {
  const tier = Math.max(1, Math.floor(level / 5));
  const scaleMult = 1 + (level - 5) * 0.055;
  if (level <= 5) {
    return {
      archetype: "melee_giant",
      name: "IRON CRUSHER (MINI-BOSS)",
      hp: Math.round(750 * Math.max(1, scaleMult)),
      damage: 24,
      speed: 5.4,
      scale: 2.15,
      accentColor: 16726855
    };
  }
  if (level <= 10) {
    return {
      archetype: "fast_ranged",
      name: "PHANTOM STALKER BOSS",
      hp: Math.round(1150 * scaleMult),
      damage: 22,
      speed: 7.2,
      scale: 2.25,
      accentColor: 3463423
    };
  }
  if (level <= 15) {
    return {
      archetype: "shield_titan",
      name: "AEGIS SHIELD TITAN",
      hp: Math.round(1650 * scaleMult),
      damage: 28,
      speed: 4.8,
      scale: 2.45,
      accentColor: 16751658
    };
  }
  if (level <= 20) {
    return {
      archetype: "sniper_boss",
      name: "DEADEYE OVERLORD",
      hp: Math.round(1900 * scaleMult),
      damage: 42,
      speed: 5.8,
      scale: 2.35,
      accentColor: 12934911
    };
  }
  if (level <= 40) {
    return {
      archetype: "heavy_boss",
      name: `WARMACHINE MK-${tier}`,
      hp: Math.round(2500 * scaleMult),
      damage: 34,
      speed: 5.2,
      scale: 2.6,
      accentColor: 16736809
    };
  }
  return {
    archetype: "final_boss",
    name: `OMEGA TITAN LV.${level}`,
    hp: Math.round(3600 * scaleMult),
    damage: 40,
    speed: 6.2,
    scale: 2.85,
    accentColor: 16719426
  };
}

// ../opt/pillowfort/web-kit/audio.ts
function clamp01(v) {
  return Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0;
}
async function readSavedMute(key) {
  const val = await loadState(key, null);
  return typeof val === "boolean" ? val : null;
}
function writeSavedMute(key, muted) {
  void saveState(key, muted);
}
function createAudio(options = {}) {
  let bgmVolume = clamp01(options.bgmVolume ?? 0.5);
  let sfxVolume = clamp01(options.sfxVolume ?? 0.8);
  let muted = Boolean(options.muted ?? false);
  const muteStorageKey = options.muteStorageKey;
  const defaultSfxMinGapMs = Math.max(0, options.defaultSfxMinGapMs ?? 40);
  const now = options.now ?? (() => performance.now());
  let ctx = null;
  let masterGain = null;
  let bgmGain = null;
  let sfxGain = null;
  let disposed = false;
  let muteExplicitlySet = false;
  const rawBytes = /* @__PURE__ */ new Map();
  const decoded = /* @__PURE__ */ new Map();
  const pendingLoads = /* @__PURE__ */ new Map();
  const registeredKeys = /* @__PURE__ */ new Set();
  const pendingDecodes = /* @__PURE__ */ new Map();
  const lastSfxAt = /* @__PURE__ */ new Map();
  let currentBgm = null;
  let pendingBgm = null;
  let loadingBgmKey = null;
  let bgmGeneration = 0;
  if (muteStorageKey) {
    void readSavedMute(muteStorageKey).then((saved) => {
      if (!disposed && !muteExplicitlySet && saved !== null) {
        muted = saved;
        syncGains();
      }
    });
  }
  function syncGains() {
    if (masterGain) masterGain.gain.value = muted ? 0 : 1;
    if (bgmGain) bgmGain.gain.value = bgmVolume;
    if (sfxGain) sfxGain.gain.value = sfxVolume;
  }
  function ensureContext() {
    if (disposed) return null;
    if (ctx) return ctx;
    const ctor = options.createContext ?? (() => {
      const AudioCtx = globalThis.AudioContext ?? globalThis.webkitAudioContext;
      if (!AudioCtx) throw new Error("AudioContext unavailable");
      return new AudioCtx();
    });
    try {
      ctx = ctor();
      masterGain = ctx.createGain();
      bgmGain = ctx.createGain();
      sfxGain = ctx.createGain();
      bgmGain.connect(masterGain);
      sfxGain.connect(masterGain);
      masterGain.connect(ctx.destination);
      syncGains();
      return ctx;
    } catch {
      ctx = null;
      return null;
    }
  }
  async function fetchBytes(url) {
    try {
      const res = await fetch(String(url));
      if (!res.ok) return null;
      return await res.arrayBuffer();
    } catch {
      return null;
    }
  }
  async function resolveBuffer(keyOrUrl) {
    if (disposed) return null;
    const cached = decoded.get(keyOrUrl);
    if (cached) return cached;
    const inflight = pendingDecodes.get(keyOrUrl);
    if (inflight) return inflight;
    const task = (async () => {
      try {
        const pendingLoad = pendingLoads.get(keyOrUrl);
        if (pendingLoad) {
          await pendingLoad;
          if (disposed) return null;
          const afterLoad = decoded.get(keyOrUrl);
          if (afterLoad) return afterLoad;
        }
        const audioCtx = ensureContext();
        if (!audioCtx) return null;
        let bytes = rawBytes.get(keyOrUrl);
        if (!bytes) {
          if (registeredKeys.has(keyOrUrl)) return null;
          const fetched = await fetchBytes(keyOrUrl);
          if (!fetched || disposed) return null;
          bytes = fetched;
        }
        const buf = await audioCtx.decodeAudioData(bytes.slice(0));
        if (disposed) return null;
        rawBytes.delete(keyOrUrl);
        decoded.set(keyOrUrl, buf);
        return buf;
      } catch {
        rawBytes.delete(keyOrUrl);
        return null;
      } finally {
        pendingDecodes.delete(keyOrUrl);
      }
    })();
    pendingDecodes.set(keyOrUrl, task);
    return task;
  }
  function stopBgm(fadeMs = 0) {
    bgmGeneration++;
    pendingBgm = null;
    loadingBgmKey = null;
    if (!currentBgm) return;
    const active = currentBgm;
    currentBgm = null;
    try {
      if (fadeMs > 0 && ctx && active.gain.gain.linearRampToValueAtTime) {
        const t = ctx.currentTime;
        active.gain.gain.cancelScheduledValues?.(t);
        active.gain.gain.setValueAtTime?.(active.gain.gain.value, t);
        active.gain.gain.linearRampToValueAtTime(0, t + fadeMs / 1e3);
        active.source.stop(t + fadeMs / 1e3);
      } else {
        active.source.stop();
      }
    } catch {
    }
  }
  function startBgmNow(key, opts, gen) {
    loadingBgmKey = key;
    void resolveBuffer(key).then((buffer) => {
      if (gen === bgmGeneration && loadingBgmKey === key) {
        loadingBgmKey = null;
      }
      if (disposed || gen !== bgmGeneration || !buffer || !ctx || !bgmGain) {
        return;
      }
      if (ctx.state === "suspended") {
        pendingBgm = { key, opts };
        return;
      }
      const source = ctx.createBufferSource();
      const gain = ctx.createGain();
      const targetVol = clamp01(opts.volume ?? 1);
      source.buffer = buffer;
      source.loop = opts.loop ?? true;
      source.connect(gain);
      gain.connect(bgmGain);
      const fadeMs = Math.max(0, opts.fadeMs ?? 0);
      if (fadeMs > 0 && gain.gain.linearRampToValueAtTime) {
        const t = ctx.currentTime;
        gain.gain.setValueAtTime?.(0, t);
        gain.gain.linearRampToValueAtTime(targetVol, t + fadeMs / 1e3);
      } else {
        gain.gain.value = targetVol;
      }
      source.onended = () => {
        if (currentBgm?.source === source) {
          currentBgm = null;
        }
      };
      source.start();
      currentBgm = { key, source, gain };
    });
  }
  function playBgm(keyOrUrl, opts = {}) {
    if (disposed) return;
    if (currentBgm?.key === keyOrUrl || loadingBgmKey === keyOrUrl) return;
    stopBgm(opts.fadeMs ?? 0);
    const gen = ++bgmGeneration;
    const audioCtx = ensureContext();
    if (!audioCtx || audioCtx.state === "suspended") {
      pendingBgm = { key: keyOrUrl, opts };
      return;
    }
    startBgmNow(keyOrUrl, opts, gen);
  }
  async function unlock() {
    if (disposed) return;
    const audioCtx = ensureContext();
    if (!audioCtx) return;
    if (audioCtx.state === "suspended") {
      try {
        await audioCtx.resume();
      } catch {
        return;
      }
    }
    if (audioCtx.state === "running") {
      abort.abort();
      if (pendingBgm && !disposed) {
        const { key, opts } = pendingBgm;
        pendingBgm = null;
        startBgmNow(key, opts, bgmGeneration);
      }
    }
  }
  const abort = new AbortController();
  const win = globalThis.window;
  if (win?.addEventListener) {
    const onGesture = () => {
      void unlock();
    };
    win.addEventListener("pointerdown", onGesture, { signal: abort.signal });
    win.addEventListener("keydown", onGesture, { signal: abort.signal });
  }
  return {
    get context() {
      return ctx;
    },
    get bgmGain() {
      return bgmGain;
    },
    get sfxGain() {
      return sfxGain;
    },
    unlock,
    async load(tracks) {
      if (disposed) return { loaded: [], failed: Object.keys(tracks) };
      const loaded = [];
      const failed = [];
      await Promise.all(
        Object.entries(tracks).map(([key, url]) => {
          registeredKeys.add(key);
          const task = (async () => {
            const bytes = await fetchBytes(url);
            if (!bytes || disposed) {
              failed.push(key);
              return;
            }
            if (ctx) {
              try {
                const buf = await ctx.decodeAudioData(bytes.slice(0));
                if (disposed) {
                  failed.push(key);
                  return;
                }
                decoded.set(key, buf);
                loaded.push(key);
                return;
              } catch {
                failed.push(key);
                return;
              }
            }
            rawBytes.set(key, bytes);
            loaded.push(key);
          })();
          const tracked = task.finally(() => {
            if (pendingLoads.get(key) === tracked) {
              pendingLoads.delete(key);
            }
          });
          pendingLoads.set(key, tracked);
          return tracked;
        })
      );
      return { loaded, failed };
    },
    playBgm,
    stopBgm,
    playSfx(keyOrUrl, opts = {}) {
      if (disposed || muted) return;
      const audioCtx = ensureContext();
      if (!audioCtx || audioCtx.state === "suspended" || !sfxGain) return;
      const minGap = opts.minGapMs ?? defaultSfxMinGapMs;
      const t = now();
      const prev = lastSfxAt.get(keyOrUrl);
      if (minGap > 0 && prev !== void 0 && t - prev < minGap) return;
      lastSfxAt.set(keyOrUrl, t);
      void resolveBuffer(keyOrUrl).then((buffer) => {
        if (disposed || muted || !buffer || !ctx || !sfxGain) return;
        const source = ctx.createBufferSource();
        const gain = ctx.createGain();
        source.buffer = buffer;
        const baseRate = opts.rate ?? 1;
        const jitter = opts.jitter ?? 0;
        if (source.playbackRate) {
          source.playbackRate.value = jitter > 0 ? Math.max(0.25, baseRate + (Math.random() * 2 - 1) * jitter) : baseRate;
        }
        gain.gain.value = clamp01(opts.volume ?? 1);
        source.connect(gain);
        gain.connect(sfxGain);
        source.start();
      });
    },
    setMuted(next) {
      muteExplicitlySet = true;
      muted = Boolean(next);
      syncGains();
      if (muteStorageKey) writeSavedMute(muteStorageKey, muted);
    },
    toggleMute() {
      muteExplicitlySet = true;
      muted = !muted;
      syncGains();
      if (muteStorageKey) writeSavedMute(muteStorageKey, muted);
      return muted;
    },
    isMuted: () => muted,
    setBgmVolume(volume) {
      bgmVolume = clamp01(volume);
      syncGains();
    },
    setSfxVolume(volume) {
      sfxVolume = clamp01(volume);
      syncGains();
    },
    dispose() {
      disposed = true;
      stopBgm();
      abort.abort();
      const toClose = ctx;
      ctx = null;
      masterGain = null;
      bgmGain = null;
      sfxGain = null;
      void toClose?.close?.().catch(() => {
      });
    }
  };
}

// src/systems/audio.ts
var SoundEngine = class {
  manager;
  noiseBuffer = null;
  currentBgm = null;
  loaded = false;
  constructor() {
    this.manager = createAudio({
      bgmVolume: 0.4,
      sfxVolume: 0.75,
      muteStorageKey: "stickman_strike_muted",
      defaultSfxMinGapMs: 25
    });
  }
  async preload() {
    if (this.loaded) return;
    this.loaded = true;
    await this.manager.load({
      menu: "assets/audio/bgm_menu.mp3",
      combat: "assets/audio/bgm_combat.mp3"
    });
  }
  unlock() {
    this.manager.unlock();
    this.ensureNoiseBuffer();
  }
  playBgm(track) {
    if (this.currentBgm === track) return;
    this.currentBgm = track;
    this.manager.playBgm(track, { loop: true, fadeMs: 450 });
  }
  setVolumes(bgm, sfx) {
    this.manager.setBgmVolume(bgm);
    this.manager.setSfxVolume(sfx);
  }
  toggleMute() {
    return this.manager.toggleMute();
  }
  isMuted() {
    return this.manager.isMuted();
  }
  ensureNoiseBuffer() {
    const ctx = this.manager.context;
    if (!ctx) return null;
    if (this.noiseBuffer) return this.noiseBuffer;
    const len = Math.floor(ctx.sampleRate * 1.2);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
    return buf;
  }
  playShot(weaponId, volumeScale = 1) {
    const ctx = this.manager.context;
    const out = this.manager.sfxGain;
    if (!ctx || !out || this.manager.isMuted()) return;
    const noise = this.ensureNoiseBuffer();
    if (!noise) return;
    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.45 * volumeScale, now);
    master.connect(out);
    if (weaponId === "plasma_rifle") {
      const osc2 = ctx.createOscillator();
      osc2.type = "sawtooth";
      osc2.frequency.setValueAtTime(980, now);
      osc2.frequency.exponentialRampToValueAtTime(160, now + 0.16);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.55, now);
      g.gain.exponentialRampToValueAtTime(1e-3, now + 0.18);
      osc2.connect(g).connect(master);
      osc2.start(now);
      osc2.stop(now + 0.19);
      return;
    }
    const profiles = {
      pistol: { freq: 1400, q: 1.1, dur: 0.12, punch: 150, gain: 0.7 },
      assault_rifle: { freq: 1150, q: 0.9, dur: 0.15, punch: 130, gain: 0.85 },
      smg: { freq: 1750, q: 1.3, dur: 0.09, punch: 175, gain: 0.65 },
      shotgun: { freq: 620, q: 0.6, dur: 0.28, punch: 85, gain: 1.2 },
      sniper: { freq: 880, q: 0.7, dur: 0.34, punch: 72, gain: 1.25 },
      lmg: { freq: 950, q: 0.8, dur: 0.17, punch: 112, gain: 0.92 },
      plasma_rifle: { freq: 1200, q: 1, dur: 0.15, punch: 150, gain: 0.8 }
    };
    const p = profiles[weaponId];
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(p.freq * (0.94 + Math.random() * 0.12), now);
    filter.Q.setValueAtTime(p.q, now);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(p.gain, now);
    ng.gain.exponentialRampToValueAtTime(1e-3, now + p.dur);
    src.connect(filter).connect(ng).connect(master);
    src.start(now);
    src.stop(now + p.dur + 0.02);
    const osc = ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(p.punch, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.09);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.65 * p.gain, now);
    og.gain.exponentialRampToValueAtTime(1e-3, now + 0.1);
    osc.connect(og).connect(master);
    osc.start(now);
    osc.stop(now + 0.11);
  }
  playHit(headshot) {
    const ctx = this.manager.context;
    const out = this.manager.sfxGain;
    if (!ctx || !out || this.manager.isMuted()) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    if (headshot) {
      osc.type = "sine";
      osc.frequency.setValueAtTime(1180, now);
      osc.frequency.exponentialRampToValueAtTime(2200, now + 0.06);
      g.gain.setValueAtTime(0.42, now);
      g.gain.exponentialRampToValueAtTime(1e-3, now + 0.24);
      osc.connect(g).connect(out);
      osc.start(now);
      osc.stop(now + 0.25);
      const sub = ctx.createOscillator();
      sub.type = "sine";
      sub.frequency.setValueAtTime(125, now);
      sub.frequency.exponentialRampToValueAtTime(36, now + 0.32);
      const sg = ctx.createGain();
      sg.gain.setValueAtTime(0.45, now);
      sg.gain.exponentialRampToValueAtTime(1e-3, now + 0.34);
      sub.connect(sg).connect(out);
      sub.start(now);
      sub.stop(now + 0.35);
    } else {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(760, now);
      osc.frequency.exponentialRampToValueAtTime(420, now + 0.045);
      g.gain.setValueAtTime(0.24, now);
      g.gain.exponentialRampToValueAtTime(1e-3, now + 0.055);
      osc.connect(g).connect(out);
      osc.start(now);
      osc.stop(now + 0.06);
    }
  }
  playReload() {
    const ctx = this.manager.context;
    const out = this.manager.sfxGain;
    if (!ctx || !out || this.manager.isMuted()) return;
    const now = ctx.currentTime;
    for (const offset of [0, 0.24]) {
      const osc = ctx.createOscillator();
      osc.type = "square";
      osc.frequency.setValueAtTime(offset === 0 ? 480 : 720, now + offset);
      osc.frequency.exponentialRampToValueAtTime(220, now + offset + 0.05);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.18, now + offset);
      g.gain.exponentialRampToValueAtTime(1e-3, now + offset + 0.06);
      osc.connect(g).connect(out);
      osc.start(now + offset);
      osc.stop(now + offset + 0.07);
    }
  }
  playExplosion() {
    const ctx = this.manager.context;
    const out = this.manager.sfxGain;
    if (!ctx || !out || this.manager.isMuted()) return;
    const noise = this.ensureNoiseBuffer();
    if (!noise) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const flt = ctx.createBiquadFilter();
    flt.type = "lowpass";
    flt.frequency.setValueAtTime(420, now);
    flt.frequency.exponentialRampToValueAtTime(60, now + 0.7);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.85, now);
    g.gain.exponentialRampToValueAtTime(1e-3, now + 0.75);
    src.connect(flt).connect(g).connect(out);
    src.start(now);
    src.stop(now + 0.78);
    const sub = ctx.createOscillator();
    sub.type = "sine";
    sub.frequency.setValueAtTime(95, now);
    sub.frequency.exponentialRampToValueAtTime(24, now + 0.55);
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.75, now);
    sg.gain.exponentialRampToValueAtTime(1e-3, now + 0.58);
    sub.connect(sg).connect(out);
    sub.start(now);
    sub.stop(now + 0.6);
  }
  playBossRoar() {
    const ctx = this.manager.context;
    const out = this.manager.sfxGain;
    if (!ctx || !out || this.manager.isMuted()) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.linearRampToValueAtTime(52, now + 0.75);
    const flt = ctx.createBiquadFilter();
    flt.type = "lowpass";
    flt.frequency.setValueAtTime(420, now);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.45, now);
    g.gain.exponentialRampToValueAtTime(1e-3, now + 0.8);
    osc.connect(flt).connect(g).connect(out);
    osc.start(now);
    osc.stop(now + 0.82);
  }
  playUiClick() {
    const ctx = this.manager.context;
    const out = this.manager.sfxGain;
    if (!ctx || !out || this.manager.isMuted()) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(920, now + 0.04);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(1e-3, now + 0.05);
    osc.connect(g).connect(out);
    osc.start(now);
    osc.stop(now + 0.055);
  }
  playVictory(won) {
    const ctx = this.manager.context;
    const out = this.manager.sfxGain;
    if (!ctx || !out || this.manager.isMuted()) return;
    const now = ctx.currentTime;
    const notes = won ? [440, 554, 659, 880] : [330, 294, 247, 196];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, now + i * 0.11);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.22, now + i * 0.11);
      g.gain.exponentialRampToValueAtTime(1e-3, now + i * 0.11 + 0.25);
      osc.connect(g).connect(out);
      osc.start(now + i * 0.11);
      osc.stop(now + i * 0.11 + 0.26);
    });
  }
};

// src/systems/assets.ts
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
var AssetLibrary = class {
  gltfLoader = new GLTFLoader();
  texLoader = new THREE.TextureLoader();
  concreteTex;
  groundTex;
  weaponPrototypes = /* @__PURE__ */ new Map();
  gearPrototypes = /* @__PURE__ */ new Map();
  barrelPrototype = null;
  async loadAll(onProgress) {
    onProgress?.(25, "LOADING TACTICAL TEXTURES...");
    const [concreteTex, groundTex, weaponsGltf, gearGltf, barrelGltf] = await Promise.all([
      this.loadTexture("assets/textures/concrete_block.png", 2),
      this.loadTexture("assets/textures/ground_tactical.png", 16),
      this.gltfLoader.loadAsync("assets/models/weapons.glb"),
      this.gltfLoader.loadAsync("assets/models/gear.glb"),
      this.gltfLoader.loadAsync("assets/models/barrel.glb")
    ]);
    this.concreteTex = concreteTex;
    this.groundTex = groundTex;
    onProgress?.(60, "ASSEMBLING 3D WEAPONS & GEAR...");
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
    onProgress?.(80, "WARMING UP SHADERS...");
  }
  async loadTexture(url, repeat) {
    const tex = await this.texLoader.loadAsync(url);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat, repeat);
    tex.anisotropy = 4;
    return tex;
  }
  enableShadows(root) {
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
  }
  cloneWeapon(weaponId, skinId = "tactical_black") {
    const group = new THREE.Group();
    const proto = this.weaponPrototypes.get(weaponId);
    const skin = SKINS_BY_ID[skinId] || SKINS_BY_ID.tactical_black;
    if (proto) {
      const cloned = proto.clone(true);
      cloned.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          const applySkin = (mat) => {
            if (mat instanceof THREE.MeshStandardMaterial && mat.name === "WeaponBody") {
              const m = mat.clone();
              m.color.setHex(skin.color);
              m.metalness = skin.metalness;
              m.roughness = skin.roughness;
              if (skin.emissive !== void 0) {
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
  cloneGear(name, tintHex) {
    const group = new THREE.Group();
    const proto = this.gearPrototypes.get(name);
    if (proto) {
      const cloned = proto.clone(true);
      if (tintHex !== void 0) {
        cloned.traverse((obj) => {
          if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshStandardMaterial) {
            if (obj.material.name !== "GearGlow" && obj.material.name !== "MedRed") {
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
  cloneBarrel() {
    const group = new THREE.Group();
    if (this.barrelPrototype) {
      group.add(this.barrelPrototype.clone(true));
    }
    return group;
  }
};

// src/systems/stickman.ts
import * as THREE2 from "three";
var HEAD_GEO = new THREE2.SphereGeometry(0.24, 20, 16);
var TORSO_GEO = new THREE2.CapsuleGeometry(0.125, 0.46, 8, 14);
var UPPER_LIMB_GEO = new THREE2.CapsuleGeometry(0.072, 0.24, 6, 12);
var LOWER_LIMB_GEO = new THREE2.CapsuleGeometry(0.065, 0.24, 6, 12);
var JOINT_GEO = new THREE2.SphereGeometry(0.074, 10, 8);
var HAND_GEO = new THREE2.SphereGeometry(0.076, 10, 8);
var FOOT_GEO = new THREE2.BoxGeometry(0.12, 0.085, 0.24);
var EYE_GEO = new THREE2.BoxGeometry(0.1, 0.04, 0.04);
var SHADOW_GEO = new THREE2.PlaneGeometry(1.15, 1.15);
SHADOW_GEO.rotateX(-Math.PI / 2);
var CONTACT_SHADOW_MAT = new THREE2.ShaderMaterial({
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
  `
});
var StickmanRig = class {
  root = new THREE2.Group();
  bodyPivot = new THREE2.Group();
  headPivot = new THREE2.Group();
  leftArmPivot = new THREE2.Group();
  leftForearmPivot = new THREE2.Group();
  rightArmPivot = new THREE2.Group();
  rightForearmPivot = new THREE2.Group();
  leftLegPivot = new THREE2.Group();
  leftShinPivot = new THREE2.Group();
  rightLegPivot = new THREE2.Group();
  rightShinPivot = new THREE2.Group();
  weaponMount = new THREE2.Group();
  shieldMount = new THREE2.Group();
  hitMeshes = [];
  bodyMaterial;
  helmetObj = null;
  vestObj = null;
  weaponObj = null;
  bossAura = null;
  assets;
  entityId;
  animTime = 0;
  recoilKick = 0;
  hitFlash = 0;
  deathProgress = 0;
  scale;
  constructor(opts) {
    this.assets = opts.assets;
    this.entityId = opts.entityId;
    this.scale = opts.scale ?? 1;
    this.bodyMaterial = new THREE2.MeshPhysicalMaterial({
      color: opts.cosmetic.bodyColor,
      roughness: 0.2,
      metalness: 0.14,
      clearcoat: 0.92,
      clearcoatRoughness: 0.12,
      emissive: 0,
      emissiveIntensity: 0
    });
    this.root.scale.setScalar(this.scale);
    const shadow = new THREE2.Mesh(SHADOW_GEO, CONTACT_SHADOW_MAT);
    shadow.position.y = 0.025;
    shadow.renderOrder = 1;
    this.root.add(shadow);
    this.bodyPivot.position.set(0, 0.8, 0);
    this.root.add(this.bodyPivot);
    const torso = this.makePart(TORSO_GEO, "body");
    torso.position.set(0, 0.3, 0);
    this.bodyPivot.add(torso);
    this.headPivot.position.set(0, 0.77, 0);
    this.bodyPivot.add(this.headPivot);
    const head = this.makePart(HEAD_GEO, "head");
    this.headPivot.add(head);
    if (opts.isBoss) {
      const eyeColor = opts.bossAccentColor ?? 16726855;
      const eyeMat = new THREE2.MeshStandardMaterial({
        color: 16777215,
        emissive: eyeColor,
        emissiveIntensity: 2.2,
        roughness: 0.1
      });
      const eyeL = new THREE2.Mesh(EYE_GEO, eyeMat);
      eyeL.position.set(-0.085, 0.02, -0.21);
      eyeL.rotation.z = -0.22;
      const eyeR = new THREE2.Mesh(EYE_GEO, eyeMat);
      eyeR.position.set(0.085, 0.02, -0.21);
      eyeR.rotation.z = 0.22;
      this.headPivot.add(eyeL, eyeR);
      const auraGeo = new THREE2.RingGeometry(0.65, 0.92, 32);
      auraGeo.rotateX(-Math.PI / 2);
      const auraMat = new THREE2.MeshBasicMaterial({
        color: eyeColor,
        transparent: true,
        opacity: 0.5,
        side: THREE2.DoubleSide,
        depthWrite: false
      });
      this.bossAura = new THREE2.Mesh(auraGeo, auraMat);
      this.bossAura.position.y = 0.05;
      this.root.add(this.bossAura);
    }
    this.leftArmPivot.position.set(-0.18, 0.52, 0);
    this.bodyPivot.add(this.leftArmPivot);
    this.leftArmPivot.add(this.makePart(JOINT_GEO, "arm"));
    const lUpper = this.makePart(UPPER_LIMB_GEO, "arm");
    lUpper.position.set(0, -0.15, 0);
    this.leftArmPivot.add(lUpper);
    this.leftForearmPivot.position.set(0, -0.29, 0);
    this.leftArmPivot.add(this.leftForearmPivot);
    this.leftForearmPivot.add(this.makePart(JOINT_GEO, "arm"));
    const lLower = this.makePart(LOWER_LIMB_GEO, "arm");
    lLower.position.set(0, -0.15, 0);
    this.leftForearmPivot.add(lLower);
    const lHand = this.makePart(HAND_GEO, "arm");
    lHand.position.set(0, -0.29, 0);
    this.leftForearmPivot.add(lHand);
    this.shieldMount.position.set(-0.12, -0.18, -0.18);
    this.leftForearmPivot.add(this.shieldMount);
    if (opts.hasShield) {
      const shield = this.assets.cloneGear("boss_shield");
      shield.scale.setScalar(0.65);
      this.shieldMount.add(shield);
    }
    this.rightArmPivot.position.set(0.18, 0.52, 0);
    this.bodyPivot.add(this.rightArmPivot);
    this.rightArmPivot.add(this.makePart(JOINT_GEO, "arm"));
    const rUpper = this.makePart(UPPER_LIMB_GEO, "arm");
    rUpper.position.set(0, -0.15, 0);
    this.rightArmPivot.add(rUpper);
    this.rightForearmPivot.position.set(0, -0.29, 0);
    this.rightArmPivot.add(this.rightForearmPivot);
    this.rightForearmPivot.add(this.makePart(JOINT_GEO, "arm"));
    const rLower = this.makePart(LOWER_LIMB_GEO, "arm");
    rLower.position.set(0, -0.15, 0);
    this.rightForearmPivot.add(rLower);
    const rHand = this.makePart(HAND_GEO, "arm");
    rHand.position.set(0, -0.29, 0);
    this.rightForearmPivot.add(rHand);
    this.weaponMount.position.set(0, -0.29, -0.04);
    this.rightForearmPivot.add(this.weaponMount);
    this.leftLegPivot.position.set(-0.11, 0.04, 0);
    this.bodyPivot.add(this.leftLegPivot);
    this.leftLegPivot.add(this.makePart(JOINT_GEO, "leg"));
    const lThigh = this.makePart(UPPER_LIMB_GEO, "leg");
    lThigh.position.set(0, -0.18, 0);
    this.leftLegPivot.add(lThigh);
    this.leftShinPivot.position.set(0, -0.36, 0);
    this.leftLegPivot.add(this.leftShinPivot);
    this.leftShinPivot.add(this.makePart(JOINT_GEO, "leg"));
    const lShin = this.makePart(LOWER_LIMB_GEO, "leg");
    lShin.position.set(0, -0.18, 0);
    this.leftShinPivot.add(lShin);
    const lFoot = this.makePart(FOOT_GEO, "leg");
    lFoot.position.set(0, -0.37, -0.05);
    this.leftShinPivot.add(lFoot);
    this.rightLegPivot.position.set(0.11, 0.04, 0);
    this.bodyPivot.add(this.rightLegPivot);
    this.rightLegPivot.add(this.makePart(JOINT_GEO, "leg"));
    const rThigh = this.makePart(UPPER_LIMB_GEO, "leg");
    rThigh.position.set(0, -0.18, 0);
    this.rightLegPivot.add(rThigh);
    this.rightShinPivot.position.set(0, -0.36, 0);
    this.rightLegPivot.add(this.rightShinPivot);
    this.rightShinPivot.add(this.makePart(JOINT_GEO, "leg"));
    const rShin = this.makePart(LOWER_LIMB_GEO, "leg");
    rShin.position.set(0, -0.18, 0);
    this.rightShinPivot.add(rShin);
    const rFoot = this.makePart(FOOT_GEO, "leg");
    rFoot.position.set(0, -0.37, -0.05);
    this.rightShinPivot.add(rFoot);
    this.applyCosmetic(opts.cosmetic);
  }
  makePart(geo, zone) {
    const mesh = new THREE2.Mesh(geo, this.bodyMaterial);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData.entityId = this.entityId;
    mesh.userData.hitZone = zone;
    this.hitMeshes.push(mesh);
    return mesh;
  }
  applyCosmetic(cosmetic) {
    this.bodyMaterial.color.setHex(cosmetic.bodyColor);
    if (this.helmetObj) {
      this.headPivot.remove(this.helmetObj);
      this.helmetObj = null;
    }
    if (cosmetic.helmetStyle !== "none") {
      const h = this.assets.cloneGear("helmet", cosmetic.helmetColor);
      h.position.set(0, 0.02, 0);
      if (cosmetic.helmetStyle === "heavy") h.scale.set(1.12, 1.15, 1.12);
      this.headPivot.add(h);
      this.helmetObj = h;
    }
    if (this.vestObj) {
      this.bodyPivot.remove(this.vestObj);
      this.vestObj = null;
    }
    if (cosmetic.hasVest) {
      const v = this.assets.cloneGear("vest", cosmetic.vestColor);
      v.position.set(0, 0.34, 0);
      this.bodyPivot.add(v);
      this.vestObj = v;
    }
  }
  equipWeapon(weaponId, skinId = "tactical_black") {
    if (this.weaponObj) {
      this.weaponMount.remove(this.weaponObj);
      this.weaponObj = null;
    }
    const w = this.assets.cloneWeapon(weaponId, skinId);
    w.rotation.set(-Math.PI * 0.5, 0, 0);
    w.position.set(0, -0.02, -0.04);
    this.weaponMount.add(w);
    this.weaponObj = w;
  }
  getMuzzleWorldPosition(target = new THREE2.Vector3()) {
    this.weaponMount.updateWorldMatrix(true, false);
    target.set(0, -0.62, -0.08);
    return this.weaponMount.localToWorld(target);
  }
  getHeadWorldPosition(target = new THREE2.Vector3()) {
    this.headPivot.updateWorldMatrix(true, false);
    return this.headPivot.getWorldPosition(target);
  }
  triggerRecoil(amount = 0.25) {
    this.recoilKick = Math.min(0.65, this.recoilKick + amount);
  }
  triggerHitFlash() {
    this.hitFlash = 1;
  }
  updateAnimation(dt, state, moveSpeedRatio, aimPitch = 0) {
    this.animTime += dt;
    this.recoilKick = Math.max(0, this.recoilKick - dt * 4.5);
    if (this.hitFlash > 0) {
      this.hitFlash = Math.max(0, this.hitFlash - dt * 6.5);
      this.bodyMaterial.emissive.setHex(16722492);
      this.bodyMaterial.emissiveIntensity = this.hitFlash * 1.4;
    } else if (this.bodyMaterial.emissiveIntensity !== 0) {
      this.bodyMaterial.emissiveIntensity = 0;
    }
    if (this.bossAura) {
      this.bossAura.rotation.z += dt * 1.2;
      const pulse = 1 + Math.sin(this.animTime * 4) * 0.08;
      this.bossAura.scale.setScalar(pulse);
    }
    if (state === "death") {
      this.deathProgress = Math.min(1, this.deathProgress + dt * 2.4);
      const ease = 1 - Math.pow(1 - this.deathProgress, 3);
      this.bodyPivot.position.y = 0.8 * (1 - ease * 0.82);
      this.bodyPivot.rotation.x = -ease * (Math.PI * 0.48);
      this.leftArmPivot.rotation.set(0.3 * ease, 0, -0.9 * ease);
      this.rightArmPivot.rotation.set(0.2 * ease, 0, 0.8 * ease);
      this.leftLegPivot.rotation.set(-0.2 * ease, 0, -0.2 * ease);
      this.rightLegPivot.rotation.set(0.2 * ease, 0, 0.2 * ease);
      return;
    }
    this.deathProgress = 0;
    const t = this.animTime;
    const isCrouch = state === "crouch" || state === "slide";
    const baseHipY = isCrouch ? 0.56 : 0.8;
    const strideFreq = state === "sprint" ? 12.5 : state === "run" ? 9.5 : 6.5;
    const strideAmp = state === "sprint" ? 0.95 : state === "run" ? 0.72 : state === "walk" ? 0.42 : 0;
    const phase = t * strideFreq;
    const sinP = Math.sin(phase);
    const cosP = Math.cos(phase);
    const bob = strideAmp > 0 ? Math.abs(sinP) * 0.055 * moveSpeedRatio : Math.sin(t * 2.4) * 0.015;
    this.bodyPivot.position.y = baseHipY + bob;
    this.bodyPivot.rotation.x = state === "sprint" ? -0.18 : isCrouch ? -0.25 : state === "hit" ? 0.24 : -0.04;
    this.bodyPivot.rotation.y = state === "victory" ? Math.sin(t * 4) * 0.25 : 0;
    if (state === "jump") {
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
    const pitchClamp = THREE2.MathUtils.clamp(aimPitch, -0.7, 0.7);
    if (state === "victory") {
      this.rightArmPivot.rotation.set(2.4 + Math.sin(t * 7) * 0.2, 0, 0.35);
      this.rightForearmPivot.rotation.set(0.3, 0, 0);
      this.leftArmPivot.rotation.set(2.4 - Math.sin(t * 7) * 0.2, 0, -0.35);
      this.leftForearmPivot.rotation.set(0.3, 0, 0);
    } else if (state === "reload") {
      this.rightArmPivot.rotation.set(0.95 + Math.sin(t * 8) * 0.15, -0.25, 0);
      this.rightForearmPivot.rotation.set(0.85, 0, 0);
      this.leftArmPivot.rotation.set(1 + Math.cos(t * 10) * 0.35, 0.45, 0);
      this.leftForearmPivot.rotation.set(0.95, 0, 0);
    } else {
      const sway = Math.sin(t * 2.2) * 0.025;
      this.rightArmPivot.rotation.set(1.38 + pitchClamp + this.recoilKick + sway, -0.08, 0.04);
      this.rightForearmPivot.rotation.set(0.18 + this.recoilKick * 0.35, 0, 0);
      this.leftArmPivot.rotation.set(1.22 + pitchClamp + this.recoilKick * 0.7, 0.42, -0.06);
      this.leftForearmPivot.rotation.set(0.45, 0.22, 0);
    }
    this.headPivot.rotation.set(pitchClamp * 0.45, 0, 0);
  }
};

// src/systems/vfx.ts
import * as THREE3 from "three";
var VfxSystem = class {
  scene;
  particles = [];
  particlePool = [];
  tracers = [];
  // Two pooled PointLights always visible=true, intensity toggled to avoid shader recompiles
  muzzleLight;
  muzzleLightTimer = 0;
  explosionLight;
  explosionLightTimer = 0;
  sparkGeo = new THREE3.BoxGeometry(0.08, 0.08, 0.08);
  shellGeo = new THREE3.CylinderGeometry(0.018, 0.018, 0.06, 6);
  flashGeo = new THREE3.OctahedronGeometry(0.22, 0);
  tracerGeo = new THREE3.CylinderGeometry(0.016, 0.016, 1, 5);
  bloodMat = new THREE3.MeshBasicMaterial({ color: 15079726 });
  sparkMat = new THREE3.MeshBasicMaterial({ color: 16762951 });
  fireMat = new THREE3.MeshBasicMaterial({ color: 16733466 });
  shellMat = new THREE3.MeshStandardMaterial({ color: 15251514, metalness: 0.85, roughness: 0.25 });
  flashMat = new THREE3.MeshBasicMaterial({ color: 16765286, transparent: true, opacity: 0.92 });
  plasmaMat = new THREE3.MeshBasicMaterial({ color: 3463423, transparent: true, opacity: 0.95 });
  warmupObjects = [];
  constructor(scene) {
    this.scene = scene;
    this.tracerGeo.rotateX(Math.PI / 2);
    this.muzzleLight = new THREE3.PointLight(16758861, 0, 14, 2);
    this.muzzleLight.visible = true;
    this.scene.add(this.muzzleLight);
    this.explosionLight = new THREE3.PointLight(16732710, 0, 28, 2);
    this.explosionLight.visible = true;
    this.scene.add(this.explosionLight);
    for (let i = 0; i < 120; i++) {
      const m = new THREE3.Mesh(this.sparkGeo, this.sparkMat);
      m.visible = false;
      m.frustumCulled = false;
      this.scene.add(m);
      this.particlePool.push(m);
    }
    for (const mat of [this.bloodMat, this.sparkMat, this.fireMat, this.shellMat, this.flashMat, this.plasmaMat]) {
      const sample = new THREE3.Mesh(this.sparkGeo, mat);
      sample.visible = false;
      this.warmupObjects.push(sample);
    }
  }
  spawnMuzzleFlash(pos, dir, isPlasma = false) {
    this.muzzleLight.position.copy(pos);
    this.muzzleLight.color.setHex(isPlasma ? 3463423 : 16758861);
    this.muzzleLight.intensity = 6.5;
    this.muzzleLightTimer = 0.055;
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
    if (!isPlasma) {
      const right = new THREE3.Vector3().crossVectors(dir, new THREE3.Vector3(0, 1, 0)).normalize();
      const shellVel = right.multiplyScalar(2.4 + Math.random() * 1.2).add(new THREE3.Vector3(0, 2.2 + Math.random(), 0));
      this.emitParticle(pos, shellVel, this.shellGeo, this.shellMat, 0.75, 11, 16, 1);
    }
  }
  spawnTracer(start, end, colorHex, slowMo = false) {
    const dist = start.distanceTo(end);
    if (dist < 0.2) return;
    const mat = new THREE3.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: slowMo ? 0.95 : 0.78
    });
    const mesh = new THREE3.Mesh(this.tracerGeo, mat);
    mesh.position.lerpVectors(start, end, 0.5);
    mesh.scale.set(slowMo ? 2.2 : 1, slowMo ? 2.2 : 1, dist);
    mesh.lookAt(end);
    this.scene.add(mesh);
    this.tracers.push({ line: mesh, life: slowMo ? 0.55 : 0.11, maxLife: slowMo ? 0.55 : 0.11 });
  }
  spawnHitBurst(pos, isFlesh, isCrit = false) {
    const count = isCrit ? 18 : isFlesh ? 11 : 7;
    const mat = isFlesh ? this.bloodMat : this.sparkMat;
    for (let i = 0; i < count; i++) {
      const vel = new THREE3.Vector3(
        (Math.random() - 0.5) * (isCrit ? 11 : 7),
        2 + Math.random() * (isCrit ? 7 : 4.5),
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
        isCrit ? 1.5 : 1
      );
    }
  }
  spawnExplosion(pos) {
    this.explosionLight.position.copy(pos).add(new THREE3.Vector3(0, 1.2, 0));
    this.explosionLight.intensity = 18;
    this.explosionLightTimer = 0.28;
    for (let i = 0; i < 28; i++) {
      const vel = new THREE3.Vector3(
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
  emitParticle(pos, vel, geo, mat, life, gravity, spin, scale) {
    let mesh = this.particlePool.pop();
    if (!mesh) {
      if (this.particles.length === 0) return;
      const oldest = this.particles.shift();
      mesh = oldest.mesh;
    }
    mesh.geometry = geo;
    mesh.material = mat;
    mesh.position.copy(pos);
    mesh.scale.setScalar(scale);
    mesh.visible = true;
    this.particles.push({ mesh, vel, life, maxLife: life, gravity, spin });
  }
  update(dt) {
    if (this.muzzleLightTimer > 0) {
      this.muzzleLightTimer -= dt;
      if (this.muzzleLightTimer <= 0) this.muzzleLight.intensity = 0;
    }
    if (this.explosionLightTimer > 0) {
      this.explosionLightTimer -= dt;
      this.explosionLight.intensity = Math.max(0, this.explosionLightTimer / 0.28 * 18);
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
        tr.line.material.dispose();
        this.tracers.splice(i, 1);
        continue;
      }
      const m = tr.line.material;
      m.opacity = tr.life / tr.maxLife * 0.85;
    }
  }
};

// src/systems/arena.ts
import * as THREE4 from "three";
var ArenaBuilder = class {
  group = new THREE4.Group();
  colliders = [];
  solidMeshes = [];
  barrels = [];
  medkits = [];
  spawnPoints = [];
  coverPoints = [];
  arenaHalfSize = 32;
  skyMat;
  skyDome;
  sunLight;
  hemiLight;
  rimLight;
  scene;
  assets;
  constructor(scene, assets) {
    this.scene = scene;
    this.assets = assets;
    this.scene.add(this.group);
    this.skyMat = new THREE4.ShaderMaterial({
      side: THREE4.BackSide,
      depthWrite: false,
      uniforms: {
        uZenith: { value: new THREE4.Color(1990840) },
        uHorizon: { value: new THREE4.Color(10212095) },
        uGround: { value: new THREE4.Color(6451328) }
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
      `
    });
    this.skyDome = new THREE4.Mesh(new THREE4.SphereGeometry(220, 24, 16), this.skyMat);
    this.scene.add(this.skyDome);
    this.hemiLight = new THREE4.HemisphereLight(10473727, 6120556, 1.35);
    this.scene.add(this.hemiLight);
    this.sunLight = new THREE4.DirectionalLight(16774624, 2.7);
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
    this.sunLight.shadow.bias = -5e-4;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);
    this.rimLight = new THREE4.DirectionalLight(9160959, 0.65);
    this.rimLight.position.set(-26, 22, -28);
    this.scene.add(this.rimLight);
    this.scene.fog = new THREE4.Fog(10406120, 45, 135);
  }
  buildMap(map) {
    this.clear();
    this.arenaHalfSize = map.arenaSize * 0.5;
    this.skyMat.uniforms.uZenith.value.setHex(map.skyTop);
    this.skyMat.uniforms.uHorizon.value.setHex(map.skyHorizon);
    this.skyMat.uniforms.uGround.value.setHex(map.skyGround);
    if (this.scene.fog instanceof THREE4.Fog) {
      this.scene.fog.color.setHex(map.fogColor);
      this.scene.fog.near = map.fogNear;
      this.scene.fog.far = map.fogFar;
    }
    this.sunLight.color.setHex(map.sunColor);
    this.sunLight.intensity = map.sunIntensity;
    this.hemiLight.color.setHex(map.hemiSky);
    this.hemiLight.groundColor.setHex(map.hemiGround);
    this.hemiLight.intensity = map.hemiIntensity;
    const groundMat = new THREE4.MeshStandardMaterial({
      map: this.assets.groundTex,
      color: map.groundTint,
      roughness: 0.78,
      metalness: 0.08
    });
    const wallMat = new THREE4.MeshStandardMaterial({
      map: this.assets.concreteTex,
      color: map.wallTint,
      roughness: 0.68,
      metalness: 0.12
    });
    const accentMat = new THREE4.MeshStandardMaterial({
      color: map.accentTint,
      roughness: 0.45,
      metalness: 0.3
    });
    const floor = new THREE4.Mesh(new THREE4.PlaneGeometry(map.arenaSize + 8, map.arenaSize + 8), groundMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.group.add(floor);
    this.solidMeshes.push(floor);
    const bgMat = new THREE4.MeshStandardMaterial({ color: map.skyGround, roughness: 0.9, metalness: 0.05 });
    for (let i = 0; i < 18; i++) {
      const ang = i / 18 * Math.PI * 2;
      const dist = this.arenaHalfSize + 18 + i % 3 * 9;
      const h = 10 + (i * 7 + map.layoutSeed * 5) % 18;
      const w = 8 + i * 3 % 7;
      const bldg = new THREE4.Mesh(new THREE4.BoxGeometry(w, h, w), bgMat);
      bldg.position.set(Math.cos(ang) * dist, h * 0.5 - 0.5, Math.sin(ang) * dist);
      this.group.add(bldg);
    }
    const hs = this.arenaHalfSize;
    const wallH = 6.5;
    this.addBlock(0, wallH / 2, -hs, map.arenaSize, wallH, 1.8, wallMat);
    this.addBlock(0, wallH / 2, hs, map.arenaSize, wallH, 1.8, wallMat);
    this.addBlock(-hs, wallH / 2, 0, 1.8, wallH, map.arenaSize, wallMat);
    this.addBlock(hs, wallH / 2, 0, 1.8, wallH, map.arenaSize, wallMat);
    const s = map.layoutSeed;
    const isBossMap = map.id === "boss_arena";
    this.addBlock(-7.5, 0.8, 12, 4.2, 1.6, 1.2, wallMat);
    this.addBlock(7.5, 0.8, 12, 4.2, 1.6, 1.2, wallMat);
    const pillars = isBossMap ? [
      [-14, -10, 3.2, 5.5, 3.2],
      [14, -10, 3.2, 5.5, 3.2],
      [-14, 6, 3.2, 5.5, 3.2],
      [14, 6, 3.2, 5.5, 3.2],
      [-6, -2, 3, 1.6, 1.2],
      [6, -2, 3, 1.6, 1.2]
    ] : [
      [-12, 0, 4.5, 3.2, 4.5],
      [12, 0, 4.5, 3.2, 4.5],
      [-18, -14, 5.5, 4.2, 3.2],
      [18, -14, 5.5, 4.2, 3.2],
      [-5.5, -9, 3.4, 1.7, 1.3],
      [5.5, -9, 3.4, 1.7, 1.3],
      [0, -18, 8, 3, 2.4]
    ];
    for (const [x, z, w, h, d] of pillars) {
      const jitter = s * 3 % 5 - 2;
      const px = x + (Math.abs(x) > 8 ? jitter * 0.4 : 0);
      this.addBlock(px, h / 2, z, w, h, d, wallMat);
      const trim = new THREE4.Mesh(new THREE4.BoxGeometry(w + 0.08, 0.25, d + 0.08), accentMat);
      trim.position.set(px, h - 0.35, z);
      this.group.add(trim);
      this.coverPoints.push(new THREE4.Vector3(px, 0, z + d * 0.5 + 1.5));
      this.coverPoints.push(new THREE4.Vector3(px, 0, z - d * 0.5 - 1.5));
    }
    this.addBlock(-hs + 6, 1.4, -hs + 6, 8, 2.8, 8, wallMat);
    this.addBlock(-hs + 6, 0.7, -hs + 11.5, 4, 1.4, 3, wallMat);
    this.addBlock(hs - 6, 1.4, -hs + 6, 8, 2.8, 8, wallMat);
    this.addBlock(hs - 6, 0.7, -hs + 11.5, 4, 1.4, 3, wallMat);
    const barrelCoords = [
      [-4.2, 4.5],
      [4.2, 4.5],
      [-9.5, -6.5],
      [9.5, -6.5],
      [0, -13.5],
      [-15, 11],
      [15, 11]
    ];
    barrelCoords.forEach(([bx, bz], idx) => {
      const mesh = this.assets.cloneBarrel();
      mesh.position.set(bx, 0, bz);
      const id = `barrel_${idx}`;
      mesh.traverse((o) => {
        if (o instanceof THREE4.Mesh) {
          o.userData.barrelId = id;
        }
      });
      this.group.add(mesh);
      this.barrels.push({
        id,
        mesh,
        position: new THREE4.Vector3(bx, 0.6, bz),
        hp: 40,
        exploded: false
      });
    });
    const medCoords = [
      [-18, 2],
      [18, 2],
      [0, 14]
    ];
    for (const [mx, mz] of medCoords) {
      const mesh = this.assets.cloneGear("medkit");
      mesh.position.set(mx, 0.12, mz);
      this.group.add(mesh);
      this.medkits.push({
        mesh,
        position: new THREE4.Vector3(mx, 0.4, mz),
        active: true,
        respawnTimer: 0
      });
    }
    this.spawnPoints.push(
      new THREE4.Vector3(-12, 0, -22),
      new THREE4.Vector3(12, 0, -22),
      new THREE4.Vector3(0, 0, -24),
      new THREE4.Vector3(-22, 0, -6),
      new THREE4.Vector3(22, 0, -6),
      new THREE4.Vector3(-18, 0, -18),
      new THREE4.Vector3(18, 0, -18),
      new THREE4.Vector3(-22, 0, 10),
      new THREE4.Vector3(22, 0, 10)
    );
  }
  addBlock(x, y, z, w, h, d, mat) {
    const mesh = new THREE4.Mesh(new THREE4.BoxGeometry(w, h, d), mat);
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
      maxZ: z + d / 2
    });
  }
  resolveCylinderMove(pos, radius, height) {
    const bound = this.arenaHalfSize - 1.2 - radius;
    pos.x = THREE4.MathUtils.clamp(pos.x, -bound, bound);
    pos.z = THREE4.MathUtils.clamp(pos.z, -bound, bound);
    let groundedY = 0;
    for (const c of this.colliders) {
      if (pos.x + radius > c.minX && pos.x - radius < c.maxX && pos.z + radius > c.minZ && pos.z - radius < c.maxZ) {
        if (pos.y >= c.maxY - 0.55) {
          groundedY = Math.max(groundedY, c.maxY);
          continue;
        }
        if (pos.y + height <= c.minY) continue;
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
  update(dt, elapsed) {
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
  clear() {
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
};

// src/systems/input.ts
var InputController = class {
  moveX = 0;
  moveZ = 0;
  lookDeltaX = 0;
  lookDeltaY = 0;
  firing = false;
  aiming = false;
  sprinting = false;
  crouching = false;
  jumpRequested = false;
  reloadRequested = false;
  switchWeaponDelta = 0;
  requestedSlot = null;
  toggleCamRequested = false;
  isTouchDevice = false;
  pointerLocked = false;
  keys = /* @__PURE__ */ new Set();
  sensitivity = 1;
  canvas;
  active = false;
  // Touch tracking
  joyTouchId = null;
  joyOriginX = 0;
  joyOriginY = 0;
  lookTouchId = null;
  lookLastX = 0;
  lookLastY = 0;
  mouseDragging = false;
  constructor(canvas) {
    this.canvas = canvas;
    this.isTouchDevice = window.matchMedia("(pointer: coarse)").matches || "ontouchstart" in window;
    this.bindDesktop();
    this.bindTouch();
  }
  setSensitivity(s) {
    this.sensitivity = s;
  }
  setActive(active) {
    this.active = active;
    if (!active) {
      this.firing = false;
      this.aiming = false;
      this.sprinting = false;
      this.moveX = 0;
      this.moveZ = 0;
      this.lookDeltaX = 0;
      this.lookDeltaY = 0;
      this.keys.clear();
      if (document.pointerLockElement === this.canvas) {
        document.exitPointerLock?.();
      }
    }
    const touchLayer = document.getElementById("touch-layer");
    if (touchLayer) {
      touchLayer.classList.toggle("hidden", !active || !this.isTouchDevice);
    }
    const lockBanner = document.getElementById("lock-banner");
    if (lockBanner) {
      lockBanner.classList.toggle("hidden", !active || this.isTouchDevice || this.pointerLocked);
    }
  }
  bindDesktop() {
    window.addEventListener("keydown", (e) => {
      if (!this.active) return;
      this.keys.add(e.code);
      if (e.code === "Space") this.jumpRequested = true;
      if (e.code === "KeyR") this.reloadRequested = true;
      if (e.code === "KeyC") this.crouching = !this.crouching;
      if (e.code === "KeyQ") this.switchWeaponDelta = 1;
      if (e.code === "KeyV") this.toggleCamRequested = true;
      if (e.code.startsWith("Digit")) {
        const n = parseInt(e.code.replace("Digit", ""), 10);
        if (n >= 1 && n <= 7) this.requestedSlot = n;
      }
    });
    window.addEventListener("keyup", (e) => {
      this.keys.delete(e.code);
    });
    this.canvas.addEventListener("mousedown", (e) => {
      if (!this.active || this.isTouchDevice) return;
      if (!this.pointerLocked && this.canvas.requestPointerLock) {
        try {
          this.canvas.requestPointerLock();
        } catch {
        }
      }
      if (e.button === 0) {
        this.firing = true;
        this.mouseDragging = true;
      } else if (e.button === 2) {
        this.aiming = true;
      }
    });
    window.addEventListener("mouseup", (e) => {
      if (e.button === 0) {
        this.firing = false;
        this.mouseDragging = false;
      } else if (e.button === 2) {
        this.aiming = false;
      }
    });
    this.canvas.addEventListener("contextmenu", (e) => e.preventDefault());
    window.addEventListener("mousemove", (e) => {
      if (!this.active || this.isTouchDevice) return;
      if (this.pointerLocked || this.mouseDragging) {
        this.lookDeltaX += e.movementX * 24e-4 * this.sensitivity;
        this.lookDeltaY += e.movementY * 22e-4 * this.sensitivity;
      }
    });
    document.addEventListener("pointerlockchange", () => {
      this.pointerLocked = document.pointerLockElement === this.canvas;
      const lockBanner = document.getElementById("lock-banner");
      if (lockBanner && this.active && !this.isTouchDevice) {
        lockBanner.classList.toggle("hidden", this.pointerLocked);
      }
    });
    window.addEventListener("wheel", (e) => {
      if (!this.active) return;
      this.switchWeaponDelta = e.deltaY > 0 ? 1 : -1;
    });
  }
  bindTouch() {
    const joyZone = document.getElementById("joy-zone");
    const joyKnob = document.getElementById("joy-knob");
    const lookZone = document.getElementById("look-zone");
    const updateJoy = (cx, cy) => {
      const dx = cx - this.joyOriginX;
      const dy = cy - this.joyOriginY;
      const maxR = 46;
      const dist = Math.hypot(dx, dy);
      const clamped = Math.min(dist, maxR);
      const ang = Math.atan2(dy, dx);
      const nx = dist > 4 ? Math.cos(ang) * clamped / maxR : 0;
      const ny = dist > 4 ? Math.sin(ang) * clamped / maxR : 0;
      this.moveX = nx;
      this.moveZ = ny;
      if (joyKnob) {
        joyKnob.style.transform = `translate(${nx * maxR}px, ${ny * maxR}px)`;
      }
    };
    joyZone?.addEventListener("touchstart", (e) => {
      e.preventDefault();
      this.isTouchDevice = true;
      const t = e.changedTouches[0];
      this.joyTouchId = t.identifier;
      const rect = joyZone.getBoundingClientRect();
      this.joyOriginX = rect.left + rect.width / 2;
      this.joyOriginY = rect.top + rect.height / 2;
      updateJoy(t.clientX, t.clientY);
    }, { passive: false });
    window.addEventListener("touchmove", (e) => {
      if (!this.active) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (t.identifier === this.joyTouchId) {
          e.preventDefault();
          updateJoy(t.clientX, t.clientY);
        } else if (t.identifier === this.lookTouchId) {
          e.preventDefault();
          const dx = t.clientX - this.lookLastX;
          const dy = t.clientY - this.lookLastY;
          this.lookLastX = t.clientX;
          this.lookLastY = t.clientY;
          this.lookDeltaX += dx * 55e-4 * this.sensitivity;
          this.lookDeltaY += dy * 45e-4 * this.sensitivity;
        }
      }
    }, { passive: false });
    const endTouch = (e) => {
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (t.identifier === this.joyTouchId) {
          this.joyTouchId = null;
          this.moveX = 0;
          this.moveZ = 0;
          if (joyKnob) joyKnob.style.transform = "translate(0px, 0px)";
        }
        if (t.identifier === this.lookTouchId) {
          this.lookTouchId = null;
        }
      }
    };
    window.addEventListener("touchend", endTouch);
    window.addEventListener("touchcancel", endTouch);
    lookZone?.addEventListener("touchstart", (e) => {
      e.preventDefault();
      const t = e.changedTouches[0];
      this.lookTouchId = t.identifier;
      this.lookLastX = t.clientX;
      this.lookLastY = t.clientY;
    }, { passive: false });
    const bindHold = (id, onSet) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener("touchstart", (e) => {
        e.preventDefault();
        el.classList.add("active");
        onSet(true);
      }, { passive: false });
      const off = () => {
        el.classList.remove("active");
        onSet(false);
      };
      el.addEventListener("touchend", off);
      el.addEventListener("touchcancel", off);
    };
    const bindTap = (id, onTap) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener("touchstart", (e) => {
        e.preventDefault();
        onTap();
      }, { passive: false });
    };
    bindHold("t-shoot", (v) => this.firing = v);
    bindTap("t-aim", () => {
      this.aiming = !this.aiming;
      document.getElementById("t-aim")?.classList.toggle("active", this.aiming);
    });
    bindTap("t-reload", () => this.reloadRequested = true);
    bindTap("t-jump", () => this.jumpRequested = true);
    bindTap("t-crouch", () => {
      this.crouching = !this.crouching;
      document.getElementById("t-crouch")?.classList.toggle("active", this.crouching);
    });
    bindTap("t-switch", () => this.switchWeaponDelta = 1);
    bindTap("t-sprint", () => {
      this.sprinting = !this.sprinting;
      document.getElementById("t-sprint")?.classList.toggle("active", this.sprinting);
    });
  }
  poll() {
    if (!this.active) return;
    if (this.joyTouchId === null) {
      let kx = 0;
      let kz = 0;
      if (this.keys.has("KeyW") || this.keys.has("ArrowUp")) kz -= 1;
      if (this.keys.has("KeyS") || this.keys.has("ArrowDown")) kz += 1;
      if (this.keys.has("KeyA") || this.keys.has("ArrowLeft")) kx -= 1;
      if (this.keys.has("KeyD") || this.keys.has("ArrowRight")) kx += 1;
      const len = Math.hypot(kx, kz);
      if (len > 0) {
        this.moveX = kx / len;
        this.moveZ = kz / len;
      } else {
        this.moveX = 0;
        this.moveZ = 0;
      }
      if (!this.isTouchDevice) {
        this.sprinting = this.keys.has("ShiftLeft") || this.keys.has("ShiftRight");
      }
    }
    const pads = navigator.getGamepads?.();
    const gp = pads ? pads[0] : null;
    if (gp) {
      if (Math.abs(gp.axes[0]) > 0.18 || Math.abs(gp.axes[1]) > 0.18) {
        this.moveX = gp.axes[0];
        this.moveZ = gp.axes[1];
      }
      if (Math.abs(gp.axes[2]) > 0.15) this.lookDeltaX += gp.axes[2] * 0.045 * this.sensitivity;
      if (Math.abs(gp.axes[3]) > 0.15) this.lookDeltaY += gp.axes[3] * 0.038 * this.sensitivity;
      if (gp.buttons[7]?.pressed) this.firing = true;
      if (gp.buttons[6]?.pressed) this.aiming = true;
      if (gp.buttons[0]?.pressed) this.jumpRequested = true;
      if (gp.buttons[2]?.pressed) this.reloadRequested = true;
    }
  }
  consumeLook() {
    const out = { dx: this.lookDeltaX, dy: this.lookDeltaY };
    this.lookDeltaX = 0;
    this.lookDeltaY = 0;
    return out;
  }
};

// src/systems/combatants.ts
import * as THREE5 from "three";
var ARCHETYPE_CFG = {
  normal: {
    name: "Trooper",
    hp: 75,
    speed: 4.5,
    dmg: 8,
    rate: 2.2,
    weapon: "assault_rifle",
    cosmetic: { bodyColor: 1119e3, helmetStyle: "none", helmetColor: 4473924, vestColor: 3355443, hasVest: false },
    xp: 25,
    coins: 18
  },
  fast: {
    name: "Rusher",
    hp: 60,
    speed: 6.8,
    dmg: 7,
    rate: 3.4,
    weapon: "smg",
    cosmetic: { bodyColor: 1576980, helmetStyle: "tactical", helmetColor: 14235704, vestColor: 2760226, hasVest: false },
    xp: 32,
    coins: 22
  },
  armored: {
    name: "Armored Guard",
    hp: 155,
    speed: 3.6,
    dmg: 12,
    rate: 1.8,
    weapon: "shotgun",
    cosmetic: { bodyColor: 1119e3, helmetStyle: "heavy", helmetColor: 4543848, vestColor: 3424850, hasVest: true },
    xp: 45,
    coins: 30
  },
  sniper: {
    name: "Marksman",
    hp: 70,
    speed: 4.1,
    dmg: 22,
    rate: 0.75,
    weapon: "sniper",
    cosmetic: { bodyColor: 1185308, helmetStyle: "tactical", helmetColor: 4939067, vestColor: 3753772, hasVest: true },
    xp: 48,
    coins: 32
  },
  heavy: {
    name: "Heavy Gunner",
    hp: 190,
    speed: 3.2,
    dmg: 11,
    rate: 4.5,
    weapon: "lmg",
    cosmetic: { bodyColor: 1315348, helmetStyle: "heavy", helmetColor: 13204264, vestColor: 4863008, hasVest: true },
    xp: 55,
    coins: 38
  },
  elite: {
    name: "Elite Spec-Ops",
    hp: 145,
    speed: 5.5,
    dmg: 14,
    rate: 3.2,
    weapon: "plasma_rifle",
    cosmetic: { bodyColor: 856602, helmetStyle: "heavy", helmetColor: 1612499, vestColor: 1583677, hasVest: true },
    xp: 65,
    coins: 45
  },
  commander: {
    name: "Enemy Commander",
    hp: 240,
    speed: 5,
    dmg: 16,
    rate: 3.6,
    weapon: "assault_rifle",
    cosmetic: { bodyColor: 1707280, helmetStyle: "heavy", helmetColor: 15120442, vestColor: 6035488, hasVest: true },
    xp: 85,
    coins: 60
  }
};
function createEnemyCombatant(id, archetype, pos, levelScale, team, assets, customName) {
  const cfg = ARCHETYPE_CFG[archetype];
  const cosmetic = team === "ally" ? { bodyColor: 1119517, helmetStyle: "tactical", helmetColor: 3049182, vestColor: 2313333, hasVest: true } : { ...cfg.cosmetic };
  const rig = new StickmanRig({
    entityId: id,
    cosmetic,
    scale: archetype === "heavy" || archetype === "commander" ? 1.12 : 1,
    assets
  });
  rig.equipWeapon(cfg.weapon, team === "ally" ? "blue_neon" : "tactical_black");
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
    velocity: new THREE5.Vector3(),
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
    aiState: "chase",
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
    labelEl: null
  };
}
function createBossCombatant(id, bossInfo, pos, assets) {
  const weaponMap = {
    melee_giant: "shotgun",
    fast_ranged: "smg",
    shield_titan: "lmg",
    sniper_boss: "sniper",
    heavy_boss: "lmg",
    final_boss: "plasma_rifle"
  };
  const weapon = weaponMap[bossInfo.archetype];
  const rig = new StickmanRig({
    entityId: id,
    cosmetic: {
      bodyColor: 723984,
      helmetStyle: "heavy",
      helmetColor: bossInfo.accentColor,
      vestColor: 2106412,
      hasVest: true
    },
    scale: bossInfo.scale,
    isBoss: true,
    bossAccentColor: bossInfo.accentColor,
    hasShield: bossInfo.archetype === "shield_titan",
    assets
  });
  rig.equipWeapon(weapon, "legendary");
  rig.root.position.copy(pos);
  return {
    id,
    name: bossInfo.name,
    team: "enemy",
    isBoss: true,
    bossArchetype: bossInfo.archetype,
    rig,
    position: pos.clone(),
    velocity: new THREE5.Vector3(),
    yaw: 0,
    hp: bossInfo.hp,
    maxHp: bossInfo.hp,
    damage: bossInfo.damage,
    speed: bossInfo.speed,
    fireCooldown: 1.2,
    fireRate: bossInfo.archetype === "sniper_boss" ? 0.9 : 3.2,
    weaponId: weapon,
    alive: true,
    deathTimer: 0,
    slowTimer: 0,
    aiState: "chase",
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
    labelEl: null
  };
}
function getAnimStateForCombatant(c, speedRatio) {
  if (!c.alive) return "death";
  if (c.aiState === "reload") return "reload";
  if (speedRatio > 0.7) return "sprint";
  if (speedRatio > 0.15) return "run";
  return "idle";
}

// src/ui/modals.ts
var ModalManager = class {
  constructor(save, cb) {
    this.save = save;
    this.cb = cb;
    document.getElementById("btn-modal-close")?.addEventListener("click", () => {
      this.cb.onUiClick();
      this.close();
    });
  }
  save;
  cb;
  backdrop = document.getElementById("modal-backdrop");
  titleEl = document.getElementById("modal-title");
  bodyEl = document.getElementById("modal-body");
  selectedWeapon = "assault_rifle";
  armoryTab = "weapons";
  close() {
    this.backdrop.classList.add("hidden");
  }
  openArmory() {
    this.selectedWeapon = this.save.equippedWeapon;
    this.titleEl.textContent = "TACTICAL ARMORY & UPGRADES";
    this.backdrop.classList.remove("hidden");
    this.renderArmory();
  }
  renderArmory() {
    const wId = this.selectedWeapon;
    const upg = this.save.weaponUpgrades[wId];
    const stats = getEffectiveWeaponStats(wId, upg);
    this.bodyEl.innerHTML = `
      <div class="tabs-row">
        <button class="tab-btn ${this.armoryTab === "weapons" ? "active" : ""}" data-atab="weapons">WEAPONS (7)</button>
        <button class="tab-btn ${this.armoryTab === "upgrades" ? "active" : ""}" data-atab="upgrades">UPGRADES (LV 1-20)</button>
        <button class="tab-btn ${this.armoryTab === "skins" ? "active" : ""}" data-atab="skins">WEAPON SKINS (7)</button>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;font-size:13px;color:var(--muted);">
        <span>Selected: <b style="color:var(--accent)">${stats.name}</b></span>
        <span>Coins: <b style="color:#ffd166">${this.save.coins}</b> | Parts: <b style="color:var(--cyan)">${this.save.parts}</b></span>
      </div>
      <div id="armory-content"></div>
    `;
    this.bodyEl.querySelectorAll("[data-atab]").forEach((btn) => {
      btn.onclick = () => {
        this.cb.onUiClick();
        this.armoryTab = btn.dataset.atab;
        this.renderArmory();
      };
    });
    const content = this.bodyEl.querySelector("#armory-content");
    if (this.armoryTab === "weapons") {
      const grid = document.createElement("div");
      grid.className = "armory-grid";
      for (const w of WEAPON_LIST) {
        const unlocked = this.save.unlockedWeapons.includes(w.id);
        const equipped = this.save.equippedWeapon === w.id;
        const eff = getEffectiveWeaponStats(w.id, this.save.weaponUpgrades[w.id]);
        const card = document.createElement("div");
        card.className = `item-card ${this.selectedWeapon === w.id ? "selected" : ""}`;
        card.innerHTML = `
          <div class="it-title">${w.name}</div>
          <div class="it-sub">DMG ${eff.damage} \u2022 RPM ${Math.round(eff.fireRate * 60)} \u2022 MAG ${eff.magSize}</div>
          <div class="stat-row"><span>DMG</span><div class="stat-bar"><div class="stat-fill" style="width:${Math.min(100, eff.damage)}%"></div></div></div>
          <div class="stat-row"><span>ROF</span><div class="stat-bar"><div class="stat-fill" style="width:${Math.min(100, eff.fireRate * 6.5)}%"></div></div></div>
          <button class="btn-nav" style="margin-top:4px;border-color:${equipped ? "var(--green)" : "var(--accent)"}">
            ${equipped ? "EQUIPPED" : unlocked ? "EQUIP" : `UNLOCK (${w.unlockCost} C)`}
          </button>
        `;
        card.onclick = () => {
          this.selectedWeapon = w.id;
          this.renderArmory();
        };
        card.querySelector("button").onclick = (e) => {
          e.stopPropagation();
          this.cb.onUiClick();
          if (unlocked) {
            this.save.equippedWeapon = w.id;
            this.selectedWeapon = w.id;
            this.cb.onSaveChanged();
            this.cb.onSoldierChanged();
            this.renderArmory();
          } else if (this.save.coins >= w.unlockCost) {
            this.save.coins -= w.unlockCost;
            this.save.unlockedWeapons.push(w.id);
            this.save.equippedWeapon = w.id;
            this.selectedWeapon = w.id;
            this.cb.onSaveChanged();
            this.cb.onSoldierChanged();
            this.renderArmory();
          }
        };
        grid.appendChild(card);
      }
      content.appendChild(grid);
    } else if (this.armoryTab === "upgrades") {
      const grid = document.createElement("div");
      grid.className = "upgrade-grid";
      const keys = Object.keys(UPGRADE_LABELS);
      for (const key of keys) {
        const lvl = upg[key] || 1;
        const cost = getUpgradeCost(lvl);
        const maxed = lvl >= 20;
        const canAfford = !maxed && this.save.coins >= cost.coins && this.save.parts >= cost.parts;
        const card = document.createElement("div");
        card.className = "item-card";
        card.innerHTML = `
          <div class="stat-row"><b>${UPGRADE_LABELS[key]}</b><span style="color:var(--accent)">LV ${lvl}/20</span></div>
          <div class="stat-bar"><div class="stat-fill" style="width:${lvl / 20 * 100}%"></div></div>
          <button class="btn-nav" ${maxed ? "disabled" : ""} style="margin-top:4px;opacity:${canAfford || maxed ? 1 : 0.55}">
            ${maxed ? "MAX LEVEL" : `UPGRADE (${cost.coins}C + ${cost.parts}P)`}
          </button>
        `;
        card.querySelector("button").onclick = () => {
          if (!canAfford) return;
          this.cb.onUiClick();
          this.save.coins -= cost.coins;
          this.save.parts -= cost.parts;
          upg[key] = lvl + 1;
          this.cb.onSaveChanged();
          this.renderArmory();
        };
        grid.appendChild(card);
      }
      content.appendChild(grid);
    } else {
      const grid = document.createElement("div");
      grid.className = "armory-grid";
      for (const skin of WEAPON_SKINS) {
        const owned = this.save.unlockedSkins.includes(skin.id);
        const active = this.save.weaponSkins[wId] === skin.id;
        const hex = "#" + skin.color.toString(16).padStart(6, "0");
        const card = document.createElement("div");
        card.className = `item-card ${active ? "selected" : ""}`;
        card.innerHTML = `
          <div style="height:26px;border-radius:5px;background:${hex};border:1px solid rgba(255,255,255,0.2)"></div>
          <div class="it-title">${skin.name}</div>
          <button class="btn-nav">${active ? "APPLIED" : owned ? "APPLY" : `BUY (${skin.cost} C)`}</button>
        `;
        card.querySelector("button").onclick = () => {
          this.cb.onUiClick();
          if (owned) {
            this.save.weaponSkins[wId] = skin.id;
            this.cb.onSaveChanged();
            this.cb.onSoldierChanged();
            this.renderArmory();
          } else if (this.save.coins >= skin.cost) {
            this.save.coins -= skin.cost;
            this.save.unlockedSkins.push(skin.id);
            this.save.weaponSkins[wId] = skin.id;
            this.cb.onSaveChanged();
            this.cb.onSoldierChanged();
            this.renderArmory();
          }
        };
        grid.appendChild(card);
      }
      content.appendChild(grid);
    }
  }
  openSoldier() {
    this.titleEl.textContent = "3D STICKMAN CUSTOMIZATION";
    this.backdrop.classList.remove("hidden");
    const bodyColors = [
      { name: "Gloss Black", hex: 1119e3 },
      { name: "Stealth Navy", hex: 1451067 },
      { name: "Crimson Ops", hex: 4526616 },
      { name: "Carbon Silver", hex: 3883597 },
      { name: "Arctic White", hex: 14213355 }
    ];
    const helmetColors = [
      { name: "UN Blue", hex: 3108016 },
      { name: "Olive Drab", hex: 4939067 },
      { name: "Spec-Ops Black", hex: 1777704 },
      { name: "Desert Tan", hex: 12755563 },
      { name: "Crimson Gold", hex: 13183530 }
    ];
    this.bodyEl.innerHTML = `
      <div class="item-card">
        <div class="it-title">HELMET & ARMOR</div>
        <div class="tabs-row">
          <button class="tab-btn ${this.save.soldier.helmetStyle === "none" ? "active" : ""}" data-helm="none">NO HELMET</button>
          <button class="tab-btn ${this.save.soldier.helmetStyle === "tactical" ? "active" : ""}" data-helm="tactical">TACTICAL HELMET</button>
          <button class="tab-btn ${this.save.soldier.helmetStyle === "heavy" ? "active" : ""}" data-helm="heavy">HEAVY TITAN HELMET</button>
          <button class="tab-btn ${this.save.soldier.hasVest ? "active" : ""}" id="btn-vest-toggle">VEST: ${this.save.soldier.hasVest ? "ON" : "OFF"}</button>
        </div>
      </div>
      <div class="item-card">
        <div class="it-title">STICKMAN BODY COLOR</div>
        <div class="tabs-row" id="body-colors"></div>
      </div>
      <div class="item-card">
        <div class="it-title">HELMET COLOR</div>
        <div class="tabs-row" id="helmet-colors"></div>
      </div>
    `;
    this.bodyEl.querySelectorAll("[data-helm]").forEach((b) => {
      b.onclick = () => {
        this.cb.onUiClick();
        this.save.soldier.helmetStyle = b.dataset.helm;
        this.cb.onSaveChanged();
        this.cb.onSoldierChanged();
        this.openSoldier();
      };
    });
    this.bodyEl.querySelector("#btn-vest-toggle").onclick = () => {
      this.cb.onUiClick();
      this.save.soldier.hasVest = !this.save.soldier.hasVest;
      this.cb.onSaveChanged();
      this.cb.onSoldierChanged();
      this.openSoldier();
    };
    const bcWrap = this.bodyEl.querySelector("#body-colors");
    for (const c of bodyColors) {
      const btn = document.createElement("button");
      btn.className = `tab-btn ${this.save.soldier.bodyColor === c.hex ? "active" : ""}`;
      btn.textContent = c.name;
      btn.onclick = () => {
        this.cb.onUiClick();
        this.save.soldier.bodyColor = c.hex;
        this.cb.onSaveChanged();
        this.cb.onSoldierChanged();
        this.openSoldier();
      };
      bcWrap.appendChild(btn);
    }
    const hcWrap = this.bodyEl.querySelector("#helmet-colors");
    for (const c of helmetColors) {
      const btn = document.createElement("button");
      btn.className = `tab-btn ${this.save.soldier.helmetColor === c.hex ? "active" : ""}`;
      btn.textContent = c.name;
      btn.onclick = () => {
        this.cb.onUiClick();
        this.save.soldier.helmetColor = c.hex;
        this.cb.onSaveChanged();
        this.cb.onSoldierChanged();
        this.openSoldier();
      };
      hcWrap.appendChild(btn);
    }
  }
  openProfile() {
    this.titleEl.textContent = "OPERATIVE PROFILE & DAILY REWARDS";
    this.backdrop.classList.remove("hidden");
    const needXp = xpForNextLevel(this.save.level);
    const pct = Math.min(100, Math.round(this.save.xp / needXp * 100));
    const today = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
    const canClaim = this.save.lastDailyClaim !== today;
    this.bodyEl.innerHTML = `
      <div class="armory-grid">
        <div class="item-card">
          <div class="it-sub">CALLSIGN & ID</div>
          <div class="it-title">${this.save.playerName}</div>
          <div class="it-sub">${this.save.playerId} \u2022 ${getPlayerRank(this.save.level)}</div>
        </div>
        <div class="item-card">
          <div class="it-sub">LEVEL ${this.save.level} PROGRESS</div>
          <div class="it-title">${this.save.xp} / ${needXp} XP</div>
          <div class="stat-bar"><div class="stat-fill" style="width:${pct}%"></div></div>
        </div>
        <div class="item-card">
          <div class="it-sub">COMBAT RECORD</div>
          <div class="it-title">${this.save.totalKills} KILLS</div>
          <div class="it-sub">${this.save.totalHeadshots} Headshots \u2022 ${this.save.bossVictories} Boss Wins</div>
        </div>
        <div class="item-card">
          <div class="it-sub">DAILY SUPPLY DROP (STREAK ${this.save.dailyStreak})</div>
          <div class="it-title">+150 COINS & +8 PARTS</div>
          <button id="btn-claim-daily" class="btn-nav" ${canClaim ? "" : "disabled"}>
            ${canClaim ? "CLAIM DAILY REWARD" : "CLAIMED TODAY"}
          </button>
        </div>
      </div>
    `;
    this.bodyEl.querySelector("#btn-claim-daily").onclick = () => {
      if (!canClaim) return;
      this.cb.onUiClick();
      this.save.lastDailyClaim = today;
      this.save.dailyStreak += 1;
      this.save.coins += 150;
      this.save.parts += 8;
      this.cb.onSaveChanged();
      this.openProfile();
    };
  }
  openSettings() {
    this.titleEl.textContent = "SYSTEM & GRAPHICS SETTINGS";
    this.backdrop.classList.remove("hidden");
    const s = this.save.settings;
    this.bodyEl.innerHTML = `
      <div class="item-card">
        <div class="it-title">GRAPHICS QUALITY</div>
        <div class="tabs-row">
          ${["low", "medium", "high", "ultra"].map((q) => `<button class="tab-btn ${s.graphics === q ? "active" : ""}" data-gfx="${q}">${q.toUpperCase()}</button>`).join("")}
        </div>
      </div>
      <div class="item-card">
        <div class="it-title">TARGET FPS CAP</div>
        <div class="tabs-row">
          ${[30, 60, 90].map((f) => `<button class="tab-btn ${s.fpsCap === f ? "active" : ""}" data-fps="${f}">${f} FPS</button>`).join("")}
        </div>
      </div>
      <div class="item-card">
        <div class="stat-row"><span>MUSIC VOLUME</span><span>${Math.round(s.bgmVolume * 100)}%</span></div>
        <input id="set-bgm" type="range" min="0" max="1" step="0.05" value="${s.bgmVolume}">
        <div class="stat-row"><span>SFX VOLUME</span><span>${Math.round(s.sfxVolume * 100)}%</span></div>
        <input id="set-sfx" type="range" min="0" max="1" step="0.05" value="${s.sfxVolume}">
        <div class="stat-row"><span>AIM SENSITIVITY</span><span>${s.sensitivity.toFixed(1)}x</span></div>
        <input id="set-sens" type="range" min="0.4" max="2.2" step="0.1" value="${s.sensitivity}">
        <button id="set-vib" class="tab-btn ${s.vibration ? "active" : ""}" style="margin-top:6px;">HAPTIC VIBRATION: ${s.vibration ? "ON" : "OFF"}</button>
      </div>
    `;
    this.bodyEl.querySelectorAll("[data-gfx]").forEach((b) => {
      b.onclick = () => {
        this.cb.onUiClick();
        s.graphics = b.dataset.gfx;
        this.cb.onSaveChanged();
        this.cb.onSettingsChanged();
        this.openSettings();
      };
    });
    this.bodyEl.querySelectorAll("[data-fps]").forEach((b) => {
      b.onclick = () => {
        this.cb.onUiClick();
        s.fpsCap = Number(b.dataset.fps);
        this.cb.onSaveChanged();
        this.cb.onSettingsChanged();
        this.openSettings();
      };
    });
    this.bodyEl.querySelector("#set-bgm").oninput = (e) => {
      s.bgmVolume = Number(e.target.value);
      this.cb.onSettingsChanged();
      this.cb.onSaveChanged();
    };
    this.bodyEl.querySelector("#set-sfx").oninput = (e) => {
      s.sfxVolume = Number(e.target.value);
      this.cb.onSettingsChanged();
      this.cb.onSaveChanged();
    };
    this.bodyEl.querySelector("#set-sens").oninput = (e) => {
      s.sensitivity = Number(e.target.value);
      this.cb.onSettingsChanged();
      this.cb.onSaveChanged();
    };
    this.bodyEl.querySelector("#set-vib").onclick = () => {
      s.vibration = !s.vibration;
      this.cb.onSaveChanged();
      this.openSettings();
    };
  }
};

// src/main.ts
var ALLY_NAMES = ["ALPHA-2", "VIPER-4", "GHOST-7", "HAWK-9"];
var BOT_NAMES = ["DRAKE", "KNOX", "REAPER", "VOLT", "BLAZE", "SHADOW", "APEX"];
var StickmanStrikeGame = class {
  canvas = document.getElementById("game-canvas");
  renderer;
  composer;
  bloomPass;
  scene = new THREE6.Scene();
  camera = new THREE6.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.12, 320);
  timer = new THREE6.Timer();
  raycaster = new THREE6.Raycaster();
  sound = new SoundEngine();
  assets = new AssetLibrary();
  arena;
  vfx;
  input;
  modals;
  save;
  // Game state
  screen = "title";
  mode = "campaign";
  selectedMapIndex = 0;
  paused = false;
  elapsed = 0;
  // Player state
  playerRig;
  playerPos = new THREE6.Vector3(0, 0, 20);
  playerVel = new THREE6.Vector3();
  playerYaw = 0;
  playerPitch = 0;
  playerGrounded = true;
  playerHp = 100;
  playerMaxHp = 100;
  playerArmor = 100;
  playerMaxArmor = 100;
  playerSlowTimer = 0;
  firstPerson = false;
  // Weapon runtime state
  currentWeapon = "assault_rifle";
  ammoInMag = 30;
  ammoReserve = 150;
  fireCooldown = 0;
  reloadTimer = 0;
  camShake = 0;
  hitmarkerTimer = 0;
  dmgVignette = 0;
  // Cinematic Slow-Motion state
  timeScale = 1;
  slowMoTimer = 0;
  slowMoFocus = new THREE6.Vector3();
  cineBannerTimer = 0;
  // Match state
  combatants = [];
  matchKills = 0;
  matchHeadshots = 0;
  matchScore = 0;
  matchXp = 0;
  matchCoins = 0;
  survivalWave = 1;
  waveSpawnTimer = 0;
  bossEntity = null;
  lastHudSync = 0;
  async boot() {
    this.setLoadProgress(10, "LOADING OPERATIVE PROFILE...");
    this.save = await loadPlayerSave();
    this.currentWeapon = this.save.equippedWeapon;
    this.renderer = new THREE6.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: "high-performance" });
    this.renderer.outputColorSpace = THREE6.SRGBColorSpace;
    this.renderer.toneMapping = THREE6.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE6.PCFShadowMap;
    const w = window.innerWidth || 1280;
    const h = window.innerHeight || 720;
    this.renderer.setSize(w, h);
    this.applyGraphicsSettings();
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(new THREE6.Vector2(w * 0.5, h * 0.5), 0.28, 0.4, 0.88);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());
    await Promise.all([
      this.assets.loadAll((p, m) => this.setLoadProgress(p, m)),
      this.sound.preload()
    ]);
    this.sound.setVolumes(this.save.settings.bgmVolume, this.save.settings.sfxVolume);
    this.arena = new ArenaBuilder(this.scene, this.assets);
    this.vfx = new VfxSystem(this.scene);
    this.input = new InputController(this.canvas);
    this.input.setSensitivity(this.save.settings.sensitivity);
    this.modals = new ModalManager(this.save, {
      onSaveChanged: () => {
        this.refreshMenuStats();
        void persistPlayerSave(this.save);
      },
      onSoldierChanged: () => this.rebuildPlayerRig(),
      onSettingsChanged: () => {
        this.applyGraphicsSettings();
        this.sound.setVolumes(this.save.settings.bgmVolume, this.save.settings.sfxVolume);
        this.input.setSensitivity(this.save.settings.sensitivity);
      },
      onUiClick: () => {
        this.sound.unlock();
        this.sound.playUiClick();
      }
    });
    this.arena.buildMap(MAPS[this.selectedMapIndex]);
    this.rebuildPlayerRig();
    this.setLoadProgress(88, "COMPILING SHADERS...");
    await this.warmupShaders();
    this.setLoadProgress(100, "READY FOR DEPLOYMENT");
    this.bindUiEvents();
    this.setupLifecycleAndDebugHandle();
    this.enterTitleScreen();
    const gate = document.getElementById("loading-gate");
    if (gate) {
      gate.setAttribute("data-gate", "ready");
      gate.classList.add("hidden");
    }
    requestAnimationFrame((t) => this.loop(t));
  }
  setLoadProgress(pct, text) {
    const bar = document.getElementById("load-bar-fill");
    const st = document.getElementById("load-status");
    if (bar) bar.style.width = `${pct}%`;
    if (st) st.textContent = text;
  }
  async warmupShaders() {
    const staging = new THREE6.Group();
    for (const o of this.vfx.warmupObjects) staging.add(o);
    this.scene.add(staging);
    try {
      await this.renderer.compileAsync(this.scene, this.camera);
      this.composer.render();
      await new Promise((r) => requestAnimationFrame(() => r()));
    } finally {
      for (const o of [...staging.children]) staging.remove(o);
      this.scene.remove(staging);
    }
  }
  applyGraphicsSettings() {
    const q = this.save.settings.graphics;
    const maxDpr = q === "low" ? 1 : q === "medium" ? 1.25 : q === "high" ? 1.5 : 2;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    this.renderer.shadowMap.enabled = q !== "low";
    if (this.bloomPass) {
      this.bloomPass.enabled = q !== "low";
      this.bloomPass.strength = q === "ultra" ? 0.34 : 0.26;
    }
  }
  rebuildPlayerRig() {
    if (this.playerRig) {
      this.scene.remove(this.playerRig.root);
    }
    this.playerRig = new StickmanRig({
      entityId: "player",
      cosmetic: this.save.soldier,
      assets: this.assets
    });
    this.currentWeapon = this.save.equippedWeapon;
    this.playerRig.equipWeapon(this.currentWeapon, this.save.weaponSkins[this.currentWeapon]);
    this.playerRig.root.position.copy(this.playerPos);
    this.scene.add(this.playerRig.root);
  }
  bindUiEvents() {
    const unlockAudio = () => {
      this.sound.unlock();
      this.sound.playBgm(this.screen === "playing" ? "combat" : "menu");
    };
    window.addEventListener("pointerdown", unlockAudio, { once: true });
    document.getElementById("btn-play")?.addEventListener("click", () => {
      unlockAudio();
      this.sound.playUiClick();
      this.startMatch(this.mode);
    });
    document.querySelectorAll(".btn-tac[data-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        unlockAudio();
        this.sound.playUiClick();
        this.mode = btn.dataset.mode;
        document.querySelectorAll(".btn-tac[data-mode]").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        if (this.mode === "boss" || this.mode === "coop_boss") {
          this.selectedMapIndex = MAPS.length - 1;
        }
        this.updateBriefingCard();
      });
    });
    document.getElementById("btn-map-prev")?.addEventListener("click", () => {
      this.sound.unlock();
      this.sound.playUiClick();
      this.selectedMapIndex = (this.selectedMapIndex - 1 + MAPS.length) % MAPS.length;
      this.arena.buildMap(MAPS[this.selectedMapIndex]);
      this.updateBriefingCard();
    });
    document.getElementById("btn-map-next")?.addEventListener("click", () => {
      this.sound.unlock();
      this.sound.playUiClick();
      this.selectedMapIndex = (this.selectedMapIndex + 1) % MAPS.length;
      this.arena.buildMap(MAPS[this.selectedMapIndex]);
      this.updateBriefingCard();
    });
    document.getElementById("btn-armory")?.addEventListener("click", () => {
      unlockAudio();
      this.sound.playUiClick();
      this.modals.openArmory();
    });
    document.getElementById("btn-soldier")?.addEventListener("click", () => {
      unlockAudio();
      this.sound.playUiClick();
      this.modals.openSoldier();
    });
    document.getElementById("btn-profile")?.addEventListener("click", () => {
      unlockAudio();
      this.sound.playUiClick();
      this.modals.openProfile();
    });
    document.getElementById("btn-settings")?.addEventListener("click", () => {
      unlockAudio();
      this.sound.playUiClick();
      this.modals.openSettings();
    });
    document.getElementById("btn-cam-toggle")?.addEventListener("click", () => {
      this.sound.playUiClick();
      this.toggleCameraView();
    });
    document.getElementById("btn-mute")?.addEventListener("click", () => {
      const muted = this.sound.toggleMute();
      const b = document.getElementById("btn-mute");
      if (b) b.textContent = muted ? "MUTE" : "SFX";
    });
    document.getElementById("btn-pause")?.addEventListener("click", () => {
      this.sound.playUiClick();
      this.enterTitleScreen();
    });
    document.getElementById("btn-res-next")?.addEventListener("click", () => {
      this.sound.playUiClick();
      this.startMatch(this.mode);
    });
    document.getElementById("btn-res-menu")?.addEventListener("click", () => {
      this.sound.playUiClick();
      this.enterTitleScreen();
    });
  }
  toggleCameraView() {
    this.firstPerson = !this.firstPerson;
    this.playerRig.root.visible = !this.firstPerson;
    const b = document.getElementById("btn-cam-toggle");
    if (b) b.textContent = this.firstPerson ? "1P" : "3P";
  }
  setupLifecycleAndDebugHandle() {
    const onResize = () => {
      const w = window.innerWidth || 1280;
      const h = window.innerHeight || 720;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
      this.composer.setSize(w, h);
    };
    window.addEventListener("resize", onResize);
    this.canvas.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      this.paused = true;
    });
    this.canvas.addEventListener("webglcontextrestored", () => {
      this.paused = false;
    });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        this.paused = true;
      } else {
        this.paused = false;
        this.timer.reset();
      }
    });
    registerAutoSave(() => ({ stickman_strike_save_v1: this.save }), { intervalMs: 12e3 });
    window.game = {
      state: {
        screen: this.screen,
        mode: this.mode,
        score: 0,
        lives: 1,
        hp: 100,
        armor: 100,
        kills: 0,
        headshots: 0,
        enemiesRemaining: 0,
        bossActive: false,
        bossHp: 0,
        campaignLevel: this.save.campaignLevel,
        weapon: this.currentWeapon,
        ammo: this.ammoInMag,
        player: { x: 0, y: 0, z: 20 }
      },
      sim: (seconds) => {
        const step = 1 / 60;
        const steps = Math.max(1, Math.round(seconds / step));
        for (let i = 0; i < steps; i++) {
          this.stepSimulation(step);
        }
        this.syncDebugState();
      },
      pause: () => this.paused = true,
      resume: () => this.paused = false,
      startMode: (m) => this.startMatch(m)
    };
  }
  enterTitleScreen() {
    this.screen = "title";
    this.input.setActive(false);
    this.clearCombatants();
    this.firstPerson = false;
    this.playerRig.root.visible = true;
    this.playerPos.set(0.35, 0, 10.5);
    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.root.rotation.set(0, Math.PI - 0.35, 0);
    document.getElementById("menu-screen")?.classList.remove("hidden");
    document.getElementById("hud-screen")?.classList.add("hidden");
    document.getElementById("results-screen")?.classList.add("hidden");
    this.sound.playBgm("menu");
    this.refreshMenuStats();
    this.updateBriefingCard();
    this.syncDebugState();
  }
  refreshMenuStats() {
    const el = (id, v) => {
      const n = document.getElementById(id);
      if (n) n.textContent = String(v);
    };
    el("m-lvl", this.save.level);
    el("m-coins", this.save.coins);
    el("m-parts", this.save.parts);
    el("m-camp-sub", `Level ${this.save.campaignLevel} - Ops`);
  }
  updateBriefingCard() {
    const map = MAPS[this.selectedMapIndex];
    const modeNames = {
      campaign: [
        `CAMPAIGN LEVEL ${this.save.campaignLevel}`,
        this.save.campaignLevel % 5 === 0 ? "BOSS MILESTONE! Eliminate the Giant Boss and its guards." : "Eliminate hostile stickman squad. Headshots trigger slow-mo!"
      ],
      boss: ["DIRECT BOSS ASSAULT", "Face a towering Giant Boss with multi-phase attacks."],
      tdm: ["TEAM DEATHMATCH (4v4)", "Fight alongside tactical allies. First team to 20 kills wins."],
      ffa: ["FREE FOR ALL SKIRMISH", "Every stickman for themselves. Reach 15 kills to win!"],
      coop_boss: ["CO-OP TITAN RAID", "Team up with 3 AI allies to bring down a Giant Titan Boss!"],
      survival: ["ENDLESS SURVIVAL", "Hold out against escalating waves and mini-bosses."]
    };
    const [t, d] = modeNames[this.mode];
    const mEl = document.getElementById("brief-mode");
    const dEl = document.getElementById("brief-desc");
    const mpEl = document.getElementById("brief-map");
    if (mEl) mEl.textContent = t;
    if (dEl) dEl.textContent = d;
    if (mpEl) mpEl.textContent = map.name;
  }
  startMatch(mode) {
    this.mode = mode;
    this.screen = "playing";
    this.modals.close();
    this.clearCombatants();
    const map = MAPS[this.selectedMapIndex];
    this.arena.buildMap(map);
    this.playerPos.set(0, 0, this.arena.arenaHalfSize - 10);
    this.playerVel.set(0, 0, 0);
    this.playerYaw = 0;
    this.playerPitch = -0.05;
    this.playerHp = this.playerMaxHp;
    this.playerArmor = this.playerMaxArmor;
    this.playerSlowTimer = 0;
    this.matchKills = 0;
    this.matchHeadshots = 0;
    this.matchScore = 0;
    this.matchXp = 0;
    this.matchCoins = 0;
    this.survivalWave = 1;
    this.waveSpawnTimer = 0;
    this.timeScale = 1;
    this.slowMoTimer = 0;
    this.bossEntity = null;
    this.equipPlayerWeapon(this.save.equippedWeapon);
    document.getElementById("menu-screen")?.classList.add("hidden");
    document.getElementById("results-screen")?.classList.add("hidden");
    document.getElementById("hud-screen")?.classList.remove("hidden");
    document.getElementById("boss-bar-wrap")?.classList.add("hidden");
    document.getElementById("scoreboard-mini")?.classList.toggle("hidden", mode !== "tdm" && mode !== "ffa");
    const kf = document.getElementById("kill-feed");
    if (kf) kf.innerHTML = "";
    this.spawnInitialCombatants();
    this.input.setActive(true);
    this.sound.playBgm("combat");
    this.syncHud();
    this.syncDebugState();
  }
  equipPlayerWeapon(id) {
    if (!this.save.unlockedWeapons.includes(id)) return;
    this.currentWeapon = id;
    this.save.equippedWeapon = id;
    const eff = getEffectiveWeaponStats(id, this.save.weaponUpgrades[id]);
    this.ammoInMag = eff.magSize;
    this.ammoReserve = eff.reserveAmmo;
    this.reloadTimer = 0;
    this.fireCooldown = 0.15;
    this.playerRig.equipWeapon(id, this.save.weaponSkins[id]);
  }
  spawnInitialCombatants() {
    const lvl = this.save.campaignLevel;
    const spawns = this.arena.spawnPoints;
    const pickArchetype = (idx) => {
      if (lvl <= 3) return idx % 3 === 0 ? "fast" : "normal";
      if (lvl <= 10) return ["normal", "fast", "armored", "sniper"][idx % 4];
      return ["fast", "armored", "sniper", "heavy", "elite", "commander"][idx % 6];
    };
    if (this.mode === "campaign") {
      const isBossLevel = lvl % 5 === 0;
      const count = isBossLevel ? 4 : Math.min(10, 5 + Math.floor(lvl * 0.6));
      for (let i = 0; i < count; i++) {
        const sp = spawns[i % spawns.length].clone();
        sp.x += (Math.random() - 0.5) * 4;
        this.addCombatant(createEnemyCombatant(`enemy_${i}`, pickArchetype(i), sp, lvl, "enemy", this.assets));
      }
      if (isBossLevel) {
        this.spawnBoss(lvl);
      }
    } else if (this.mode === "boss") {
      this.spawnBoss(Math.max(5, Math.ceil(lvl / 5) * 5));
      for (let i = 0; i < 3; i++) {
        this.addCombatant(createEnemyCombatant(`guard_${i}`, "armored", spawns[i % spawns.length].clone(), lvl, "enemy", this.assets));
      }
    } else if (this.mode === "coop_boss") {
      const bossLvl = Math.max(10, Math.ceil(lvl / 5) * 5);
      this.spawnBoss(bossLvl);
      for (let i = 0; i < 3; i++) {
        const allyPos = new THREE6.Vector3(-6 + i * 6, 0, this.arena.arenaHalfSize - 14);
        this.addCombatant(createEnemyCombatant(`ally_${i}`, "elite", allyPos, lvl, "ally", this.assets, ALLY_NAMES[i]));
      }
    } else if (this.mode === "tdm") {
      for (let i = 0; i < 3; i++) {
        const allyPos = new THREE6.Vector3(-6 + i * 6, 0, this.arena.arenaHalfSize - 14);
        this.addCombatant(createEnemyCombatant(`ally_${i}`, "normal", allyPos, lvl, "ally", this.assets, ALLY_NAMES[i]));
      }
      for (let i = 0; i < 4; i++) {
        this.addCombatant(createEnemyCombatant(`opp_${i}`, pickArchetype(i), spawns[i % spawns.length].clone(), lvl, "enemy", this.assets, BOT_NAMES[i]));
      }
    } else if (this.mode === "ffa") {
      for (let i = 0; i < 7; i++) {
        this.addCombatant(createEnemyCombatant(`ffa_${i}`, pickArchetype(i), spawns[i % spawns.length].clone(), lvl, "ffa", this.assets, BOT_NAMES[i % BOT_NAMES.length]));
      }
    } else if (this.mode === "survival") {
      this.spawnSurvivalWave();
    }
  }
  spawnSurvivalWave() {
    const count = 4 + this.survivalWave * 2;
    const spawns = this.arena.spawnPoints;
    const pool = ["normal", "fast", "armored", "sniper", "heavy", "elite"];
    for (let i = 0; i < Math.min(count, 10); i++) {
      const arch = pool[Math.min(pool.length - 1, Math.floor(Math.random() * (1 + this.survivalWave)))];
      const sp = spawns[i % spawns.length].clone();
      sp.x += (Math.random() - 0.5) * 5;
      this.addCombatant(createEnemyCombatant(`w${this.survivalWave}_${i}`, arch, sp, this.survivalWave, "enemy", this.assets));
    }
    if (this.survivalWave % 3 === 0) {
      this.spawnBoss(this.survivalWave * 5);
    }
    this.showBanner(`WAVE ${this.survivalWave}`, "SURVIVE THE ASSAULT", "#34d8ff", 1.6);
  }
  spawnBoss(level) {
    const info = getBossForLevel(level);
    const boss = createBossCombatant("boss_main", info, new THREE6.Vector3(0, 0, -14), this.assets);
    this.addCombatant(boss);
    this.bossEntity = boss;
    this.sound.playBossRoar();
    const wrap = document.getElementById("boss-bar-wrap");
    const nameEl = document.getElementById("boss-name");
    if (wrap) wrap.classList.remove("hidden");
    if (nameEl) nameEl.textContent = info.name;
    this.showBanner("BOSS DETECTED", info.name, "#ff3b47", 2.2);
  }
  addCombatant(c) {
    this.scene.add(c.rig.root);
    const container = document.getElementById("world-labels");
    if (container && !c.isBoss) {
      const el = document.createElement("div");
      el.className = "w-label";
      el.innerHTML = `<div class="w-name" style="color:${c.team === "ally" ? "#64f59b" : "#ff9aa2"}">${c.name}</div><div class="w-hp-bg"><div class="w-hp-fg ${c.team === "ally" ? "ally" : ""}"></div></div>`;
      container.appendChild(el);
      c.labelEl = el;
    }
    this.combatants.push(c);
  }
  clearCombatants() {
    for (const c of this.combatants) {
      this.scene.remove(c.rig.root);
      c.labelEl?.remove();
    }
    this.combatants.length = 0;
    this.bossEntity = null;
  }
  loop(nowMs) {
    requestAnimationFrame((t) => this.loop(t));
    this.timer.update(nowMs);
    const rawDt = Math.min(this.timer.getDelta(), 0.05);
    if (this.paused) return;
    this.stepSimulation(rawDt);
    this.composer.render();
  }
  stepSimulation(rawDt) {
    this.elapsed += rawDt;
    if (this.screen === "title") {
      this.playerRig.updateAnimation(rawDt, "idle", 0, 0);
      this.playerRig.root.rotation.y = Math.PI - 0.35 + Math.sin(this.elapsed * 0.5) * 0.28;
      const camX = this.playerPos.x + 0.9 + Math.sin(this.elapsed * 0.35) * 0.35;
      const camZ = this.playerPos.z + 3.2;
      this.camera.position.set(camX, 1.42, camZ);
      this.camera.lookAt(this.playerPos.x - 0.35, 1.05, this.playerPos.z);
      this.arena.update(rawDt, this.elapsed);
      return;
    }
    if (this.screen !== "playing") return;
    if (this.slowMoTimer > 0) {
      this.slowMoTimer -= rawDt;
      this.timeScale = THREE6.MathUtils.lerp(this.timeScale, 0.22, Math.min(1, rawDt * 18));
    } else {
      this.timeScale = THREE6.MathUtils.lerp(this.timeScale, 1, Math.min(1, rawDt * 8));
    }
    const dt = rawDt * this.timeScale;
    this.updatePlayer(dt, rawDt);
    this.updateCombatants(dt);
    this.arena.update(dt, this.elapsed);
    this.vfx.update(dt);
    this.updateCamera(rawDt);
    this.updateWorldLabels();
    if (this.cineBannerTimer > 0) {
      this.cineBannerTimer -= rawDt;
      if (this.cineBannerTimer <= 0) {
        document.getElementById("cine-banner")?.classList.remove("show");
      }
    }
    if (this.hitmarkerTimer > 0) {
      this.hitmarkerTimer -= rawDt;
      if (this.hitmarkerTimer <= 0) {
        document.getElementById("hitmarker")?.classList.remove("show", "crit");
      }
    }
    if (this.dmgVignette > 0) {
      this.dmgVignette = Math.max(0, this.dmgVignette - rawDt * 2.2);
      const dv = document.getElementById("damage-vignette");
      if (dv) dv.style.opacity = String(this.dmgVignette);
    }
    this.checkMatchRules(dt);
    if (this.elapsed - this.lastHudSync > 0.08) {
      this.lastHudSync = this.elapsed;
      this.syncHud();
      this.syncDebugState();
    }
  }
  updatePlayer(dt, rawDt) {
    this.input.poll();
    const look = this.input.consumeLook();
    const aimSlow = this.input.aiming ? 0.55 : 1;
    this.playerYaw -= look.dx * aimSlow;
    this.playerPitch = THREE6.MathUtils.clamp(this.playerPitch - look.dy * aimSlow, -0.75, 0.72);
    if (this.input.toggleCamRequested) {
      this.input.toggleCamRequested = false;
      this.toggleCameraView();
    }
    if (this.input.requestedSlot !== null) {
      const target = WEAPON_LIST.find((w) => w.slot === this.input.requestedSlot);
      this.input.requestedSlot = null;
      if (target && this.save.unlockedWeapons.includes(target.id) && target.id !== this.currentWeapon) {
        this.equipPlayerWeapon(target.id);
        this.sound.playUiClick();
      }
    } else if (this.input.switchWeaponDelta !== 0) {
      const unlocked = this.save.unlockedWeapons;
      const idx = unlocked.indexOf(this.currentWeapon);
      const next = unlocked[(idx + this.input.switchWeaponDelta + unlocked.length) % unlocked.length];
      this.input.switchWeaponDelta = 0;
      if (next && next !== this.currentWeapon) {
        this.equipPlayerWeapon(next);
        this.sound.playUiClick();
      }
    }
    if (this.playerSlowTimer > 0) this.playerSlowTimer -= dt;
    const baseSpeed = this.input.crouching ? 4 : this.input.sprinting && !this.input.aiming ? 9.8 : 6.6;
    const speed = baseSpeed * (this.playerSlowTimer > 0 ? 0.65 : 1);
    const forward = new THREE6.Vector3(-Math.sin(this.playerYaw), 0, -Math.cos(this.playerYaw));
    const right = new THREE6.Vector3(Math.cos(this.playerYaw), 0, -Math.sin(this.playerYaw));
    const moveDir = new THREE6.Vector3().addScaledVector(forward, -this.input.moveZ).addScaledVector(right, this.input.moveX);
    const moveMag = Math.min(1, moveDir.length());
    if (moveMag > 0.01) moveDir.normalize();
    this.playerPos.addScaledVector(moveDir, speed * moveMag * dt);
    if (this.input.jumpRequested && this.playerGrounded) {
      this.playerVel.y = 7.6;
      this.playerGrounded = false;
      this.input.crouching = false;
    }
    this.input.jumpRequested = false;
    this.playerVel.y -= 20 * dt;
    this.playerPos.y += this.playerVel.y * dt;
    const col = this.arena.resolveCylinderMove(this.playerPos, 0.45, this.input.crouching ? 1.2 : 1.85);
    if (this.playerPos.y <= col.groundedY) {
      this.playerPos.y = col.groundedY;
      this.playerVel.y = 0;
      this.playerGrounded = true;
    }
    for (const mk of this.arena.medkits) {
      if (mk.active && this.playerPos.distanceTo(mk.position) < 1.5 && (this.playerHp < this.playerMaxHp || this.playerArmor < this.playerMaxArmor)) {
        mk.active = false;
        mk.mesh.visible = false;
        mk.respawnTimer = 18;
        this.playerHp = Math.min(this.playerMaxHp, this.playerHp + 45);
        this.playerArmor = Math.min(this.playerMaxArmor, this.playerArmor + 35);
        this.sound.playUiClick();
      }
    }
    const stats = getEffectiveWeaponStats(this.currentWeapon, this.save.weaponUpgrades[this.currentWeapon]);
    if (this.reloadTimer > 0) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        const needed = stats.magSize - this.ammoInMag;
        const load = Math.min(needed, this.ammoReserve);
        this.ammoInMag += load;
        this.ammoReserve -= load;
      }
    } else {
      if ((this.input.reloadRequested || this.ammoInMag === 0) && this.ammoInMag < stats.magSize && this.ammoReserve > 0) {
        this.reloadTimer = stats.reloadTime;
        this.sound.playReload();
      }
    }
    this.input.reloadRequested = false;
    if (this.fireCooldown > 0) this.fireCooldown -= dt;
    if (this.input.firing && this.fireCooldown <= 0 && this.reloadTimer <= 0 && this.ammoInMag > 0) {
      this.firePlayerWeapon(stats);
      if (!stats.auto) this.input.firing = false;
    }
    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.root.rotation.y = this.playerYaw;
    const animState = !this.playerGrounded ? "jump" : this.reloadTimer > 0 ? "reload" : this.input.crouching ? "crouch" : moveMag > 0.1 ? this.input.sprinting ? "sprint" : "run" : "idle";
    this.playerRig.updateAnimation(dt, animState, moveMag, this.playerPitch);
    this.arena.sunLight.position.set(this.playerPos.x + 26, 42, this.playerPos.z + 22);
    this.arena.sunLight.target.position.copy(this.playerPos);
    const ch = document.getElementById("crosshair");
    ch?.classList.toggle("aiming", this.input.aiming);
    const scope = document.getElementById("scope-overlay");
    scope?.classList.toggle("hidden", !(this.input.aiming && stats.isSniper));
    this.camShake = Math.max(0, this.camShake - rawDt * 4.5);
  }
  firePlayerWeapon(stats) {
    this.ammoInMag -= 1;
    this.fireCooldown = 1 / stats.fireRate;
    this.playerRig.triggerRecoil(stats.recoil * 9);
    this.camShake = Math.min(0.4, this.camShake + stats.recoil * 3.5);
    this.playerPitch = THREE6.MathUtils.clamp(this.playerPitch + stats.recoil * 0.45, -0.75, 0.72);
    this.sound.playShot(stats.id, 1);
    if (this.save.settings.vibration) navigator.vibrate?.(12);
    const muzzlePos = this.firstPerson ? this.camera.position.clone().add(new THREE6.Vector3(0.18, -0.14, -0.45).applyQuaternion(this.camera.quaternion)) : this.playerRig.getMuzzleWorldPosition();
    const targetMeshes = [...this.arena.solidMeshes];
    for (const b of this.arena.barrels) {
      if (!b.exploded) targetMeshes.push(b.mesh);
    }
    for (const c of this.combatants) {
      if (c.alive && c.team !== "ally") {
        targetMeshes.push(...c.rig.hitMeshes);
      }
    }
    const spreadMult = this.input.aiming ? 0.35 : 1;
    for (let p = 0; p < stats.pellets; p++) {
      const ndcX = (Math.random() - 0.5) * stats.spread * spreadMult * 2.5;
      const ndcY = (Math.random() - 0.5) * stats.spread * spreadMult * 2.5;
      this.raycaster.setFromCamera(new THREE6.Vector2(ndcX, ndcY), this.camera);
      this.raycaster.far = stats.range;
      const hits = this.raycaster.intersectObjects(targetMeshes, true);
      let endPt = this.raycaster.ray.origin.clone().addScaledVector(this.raycaster.ray.direction, stats.range);
      let triggeredSlowMo = false;
      if (hits.length > 0) {
        const hit = hits[0];
        endPt = hit.point;
        const obj = hit.object;
        if (obj.userData.barrelId) {
          this.damageBarrel(obj.userData.barrelId, stats.damage);
          this.vfx.spawnHitBurst(hit.point, false, false);
        } else if (obj.userData.entityId) {
          const zone = obj.userData.hitZone || "body";
          const target = this.combatants.find((c) => c.id === obj.userData.entityId);
          if (target && target.alive) {
            const mult = zone === "head" ? stats.critMult : zone === "body" ? 1 : 0.72;
            const dmg = Math.round(stats.damage * mult);
            if (zone === "leg" || zone === "arm") target.slowTimer = 1.6;
            const killed = this.applyDamageToCombatant(target, dmg, zone === "head", true);
            this.vfx.spawnHitBurst(hit.point, true, zone === "head");
            this.showHitmarker(zone === "head");
            this.sound.playHit(zone === "head");
            if (zone === "head" && (killed || target.isBoss)) {
              triggeredSlowMo = true;
              this.triggerSlowMo(hit.point, killed ? "HEADSHOT ELIMINATION" : "CRITICAL HEADSHOT", `+${target.xpReward} XP  +${target.coinReward} COINS`);
            }
          }
        } else {
          this.vfx.spawnHitBurst(hit.point, false, false);
        }
      }
      if (p === 0) {
        this.vfx.spawnMuzzleFlash(muzzlePos, this.raycaster.ray.direction, !!stats.isPlasma);
      }
      this.vfx.spawnTracer(muzzlePos, endPt, stats.tracerColor, triggeredSlowMo);
    }
  }
  damageBarrel(barrelId, dmg) {
    const barrel = this.arena.barrels.find((b) => b.id === barrelId);
    if (!barrel || barrel.exploded) return;
    barrel.hp -= dmg;
    if (barrel.hp <= 0) {
      barrel.exploded = true;
      barrel.mesh.visible = false;
      this.vfx.spawnExplosion(barrel.position);
      this.sound.playExplosion();
      this.camShake = Math.min(0.65, this.camShake + 0.42);
      if (this.save.settings.vibration) navigator.vibrate?.(55);
      const radius = 7.5;
      for (const c of this.combatants) {
        if (!c.alive) continue;
        const d = c.position.distanceTo(barrel.position);
        if (d < radius) {
          this.applyDamageToCombatant(c, Math.round(140 * (1 - d / radius)), false, true);
        }
      }
      const pd = this.playerPos.distanceTo(barrel.position);
      if (pd < radius) {
        this.damagePlayer(Math.round(45 * (1 - pd / radius)));
      }
    }
  }
  applyDamageToCombatant(c, dmg, isHeadshot, byPlayer) {
    if (!c.alive) return false;
    c.hp -= dmg;
    c.rig.triggerHitFlash();
    if (c.hp <= 0) {
      c.hp = 0;
      c.alive = false;
      c.deathTimer = 3.2;
      if (c.labelEl) c.labelEl.style.display = "none";
      if (byPlayer) {
        this.matchKills += 1;
        if (isHeadshot) this.matchHeadshots += 1;
        this.matchScore += c.isBoss ? 500 : isHeadshot ? 150 : 100;
        this.matchXp += c.xpReward + (isHeadshot ? 20 : 0);
        this.matchCoins += c.coinReward + (isHeadshot ? 10 : 0);
        this.save.totalKills += 1;
        if (isHeadshot) this.save.totalHeadshots += 1;
        if (c.isBoss) {
          this.save.bossVictories += 1;
          this.save.parts += 6;
          this.triggerSlowMo(c.position.clone().add(new THREE6.Vector3(0, 2.2, 0)), "BOSS ELIMINATED!", `+${c.xpReward} XP  +${c.coinReward} COINS`);
          document.getElementById("boss-bar-wrap")?.classList.add("hidden");
        }
        this.pushKillFeed(`${this.save.playerName} ${isHeadshot ? "[HS]" : "eliminated"} ${c.name}`, isHeadshot);
      }
      return true;
    }
    return false;
  }
  damagePlayer(amount) {
    if (this.screen !== "playing") return;
    let rem = amount;
    if (this.playerArmor > 0) {
      const absorb = Math.min(this.playerArmor, Math.ceil(rem * 0.65));
      this.playerArmor -= absorb;
      rem -= absorb;
    }
    this.playerHp = Math.max(0, this.playerHp - rem);
    this.dmgVignette = Math.min(0.9, this.dmgVignette + 0.5);
    this.camShake = Math.min(0.4, this.camShake + 0.14);
    if (this.playerHp <= 0) {
      if (this.mode === "tdm" || this.mode === "ffa") {
        this.playerHp = this.playerMaxHp;
        this.playerArmor = this.playerMaxArmor;
        this.playerPos.set((Math.random() - 0.5) * 16, 0, this.arena.arenaHalfSize - 10);
        this.pushKillFeed(`${this.save.playerName} respawned`, false);
      } else {
        this.finishMatch(false);
      }
    }
  }
  updateCombatants(dt) {
    for (let i = this.combatants.length - 1; i >= 0; i--) {
      const c = this.combatants[i];
      if (!c.alive) {
        c.deathTimer -= dt;
        c.rig.updateAnimation(dt, "death", 0, 0);
        if (c.deathTimer <= 0) {
          if (this.mode === "tdm" || this.mode === "ffa") {
            const sp = this.arena.spawnPoints[Math.floor(Math.random() * this.arena.spawnPoints.length)];
            c.position.copy(sp);
            c.hp = c.maxHp;
            c.alive = true;
            if (c.labelEl) c.labelEl.style.display = "block";
          } else {
            this.scene.remove(c.rig.root);
            c.labelEl?.remove();
            this.combatants.splice(i, 1);
          }
        }
        continue;
      }
      let targetPos = null;
      let targetIsPlayer = false;
      let targetCombatant = null;
      let bestDist = Infinity;
      if (c.team !== "ally") {
        const dPlayer = c.position.distanceTo(this.playerPos);
        bestDist = dPlayer;
        targetPos = this.playerPos;
        targetIsPlayer = true;
      }
      for (const other of this.combatants) {
        if (!other.alive || other === c) continue;
        const hostile = c.team === "ffa" ? true : c.team === "ally" ? other.team === "enemy" : other.team === "ally";
        if (!hostile) continue;
        const d = c.position.distanceTo(other.position);
        if (d < bestDist) {
          bestDist = d;
          targetPos = other.position;
          targetIsPlayer = false;
          targetCombatant = other;
        }
      }
      if (!targetPos) {
        c.rig.updateAnimation(dt, "idle", 0, 0);
        continue;
      }
      const toTarget = new THREE6.Vector3().subVectors(targetPos, c.position);
      const flatDist = Math.hypot(toTarget.x, toTarget.z);
      c.yaw = Math.atan2(-toTarget.x, -toTarget.z);
      if (c.slowTimer > 0) c.slowTimer -= dt;
      c.aiTimer -= dt;
      if (c.aiTimer <= 0) {
        c.aiTimer = 1.6 + Math.random() * 1.8;
        c.strafeDir = Math.random() < 0.5 ? 1 : -1;
        c.aiState = flatDist < 14 ? "strafe" : "chase";
      }
      if (c.isBoss) {
        if (c.hp < c.maxHp * 0.5 && c.bossPhase === 1) {
          c.bossPhase = 2;
          c.speed *= 1.2;
          c.fireRate *= 1.3;
          this.sound.playBossRoar();
          this.showBanner("BOSS ENRAGED!", "PHASE 2 ATTACK SPEED UP", "#ff3b47", 1.8);
        }
        c.bossSpecialTimer -= dt;
        if (c.bossSpecialTimer <= 0) {
          c.bossSpecialTimer = c.bossPhase === 2 ? 4.5 : 6.5;
          this.vfx.spawnExplosion(c.position.clone().add(new THREE6.Vector3(0, 1, 0)));
          this.sound.playBossRoar();
          if (flatDist < 9.5 && targetIsPlayer) {
            this.damagePlayer(Math.round(c.damage * 1.1));
          }
        }
      }
      const moveVec = new THREE6.Vector3();
      const desiredRange = c.weaponId === "sniper" ? 24 : c.bossArchetype === "melee_giant" ? 4.5 : 13;
      const forward = new THREE6.Vector3(-Math.sin(c.yaw), 0, -Math.cos(c.yaw));
      const right = new THREE6.Vector3(Math.cos(c.yaw), 0, -Math.sin(c.yaw));
      if (flatDist > desiredRange) {
        moveVec.add(forward);
      } else if (flatDist < desiredRange * 0.55 && c.bossArchetype !== "melee_giant") {
        moveVec.addScaledVector(forward, -0.7);
      }
      moveVec.addScaledVector(right, c.strafeDir * 0.65);
      const moveLen = moveVec.length();
      const spd = c.speed * (c.slowTimer > 0 ? 0.55 : 1);
      if (moveLen > 0.05) {
        moveVec.normalize();
        c.position.addScaledVector(moveVec, spd * dt);
      }
      const col = this.arena.resolveCylinderMove(c.position, 0.45 * c.rig.scale, 1.8 * c.rig.scale);
      c.position.y = col.groundedY;
      c.rig.root.position.copy(c.position);
      c.rig.root.rotation.y = c.yaw;
      c.rig.updateAnimation(dt, getAnimStateForCombatant(c, moveLen > 0.05 ? 0.75 : 0), moveLen > 0.05 ? 0.8 : 0, 0);
      c.fireCooldown -= dt;
      if (c.fireCooldown <= 0 && flatDist < 42) {
        c.fireCooldown = 1 / c.fireRate * (0.85 + Math.random() * 0.45);
        c.ammo -= 1;
        if (c.ammo <= 0) {
          c.ammo = c.maxAmmo;
          c.fireCooldown = 1.6;
          c.aiState = "reload";
          continue;
        }
        const muzzle = c.rig.getMuzzleWorldPosition();
        const aimPt = targetPos.clone().add(new THREE6.Vector3((Math.random() - 0.5) * 1.4, 1.15, (Math.random() - 0.5) * 1.4));
        const dir = aimPt.clone().sub(muzzle).normalize();
        this.raycaster.set(muzzle, dir);
        this.raycaster.far = flatDist;
        const wallBlock = this.raycaster.intersectObjects(this.arena.solidMeshes, true);
        if (wallBlock.length === 0) {
          c.rig.triggerRecoil(0.2);
          this.vfx.spawnMuzzleFlash(muzzle, dir, c.weaponId === "plasma_rifle");
          this.vfx.spawnTracer(muzzle, aimPt, c.isBoss ? 16726855 : 16757575, false);
          if (flatDist < 28) this.sound.playShot(c.weaponId, 0.32);
          const hitChance = c.isBoss ? 0.45 : c.weaponId === "sniper" ? 0.42 : 0.34;
          if (Math.random() < hitChance) {
            if (targetIsPlayer) {
              this.damagePlayer(c.damage);
            } else if (targetCombatant) {
              const killed = this.applyDamageToCombatant(targetCombatant, c.damage, false, false);
              if (killed) c.score += 1;
            }
          }
        }
      }
    }
  }
  checkMatchRules(dt) {
    const aliveEnemies = this.combatants.filter((c) => c.alive && c.team === "enemy").length;
    if (this.mode === "campaign" || this.mode === "boss" || this.mode === "coop_boss") {
      if (aliveEnemies === 0) {
        this.finishMatch(true);
      }
    } else if (this.mode === "survival") {
      if (aliveEnemies === 0) {
        this.waveSpawnTimer += dt;
        if (this.waveSpawnTimer > 2.2) {
          this.waveSpawnTimer = 0;
          this.survivalWave += 1;
          this.spawnSurvivalWave();
        }
      }
    } else if (this.mode === "tdm") {
      const allyKills = this.matchKills + this.combatants.filter((c) => c.team === "ally").reduce((a, b) => a + b.score, 0);
      const enemyKills = this.combatants.filter((c) => c.team === "enemy").reduce((a, b) => a + b.score, 0);
      if (allyKills >= 20) this.finishMatch(true);
      else if (enemyKills >= 20) this.finishMatch(false);
    } else if (this.mode === "ffa") {
      if (this.matchKills >= 15) this.finishMatch(true);
    }
  }
  finishMatch(won) {
    this.screen = "gameover";
    this.input.setActive(false);
    this.sound.playVictory(won);
    const bonusCoins = won ? 90 + this.save.campaignLevel * 12 : 25;
    const bonusXp = won ? 110 + this.save.campaignLevel * 15 : 35;
    this.matchCoins += bonusCoins;
    this.matchXp += bonusXp;
    this.save.coins += this.matchCoins;
    this.save.parts += won ? 4 : 1;
    addPlayerXp(this.save, this.matchXp);
    if (won && this.mode === "campaign") {
      this.save.campaignLevel += 1;
    }
    void persistPlayerSave(this.save);
    document.getElementById("results-screen")?.classList.remove("hidden");
    const rt = document.getElementById("res-title");
    const rs = document.getElementById("res-sub");
    if (rt) {
      rt.textContent = won ? "VICTORY" : "DEFEATED";
      rt.style.color = won ? "#38e27d" : "#ff3b47";
    }
    if (rs) rs.textContent = won ? "MISSION ACCOMPLISHED \u2014 REWARDS CREDITED" : "REGROUP & UPGRADE YOUR LOADOUT";
    const set = (id, v) => {
      const e = document.getElementById(id);
      if (e) e.textContent = v;
    };
    set("res-kills", String(this.matchKills));
    set("res-hs", String(this.matchHeadshots));
    set("res-xp", `+${this.matchXp}`);
    set("res-coins", `+${this.matchCoins}`);
    this.syncDebugState();
  }
  updateCamera(rawDt) {
    const stats = getEffectiveWeaponStats(this.currentWeapon, this.save.weaponUpgrades[this.currentWeapon]);
    const targetFov = this.input.aiming ? stats.zoomFov : 62;
    this.camera.fov = THREE6.MathUtils.lerp(this.camera.fov, targetFov, Math.min(1, rawDt * 12));
    this.camera.updateProjectionMatrix();
    if (this.slowMoTimer > 0.15) {
      const offset = new THREE6.Vector3(2.8, 1.4, 3.2).applyAxisAngle(new THREE6.Vector3(0, 1, 0), this.playerYaw);
      const desired = this.slowMoFocus.clone().add(offset);
      this.camera.position.lerp(desired, Math.min(1, rawDt * 7));
      this.camera.lookAt(this.slowMoFocus);
      return;
    }
    const eyeY = this.input.crouching ? 1.12 : 1.56;
    const forward = new THREE6.Vector3(
      -Math.sin(this.playerYaw) * Math.cos(this.playerPitch),
      Math.sin(this.playerPitch),
      -Math.cos(this.playerYaw) * Math.cos(this.playerPitch)
    );
    const shakeX = (Math.random() - 0.5) * this.camShake * 0.25;
    const shakeY = (Math.random() - 0.5) * this.camShake * 0.25;
    if (this.firstPerson) {
      this.camera.position.set(this.playerPos.x + shakeX, this.playerPos.y + eyeY + shakeY, this.playerPos.z);
      this.camera.lookAt(this.camera.position.clone().add(forward));
    } else {
      const right = new THREE6.Vector3(Math.cos(this.playerYaw), 0, -Math.sin(this.playerYaw));
      const dist = this.input.aiming ? 2.1 : 4.2;
      const shoulderOffset = this.input.aiming ? 0.65 : 0.78;
      const pivot = new THREE6.Vector3(this.playerPos.x, this.playerPos.y + eyeY + 0.15, this.playerPos.z);
      const desired = pivot.clone().addScaledVector(forward, -dist).addScaledVector(right, shoulderOffset);
      desired.y = Math.max(0.45, desired.y);
      desired.x += shakeX;
      desired.y += shakeY;
      this.camera.position.lerp(desired, Math.min(1, rawDt * 18));
      const lookTarget = pivot.clone().addScaledVector(forward, 26);
      this.camera.lookAt(lookTarget);
    }
  }
  updateWorldLabels() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const proj = new THREE6.Vector3();
    for (const c of this.combatants) {
      if (!c.labelEl || !c.alive) continue;
      proj.copy(c.position);
      proj.y += 2.25 * c.rig.scale;
      proj.project(this.camera);
      if (proj.z > 1) {
        c.labelEl.style.display = "none";
        continue;
      }
      c.labelEl.style.display = "block";
      c.labelEl.style.left = `${(proj.x * 0.5 + 0.5) * w}px`;
      c.labelEl.style.top = `${(-proj.y * 0.5 + 0.5) * h}px`;
      const fg = c.labelEl.querySelector(".w-hp-fg");
      if (fg) fg.style.width = `${Math.max(0, c.hp / c.maxHp * 100)}%`;
    }
  }
  triggerSlowMo(focus, title, sub) {
    this.slowMoTimer = 0.85;
    this.slowMoFocus.copy(focus);
    this.showBanner(title, sub, "#ff4757", 1.25);
  }
  showBanner(title, sub, color, dur) {
    const b = document.getElementById("cine-banner");
    const t = document.getElementById("cine-title");
    const s = document.getElementById("cine-sub");
    if (t) {
      t.textContent = title;
      t.style.color = color;
    }
    if (s) s.textContent = sub;
    b?.classList.add("show");
    this.cineBannerTimer = dur;
  }
  showHitmarker(crit) {
    const hm = document.getElementById("hitmarker");
    if (!hm) return;
    hm.classList.add("show");
    hm.classList.toggle("crit", crit);
    this.hitmarkerTimer = 0.14;
  }
  pushKillFeed(msg, isHeadshot) {
    const kf = document.getElementById("kill-feed");
    if (!kf) return;
    const item = document.createElement("div");
    item.className = `kf-item ${isHeadshot ? "hs" : ""}`;
    item.textContent = msg;
    kf.prepend(item);
    while (kf.children.length > 4) kf.lastElementChild?.remove();
  }
  syncHud() {
    const set = (id, val) => {
      const e = document.getElementById(id);
      if (e) e.textContent = val;
    };
    const hpFill = document.getElementById("hp-fill");
    const armFill = document.getElementById("armor-fill");
    if (hpFill) hpFill.style.width = `${this.playerHp / this.playerMaxHp * 100}%`;
    if (armFill) armFill.style.width = `${this.playerArmor / this.playerMaxArmor * 100}%`;
    set("hp-num", String(Math.ceil(this.playerHp)));
    set("armor-num", String(Math.ceil(this.playerArmor)));
    const stats = getEffectiveWeaponStats(this.currentWeapon, this.save.weaponUpgrades[this.currentWeapon]);
    set("hud-weapon-name", stats.name);
    const ammoEl = document.getElementById("hud-ammo");
    if (ammoEl) {
      ammoEl.innerHTML = this.reloadTimer > 0 ? `RELOADING...` : `${this.ammoInMag} <span>/ ${this.ammoReserve}</span>`;
    }
    const aliveEnemies = this.combatants.filter((c) => c.alive && c.team === "enemy").length;
    set("hud-mode-lbl", this.mode === "campaign" ? `CAMPAIGN LV.${this.save.campaignLevel}` : this.mode.toUpperCase());
    set(
      "hud-obj-lbl",
      this.mode === "survival" ? `Wave ${this.survivalWave} \u2022 Hostiles: ${aliveEnemies}` : `Hostiles: ${aliveEnemies} \u2022 Kills: ${this.matchKills}`
    );
    if (this.bossEntity && this.bossEntity.alive) {
      const bf = document.getElementById("boss-hp-fill");
      if (bf) bf.style.width = `${Math.max(0, this.bossEntity.hp / this.bossEntity.maxHp * 100)}%`;
    }
    if (this.mode === "tdm" || this.mode === "ffa") {
      const sb = document.getElementById("scoreboard-mini");
      if (sb) {
        const rows = [
          { name: this.save.playerName, score: this.matchKills, me: true },
          ...this.combatants.map((c) => ({ name: c.name, score: c.score, me: false }))
        ].sort((a, b) => b.score - a.score).slice(0, 5);
        sb.innerHTML = rows.map((r, i) => `<div class="sb-row ${r.me ? "me" : ""}"><span>#${i + 1} ${r.name}</span><span>${r.score}</span></div>`).join("");
      }
    }
  }
  syncDebugState() {
    if (!window.game) return;
    window.game.state = {
      screen: this.screen,
      mode: this.mode,
      score: this.matchScore,
      lives: this.playerHp > 0 ? 1 : 0,
      hp: Math.round(this.playerHp),
      armor: Math.round(this.playerArmor),
      kills: this.matchKills,
      headshots: this.matchHeadshots,
      enemiesRemaining: this.combatants.filter((c) => c.alive && c.team !== "ally").length,
      bossActive: !!(this.bossEntity && this.bossEntity.alive),
      bossHp: this.bossEntity ? Math.round(this.bossEntity.hp) : 0,
      campaignLevel: this.save.campaignLevel,
      weapon: this.currentWeapon,
      ammo: this.ammoInMag,
      player: {
        x: Math.round(this.playerPos.x * 100) / 100,
        y: Math.round(this.playerPos.y * 100) / 100,
        z: Math.round(this.playerPos.z * 100) / 100
      }
    };
  }
};
var game = new StickmanStrikeGame();
void game.boot();
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vc3JjL21haW4udHMiLCAiLi4vLi4vb3B0L3BpbGxvd2ZvcnQvd2ViLWtpdC9wbGF0Zm9ybS50cyIsICIuLi9zcmMvZGF0YS9tYXBzLnRzIiwgIi4uL3NyYy9kYXRhL3dlYXBvbnMudHMiLCAiLi4vc3JjL2RhdGEvcHJvZ3Jlc3Npb24udHMiLCAiLi4vLi4vb3B0L3BpbGxvd2ZvcnQvd2ViLWtpdC9hdWRpby50cyIsICIuLi9zcmMvc3lzdGVtcy9hdWRpby50cyIsICIuLi9zcmMvc3lzdGVtcy9hc3NldHMudHMiLCAiLi4vc3JjL3N5c3RlbXMvc3RpY2ttYW4udHMiLCAiLi4vc3JjL3N5c3RlbXMvdmZ4LnRzIiwgIi4uL3NyYy9zeXN0ZW1zL2FyZW5hLnRzIiwgIi4uL3NyYy9zeXN0ZW1zL2lucHV0LnRzIiwgIi4uL3NyYy9zeXN0ZW1zL2NvbWJhdGFudHMudHMiLCAiLi4vc3JjL3VpL21vZGFscy50cyJdLAogICJzb3VyY2VzQ29udGVudCI6IFsiaW1wb3J0ICogYXMgVEhSRUUgZnJvbSAndGhyZWUnO1xuaW1wb3J0IHsgRWZmZWN0Q29tcG9zZXIgfSBmcm9tICd0aHJlZS9hZGRvbnMvcG9zdHByb2Nlc3NpbmcvRWZmZWN0Q29tcG9zZXIuanMnO1xuaW1wb3J0IHsgUmVuZGVyUGFzcyB9IGZyb20gJ3RocmVlL2FkZG9ucy9wb3N0cHJvY2Vzc2luZy9SZW5kZXJQYXNzLmpzJztcbmltcG9ydCB7IFVucmVhbEJsb29tUGFzcyB9IGZyb20gJ3RocmVlL2FkZG9ucy9wb3N0cHJvY2Vzc2luZy9VbnJlYWxCbG9vbVBhc3MuanMnO1xuaW1wb3J0IHsgT3V0cHV0UGFzcyB9IGZyb20gJ3RocmVlL2FkZG9ucy9wb3N0cHJvY2Vzc2luZy9PdXRwdXRQYXNzLmpzJztcbmltcG9ydCB7IHJlZ2lzdGVyQXV0b1NhdmUgfSBmcm9tICdAcGlsbG93Zm9ydC93ZWIta2l0L3BsYXRmb3JtJztcblxuaW1wb3J0IHR5cGUgeyBFbmVteUFyY2hldHlwZSwgR2FtZU1vZGUsIEdhbWVTY3JlZW4sIEhpdFpvbmUsIFBsYXllclNhdmVEYXRhLCBXZWFwb25JZCB9IGZyb20gJy4vdHlwZXMnO1xuaW1wb3J0IHsgTUFQUyB9IGZyb20gJy4vZGF0YS9tYXBzJztcbmltcG9ydCB7IGdldEVmZmVjdGl2ZVdlYXBvblN0YXRzLCBXRUFQT05fTElTVCB9IGZyb20gJy4vZGF0YS93ZWFwb25zJztcbmltcG9ydCB7XG4gIGFkZFBsYXllclhwLFxuICBnZXRCb3NzRm9yTGV2ZWwsXG4gIGxvYWRQbGF5ZXJTYXZlLFxuICBwZXJzaXN0UGxheWVyU2F2ZSxcbn0gZnJvbSAnLi9kYXRhL3Byb2dyZXNzaW9uJztcbmltcG9ydCB7IFNvdW5kRW5naW5lIH0gZnJvbSAnLi9zeXN0ZW1zL2F1ZGlvJztcbmltcG9ydCB7IEFzc2V0TGlicmFyeSB9IGZyb20gJy4vc3lzdGVtcy9hc3NldHMnO1xuaW1wb3J0IHsgU3RpY2ttYW5SaWcgfSBmcm9tICcuL3N5c3RlbXMvc3RpY2ttYW4nO1xuaW1wb3J0IHsgVmZ4U3lzdGVtIH0gZnJvbSAnLi9zeXN0ZW1zL3ZmeCc7XG5pbXBvcnQgeyBBcmVuYUJ1aWxkZXIgfSBmcm9tICcuL3N5c3RlbXMvYXJlbmEnO1xuaW1wb3J0IHsgSW5wdXRDb250cm9sbGVyIH0gZnJvbSAnLi9zeXN0ZW1zL2lucHV0JztcbmltcG9ydCB7XG4gIHR5cGUgQ29tYmF0YW50LFxuICBjcmVhdGVCb3NzQ29tYmF0YW50LFxuICBjcmVhdGVFbmVteUNvbWJhdGFudCxcbiAgZ2V0QW5pbVN0YXRlRm9yQ29tYmF0YW50LFxufSBmcm9tICcuL3N5c3RlbXMvY29tYmF0YW50cyc7XG5pbXBvcnQgeyBNb2RhbE1hbmFnZXIgfSBmcm9tICcuL3VpL21vZGFscyc7XG5cbmNvbnN0IEFMTFlfTkFNRVMgPSBbJ0FMUEhBLTInLCAnVklQRVItNCcsICdHSE9TVC03JywgJ0hBV0stOSddO1xuY29uc3QgQk9UX05BTUVTID0gWydEUkFLRScsICdLTk9YJywgJ1JFQVBFUicsICdWT0xUJywgJ0JMQVpFJywgJ1NIQURPVycsICdBUEVYJ107XG5cbmNsYXNzIFN0aWNrbWFuU3RyaWtlR2FtZSB7XG4gIHByaXZhdGUgY2FudmFzID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2dhbWUtY2FudmFzJykgYXMgSFRNTENhbnZhc0VsZW1lbnQ7XG4gIHByaXZhdGUgcmVuZGVyZXIhOiBUSFJFRS5XZWJHTFJlbmRlcmVyO1xuICBwcml2YXRlIGNvbXBvc2VyITogRWZmZWN0Q29tcG9zZXI7XG4gIHByaXZhdGUgYmxvb21QYXNzITogVW5yZWFsQmxvb21QYXNzO1xuICBwcml2YXRlIHNjZW5lID0gbmV3IFRIUkVFLlNjZW5lKCk7XG4gIHByaXZhdGUgY2FtZXJhID0gbmV3IFRIUkVFLlBlcnNwZWN0aXZlQ2FtZXJhKDYyLCB3aW5kb3cuaW5uZXJXaWR0aCAvIHdpbmRvdy5pbm5lckhlaWdodCwgMC4xMiwgMzIwKTtcbiAgcHJpdmF0ZSB0aW1lciA9IG5ldyBUSFJFRS5UaW1lcigpO1xuICBwcml2YXRlIHJheWNhc3RlciA9IG5ldyBUSFJFRS5SYXljYXN0ZXIoKTtcblxuICBwcml2YXRlIHNvdW5kID0gbmV3IFNvdW5kRW5naW5lKCk7XG4gIHByaXZhdGUgYXNzZXRzID0gbmV3IEFzc2V0TGlicmFyeSgpO1xuICBwcml2YXRlIGFyZW5hITogQXJlbmFCdWlsZGVyO1xuICBwcml2YXRlIHZmeCE6IFZmeFN5c3RlbTtcbiAgcHJpdmF0ZSBpbnB1dCE6IElucHV0Q29udHJvbGxlcjtcbiAgcHJpdmF0ZSBtb2RhbHMhOiBNb2RhbE1hbmFnZXI7XG4gIHByaXZhdGUgc2F2ZSE6IFBsYXllclNhdmVEYXRhO1xuXG4gIC8vIEdhbWUgc3RhdGVcbiAgcHJpdmF0ZSBzY3JlZW46IEdhbWVTY3JlZW4gPSAndGl0bGUnO1xuICBwcml2YXRlIG1vZGU6IEdhbWVNb2RlID0gJ2NhbXBhaWduJztcbiAgcHJpdmF0ZSBzZWxlY3RlZE1hcEluZGV4ID0gMDtcbiAgcHJpdmF0ZSBwYXVzZWQgPSBmYWxzZTtcbiAgcHJpdmF0ZSBlbGFwc2VkID0gMDtcblxuICAvLyBQbGF5ZXIgc3RhdGVcbiAgcHJpdmF0ZSBwbGF5ZXJSaWchOiBTdGlja21hblJpZztcbiAgcHJpdmF0ZSBwbGF5ZXJQb3MgPSBuZXcgVEhSRUUuVmVjdG9yMygwLCAwLCAyMCk7XG4gIHByaXZhdGUgcGxheWVyVmVsID0gbmV3IFRIUkVFLlZlY3RvcjMoKTtcbiAgcHJpdmF0ZSBwbGF5ZXJZYXcgPSAwO1xuICBwcml2YXRlIHBsYXllclBpdGNoID0gMDtcbiAgcHJpdmF0ZSBwbGF5ZXJHcm91bmRlZCA9IHRydWU7XG4gIHByaXZhdGUgcGxheWVySHAgPSAxMDA7XG4gIHByaXZhdGUgcGxheWVyTWF4SHAgPSAxMDA7XG4gIHByaXZhdGUgcGxheWVyQXJtb3IgPSAxMDA7XG4gIHByaXZhdGUgcGxheWVyTWF4QXJtb3IgPSAxMDA7XG4gIHByaXZhdGUgcGxheWVyU2xvd1RpbWVyID0gMDtcbiAgcHJpdmF0ZSBmaXJzdFBlcnNvbiA9IGZhbHNlO1xuXG4gIC8vIFdlYXBvbiBydW50aW1lIHN0YXRlXG4gIHByaXZhdGUgY3VycmVudFdlYXBvbjogV2VhcG9uSWQgPSAnYXNzYXVsdF9yaWZsZSc7XG4gIHByaXZhdGUgYW1tb0luTWFnID0gMzA7XG4gIHByaXZhdGUgYW1tb1Jlc2VydmUgPSAxNTA7XG4gIHByaXZhdGUgZmlyZUNvb2xkb3duID0gMDtcbiAgcHJpdmF0ZSByZWxvYWRUaW1lciA9IDA7XG4gIHByaXZhdGUgY2FtU2hha2UgPSAwO1xuICBwcml2YXRlIGhpdG1hcmtlclRpbWVyID0gMDtcbiAgcHJpdmF0ZSBkbWdWaWduZXR0ZSA9IDA7XG5cbiAgLy8gQ2luZW1hdGljIFNsb3ctTW90aW9uIHN0YXRlXG4gIHByaXZhdGUgdGltZVNjYWxlID0gMS4wO1xuICBwcml2YXRlIHNsb3dNb1RpbWVyID0gMDtcbiAgcHJpdmF0ZSBzbG93TW9Gb2N1cyA9IG5ldyBUSFJFRS5WZWN0b3IzKCk7XG4gIHByaXZhdGUgY2luZUJhbm5lclRpbWVyID0gMDtcblxuICAvLyBNYXRjaCBzdGF0ZVxuICBwcml2YXRlIGNvbWJhdGFudHM6IENvbWJhdGFudFtdID0gW107XG4gIHByaXZhdGUgbWF0Y2hLaWxscyA9IDA7XG4gIHByaXZhdGUgbWF0Y2hIZWFkc2hvdHMgPSAwO1xuICBwcml2YXRlIG1hdGNoU2NvcmUgPSAwO1xuICBwcml2YXRlIG1hdGNoWHAgPSAwO1xuICBwcml2YXRlIG1hdGNoQ29pbnMgPSAwO1xuICBwcml2YXRlIHN1cnZpdmFsV2F2ZSA9IDE7XG4gIHByaXZhdGUgd2F2ZVNwYXduVGltZXIgPSAwO1xuICBwcml2YXRlIGJvc3NFbnRpdHk6IENvbWJhdGFudCB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGxhc3RIdWRTeW5jID0gMDtcblxuICBwdWJsaWMgYXN5bmMgYm9vdCgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0aGlzLnNldExvYWRQcm9ncmVzcygxMCwgJ0xPQURJTkcgT1BFUkFUSVZFIFBST0ZJTEUuLi4nKTtcbiAgICB0aGlzLnNhdmUgPSBhd2FpdCBsb2FkUGxheWVyU2F2ZSgpO1xuICAgIHRoaXMuY3VycmVudFdlYXBvbiA9IHRoaXMuc2F2ZS5lcXVpcHBlZFdlYXBvbjtcblxuICAgIC8vIFJlbmRlcmVyIHNldHVwXG4gICAgdGhpcy5yZW5kZXJlciA9IG5ldyBUSFJFRS5XZWJHTFJlbmRlcmVyKHsgY2FudmFzOiB0aGlzLmNhbnZhcywgYW50aWFsaWFzOiB0cnVlLCBwb3dlclByZWZlcmVuY2U6ICdoaWdoLXBlcmZvcm1hbmNlJyB9KTtcbiAgICB0aGlzLnJlbmRlcmVyLm91dHB1dENvbG9yU3BhY2UgPSBUSFJFRS5TUkdCQ29sb3JTcGFjZTtcbiAgICB0aGlzLnJlbmRlcmVyLnRvbmVNYXBwaW5nID0gVEhSRUUuQUNFU0ZpbG1pY1RvbmVNYXBwaW5nO1xuICAgIHRoaXMucmVuZGVyZXIudG9uZU1hcHBpbmdFeHBvc3VyZSA9IDEuMDY7XG4gICAgdGhpcy5yZW5kZXJlci5zaGFkb3dNYXAuZW5hYmxlZCA9IHRydWU7XG4gICAgdGhpcy5yZW5kZXJlci5zaGFkb3dNYXAudHlwZSA9IFRIUkVFLlBDRlNoYWRvd01hcDtcblxuICAgIGNvbnN0IHcgPSB3aW5kb3cuaW5uZXJXaWR0aCB8fCAxMjgwO1xuICAgIGNvbnN0IGggPSB3aW5kb3cuaW5uZXJIZWlnaHQgfHwgNzIwO1xuICAgIHRoaXMucmVuZGVyZXIuc2V0U2l6ZSh3LCBoKTtcbiAgICB0aGlzLmFwcGx5R3JhcGhpY3NTZXR0aW5ncygpO1xuXG4gICAgLy8gUG9zdC1wcm9jZXNzaW5nIGNvbXBvc2VyIChzZWxlY3RpdmUgYmxvb20pXG4gICAgdGhpcy5jb21wb3NlciA9IG5ldyBFZmZlY3RDb21wb3Nlcih0aGlzLnJlbmRlcmVyKTtcbiAgICB0aGlzLmNvbXBvc2VyLmFkZFBhc3MobmV3IFJlbmRlclBhc3ModGhpcy5zY2VuZSwgdGhpcy5jYW1lcmEpKTtcbiAgICB0aGlzLmJsb29tUGFzcyA9IG5ldyBVbnJlYWxCbG9vbVBhc3MobmV3IFRIUkVFLlZlY3RvcjIodyAqIDAuNSwgaCAqIDAuNSksIDAuMjgsIDAuNCwgMC44OCk7XG4gICAgdGhpcy5jb21wb3Nlci5hZGRQYXNzKHRoaXMuYmxvb21QYXNzKTtcbiAgICB0aGlzLmNvbXBvc2VyLmFkZFBhc3MobmV3IE91dHB1dFBhc3MoKSk7XG5cbiAgICAvLyBBc3NldHMgJiBBdWRpb1xuICAgIGF3YWl0IFByb21pc2UuYWxsKFtcbiAgICAgIHRoaXMuYXNzZXRzLmxvYWRBbGwoKHAsIG0pID0+IHRoaXMuc2V0TG9hZFByb2dyZXNzKHAsIG0pKSxcbiAgICAgIHRoaXMuc291bmQucHJlbG9hZCgpLFxuICAgIF0pO1xuICAgIHRoaXMuc291bmQuc2V0Vm9sdW1lcyh0aGlzLnNhdmUuc2V0dGluZ3MuYmdtVm9sdW1lLCB0aGlzLnNhdmUuc2V0dGluZ3Muc2Z4Vm9sdW1lKTtcblxuICAgIC8vIENvcmUgc3lzdGVtc1xuICAgIHRoaXMuYXJlbmEgPSBuZXcgQXJlbmFCdWlsZGVyKHRoaXMuc2NlbmUsIHRoaXMuYXNzZXRzKTtcbiAgICB0aGlzLnZmeCA9IG5ldyBWZnhTeXN0ZW0odGhpcy5zY2VuZSk7XG4gICAgdGhpcy5pbnB1dCA9IG5ldyBJbnB1dENvbnRyb2xsZXIodGhpcy5jYW52YXMpO1xuICAgIHRoaXMuaW5wdXQuc2V0U2Vuc2l0aXZpdHkodGhpcy5zYXZlLnNldHRpbmdzLnNlbnNpdGl2aXR5KTtcblxuICAgIHRoaXMubW9kYWxzID0gbmV3IE1vZGFsTWFuYWdlcih0aGlzLnNhdmUsIHtcbiAgICAgIG9uU2F2ZUNoYW5nZWQ6ICgpID0+IHtcbiAgICAgICAgdGhpcy5yZWZyZXNoTWVudVN0YXRzKCk7XG4gICAgICAgIHZvaWQgcGVyc2lzdFBsYXllclNhdmUodGhpcy5zYXZlKTtcbiAgICAgIH0sXG4gICAgICBvblNvbGRpZXJDaGFuZ2VkOiAoKSA9PiB0aGlzLnJlYnVpbGRQbGF5ZXJSaWcoKSxcbiAgICAgIG9uU2V0dGluZ3NDaGFuZ2VkOiAoKSA9PiB7XG4gICAgICAgIHRoaXMuYXBwbHlHcmFwaGljc1NldHRpbmdzKCk7XG4gICAgICAgIHRoaXMuc291bmQuc2V0Vm9sdW1lcyh0aGlzLnNhdmUuc2V0dGluZ3MuYmdtVm9sdW1lLCB0aGlzLnNhdmUuc2V0dGluZ3Muc2Z4Vm9sdW1lKTtcbiAgICAgICAgdGhpcy5pbnB1dC5zZXRTZW5zaXRpdml0eSh0aGlzLnNhdmUuc2V0dGluZ3Muc2Vuc2l0aXZpdHkpO1xuICAgICAgfSxcbiAgICAgIG9uVWlDbGljazogKCkgPT4ge1xuICAgICAgICB0aGlzLnNvdW5kLnVubG9jaygpO1xuICAgICAgICB0aGlzLnNvdW5kLnBsYXlVaUNsaWNrKCk7XG4gICAgICB9LFxuICAgIH0pO1xuXG4gICAgLy8gQnVpbGQgaW5pdGlhbCBtZW51IGFyZW5hICYgaGVybyBzdGlja21hblxuICAgIHRoaXMuYXJlbmEuYnVpbGRNYXAoTUFQU1t0aGlzLnNlbGVjdGVkTWFwSW5kZXhdKTtcbiAgICB0aGlzLnJlYnVpbGRQbGF5ZXJSaWcoKTtcblxuICAgIC8vIEFzeW5jIFdlYkdMMiBzaGFkZXIgd2FybS11cCBiZWhpbmQgbG9hZGluZyBnYXRlXG4gICAgdGhpcy5zZXRMb2FkUHJvZ3Jlc3MoODgsICdDT01QSUxJTkcgU0hBREVSUy4uLicpO1xuICAgIGF3YWl0IHRoaXMud2FybXVwU2hhZGVycygpO1xuICAgIHRoaXMuc2V0TG9hZFByb2dyZXNzKDEwMCwgJ1JFQURZIEZPUiBERVBMT1lNRU5UJyk7XG5cbiAgICB0aGlzLmJpbmRVaUV2ZW50cygpO1xuICAgIHRoaXMuc2V0dXBMaWZlY3ljbGVBbmREZWJ1Z0hhbmRsZSgpO1xuICAgIHRoaXMuZW50ZXJUaXRsZVNjcmVlbigpO1xuXG4gICAgLy8gUmVtb3ZlIGxvYWRpbmcgZ2F0ZVxuICAgIGNvbnN0IGdhdGUgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnbG9hZGluZy1nYXRlJyk7XG4gICAgaWYgKGdhdGUpIHtcbiAgICAgIGdhdGUuc2V0QXR0cmlidXRlKCdkYXRhLWdhdGUnLCAncmVhZHknKTtcbiAgICAgIGdhdGUuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgfVxuXG4gICAgcmVxdWVzdEFuaW1hdGlvbkZyYW1lKCh0KSA9PiB0aGlzLmxvb3AodCkpO1xuICB9XG5cbiAgcHJpdmF0ZSBzZXRMb2FkUHJvZ3Jlc3MocGN0OiBudW1iZXIsIHRleHQ6IHN0cmluZyk6IHZvaWQge1xuICAgIGNvbnN0IGJhciA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdsb2FkLWJhci1maWxsJyk7XG4gICAgY29uc3Qgc3QgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnbG9hZC1zdGF0dXMnKTtcbiAgICBpZiAoYmFyKSBiYXIuc3R5bGUud2lkdGggPSBgJHtwY3R9JWA7XG4gICAgaWYgKHN0KSBzdC50ZXh0Q29udGVudCA9IHRleHQ7XG4gIH1cblxuICBwcml2YXRlIGFzeW5jIHdhcm11cFNoYWRlcnMoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgY29uc3Qgc3RhZ2luZyA9IG5ldyBUSFJFRS5Hcm91cCgpO1xuICAgIGZvciAoY29uc3QgbyBvZiB0aGlzLnZmeC53YXJtdXBPYmplY3RzKSBzdGFnaW5nLmFkZChvKTtcbiAgICB0aGlzLnNjZW5lLmFkZChzdGFnaW5nKTtcbiAgICB0cnkge1xuICAgICAgYXdhaXQgdGhpcy5yZW5kZXJlci5jb21waWxlQXN5bmModGhpcy5zY2VuZSwgdGhpcy5jYW1lcmEpO1xuICAgICAgdGhpcy5jb21wb3Nlci5yZW5kZXIoKTtcbiAgICAgIGF3YWl0IG5ldyBQcm9taXNlPHZvaWQ+KChyKSA9PiByZXF1ZXN0QW5pbWF0aW9uRnJhbWUoKCkgPT4gcigpKSk7XG4gICAgfSBmaW5hbGx5IHtcbiAgICAgIGZvciAoY29uc3QgbyBvZiBbLi4uc3RhZ2luZy5jaGlsZHJlbl0pIHN0YWdpbmcucmVtb3ZlKG8pO1xuICAgICAgdGhpcy5zY2VuZS5yZW1vdmUoc3RhZ2luZyk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBhcHBseUdyYXBoaWNzU2V0dGluZ3MoKTogdm9pZCB7XG4gICAgY29uc3QgcSA9IHRoaXMuc2F2ZS5zZXR0aW5ncy5ncmFwaGljcztcbiAgICBjb25zdCBtYXhEcHIgPSBxID09PSAnbG93JyA/IDEuMCA6IHEgPT09ICdtZWRpdW0nID8gMS4yNSA6IHEgPT09ICdoaWdoJyA/IDEuNSA6IDIuMDtcbiAgICB0aGlzLnJlbmRlcmVyLnNldFBpeGVsUmF0aW8oTWF0aC5taW4od2luZG93LmRldmljZVBpeGVsUmF0aW8gfHwgMSwgbWF4RHByKSk7XG4gICAgdGhpcy5yZW5kZXJlci5zaGFkb3dNYXAuZW5hYmxlZCA9IHEgIT09ICdsb3cnO1xuICAgIGlmICh0aGlzLmJsb29tUGFzcykge1xuICAgICAgdGhpcy5ibG9vbVBhc3MuZW5hYmxlZCA9IHEgIT09ICdsb3cnO1xuICAgICAgdGhpcy5ibG9vbVBhc3Muc3RyZW5ndGggPSBxID09PSAndWx0cmEnID8gMC4zNCA6IDAuMjY7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSByZWJ1aWxkUGxheWVyUmlnKCk6IHZvaWQge1xuICAgIGlmICh0aGlzLnBsYXllclJpZykge1xuICAgICAgdGhpcy5zY2VuZS5yZW1vdmUodGhpcy5wbGF5ZXJSaWcucm9vdCk7XG4gICAgfVxuICAgIHRoaXMucGxheWVyUmlnID0gbmV3IFN0aWNrbWFuUmlnKHtcbiAgICAgIGVudGl0eUlkOiAncGxheWVyJyxcbiAgICAgIGNvc21ldGljOiB0aGlzLnNhdmUuc29sZGllcixcbiAgICAgIGFzc2V0czogdGhpcy5hc3NldHMsXG4gICAgfSk7XG4gICAgdGhpcy5jdXJyZW50V2VhcG9uID0gdGhpcy5zYXZlLmVxdWlwcGVkV2VhcG9uO1xuICAgIHRoaXMucGxheWVyUmlnLmVxdWlwV2VhcG9uKHRoaXMuY3VycmVudFdlYXBvbiwgdGhpcy5zYXZlLndlYXBvblNraW5zW3RoaXMuY3VycmVudFdlYXBvbl0pO1xuICAgIHRoaXMucGxheWVyUmlnLnJvb3QucG9zaXRpb24uY29weSh0aGlzLnBsYXllclBvcyk7XG4gICAgdGhpcy5zY2VuZS5hZGQodGhpcy5wbGF5ZXJSaWcucm9vdCk7XG4gIH1cblxuICBwcml2YXRlIGJpbmRVaUV2ZW50cygpOiB2b2lkIHtcbiAgICBjb25zdCB1bmxvY2tBdWRpbyA9ICgpID0+IHtcbiAgICAgIHRoaXMuc291bmQudW5sb2NrKCk7XG4gICAgICB0aGlzLnNvdW5kLnBsYXlCZ20odGhpcy5zY3JlZW4gPT09ICdwbGF5aW5nJyA/ICdjb21iYXQnIDogJ21lbnUnKTtcbiAgICB9O1xuICAgIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVyZG93bicsIHVubG9ja0F1ZGlvLCB7IG9uY2U6IHRydWUgfSk7XG5cbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLXBsYXknKT8uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB1bmxvY2tBdWRpbygpO1xuICAgICAgdGhpcy5zb3VuZC5wbGF5VWlDbGljaygpO1xuICAgICAgdGhpcy5zdGFydE1hdGNoKHRoaXMubW9kZSk7XG4gICAgfSk7XG5cbiAgICBkb2N1bWVudC5xdWVyeVNlbGVjdG9yQWxsPEhUTUxCdXR0b25FbGVtZW50PignLmJ0bi10YWNbZGF0YS1tb2RlXScpLmZvckVhY2goKGJ0bikgPT4ge1xuICAgICAgYnRuLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgICB1bmxvY2tBdWRpbygpO1xuICAgICAgICB0aGlzLnNvdW5kLnBsYXlVaUNsaWNrKCk7XG4gICAgICAgIHRoaXMubW9kZSA9IGJ0bi5kYXRhc2V0Lm1vZGUgYXMgR2FtZU1vZGU7XG4gICAgICAgIGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3JBbGwoJy5idG4tdGFjW2RhdGEtbW9kZV0nKS5mb3JFYWNoKChiKSA9PiBiLmNsYXNzTGlzdC5yZW1vdmUoJ2FjdGl2ZScpKTtcbiAgICAgICAgYnRuLmNsYXNzTGlzdC5hZGQoJ2FjdGl2ZScpO1xuICAgICAgICBpZiAodGhpcy5tb2RlID09PSAnYm9zcycgfHwgdGhpcy5tb2RlID09PSAnY29vcF9ib3NzJykge1xuICAgICAgICAgIHRoaXMuc2VsZWN0ZWRNYXBJbmRleCA9IE1BUFMubGVuZ3RoIC0gMTtcbiAgICAgICAgfVxuICAgICAgICB0aGlzLnVwZGF0ZUJyaWVmaW5nQ2FyZCgpO1xuICAgICAgfSk7XG4gICAgfSk7XG5cbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLW1hcC1wcmV2Jyk/LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5zb3VuZC51bmxvY2soKTtcbiAgICAgIHRoaXMuc291bmQucGxheVVpQ2xpY2soKTtcbiAgICAgIHRoaXMuc2VsZWN0ZWRNYXBJbmRleCA9ICh0aGlzLnNlbGVjdGVkTWFwSW5kZXggLSAxICsgTUFQUy5sZW5ndGgpICUgTUFQUy5sZW5ndGg7XG4gICAgICB0aGlzLmFyZW5hLmJ1aWxkTWFwKE1BUFNbdGhpcy5zZWxlY3RlZE1hcEluZGV4XSk7XG4gICAgICB0aGlzLnVwZGF0ZUJyaWVmaW5nQ2FyZCgpO1xuICAgIH0pO1xuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tbWFwLW5leHQnKT8uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLnNvdW5kLnVubG9jaygpO1xuICAgICAgdGhpcy5zb3VuZC5wbGF5VWlDbGljaygpO1xuICAgICAgdGhpcy5zZWxlY3RlZE1hcEluZGV4ID0gKHRoaXMuc2VsZWN0ZWRNYXBJbmRleCArIDEpICUgTUFQUy5sZW5ndGg7XG4gICAgICB0aGlzLmFyZW5hLmJ1aWxkTWFwKE1BUFNbdGhpcy5zZWxlY3RlZE1hcEluZGV4XSk7XG4gICAgICB0aGlzLnVwZGF0ZUJyaWVmaW5nQ2FyZCgpO1xuICAgIH0pO1xuXG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1hcm1vcnknKT8uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB1bmxvY2tBdWRpbygpO1xuICAgICAgdGhpcy5zb3VuZC5wbGF5VWlDbGljaygpO1xuICAgICAgdGhpcy5tb2RhbHMub3BlbkFybW9yeSgpO1xuICAgIH0pO1xuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tc29sZGllcicpPy5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHVubG9ja0F1ZGlvKCk7XG4gICAgICB0aGlzLnNvdW5kLnBsYXlVaUNsaWNrKCk7XG4gICAgICB0aGlzLm1vZGFscy5vcGVuU29sZGllcigpO1xuICAgIH0pO1xuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tcHJvZmlsZScpPy5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHVubG9ja0F1ZGlvKCk7XG4gICAgICB0aGlzLnNvdW5kLnBsYXlVaUNsaWNrKCk7XG4gICAgICB0aGlzLm1vZGFscy5vcGVuUHJvZmlsZSgpO1xuICAgIH0pO1xuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tc2V0dGluZ3MnKT8uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB1bmxvY2tBdWRpbygpO1xuICAgICAgdGhpcy5zb3VuZC5wbGF5VWlDbGljaygpO1xuICAgICAgdGhpcy5tb2RhbHMub3BlblNldHRpbmdzKCk7XG4gICAgfSk7XG5cbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLWNhbS10b2dnbGUnKT8uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLnNvdW5kLnBsYXlVaUNsaWNrKCk7XG4gICAgICB0aGlzLnRvZ2dsZUNhbWVyYVZpZXcoKTtcbiAgICB9KTtcbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLW11dGUnKT8uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICBjb25zdCBtdXRlZCA9IHRoaXMuc291bmQudG9nZ2xlTXV0ZSgpO1xuICAgICAgY29uc3QgYiA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tbXV0ZScpO1xuICAgICAgaWYgKGIpIGIudGV4dENvbnRlbnQgPSBtdXRlZCA/ICdNVVRFJyA6ICdTRlgnO1xuICAgIH0pO1xuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tcGF1c2UnKT8uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLnNvdW5kLnBsYXlVaUNsaWNrKCk7XG4gICAgICB0aGlzLmVudGVyVGl0bGVTY3JlZW4oKTtcbiAgICB9KTtcblxuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tcmVzLW5leHQnKT8uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLnNvdW5kLnBsYXlVaUNsaWNrKCk7XG4gICAgICB0aGlzLnN0YXJ0TWF0Y2godGhpcy5tb2RlKTtcbiAgICB9KTtcbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLXJlcy1tZW51Jyk/LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5zb3VuZC5wbGF5VWlDbGljaygpO1xuICAgICAgdGhpcy5lbnRlclRpdGxlU2NyZWVuKCk7XG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIHRvZ2dsZUNhbWVyYVZpZXcoKTogdm9pZCB7XG4gICAgdGhpcy5maXJzdFBlcnNvbiA9ICF0aGlzLmZpcnN0UGVyc29uO1xuICAgIHRoaXMucGxheWVyUmlnLnJvb3QudmlzaWJsZSA9ICF0aGlzLmZpcnN0UGVyc29uO1xuICAgIGNvbnN0IGIgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLWNhbS10b2dnbGUnKTtcbiAgICBpZiAoYikgYi50ZXh0Q29udGVudCA9IHRoaXMuZmlyc3RQZXJzb24gPyAnMVAnIDogJzNQJztcbiAgfVxuXG4gIHByaXZhdGUgc2V0dXBMaWZlY3ljbGVBbmREZWJ1Z0hhbmRsZSgpOiB2b2lkIHtcbiAgICBjb25zdCBvblJlc2l6ZSA9ICgpID0+IHtcbiAgICAgIGNvbnN0IHcgPSB3aW5kb3cuaW5uZXJXaWR0aCB8fCAxMjgwO1xuICAgICAgY29uc3QgaCA9IHdpbmRvdy5pbm5lckhlaWdodCB8fCA3MjA7XG4gICAgICB0aGlzLmNhbWVyYS5hc3BlY3QgPSB3IC8gaDtcbiAgICAgIHRoaXMuY2FtZXJhLnVwZGF0ZVByb2plY3Rpb25NYXRyaXgoKTtcbiAgICAgIHRoaXMucmVuZGVyZXIuc2V0U2l6ZSh3LCBoKTtcbiAgICAgIHRoaXMuY29tcG9zZXIuc2V0U2l6ZSh3LCBoKTtcbiAgICB9O1xuICAgIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKCdyZXNpemUnLCBvblJlc2l6ZSk7XG5cbiAgICB0aGlzLmNhbnZhcy5hZGRFdmVudExpc3RlbmVyKCd3ZWJnbGNvbnRleHRsb3N0JywgKGUpID0+IHtcbiAgICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICAgIHRoaXMucGF1c2VkID0gdHJ1ZTtcbiAgICB9KTtcbiAgICB0aGlzLmNhbnZhcy5hZGRFdmVudExpc3RlbmVyKCd3ZWJnbGNvbnRleHRyZXN0b3JlZCcsICgpID0+IHtcbiAgICAgIHRoaXMucGF1c2VkID0gZmFsc2U7XG4gICAgfSk7XG5cbiAgICBkb2N1bWVudC5hZGRFdmVudExpc3RlbmVyKCd2aXNpYmlsaXR5Y2hhbmdlJywgKCkgPT4ge1xuICAgICAgaWYgKGRvY3VtZW50LmhpZGRlbikge1xuICAgICAgICB0aGlzLnBhdXNlZCA9IHRydWU7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICB0aGlzLnBhdXNlZCA9IGZhbHNlO1xuICAgICAgICB0aGlzLnRpbWVyLnJlc2V0KCk7XG4gICAgICB9XG4gICAgfSk7XG5cbiAgICByZWdpc3RlckF1dG9TYXZlKCgpID0+ICh7IHN0aWNrbWFuX3N0cmlrZV9zYXZlX3YxOiB0aGlzLnNhdmUgfSksIHsgaW50ZXJ2YWxNczogMTIwMDAgfSk7XG5cbiAgICB3aW5kb3cuZ2FtZSA9IHtcbiAgICAgIHN0YXRlOiB7XG4gICAgICAgIHNjcmVlbjogdGhpcy5zY3JlZW4sXG4gICAgICAgIG1vZGU6IHRoaXMubW9kZSxcbiAgICAgICAgc2NvcmU6IDAsXG4gICAgICAgIGxpdmVzOiAxLFxuICAgICAgICBocDogMTAwLFxuICAgICAgICBhcm1vcjogMTAwLFxuICAgICAgICBraWxsczogMCxcbiAgICAgICAgaGVhZHNob3RzOiAwLFxuICAgICAgICBlbmVtaWVzUmVtYWluaW5nOiAwLFxuICAgICAgICBib3NzQWN0aXZlOiBmYWxzZSxcbiAgICAgICAgYm9zc0hwOiAwLFxuICAgICAgICBjYW1wYWlnbkxldmVsOiB0aGlzLnNhdmUuY2FtcGFpZ25MZXZlbCxcbiAgICAgICAgd2VhcG9uOiB0aGlzLmN1cnJlbnRXZWFwb24sXG4gICAgICAgIGFtbW86IHRoaXMuYW1tb0luTWFnLFxuICAgICAgICBwbGF5ZXI6IHsgeDogMCwgeTogMCwgejogMjAgfSxcbiAgICAgIH0sXG4gICAgICBzaW06IChzZWNvbmRzOiBudW1iZXIpID0+IHtcbiAgICAgICAgY29uc3Qgc3RlcCA9IDEgLyA2MDtcbiAgICAgICAgY29uc3Qgc3RlcHMgPSBNYXRoLm1heCgxLCBNYXRoLnJvdW5kKHNlY29uZHMgLyBzdGVwKSk7XG4gICAgICAgIGZvciAobGV0IGkgPSAwOyBpIDwgc3RlcHM7IGkrKykge1xuICAgICAgICAgIHRoaXMuc3RlcFNpbXVsYXRpb24oc3RlcCk7XG4gICAgICAgIH1cbiAgICAgICAgdGhpcy5zeW5jRGVidWdTdGF0ZSgpO1xuICAgICAgfSxcbiAgICAgIHBhdXNlOiAoKSA9PiAodGhpcy5wYXVzZWQgPSB0cnVlKSxcbiAgICAgIHJlc3VtZTogKCkgPT4gKHRoaXMucGF1c2VkID0gZmFsc2UpLFxuICAgICAgc3RhcnRNb2RlOiAobTogR2FtZU1vZGUpID0+IHRoaXMuc3RhcnRNYXRjaChtKSxcbiAgICB9O1xuICB9XG5cbiAgcHJpdmF0ZSBlbnRlclRpdGxlU2NyZWVuKCk6IHZvaWQge1xuICAgIHRoaXMuc2NyZWVuID0gJ3RpdGxlJztcbiAgICB0aGlzLmlucHV0LnNldEFjdGl2ZShmYWxzZSk7XG4gICAgdGhpcy5jbGVhckNvbWJhdGFudHMoKTtcbiAgICB0aGlzLmZpcnN0UGVyc29uID0gZmFsc2U7XG4gICAgdGhpcy5wbGF5ZXJSaWcucm9vdC52aXNpYmxlID0gdHJ1ZTtcbiAgICB0aGlzLnBsYXllclBvcy5zZXQoMC4zNSwgMCwgMTAuNSk7XG4gICAgdGhpcy5wbGF5ZXJSaWcucm9vdC5wb3NpdGlvbi5jb3B5KHRoaXMucGxheWVyUG9zKTtcbiAgICB0aGlzLnBsYXllclJpZy5yb290LnJvdGF0aW9uLnNldCgwLCBNYXRoLlBJIC0gMC4zNSwgMCk7XG5cbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnbWVudS1zY3JlZW4nKT8uY2xhc3NMaXN0LnJlbW92ZSgnaGlkZGVuJyk7XG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2h1ZC1zY3JlZW4nKT8uY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3Jlc3VsdHMtc2NyZWVuJyk/LmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgIHRoaXMuc291bmQucGxheUJnbSgnbWVudScpO1xuICAgIHRoaXMucmVmcmVzaE1lbnVTdGF0cygpO1xuICAgIHRoaXMudXBkYXRlQnJpZWZpbmdDYXJkKCk7XG4gICAgdGhpcy5zeW5jRGVidWdTdGF0ZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSByZWZyZXNoTWVudVN0YXRzKCk6IHZvaWQge1xuICAgIGNvbnN0IGVsID0gKGlkOiBzdHJpbmcsIHY6IHN0cmluZyB8IG51bWJlcikgPT4ge1xuICAgICAgY29uc3QgbiA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKGlkKTtcbiAgICAgIGlmIChuKSBuLnRleHRDb250ZW50ID0gU3RyaW5nKHYpO1xuICAgIH07XG4gICAgZWwoJ20tbHZsJywgdGhpcy5zYXZlLmxldmVsKTtcbiAgICBlbCgnbS1jb2lucycsIHRoaXMuc2F2ZS5jb2lucyk7XG4gICAgZWwoJ20tcGFydHMnLCB0aGlzLnNhdmUucGFydHMpO1xuICAgIGVsKCdtLWNhbXAtc3ViJywgYExldmVsICR7dGhpcy5zYXZlLmNhbXBhaWduTGV2ZWx9IC0gT3BzYCk7XG4gIH1cblxuICBwcml2YXRlIHVwZGF0ZUJyaWVmaW5nQ2FyZCgpOiB2b2lkIHtcbiAgICBjb25zdCBtYXAgPSBNQVBTW3RoaXMuc2VsZWN0ZWRNYXBJbmRleF07XG4gICAgY29uc3QgbW9kZU5hbWVzOiBSZWNvcmQ8R2FtZU1vZGUsIFtzdHJpbmcsIHN0cmluZ10+ID0ge1xuICAgICAgY2FtcGFpZ246IFtcbiAgICAgICAgYENBTVBBSUdOIExFVkVMICR7dGhpcy5zYXZlLmNhbXBhaWduTGV2ZWx9YCxcbiAgICAgICAgdGhpcy5zYXZlLmNhbXBhaWduTGV2ZWwgJSA1ID09PSAwXG4gICAgICAgICAgPyAnQk9TUyBNSUxFU1RPTkUhIEVsaW1pbmF0ZSB0aGUgR2lhbnQgQm9zcyBhbmQgaXRzIGd1YXJkcy4nXG4gICAgICAgICAgOiAnRWxpbWluYXRlIGhvc3RpbGUgc3RpY2ttYW4gc3F1YWQuIEhlYWRzaG90cyB0cmlnZ2VyIHNsb3ctbW8hJyxcbiAgICAgIF0sXG4gICAgICBib3NzOiBbJ0RJUkVDVCBCT1NTIEFTU0FVTFQnLCAnRmFjZSBhIHRvd2VyaW5nIEdpYW50IEJvc3Mgd2l0aCBtdWx0aS1waGFzZSBhdHRhY2tzLiddLFxuICAgICAgdGRtOiBbJ1RFQU0gREVBVEhNQVRDSCAoNHY0KScsICdGaWdodCBhbG9uZ3NpZGUgdGFjdGljYWwgYWxsaWVzLiBGaXJzdCB0ZWFtIHRvIDIwIGtpbGxzIHdpbnMuJ10sXG4gICAgICBmZmE6IFsnRlJFRSBGT1IgQUxMIFNLSVJNSVNIJywgJ0V2ZXJ5IHN0aWNrbWFuIGZvciB0aGVtc2VsdmVzLiBSZWFjaCAxNSBraWxscyB0byB3aW4hJ10sXG4gICAgICBjb29wX2Jvc3M6IFsnQ08tT1AgVElUQU4gUkFJRCcsICdUZWFtIHVwIHdpdGggMyBBSSBhbGxpZXMgdG8gYnJpbmcgZG93biBhIEdpYW50IFRpdGFuIEJvc3MhJ10sXG4gICAgICBzdXJ2aXZhbDogWydFTkRMRVNTIFNVUlZJVkFMJywgJ0hvbGQgb3V0IGFnYWluc3QgZXNjYWxhdGluZyB3YXZlcyBhbmQgbWluaS1ib3NzZXMuJ10sXG4gICAgfTtcbiAgICBjb25zdCBbdCwgZF0gPSBtb2RlTmFtZXNbdGhpcy5tb2RlXTtcbiAgICBjb25zdCBtRWwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnJpZWYtbW9kZScpO1xuICAgIGNvbnN0IGRFbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdicmllZi1kZXNjJyk7XG4gICAgY29uc3QgbXBFbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdicmllZi1tYXAnKTtcbiAgICBpZiAobUVsKSBtRWwudGV4dENvbnRlbnQgPSB0O1xuICAgIGlmIChkRWwpIGRFbC50ZXh0Q29udGVudCA9IGQ7XG4gICAgaWYgKG1wRWwpIG1wRWwudGV4dENvbnRlbnQgPSBtYXAubmFtZTtcbiAgfVxuXG4gIHB1YmxpYyBzdGFydE1hdGNoKG1vZGU6IEdhbWVNb2RlKTogdm9pZCB7XG4gICAgdGhpcy5tb2RlID0gbW9kZTtcbiAgICB0aGlzLnNjcmVlbiA9ICdwbGF5aW5nJztcbiAgICB0aGlzLm1vZGFscy5jbG9zZSgpO1xuICAgIHRoaXMuY2xlYXJDb21iYXRhbnRzKCk7XG5cbiAgICBjb25zdCBtYXAgPSBNQVBTW3RoaXMuc2VsZWN0ZWRNYXBJbmRleF07XG4gICAgdGhpcy5hcmVuYS5idWlsZE1hcChtYXApO1xuXG4gICAgLy8gUmVzZXQgcGxheWVyIHdpdGggdW5vYnN0cnVjdGVkIHNpZ2h0bGluZSB0b3dhcmQgY2VudGVyL25vcnRoXG4gICAgdGhpcy5wbGF5ZXJQb3Muc2V0KDAsIDAsIHRoaXMuYXJlbmEuYXJlbmFIYWxmU2l6ZSAtIDEwKTtcbiAgICB0aGlzLnBsYXllclZlbC5zZXQoMCwgMCwgMCk7XG4gICAgdGhpcy5wbGF5ZXJZYXcgPSAwO1xuICAgIHRoaXMucGxheWVyUGl0Y2ggPSAtMC4wNTtcbiAgICB0aGlzLnBsYXllckhwID0gdGhpcy5wbGF5ZXJNYXhIcDtcbiAgICB0aGlzLnBsYXllckFybW9yID0gdGhpcy5wbGF5ZXJNYXhBcm1vcjtcbiAgICB0aGlzLnBsYXllclNsb3dUaW1lciA9IDA7XG4gICAgdGhpcy5tYXRjaEtpbGxzID0gMDtcbiAgICB0aGlzLm1hdGNoSGVhZHNob3RzID0gMDtcbiAgICB0aGlzLm1hdGNoU2NvcmUgPSAwO1xuICAgIHRoaXMubWF0Y2hYcCA9IDA7XG4gICAgdGhpcy5tYXRjaENvaW5zID0gMDtcbiAgICB0aGlzLnN1cnZpdmFsV2F2ZSA9IDE7XG4gICAgdGhpcy53YXZlU3Bhd25UaW1lciA9IDA7XG4gICAgdGhpcy50aW1lU2NhbGUgPSAxLjA7XG4gICAgdGhpcy5zbG93TW9UaW1lciA9IDA7XG4gICAgdGhpcy5ib3NzRW50aXR5ID0gbnVsbDtcblxuICAgIHRoaXMuZXF1aXBQbGF5ZXJXZWFwb24odGhpcy5zYXZlLmVxdWlwcGVkV2VhcG9uKTtcblxuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdtZW51LXNjcmVlbicpPy5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgncmVzdWx0cy1zY3JlZW4nKT8uY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2h1ZC1zY3JlZW4nKT8uY2xhc3NMaXN0LnJlbW92ZSgnaGlkZGVuJyk7XG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2Jvc3MtYmFyLXdyYXAnKT8uY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3Njb3JlYm9hcmQtbWluaScpPy5jbGFzc0xpc3QudG9nZ2xlKCdoaWRkZW4nLCBtb2RlICE9PSAndGRtJyAmJiBtb2RlICE9PSAnZmZhJyk7XG4gICAgY29uc3Qga2YgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgna2lsbC1mZWVkJyk7XG4gICAgaWYgKGtmKSBrZi5pbm5lckhUTUwgPSAnJztcblxuICAgIHRoaXMuc3Bhd25Jbml0aWFsQ29tYmF0YW50cygpO1xuICAgIHRoaXMuaW5wdXQuc2V0QWN0aXZlKHRydWUpO1xuICAgIHRoaXMuc291bmQucGxheUJnbSgnY29tYmF0Jyk7XG4gICAgdGhpcy5zeW5jSHVkKCk7XG4gICAgdGhpcy5zeW5jRGVidWdTdGF0ZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBlcXVpcFBsYXllcldlYXBvbihpZDogV2VhcG9uSWQpOiB2b2lkIHtcbiAgICBpZiAoIXRoaXMuc2F2ZS51bmxvY2tlZFdlYXBvbnMuaW5jbHVkZXMoaWQpKSByZXR1cm47XG4gICAgdGhpcy5jdXJyZW50V2VhcG9uID0gaWQ7XG4gICAgdGhpcy5zYXZlLmVxdWlwcGVkV2VhcG9uID0gaWQ7XG4gICAgY29uc3QgZWZmID0gZ2V0RWZmZWN0aXZlV2VhcG9uU3RhdHMoaWQsIHRoaXMuc2F2ZS53ZWFwb25VcGdyYWRlc1tpZF0pO1xuICAgIHRoaXMuYW1tb0luTWFnID0gZWZmLm1hZ1NpemU7XG4gICAgdGhpcy5hbW1vUmVzZXJ2ZSA9IGVmZi5yZXNlcnZlQW1tbztcbiAgICB0aGlzLnJlbG9hZFRpbWVyID0gMDtcbiAgICB0aGlzLmZpcmVDb29sZG93biA9IDAuMTU7XG4gICAgdGhpcy5wbGF5ZXJSaWcuZXF1aXBXZWFwb24oaWQsIHRoaXMuc2F2ZS53ZWFwb25Ta2luc1tpZF0pO1xuICB9XG5cbiAgcHJpdmF0ZSBzcGF3bkluaXRpYWxDb21iYXRhbnRzKCk6IHZvaWQge1xuICAgIGNvbnN0IGx2bCA9IHRoaXMuc2F2ZS5jYW1wYWlnbkxldmVsO1xuICAgIGNvbnN0IHNwYXducyA9IHRoaXMuYXJlbmEuc3Bhd25Qb2ludHM7XG5cbiAgICBjb25zdCBwaWNrQXJjaGV0eXBlID0gKGlkeDogbnVtYmVyKTogRW5lbXlBcmNoZXR5cGUgPT4ge1xuICAgICAgaWYgKGx2bCA8PSAzKSByZXR1cm4gaWR4ICUgMyA9PT0gMCA/ICdmYXN0JyA6ICdub3JtYWwnO1xuICAgICAgaWYgKGx2bCA8PSAxMCkgcmV0dXJuIChbJ25vcm1hbCcsICdmYXN0JywgJ2FybW9yZWQnLCAnc25pcGVyJ10gYXMgRW5lbXlBcmNoZXR5cGVbXSlbaWR4ICUgNF07XG4gICAgICByZXR1cm4gKFsnZmFzdCcsICdhcm1vcmVkJywgJ3NuaXBlcicsICdoZWF2eScsICdlbGl0ZScsICdjb21tYW5kZXInXSBhcyBFbmVteUFyY2hldHlwZVtdKVtpZHggJSA2XTtcbiAgICB9O1xuXG4gICAgaWYgKHRoaXMubW9kZSA9PT0gJ2NhbXBhaWduJykge1xuICAgICAgY29uc3QgaXNCb3NzTGV2ZWwgPSBsdmwgJSA1ID09PSAwO1xuICAgICAgY29uc3QgY291bnQgPSBpc0Jvc3NMZXZlbCA/IDQgOiBNYXRoLm1pbigxMCwgNSArIE1hdGguZmxvb3IobHZsICogMC42KSk7XG4gICAgICBmb3IgKGxldCBpID0gMDsgaSA8IGNvdW50OyBpKyspIHtcbiAgICAgICAgY29uc3Qgc3AgPSBzcGF3bnNbaSAlIHNwYXducy5sZW5ndGhdLmNsb25lKCk7XG4gICAgICAgIHNwLnggKz0gKE1hdGgucmFuZG9tKCkgLSAwLjUpICogNDtcbiAgICAgICAgdGhpcy5hZGRDb21iYXRhbnQoY3JlYXRlRW5lbXlDb21iYXRhbnQoYGVuZW15XyR7aX1gLCBwaWNrQXJjaGV0eXBlKGkpLCBzcCwgbHZsLCAnZW5lbXknLCB0aGlzLmFzc2V0cykpO1xuICAgICAgfVxuICAgICAgaWYgKGlzQm9zc0xldmVsKSB7XG4gICAgICAgIHRoaXMuc3Bhd25Cb3NzKGx2bCk7XG4gICAgICB9XG4gICAgfSBlbHNlIGlmICh0aGlzLm1vZGUgPT09ICdib3NzJykge1xuICAgICAgdGhpcy5zcGF3bkJvc3MoTWF0aC5tYXgoNSwgTWF0aC5jZWlsKGx2bCAvIDUpICogNSkpO1xuICAgICAgZm9yIChsZXQgaSA9IDA7IGkgPCAzOyBpKyspIHtcbiAgICAgICAgdGhpcy5hZGRDb21iYXRhbnQoY3JlYXRlRW5lbXlDb21iYXRhbnQoYGd1YXJkXyR7aX1gLCAnYXJtb3JlZCcsIHNwYXduc1tpICUgc3Bhd25zLmxlbmd0aF0uY2xvbmUoKSwgbHZsLCAnZW5lbXknLCB0aGlzLmFzc2V0cykpO1xuICAgICAgfVxuICAgIH0gZWxzZSBpZiAodGhpcy5tb2RlID09PSAnY29vcF9ib3NzJykge1xuICAgICAgY29uc3QgYm9zc0x2bCA9IE1hdGgubWF4KDEwLCBNYXRoLmNlaWwobHZsIC8gNSkgKiA1KTtcbiAgICAgIHRoaXMuc3Bhd25Cb3NzKGJvc3NMdmwpO1xuICAgICAgZm9yIChsZXQgaSA9IDA7IGkgPCAzOyBpKyspIHtcbiAgICAgICAgY29uc3QgYWxseVBvcyA9IG5ldyBUSFJFRS5WZWN0b3IzKC02ICsgaSAqIDYsIDAsIHRoaXMuYXJlbmEuYXJlbmFIYWxmU2l6ZSAtIDE0KTtcbiAgICAgICAgdGhpcy5hZGRDb21iYXRhbnQoY3JlYXRlRW5lbXlDb21iYXRhbnQoYGFsbHlfJHtpfWAsICdlbGl0ZScsIGFsbHlQb3MsIGx2bCwgJ2FsbHknLCB0aGlzLmFzc2V0cywgQUxMWV9OQU1FU1tpXSkpO1xuICAgICAgfVxuICAgIH0gZWxzZSBpZiAodGhpcy5tb2RlID09PSAndGRtJykge1xuICAgICAgZm9yIChsZXQgaSA9IDA7IGkgPCAzOyBpKyspIHtcbiAgICAgICAgY29uc3QgYWxseVBvcyA9IG5ldyBUSFJFRS5WZWN0b3IzKC02ICsgaSAqIDYsIDAsIHRoaXMuYXJlbmEuYXJlbmFIYWxmU2l6ZSAtIDE0KTtcbiAgICAgICAgdGhpcy5hZGRDb21iYXRhbnQoY3JlYXRlRW5lbXlDb21iYXRhbnQoYGFsbHlfJHtpfWAsICdub3JtYWwnLCBhbGx5UG9zLCBsdmwsICdhbGx5JywgdGhpcy5hc3NldHMsIEFMTFlfTkFNRVNbaV0pKTtcbiAgICAgIH1cbiAgICAgIGZvciAobGV0IGkgPSAwOyBpIDwgNDsgaSsrKSB7XG4gICAgICAgIHRoaXMuYWRkQ29tYmF0YW50KGNyZWF0ZUVuZW15Q29tYmF0YW50KGBvcHBfJHtpfWAsIHBpY2tBcmNoZXR5cGUoaSksIHNwYXduc1tpICUgc3Bhd25zLmxlbmd0aF0uY2xvbmUoKSwgbHZsLCAnZW5lbXknLCB0aGlzLmFzc2V0cywgQk9UX05BTUVTW2ldKSk7XG4gICAgICB9XG4gICAgfSBlbHNlIGlmICh0aGlzLm1vZGUgPT09ICdmZmEnKSB7XG4gICAgICBmb3IgKGxldCBpID0gMDsgaSA8IDc7IGkrKykge1xuICAgICAgICB0aGlzLmFkZENvbWJhdGFudChjcmVhdGVFbmVteUNvbWJhdGFudChgZmZhXyR7aX1gLCBwaWNrQXJjaGV0eXBlKGkpLCBzcGF3bnNbaSAlIHNwYXducy5sZW5ndGhdLmNsb25lKCksIGx2bCwgJ2ZmYScsIHRoaXMuYXNzZXRzLCBCT1RfTkFNRVNbaSAlIEJPVF9OQU1FUy5sZW5ndGhdKSk7XG4gICAgICB9XG4gICAgfSBlbHNlIGlmICh0aGlzLm1vZGUgPT09ICdzdXJ2aXZhbCcpIHtcbiAgICAgIHRoaXMuc3Bhd25TdXJ2aXZhbFdhdmUoKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHNwYXduU3Vydml2YWxXYXZlKCk6IHZvaWQge1xuICAgIGNvbnN0IGNvdW50ID0gNCArIHRoaXMuc3Vydml2YWxXYXZlICogMjtcbiAgICBjb25zdCBzcGF3bnMgPSB0aGlzLmFyZW5hLnNwYXduUG9pbnRzO1xuICAgIGNvbnN0IHBvb2w6IEVuZW15QXJjaGV0eXBlW10gPSBbJ25vcm1hbCcsICdmYXN0JywgJ2FybW9yZWQnLCAnc25pcGVyJywgJ2hlYXZ5JywgJ2VsaXRlJ107XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCBNYXRoLm1pbihjb3VudCwgMTApOyBpKyspIHtcbiAgICAgIGNvbnN0IGFyY2ggPSBwb29sW01hdGgubWluKHBvb2wubGVuZ3RoIC0gMSwgTWF0aC5mbG9vcihNYXRoLnJhbmRvbSgpICogKDEgKyB0aGlzLnN1cnZpdmFsV2F2ZSkpKV07XG4gICAgICBjb25zdCBzcCA9IHNwYXduc1tpICUgc3Bhd25zLmxlbmd0aF0uY2xvbmUoKTtcbiAgICAgIHNwLnggKz0gKE1hdGgucmFuZG9tKCkgLSAwLjUpICogNTtcbiAgICAgIHRoaXMuYWRkQ29tYmF0YW50KGNyZWF0ZUVuZW15Q29tYmF0YW50KGB3JHt0aGlzLnN1cnZpdmFsV2F2ZX1fJHtpfWAsIGFyY2gsIHNwLCB0aGlzLnN1cnZpdmFsV2F2ZSwgJ2VuZW15JywgdGhpcy5hc3NldHMpKTtcbiAgICB9XG4gICAgaWYgKHRoaXMuc3Vydml2YWxXYXZlICUgMyA9PT0gMCkge1xuICAgICAgdGhpcy5zcGF3bkJvc3ModGhpcy5zdXJ2aXZhbFdhdmUgKiA1KTtcbiAgICB9XG4gICAgdGhpcy5zaG93QmFubmVyKGBXQVZFICR7dGhpcy5zdXJ2aXZhbFdhdmV9YCwgJ1NVUlZJVkUgVEhFIEFTU0FVTFQnLCAnIzM0ZDhmZicsIDEuNik7XG4gIH1cblxuICBwcml2YXRlIHNwYXduQm9zcyhsZXZlbDogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3QgaW5mbyA9IGdldEJvc3NGb3JMZXZlbChsZXZlbCk7XG4gICAgY29uc3QgYm9zcyA9IGNyZWF0ZUJvc3NDb21iYXRhbnQoJ2Jvc3NfbWFpbicsIGluZm8sIG5ldyBUSFJFRS5WZWN0b3IzKDAsIDAsIC0xNCksIHRoaXMuYXNzZXRzKTtcbiAgICB0aGlzLmFkZENvbWJhdGFudChib3NzKTtcbiAgICB0aGlzLmJvc3NFbnRpdHkgPSBib3NzO1xuICAgIHRoaXMuc291bmQucGxheUJvc3NSb2FyKCk7XG4gICAgY29uc3Qgd3JhcCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdib3NzLWJhci13cmFwJyk7XG4gICAgY29uc3QgbmFtZUVsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2Jvc3MtbmFtZScpO1xuICAgIGlmICh3cmFwKSB3cmFwLmNsYXNzTGlzdC5yZW1vdmUoJ2hpZGRlbicpO1xuICAgIGlmIChuYW1lRWwpIG5hbWVFbC50ZXh0Q29udGVudCA9IGluZm8ubmFtZTtcbiAgICB0aGlzLnNob3dCYW5uZXIoJ0JPU1MgREVURUNURUQnLCBpbmZvLm5hbWUsICcjZmYzYjQ3JywgMi4yKTtcbiAgfVxuXG4gIHByaXZhdGUgYWRkQ29tYmF0YW50KGM6IENvbWJhdGFudCk6IHZvaWQge1xuICAgIHRoaXMuc2NlbmUuYWRkKGMucmlnLnJvb3QpO1xuICAgIGNvbnN0IGNvbnRhaW5lciA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd3b3JsZC1sYWJlbHMnKTtcbiAgICBpZiAoY29udGFpbmVyICYmICFjLmlzQm9zcykge1xuICAgICAgY29uc3QgZWwgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcbiAgICAgIGVsLmNsYXNzTmFtZSA9ICd3LWxhYmVsJztcbiAgICAgIGVsLmlubmVySFRNTCA9IGA8ZGl2IGNsYXNzPVwidy1uYW1lXCIgc3R5bGU9XCJjb2xvcjoke2MudGVhbSA9PT0gJ2FsbHknID8gJyM2NGY1OWInIDogJyNmZjlhYTInfVwiPiR7Yy5uYW1lfTwvZGl2PjxkaXYgY2xhc3M9XCJ3LWhwLWJnXCI+PGRpdiBjbGFzcz1cInctaHAtZmcgJHtjLnRlYW0gPT09ICdhbGx5JyA/ICdhbGx5JyA6ICcnfVwiPjwvZGl2PjwvZGl2PmA7XG4gICAgICBjb250YWluZXIuYXBwZW5kQ2hpbGQoZWwpO1xuICAgICAgYy5sYWJlbEVsID0gZWw7XG4gICAgfVxuICAgIHRoaXMuY29tYmF0YW50cy5wdXNoKGMpO1xuICB9XG5cbiAgcHJpdmF0ZSBjbGVhckNvbWJhdGFudHMoKTogdm9pZCB7XG4gICAgZm9yIChjb25zdCBjIG9mIHRoaXMuY29tYmF0YW50cykge1xuICAgICAgdGhpcy5zY2VuZS5yZW1vdmUoYy5yaWcucm9vdCk7XG4gICAgICBjLmxhYmVsRWw/LnJlbW92ZSgpO1xuICAgIH1cbiAgICB0aGlzLmNvbWJhdGFudHMubGVuZ3RoID0gMDtcbiAgICB0aGlzLmJvc3NFbnRpdHkgPSBudWxsO1xuICB9XG5cbiAgcHJpdmF0ZSBsb29wKG5vd01zOiBudW1iZXIpOiB2b2lkIHtcbiAgICByZXF1ZXN0QW5pbWF0aW9uRnJhbWUoKHQpID0+IHRoaXMubG9vcCh0KSk7XG4gICAgdGhpcy50aW1lci51cGRhdGUobm93TXMpO1xuICAgIGNvbnN0IHJhd0R0ID0gTWF0aC5taW4odGhpcy50aW1lci5nZXREZWx0YSgpLCAwLjA1KTtcbiAgICBpZiAodGhpcy5wYXVzZWQpIHJldHVybjtcblxuICAgIHRoaXMuc3RlcFNpbXVsYXRpb24ocmF3RHQpO1xuICAgIHRoaXMuY29tcG9zZXIucmVuZGVyKCk7XG4gIH1cblxuICBwcml2YXRlIHN0ZXBTaW11bGF0aW9uKHJhd0R0OiBudW1iZXIpOiB2b2lkIHtcbiAgICB0aGlzLmVsYXBzZWQgKz0gcmF3RHQ7XG5cbiAgICBpZiAodGhpcy5zY3JlZW4gPT09ICd0aXRsZScpIHtcbiAgICAgIC8vIEhlcm8gc2hvd2Nhc2UgY2FtZXJhIGZhY2luZyB0aGUgYW5pbWF0ZWQgM0QgU3RpY2ttYW4gb24gTWFpbiBNZW51XG4gICAgICB0aGlzLnBsYXllclJpZy51cGRhdGVBbmltYXRpb24ocmF3RHQsICdpZGxlJywgMCwgMCk7XG4gICAgICB0aGlzLnBsYXllclJpZy5yb290LnJvdGF0aW9uLnkgPSBNYXRoLlBJIC0gMC4zNSArIE1hdGguc2luKHRoaXMuZWxhcHNlZCAqIDAuNSkgKiAwLjI4O1xuICAgICAgY29uc3QgY2FtWCA9IHRoaXMucGxheWVyUG9zLnggKyAwLjkgKyBNYXRoLnNpbih0aGlzLmVsYXBzZWQgKiAwLjM1KSAqIDAuMzU7XG4gICAgICBjb25zdCBjYW1aID0gdGhpcy5wbGF5ZXJQb3MueiArIDMuMjtcbiAgICAgIHRoaXMuY2FtZXJhLnBvc2l0aW9uLnNldChjYW1YLCAxLjQyLCBjYW1aKTtcbiAgICAgIHRoaXMuY2FtZXJhLmxvb2tBdCh0aGlzLnBsYXllclBvcy54IC0gMC4zNSwgMS4wNSwgdGhpcy5wbGF5ZXJQb3Mueik7XG4gICAgICB0aGlzLmFyZW5hLnVwZGF0ZShyYXdEdCwgdGhpcy5lbGFwc2VkKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICBpZiAodGhpcy5zY3JlZW4gIT09ICdwbGF5aW5nJykgcmV0dXJuO1xuXG4gICAgLy8gQ2luZW1hdGljIHNsb3ctbW90aW9uIHRpbWUgc2NhbGluZ1xuICAgIGlmICh0aGlzLnNsb3dNb1RpbWVyID4gMCkge1xuICAgICAgdGhpcy5zbG93TW9UaW1lciAtPSByYXdEdDtcbiAgICAgIHRoaXMudGltZVNjYWxlID0gVEhSRUUuTWF0aFV0aWxzLmxlcnAodGhpcy50aW1lU2NhbGUsIDAuMjIsIE1hdGgubWluKDEsIHJhd0R0ICogMTgpKTtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy50aW1lU2NhbGUgPSBUSFJFRS5NYXRoVXRpbHMubGVycCh0aGlzLnRpbWVTY2FsZSwgMS4wLCBNYXRoLm1pbigxLCByYXdEdCAqIDgpKTtcbiAgICB9XG5cbiAgICBjb25zdCBkdCA9IHJhd0R0ICogdGhpcy50aW1lU2NhbGU7XG5cbiAgICB0aGlzLnVwZGF0ZVBsYXllcihkdCwgcmF3RHQpO1xuICAgIHRoaXMudXBkYXRlQ29tYmF0YW50cyhkdCk7XG4gICAgdGhpcy5hcmVuYS51cGRhdGUoZHQsIHRoaXMuZWxhcHNlZCk7XG4gICAgdGhpcy52ZngudXBkYXRlKGR0KTtcbiAgICB0aGlzLnVwZGF0ZUNhbWVyYShyYXdEdCk7XG4gICAgdGhpcy51cGRhdGVXb3JsZExhYmVscygpO1xuXG4gICAgaWYgKHRoaXMuY2luZUJhbm5lclRpbWVyID4gMCkge1xuICAgICAgdGhpcy5jaW5lQmFubmVyVGltZXIgLT0gcmF3RHQ7XG4gICAgICBpZiAodGhpcy5jaW5lQmFubmVyVGltZXIgPD0gMCkge1xuICAgICAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnY2luZS1iYW5uZXInKT8uY2xhc3NMaXN0LnJlbW92ZSgnc2hvdycpO1xuICAgICAgfVxuICAgIH1cbiAgICBpZiAodGhpcy5oaXRtYXJrZXJUaW1lciA+IDApIHtcbiAgICAgIHRoaXMuaGl0bWFya2VyVGltZXIgLT0gcmF3RHQ7XG4gICAgICBpZiAodGhpcy5oaXRtYXJrZXJUaW1lciA8PSAwKSB7XG4gICAgICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdoaXRtYXJrZXInKT8uY2xhc3NMaXN0LnJlbW92ZSgnc2hvdycsICdjcml0Jyk7XG4gICAgICB9XG4gICAgfVxuICAgIGlmICh0aGlzLmRtZ1ZpZ25ldHRlID4gMCkge1xuICAgICAgdGhpcy5kbWdWaWduZXR0ZSA9IE1hdGgubWF4KDAsIHRoaXMuZG1nVmlnbmV0dGUgLSByYXdEdCAqIDIuMik7XG4gICAgICBjb25zdCBkdiA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdkYW1hZ2UtdmlnbmV0dGUnKTtcbiAgICAgIGlmIChkdikgZHYuc3R5bGUub3BhY2l0eSA9IFN0cmluZyh0aGlzLmRtZ1ZpZ25ldHRlKTtcbiAgICB9XG5cbiAgICAvLyBDaGVjayBtYXRjaCB2aWN0b3J5IC8gd2F2ZSBwcm9ncmVzc2lvblxuICAgIHRoaXMuY2hlY2tNYXRjaFJ1bGVzKGR0KTtcblxuICAgIGlmICh0aGlzLmVsYXBzZWQgLSB0aGlzLmxhc3RIdWRTeW5jID4gMC4wOCkge1xuICAgICAgdGhpcy5sYXN0SHVkU3luYyA9IHRoaXMuZWxhcHNlZDtcbiAgICAgIHRoaXMuc3luY0h1ZCgpO1xuICAgICAgdGhpcy5zeW5jRGVidWdTdGF0ZSgpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgdXBkYXRlUGxheWVyKGR0OiBudW1iZXIsIHJhd0R0OiBudW1iZXIpOiB2b2lkIHtcbiAgICB0aGlzLmlucHV0LnBvbGwoKTtcbiAgICBjb25zdCBsb29rID0gdGhpcy5pbnB1dC5jb25zdW1lTG9vaygpO1xuICAgIGNvbnN0IGFpbVNsb3cgPSB0aGlzLmlucHV0LmFpbWluZyA/IDAuNTUgOiAxLjA7XG4gICAgdGhpcy5wbGF5ZXJZYXcgLT0gbG9vay5keCAqIGFpbVNsb3c7XG4gICAgdGhpcy5wbGF5ZXJQaXRjaCA9IFRIUkVFLk1hdGhVdGlscy5jbGFtcCh0aGlzLnBsYXllclBpdGNoIC0gbG9vay5keSAqIGFpbVNsb3csIC0wLjc1LCAwLjcyKTtcblxuICAgIGlmICh0aGlzLmlucHV0LnRvZ2dsZUNhbVJlcXVlc3RlZCkge1xuICAgICAgdGhpcy5pbnB1dC50b2dnbGVDYW1SZXF1ZXN0ZWQgPSBmYWxzZTtcbiAgICAgIHRoaXMudG9nZ2xlQ2FtZXJhVmlldygpO1xuICAgIH1cblxuICAgIC8vIFdlYXBvbiBzd2l0Y2hpbmdcbiAgICBpZiAodGhpcy5pbnB1dC5yZXF1ZXN0ZWRTbG90ICE9PSBudWxsKSB7XG4gICAgICBjb25zdCB0YXJnZXQgPSBXRUFQT05fTElTVC5maW5kKCh3KSA9PiB3LnNsb3QgPT09IHRoaXMuaW5wdXQucmVxdWVzdGVkU2xvdCk7XG4gICAgICB0aGlzLmlucHV0LnJlcXVlc3RlZFNsb3QgPSBudWxsO1xuICAgICAgaWYgKHRhcmdldCAmJiB0aGlzLnNhdmUudW5sb2NrZWRXZWFwb25zLmluY2x1ZGVzKHRhcmdldC5pZCkgJiYgdGFyZ2V0LmlkICE9PSB0aGlzLmN1cnJlbnRXZWFwb24pIHtcbiAgICAgICAgdGhpcy5lcXVpcFBsYXllcldlYXBvbih0YXJnZXQuaWQpO1xuICAgICAgICB0aGlzLnNvdW5kLnBsYXlVaUNsaWNrKCk7XG4gICAgICB9XG4gICAgfSBlbHNlIGlmICh0aGlzLmlucHV0LnN3aXRjaFdlYXBvbkRlbHRhICE9PSAwKSB7XG4gICAgICBjb25zdCB1bmxvY2tlZCA9IHRoaXMuc2F2ZS51bmxvY2tlZFdlYXBvbnM7XG4gICAgICBjb25zdCBpZHggPSB1bmxvY2tlZC5pbmRleE9mKHRoaXMuY3VycmVudFdlYXBvbik7XG4gICAgICBjb25zdCBuZXh0ID0gdW5sb2NrZWRbKGlkeCArIHRoaXMuaW5wdXQuc3dpdGNoV2VhcG9uRGVsdGEgKyB1bmxvY2tlZC5sZW5ndGgpICUgdW5sb2NrZWQubGVuZ3RoXTtcbiAgICAgIHRoaXMuaW5wdXQuc3dpdGNoV2VhcG9uRGVsdGEgPSAwO1xuICAgICAgaWYgKG5leHQgJiYgbmV4dCAhPT0gdGhpcy5jdXJyZW50V2VhcG9uKSB7XG4gICAgICAgIHRoaXMuZXF1aXBQbGF5ZXJXZWFwb24obmV4dCk7XG4gICAgICAgIHRoaXMuc291bmQucGxheVVpQ2xpY2soKTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICAvLyBNb3ZlbWVudFxuICAgIGlmICh0aGlzLnBsYXllclNsb3dUaW1lciA+IDApIHRoaXMucGxheWVyU2xvd1RpbWVyIC09IGR0O1xuICAgIGNvbnN0IGJhc2VTcGVlZCA9IHRoaXMuaW5wdXQuY3JvdWNoaW5nID8gNC4wIDogdGhpcy5pbnB1dC5zcHJpbnRpbmcgJiYgIXRoaXMuaW5wdXQuYWltaW5nID8gOS44IDogNi42O1xuICAgIGNvbnN0IHNwZWVkID0gYmFzZVNwZWVkICogKHRoaXMucGxheWVyU2xvd1RpbWVyID4gMCA/IDAuNjUgOiAxLjApO1xuXG4gICAgY29uc3QgZm9yd2FyZCA9IG5ldyBUSFJFRS5WZWN0b3IzKC1NYXRoLnNpbih0aGlzLnBsYXllcllhdyksIDAsIC1NYXRoLmNvcyh0aGlzLnBsYXllcllhdykpO1xuICAgIGNvbnN0IHJpZ2h0ID0gbmV3IFRIUkVFLlZlY3RvcjMoTWF0aC5jb3ModGhpcy5wbGF5ZXJZYXcpLCAwLCAtTWF0aC5zaW4odGhpcy5wbGF5ZXJZYXcpKTtcbiAgICBjb25zdCBtb3ZlRGlyID0gbmV3IFRIUkVFLlZlY3RvcjMoKVxuICAgICAgLmFkZFNjYWxlZFZlY3Rvcihmb3J3YXJkLCAtdGhpcy5pbnB1dC5tb3ZlWilcbiAgICAgIC5hZGRTY2FsZWRWZWN0b3IocmlnaHQsIHRoaXMuaW5wdXQubW92ZVgpO1xuICAgIGNvbnN0IG1vdmVNYWcgPSBNYXRoLm1pbigxLCBtb3ZlRGlyLmxlbmd0aCgpKTtcbiAgICBpZiAobW92ZU1hZyA+IDAuMDEpIG1vdmVEaXIubm9ybWFsaXplKCk7XG5cbiAgICB0aGlzLnBsYXllclBvcy5hZGRTY2FsZWRWZWN0b3IobW92ZURpciwgc3BlZWQgKiBtb3ZlTWFnICogZHQpO1xuXG4gICAgaWYgKHRoaXMuaW5wdXQuanVtcFJlcXVlc3RlZCAmJiB0aGlzLnBsYXllckdyb3VuZGVkKSB7XG4gICAgICB0aGlzLnBsYXllclZlbC55ID0gNy42O1xuICAgICAgdGhpcy5wbGF5ZXJHcm91bmRlZCA9IGZhbHNlO1xuICAgICAgdGhpcy5pbnB1dC5jcm91Y2hpbmcgPSBmYWxzZTtcbiAgICB9XG4gICAgdGhpcy5pbnB1dC5qdW1wUmVxdWVzdGVkID0gZmFsc2U7XG5cbiAgICB0aGlzLnBsYXllclZlbC55IC09IDIwICogZHQ7XG4gICAgdGhpcy5wbGF5ZXJQb3MueSArPSB0aGlzLnBsYXllclZlbC55ICogZHQ7XG5cbiAgICBjb25zdCBjb2wgPSB0aGlzLmFyZW5hLnJlc29sdmVDeWxpbmRlck1vdmUodGhpcy5wbGF5ZXJQb3MsIDAuNDUsIHRoaXMuaW5wdXQuY3JvdWNoaW5nID8gMS4yIDogMS44NSk7XG4gICAgaWYgKHRoaXMucGxheWVyUG9zLnkgPD0gY29sLmdyb3VuZGVkWSkge1xuICAgICAgdGhpcy5wbGF5ZXJQb3MueSA9IGNvbC5ncm91bmRlZFk7XG4gICAgICB0aGlzLnBsYXllclZlbC55ID0gMDtcbiAgICAgIHRoaXMucGxheWVyR3JvdW5kZWQgPSB0cnVlO1xuICAgIH1cblxuICAgIC8vIFBpY2t1cCBtZWRraXRzXG4gICAgZm9yIChjb25zdCBtayBvZiB0aGlzLmFyZW5hLm1lZGtpdHMpIHtcbiAgICAgIGlmIChtay5hY3RpdmUgJiYgdGhpcy5wbGF5ZXJQb3MuZGlzdGFuY2VUbyhtay5wb3NpdGlvbikgPCAxLjUgJiYgKHRoaXMucGxheWVySHAgPCB0aGlzLnBsYXllck1heEhwIHx8IHRoaXMucGxheWVyQXJtb3IgPCB0aGlzLnBsYXllck1heEFybW9yKSkge1xuICAgICAgICBtay5hY3RpdmUgPSBmYWxzZTtcbiAgICAgICAgbWsubWVzaC52aXNpYmxlID0gZmFsc2U7XG4gICAgICAgIG1rLnJlc3Bhd25UaW1lciA9IDE4O1xuICAgICAgICB0aGlzLnBsYXllckhwID0gTWF0aC5taW4odGhpcy5wbGF5ZXJNYXhIcCwgdGhpcy5wbGF5ZXJIcCArIDQ1KTtcbiAgICAgICAgdGhpcy5wbGF5ZXJBcm1vciA9IE1hdGgubWluKHRoaXMucGxheWVyTWF4QXJtb3IsIHRoaXMucGxheWVyQXJtb3IgKyAzNSk7XG4gICAgICAgIHRoaXMuc291bmQucGxheVVpQ2xpY2soKTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICAvLyBSZWxvYWRpbmcgJiBGaXJpbmdcbiAgICBjb25zdCBzdGF0cyA9IGdldEVmZmVjdGl2ZVdlYXBvblN0YXRzKHRoaXMuY3VycmVudFdlYXBvbiwgdGhpcy5zYXZlLndlYXBvblVwZ3JhZGVzW3RoaXMuY3VycmVudFdlYXBvbl0pO1xuICAgIGlmICh0aGlzLnJlbG9hZFRpbWVyID4gMCkge1xuICAgICAgdGhpcy5yZWxvYWRUaW1lciAtPSBkdDtcbiAgICAgIGlmICh0aGlzLnJlbG9hZFRpbWVyIDw9IDApIHtcbiAgICAgICAgY29uc3QgbmVlZGVkID0gc3RhdHMubWFnU2l6ZSAtIHRoaXMuYW1tb0luTWFnO1xuICAgICAgICBjb25zdCBsb2FkID0gTWF0aC5taW4obmVlZGVkLCB0aGlzLmFtbW9SZXNlcnZlKTtcbiAgICAgICAgdGhpcy5hbW1vSW5NYWcgKz0gbG9hZDtcbiAgICAgICAgdGhpcy5hbW1vUmVzZXJ2ZSAtPSBsb2FkO1xuICAgICAgfVxuICAgIH0gZWxzZSB7XG4gICAgICBpZiAoKHRoaXMuaW5wdXQucmVsb2FkUmVxdWVzdGVkIHx8IHRoaXMuYW1tb0luTWFnID09PSAwKSAmJiB0aGlzLmFtbW9Jbk1hZyA8IHN0YXRzLm1hZ1NpemUgJiYgdGhpcy5hbW1vUmVzZXJ2ZSA+IDApIHtcbiAgICAgICAgdGhpcy5yZWxvYWRUaW1lciA9IHN0YXRzLnJlbG9hZFRpbWU7XG4gICAgICAgIHRoaXMuc291bmQucGxheVJlbG9hZCgpO1xuICAgICAgfVxuICAgIH1cbiAgICB0aGlzLmlucHV0LnJlbG9hZFJlcXVlc3RlZCA9IGZhbHNlO1xuXG4gICAgaWYgKHRoaXMuZmlyZUNvb2xkb3duID4gMCkgdGhpcy5maXJlQ29vbGRvd24gLT0gZHQ7XG4gICAgaWYgKHRoaXMuaW5wdXQuZmlyaW5nICYmIHRoaXMuZmlyZUNvb2xkb3duIDw9IDAgJiYgdGhpcy5yZWxvYWRUaW1lciA8PSAwICYmIHRoaXMuYW1tb0luTWFnID4gMCkge1xuICAgICAgdGhpcy5maXJlUGxheWVyV2VhcG9uKHN0YXRzKTtcbiAgICAgIGlmICghc3RhdHMuYXV0bykgdGhpcy5pbnB1dC5maXJpbmcgPSBmYWxzZTtcbiAgICB9XG5cbiAgICAvLyBVcGRhdGUgc3RpY2ttYW4gcmlnIHRyYW5zZm9ybSAmIGFuaW1hdGlvblxuICAgIHRoaXMucGxheWVyUmlnLnJvb3QucG9zaXRpb24uY29weSh0aGlzLnBsYXllclBvcyk7XG4gICAgdGhpcy5wbGF5ZXJSaWcucm9vdC5yb3RhdGlvbi55ID0gdGhpcy5wbGF5ZXJZYXc7XG4gICAgY29uc3QgYW5pbVN0YXRlID0gIXRoaXMucGxheWVyR3JvdW5kZWRcbiAgICAgID8gJ2p1bXAnXG4gICAgICA6IHRoaXMucmVsb2FkVGltZXIgPiAwXG4gICAgICA/ICdyZWxvYWQnXG4gICAgICA6IHRoaXMuaW5wdXQuY3JvdWNoaW5nXG4gICAgICA/ICdjcm91Y2gnXG4gICAgICA6IG1vdmVNYWcgPiAwLjFcbiAgICAgID8gdGhpcy5pbnB1dC5zcHJpbnRpbmdcbiAgICAgICAgPyAnc3ByaW50J1xuICAgICAgICA6ICdydW4nXG4gICAgICA6ICdpZGxlJztcbiAgICB0aGlzLnBsYXllclJpZy51cGRhdGVBbmltYXRpb24oZHQsIGFuaW1TdGF0ZSwgbW92ZU1hZywgdGhpcy5wbGF5ZXJQaXRjaCk7XG5cbiAgICAvLyBLZWVwIHNoYWRvdyBmcnVzdHVtIGNlbnRlcmVkIG5lYXIgcGxheWVyXG4gICAgdGhpcy5hcmVuYS5zdW5MaWdodC5wb3NpdGlvbi5zZXQodGhpcy5wbGF5ZXJQb3MueCArIDI2LCA0MiwgdGhpcy5wbGF5ZXJQb3MueiArIDIyKTtcbiAgICB0aGlzLmFyZW5hLnN1bkxpZ2h0LnRhcmdldC5wb3NpdGlvbi5jb3B5KHRoaXMucGxheWVyUG9zKTtcblxuICAgIC8vIFNuaXBlciBzY29wZSAmIGNyb3NzaGFpciBVSVxuICAgIGNvbnN0IGNoID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2Nyb3NzaGFpcicpO1xuICAgIGNoPy5jbGFzc0xpc3QudG9nZ2xlKCdhaW1pbmcnLCB0aGlzLmlucHV0LmFpbWluZyk7XG4gICAgY29uc3Qgc2NvcGUgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnc2NvcGUtb3ZlcmxheScpO1xuICAgIHNjb3BlPy5jbGFzc0xpc3QudG9nZ2xlKCdoaWRkZW4nLCAhKHRoaXMuaW5wdXQuYWltaW5nICYmIHN0YXRzLmlzU25pcGVyKSk7XG5cbiAgICB0aGlzLmNhbVNoYWtlID0gTWF0aC5tYXgoMCwgdGhpcy5jYW1TaGFrZSAtIHJhd0R0ICogNC41KTtcbiAgfVxuXG4gIHByaXZhdGUgZmlyZVBsYXllcldlYXBvbihzdGF0czogUmV0dXJuVHlwZTx0eXBlb2YgZ2V0RWZmZWN0aXZlV2VhcG9uU3RhdHM+KTogdm9pZCB7XG4gICAgdGhpcy5hbW1vSW5NYWcgLT0gMTtcbiAgICB0aGlzLmZpcmVDb29sZG93biA9IDEgLyBzdGF0cy5maXJlUmF0ZTtcbiAgICB0aGlzLnBsYXllclJpZy50cmlnZ2VyUmVjb2lsKHN0YXRzLnJlY29pbCAqIDkpO1xuICAgIHRoaXMuY2FtU2hha2UgPSBNYXRoLm1pbigwLjQsIHRoaXMuY2FtU2hha2UgKyBzdGF0cy5yZWNvaWwgKiAzLjUpO1xuICAgIHRoaXMucGxheWVyUGl0Y2ggPSBUSFJFRS5NYXRoVXRpbHMuY2xhbXAodGhpcy5wbGF5ZXJQaXRjaCArIHN0YXRzLnJlY29pbCAqIDAuNDUsIC0wLjc1LCAwLjcyKTtcbiAgICB0aGlzLnNvdW5kLnBsYXlTaG90KHN0YXRzLmlkLCAxLjApO1xuICAgIGlmICh0aGlzLnNhdmUuc2V0dGluZ3MudmlicmF0aW9uKSBuYXZpZ2F0b3IudmlicmF0ZT8uKDEyKTtcblxuICAgIGNvbnN0IG11enpsZVBvcyA9IHRoaXMuZmlyc3RQZXJzb25cbiAgICAgID8gdGhpcy5jYW1lcmEucG9zaXRpb24uY2xvbmUoKS5hZGQobmV3IFRIUkVFLlZlY3RvcjMoMC4xOCwgLTAuMTQsIC0wLjQ1KS5hcHBseVF1YXRlcm5pb24odGhpcy5jYW1lcmEucXVhdGVybmlvbikpXG4gICAgICA6IHRoaXMucGxheWVyUmlnLmdldE11enpsZVdvcmxkUG9zaXRpb24oKTtcblxuICAgIC8vIENvbGxlY3QgcmF5Y2FzdCB0YXJnZXRzIChlbmVteS9mZmEgaGl0Ym94ZXMgKyBiYXJyZWxzICsgc29saWQgYXJlbmEgd2FsbHMpXG4gICAgY29uc3QgdGFyZ2V0TWVzaGVzOiBUSFJFRS5PYmplY3QzRFtdID0gWy4uLnRoaXMuYXJlbmEuc29saWRNZXNoZXNdO1xuICAgIGZvciAoY29uc3QgYiBvZiB0aGlzLmFyZW5hLmJhcnJlbHMpIHtcbiAgICAgIGlmICghYi5leHBsb2RlZCkgdGFyZ2V0TWVzaGVzLnB1c2goYi5tZXNoKTtcbiAgICB9XG4gICAgZm9yIChjb25zdCBjIG9mIHRoaXMuY29tYmF0YW50cykge1xuICAgICAgaWYgKGMuYWxpdmUgJiYgYy50ZWFtICE9PSAnYWxseScpIHtcbiAgICAgICAgdGFyZ2V0TWVzaGVzLnB1c2goLi4uYy5yaWcuaGl0TWVzaGVzKTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICBjb25zdCBzcHJlYWRNdWx0ID0gdGhpcy5pbnB1dC5haW1pbmcgPyAwLjM1IDogMS4wO1xuXG4gICAgZm9yIChsZXQgcCA9IDA7IHAgPCBzdGF0cy5wZWxsZXRzOyBwKyspIHtcbiAgICAgIGNvbnN0IG5kY1ggPSAoTWF0aC5yYW5kb20oKSAtIDAuNSkgKiBzdGF0cy5zcHJlYWQgKiBzcHJlYWRNdWx0ICogMi41O1xuICAgICAgY29uc3QgbmRjWSA9IChNYXRoLnJhbmRvbSgpIC0gMC41KSAqIHN0YXRzLnNwcmVhZCAqIHNwcmVhZE11bHQgKiAyLjU7XG4gICAgICB0aGlzLnJheWNhc3Rlci5zZXRGcm9tQ2FtZXJhKG5ldyBUSFJFRS5WZWN0b3IyKG5kY1gsIG5kY1kpLCB0aGlzLmNhbWVyYSk7XG4gICAgICB0aGlzLnJheWNhc3Rlci5mYXIgPSBzdGF0cy5yYW5nZTtcblxuICAgICAgY29uc3QgaGl0cyA9IHRoaXMucmF5Y2FzdGVyLmludGVyc2VjdE9iamVjdHModGFyZ2V0TWVzaGVzLCB0cnVlKTtcbiAgICAgIGxldCBlbmRQdCA9IHRoaXMucmF5Y2FzdGVyLnJheS5vcmlnaW4uY2xvbmUoKS5hZGRTY2FsZWRWZWN0b3IodGhpcy5yYXljYXN0ZXIucmF5LmRpcmVjdGlvbiwgc3RhdHMucmFuZ2UpO1xuICAgICAgbGV0IHRyaWdnZXJlZFNsb3dNbyA9IGZhbHNlO1xuXG4gICAgICBpZiAoaGl0cy5sZW5ndGggPiAwKSB7XG4gICAgICAgIGNvbnN0IGhpdCA9IGhpdHNbMF07XG4gICAgICAgIGVuZFB0ID0gaGl0LnBvaW50O1xuICAgICAgICBjb25zdCBvYmogPSBoaXQub2JqZWN0O1xuXG4gICAgICAgIGlmIChvYmoudXNlckRhdGEuYmFycmVsSWQpIHtcbiAgICAgICAgICB0aGlzLmRhbWFnZUJhcnJlbChvYmoudXNlckRhdGEuYmFycmVsSWQgYXMgc3RyaW5nLCBzdGF0cy5kYW1hZ2UpO1xuICAgICAgICAgIHRoaXMudmZ4LnNwYXduSGl0QnVyc3QoaGl0LnBvaW50LCBmYWxzZSwgZmFsc2UpO1xuICAgICAgICB9IGVsc2UgaWYgKG9iai51c2VyRGF0YS5lbnRpdHlJZCkge1xuICAgICAgICAgIGNvbnN0IHpvbmUgPSAob2JqLnVzZXJEYXRhLmhpdFpvbmUgYXMgSGl0Wm9uZSkgfHwgJ2JvZHknO1xuICAgICAgICAgIGNvbnN0IHRhcmdldCA9IHRoaXMuY29tYmF0YW50cy5maW5kKChjKSA9PiBjLmlkID09PSBvYmoudXNlckRhdGEuZW50aXR5SWQpO1xuICAgICAgICAgIGlmICh0YXJnZXQgJiYgdGFyZ2V0LmFsaXZlKSB7XG4gICAgICAgICAgICBjb25zdCBtdWx0ID0gem9uZSA9PT0gJ2hlYWQnID8gc3RhdHMuY3JpdE11bHQgOiB6b25lID09PSAnYm9keScgPyAxLjAgOiAwLjcyO1xuICAgICAgICAgICAgY29uc3QgZG1nID0gTWF0aC5yb3VuZChzdGF0cy5kYW1hZ2UgKiBtdWx0KTtcbiAgICAgICAgICAgIGlmICh6b25lID09PSAnbGVnJyB8fCB6b25lID09PSAnYXJtJykgdGFyZ2V0LnNsb3dUaW1lciA9IDEuNjtcbiAgICAgICAgICAgIGNvbnN0IGtpbGxlZCA9IHRoaXMuYXBwbHlEYW1hZ2VUb0NvbWJhdGFudCh0YXJnZXQsIGRtZywgem9uZSA9PT0gJ2hlYWQnLCB0cnVlKTtcbiAgICAgICAgICAgIHRoaXMudmZ4LnNwYXduSGl0QnVyc3QoaGl0LnBvaW50LCB0cnVlLCB6b25lID09PSAnaGVhZCcpO1xuICAgICAgICAgICAgdGhpcy5zaG93SGl0bWFya2VyKHpvbmUgPT09ICdoZWFkJyk7XG4gICAgICAgICAgICB0aGlzLnNvdW5kLnBsYXlIaXQoem9uZSA9PT0gJ2hlYWQnKTtcblxuICAgICAgICAgICAgaWYgKHpvbmUgPT09ICdoZWFkJyAmJiAoa2lsbGVkIHx8IHRhcmdldC5pc0Jvc3MpKSB7XG4gICAgICAgICAgICAgIHRyaWdnZXJlZFNsb3dNbyA9IHRydWU7XG4gICAgICAgICAgICAgIHRoaXMudHJpZ2dlclNsb3dNbyhoaXQucG9pbnQsIGtpbGxlZCA/ICdIRUFEU0hPVCBFTElNSU5BVElPTicgOiAnQ1JJVElDQUwgSEVBRFNIT1QnLCBgKyR7dGFyZ2V0LnhwUmV3YXJkfSBYUCAgKyR7dGFyZ2V0LmNvaW5SZXdhcmR9IENPSU5TYCk7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgfVxuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgIHRoaXMudmZ4LnNwYXduSGl0QnVyc3QoaGl0LnBvaW50LCBmYWxzZSwgZmFsc2UpO1xuICAgICAgICB9XG4gICAgICB9XG5cbiAgICAgIGlmIChwID09PSAwKSB7XG4gICAgICAgIHRoaXMudmZ4LnNwYXduTXV6emxlRmxhc2gobXV6emxlUG9zLCB0aGlzLnJheWNhc3Rlci5yYXkuZGlyZWN0aW9uLCAhIXN0YXRzLmlzUGxhc21hKTtcbiAgICAgIH1cbiAgICAgIHRoaXMudmZ4LnNwYXduVHJhY2VyKG11enpsZVBvcywgZW5kUHQsIHN0YXRzLnRyYWNlckNvbG9yLCB0cmlnZ2VyZWRTbG93TW8pO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgZGFtYWdlQmFycmVsKGJhcnJlbElkOiBzdHJpbmcsIGRtZzogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3QgYmFycmVsID0gdGhpcy5hcmVuYS5iYXJyZWxzLmZpbmQoKGIpID0+IGIuaWQgPT09IGJhcnJlbElkKTtcbiAgICBpZiAoIWJhcnJlbCB8fCBiYXJyZWwuZXhwbG9kZWQpIHJldHVybjtcbiAgICBiYXJyZWwuaHAgLT0gZG1nO1xuICAgIGlmIChiYXJyZWwuaHAgPD0gMCkge1xuICAgICAgYmFycmVsLmV4cGxvZGVkID0gdHJ1ZTtcbiAgICAgIGJhcnJlbC5tZXNoLnZpc2libGUgPSBmYWxzZTtcbiAgICAgIHRoaXMudmZ4LnNwYXduRXhwbG9zaW9uKGJhcnJlbC5wb3NpdGlvbik7XG4gICAgICB0aGlzLnNvdW5kLnBsYXlFeHBsb3Npb24oKTtcbiAgICAgIHRoaXMuY2FtU2hha2UgPSBNYXRoLm1pbigwLjY1LCB0aGlzLmNhbVNoYWtlICsgMC40Mik7XG4gICAgICBpZiAodGhpcy5zYXZlLnNldHRpbmdzLnZpYnJhdGlvbikgbmF2aWdhdG9yLnZpYnJhdGU/Lig1NSk7XG5cbiAgICAgIGNvbnN0IHJhZGl1cyA9IDcuNTtcbiAgICAgIGZvciAoY29uc3QgYyBvZiB0aGlzLmNvbWJhdGFudHMpIHtcbiAgICAgICAgaWYgKCFjLmFsaXZlKSBjb250aW51ZTtcbiAgICAgICAgY29uc3QgZCA9IGMucG9zaXRpb24uZGlzdGFuY2VUbyhiYXJyZWwucG9zaXRpb24pO1xuICAgICAgICBpZiAoZCA8IHJhZGl1cykge1xuICAgICAgICAgIHRoaXMuYXBwbHlEYW1hZ2VUb0NvbWJhdGFudChjLCBNYXRoLnJvdW5kKDE0MCAqICgxIC0gZCAvIHJhZGl1cykpLCBmYWxzZSwgdHJ1ZSk7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICAgIGNvbnN0IHBkID0gdGhpcy5wbGF5ZXJQb3MuZGlzdGFuY2VUbyhiYXJyZWwucG9zaXRpb24pO1xuICAgICAgaWYgKHBkIDwgcmFkaXVzKSB7XG4gICAgICAgIHRoaXMuZGFtYWdlUGxheWVyKE1hdGgucm91bmQoNDUgKiAoMSAtIHBkIC8gcmFkaXVzKSkpO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgYXBwbHlEYW1hZ2VUb0NvbWJhdGFudChjOiBDb21iYXRhbnQsIGRtZzogbnVtYmVyLCBpc0hlYWRzaG90OiBib29sZWFuLCBieVBsYXllcjogYm9vbGVhbik6IGJvb2xlYW4ge1xuICAgIGlmICghYy5hbGl2ZSkgcmV0dXJuIGZhbHNlO1xuICAgIGMuaHAgLT0gZG1nO1xuICAgIGMucmlnLnRyaWdnZXJIaXRGbGFzaCgpO1xuICAgIGlmIChjLmhwIDw9IDApIHtcbiAgICAgIGMuaHAgPSAwO1xuICAgICAgYy5hbGl2ZSA9IGZhbHNlO1xuICAgICAgYy5kZWF0aFRpbWVyID0gMy4yO1xuICAgICAgaWYgKGMubGFiZWxFbCkgYy5sYWJlbEVsLnN0eWxlLmRpc3BsYXkgPSAnbm9uZSc7XG5cbiAgICAgIGlmIChieVBsYXllcikge1xuICAgICAgICB0aGlzLm1hdGNoS2lsbHMgKz0gMTtcbiAgICAgICAgaWYgKGlzSGVhZHNob3QpIHRoaXMubWF0Y2hIZWFkc2hvdHMgKz0gMTtcbiAgICAgICAgdGhpcy5tYXRjaFNjb3JlICs9IGMuaXNCb3NzID8gNTAwIDogaXNIZWFkc2hvdCA/IDE1MCA6IDEwMDtcbiAgICAgICAgdGhpcy5tYXRjaFhwICs9IGMueHBSZXdhcmQgKyAoaXNIZWFkc2hvdCA/IDIwIDogMCk7XG4gICAgICAgIHRoaXMubWF0Y2hDb2lucyArPSBjLmNvaW5SZXdhcmQgKyAoaXNIZWFkc2hvdCA/IDEwIDogMCk7XG4gICAgICAgIHRoaXMuc2F2ZS50b3RhbEtpbGxzICs9IDE7XG4gICAgICAgIGlmIChpc0hlYWRzaG90KSB0aGlzLnNhdmUudG90YWxIZWFkc2hvdHMgKz0gMTtcbiAgICAgICAgaWYgKGMuaXNCb3NzKSB7XG4gICAgICAgICAgdGhpcy5zYXZlLmJvc3NWaWN0b3JpZXMgKz0gMTtcbiAgICAgICAgICB0aGlzLnNhdmUucGFydHMgKz0gNjtcbiAgICAgICAgICB0aGlzLnRyaWdnZXJTbG93TW8oYy5wb3NpdGlvbi5jbG9uZSgpLmFkZChuZXcgVEhSRUUuVmVjdG9yMygwLCAyLjIsIDApKSwgJ0JPU1MgRUxJTUlOQVRFRCEnLCBgKyR7Yy54cFJld2FyZH0gWFAgICske2MuY29pblJld2FyZH0gQ09JTlNgKTtcbiAgICAgICAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYm9zcy1iYXItd3JhcCcpPy5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICAgICAgfVxuICAgICAgICB0aGlzLnB1c2hLaWxsRmVlZChgJHt0aGlzLnNhdmUucGxheWVyTmFtZX0gJHtpc0hlYWRzaG90ID8gJ1tIU10nIDogJ2VsaW1pbmF0ZWQnfSAke2MubmFtZX1gLCBpc0hlYWRzaG90KTtcbiAgICAgIH1cbiAgICAgIHJldHVybiB0cnVlO1xuICAgIH1cbiAgICByZXR1cm4gZmFsc2U7XG4gIH1cblxuICBwcml2YXRlIGRhbWFnZVBsYXllcihhbW91bnQ6IG51bWJlcik6IHZvaWQge1xuICAgIGlmICh0aGlzLnNjcmVlbiAhPT0gJ3BsYXlpbmcnKSByZXR1cm47XG4gICAgbGV0IHJlbSA9IGFtb3VudDtcbiAgICBpZiAodGhpcy5wbGF5ZXJBcm1vciA+IDApIHtcbiAgICAgIGNvbnN0IGFic29yYiA9IE1hdGgubWluKHRoaXMucGxheWVyQXJtb3IsIE1hdGguY2VpbChyZW0gKiAwLjY1KSk7XG4gICAgICB0aGlzLnBsYXllckFybW9yIC09IGFic29yYjtcbiAgICAgIHJlbSAtPSBhYnNvcmI7XG4gICAgfVxuICAgIHRoaXMucGxheWVySHAgPSBNYXRoLm1heCgwLCB0aGlzLnBsYXllckhwIC0gcmVtKTtcbiAgICB0aGlzLmRtZ1ZpZ25ldHRlID0gTWF0aC5taW4oMC45LCB0aGlzLmRtZ1ZpZ25ldHRlICsgMC41KTtcbiAgICB0aGlzLmNhbVNoYWtlID0gTWF0aC5taW4oMC40LCB0aGlzLmNhbVNoYWtlICsgMC4xNCk7XG4gICAgaWYgKHRoaXMucGxheWVySHAgPD0gMCkge1xuICAgICAgaWYgKHRoaXMubW9kZSA9PT0gJ3RkbScgfHwgdGhpcy5tb2RlID09PSAnZmZhJykge1xuICAgICAgICAvLyBJbnN0YW50IHJlc3Bhd24gaW4gbXVsdGlwbGF5ZXIgYXJlbmEgbW9kZXNcbiAgICAgICAgdGhpcy5wbGF5ZXJIcCA9IHRoaXMucGxheWVyTWF4SHA7XG4gICAgICAgIHRoaXMucGxheWVyQXJtb3IgPSB0aGlzLnBsYXllck1heEFybW9yO1xuICAgICAgICB0aGlzLnBsYXllclBvcy5zZXQoKE1hdGgucmFuZG9tKCkgLSAwLjUpICogMTYsIDAsIHRoaXMuYXJlbmEuYXJlbmFIYWxmU2l6ZSAtIDEwKTtcbiAgICAgICAgdGhpcy5wdXNoS2lsbEZlZWQoYCR7dGhpcy5zYXZlLnBsYXllck5hbWV9IHJlc3Bhd25lZGAsIGZhbHNlKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIHRoaXMuZmluaXNoTWF0Y2goZmFsc2UpO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgdXBkYXRlQ29tYmF0YW50cyhkdDogbnVtYmVyKTogdm9pZCB7XG4gICAgZm9yIChsZXQgaSA9IHRoaXMuY29tYmF0YW50cy5sZW5ndGggLSAxOyBpID49IDA7IGktLSkge1xuICAgICAgY29uc3QgYyA9IHRoaXMuY29tYmF0YW50c1tpXTtcbiAgICAgIGlmICghYy5hbGl2ZSkge1xuICAgICAgICBjLmRlYXRoVGltZXIgLT0gZHQ7XG4gICAgICAgIGMucmlnLnVwZGF0ZUFuaW1hdGlvbihkdCwgJ2RlYXRoJywgMCwgMCk7XG4gICAgICAgIGlmIChjLmRlYXRoVGltZXIgPD0gMCkge1xuICAgICAgICAgIGlmICh0aGlzLm1vZGUgPT09ICd0ZG0nIHx8IHRoaXMubW9kZSA9PT0gJ2ZmYScpIHtcbiAgICAgICAgICAgIC8vIFJlc3Bhd24gYm90XG4gICAgICAgICAgICBjb25zdCBzcCA9IHRoaXMuYXJlbmEuc3Bhd25Qb2ludHNbTWF0aC5mbG9vcihNYXRoLnJhbmRvbSgpICogdGhpcy5hcmVuYS5zcGF3blBvaW50cy5sZW5ndGgpXTtcbiAgICAgICAgICAgIGMucG9zaXRpb24uY29weShzcCk7XG4gICAgICAgICAgICBjLmhwID0gYy5tYXhIcDtcbiAgICAgICAgICAgIGMuYWxpdmUgPSB0cnVlO1xuICAgICAgICAgICAgaWYgKGMubGFiZWxFbCkgYy5sYWJlbEVsLnN0eWxlLmRpc3BsYXkgPSAnYmxvY2snO1xuICAgICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICB0aGlzLnNjZW5lLnJlbW92ZShjLnJpZy5yb290KTtcbiAgICAgICAgICAgIGMubGFiZWxFbD8ucmVtb3ZlKCk7XG4gICAgICAgICAgICB0aGlzLmNvbWJhdGFudHMuc3BsaWNlKGksIDEpO1xuICAgICAgICAgIH1cbiAgICAgICAgfVxuICAgICAgICBjb250aW51ZTtcbiAgICAgIH1cblxuICAgICAgLy8gQWNxdWlyZSBuZWFyZXN0IGhvc3RpbGUgdGFyZ2V0XG4gICAgICBsZXQgdGFyZ2V0UG9zOiBUSFJFRS5WZWN0b3IzIHwgbnVsbCA9IG51bGw7XG4gICAgICBsZXQgdGFyZ2V0SXNQbGF5ZXIgPSBmYWxzZTtcbiAgICAgIGxldCB0YXJnZXRDb21iYXRhbnQ6IENvbWJhdGFudCB8IG51bGwgPSBudWxsO1xuICAgICAgbGV0IGJlc3REaXN0ID0gSW5maW5pdHk7XG5cbiAgICAgIGlmIChjLnRlYW0gIT09ICdhbGx5Jykge1xuICAgICAgICBjb25zdCBkUGxheWVyID0gYy5wb3NpdGlvbi5kaXN0YW5jZVRvKHRoaXMucGxheWVyUG9zKTtcbiAgICAgICAgYmVzdERpc3QgPSBkUGxheWVyO1xuICAgICAgICB0YXJnZXRQb3MgPSB0aGlzLnBsYXllclBvcztcbiAgICAgICAgdGFyZ2V0SXNQbGF5ZXIgPSB0cnVlO1xuICAgICAgfVxuXG4gICAgICBmb3IgKGNvbnN0IG90aGVyIG9mIHRoaXMuY29tYmF0YW50cykge1xuICAgICAgICBpZiAoIW90aGVyLmFsaXZlIHx8IG90aGVyID09PSBjKSBjb250aW51ZTtcbiAgICAgICAgY29uc3QgaG9zdGlsZSA9XG4gICAgICAgICAgYy50ZWFtID09PSAnZmZhJyA/IHRydWUgOiBjLnRlYW0gPT09ICdhbGx5JyA/IG90aGVyLnRlYW0gPT09ICdlbmVteScgOiBvdGhlci50ZWFtID09PSAnYWxseSc7XG4gICAgICAgIGlmICghaG9zdGlsZSkgY29udGludWU7XG4gICAgICAgIGNvbnN0IGQgPSBjLnBvc2l0aW9uLmRpc3RhbmNlVG8ob3RoZXIucG9zaXRpb24pO1xuICAgICAgICBpZiAoZCA8IGJlc3REaXN0KSB7XG4gICAgICAgICAgYmVzdERpc3QgPSBkO1xuICAgICAgICAgIHRhcmdldFBvcyA9IG90aGVyLnBvc2l0aW9uO1xuICAgICAgICAgIHRhcmdldElzUGxheWVyID0gZmFsc2U7XG4gICAgICAgICAgdGFyZ2V0Q29tYmF0YW50ID0gb3RoZXI7XG4gICAgICAgIH1cbiAgICAgIH1cblxuICAgICAgaWYgKCF0YXJnZXRQb3MpIHtcbiAgICAgICAgYy5yaWcudXBkYXRlQW5pbWF0aW9uKGR0LCAnaWRsZScsIDAsIDApO1xuICAgICAgICBjb250aW51ZTtcbiAgICAgIH1cblxuICAgICAgY29uc3QgdG9UYXJnZXQgPSBuZXcgVEhSRUUuVmVjdG9yMygpLnN1YlZlY3RvcnModGFyZ2V0UG9zLCBjLnBvc2l0aW9uKTtcbiAgICAgIGNvbnN0IGZsYXREaXN0ID0gTWF0aC5oeXBvdCh0b1RhcmdldC54LCB0b1RhcmdldC56KTtcbiAgICAgIGMueWF3ID0gTWF0aC5hdGFuMigtdG9UYXJnZXQueCwgLXRvVGFyZ2V0LnopO1xuXG4gICAgICBpZiAoYy5zbG93VGltZXIgPiAwKSBjLnNsb3dUaW1lciAtPSBkdDtcbiAgICAgIGMuYWlUaW1lciAtPSBkdDtcbiAgICAgIGlmIChjLmFpVGltZXIgPD0gMCkge1xuICAgICAgICBjLmFpVGltZXIgPSAxLjYgKyBNYXRoLnJhbmRvbSgpICogMS44O1xuICAgICAgICBjLnN0cmFmZURpciA9IE1hdGgucmFuZG9tKCkgPCAwLjUgPyAxIDogLTE7XG4gICAgICAgIGMuYWlTdGF0ZSA9IGZsYXREaXN0IDwgMTQgPyAnc3RyYWZlJyA6ICdjaGFzZSc7XG4gICAgICB9XG5cbiAgICAgIC8vIEJvc3MgcGhhc2UgJiBzcGVjaWFsIGF0dGFja1xuICAgICAgaWYgKGMuaXNCb3NzKSB7XG4gICAgICAgIGlmIChjLmhwIDwgYy5tYXhIcCAqIDAuNSAmJiBjLmJvc3NQaGFzZSA9PT0gMSkge1xuICAgICAgICAgIGMuYm9zc1BoYXNlID0gMjtcbiAgICAgICAgICBjLnNwZWVkICo9IDEuMjtcbiAgICAgICAgICBjLmZpcmVSYXRlICo9IDEuMztcbiAgICAgICAgICB0aGlzLnNvdW5kLnBsYXlCb3NzUm9hcigpO1xuICAgICAgICAgIHRoaXMuc2hvd0Jhbm5lcignQk9TUyBFTlJBR0VEIScsICdQSEFTRSAyIEFUVEFDSyBTUEVFRCBVUCcsICcjZmYzYjQ3JywgMS44KTtcbiAgICAgICAgfVxuICAgICAgICBjLmJvc3NTcGVjaWFsVGltZXIgLT0gZHQ7XG4gICAgICAgIGlmIChjLmJvc3NTcGVjaWFsVGltZXIgPD0gMCkge1xuICAgICAgICAgIGMuYm9zc1NwZWNpYWxUaW1lciA9IGMuYm9zc1BoYXNlID09PSAyID8gNC41IDogNi41O1xuICAgICAgICAgIC8vIFNob2Nrd2F2ZSBidXJzdCAvIHJhcGlkIHZvbGxleVxuICAgICAgICAgIHRoaXMudmZ4LnNwYXduRXhwbG9zaW9uKGMucG9zaXRpb24uY2xvbmUoKS5hZGQobmV3IFRIUkVFLlZlY3RvcjMoMCwgMS4wLCAwKSkpO1xuICAgICAgICAgIHRoaXMuc291bmQucGxheUJvc3NSb2FyKCk7XG4gICAgICAgICAgaWYgKGZsYXREaXN0IDwgOS41ICYmIHRhcmdldElzUGxheWVyKSB7XG4gICAgICAgICAgICB0aGlzLmRhbWFnZVBsYXllcihNYXRoLnJvdW5kKGMuZGFtYWdlICogMS4xKSk7XG4gICAgICAgICAgfVxuICAgICAgICB9XG4gICAgICB9XG5cbiAgICAgIC8vIE1vdmUgQUlcbiAgICAgIGNvbnN0IG1vdmVWZWMgPSBuZXcgVEhSRUUuVmVjdG9yMygpO1xuICAgICAgY29uc3QgZGVzaXJlZFJhbmdlID0gYy53ZWFwb25JZCA9PT0gJ3NuaXBlcicgPyAyNCA6IGMuYm9zc0FyY2hldHlwZSA9PT0gJ21lbGVlX2dpYW50JyA/IDQuNSA6IDEzO1xuICAgICAgY29uc3QgZm9yd2FyZCA9IG5ldyBUSFJFRS5WZWN0b3IzKC1NYXRoLnNpbihjLnlhdyksIDAsIC1NYXRoLmNvcyhjLnlhdykpO1xuICAgICAgY29uc3QgcmlnaHQgPSBuZXcgVEhSRUUuVmVjdG9yMyhNYXRoLmNvcyhjLnlhdyksIDAsIC1NYXRoLnNpbihjLnlhdykpO1xuXG4gICAgICBpZiAoZmxhdERpc3QgPiBkZXNpcmVkUmFuZ2UpIHtcbiAgICAgICAgbW92ZVZlYy5hZGQoZm9yd2FyZCk7XG4gICAgICB9IGVsc2UgaWYgKGZsYXREaXN0IDwgZGVzaXJlZFJhbmdlICogMC41NSAmJiBjLmJvc3NBcmNoZXR5cGUgIT09ICdtZWxlZV9naWFudCcpIHtcbiAgICAgICAgbW92ZVZlYy5hZGRTY2FsZWRWZWN0b3IoZm9yd2FyZCwgLTAuNyk7XG4gICAgICB9XG4gICAgICBtb3ZlVmVjLmFkZFNjYWxlZFZlY3RvcihyaWdodCwgYy5zdHJhZmVEaXIgKiAwLjY1KTtcblxuICAgICAgY29uc3QgbW92ZUxlbiA9IG1vdmVWZWMubGVuZ3RoKCk7XG4gICAgICBjb25zdCBzcGQgPSBjLnNwZWVkICogKGMuc2xvd1RpbWVyID4gMCA/IDAuNTUgOiAxLjApO1xuICAgICAgaWYgKG1vdmVMZW4gPiAwLjA1KSB7XG4gICAgICAgIG1vdmVWZWMubm9ybWFsaXplKCk7XG4gICAgICAgIGMucG9zaXRpb24uYWRkU2NhbGVkVmVjdG9yKG1vdmVWZWMsIHNwZCAqIGR0KTtcbiAgICAgIH1cblxuICAgICAgY29uc3QgY29sID0gdGhpcy5hcmVuYS5yZXNvbHZlQ3lsaW5kZXJNb3ZlKGMucG9zaXRpb24sIDAuNDUgKiBjLnJpZy5zY2FsZSwgMS44ICogYy5yaWcuc2NhbGUpO1xuICAgICAgYy5wb3NpdGlvbi55ID0gY29sLmdyb3VuZGVkWTtcblxuICAgICAgYy5yaWcucm9vdC5wb3NpdGlvbi5jb3B5KGMucG9zaXRpb24pO1xuICAgICAgYy5yaWcucm9vdC5yb3RhdGlvbi55ID0gYy55YXc7XG4gICAgICBjLnJpZy51cGRhdGVBbmltYXRpb24oZHQsIGdldEFuaW1TdGF0ZUZvckNvbWJhdGFudChjLCBtb3ZlTGVuID4gMC4wNSA/IDAuNzUgOiAwKSwgbW92ZUxlbiA+IDAuMDUgPyAwLjggOiAwLCAwKTtcblxuICAgICAgLy8gQUkgU2hvb3RpbmdcbiAgICAgIGMuZmlyZUNvb2xkb3duIC09IGR0O1xuICAgICAgaWYgKGMuZmlyZUNvb2xkb3duIDw9IDAgJiYgZmxhdERpc3QgPCA0Mikge1xuICAgICAgICBjLmZpcmVDb29sZG93biA9ICgxIC8gYy5maXJlUmF0ZSkgKiAoMC44NSArIE1hdGgucmFuZG9tKCkgKiAwLjQ1KTtcbiAgICAgICAgYy5hbW1vIC09IDE7XG4gICAgICAgIGlmIChjLmFtbW8gPD0gMCkge1xuICAgICAgICAgIGMuYW1tbyA9IGMubWF4QW1tbztcbiAgICAgICAgICBjLmZpcmVDb29sZG93biA9IDEuNjtcbiAgICAgICAgICBjLmFpU3RhdGUgPSAncmVsb2FkJztcbiAgICAgICAgICBjb250aW51ZTtcbiAgICAgICAgfVxuICAgICAgICBjb25zdCBtdXp6bGUgPSBjLnJpZy5nZXRNdXp6bGVXb3JsZFBvc2l0aW9uKCk7XG4gICAgICAgIGNvbnN0IGFpbVB0ID0gdGFyZ2V0UG9zLmNsb25lKCkuYWRkKG5ldyBUSFJFRS5WZWN0b3IzKChNYXRoLnJhbmRvbSgpIC0gMC41KSAqIDEuNCwgMS4xNSwgKE1hdGgucmFuZG9tKCkgLSAwLjUpICogMS40KSk7XG4gICAgICAgIGNvbnN0IGRpciA9IGFpbVB0LmNsb25lKCkuc3ViKG11enpsZSkubm9ybWFsaXplKCk7XG5cbiAgICAgICAgLy8gQ2hlY2sgbGluZSBvZiBzaWdodCBhZ2FpbnN0IGFyZW5hIHdhbGxzXG4gICAgICAgIHRoaXMucmF5Y2FzdGVyLnNldChtdXp6bGUsIGRpcik7XG4gICAgICAgIHRoaXMucmF5Y2FzdGVyLmZhciA9IGZsYXREaXN0O1xuICAgICAgICBjb25zdCB3YWxsQmxvY2sgPSB0aGlzLnJheWNhc3Rlci5pbnRlcnNlY3RPYmplY3RzKHRoaXMuYXJlbmEuc29saWRNZXNoZXMsIHRydWUpO1xuICAgICAgICBpZiAod2FsbEJsb2NrLmxlbmd0aCA9PT0gMCkge1xuICAgICAgICAgIGMucmlnLnRyaWdnZXJSZWNvaWwoMC4yKTtcbiAgICAgICAgICB0aGlzLnZmeC5zcGF3bk11enpsZUZsYXNoKG11enpsZSwgZGlyLCBjLndlYXBvbklkID09PSAncGxhc21hX3JpZmxlJyk7XG4gICAgICAgICAgdGhpcy52Znguc3Bhd25UcmFjZXIobXV6emxlLCBhaW1QdCwgYy5pc0Jvc3MgPyAweGZmM2I0NyA6IDB4ZmZiMzQ3LCBmYWxzZSk7XG4gICAgICAgICAgaWYgKGZsYXREaXN0IDwgMjgpIHRoaXMuc291bmQucGxheVNob3QoYy53ZWFwb25JZCwgMC4zMik7XG5cbiAgICAgICAgICAvLyBIaXQgYWNjdXJhY3kgcm9sbFxuICAgICAgICAgIGNvbnN0IGhpdENoYW5jZSA9IGMuaXNCb3NzID8gMC40NSA6IGMud2VhcG9uSWQgPT09ICdzbmlwZXInID8gMC40MiA6IDAuMzQ7XG4gICAgICAgICAgaWYgKE1hdGgucmFuZG9tKCkgPCBoaXRDaGFuY2UpIHtcbiAgICAgICAgICAgIGlmICh0YXJnZXRJc1BsYXllcikge1xuICAgICAgICAgICAgICB0aGlzLmRhbWFnZVBsYXllcihjLmRhbWFnZSk7XG4gICAgICAgICAgICB9IGVsc2UgaWYgKHRhcmdldENvbWJhdGFudCkge1xuICAgICAgICAgICAgICBjb25zdCBraWxsZWQgPSB0aGlzLmFwcGx5RGFtYWdlVG9Db21iYXRhbnQodGFyZ2V0Q29tYmF0YW50LCBjLmRhbWFnZSwgZmFsc2UsIGZhbHNlKTtcbiAgICAgICAgICAgICAgaWYgKGtpbGxlZCkgYy5zY29yZSArPSAxO1xuICAgICAgICAgICAgfVxuICAgICAgICAgIH1cbiAgICAgICAgfVxuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgY2hlY2tNYXRjaFJ1bGVzKGR0OiBudW1iZXIpOiB2b2lkIHtcbiAgICBjb25zdCBhbGl2ZUVuZW1pZXMgPSB0aGlzLmNvbWJhdGFudHMuZmlsdGVyKChjKSA9PiBjLmFsaXZlICYmIGMudGVhbSA9PT0gJ2VuZW15JykubGVuZ3RoO1xuXG4gICAgaWYgKHRoaXMubW9kZSA9PT0gJ2NhbXBhaWduJyB8fCB0aGlzLm1vZGUgPT09ICdib3NzJyB8fCB0aGlzLm1vZGUgPT09ICdjb29wX2Jvc3MnKSB7XG4gICAgICBpZiAoYWxpdmVFbmVtaWVzID09PSAwKSB7XG4gICAgICAgIHRoaXMuZmluaXNoTWF0Y2godHJ1ZSk7XG4gICAgICB9XG4gICAgfSBlbHNlIGlmICh0aGlzLm1vZGUgPT09ICdzdXJ2aXZhbCcpIHtcbiAgICAgIGlmIChhbGl2ZUVuZW1pZXMgPT09IDApIHtcbiAgICAgICAgdGhpcy53YXZlU3Bhd25UaW1lciArPSBkdDtcbiAgICAgICAgaWYgKHRoaXMud2F2ZVNwYXduVGltZXIgPiAyLjIpIHtcbiAgICAgICAgICB0aGlzLndhdmVTcGF3blRpbWVyID0gMDtcbiAgICAgICAgICB0aGlzLnN1cnZpdmFsV2F2ZSArPSAxO1xuICAgICAgICAgIHRoaXMuc3Bhd25TdXJ2aXZhbFdhdmUoKTtcbiAgICAgICAgfVxuICAgICAgfVxuICAgIH0gZWxzZSBpZiAodGhpcy5tb2RlID09PSAndGRtJykge1xuICAgICAgY29uc3QgYWxseUtpbGxzID0gdGhpcy5tYXRjaEtpbGxzICsgdGhpcy5jb21iYXRhbnRzLmZpbHRlcigoYykgPT4gYy50ZWFtID09PSAnYWxseScpLnJlZHVjZSgoYSwgYikgPT4gYSArIGIuc2NvcmUsIDApO1xuICAgICAgY29uc3QgZW5lbXlLaWxscyA9IHRoaXMuY29tYmF0YW50cy5maWx0ZXIoKGMpID0+IGMudGVhbSA9PT0gJ2VuZW15JykucmVkdWNlKChhLCBiKSA9PiBhICsgYi5zY29yZSwgMCk7XG4gICAgICBpZiAoYWxseUtpbGxzID49IDIwKSB0aGlzLmZpbmlzaE1hdGNoKHRydWUpO1xuICAgICAgZWxzZSBpZiAoZW5lbXlLaWxscyA+PSAyMCkgdGhpcy5maW5pc2hNYXRjaChmYWxzZSk7XG4gICAgfSBlbHNlIGlmICh0aGlzLm1vZGUgPT09ICdmZmEnKSB7XG4gICAgICBpZiAodGhpcy5tYXRjaEtpbGxzID49IDE1KSB0aGlzLmZpbmlzaE1hdGNoKHRydWUpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgZmluaXNoTWF0Y2god29uOiBib29sZWFuKTogdm9pZCB7XG4gICAgdGhpcy5zY3JlZW4gPSAnZ2FtZW92ZXInO1xuICAgIHRoaXMuaW5wdXQuc2V0QWN0aXZlKGZhbHNlKTtcbiAgICB0aGlzLnNvdW5kLnBsYXlWaWN0b3J5KHdvbik7XG5cbiAgICBjb25zdCBib251c0NvaW5zID0gd29uID8gOTAgKyB0aGlzLnNhdmUuY2FtcGFpZ25MZXZlbCAqIDEyIDogMjU7XG4gICAgY29uc3QgYm9udXNYcCA9IHdvbiA/IDExMCArIHRoaXMuc2F2ZS5jYW1wYWlnbkxldmVsICogMTUgOiAzNTtcbiAgICB0aGlzLm1hdGNoQ29pbnMgKz0gYm9udXNDb2lucztcbiAgICB0aGlzLm1hdGNoWHAgKz0gYm9udXNYcDtcblxuICAgIHRoaXMuc2F2ZS5jb2lucyArPSB0aGlzLm1hdGNoQ29pbnM7XG4gICAgdGhpcy5zYXZlLnBhcnRzICs9IHdvbiA/IDQgOiAxO1xuICAgIGFkZFBsYXllclhwKHRoaXMuc2F2ZSwgdGhpcy5tYXRjaFhwKTtcbiAgICBpZiAod29uICYmIHRoaXMubW9kZSA9PT0gJ2NhbXBhaWduJykge1xuICAgICAgdGhpcy5zYXZlLmNhbXBhaWduTGV2ZWwgKz0gMTtcbiAgICB9XG4gICAgdm9pZCBwZXJzaXN0UGxheWVyU2F2ZSh0aGlzLnNhdmUpO1xuXG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3Jlc3VsdHMtc2NyZWVuJyk/LmNsYXNzTGlzdC5yZW1vdmUoJ2hpZGRlbicpO1xuICAgIGNvbnN0IHJ0ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3Jlcy10aXRsZScpO1xuICAgIGNvbnN0IHJzID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3Jlcy1zdWInKTtcbiAgICBpZiAocnQpIHtcbiAgICAgIHJ0LnRleHRDb250ZW50ID0gd29uID8gJ1ZJQ1RPUlknIDogJ0RFRkVBVEVEJztcbiAgICAgIHJ0LnN0eWxlLmNvbG9yID0gd29uID8gJyMzOGUyN2QnIDogJyNmZjNiNDcnO1xuICAgIH1cbiAgICBpZiAocnMpIHJzLnRleHRDb250ZW50ID0gd29uID8gJ01JU1NJT04gQUNDT01QTElTSEVEIFx1MjAxNCBSRVdBUkRTIENSRURJVEVEJyA6ICdSRUdST1VQICYgVVBHUkFERSBZT1VSIExPQURPVVQnO1xuICAgIGNvbnN0IHNldCA9IChpZDogc3RyaW5nLCB2OiBzdHJpbmcpID0+IHtcbiAgICAgIGNvbnN0IGUgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZChpZCk7XG4gICAgICBpZiAoZSkgZS50ZXh0Q29udGVudCA9IHY7XG4gICAgfTtcbiAgICBzZXQoJ3Jlcy1raWxscycsIFN0cmluZyh0aGlzLm1hdGNoS2lsbHMpKTtcbiAgICBzZXQoJ3Jlcy1ocycsIFN0cmluZyh0aGlzLm1hdGNoSGVhZHNob3RzKSk7XG4gICAgc2V0KCdyZXMteHAnLCBgKyR7dGhpcy5tYXRjaFhwfWApO1xuICAgIHNldCgncmVzLWNvaW5zJywgYCske3RoaXMubWF0Y2hDb2luc31gKTtcbiAgICB0aGlzLnN5bmNEZWJ1Z1N0YXRlKCk7XG4gIH1cblxuICBwcml2YXRlIHVwZGF0ZUNhbWVyYShyYXdEdDogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3Qgc3RhdHMgPSBnZXRFZmZlY3RpdmVXZWFwb25TdGF0cyh0aGlzLmN1cnJlbnRXZWFwb24sIHRoaXMuc2F2ZS53ZWFwb25VcGdyYWRlc1t0aGlzLmN1cnJlbnRXZWFwb25dKTtcbiAgICBjb25zdCB0YXJnZXRGb3YgPSB0aGlzLmlucHV0LmFpbWluZyA/IHN0YXRzLnpvb21Gb3YgOiA2MjtcbiAgICB0aGlzLmNhbWVyYS5mb3YgPSBUSFJFRS5NYXRoVXRpbHMubGVycCh0aGlzLmNhbWVyYS5mb3YsIHRhcmdldEZvdiwgTWF0aC5taW4oMSwgcmF3RHQgKiAxMikpO1xuICAgIHRoaXMuY2FtZXJhLnVwZGF0ZVByb2plY3Rpb25NYXRyaXgoKTtcblxuICAgIGlmICh0aGlzLnNsb3dNb1RpbWVyID4gMC4xNSkge1xuICAgICAgLy8gRHJhbWF0aWMgY2luZW1hdGljIHRyYWNraW5nIGNhbWVyYSBkdXJpbmcgaGVhZHNob3QgLyBib3NzIHNsb3ctbW9cbiAgICAgIGNvbnN0IG9mZnNldCA9IG5ldyBUSFJFRS5WZWN0b3IzKDIuOCwgMS40LCAzLjIpLmFwcGx5QXhpc0FuZ2xlKG5ldyBUSFJFRS5WZWN0b3IzKDAsIDEsIDApLCB0aGlzLnBsYXllcllhdyk7XG4gICAgICBjb25zdCBkZXNpcmVkID0gdGhpcy5zbG93TW9Gb2N1cy5jbG9uZSgpLmFkZChvZmZzZXQpO1xuICAgICAgdGhpcy5jYW1lcmEucG9zaXRpb24ubGVycChkZXNpcmVkLCBNYXRoLm1pbigxLCByYXdEdCAqIDcpKTtcbiAgICAgIHRoaXMuY2FtZXJhLmxvb2tBdCh0aGlzLnNsb3dNb0ZvY3VzKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICBjb25zdCBleWVZID0gdGhpcy5pbnB1dC5jcm91Y2hpbmcgPyAxLjEyIDogMS41NjtcbiAgICBjb25zdCBmb3J3YXJkID0gbmV3IFRIUkVFLlZlY3RvcjMoXG4gICAgICAtTWF0aC5zaW4odGhpcy5wbGF5ZXJZYXcpICogTWF0aC5jb3ModGhpcy5wbGF5ZXJQaXRjaCksXG4gICAgICBNYXRoLnNpbih0aGlzLnBsYXllclBpdGNoKSxcbiAgICAgIC1NYXRoLmNvcyh0aGlzLnBsYXllcllhdykgKiBNYXRoLmNvcyh0aGlzLnBsYXllclBpdGNoKVxuICAgICk7XG5cbiAgICBjb25zdCBzaGFrZVggPSAoTWF0aC5yYW5kb20oKSAtIDAuNSkgKiB0aGlzLmNhbVNoYWtlICogMC4yNTtcbiAgICBjb25zdCBzaGFrZVkgPSAoTWF0aC5yYW5kb20oKSAtIDAuNSkgKiB0aGlzLmNhbVNoYWtlICogMC4yNTtcblxuICAgIGlmICh0aGlzLmZpcnN0UGVyc29uKSB7XG4gICAgICB0aGlzLmNhbWVyYS5wb3NpdGlvbi5zZXQodGhpcy5wbGF5ZXJQb3MueCArIHNoYWtlWCwgdGhpcy5wbGF5ZXJQb3MueSArIGV5ZVkgKyBzaGFrZVksIHRoaXMucGxheWVyUG9zLnopO1xuICAgICAgdGhpcy5jYW1lcmEubG9va0F0KHRoaXMuY2FtZXJhLnBvc2l0aW9uLmNsb25lKCkuYWRkKGZvcndhcmQpKTtcbiAgICB9IGVsc2Uge1xuICAgICAgLy8gT3Zlci10aGUtc2hvdWxkZXIgdGFjdGljYWwgdGhpcmQtcGVyc29uIGNhbWVyYVxuICAgICAgY29uc3QgcmlnaHQgPSBuZXcgVEhSRUUuVmVjdG9yMyhNYXRoLmNvcyh0aGlzLnBsYXllcllhdyksIDAsIC1NYXRoLnNpbih0aGlzLnBsYXllcllhdykpO1xuICAgICAgY29uc3QgZGlzdCA9IHRoaXMuaW5wdXQuYWltaW5nID8gMi4xIDogNC4yO1xuICAgICAgY29uc3Qgc2hvdWxkZXJPZmZzZXQgPSB0aGlzLmlucHV0LmFpbWluZyA/IDAuNjUgOiAwLjc4O1xuICAgICAgY29uc3QgcGl2b3QgPSBuZXcgVEhSRUUuVmVjdG9yMyh0aGlzLnBsYXllclBvcy54LCB0aGlzLnBsYXllclBvcy55ICsgZXllWSArIDAuMTUsIHRoaXMucGxheWVyUG9zLnopO1xuICAgICAgY29uc3QgZGVzaXJlZCA9IHBpdm90XG4gICAgICAgIC5jbG9uZSgpXG4gICAgICAgIC5hZGRTY2FsZWRWZWN0b3IoZm9yd2FyZCwgLWRpc3QpXG4gICAgICAgIC5hZGRTY2FsZWRWZWN0b3IocmlnaHQsIHNob3VsZGVyT2Zmc2V0KTtcbiAgICAgIGRlc2lyZWQueSA9IE1hdGgubWF4KDAuNDUsIGRlc2lyZWQueSk7XG4gICAgICBkZXNpcmVkLnggKz0gc2hha2VYO1xuICAgICAgZGVzaXJlZC55ICs9IHNoYWtlWTtcblxuICAgICAgdGhpcy5jYW1lcmEucG9zaXRpb24ubGVycChkZXNpcmVkLCBNYXRoLm1pbigxLCByYXdEdCAqIDE4KSk7XG4gICAgICBjb25zdCBsb29rVGFyZ2V0ID0gcGl2b3QuY2xvbmUoKS5hZGRTY2FsZWRWZWN0b3IoZm9yd2FyZCwgMjYpO1xuICAgICAgdGhpcy5jYW1lcmEubG9va0F0KGxvb2tUYXJnZXQpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgdXBkYXRlV29ybGRMYWJlbHMoKTogdm9pZCB7XG4gICAgY29uc3QgdyA9IHdpbmRvdy5pbm5lcldpZHRoO1xuICAgIGNvbnN0IGggPSB3aW5kb3cuaW5uZXJIZWlnaHQ7XG4gICAgY29uc3QgcHJvaiA9IG5ldyBUSFJFRS5WZWN0b3IzKCk7XG4gICAgZm9yIChjb25zdCBjIG9mIHRoaXMuY29tYmF0YW50cykge1xuICAgICAgaWYgKCFjLmxhYmVsRWwgfHwgIWMuYWxpdmUpIGNvbnRpbnVlO1xuICAgICAgcHJvai5jb3B5KGMucG9zaXRpb24pO1xuICAgICAgcHJvai55ICs9IDIuMjUgKiBjLnJpZy5zY2FsZTtcbiAgICAgIHByb2oucHJvamVjdCh0aGlzLmNhbWVyYSk7XG4gICAgICBpZiAocHJvai56ID4gMSkge1xuICAgICAgICBjLmxhYmVsRWwuc3R5bGUuZGlzcGxheSA9ICdub25lJztcbiAgICAgICAgY29udGludWU7XG4gICAgICB9XG4gICAgICBjLmxhYmVsRWwuc3R5bGUuZGlzcGxheSA9ICdibG9jayc7XG4gICAgICBjLmxhYmVsRWwuc3R5bGUubGVmdCA9IGAkeyhwcm9qLnggKiAwLjUgKyAwLjUpICogd31weGA7XG4gICAgICBjLmxhYmVsRWwuc3R5bGUudG9wID0gYCR7KC1wcm9qLnkgKiAwLjUgKyAwLjUpICogaH1weGA7XG4gICAgICBjb25zdCBmZyA9IGMubGFiZWxFbC5xdWVyeVNlbGVjdG9yPEhUTUxEaXZFbGVtZW50PignLnctaHAtZmcnKTtcbiAgICAgIGlmIChmZykgZmcuc3R5bGUud2lkdGggPSBgJHtNYXRoLm1heCgwLCAoYy5ocCAvIGMubWF4SHApICogMTAwKX0lYDtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHRyaWdnZXJTbG93TW8oZm9jdXM6IFRIUkVFLlZlY3RvcjMsIHRpdGxlOiBzdHJpbmcsIHN1Yjogc3RyaW5nKTogdm9pZCB7XG4gICAgdGhpcy5zbG93TW9UaW1lciA9IDAuODU7XG4gICAgdGhpcy5zbG93TW9Gb2N1cy5jb3B5KGZvY3VzKTtcbiAgICB0aGlzLnNob3dCYW5uZXIodGl0bGUsIHN1YiwgJyNmZjQ3NTcnLCAxLjI1KTtcbiAgfVxuXG4gIHByaXZhdGUgc2hvd0Jhbm5lcih0aXRsZTogc3RyaW5nLCBzdWI6IHN0cmluZywgY29sb3I6IHN0cmluZywgZHVyOiBudW1iZXIpOiB2b2lkIHtcbiAgICBjb25zdCBiID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2NpbmUtYmFubmVyJyk7XG4gICAgY29uc3QgdCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdjaW5lLXRpdGxlJyk7XG4gICAgY29uc3QgcyA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdjaW5lLXN1YicpO1xuICAgIGlmICh0KSB7XG4gICAgICB0LnRleHRDb250ZW50ID0gdGl0bGU7XG4gICAgICB0LnN0eWxlLmNvbG9yID0gY29sb3I7XG4gICAgfVxuICAgIGlmIChzKSBzLnRleHRDb250ZW50ID0gc3ViO1xuICAgIGI/LmNsYXNzTGlzdC5hZGQoJ3Nob3cnKTtcbiAgICB0aGlzLmNpbmVCYW5uZXJUaW1lciA9IGR1cjtcbiAgfVxuXG4gIHByaXZhdGUgc2hvd0hpdG1hcmtlcihjcml0OiBib29sZWFuKTogdm9pZCB7XG4gICAgY29uc3QgaG0gPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnaGl0bWFya2VyJyk7XG4gICAgaWYgKCFobSkgcmV0dXJuO1xuICAgIGhtLmNsYXNzTGlzdC5hZGQoJ3Nob3cnKTtcbiAgICBobS5jbGFzc0xpc3QudG9nZ2xlKCdjcml0JywgY3JpdCk7XG4gICAgdGhpcy5oaXRtYXJrZXJUaW1lciA9IDAuMTQ7XG4gIH1cblxuICBwcml2YXRlIHB1c2hLaWxsRmVlZChtc2c6IHN0cmluZywgaXNIZWFkc2hvdDogYm9vbGVhbik6IHZvaWQge1xuICAgIGNvbnN0IGtmID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2tpbGwtZmVlZCcpO1xuICAgIGlmICgha2YpIHJldHVybjtcbiAgICBjb25zdCBpdGVtID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgaXRlbS5jbGFzc05hbWUgPSBga2YtaXRlbSAke2lzSGVhZHNob3QgPyAnaHMnIDogJyd9YDtcbiAgICBpdGVtLnRleHRDb250ZW50ID0gbXNnO1xuICAgIGtmLnByZXBlbmQoaXRlbSk7XG4gICAgd2hpbGUgKGtmLmNoaWxkcmVuLmxlbmd0aCA+IDQpIGtmLmxhc3RFbGVtZW50Q2hpbGQ/LnJlbW92ZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBzeW5jSHVkKCk6IHZvaWQge1xuICAgIGNvbnN0IHNldCA9IChpZDogc3RyaW5nLCB2YWw6IHN0cmluZykgPT4ge1xuICAgICAgY29uc3QgZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKGlkKTtcbiAgICAgIGlmIChlKSBlLnRleHRDb250ZW50ID0gdmFsO1xuICAgIH07XG4gICAgY29uc3QgaHBGaWxsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2hwLWZpbGwnKTtcbiAgICBjb25zdCBhcm1GaWxsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2FybW9yLWZpbGwnKTtcbiAgICBpZiAoaHBGaWxsKSBocEZpbGwuc3R5bGUud2lkdGggPSBgJHsodGhpcy5wbGF5ZXJIcCAvIHRoaXMucGxheWVyTWF4SHApICogMTAwfSVgO1xuICAgIGlmIChhcm1GaWxsKSBhcm1GaWxsLnN0eWxlLndpZHRoID0gYCR7KHRoaXMucGxheWVyQXJtb3IgLyB0aGlzLnBsYXllck1heEFybW9yKSAqIDEwMH0lYDtcbiAgICBzZXQoJ2hwLW51bScsIFN0cmluZyhNYXRoLmNlaWwodGhpcy5wbGF5ZXJIcCkpKTtcbiAgICBzZXQoJ2FybW9yLW51bScsIFN0cmluZyhNYXRoLmNlaWwodGhpcy5wbGF5ZXJBcm1vcikpKTtcblxuICAgIGNvbnN0IHN0YXRzID0gZ2V0RWZmZWN0aXZlV2VhcG9uU3RhdHModGhpcy5jdXJyZW50V2VhcG9uLCB0aGlzLnNhdmUud2VhcG9uVXBncmFkZXNbdGhpcy5jdXJyZW50V2VhcG9uXSk7XG4gICAgc2V0KCdodWQtd2VhcG9uLW5hbWUnLCBzdGF0cy5uYW1lKTtcbiAgICBjb25zdCBhbW1vRWwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnaHVkLWFtbW8nKTtcbiAgICBpZiAoYW1tb0VsKSB7XG4gICAgICBhbW1vRWwuaW5uZXJIVE1MID0gdGhpcy5yZWxvYWRUaW1lciA+IDAgPyBgUkVMT0FESU5HLi4uYCA6IGAke3RoaXMuYW1tb0luTWFnfSA8c3Bhbj4vICR7dGhpcy5hbW1vUmVzZXJ2ZX08L3NwYW4+YDtcbiAgICB9XG5cbiAgICBjb25zdCBhbGl2ZUVuZW1pZXMgPSB0aGlzLmNvbWJhdGFudHMuZmlsdGVyKChjKSA9PiBjLmFsaXZlICYmIGMudGVhbSA9PT0gJ2VuZW15JykubGVuZ3RoO1xuICAgIHNldCgnaHVkLW1vZGUtbGJsJywgdGhpcy5tb2RlID09PSAnY2FtcGFpZ24nID8gYENBTVBBSUdOIExWLiR7dGhpcy5zYXZlLmNhbXBhaWduTGV2ZWx9YCA6IHRoaXMubW9kZS50b1VwcGVyQ2FzZSgpKTtcbiAgICBzZXQoXG4gICAgICAnaHVkLW9iai1sYmwnLFxuICAgICAgdGhpcy5tb2RlID09PSAnc3Vydml2YWwnXG4gICAgICAgID8gYFdhdmUgJHt0aGlzLnN1cnZpdmFsV2F2ZX0gXHUyMDIyIEhvc3RpbGVzOiAke2FsaXZlRW5lbWllc31gXG4gICAgICAgIDogYEhvc3RpbGVzOiAke2FsaXZlRW5lbWllc30gXHUyMDIyIEtpbGxzOiAke3RoaXMubWF0Y2hLaWxsc31gXG4gICAgKTtcblxuICAgIGlmICh0aGlzLmJvc3NFbnRpdHkgJiYgdGhpcy5ib3NzRW50aXR5LmFsaXZlKSB7XG4gICAgICBjb25zdCBiZiA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdib3NzLWhwLWZpbGwnKTtcbiAgICAgIGlmIChiZikgYmYuc3R5bGUud2lkdGggPSBgJHtNYXRoLm1heCgwLCAodGhpcy5ib3NzRW50aXR5LmhwIC8gdGhpcy5ib3NzRW50aXR5Lm1heEhwKSAqIDEwMCl9JWA7XG4gICAgfVxuXG4gICAgaWYgKHRoaXMubW9kZSA9PT0gJ3RkbScgfHwgdGhpcy5tb2RlID09PSAnZmZhJykge1xuICAgICAgY29uc3Qgc2IgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnc2NvcmVib2FyZC1taW5pJyk7XG4gICAgICBpZiAoc2IpIHtcbiAgICAgICAgY29uc3Qgcm93cyA9IFtcbiAgICAgICAgICB7IG5hbWU6IHRoaXMuc2F2ZS5wbGF5ZXJOYW1lLCBzY29yZTogdGhpcy5tYXRjaEtpbGxzLCBtZTogdHJ1ZSB9LFxuICAgICAgICAgIC4uLnRoaXMuY29tYmF0YW50cy5tYXAoKGMpID0+ICh7IG5hbWU6IGMubmFtZSwgc2NvcmU6IGMuc2NvcmUsIG1lOiBmYWxzZSB9KSksXG4gICAgICAgIF1cbiAgICAgICAgICAuc29ydCgoYSwgYikgPT4gYi5zY29yZSAtIGEuc2NvcmUpXG4gICAgICAgICAgLnNsaWNlKDAsIDUpO1xuICAgICAgICBzYi5pbm5lckhUTUwgPSByb3dzXG4gICAgICAgICAgLm1hcCgociwgaSkgPT4gYDxkaXYgY2xhc3M9XCJzYi1yb3cgJHtyLm1lID8gJ21lJyA6ICcnfVwiPjxzcGFuPiMke2kgKyAxfSAke3IubmFtZX08L3NwYW4+PHNwYW4+JHtyLnNjb3JlfTwvc3Bhbj48L2Rpdj5gKVxuICAgICAgICAgIC5qb2luKCcnKTtcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHN5bmNEZWJ1Z1N0YXRlKCk6IHZvaWQge1xuICAgIGlmICghd2luZG93LmdhbWUpIHJldHVybjtcbiAgICB3aW5kb3cuZ2FtZS5zdGF0ZSA9IHtcbiAgICAgIHNjcmVlbjogdGhpcy5zY3JlZW4sXG4gICAgICBtb2RlOiB0aGlzLm1vZGUsXG4gICAgICBzY29yZTogdGhpcy5tYXRjaFNjb3JlLFxuICAgICAgbGl2ZXM6IHRoaXMucGxheWVySHAgPiAwID8gMSA6IDAsXG4gICAgICBocDogTWF0aC5yb3VuZCh0aGlzLnBsYXllckhwKSxcbiAgICAgIGFybW9yOiBNYXRoLnJvdW5kKHRoaXMucGxheWVyQXJtb3IpLFxuICAgICAga2lsbHM6IHRoaXMubWF0Y2hLaWxscyxcbiAgICAgIGhlYWRzaG90czogdGhpcy5tYXRjaEhlYWRzaG90cyxcbiAgICAgIGVuZW1pZXNSZW1haW5pbmc6IHRoaXMuY29tYmF0YW50cy5maWx0ZXIoKGMpID0+IGMuYWxpdmUgJiYgYy50ZWFtICE9PSAnYWxseScpLmxlbmd0aCxcbiAgICAgIGJvc3NBY3RpdmU6ICEhKHRoaXMuYm9zc0VudGl0eSAmJiB0aGlzLmJvc3NFbnRpdHkuYWxpdmUpLFxuICAgICAgYm9zc0hwOiB0aGlzLmJvc3NFbnRpdHkgPyBNYXRoLnJvdW5kKHRoaXMuYm9zc0VudGl0eS5ocCkgOiAwLFxuICAgICAgY2FtcGFpZ25MZXZlbDogdGhpcy5zYXZlLmNhbXBhaWduTGV2ZWwsXG4gICAgICB3ZWFwb246IHRoaXMuY3VycmVudFdlYXBvbixcbiAgICAgIGFtbW86IHRoaXMuYW1tb0luTWFnLFxuICAgICAgcGxheWVyOiB7XG4gICAgICAgIHg6IE1hdGgucm91bmQodGhpcy5wbGF5ZXJQb3MueCAqIDEwMCkgLyAxMDAsXG4gICAgICAgIHk6IE1hdGgucm91bmQodGhpcy5wbGF5ZXJQb3MueSAqIDEwMCkgLyAxMDAsXG4gICAgICAgIHo6IE1hdGgucm91bmQodGhpcy5wbGF5ZXJQb3MueiAqIDEwMCkgLyAxMDAsXG4gICAgICB9LFxuICAgIH07XG4gIH1cbn1cblxuY29uc3QgZ2FtZSA9IG5ldyBTdGlja21hblN0cmlrZUdhbWUoKTtcbnZvaWQgZ2FtZS5ib290KCk7XG4iLCAiLyoqXG4gKiBAZmlsZW92ZXJ2aWV3IFBsYXRmb3JtIHN0b3JhZ2UsIGF1dG8tc2F2ZSwgYW5kIHRvdWNoLWdhbWVwYWQgaGVscGVycyBmb3JcbiAqIFBpbGxvd2ZvcnQgV2ViIGdhbWVzLlxuICpcbiAqIFdyYXBzIGB3aW5kb3cucGlsbG93Zm9ydD8uc3RvcmFnZWAgKHdpdGggYSBzYWZlIGBsb2NhbFN0b3JhZ2VgIGZhbGxiYWNrIGZvclxuICogbG9jYWwgcGxheXRlc3RzIGFuZCBzdGFuZGFsb25lIHByZXZpZXdzKSBhbmQgYHdpbmRvdy5waWxsb3dmb3J0Py5nYW1lcGFkYFxuICogc28gZ2FtZXMgZG8gbm90IG5lZWQgdG8gcmUtaW1wbGVtZW50IHBlcnNpc3RlbmNlIHBsdW1iaW5nIG9yIHJlYWQgU0RLIGAuZC50c2BcbiAqIGZpbGVzIG9uIGV2ZXJ5IGJ1aWxkLlxuICovXG5cbi8qKiBBIHRvdWNoLWdhbWVwYWQgYnV0dG9uIHNwZWMgbWF0Y2hpbmcgYHBpbGxvd2ZvcnQvZ2FtZXBhZC5kLnRzYC4gKi9cbmV4cG9ydCB0eXBlIEdhbWVwYWRCdXR0b24gPSB0cnVlIHwgc3RyaW5nIHwge2xhYmVsOiBzdHJpbmc7IGtleTogc3RyaW5nfTtcblxuLyoqIFRvdWNoLWdhbWVwYWQgY29udHJvbCBsYXlvdXQgbWF0Y2hpbmcgYHBpbGxvd2ZvcnQvZ2FtZXBhZC5kLnRzYC4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgR2FtZXBhZENvbnRyb2xzIHtcbiAgZHBhZD86IHRydWUgfCAnYXJyb3dzJyB8ICd3YXNkJztcbiAgYT86IEdhbWVwYWRCdXR0b247XG4gIGI/OiBHYW1lcGFkQnV0dG9uO1xuICB4PzogR2FtZXBhZEJ1dHRvbjtcbiAgeT86IEdhbWVwYWRCdXR0b247XG4gIGxvb2s/OiAoZHg6IG51bWJlciwgZHk6IG51bWJlcikgPT4gdm9pZDtcbiAgem9vbT86IHRydWU7XG59XG5cbi8qKiBPcHRpb25zIGZvciByZWdpc3RlckF1dG9TYXZlKCksIG1hdGNoaW5nIGBwaWxsb3dmb3J0L3N0b3JhZ2UuZC50c2AuICovXG5leHBvcnQgaW50ZXJmYWNlIEF1dG9TYXZlT3B0aW9ucyB7XG4gIC8qKiBQZXJpb2RpYyBzYXZlIGludGVydmFsIGluIG1zIChkZWZhdWx0IDEwMDAwLCBtaW4gMTAwMDsgMCBkaXNhYmxlcykuICovXG4gIGludGVydmFsTXM/OiBudW1iZXI7XG4gIC8qKiBXaGVuIHNldCwgcGVyc2lzdHMgdGhlIGNhbGxiYWNrJ3MgcmV0dXJuIHZhbHVlIHVuZGVyIHRoaXMgc2luZ2xlIGtleS4gKi9cbiAga2V5Pzogc3RyaW5nO1xufVxuXG4vKiogQ2FsbGJhY2sgcGFzc2VkIHRvIHJlZ2lzdGVyQXV0b1NhdmUoKS4gKi9cbmV4cG9ydCB0eXBlIEF1dG9TYXZlQ2FsbGJhY2sgPSAoXG4gIHJlYXNvbjogc3RyaW5nLFxuKSA9PlxuICB8IFJlY29yZDxzdHJpbmcsIHVua25vd24+XG4gIHwgdW5rbm93blxuICB8IHZvaWRcbiAgfCBQcm9taXNlPFJlY29yZDxzdHJpbmcsIHVua25vd24+IHwgdW5rbm93biB8IHZvaWQ+O1xuXG5pbnRlcmZhY2UgUGlsbG93Zm9ydFN0b3JhZ2Uge1xuICBnZXQ8VCA9IHVua25vd24+KGtleTogc3RyaW5nLCBkZWZhdWx0VmFsdWU/OiBUKTogUHJvbWlzZTxUIHwgbnVsbD47XG4gIHNldDxUPihrZXk6IHN0cmluZywgdmFsdWU6IFQpOiBQcm9taXNlPFQ+O1xuICBkZWxldGUoa2V5OiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+O1xuICBvbkF1dG9TYXZlKGNhbGxiYWNrOiBBdXRvU2F2ZUNhbGxiYWNrLCBvcHRpb25zPzogQXV0b1NhdmVPcHRpb25zKTogKCkgPT4gdm9pZDtcbn1cblxuaW50ZXJmYWNlIFBpbGxvd2ZvcnRHbG9iYWwge1xuICBzdG9yYWdlPzogUGlsbG93Zm9ydFN0b3JhZ2U7XG4gIGdhbWVwYWQ/OiB7XG4gICAgc2V0Q29udHJvbHMoY29udHJvbHM6IEdhbWVwYWRDb250cm9scyB8IG51bGwpOiB2b2lkO1xuICB9O1xufVxuXG4vKipcbiAqIE1heCB0aW1lIChtcykgdG8gd2FpdCBmb3IgdGhlIHBhcmVudC1mcmFtZSBzdG9yYWdlIGJyaWRnZSBiZWZvcmUgZmFsbGluZyBiYWNrXG4gKiB0byBgbG9jYWxTdG9yYWdlYC4gUHJldmVudHMgMTVzIGZyZWV6ZXMgd2hlbiBhIGdhbWUgaXMgZW1iZWRkZWQgaW4gYW4gaWZyYW1lXG4gKiB3aXRob3V0IFBpbGxvd2ZvcnQncyBzdG9yYWdlIGhvc3QgKGUuZy4gWmlwbGluZSBTeFMgb3IgQ3Jvd2RQaXgpLlxuICovXG5jb25zdCBIT1NUX1NUT1JBR0VfVElNRU9VVF9NUyA9IDIwMDA7XG5cbi8qKiBTdG9yYWdlIGluc3RhbmNlcyB0aGF0IHRpbWVkIG91dCB3aXRoIG5vIGhvc3QgcmVzcG9uZGVyIChjaXJjdWl0IGJyZWFrZXIpLiAqL1xuY29uc3QgdGltZWRPdXRTdG9yYWdlcyA9IG5ldyBXZWFrU2V0PFBpbGxvd2ZvcnRTdG9yYWdlPigpO1xuXG5mdW5jdGlvbiBnZXRQaWxsb3dmb3J0KCk6IFBpbGxvd2ZvcnRHbG9iYWwgfCB1bmRlZmluZWQge1xuICByZXR1cm4gKGdsb2JhbFRoaXMgYXMge3BpbGxvd2ZvcnQ/OiBQaWxsb3dmb3J0R2xvYmFsfSkucGlsbG93Zm9ydDtcbn1cblxuZnVuY3Rpb24gY2FsbEhvc3RTdG9yYWdlPFQ+KFxuICBzdG9yYWdlOiBQaWxsb3dmb3J0U3RvcmFnZSxcbiAgZm46ICgpID0+IFByb21pc2U8VD4sXG4pOiBQcm9taXNlPFQ+IHtcbiAgaWYgKHRpbWVkT3V0U3RvcmFnZXMuaGFzKHN0b3JhZ2UpKSB7XG4gICAgcmV0dXJuIFByb21pc2UucmVqZWN0KG5ldyBFcnJvcignSG9zdCBzdG9yYWdlIHRpbWVkIG91dCcpKTtcbiAgfVxuICByZXR1cm4gbmV3IFByb21pc2U8VD4oKHJlc29sdmUsIHJlamVjdCkgPT4ge1xuICAgIGxldCBzZXR0bGVkID0gZmFsc2U7XG4gICAgY29uc3QgdGltZXIgPSBzZXRUaW1lb3V0KCgpID0+IHtcbiAgICAgIGlmIChzZXR0bGVkKSByZXR1cm47XG4gICAgICBzZXR0bGVkID0gdHJ1ZTtcbiAgICAgIHRpbWVkT3V0U3RvcmFnZXMuYWRkKHN0b3JhZ2UpO1xuICAgICAgY29uc29sZS53YXJuKFxuICAgICAgICAnW3dlYi1raXRdIGhvc3Qgc3RvcmFnZSB0aW1lZCBvdXQ7IGZhbGxpbmcgYmFjayB0byBsb2NhbFN0b3JhZ2UgZm9yIHRoaXMgc2Vzc2lvbi4nLFxuICAgICAgKTtcbiAgICAgIHJlamVjdChuZXcgRXJyb3IoJ0hvc3Qgc3RvcmFnZSB0aW1lZCBvdXQnKSk7XG4gICAgfSwgSE9TVF9TVE9SQUdFX1RJTUVPVVRfTVMpO1xuXG4gICAgUHJvbWlzZS5yZXNvbHZlKClcbiAgICAgIC50aGVuKGZuKVxuICAgICAgLnRoZW4oXG4gICAgICAgICh2YWx1ZSkgPT4ge1xuICAgICAgICAgIGNsZWFyVGltZW91dCh0aW1lcik7XG4gICAgICAgICAgaWYgKCFzZXR0bGVkKSB7XG4gICAgICAgICAgICBzZXR0bGVkID0gdHJ1ZTtcbiAgICAgICAgICAgIHJlc29sdmUodmFsdWUpO1xuICAgICAgICAgIH1cbiAgICAgICAgfSxcbiAgICAgICAgKGVycikgPT4ge1xuICAgICAgICAgIGNsZWFyVGltZW91dCh0aW1lcik7XG4gICAgICAgICAgaWYgKCFzZXR0bGVkKSB7XG4gICAgICAgICAgICBzZXR0bGVkID0gdHJ1ZTtcbiAgICAgICAgICAgIHJlamVjdChlcnIpO1xuICAgICAgICAgIH1cbiAgICAgICAgfSxcbiAgICAgICk7XG4gIH0pO1xufVxuXG5mdW5jdGlvbiByZWFkTG9jYWxTdG9yYWdlPFQ+KGtleTogc3RyaW5nLCBkZWZhdWx0VmFsdWU6IFQpOiBUIHtcbiAgdHJ5IHtcbiAgICBjb25zdCByYXcgPSBnbG9iYWxUaGlzLmxvY2FsU3RvcmFnZT8uZ2V0SXRlbShrZXkpO1xuICAgIGlmIChyYXcgPT09IG51bGwgfHwgcmF3ID09PSB1bmRlZmluZWQpIHJldHVybiBkZWZhdWx0VmFsdWU7XG4gICAgcmV0dXJuIEpTT04ucGFyc2UocmF3KSBhcyBUO1xuICB9IGNhdGNoIHtcbiAgICByZXR1cm4gZGVmYXVsdFZhbHVlO1xuICB9XG59XG5cbmZ1bmN0aW9uIHdyaXRlTG9jYWxTdG9yYWdlKGtleTogc3RyaW5nLCB2YWx1ZTogdW5rbm93bik6IHZvaWQge1xuICB0cnkge1xuICAgIGlmICh2YWx1ZSA9PT0gdW5kZWZpbmVkKSB7XG4gICAgICBnbG9iYWxUaGlzLmxvY2FsU3RvcmFnZT8ucmVtb3ZlSXRlbShrZXkpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBjb25zdCBzZXJpYWxpemVkID0gSlNPTi5zdHJpbmdpZnkodmFsdWUpO1xuICAgIGlmIChzZXJpYWxpemVkICE9PSB1bmRlZmluZWQpIHtcbiAgICAgIGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5zZXRJdGVtKGtleSwgc2VyaWFsaXplZCk7XG4gICAgfVxuICB9IGNhdGNoIHtcbiAgICAvLyBPcGFxdWUgYmxvYjogaWZyYW1lcyBhbmQgcXVvdGEgZXJyb3JzIHRocm93OyBpZ25vcmUgc2FmZWx5LlxuICB9XG59XG5cbi8qKlxuICogUmVhZHMgcGVyc2lzdGVkIEpTT04gZm9yIGBrZXlgLCBmYWxsaW5nIGJhY2sgdG8gYGxvY2FsU3RvcmFnZWAgYW5kIHRoZW5cbiAqIGBkZWZhdWx0VmFsdWVgIHdoZW4gbWlzc2luZyBvciB1bnJlYWRhYmxlLlxuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gbG9hZFN0YXRlPFQ+KGtleTogc3RyaW5nLCBkZWZhdWx0VmFsdWU6IFQpOiBQcm9taXNlPFQ+IHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/LmdldCkge1xuICAgIHRyeSB7XG4gICAgICBjb25zdCB2YWx1ZSA9IGF3YWl0IGNhbGxIb3N0U3RvcmFnZShzdG9yYWdlLCAoKSA9PlxuICAgICAgICBzdG9yYWdlLmdldDxUPihrZXksIGRlZmF1bHRWYWx1ZSksXG4gICAgICApO1xuICAgICAgcmV0dXJuIHZhbHVlID09PSBudWxsIHx8IHZhbHVlID09PSB1bmRlZmluZWQgPyBkZWZhdWx0VmFsdWUgOiB2YWx1ZTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIEZhbGwgdGhyb3VnaCB0byBsb2NhbFN0b3JhZ2UgZmFsbGJhY2suXG4gICAgfVxuICB9XG4gIHJldHVybiByZWFkTG9jYWxTdG9yYWdlKGtleSwgZGVmYXVsdFZhbHVlKTtcbn1cblxuLyoqXG4gKiBQZXJzaXN0cyBKU09OLXNlcmlhbGl6YWJsZSBgdmFsdWVgIHVuZGVyIGBrZXlgIHZpYSBwbGF0Zm9ybSBzdG9yYWdlLCBmYWxsaW5nXG4gKiBiYWNrIHRvIGBsb2NhbFN0b3JhZ2VgLiBOZXZlciB0aHJvd3Mgb24gc3RvcmFnZSB1bmF2YWlsYWJpbGl0eS5cbiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIHNhdmVTdGF0ZTxUPihrZXk6IHN0cmluZywgdmFsdWU6IFQpOiBQcm9taXNlPFQ+IHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/LnNldCkge1xuICAgIHRyeSB7XG4gICAgICByZXR1cm4gYXdhaXQgY2FsbEhvc3RTdG9yYWdlKHN0b3JhZ2UsICgpID0+IHN0b3JhZ2Uuc2V0KGtleSwgdmFsdWUpKTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIEZhbGwgdGhyb3VnaCB0byBsb2NhbFN0b3JhZ2UgZmFsbGJhY2suXG4gICAgfVxuICB9XG4gIHdyaXRlTG9jYWxTdG9yYWdlKGtleSwgdmFsdWUpO1xuICByZXR1cm4gdmFsdWU7XG59XG5cbi8qKiBEZWxldGVzIGBrZXlgIGZyb20gcGxhdGZvcm0gc3RvcmFnZSAob3IgYGxvY2FsU3RvcmFnZWAgZmFsbGJhY2spLiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIGRlbGV0ZVN0YXRlKGtleTogc3RyaW5nKTogUHJvbWlzZTx2b2lkPiB7XG4gIGNvbnN0IHN0b3JhZ2UgPSBnZXRQaWxsb3dmb3J0KCk/LnN0b3JhZ2U7XG4gIGlmIChzdG9yYWdlPy5kZWxldGUpIHtcbiAgICB0cnkge1xuICAgICAgYXdhaXQgY2FsbEhvc3RTdG9yYWdlKHN0b3JhZ2UsICgpID0+IHN0b3JhZ2UuZGVsZXRlKGtleSkpO1xuICAgICAgcmV0dXJuO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gRmFsbCB0aHJvdWdoIHRvIGxvY2FsU3RvcmFnZSBmYWxsYmFjay5cbiAgICB9XG4gIH1cbiAgdHJ5IHtcbiAgICBnbG9iYWxUaGlzLmxvY2FsU3RvcmFnZT8ucmVtb3ZlSXRlbShrZXkpO1xuICB9IGNhdGNoIHtcbiAgICAvLyBJZ25vcmUgaW4gb3BhcXVlIGlmcmFtZXMuXG4gIH1cbn1cblxuZnVuY3Rpb24gbWlycm9yQXV0b1NhdmVUb0xvY2FsU3RvcmFnZShcbiAgZGF0YTogdW5rbm93bixcbiAgb3B0aW9uczogQXV0b1NhdmVPcHRpb25zLFxuKTogdm9pZCB7XG4gIGlmIChkYXRhID09PSB1bmRlZmluZWQgfHwgZGF0YSA9PT0gbnVsbCkgcmV0dXJuO1xuICBpZiAob3B0aW9ucy5rZXkpIHtcbiAgICB3cml0ZUxvY2FsU3RvcmFnZShvcHRpb25zLmtleSwgZGF0YSk7XG4gIH0gZWxzZSBpZiAodHlwZW9mIGRhdGEgPT09ICdvYmplY3QnICYmICFBcnJheS5pc0FycmF5KGRhdGEpKSB7XG4gICAgZm9yIChjb25zdCBbaywgdl0gb2YgT2JqZWN0LmVudHJpZXMoZGF0YSBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPikpIHtcbiAgICAgIGlmICh2ICE9PSB1bmRlZmluZWQpIHdyaXRlTG9jYWxTdG9yYWdlKGssIHYpO1xuICAgIH1cbiAgfVxufVxuXG5hc3luYyBmdW5jdGlvbiBwZXJzaXN0QXV0b1NhdmVSZXN1bHQoXG4gIGRhdGE6IHVua25vd24sXG4gIG9wdGlvbnM6IEF1dG9TYXZlT3B0aW9ucyxcbik6IFByb21pc2U8dm9pZD4ge1xuICBpZiAoZGF0YSA9PT0gdW5kZWZpbmVkIHx8IGRhdGEgPT09IG51bGwpIHJldHVybjtcbiAgaWYgKG9wdGlvbnMua2V5KSB7XG4gICAgYXdhaXQgc2F2ZVN0YXRlKG9wdGlvbnMua2V5LCBkYXRhKTtcbiAgfSBlbHNlIGlmICh0eXBlb2YgZGF0YSA9PT0gJ29iamVjdCcgJiYgIUFycmF5LmlzQXJyYXkoZGF0YSkpIHtcbiAgICBhd2FpdCBQcm9taXNlLmFsbChcbiAgICAgIE9iamVjdC5lbnRyaWVzKGRhdGEgYXMgUmVjb3JkPHN0cmluZywgdW5rbm93bj4pXG4gICAgICAgIC5maWx0ZXIoKFssIHZdKSA9PiB2ICE9PSB1bmRlZmluZWQpXG4gICAgICAgIC5tYXAoKFtrLCB2XSkgPT4gc2F2ZVN0YXRlKGssIHYpKSxcbiAgICApO1xuICB9XG59XG5cbi8qKlxuICogUmVnaXN0ZXJzIGFuIGF1dG8tc2F2ZSBjYWxsYmFjayB1c2luZyBgcGlsbG93Zm9ydC5zdG9yYWdlLm9uQXV0b1NhdmVgIHdoZW5cbiAqIGF2YWlsYWJsZSwgb3IgZmFsbHMgYmFjayB0byBgdmlzaWJpbGl0eWNoYW5nZWAsIGBwYWdlaGlkZWAsIGFuZCBhIHBlcmlvZGljXG4gKiB0aW1lciB3cml0aW5nIHRocm91Z2ggYHNhdmVTdGF0ZWAuIFJldHVybnMgYHVuc3Vic2NyaWJlKClgLlxuICovXG5leHBvcnQgZnVuY3Rpb24gcmVnaXN0ZXJBdXRvU2F2ZShcbiAgY2FsbGJhY2s6IEF1dG9TYXZlQ2FsbGJhY2ssXG4gIG9wdGlvbnM6IEF1dG9TYXZlT3B0aW9ucyA9IHt9LFxuKTogKCkgPT4gdm9pZCB7XG4gIGNvbnN0IHN0b3JhZ2UgPSBnZXRQaWxsb3dmb3J0KCk/LnN0b3JhZ2U7XG4gIGlmIChzdG9yYWdlPy5vbkF1dG9TYXZlICYmICF0aW1lZE91dFN0b3JhZ2VzLmhhcyhzdG9yYWdlKSkge1xuICAgIHJldHVybiBzdG9yYWdlLm9uQXV0b1NhdmUoYXN5bmMgKHJlYXNvbikgPT4ge1xuICAgICAgY29uc3QgZGF0YSA9IGF3YWl0IGNhbGxiYWNrKHJlYXNvbik7XG4gICAgICBpZiAodGltZWRPdXRTdG9yYWdlcy5oYXMoc3RvcmFnZSkpIHtcbiAgICAgICAgYXdhaXQgcGVyc2lzdEF1dG9TYXZlUmVzdWx0KGRhdGEsIG9wdGlvbnMpO1xuICAgICAgICByZXR1cm4gdW5kZWZpbmVkO1xuICAgICAgfVxuICAgICAgLy8gTWlycm9yIHRvIGxvY2FsU3RvcmFnZSAoY2F1Z2h0IG5vLW9wIGluIHJlYWwgUGlsbG93Zm9ydCBnYW1lIGlmcmFtZXMpXG4gICAgICAvLyBzbyBob3N0bGVzcyBpZnJhbWVzIHN0aWxsIHBlcnNpc3QgaWYgbm8gZWFybGllciByZWFkIHRpbWVkIG91dCwgd2hpbGVcbiAgICAgIC8vIHJldHVybmluZyBgZGF0YWAgcHJlc2VydmVzIHN0b3JhZ2UuanMncyBzZXRCYXRjaCArIGZsdXNoSW1tZWRpYXRlLlxuICAgICAgbWlycm9yQXV0b1NhdmVUb0xvY2FsU3RvcmFnZShkYXRhLCBvcHRpb25zKTtcbiAgICAgIHJldHVybiBkYXRhO1xuICAgIH0sIG9wdGlvbnMpO1xuICB9XG5cbiAgbGV0IGRpc3Bvc2VkID0gZmFsc2U7XG4gIGNvbnN0IHJ1biA9IGFzeW5jIChyZWFzb246IHN0cmluZykgPT4ge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuO1xuICAgIHRyeSB7XG4gICAgICBjb25zdCBkYXRhID0gYXdhaXQgY2FsbGJhY2socmVhc29uKTtcbiAgICAgIGF3YWl0IHBlcnNpc3RBdXRvU2F2ZVJlc3VsdChkYXRhLCBvcHRpb25zKTtcbiAgICB9IGNhdGNoIChlcnJvcikge1xuICAgICAgY29uc29sZS5lcnJvcignW3dlYi1raXRdIGF1dG8tc2F2ZTonLCBlcnJvcik7XG4gICAgfVxuICB9O1xuXG4gIGNvbnN0IGFib3J0ID0gbmV3IEFib3J0Q29udHJvbGxlcigpO1xuICBjb25zdCBsaXN0ZW5lck9wdHMgPSB7c2lnbmFsOiBhYm9ydC5zaWduYWx9O1xuICBjb25zdCBkb2MgPSAoZ2xvYmFsVGhpcyBhcyB7ZG9jdW1lbnQ/OiBEb2N1bWVudH0pLmRvY3VtZW50O1xuICBjb25zdCB3aW4gPSAoZ2xvYmFsVGhpcyBhcyB7d2luZG93PzogV2luZG93fSkud2luZG93O1xuICBkb2M/LmFkZEV2ZW50TGlzdGVuZXIoXG4gICAgJ3Zpc2liaWxpdHljaGFuZ2UnLFxuICAgICgpID0+IHtcbiAgICAgIGlmIChkb2M/LnZpc2liaWxpdHlTdGF0ZSA9PT0gJ2hpZGRlbicpIHZvaWQgcnVuKCd2aXNpYmlsaXR5Y2hhbmdlJyk7XG4gICAgfSxcbiAgICBsaXN0ZW5lck9wdHMsXG4gICk7XG4gIHdpbj8uYWRkRXZlbnRMaXN0ZW5lcigncGFnZWhpZGUnLCAoKSA9PiB2b2lkIHJ1bigncGFnZWhpZGUnKSwgbGlzdGVuZXJPcHRzKTtcblxuICBjb25zdCByYXdJbnRlcnZhbCA9IG9wdGlvbnMuaW50ZXJ2YWxNcyA/PyAxMDAwMDtcbiAgbGV0IHRpbWVyOiBSZXR1cm5UeXBlPHR5cGVvZiBzZXRJbnRlcnZhbD4gfCBudWxsID0gbnVsbDtcbiAgaWYgKE51bWJlci5pc0Zpbml0ZShyYXdJbnRlcnZhbCkgJiYgcmF3SW50ZXJ2YWwgPiAwKSB7XG4gICAgY29uc3QgY2xhbXBlZE1zID0gTWF0aC5tYXgoMTAwMCwgcmF3SW50ZXJ2YWwpO1xuICAgIHRpbWVyID0gc2V0SW50ZXJ2YWwoKCkgPT4gdm9pZCBydW4oJ2ludGVydmFsJyksIGNsYW1wZWRNcyk7XG4gIH1cblxuICByZXR1cm4gKCkgPT4ge1xuICAgIGRpc3Bvc2VkID0gdHJ1ZTtcbiAgICBhYm9ydC5hYm9ydCgpO1xuICAgIGlmICh0aW1lciAhPT0gbnVsbCkgY2xlYXJJbnRlcnZhbCh0aW1lcik7XG4gIH07XG59XG5cbi8qKlxuICogU2hvd3Mgb3IgdXBkYXRlcyB0b3VjaCBjb250cm9scyBvbiBwaG9uZXMsIG9yIGhpZGVzIHRoZW0gd2hlbiBgbnVsbGAuXG4gKiBTYWZlIG5vLW9wIHdoZW4gdGhlIHRvdWNoLWdhbWVwYWQgc2NyaXB0IGlzIG5vdCBsb2FkZWQuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBzZXRUb3VjaENvbnRyb2xzKGNvbnRyb2xzOiBHYW1lcGFkQ29udHJvbHMgfCBudWxsKTogdm9pZCB7XG4gIHRyeSB7XG4gICAgKFxuICAgICAgZ2xvYmFsVGhpcyBhcyB7cGlsbG93Zm9ydD86IFBpbGxvd2ZvcnRHbG9iYWx9XG4gICAgKS5waWxsb3dmb3J0Py5nYW1lcGFkPy5zZXRDb250cm9scyhjb250cm9scyk7XG4gIH0gY2F0Y2gge1xuICAgIC8vIElnbm9yZSBpZiB0b3VjaC1nYW1lcGFkIGhvc3Qgc2NyaXB0IGlzIHVuYXZhaWxhYmxlLlxuICB9XG59XG4iLCAiaW1wb3J0IHR5cGUgeyBNYXBEZWYgfSBmcm9tICcuLi90eXBlcyc7XG5cbmV4cG9ydCBjb25zdCBNQVBTOiBNYXBEZWZbXSA9IFtcbiAge1xuICAgIGlkOiAndHJhaW5pbmdfZ3JvdW5kJyxcbiAgICBuYW1lOiAnTWlsaXRhcnkgVHJhaW5pbmcgR3JvdW5kJyxcbiAgICBzdWJ0aXRsZTogJ01vZHVsYXIgY29uY3JldGUgYmxvY2sgY291cnNlICYga2lsbGhvdXNlJyxcbiAgICBza3lUb3A6IDB4MWU2MGI4LFxuICAgIHNreUhvcml6b246IDB4OWJkMmZmLFxuICAgIHNreUdyb3VuZDogMHg2MjcwODAsXG4gICAgZm9nQ29sb3I6IDB4OWVjOGU4LFxuICAgIGZvZ05lYXI6IDQ4LFxuICAgIGZvZ0ZhcjogMTM1LFxuICAgIGdyb3VuZFRpbnQ6IDB4ZDRkOWRlLFxuICAgIHdhbGxUaW50OiAweGMyYzhjZSxcbiAgICBhY2NlbnRUaW50OiAweGU2OGEyZSxcbiAgICBzdW5Db2xvcjogMHhmZmY1ZTAsXG4gICAgc3VuSW50ZW5zaXR5OiAyLjgsXG4gICAgaGVtaVNreTogMHg5ZmQwZmYsXG4gICAgaGVtaUdyb3VuZDogMHg1ZDY0NmMsXG4gICAgaGVtaUludGVuc2l0eTogMS4zNSxcbiAgICBhcmVuYVNpemU6IDY0LFxuICAgIGxheW91dFNlZWQ6IDEsXG4gIH0sXG4gIHtcbiAgICBpZDogJ2FiYW5kb25lZF9jaXR5JyxcbiAgICBuYW1lOiAnQWJhbmRvbmVkIENpdHknLFxuICAgIHN1YnRpdGxlOiAnVXJiYW4gY29uY3JldGUgcnVpbnMgJiBzbmlwZXIgdG93ZXJzJyxcbiAgICBza3lUb3A6IDB4M2I0ZDY2LFxuICAgIHNreUhvcml6b246IDB4YjZiZWM5LFxuICAgIHNreUdyb3VuZDogMHg0NTRhNTIsXG4gICAgZm9nQ29sb3I6IDB4OWVhN2I0LFxuICAgIGZvZ05lYXI6IDQwLFxuICAgIGZvZ0ZhcjogMTIwLFxuICAgIGdyb3VuZFRpbnQ6IDB4OGY5NDlhLFxuICAgIHdhbGxUaW50OiAweGE0OWU5NSxcbiAgICBhY2NlbnRUaW50OiAweGM5NGEzOCxcbiAgICBzdW5Db2xvcjogMHhmZmU2Y2MsXG4gICAgc3VuSW50ZW5zaXR5OiAyLjMsXG4gICAgaGVtaVNreTogMHhhZWMyZDgsXG4gICAgaGVtaUdyb3VuZDogMHg0YTRkNTQsXG4gICAgaGVtaUludGVuc2l0eTogMS4yNSxcbiAgICBhcmVuYVNpemU6IDY4LFxuICAgIGxheW91dFNlZWQ6IDIsXG4gIH0sXG4gIHtcbiAgICBpZDogJ2RhcmtfZm9yZXN0JyxcbiAgICBuYW1lOiAnRGFyayBGb3Jlc3QgT3V0cG9zdCcsXG4gICAgc3VidGl0bGU6ICdNb29ubGl0IHRhY3RpY2FsIGNvbXBvdW5kIGluIHBpbmUgd29vZHMnLFxuICAgIHNreVRvcDogMHgwZjFkMzUsXG4gICAgc2t5SG9yaXpvbjogMHgyYTQ1NjYsXG4gICAgc2t5R3JvdW5kOiAweDE4MjUxZSxcbiAgICBmb2dDb2xvcjogMHgyNDNiNTQsXG4gICAgZm9nTmVhcjogMzQsXG4gICAgZm9nRmFyOiAxMTIsXG4gICAgZ3JvdW5kVGludDogMHg0YjYzNGIsXG4gICAgd2FsbFRpbnQ6IDB4NWM2ODcwLFxuICAgIGFjY2VudFRpbnQ6IDB4MzRkOGZmLFxuICAgIHN1bkNvbG9yOiAweDllY2FmZixcbiAgICBzdW5JbnRlbnNpdHk6IDIuMCxcbiAgICBoZW1pU2t5OiAweDZlOThjOCxcbiAgICBoZW1pR3JvdW5kOiAweDJjM2MyZSxcbiAgICBoZW1pSW50ZW5zaXR5OiAxLjI1LFxuICAgIGFyZW5hU2l6ZTogNjgsXG4gICAgbGF5b3V0U2VlZDogMyxcbiAgfSxcbiAge1xuICAgIGlkOiAnZGVzZXJ0X2Jhc2UnLFxuICAgIG5hbWU6ICdEZXNlcnQgTWlsaXRhcnkgQmFzZScsXG4gICAgc3VidGl0bGU6ICdTdW4tYmFrZWQgc2FuZHN0b25lIGJ1bmtlciAmIGZ1ZWwgZGVwb3QnLFxuICAgIHNreVRvcDogMHgyYTc4YzQsXG4gICAgc2t5SG9yaXpvbjogMHhmNGNmYTAsXG4gICAgc2t5R3JvdW5kOiAweDllN2Q1NCxcbiAgICBmb2dDb2xvcjogMHhlOGM0OTYsXG4gICAgZm9nTmVhcjogNDYsXG4gICAgZm9nRmFyOiAxMzgsXG4gICAgZ3JvdW5kVGludDogMHhkOWI4ODIsXG4gICAgd2FsbFRpbnQ6IDB4YzdhMzcyLFxuICAgIGFjY2VudFRpbnQ6IDB4ZDk0ODNiLFxuICAgIHN1bkNvbG9yOiAweGZmZTljMixcbiAgICBzdW5JbnRlbnNpdHk6IDMuMCxcbiAgICBoZW1pU2t5OiAweGZmZTJiOCxcbiAgICBoZW1pR3JvdW5kOiAweDhhNmQ0OCxcbiAgICBoZW1pSW50ZW5zaXR5OiAxLjQsXG4gICAgYXJlbmFTaXplOiA3MCxcbiAgICBsYXlvdXRTZWVkOiA0LFxuICB9LFxuICB7XG4gICAgaWQ6ICdtb3VudGFpbl9iYXR0bGVmaWVsZCcsXG4gICAgbmFtZTogJ01vdW50YWluIEJhdHRsZWZpZWxkJyxcbiAgICBzdWJ0aXRsZTogJ0hpZ2gtYWx0aXR1ZGUgc25vdyAmIGJhc2FsdCBmb3J0aWZpY2F0aW9uJyxcbiAgICBza3lUb3A6IDB4MWI0YzhjLFxuICAgIHNreUhvcml6b246IDB4Y2JlM2ZhLFxuICAgIHNreUdyb3VuZDogMHg1YjZjODIsXG4gICAgZm9nQ29sb3I6IDB4YzBkYWYyLFxuICAgIGZvZ05lYXI6IDQyLFxuICAgIGZvZ0ZhcjogMTI4LFxuICAgIGdyb3VuZFRpbnQ6IDB4ZGNlOGYyLFxuICAgIHdhbGxUaW50OiAweDZlN2I4YSxcbiAgICBhY2NlbnRUaW50OiAweGZmN2IyOSxcbiAgICBzdW5Db2xvcjogMHhmMmY3ZmYsXG4gICAgc3VuSW50ZW5zaXR5OiAyLjcsXG4gICAgaGVtaVNreTogMHhjN2UyZmYsXG4gICAgaGVtaUdyb3VuZDogMHg1MjYxNzMsXG4gICAgaGVtaUludGVuc2l0eTogMS40NSxcbiAgICBhcmVuYVNpemU6IDcwLFxuICAgIGxheW91dFNlZWQ6IDUsXG4gIH0sXG4gIHtcbiAgICBpZDogJ3NlY3JldF9sYWInLFxuICAgIG5hbWU6ICdVbmRlcmdyb3VuZCBTZWNyZXQgTGFiJyxcbiAgICBzdWJ0aXRsZTogJ05lb24tbGl0IGN5YmVyIGNvbnRhaW5tZW50IGZhY2lsaXR5JyxcbiAgICBza3lUb3A6IDB4MGIxNjI4LFxuICAgIHNreUhvcml6b246IDB4MWQzYjVlLFxuICAgIHNreUdyb3VuZDogMHgxMTFhMjYsXG4gICAgZm9nQ29sb3I6IDB4MTYyZDQ3LFxuICAgIGZvZ05lYXI6IDM1LFxuICAgIGZvZ0ZhcjogMTEwLFxuICAgIGdyb3VuZFRpbnQ6IDB4NGQ1ZDcwLFxuICAgIHdhbGxUaW50OiAweDcwODM5OSxcbiAgICBhY2NlbnRUaW50OiAweDAwZTVmZixcbiAgICBzdW5Db2xvcjogMHhiNWU2ZmYsXG4gICAgc3VuSW50ZW5zaXR5OiAyLjIsXG4gICAgaGVtaVNreTogMHg3OWI4ZTYsXG4gICAgaGVtaUdyb3VuZDogMHgyYzNjNGYsXG4gICAgaGVtaUludGVuc2l0eTogMS4zNSxcbiAgICBhcmVuYVNpemU6IDY0LFxuICAgIGxheW91dFNlZWQ6IDYsXG4gIH0sXG4gIHtcbiAgICBpZDogJ2luZHVzdHJpYWxfZmFjdG9yeScsXG4gICAgbmFtZTogJ0luZHVzdHJpYWwgRmFjdG9yeScsXG4gICAgc3VidGl0bGU6ICdIZWF2eSBzdGVlbCBmb3VuZHJ5ICYgY3JhbmUgd2Fsa3dheXMnLFxuICAgIHNreVRvcDogMHgzYjJjMmEsXG4gICAgc2t5SG9yaXpvbjogMHhiODc2NTQsXG4gICAgc2t5R3JvdW5kOiAweDNkMzMzMCxcbiAgICBmb2dDb2xvcjogMHg5OTY1NGIsXG4gICAgZm9nTmVhcjogNDAsXG4gICAgZm9nRmFyOiAxMjAsXG4gICAgZ3JvdW5kVGludDogMHg2YjZmNzUsXG4gICAgd2FsbFRpbnQ6IDB4N2Q2YjYxLFxuICAgIGFjY2VudFRpbnQ6IDB4ZmY5YzJhLFxuICAgIHN1bkNvbG9yOiAweGZmYzc5NCxcbiAgICBzdW5JbnRlbnNpdHk6IDIuNSxcbiAgICBoZW1pU2t5OiAweGRiYTY4MixcbiAgICBoZW1pR3JvdW5kOiAweDQ1M2QzYSxcbiAgICBoZW1pSW50ZW5zaXR5OiAxLjMsXG4gICAgYXJlbmFTaXplOiA2OCxcbiAgICBsYXlvdXRTZWVkOiA3LFxuICB9LFxuICB7XG4gICAgaWQ6ICdib3NzX2FyZW5hJyxcbiAgICBuYW1lOiAnVGl0YW4gQm9zcyBBcmVuYScsXG4gICAgc3VidGl0bGU6ICdDb2xvc3NhbCBtb25vbGl0aGljIGNydWNpYmxlIHVuZGVyIHN0b3JtbGlnaHQnLFxuICAgIHNreVRvcDogMHgwYjEwMjEsXG4gICAgc2t5SG9yaXpvbjogMHgzNjRhNmUsXG4gICAgc2t5R3JvdW5kOiAweDE2MWEyNCxcbiAgICBmb2dDb2xvcjogMHgyNTMzNGQsXG4gICAgZm9nTmVhcjogNDQsXG4gICAgZm9nRmFyOiAxMzIsXG4gICAgZ3JvdW5kVGludDogMHg1YzY2NzUsXG4gICAgd2FsbFRpbnQ6IDB4ODY5MmE2LFxuICAgIGFjY2VudFRpbnQ6IDB4ZmYzYjQ3LFxuICAgIHN1bkNvbG9yOiAweGQ0ZTZmZixcbiAgICBzdW5JbnRlbnNpdHk6IDIuNSxcbiAgICBoZW1pU2t5OiAweDhhYjRlOCxcbiAgICBoZW1pR3JvdW5kOiAweDJiMzI0MCxcbiAgICBoZW1pSW50ZW5zaXR5OiAxLjQsXG4gICAgYXJlbmFTaXplOiA3MixcbiAgICBsYXlvdXRTZWVkOiA4LFxuICB9LFxuXTtcbiIsICJpbXBvcnQgdHlwZSB7IFNraW5JZCwgVXBncmFkZVN0YXRLZXksIFdlYXBvbkRlZiwgV2VhcG9uSWQsIFdlYXBvblNraW5EZWYsIFdlYXBvblVwZ3JhZGVMZXZlbHMgfSBmcm9tICcuLi90eXBlcyc7XG5cbmV4cG9ydCBjb25zdCBXRUFQT05fTElTVDogV2VhcG9uRGVmW10gPSBbXG4gIHtcbiAgICBpZDogJ3Bpc3RvbCcsXG4gICAgbmFtZTogJ005IFRBQ1RJQ0FMIFBJU1RPTCcsXG4gICAgc2xvdDogMSxcbiAgICB1bmxvY2tDb3N0OiAwLFxuICAgIGRhbWFnZTogMjQsXG4gICAgZmlyZVJhdGU6IDQuOCxcbiAgICByZWxvYWRUaW1lOiAxLjI1LFxuICAgIG1hZ1NpemU6IDE1LFxuICAgIHJlc2VydmVBbW1vOiA5MCxcbiAgICBzcHJlYWQ6IDAuMDE0LFxuICAgIHJlY29pbDogMC4wMjIsXG4gICAgY3JpdE11bHQ6IDIuNCxcbiAgICByYW5nZTogNzUsXG4gICAgcGVsbGV0czogMSxcbiAgICBhdXRvOiBmYWxzZSxcbiAgICB6b29tRm92OiA1NixcbiAgICB0cmFjZXJDb2xvcjogMHhmZmQxNjYsXG4gIH0sXG4gIHtcbiAgICBpZDogJ2Fzc2F1bHRfcmlmbGUnLFxuICAgIG5hbWU6ICdNNDE2IEFTU0FVTFQgUklGTEUnLFxuICAgIHNsb3Q6IDIsXG4gICAgdW5sb2NrQ29zdDogMCxcbiAgICBkYW1hZ2U6IDI4LFxuICAgIGZpcmVSYXRlOiA5LjIsXG4gICAgcmVsb2FkVGltZTogMS43LFxuICAgIG1hZ1NpemU6IDMwLFxuICAgIHJlc2VydmVBbW1vOiAxNTAsXG4gICAgc3ByZWFkOiAwLjAxOCxcbiAgICByZWNvaWw6IDAuMDE4LFxuICAgIGNyaXRNdWx0OiAyLjMsXG4gICAgcmFuZ2U6IDExMCxcbiAgICBwZWxsZXRzOiAxLFxuICAgIGF1dG86IHRydWUsXG4gICAgem9vbUZvdjogNDgsXG4gICAgdHJhY2VyQ29sb3I6IDB4ZmZiMzQ3LFxuICB9LFxuICB7XG4gICAgaWQ6ICdzbWcnLFxuICAgIG5hbWU6ICdWRUNUT1ItOSBTTUcnLFxuICAgIHNsb3Q6IDMsXG4gICAgdW5sb2NrQ29zdDogMTgwLFxuICAgIGRhbWFnZTogMTksXG4gICAgZmlyZVJhdGU6IDE0LjUsXG4gICAgcmVsb2FkVGltZTogMS40LFxuICAgIG1hZ1NpemU6IDM2LFxuICAgIHJlc2VydmVBbW1vOiAxODAsXG4gICAgc3ByZWFkOiAwLjAyOCxcbiAgICByZWNvaWw6IDAuMDE0LFxuICAgIGNyaXRNdWx0OiAyLjAsXG4gICAgcmFuZ2U6IDcwLFxuICAgIHBlbGxldHM6IDEsXG4gICAgYXV0bzogdHJ1ZSxcbiAgICB6b29tRm92OiA1NCxcbiAgICB0cmFjZXJDb2xvcjogMHhmZmUwNjYsXG4gIH0sXG4gIHtcbiAgICBpZDogJ3Nob3RndW4nLFxuICAgIG5hbWU6ICdNODcwIEJSRUFDSEVSIFNIT1RHVU4nLFxuICAgIHNsb3Q6IDQsXG4gICAgdW5sb2NrQ29zdDogMzAwLFxuICAgIGRhbWFnZTogMTgsXG4gICAgZmlyZVJhdGU6IDEuNSxcbiAgICByZWxvYWRUaW1lOiAyLjEsXG4gICAgbWFnU2l6ZTogOCxcbiAgICByZXNlcnZlQW1tbzogNDgsXG4gICAgc3ByZWFkOiAwLjA2OCxcbiAgICByZWNvaWw6IDAuMDU1LFxuICAgIGNyaXRNdWx0OiAxLjg1LFxuICAgIHJhbmdlOiA0MixcbiAgICBwZWxsZXRzOiA3LFxuICAgIGF1dG86IGZhbHNlLFxuICAgIHpvb21Gb3Y6IDU4LFxuICAgIHRyYWNlckNvbG9yOiAweGZmN2IyOSxcbiAgfSxcbiAge1xuICAgIGlkOiAnc25pcGVyJyxcbiAgICBuYW1lOiAnQVdQIFBIQU5UT00gU05JUEVSJyxcbiAgICBzbG90OiA1LFxuICAgIHVubG9ja0Nvc3Q6IDQ1MCxcbiAgICBkYW1hZ2U6IDk4LFxuICAgIGZpcmVSYXRlOiAwLjksXG4gICAgcmVsb2FkVGltZTogMi40LFxuICAgIG1hZ1NpemU6IDYsXG4gICAgcmVzZXJ2ZUFtbW86IDM2LFxuICAgIHNwcmVhZDogMC4wMDIsXG4gICAgcmVjb2lsOiAwLjA2NSxcbiAgICBjcml0TXVsdDogMy4xLFxuICAgIHJhbmdlOiAyMDAsXG4gICAgcGVsbGV0czogMSxcbiAgICBhdXRvOiBmYWxzZSxcbiAgICB6b29tRm92OiAyMCxcbiAgICBpc1NuaXBlcjogdHJ1ZSxcbiAgICB0cmFjZXJDb2xvcjogMHg3Y2UyZmYsXG4gIH0sXG4gIHtcbiAgICBpZDogJ2xtZycsXG4gICAgbmFtZTogJ00yNDkgVElUQU4gTE1HJyxcbiAgICBzbG90OiA2LFxuICAgIHVubG9ja0Nvc3Q6IDY1MCxcbiAgICBkYW1hZ2U6IDMyLFxuICAgIGZpcmVSYXRlOiAxMC41LFxuICAgIHJlbG9hZFRpbWU6IDIuOCxcbiAgICBtYWdTaXplOiA3NSxcbiAgICByZXNlcnZlQW1tbzogMjI1LFxuICAgIHNwcmVhZDogMC4wMzIsXG4gICAgcmVjb2lsOiAwLjAyNSxcbiAgICBjcml0TXVsdDogMi4xLFxuICAgIHJhbmdlOiAxMjAsXG4gICAgcGVsbGV0czogMSxcbiAgICBhdXRvOiB0cnVlLFxuICAgIHpvb21Gb3Y6IDUwLFxuICAgIHRyYWNlckNvbG9yOiAweGZmOWYxYyxcbiAgfSxcbiAge1xuICAgIGlkOiAncGxhc21hX3JpZmxlJyxcbiAgICBuYW1lOiAnWC05OSBQTEFTTUEgUFVMU0UnLFxuICAgIHNsb3Q6IDcsXG4gICAgdW5sb2NrQ29zdDogOTUwLFxuICAgIGRhbWFnZTogNDQsXG4gICAgZmlyZVJhdGU6IDcuNSxcbiAgICByZWxvYWRUaW1lOiAxLjYsXG4gICAgbWFnU2l6ZTogNDAsXG4gICAgcmVzZXJ2ZUFtbW86IDIwMCxcbiAgICBzcHJlYWQ6IDAuMDEsXG4gICAgcmVjb2lsOiAwLjAxMixcbiAgICBjcml0TXVsdDogMi42LFxuICAgIHJhbmdlOiAxNTAsXG4gICAgcGVsbGV0czogMSxcbiAgICBhdXRvOiB0cnVlLFxuICAgIHpvb21Gb3Y6IDQ0LFxuICAgIGlzUGxhc21hOiB0cnVlLFxuICAgIHRyYWNlckNvbG9yOiAweDM0ZDhmZixcbiAgfSxcbl07XG5cbmV4cG9ydCBjb25zdCBXRUFQT05TX0JZX0lEOiBSZWNvcmQ8V2VhcG9uSWQsIFdlYXBvbkRlZj4gPSBPYmplY3QuZnJvbUVudHJpZXMoXG4gIFdFQVBPTl9MSVNULm1hcCgodykgPT4gW3cuaWQsIHddKVxuKSBhcyBSZWNvcmQ8V2VhcG9uSWQsIFdlYXBvbkRlZj47XG5cbmV4cG9ydCBjb25zdCBXRUFQT05fU0tJTlM6IFdlYXBvblNraW5EZWZbXSA9IFtcbiAgeyBpZDogJ3RhY3RpY2FsX2JsYWNrJywgbmFtZTogJ1RhY3RpY2FsIEJsYWNrJywgY29zdDogMCwgY29sb3I6IDB4MjAyNTJkLCBtZXRhbG5lc3M6IDAuNTUsIHJvdWdobmVzczogMC40MiB9LFxuICB7IGlkOiAnY2FtbycsIG5hbWU6ICdNaWxpdGFyeSBDYW1vJywgY29zdDogMTIwLCBjb2xvcjogMHg0YjVkM2IsIG1ldGFsbmVzczogMC4yNSwgcm91Z2huZXNzOiAwLjY1IH0sXG4gIHsgaWQ6ICdyZWRfZmlyZScsIG5hbWU6ICdSZWQgRmlyZScsIGNvc3Q6IDIyMCwgY29sb3I6IDB4YzkyYTJhLCBtZXRhbG5lc3M6IDAuNSwgcm91Z2huZXNzOiAwLjM1LCBlbWlzc2l2ZTogMHg0YTA4MDgsIGVtaXNzaXZlSW50ZW5zaXR5OiAwLjUgfSxcbiAgeyBpZDogJ2JsdWVfbmVvbicsIG5hbWU6ICdCbHVlIE5lb24nLCBjb3N0OiAyODAsIGNvbG9yOiAweDEyMzQ1NiwgbWV0YWxuZXNzOiAwLjY1LCByb3VnaG5lc3M6IDAuMjgsIGVtaXNzaXZlOiAweDAwYjRmZiwgZW1pc3NpdmVJbnRlbnNpdHk6IDAuNzUgfSxcbiAgeyBpZDogJ2dvbGQnLCBuYW1lOiAnU29saWQgR29sZCcsIGNvc3Q6IDQwMCwgY29sb3I6IDB4ZTZiODNhLCBtZXRhbG5lc3M6IDAuODgsIHJvdWdobmVzczogMC4yIH0sXG4gIHsgaWQ6ICdkaWFtb25kJywgbmFtZTogJ0RpYW1vbmQgQWxsb3knLCBjb3N0OiA2MDAsIGNvbG9yOiAweGJlZjJmZiwgbWV0YWxuZXNzOiAwLjkyLCByb3VnaG5lc3M6IDAuMTQsIGVtaXNzaXZlOiAweDJjNmU4NSwgZW1pc3NpdmVJbnRlbnNpdHk6IDAuMzUgfSxcbiAgeyBpZDogJ2xlZ2VuZGFyeScsIG5hbWU6ICdMZWdlbmRhcnkgQ29yZScsIGNvc3Q6IDg1MCwgY29sb3I6IDB4ZmY2YjJiLCBtZXRhbG5lc3M6IDAuOCwgcm91Z2huZXNzOiAwLjIsIGVtaXNzaXZlOiAweGZmM2IwMCwgZW1pc3NpdmVJbnRlbnNpdHk6IDAuOSwgYW5pbWF0ZWQ6IHRydWUgfSxcbl07XG5cbmV4cG9ydCBjb25zdCBTS0lOU19CWV9JRDogUmVjb3JkPFNraW5JZCwgV2VhcG9uU2tpbkRlZj4gPSBPYmplY3QuZnJvbUVudHJpZXMoXG4gIFdFQVBPTl9TS0lOUy5tYXAoKHMpID0+IFtzLmlkLCBzXSlcbikgYXMgUmVjb3JkPFNraW5JZCwgV2VhcG9uU2tpbkRlZj47XG5cbmV4cG9ydCBjb25zdCBVUEdSQURFX0xBQkVMUzogUmVjb3JkPFVwZ3JhZGVTdGF0S2V5LCBzdHJpbmc+ID0ge1xuICBkYW1hZ2U6ICdEYW1hZ2UnLFxuICBmaXJlUmF0ZTogJ0ZpcmUgUmF0ZScsXG4gIHJlbG9hZFNwZWVkOiAnUmVsb2FkIFNwZWVkJyxcbiAgbWFnYXppbmU6ICdNYWdhemluZSBTaXplJyxcbiAgYWNjdXJhY3k6ICdBY2N1cmFjeScsXG4gIHJlY29pbDogJ1JlY29pbCBDb250cm9sJyxcbiAgY3JpdERhbWFnZTogJ0NyaXRpY2FsIERhbWFnZScsXG4gIHJhbmdlOiAnRWZmZWN0aXZlIFJhbmdlJyxcbn07XG5cbmV4cG9ydCBmdW5jdGlvbiBjcmVhdGVEZWZhdWx0VXBncmFkZXMoKTogV2VhcG9uVXBncmFkZUxldmVscyB7XG4gIHJldHVybiB7XG4gICAgZGFtYWdlOiAxLFxuICAgIGZpcmVSYXRlOiAxLFxuICAgIHJlbG9hZFNwZWVkOiAxLFxuICAgIG1hZ2F6aW5lOiAxLFxuICAgIGFjY3VyYWN5OiAxLFxuICAgIHJlY29pbDogMSxcbiAgICBjcml0RGFtYWdlOiAxLFxuICAgIHJhbmdlOiAxLFxuICB9O1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZ2V0VXBncmFkZUNvc3QoY3VycmVudExldmVsOiBudW1iZXIpOiB7IGNvaW5zOiBudW1iZXI7IHBhcnRzOiBudW1iZXIgfSB7XG4gIHJldHVybiB7XG4gICAgY29pbnM6IE1hdGgucm91bmQoNTUgKyBjdXJyZW50TGV2ZWwgKiAzOCArIGN1cnJlbnRMZXZlbCAqIGN1cnJlbnRMZXZlbCAqIDYpLFxuICAgIHBhcnRzOiBNYXRoLm1heCgxLCBNYXRoLmZsb29yKGN1cnJlbnRMZXZlbCAqIDAuNzUpKSxcbiAgfTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGdldEVmZmVjdGl2ZVdlYXBvblN0YXRzKGlkOiBXZWFwb25JZCwgdXBnOiBXZWFwb25VcGdyYWRlTGV2ZWxzKTogV2VhcG9uRGVmIHtcbiAgY29uc3QgYmFzZSA9IFdFQVBPTlNfQllfSURbaWRdO1xuICBjb25zdCBsID0gKGs6IFVwZ3JhZGVTdGF0S2V5KSA9PiBNYXRoLm1heCgwLCBNYXRoLm1pbigxOSwgKHVwZ1trXSB8fCAxKSAtIDEpKTtcbiAgcmV0dXJuIHtcbiAgICAuLi5iYXNlLFxuICAgIGRhbWFnZTogTWF0aC5yb3VuZChiYXNlLmRhbWFnZSAqICgxICsgbCgnZGFtYWdlJykgKiAwLjA4NSkpLFxuICAgIGZpcmVSYXRlOiBOdW1iZXIoKGJhc2UuZmlyZVJhdGUgKiAoMSArIGwoJ2ZpcmVSYXRlJykgKiAwLjAzNSkpLnRvRml4ZWQoMikpLFxuICAgIHJlbG9hZFRpbWU6IE51bWJlcihNYXRoLm1heCgwLjU1LCBiYXNlLnJlbG9hZFRpbWUgKiAoMSAtIGwoJ3JlbG9hZFNwZWVkJykgKiAwLjAyOCkpLnRvRml4ZWQoMikpLFxuICAgIG1hZ1NpemU6IE1hdGgucm91bmQoYmFzZS5tYWdTaXplICogKDEgKyBsKCdtYWdhemluZScpICogMC4wNikpLFxuICAgIHNwcmVhZDogTWF0aC5tYXgoMC4wMDEsIGJhc2Uuc3ByZWFkICogKDEgLSBsKCdhY2N1cmFjeScpICogMC4wMzIpKSxcbiAgICByZWNvaWw6IE1hdGgubWF4KDAuMDA0LCBiYXNlLnJlY29pbCAqICgxIC0gbCgncmVjb2lsJykgKiAwLjAzMikpLFxuICAgIGNyaXRNdWx0OiBOdW1iZXIoKGJhc2UuY3JpdE11bHQgKyBsKCdjcml0RGFtYWdlJykgKiAwLjA5KS50b0ZpeGVkKDIpKSxcbiAgICByYW5nZTogTWF0aC5yb3VuZChiYXNlLnJhbmdlICogKDEgKyBsKCdyYW5nZScpICogMC4wNDUpKSxcbiAgfTtcbn1cbiIsICJpbXBvcnQgeyBsb2FkU3RhdGUsIHNhdmVTdGF0ZSB9IGZyb20gJ0BwaWxsb3dmb3J0L3dlYi1raXQvcGxhdGZvcm0nO1xuaW1wb3J0IHR5cGUgeyBCb3NzQXJjaGV0eXBlLCBQbGF5ZXJTYXZlRGF0YSwgV2VhcG9uSWQsIFdlYXBvblVwZ3JhZGVMZXZlbHMgfSBmcm9tICcuLi90eXBlcyc7XG5pbXBvcnQgeyBjcmVhdGVEZWZhdWx0VXBncmFkZXMsIFdFQVBPTl9MSVNUIH0gZnJvbSAnLi93ZWFwb25zJztcblxuY29uc3QgU0FWRV9LRVkgPSAnc3RpY2ttYW5fc3RyaWtlX3NhdmVfdjEnO1xuXG5leHBvcnQgZnVuY3Rpb24gY3JlYXRlRGVmYXVsdFNhdmUoKTogUGxheWVyU2F2ZURhdGEge1xuICBjb25zdCB1cGdyYWRlcyA9IHt9IGFzIFJlY29yZDxXZWFwb25JZCwgV2VhcG9uVXBncmFkZUxldmVscz47XG4gIGNvbnN0IHNraW5zID0ge30gYXMgUmVjb3JkPFdlYXBvbklkLCAndGFjdGljYWxfYmxhY2snPjtcbiAgZm9yIChjb25zdCB3IG9mIFdFQVBPTl9MSVNUKSB7XG4gICAgdXBncmFkZXNbdy5pZF0gPSBjcmVhdGVEZWZhdWx0VXBncmFkZXMoKTtcbiAgICBza2luc1t3LmlkXSA9ICd0YWN0aWNhbF9ibGFjayc7XG4gIH1cbiAgcmV0dXJuIHtcbiAgICBzY2hlbWFWZXJzaW9uOiAxLFxuICAgIHBsYXllck5hbWU6ICdTVFJJS0VSLTAxJyxcbiAgICBwbGF5ZXJJZDogJ09QLScgKyBNYXRoLmZsb29yKDEwMDAgKyBNYXRoLnJhbmRvbSgpICogOTAwMCksXG4gICAgbGV2ZWw6IDEsXG4gICAgeHA6IDAsXG4gICAgY29pbnM6IDI1MCxcbiAgICBwYXJ0czogMTUsXG4gICAgY2FtcGFpZ25MZXZlbDogMSxcbiAgICB0b3RhbEtpbGxzOiAwLFxuICAgIHRvdGFsSGVhZHNob3RzOiAwLFxuICAgIGJvc3NWaWN0b3JpZXM6IDAsXG4gICAgdW5sb2NrZWRXZWFwb25zOiBbJ3Bpc3RvbCcsICdhc3NhdWx0X3JpZmxlJ10sXG4gICAgZXF1aXBwZWRXZWFwb246ICdhc3NhdWx0X3JpZmxlJyxcbiAgICB3ZWFwb25VcGdyYWRlczogdXBncmFkZXMsXG4gICAgdW5sb2NrZWRTa2luczogWyd0YWN0aWNhbF9ibGFjayddLFxuICAgIHdlYXBvblNraW5zOiBza2lucyxcbiAgICBzb2xkaWVyOiB7XG4gICAgICBib2R5Q29sb3I6IDB4MTExMzE4LFxuICAgICAgaGVsbWV0U3R5bGU6ICd0YWN0aWNhbCcsXG4gICAgICBoZWxtZXRDb2xvcjogMHgyZjZjYjAsXG4gICAgICB2ZXN0Q29sb3I6IDB4MmEzMTNjLFxuICAgICAgaGFzVmVzdDogdHJ1ZSxcbiAgICB9LFxuICAgIGxhc3REYWlseUNsYWltOiAnJyxcbiAgICBkYWlseVN0cmVhazogMCxcbiAgICBzZXR0aW5nczoge1xuICAgICAgZ3JhcGhpY3M6ICdoaWdoJyxcbiAgICAgIGZwc0NhcDogNjAsXG4gICAgICBiZ21Wb2x1bWU6IDAuNDUsXG4gICAgICBzZnhWb2x1bWU6IDAuNzUsXG4gICAgICB2aWJyYXRpb246IHRydWUsXG4gICAgICBzZW5zaXRpdml0eTogMS4wLFxuICAgIH0sXG4gIH07XG59XG5cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBsb2FkUGxheWVyU2F2ZSgpOiBQcm9taXNlPFBsYXllclNhdmVEYXRhPiB7XG4gIGNvbnN0IGRlZiA9IGNyZWF0ZURlZmF1bHRTYXZlKCk7XG4gIGNvbnN0IHJhdyA9IGF3YWl0IGxvYWRTdGF0ZTxQYXJ0aWFsPFBsYXllclNhdmVEYXRhPiB8IG51bGw+KFNBVkVfS0VZLCBudWxsKTtcbiAgaWYgKCFyYXcgfHwgdHlwZW9mIHJhdyAhPT0gJ29iamVjdCcpIHJldHVybiBkZWY7XG5cbiAgY29uc3QgbWVyZ2VkOiBQbGF5ZXJTYXZlRGF0YSA9IHtcbiAgICAuLi5kZWYsXG4gICAgLi4ucmF3LFxuICAgIGxldmVsOiBOdW1iZXIuaXNGaW5pdGUocmF3LmxldmVsKSAmJiAocmF3LmxldmVsIGFzIG51bWJlcikgPj0gMSA/IChyYXcubGV2ZWwgYXMgbnVtYmVyKSA6IGRlZi5sZXZlbCxcbiAgICB4cDogTnVtYmVyLmlzRmluaXRlKHJhdy54cCkgPyAocmF3LnhwIGFzIG51bWJlcikgOiBkZWYueHAsXG4gICAgY29pbnM6IE51bWJlci5pc0Zpbml0ZShyYXcuY29pbnMpID8gKHJhdy5jb2lucyBhcyBudW1iZXIpIDogZGVmLmNvaW5zLFxuICAgIHBhcnRzOiBOdW1iZXIuaXNGaW5pdGUocmF3LnBhcnRzKSA/IChyYXcucGFydHMgYXMgbnVtYmVyKSA6IGRlZi5wYXJ0cyxcbiAgICBjYW1wYWlnbkxldmVsOiBOdW1iZXIuaXNGaW5pdGUocmF3LmNhbXBhaWduTGV2ZWwpICYmIChyYXcuY2FtcGFpZ25MZXZlbCBhcyBudW1iZXIpID49IDEgPyAocmF3LmNhbXBhaWduTGV2ZWwgYXMgbnVtYmVyKSA6IDEsXG4gICAgdW5sb2NrZWRXZWFwb25zOiBBcnJheS5pc0FycmF5KHJhdy51bmxvY2tlZFdlYXBvbnMpICYmIHJhdy51bmxvY2tlZFdlYXBvbnMubGVuZ3RoID4gMCA/IHJhdy51bmxvY2tlZFdlYXBvbnMgOiBkZWYudW5sb2NrZWRXZWFwb25zLFxuICAgIHVubG9ja2VkU2tpbnM6IEFycmF5LmlzQXJyYXkocmF3LnVubG9ja2VkU2tpbnMpICYmIHJhdy51bmxvY2tlZFNraW5zLmxlbmd0aCA+IDAgPyByYXcudW5sb2NrZWRTa2lucyA6IGRlZi51bmxvY2tlZFNraW5zLFxuICAgIHdlYXBvblVwZ3JhZGVzOiB7IC4uLmRlZi53ZWFwb25VcGdyYWRlcywgLi4uKHJhdy53ZWFwb25VcGdyYWRlcyB8fCB7fSkgfSxcbiAgICB3ZWFwb25Ta2luczogeyAuLi5kZWYud2VhcG9uU2tpbnMsIC4uLihyYXcud2VhcG9uU2tpbnMgfHwge30pIH0sXG4gICAgc29sZGllcjogeyAuLi5kZWYuc29sZGllciwgLi4uKHJhdy5zb2xkaWVyIHx8IHt9KSB9LFxuICAgIHNldHRpbmdzOiB7IC4uLmRlZi5zZXR0aW5ncywgLi4uKHJhdy5zZXR0aW5ncyB8fCB7fSkgfSxcbiAgfTtcbiAgcmV0dXJuIG1lcmdlZDtcbn1cblxuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIHBlcnNpc3RQbGF5ZXJTYXZlKGRhdGE6IFBsYXllclNhdmVEYXRhKTogUHJvbWlzZTx2b2lkPiB7XG4gIGF3YWl0IHNhdmVTdGF0ZShTQVZFX0tFWSwgZGF0YSk7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiB4cEZvck5leHRMZXZlbChsZXZlbDogbnVtYmVyKTogbnVtYmVyIHtcbiAgcmV0dXJuIE1hdGgucm91bmQoMTIwICsgbGV2ZWwgKiA4NSArIGxldmVsICogbGV2ZWwgKiAxMik7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBhZGRQbGF5ZXJYcChzYXZlOiBQbGF5ZXJTYXZlRGF0YSwgYW1vdW50OiBudW1iZXIpOiBib29sZWFuIHtcbiAgc2F2ZS54cCArPSBhbW91bnQ7XG4gIGxldCBsZXZlbGVkVXAgPSBmYWxzZTtcbiAgd2hpbGUgKHNhdmUueHAgPj0geHBGb3JOZXh0TGV2ZWwoc2F2ZS5sZXZlbCkpIHtcbiAgICBzYXZlLnhwIC09IHhwRm9yTmV4dExldmVsKHNhdmUubGV2ZWwpO1xuICAgIHNhdmUubGV2ZWwgKz0gMTtcbiAgICBzYXZlLmNvaW5zICs9IDc1ICsgc2F2ZS5sZXZlbCAqIDEwO1xuICAgIHNhdmUucGFydHMgKz0gNDtcbiAgICBsZXZlbGVkVXAgPSB0cnVlO1xuICB9XG4gIHJldHVybiBsZXZlbGVkVXA7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBnZXRQbGF5ZXJSYW5rKGxldmVsOiBudW1iZXIpOiBzdHJpbmcge1xuICBpZiAobGV2ZWwgPj0gNTApIHJldHVybiAnU1VQUkVNRSBDT01NQU5ERVInO1xuICBpZiAobGV2ZWwgPj0gMzUpIHJldHVybiAnVElUQU4gU0xBWUVSJztcbiAgaWYgKGxldmVsID49IDI1KSByZXR1cm4gJ0VMSVRFIENPTE9ORUwnO1xuICBpZiAobGV2ZWwgPj0gMTUpIHJldHVybiAnU1RSSUtFIENBUFRBSU4nO1xuICBpZiAobGV2ZWwgPj0gOCkgcmV0dXJuICdUQUNUSUNBTCBTRVJHRUFOVCc7XG4gIGlmIChsZXZlbCA+PSA0KSByZXR1cm4gJ0ZJRUxEIENPUlBPUkFMJztcbiAgcmV0dXJuICdPUEVSQVRJVkUgUkVDUlVJVCc7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBnZXRCb3NzRm9yTGV2ZWwobGV2ZWw6IG51bWJlcik6IHtcbiAgYXJjaGV0eXBlOiBCb3NzQXJjaGV0eXBlO1xuICBuYW1lOiBzdHJpbmc7XG4gIGhwOiBudW1iZXI7XG4gIGRhbWFnZTogbnVtYmVyO1xuICBzcGVlZDogbnVtYmVyO1xuICBzY2FsZTogbnVtYmVyO1xuICBhY2NlbnRDb2xvcjogbnVtYmVyO1xufSB7XG4gIGNvbnN0IHRpZXIgPSBNYXRoLm1heCgxLCBNYXRoLmZsb29yKGxldmVsIC8gNSkpO1xuICBjb25zdCBzY2FsZU11bHQgPSAxICsgKGxldmVsIC0gNSkgKiAwLjA1NTtcbiAgaWYgKGxldmVsIDw9IDUpIHtcbiAgICByZXR1cm4ge1xuICAgICAgYXJjaGV0eXBlOiAnbWVsZWVfZ2lhbnQnLFxuICAgICAgbmFtZTogJ0lST04gQ1JVU0hFUiAoTUlOSS1CT1NTKScsXG4gICAgICBocDogTWF0aC5yb3VuZCg3NTAgKiBNYXRoLm1heCgxLCBzY2FsZU11bHQpKSxcbiAgICAgIGRhbWFnZTogMjQsXG4gICAgICBzcGVlZDogNS40LFxuICAgICAgc2NhbGU6IDIuMTUsXG4gICAgICBhY2NlbnRDb2xvcjogMHhmZjNiNDcsXG4gICAgfTtcbiAgfVxuICBpZiAobGV2ZWwgPD0gMTApIHtcbiAgICByZXR1cm4ge1xuICAgICAgYXJjaGV0eXBlOiAnZmFzdF9yYW5nZWQnLFxuICAgICAgbmFtZTogJ1BIQU5UT00gU1RBTEtFUiBCT1NTJyxcbiAgICAgIGhwOiBNYXRoLnJvdW5kKDExNTAgKiBzY2FsZU11bHQpLFxuICAgICAgZGFtYWdlOiAyMixcbiAgICAgIHNwZWVkOiA3LjIsXG4gICAgICBzY2FsZTogMi4yNSxcbiAgICAgIGFjY2VudENvbG9yOiAweDM0ZDhmZixcbiAgICB9O1xuICB9XG4gIGlmIChsZXZlbCA8PSAxNSkge1xuICAgIHJldHVybiB7XG4gICAgICBhcmNoZXR5cGU6ICdzaGllbGRfdGl0YW4nLFxuICAgICAgbmFtZTogJ0FFR0lTIFNISUVMRCBUSVRBTicsXG4gICAgICBocDogTWF0aC5yb3VuZCgxNjUwICogc2NhbGVNdWx0KSxcbiAgICAgIGRhbWFnZTogMjgsXG4gICAgICBzcGVlZDogNC44LFxuICAgICAgc2NhbGU6IDIuNDUsXG4gICAgICBhY2NlbnRDb2xvcjogMHhmZjljMmEsXG4gICAgfTtcbiAgfVxuICBpZiAobGV2ZWwgPD0gMjApIHtcbiAgICByZXR1cm4ge1xuICAgICAgYXJjaGV0eXBlOiAnc25pcGVyX2Jvc3MnLFxuICAgICAgbmFtZTogJ0RFQURFWUUgT1ZFUkxPUkQnLFxuICAgICAgaHA6IE1hdGgucm91bmQoMTkwMCAqIHNjYWxlTXVsdCksXG4gICAgICBkYW1hZ2U6IDQyLFxuICAgICAgc3BlZWQ6IDUuOCxcbiAgICAgIHNjYWxlOiAyLjM1LFxuICAgICAgYWNjZW50Q29sb3I6IDB4YzU1ZWZmLFxuICAgIH07XG4gIH1cbiAgaWYgKGxldmVsIDw9IDQwKSB7XG4gICAgcmV0dXJuIHtcbiAgICAgIGFyY2hldHlwZTogJ2hlYXZ5X2Jvc3MnLFxuICAgICAgbmFtZTogYFdBUk1BQ0hJTkUgTUstJHt0aWVyfWAsXG4gICAgICBocDogTWF0aC5yb3VuZCgyNTAwICogc2NhbGVNdWx0KSxcbiAgICAgIGRhbWFnZTogMzQsXG4gICAgICBzcGVlZDogNS4yLFxuICAgICAgc2NhbGU6IDIuNixcbiAgICAgIGFjY2VudENvbG9yOiAweGZmNjIyOSxcbiAgICB9O1xuICB9XG4gIHJldHVybiB7XG4gICAgYXJjaGV0eXBlOiAnZmluYWxfYm9zcycsXG4gICAgbmFtZTogYE9NRUdBIFRJVEFOIExWLiR7bGV2ZWx9YCxcbiAgICBocDogTWF0aC5yb3VuZCgzNjAwICogc2NhbGVNdWx0KSxcbiAgICBkYW1hZ2U6IDQwLFxuICAgIHNwZWVkOiA2LjIsXG4gICAgc2NhbGU6IDIuODUsXG4gICAgYWNjZW50Q29sb3I6IDB4ZmYxZTQyLFxuICB9O1xufVxuIiwgIi8qKlxuICogQGZpbGVvdmVydmlldyBFbmdpbmUtYWdub3N0aWMgV2ViIEF1ZGlvIHBsdW1iaW5nIGZvciBQaWxsb3dmb3J0IFdlYiBnYW1lcy5cbiAqXG4gKiBIYW5kbGVzIGZpcnN0LWdlc3R1cmUgQXVkaW9Db250ZXh0IHVubG9jaywgaWZyYW1lLXNhZmUgYGZldGNoKHN0cmluZylgIGF1ZGlvXG4gKiBsb2FkaW5nLCBsb29waW5nIEJHTSB3aXRoIGNyb3NzZmFkZS9zdG9wLCByYXRlLWxpbWl0ZWQgb25lLXNob3QgU0ZYLCB2b2x1bWVcbiAqIGJ1c2VzLCBhbmQgb3B0aW9uYWwgbXV0ZSBwZXJzaXN0ZW5jZS4gQ29udGFpbnMgbm8gcHJlc2V0IHNvdW5kczsgZXhwb3Nlc1xuICogYGNvbnRleHRgIGFuZCBgc2Z4R2FpbmAvYGJnbUdhaW5gIHNvIGdhbWVzIHdpdGggY3VzdG9tIFdlYiBBdWRpbyBzeW50aHMgY2FuXG4gKiBjb25uZWN0IGludG8gdGhlIHNhbWUgdW5sb2NrZWQsIG11dGUtYXdhcmUgYnVzLlxuICovXG5cbmltcG9ydCB7bG9hZFN0YXRlLCBzYXZlU3RhdGV9IGZyb20gJ0BwaWxsb3dmb3J0L3dlYi1raXQvcGxhdGZvcm0nO1xuXG4vKiogT3B0aW9ucyBmb3IgY3JlYXRlQXVkaW8oKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQXVkaW9PcHRpb25zIHtcbiAgLyoqIEluaXRpYWwgQkdNIGJ1cyBnYWluIGluIFswLCAxXS4gRGVmYXVsdCAwLjUuICovXG4gIGJnbVZvbHVtZT86IG51bWJlcjtcbiAgLyoqIEluaXRpYWwgU0ZYIGJ1cyBnYWluIGluIFswLCAxXS4gRGVmYXVsdCAwLjguICovXG4gIHNmeFZvbHVtZT86IG51bWJlcjtcbiAgLyoqIEluaXRpYWwgbXV0ZSBzdGF0ZSAob3ZlcnJpZGRlbiBpZiBgbXV0ZVN0b3JhZ2VLZXlgIGhhcyBhIHNhdmVkIHZhbHVlKS4gKi9cbiAgbXV0ZWQ/OiBib29sZWFuO1xuICAvKiogV2hlbiBzZXQsIGxvYWRzIGFuZCBwZXJzaXN0cyB0aGUgbXV0ZSBib29sZWFuIHVuZGVyIHRoaXMgc3RvcmFnZSBrZXkuICovXG4gIG11dGVTdG9yYWdlS2V5Pzogc3RyaW5nO1xuICAvKiogRGVmYXVsdCBtaW5pbXVtIG1zIGJldHdlZW4gaWRlbnRpY2FsIFNGWCBwbGF5cy4gRGVmYXVsdCA0MC4gKi9cbiAgZGVmYXVsdFNmeE1pbkdhcE1zPzogbnVtYmVyO1xuICAvKiogVGVzdCBob29rIGZvciBzdXBwbHlpbmcgYSBmYWtlIEF1ZGlvQ29udGV4dC4gKi9cbiAgY3JlYXRlQ29udGV4dD86ICgpID0+IEF1ZGlvQ29udGV4dDtcbiAgLyoqIFRlc3QgaG9vayBmb3IgdGhlIG1vbm90b25pYyBjbG9jayAobXMpLiBEZWZhdWx0cyB0byBgcGVyZm9ybWFuY2Uubm93YC4gKi9cbiAgbm93PzogKCkgPT4gbnVtYmVyO1xufVxuXG4vKiogT3B0aW9ucyBmb3IgcGxheUJnbSgpLiAqL1xuZXhwb3J0IGludGVyZmFjZSBCZ21QbGF5T3B0aW9ucyB7XG4gIGxvb3A/OiBib29sZWFuO1xuICAvKiogUGVyLXRyYWNrIGdhaW4gbXVsdGlwbGllciBpbiBbMCwgMV0uIERlZmF1bHQgMS4gKi9cbiAgdm9sdW1lPzogbnVtYmVyO1xuICAvKiogT3B0aW9uYWwgZmFkZS1pbi9vdXQgZHVyYXRpb24gaW4gbXMuIERlZmF1bHQgMC4gKi9cbiAgZmFkZU1zPzogbnVtYmVyO1xufVxuXG4vKiogT3B0aW9ucyBmb3IgcGxheVNmeCgpLiAqL1xuZXhwb3J0IGludGVyZmFjZSBTZnhQbGF5T3B0aW9ucyB7XG4gIC8qKiBQZXItcGxheSBnYWluIG11bHRpcGxpZXIgaW4gWzAsIDFdLiBEZWZhdWx0IDEuICovXG4gIHZvbHVtZT86IG51bWJlcjtcbiAgLyoqIEJhc2UgcGxheWJhY2sgcmF0ZS4gRGVmYXVsdCAxLiAqL1xuICByYXRlPzogbnVtYmVyO1xuICAvKiogUmFuZG9tIFx1MDBCMSBwbGF5YmFjayByYXRlIHNwcmVhZCAoZS5nLiAwLjA4IFx1MjE5MiBbcmF0ZS0wLjA4LCByYXRlKzAuMDhdKS4gKi9cbiAgaml0dGVyPzogbnVtYmVyO1xuICAvKiogTWluaW11bSBtcyBiZXR3ZWVuIHBsYXlzIG9mIHRoZSBzYW1lIGtleS4gRGVmYXVsdHMgdG8gYGRlZmF1bHRTZnhNaW5HYXBNc2AuICovXG4gIG1pbkdhcE1zPzogbnVtYmVyO1xufVxuXG4vKiogSGFuZGxlIHJldHVybmVkIGJ5IGNyZWF0ZUF1ZGlvKCkuICovXG5leHBvcnQgaW50ZXJmYWNlIEF1ZGlvTWFuYWdlciB7XG4gIC8qKiBVbmxvY2tlZCBBdWRpb0NvbnRleHQgKG51bGwgYmVmb3JlIGZpcnN0IHVubG9jayBvciB3aGVuIHVuc3VwcG9ydGVkKS4gKi9cbiAgcmVhZG9ubHkgY29udGV4dDogQXVkaW9Db250ZXh0IHwgbnVsbDtcbiAgLyoqIEJHTSBnYWluIGJ1cyBmb3IgY3VzdG9tIHJvdXRpbmcuICovXG4gIHJlYWRvbmx5IGJnbUdhaW46IEdhaW5Ob2RlIHwgbnVsbDtcbiAgLyoqIFNGWCBnYWluIGJ1cyBmb3IgY3VzdG9tIFdlYiBBdWRpbyBzeW50aHMuICovXG4gIHJlYWRvbmx5IHNmeEdhaW46IEdhaW5Ob2RlIHwgbnVsbDtcbiAgLyoqIExhemlseSBjcmVhdGVzIGFuZCByZXN1bWVzIHRoZSBBdWRpb0NvbnRleHQ7IHNhZmUgdG8gY2FsbCByZXBlYXRlZGx5LiAqL1xuICB1bmxvY2soKTogUHJvbWlzZTx2b2lkPjtcbiAgLyoqIFByZWxvYWRzIG5hbWVkIGF1ZGlvIFVSTHMgaW4gcGFyYWxsZWw7IG5ldmVyIHJlamVjdHMgb24gbWlzc2luZyBmaWxlcy4gKi9cbiAgbG9hZChcbiAgICB0cmFja3M6IFJlY29yZDxzdHJpbmcsIHN0cmluZyB8IFVSTD4sXG4gICk6IFByb21pc2U8e2xvYWRlZDogc3RyaW5nW107IGZhaWxlZDogc3RyaW5nW119PjtcbiAgLyoqIFBsYXlzIGEgcHJlbG9hZGVkIGtleSBvciBVUkwgYXMgbG9vcGluZyBCR00uICovXG4gIHBsYXlCZ20oa2V5T3JVcmw6IHN0cmluZywgb3B0aW9ucz86IEJnbVBsYXlPcHRpb25zKTogdm9pZDtcbiAgLyoqIFN0b3BzIGFjdGl2ZSBCR00gKHdpdGggb3B0aW9uYWwgZmFkZS1vdXQgaW4gbXMpLiAqL1xuICBzdG9wQmdtKGZhZGVNcz86IG51bWJlcik6IHZvaWQ7XG4gIC8qKiBQbGF5cyBhIHByZWxvYWRlZCBrZXkgb3IgVVJMIGFzIGEgb25lLXNob3QgU0ZYLiAqL1xuICBwbGF5U2Z4KGtleU9yVXJsOiBzdHJpbmcsIG9wdGlvbnM/OiBTZnhQbGF5T3B0aW9ucyk6IHZvaWQ7XG4gIHNldE11dGVkKG11dGVkOiBib29sZWFuKTogdm9pZDtcbiAgdG9nZ2xlTXV0ZSgpOiBib29sZWFuO1xuICBpc011dGVkKCk6IGJvb2xlYW47XG4gIHNldEJnbVZvbHVtZSh2b2x1bWU6IG51bWJlcik6IHZvaWQ7XG4gIHNldFNmeFZvbHVtZSh2b2x1bWU6IG51bWJlcik6IHZvaWQ7XG4gIC8qKiBTdG9wcyBhdWRpbywgcmVtb3ZlcyBnZXN0dXJlIGxpc3RlbmVycywgYW5kIGNsb3NlcyB0aGUgQXVkaW9Db250ZXh0LiAqL1xuICBkaXNwb3NlKCk6IHZvaWQ7XG59XG5cbmZ1bmN0aW9uIGNsYW1wMDEodjogbnVtYmVyKTogbnVtYmVyIHtcbiAgcmV0dXJuIE51bWJlci5pc0Zpbml0ZSh2KSA/IE1hdGgubWluKDEsIE1hdGgubWF4KDAsIHYpKSA6IDA7XG59XG5cbmFzeW5jIGZ1bmN0aW9uIHJlYWRTYXZlZE11dGUoa2V5OiBzdHJpbmcpOiBQcm9taXNlPGJvb2xlYW4gfCBudWxsPiB7XG4gIGNvbnN0IHZhbCA9IGF3YWl0IGxvYWRTdGF0ZTxib29sZWFuIHwgbnVsbD4oa2V5LCBudWxsKTtcbiAgcmV0dXJuIHR5cGVvZiB2YWwgPT09ICdib29sZWFuJyA/IHZhbCA6IG51bGw7XG59XG5cbmZ1bmN0aW9uIHdyaXRlU2F2ZWRNdXRlKGtleTogc3RyaW5nLCBtdXRlZDogYm9vbGVhbik6IHZvaWQge1xuICB2b2lkIHNhdmVTdGF0ZShrZXksIG11dGVkKTtcbn1cblxuLyoqIENyZWF0ZXMgYW4gZW5naW5lLWFnbm9zdGljIFdlYiBBdWRpbyBtYW5hZ2VyIHdpdGggYXV0b21hdGljIGdlc3R1cmUgdW5sb2NrLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGNyZWF0ZUF1ZGlvKG9wdGlvbnM6IEF1ZGlvT3B0aW9ucyA9IHt9KTogQXVkaW9NYW5hZ2VyIHtcbiAgbGV0IGJnbVZvbHVtZSA9IGNsYW1wMDEob3B0aW9ucy5iZ21Wb2x1bWUgPz8gMC41KTtcbiAgbGV0IHNmeFZvbHVtZSA9IGNsYW1wMDEob3B0aW9ucy5zZnhWb2x1bWUgPz8gMC44KTtcbiAgbGV0IG11dGVkID0gQm9vbGVhbihvcHRpb25zLm11dGVkID8/IGZhbHNlKTtcbiAgY29uc3QgbXV0ZVN0b3JhZ2VLZXkgPSBvcHRpb25zLm11dGVTdG9yYWdlS2V5O1xuICBjb25zdCBkZWZhdWx0U2Z4TWluR2FwTXMgPSBNYXRoLm1heCgwLCBvcHRpb25zLmRlZmF1bHRTZnhNaW5HYXBNcyA/PyA0MCk7XG4gIGNvbnN0IG5vdyA9IG9wdGlvbnMubm93ID8/ICgoKSA9PiBwZXJmb3JtYW5jZS5ub3coKSk7XG5cbiAgbGV0IGN0eDogQXVkaW9Db250ZXh0IHwgbnVsbCA9IG51bGw7XG4gIGxldCBtYXN0ZXJHYWluOiBHYWluTm9kZSB8IG51bGwgPSBudWxsO1xuICBsZXQgYmdtR2FpbjogR2Fpbk5vZGUgfCBudWxsID0gbnVsbDtcbiAgbGV0IHNmeEdhaW46IEdhaW5Ob2RlIHwgbnVsbCA9IG51bGw7XG4gIGxldCBkaXNwb3NlZCA9IGZhbHNlO1xuICBsZXQgbXV0ZUV4cGxpY2l0bHlTZXQgPSBmYWxzZTtcblxuICBjb25zdCByYXdCeXRlcyA9IG5ldyBNYXA8c3RyaW5nLCBBcnJheUJ1ZmZlcj4oKTtcbiAgY29uc3QgZGVjb2RlZCA9IG5ldyBNYXA8c3RyaW5nLCBBdWRpb0J1ZmZlcj4oKTtcbiAgY29uc3QgcGVuZGluZ0xvYWRzID0gbmV3IE1hcDxzdHJpbmcsIFByb21pc2U8dm9pZD4+KCk7XG4gIGNvbnN0IHJlZ2lzdGVyZWRLZXlzID0gbmV3IFNldDxzdHJpbmc+KCk7XG4gIGNvbnN0IHBlbmRpbmdEZWNvZGVzID0gbmV3IE1hcDxzdHJpbmcsIFByb21pc2U8QXVkaW9CdWZmZXIgfCBudWxsPj4oKTtcbiAgY29uc3QgbGFzdFNmeEF0ID0gbmV3IE1hcDxzdHJpbmcsIG51bWJlcj4oKTtcblxuICBsZXQgY3VycmVudEJnbToge1xuICAgIGtleTogc3RyaW5nO1xuICAgIHNvdXJjZTogQXVkaW9CdWZmZXJTb3VyY2VOb2RlO1xuICAgIGdhaW46IEdhaW5Ob2RlO1xuICB9IHwgbnVsbCA9IG51bGw7XG4gIGxldCBwZW5kaW5nQmdtOiB7a2V5OiBzdHJpbmc7IG9wdHM6IEJnbVBsYXlPcHRpb25zfSB8IG51bGwgPSBudWxsO1xuICBsZXQgbG9hZGluZ0JnbUtleTogc3RyaW5nIHwgbnVsbCA9IG51bGw7XG4gIGxldCBiZ21HZW5lcmF0aW9uID0gMDtcblxuICBpZiAobXV0ZVN0b3JhZ2VLZXkpIHtcbiAgICB2b2lkIHJlYWRTYXZlZE11dGUobXV0ZVN0b3JhZ2VLZXkpLnRoZW4oKHNhdmVkKSA9PiB7XG4gICAgICBpZiAoIWRpc3Bvc2VkICYmICFtdXRlRXhwbGljaXRseVNldCAmJiBzYXZlZCAhPT0gbnVsbCkge1xuICAgICAgICBtdXRlZCA9IHNhdmVkO1xuICAgICAgICBzeW5jR2FpbnMoKTtcbiAgICAgIH1cbiAgICB9KTtcbiAgfVxuXG4gIGZ1bmN0aW9uIHN5bmNHYWlucygpOiB2b2lkIHtcbiAgICBpZiAobWFzdGVyR2FpbikgbWFzdGVyR2Fpbi5nYWluLnZhbHVlID0gbXV0ZWQgPyAwIDogMTtcbiAgICBpZiAoYmdtR2FpbikgYmdtR2Fpbi5nYWluLnZhbHVlID0gYmdtVm9sdW1lO1xuICAgIGlmIChzZnhHYWluKSBzZnhHYWluLmdhaW4udmFsdWUgPSBzZnhWb2x1bWU7XG4gIH1cblxuICBmdW5jdGlvbiBlbnN1cmVDb250ZXh0KCk6IEF1ZGlvQ29udGV4dCB8IG51bGwge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgaWYgKGN0eCkgcmV0dXJuIGN0eDtcbiAgICBjb25zdCBjdG9yID1cbiAgICAgIG9wdGlvbnMuY3JlYXRlQ29udGV4dCA/P1xuICAgICAgKCgpID0+IHtcbiAgICAgICAgY29uc3QgQXVkaW9DdHggPVxuICAgICAgICAgIGdsb2JhbFRoaXMuQXVkaW9Db250ZXh0ID8/XG4gICAgICAgICAgKGdsb2JhbFRoaXMgYXMge3dlYmtpdEF1ZGlvQ29udGV4dD86IHR5cGVvZiBBdWRpb0NvbnRleHR9KVxuICAgICAgICAgICAgLndlYmtpdEF1ZGlvQ29udGV4dDtcbiAgICAgICAgaWYgKCFBdWRpb0N0eCkgdGhyb3cgbmV3IEVycm9yKCdBdWRpb0NvbnRleHQgdW5hdmFpbGFibGUnKTtcbiAgICAgICAgcmV0dXJuIG5ldyBBdWRpb0N0eCgpO1xuICAgICAgfSk7XG4gICAgdHJ5IHtcbiAgICAgIGN0eCA9IGN0b3IoKTtcbiAgICAgIG1hc3RlckdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgYmdtR2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBzZnhHYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIGJnbUdhaW4uY29ubmVjdChtYXN0ZXJHYWluKTtcbiAgICAgIHNmeEdhaW4uY29ubmVjdChtYXN0ZXJHYWluKTtcbiAgICAgIG1hc3RlckdhaW4uY29ubmVjdChjdHguZGVzdGluYXRpb24pO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgICByZXR1cm4gY3R4O1xuICAgIH0gY2F0Y2gge1xuICAgICAgY3R4ID0gbnVsbDtcbiAgICAgIHJldHVybiBudWxsO1xuICAgIH1cbiAgfVxuXG4gIGFzeW5jIGZ1bmN0aW9uIGZldGNoQnl0ZXModXJsOiBzdHJpbmcgfCBVUkwpOiBQcm9taXNlPEFycmF5QnVmZmVyIHwgbnVsbD4ge1xuICAgIHRyeSB7XG4gICAgICAvLyBQbGFpbiBzdHJpbmcgZmV0Y2goKSB3b3JrcyBpbnNpZGUgdGhlIGJsb2I6IHByZXZpZXcgaWZyYW1lIGJyaWRnZS5cbiAgICAgIGNvbnN0IHJlcyA9IGF3YWl0IGZldGNoKFN0cmluZyh1cmwpKTtcbiAgICAgIGlmICghcmVzLm9rKSByZXR1cm4gbnVsbDtcbiAgICAgIHJldHVybiBhd2FpdCByZXMuYXJyYXlCdWZmZXIoKTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIHJldHVybiBudWxsO1xuICAgIH1cbiAgfVxuXG4gIGFzeW5jIGZ1bmN0aW9uIHJlc29sdmVCdWZmZXIoa2V5T3JVcmw6IHN0cmluZyk6IFByb21pc2U8QXVkaW9CdWZmZXIgfCBudWxsPiB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICBjb25zdCBjYWNoZWQgPSBkZWNvZGVkLmdldChrZXlPclVybCk7XG4gICAgaWYgKGNhY2hlZCkgcmV0dXJuIGNhY2hlZDtcbiAgICBjb25zdCBpbmZsaWdodCA9IHBlbmRpbmdEZWNvZGVzLmdldChrZXlPclVybCk7XG4gICAgaWYgKGluZmxpZ2h0KSByZXR1cm4gaW5mbGlnaHQ7XG5cbiAgICBjb25zdCB0YXNrID0gKGFzeW5jICgpID0+IHtcbiAgICAgIHRyeSB7XG4gICAgICAgIGNvbnN0IHBlbmRpbmdMb2FkID0gcGVuZGluZ0xvYWRzLmdldChrZXlPclVybCk7XG4gICAgICAgIGlmIChwZW5kaW5nTG9hZCkge1xuICAgICAgICAgIGF3YWl0IHBlbmRpbmdMb2FkO1xuICAgICAgICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgICAgICAgY29uc3QgYWZ0ZXJMb2FkID0gZGVjb2RlZC5nZXQoa2V5T3JVcmwpO1xuICAgICAgICAgIGlmIChhZnRlckxvYWQpIHJldHVybiBhZnRlckxvYWQ7XG4gICAgICAgIH1cbiAgICAgICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgICAgIGlmICghYXVkaW9DdHgpIHJldHVybiBudWxsO1xuICAgICAgICBsZXQgYnl0ZXMgPSByYXdCeXRlcy5nZXQoa2V5T3JVcmwpO1xuICAgICAgICBpZiAoIWJ5dGVzKSB7XG4gICAgICAgICAgaWYgKHJlZ2lzdGVyZWRLZXlzLmhhcyhrZXlPclVybCkpIHJldHVybiBudWxsO1xuICAgICAgICAgIGNvbnN0IGZldGNoZWQgPSBhd2FpdCBmZXRjaEJ5dGVzKGtleU9yVXJsKTtcbiAgICAgICAgICBpZiAoIWZldGNoZWQgfHwgZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgICAgICAgIGJ5dGVzID0gZmV0Y2hlZDtcbiAgICAgICAgfVxuICAgICAgICAvLyBTbGljZSBzbyBkZWNvZGVBdWRpb0RhdGEgZGV0YWNoaW5nIHRoZSBidWZmZXIgZG9lcyBub3QgY29ycnVwdCBjYWNoZS5cbiAgICAgICAgY29uc3QgYnVmID0gYXdhaXQgYXVkaW9DdHguZGVjb2RlQXVkaW9EYXRhKGJ5dGVzLnNsaWNlKDApKTtcbiAgICAgICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICAgICAgcmF3Qnl0ZXMuZGVsZXRlKGtleU9yVXJsKTtcbiAgICAgICAgZGVjb2RlZC5zZXQoa2V5T3JVcmwsIGJ1Zik7XG4gICAgICAgIHJldHVybiBidWY7XG4gICAgICB9IGNhdGNoIHtcbiAgICAgICAgcmF3Qnl0ZXMuZGVsZXRlKGtleU9yVXJsKTtcbiAgICAgICAgcmV0dXJuIG51bGw7XG4gICAgICB9IGZpbmFsbHkge1xuICAgICAgICBwZW5kaW5nRGVjb2Rlcy5kZWxldGUoa2V5T3JVcmwpO1xuICAgICAgfVxuICAgIH0pKCk7XG4gICAgcGVuZGluZ0RlY29kZXMuc2V0KGtleU9yVXJsLCB0YXNrKTtcbiAgICByZXR1cm4gdGFzaztcbiAgfVxuXG4gIGZ1bmN0aW9uIHN0b3BCZ20oZmFkZU1zID0gMCk6IHZvaWQge1xuICAgIGJnbUdlbmVyYXRpb24rKztcbiAgICBwZW5kaW5nQmdtID0gbnVsbDtcbiAgICBsb2FkaW5nQmdtS2V5ID0gbnVsbDtcbiAgICBpZiAoIWN1cnJlbnRCZ20pIHJldHVybjtcbiAgICBjb25zdCBhY3RpdmUgPSBjdXJyZW50QmdtO1xuICAgIGN1cnJlbnRCZ20gPSBudWxsO1xuICAgIHRyeSB7XG4gICAgICBpZiAoZmFkZU1zID4gMCAmJiBjdHggJiYgYWN0aXZlLmdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSkge1xuICAgICAgICBjb25zdCB0ID0gY3R4LmN1cnJlbnRUaW1lO1xuICAgICAgICBhY3RpdmUuZ2Fpbi5nYWluLmNhbmNlbFNjaGVkdWxlZFZhbHVlcz8uKHQpO1xuICAgICAgICBhY3RpdmUuZ2Fpbi5nYWluLnNldFZhbHVlQXRUaW1lPy4oYWN0aXZlLmdhaW4uZ2Fpbi52YWx1ZSwgdCk7XG4gICAgICAgIGFjdGl2ZS5nYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUoMCwgdCArIGZhZGVNcyAvIDEwMDApO1xuICAgICAgICBhY3RpdmUuc291cmNlLnN0b3AodCArIGZhZGVNcyAvIDEwMDApO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgYWN0aXZlLnNvdXJjZS5zdG9wKCk7XG4gICAgICB9XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBTb3VyY2UgbWF5IGFscmVhZHkgaGF2ZSBlbmRlZC5cbiAgICB9XG4gIH1cblxuICBmdW5jdGlvbiBzdGFydEJnbU5vdyhrZXk6IHN0cmluZywgb3B0czogQmdtUGxheU9wdGlvbnMsIGdlbjogbnVtYmVyKTogdm9pZCB7XG4gICAgbG9hZGluZ0JnbUtleSA9IGtleTtcbiAgICB2b2lkIHJlc29sdmVCdWZmZXIoa2V5KS50aGVuKChidWZmZXIpID0+IHtcbiAgICAgIGlmIChnZW4gPT09IGJnbUdlbmVyYXRpb24gJiYgbG9hZGluZ0JnbUtleSA9PT0ga2V5KSB7XG4gICAgICAgIGxvYWRpbmdCZ21LZXkgPSBudWxsO1xuICAgICAgfVxuICAgICAgaWYgKGRpc3Bvc2VkIHx8IGdlbiAhPT0gYmdtR2VuZXJhdGlvbiB8fCAhYnVmZmVyIHx8ICFjdHggfHwgIWJnbUdhaW4pIHtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgICAgaWYgKGN0eC5zdGF0ZSA9PT0gJ3N1c3BlbmRlZCcpIHtcbiAgICAgICAgcGVuZGluZ0JnbSA9IHtrZXksIG9wdHN9O1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgICBjb25zdCBzb3VyY2UgPSBjdHguY3JlYXRlQnVmZmVyU291cmNlKCk7XG4gICAgICBjb25zdCBnYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIGNvbnN0IHRhcmdldFZvbCA9IGNsYW1wMDEob3B0cy52b2x1bWUgPz8gMSk7XG4gICAgICBzb3VyY2UuYnVmZmVyID0gYnVmZmVyO1xuICAgICAgc291cmNlLmxvb3AgPSBvcHRzLmxvb3AgPz8gdHJ1ZTtcbiAgICAgIHNvdXJjZS5jb25uZWN0KGdhaW4pO1xuICAgICAgZ2Fpbi5jb25uZWN0KGJnbUdhaW4pO1xuICAgICAgY29uc3QgZmFkZU1zID0gTWF0aC5tYXgoMCwgb3B0cy5mYWRlTXMgPz8gMCk7XG4gICAgICBpZiAoZmFkZU1zID4gMCAmJiBnYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUpIHtcbiAgICAgICAgY29uc3QgdCA9IGN0eC5jdXJyZW50VGltZTtcbiAgICAgICAgZ2Fpbi5nYWluLnNldFZhbHVlQXRUaW1lPy4oMCwgdCk7XG4gICAgICAgIGdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSh0YXJnZXRWb2wsIHQgKyBmYWRlTXMgLyAxMDAwKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGdhaW4uZ2Fpbi52YWx1ZSA9IHRhcmdldFZvbDtcbiAgICAgIH1cbiAgICAgIHNvdXJjZS5vbmVuZGVkID0gKCkgPT4ge1xuICAgICAgICBpZiAoY3VycmVudEJnbT8uc291cmNlID09PSBzb3VyY2UpIHtcbiAgICAgICAgICBjdXJyZW50QmdtID0gbnVsbDtcbiAgICAgICAgfVxuICAgICAgfTtcbiAgICAgIHNvdXJjZS5zdGFydCgpO1xuICAgICAgY3VycmVudEJnbSA9IHtrZXksIHNvdXJjZSwgZ2Fpbn07XG4gICAgfSk7XG4gIH1cblxuICBmdW5jdGlvbiBwbGF5QmdtKGtleU9yVXJsOiBzdHJpbmcsIG9wdHM6IEJnbVBsYXlPcHRpb25zID0ge30pOiB2b2lkIHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybjtcbiAgICBpZiAoY3VycmVudEJnbT8ua2V5ID09PSBrZXlPclVybCB8fCBsb2FkaW5nQmdtS2V5ID09PSBrZXlPclVybCkgcmV0dXJuO1xuICAgIHN0b3BCZ20ob3B0cy5mYWRlTXMgPz8gMCk7XG4gICAgY29uc3QgZ2VuID0gKytiZ21HZW5lcmF0aW9uO1xuICAgIGNvbnN0IGF1ZGlvQ3R4ID0gZW5zdXJlQ29udGV4dCgpO1xuICAgIGlmICghYXVkaW9DdHggfHwgYXVkaW9DdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnKSB7XG4gICAgICBwZW5kaW5nQmdtID0ge2tleToga2V5T3JVcmwsIG9wdHN9O1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBzdGFydEJnbU5vdyhrZXlPclVybCwgb3B0cywgZ2VuKTtcbiAgfVxuXG4gIGFzeW5jIGZ1bmN0aW9uIHVubG9jaygpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybjtcbiAgICBjb25zdCBhdWRpb0N0eCA9IGVuc3VyZUNvbnRleHQoKTtcbiAgICBpZiAoIWF1ZGlvQ3R4KSByZXR1cm47XG4gICAgaWYgKGF1ZGlvQ3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJykge1xuICAgICAgdHJ5IHtcbiAgICAgICAgYXdhaXQgYXVkaW9DdHgucmVzdW1lKCk7XG4gICAgICB9IGNhdGNoIHtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgIH1cbiAgICBpZiAoYXVkaW9DdHguc3RhdGUgPT09ICdydW5uaW5nJykge1xuICAgICAgYWJvcnQuYWJvcnQoKTtcbiAgICAgIGlmIChwZW5kaW5nQmdtICYmICFkaXNwb3NlZCkge1xuICAgICAgICBjb25zdCB7a2V5LCBvcHRzfSA9IHBlbmRpbmdCZ207XG4gICAgICAgIHBlbmRpbmdCZ20gPSBudWxsO1xuICAgICAgICBzdGFydEJnbU5vdyhrZXksIG9wdHMsIGJnbUdlbmVyYXRpb24pO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIGNvbnN0IGFib3J0ID0gbmV3IEFib3J0Q29udHJvbGxlcigpO1xuICBjb25zdCB3aW4gPSAoZ2xvYmFsVGhpcyBhcyB7d2luZG93PzogV2luZG93fSkud2luZG93O1xuICBpZiAod2luPy5hZGRFdmVudExpc3RlbmVyKSB7XG4gICAgY29uc3Qgb25HZXN0dXJlID0gKCkgPT4ge1xuICAgICAgdm9pZCB1bmxvY2soKTtcbiAgICB9O1xuICAgIHdpbi5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVyZG93bicsIG9uR2VzdHVyZSwge3NpZ25hbDogYWJvcnQuc2lnbmFsfSk7XG4gICAgd2luLmFkZEV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCBvbkdlc3R1cmUsIHtzaWduYWw6IGFib3J0LnNpZ25hbH0pO1xuICB9XG5cbiAgcmV0dXJuIHtcbiAgICBnZXQgY29udGV4dCgpIHtcbiAgICAgIHJldHVybiBjdHg7XG4gICAgfSxcbiAgICBnZXQgYmdtR2FpbigpIHtcbiAgICAgIHJldHVybiBiZ21HYWluO1xuICAgIH0sXG4gICAgZ2V0IHNmeEdhaW4oKSB7XG4gICAgICByZXR1cm4gc2Z4R2FpbjtcbiAgICB9LFxuICAgIHVubG9jayxcbiAgICBhc3luYyBsb2FkKHRyYWNrcykge1xuICAgICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4ge2xvYWRlZDogW10sIGZhaWxlZDogT2JqZWN0LmtleXModHJhY2tzKX07XG4gICAgICBjb25zdCBsb2FkZWQ6IHN0cmluZ1tdID0gW107XG4gICAgICBjb25zdCBmYWlsZWQ6IHN0cmluZ1tdID0gW107XG4gICAgICBhd2FpdCBQcm9taXNlLmFsbChcbiAgICAgICAgT2JqZWN0LmVudHJpZXModHJhY2tzKS5tYXAoKFtrZXksIHVybF0pID0+IHtcbiAgICAgICAgICByZWdpc3RlcmVkS2V5cy5hZGQoa2V5KTtcbiAgICAgICAgICBjb25zdCB0YXNrID0gKGFzeW5jICgpID0+IHtcbiAgICAgICAgICAgIGNvbnN0IGJ5dGVzID0gYXdhaXQgZmV0Y2hCeXRlcyh1cmwpO1xuICAgICAgICAgICAgaWYgKCFieXRlcyB8fCBkaXNwb3NlZCkge1xuICAgICAgICAgICAgICBmYWlsZWQucHVzaChrZXkpO1xuICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICBpZiAoY3R4KSB7XG4gICAgICAgICAgICAgIHRyeSB7XG4gICAgICAgICAgICAgICAgY29uc3QgYnVmID0gYXdhaXQgY3R4LmRlY29kZUF1ZGlvRGF0YShieXRlcy5zbGljZSgwKSk7XG4gICAgICAgICAgICAgICAgaWYgKGRpc3Bvc2VkKSB7XG4gICAgICAgICAgICAgICAgICBmYWlsZWQucHVzaChrZXkpO1xuICAgICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICBkZWNvZGVkLnNldChrZXksIGJ1Zik7XG4gICAgICAgICAgICAgICAgbG9hZGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICAgIH0gY2F0Y2gge1xuICAgICAgICAgICAgICAgIGZhaWxlZC5wdXNoKGtleSk7XG4gICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgICB9XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICByYXdCeXRlcy5zZXQoa2V5LCBieXRlcyk7XG4gICAgICAgICAgICBsb2FkZWQucHVzaChrZXkpO1xuICAgICAgICAgIH0pKCk7XG4gICAgICAgICAgY29uc3QgdHJhY2tlZCA9IHRhc2suZmluYWxseSgoKSA9PiB7XG4gICAgICAgICAgICBpZiAocGVuZGluZ0xvYWRzLmdldChrZXkpID09PSB0cmFja2VkKSB7XG4gICAgICAgICAgICAgIHBlbmRpbmdMb2Fkcy5kZWxldGUoa2V5KTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICB9KTtcbiAgICAgICAgICBwZW5kaW5nTG9hZHMuc2V0KGtleSwgdHJhY2tlZCk7XG4gICAgICAgICAgcmV0dXJuIHRyYWNrZWQ7XG4gICAgICAgIH0pLFxuICAgICAgKTtcbiAgICAgIHJldHVybiB7bG9hZGVkLCBmYWlsZWR9O1xuICAgIH0sXG4gICAgcGxheUJnbSxcbiAgICBzdG9wQmdtLFxuICAgIHBsYXlTZngoa2V5T3JVcmwsIG9wdHMgPSB7fSkge1xuICAgICAgaWYgKGRpc3Bvc2VkIHx8IG11dGVkKSByZXR1cm47XG4gICAgICBjb25zdCBhdWRpb0N0eCA9IGVuc3VyZUNvbnRleHQoKTtcbiAgICAgIGlmICghYXVkaW9DdHggfHwgYXVkaW9DdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnIHx8ICFzZnhHYWluKSByZXR1cm47XG4gICAgICBjb25zdCBtaW5HYXAgPSBvcHRzLm1pbkdhcE1zID8/IGRlZmF1bHRTZnhNaW5HYXBNcztcbiAgICAgIGNvbnN0IHQgPSBub3coKTtcbiAgICAgIGNvbnN0IHByZXYgPSBsYXN0U2Z4QXQuZ2V0KGtleU9yVXJsKTtcbiAgICAgIGlmIChtaW5HYXAgPiAwICYmIHByZXYgIT09IHVuZGVmaW5lZCAmJiB0IC0gcHJldiA8IG1pbkdhcCkgcmV0dXJuO1xuICAgICAgbGFzdFNmeEF0LnNldChrZXlPclVybCwgdCk7XG5cbiAgICAgIHZvaWQgcmVzb2x2ZUJ1ZmZlcihrZXlPclVybCkudGhlbigoYnVmZmVyKSA9PiB7XG4gICAgICAgIGlmIChkaXNwb3NlZCB8fCBtdXRlZCB8fCAhYnVmZmVyIHx8ICFjdHggfHwgIXNmeEdhaW4pIHJldHVybjtcbiAgICAgICAgY29uc3Qgc291cmNlID0gY3R4LmNyZWF0ZUJ1ZmZlclNvdXJjZSgpO1xuICAgICAgICBjb25zdCBnYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgICAgc291cmNlLmJ1ZmZlciA9IGJ1ZmZlcjtcbiAgICAgICAgY29uc3QgYmFzZVJhdGUgPSBvcHRzLnJhdGUgPz8gMTtcbiAgICAgICAgY29uc3Qgaml0dGVyID0gb3B0cy5qaXR0ZXIgPz8gMDtcbiAgICAgICAgaWYgKHNvdXJjZS5wbGF5YmFja1JhdGUpIHtcbiAgICAgICAgICBzb3VyY2UucGxheWJhY2tSYXRlLnZhbHVlID1cbiAgICAgICAgICAgIGppdHRlciA+IDBcbiAgICAgICAgICAgICAgPyBNYXRoLm1heCgwLjI1LCBiYXNlUmF0ZSArIChNYXRoLnJhbmRvbSgpICogMiAtIDEpICogaml0dGVyKVxuICAgICAgICAgICAgICA6IGJhc2VSYXRlO1xuICAgICAgICB9XG4gICAgICAgIGdhaW4uZ2Fpbi52YWx1ZSA9IGNsYW1wMDEob3B0cy52b2x1bWUgPz8gMSk7XG4gICAgICAgIHNvdXJjZS5jb25uZWN0KGdhaW4pO1xuICAgICAgICBnYWluLmNvbm5lY3Qoc2Z4R2Fpbik7XG4gICAgICAgIHNvdXJjZS5zdGFydCgpO1xuICAgICAgfSk7XG4gICAgfSxcbiAgICBzZXRNdXRlZChuZXh0KSB7XG4gICAgICBtdXRlRXhwbGljaXRseVNldCA9IHRydWU7XG4gICAgICBtdXRlZCA9IEJvb2xlYW4obmV4dCk7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICAgIGlmIChtdXRlU3RvcmFnZUtleSkgd3JpdGVTYXZlZE11dGUobXV0ZVN0b3JhZ2VLZXksIG11dGVkKTtcbiAgICB9LFxuICAgIHRvZ2dsZU11dGUoKSB7XG4gICAgICBtdXRlRXhwbGljaXRseVNldCA9IHRydWU7XG4gICAgICBtdXRlZCA9ICFtdXRlZDtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgICAgaWYgKG11dGVTdG9yYWdlS2V5KSB3cml0ZVNhdmVkTXV0ZShtdXRlU3RvcmFnZUtleSwgbXV0ZWQpO1xuICAgICAgcmV0dXJuIG11dGVkO1xuICAgIH0sXG4gICAgaXNNdXRlZDogKCkgPT4gbXV0ZWQsXG4gICAgc2V0QmdtVm9sdW1lKHZvbHVtZSkge1xuICAgICAgYmdtVm9sdW1lID0gY2xhbXAwMSh2b2x1bWUpO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgfSxcbiAgICBzZXRTZnhWb2x1bWUodm9sdW1lKSB7XG4gICAgICBzZnhWb2x1bWUgPSBjbGFtcDAxKHZvbHVtZSk7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICB9LFxuICAgIGRpc3Bvc2UoKSB7XG4gICAgICBkaXNwb3NlZCA9IHRydWU7XG4gICAgICBzdG9wQmdtKCk7XG4gICAgICBhYm9ydC5hYm9ydCgpO1xuICAgICAgY29uc3QgdG9DbG9zZSA9IGN0eDtcbiAgICAgIGN0eCA9IG51bGw7XG4gICAgICBtYXN0ZXJHYWluID0gbnVsbDtcbiAgICAgIGJnbUdhaW4gPSBudWxsO1xuICAgICAgc2Z4R2FpbiA9IG51bGw7XG4gICAgICB2b2lkIHRvQ2xvc2U/LmNsb3NlPy4oKS5jYXRjaCgoKSA9PiB7fSk7XG4gICAgfSxcbiAgfTtcbn1cbiIsICJpbXBvcnQgeyBjcmVhdGVBdWRpbywgdHlwZSBBdWRpb01hbmFnZXIgfSBmcm9tICdAcGlsbG93Zm9ydC93ZWIta2l0L2F1ZGlvJztcbmltcG9ydCB0eXBlIHsgV2VhcG9uSWQgfSBmcm9tICcuLi90eXBlcyc7XG5cbmV4cG9ydCBjbGFzcyBTb3VuZEVuZ2luZSB7XG4gIHB1YmxpYyByZWFkb25seSBtYW5hZ2VyOiBBdWRpb01hbmFnZXI7XG4gIHByaXZhdGUgbm9pc2VCdWZmZXI6IEF1ZGlvQnVmZmVyIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgY3VycmVudEJnbTogc3RyaW5nIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgbG9hZGVkID0gZmFsc2U7XG5cbiAgY29uc3RydWN0b3IoKSB7XG4gICAgdGhpcy5tYW5hZ2VyID0gY3JlYXRlQXVkaW8oe1xuICAgICAgYmdtVm9sdW1lOiAwLjQsXG4gICAgICBzZnhWb2x1bWU6IDAuNzUsXG4gICAgICBtdXRlU3RvcmFnZUtleTogJ3N0aWNrbWFuX3N0cmlrZV9tdXRlZCcsXG4gICAgICBkZWZhdWx0U2Z4TWluR2FwTXM6IDI1LFxuICAgIH0pO1xuICB9XG5cbiAgcHVibGljIGFzeW5jIHByZWxvYWQoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgaWYgKHRoaXMubG9hZGVkKSByZXR1cm47XG4gICAgdGhpcy5sb2FkZWQgPSB0cnVlO1xuICAgIGF3YWl0IHRoaXMubWFuYWdlci5sb2FkKHtcbiAgICAgIG1lbnU6ICdhc3NldHMvYXVkaW8vYmdtX21lbnUubXAzJyxcbiAgICAgIGNvbWJhdDogJ2Fzc2V0cy9hdWRpby9iZ21fY29tYmF0Lm1wMycsXG4gICAgfSk7XG4gIH1cblxuICBwdWJsaWMgdW5sb2NrKCk6IHZvaWQge1xuICAgIHRoaXMubWFuYWdlci51bmxvY2soKTtcbiAgICB0aGlzLmVuc3VyZU5vaXNlQnVmZmVyKCk7XG4gIH1cblxuICBwdWJsaWMgcGxheUJnbSh0cmFjazogJ21lbnUnIHwgJ2NvbWJhdCcpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5jdXJyZW50QmdtID09PSB0cmFjaykgcmV0dXJuO1xuICAgIHRoaXMuY3VycmVudEJnbSA9IHRyYWNrO1xuICAgIHRoaXMubWFuYWdlci5wbGF5QmdtKHRyYWNrLCB7IGxvb3A6IHRydWUsIGZhZGVNczogNDUwIH0pO1xuICB9XG5cbiAgcHVibGljIHNldFZvbHVtZXMoYmdtOiBudW1iZXIsIHNmeDogbnVtYmVyKTogdm9pZCB7XG4gICAgdGhpcy5tYW5hZ2VyLnNldEJnbVZvbHVtZShiZ20pO1xuICAgIHRoaXMubWFuYWdlci5zZXRTZnhWb2x1bWUoc2Z4KTtcbiAgfVxuXG4gIHB1YmxpYyB0b2dnbGVNdXRlKCk6IGJvb2xlYW4ge1xuICAgIHJldHVybiB0aGlzLm1hbmFnZXIudG9nZ2xlTXV0ZSgpO1xuICB9XG5cbiAgcHVibGljIGlzTXV0ZWQoKTogYm9vbGVhbiB7XG4gICAgcmV0dXJuIHRoaXMubWFuYWdlci5pc011dGVkKCk7XG4gIH1cblxuICBwcml2YXRlIGVuc3VyZU5vaXNlQnVmZmVyKCk6IEF1ZGlvQnVmZmVyIHwgbnVsbCB7XG4gICAgY29uc3QgY3R4ID0gdGhpcy5tYW5hZ2VyLmNvbnRleHQ7XG4gICAgaWYgKCFjdHgpIHJldHVybiBudWxsO1xuICAgIGlmICh0aGlzLm5vaXNlQnVmZmVyKSByZXR1cm4gdGhpcy5ub2lzZUJ1ZmZlcjtcbiAgICBjb25zdCBsZW4gPSBNYXRoLmZsb29yKGN0eC5zYW1wbGVSYXRlICogMS4yKTtcbiAgICBjb25zdCBidWYgPSBjdHguY3JlYXRlQnVmZmVyKDEsIGxlbiwgY3R4LnNhbXBsZVJhdGUpO1xuICAgIGNvbnN0IGRhdGEgPSBidWYuZ2V0Q2hhbm5lbERhdGEoMCk7XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCBsZW47IGkrKykge1xuICAgICAgZGF0YVtpXSA9IE1hdGgucmFuZG9tKCkgKiAyIC0gMTtcbiAgICB9XG4gICAgdGhpcy5ub2lzZUJ1ZmZlciA9IGJ1ZjtcbiAgICByZXR1cm4gYnVmO1xuICB9XG5cbiAgcHVibGljIHBsYXlTaG90KHdlYXBvbklkOiBXZWFwb25JZCwgdm9sdW1lU2NhbGUgPSAxLjApOiB2b2lkIHtcbiAgICBjb25zdCBjdHggPSB0aGlzLm1hbmFnZXIuY29udGV4dDtcbiAgICBjb25zdCBvdXQgPSB0aGlzLm1hbmFnZXIuc2Z4R2FpbjtcbiAgICBpZiAoIWN0eCB8fCAhb3V0IHx8IHRoaXMubWFuYWdlci5pc011dGVkKCkpIHJldHVybjtcbiAgICBjb25zdCBub2lzZSA9IHRoaXMuZW5zdXJlTm9pc2VCdWZmZXIoKTtcbiAgICBpZiAoIW5vaXNlKSByZXR1cm47XG5cbiAgICBjb25zdCBub3cgPSBjdHguY3VycmVudFRpbWU7XG4gICAgY29uc3QgbWFzdGVyID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICBtYXN0ZXIuZ2Fpbi5zZXRWYWx1ZUF0VGltZSgwLjQ1ICogdm9sdW1lU2NhbGUsIG5vdyk7XG4gICAgbWFzdGVyLmNvbm5lY3Qob3V0KTtcblxuICAgIGlmICh3ZWFwb25JZCA9PT0gJ3BsYXNtYV9yaWZsZScpIHtcbiAgICAgIGNvbnN0IG9zYyA9IGN0eC5jcmVhdGVPc2NpbGxhdG9yKCk7XG4gICAgICBvc2MudHlwZSA9ICdzYXd0b290aCc7XG4gICAgICBvc2MuZnJlcXVlbmN5LnNldFZhbHVlQXRUaW1lKDk4MCwgbm93KTtcbiAgICAgIG9zYy5mcmVxdWVuY3kuZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgxNjAsIG5vdyArIDAuMTYpO1xuICAgICAgY29uc3QgZyA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBnLmdhaW4uc2V0VmFsdWVBdFRpbWUoMC41NSwgbm93KTtcbiAgICAgIGcuZ2Fpbi5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDAuMDAxLCBub3cgKyAwLjE4KTtcbiAgICAgIG9zYy5jb25uZWN0KGcpLmNvbm5lY3QobWFzdGVyKTtcbiAgICAgIG9zYy5zdGFydChub3cpO1xuICAgICAgb3NjLnN0b3Aobm93ICsgMC4xOSk7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgLy8gTGF5ZXJlZCBndW5maXJlOiBmaWx0ZXJlZCBub2lzZSBidXJzdCArIGxvdyBwdW5jaCBvc2NpbGxhdG9yXG4gICAgY29uc3QgcHJvZmlsZXM6IFJlY29yZDxXZWFwb25JZCwgeyBmcmVxOiBudW1iZXI7IHE6IG51bWJlcjsgZHVyOiBudW1iZXI7IHB1bmNoOiBudW1iZXI7IGdhaW46IG51bWJlciB9PiA9IHtcbiAgICAgIHBpc3RvbDogeyBmcmVxOiAxNDAwLCBxOiAxLjEsIGR1cjogMC4xMiwgcHVuY2g6IDE1MCwgZ2FpbjogMC43IH0sXG4gICAgICBhc3NhdWx0X3JpZmxlOiB7IGZyZXE6IDExNTAsIHE6IDAuOSwgZHVyOiAwLjE1LCBwdW5jaDogMTMwLCBnYWluOiAwLjg1IH0sXG4gICAgICBzbWc6IHsgZnJlcTogMTc1MCwgcTogMS4zLCBkdXI6IDAuMDksIHB1bmNoOiAxNzUsIGdhaW46IDAuNjUgfSxcbiAgICAgIHNob3RndW46IHsgZnJlcTogNjIwLCBxOiAwLjYsIGR1cjogMC4yOCwgcHVuY2g6IDg1LCBnYWluOiAxLjIgfSxcbiAgICAgIHNuaXBlcjogeyBmcmVxOiA4ODAsIHE6IDAuNywgZHVyOiAwLjM0LCBwdW5jaDogNzIsIGdhaW46IDEuMjUgfSxcbiAgICAgIGxtZzogeyBmcmVxOiA5NTAsIHE6IDAuOCwgZHVyOiAwLjE3LCBwdW5jaDogMTEyLCBnYWluOiAwLjkyIH0sXG4gICAgICBwbGFzbWFfcmlmbGU6IHsgZnJlcTogMTIwMCwgcTogMS4wLCBkdXI6IDAuMTUsIHB1bmNoOiAxNTAsIGdhaW46IDAuOCB9LFxuICAgIH07XG4gICAgY29uc3QgcCA9IHByb2ZpbGVzW3dlYXBvbklkXTtcblxuICAgIGNvbnN0IHNyYyA9IGN0eC5jcmVhdGVCdWZmZXJTb3VyY2UoKTtcbiAgICBzcmMuYnVmZmVyID0gbm9pc2U7XG4gICAgY29uc3QgZmlsdGVyID0gY3R4LmNyZWF0ZUJpcXVhZEZpbHRlcigpO1xuICAgIGZpbHRlci50eXBlID0gJ2JhbmRwYXNzJztcbiAgICBmaWx0ZXIuZnJlcXVlbmN5LnNldFZhbHVlQXRUaW1lKHAuZnJlcSAqICgwLjk0ICsgTWF0aC5yYW5kb20oKSAqIDAuMTIpLCBub3cpO1xuICAgIGZpbHRlci5RLnNldFZhbHVlQXRUaW1lKHAucSwgbm93KTtcbiAgICBjb25zdCBuZyA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgbmcuZ2Fpbi5zZXRWYWx1ZUF0VGltZShwLmdhaW4sIG5vdyk7XG4gICAgbmcuZ2Fpbi5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDAuMDAxLCBub3cgKyBwLmR1cik7XG4gICAgc3JjLmNvbm5lY3QoZmlsdGVyKS5jb25uZWN0KG5nKS5jb25uZWN0KG1hc3Rlcik7XG4gICAgc3JjLnN0YXJ0KG5vdyk7XG4gICAgc3JjLnN0b3Aobm93ICsgcC5kdXIgKyAwLjAyKTtcblxuICAgIGNvbnN0IG9zYyA9IGN0eC5jcmVhdGVPc2NpbGxhdG9yKCk7XG4gICAgb3NjLnR5cGUgPSAndHJpYW5nbGUnO1xuICAgIG9zYy5mcmVxdWVuY3kuc2V0VmFsdWVBdFRpbWUocC5wdW5jaCwgbm93KTtcbiAgICBvc2MuZnJlcXVlbmN5LmV4cG9uZW50aWFsUmFtcFRvVmFsdWVBdFRpbWUoMzQsIG5vdyArIDAuMDkpO1xuICAgIGNvbnN0IG9nID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICBvZy5nYWluLnNldFZhbHVlQXRUaW1lKDAuNjUgKiBwLmdhaW4sIG5vdyk7XG4gICAgb2cuZ2Fpbi5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDAuMDAxLCBub3cgKyAwLjEpO1xuICAgIG9zYy5jb25uZWN0KG9nKS5jb25uZWN0KG1hc3Rlcik7XG4gICAgb3NjLnN0YXJ0KG5vdyk7XG4gICAgb3NjLnN0b3Aobm93ICsgMC4xMSk7XG4gIH1cblxuICBwdWJsaWMgcGxheUhpdChoZWFkc2hvdDogYm9vbGVhbik6IHZvaWQge1xuICAgIGNvbnN0IGN0eCA9IHRoaXMubWFuYWdlci5jb250ZXh0O1xuICAgIGNvbnN0IG91dCA9IHRoaXMubWFuYWdlci5zZnhHYWluO1xuICAgIGlmICghY3R4IHx8ICFvdXQgfHwgdGhpcy5tYW5hZ2VyLmlzTXV0ZWQoKSkgcmV0dXJuO1xuICAgIGNvbnN0IG5vdyA9IGN0eC5jdXJyZW50VGltZTtcblxuICAgIGNvbnN0IG9zYyA9IGN0eC5jcmVhdGVPc2NpbGxhdG9yKCk7XG4gICAgY29uc3QgZyA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgaWYgKGhlYWRzaG90KSB7XG4gICAgICBvc2MudHlwZSA9ICdzaW5lJztcbiAgICAgIG9zYy5mcmVxdWVuY3kuc2V0VmFsdWVBdFRpbWUoMTE4MCwgbm93KTtcbiAgICAgIG9zYy5mcmVxdWVuY3kuZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgyMjAwLCBub3cgKyAwLjA2KTtcbiAgICAgIGcuZ2Fpbi5zZXRWYWx1ZUF0VGltZSgwLjQyLCBub3cpO1xuICAgICAgZy5nYWluLmV4cG9uZW50aWFsUmFtcFRvVmFsdWVBdFRpbWUoMC4wMDEsIG5vdyArIDAuMjQpO1xuICAgICAgb3NjLmNvbm5lY3QoZykuY29ubmVjdChvdXQpO1xuICAgICAgb3NjLnN0YXJ0KG5vdyk7XG4gICAgICBvc2Muc3RvcChub3cgKyAwLjI1KTtcblxuICAgICAgLy8gU2xvdy1tbyBiYXNzIGRyb3AgdGh1bXBcbiAgICAgIGNvbnN0IHN1YiA9IGN0eC5jcmVhdGVPc2NpbGxhdG9yKCk7XG4gICAgICBzdWIudHlwZSA9ICdzaW5lJztcbiAgICAgIHN1Yi5mcmVxdWVuY3kuc2V0VmFsdWVBdFRpbWUoMTI1LCBub3cpO1xuICAgICAgc3ViLmZyZXF1ZW5jeS5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDM2LCBub3cgKyAwLjMyKTtcbiAgICAgIGNvbnN0IHNnID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIHNnLmdhaW4uc2V0VmFsdWVBdFRpbWUoMC40NSwgbm93KTtcbiAgICAgIHNnLmdhaW4uZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgwLjAwMSwgbm93ICsgMC4zNCk7XG4gICAgICBzdWIuY29ubmVjdChzZykuY29ubmVjdChvdXQpO1xuICAgICAgc3ViLnN0YXJ0KG5vdyk7XG4gICAgICBzdWIuc3RvcChub3cgKyAwLjM1KTtcbiAgICB9IGVsc2Uge1xuICAgICAgb3NjLnR5cGUgPSAndHJpYW5nbGUnO1xuICAgICAgb3NjLmZyZXF1ZW5jeS5zZXRWYWx1ZUF0VGltZSg3NjAsIG5vdyk7XG4gICAgICBvc2MuZnJlcXVlbmN5LmV4cG9uZW50aWFsUmFtcFRvVmFsdWVBdFRpbWUoNDIwLCBub3cgKyAwLjA0NSk7XG4gICAgICBnLmdhaW4uc2V0VmFsdWVBdFRpbWUoMC4yNCwgbm93KTtcbiAgICAgIGcuZ2Fpbi5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDAuMDAxLCBub3cgKyAwLjA1NSk7XG4gICAgICBvc2MuY29ubmVjdChnKS5jb25uZWN0KG91dCk7XG4gICAgICBvc2Muc3RhcnQobm93KTtcbiAgICAgIG9zYy5zdG9wKG5vdyArIDAuMDYpO1xuICAgIH1cbiAgfVxuXG4gIHB1YmxpYyBwbGF5UmVsb2FkKCk6IHZvaWQge1xuICAgIGNvbnN0IGN0eCA9IHRoaXMubWFuYWdlci5jb250ZXh0O1xuICAgIGNvbnN0IG91dCA9IHRoaXMubWFuYWdlci5zZnhHYWluO1xuICAgIGlmICghY3R4IHx8ICFvdXQgfHwgdGhpcy5tYW5hZ2VyLmlzTXV0ZWQoKSkgcmV0dXJuO1xuICAgIGNvbnN0IG5vdyA9IGN0eC5jdXJyZW50VGltZTtcbiAgICBmb3IgKGNvbnN0IG9mZnNldCBvZiBbMCwgMC4yNF0pIHtcbiAgICAgIGNvbnN0IG9zYyA9IGN0eC5jcmVhdGVPc2NpbGxhdG9yKCk7XG4gICAgICBvc2MudHlwZSA9ICdzcXVhcmUnO1xuICAgICAgb3NjLmZyZXF1ZW5jeS5zZXRWYWx1ZUF0VGltZShvZmZzZXQgPT09IDAgPyA0ODAgOiA3MjAsIG5vdyArIG9mZnNldCk7XG4gICAgICBvc2MuZnJlcXVlbmN5LmV4cG9uZW50aWFsUmFtcFRvVmFsdWVBdFRpbWUoMjIwLCBub3cgKyBvZmZzZXQgKyAwLjA1KTtcbiAgICAgIGNvbnN0IGcgPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgZy5nYWluLnNldFZhbHVlQXRUaW1lKDAuMTgsIG5vdyArIG9mZnNldCk7XG4gICAgICBnLmdhaW4uZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgwLjAwMSwgbm93ICsgb2Zmc2V0ICsgMC4wNik7XG4gICAgICBvc2MuY29ubmVjdChnKS5jb25uZWN0KG91dCk7XG4gICAgICBvc2Muc3RhcnQobm93ICsgb2Zmc2V0KTtcbiAgICAgIG9zYy5zdG9wKG5vdyArIG9mZnNldCArIDAuMDcpO1xuICAgIH1cbiAgfVxuXG4gIHB1YmxpYyBwbGF5RXhwbG9zaW9uKCk6IHZvaWQge1xuICAgIGNvbnN0IGN0eCA9IHRoaXMubWFuYWdlci5jb250ZXh0O1xuICAgIGNvbnN0IG91dCA9IHRoaXMubWFuYWdlci5zZnhHYWluO1xuICAgIGlmICghY3R4IHx8ICFvdXQgfHwgdGhpcy5tYW5hZ2VyLmlzTXV0ZWQoKSkgcmV0dXJuO1xuICAgIGNvbnN0IG5vaXNlID0gdGhpcy5lbnN1cmVOb2lzZUJ1ZmZlcigpO1xuICAgIGlmICghbm9pc2UpIHJldHVybjtcbiAgICBjb25zdCBub3cgPSBjdHguY3VycmVudFRpbWU7XG5cbiAgICBjb25zdCBzcmMgPSBjdHguY3JlYXRlQnVmZmVyU291cmNlKCk7XG4gICAgc3JjLmJ1ZmZlciA9IG5vaXNlO1xuICAgIGNvbnN0IGZsdCA9IGN0eC5jcmVhdGVCaXF1YWRGaWx0ZXIoKTtcbiAgICBmbHQudHlwZSA9ICdsb3dwYXNzJztcbiAgICBmbHQuZnJlcXVlbmN5LnNldFZhbHVlQXRUaW1lKDQyMCwgbm93KTtcbiAgICBmbHQuZnJlcXVlbmN5LmV4cG9uZW50aWFsUmFtcFRvVmFsdWVBdFRpbWUoNjAsIG5vdyArIDAuNyk7XG4gICAgY29uc3QgZyA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgZy5nYWluLnNldFZhbHVlQXRUaW1lKDAuODUsIG5vdyk7XG4gICAgZy5nYWluLmV4cG9uZW50aWFsUmFtcFRvVmFsdWVBdFRpbWUoMC4wMDEsIG5vdyArIDAuNzUpO1xuICAgIHNyYy5jb25uZWN0KGZsdCkuY29ubmVjdChnKS5jb25uZWN0KG91dCk7XG4gICAgc3JjLnN0YXJ0KG5vdyk7XG4gICAgc3JjLnN0b3Aobm93ICsgMC43OCk7XG5cbiAgICBjb25zdCBzdWIgPSBjdHguY3JlYXRlT3NjaWxsYXRvcigpO1xuICAgIHN1Yi50eXBlID0gJ3NpbmUnO1xuICAgIHN1Yi5mcmVxdWVuY3kuc2V0VmFsdWVBdFRpbWUoOTUsIG5vdyk7XG4gICAgc3ViLmZyZXF1ZW5jeS5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDI0LCBub3cgKyAwLjU1KTtcbiAgICBjb25zdCBzZyA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgc2cuZ2Fpbi5zZXRWYWx1ZUF0VGltZSgwLjc1LCBub3cpO1xuICAgIHNnLmdhaW4uZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgwLjAwMSwgbm93ICsgMC41OCk7XG4gICAgc3ViLmNvbm5lY3Qoc2cpLmNvbm5lY3Qob3V0KTtcbiAgICBzdWIuc3RhcnQobm93KTtcbiAgICBzdWIuc3RvcChub3cgKyAwLjYpO1xuICB9XG5cbiAgcHVibGljIHBsYXlCb3NzUm9hcigpOiB2b2lkIHtcbiAgICBjb25zdCBjdHggPSB0aGlzLm1hbmFnZXIuY29udGV4dDtcbiAgICBjb25zdCBvdXQgPSB0aGlzLm1hbmFnZXIuc2Z4R2FpbjtcbiAgICBpZiAoIWN0eCB8fCAhb3V0IHx8IHRoaXMubWFuYWdlci5pc011dGVkKCkpIHJldHVybjtcbiAgICBjb25zdCBub3cgPSBjdHguY3VycmVudFRpbWU7XG4gICAgY29uc3Qgb3NjID0gY3R4LmNyZWF0ZU9zY2lsbGF0b3IoKTtcbiAgICBvc2MudHlwZSA9ICdzYXd0b290aCc7XG4gICAgb3NjLmZyZXF1ZW5jeS5zZXRWYWx1ZUF0VGltZSgxMTUsIG5vdyk7XG4gICAgb3NjLmZyZXF1ZW5jeS5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSg1Miwgbm93ICsgMC43NSk7XG4gICAgY29uc3QgZmx0ID0gY3R4LmNyZWF0ZUJpcXVhZEZpbHRlcigpO1xuICAgIGZsdC50eXBlID0gJ2xvd3Bhc3MnO1xuICAgIGZsdC5mcmVxdWVuY3kuc2V0VmFsdWVBdFRpbWUoNDIwLCBub3cpO1xuICAgIGNvbnN0IGcgPSBjdHguY3JlYXRlR2FpbigpO1xuICAgIGcuZ2Fpbi5zZXRWYWx1ZUF0VGltZSgwLjQ1LCBub3cpO1xuICAgIGcuZ2Fpbi5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDAuMDAxLCBub3cgKyAwLjgpO1xuICAgIG9zYy5jb25uZWN0KGZsdCkuY29ubmVjdChnKS5jb25uZWN0KG91dCk7XG4gICAgb3NjLnN0YXJ0KG5vdyk7XG4gICAgb3NjLnN0b3Aobm93ICsgMC44Mik7XG4gIH1cblxuICBwdWJsaWMgcGxheVVpQ2xpY2soKTogdm9pZCB7XG4gICAgY29uc3QgY3R4ID0gdGhpcy5tYW5hZ2VyLmNvbnRleHQ7XG4gICAgY29uc3Qgb3V0ID0gdGhpcy5tYW5hZ2VyLnNmeEdhaW47XG4gICAgaWYgKCFjdHggfHwgIW91dCB8fCB0aGlzLm1hbmFnZXIuaXNNdXRlZCgpKSByZXR1cm47XG4gICAgY29uc3Qgbm93ID0gY3R4LmN1cnJlbnRUaW1lO1xuICAgIGNvbnN0IG9zYyA9IGN0eC5jcmVhdGVPc2NpbGxhdG9yKCk7XG4gICAgb3NjLnR5cGUgPSAnc2luZSc7XG4gICAgb3NjLmZyZXF1ZW5jeS5zZXRWYWx1ZUF0VGltZSg2NDAsIG5vdyk7XG4gICAgb3NjLmZyZXF1ZW5jeS5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDkyMCwgbm93ICsgMC4wNCk7XG4gICAgY29uc3QgZyA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgZy5nYWluLnNldFZhbHVlQXRUaW1lKDAuMTQsIG5vdyk7XG4gICAgZy5nYWluLmV4cG9uZW50aWFsUmFtcFRvVmFsdWVBdFRpbWUoMC4wMDEsIG5vdyArIDAuMDUpO1xuICAgIG9zYy5jb25uZWN0KGcpLmNvbm5lY3Qob3V0KTtcbiAgICBvc2Muc3RhcnQobm93KTtcbiAgICBvc2Muc3RvcChub3cgKyAwLjA1NSk7XG4gIH1cblxuICBwdWJsaWMgcGxheVZpY3Rvcnkod29uOiBib29sZWFuKTogdm9pZCB7XG4gICAgY29uc3QgY3R4ID0gdGhpcy5tYW5hZ2VyLmNvbnRleHQ7XG4gICAgY29uc3Qgb3V0ID0gdGhpcy5tYW5hZ2VyLnNmeEdhaW47XG4gICAgaWYgKCFjdHggfHwgIW91dCB8fCB0aGlzLm1hbmFnZXIuaXNNdXRlZCgpKSByZXR1cm47XG4gICAgY29uc3Qgbm93ID0gY3R4LmN1cnJlbnRUaW1lO1xuICAgIGNvbnN0IG5vdGVzID0gd29uID8gWzQ0MCwgNTU0LCA2NTksIDg4MF0gOiBbMzMwLCAyOTQsIDI0NywgMTk2XTtcbiAgICBub3Rlcy5mb3JFYWNoKChmcmVxLCBpKSA9PiB7XG4gICAgICBjb25zdCBvc2MgPSBjdHguY3JlYXRlT3NjaWxsYXRvcigpO1xuICAgICAgb3NjLnR5cGUgPSAndHJpYW5nbGUnO1xuICAgICAgb3NjLmZyZXF1ZW5jeS5zZXRWYWx1ZUF0VGltZShmcmVxLCBub3cgKyBpICogMC4xMSk7XG4gICAgICBjb25zdCBnID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIGcuZ2Fpbi5zZXRWYWx1ZUF0VGltZSgwLjIyLCBub3cgKyBpICogMC4xMSk7XG4gICAgICBnLmdhaW4uZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgwLjAwMSwgbm93ICsgaSAqIDAuMTEgKyAwLjI1KTtcbiAgICAgIG9zYy5jb25uZWN0KGcpLmNvbm5lY3Qob3V0KTtcbiAgICAgIG9zYy5zdGFydChub3cgKyBpICogMC4xMSk7XG4gICAgICBvc2Muc3RvcChub3cgKyBpICogMC4xMSArIDAuMjYpO1xuICAgIH0pO1xuICB9XG59XG4iLCAiaW1wb3J0ICogYXMgVEhSRUUgZnJvbSAndGhyZWUnO1xuaW1wb3J0IHsgR0xURkxvYWRlciB9IGZyb20gJ3RocmVlL2FkZG9ucy9sb2FkZXJzL0dMVEZMb2FkZXIuanMnO1xuaW1wb3J0IHR5cGUgeyBTa2luSWQsIFdlYXBvbklkIH0gZnJvbSAnLi4vdHlwZXMnO1xuaW1wb3J0IHsgU0tJTlNfQllfSUQgfSBmcm9tICcuLi9kYXRhL3dlYXBvbnMnO1xuXG5leHBvcnQgY2xhc3MgQXNzZXRMaWJyYXJ5IHtcbiAgcHJpdmF0ZSByZWFkb25seSBnbHRmTG9hZGVyID0gbmV3IEdMVEZMb2FkZXIoKTtcbiAgcHJpdmF0ZSByZWFkb25seSB0ZXhMb2FkZXIgPSBuZXcgVEhSRUUuVGV4dHVyZUxvYWRlcigpO1xuXG4gIHB1YmxpYyBjb25jcmV0ZVRleCE6IFRIUkVFLlRleHR1cmU7XG4gIHB1YmxpYyBncm91bmRUZXghOiBUSFJFRS5UZXh0dXJlO1xuXG4gIHByaXZhdGUgd2VhcG9uUHJvdG90eXBlcyA9IG5ldyBNYXA8c3RyaW5nLCBUSFJFRS5PYmplY3QzRD4oKTtcbiAgcHJpdmF0ZSBnZWFyUHJvdG90eXBlcyA9IG5ldyBNYXA8c3RyaW5nLCBUSFJFRS5PYmplY3QzRD4oKTtcbiAgcHJpdmF0ZSBiYXJyZWxQcm90b3R5cGU6IFRIUkVFLk9iamVjdDNEIHwgbnVsbCA9IG51bGw7XG5cbiAgcHVibGljIGFzeW5jIGxvYWRBbGwob25Qcm9ncmVzcz86IChwY3Q6IG51bWJlciwgbXNnOiBzdHJpbmcpID0+IHZvaWQpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBvblByb2dyZXNzPy4oMjUsICdMT0FESU5HIFRBQ1RJQ0FMIFRFWFRVUkVTLi4uJyk7XG4gICAgY29uc3QgW2NvbmNyZXRlVGV4LCBncm91bmRUZXgsIHdlYXBvbnNHbHRmLCBnZWFyR2x0ZiwgYmFycmVsR2x0Zl0gPSBhd2FpdCBQcm9taXNlLmFsbChbXG4gICAgICB0aGlzLmxvYWRUZXh0dXJlKCdhc3NldHMvdGV4dHVyZXMvY29uY3JldGVfYmxvY2sucG5nJywgMiksXG4gICAgICB0aGlzLmxvYWRUZXh0dXJlKCdhc3NldHMvdGV4dHVyZXMvZ3JvdW5kX3RhY3RpY2FsLnBuZycsIDE2KSxcbiAgICAgIHRoaXMuZ2x0ZkxvYWRlci5sb2FkQXN5bmMoJ2Fzc2V0cy9tb2RlbHMvd2VhcG9ucy5nbGInKSxcbiAgICAgIHRoaXMuZ2x0ZkxvYWRlci5sb2FkQXN5bmMoJ2Fzc2V0cy9tb2RlbHMvZ2Vhci5nbGInKSxcbiAgICAgIHRoaXMuZ2x0ZkxvYWRlci5sb2FkQXN5bmMoJ2Fzc2V0cy9tb2RlbHMvYmFycmVsLmdsYicpLFxuICAgIF0pO1xuXG4gICAgdGhpcy5jb25jcmV0ZVRleCA9IGNvbmNyZXRlVGV4O1xuICAgIHRoaXMuZ3JvdW5kVGV4ID0gZ3JvdW5kVGV4O1xuXG4gICAgb25Qcm9ncmVzcz8uKDYwLCAnQVNTRU1CTElORyAzRCBXRUFQT05TICYgR0VBUi4uLicpO1xuICAgIHdlYXBvbnNHbHRmLnNjZW5lLmNoaWxkcmVuLmZvckVhY2goKGNoaWxkKSA9PiB7XG4gICAgICB0aGlzLmVuYWJsZVNoYWRvd3MoY2hpbGQpO1xuICAgICAgdGhpcy53ZWFwb25Qcm90b3R5cGVzLnNldChjaGlsZC5uYW1lLCBjaGlsZCk7XG4gICAgfSk7XG5cbiAgICBnZWFyR2x0Zi5zY2VuZS5jaGlsZHJlbi5mb3JFYWNoKChjaGlsZCkgPT4ge1xuICAgICAgdGhpcy5lbmFibGVTaGFkb3dzKGNoaWxkKTtcbiAgICAgIHRoaXMuZ2VhclByb3RvdHlwZXMuc2V0KGNoaWxkLm5hbWUsIGNoaWxkKTtcbiAgICB9KTtcblxuICAgIHRoaXMuZW5hYmxlU2hhZG93cyhiYXJyZWxHbHRmLnNjZW5lKTtcbiAgICB0aGlzLmJhcnJlbFByb3RvdHlwZSA9IGJhcnJlbEdsdGYuc2NlbmU7XG4gICAgb25Qcm9ncmVzcz8uKDgwLCAnV0FSTUlORyBVUCBTSEFERVJTLi4uJyk7XG4gIH1cblxuICBwcml2YXRlIGFzeW5jIGxvYWRUZXh0dXJlKHVybDogc3RyaW5nLCByZXBlYXQ6IG51bWJlcik6IFByb21pc2U8VEhSRUUuVGV4dHVyZT4ge1xuICAgIGNvbnN0IHRleCA9IGF3YWl0IHRoaXMudGV4TG9hZGVyLmxvYWRBc3luYyh1cmwpO1xuICAgIHRleC5jb2xvclNwYWNlID0gVEhSRUUuU1JHQkNvbG9yU3BhY2U7XG4gICAgdGV4LndyYXBTID0gVEhSRUUuUmVwZWF0V3JhcHBpbmc7XG4gICAgdGV4LndyYXBUID0gVEhSRUUuUmVwZWF0V3JhcHBpbmc7XG4gICAgdGV4LnJlcGVhdC5zZXQocmVwZWF0LCByZXBlYXQpO1xuICAgIHRleC5hbmlzb3Ryb3B5ID0gNDtcbiAgICByZXR1cm4gdGV4O1xuICB9XG5cbiAgcHJpdmF0ZSBlbmFibGVTaGFkb3dzKHJvb3Q6IFRIUkVFLk9iamVjdDNEKTogdm9pZCB7XG4gICAgcm9vdC50cmF2ZXJzZSgob2JqKSA9PiB7XG4gICAgICBpZiAob2JqIGluc3RhbmNlb2YgVEhSRUUuTWVzaCkge1xuICAgICAgICBvYmouY2FzdFNoYWRvdyA9IHRydWU7XG4gICAgICAgIG9iai5yZWNlaXZlU2hhZG93ID0gdHJ1ZTtcbiAgICAgIH1cbiAgICB9KTtcbiAgfVxuXG4gIHB1YmxpYyBjbG9uZVdlYXBvbih3ZWFwb25JZDogV2VhcG9uSWQsIHNraW5JZDogU2tpbklkID0gJ3RhY3RpY2FsX2JsYWNrJyk6IFRIUkVFLkdyb3VwIHtcbiAgICBjb25zdCBncm91cCA9IG5ldyBUSFJFRS5Hcm91cCgpO1xuICAgIGNvbnN0IHByb3RvID0gdGhpcy53ZWFwb25Qcm90b3R5cGVzLmdldCh3ZWFwb25JZCk7XG4gICAgY29uc3Qgc2tpbiA9IFNLSU5TX0JZX0lEW3NraW5JZF0gfHwgU0tJTlNfQllfSUQudGFjdGljYWxfYmxhY2s7XG5cbiAgICBpZiAocHJvdG8pIHtcbiAgICAgIGNvbnN0IGNsb25lZCA9IHByb3RvLmNsb25lKHRydWUpO1xuICAgICAgY2xvbmVkLnRyYXZlcnNlKChvYmopID0+IHtcbiAgICAgICAgaWYgKG9iaiBpbnN0YW5jZW9mIFRIUkVFLk1lc2gpIHtcbiAgICAgICAgICBjb25zdCBhcHBseVNraW4gPSAobWF0OiBUSFJFRS5NYXRlcmlhbCk6IFRIUkVFLk1hdGVyaWFsID0+IHtcbiAgICAgICAgICAgIGlmIChtYXQgaW5zdGFuY2VvZiBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbCAmJiBtYXQubmFtZSA9PT0gJ1dlYXBvbkJvZHknKSB7XG4gICAgICAgICAgICAgIGNvbnN0IG0gPSBtYXQuY2xvbmUoKTtcbiAgICAgICAgICAgICAgbS5jb2xvci5zZXRIZXgoc2tpbi5jb2xvcik7XG4gICAgICAgICAgICAgIG0ubWV0YWxuZXNzID0gc2tpbi5tZXRhbG5lc3M7XG4gICAgICAgICAgICAgIG0ucm91Z2huZXNzID0gc2tpbi5yb3VnaG5lc3M7XG4gICAgICAgICAgICAgIGlmIChza2luLmVtaXNzaXZlICE9PSB1bmRlZmluZWQpIHtcbiAgICAgICAgICAgICAgICBtLmVtaXNzaXZlLnNldEhleChza2luLmVtaXNzaXZlKTtcbiAgICAgICAgICAgICAgICBtLmVtaXNzaXZlSW50ZW5zaXR5ID0gc2tpbi5lbWlzc2l2ZUludGVuc2l0eSA/PyAwLjY7XG4gICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgcmV0dXJuIG07XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICByZXR1cm4gbWF0O1xuICAgICAgICAgIH07XG4gICAgICAgICAgaWYgKEFycmF5LmlzQXJyYXkob2JqLm1hdGVyaWFsKSkge1xuICAgICAgICAgICAgb2JqLm1hdGVyaWFsID0gb2JqLm1hdGVyaWFsLm1hcChhcHBseVNraW4pO1xuICAgICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICBvYmoubWF0ZXJpYWwgPSBhcHBseVNraW4ob2JqLm1hdGVyaWFsKTtcbiAgICAgICAgICB9XG4gICAgICAgIH1cbiAgICAgIH0pO1xuICAgICAgZ3JvdXAuYWRkKGNsb25lZCk7XG4gICAgfVxuICAgIHJldHVybiBncm91cDtcbiAgfVxuXG4gIHB1YmxpYyBjbG9uZUdlYXIobmFtZTogJ2hlbG1ldCcgfCAndmVzdCcgfCAnYm9zc19zaGllbGQnIHwgJ21lZGtpdCcsIHRpbnRIZXg/OiBudW1iZXIpOiBUSFJFRS5Hcm91cCB7XG4gICAgY29uc3QgZ3JvdXAgPSBuZXcgVEhSRUUuR3JvdXAoKTtcbiAgICBjb25zdCBwcm90byA9IHRoaXMuZ2VhclByb3RvdHlwZXMuZ2V0KG5hbWUpO1xuICAgIGlmIChwcm90bykge1xuICAgICAgY29uc3QgY2xvbmVkID0gcHJvdG8uY2xvbmUodHJ1ZSk7XG4gICAgICBpZiAodGludEhleCAhPT0gdW5kZWZpbmVkKSB7XG4gICAgICAgIGNsb25lZC50cmF2ZXJzZSgob2JqKSA9PiB7XG4gICAgICAgICAgaWYgKG9iaiBpbnN0YW5jZW9mIFRIUkVFLk1lc2ggJiYgb2JqLm1hdGVyaWFsIGluc3RhbmNlb2YgVEhSRUUuTWVzaFN0YW5kYXJkTWF0ZXJpYWwpIHtcbiAgICAgICAgICAgIGlmIChvYmoubWF0ZXJpYWwubmFtZSAhPT0gJ0dlYXJHbG93JyAmJiBvYmoubWF0ZXJpYWwubmFtZSAhPT0gJ01lZFJlZCcpIHtcbiAgICAgICAgICAgICAgY29uc3QgbSA9IG9iai5tYXRlcmlhbC5jbG9uZSgpO1xuICAgICAgICAgICAgICBtLmNvbG9yLnNldEhleCh0aW50SGV4KTtcbiAgICAgICAgICAgICAgb2JqLm1hdGVyaWFsID0gbTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICB9XG4gICAgICAgIH0pO1xuICAgICAgfVxuICAgICAgZ3JvdXAuYWRkKGNsb25lZCk7XG4gICAgfVxuICAgIHJldHVybiBncm91cDtcbiAgfVxuXG4gIHB1YmxpYyBjbG9uZUJhcnJlbCgpOiBUSFJFRS5Hcm91cCB7XG4gICAgY29uc3QgZ3JvdXAgPSBuZXcgVEhSRUUuR3JvdXAoKTtcbiAgICBpZiAodGhpcy5iYXJyZWxQcm90b3R5cGUpIHtcbiAgICAgIGdyb3VwLmFkZCh0aGlzLmJhcnJlbFByb3RvdHlwZS5jbG9uZSh0cnVlKSk7XG4gICAgfVxuICAgIHJldHVybiBncm91cDtcbiAgfVxufVxuIiwgImltcG9ydCAqIGFzIFRIUkVFIGZyb20gJ3RocmVlJztcbmltcG9ydCB0eXBlIHsgSGl0Wm9uZSwgU2tpbklkLCBTb2xkaWVyQ29zbWV0aWMsIFN0aWNrbWFuQW5pbVN0YXRlLCBXZWFwb25JZCB9IGZyb20gJy4uL3R5cGVzJztcbmltcG9ydCB0eXBlIHsgQXNzZXRMaWJyYXJ5IH0gZnJvbSAnLi9hc3NldHMnO1xuXG4vLyBTaGFyZWQgZ2VvbWV0cmllcyBmb3IgemVyby1ibG9hdCBhcnRpY3VsYXRlZCAzRCBzdGlja21lblxuY29uc3QgSEVBRF9HRU8gPSBuZXcgVEhSRUUuU3BoZXJlR2VvbWV0cnkoMC4yNCwgMjAsIDE2KTtcbmNvbnN0IFRPUlNPX0dFTyA9IG5ldyBUSFJFRS5DYXBzdWxlR2VvbWV0cnkoMC4xMjUsIDAuNDYsIDgsIDE0KTtcbmNvbnN0IFVQUEVSX0xJTUJfR0VPID0gbmV3IFRIUkVFLkNhcHN1bGVHZW9tZXRyeSgwLjA3MiwgMC4yNCwgNiwgMTIpO1xuY29uc3QgTE9XRVJfTElNQl9HRU8gPSBuZXcgVEhSRUUuQ2Fwc3VsZUdlb21ldHJ5KDAuMDY1LCAwLjI0LCA2LCAxMik7XG5jb25zdCBKT0lOVF9HRU8gPSBuZXcgVEhSRUUuU3BoZXJlR2VvbWV0cnkoMC4wNzQsIDEwLCA4KTtcbmNvbnN0IEhBTkRfR0VPID0gbmV3IFRIUkVFLlNwaGVyZUdlb21ldHJ5KDAuMDc2LCAxMCwgOCk7XG5jb25zdCBGT09UX0dFTyA9IG5ldyBUSFJFRS5Cb3hHZW9tZXRyeSgwLjEyLCAwLjA4NSwgMC4yNCk7XG5jb25zdCBFWUVfR0VPID0gbmV3IFRIUkVFLkJveEdlb21ldHJ5KDAuMTAsIDAuMDQsIDAuMDQpO1xuY29uc3QgU0hBRE9XX0dFTyA9IG5ldyBUSFJFRS5QbGFuZUdlb21ldHJ5KDEuMTUsIDEuMTUpO1xuU0hBRE9XX0dFTy5yb3RhdGVYKC1NYXRoLlBJIC8gMik7XG5cbmNvbnN0IENPTlRBQ1RfU0hBRE9XX01BVCA9IG5ldyBUSFJFRS5TaGFkZXJNYXRlcmlhbCh7XG4gIHRyYW5zcGFyZW50OiB0cnVlLFxuICBkZXB0aFdyaXRlOiBmYWxzZSxcbiAgcG9seWdvbk9mZnNldDogdHJ1ZSxcbiAgcG9seWdvbk9mZnNldEZhY3RvcjogLTEsXG4gIHVuaWZvcm1zOiB7IHVPcGFjaXR5OiB7IHZhbHVlOiAwLjQ2IH0gfSxcbiAgdmVydGV4U2hhZGVyOiBgXG4gICAgdmFyeWluZyB2ZWMyIHZVdjtcbiAgICB2b2lkIG1haW4oKSB7XG4gICAgICB2VXYgPSB1djtcbiAgICAgIGdsX1Bvc2l0aW9uID0gcHJvamVjdGlvbk1hdHJpeCAqIG1vZGVsVmlld01hdHJpeCAqIHZlYzQocG9zaXRpb24sIDEuMCk7XG4gICAgfVxuICBgLFxuICBmcmFnbWVudFNoYWRlcjogYFxuICAgIHVuaWZvcm0gZmxvYXQgdU9wYWNpdHk7XG4gICAgdmFyeWluZyB2ZWMyIHZVdjtcbiAgICB2b2lkIG1haW4oKSB7XG4gICAgICBmbG9hdCBkID0gbGVuZ3RoKHZVdiAtIDAuNSkgKiAyLjA7XG4gICAgICBmbG9hdCBhbHBoYSA9ICgxLjAgLSBzbW9vdGhzdGVwKDAuMTIsIDEuMCwgZCkpICogdU9wYWNpdHk7XG4gICAgICBnbF9GcmFnQ29sb3IgPSB2ZWM0KDAuMDIsIDAuMDMsIDAuMDYsIGFscGhhKTtcbiAgICB9XG4gIGAsXG59KTtcblxuZXhwb3J0IGludGVyZmFjZSBTdGlja21hbk9wdGlvbnMge1xuICBlbnRpdHlJZDogc3RyaW5nO1xuICBjb3NtZXRpYzogU29sZGllckNvc21ldGljO1xuICBzY2FsZT86IG51bWJlcjtcbiAgaXNCb3NzPzogYm9vbGVhbjtcbiAgYm9zc0FjY2VudENvbG9yPzogbnVtYmVyO1xuICBoYXNTaGllbGQ/OiBib29sZWFuO1xuICBhc3NldHM6IEFzc2V0TGlicmFyeTtcbn1cblxuZXhwb3J0IGNsYXNzIFN0aWNrbWFuUmlnIHtcbiAgcHVibGljIHJlYWRvbmx5IHJvb3QgPSBuZXcgVEhSRUUuR3JvdXAoKTtcbiAgcHVibGljIHJlYWRvbmx5IGJvZHlQaXZvdCA9IG5ldyBUSFJFRS5Hcm91cCgpO1xuICBwdWJsaWMgcmVhZG9ubHkgaGVhZFBpdm90ID0gbmV3IFRIUkVFLkdyb3VwKCk7XG4gIHB1YmxpYyByZWFkb25seSBsZWZ0QXJtUGl2b3QgPSBuZXcgVEhSRUUuR3JvdXAoKTtcbiAgcHVibGljIHJlYWRvbmx5IGxlZnRGb3JlYXJtUGl2b3QgPSBuZXcgVEhSRUUuR3JvdXAoKTtcbiAgcHVibGljIHJlYWRvbmx5IHJpZ2h0QXJtUGl2b3QgPSBuZXcgVEhSRUUuR3JvdXAoKTtcbiAgcHVibGljIHJlYWRvbmx5IHJpZ2h0Rm9yZWFybVBpdm90ID0gbmV3IFRIUkVFLkdyb3VwKCk7XG4gIHB1YmxpYyByZWFkb25seSBsZWZ0TGVnUGl2b3QgPSBuZXcgVEhSRUUuR3JvdXAoKTtcbiAgcHVibGljIHJlYWRvbmx5IGxlZnRTaGluUGl2b3QgPSBuZXcgVEhSRUUuR3JvdXAoKTtcbiAgcHVibGljIHJlYWRvbmx5IHJpZ2h0TGVnUGl2b3QgPSBuZXcgVEhSRUUuR3JvdXAoKTtcbiAgcHVibGljIHJlYWRvbmx5IHJpZ2h0U2hpblBpdm90ID0gbmV3IFRIUkVFLkdyb3VwKCk7XG4gIHB1YmxpYyByZWFkb25seSB3ZWFwb25Nb3VudCA9IG5ldyBUSFJFRS5Hcm91cCgpO1xuICBwdWJsaWMgcmVhZG9ubHkgc2hpZWxkTW91bnQgPSBuZXcgVEhSRUUuR3JvdXAoKTtcblxuICBwdWJsaWMgcmVhZG9ubHkgaGl0TWVzaGVzOiBUSFJFRS5NZXNoW10gPSBbXTtcbiAgcHVibGljIHJlYWRvbmx5IGJvZHlNYXRlcmlhbDogVEhSRUUuTWVzaFBoeXNpY2FsTWF0ZXJpYWw7XG4gIHByaXZhdGUgaGVsbWV0T2JqOiBUSFJFRS5PYmplY3QzRCB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIHZlc3RPYmo6IFRIUkVFLk9iamVjdDNEIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgd2VhcG9uT2JqOiBUSFJFRS5PYmplY3QzRCB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGJvc3NBdXJhOiBUSFJFRS5NZXNoIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgYXNzZXRzOiBBc3NldExpYnJhcnk7XG4gIHByaXZhdGUgZW50aXR5SWQ6IHN0cmluZztcbiAgcHJpdmF0ZSBhbmltVGltZSA9IDA7XG4gIHByaXZhdGUgcmVjb2lsS2ljayA9IDA7XG4gIHByaXZhdGUgaGl0Rmxhc2ggPSAwO1xuICBwcml2YXRlIGRlYXRoUHJvZ3Jlc3MgPSAwO1xuICBwdWJsaWMgcmVhZG9ubHkgc2NhbGU6IG51bWJlcjtcblxuICBjb25zdHJ1Y3RvcihvcHRzOiBTdGlja21hbk9wdGlvbnMpIHtcbiAgICB0aGlzLmFzc2V0cyA9IG9wdHMuYXNzZXRzO1xuICAgIHRoaXMuZW50aXR5SWQgPSBvcHRzLmVudGl0eUlkO1xuICAgIHRoaXMuc2NhbGUgPSBvcHRzLnNjYWxlID8/IDEuMDtcblxuICAgIC8vIEdsb3NzeSBibGFjayBjbGVhcmNvYXQgc3RpY2ttYW4gbWF0ZXJpYWwgbWF0Y2hpbmcgcmVmZXJlbmNlIGFydFxuICAgIHRoaXMuYm9keU1hdGVyaWFsID0gbmV3IFRIUkVFLk1lc2hQaHlzaWNhbE1hdGVyaWFsKHtcbiAgICAgIGNvbG9yOiBvcHRzLmNvc21ldGljLmJvZHlDb2xvcixcbiAgICAgIHJvdWdobmVzczogMC4yLFxuICAgICAgbWV0YWxuZXNzOiAwLjE0LFxuICAgICAgY2xlYXJjb2F0OiAwLjkyLFxuICAgICAgY2xlYXJjb2F0Um91Z2huZXNzOiAwLjEyLFxuICAgICAgZW1pc3NpdmU6IDB4MDAwMDAwLFxuICAgICAgZW1pc3NpdmVJbnRlbnNpdHk6IDAsXG4gICAgfSk7XG5cbiAgICB0aGlzLnJvb3Quc2NhbGUuc2V0U2NhbGFyKHRoaXMuc2NhbGUpO1xuXG4gICAgLy8gQ29udGFjdCBzaGFkb3cgZGVjYWxcbiAgICBjb25zdCBzaGFkb3cgPSBuZXcgVEhSRUUuTWVzaChTSEFET1dfR0VPLCBDT05UQUNUX1NIQURPV19NQVQpO1xuICAgIHNoYWRvdy5wb3NpdGlvbi55ID0gMC4wMjU7XG4gICAgc2hhZG93LnJlbmRlck9yZGVyID0gMTtcbiAgICB0aGlzLnJvb3QuYWRkKHNoYWRvdyk7XG5cbiAgICAvLyBIaXAgLyBwZWx2aXMgcm9vdCBhdCB5ID0gMC44MCBzbyBmZWV0IHRvdWNoIGdyb3VuZCBjbGVhbmx5XG4gICAgdGhpcy5ib2R5UGl2b3QucG9zaXRpb24uc2V0KDAsIDAuODAsIDApO1xuICAgIHRoaXMucm9vdC5hZGQodGhpcy5ib2R5UGl2b3QpO1xuXG4gICAgLy8gVG9yc29cbiAgICBjb25zdCB0b3JzbyA9IHRoaXMubWFrZVBhcnQoVE9SU09fR0VPLCAnYm9keScpO1xuICAgIHRvcnNvLnBvc2l0aW9uLnNldCgwLCAwLjMwLCAwKTtcbiAgICB0aGlzLmJvZHlQaXZvdC5hZGQodG9yc28pO1xuXG4gICAgLy8gSGVhZCBwaXZvdCBhdCB0b3Agb2YgdG9yc29cbiAgICB0aGlzLmhlYWRQaXZvdC5wb3NpdGlvbi5zZXQoMCwgMC43NywgMCk7XG4gICAgdGhpcy5ib2R5UGl2b3QuYWRkKHRoaXMuaGVhZFBpdm90KTtcbiAgICBjb25zdCBoZWFkID0gdGhpcy5tYWtlUGFydChIRUFEX0dFTywgJ2hlYWQnKTtcbiAgICB0aGlzLmhlYWRQaXZvdC5hZGQoaGVhZCk7XG5cbiAgICAvLyBCb3NzIGdsb3dpbmcgbWVuYWNpbmcgZXllcyAmIGdyb3VuZCBhdXJhXG4gICAgaWYgKG9wdHMuaXNCb3NzKSB7XG4gICAgICBjb25zdCBleWVDb2xvciA9IG9wdHMuYm9zc0FjY2VudENvbG9yID8/IDB4ZmYzYjQ3O1xuICAgICAgY29uc3QgZXllTWF0ID0gbmV3IFRIUkVFLk1lc2hTdGFuZGFyZE1hdGVyaWFsKHtcbiAgICAgICAgY29sb3I6IDB4ZmZmZmZmLFxuICAgICAgICBlbWlzc2l2ZTogZXllQ29sb3IsXG4gICAgICAgIGVtaXNzaXZlSW50ZW5zaXR5OiAyLjIsXG4gICAgICAgIHJvdWdobmVzczogMC4xLFxuICAgICAgfSk7XG4gICAgICBjb25zdCBleWVMID0gbmV3IFRIUkVFLk1lc2goRVlFX0dFTywgZXllTWF0KTtcbiAgICAgIGV5ZUwucG9zaXRpb24uc2V0KC0wLjA4NSwgMC4wMiwgLTAuMjEpO1xuICAgICAgZXllTC5yb3RhdGlvbi56ID0gLTAuMjI7XG4gICAgICBjb25zdCBleWVSID0gbmV3IFRIUkVFLk1lc2goRVlFX0dFTywgZXllTWF0KTtcbiAgICAgIGV5ZVIucG9zaXRpb24uc2V0KDAuMDg1LCAwLjAyLCAtMC4yMSk7XG4gICAgICBleWVSLnJvdGF0aW9uLnogPSAwLjIyO1xuICAgICAgdGhpcy5oZWFkUGl2b3QuYWRkKGV5ZUwsIGV5ZVIpO1xuXG4gICAgICBjb25zdCBhdXJhR2VvID0gbmV3IFRIUkVFLlJpbmdHZW9tZXRyeSgwLjY1LCAwLjkyLCAzMik7XG4gICAgICBhdXJhR2VvLnJvdGF0ZVgoLU1hdGguUEkgLyAyKTtcbiAgICAgIGNvbnN0IGF1cmFNYXQgPSBuZXcgVEhSRUUuTWVzaEJhc2ljTWF0ZXJpYWwoe1xuICAgICAgICBjb2xvcjogZXllQ29sb3IsXG4gICAgICAgIHRyYW5zcGFyZW50OiB0cnVlLFxuICAgICAgICBvcGFjaXR5OiAwLjUsXG4gICAgICAgIHNpZGU6IFRIUkVFLkRvdWJsZVNpZGUsXG4gICAgICAgIGRlcHRoV3JpdGU6IGZhbHNlLFxuICAgICAgfSk7XG4gICAgICB0aGlzLmJvc3NBdXJhID0gbmV3IFRIUkVFLk1lc2goYXVyYUdlbywgYXVyYU1hdCk7XG4gICAgICB0aGlzLmJvc3NBdXJhLnBvc2l0aW9uLnkgPSAwLjA1O1xuICAgICAgdGhpcy5yb290LmFkZCh0aGlzLmJvc3NBdXJhKTtcbiAgICB9XG5cbiAgICAvLyBMZWZ0IEFybSAoc2VhbWxlc3Mgc2hvdWxkZXIgLT4gdXBwZXIgLT4gZWxib3cgLT4gbG93ZXIgLT4gaGFuZClcbiAgICB0aGlzLmxlZnRBcm1QaXZvdC5wb3NpdGlvbi5zZXQoLTAuMTgsIDAuNTIsIDApO1xuICAgIHRoaXMuYm9keVBpdm90LmFkZCh0aGlzLmxlZnRBcm1QaXZvdCk7XG4gICAgdGhpcy5sZWZ0QXJtUGl2b3QuYWRkKHRoaXMubWFrZVBhcnQoSk9JTlRfR0VPLCAnYXJtJykpO1xuICAgIGNvbnN0IGxVcHBlciA9IHRoaXMubWFrZVBhcnQoVVBQRVJfTElNQl9HRU8sICdhcm0nKTtcbiAgICBsVXBwZXIucG9zaXRpb24uc2V0KDAsIC0wLjE1LCAwKTtcbiAgICB0aGlzLmxlZnRBcm1QaXZvdC5hZGQobFVwcGVyKTtcblxuICAgIHRoaXMubGVmdEZvcmVhcm1QaXZvdC5wb3NpdGlvbi5zZXQoMCwgLTAuMjksIDApO1xuICAgIHRoaXMubGVmdEFybVBpdm90LmFkZCh0aGlzLmxlZnRGb3JlYXJtUGl2b3QpO1xuICAgIHRoaXMubGVmdEZvcmVhcm1QaXZvdC5hZGQodGhpcy5tYWtlUGFydChKT0lOVF9HRU8sICdhcm0nKSk7XG4gICAgY29uc3QgbExvd2VyID0gdGhpcy5tYWtlUGFydChMT1dFUl9MSU1CX0dFTywgJ2FybScpO1xuICAgIGxMb3dlci5wb3NpdGlvbi5zZXQoMCwgLTAuMTUsIDApO1xuICAgIHRoaXMubGVmdEZvcmVhcm1QaXZvdC5hZGQobExvd2VyKTtcbiAgICBjb25zdCBsSGFuZCA9IHRoaXMubWFrZVBhcnQoSEFORF9HRU8sICdhcm0nKTtcbiAgICBsSGFuZC5wb3NpdGlvbi5zZXQoMCwgLTAuMjksIDApO1xuICAgIHRoaXMubGVmdEZvcmVhcm1QaXZvdC5hZGQobEhhbmQpO1xuXG4gICAgLy8gU2hpZWxkIG1vdW50IG9uIGxlZnQgZm9yZWFybVxuICAgIHRoaXMuc2hpZWxkTW91bnQucG9zaXRpb24uc2V0KC0wLjEyLCAtMC4xOCwgLTAuMTgpO1xuICAgIHRoaXMubGVmdEZvcmVhcm1QaXZvdC5hZGQodGhpcy5zaGllbGRNb3VudCk7XG4gICAgaWYgKG9wdHMuaGFzU2hpZWxkKSB7XG4gICAgICBjb25zdCBzaGllbGQgPSB0aGlzLmFzc2V0cy5jbG9uZUdlYXIoJ2Jvc3Nfc2hpZWxkJyk7XG4gICAgICBzaGllbGQuc2NhbGUuc2V0U2NhbGFyKDAuNjUpO1xuICAgICAgdGhpcy5zaGllbGRNb3VudC5hZGQoc2hpZWxkKTtcbiAgICB9XG5cbiAgICAvLyBSaWdodCBBcm0gKFdlYXBvbiBIYW5kKVxuICAgIHRoaXMucmlnaHRBcm1QaXZvdC5wb3NpdGlvbi5zZXQoMC4xOCwgMC41MiwgMCk7XG4gICAgdGhpcy5ib2R5UGl2b3QuYWRkKHRoaXMucmlnaHRBcm1QaXZvdCk7XG4gICAgdGhpcy5yaWdodEFybVBpdm90LmFkZCh0aGlzLm1ha2VQYXJ0KEpPSU5UX0dFTywgJ2FybScpKTtcbiAgICBjb25zdCByVXBwZXIgPSB0aGlzLm1ha2VQYXJ0KFVQUEVSX0xJTUJfR0VPLCAnYXJtJyk7XG4gICAgclVwcGVyLnBvc2l0aW9uLnNldCgwLCAtMC4xNSwgMCk7XG4gICAgdGhpcy5yaWdodEFybVBpdm90LmFkZChyVXBwZXIpO1xuXG4gICAgdGhpcy5yaWdodEZvcmVhcm1QaXZvdC5wb3NpdGlvbi5zZXQoMCwgLTAuMjksIDApO1xuICAgIHRoaXMucmlnaHRBcm1QaXZvdC5hZGQodGhpcy5yaWdodEZvcmVhcm1QaXZvdCk7XG4gICAgdGhpcy5yaWdodEZvcmVhcm1QaXZvdC5hZGQodGhpcy5tYWtlUGFydChKT0lOVF9HRU8sICdhcm0nKSk7XG4gICAgY29uc3Qgckxvd2VyID0gdGhpcy5tYWtlUGFydChMT1dFUl9MSU1CX0dFTywgJ2FybScpO1xuICAgIHJMb3dlci5wb3NpdGlvbi5zZXQoMCwgLTAuMTUsIDApO1xuICAgIHRoaXMucmlnaHRGb3JlYXJtUGl2b3QuYWRkKHJMb3dlcik7XG4gICAgY29uc3QgckhhbmQgPSB0aGlzLm1ha2VQYXJ0KEhBTkRfR0VPLCAnYXJtJyk7XG4gICAgckhhbmQucG9zaXRpb24uc2V0KDAsIC0wLjI5LCAwKTtcbiAgICB0aGlzLnJpZ2h0Rm9yZWFybVBpdm90LmFkZChySGFuZCk7XG5cbiAgICAvLyBXZWFwb24gTW91bnQgYXR0YWNoZWQgZGlyZWN0bHkgdG8gcmlnaHQgaGFuZFxuICAgIHRoaXMud2VhcG9uTW91bnQucG9zaXRpb24uc2V0KDAsIC0wLjI5LCAtMC4wNCk7XG4gICAgdGhpcy5yaWdodEZvcmVhcm1QaXZvdC5hZGQodGhpcy53ZWFwb25Nb3VudCk7XG5cbiAgICAvLyBMZWZ0IExlZyAoc2VhbWxlc3MgaGlwIC0+IHRoaWdoIC0+IGtuZWUgLT4gc2hpbiAtPiBmb290KVxuICAgIHRoaXMubGVmdExlZ1Bpdm90LnBvc2l0aW9uLnNldCgtMC4xMSwgMC4wNCwgMCk7XG4gICAgdGhpcy5ib2R5UGl2b3QuYWRkKHRoaXMubGVmdExlZ1Bpdm90KTtcbiAgICB0aGlzLmxlZnRMZWdQaXZvdC5hZGQodGhpcy5tYWtlUGFydChKT0lOVF9HRU8sICdsZWcnKSk7XG4gICAgY29uc3QgbFRoaWdoID0gdGhpcy5tYWtlUGFydChVUFBFUl9MSU1CX0dFTywgJ2xlZycpO1xuICAgIGxUaGlnaC5wb3NpdGlvbi5zZXQoMCwgLTAuMTgsIDApO1xuICAgIHRoaXMubGVmdExlZ1Bpdm90LmFkZChsVGhpZ2gpO1xuXG4gICAgdGhpcy5sZWZ0U2hpblBpdm90LnBvc2l0aW9uLnNldCgwLCAtMC4zNiwgMCk7XG4gICAgdGhpcy5sZWZ0TGVnUGl2b3QuYWRkKHRoaXMubGVmdFNoaW5QaXZvdCk7XG4gICAgdGhpcy5sZWZ0U2hpblBpdm90LmFkZCh0aGlzLm1ha2VQYXJ0KEpPSU5UX0dFTywgJ2xlZycpKTtcbiAgICBjb25zdCBsU2hpbiA9IHRoaXMubWFrZVBhcnQoTE9XRVJfTElNQl9HRU8sICdsZWcnKTtcbiAgICBsU2hpbi5wb3NpdGlvbi5zZXQoMCwgLTAuMTgsIDApO1xuICAgIHRoaXMubGVmdFNoaW5QaXZvdC5hZGQobFNoaW4pO1xuICAgIGNvbnN0IGxGb290ID0gdGhpcy5tYWtlUGFydChGT09UX0dFTywgJ2xlZycpO1xuICAgIGxGb290LnBvc2l0aW9uLnNldCgwLCAtMC4zNywgLTAuMDUpO1xuICAgIHRoaXMubGVmdFNoaW5QaXZvdC5hZGQobEZvb3QpO1xuXG4gICAgLy8gUmlnaHQgTGVnXG4gICAgdGhpcy5yaWdodExlZ1Bpdm90LnBvc2l0aW9uLnNldCgwLjExLCAwLjA0LCAwKTtcbiAgICB0aGlzLmJvZHlQaXZvdC5hZGQodGhpcy5yaWdodExlZ1Bpdm90KTtcbiAgICB0aGlzLnJpZ2h0TGVnUGl2b3QuYWRkKHRoaXMubWFrZVBhcnQoSk9JTlRfR0VPLCAnbGVnJykpO1xuICAgIGNvbnN0IHJUaGlnaCA9IHRoaXMubWFrZVBhcnQoVVBQRVJfTElNQl9HRU8sICdsZWcnKTtcbiAgICByVGhpZ2gucG9zaXRpb24uc2V0KDAsIC0wLjE4LCAwKTtcbiAgICB0aGlzLnJpZ2h0TGVnUGl2b3QuYWRkKHJUaGlnaCk7XG5cbiAgICB0aGlzLnJpZ2h0U2hpblBpdm90LnBvc2l0aW9uLnNldCgwLCAtMC4zNiwgMCk7XG4gICAgdGhpcy5yaWdodExlZ1Bpdm90LmFkZCh0aGlzLnJpZ2h0U2hpblBpdm90KTtcbiAgICB0aGlzLnJpZ2h0U2hpblBpdm90LmFkZCh0aGlzLm1ha2VQYXJ0KEpPSU5UX0dFTywgJ2xlZycpKTtcbiAgICBjb25zdCByU2hpbiA9IHRoaXMubWFrZVBhcnQoTE9XRVJfTElNQl9HRU8sICdsZWcnKTtcbiAgICByU2hpbi5wb3NpdGlvbi5zZXQoMCwgLTAuMTgsIDApO1xuICAgIHRoaXMucmlnaHRTaGluUGl2b3QuYWRkKHJTaGluKTtcbiAgICBjb25zdCByRm9vdCA9IHRoaXMubWFrZVBhcnQoRk9PVF9HRU8sICdsZWcnKTtcbiAgICByRm9vdC5wb3NpdGlvbi5zZXQoMCwgLTAuMzcsIC0wLjA1KTtcbiAgICB0aGlzLnJpZ2h0U2hpblBpdm90LmFkZChyRm9vdCk7XG5cbiAgICB0aGlzLmFwcGx5Q29zbWV0aWMob3B0cy5jb3NtZXRpYyk7XG4gIH1cblxuICBwcml2YXRlIG1ha2VQYXJ0KGdlbzogVEhSRUUuQnVmZmVyR2VvbWV0cnksIHpvbmU6IEhpdFpvbmUpOiBUSFJFRS5NZXNoIHtcbiAgICBjb25zdCBtZXNoID0gbmV3IFRIUkVFLk1lc2goZ2VvLCB0aGlzLmJvZHlNYXRlcmlhbCk7XG4gICAgbWVzaC5jYXN0U2hhZG93ID0gdHJ1ZTtcbiAgICBtZXNoLnJlY2VpdmVTaGFkb3cgPSB0cnVlO1xuICAgIG1lc2gudXNlckRhdGEuZW50aXR5SWQgPSB0aGlzLmVudGl0eUlkO1xuICAgIG1lc2gudXNlckRhdGEuaGl0Wm9uZSA9IHpvbmU7XG4gICAgdGhpcy5oaXRNZXNoZXMucHVzaChtZXNoKTtcbiAgICByZXR1cm4gbWVzaDtcbiAgfVxuXG4gIHB1YmxpYyBhcHBseUNvc21ldGljKGNvc21ldGljOiBTb2xkaWVyQ29zbWV0aWMpOiB2b2lkIHtcbiAgICB0aGlzLmJvZHlNYXRlcmlhbC5jb2xvci5zZXRIZXgoY29zbWV0aWMuYm9keUNvbG9yKTtcbiAgICBpZiAodGhpcy5oZWxtZXRPYmopIHtcbiAgICAgIHRoaXMuaGVhZFBpdm90LnJlbW92ZSh0aGlzLmhlbG1ldE9iaik7XG4gICAgICB0aGlzLmhlbG1ldE9iaiA9IG51bGw7XG4gICAgfVxuICAgIGlmIChjb3NtZXRpYy5oZWxtZXRTdHlsZSAhPT0gJ25vbmUnKSB7XG4gICAgICBjb25zdCBoID0gdGhpcy5hc3NldHMuY2xvbmVHZWFyKCdoZWxtZXQnLCBjb3NtZXRpYy5oZWxtZXRDb2xvcik7XG4gICAgICBoLnBvc2l0aW9uLnNldCgwLCAwLjAyLCAwKTtcbiAgICAgIGlmIChjb3NtZXRpYy5oZWxtZXRTdHlsZSA9PT0gJ2hlYXZ5JykgaC5zY2FsZS5zZXQoMS4xMiwgMS4xNSwgMS4xMik7XG4gICAgICB0aGlzLmhlYWRQaXZvdC5hZGQoaCk7XG4gICAgICB0aGlzLmhlbG1ldE9iaiA9IGg7XG4gICAgfVxuXG4gICAgaWYgKHRoaXMudmVzdE9iaikge1xuICAgICAgdGhpcy5ib2R5UGl2b3QucmVtb3ZlKHRoaXMudmVzdE9iaik7XG4gICAgICB0aGlzLnZlc3RPYmogPSBudWxsO1xuICAgIH1cbiAgICBpZiAoY29zbWV0aWMuaGFzVmVzdCkge1xuICAgICAgY29uc3QgdiA9IHRoaXMuYXNzZXRzLmNsb25lR2VhcigndmVzdCcsIGNvc21ldGljLnZlc3RDb2xvcik7XG4gICAgICB2LnBvc2l0aW9uLnNldCgwLCAwLjM0LCAwKTtcbiAgICAgIHRoaXMuYm9keVBpdm90LmFkZCh2KTtcbiAgICAgIHRoaXMudmVzdE9iaiA9IHY7XG4gICAgfVxuICB9XG5cbiAgcHVibGljIGVxdWlwV2VhcG9uKHdlYXBvbklkOiBXZWFwb25JZCwgc2tpbklkOiBTa2luSWQgPSAndGFjdGljYWxfYmxhY2snKTogdm9pZCB7XG4gICAgaWYgKHRoaXMud2VhcG9uT2JqKSB7XG4gICAgICB0aGlzLndlYXBvbk1vdW50LnJlbW92ZSh0aGlzLndlYXBvbk9iaik7XG4gICAgICB0aGlzLndlYXBvbk9iaiA9IG51bGw7XG4gICAgfVxuICAgIGNvbnN0IHcgPSB0aGlzLmFzc2V0cy5jbG9uZVdlYXBvbih3ZWFwb25JZCwgc2tpbklkKTtcbiAgICAvLyBBbGlnbiB3ZWFwb24gYmFycmVsIHN0cmFpZ2h0IGZvcndhcmQgYWxvbmcgYXJtJ3MgLVkgKHdvcmxkIC1aIHdoZW4gYWltZWQpIHdpdGggb3B0aWMgdXByaWdodFxuICAgIHcucm90YXRpb24uc2V0KC1NYXRoLlBJICogMC41LCAwLCAwKTtcbiAgICB3LnBvc2l0aW9uLnNldCgwLCAtMC4wMiwgLTAuMDQpO1xuICAgIHRoaXMud2VhcG9uTW91bnQuYWRkKHcpO1xuICAgIHRoaXMud2VhcG9uT2JqID0gdztcbiAgfVxuXG4gIHB1YmxpYyBnZXRNdXp6bGVXb3JsZFBvc2l0aW9uKHRhcmdldCA9IG5ldyBUSFJFRS5WZWN0b3IzKCkpOiBUSFJFRS5WZWN0b3IzIHtcbiAgICB0aGlzLndlYXBvbk1vdW50LnVwZGF0ZVdvcmxkTWF0cml4KHRydWUsIGZhbHNlKTtcbiAgICB0YXJnZXQuc2V0KDAsIC0wLjYyLCAtMC4wOCk7XG4gICAgcmV0dXJuIHRoaXMud2VhcG9uTW91bnQubG9jYWxUb1dvcmxkKHRhcmdldCk7XG4gIH1cblxuICBwdWJsaWMgZ2V0SGVhZFdvcmxkUG9zaXRpb24odGFyZ2V0ID0gbmV3IFRIUkVFLlZlY3RvcjMoKSk6IFRIUkVFLlZlY3RvcjMge1xuICAgIHRoaXMuaGVhZFBpdm90LnVwZGF0ZVdvcmxkTWF0cml4KHRydWUsIGZhbHNlKTtcbiAgICByZXR1cm4gdGhpcy5oZWFkUGl2b3QuZ2V0V29ybGRQb3NpdGlvbih0YXJnZXQpO1xuICB9XG5cbiAgcHVibGljIHRyaWdnZXJSZWNvaWwoYW1vdW50ID0gMC4yNSk6IHZvaWQge1xuICAgIHRoaXMucmVjb2lsS2ljayA9IE1hdGgubWluKDAuNjUsIHRoaXMucmVjb2lsS2ljayArIGFtb3VudCk7XG4gIH1cblxuICBwdWJsaWMgdHJpZ2dlckhpdEZsYXNoKCk6IHZvaWQge1xuICAgIHRoaXMuaGl0Rmxhc2ggPSAxLjA7XG4gIH1cblxuICBwdWJsaWMgdXBkYXRlQW5pbWF0aW9uKFxuICAgIGR0OiBudW1iZXIsXG4gICAgc3RhdGU6IFN0aWNrbWFuQW5pbVN0YXRlLFxuICAgIG1vdmVTcGVlZFJhdGlvOiBudW1iZXIsXG4gICAgYWltUGl0Y2ggPSAwXG4gICk6IHZvaWQge1xuICAgIHRoaXMuYW5pbVRpbWUgKz0gZHQ7XG4gICAgdGhpcy5yZWNvaWxLaWNrID0gTWF0aC5tYXgoMCwgdGhpcy5yZWNvaWxLaWNrIC0gZHQgKiA0LjUpO1xuXG4gICAgaWYgKHRoaXMuaGl0Rmxhc2ggPiAwKSB7XG4gICAgICB0aGlzLmhpdEZsYXNoID0gTWF0aC5tYXgoMCwgdGhpcy5oaXRGbGFzaCAtIGR0ICogNi41KTtcbiAgICAgIHRoaXMuYm9keU1hdGVyaWFsLmVtaXNzaXZlLnNldEhleCgweGZmMmEzYyk7XG4gICAgICB0aGlzLmJvZHlNYXRlcmlhbC5lbWlzc2l2ZUludGVuc2l0eSA9IHRoaXMuaGl0Rmxhc2ggKiAxLjQ7XG4gICAgfSBlbHNlIGlmICh0aGlzLmJvZHlNYXRlcmlhbC5lbWlzc2l2ZUludGVuc2l0eSAhPT0gMCkge1xuICAgICAgdGhpcy5ib2R5TWF0ZXJpYWwuZW1pc3NpdmVJbnRlbnNpdHkgPSAwO1xuICAgIH1cblxuICAgIGlmICh0aGlzLmJvc3NBdXJhKSB7XG4gICAgICB0aGlzLmJvc3NBdXJhLnJvdGF0aW9uLnogKz0gZHQgKiAxLjI7XG4gICAgICBjb25zdCBwdWxzZSA9IDEgKyBNYXRoLnNpbih0aGlzLmFuaW1UaW1lICogNCkgKiAwLjA4O1xuICAgICAgdGhpcy5ib3NzQXVyYS5zY2FsZS5zZXRTY2FsYXIocHVsc2UpO1xuICAgIH1cblxuICAgIGlmIChzdGF0ZSA9PT0gJ2RlYXRoJykge1xuICAgICAgdGhpcy5kZWF0aFByb2dyZXNzID0gTWF0aC5taW4oMSwgdGhpcy5kZWF0aFByb2dyZXNzICsgZHQgKiAyLjQpO1xuICAgICAgY29uc3QgZWFzZSA9IDEgLSBNYXRoLnBvdygxIC0gdGhpcy5kZWF0aFByb2dyZXNzLCAzKTtcbiAgICAgIHRoaXMuYm9keVBpdm90LnBvc2l0aW9uLnkgPSAwLjgwICogKDEgLSBlYXNlICogMC44Mik7XG4gICAgICB0aGlzLmJvZHlQaXZvdC5yb3RhdGlvbi54ID0gLWVhc2UgKiAoTWF0aC5QSSAqIDAuNDgpO1xuICAgICAgdGhpcy5sZWZ0QXJtUGl2b3Qucm90YXRpb24uc2V0KDAuMyAqIGVhc2UsIDAsIC0wLjkgKiBlYXNlKTtcbiAgICAgIHRoaXMucmlnaHRBcm1QaXZvdC5yb3RhdGlvbi5zZXQoMC4yICogZWFzZSwgMCwgMC44ICogZWFzZSk7XG4gICAgICB0aGlzLmxlZnRMZWdQaXZvdC5yb3RhdGlvbi5zZXQoLTAuMiAqIGVhc2UsIDAsIC0wLjIgKiBlYXNlKTtcbiAgICAgIHRoaXMucmlnaHRMZWdQaXZvdC5yb3RhdGlvbi5zZXQoMC4yICogZWFzZSwgMCwgMC4yICogZWFzZSk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIHRoaXMuZGVhdGhQcm9ncmVzcyA9IDA7XG5cbiAgICBjb25zdCB0ID0gdGhpcy5hbmltVGltZTtcbiAgICBjb25zdCBpc0Nyb3VjaCA9IHN0YXRlID09PSAnY3JvdWNoJyB8fCBzdGF0ZSA9PT0gJ3NsaWRlJztcbiAgICBjb25zdCBiYXNlSGlwWSA9IGlzQ3JvdWNoID8gMC41NiA6IDAuODA7XG4gICAgY29uc3Qgc3RyaWRlRnJlcSA9IHN0YXRlID09PSAnc3ByaW50JyA/IDEyLjUgOiBzdGF0ZSA9PT0gJ3J1bicgPyA5LjUgOiA2LjU7XG4gICAgY29uc3Qgc3RyaWRlQW1wID1cbiAgICAgIHN0YXRlID09PSAnc3ByaW50JyA/IDAuOTUgOiBzdGF0ZSA9PT0gJ3J1bicgPyAwLjcyIDogc3RhdGUgPT09ICd3YWxrJyA/IDAuNDIgOiAwLjA7XG5cbiAgICBjb25zdCBwaGFzZSA9IHQgKiBzdHJpZGVGcmVxO1xuICAgIGNvbnN0IHNpblAgPSBNYXRoLnNpbihwaGFzZSk7XG4gICAgY29uc3QgY29zUCA9IE1hdGguY29zKHBoYXNlKTtcblxuICAgIC8vIFRvcnNvIGJvYiAmIGxlYW5cbiAgICBjb25zdCBib2IgPSBzdHJpZGVBbXAgPiAwID8gTWF0aC5hYnMoc2luUCkgKiAwLjA1NSAqIG1vdmVTcGVlZFJhdGlvIDogTWF0aC5zaW4odCAqIDIuNCkgKiAwLjAxNTtcbiAgICB0aGlzLmJvZHlQaXZvdC5wb3NpdGlvbi55ID0gYmFzZUhpcFkgKyBib2I7XG4gICAgdGhpcy5ib2R5UGl2b3Qucm90YXRpb24ueCA9XG4gICAgICBzdGF0ZSA9PT0gJ3NwcmludCcgPyAtMC4xOCA6IGlzQ3JvdWNoID8gLTAuMjUgOiBzdGF0ZSA9PT0gJ2hpdCcgPyAwLjI0IDogLTAuMDQ7XG4gICAgdGhpcy5ib2R5UGl2b3Qucm90YXRpb24ueSA9IHN0YXRlID09PSAndmljdG9yeScgPyBNYXRoLnNpbih0ICogNCkgKiAwLjI1IDogMDtcblxuICAgIC8vIExlZ3NcbiAgICBpZiAoc3RhdGUgPT09ICdqdW1wJykge1xuICAgICAgdGhpcy5sZWZ0TGVnUGl2b3Qucm90YXRpb24uc2V0KDAuNTUsIDAsIDApO1xuICAgICAgdGhpcy5sZWZ0U2hpblBpdm90LnJvdGF0aW9uLnNldCgtMC43NSwgMCwgMCk7XG4gICAgICB0aGlzLnJpZ2h0TGVnUGl2b3Qucm90YXRpb24uc2V0KC0wLjI1LCAwLCAwKTtcbiAgICAgIHRoaXMucmlnaHRTaGluUGl2b3Qucm90YXRpb24uc2V0KC0wLjU1LCAwLCAwKTtcbiAgICB9IGVsc2UgaWYgKGlzQ3JvdWNoKSB7XG4gICAgICB0aGlzLmxlZnRMZWdQaXZvdC5yb3RhdGlvbi5zZXQoMC43NSArIHNpblAgKiAwLjI1ICogbW92ZVNwZWVkUmF0aW8sIDAsIDApO1xuICAgICAgdGhpcy5sZWZ0U2hpblBpdm90LnJvdGF0aW9uLnNldCgtMS4xNSwgMCwgMCk7XG4gICAgICB0aGlzLnJpZ2h0TGVnUGl2b3Qucm90YXRpb24uc2V0KDAuNzUgLSBzaW5QICogMC4yNSAqIG1vdmVTcGVlZFJhdGlvLCAwLCAwKTtcbiAgICAgIHRoaXMucmlnaHRTaGluUGl2b3Qucm90YXRpb24uc2V0KC0xLjE1LCAwLCAwKTtcbiAgICB9IGVsc2UgaWYgKHN0cmlkZUFtcCA+IDAuMDUpIHtcbiAgICAgIHRoaXMubGVmdExlZ1Bpdm90LnJvdGF0aW9uLnNldChzaW5QICogc3RyaWRlQW1wLCAwLCAwKTtcbiAgICAgIHRoaXMubGVmdFNoaW5QaXZvdC5yb3RhdGlvbi5zZXQoTWF0aC5taW4oMCwgLWNvc1AgKiBzdHJpZGVBbXAgKiAwLjk1IC0gMC4xNSksIDAsIDApO1xuICAgICAgdGhpcy5yaWdodExlZ1Bpdm90LnJvdGF0aW9uLnNldCgtc2luUCAqIHN0cmlkZUFtcCwgMCwgMCk7XG4gICAgICB0aGlzLnJpZ2h0U2hpblBpdm90LnJvdGF0aW9uLnNldChNYXRoLm1pbigwLCBjb3NQICogc3RyaWRlQW1wICogMC45NSAtIDAuMTUpLCAwLCAwKTtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5sZWZ0TGVnUGl2b3Qucm90YXRpb24uc2V0KDAuMDQsIDAsIC0wLjA0KTtcbiAgICAgIHRoaXMubGVmdFNoaW5QaXZvdC5yb3RhdGlvbi5zZXQoLTAuMDYsIDAsIDApO1xuICAgICAgdGhpcy5yaWdodExlZ1Bpdm90LnJvdGF0aW9uLnNldCgtMC4wNCwgMCwgMC4wNCk7XG4gICAgICB0aGlzLnJpZ2h0U2hpblBpdm90LnJvdGF0aW9uLnNldCgtMC4wNiwgMCwgMCk7XG4gICAgfVxuXG4gICAgLy8gQXJtcyAmIFdlYXBvbiBBaW1pbmdcbiAgICBjb25zdCBwaXRjaENsYW1wID0gVEhSRUUuTWF0aFV0aWxzLmNsYW1wKGFpbVBpdGNoLCAtMC43LCAwLjcpO1xuICAgIGlmIChzdGF0ZSA9PT0gJ3ZpY3RvcnknKSB7XG4gICAgICB0aGlzLnJpZ2h0QXJtUGl2b3Qucm90YXRpb24uc2V0KDIuNCArIE1hdGguc2luKHQgKiA3KSAqIDAuMiwgMCwgMC4zNSk7XG4gICAgICB0aGlzLnJpZ2h0Rm9yZWFybVBpdm90LnJvdGF0aW9uLnNldCgwLjMsIDAsIDApO1xuICAgICAgdGhpcy5sZWZ0QXJtUGl2b3Qucm90YXRpb24uc2V0KDIuNCAtIE1hdGguc2luKHQgKiA3KSAqIDAuMiwgMCwgLTAuMzUpO1xuICAgICAgdGhpcy5sZWZ0Rm9yZWFybVBpdm90LnJvdGF0aW9uLnNldCgwLjMsIDAsIDApO1xuICAgIH0gZWxzZSBpZiAoc3RhdGUgPT09ICdyZWxvYWQnKSB7XG4gICAgICB0aGlzLnJpZ2h0QXJtUGl2b3Qucm90YXRpb24uc2V0KDAuOTUgKyBNYXRoLnNpbih0ICogOCkgKiAwLjE1LCAtMC4yNSwgMCk7XG4gICAgICB0aGlzLnJpZ2h0Rm9yZWFybVBpdm90LnJvdGF0aW9uLnNldCgwLjg1LCAwLCAwKTtcbiAgICAgIHRoaXMubGVmdEFybVBpdm90LnJvdGF0aW9uLnNldCgxLjAgKyBNYXRoLmNvcyh0ICogMTApICogMC4zNSwgMC40NSwgMCk7XG4gICAgICB0aGlzLmxlZnRGb3JlYXJtUGl2b3Qucm90YXRpb24uc2V0KDAuOTUsIDAsIDApO1xuICAgIH0gZWxzZSB7XG4gICAgICAvLyBUYWN0aWNhbCB0d28taGFuZGVkIGFpbSBwb3NlXG4gICAgICBjb25zdCBzd2F5ID0gTWF0aC5zaW4odCAqIDIuMikgKiAwLjAyNTtcbiAgICAgIHRoaXMucmlnaHRBcm1QaXZvdC5yb3RhdGlvbi5zZXQoMS4zOCArIHBpdGNoQ2xhbXAgKyB0aGlzLnJlY29pbEtpY2sgKyBzd2F5LCAtMC4wOCwgMC4wNCk7XG4gICAgICB0aGlzLnJpZ2h0Rm9yZWFybVBpdm90LnJvdGF0aW9uLnNldCgwLjE4ICsgdGhpcy5yZWNvaWxLaWNrICogMC4zNSwgMCwgMCk7XG5cbiAgICAgIHRoaXMubGVmdEFybVBpdm90LnJvdGF0aW9uLnNldCgxLjIyICsgcGl0Y2hDbGFtcCArIHRoaXMucmVjb2lsS2ljayAqIDAuNywgMC40MiwgLTAuMDYpO1xuICAgICAgdGhpcy5sZWZ0Rm9yZWFybVBpdm90LnJvdGF0aW9uLnNldCgwLjQ1LCAwLjIyLCAwKTtcbiAgICB9XG5cbiAgICB0aGlzLmhlYWRQaXZvdC5yb3RhdGlvbi5zZXQocGl0Y2hDbGFtcCAqIDAuNDUsIDAsIDApO1xuICB9XG59XG4iLCAiaW1wb3J0ICogYXMgVEhSRUUgZnJvbSAndGhyZWUnO1xuXG5pbnRlcmZhY2UgUGFydGljbGUge1xuICBtZXNoOiBUSFJFRS5NZXNoO1xuICB2ZWw6IFRIUkVFLlZlY3RvcjM7XG4gIGxpZmU6IG51bWJlcjtcbiAgbWF4TGlmZTogbnVtYmVyO1xuICBncmF2aXR5OiBudW1iZXI7XG4gIHNwaW46IG51bWJlcjtcbn1cblxuaW50ZXJmYWNlIFRyYWNlciB7XG4gIGxpbmU6IFRIUkVFLk1lc2g7XG4gIGxpZmU6IG51bWJlcjtcbiAgbWF4TGlmZTogbnVtYmVyO1xufVxuXG5leHBvcnQgY2xhc3MgVmZ4U3lzdGVtIHtcbiAgcHJpdmF0ZSByZWFkb25seSBzY2VuZTogVEhSRUUuU2NlbmU7XG4gIHByaXZhdGUgcGFydGljbGVzOiBQYXJ0aWNsZVtdID0gW107XG4gIHByaXZhdGUgcGFydGljbGVQb29sOiBUSFJFRS5NZXNoW10gPSBbXTtcbiAgcHJpdmF0ZSB0cmFjZXJzOiBUcmFjZXJbXSA9IFtdO1xuXG4gIC8vIFR3byBwb29sZWQgUG9pbnRMaWdodHMgYWx3YXlzIHZpc2libGU9dHJ1ZSwgaW50ZW5zaXR5IHRvZ2dsZWQgdG8gYXZvaWQgc2hhZGVyIHJlY29tcGlsZXNcbiAgcHJpdmF0ZSBtdXp6bGVMaWdodDogVEhSRUUuUG9pbnRMaWdodDtcbiAgcHJpdmF0ZSBtdXp6bGVMaWdodFRpbWVyID0gMDtcbiAgcHJpdmF0ZSBleHBsb3Npb25MaWdodDogVEhSRUUuUG9pbnRMaWdodDtcbiAgcHJpdmF0ZSBleHBsb3Npb25MaWdodFRpbWVyID0gMDtcblxuICBwcml2YXRlIHJlYWRvbmx5IHNwYXJrR2VvID0gbmV3IFRIUkVFLkJveEdlb21ldHJ5KDAuMDgsIDAuMDgsIDAuMDgpO1xuICBwcml2YXRlIHJlYWRvbmx5IHNoZWxsR2VvID0gbmV3IFRIUkVFLkN5bGluZGVyR2VvbWV0cnkoMC4wMTgsIDAuMDE4LCAwLjA2LCA2KTtcbiAgcHJpdmF0ZSByZWFkb25seSBmbGFzaEdlbyA9IG5ldyBUSFJFRS5PY3RhaGVkcm9uR2VvbWV0cnkoMC4yMiwgMCk7XG4gIHByaXZhdGUgcmVhZG9ubHkgdHJhY2VyR2VvID0gbmV3IFRIUkVFLkN5bGluZGVyR2VvbWV0cnkoMC4wMTYsIDAuMDE2LCAxLjAsIDUpO1xuXG4gIHByaXZhdGUgcmVhZG9ubHkgYmxvb2RNYXQgPSBuZXcgVEhSRUUuTWVzaEJhc2ljTWF0ZXJpYWwoeyBjb2xvcjogMHhlNjE5MmUgfSk7XG4gIHByaXZhdGUgcmVhZG9ubHkgc3BhcmtNYXQgPSBuZXcgVEhSRUUuTWVzaEJhc2ljTWF0ZXJpYWwoeyBjb2xvcjogMHhmZmM4NDcgfSk7XG4gIHByaXZhdGUgcmVhZG9ubHkgZmlyZU1hdCA9IG5ldyBUSFJFRS5NZXNoQmFzaWNNYXRlcmlhbCh7IGNvbG9yOiAweGZmNTUxYSB9KTtcbiAgcHJpdmF0ZSByZWFkb25seSBzaGVsbE1hdCA9IG5ldyBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbCh7IGNvbG9yOiAweGU4YjgzYSwgbWV0YWxuZXNzOiAwLjg1LCByb3VnaG5lc3M6IDAuMjUgfSk7XG4gIHByaXZhdGUgcmVhZG9ubHkgZmxhc2hNYXQgPSBuZXcgVEhSRUUuTWVzaEJhc2ljTWF0ZXJpYWwoeyBjb2xvcjogMHhmZmQxNjYsIHRyYW5zcGFyZW50OiB0cnVlLCBvcGFjaXR5OiAwLjkyIH0pO1xuICBwcml2YXRlIHJlYWRvbmx5IHBsYXNtYU1hdCA9IG5ldyBUSFJFRS5NZXNoQmFzaWNNYXRlcmlhbCh7IGNvbG9yOiAweDM0ZDhmZiwgdHJhbnNwYXJlbnQ6IHRydWUsIG9wYWNpdHk6IDAuOTUgfSk7XG5cbiAgcHVibGljIHJlYWRvbmx5IHdhcm11cE9iamVjdHM6IFRIUkVFLk9iamVjdDNEW10gPSBbXTtcblxuICBjb25zdHJ1Y3RvcihzY2VuZTogVEhSRUUuU2NlbmUpIHtcbiAgICB0aGlzLnNjZW5lID0gc2NlbmU7XG4gICAgdGhpcy50cmFjZXJHZW8ucm90YXRlWChNYXRoLlBJIC8gMik7XG5cbiAgICB0aGlzLm11enpsZUxpZ2h0ID0gbmV3IFRIUkVFLlBvaW50TGlnaHQoMHhmZmI4NGQsIDAsIDE0LCAyKTtcbiAgICB0aGlzLm11enpsZUxpZ2h0LnZpc2libGUgPSB0cnVlO1xuICAgIHRoaXMuc2NlbmUuYWRkKHRoaXMubXV6emxlTGlnaHQpO1xuXG4gICAgdGhpcy5leHBsb3Npb25MaWdodCA9IG5ldyBUSFJFRS5Qb2ludExpZ2h0KDB4ZmY1MjI2LCAwLCAyOCwgMik7XG4gICAgdGhpcy5leHBsb3Npb25MaWdodC52aXNpYmxlID0gdHJ1ZTtcbiAgICB0aGlzLnNjZW5lLmFkZCh0aGlzLmV4cGxvc2lvbkxpZ2h0KTtcblxuICAgIC8vIFByZS1hbGxvY2F0ZSBwYXJ0aWNsZSBwb29sXG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCAxMjA7IGkrKykge1xuICAgICAgY29uc3QgbSA9IG5ldyBUSFJFRS5NZXNoKHRoaXMuc3BhcmtHZW8sIHRoaXMuc3BhcmtNYXQpO1xuICAgICAgbS52aXNpYmxlID0gZmFsc2U7XG4gICAgICBtLmZydXN0dW1DdWxsZWQgPSBmYWxzZTtcbiAgICAgIHRoaXMuc2NlbmUuYWRkKG0pO1xuICAgICAgdGhpcy5wYXJ0aWNsZVBvb2wucHVzaChtKTtcbiAgICB9XG5cbiAgICAvLyBXYXJtdXAgc2FtcGxlIG1lc2hlcyBmb3IgbWF0ZXJpYWxzXG4gICAgZm9yIChjb25zdCBtYXQgb2YgW3RoaXMuYmxvb2RNYXQsIHRoaXMuc3BhcmtNYXQsIHRoaXMuZmlyZU1hdCwgdGhpcy5zaGVsbE1hdCwgdGhpcy5mbGFzaE1hdCwgdGhpcy5wbGFzbWFNYXRdKSB7XG4gICAgICBjb25zdCBzYW1wbGUgPSBuZXcgVEhSRUUuTWVzaCh0aGlzLnNwYXJrR2VvLCBtYXQpO1xuICAgICAgc2FtcGxlLnZpc2libGUgPSBmYWxzZTtcbiAgICAgIHRoaXMud2FybXVwT2JqZWN0cy5wdXNoKHNhbXBsZSk7XG4gICAgfVxuICB9XG5cbiAgcHVibGljIHNwYXduTXV6emxlRmxhc2gocG9zOiBUSFJFRS5WZWN0b3IzLCBkaXI6IFRIUkVFLlZlY3RvcjMsIGlzUGxhc21hID0gZmFsc2UpOiB2b2lkIHtcbiAgICB0aGlzLm11enpsZUxpZ2h0LnBvc2l0aW9uLmNvcHkocG9zKTtcbiAgICB0aGlzLm11enpsZUxpZ2h0LmNvbG9yLnNldEhleChpc1BsYXNtYSA/IDB4MzRkOGZmIDogMHhmZmI4NGQpO1xuICAgIHRoaXMubXV6emxlTGlnaHQuaW50ZW5zaXR5ID0gNi41O1xuICAgIHRoaXMubXV6emxlTGlnaHRUaW1lciA9IDAuMDU1O1xuXG4gICAgLy8gRmxhc2ggYnVyc3QgcGFydGljbGVcbiAgICB0aGlzLmVtaXRQYXJ0aWNsZShcbiAgICAgIHBvcyxcbiAgICAgIGRpci5jbG9uZSgpLm11bHRpcGx5U2NhbGFyKDEuMiksXG4gICAgICB0aGlzLmZsYXNoR2VvLFxuICAgICAgaXNQbGFzbWEgPyB0aGlzLnBsYXNtYU1hdCA6IHRoaXMuZmxhc2hNYXQsXG4gICAgICAwLjA2LFxuICAgICAgMCxcbiAgICAgIDEyLFxuICAgICAgMS4xNVxuICAgICk7XG5cbiAgICAvLyBFamVjdCBicmFzcyBzaGVsbCBjYXNpbmdcbiAgICBpZiAoIWlzUGxhc21hKSB7XG4gICAgICBjb25zdCByaWdodCA9IG5ldyBUSFJFRS5WZWN0b3IzKCkuY3Jvc3NWZWN0b3JzKGRpciwgbmV3IFRIUkVFLlZlY3RvcjMoMCwgMSwgMCkpLm5vcm1hbGl6ZSgpO1xuICAgICAgY29uc3Qgc2hlbGxWZWwgPSByaWdodFxuICAgICAgICAubXVsdGlwbHlTY2FsYXIoMi40ICsgTWF0aC5yYW5kb20oKSAqIDEuMilcbiAgICAgICAgLmFkZChuZXcgVEhSRUUuVmVjdG9yMygwLCAyLjIgKyBNYXRoLnJhbmRvbSgpLCAwKSk7XG4gICAgICB0aGlzLmVtaXRQYXJ0aWNsZShwb3MsIHNoZWxsVmVsLCB0aGlzLnNoZWxsR2VvLCB0aGlzLnNoZWxsTWF0LCAwLjc1LCAxMSwgMTYsIDEuMCk7XG4gICAgfVxuICB9XG5cbiAgcHVibGljIHNwYXduVHJhY2VyKHN0YXJ0OiBUSFJFRS5WZWN0b3IzLCBlbmQ6IFRIUkVFLlZlY3RvcjMsIGNvbG9ySGV4OiBudW1iZXIsIHNsb3dNbyA9IGZhbHNlKTogdm9pZCB7XG4gICAgY29uc3QgZGlzdCA9IHN0YXJ0LmRpc3RhbmNlVG8oZW5kKTtcbiAgICBpZiAoZGlzdCA8IDAuMikgcmV0dXJuO1xuICAgIGNvbnN0IG1hdCA9IG5ldyBUSFJFRS5NZXNoQmFzaWNNYXRlcmlhbCh7XG4gICAgICBjb2xvcjogY29sb3JIZXgsXG4gICAgICB0cmFuc3BhcmVudDogdHJ1ZSxcbiAgICAgIG9wYWNpdHk6IHNsb3dNbyA/IDAuOTUgOiAwLjc4LFxuICAgIH0pO1xuICAgIGNvbnN0IG1lc2ggPSBuZXcgVEhSRUUuTWVzaCh0aGlzLnRyYWNlckdlbywgbWF0KTtcbiAgICBtZXNoLnBvc2l0aW9uLmxlcnBWZWN0b3JzKHN0YXJ0LCBlbmQsIDAuNSk7XG4gICAgbWVzaC5zY2FsZS5zZXQoc2xvd01vID8gMi4yIDogMS4wLCBzbG93TW8gPyAyLjIgOiAxLjAsIGRpc3QpO1xuICAgIG1lc2gubG9va0F0KGVuZCk7XG4gICAgdGhpcy5zY2VuZS5hZGQobWVzaCk7XG4gICAgdGhpcy50cmFjZXJzLnB1c2goeyBsaW5lOiBtZXNoLCBsaWZlOiBzbG93TW8gPyAwLjU1IDogMC4xMSwgbWF4TGlmZTogc2xvd01vID8gMC41NSA6IDAuMTEgfSk7XG4gIH1cblxuICBwdWJsaWMgc3Bhd25IaXRCdXJzdChwb3M6IFRIUkVFLlZlY3RvcjMsIGlzRmxlc2g6IGJvb2xlYW4sIGlzQ3JpdCA9IGZhbHNlKTogdm9pZCB7XG4gICAgY29uc3QgY291bnQgPSBpc0NyaXQgPyAxOCA6IGlzRmxlc2ggPyAxMSA6IDc7XG4gICAgY29uc3QgbWF0ID0gaXNGbGVzaCA/IHRoaXMuYmxvb2RNYXQgOiB0aGlzLnNwYXJrTWF0O1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgY291bnQ7IGkrKykge1xuICAgICAgY29uc3QgdmVsID0gbmV3IFRIUkVFLlZlY3RvcjMoXG4gICAgICAgIChNYXRoLnJhbmRvbSgpIC0gMC41KSAqIChpc0NyaXQgPyAxMSA6IDcpLFxuICAgICAgICAyLjAgKyBNYXRoLnJhbmRvbSgpICogKGlzQ3JpdCA/IDcgOiA0LjUpLFxuICAgICAgICAoTWF0aC5yYW5kb20oKSAtIDAuNSkgKiAoaXNDcml0ID8gMTEgOiA3KVxuICAgICAgKTtcbiAgICAgIHRoaXMuZW1pdFBhcnRpY2xlKFxuICAgICAgICBwb3MsXG4gICAgICAgIHZlbCxcbiAgICAgICAgdGhpcy5zcGFya0dlbyxcbiAgICAgICAgbWF0LFxuICAgICAgICAwLjM1ICsgTWF0aC5yYW5kb20oKSAqIDAuMjgsXG4gICAgICAgIDE0LFxuICAgICAgICAxMCxcbiAgICAgICAgaXNDcml0ID8gMS41IDogMS4wXG4gICAgICApO1xuICAgIH1cbiAgfVxuXG4gIHB1YmxpYyBzcGF3bkV4cGxvc2lvbihwb3M6IFRIUkVFLlZlY3RvcjMpOiB2b2lkIHtcbiAgICB0aGlzLmV4cGxvc2lvbkxpZ2h0LnBvc2l0aW9uLmNvcHkocG9zKS5hZGQobmV3IFRIUkVFLlZlY3RvcjMoMCwgMS4yLCAwKSk7XG4gICAgdGhpcy5leHBsb3Npb25MaWdodC5pbnRlbnNpdHkgPSAxODtcbiAgICB0aGlzLmV4cGxvc2lvbkxpZ2h0VGltZXIgPSAwLjI4O1xuXG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCAyODsgaSsrKSB7XG4gICAgICBjb25zdCB2ZWwgPSBuZXcgVEhSRUUuVmVjdG9yMyhcbiAgICAgICAgKE1hdGgucmFuZG9tKCkgLSAwLjUpICogMTYsXG4gICAgICAgIDMuNSArIE1hdGgucmFuZG9tKCkgKiAxMSxcbiAgICAgICAgKE1hdGgucmFuZG9tKCkgLSAwLjUpICogMTZcbiAgICAgICk7XG4gICAgICBjb25zdCBtYXQgPSBpICUgMiA9PT0gMCA/IHRoaXMuZmlyZU1hdCA6IHRoaXMuc3BhcmtNYXQ7XG4gICAgICB0aGlzLmVtaXRQYXJ0aWNsZShcbiAgICAgICAgcG9zLFxuICAgICAgICB2ZWwsXG4gICAgICAgIHRoaXMuZmxhc2hHZW8sXG4gICAgICAgIG1hdCxcbiAgICAgICAgMC40NSArIE1hdGgucmFuZG9tKCkgKiAwLjQsXG4gICAgICAgIDE1LFxuICAgICAgICA4LFxuICAgICAgICAxLjIgKyBNYXRoLnJhbmRvbSgpICogMS40XG4gICAgICApO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgZW1pdFBhcnRpY2xlKFxuICAgIHBvczogVEhSRUUuVmVjdG9yMyxcbiAgICB2ZWw6IFRIUkVFLlZlY3RvcjMsXG4gICAgZ2VvOiBUSFJFRS5CdWZmZXJHZW9tZXRyeSxcbiAgICBtYXQ6IFRIUkVFLk1hdGVyaWFsLFxuICAgIGxpZmU6IG51bWJlcixcbiAgICBncmF2aXR5OiBudW1iZXIsXG4gICAgc3BpbjogbnVtYmVyLFxuICAgIHNjYWxlOiBudW1iZXJcbiAgKTogdm9pZCB7XG4gICAgbGV0IG1lc2ggPSB0aGlzLnBhcnRpY2xlUG9vbC5wb3AoKTtcbiAgICBpZiAoIW1lc2gpIHtcbiAgICAgIGlmICh0aGlzLnBhcnRpY2xlcy5sZW5ndGggPT09IDApIHJldHVybjtcbiAgICAgIGNvbnN0IG9sZGVzdCA9IHRoaXMucGFydGljbGVzLnNoaWZ0KCkhO1xuICAgICAgbWVzaCA9IG9sZGVzdC5tZXNoO1xuICAgIH1cbiAgICBtZXNoLmdlb21ldHJ5ID0gZ2VvO1xuICAgIG1lc2gubWF0ZXJpYWwgPSBtYXQ7XG4gICAgbWVzaC5wb3NpdGlvbi5jb3B5KHBvcyk7XG4gICAgbWVzaC5zY2FsZS5zZXRTY2FsYXIoc2NhbGUpO1xuICAgIG1lc2gudmlzaWJsZSA9IHRydWU7XG4gICAgdGhpcy5wYXJ0aWNsZXMucHVzaCh7IG1lc2gsIHZlbCwgbGlmZSwgbWF4TGlmZTogbGlmZSwgZ3Jhdml0eSwgc3BpbiB9KTtcbiAgfVxuXG4gIHB1YmxpYyB1cGRhdGUoZHQ6IG51bWJlcik6IHZvaWQge1xuICAgIGlmICh0aGlzLm11enpsZUxpZ2h0VGltZXIgPiAwKSB7XG4gICAgICB0aGlzLm11enpsZUxpZ2h0VGltZXIgLT0gZHQ7XG4gICAgICBpZiAodGhpcy5tdXp6bGVMaWdodFRpbWVyIDw9IDApIHRoaXMubXV6emxlTGlnaHQuaW50ZW5zaXR5ID0gMDtcbiAgICB9XG4gICAgaWYgKHRoaXMuZXhwbG9zaW9uTGlnaHRUaW1lciA+IDApIHtcbiAgICAgIHRoaXMuZXhwbG9zaW9uTGlnaHRUaW1lciAtPSBkdDtcbiAgICAgIHRoaXMuZXhwbG9zaW9uTGlnaHQuaW50ZW5zaXR5ID0gTWF0aC5tYXgoMCwgKHRoaXMuZXhwbG9zaW9uTGlnaHRUaW1lciAvIDAuMjgpICogMTgpO1xuICAgIH1cblxuICAgIGZvciAobGV0IGkgPSB0aGlzLnBhcnRpY2xlcy5sZW5ndGggLSAxOyBpID49IDA7IGktLSkge1xuICAgICAgY29uc3QgcCA9IHRoaXMucGFydGljbGVzW2ldO1xuICAgICAgcC5saWZlIC09IGR0O1xuICAgICAgaWYgKHAubGlmZSA8PSAwKSB7XG4gICAgICAgIHAubWVzaC52aXNpYmxlID0gZmFsc2U7XG4gICAgICAgIHRoaXMucGFydGljbGVQb29sLnB1c2gocC5tZXNoKTtcbiAgICAgICAgdGhpcy5wYXJ0aWNsZXMuc3BsaWNlKGksIDEpO1xuICAgICAgICBjb250aW51ZTtcbiAgICAgIH1cbiAgICAgIHAudmVsLnkgLT0gcC5ncmF2aXR5ICogZHQ7XG4gICAgICBwLm1lc2gucG9zaXRpb24uYWRkU2NhbGVkVmVjdG9yKHAudmVsLCBkdCk7XG4gICAgICBpZiAocC5tZXNoLnBvc2l0aW9uLnkgPCAwLjA1KSB7XG4gICAgICAgIHAubWVzaC5wb3NpdGlvbi55ID0gMC4wNTtcbiAgICAgICAgcC52ZWwueSAqPSAtMC4zNTtcbiAgICAgICAgcC52ZWwueCAqPSAwLjc7XG4gICAgICAgIHAudmVsLnogKj0gMC43O1xuICAgICAgfVxuICAgICAgcC5tZXNoLnJvdGF0aW9uLnggKz0gcC5zcGluICogZHQ7XG4gICAgICBwLm1lc2gucm90YXRpb24ueSArPSBwLnNwaW4gKiBkdCAqIDAuNztcbiAgICAgIGNvbnN0IHJhdGlvID0gcC5saWZlIC8gcC5tYXhMaWZlO1xuICAgICAgcC5tZXNoLnNjYWxlLm11bHRpcGx5U2NhbGFyKDAuOTYgKyByYXRpbyAqIDAuMDQpO1xuICAgIH1cblxuICAgIGZvciAobGV0IGkgPSB0aGlzLnRyYWNlcnMubGVuZ3RoIC0gMTsgaSA+PSAwOyBpLS0pIHtcbiAgICAgIGNvbnN0IHRyID0gdGhpcy50cmFjZXJzW2ldO1xuICAgICAgdHIubGlmZSAtPSBkdDtcbiAgICAgIGlmICh0ci5saWZlIDw9IDApIHtcbiAgICAgICAgdGhpcy5zY2VuZS5yZW1vdmUodHIubGluZSk7XG4gICAgICAgICh0ci5saW5lLm1hdGVyaWFsIGFzIFRIUkVFLk1hdGVyaWFsKS5kaXNwb3NlKCk7XG4gICAgICAgIHRoaXMudHJhY2Vycy5zcGxpY2UoaSwgMSk7XG4gICAgICAgIGNvbnRpbnVlO1xuICAgICAgfVxuICAgICAgY29uc3QgbSA9IHRyLmxpbmUubWF0ZXJpYWwgYXMgVEhSRUUuTWVzaEJhc2ljTWF0ZXJpYWw7XG4gICAgICBtLm9wYWNpdHkgPSAodHIubGlmZSAvIHRyLm1heExpZmUpICogMC44NTtcbiAgICB9XG4gIH1cbn1cbiIsICJpbXBvcnQgKiBhcyBUSFJFRSBmcm9tICd0aHJlZSc7XG5pbXBvcnQgdHlwZSB7IE1hcERlZiB9IGZyb20gJy4uL3R5cGVzJztcbmltcG9ydCB0eXBlIHsgQXNzZXRMaWJyYXJ5IH0gZnJvbSAnLi9hc3NldHMnO1xuXG5leHBvcnQgaW50ZXJmYWNlIEJveENvbGxpZGVyIHtcbiAgbWluWDogbnVtYmVyO1xuICBtYXhYOiBudW1iZXI7XG4gIG1pblk6IG51bWJlcjtcbiAgbWF4WTogbnVtYmVyO1xuICBtaW5aOiBudW1iZXI7XG4gIG1heFo6IG51bWJlcjtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBFeHBsb3NpdmVCYXJyZWwge1xuICBpZDogc3RyaW5nO1xuICBtZXNoOiBUSFJFRS5Hcm91cDtcbiAgcG9zaXRpb246IFRIUkVFLlZlY3RvcjM7XG4gIGhwOiBudW1iZXI7XG4gIGV4cGxvZGVkOiBib29sZWFuO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIE1lZGtpdFBpY2t1cCB7XG4gIG1lc2g6IFRIUkVFLkdyb3VwO1xuICBwb3NpdGlvbjogVEhSRUUuVmVjdG9yMztcbiAgYWN0aXZlOiBib29sZWFuO1xuICByZXNwYXduVGltZXI6IG51bWJlcjtcbn1cblxuZXhwb3J0IGNsYXNzIEFyZW5hQnVpbGRlciB7XG4gIHB1YmxpYyByZWFkb25seSBncm91cCA9IG5ldyBUSFJFRS5Hcm91cCgpO1xuICBwdWJsaWMgcmVhZG9ubHkgY29sbGlkZXJzOiBCb3hDb2xsaWRlcltdID0gW107XG4gIHB1YmxpYyByZWFkb25seSBzb2xpZE1lc2hlczogVEhSRUUuT2JqZWN0M0RbXSA9IFtdO1xuICBwdWJsaWMgcmVhZG9ubHkgYmFycmVsczogRXhwbG9zaXZlQmFycmVsW10gPSBbXTtcbiAgcHVibGljIHJlYWRvbmx5IG1lZGtpdHM6IE1lZGtpdFBpY2t1cFtdID0gW107XG4gIHB1YmxpYyByZWFkb25seSBzcGF3blBvaW50czogVEhSRUUuVmVjdG9yM1tdID0gW107XG4gIHB1YmxpYyByZWFkb25seSBjb3ZlclBvaW50czogVEhSRUUuVmVjdG9yM1tdID0gW107XG4gIHB1YmxpYyBhcmVuYUhhbGZTaXplID0gMzI7XG5cbiAgcHJpdmF0ZSByZWFkb25seSBza3lNYXQ6IFRIUkVFLlNoYWRlck1hdGVyaWFsO1xuICBwcml2YXRlIHJlYWRvbmx5IHNreURvbWU6IFRIUkVFLk1lc2g7XG4gIHB1YmxpYyByZWFkb25seSBzdW5MaWdodDogVEhSRUUuRGlyZWN0aW9uYWxMaWdodDtcbiAgcHVibGljIHJlYWRvbmx5IGhlbWlMaWdodDogVEhSRUUuSGVtaXNwaGVyZUxpZ2h0O1xuICBwdWJsaWMgcmVhZG9ubHkgcmltTGlnaHQ6IFRIUkVFLkRpcmVjdGlvbmFsTGlnaHQ7XG4gIHByaXZhdGUgcmVhZG9ubHkgc2NlbmU6IFRIUkVFLlNjZW5lO1xuICBwcml2YXRlIHJlYWRvbmx5IGFzc2V0czogQXNzZXRMaWJyYXJ5O1xuXG4gIGNvbnN0cnVjdG9yKHNjZW5lOiBUSFJFRS5TY2VuZSwgYXNzZXRzOiBBc3NldExpYnJhcnkpIHtcbiAgICB0aGlzLnNjZW5lID0gc2NlbmU7XG4gICAgdGhpcy5hc3NldHMgPSBhc3NldHM7XG4gICAgdGhpcy5zY2VuZS5hZGQodGhpcy5ncm91cCk7XG5cbiAgICAvLyBBdG1vc3BoZXJpYyBncmFkaWVudCBTa3kgRG9tZVxuICAgIHRoaXMuc2t5TWF0ID0gbmV3IFRIUkVFLlNoYWRlck1hdGVyaWFsKHtcbiAgICAgIHNpZGU6IFRIUkVFLkJhY2tTaWRlLFxuICAgICAgZGVwdGhXcml0ZTogZmFsc2UsXG4gICAgICB1bmlmb3Jtczoge1xuICAgICAgICB1WmVuaXRoOiB7IHZhbHVlOiBuZXcgVEhSRUUuQ29sb3IoMHgxZTYwYjgpIH0sXG4gICAgICAgIHVIb3Jpem9uOiB7IHZhbHVlOiBuZXcgVEhSRUUuQ29sb3IoMHg5YmQyZmYpIH0sXG4gICAgICAgIHVHcm91bmQ6IHsgdmFsdWU6IG5ldyBUSFJFRS5Db2xvcigweDYyNzA4MCkgfSxcbiAgICAgIH0sXG4gICAgICB2ZXJ0ZXhTaGFkZXI6IGBcbiAgICAgICAgdmFyeWluZyB2ZWMzIHZXb3JsZERpcjtcbiAgICAgICAgdm9pZCBtYWluKCkge1xuICAgICAgICAgIHZlYzQgd3AgPSBtb2RlbE1hdHJpeCAqIHZlYzQocG9zaXRpb24sIDEuMCk7XG4gICAgICAgICAgdldvcmxkRGlyID0gbm9ybWFsaXplKG1hdDMobW9kZWxNYXRyaXgpICogcG9zaXRpb24pO1xuICAgICAgICAgIGdsX1Bvc2l0aW9uID0gcHJvamVjdGlvbk1hdHJpeCAqIHZpZXdNYXRyaXggKiB3cDtcbiAgICAgICAgfVxuICAgICAgYCxcbiAgICAgIGZyYWdtZW50U2hhZGVyOiBgXG4gICAgICAgIHVuaWZvcm0gdmVjMyB1WmVuaXRoO1xuICAgICAgICB1bmlmb3JtIHZlYzMgdUhvcml6b247XG4gICAgICAgIHVuaWZvcm0gdmVjMyB1R3JvdW5kO1xuICAgICAgICB2YXJ5aW5nIHZlYzMgdldvcmxkRGlyO1xuICAgICAgICB2b2lkIG1haW4oKSB7XG4gICAgICAgICAgZmxvYXQgaCA9IGNsYW1wKHZXb3JsZERpci55LCAtMS4wLCAxLjApO1xuICAgICAgICAgIHZlYzMgY29sID0gaCA+PSAwLjBcbiAgICAgICAgICAgID8gbWl4KHVIb3Jpem9uLCB1WmVuaXRoLCBwb3cobWF4KGgsIDFlLTQpLCAwLjUyKSlcbiAgICAgICAgICAgIDogbWl4KHVIb3Jpem9uLCB1R3JvdW5kLCBwb3cobWF4KC1oLCAxZS00KSwgMC40NSkpO1xuICAgICAgICAgIGdsX0ZyYWdDb2xvciA9IHZlYzQoY29sLCAxLjApO1xuICAgICAgICAgICNpbmNsdWRlIDx0b25lbWFwcGluZ19mcmFnbWVudD5cbiAgICAgICAgICAjaW5jbHVkZSA8Y29sb3JzcGFjZV9mcmFnbWVudD5cbiAgICAgICAgfVxuICAgICAgYCxcbiAgICB9KTtcbiAgICB0aGlzLnNreURvbWUgPSBuZXcgVEhSRUUuTWVzaChuZXcgVEhSRUUuU3BoZXJlR2VvbWV0cnkoMjIwLCAyNCwgMTYpLCB0aGlzLnNreU1hdCk7XG4gICAgdGhpcy5zY2VuZS5hZGQodGhpcy5za3lEb21lKTtcblxuICAgIC8vIENvbnN0YW50IDMtcG9pbnQgd29ybGQgbGlnaHRpbmcgcmlnIChuZXZlciBhZGRlZC9yZW1vdmVkIG1pZC1nYW1lKVxuICAgIHRoaXMuaGVtaUxpZ2h0ID0gbmV3IFRIUkVFLkhlbWlzcGhlcmVMaWdodCgweDlmZDBmZiwgMHg1ZDY0NmMsIDEuMzUpO1xuICAgIHRoaXMuc2NlbmUuYWRkKHRoaXMuaGVtaUxpZ2h0KTtcblxuICAgIHRoaXMuc3VuTGlnaHQgPSBuZXcgVEhSRUUuRGlyZWN0aW9uYWxMaWdodCgweGZmZjVlMCwgMi43KTtcbiAgICB0aGlzLnN1bkxpZ2h0LnBvc2l0aW9uLnNldCgyOCwgNDQsIDI0KTtcbiAgICB0aGlzLnN1bkxpZ2h0LmNhc3RTaGFkb3cgPSB0cnVlO1xuICAgIHRoaXMuc3VuTGlnaHQuc2hhZG93Lm1hcFNpemUuc2V0KDEwMjQsIDEwMjQpO1xuICAgIHRoaXMuc3VuTGlnaHQuc2hhZG93LmNhbWVyYS5uZWFyID0gNTtcbiAgICB0aGlzLnN1bkxpZ2h0LnNoYWRvdy5jYW1lcmEuZmFyID0gMTIwO1xuICAgIGNvbnN0IGQgPSAzODtcbiAgICB0aGlzLnN1bkxpZ2h0LnNoYWRvdy5jYW1lcmEubGVmdCA9IC1kO1xuICAgIHRoaXMuc3VuTGlnaHQuc2hhZG93LmNhbWVyYS5yaWdodCA9IGQ7XG4gICAgdGhpcy5zdW5MaWdodC5zaGFkb3cuY2FtZXJhLnRvcCA9IGQ7XG4gICAgdGhpcy5zdW5MaWdodC5zaGFkb3cuY2FtZXJhLmJvdHRvbSA9IC1kO1xuICAgIHRoaXMuc3VuTGlnaHQuc2hhZG93LmJpYXMgPSAtMC4wMDA1O1xuICAgIHRoaXMuc2NlbmUuYWRkKHRoaXMuc3VuTGlnaHQpO1xuICAgIHRoaXMuc2NlbmUuYWRkKHRoaXMuc3VuTGlnaHQudGFyZ2V0KTtcblxuICAgIHRoaXMucmltTGlnaHQgPSBuZXcgVEhSRUUuRGlyZWN0aW9uYWxMaWdodCgweDhiYzhmZiwgMC42NSk7XG4gICAgdGhpcy5yaW1MaWdodC5wb3NpdGlvbi5zZXQoLTI2LCAyMiwgLTI4KTtcbiAgICB0aGlzLnNjZW5lLmFkZCh0aGlzLnJpbUxpZ2h0KTtcblxuICAgIC8vIEtlZXAgRm9nIGFsd2F5cyBhdHRhY2hlZCB0byBhdm9pZCBzaGFkZXIgcmVjb21waWxlc1xuICAgIHRoaXMuc2NlbmUuZm9nID0gbmV3IFRIUkVFLkZvZygweDllYzhlOCwgNDUsIDEzNSk7XG4gIH1cblxuICBwdWJsaWMgYnVpbGRNYXAobWFwOiBNYXBEZWYpOiB2b2lkIHtcbiAgICB0aGlzLmNsZWFyKCk7XG4gICAgdGhpcy5hcmVuYUhhbGZTaXplID0gbWFwLmFyZW5hU2l6ZSAqIDAuNTtcblxuICAgIC8vIFVwZGF0ZSBza3ksIGZvZywgYW5kIGxpZ2h0c1xuICAgIHRoaXMuc2t5TWF0LnVuaWZvcm1zLnVaZW5pdGgudmFsdWUuc2V0SGV4KG1hcC5za3lUb3ApO1xuICAgIHRoaXMuc2t5TWF0LnVuaWZvcm1zLnVIb3Jpem9uLnZhbHVlLnNldEhleChtYXAuc2t5SG9yaXpvbik7XG4gICAgdGhpcy5za3lNYXQudW5pZm9ybXMudUdyb3VuZC52YWx1ZS5zZXRIZXgobWFwLnNreUdyb3VuZCk7XG4gICAgaWYgKHRoaXMuc2NlbmUuZm9nIGluc3RhbmNlb2YgVEhSRUUuRm9nKSB7XG4gICAgICB0aGlzLnNjZW5lLmZvZy5jb2xvci5zZXRIZXgobWFwLmZvZ0NvbG9yKTtcbiAgICAgIHRoaXMuc2NlbmUuZm9nLm5lYXIgPSBtYXAuZm9nTmVhcjtcbiAgICAgIHRoaXMuc2NlbmUuZm9nLmZhciA9IG1hcC5mb2dGYXI7XG4gICAgfVxuICAgIHRoaXMuc3VuTGlnaHQuY29sb3Iuc2V0SGV4KG1hcC5zdW5Db2xvcik7XG4gICAgdGhpcy5zdW5MaWdodC5pbnRlbnNpdHkgPSBtYXAuc3VuSW50ZW5zaXR5O1xuICAgIHRoaXMuaGVtaUxpZ2h0LmNvbG9yLnNldEhleChtYXAuaGVtaVNreSk7XG4gICAgdGhpcy5oZW1pTGlnaHQuZ3JvdW5kQ29sb3Iuc2V0SGV4KG1hcC5oZW1pR3JvdW5kKTtcbiAgICB0aGlzLmhlbWlMaWdodC5pbnRlbnNpdHkgPSBtYXAuaGVtaUludGVuc2l0eTtcblxuICAgIGNvbnN0IGdyb3VuZE1hdCA9IG5ldyBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbCh7XG4gICAgICBtYXA6IHRoaXMuYXNzZXRzLmdyb3VuZFRleCxcbiAgICAgIGNvbG9yOiBtYXAuZ3JvdW5kVGludCxcbiAgICAgIHJvdWdobmVzczogMC43OCxcbiAgICAgIG1ldGFsbmVzczogMC4wOCxcbiAgICB9KTtcbiAgICBjb25zdCB3YWxsTWF0ID0gbmV3IFRIUkVFLk1lc2hTdGFuZGFyZE1hdGVyaWFsKHtcbiAgICAgIG1hcDogdGhpcy5hc3NldHMuY29uY3JldGVUZXgsXG4gICAgICBjb2xvcjogbWFwLndhbGxUaW50LFxuICAgICAgcm91Z2huZXNzOiAwLjY4LFxuICAgICAgbWV0YWxuZXNzOiAwLjEyLFxuICAgIH0pO1xuICAgIGNvbnN0IGFjY2VudE1hdCA9IG5ldyBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbCh7XG4gICAgICBjb2xvcjogbWFwLmFjY2VudFRpbnQsXG4gICAgICByb3VnaG5lc3M6IDAuNDUsXG4gICAgICBtZXRhbG5lc3M6IDAuMyxcbiAgICB9KTtcblxuICAgIC8vIE1haW4gQXJlbmEgRmxvb3JcbiAgICBjb25zdCBmbG9vciA9IG5ldyBUSFJFRS5NZXNoKG5ldyBUSFJFRS5QbGFuZUdlb21ldHJ5KG1hcC5hcmVuYVNpemUgKyA4LCBtYXAuYXJlbmFTaXplICsgOCksIGdyb3VuZE1hdCk7XG4gICAgZmxvb3Iucm90YXRpb24ueCA9IC1NYXRoLlBJIC8gMjtcbiAgICBmbG9vci5yZWNlaXZlU2hhZG93ID0gdHJ1ZTtcbiAgICB0aGlzLmdyb3VwLmFkZChmbG9vcik7XG4gICAgdGhpcy5zb2xpZE1lc2hlcy5wdXNoKGZsb29yKTtcblxuICAgIC8vIE91dGVyIGRpc3RhbnQgY2l0eXNjYXBlIC8gc2lsaG91ZXR0ZSByaW5nIGZvciBkZXB0aCBsYXllcmluZ1xuICAgIGNvbnN0IGJnTWF0ID0gbmV3IFRIUkVFLk1lc2hTdGFuZGFyZE1hdGVyaWFsKHsgY29sb3I6IG1hcC5za3lHcm91bmQsIHJvdWdobmVzczogMC45LCBtZXRhbG5lc3M6IDAuMDUgfSk7XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCAxODsgaSsrKSB7XG4gICAgICBjb25zdCBhbmcgPSAoaSAvIDE4KSAqIE1hdGguUEkgKiAyO1xuICAgICAgY29uc3QgZGlzdCA9IHRoaXMuYXJlbmFIYWxmU2l6ZSArIDE4ICsgKGkgJSAzKSAqIDk7XG4gICAgICBjb25zdCBoID0gMTAgKyAoKGkgKiA3ICsgbWFwLmxheW91dFNlZWQgKiA1KSAlIDE4KTtcbiAgICAgIGNvbnN0IHcgPSA4ICsgKChpICogMykgJSA3KTtcbiAgICAgIGNvbnN0IGJsZGcgPSBuZXcgVEhSRUUuTWVzaChuZXcgVEhSRUUuQm94R2VvbWV0cnkodywgaCwgdyksIGJnTWF0KTtcbiAgICAgIGJsZGcucG9zaXRpb24uc2V0KE1hdGguY29zKGFuZykgKiBkaXN0LCBoICogMC41IC0gMC41LCBNYXRoLnNpbihhbmcpICogZGlzdCk7XG4gICAgICB0aGlzLmdyb3VwLmFkZChibGRnKTtcbiAgICB9XG5cbiAgICAvLyBQZXJpbWV0ZXIgRm9ydHJlc3MgV2FsbHNcbiAgICBjb25zdCBocyA9IHRoaXMuYXJlbmFIYWxmU2l6ZTtcbiAgICBjb25zdCB3YWxsSCA9IDYuNTtcbiAgICB0aGlzLmFkZEJsb2NrKDAsIHdhbGxIIC8gMiwgLWhzLCBtYXAuYXJlbmFTaXplLCB3YWxsSCwgMS44LCB3YWxsTWF0KTtcbiAgICB0aGlzLmFkZEJsb2NrKDAsIHdhbGxIIC8gMiwgaHMsIG1hcC5hcmVuYVNpemUsIHdhbGxILCAxLjgsIHdhbGxNYXQpO1xuICAgIHRoaXMuYWRkQmxvY2soLWhzLCB3YWxsSCAvIDIsIDAsIDEuOCwgd2FsbEgsIG1hcC5hcmVuYVNpemUsIHdhbGxNYXQpO1xuICAgIHRoaXMuYWRkQmxvY2soaHMsIHdhbGxIIC8gMiwgMCwgMS44LCB3YWxsSCwgbWFwLmFyZW5hU2l6ZSwgd2FsbE1hdCk7XG5cbiAgICAvLyBUYWN0aWNhbCBNb2R1bGFyIFN0cnVjdHVyZXMgKGNsZWFuIG9wZW4gc2lnaHRsaW5lIGZyb20gcGxheWVyIHNwYXduIGF0IHogPSArMjAgdG93YXJkIGNlbnRlci9ub3J0aCEpXG4gICAgY29uc3QgcyA9IG1hcC5sYXlvdXRTZWVkO1xuICAgIGNvbnN0IGlzQm9zc01hcCA9IG1hcC5pZCA9PT0gJ2Jvc3NfYXJlbmEnO1xuXG4gICAgLy8gRmxhbmtpbmcgbG93IGNvdmVyIHdhbGxzIG5lYXIgc3Bhd25cbiAgICB0aGlzLmFkZEJsb2NrKC03LjUsIDAuOCwgMTIsIDQuMiwgMS42LCAxLjIsIHdhbGxNYXQpO1xuICAgIHRoaXMuYWRkQmxvY2soNy41LCAwLjgsIDEyLCA0LjIsIDEuNiwgMS4yLCB3YWxsTWF0KTtcblxuICAgIC8vIE1pZC1maWVsZCBjb3ZlciBjcmF0ZXMgJiBwaWxsYXJzIChrZWVwaW5nIGNlbnRlciBzaWdodGxpbmUgb3BlbiEpXG4gICAgY29uc3QgcGlsbGFyczogQXJyYXk8W251bWJlciwgbnVtYmVyLCBudW1iZXIsIG51bWJlciwgbnVtYmVyXT4gPSBpc0Jvc3NNYXBcbiAgICAgID8gW1xuICAgICAgICAgIFstMTQsIC0xMCwgMy4yLCA1LjUsIDMuMl0sXG4gICAgICAgICAgWzE0LCAtMTAsIDMuMiwgNS41LCAzLjJdLFxuICAgICAgICAgIFstMTQsIDYsIDMuMiwgNS41LCAzLjJdLFxuICAgICAgICAgIFsxNCwgNiwgMy4yLCA1LjUsIDMuMl0sXG4gICAgICAgICAgWy02LCAtMiwgMy4wLCAxLjYsIDEuMl0sXG4gICAgICAgICAgWzYsIC0yLCAzLjAsIDEuNiwgMS4yXSxcbiAgICAgICAgXVxuICAgICAgOiBbXG4gICAgICAgICAgWy0xMiwgMCwgNC41LCAzLjIsIDQuNV0sXG4gICAgICAgICAgWzEyLCAwLCA0LjUsIDMuMiwgNC41XSxcbiAgICAgICAgICBbLTE4LCAtMTQsIDUuNSwgNC4yLCAzLjJdLFxuICAgICAgICAgIFsxOCwgLTE0LCA1LjUsIDQuMiwgMy4yXSxcbiAgICAgICAgICBbLTUuNSwgLTksIDMuNCwgMS43LCAxLjNdLFxuICAgICAgICAgIFs1LjUsIC05LCAzLjQsIDEuNywgMS4zXSxcbiAgICAgICAgICBbMCwgLTE4LCA4LjAsIDMuMCwgMi40XSxcbiAgICAgICAgXTtcblxuICAgIGZvciAoY29uc3QgW3gsIHosIHcsIGgsIGRdIG9mIHBpbGxhcnMpIHtcbiAgICAgIGNvbnN0IGppdHRlciA9ICgocyAqIDMpICUgNSkgLSAyO1xuICAgICAgY29uc3QgcHggPSB4ICsgKE1hdGguYWJzKHgpID4gOCA/IGppdHRlciAqIDAuNCA6IDApO1xuICAgICAgdGhpcy5hZGRCbG9jayhweCwgaCAvIDIsIHosIHcsIGgsIGQsIHdhbGxNYXQpO1xuICAgICAgLy8gQ29sb3JlZCB0YWN0aWNhbCBzdHJpcGUgdHJpbVxuICAgICAgY29uc3QgdHJpbSA9IG5ldyBUSFJFRS5NZXNoKG5ldyBUSFJFRS5Cb3hHZW9tZXRyeSh3ICsgMC4wOCwgMC4yNSwgZCArIDAuMDgpLCBhY2NlbnRNYXQpO1xuICAgICAgdHJpbS5wb3NpdGlvbi5zZXQocHgsIGggLSAwLjM1LCB6KTtcbiAgICAgIHRoaXMuZ3JvdXAuYWRkKHRyaW0pO1xuICAgICAgdGhpcy5jb3ZlclBvaW50cy5wdXNoKG5ldyBUSFJFRS5WZWN0b3IzKHB4LCAwLCB6ICsgZCAqIDAuNSArIDEuNSkpO1xuICAgICAgdGhpcy5jb3ZlclBvaW50cy5wdXNoKG5ldyBUSFJFRS5WZWN0b3IzKHB4LCAwLCB6IC0gZCAqIDAuNSAtIDEuNSkpO1xuICAgIH1cblxuICAgIC8vIEVsZXZhdGVkIGNvcm5lciBzbmlwZXIgYnVua2VyIHBsYXRmb3JtcyB3aXRoIHN0ZXAgYmxvY2tzXG4gICAgdGhpcy5hZGRCbG9jaygtaHMgKyA2LCAxLjQsIC1ocyArIDYsIDgsIDIuOCwgOCwgd2FsbE1hdCk7XG4gICAgdGhpcy5hZGRCbG9jaygtaHMgKyA2LCAwLjcsIC1ocyArIDExLjUsIDQsIDEuNCwgMywgd2FsbE1hdCk7XG4gICAgdGhpcy5hZGRCbG9jayhocyAtIDYsIDEuNCwgLWhzICsgNiwgOCwgMi44LCA4LCB3YWxsTWF0KTtcbiAgICB0aGlzLmFkZEJsb2NrKGhzIC0gNiwgMC43LCAtaHMgKyAxMS41LCA0LCAxLjQsIDMsIHdhbGxNYXQpO1xuXG4gICAgLy8gRXhwbG9zaXZlIFJlZCBCYXJyZWxzIChtYXRjaGluZyByZWZlcmVuY2UgaW1hZ2VzISlcbiAgICBjb25zdCBiYXJyZWxDb29yZHM6IEFycmF5PFtudW1iZXIsIG51bWJlcl0+ID0gW1xuICAgICAgWy00LjIsIDQuNV0sXG4gICAgICBbNC4yLCA0LjVdLFxuICAgICAgWy05LjUsIC02LjVdLFxuICAgICAgWzkuNSwgLTYuNV0sXG4gICAgICBbMCwgLTEzLjVdLFxuICAgICAgWy0xNSwgMTFdLFxuICAgICAgWzE1LCAxMV0sXG4gICAgXTtcbiAgICBiYXJyZWxDb29yZHMuZm9yRWFjaCgoW2J4LCBiel0sIGlkeCkgPT4ge1xuICAgICAgY29uc3QgbWVzaCA9IHRoaXMuYXNzZXRzLmNsb25lQmFycmVsKCk7XG4gICAgICBtZXNoLnBvc2l0aW9uLnNldChieCwgMCwgYnopO1xuICAgICAgY29uc3QgaWQgPSBgYmFycmVsXyR7aWR4fWA7XG4gICAgICBtZXNoLnRyYXZlcnNlKChvKSA9PiB7XG4gICAgICAgIGlmIChvIGluc3RhbmNlb2YgVEhSRUUuTWVzaCkge1xuICAgICAgICAgIG8udXNlckRhdGEuYmFycmVsSWQgPSBpZDtcbiAgICAgICAgfVxuICAgICAgfSk7XG4gICAgICB0aGlzLmdyb3VwLmFkZChtZXNoKTtcbiAgICAgIHRoaXMuYmFycmVscy5wdXNoKHtcbiAgICAgICAgaWQsXG4gICAgICAgIG1lc2gsXG4gICAgICAgIHBvc2l0aW9uOiBuZXcgVEhSRUUuVmVjdG9yMyhieCwgMC42LCBieiksXG4gICAgICAgIGhwOiA0MCxcbiAgICAgICAgZXhwbG9kZWQ6IGZhbHNlLFxuICAgICAgfSk7XG4gICAgfSk7XG5cbiAgICAvLyBNZWRraXQgcGlja3Vwc1xuICAgIGNvbnN0IG1lZENvb3JkczogQXJyYXk8W251bWJlciwgbnVtYmVyXT4gPSBbXG4gICAgICBbLTE4LCAyXSxcbiAgICAgIFsxOCwgMl0sXG4gICAgICBbMCwgMTRdLFxuICAgIF07XG4gICAgZm9yIChjb25zdCBbbXgsIG16XSBvZiBtZWRDb29yZHMpIHtcbiAgICAgIGNvbnN0IG1lc2ggPSB0aGlzLmFzc2V0cy5jbG9uZUdlYXIoJ21lZGtpdCcpO1xuICAgICAgbWVzaC5wb3NpdGlvbi5zZXQobXgsIDAuMTIsIG16KTtcbiAgICAgIHRoaXMuZ3JvdXAuYWRkKG1lc2gpO1xuICAgICAgdGhpcy5tZWRraXRzLnB1c2goe1xuICAgICAgICBtZXNoLFxuICAgICAgICBwb3NpdGlvbjogbmV3IFRIUkVFLlZlY3RvcjMobXgsIDAuNCwgbXopLFxuICAgICAgICBhY3RpdmU6IHRydWUsXG4gICAgICAgIHJlc3Bhd25UaW1lcjogMCxcbiAgICAgIH0pO1xuICAgIH1cblxuICAgIC8vIEVuZW15IC8gTXVsdGlwbGF5ZXIgc3Bhd24gcG9pbnRzXG4gICAgdGhpcy5zcGF3blBvaW50cy5wdXNoKFxuICAgICAgbmV3IFRIUkVFLlZlY3RvcjMoLTEyLCAwLCAtMjIpLFxuICAgICAgbmV3IFRIUkVFLlZlY3RvcjMoMTIsIDAsIC0yMiksXG4gICAgICBuZXcgVEhSRUUuVmVjdG9yMygwLCAwLCAtMjQpLFxuICAgICAgbmV3IFRIUkVFLlZlY3RvcjMoLTIyLCAwLCAtNiksXG4gICAgICBuZXcgVEhSRUUuVmVjdG9yMygyMiwgMCwgLTYpLFxuICAgICAgbmV3IFRIUkVFLlZlY3RvcjMoLTE4LCAwLCAtMTgpLFxuICAgICAgbmV3IFRIUkVFLlZlY3RvcjMoMTgsIDAsIC0xOCksXG4gICAgICBuZXcgVEhSRUUuVmVjdG9yMygtMjIsIDAsIDEwKSxcbiAgICAgIG5ldyBUSFJFRS5WZWN0b3IzKDIyLCAwLCAxMClcbiAgICApO1xuICB9XG5cbiAgcHJpdmF0ZSBhZGRCbG9jayhcbiAgICB4OiBudW1iZXIsXG4gICAgeTogbnVtYmVyLFxuICAgIHo6IG51bWJlcixcbiAgICB3OiBudW1iZXIsXG4gICAgaDogbnVtYmVyLFxuICAgIGQ6IG51bWJlcixcbiAgICBtYXQ6IFRIUkVFLk1hdGVyaWFsXG4gICk6IHZvaWQge1xuICAgIGNvbnN0IG1lc2ggPSBuZXcgVEhSRUUuTWVzaChuZXcgVEhSRUUuQm94R2VvbWV0cnkodywgaCwgZCksIG1hdCk7XG4gICAgbWVzaC5wb3NpdGlvbi5zZXQoeCwgeSwgeik7XG4gICAgbWVzaC5jYXN0U2hhZG93ID0gdHJ1ZTtcbiAgICBtZXNoLnJlY2VpdmVTaGFkb3cgPSB0cnVlO1xuICAgIHRoaXMuZ3JvdXAuYWRkKG1lc2gpO1xuICAgIHRoaXMuc29saWRNZXNoZXMucHVzaChtZXNoKTtcbiAgICB0aGlzLmNvbGxpZGVycy5wdXNoKHtcbiAgICAgIG1pblg6IHggLSB3IC8gMixcbiAgICAgIG1heFg6IHggKyB3IC8gMixcbiAgICAgIG1pblk6IHkgLSBoIC8gMixcbiAgICAgIG1heFk6IHkgKyBoIC8gMixcbiAgICAgIG1pblo6IHogLSBkIC8gMixcbiAgICAgIG1heFo6IHogKyBkIC8gMixcbiAgICB9KTtcbiAgfVxuXG4gIHB1YmxpYyByZXNvbHZlQ3lsaW5kZXJNb3ZlKFxuICAgIHBvczogVEhSRUUuVmVjdG9yMyxcbiAgICByYWRpdXM6IG51bWJlcixcbiAgICBoZWlnaHQ6IG51bWJlclxuICApOiB7IGdyb3VuZGVkWTogbnVtYmVyIH0ge1xuICAgIGNvbnN0IGJvdW5kID0gdGhpcy5hcmVuYUhhbGZTaXplIC0gMS4yIC0gcmFkaXVzO1xuICAgIHBvcy54ID0gVEhSRUUuTWF0aFV0aWxzLmNsYW1wKHBvcy54LCAtYm91bmQsIGJvdW5kKTtcbiAgICBwb3MueiA9IFRIUkVFLk1hdGhVdGlscy5jbGFtcChwb3MueiwgLWJvdW5kLCBib3VuZCk7XG5cbiAgICBsZXQgZ3JvdW5kZWRZID0gMDtcblxuICAgIGZvciAoY29uc3QgYyBvZiB0aGlzLmNvbGxpZGVycykge1xuICAgICAgLy8gQ2hlY2sgaWYgc3RhbmRpbmcgb24gdG9wIG9mIGJsb2NrXG4gICAgICBpZiAoXG4gICAgICAgIHBvcy54ICsgcmFkaXVzID4gYy5taW5YICYmXG4gICAgICAgIHBvcy54IC0gcmFkaXVzIDwgYy5tYXhYICYmXG4gICAgICAgIHBvcy56ICsgcmFkaXVzID4gYy5taW5aICYmXG4gICAgICAgIHBvcy56IC0gcmFkaXVzIDwgYy5tYXhaXG4gICAgICApIHtcbiAgICAgICAgaWYgKHBvcy55ID49IGMubWF4WSAtIDAuNTUpIHtcbiAgICAgICAgICBncm91bmRlZFkgPSBNYXRoLm1heChncm91bmRlZFksIGMubWF4WSk7XG4gICAgICAgICAgY29udGludWU7XG4gICAgICAgIH1cbiAgICAgICAgaWYgKHBvcy55ICsgaGVpZ2h0IDw9IGMubWluWSkgY29udGludWU7XG5cbiAgICAgICAgLy8gSG9yaXpvbnRhbCBwdXNoLW91dCBhbG9uZyBtaW5pbXVtIHBlbmV0cmF0aW9uIGF4aXNcbiAgICAgICAgY29uc3QgcGVuTGVmdCA9IHBvcy54ICsgcmFkaXVzIC0gYy5taW5YO1xuICAgICAgICBjb25zdCBwZW5SaWdodCA9IGMubWF4WCAtIChwb3MueCAtIHJhZGl1cyk7XG4gICAgICAgIGNvbnN0IHBlbkZyb250ID0gcG9zLnogKyByYWRpdXMgLSBjLm1pblo7XG4gICAgICAgIGNvbnN0IHBlbkJhY2sgPSBjLm1heFogLSAocG9zLnogLSByYWRpdXMpO1xuICAgICAgICBjb25zdCBtaW5QZW4gPSBNYXRoLm1pbihwZW5MZWZ0LCBwZW5SaWdodCwgcGVuRnJvbnQsIHBlbkJhY2spO1xuXG4gICAgICAgIGlmIChtaW5QZW4gPT09IHBlbkxlZnQpIHBvcy54ID0gYy5taW5YIC0gcmFkaXVzO1xuICAgICAgICBlbHNlIGlmIChtaW5QZW4gPT09IHBlblJpZ2h0KSBwb3MueCA9IGMubWF4WCArIHJhZGl1cztcbiAgICAgICAgZWxzZSBpZiAobWluUGVuID09PSBwZW5Gcm9udCkgcG9zLnogPSBjLm1pblogLSByYWRpdXM7XG4gICAgICAgIGVsc2UgcG9zLnogPSBjLm1heFogKyByYWRpdXM7XG4gICAgICB9XG4gICAgfVxuICAgIHJldHVybiB7IGdyb3VuZGVkWSB9O1xuICB9XG5cbiAgcHVibGljIHVwZGF0ZShkdDogbnVtYmVyLCBlbGFwc2VkOiBudW1iZXIpOiB2b2lkIHtcbiAgICBmb3IgKGNvbnN0IG1rIG9mIHRoaXMubWVka2l0cykge1xuICAgICAgaWYgKG1rLmFjdGl2ZSkge1xuICAgICAgICBtay5tZXNoLnJvdGF0aW9uLnkgPSBlbGFwc2VkICogMS42O1xuICAgICAgICBtay5tZXNoLnBvc2l0aW9uLnkgPSAwLjE0ICsgTWF0aC5zaW4oZWxhcHNlZCAqIDMuMikgKiAwLjA4O1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgbWsucmVzcGF3blRpbWVyIC09IGR0O1xuICAgICAgICBpZiAobWsucmVzcGF3blRpbWVyIDw9IDApIHtcbiAgICAgICAgICBtay5hY3RpdmUgPSB0cnVlO1xuICAgICAgICAgIG1rLm1lc2gudmlzaWJsZSA9IHRydWU7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICBwdWJsaWMgY2xlYXIoKTogdm9pZCB7XG4gICAgd2hpbGUgKHRoaXMuZ3JvdXAuY2hpbGRyZW4ubGVuZ3RoID4gMCkge1xuICAgICAgdGhpcy5ncm91cC5yZW1vdmUodGhpcy5ncm91cC5jaGlsZHJlblswXSk7XG4gICAgfVxuICAgIHRoaXMuY29sbGlkZXJzLmxlbmd0aCA9IDA7XG4gICAgdGhpcy5zb2xpZE1lc2hlcy5sZW5ndGggPSAwO1xuICAgIHRoaXMuYmFycmVscy5sZW5ndGggPSAwO1xuICAgIHRoaXMubWVka2l0cy5sZW5ndGggPSAwO1xuICAgIHRoaXMuc3Bhd25Qb2ludHMubGVuZ3RoID0gMDtcbiAgICB0aGlzLmNvdmVyUG9pbnRzLmxlbmd0aCA9IDA7XG4gIH1cbn1cbiIsICJleHBvcnQgY2xhc3MgSW5wdXRDb250cm9sbGVyIHtcbiAgcHVibGljIG1vdmVYID0gMDtcbiAgcHVibGljIG1vdmVaID0gMDtcbiAgcHVibGljIGxvb2tEZWx0YVggPSAwO1xuICBwdWJsaWMgbG9va0RlbHRhWSA9IDA7XG4gIHB1YmxpYyBmaXJpbmcgPSBmYWxzZTtcbiAgcHVibGljIGFpbWluZyA9IGZhbHNlO1xuICBwdWJsaWMgc3ByaW50aW5nID0gZmFsc2U7XG4gIHB1YmxpYyBjcm91Y2hpbmcgPSBmYWxzZTtcbiAgcHVibGljIGp1bXBSZXF1ZXN0ZWQgPSBmYWxzZTtcbiAgcHVibGljIHJlbG9hZFJlcXVlc3RlZCA9IGZhbHNlO1xuICBwdWJsaWMgc3dpdGNoV2VhcG9uRGVsdGEgPSAwO1xuICBwdWJsaWMgcmVxdWVzdGVkU2xvdDogbnVtYmVyIHwgbnVsbCA9IG51bGw7XG4gIHB1YmxpYyB0b2dnbGVDYW1SZXF1ZXN0ZWQgPSBmYWxzZTtcbiAgcHVibGljIGlzVG91Y2hEZXZpY2UgPSBmYWxzZTtcbiAgcHVibGljIHBvaW50ZXJMb2NrZWQgPSBmYWxzZTtcblxuICBwcml2YXRlIGtleXMgPSBuZXcgU2V0PHN0cmluZz4oKTtcbiAgcHJpdmF0ZSBzZW5zaXRpdml0eSA9IDEuMDtcbiAgcHJpdmF0ZSBjYW52YXM6IEhUTUxDYW52YXNFbGVtZW50O1xuICBwcml2YXRlIGFjdGl2ZSA9IGZhbHNlO1xuXG4gIC8vIFRvdWNoIHRyYWNraW5nXG4gIHByaXZhdGUgam95VG91Y2hJZDogbnVtYmVyIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgam95T3JpZ2luWCA9IDA7XG4gIHByaXZhdGUgam95T3JpZ2luWSA9IDA7XG4gIHByaXZhdGUgbG9va1RvdWNoSWQ6IG51bWJlciB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGxvb2tMYXN0WCA9IDA7XG4gIHByaXZhdGUgbG9va0xhc3RZID0gMDtcbiAgcHJpdmF0ZSBtb3VzZURyYWdnaW5nID0gZmFsc2U7XG5cbiAgY29uc3RydWN0b3IoY2FudmFzOiBIVE1MQ2FudmFzRWxlbWVudCkge1xuICAgIHRoaXMuY2FudmFzID0gY2FudmFzO1xuICAgIHRoaXMuaXNUb3VjaERldmljZSA9XG4gICAgICB3aW5kb3cubWF0Y2hNZWRpYSgnKHBvaW50ZXI6IGNvYXJzZSknKS5tYXRjaGVzIHx8ICdvbnRvdWNoc3RhcnQnIGluIHdpbmRvdztcbiAgICB0aGlzLmJpbmREZXNrdG9wKCk7XG4gICAgdGhpcy5iaW5kVG91Y2goKTtcbiAgfVxuXG4gIHB1YmxpYyBzZXRTZW5zaXRpdml0eShzOiBudW1iZXIpOiB2b2lkIHtcbiAgICB0aGlzLnNlbnNpdGl2aXR5ID0gcztcbiAgfVxuXG4gIHB1YmxpYyBzZXRBY3RpdmUoYWN0aXZlOiBib29sZWFuKTogdm9pZCB7XG4gICAgdGhpcy5hY3RpdmUgPSBhY3RpdmU7XG4gICAgaWYgKCFhY3RpdmUpIHtcbiAgICAgIHRoaXMuZmlyaW5nID0gZmFsc2U7XG4gICAgICB0aGlzLmFpbWluZyA9IGZhbHNlO1xuICAgICAgdGhpcy5zcHJpbnRpbmcgPSBmYWxzZTtcbiAgICAgIHRoaXMubW92ZVggPSAwO1xuICAgICAgdGhpcy5tb3ZlWiA9IDA7XG4gICAgICB0aGlzLmxvb2tEZWx0YVggPSAwO1xuICAgICAgdGhpcy5sb29rRGVsdGFZID0gMDtcbiAgICAgIHRoaXMua2V5cy5jbGVhcigpO1xuICAgICAgaWYgKGRvY3VtZW50LnBvaW50ZXJMb2NrRWxlbWVudCA9PT0gdGhpcy5jYW52YXMpIHtcbiAgICAgICAgZG9jdW1lbnQuZXhpdFBvaW50ZXJMb2NrPy4oKTtcbiAgICAgIH1cbiAgICB9XG4gICAgY29uc3QgdG91Y2hMYXllciA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd0b3VjaC1sYXllcicpO1xuICAgIGlmICh0b3VjaExheWVyKSB7XG4gICAgICB0b3VjaExheWVyLmNsYXNzTGlzdC50b2dnbGUoJ2hpZGRlbicsICFhY3RpdmUgfHwgIXRoaXMuaXNUb3VjaERldmljZSk7XG4gICAgfVxuICAgIGNvbnN0IGxvY2tCYW5uZXIgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnbG9jay1iYW5uZXInKTtcbiAgICBpZiAobG9ja0Jhbm5lcikge1xuICAgICAgbG9ja0Jhbm5lci5jbGFzc0xpc3QudG9nZ2xlKCdoaWRkZW4nLCAhYWN0aXZlIHx8IHRoaXMuaXNUb3VjaERldmljZSB8fCB0aGlzLnBvaW50ZXJMb2NrZWQpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgYmluZERlc2t0b3AoKTogdm9pZCB7XG4gICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCAoZSkgPT4ge1xuICAgICAgaWYgKCF0aGlzLmFjdGl2ZSkgcmV0dXJuO1xuICAgICAgdGhpcy5rZXlzLmFkZChlLmNvZGUpO1xuICAgICAgaWYgKGUuY29kZSA9PT0gJ1NwYWNlJykgdGhpcy5qdW1wUmVxdWVzdGVkID0gdHJ1ZTtcbiAgICAgIGlmIChlLmNvZGUgPT09ICdLZXlSJykgdGhpcy5yZWxvYWRSZXF1ZXN0ZWQgPSB0cnVlO1xuICAgICAgaWYgKGUuY29kZSA9PT0gJ0tleUMnKSB0aGlzLmNyb3VjaGluZyA9ICF0aGlzLmNyb3VjaGluZztcbiAgICAgIGlmIChlLmNvZGUgPT09ICdLZXlRJykgdGhpcy5zd2l0Y2hXZWFwb25EZWx0YSA9IDE7XG4gICAgICBpZiAoZS5jb2RlID09PSAnS2V5VicpIHRoaXMudG9nZ2xlQ2FtUmVxdWVzdGVkID0gdHJ1ZTtcbiAgICAgIGlmIChlLmNvZGUuc3RhcnRzV2l0aCgnRGlnaXQnKSkge1xuICAgICAgICBjb25zdCBuID0gcGFyc2VJbnQoZS5jb2RlLnJlcGxhY2UoJ0RpZ2l0JywgJycpLCAxMCk7XG4gICAgICAgIGlmIChuID49IDEgJiYgbiA8PSA3KSB0aGlzLnJlcXVlc3RlZFNsb3QgPSBuO1xuICAgICAgfVxuICAgIH0pO1xuXG4gICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ2tleXVwJywgKGUpID0+IHtcbiAgICAgIHRoaXMua2V5cy5kZWxldGUoZS5jb2RlKTtcbiAgICB9KTtcblxuICAgIHRoaXMuY2FudmFzLmFkZEV2ZW50TGlzdGVuZXIoJ21vdXNlZG93bicsIChlKSA9PiB7XG4gICAgICBpZiAoIXRoaXMuYWN0aXZlIHx8IHRoaXMuaXNUb3VjaERldmljZSkgcmV0dXJuO1xuICAgICAgaWYgKCF0aGlzLnBvaW50ZXJMb2NrZWQgJiYgdGhpcy5jYW52YXMucmVxdWVzdFBvaW50ZXJMb2NrKSB7XG4gICAgICAgIHRyeSB7XG4gICAgICAgICAgdGhpcy5jYW52YXMucmVxdWVzdFBvaW50ZXJMb2NrKCk7XG4gICAgICAgIH0gY2F0Y2gge1xuICAgICAgICAgIC8vIGZhbGxiYWNrIGRyYWcgbG9va1xuICAgICAgICB9XG4gICAgICB9XG4gICAgICBpZiAoZS5idXR0b24gPT09IDApIHtcbiAgICAgICAgdGhpcy5maXJpbmcgPSB0cnVlO1xuICAgICAgICB0aGlzLm1vdXNlRHJhZ2dpbmcgPSB0cnVlO1xuICAgICAgfSBlbHNlIGlmIChlLmJ1dHRvbiA9PT0gMikge1xuICAgICAgICB0aGlzLmFpbWluZyA9IHRydWU7XG4gICAgICB9XG4gICAgfSk7XG5cbiAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcignbW91c2V1cCcsIChlKSA9PiB7XG4gICAgICBpZiAoZS5idXR0b24gPT09IDApIHtcbiAgICAgICAgdGhpcy5maXJpbmcgPSBmYWxzZTtcbiAgICAgICAgdGhpcy5tb3VzZURyYWdnaW5nID0gZmFsc2U7XG4gICAgICB9IGVsc2UgaWYgKGUuYnV0dG9uID09PSAyKSB7XG4gICAgICAgIHRoaXMuYWltaW5nID0gZmFsc2U7XG4gICAgICB9XG4gICAgfSk7XG5cbiAgICB0aGlzLmNhbnZhcy5hZGRFdmVudExpc3RlbmVyKCdjb250ZXh0bWVudScsIChlKSA9PiBlLnByZXZlbnREZWZhdWx0KCkpO1xuXG4gICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ21vdXNlbW92ZScsIChlKSA9PiB7XG4gICAgICBpZiAoIXRoaXMuYWN0aXZlIHx8IHRoaXMuaXNUb3VjaERldmljZSkgcmV0dXJuO1xuICAgICAgaWYgKHRoaXMucG9pbnRlckxvY2tlZCB8fCB0aGlzLm1vdXNlRHJhZ2dpbmcpIHtcbiAgICAgICAgdGhpcy5sb29rRGVsdGFYICs9IGUubW92ZW1lbnRYICogMC4wMDI0ICogdGhpcy5zZW5zaXRpdml0eTtcbiAgICAgICAgdGhpcy5sb29rRGVsdGFZICs9IGUubW92ZW1lbnRZICogMC4wMDIyICogdGhpcy5zZW5zaXRpdml0eTtcbiAgICAgIH1cbiAgICB9KTtcblxuICAgIGRvY3VtZW50LmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJsb2NrY2hhbmdlJywgKCkgPT4ge1xuICAgICAgdGhpcy5wb2ludGVyTG9ja2VkID0gZG9jdW1lbnQucG9pbnRlckxvY2tFbGVtZW50ID09PSB0aGlzLmNhbnZhcztcbiAgICAgIGNvbnN0IGxvY2tCYW5uZXIgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnbG9jay1iYW5uZXInKTtcbiAgICAgIGlmIChsb2NrQmFubmVyICYmIHRoaXMuYWN0aXZlICYmICF0aGlzLmlzVG91Y2hEZXZpY2UpIHtcbiAgICAgICAgbG9ja0Jhbm5lci5jbGFzc0xpc3QudG9nZ2xlKCdoaWRkZW4nLCB0aGlzLnBvaW50ZXJMb2NrZWQpO1xuICAgICAgfVxuICAgIH0pO1xuXG4gICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ3doZWVsJywgKGUpID0+IHtcbiAgICAgIGlmICghdGhpcy5hY3RpdmUpIHJldHVybjtcbiAgICAgIHRoaXMuc3dpdGNoV2VhcG9uRGVsdGEgPSBlLmRlbHRhWSA+IDAgPyAxIDogLTE7XG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIGJpbmRUb3VjaCgpOiB2b2lkIHtcbiAgICBjb25zdCBqb3lab25lID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2pveS16b25lJyk7XG4gICAgY29uc3Qgam95S25vYiA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdqb3kta25vYicpO1xuICAgIGNvbnN0IGxvb2tab25lID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2xvb2stem9uZScpO1xuXG4gICAgY29uc3QgdXBkYXRlSm95ID0gKGN4OiBudW1iZXIsIGN5OiBudW1iZXIpID0+IHtcbiAgICAgIGNvbnN0IGR4ID0gY3ggLSB0aGlzLmpveU9yaWdpblg7XG4gICAgICBjb25zdCBkeSA9IGN5IC0gdGhpcy5qb3lPcmlnaW5ZO1xuICAgICAgY29uc3QgbWF4UiA9IDQ2O1xuICAgICAgY29uc3QgZGlzdCA9IE1hdGguaHlwb3QoZHgsIGR5KTtcbiAgICAgIGNvbnN0IGNsYW1wZWQgPSBNYXRoLm1pbihkaXN0LCBtYXhSKTtcbiAgICAgIGNvbnN0IGFuZyA9IE1hdGguYXRhbjIoZHksIGR4KTtcbiAgICAgIGNvbnN0IG54ID0gZGlzdCA+IDQgPyAoTWF0aC5jb3MoYW5nKSAqIGNsYW1wZWQpIC8gbWF4UiA6IDA7XG4gICAgICBjb25zdCBueSA9IGRpc3QgPiA0ID8gKE1hdGguc2luKGFuZykgKiBjbGFtcGVkKSAvIG1heFIgOiAwO1xuICAgICAgdGhpcy5tb3ZlWCA9IG54O1xuICAgICAgdGhpcy5tb3ZlWiA9IG55O1xuICAgICAgaWYgKGpveUtub2IpIHtcbiAgICAgICAgam95S25vYi5zdHlsZS50cmFuc2Zvcm0gPSBgdHJhbnNsYXRlKCR7bnggKiBtYXhSfXB4LCAke255ICogbWF4Un1weClgO1xuICAgICAgfVxuICAgIH07XG5cbiAgICBqb3lab25lPy5hZGRFdmVudExpc3RlbmVyKCd0b3VjaHN0YXJ0JywgKGUpID0+IHtcbiAgICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICAgIHRoaXMuaXNUb3VjaERldmljZSA9IHRydWU7XG4gICAgICBjb25zdCB0ID0gZS5jaGFuZ2VkVG91Y2hlc1swXTtcbiAgICAgIHRoaXMuam95VG91Y2hJZCA9IHQuaWRlbnRpZmllcjtcbiAgICAgIGNvbnN0IHJlY3QgPSBqb3lab25lLmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpO1xuICAgICAgdGhpcy5qb3lPcmlnaW5YID0gcmVjdC5sZWZ0ICsgcmVjdC53aWR0aCAvIDI7XG4gICAgICB0aGlzLmpveU9yaWdpblkgPSByZWN0LnRvcCArIHJlY3QuaGVpZ2h0IC8gMjtcbiAgICAgIHVwZGF0ZUpveSh0LmNsaWVudFgsIHQuY2xpZW50WSk7XG4gICAgfSwgeyBwYXNzaXZlOiBmYWxzZSB9KTtcblxuICAgIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKCd0b3VjaG1vdmUnLCAoZSkgPT4ge1xuICAgICAgaWYgKCF0aGlzLmFjdGl2ZSkgcmV0dXJuO1xuICAgICAgZm9yIChsZXQgaSA9IDA7IGkgPCBlLmNoYW5nZWRUb3VjaGVzLmxlbmd0aDsgaSsrKSB7XG4gICAgICAgIGNvbnN0IHQgPSBlLmNoYW5nZWRUb3VjaGVzW2ldO1xuICAgICAgICBpZiAodC5pZGVudGlmaWVyID09PSB0aGlzLmpveVRvdWNoSWQpIHtcbiAgICAgICAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgICAgICAgdXBkYXRlSm95KHQuY2xpZW50WCwgdC5jbGllbnRZKTtcbiAgICAgICAgfSBlbHNlIGlmICh0LmlkZW50aWZpZXIgPT09IHRoaXMubG9va1RvdWNoSWQpIHtcbiAgICAgICAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgICAgICAgY29uc3QgZHggPSB0LmNsaWVudFggLSB0aGlzLmxvb2tMYXN0WDtcbiAgICAgICAgICBjb25zdCBkeSA9IHQuY2xpZW50WSAtIHRoaXMubG9va0xhc3RZO1xuICAgICAgICAgIHRoaXMubG9va0xhc3RYID0gdC5jbGllbnRYO1xuICAgICAgICAgIHRoaXMubG9va0xhc3RZID0gdC5jbGllbnRZO1xuICAgICAgICAgIHRoaXMubG9va0RlbHRhWCArPSBkeCAqIDAuMDA1NSAqIHRoaXMuc2Vuc2l0aXZpdHk7XG4gICAgICAgICAgdGhpcy5sb29rRGVsdGFZICs9IGR5ICogMC4wMDQ1ICogdGhpcy5zZW5zaXRpdml0eTtcbiAgICAgICAgfVxuICAgICAgfVxuICAgIH0sIHsgcGFzc2l2ZTogZmFsc2UgfSk7XG5cbiAgICBjb25zdCBlbmRUb3VjaCA9IChlOiBUb3VjaEV2ZW50KSA9PiB7XG4gICAgICBmb3IgKGxldCBpID0gMDsgaSA8IGUuY2hhbmdlZFRvdWNoZXMubGVuZ3RoOyBpKyspIHtcbiAgICAgICAgY29uc3QgdCA9IGUuY2hhbmdlZFRvdWNoZXNbaV07XG4gICAgICAgIGlmICh0LmlkZW50aWZpZXIgPT09IHRoaXMuam95VG91Y2hJZCkge1xuICAgICAgICAgIHRoaXMuam95VG91Y2hJZCA9IG51bGw7XG4gICAgICAgICAgdGhpcy5tb3ZlWCA9IDA7XG4gICAgICAgICAgdGhpcy5tb3ZlWiA9IDA7XG4gICAgICAgICAgaWYgKGpveUtub2IpIGpveUtub2Iuc3R5bGUudHJhbnNmb3JtID0gJ3RyYW5zbGF0ZSgwcHgsIDBweCknO1xuICAgICAgICB9XG4gICAgICAgIGlmICh0LmlkZW50aWZpZXIgPT09IHRoaXMubG9va1RvdWNoSWQpIHtcbiAgICAgICAgICB0aGlzLmxvb2tUb3VjaElkID0gbnVsbDtcbiAgICAgICAgfVxuICAgICAgfVxuICAgIH07XG4gICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ3RvdWNoZW5kJywgZW5kVG91Y2gpO1xuICAgIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKCd0b3VjaGNhbmNlbCcsIGVuZFRvdWNoKTtcblxuICAgIGxvb2tab25lPy5hZGRFdmVudExpc3RlbmVyKCd0b3VjaHN0YXJ0JywgKGUpID0+IHtcbiAgICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICAgIGNvbnN0IHQgPSBlLmNoYW5nZWRUb3VjaGVzWzBdO1xuICAgICAgdGhpcy5sb29rVG91Y2hJZCA9IHQuaWRlbnRpZmllcjtcbiAgICAgIHRoaXMubG9va0xhc3RYID0gdC5jbGllbnRYO1xuICAgICAgdGhpcy5sb29rTGFzdFkgPSB0LmNsaWVudFk7XG4gICAgfSwgeyBwYXNzaXZlOiBmYWxzZSB9KTtcblxuICAgIGNvbnN0IGJpbmRIb2xkID0gKGlkOiBzdHJpbmcsIG9uU2V0OiAoZG93bjogYm9vbGVhbikgPT4gdm9pZCkgPT4ge1xuICAgICAgY29uc3QgZWwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZChpZCk7XG4gICAgICBpZiAoIWVsKSByZXR1cm47XG4gICAgICBlbC5hZGRFdmVudExpc3RlbmVyKCd0b3VjaHN0YXJ0JywgKGUpID0+IHtcbiAgICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgICBlbC5jbGFzc0xpc3QuYWRkKCdhY3RpdmUnKTtcbiAgICAgICAgb25TZXQodHJ1ZSk7XG4gICAgICB9LCB7IHBhc3NpdmU6IGZhbHNlIH0pO1xuICAgICAgY29uc3Qgb2ZmID0gKCkgPT4ge1xuICAgICAgICBlbC5jbGFzc0xpc3QucmVtb3ZlKCdhY3RpdmUnKTtcbiAgICAgICAgb25TZXQoZmFsc2UpO1xuICAgICAgfTtcbiAgICAgIGVsLmFkZEV2ZW50TGlzdGVuZXIoJ3RvdWNoZW5kJywgb2ZmKTtcbiAgICAgIGVsLmFkZEV2ZW50TGlzdGVuZXIoJ3RvdWNoY2FuY2VsJywgb2ZmKTtcbiAgICB9O1xuXG4gICAgY29uc3QgYmluZFRhcCA9IChpZDogc3RyaW5nLCBvblRhcDogKCkgPT4gdm9pZCkgPT4ge1xuICAgICAgY29uc3QgZWwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZChpZCk7XG4gICAgICBpZiAoIWVsKSByZXR1cm47XG4gICAgICBlbC5hZGRFdmVudExpc3RlbmVyKCd0b3VjaHN0YXJ0JywgKGUpID0+IHtcbiAgICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgICBvblRhcCgpO1xuICAgICAgfSwgeyBwYXNzaXZlOiBmYWxzZSB9KTtcbiAgICB9O1xuXG4gICAgYmluZEhvbGQoJ3Qtc2hvb3QnLCAodikgPT4gKHRoaXMuZmlyaW5nID0gdikpO1xuICAgIGJpbmRUYXAoJ3QtYWltJywgKCkgPT4ge1xuICAgICAgdGhpcy5haW1pbmcgPSAhdGhpcy5haW1pbmc7XG4gICAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndC1haW0nKT8uY2xhc3NMaXN0LnRvZ2dsZSgnYWN0aXZlJywgdGhpcy5haW1pbmcpO1xuICAgIH0pO1xuICAgIGJpbmRUYXAoJ3QtcmVsb2FkJywgKCkgPT4gKHRoaXMucmVsb2FkUmVxdWVzdGVkID0gdHJ1ZSkpO1xuICAgIGJpbmRUYXAoJ3QtanVtcCcsICgpID0+ICh0aGlzLmp1bXBSZXF1ZXN0ZWQgPSB0cnVlKSk7XG4gICAgYmluZFRhcCgndC1jcm91Y2gnLCAoKSA9PiB7XG4gICAgICB0aGlzLmNyb3VjaGluZyA9ICF0aGlzLmNyb3VjaGluZztcbiAgICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd0LWNyb3VjaCcpPy5jbGFzc0xpc3QudG9nZ2xlKCdhY3RpdmUnLCB0aGlzLmNyb3VjaGluZyk7XG4gICAgfSk7XG4gICAgYmluZFRhcCgndC1zd2l0Y2gnLCAoKSA9PiAodGhpcy5zd2l0Y2hXZWFwb25EZWx0YSA9IDEpKTtcbiAgICBiaW5kVGFwKCd0LXNwcmludCcsICgpID0+IHtcbiAgICAgIHRoaXMuc3ByaW50aW5nID0gIXRoaXMuc3ByaW50aW5nO1xuICAgICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3Qtc3ByaW50Jyk/LmNsYXNzTGlzdC50b2dnbGUoJ2FjdGl2ZScsIHRoaXMuc3ByaW50aW5nKTtcbiAgICB9KTtcbiAgfVxuXG4gIHB1YmxpYyBwb2xsKCk6IHZvaWQge1xuICAgIGlmICghdGhpcy5hY3RpdmUpIHJldHVybjtcblxuICAgIC8vIEtleWJvYXJkIG1vdmVtZW50IChvbmx5IG92ZXJyaWRlcyB3aGVuIGtleXMgcHJlc3NlZClcbiAgICBpZiAodGhpcy5qb3lUb3VjaElkID09PSBudWxsKSB7XG4gICAgICBsZXQga3ggPSAwO1xuICAgICAgbGV0IGt6ID0gMDtcbiAgICAgIGlmICh0aGlzLmtleXMuaGFzKCdLZXlXJykgfHwgdGhpcy5rZXlzLmhhcygnQXJyb3dVcCcpKSBreiAtPSAxO1xuICAgICAgaWYgKHRoaXMua2V5cy5oYXMoJ0tleVMnKSB8fCB0aGlzLmtleXMuaGFzKCdBcnJvd0Rvd24nKSkga3ogKz0gMTtcbiAgICAgIGlmICh0aGlzLmtleXMuaGFzKCdLZXlBJykgfHwgdGhpcy5rZXlzLmhhcygnQXJyb3dMZWZ0JykpIGt4IC09IDE7XG4gICAgICBpZiAodGhpcy5rZXlzLmhhcygnS2V5RCcpIHx8IHRoaXMua2V5cy5oYXMoJ0Fycm93UmlnaHQnKSkga3ggKz0gMTtcbiAgICAgIGNvbnN0IGxlbiA9IE1hdGguaHlwb3Qoa3gsIGt6KTtcbiAgICAgIGlmIChsZW4gPiAwKSB7XG4gICAgICAgIHRoaXMubW92ZVggPSBreCAvIGxlbjtcbiAgICAgICAgdGhpcy5tb3ZlWiA9IGt6IC8gbGVuO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgdGhpcy5tb3ZlWCA9IDA7XG4gICAgICAgIHRoaXMubW92ZVogPSAwO1xuICAgICAgfVxuICAgICAgaWYgKCF0aGlzLmlzVG91Y2hEZXZpY2UpIHtcbiAgICAgICAgdGhpcy5zcHJpbnRpbmcgPSB0aGlzLmtleXMuaGFzKCdTaGlmdExlZnQnKSB8fCB0aGlzLmtleXMuaGFzKCdTaGlmdFJpZ2h0Jyk7XG4gICAgICB9XG4gICAgfVxuXG4gICAgLy8gSGFyZHdhcmUgZ2FtZXBhZCBzdXBwb3J0XG4gICAgY29uc3QgcGFkcyA9IG5hdmlnYXRvci5nZXRHYW1lcGFkcz8uKCk7XG4gICAgY29uc3QgZ3AgPSBwYWRzID8gcGFkc1swXSA6IG51bGw7XG4gICAgaWYgKGdwKSB7XG4gICAgICBpZiAoTWF0aC5hYnMoZ3AuYXhlc1swXSkgPiAwLjE4IHx8IE1hdGguYWJzKGdwLmF4ZXNbMV0pID4gMC4xOCkge1xuICAgICAgICB0aGlzLm1vdmVYID0gZ3AuYXhlc1swXTtcbiAgICAgICAgdGhpcy5tb3ZlWiA9IGdwLmF4ZXNbMV07XG4gICAgICB9XG4gICAgICBpZiAoTWF0aC5hYnMoZ3AuYXhlc1syXSkgPiAwLjE1KSB0aGlzLmxvb2tEZWx0YVggKz0gZ3AuYXhlc1syXSAqIDAuMDQ1ICogdGhpcy5zZW5zaXRpdml0eTtcbiAgICAgIGlmIChNYXRoLmFicyhncC5heGVzWzNdKSA+IDAuMTUpIHRoaXMubG9va0RlbHRhWSArPSBncC5heGVzWzNdICogMC4wMzggKiB0aGlzLnNlbnNpdGl2aXR5O1xuICAgICAgaWYgKGdwLmJ1dHRvbnNbN10/LnByZXNzZWQpIHRoaXMuZmlyaW5nID0gdHJ1ZTtcbiAgICAgIGlmIChncC5idXR0b25zWzZdPy5wcmVzc2VkKSB0aGlzLmFpbWluZyA9IHRydWU7XG4gICAgICBpZiAoZ3AuYnV0dG9uc1swXT8ucHJlc3NlZCkgdGhpcy5qdW1wUmVxdWVzdGVkID0gdHJ1ZTtcbiAgICAgIGlmIChncC5idXR0b25zWzJdPy5wcmVzc2VkKSB0aGlzLnJlbG9hZFJlcXVlc3RlZCA9IHRydWU7XG4gICAgfVxuICB9XG5cbiAgcHVibGljIGNvbnN1bWVMb29rKCk6IHsgZHg6IG51bWJlcjsgZHk6IG51bWJlciB9IHtcbiAgICBjb25zdCBvdXQgPSB7IGR4OiB0aGlzLmxvb2tEZWx0YVgsIGR5OiB0aGlzLmxvb2tEZWx0YVkgfTtcbiAgICB0aGlzLmxvb2tEZWx0YVggPSAwO1xuICAgIHRoaXMubG9va0RlbHRhWSA9IDA7XG4gICAgcmV0dXJuIG91dDtcbiAgfVxufVxuIiwgImltcG9ydCAqIGFzIFRIUkVFIGZyb20gJ3RocmVlJztcbmltcG9ydCB0eXBlIHtcbiAgQm9zc0FyY2hldHlwZSxcbiAgRW5lbXlBcmNoZXR5cGUsXG4gIFNvbGRpZXJDb3NtZXRpYyxcbiAgU3RpY2ttYW5BbmltU3RhdGUsXG4gIFdlYXBvbklkLFxufSBmcm9tICcuLi90eXBlcyc7XG5pbXBvcnQgdHlwZSB7IEFzc2V0TGlicmFyeSB9IGZyb20gJy4vYXNzZXRzJztcbmltcG9ydCB7IFN0aWNrbWFuUmlnIH0gZnJvbSAnLi9zdGlja21hbic7XG5cbmV4cG9ydCBpbnRlcmZhY2UgQ29tYmF0YW50IHtcbiAgaWQ6IHN0cmluZztcbiAgbmFtZTogc3RyaW5nO1xuICB0ZWFtOiAnYWxseScgfCAnZW5lbXknIHwgJ2ZmYSc7XG4gIGlzQm9zczogYm9vbGVhbjtcbiAgYXJjaGV0eXBlPzogRW5lbXlBcmNoZXR5cGU7XG4gIGJvc3NBcmNoZXR5cGU/OiBCb3NzQXJjaGV0eXBlO1xuICByaWc6IFN0aWNrbWFuUmlnO1xuICBwb3NpdGlvbjogVEhSRUUuVmVjdG9yMztcbiAgdmVsb2NpdHk6IFRIUkVFLlZlY3RvcjM7XG4gIHlhdzogbnVtYmVyO1xuICBocDogbnVtYmVyO1xuICBtYXhIcDogbnVtYmVyO1xuICBkYW1hZ2U6IG51bWJlcjtcbiAgc3BlZWQ6IG51bWJlcjtcbiAgZmlyZUNvb2xkb3duOiBudW1iZXI7XG4gIGZpcmVSYXRlOiBudW1iZXI7XG4gIHdlYXBvbklkOiBXZWFwb25JZDtcbiAgYWxpdmU6IGJvb2xlYW47XG4gIGRlYXRoVGltZXI6IG51bWJlcjtcbiAgc2xvd1RpbWVyOiBudW1iZXI7XG4gIGFpU3RhdGU6ICdwYXRyb2wnIHwgJ2NoYXNlJyB8ICdzdHJhZmUnIHwgJ2NvdmVyJyB8ICdyZWxvYWQnO1xuICBhaVRpbWVyOiBudW1iZXI7XG4gIHN0cmFmZURpcjogbnVtYmVyO1xuICBhbW1vOiBudW1iZXI7XG4gIG1heEFtbW86IG51bWJlcjtcbiAgYm9zc1BoYXNlOiBudW1iZXI7XG4gIGJvc3NTcGVjaWFsVGltZXI6IG51bWJlcjtcbiAgYm9zc1RlbGVncmFwaFRpbWVyOiBudW1iZXI7XG4gIHNjb3JlOiBudW1iZXI7XG4gIHhwUmV3YXJkOiBudW1iZXI7XG4gIGNvaW5SZXdhcmQ6IG51bWJlcjtcbiAgbGFiZWxFbDogSFRNTERpdkVsZW1lbnQgfCBudWxsO1xufVxuXG5jb25zdCBBUkNIRVRZUEVfQ0ZHOiBSZWNvcmQ8XG4gIEVuZW15QXJjaGV0eXBlLFxuICB7XG4gICAgbmFtZTogc3RyaW5nO1xuICAgIGhwOiBudW1iZXI7XG4gICAgc3BlZWQ6IG51bWJlcjtcbiAgICBkbWc6IG51bWJlcjtcbiAgICByYXRlOiBudW1iZXI7XG4gICAgd2VhcG9uOiBXZWFwb25JZDtcbiAgICBjb3NtZXRpYzogU29sZGllckNvc21ldGljO1xuICAgIHhwOiBudW1iZXI7XG4gICAgY29pbnM6IG51bWJlcjtcbiAgfVxuPiA9IHtcbiAgbm9ybWFsOiB7XG4gICAgbmFtZTogJ1Ryb29wZXInLFxuICAgIGhwOiA3NSxcbiAgICBzcGVlZDogNC41LFxuICAgIGRtZzogOCxcbiAgICByYXRlOiAyLjIsXG4gICAgd2VhcG9uOiAnYXNzYXVsdF9yaWZsZScsXG4gICAgY29zbWV0aWM6IHsgYm9keUNvbG9yOiAweDExMTMxOCwgaGVsbWV0U3R5bGU6ICdub25lJywgaGVsbWV0Q29sb3I6IDB4NDQ0NDQ0LCB2ZXN0Q29sb3I6IDB4MzMzMzMzLCBoYXNWZXN0OiBmYWxzZSB9LFxuICAgIHhwOiAyNSxcbiAgICBjb2luczogMTgsXG4gIH0sXG4gIGZhc3Q6IHtcbiAgICBuYW1lOiAnUnVzaGVyJyxcbiAgICBocDogNjAsXG4gICAgc3BlZWQ6IDYuOCxcbiAgICBkbWc6IDcsXG4gICAgcmF0ZTogMy40LFxuICAgIHdlYXBvbjogJ3NtZycsXG4gICAgY29zbWV0aWM6IHsgYm9keUNvbG9yOiAweDE4MTAxNCwgaGVsbWV0U3R5bGU6ICd0YWN0aWNhbCcsIGhlbG1ldENvbG9yOiAweGQ5MzgzOCwgdmVzdENvbG9yOiAweDJhMWUyMiwgaGFzVmVzdDogZmFsc2UgfSxcbiAgICB4cDogMzIsXG4gICAgY29pbnM6IDIyLFxuICB9LFxuICBhcm1vcmVkOiB7XG4gICAgbmFtZTogJ0FybW9yZWQgR3VhcmQnLFxuICAgIGhwOiAxNTUsXG4gICAgc3BlZWQ6IDMuNixcbiAgICBkbWc6IDEyLFxuICAgIHJhdGU6IDEuOCxcbiAgICB3ZWFwb246ICdzaG90Z3VuJyxcbiAgICBjb3NtZXRpYzogeyBib2R5Q29sb3I6IDB4MTExMzE4LCBoZWxtZXRTdHlsZTogJ2hlYXZ5JywgaGVsbWV0Q29sb3I6IDB4NDU1NTY4LCB2ZXN0Q29sb3I6IDB4MzQ0MjUyLCBoYXNWZXN0OiB0cnVlIH0sXG4gICAgeHA6IDQ1LFxuICAgIGNvaW5zOiAzMCxcbiAgfSxcbiAgc25pcGVyOiB7XG4gICAgbmFtZTogJ01hcmtzbWFuJyxcbiAgICBocDogNzAsXG4gICAgc3BlZWQ6IDQuMSxcbiAgICBkbWc6IDIyLFxuICAgIHJhdGU6IDAuNzUsXG4gICAgd2VhcG9uOiAnc25pcGVyJyxcbiAgICBjb3NtZXRpYzogeyBib2R5Q29sb3I6IDB4MTIxNjFjLCBoZWxtZXRTdHlsZTogJ3RhY3RpY2FsJywgaGVsbWV0Q29sb3I6IDB4NGI1ZDNiLCB2ZXN0Q29sb3I6IDB4Mzk0NzJjLCBoYXNWZXN0OiB0cnVlIH0sXG4gICAgeHA6IDQ4LFxuICAgIGNvaW5zOiAzMixcbiAgfSxcbiAgaGVhdnk6IHtcbiAgICBuYW1lOiAnSGVhdnkgR3VubmVyJyxcbiAgICBocDogMTkwLFxuICAgIHNwZWVkOiAzLjIsXG4gICAgZG1nOiAxMSxcbiAgICByYXRlOiA0LjUsXG4gICAgd2VhcG9uOiAnbG1nJyxcbiAgICBjb3NtZXRpYzogeyBib2R5Q29sb3I6IDB4MTQxMjE0LCBoZWxtZXRTdHlsZTogJ2hlYXZ5JywgaGVsbWV0Q29sb3I6IDB4Yzk3YjI4LCB2ZXN0Q29sb3I6IDB4NGEzNDIwLCBoYXNWZXN0OiB0cnVlIH0sXG4gICAgeHA6IDU1LFxuICAgIGNvaW5zOiAzOCxcbiAgfSxcbiAgZWxpdGU6IHtcbiAgICBuYW1lOiAnRWxpdGUgU3BlYy1PcHMnLFxuICAgIGhwOiAxNDUsXG4gICAgc3BlZWQ6IDUuNSxcbiAgICBkbWc6IDE0LFxuICAgIHJhdGU6IDMuMixcbiAgICB3ZWFwb246ICdwbGFzbWFfcmlmbGUnLFxuICAgIGNvc21ldGljOiB7IGJvZHlDb2xvcjogMHgwZDEyMWEsIGhlbG1ldFN0eWxlOiAnaGVhdnknLCBoZWxtZXRDb2xvcjogMHgxODlhZDMsIHZlc3RDb2xvcjogMHgxODJhM2QsIGhhc1Zlc3Q6IHRydWUgfSxcbiAgICB4cDogNjUsXG4gICAgY29pbnM6IDQ1LFxuICB9LFxuICBjb21tYW5kZXI6IHtcbiAgICBuYW1lOiAnRW5lbXkgQ29tbWFuZGVyJyxcbiAgICBocDogMjQwLFxuICAgIHNwZWVkOiA1LjAsXG4gICAgZG1nOiAxNixcbiAgICByYXRlOiAzLjYsXG4gICAgd2VhcG9uOiAnYXNzYXVsdF9yaWZsZScsXG4gICAgY29zbWV0aWM6IHsgYm9keUNvbG9yOiAweDFhMGQxMCwgaGVsbWV0U3R5bGU6ICdoZWF2eScsIGhlbG1ldENvbG9yOiAweGU2YjgzYSwgdmVzdENvbG9yOiAweDVjMTgyMCwgaGFzVmVzdDogdHJ1ZSB9LFxuICAgIHhwOiA4NSxcbiAgICBjb2luczogNjAsXG4gIH0sXG59O1xuXG5leHBvcnQgZnVuY3Rpb24gY3JlYXRlRW5lbXlDb21iYXRhbnQoXG4gIGlkOiBzdHJpbmcsXG4gIGFyY2hldHlwZTogRW5lbXlBcmNoZXR5cGUsXG4gIHBvczogVEhSRUUuVmVjdG9yMyxcbiAgbGV2ZWxTY2FsZTogbnVtYmVyLFxuICB0ZWFtOiAnYWxseScgfCAnZW5lbXknIHwgJ2ZmYScsXG4gIGFzc2V0czogQXNzZXRMaWJyYXJ5LFxuICBjdXN0b21OYW1lPzogc3RyaW5nXG4pOiBDb21iYXRhbnQge1xuICBjb25zdCBjZmcgPSBBUkNIRVRZUEVfQ0ZHW2FyY2hldHlwZV07XG4gIGNvbnN0IGNvc21ldGljOiBTb2xkaWVyQ29zbWV0aWMgPVxuICAgIHRlYW0gPT09ICdhbGx5J1xuICAgICAgPyB7IGJvZHlDb2xvcjogMHgxMTE1MWQsIGhlbG1ldFN0eWxlOiAndGFjdGljYWwnLCBoZWxtZXRDb2xvcjogMHgyZTg2ZGUsIHZlc3RDb2xvcjogMHgyMzRjNzUsIGhhc1Zlc3Q6IHRydWUgfVxuICAgICAgOiB7IC4uLmNmZy5jb3NtZXRpYyB9O1xuXG4gIGNvbnN0IHJpZyA9IG5ldyBTdGlja21hblJpZyh7XG4gICAgZW50aXR5SWQ6IGlkLFxuICAgIGNvc21ldGljLFxuICAgIHNjYWxlOiBhcmNoZXR5cGUgPT09ICdoZWF2eScgfHwgYXJjaGV0eXBlID09PSAnY29tbWFuZGVyJyA/IDEuMTIgOiAxLjAsXG4gICAgYXNzZXRzLFxuICB9KTtcbiAgcmlnLmVxdWlwV2VhcG9uKGNmZy53ZWFwb24sIHRlYW0gPT09ICdhbGx5JyA/ICdibHVlX25lb24nIDogJ3RhY3RpY2FsX2JsYWNrJyk7XG4gIHJpZy5yb290LnBvc2l0aW9uLmNvcHkocG9zKTtcblxuICBjb25zdCBocCA9IE1hdGgucm91bmQoY2ZnLmhwICogKDEgKyAobGV2ZWxTY2FsZSAtIDEpICogMC4xKSk7XG4gIHJldHVybiB7XG4gICAgaWQsXG4gICAgbmFtZTogY3VzdG9tTmFtZSB8fCBjZmcubmFtZSxcbiAgICB0ZWFtLFxuICAgIGlzQm9zczogZmFsc2UsXG4gICAgYXJjaGV0eXBlLFxuICAgIHJpZyxcbiAgICBwb3NpdGlvbjogcG9zLmNsb25lKCksXG4gICAgdmVsb2NpdHk6IG5ldyBUSFJFRS5WZWN0b3IzKCksXG4gICAgeWF3OiAwLFxuICAgIGhwLFxuICAgIG1heEhwOiBocCxcbiAgICBkYW1hZ2U6IE1hdGgucm91bmQoY2ZnLmRtZyAqICgxICsgKGxldmVsU2NhbGUgLSAxKSAqIDAuMDYpKSxcbiAgICBzcGVlZDogY2ZnLnNwZWVkLFxuICAgIGZpcmVDb29sZG93bjogMC43ICsgTWF0aC5yYW5kb20oKSAqIDAuOCxcbiAgICBmaXJlUmF0ZTogY2ZnLnJhdGUsXG4gICAgd2VhcG9uSWQ6IGNmZy53ZWFwb24sXG4gICAgYWxpdmU6IHRydWUsXG4gICAgZGVhdGhUaW1lcjogMCxcbiAgICBzbG93VGltZXI6IDAsXG4gICAgYWlTdGF0ZTogJ2NoYXNlJyxcbiAgICBhaVRpbWVyOiAxLjUgKyBNYXRoLnJhbmRvbSgpICogMixcbiAgICBzdHJhZmVEaXI6IE1hdGgucmFuZG9tKCkgPCAwLjUgPyAxIDogLTEsXG4gICAgYW1tbzogMTgsXG4gICAgbWF4QW1tbzogMTgsXG4gICAgYm9zc1BoYXNlOiAxLFxuICAgIGJvc3NTcGVjaWFsVGltZXI6IDUsXG4gICAgYm9zc1RlbGVncmFwaFRpbWVyOiAwLFxuICAgIHNjb3JlOiAwLFxuICAgIHhwUmV3YXJkOiBjZmcueHAsXG4gICAgY29pblJld2FyZDogY2ZnLmNvaW5zLFxuICAgIGxhYmVsRWw6IG51bGwsXG4gIH07XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBjcmVhdGVCb3NzQ29tYmF0YW50KFxuICBpZDogc3RyaW5nLFxuICBib3NzSW5mbzoge1xuICAgIGFyY2hldHlwZTogQm9zc0FyY2hldHlwZTtcbiAgICBuYW1lOiBzdHJpbmc7XG4gICAgaHA6IG51bWJlcjtcbiAgICBkYW1hZ2U6IG51bWJlcjtcbiAgICBzcGVlZDogbnVtYmVyO1xuICAgIHNjYWxlOiBudW1iZXI7XG4gICAgYWNjZW50Q29sb3I6IG51bWJlcjtcbiAgfSxcbiAgcG9zOiBUSFJFRS5WZWN0b3IzLFxuICBhc3NldHM6IEFzc2V0TGlicmFyeVxuKTogQ29tYmF0YW50IHtcbiAgY29uc3Qgd2VhcG9uTWFwOiBSZWNvcmQ8Qm9zc0FyY2hldHlwZSwgV2VhcG9uSWQ+ID0ge1xuICAgIG1lbGVlX2dpYW50OiAnc2hvdGd1bicsXG4gICAgZmFzdF9yYW5nZWQ6ICdzbWcnLFxuICAgIHNoaWVsZF90aXRhbjogJ2xtZycsXG4gICAgc25pcGVyX2Jvc3M6ICdzbmlwZXInLFxuICAgIGhlYXZ5X2Jvc3M6ICdsbWcnLFxuICAgIGZpbmFsX2Jvc3M6ICdwbGFzbWFfcmlmbGUnLFxuICB9O1xuICBjb25zdCB3ZWFwb24gPSB3ZWFwb25NYXBbYm9zc0luZm8uYXJjaGV0eXBlXTtcbiAgY29uc3QgcmlnID0gbmV3IFN0aWNrbWFuUmlnKHtcbiAgICBlbnRpdHlJZDogaWQsXG4gICAgY29zbWV0aWM6IHtcbiAgICAgIGJvZHlDb2xvcjogMHgwYjBjMTAsXG4gICAgICBoZWxtZXRTdHlsZTogJ2hlYXZ5JyxcbiAgICAgIGhlbG1ldENvbG9yOiBib3NzSW5mby5hY2NlbnRDb2xvcixcbiAgICAgIHZlc3RDb2xvcjogMHgyMDI0MmMsXG4gICAgICBoYXNWZXN0OiB0cnVlLFxuICAgIH0sXG4gICAgc2NhbGU6IGJvc3NJbmZvLnNjYWxlLFxuICAgIGlzQm9zczogdHJ1ZSxcbiAgICBib3NzQWNjZW50Q29sb3I6IGJvc3NJbmZvLmFjY2VudENvbG9yLFxuICAgIGhhc1NoaWVsZDogYm9zc0luZm8uYXJjaGV0eXBlID09PSAnc2hpZWxkX3RpdGFuJyxcbiAgICBhc3NldHMsXG4gIH0pO1xuICByaWcuZXF1aXBXZWFwb24od2VhcG9uLCAnbGVnZW5kYXJ5Jyk7XG4gIHJpZy5yb290LnBvc2l0aW9uLmNvcHkocG9zKTtcblxuICByZXR1cm4ge1xuICAgIGlkLFxuICAgIG5hbWU6IGJvc3NJbmZvLm5hbWUsXG4gICAgdGVhbTogJ2VuZW15JyxcbiAgICBpc0Jvc3M6IHRydWUsXG4gICAgYm9zc0FyY2hldHlwZTogYm9zc0luZm8uYXJjaGV0eXBlLFxuICAgIHJpZyxcbiAgICBwb3NpdGlvbjogcG9zLmNsb25lKCksXG4gICAgdmVsb2NpdHk6IG5ldyBUSFJFRS5WZWN0b3IzKCksXG4gICAgeWF3OiAwLFxuICAgIGhwOiBib3NzSW5mby5ocCxcbiAgICBtYXhIcDogYm9zc0luZm8uaHAsXG4gICAgZGFtYWdlOiBib3NzSW5mby5kYW1hZ2UsXG4gICAgc3BlZWQ6IGJvc3NJbmZvLnNwZWVkLFxuICAgIGZpcmVDb29sZG93bjogMS4yLFxuICAgIGZpcmVSYXRlOiBib3NzSW5mby5hcmNoZXR5cGUgPT09ICdzbmlwZXJfYm9zcycgPyAwLjkgOiAzLjIsXG4gICAgd2VhcG9uSWQ6IHdlYXBvbixcbiAgICBhbGl2ZTogdHJ1ZSxcbiAgICBkZWF0aFRpbWVyOiAwLFxuICAgIHNsb3dUaW1lcjogMCxcbiAgICBhaVN0YXRlOiAnY2hhc2UnLFxuICAgIGFpVGltZXI6IDIuNSxcbiAgICBzdHJhZmVEaXI6IDEsXG4gICAgYW1tbzogNDAsXG4gICAgbWF4QW1tbzogNDAsXG4gICAgYm9zc1BoYXNlOiAxLFxuICAgIGJvc3NTcGVjaWFsVGltZXI6IDYuNSxcbiAgICBib3NzVGVsZWdyYXBoVGltZXI6IDAsXG4gICAgc2NvcmU6IDAsXG4gICAgeHBSZXdhcmQ6IDI2MCxcbiAgICBjb2luUmV3YXJkOiAyMjAsXG4gICAgbGFiZWxFbDogbnVsbCxcbiAgfTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGdldEFuaW1TdGF0ZUZvckNvbWJhdGFudChjOiBDb21iYXRhbnQsIHNwZWVkUmF0aW86IG51bWJlcik6IFN0aWNrbWFuQW5pbVN0YXRlIHtcbiAgaWYgKCFjLmFsaXZlKSByZXR1cm4gJ2RlYXRoJztcbiAgaWYgKGMuYWlTdGF0ZSA9PT0gJ3JlbG9hZCcpIHJldHVybiAncmVsb2FkJztcbiAgaWYgKHNwZWVkUmF0aW8gPiAwLjcpIHJldHVybiAnc3ByaW50JztcbiAgaWYgKHNwZWVkUmF0aW8gPiAwLjE1KSByZXR1cm4gJ3J1bic7XG4gIHJldHVybiAnaWRsZSc7XG59XG4iLCAiaW1wb3J0IHR5cGUgeyBHcmFwaGljc1F1YWxpdHksIFBsYXllclNhdmVEYXRhLCBVcGdyYWRlU3RhdEtleSwgV2VhcG9uSWQgfSBmcm9tICcuLi90eXBlcyc7XG5pbXBvcnQge1xuICBnZXRFZmZlY3RpdmVXZWFwb25TdGF0cyxcbiAgZ2V0VXBncmFkZUNvc3QsXG4gIFVQR1JBREVfTEFCRUxTLFxuICBXRUFQT05fTElTVCxcbiAgV0VBUE9OX1NLSU5TLFxufSBmcm9tICcuLi9kYXRhL3dlYXBvbnMnO1xuaW1wb3J0IHsgZ2V0UGxheWVyUmFuaywgeHBGb3JOZXh0TGV2ZWwgfSBmcm9tICcuLi9kYXRhL3Byb2dyZXNzaW9uJztcblxuZXhwb3J0IGludGVyZmFjZSBNb2RhbENhbGxiYWNrcyB7XG4gIG9uU2F2ZUNoYW5nZWQ6ICgpID0+IHZvaWQ7XG4gIG9uU29sZGllckNoYW5nZWQ6ICgpID0+IHZvaWQ7XG4gIG9uU2V0dGluZ3NDaGFuZ2VkOiAoKSA9PiB2b2lkO1xuICBvblVpQ2xpY2s6ICgpID0+IHZvaWQ7XG59XG5cbmV4cG9ydCBjbGFzcyBNb2RhbE1hbmFnZXIge1xuICBwcml2YXRlIGJhY2tkcm9wID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ21vZGFsLWJhY2tkcm9wJykhO1xuICBwcml2YXRlIHRpdGxlRWwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnbW9kYWwtdGl0bGUnKSE7XG4gIHByaXZhdGUgYm9keUVsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ21vZGFsLWJvZHknKSE7XG4gIHByaXZhdGUgc2VsZWN0ZWRXZWFwb246IFdlYXBvbklkID0gJ2Fzc2F1bHRfcmlmbGUnO1xuICBwcml2YXRlIGFybW9yeVRhYjogJ3dlYXBvbnMnIHwgJ3VwZ3JhZGVzJyB8ICdza2lucycgPSAnd2VhcG9ucyc7XG5cbiAgY29uc3RydWN0b3IocHJpdmF0ZSBzYXZlOiBQbGF5ZXJTYXZlRGF0YSwgcHJpdmF0ZSBjYjogTW9kYWxDYWxsYmFja3MpIHtcbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLW1vZGFsLWNsb3NlJyk/LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5jYi5vblVpQ2xpY2soKTtcbiAgICAgIHRoaXMuY2xvc2UoKTtcbiAgICB9KTtcbiAgfVxuXG4gIHB1YmxpYyBjbG9zZSgpOiB2b2lkIHtcbiAgICB0aGlzLmJhY2tkcm9wLmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICB9XG5cbiAgcHVibGljIG9wZW5Bcm1vcnkoKTogdm9pZCB7XG4gICAgdGhpcy5zZWxlY3RlZFdlYXBvbiA9IHRoaXMuc2F2ZS5lcXVpcHBlZFdlYXBvbjtcbiAgICB0aGlzLnRpdGxlRWwudGV4dENvbnRlbnQgPSAnVEFDVElDQUwgQVJNT1JZICYgVVBHUkFERVMnO1xuICAgIHRoaXMuYmFja2Ryb3AuY2xhc3NMaXN0LnJlbW92ZSgnaGlkZGVuJyk7XG4gICAgdGhpcy5yZW5kZXJBcm1vcnkoKTtcbiAgfVxuXG4gIHByaXZhdGUgcmVuZGVyQXJtb3J5KCk6IHZvaWQge1xuICAgIGNvbnN0IHdJZCA9IHRoaXMuc2VsZWN0ZWRXZWFwb247XG4gICAgY29uc3QgdXBnID0gdGhpcy5zYXZlLndlYXBvblVwZ3JhZGVzW3dJZF07XG4gICAgY29uc3Qgc3RhdHMgPSBnZXRFZmZlY3RpdmVXZWFwb25TdGF0cyh3SWQsIHVwZyk7XG5cbiAgICB0aGlzLmJvZHlFbC5pbm5lckhUTUwgPSBgXG4gICAgICA8ZGl2IGNsYXNzPVwidGFicy1yb3dcIj5cbiAgICAgICAgPGJ1dHRvbiBjbGFzcz1cInRhYi1idG4gJHt0aGlzLmFybW9yeVRhYiA9PT0gJ3dlYXBvbnMnID8gJ2FjdGl2ZScgOiAnJ31cIiBkYXRhLWF0YWI9XCJ3ZWFwb25zXCI+V0VBUE9OUyAoNyk8L2J1dHRvbj5cbiAgICAgICAgPGJ1dHRvbiBjbGFzcz1cInRhYi1idG4gJHt0aGlzLmFybW9yeVRhYiA9PT0gJ3VwZ3JhZGVzJyA/ICdhY3RpdmUnIDogJyd9XCIgZGF0YS1hdGFiPVwidXBncmFkZXNcIj5VUEdSQURFUyAoTFYgMS0yMCk8L2J1dHRvbj5cbiAgICAgICAgPGJ1dHRvbiBjbGFzcz1cInRhYi1idG4gJHt0aGlzLmFybW9yeVRhYiA9PT0gJ3NraW5zJyA/ICdhY3RpdmUnIDogJyd9XCIgZGF0YS1hdGFiPVwic2tpbnNcIj5XRUFQT04gU0tJTlMgKDcpPC9idXR0b24+XG4gICAgICA8L2Rpdj5cbiAgICAgIDxkaXYgc3R5bGU9XCJkaXNwbGF5OmZsZXg7anVzdGlmeS1jb250ZW50OnNwYWNlLWJldHdlZW47YWxpZ24taXRlbXM6Y2VudGVyO2ZvbnQtc2l6ZToxM3B4O2NvbG9yOnZhcigtLW11dGVkKTtcIj5cbiAgICAgICAgPHNwYW4+U2VsZWN0ZWQ6IDxiIHN0eWxlPVwiY29sb3I6dmFyKC0tYWNjZW50KVwiPiR7c3RhdHMubmFtZX08L2I+PC9zcGFuPlxuICAgICAgICA8c3Bhbj5Db2luczogPGIgc3R5bGU9XCJjb2xvcjojZmZkMTY2XCI+JHt0aGlzLnNhdmUuY29pbnN9PC9iPiB8IFBhcnRzOiA8YiBzdHlsZT1cImNvbG9yOnZhcigtLWN5YW4pXCI+JHt0aGlzLnNhdmUucGFydHN9PC9iPjwvc3Bhbj5cbiAgICAgIDwvZGl2PlxuICAgICAgPGRpdiBpZD1cImFybW9yeS1jb250ZW50XCI+PC9kaXY+XG4gICAgYDtcblxuICAgIHRoaXMuYm9keUVsLnF1ZXJ5U2VsZWN0b3JBbGw8SFRNTEJ1dHRvbkVsZW1lbnQ+KCdbZGF0YS1hdGFiXScpLmZvckVhY2goKGJ0bikgPT4ge1xuICAgICAgYnRuLm9uY2xpY2sgPSAoKSA9PiB7XG4gICAgICAgIHRoaXMuY2Iub25VaUNsaWNrKCk7XG4gICAgICAgIHRoaXMuYXJtb3J5VGFiID0gYnRuLmRhdGFzZXQuYXRhYiBhcyAnd2VhcG9ucycgfCAndXBncmFkZXMnIHwgJ3NraW5zJztcbiAgICAgICAgdGhpcy5yZW5kZXJBcm1vcnkoKTtcbiAgICAgIH07XG4gICAgfSk7XG5cbiAgICBjb25zdCBjb250ZW50ID0gdGhpcy5ib2R5RWwucXVlcnlTZWxlY3RvcignI2FybW9yeS1jb250ZW50JykhO1xuXG4gICAgaWYgKHRoaXMuYXJtb3J5VGFiID09PSAnd2VhcG9ucycpIHtcbiAgICAgIGNvbnN0IGdyaWQgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcbiAgICAgIGdyaWQuY2xhc3NOYW1lID0gJ2FybW9yeS1ncmlkJztcbiAgICAgIGZvciAoY29uc3QgdyBvZiBXRUFQT05fTElTVCkge1xuICAgICAgICBjb25zdCB1bmxvY2tlZCA9IHRoaXMuc2F2ZS51bmxvY2tlZFdlYXBvbnMuaW5jbHVkZXMody5pZCk7XG4gICAgICAgIGNvbnN0IGVxdWlwcGVkID0gdGhpcy5zYXZlLmVxdWlwcGVkV2VhcG9uID09PSB3LmlkO1xuICAgICAgICBjb25zdCBlZmYgPSBnZXRFZmZlY3RpdmVXZWFwb25TdGF0cyh3LmlkLCB0aGlzLnNhdmUud2VhcG9uVXBncmFkZXNbdy5pZF0pO1xuICAgICAgICBjb25zdCBjYXJkID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgICAgIGNhcmQuY2xhc3NOYW1lID0gYGl0ZW0tY2FyZCAke3RoaXMuc2VsZWN0ZWRXZWFwb24gPT09IHcuaWQgPyAnc2VsZWN0ZWQnIDogJyd9YDtcbiAgICAgICAgY2FyZC5pbm5lckhUTUwgPSBgXG4gICAgICAgICAgPGRpdiBjbGFzcz1cIml0LXRpdGxlXCI+JHt3Lm5hbWV9PC9kaXY+XG4gICAgICAgICAgPGRpdiBjbGFzcz1cIml0LXN1YlwiPkRNRyAke2VmZi5kYW1hZ2V9IFx1MjAyMiBSUE0gJHtNYXRoLnJvdW5kKGVmZi5maXJlUmF0ZSAqIDYwKX0gXHUyMDIyIE1BRyAke2VmZi5tYWdTaXplfTwvZGl2PlxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJzdGF0LXJvd1wiPjxzcGFuPkRNRzwvc3Bhbj48ZGl2IGNsYXNzPVwic3RhdC1iYXJcIj48ZGl2IGNsYXNzPVwic3RhdC1maWxsXCIgc3R5bGU9XCJ3aWR0aDoke01hdGgubWluKDEwMCwgZWZmLmRhbWFnZSl9JVwiPjwvZGl2PjwvZGl2PjwvZGl2PlxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJzdGF0LXJvd1wiPjxzcGFuPlJPRjwvc3Bhbj48ZGl2IGNsYXNzPVwic3RhdC1iYXJcIj48ZGl2IGNsYXNzPVwic3RhdC1maWxsXCIgc3R5bGU9XCJ3aWR0aDoke01hdGgubWluKDEwMCwgZWZmLmZpcmVSYXRlICogNi41KX0lXCI+PC9kaXY+PC9kaXY+PC9kaXY+XG4gICAgICAgICAgPGJ1dHRvbiBjbGFzcz1cImJ0bi1uYXZcIiBzdHlsZT1cIm1hcmdpbi10b3A6NHB4O2JvcmRlci1jb2xvcjoke2VxdWlwcGVkID8gJ3ZhcigtLWdyZWVuKScgOiAndmFyKC0tYWNjZW50KSd9XCI+XG4gICAgICAgICAgICAke2VxdWlwcGVkID8gJ0VRVUlQUEVEJyA6IHVubG9ja2VkID8gJ0VRVUlQJyA6IGBVTkxPQ0sgKCR7dy51bmxvY2tDb3N0fSBDKWB9XG4gICAgICAgICAgPC9idXR0b24+XG4gICAgICAgIGA7XG4gICAgICAgIGNhcmQub25jbGljayA9ICgpID0+IHtcbiAgICAgICAgICB0aGlzLnNlbGVjdGVkV2VhcG9uID0gdy5pZDtcbiAgICAgICAgICB0aGlzLnJlbmRlckFybW9yeSgpO1xuICAgICAgICB9O1xuICAgICAgICBjYXJkLnF1ZXJ5U2VsZWN0b3IoJ2J1dHRvbicpIS5vbmNsaWNrID0gKGUpID0+IHtcbiAgICAgICAgICBlLnN0b3BQcm9wYWdhdGlvbigpO1xuICAgICAgICAgIHRoaXMuY2Iub25VaUNsaWNrKCk7XG4gICAgICAgICAgaWYgKHVubG9ja2VkKSB7XG4gICAgICAgICAgICB0aGlzLnNhdmUuZXF1aXBwZWRXZWFwb24gPSB3LmlkO1xuICAgICAgICAgICAgdGhpcy5zZWxlY3RlZFdlYXBvbiA9IHcuaWQ7XG4gICAgICAgICAgICB0aGlzLmNiLm9uU2F2ZUNoYW5nZWQoKTtcbiAgICAgICAgICAgIHRoaXMuY2Iub25Tb2xkaWVyQ2hhbmdlZCgpO1xuICAgICAgICAgICAgdGhpcy5yZW5kZXJBcm1vcnkoKTtcbiAgICAgICAgICB9IGVsc2UgaWYgKHRoaXMuc2F2ZS5jb2lucyA+PSB3LnVubG9ja0Nvc3QpIHtcbiAgICAgICAgICAgIHRoaXMuc2F2ZS5jb2lucyAtPSB3LnVubG9ja0Nvc3Q7XG4gICAgICAgICAgICB0aGlzLnNhdmUudW5sb2NrZWRXZWFwb25zLnB1c2gody5pZCk7XG4gICAgICAgICAgICB0aGlzLnNhdmUuZXF1aXBwZWRXZWFwb24gPSB3LmlkO1xuICAgICAgICAgICAgdGhpcy5zZWxlY3RlZFdlYXBvbiA9IHcuaWQ7XG4gICAgICAgICAgICB0aGlzLmNiLm9uU2F2ZUNoYW5nZWQoKTtcbiAgICAgICAgICAgIHRoaXMuY2Iub25Tb2xkaWVyQ2hhbmdlZCgpO1xuICAgICAgICAgICAgdGhpcy5yZW5kZXJBcm1vcnkoKTtcbiAgICAgICAgICB9XG4gICAgICAgIH07XG4gICAgICAgIGdyaWQuYXBwZW5kQ2hpbGQoY2FyZCk7XG4gICAgICB9XG4gICAgICBjb250ZW50LmFwcGVuZENoaWxkKGdyaWQpO1xuICAgIH0gZWxzZSBpZiAodGhpcy5hcm1vcnlUYWIgPT09ICd1cGdyYWRlcycpIHtcbiAgICAgIGNvbnN0IGdyaWQgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcbiAgICAgIGdyaWQuY2xhc3NOYW1lID0gJ3VwZ3JhZGUtZ3JpZCc7XG4gICAgICBjb25zdCBrZXlzID0gT2JqZWN0LmtleXMoVVBHUkFERV9MQUJFTFMpIGFzIFVwZ3JhZGVTdGF0S2V5W107XG4gICAgICBmb3IgKGNvbnN0IGtleSBvZiBrZXlzKSB7XG4gICAgICAgIGNvbnN0IGx2bCA9IHVwZ1trZXldIHx8IDE7XG4gICAgICAgIGNvbnN0IGNvc3QgPSBnZXRVcGdyYWRlQ29zdChsdmwpO1xuICAgICAgICBjb25zdCBtYXhlZCA9IGx2bCA+PSAyMDtcbiAgICAgICAgY29uc3QgY2FuQWZmb3JkID0gIW1heGVkICYmIHRoaXMuc2F2ZS5jb2lucyA+PSBjb3N0LmNvaW5zICYmIHRoaXMuc2F2ZS5wYXJ0cyA+PSBjb3N0LnBhcnRzO1xuICAgICAgICBjb25zdCBjYXJkID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgICAgIGNhcmQuY2xhc3NOYW1lID0gJ2l0ZW0tY2FyZCc7XG4gICAgICAgIGNhcmQuaW5uZXJIVE1MID0gYFxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJzdGF0LXJvd1wiPjxiPiR7VVBHUkFERV9MQUJFTFNba2V5XX08L2I+PHNwYW4gc3R5bGU9XCJjb2xvcjp2YXIoLS1hY2NlbnQpXCI+TFYgJHtsdmx9LzIwPC9zcGFuPjwvZGl2PlxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJzdGF0LWJhclwiPjxkaXYgY2xhc3M9XCJzdGF0LWZpbGxcIiBzdHlsZT1cIndpZHRoOiR7KGx2bCAvIDIwKSAqIDEwMH0lXCI+PC9kaXY+PC9kaXY+XG4gICAgICAgICAgPGJ1dHRvbiBjbGFzcz1cImJ0bi1uYXZcIiAke21heGVkID8gJ2Rpc2FibGVkJyA6ICcnfSBzdHlsZT1cIm1hcmdpbi10b3A6NHB4O29wYWNpdHk6JHtjYW5BZmZvcmQgfHwgbWF4ZWQgPyAxIDogMC41NX1cIj5cbiAgICAgICAgICAgICR7bWF4ZWQgPyAnTUFYIExFVkVMJyA6IGBVUEdSQURFICgke2Nvc3QuY29pbnN9QyArICR7Y29zdC5wYXJ0c31QKWB9XG4gICAgICAgICAgPC9idXR0b24+XG4gICAgICAgIGA7XG4gICAgICAgIGNhcmQucXVlcnlTZWxlY3RvcignYnV0dG9uJykhLm9uY2xpY2sgPSAoKSA9PiB7XG4gICAgICAgICAgaWYgKCFjYW5BZmZvcmQpIHJldHVybjtcbiAgICAgICAgICB0aGlzLmNiLm9uVWlDbGljaygpO1xuICAgICAgICAgIHRoaXMuc2F2ZS5jb2lucyAtPSBjb3N0LmNvaW5zO1xuICAgICAgICAgIHRoaXMuc2F2ZS5wYXJ0cyAtPSBjb3N0LnBhcnRzO1xuICAgICAgICAgIHVwZ1trZXldID0gbHZsICsgMTtcbiAgICAgICAgICB0aGlzLmNiLm9uU2F2ZUNoYW5nZWQoKTtcbiAgICAgICAgICB0aGlzLnJlbmRlckFybW9yeSgpO1xuICAgICAgICB9O1xuICAgICAgICBncmlkLmFwcGVuZENoaWxkKGNhcmQpO1xuICAgICAgfVxuICAgICAgY29udGVudC5hcHBlbmRDaGlsZChncmlkKTtcbiAgICB9IGVsc2Uge1xuICAgICAgY29uc3QgZ3JpZCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgICAgZ3JpZC5jbGFzc05hbWUgPSAnYXJtb3J5LWdyaWQnO1xuICAgICAgZm9yIChjb25zdCBza2luIG9mIFdFQVBPTl9TS0lOUykge1xuICAgICAgICBjb25zdCBvd25lZCA9IHRoaXMuc2F2ZS51bmxvY2tlZFNraW5zLmluY2x1ZGVzKHNraW4uaWQpO1xuICAgICAgICBjb25zdCBhY3RpdmUgPSB0aGlzLnNhdmUud2VhcG9uU2tpbnNbd0lkXSA9PT0gc2tpbi5pZDtcbiAgICAgICAgY29uc3QgaGV4ID0gJyMnICsgc2tpbi5jb2xvci50b1N0cmluZygxNikucGFkU3RhcnQoNiwgJzAnKTtcbiAgICAgICAgY29uc3QgY2FyZCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgICAgICBjYXJkLmNsYXNzTmFtZSA9IGBpdGVtLWNhcmQgJHthY3RpdmUgPyAnc2VsZWN0ZWQnIDogJyd9YDtcbiAgICAgICAgY2FyZC5pbm5lckhUTUwgPSBgXG4gICAgICAgICAgPGRpdiBzdHlsZT1cImhlaWdodDoyNnB4O2JvcmRlci1yYWRpdXM6NXB4O2JhY2tncm91bmQ6JHtoZXh9O2JvcmRlcjoxcHggc29saWQgcmdiYSgyNTUsMjU1LDI1NSwwLjIpXCI+PC9kaXY+XG4gICAgICAgICAgPGRpdiBjbGFzcz1cIml0LXRpdGxlXCI+JHtza2luLm5hbWV9PC9kaXY+XG4gICAgICAgICAgPGJ1dHRvbiBjbGFzcz1cImJ0bi1uYXZcIj4ke2FjdGl2ZSA/ICdBUFBMSUVEJyA6IG93bmVkID8gJ0FQUExZJyA6IGBCVVkgKCR7c2tpbi5jb3N0fSBDKWB9PC9idXR0b24+XG4gICAgICAgIGA7XG4gICAgICAgIGNhcmQucXVlcnlTZWxlY3RvcignYnV0dG9uJykhLm9uY2xpY2sgPSAoKSA9PiB7XG4gICAgICAgICAgdGhpcy5jYi5vblVpQ2xpY2soKTtcbiAgICAgICAgICBpZiAob3duZWQpIHtcbiAgICAgICAgICAgIHRoaXMuc2F2ZS53ZWFwb25Ta2luc1t3SWRdID0gc2tpbi5pZDtcbiAgICAgICAgICAgIHRoaXMuY2Iub25TYXZlQ2hhbmdlZCgpO1xuICAgICAgICAgICAgdGhpcy5jYi5vblNvbGRpZXJDaGFuZ2VkKCk7XG4gICAgICAgICAgICB0aGlzLnJlbmRlckFybW9yeSgpO1xuICAgICAgICAgIH0gZWxzZSBpZiAodGhpcy5zYXZlLmNvaW5zID49IHNraW4uY29zdCkge1xuICAgICAgICAgICAgdGhpcy5zYXZlLmNvaW5zIC09IHNraW4uY29zdDtcbiAgICAgICAgICAgIHRoaXMuc2F2ZS51bmxvY2tlZFNraW5zLnB1c2goc2tpbi5pZCk7XG4gICAgICAgICAgICB0aGlzLnNhdmUud2VhcG9uU2tpbnNbd0lkXSA9IHNraW4uaWQ7XG4gICAgICAgICAgICB0aGlzLmNiLm9uU2F2ZUNoYW5nZWQoKTtcbiAgICAgICAgICAgIHRoaXMuY2Iub25Tb2xkaWVyQ2hhbmdlZCgpO1xuICAgICAgICAgICAgdGhpcy5yZW5kZXJBcm1vcnkoKTtcbiAgICAgICAgICB9XG4gICAgICAgIH07XG4gICAgICAgIGdyaWQuYXBwZW5kQ2hpbGQoY2FyZCk7XG4gICAgICB9XG4gICAgICBjb250ZW50LmFwcGVuZENoaWxkKGdyaWQpO1xuICAgIH1cbiAgfVxuXG4gIHB1YmxpYyBvcGVuU29sZGllcigpOiB2b2lkIHtcbiAgICB0aGlzLnRpdGxlRWwudGV4dENvbnRlbnQgPSAnM0QgU1RJQ0tNQU4gQ1VTVE9NSVpBVElPTic7XG4gICAgdGhpcy5iYWNrZHJvcC5jbGFzc0xpc3QucmVtb3ZlKCdoaWRkZW4nKTtcbiAgICBjb25zdCBib2R5Q29sb3JzID0gW1xuICAgICAgeyBuYW1lOiAnR2xvc3MgQmxhY2snLCBoZXg6IDB4MTExMzE4IH0sXG4gICAgICB7IG5hbWU6ICdTdGVhbHRoIE5hdnknLCBoZXg6IDB4MTYyNDNiIH0sXG4gICAgICB7IG5hbWU6ICdDcmltc29uIE9wcycsIGhleDogMHg0NTEyMTggfSxcbiAgICAgIHsgbmFtZTogJ0NhcmJvbiBTaWx2ZXInLCBoZXg6IDB4M2I0MjRkIH0sXG4gICAgICB7IG5hbWU6ICdBcmN0aWMgV2hpdGUnLCBoZXg6IDB4ZDhlMGViIH0sXG4gICAgXTtcbiAgICBjb25zdCBoZWxtZXRDb2xvcnMgPSBbXG4gICAgICB7IG5hbWU6ICdVTiBCbHVlJywgaGV4OiAweDJmNmNiMCB9LFxuICAgICAgeyBuYW1lOiAnT2xpdmUgRHJhYicsIGhleDogMHg0YjVkM2IgfSxcbiAgICAgIHsgbmFtZTogJ1NwZWMtT3BzIEJsYWNrJywgaGV4OiAweDFiMjAyOCB9LFxuICAgICAgeyBuYW1lOiAnRGVzZXJ0IFRhbicsIGhleDogMHhjMmEyNmIgfSxcbiAgICAgIHsgbmFtZTogJ0NyaW1zb24gR29sZCcsIGhleDogMHhjOTJhMmEgfSxcbiAgICBdO1xuXG4gICAgdGhpcy5ib2R5RWwuaW5uZXJIVE1MID0gYFxuICAgICAgPGRpdiBjbGFzcz1cIml0ZW0tY2FyZFwiPlxuICAgICAgICA8ZGl2IGNsYXNzPVwiaXQtdGl0bGVcIj5IRUxNRVQgJiBBUk1PUjwvZGl2PlxuICAgICAgICA8ZGl2IGNsYXNzPVwidGFicy1yb3dcIj5cbiAgICAgICAgICA8YnV0dG9uIGNsYXNzPVwidGFiLWJ0biAke3RoaXMuc2F2ZS5zb2xkaWVyLmhlbG1ldFN0eWxlID09PSAnbm9uZScgPyAnYWN0aXZlJyA6ICcnfVwiIGRhdGEtaGVsbT1cIm5vbmVcIj5OTyBIRUxNRVQ8L2J1dHRvbj5cbiAgICAgICAgICA8YnV0dG9uIGNsYXNzPVwidGFiLWJ0biAke3RoaXMuc2F2ZS5zb2xkaWVyLmhlbG1ldFN0eWxlID09PSAndGFjdGljYWwnID8gJ2FjdGl2ZScgOiAnJ31cIiBkYXRhLWhlbG09XCJ0YWN0aWNhbFwiPlRBQ1RJQ0FMIEhFTE1FVDwvYnV0dG9uPlxuICAgICAgICAgIDxidXR0b24gY2xhc3M9XCJ0YWItYnRuICR7dGhpcy5zYXZlLnNvbGRpZXIuaGVsbWV0U3R5bGUgPT09ICdoZWF2eScgPyAnYWN0aXZlJyA6ICcnfVwiIGRhdGEtaGVsbT1cImhlYXZ5XCI+SEVBVlkgVElUQU4gSEVMTUVUPC9idXR0b24+XG4gICAgICAgICAgPGJ1dHRvbiBjbGFzcz1cInRhYi1idG4gJHt0aGlzLnNhdmUuc29sZGllci5oYXNWZXN0ID8gJ2FjdGl2ZScgOiAnJ31cIiBpZD1cImJ0bi12ZXN0LXRvZ2dsZVwiPlZFU1Q6ICR7dGhpcy5zYXZlLnNvbGRpZXIuaGFzVmVzdCA/ICdPTicgOiAnT0ZGJ308L2J1dHRvbj5cbiAgICAgICAgPC9kaXY+XG4gICAgICA8L2Rpdj5cbiAgICAgIDxkaXYgY2xhc3M9XCJpdGVtLWNhcmRcIj5cbiAgICAgICAgPGRpdiBjbGFzcz1cIml0LXRpdGxlXCI+U1RJQ0tNQU4gQk9EWSBDT0xPUjwvZGl2PlxuICAgICAgICA8ZGl2IGNsYXNzPVwidGFicy1yb3dcIiBpZD1cImJvZHktY29sb3JzXCI+PC9kaXY+XG4gICAgICA8L2Rpdj5cbiAgICAgIDxkaXYgY2xhc3M9XCJpdGVtLWNhcmRcIj5cbiAgICAgICAgPGRpdiBjbGFzcz1cIml0LXRpdGxlXCI+SEVMTUVUIENPTE9SPC9kaXY+XG4gICAgICAgIDxkaXYgY2xhc3M9XCJ0YWJzLXJvd1wiIGlkPVwiaGVsbWV0LWNvbG9yc1wiPjwvZGl2PlxuICAgICAgPC9kaXY+XG4gICAgYDtcblxuICAgIHRoaXMuYm9keUVsLnF1ZXJ5U2VsZWN0b3JBbGw8SFRNTEJ1dHRvbkVsZW1lbnQ+KCdbZGF0YS1oZWxtXScpLmZvckVhY2goKGIpID0+IHtcbiAgICAgIGIub25jbGljayA9ICgpID0+IHtcbiAgICAgICAgdGhpcy5jYi5vblVpQ2xpY2soKTtcbiAgICAgICAgdGhpcy5zYXZlLnNvbGRpZXIuaGVsbWV0U3R5bGUgPSBiLmRhdGFzZXQuaGVsbSBhcyAnbm9uZScgfCAndGFjdGljYWwnIHwgJ2hlYXZ5JztcbiAgICAgICAgdGhpcy5jYi5vblNhdmVDaGFuZ2VkKCk7XG4gICAgICAgIHRoaXMuY2Iub25Tb2xkaWVyQ2hhbmdlZCgpO1xuICAgICAgICB0aGlzLm9wZW5Tb2xkaWVyKCk7XG4gICAgICB9O1xuICAgIH0pO1xuXG4gICAgdGhpcy5ib2R5RWwucXVlcnlTZWxlY3RvcjxIVE1MQnV0dG9uRWxlbWVudD4oJyNidG4tdmVzdC10b2dnbGUnKSEub25jbGljayA9ICgpID0+IHtcbiAgICAgIHRoaXMuY2Iub25VaUNsaWNrKCk7XG4gICAgICB0aGlzLnNhdmUuc29sZGllci5oYXNWZXN0ID0gIXRoaXMuc2F2ZS5zb2xkaWVyLmhhc1Zlc3Q7XG4gICAgICB0aGlzLmNiLm9uU2F2ZUNoYW5nZWQoKTtcbiAgICAgIHRoaXMuY2Iub25Tb2xkaWVyQ2hhbmdlZCgpO1xuICAgICAgdGhpcy5vcGVuU29sZGllcigpO1xuICAgIH07XG5cbiAgICBjb25zdCBiY1dyYXAgPSB0aGlzLmJvZHlFbC5xdWVyeVNlbGVjdG9yKCcjYm9keS1jb2xvcnMnKSE7XG4gICAgZm9yIChjb25zdCBjIG9mIGJvZHlDb2xvcnMpIHtcbiAgICAgIGNvbnN0IGJ0biA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2J1dHRvbicpO1xuICAgICAgYnRuLmNsYXNzTmFtZSA9IGB0YWItYnRuICR7dGhpcy5zYXZlLnNvbGRpZXIuYm9keUNvbG9yID09PSBjLmhleCA/ICdhY3RpdmUnIDogJyd9YDtcbiAgICAgIGJ0bi50ZXh0Q29udGVudCA9IGMubmFtZTtcbiAgICAgIGJ0bi5vbmNsaWNrID0gKCkgPT4ge1xuICAgICAgICB0aGlzLmNiLm9uVWlDbGljaygpO1xuICAgICAgICB0aGlzLnNhdmUuc29sZGllci5ib2R5Q29sb3IgPSBjLmhleDtcbiAgICAgICAgdGhpcy5jYi5vblNhdmVDaGFuZ2VkKCk7XG4gICAgICAgIHRoaXMuY2Iub25Tb2xkaWVyQ2hhbmdlZCgpO1xuICAgICAgICB0aGlzLm9wZW5Tb2xkaWVyKCk7XG4gICAgICB9O1xuICAgICAgYmNXcmFwLmFwcGVuZENoaWxkKGJ0bik7XG4gICAgfVxuXG4gICAgY29uc3QgaGNXcmFwID0gdGhpcy5ib2R5RWwucXVlcnlTZWxlY3RvcignI2hlbG1ldC1jb2xvcnMnKSE7XG4gICAgZm9yIChjb25zdCBjIG9mIGhlbG1ldENvbG9ycykge1xuICAgICAgY29uc3QgYnRuID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnYnV0dG9uJyk7XG4gICAgICBidG4uY2xhc3NOYW1lID0gYHRhYi1idG4gJHt0aGlzLnNhdmUuc29sZGllci5oZWxtZXRDb2xvciA9PT0gYy5oZXggPyAnYWN0aXZlJyA6ICcnfWA7XG4gICAgICBidG4udGV4dENvbnRlbnQgPSBjLm5hbWU7XG4gICAgICBidG4ub25jbGljayA9ICgpID0+IHtcbiAgICAgICAgdGhpcy5jYi5vblVpQ2xpY2soKTtcbiAgICAgICAgdGhpcy5zYXZlLnNvbGRpZXIuaGVsbWV0Q29sb3IgPSBjLmhleDtcbiAgICAgICAgdGhpcy5jYi5vblNhdmVDaGFuZ2VkKCk7XG4gICAgICAgIHRoaXMuY2Iub25Tb2xkaWVyQ2hhbmdlZCgpO1xuICAgICAgICB0aGlzLm9wZW5Tb2xkaWVyKCk7XG4gICAgICB9O1xuICAgICAgaGNXcmFwLmFwcGVuZENoaWxkKGJ0bik7XG4gICAgfVxuICB9XG5cbiAgcHVibGljIG9wZW5Qcm9maWxlKCk6IHZvaWQge1xuICAgIHRoaXMudGl0bGVFbC50ZXh0Q29udGVudCA9ICdPUEVSQVRJVkUgUFJPRklMRSAmIERBSUxZIFJFV0FSRFMnO1xuICAgIHRoaXMuYmFja2Ryb3AuY2xhc3NMaXN0LnJlbW92ZSgnaGlkZGVuJyk7XG4gICAgY29uc3QgbmVlZFhwID0geHBGb3JOZXh0TGV2ZWwodGhpcy5zYXZlLmxldmVsKTtcbiAgICBjb25zdCBwY3QgPSBNYXRoLm1pbigxMDAsIE1hdGgucm91bmQoKHRoaXMuc2F2ZS54cCAvIG5lZWRYcCkgKiAxMDApKTtcbiAgICBjb25zdCB0b2RheSA9IG5ldyBEYXRlKCkudG9JU09TdHJpbmcoKS5zbGljZSgwLCAxMCk7XG4gICAgY29uc3QgY2FuQ2xhaW0gPSB0aGlzLnNhdmUubGFzdERhaWx5Q2xhaW0gIT09IHRvZGF5O1xuXG4gICAgdGhpcy5ib2R5RWwuaW5uZXJIVE1MID0gYFxuICAgICAgPGRpdiBjbGFzcz1cImFybW9yeS1ncmlkXCI+XG4gICAgICAgIDxkaXYgY2xhc3M9XCJpdGVtLWNhcmRcIj5cbiAgICAgICAgICA8ZGl2IGNsYXNzPVwiaXQtc3ViXCI+Q0FMTFNJR04gJiBJRDwvZGl2PlxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJpdC10aXRsZVwiPiR7dGhpcy5zYXZlLnBsYXllck5hbWV9PC9kaXY+XG4gICAgICAgICAgPGRpdiBjbGFzcz1cIml0LXN1YlwiPiR7dGhpcy5zYXZlLnBsYXllcklkfSBcdTIwMjIgJHtnZXRQbGF5ZXJSYW5rKHRoaXMuc2F2ZS5sZXZlbCl9PC9kaXY+XG4gICAgICAgIDwvZGl2PlxuICAgICAgICA8ZGl2IGNsYXNzPVwiaXRlbS1jYXJkXCI+XG4gICAgICAgICAgPGRpdiBjbGFzcz1cIml0LXN1YlwiPkxFVkVMICR7dGhpcy5zYXZlLmxldmVsfSBQUk9HUkVTUzwvZGl2PlxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJpdC10aXRsZVwiPiR7dGhpcy5zYXZlLnhwfSAvICR7bmVlZFhwfSBYUDwvZGl2PlxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJzdGF0LWJhclwiPjxkaXYgY2xhc3M9XCJzdGF0LWZpbGxcIiBzdHlsZT1cIndpZHRoOiR7cGN0fSVcIj48L2Rpdj48L2Rpdj5cbiAgICAgICAgPC9kaXY+XG4gICAgICAgIDxkaXYgY2xhc3M9XCJpdGVtLWNhcmRcIj5cbiAgICAgICAgICA8ZGl2IGNsYXNzPVwiaXQtc3ViXCI+Q09NQkFUIFJFQ09SRDwvZGl2PlxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJpdC10aXRsZVwiPiR7dGhpcy5zYXZlLnRvdGFsS2lsbHN9IEtJTExTPC9kaXY+XG4gICAgICAgICAgPGRpdiBjbGFzcz1cIml0LXN1YlwiPiR7dGhpcy5zYXZlLnRvdGFsSGVhZHNob3RzfSBIZWFkc2hvdHMgXHUyMDIyICR7dGhpcy5zYXZlLmJvc3NWaWN0b3JpZXN9IEJvc3MgV2luczwvZGl2PlxuICAgICAgICA8L2Rpdj5cbiAgICAgICAgPGRpdiBjbGFzcz1cIml0ZW0tY2FyZFwiPlxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJpdC1zdWJcIj5EQUlMWSBTVVBQTFkgRFJPUCAoU1RSRUFLICR7dGhpcy5zYXZlLmRhaWx5U3RyZWFrfSk8L2Rpdj5cbiAgICAgICAgICA8ZGl2IGNsYXNzPVwiaXQtdGl0bGVcIj4rMTUwIENPSU5TICYgKzggUEFSVFM8L2Rpdj5cbiAgICAgICAgICA8YnV0dG9uIGlkPVwiYnRuLWNsYWltLWRhaWx5XCIgY2xhc3M9XCJidG4tbmF2XCIgJHtjYW5DbGFpbSA/ICcnIDogJ2Rpc2FibGVkJ30+XG4gICAgICAgICAgICAke2NhbkNsYWltID8gJ0NMQUlNIERBSUxZIFJFV0FSRCcgOiAnQ0xBSU1FRCBUT0RBWSd9XG4gICAgICAgICAgPC9idXR0b24+XG4gICAgICAgIDwvZGl2PlxuICAgICAgPC9kaXY+XG4gICAgYDtcblxuICAgIHRoaXMuYm9keUVsLnF1ZXJ5U2VsZWN0b3I8SFRNTEJ1dHRvbkVsZW1lbnQ+KCcjYnRuLWNsYWltLWRhaWx5JykhLm9uY2xpY2sgPSAoKSA9PiB7XG4gICAgICBpZiAoIWNhbkNsYWltKSByZXR1cm47XG4gICAgICB0aGlzLmNiLm9uVWlDbGljaygpO1xuICAgICAgdGhpcy5zYXZlLmxhc3REYWlseUNsYWltID0gdG9kYXk7XG4gICAgICB0aGlzLnNhdmUuZGFpbHlTdHJlYWsgKz0gMTtcbiAgICAgIHRoaXMuc2F2ZS5jb2lucyArPSAxNTA7XG4gICAgICB0aGlzLnNhdmUucGFydHMgKz0gODtcbiAgICAgIHRoaXMuY2Iub25TYXZlQ2hhbmdlZCgpO1xuICAgICAgdGhpcy5vcGVuUHJvZmlsZSgpO1xuICAgIH07XG4gIH1cblxuICBwdWJsaWMgb3BlblNldHRpbmdzKCk6IHZvaWQge1xuICAgIHRoaXMudGl0bGVFbC50ZXh0Q29udGVudCA9ICdTWVNURU0gJiBHUkFQSElDUyBTRVRUSU5HUyc7XG4gICAgdGhpcy5iYWNrZHJvcC5jbGFzc0xpc3QucmVtb3ZlKCdoaWRkZW4nKTtcbiAgICBjb25zdCBzID0gdGhpcy5zYXZlLnNldHRpbmdzO1xuXG4gICAgdGhpcy5ib2R5RWwuaW5uZXJIVE1MID0gYFxuICAgICAgPGRpdiBjbGFzcz1cIml0ZW0tY2FyZFwiPlxuICAgICAgICA8ZGl2IGNsYXNzPVwiaXQtdGl0bGVcIj5HUkFQSElDUyBRVUFMSVRZPC9kaXY+XG4gICAgICAgIDxkaXYgY2xhc3M9XCJ0YWJzLXJvd1wiPlxuICAgICAgICAgICR7KFsnbG93JywgJ21lZGl1bScsICdoaWdoJywgJ3VsdHJhJ10gYXMgR3JhcGhpY3NRdWFsaXR5W10pXG4gICAgICAgICAgICAubWFwKChxKSA9PiBgPGJ1dHRvbiBjbGFzcz1cInRhYi1idG4gJHtzLmdyYXBoaWNzID09PSBxID8gJ2FjdGl2ZScgOiAnJ31cIiBkYXRhLWdmeD1cIiR7cX1cIj4ke3EudG9VcHBlckNhc2UoKX08L2J1dHRvbj5gKVxuICAgICAgICAgICAgLmpvaW4oJycpfVxuICAgICAgICA8L2Rpdj5cbiAgICAgIDwvZGl2PlxuICAgICAgPGRpdiBjbGFzcz1cIml0ZW0tY2FyZFwiPlxuICAgICAgICA8ZGl2IGNsYXNzPVwiaXQtdGl0bGVcIj5UQVJHRVQgRlBTIENBUDwvZGl2PlxuICAgICAgICA8ZGl2IGNsYXNzPVwidGFicy1yb3dcIj5cbiAgICAgICAgICAkeyhbMzAsIDYwLCA5MF0gYXMgY29uc3QpXG4gICAgICAgICAgICAubWFwKChmKSA9PiBgPGJ1dHRvbiBjbGFzcz1cInRhYi1idG4gJHtzLmZwc0NhcCA9PT0gZiA/ICdhY3RpdmUnIDogJyd9XCIgZGF0YS1mcHM9XCIke2Z9XCI+JHtmfSBGUFM8L2J1dHRvbj5gKVxuICAgICAgICAgICAgLmpvaW4oJycpfVxuICAgICAgICA8L2Rpdj5cbiAgICAgIDwvZGl2PlxuICAgICAgPGRpdiBjbGFzcz1cIml0ZW0tY2FyZFwiPlxuICAgICAgICA8ZGl2IGNsYXNzPVwic3RhdC1yb3dcIj48c3Bhbj5NVVNJQyBWT0xVTUU8L3NwYW4+PHNwYW4+JHtNYXRoLnJvdW5kKHMuYmdtVm9sdW1lICogMTAwKX0lPC9zcGFuPjwvZGl2PlxuICAgICAgICA8aW5wdXQgaWQ9XCJzZXQtYmdtXCIgdHlwZT1cInJhbmdlXCIgbWluPVwiMFwiIG1heD1cIjFcIiBzdGVwPVwiMC4wNVwiIHZhbHVlPVwiJHtzLmJnbVZvbHVtZX1cIj5cbiAgICAgICAgPGRpdiBjbGFzcz1cInN0YXQtcm93XCI+PHNwYW4+U0ZYIFZPTFVNRTwvc3Bhbj48c3Bhbj4ke01hdGgucm91bmQocy5zZnhWb2x1bWUgKiAxMDApfSU8L3NwYW4+PC9kaXY+XG4gICAgICAgIDxpbnB1dCBpZD1cInNldC1zZnhcIiB0eXBlPVwicmFuZ2VcIiBtaW49XCIwXCIgbWF4PVwiMVwiIHN0ZXA9XCIwLjA1XCIgdmFsdWU9XCIke3Muc2Z4Vm9sdW1lfVwiPlxuICAgICAgICA8ZGl2IGNsYXNzPVwic3RhdC1yb3dcIj48c3Bhbj5BSU0gU0VOU0lUSVZJVFk8L3NwYW4+PHNwYW4+JHtzLnNlbnNpdGl2aXR5LnRvRml4ZWQoMSl9eDwvc3Bhbj48L2Rpdj5cbiAgICAgICAgPGlucHV0IGlkPVwic2V0LXNlbnNcIiB0eXBlPVwicmFuZ2VcIiBtaW49XCIwLjRcIiBtYXg9XCIyLjJcIiBzdGVwPVwiMC4xXCIgdmFsdWU9XCIke3Muc2Vuc2l0aXZpdHl9XCI+XG4gICAgICAgIDxidXR0b24gaWQ9XCJzZXQtdmliXCIgY2xhc3M9XCJ0YWItYnRuICR7cy52aWJyYXRpb24gPyAnYWN0aXZlJyA6ICcnfVwiIHN0eWxlPVwibWFyZ2luLXRvcDo2cHg7XCI+SEFQVElDIFZJQlJBVElPTjogJHtzLnZpYnJhdGlvbiA/ICdPTicgOiAnT0ZGJ308L2J1dHRvbj5cbiAgICAgIDwvZGl2PlxuICAgIGA7XG5cbiAgICB0aGlzLmJvZHlFbC5xdWVyeVNlbGVjdG9yQWxsPEhUTUxCdXR0b25FbGVtZW50PignW2RhdGEtZ2Z4XScpLmZvckVhY2goKGIpID0+IHtcbiAgICAgIGIub25jbGljayA9ICgpID0+IHtcbiAgICAgICAgdGhpcy5jYi5vblVpQ2xpY2soKTtcbiAgICAgICAgcy5ncmFwaGljcyA9IGIuZGF0YXNldC5nZnggYXMgR3JhcGhpY3NRdWFsaXR5O1xuICAgICAgICB0aGlzLmNiLm9uU2F2ZUNoYW5nZWQoKTtcbiAgICAgICAgdGhpcy5jYi5vblNldHRpbmdzQ2hhbmdlZCgpO1xuICAgICAgICB0aGlzLm9wZW5TZXR0aW5ncygpO1xuICAgICAgfTtcbiAgICB9KTtcbiAgICB0aGlzLmJvZHlFbC5xdWVyeVNlbGVjdG9yQWxsPEhUTUxCdXR0b25FbGVtZW50PignW2RhdGEtZnBzXScpLmZvckVhY2goKGIpID0+IHtcbiAgICAgIGIub25jbGljayA9ICgpID0+IHtcbiAgICAgICAgdGhpcy5jYi5vblVpQ2xpY2soKTtcbiAgICAgICAgcy5mcHNDYXAgPSBOdW1iZXIoYi5kYXRhc2V0LmZwcykgYXMgMzAgfCA2MCB8IDkwO1xuICAgICAgICB0aGlzLmNiLm9uU2F2ZUNoYW5nZWQoKTtcbiAgICAgICAgdGhpcy5jYi5vblNldHRpbmdzQ2hhbmdlZCgpO1xuICAgICAgICB0aGlzLm9wZW5TZXR0aW5ncygpO1xuICAgICAgfTtcbiAgICB9KTtcbiAgICB0aGlzLmJvZHlFbC5xdWVyeVNlbGVjdG9yPEhUTUxJbnB1dEVsZW1lbnQ+KCcjc2V0LWJnbScpIS5vbmlucHV0ID0gKGUpID0+IHtcbiAgICAgIHMuYmdtVm9sdW1lID0gTnVtYmVyKChlLnRhcmdldCBhcyBIVE1MSW5wdXRFbGVtZW50KS52YWx1ZSk7XG4gICAgICB0aGlzLmNiLm9uU2V0dGluZ3NDaGFuZ2VkKCk7XG4gICAgICB0aGlzLmNiLm9uU2F2ZUNoYW5nZWQoKTtcbiAgICB9O1xuICAgIHRoaXMuYm9keUVsLnF1ZXJ5U2VsZWN0b3I8SFRNTElucHV0RWxlbWVudD4oJyNzZXQtc2Z4JykhLm9uaW5wdXQgPSAoZSkgPT4ge1xuICAgICAgcy5zZnhWb2x1bWUgPSBOdW1iZXIoKGUudGFyZ2V0IGFzIEhUTUxJbnB1dEVsZW1lbnQpLnZhbHVlKTtcbiAgICAgIHRoaXMuY2Iub25TZXR0aW5nc0NoYW5nZWQoKTtcbiAgICAgIHRoaXMuY2Iub25TYXZlQ2hhbmdlZCgpO1xuICAgIH07XG4gICAgdGhpcy5ib2R5RWwucXVlcnlTZWxlY3RvcjxIVE1MSW5wdXRFbGVtZW50PignI3NldC1zZW5zJykhLm9uaW5wdXQgPSAoZSkgPT4ge1xuICAgICAgcy5zZW5zaXRpdml0eSA9IE51bWJlcigoZS50YXJnZXQgYXMgSFRNTElucHV0RWxlbWVudCkudmFsdWUpO1xuICAgICAgdGhpcy5jYi5vblNldHRpbmdzQ2hhbmdlZCgpO1xuICAgICAgdGhpcy5jYi5vblNhdmVDaGFuZ2VkKCk7XG4gICAgfTtcbiAgICB0aGlzLmJvZHlFbC5xdWVyeVNlbGVjdG9yPEhUTUxCdXR0b25FbGVtZW50PignI3NldC12aWInKSEub25jbGljayA9ICgpID0+IHtcbiAgICAgIHMudmlicmF0aW9uID0gIXMudmlicmF0aW9uO1xuICAgICAgdGhpcy5jYi5vblNhdmVDaGFuZ2VkKCk7XG4gICAgICB0aGlzLm9wZW5TZXR0aW5ncygpO1xuICAgIH07XG4gIH1cbn1cbiJdLAogICJtYXBwaW5ncyI6ICI7QUFBQSxZQUFZQSxZQUFXO0FBQ3ZCLFNBQVMsc0JBQXNCO0FBQy9CLFNBQVMsa0JBQWtCO0FBQzNCLFNBQVMsdUJBQXVCO0FBQ2hDLFNBQVMsa0JBQWtCOzs7QUN3RDNCLElBQU0sMEJBQTBCO0FBR2hDLElBQU0sbUJBQW1CLG9CQUFJLFFBQTJCO0FBRXhELFNBQVMsZ0JBQThDO0FBQ3JELFNBQVEsV0FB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O0FBQUEsSUFDTCxNQUFNO0FBQUEsSUFDTixRQUFRO0FBQUEsSUFDUixVQUFVLEVBQUUsV0FBVyxTQUFVLGFBQWEsWUFBWSxhQUFhLFVBQVUsV0FBVyxTQUFVLFNBQVMsTUFBTTtBQUFBLElBQ3JILElBQUk7QUFBQSxJQUNKLE9BQU87QUFBQSxFQUNUO0FBQUEsRUFDQSxTQUFTO0FBQUEsSUFDUCxNQUFNO0FBQUEsSUFDTixJQUFJO0FBQUEsSUFDSixPQUFPO0FBQUEsSUFDUCxLQUFLO0FBQUEsSUFDTCxNQUFNO0FBQUEsSUFDTixRQUFRO0FBQUEsSUFDUixVQUFVLEVBQUUsV0FBVyxRQUFVLGFBQWEsU0FBUyxhQUFhLFNBQVUsV0FBVyxTQUFVLFNBQVMsS0FBSztBQUFBLElBQ2pILElBQUk7QUFBQSxJQUNKLE9BQU87QUFBQSxFQUNUO0FBQUEsRUFDQSxRQUFRO0FBQUEsSUFDTixNQUFNO0FBQUEsSUFDTixJQUFJO0FBQUEsSUFDSixPQUFPO0FBQUEsSUFDUCxLQUFLO0FBQUEsSUFDTCxNQUFNO0FBQUEsSUFDTixRQUFRO0FBQUEsSUFDUixVQUFVLEVBQUUsV0FBVyxTQUFVLGFBQWEsWUFBWSxhQUFhLFNBQVUsV0FBVyxTQUFVLFNBQVMsS0FBSztBQUFBLElBQ3BILElBQUk7QUFBQSxJQUNKLE9BQU87QUFBQSxFQUNUO0FBQUEsRUFDQSxPQUFPO0FBQUEsSUFDTCxNQUFNO0FBQUEsSUFDTixJQUFJO0FBQUEsSUFDSixPQUFPO0FBQUEsSUFDUCxLQUFLO0FBQUEsSUFDTCxNQUFNO0FBQUEsSUFDTixRQUFRO0FBQUEsSUFDUixVQUFVLEVBQUUsV0FBVyxTQUFVLGFBQWEsU0FBUyxhQUFhLFVBQVUsV0FBVyxTQUFVLFNBQVMsS0FBSztBQUFBLElBQ2pILElBQUk7QUFBQSxJQUNKLE9BQU87QUFBQSxFQUNUO0FBQUEsRUFDQSxPQUFPO0FBQUEsSUFDTCxNQUFNO0FBQUEsSUFDTixJQUFJO0FBQUEsSUFDSixPQUFPO0FBQUEsSUFDUCxLQUFLO0FBQUEsSUFDTCxNQUFNO0FBQUEsSUFDTixRQUFRO0FBQUEsSUFDUixVQUFVLEVBQUUsV0FBVyxRQUFVLGFBQWEsU0FBUyxhQUFhLFNBQVUsV0FBVyxTQUFVLFNBQVMsS0FBSztBQUFBLElBQ2pILElBQUk7QUFBQSxJQUNKLE9BQU87QUFBQSxFQUNUO0FBQUEsRUFDQSxXQUFXO0FBQUEsSUFDVCxNQUFNO0FBQUEsSUFDTixJQUFJO0FBQUEsSUFDSixPQUFPO0FBQUEsSUFDUCxLQUFLO0FBQUEsSUFDTCxNQUFNO0FBQUEsSUFDTixRQUFRO0FBQUEsSUFDUixVQUFVLEVBQUUsV0FBVyxTQUFVLGFBQWEsU0FBUyxhQUFhLFVBQVUsV0FBVyxTQUFVLFNBQVMsS0FBSztBQUFBLElBQ2pILElBQUk7QUFBQSxJQUNKLE9BQU87QUFBQSxFQUNUO0FBQ0Y7QUFFTyxTQUFTLHFCQUNkLElBQ0EsV0FDQSxLQUNBLFlBQ0EsTUFDQSxRQUNBLFlBQ1c7QUFDWCxRQUFNLE1BQU0sY0FBYyxTQUFTO0FBQ25DLFFBQU0sV0FDSixTQUFTLFNBQ0wsRUFBRSxXQUFXLFNBQVUsYUFBYSxZQUFZLGFBQWEsU0FBVSxXQUFXLFNBQVUsU0FBUyxLQUFLLElBQzFHLEVBQUUsR0FBRyxJQUFJLFNBQVM7QUFFeEIsUUFBTSxNQUFNLElBQUksWUFBWTtBQUFBLElBQzFCLFVBQVU7QUFBQSxJQUNWO0FBQUEsSUFDQSxPQUFPLGNBQWMsV0FBVyxjQUFjLGNBQWMsT0FBTztBQUFBLElBQ25FO0FBQUEsRUFDRixDQUFDO0FBQ0QsTUFBSSxZQUFZLElBQUksUUFBUSxTQUFTLFNBQVMsY0FBYyxnQkFBZ0I7QUFDNUUsTUFBSSxLQUFLLFNBQVMsS0FBSyxHQUFHO0FBRTFCLFFBQU0sS0FBSyxLQUFLLE1BQU0sSUFBSSxNQUFNLEtBQUssYUFBYSxLQUFLLElBQUk7QUFDM0QsU0FBTztBQUFBLElBQ0w7QUFBQSxJQUNBLE1BQU0sY0FBYyxJQUFJO0FBQUEsSUFDeEI7QUFBQSxJQUNBLFFBQVE7QUFBQSxJQUNSO0FBQUEsSUFDQTtBQUFBLElBQ0EsVUFBVSxJQUFJLE1BQU07QUFBQSxJQUNwQixVQUFVLElBQVUsZUFBUTtBQUFBLElBQzVCLEtBQUs7QUFBQSxJQUNMO0FBQUEsSUFDQSxPQUFPO0FBQUEsSUFDUCxRQUFRLEtBQUssTUFBTSxJQUFJLE9BQU8sS0FBSyxhQUFhLEtBQUssS0FBSztBQUFBLElBQzFELE9BQU8sSUFBSTtBQUFBLElBQ1gsY0FBYyxNQUFNLEtBQUssT0FBTyxJQUFJO0FBQUEsSUFDcEMsVUFBVSxJQUFJO0FBQUEsSUFDZCxVQUFVLElBQUk7QUFBQSxJQUNkLE9BQU87QUFBQSxJQUNQLFlBQVk7QUFBQSxJQUNaLFdBQVc7QUFBQSxJQUNYLFNBQVM7QUFBQSxJQUNULFNBQVMsTUFBTSxLQUFLLE9BQU8sSUFBSTtBQUFBLElBQy9CLFdBQVcsS0FBSyxPQUFPLElBQUksTUFBTSxJQUFJO0FBQUEsSUFDckMsTUFBTTtBQUFBLElBQ04sU0FBUztBQUFBLElBQ1QsV0FBVztBQUFBLElBQ1gsa0JBQWtCO0FBQUEsSUFDbEIsb0JBQW9CO0FBQUEsSUFDcEIsT0FBTztBQUFBLElBQ1AsVUFBVSxJQUFJO0FBQUEsSUFDZCxZQUFZLElBQUk7QUFBQSxJQUNoQixTQUFTO0FBQUEsRUFDWDtBQUNGO0FBRU8sU0FBUyxvQkFDZCxJQUNBLFVBU0EsS0FDQSxRQUNXO0FBQ1gsUUFBTSxZQUE2QztBQUFBLElBQ2pELGFBQWE7QUFBQSxJQUNiLGFBQWE7QUFBQSxJQUNiLGNBQWM7QUFBQSxJQUNkLGFBQWE7QUFBQSxJQUNiLFlBQVk7QUFBQSxJQUNaLFlBQVk7QUFBQSxFQUNkO0FBQ0EsUUFBTSxTQUFTLFVBQVUsU0FBUyxTQUFTO0FBQzNDLFFBQU0sTUFBTSxJQUFJLFlBQVk7QUFBQSxJQUMxQixVQUFVO0FBQUEsSUFDVixVQUFVO0FBQUEsTUFDUixXQUFXO0FBQUEsTUFDWCxhQUFhO0FBQUEsTUFDYixhQUFhLFNBQVM7QUFBQSxNQUN0QixXQUFXO0FBQUEsTUFDWCxTQUFTO0FBQUEsSUFDWDtBQUFBLElBQ0EsT0FBTyxTQUFTO0FBQUEsSUFDaEIsUUFBUTtBQUFBLElBQ1IsaUJBQWlCLFNBQVM7QUFBQSxJQUMxQixXQUFXLFNBQVMsY0FBYztBQUFBLElBQ2xDO0FBQUEsRUFDRixDQUFDO0FBQ0QsTUFBSSxZQUFZLFFBQVEsV0FBVztBQUNuQyxNQUFJLEtBQUssU0FBUyxLQUFLLEdBQUc7QUFFMUIsU0FBTztBQUFBLElBQ0w7QUFBQSxJQUNBLE1BQU0sU0FBUztBQUFBLElBQ2YsTUFBTTtBQUFBLElBQ04sUUFBUTtBQUFBLElBQ1IsZUFBZSxTQUFTO0FBQUEsSUFDeEI7QUFBQSxJQUNBLFVBQVUsSUFBSSxNQUFNO0FBQUEsSUFDcEIsVUFBVSxJQUFVLGVBQVE7QUFBQSxJQUM1QixLQUFLO0FBQUEsSUFDTCxJQUFJLFNBQVM7QUFBQSxJQUNiLE9BQU8sU0FBUztBQUFBLElBQ2hCLFFBQVEsU0FBUztBQUFBLElBQ2pCLE9BQU8sU0FBUztBQUFBLElBQ2hCLGNBQWM7QUFBQSxJQUNkLFVBQVUsU0FBUyxjQUFjLGdCQUFnQixNQUFNO0FBQUEsSUFDdkQsVUFBVTtBQUFBLElBQ1YsT0FBTztBQUFBLElBQ1AsWUFBWTtBQUFBLElBQ1osV0FBVztBQUFBLElBQ1gsU0FBUztBQUFBLElBQ1QsU0FBUztBQUFBLElBQ1QsV0FBVztBQUFBLElBQ1gsTUFBTTtBQUFBLElBQ04sU0FBUztBQUFBLElBQ1QsV0FBVztBQUFBLElBQ1gsa0JBQWtCO0FBQUEsSUFDbEIsb0JBQW9CO0FBQUEsSUFDcEIsT0FBTztBQUFBLElBQ1AsVUFBVTtBQUFBLElBQ1YsWUFBWTtBQUFBLElBQ1osU0FBUztBQUFBLEVBQ1g7QUFDRjtBQUVPLFNBQVMseUJBQXlCLEdBQWMsWUFBdUM7QUFDNUYsTUFBSSxDQUFDLEVBQUUsTUFBTyxRQUFPO0FBQ3JCLE1BQUksRUFBRSxZQUFZLFNBQVUsUUFBTztBQUNuQyxNQUFJLGFBQWEsSUFBSyxRQUFPO0FBQzdCLE1BQUksYUFBYSxLQUFNLFFBQU87QUFDOUIsU0FBTztBQUNUOzs7QUN4UU8sSUFBTSxlQUFOLE1BQW1CO0FBQUEsRUFPeEIsWUFBb0IsTUFBOEIsSUFBb0I7QUFBbEQ7QUFBOEI7QUFDaEQsYUFBUyxlQUFlLGlCQUFpQixHQUFHLGlCQUFpQixTQUFTLE1BQU07QUFDMUUsV0FBSyxHQUFHLFVBQVU7QUFDbEIsV0FBSyxNQUFNO0FBQUEsSUFDYixDQUFDO0FBQUEsRUFDSDtBQUFBLEVBTG9CO0FBQUEsRUFBOEI7QUFBQSxFQU4xQyxXQUFXLFNBQVMsZUFBZSxnQkFBZ0I7QUFBQSxFQUNuRCxVQUFVLFNBQVMsZUFBZSxhQUFhO0FBQUEsRUFDL0MsU0FBUyxTQUFTLGVBQWUsWUFBWTtBQUFBLEVBQzdDLGlCQUEyQjtBQUFBLEVBQzNCLFlBQThDO0FBQUEsRUFTL0MsUUFBYztBQUNuQixTQUFLLFNBQVMsVUFBVSxJQUFJLFFBQVE7QUFBQSxFQUN0QztBQUFBLEVBRU8sYUFBbUI7QUFDeEIsU0FBSyxpQkFBaUIsS0FBSyxLQUFLO0FBQ2hDLFNBQUssUUFBUSxjQUFjO0FBQzNCLFNBQUssU0FBUyxVQUFVLE9BQU8sUUFBUTtBQUN2QyxTQUFLLGFBQWE7QUFBQSxFQUNwQjtBQUFBLEVBRVEsZUFBcUI7QUFDM0IsVUFBTSxNQUFNLEtBQUs7QUFDakIsVUFBTSxNQUFNLEtBQUssS0FBSyxlQUFlLEdBQUc7QUFDeEMsVUFBTSxRQUFRLHdCQUF3QixLQUFLLEdBQUc7QUFFOUMsU0FBSyxPQUFPLFlBQVk7QUFBQTtBQUFBLGlDQUVLLEtBQUssY0FBYyxZQUFZLFdBQVcsRUFBRTtBQUFBLGlDQUM1QyxLQUFLLGNBQWMsYUFBYSxXQUFXLEVBQUU7QUFBQSxpQ0FDN0MsS0FBSyxjQUFjLFVBQVUsV0FBVyxFQUFFO0FBQUE7QUFBQTtBQUFBLHlEQUdsQixNQUFNLElBQUk7QUFBQSxnREFDbkIsS0FBSyxLQUFLLEtBQUssOENBQThDLEtBQUssS0FBSyxLQUFLO0FBQUE7QUFBQTtBQUFBO0FBS3hILFNBQUssT0FBTyxpQkFBb0MsYUFBYSxFQUFFLFFBQVEsQ0FBQyxRQUFRO0FBQzlFLFVBQUksVUFBVSxNQUFNO0FBQ2xCLGFBQUssR0FBRyxVQUFVO0FBQ2xCLGFBQUssWUFBWSxJQUFJLFFBQVE7QUFDN0IsYUFBSyxhQUFhO0FBQUEsTUFDcEI7QUFBQSxJQUNGLENBQUM7QUFFRCxVQUFNLFVBQVUsS0FBSyxPQUFPLGNBQWMsaUJBQWlCO0FBRTNELFFBQUksS0FBSyxjQUFjLFdBQVc7QUFDaEMsWUFBTSxPQUFPLFNBQVMsY0FBYyxLQUFLO0FBQ3pDLFdBQUssWUFBWTtBQUNqQixpQkFBVyxLQUFLLGFBQWE7QUFDM0IsY0FBTSxXQUFXLEtBQUssS0FBSyxnQkFBZ0IsU0FBUyxFQUFFLEVBQUU7QUFDeEQsY0FBTSxXQUFXLEtBQUssS0FBSyxtQkFBbUIsRUFBRTtBQUNoRCxjQUFNLE1BQU0sd0JBQXdCLEVBQUUsSUFBSSxLQUFLLEtBQUssZUFBZSxFQUFFLEVBQUUsQ0FBQztBQUN4RSxjQUFNLE9BQU8sU0FBUyxjQUFjLEtBQUs7QUFDekMsYUFBSyxZQUFZLGFBQWEsS0FBSyxtQkFBbUIsRUFBRSxLQUFLLGFBQWEsRUFBRTtBQUM1RSxhQUFLLFlBQVk7QUFBQSxrQ0FDUyxFQUFFLElBQUk7QUFBQSxvQ0FDSixJQUFJLE1BQU0sZUFBVSxLQUFLLE1BQU0sSUFBSSxXQUFXLEVBQUUsQ0FBQyxlQUFVLElBQUksT0FBTztBQUFBLDRHQUNFLEtBQUssSUFBSSxLQUFLLElBQUksTUFBTSxDQUFDO0FBQUEsNEdBQ3pCLEtBQUssSUFBSSxLQUFLLElBQUksV0FBVyxHQUFHLENBQUM7QUFBQSx1RUFDdEUsV0FBVyxpQkFBaUIsZUFBZTtBQUFBLGNBQ3BHLFdBQVcsYUFBYSxXQUFXLFVBQVUsV0FBVyxFQUFFLFVBQVUsS0FBSztBQUFBO0FBQUE7QUFHL0UsYUFBSyxVQUFVLE1BQU07QUFDbkIsZUFBSyxpQkFBaUIsRUFBRTtBQUN4QixlQUFLLGFBQWE7QUFBQSxRQUNwQjtBQUNBLGFBQUssY0FBYyxRQUFRLEVBQUcsVUFBVSxDQUFDLE1BQU07QUFDN0MsWUFBRSxnQkFBZ0I7QUFDbEIsZUFBSyxHQUFHLFVBQVU7QUFDbEIsY0FBSSxVQUFVO0FBQ1osaUJBQUssS0FBSyxpQkFBaUIsRUFBRTtBQUM3QixpQkFBSyxpQkFBaUIsRUFBRTtBQUN4QixpQkFBSyxHQUFHLGNBQWM7QUFDdEIsaUJBQUssR0FBRyxpQkFBaUI7QUFDekIsaUJBQUssYUFBYTtBQUFBLFVBQ3BCLFdBQVcsS0FBSyxLQUFLLFNBQVMsRUFBRSxZQUFZO0FBQzFDLGlCQUFLLEtBQUssU0FBUyxFQUFFO0FBQ3JCLGlCQUFLLEtBQUssZ0JBQWdCLEtBQUssRUFBRSxFQUFFO0FBQ25DLGlCQUFLLEtBQUssaUJBQWlCLEVBQUU7QUFDN0IsaUJBQUssaUJBQWlCLEVBQUU7QUFDeEIsaUJBQUssR0FBRyxjQUFjO0FBQ3RCLGlCQUFLLEdBQUcsaUJBQWlCO0FBQ3pCLGlCQUFLLGFBQWE7QUFBQSxVQUNwQjtBQUFBLFFBQ0Y7QUFDQSxhQUFLLFlBQVksSUFBSTtBQUFBLE1BQ3ZCO0FBQ0EsY0FBUSxZQUFZLElBQUk7QUFBQSxJQUMxQixXQUFXLEtBQUssY0FBYyxZQUFZO0FBQ3hDLFlBQU0sT0FBTyxTQUFTLGNBQWMsS0FBSztBQUN6QyxXQUFLLFlBQVk7QUFDakIsWUFBTSxPQUFPLE9BQU8sS0FBSyxjQUFjO0FBQ3ZDLGlCQUFXLE9BQU8sTUFBTTtBQUN0QixjQUFNLE1BQU0sSUFBSSxHQUFHLEtBQUs7QUFDeEIsY0FBTSxPQUFPLGVBQWUsR0FBRztBQUMvQixjQUFNLFFBQVEsT0FBTztBQUNyQixjQUFNLFlBQVksQ0FBQyxTQUFTLEtBQUssS0FBSyxTQUFTLEtBQUssU0FBUyxLQUFLLEtBQUssU0FBUyxLQUFLO0FBQ3JGLGNBQU0sT0FBTyxTQUFTLGNBQWMsS0FBSztBQUN6QyxhQUFLLFlBQVk7QUFDakIsYUFBSyxZQUFZO0FBQUEscUNBQ1ksZUFBZSxHQUFHLENBQUMsNENBQTRDLEdBQUc7QUFBQSxzRUFDaEMsTUFBTSxLQUFNLEdBQUc7QUFBQSxvQ0FDbEQsUUFBUSxhQUFhLEVBQUUsa0NBQWtDLGFBQWEsUUFBUSxJQUFJLElBQUk7QUFBQSxjQUM1RyxRQUFRLGNBQWMsWUFBWSxLQUFLLEtBQUssT0FBTyxLQUFLLEtBQUssSUFBSTtBQUFBO0FBQUE7QUFHdkUsYUFBSyxjQUFjLFFBQVEsRUFBRyxVQUFVLE1BQU07QUFDNUMsY0FBSSxDQUFDLFVBQVc7QUFDaEIsZUFBSyxHQUFHLFVBQVU7QUFDbEIsZUFBSyxLQUFLLFNBQVMsS0FBSztBQUN4QixlQUFLLEtBQUssU0FBUyxLQUFLO0FBQ3hCLGNBQUksR0FBRyxJQUFJLE1BQU07QUFDakIsZUFBSyxHQUFHLGNBQWM7QUFDdEIsZUFBSyxhQUFhO0FBQUEsUUFDcEI7QUFDQSxhQUFLLFlBQVksSUFBSTtBQUFBLE1BQ3ZCO0FBQ0EsY0FBUSxZQUFZLElBQUk7QUFBQSxJQUMxQixPQUFPO0FBQ0wsWUFBTSxPQUFPLFNBQVMsY0FBYyxLQUFLO0FBQ3pDLFdBQUssWUFBWTtBQUNqQixpQkFBVyxRQUFRLGNBQWM7QUFDL0IsY0FBTSxRQUFRLEtBQUssS0FBSyxjQUFjLFNBQVMsS0FBSyxFQUFFO0FBQ3RELGNBQU0sU0FBUyxLQUFLLEtBQUssWUFBWSxHQUFHLE1BQU0sS0FBSztBQUNuRCxjQUFNLE1BQU0sTUFBTSxLQUFLLE1BQU0sU0FBUyxFQUFFLEVBQUUsU0FBUyxHQUFHLEdBQUc7QUFDekQsY0FBTSxPQUFPLFNBQVMsY0FBYyxLQUFLO0FBQ3pDLGFBQUssWUFBWSxhQUFhLFNBQVMsYUFBYSxFQUFFO0FBQ3RELGFBQUssWUFBWTtBQUFBLGlFQUN3QyxHQUFHO0FBQUEsa0NBQ2xDLEtBQUssSUFBSTtBQUFBLG9DQUNQLFNBQVMsWUFBWSxRQUFRLFVBQVUsUUFBUSxLQUFLLElBQUksS0FBSztBQUFBO0FBRXpGLGFBQUssY0FBYyxRQUFRLEVBQUcsVUFBVSxNQUFNO0FBQzVDLGVBQUssR0FBRyxVQUFVO0FBQ2xCLGNBQUksT0FBTztBQUNULGlCQUFLLEtBQUssWUFBWSxHQUFHLElBQUksS0FBSztBQUNsQyxpQkFBSyxHQUFHLGNBQWM7QUFDdEIsaUJBQUssR0FBRyxpQkFBaUI7QUFDekIsaUJBQUssYUFBYTtBQUFBLFVBQ3BCLFdBQVcsS0FBSyxLQUFLLFNBQVMsS0FBSyxNQUFNO0FBQ3ZDLGlCQUFLLEtBQUssU0FBUyxLQUFLO0FBQ3hCLGlCQUFLLEtBQUssY0FBYyxLQUFLLEtBQUssRUFBRTtBQUNwQyxpQkFBSyxLQUFLLFlBQVksR0FBRyxJQUFJLEtBQUs7QUFDbEMsaUJBQUssR0FBRyxjQUFjO0FBQ3RCLGlCQUFLLEdBQUcsaUJBQWlCO0FBQ3pCLGlCQUFLLGFBQWE7QUFBQSxVQUNwQjtBQUFBLFFBQ0Y7QUFDQSxhQUFLLFlBQVksSUFBSTtBQUFBLE1BQ3ZCO0FBQ0EsY0FBUSxZQUFZLElBQUk7QUFBQSxJQUMxQjtBQUFBLEVBQ0Y7QUFBQSxFQUVPLGNBQW9CO0FBQ3pCLFNBQUssUUFBUSxjQUFjO0FBQzNCLFNBQUssU0FBUyxVQUFVLE9BQU8sUUFBUTtBQUN2QyxVQUFNLGFBQWE7QUFBQSxNQUNqQixFQUFFLE1BQU0sZUFBZSxLQUFLLE9BQVM7QUFBQSxNQUNyQyxFQUFFLE1BQU0sZ0JBQWdCLEtBQUssUUFBUztBQUFBLE1BQ3RDLEVBQUUsTUFBTSxlQUFlLEtBQUssUUFBUztBQUFBLE1BQ3JDLEVBQUUsTUFBTSxpQkFBaUIsS0FBSyxRQUFTO0FBQUEsTUFDdkMsRUFBRSxNQUFNLGdCQUFnQixLQUFLLFNBQVM7QUFBQSxJQUN4QztBQUNBLFVBQU0sZUFBZTtBQUFBLE1BQ25CLEVBQUUsTUFBTSxXQUFXLEtBQUssUUFBUztBQUFBLE1BQ2pDLEVBQUUsTUFBTSxjQUFjLEtBQUssUUFBUztBQUFBLE1BQ3BDLEVBQUUsTUFBTSxrQkFBa0IsS0FBSyxRQUFTO0FBQUEsTUFDeEMsRUFBRSxNQUFNLGNBQWMsS0FBSyxTQUFTO0FBQUEsTUFDcEMsRUFBRSxNQUFNLGdCQUFnQixLQUFLLFNBQVM7QUFBQSxJQUN4QztBQUVBLFNBQUssT0FBTyxZQUFZO0FBQUE7QUFBQTtBQUFBO0FBQUEsbUNBSU8sS0FBSyxLQUFLLFFBQVEsZ0JBQWdCLFNBQVMsV0FBVyxFQUFFO0FBQUEsbUNBQ3hELEtBQUssS0FBSyxRQUFRLGdCQUFnQixhQUFhLFdBQVcsRUFBRTtBQUFBLG1DQUM1RCxLQUFLLEtBQUssUUFBUSxnQkFBZ0IsVUFBVSxXQUFXLEVBQUU7QUFBQSxtQ0FDekQsS0FBSyxLQUFLLFFBQVEsVUFBVSxXQUFXLEVBQUUsZ0NBQWdDLEtBQUssS0FBSyxRQUFRLFVBQVUsT0FBTyxLQUFLO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQWFoSixTQUFLLE9BQU8saUJBQW9DLGFBQWEsRUFBRSxRQUFRLENBQUMsTUFBTTtBQUM1RSxRQUFFLFVBQVUsTUFBTTtBQUNoQixhQUFLLEdBQUcsVUFBVTtBQUNsQixhQUFLLEtBQUssUUFBUSxjQUFjLEVBQUUsUUFBUTtBQUMxQyxhQUFLLEdBQUcsY0FBYztBQUN0QixhQUFLLEdBQUcsaUJBQWlCO0FBQ3pCLGFBQUssWUFBWTtBQUFBLE1BQ25CO0FBQUEsSUFDRixDQUFDO0FBRUQsU0FBSyxPQUFPLGNBQWlDLGtCQUFrQixFQUFHLFVBQVUsTUFBTTtBQUNoRixXQUFLLEdBQUcsVUFBVTtBQUNsQixXQUFLLEtBQUssUUFBUSxVQUFVLENBQUMsS0FBSyxLQUFLLFFBQVE7QUFDL0MsV0FBSyxHQUFHLGNBQWM7QUFDdEIsV0FBSyxHQUFHLGlCQUFpQjtBQUN6QixXQUFLLFlBQVk7QUFBQSxJQUNuQjtBQUVBLFVBQU0sU0FBUyxLQUFLLE9BQU8sY0FBYyxjQUFjO0FBQ3ZELGVBQVcsS0FBSyxZQUFZO0FBQzFCLFlBQU0sTUFBTSxTQUFTLGNBQWMsUUFBUTtBQUMzQyxVQUFJLFlBQVksV0FBVyxLQUFLLEtBQUssUUFBUSxjQUFjLEVBQUUsTUFBTSxXQUFXLEVBQUU7QUFDaEYsVUFBSSxjQUFjLEVBQUU7QUFDcEIsVUFBSSxVQUFVLE1BQU07QUFDbEIsYUFBSyxHQUFHLFVBQVU7QUFDbEIsYUFBSyxLQUFLLFFBQVEsWUFBWSxFQUFFO0FBQ2hDLGFBQUssR0FBRyxjQUFjO0FBQ3RCLGFBQUssR0FBRyxpQkFBaUI7QUFDekIsYUFBSyxZQUFZO0FBQUEsTUFDbkI7QUFDQSxhQUFPLFlBQVksR0FBRztBQUFBLElBQ3hCO0FBRUEsVUFBTSxTQUFTLEtBQUssT0FBTyxjQUFjLGdCQUFnQjtBQUN6RCxlQUFXLEtBQUssY0FBYztBQUM1QixZQUFNLE1BQU0sU0FBUyxjQUFjLFFBQVE7QUFDM0MsVUFBSSxZQUFZLFdBQVcsS0FBSyxLQUFLLFFBQVEsZ0JBQWdCLEVBQUUsTUFBTSxXQUFXLEVBQUU7QUFDbEYsVUFBSSxjQUFjLEVBQUU7QUFDcEIsVUFBSSxVQUFVLE1BQU07QUFDbEIsYUFBSyxHQUFHLFVBQVU7QUFDbEIsYUFBSyxLQUFLLFFBQVEsY0FBYyxFQUFFO0FBQ2xDLGFBQUssR0FBRyxjQUFjO0FBQ3RCLGFBQUssR0FBRyxpQkFBaUI7QUFDekIsYUFBSyxZQUFZO0FBQUEsTUFDbkI7QUFDQSxhQUFPLFlBQVksR0FBRztBQUFBLElBQ3hCO0FBQUEsRUFDRjtBQUFBLEVBRU8sY0FBb0I7QUFDekIsU0FBSyxRQUFRLGNBQWM7QUFDM0IsU0FBSyxTQUFTLFVBQVUsT0FBTyxRQUFRO0FBQ3ZDLFVBQU0sU0FBUyxlQUFlLEtBQUssS0FBSyxLQUFLO0FBQzdDLFVBQU0sTUFBTSxLQUFLLElBQUksS0FBSyxLQUFLLE1BQU8sS0FBSyxLQUFLLEtBQUssU0FBVSxHQUFHLENBQUM7QUFDbkUsVUFBTSxTQUFRLG9CQUFJLEtBQUssR0FBRSxZQUFZLEVBQUUsTUFBTSxHQUFHLEVBQUU7QUFDbEQsVUFBTSxXQUFXLEtBQUssS0FBSyxtQkFBbUI7QUFFOUMsU0FBSyxPQUFPLFlBQVk7QUFBQTtBQUFBO0FBQUE7QUFBQSxrQ0FJTSxLQUFLLEtBQUssVUFBVTtBQUFBLGdDQUN0QixLQUFLLEtBQUssUUFBUSxXQUFNLGNBQWMsS0FBSyxLQUFLLEtBQUssQ0FBQztBQUFBO0FBQUE7QUFBQSxzQ0FHaEQsS0FBSyxLQUFLLEtBQUs7QUFBQSxrQ0FDbkIsS0FBSyxLQUFLLEVBQUUsTUFBTSxNQUFNO0FBQUEsc0VBQ1ksR0FBRztBQUFBO0FBQUE7QUFBQTtBQUFBLGtDQUl2QyxLQUFLLEtBQUssVUFBVTtBQUFBLGdDQUN0QixLQUFLLEtBQUssY0FBYyxxQkFBZ0IsS0FBSyxLQUFLLGFBQWE7QUFBQTtBQUFBO0FBQUEsMERBR3JDLEtBQUssS0FBSyxXQUFXO0FBQUE7QUFBQSx5REFFdEIsV0FBVyxLQUFLLFVBQVU7QUFBQSxjQUNyRSxXQUFXLHVCQUF1QixlQUFlO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFNM0QsU0FBSyxPQUFPLGNBQWlDLGtCQUFrQixFQUFHLFVBQVUsTUFBTTtBQUNoRixVQUFJLENBQUMsU0FBVTtBQUNmLFdBQUssR0FBRyxVQUFVO0FBQ2xCLFdBQUssS0FBSyxpQkFBaUI7QUFDM0IsV0FBSyxLQUFLLGVBQWU7QUFDekIsV0FBSyxLQUFLLFNBQVM7QUFDbkIsV0FBSyxLQUFLLFNBQVM7QUFDbkIsV0FBSyxHQUFHLGNBQWM7QUFDdEIsV0FBSyxZQUFZO0FBQUEsSUFDbkI7QUFBQSxFQUNGO0FBQUEsRUFFTyxlQUFxQjtBQUMxQixTQUFLLFFBQVEsY0FBYztBQUMzQixTQUFLLFNBQVMsVUFBVSxPQUFPLFFBQVE7QUFDdkMsVUFBTSxJQUFJLEtBQUssS0FBSztBQUVwQixTQUFLLE9BQU8sWUFBWTtBQUFBO0FBQUE7QUFBQTtBQUFBLFlBSWYsQ0FBQyxPQUFPLFVBQVUsUUFBUSxPQUFPLEVBQ2pDLElBQUksQ0FBQyxNQUFNLDBCQUEwQixFQUFFLGFBQWEsSUFBSSxXQUFXLEVBQUUsZUFBZSxDQUFDLEtBQUssRUFBRSxZQUFZLENBQUMsV0FBVyxFQUNwSCxLQUFLLEVBQUUsQ0FBQztBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQSxZQU1SLENBQUMsSUFBSSxJQUFJLEVBQUUsRUFDWCxJQUFJLENBQUMsTUFBTSwwQkFBMEIsRUFBRSxXQUFXLElBQUksV0FBVyxFQUFFLGVBQWUsQ0FBQyxLQUFLLENBQUMsZUFBZSxFQUN4RyxLQUFLLEVBQUUsQ0FBQztBQUFBO0FBQUE7QUFBQTtBQUFBLCtEQUkwQyxLQUFLLE1BQU0sRUFBRSxZQUFZLEdBQUcsQ0FBQztBQUFBLDhFQUNkLEVBQUUsU0FBUztBQUFBLDZEQUM1QixLQUFLLE1BQU0sRUFBRSxZQUFZLEdBQUcsQ0FBQztBQUFBLDhFQUNaLEVBQUUsU0FBUztBQUFBLGtFQUN2QixFQUFFLFlBQVksUUFBUSxDQUFDLENBQUM7QUFBQSxrRkFDUixFQUFFLFdBQVc7QUFBQSw4Q0FDakQsRUFBRSxZQUFZLFdBQVcsRUFBRSwrQ0FBK0MsRUFBRSxZQUFZLE9BQU8sS0FBSztBQUFBO0FBQUE7QUFJOUksU0FBSyxPQUFPLGlCQUFvQyxZQUFZLEVBQUUsUUFBUSxDQUFDLE1BQU07QUFDM0UsUUFBRSxVQUFVLE1BQU07QUFDaEIsYUFBSyxHQUFHLFVBQVU7QUFDbEIsVUFBRSxXQUFXLEVBQUUsUUFBUTtBQUN2QixhQUFLLEdBQUcsY0FBYztBQUN0QixhQUFLLEdBQUcsa0JBQWtCO0FBQzFCLGFBQUssYUFBYTtBQUFBLE1BQ3BCO0FBQUEsSUFDRixDQUFDO0FBQ0QsU0FBSyxPQUFPLGlCQUFvQyxZQUFZLEVBQUUsUUFBUSxDQUFDLE1BQU07QUFDM0UsUUFBRSxVQUFVLE1BQU07QUFDaEIsYUFBSyxHQUFHLFVBQVU7QUFDbEIsVUFBRSxTQUFTLE9BQU8sRUFBRSxRQUFRLEdBQUc7QUFDL0IsYUFBSyxHQUFHLGNBQWM7QUFDdEIsYUFBSyxHQUFHLGtCQUFrQjtBQUMxQixhQUFLLGFBQWE7QUFBQSxNQUNwQjtBQUFBLElBQ0YsQ0FBQztBQUNELFNBQUssT0FBTyxjQUFnQyxVQUFVLEVBQUcsVUFBVSxDQUFDLE1BQU07QUFDeEUsUUFBRSxZQUFZLE9BQVEsRUFBRSxPQUE0QixLQUFLO0FBQ3pELFdBQUssR0FBRyxrQkFBa0I7QUFDMUIsV0FBSyxHQUFHLGNBQWM7QUFBQSxJQUN4QjtBQUNBLFNBQUssT0FBTyxjQUFnQyxVQUFVLEVBQUcsVUFBVSxDQUFDLE1BQU07QUFDeEUsUUFBRSxZQUFZLE9BQVEsRUFBRSxPQUE0QixLQUFLO0FBQ3pELFdBQUssR0FBRyxrQkFBa0I7QUFDMUIsV0FBSyxHQUFHLGNBQWM7QUFBQSxJQUN4QjtBQUNBLFNBQUssT0FBTyxjQUFnQyxXQUFXLEVBQUcsVUFBVSxDQUFDLE1BQU07QUFDekUsUUFBRSxjQUFjLE9BQVEsRUFBRSxPQUE0QixLQUFLO0FBQzNELFdBQUssR0FBRyxrQkFBa0I7QUFDMUIsV0FBSyxHQUFHLGNBQWM7QUFBQSxJQUN4QjtBQUNBLFNBQUssT0FBTyxjQUFpQyxVQUFVLEVBQUcsVUFBVSxNQUFNO0FBQ3hFLFFBQUUsWUFBWSxDQUFDLEVBQUU7QUFDakIsV0FBSyxHQUFHLGNBQWM7QUFDdEIsV0FBSyxhQUFhO0FBQUEsSUFDcEI7QUFBQSxFQUNGO0FBQ0Y7OztBYnBXQSxJQUFNLGFBQWEsQ0FBQyxXQUFXLFdBQVcsV0FBVyxRQUFRO0FBQzdELElBQU0sWUFBWSxDQUFDLFNBQVMsUUFBUSxVQUFVLFFBQVEsU0FBUyxVQUFVLE1BQU07QUFFL0UsSUFBTSxxQkFBTixNQUF5QjtBQUFBLEVBQ2YsU0FBUyxTQUFTLGVBQWUsYUFBYTtBQUFBLEVBQzlDO0FBQUEsRUFDQTtBQUFBLEVBQ0E7QUFBQSxFQUNBLFFBQVEsSUFBVSxhQUFNO0FBQUEsRUFDeEIsU0FBUyxJQUFVLHlCQUFrQixJQUFJLE9BQU8sYUFBYSxPQUFPLGFBQWEsTUFBTSxHQUFHO0FBQUEsRUFDMUYsUUFBUSxJQUFVLGFBQU07QUFBQSxFQUN4QixZQUFZLElBQVUsaUJBQVU7QUFBQSxFQUVoQyxRQUFRLElBQUksWUFBWTtBQUFBLEVBQ3hCLFNBQVMsSUFBSSxhQUFhO0FBQUEsRUFDMUI7QUFBQSxFQUNBO0FBQUEsRUFDQTtBQUFBLEVBQ0E7QUFBQSxFQUNBO0FBQUE7QUFBQSxFQUdBLFNBQXFCO0FBQUEsRUFDckIsT0FBaUI7QUFBQSxFQUNqQixtQkFBbUI7QUFBQSxFQUNuQixTQUFTO0FBQUEsRUFDVCxVQUFVO0FBQUE7QUFBQSxFQUdWO0FBQUEsRUFDQSxZQUFZLElBQVUsZUFBUSxHQUFHLEdBQUcsRUFBRTtBQUFBLEVBQ3RDLFlBQVksSUFBVSxlQUFRO0FBQUEsRUFDOUIsWUFBWTtBQUFBLEVBQ1osY0FBYztBQUFBLEVBQ2QsaUJBQWlCO0FBQUEsRUFDakIsV0FBVztBQUFBLEVBQ1gsY0FBYztBQUFBLEVBQ2QsY0FBYztBQUFBLEVBQ2QsaUJBQWlCO0FBQUEsRUFDakIsa0JBQWtCO0FBQUEsRUFDbEIsY0FBYztBQUFBO0FBQUEsRUFHZCxnQkFBMEI7QUFBQSxFQUMxQixZQUFZO0FBQUEsRUFDWixjQUFjO0FBQUEsRUFDZCxlQUFlO0FBQUEsRUFDZixjQUFjO0FBQUEsRUFDZCxXQUFXO0FBQUEsRUFDWCxpQkFBaUI7QUFBQSxFQUNqQixjQUFjO0FBQUE7QUFBQSxFQUdkLFlBQVk7QUFBQSxFQUNaLGNBQWM7QUFBQSxFQUNkLGNBQWMsSUFBVSxlQUFRO0FBQUEsRUFDaEMsa0JBQWtCO0FBQUE7QUFBQSxFQUdsQixhQUEwQixDQUFDO0FBQUEsRUFDM0IsYUFBYTtBQUFBLEVBQ2IsaUJBQWlCO0FBQUEsRUFDakIsYUFBYTtBQUFBLEVBQ2IsVUFBVTtBQUFBLEVBQ1YsYUFBYTtBQUFBLEVBQ2IsZUFBZTtBQUFBLEVBQ2YsaUJBQWlCO0FBQUEsRUFDakIsYUFBK0I7QUFBQSxFQUMvQixjQUFjO0FBQUEsRUFFdEIsTUFBYSxPQUFzQjtBQUNqQyxTQUFLLGdCQUFnQixJQUFJLDhCQUE4QjtBQUN2RCxTQUFLLE9BQU8sTUFBTSxlQUFlO0FBQ2pDLFNBQUssZ0JBQWdCLEtBQUssS0FBSztBQUcvQixTQUFLLFdBQVcsSUFBVSxxQkFBYyxFQUFFLFFBQVEsS0FBSyxRQUFRLFdBQVcsTUFBTSxpQkFBaUIsbUJBQW1CLENBQUM7QUFDckgsU0FBSyxTQUFTLG1CQUF5QjtBQUN2QyxTQUFLLFNBQVMsY0FBb0I7QUFDbEMsU0FBSyxTQUFTLHNCQUFzQjtBQUNwQyxTQUFLLFNBQVMsVUFBVSxVQUFVO0FBQ2xDLFNBQUssU0FBUyxVQUFVLE9BQWE7QUFFckMsVUFBTSxJQUFJLE9BQU8sY0FBYztBQUMvQixVQUFNLElBQUksT0FBTyxlQUFlO0FBQ2hDLFNBQUssU0FBUyxRQUFRLEdBQUcsQ0FBQztBQUMxQixTQUFLLHNCQUFzQjtBQUczQixTQUFLLFdBQVcsSUFBSSxlQUFlLEtBQUssUUFBUTtBQUNoRCxTQUFLLFNBQVMsUUFBUSxJQUFJLFdBQVcsS0FBSyxPQUFPLEtBQUssTUFBTSxDQUFDO0FBQzdELFNBQUssWUFBWSxJQUFJLGdCQUFnQixJQUFVLGVBQVEsSUFBSSxLQUFLLElBQUksR0FBRyxHQUFHLE1BQU0sS0FBSyxJQUFJO0FBQ3pGLFNBQUssU0FBUyxRQUFRLEtBQUssU0FBUztBQUNwQyxTQUFLLFNBQVMsUUFBUSxJQUFJLFdBQVcsQ0FBQztBQUd0QyxVQUFNLFFBQVEsSUFBSTtBQUFBLE1BQ2hCLEtBQUssT0FBTyxRQUFRLENBQUMsR0FBRyxNQUFNLEtBQUssZ0JBQWdCLEdBQUcsQ0FBQyxDQUFDO0FBQUEsTUFDeEQsS0FBSyxNQUFNLFFBQVE7QUFBQSxJQUNyQixDQUFDO0FBQ0QsU0FBSyxNQUFNLFdBQVcsS0FBSyxLQUFLLFNBQVMsV0FBVyxLQUFLLEtBQUssU0FBUyxTQUFTO0FBR2hGLFNBQUssUUFBUSxJQUFJLGFBQWEsS0FBSyxPQUFPLEtBQUssTUFBTTtBQUNyRCxTQUFLLE1BQU0sSUFBSSxVQUFVLEtBQUssS0FBSztBQUNuQyxTQUFLLFFBQVEsSUFBSSxnQkFBZ0IsS0FBSyxNQUFNO0FBQzVDLFNBQUssTUFBTSxlQUFlLEtBQUssS0FBSyxTQUFTLFdBQVc7QUFFeEQsU0FBSyxTQUFTLElBQUksYUFBYSxLQUFLLE1BQU07QUFBQSxNQUN4QyxlQUFlLE1BQU07QUFDbkIsYUFBSyxpQkFBaUI7QUFDdEIsYUFBSyxrQkFBa0IsS0FBSyxJQUFJO0FBQUEsTUFDbEM7QUFBQSxNQUNBLGtCQUFrQixNQUFNLEtBQUssaUJBQWlCO0FBQUEsTUFDOUMsbUJBQW1CLE1BQU07QUFDdkIsYUFBSyxzQkFBc0I7QUFDM0IsYUFBSyxNQUFNLFdBQVcsS0FBSyxLQUFLLFNBQVMsV0FBVyxLQUFLLEtBQUssU0FBUyxTQUFTO0FBQ2hGLGFBQUssTUFBTSxlQUFlLEtBQUssS0FBSyxTQUFTLFdBQVc7QUFBQSxNQUMxRDtBQUFBLE1BQ0EsV0FBVyxNQUFNO0FBQ2YsYUFBSyxNQUFNLE9BQU87QUFDbEIsYUFBSyxNQUFNLFlBQVk7QUFBQSxNQUN6QjtBQUFBLElBQ0YsQ0FBQztBQUdELFNBQUssTUFBTSxTQUFTLEtBQUssS0FBSyxnQkFBZ0IsQ0FBQztBQUMvQyxTQUFLLGlCQUFpQjtBQUd0QixTQUFLLGdCQUFnQixJQUFJLHNCQUFzQjtBQUMvQyxVQUFNLEtBQUssY0FBYztBQUN6QixTQUFLLGdCQUFnQixLQUFLLHNCQUFzQjtBQUVoRCxTQUFLLGFBQWE7QUFDbEIsU0FBSyw2QkFBNkI7QUFDbEMsU0FBSyxpQkFBaUI7QUFHdEIsVUFBTSxPQUFPLFNBQVMsZUFBZSxjQUFjO0FBQ25ELFFBQUksTUFBTTtBQUNSLFdBQUssYUFBYSxhQUFhLE9BQU87QUFDdEMsV0FBSyxVQUFVLElBQUksUUFBUTtBQUFBLElBQzdCO0FBRUEsMEJBQXNCLENBQUMsTUFBTSxLQUFLLEtBQUssQ0FBQyxDQUFDO0FBQUEsRUFDM0M7QUFBQSxFQUVRLGdCQUFnQixLQUFhLE1BQW9CO0FBQ3ZELFVBQU0sTUFBTSxTQUFTLGVBQWUsZUFBZTtBQUNuRCxVQUFNLEtBQUssU0FBUyxlQUFlLGFBQWE7QUFDaEQsUUFBSSxJQUFLLEtBQUksTUFBTSxRQUFRLEdBQUcsR0FBRztBQUNqQyxRQUFJLEdBQUksSUFBRyxjQUFjO0FBQUEsRUFDM0I7QUFBQSxFQUVBLE1BQWMsZ0JBQStCO0FBQzNDLFVBQU0sVUFBVSxJQUFVLGFBQU07QUFDaEMsZUFBVyxLQUFLLEtBQUssSUFBSSxjQUFlLFNBQVEsSUFBSSxDQUFDO0FBQ3JELFNBQUssTUFBTSxJQUFJLE9BQU87QUFDdEIsUUFBSTtBQUNGLFlBQU0sS0FBSyxTQUFTLGFBQWEsS0FBSyxPQUFPLEtBQUssTUFBTTtBQUN4RCxXQUFLLFNBQVMsT0FBTztBQUNyQixZQUFNLElBQUksUUFBYyxDQUFDLE1BQU0sc0JBQXNCLE1BQU0sRUFBRSxDQUFDLENBQUM7QUFBQSxJQUNqRSxVQUFFO0FBQ0EsaUJBQVcsS0FBSyxDQUFDLEdBQUcsUUFBUSxRQUFRLEVBQUcsU0FBUSxPQUFPLENBQUM7QUFDdkQsV0FBSyxNQUFNLE9BQU8sT0FBTztBQUFBLElBQzNCO0FBQUEsRUFDRjtBQUFBLEVBRVEsd0JBQThCO0FBQ3BDLFVBQU0sSUFBSSxLQUFLLEtBQUssU0FBUztBQUM3QixVQUFNLFNBQVMsTUFBTSxRQUFRLElBQU0sTUFBTSxXQUFXLE9BQU8sTUFBTSxTQUFTLE1BQU07QUFDaEYsU0FBSyxTQUFTLGNBQWMsS0FBSyxJQUFJLE9BQU8sb0JBQW9CLEdBQUcsTUFBTSxDQUFDO0FBQzFFLFNBQUssU0FBUyxVQUFVLFVBQVUsTUFBTTtBQUN4QyxRQUFJLEtBQUssV0FBVztBQUNsQixXQUFLLFVBQVUsVUFBVSxNQUFNO0FBQy9CLFdBQUssVUFBVSxXQUFXLE1BQU0sVUFBVSxPQUFPO0FBQUEsSUFDbkQ7QUFBQSxFQUNGO0FBQUEsRUFFUSxtQkFBeUI7QUFDL0IsUUFBSSxLQUFLLFdBQVc7QUFDbEIsV0FBSyxNQUFNLE9BQU8sS0FBSyxVQUFVLElBQUk7QUFBQSxJQUN2QztBQUNBLFNBQUssWUFBWSxJQUFJLFlBQVk7QUFBQSxNQUMvQixVQUFVO0FBQUEsTUFDVixVQUFVLEtBQUssS0FBSztBQUFBLE1BQ3BCLFFBQVEsS0FBSztBQUFBLElBQ2YsQ0FBQztBQUNELFNBQUssZ0JBQWdCLEtBQUssS0FBSztBQUMvQixTQUFLLFVBQVUsWUFBWSxLQUFLLGVBQWUsS0FBSyxLQUFLLFlBQVksS0FBSyxhQUFhLENBQUM7QUFDeEYsU0FBSyxVQUFVLEtBQUssU0FBUyxLQUFLLEtBQUssU0FBUztBQUNoRCxTQUFLLE1BQU0sSUFBSSxLQUFLLFVBQVUsSUFBSTtBQUFBLEVBQ3BDO0FBQUEsRUFFUSxlQUFxQjtBQUMzQixVQUFNLGNBQWMsTUFBTTtBQUN4QixXQUFLLE1BQU0sT0FBTztBQUNsQixXQUFLLE1BQU0sUUFBUSxLQUFLLFdBQVcsWUFBWSxXQUFXLE1BQU07QUFBQSxJQUNsRTtBQUNBLFdBQU8saUJBQWlCLGVBQWUsYUFBYSxFQUFFLE1BQU0sS0FBSyxDQUFDO0FBRWxFLGFBQVMsZUFBZSxVQUFVLEdBQUcsaUJBQWlCLFNBQVMsTUFBTTtBQUNuRSxrQkFBWTtBQUNaLFdBQUssTUFBTSxZQUFZO0FBQ3ZCLFdBQUssV0FBVyxLQUFLLElBQUk7QUFBQSxJQUMzQixDQUFDO0FBRUQsYUFBUyxpQkFBb0MscUJBQXFCLEVBQUUsUUFBUSxDQUFDLFFBQVE7QUFDbkYsVUFBSSxpQkFBaUIsU0FBUyxNQUFNO0FBQ2xDLG9CQUFZO0FBQ1osYUFBSyxNQUFNLFlBQVk7QUFDdkIsYUFBSyxPQUFPLElBQUksUUFBUTtBQUN4QixpQkFBUyxpQkFBaUIscUJBQXFCLEVBQUUsUUFBUSxDQUFDLE1BQU0sRUFBRSxVQUFVLE9BQU8sUUFBUSxDQUFDO0FBQzVGLFlBQUksVUFBVSxJQUFJLFFBQVE7QUFDMUIsWUFBSSxLQUFLLFNBQVMsVUFBVSxLQUFLLFNBQVMsYUFBYTtBQUNyRCxlQUFLLG1CQUFtQixLQUFLLFNBQVM7QUFBQSxRQUN4QztBQUNBLGFBQUssbUJBQW1CO0FBQUEsTUFDMUIsQ0FBQztBQUFBLElBQ0gsQ0FBQztBQUVELGFBQVMsZUFBZSxjQUFjLEdBQUcsaUJBQWlCLFNBQVMsTUFBTTtBQUN2RSxXQUFLLE1BQU0sT0FBTztBQUNsQixXQUFLLE1BQU0sWUFBWTtBQUN2QixXQUFLLG9CQUFvQixLQUFLLG1CQUFtQixJQUFJLEtBQUssVUFBVSxLQUFLO0FBQ3pFLFdBQUssTUFBTSxTQUFTLEtBQUssS0FBSyxnQkFBZ0IsQ0FBQztBQUMvQyxXQUFLLG1CQUFtQjtBQUFBLElBQzFCLENBQUM7QUFDRCxhQUFTLGVBQWUsY0FBYyxHQUFHLGlCQUFpQixTQUFTLE1BQU07QUFDdkUsV0FBSyxNQUFNLE9BQU87QUFDbEIsV0FBSyxNQUFNLFlBQVk7QUFDdkIsV0FBSyxvQkFBb0IsS0FBSyxtQkFBbUIsS0FBSyxLQUFLO0FBQzNELFdBQUssTUFBTSxTQUFTLEtBQUssS0FBSyxnQkFBZ0IsQ0FBQztBQUMvQyxXQUFLLG1CQUFtQjtBQUFBLElBQzFCLENBQUM7QUFFRCxhQUFTLGVBQWUsWUFBWSxHQUFHLGlCQUFpQixTQUFTLE1BQU07QUFDckUsa0JBQVk7QUFDWixXQUFLLE1BQU0sWUFBWTtBQUN2QixXQUFLLE9BQU8sV0FBVztBQUFBLElBQ3pCLENBQUM7QUFDRCxhQUFTLGVBQWUsYUFBYSxHQUFHLGlCQUFpQixTQUFTLE1BQU07QUFDdEUsa0JBQVk7QUFDWixXQUFLLE1BQU0sWUFBWTtBQUN2QixXQUFLLE9BQU8sWUFBWTtBQUFBLElBQzFCLENBQUM7QUFDRCxhQUFTLGVBQWUsYUFBYSxHQUFHLGlCQUFpQixTQUFTLE1BQU07QUFDdEUsa0JBQVk7QUFDWixXQUFLLE1BQU0sWUFBWTtBQUN2QixXQUFLLE9BQU8sWUFBWTtBQUFBLElBQzFCLENBQUM7QUFDRCxhQUFTLGVBQWUsY0FBYyxHQUFHLGlCQUFpQixTQUFTLE1BQU07QUFDdkUsa0JBQVk7QUFDWixXQUFLLE1BQU0sWUFBWTtBQUN2QixXQUFLLE9BQU8sYUFBYTtBQUFBLElBQzNCLENBQUM7QUFFRCxhQUFTLGVBQWUsZ0JBQWdCLEdBQUcsaUJBQWlCLFNBQVMsTUFBTTtBQUN6RSxXQUFLLE1BQU0sWUFBWTtBQUN2QixXQUFLLGlCQUFpQjtBQUFBLElBQ3hCLENBQUM7QUFDRCxhQUFTLGVBQWUsVUFBVSxHQUFHLGlCQUFpQixTQUFTLE1BQU07QUFDbkUsWUFBTSxRQUFRLEtBQUssTUFBTSxXQUFXO0FBQ3BDLFlBQU0sSUFBSSxTQUFTLGVBQWUsVUFBVTtBQUM1QyxVQUFJLEVBQUcsR0FBRSxjQUFjLFFBQVEsU0FBUztBQUFBLElBQzFDLENBQUM7QUFDRCxhQUFTLGVBQWUsV0FBVyxHQUFHLGlCQUFpQixTQUFTLE1BQU07QUFDcEUsV0FBSyxNQUFNLFlBQVk7QUFDdkIsV0FBSyxpQkFBaUI7QUFBQSxJQUN4QixDQUFDO0FBRUQsYUFBUyxlQUFlLGNBQWMsR0FBRyxpQkFBaUIsU0FBUyxNQUFNO0FBQ3ZFLFdBQUssTUFBTSxZQUFZO0FBQ3ZCLFdBQUssV0FBVyxLQUFLLElBQUk7QUFBQSxJQUMzQixDQUFDO0FBQ0QsYUFBUyxlQUFlLGNBQWMsR0FBRyxpQkFBaUIsU0FBUyxNQUFNO0FBQ3ZFLFdBQUssTUFBTSxZQUFZO0FBQ3ZCLFdBQUssaUJBQWlCO0FBQUEsSUFDeEIsQ0FBQztBQUFBLEVBQ0g7QUFBQSxFQUVRLG1CQUF5QjtBQUMvQixTQUFLLGNBQWMsQ0FBQyxLQUFLO0FBQ3pCLFNBQUssVUFBVSxLQUFLLFVBQVUsQ0FBQyxLQUFLO0FBQ3BDLFVBQU0sSUFBSSxTQUFTLGVBQWUsZ0JBQWdCO0FBQ2xELFFBQUksRUFBRyxHQUFFLGNBQWMsS0FBSyxjQUFjLE9BQU87QUFBQSxFQUNuRDtBQUFBLEVBRVEsK0JBQXFDO0FBQzNDLFVBQU0sV0FBVyxNQUFNO0FBQ3JCLFlBQU0sSUFBSSxPQUFPLGNBQWM7QUFDL0IsWUFBTSxJQUFJLE9BQU8sZUFBZTtBQUNoQyxXQUFLLE9BQU8sU0FBUyxJQUFJO0FBQ3pCLFdBQUssT0FBTyx1QkFBdUI7QUFDbkMsV0FBSyxTQUFTLFFBQVEsR0FBRyxDQUFDO0FBQzFCLFdBQUssU0FBUyxRQUFRLEdBQUcsQ0FBQztBQUFBLElBQzVCO0FBQ0EsV0FBTyxpQkFBaUIsVUFBVSxRQUFRO0FBRTFDLFNBQUssT0FBTyxpQkFBaUIsb0JBQW9CLENBQUMsTUFBTTtBQUN0RCxRQUFFLGVBQWU7QUFDakIsV0FBSyxTQUFTO0FBQUEsSUFDaEIsQ0FBQztBQUNELFNBQUssT0FBTyxpQkFBaUIsd0JBQXdCLE1BQU07QUFDekQsV0FBSyxTQUFTO0FBQUEsSUFDaEIsQ0FBQztBQUVELGFBQVMsaUJBQWlCLG9CQUFvQixNQUFNO0FBQ2xELFVBQUksU0FBUyxRQUFRO0FBQ25CLGFBQUssU0FBUztBQUFBLE1BQ2hCLE9BQU87QUFDTCxhQUFLLFNBQVM7QUFDZCxhQUFLLE1BQU0sTUFBTTtBQUFBLE1BQ25CO0FBQUEsSUFDRixDQUFDO0FBRUQscUJBQWlCLE9BQU8sRUFBRSx5QkFBeUIsS0FBSyxLQUFLLElBQUksRUFBRSxZQUFZLEtBQU0sQ0FBQztBQUV0RixXQUFPLE9BQU87QUFBQSxNQUNaLE9BQU87QUFBQSxRQUNMLFFBQVEsS0FBSztBQUFBLFFBQ2IsTUFBTSxLQUFLO0FBQUEsUUFDWCxPQUFPO0FBQUEsUUFDUCxPQUFPO0FBQUEsUUFDUCxJQUFJO0FBQUEsUUFDSixPQUFPO0FBQUEsUUFDUCxPQUFPO0FBQUEsUUFDUCxXQUFXO0FBQUEsUUFDWCxrQkFBa0I7QUFBQSxRQUNsQixZQUFZO0FBQUEsUUFDWixRQUFRO0FBQUEsUUFDUixlQUFlLEtBQUssS0FBSztBQUFBLFFBQ3pCLFFBQVEsS0FBSztBQUFBLFFBQ2IsTUFBTSxLQUFLO0FBQUEsUUFDWCxRQUFRLEVBQUUsR0FBRyxHQUFHLEdBQUcsR0FBRyxHQUFHLEdBQUc7QUFBQSxNQUM5QjtBQUFBLE1BQ0EsS0FBSyxDQUFDLFlBQW9CO0FBQ3hCLGNBQU0sT0FBTyxJQUFJO0FBQ2pCLGNBQU0sUUFBUSxLQUFLLElBQUksR0FBRyxLQUFLLE1BQU0sVUFBVSxJQUFJLENBQUM7QUFDcEQsaUJBQVMsSUFBSSxHQUFHLElBQUksT0FBTyxLQUFLO0FBQzlCLGVBQUssZUFBZSxJQUFJO0FBQUEsUUFDMUI7QUFDQSxhQUFLLGVBQWU7QUFBQSxNQUN0QjtBQUFBLE1BQ0EsT0FBTyxNQUFPLEtBQUssU0FBUztBQUFBLE1BQzVCLFFBQVEsTUFBTyxLQUFLLFNBQVM7QUFBQSxNQUM3QixXQUFXLENBQUMsTUFBZ0IsS0FBSyxXQUFXLENBQUM7QUFBQSxJQUMvQztBQUFBLEVBQ0Y7QUFBQSxFQUVRLG1CQUF5QjtBQUMvQixTQUFLLFNBQVM7QUFDZCxTQUFLLE1BQU0sVUFBVSxLQUFLO0FBQzFCLFNBQUssZ0JBQWdCO0FBQ3JCLFNBQUssY0FBYztBQUNuQixTQUFLLFVBQVUsS0FBSyxVQUFVO0FBQzlCLFNBQUssVUFBVSxJQUFJLE1BQU0sR0FBRyxJQUFJO0FBQ2hDLFNBQUssVUFBVSxLQUFLLFNBQVMsS0FBSyxLQUFLLFNBQVM7QUFDaEQsU0FBSyxVQUFVLEtBQUssU0FBUyxJQUFJLEdBQUcsS0FBSyxLQUFLLE1BQU0sQ0FBQztBQUVyRCxhQUFTLGVBQWUsYUFBYSxHQUFHLFVBQVUsT0FBTyxRQUFRO0FBQ2pFLGFBQVMsZUFBZSxZQUFZLEdBQUcsVUFBVSxJQUFJLFFBQVE7QUFDN0QsYUFBUyxlQUFlLGdCQUFnQixHQUFHLFVBQVUsSUFBSSxRQUFRO0FBQ2pFLFNBQUssTUFBTSxRQUFRLE1BQU07QUFDekIsU0FBSyxpQkFBaUI7QUFDdEIsU0FBSyxtQkFBbUI7QUFDeEIsU0FBSyxlQUFlO0FBQUEsRUFDdEI7QUFBQSxFQUVRLG1CQUF5QjtBQUMvQixVQUFNLEtBQUssQ0FBQyxJQUFZLE1BQXVCO0FBQzdDLFlBQU0sSUFBSSxTQUFTLGVBQWUsRUFBRTtBQUNwQyxVQUFJLEVBQUcsR0FBRSxjQUFjLE9BQU8sQ0FBQztBQUFBLElBQ2pDO0FBQ0EsT0FBRyxTQUFTLEtBQUssS0FBSyxLQUFLO0FBQzNCLE9BQUcsV0FBVyxLQUFLLEtBQUssS0FBSztBQUM3QixPQUFHLFdBQVcsS0FBSyxLQUFLLEtBQUs7QUFDN0IsT0FBRyxjQUFjLFNBQVMsS0FBSyxLQUFLLGFBQWEsUUFBUTtBQUFBLEVBQzNEO0FBQUEsRUFFUSxxQkFBMkI7QUFDakMsVUFBTSxNQUFNLEtBQUssS0FBSyxnQkFBZ0I7QUFDdEMsVUFBTSxZQUFnRDtBQUFBLE1BQ3BELFVBQVU7QUFBQSxRQUNSLGtCQUFrQixLQUFLLEtBQUssYUFBYTtBQUFBLFFBQ3pDLEtBQUssS0FBSyxnQkFBZ0IsTUFBTSxJQUM1Qiw2REFDQTtBQUFBLE1BQ047QUFBQSxNQUNBLE1BQU0sQ0FBQyx1QkFBdUIsc0RBQXNEO0FBQUEsTUFDcEYsS0FBSyxDQUFDLHlCQUF5QiwrREFBK0Q7QUFBQSxNQUM5RixLQUFLLENBQUMseUJBQXlCLHVEQUF1RDtBQUFBLE1BQ3RGLFdBQVcsQ0FBQyxvQkFBb0IsNERBQTREO0FBQUEsTUFDNUYsVUFBVSxDQUFDLG9CQUFvQixvREFBb0Q7QUFBQSxJQUNyRjtBQUNBLFVBQU0sQ0FBQyxHQUFHLENBQUMsSUFBSSxVQUFVLEtBQUssSUFBSTtBQUNsQyxVQUFNLE1BQU0sU0FBUyxlQUFlLFlBQVk7QUFDaEQsVUFBTSxNQUFNLFNBQVMsZUFBZSxZQUFZO0FBQ2hELFVBQU0sT0FBTyxTQUFTLGVBQWUsV0FBVztBQUNoRCxRQUFJLElBQUssS0FBSSxjQUFjO0FBQzNCLFFBQUksSUFBSyxLQUFJLGNBQWM7QUFDM0IsUUFBSSxLQUFNLE1BQUssY0FBYyxJQUFJO0FBQUEsRUFDbkM7QUFBQSxFQUVPLFdBQVcsTUFBc0I7QUFDdEMsU0FBSyxPQUFPO0FBQ1osU0FBSyxTQUFTO0FBQ2QsU0FBSyxPQUFPLE1BQU07QUFDbEIsU0FBSyxnQkFBZ0I7QUFFckIsVUFBTSxNQUFNLEtBQUssS0FBSyxnQkFBZ0I7QUFDdEMsU0FBSyxNQUFNLFNBQVMsR0FBRztBQUd2QixTQUFLLFVBQVUsSUFBSSxHQUFHLEdBQUcsS0FBSyxNQUFNLGdCQUFnQixFQUFFO0FBQ3RELFNBQUssVUFBVSxJQUFJLEdBQUcsR0FBRyxDQUFDO0FBQzFCLFNBQUssWUFBWTtBQUNqQixTQUFLLGNBQWM7QUFDbkIsU0FBSyxXQUFXLEtBQUs7QUFDckIsU0FBSyxjQUFjLEtBQUs7QUFDeEIsU0FBSyxrQkFBa0I7QUFDdkIsU0FBSyxhQUFhO0FBQ2xCLFNBQUssaUJBQWlCO0FBQ3RCLFNBQUssYUFBYTtBQUNsQixTQUFLLFVBQVU7QUFDZixTQUFLLGFBQWE7QUFDbEIsU0FBSyxlQUFlO0FBQ3BCLFNBQUssaUJBQWlCO0FBQ3RCLFNBQUssWUFBWTtBQUNqQixTQUFLLGNBQWM7QUFDbkIsU0FBSyxhQUFhO0FBRWxCLFNBQUssa0JBQWtCLEtBQUssS0FBSyxjQUFjO0FBRS9DLGFBQVMsZUFBZSxhQUFhLEdBQUcsVUFBVSxJQUFJLFFBQVE7QUFDOUQsYUFBUyxlQUFlLGdCQUFnQixHQUFHLFVBQVUsSUFBSSxRQUFRO0FBQ2pFLGFBQVMsZUFBZSxZQUFZLEdBQUcsVUFBVSxPQUFPLFFBQVE7QUFDaEUsYUFBUyxlQUFlLGVBQWUsR0FBRyxVQUFVLElBQUksUUFBUTtBQUNoRSxhQUFTLGVBQWUsaUJBQWlCLEdBQUcsVUFBVSxPQUFPLFVBQVUsU0FBUyxTQUFTLFNBQVMsS0FBSztBQUN2RyxVQUFNLEtBQUssU0FBUyxlQUFlLFdBQVc7QUFDOUMsUUFBSSxHQUFJLElBQUcsWUFBWTtBQUV2QixTQUFLLHVCQUF1QjtBQUM1QixTQUFLLE1BQU0sVUFBVSxJQUFJO0FBQ3pCLFNBQUssTUFBTSxRQUFRLFFBQVE7QUFDM0IsU0FBSyxRQUFRO0FBQ2IsU0FBSyxlQUFlO0FBQUEsRUFDdEI7QUFBQSxFQUVRLGtCQUFrQixJQUFvQjtBQUM1QyxRQUFJLENBQUMsS0FBSyxLQUFLLGdCQUFnQixTQUFTLEVBQUUsRUFBRztBQUM3QyxTQUFLLGdCQUFnQjtBQUNyQixTQUFLLEtBQUssaUJBQWlCO0FBQzNCLFVBQU0sTUFBTSx3QkFBd0IsSUFBSSxLQUFLLEtBQUssZUFBZSxFQUFFLENBQUM7QUFDcEUsU0FBSyxZQUFZLElBQUk7QUFDckIsU0FBSyxjQUFjLElBQUk7QUFDdkIsU0FBSyxjQUFjO0FBQ25CLFNBQUssZUFBZTtBQUNwQixTQUFLLFVBQVUsWUFBWSxJQUFJLEtBQUssS0FBSyxZQUFZLEVBQUUsQ0FBQztBQUFBLEVBQzFEO0FBQUEsRUFFUSx5QkFBK0I7QUFDckMsVUFBTSxNQUFNLEtBQUssS0FBSztBQUN0QixVQUFNLFNBQVMsS0FBSyxNQUFNO0FBRTFCLFVBQU0sZ0JBQWdCLENBQUMsUUFBZ0M7QUFDckQsVUFBSSxPQUFPLEVBQUcsUUFBTyxNQUFNLE1BQU0sSUFBSSxTQUFTO0FBQzlDLFVBQUksT0FBTyxHQUFJLFFBQVEsQ0FBQyxVQUFVLFFBQVEsV0FBVyxRQUFRLEVBQXVCLE1BQU0sQ0FBQztBQUMzRixhQUFRLENBQUMsUUFBUSxXQUFXLFVBQVUsU0FBUyxTQUFTLFdBQVcsRUFBdUIsTUFBTSxDQUFDO0FBQUEsSUFDbkc7QUFFQSxRQUFJLEtBQUssU0FBUyxZQUFZO0FBQzVCLFlBQU0sY0FBYyxNQUFNLE1BQU07QUFDaEMsWUFBTSxRQUFRLGNBQWMsSUFBSSxLQUFLLElBQUksSUFBSSxJQUFJLEtBQUssTUFBTSxNQUFNLEdBQUcsQ0FBQztBQUN0RSxlQUFTLElBQUksR0FBRyxJQUFJLE9BQU8sS0FBSztBQUM5QixjQUFNLEtBQUssT0FBTyxJQUFJLE9BQU8sTUFBTSxFQUFFLE1BQU07QUFDM0MsV0FBRyxNQUFNLEtBQUssT0FBTyxJQUFJLE9BQU87QUFDaEMsYUFBSyxhQUFhLHFCQUFxQixTQUFTLENBQUMsSUFBSSxjQUFjLENBQUMsR0FBRyxJQUFJLEtBQUssU0FBUyxLQUFLLE1BQU0sQ0FBQztBQUFBLE1BQ3ZHO0FBQ0EsVUFBSSxhQUFhO0FBQ2YsYUFBSyxVQUFVLEdBQUc7QUFBQSxNQUNwQjtBQUFBLElBQ0YsV0FBVyxLQUFLLFNBQVMsUUFBUTtBQUMvQixXQUFLLFVBQVUsS0FBSyxJQUFJLEdBQUcsS0FBSyxLQUFLLE1BQU0sQ0FBQyxJQUFJLENBQUMsQ0FBQztBQUNsRCxlQUFTLElBQUksR0FBRyxJQUFJLEdBQUcsS0FBSztBQUMxQixhQUFLLGFBQWEscUJBQXFCLFNBQVMsQ0FBQyxJQUFJLFdBQVcsT0FBTyxJQUFJLE9BQU8sTUFBTSxFQUFFLE1BQU0sR0FBRyxLQUFLLFNBQVMsS0FBSyxNQUFNLENBQUM7QUFBQSxNQUMvSDtBQUFBLElBQ0YsV0FBVyxLQUFLLFNBQVMsYUFBYTtBQUNwQyxZQUFNLFVBQVUsS0FBSyxJQUFJLElBQUksS0FBSyxLQUFLLE1BQU0sQ0FBQyxJQUFJLENBQUM7QUFDbkQsV0FBSyxVQUFVLE9BQU87QUFDdEIsZUFBUyxJQUFJLEdBQUcsSUFBSSxHQUFHLEtBQUs7QUFDMUIsY0FBTSxVQUFVLElBQVUsZUFBUSxLQUFLLElBQUksR0FBRyxHQUFHLEtBQUssTUFBTSxnQkFBZ0IsRUFBRTtBQUM5RSxhQUFLLGFBQWEscUJBQXFCLFFBQVEsQ0FBQyxJQUFJLFNBQVMsU0FBUyxLQUFLLFFBQVEsS0FBSyxRQUFRLFdBQVcsQ0FBQyxDQUFDLENBQUM7QUFBQSxNQUNoSDtBQUFBLElBQ0YsV0FBVyxLQUFLLFNBQVMsT0FBTztBQUM5QixlQUFTLElBQUksR0FBRyxJQUFJLEdBQUcsS0FBSztBQUMxQixjQUFNLFVBQVUsSUFBVSxlQUFRLEtBQUssSUFBSSxHQUFHLEdBQUcsS0FBSyxNQUFNLGdCQUFnQixFQUFFO0FBQzlFLGFBQUssYUFBYSxxQkFBcUIsUUFBUSxDQUFDLElBQUksVUFBVSxTQUFTLEtBQUssUUFBUSxLQUFLLFFBQVEsV0FBVyxDQUFDLENBQUMsQ0FBQztBQUFBLE1BQ2pIO0FBQ0EsZUFBUyxJQUFJLEdBQUcsSUFBSSxHQUFHLEtBQUs7QUFDMUIsYUFBSyxhQUFhLHFCQUFxQixPQUFPLENBQUMsSUFBSSxjQUFjLENBQUMsR0FBRyxPQUFPLElBQUksT0FBTyxNQUFNLEVBQUUsTUFBTSxHQUFHLEtBQUssU0FBUyxLQUFLLFFBQVEsVUFBVSxDQUFDLENBQUMsQ0FBQztBQUFBLE1BQ2xKO0FBQUEsSUFDRixXQUFXLEtBQUssU0FBUyxPQUFPO0FBQzlCLGVBQVMsSUFBSSxHQUFHLElBQUksR0FBRyxLQUFLO0FBQzFCLGFBQUssYUFBYSxxQkFBcUIsT0FBTyxDQUFDLElBQUksY0FBYyxDQUFDLEdBQUcsT0FBTyxJQUFJLE9BQU8sTUFBTSxFQUFFLE1BQU0sR0FBRyxLQUFLLE9BQU8sS0FBSyxRQUFRLFVBQVUsSUFBSSxVQUFVLE1BQU0sQ0FBQyxDQUFDO0FBQUEsTUFDbks7QUFBQSxJQUNGLFdBQVcsS0FBSyxTQUFTLFlBQVk7QUFDbkMsV0FBSyxrQkFBa0I7QUFBQSxJQUN6QjtBQUFBLEVBQ0Y7QUFBQSxFQUVRLG9CQUEwQjtBQUNoQyxVQUFNLFFBQVEsSUFBSSxLQUFLLGVBQWU7QUFDdEMsVUFBTSxTQUFTLEtBQUssTUFBTTtBQUMxQixVQUFNLE9BQXlCLENBQUMsVUFBVSxRQUFRLFdBQVcsVUFBVSxTQUFTLE9BQU87QUFDdkYsYUFBUyxJQUFJLEdBQUcsSUFBSSxLQUFLLElBQUksT0FBTyxFQUFFLEdBQUcsS0FBSztBQUM1QyxZQUFNLE9BQU8sS0FBSyxLQUFLLElBQUksS0FBSyxTQUFTLEdBQUcsS0FBSyxNQUFNLEtBQUssT0FBTyxLQUFLLElBQUksS0FBSyxhQUFhLENBQUMsQ0FBQztBQUNoRyxZQUFNLEtBQUssT0FBTyxJQUFJLE9BQU8sTUFBTSxFQUFFLE1BQU07QUFDM0MsU0FBRyxNQUFNLEtBQUssT0FBTyxJQUFJLE9BQU87QUFDaEMsV0FBSyxhQUFhLHFCQUFxQixJQUFJLEtBQUssWUFBWSxJQUFJLENBQUMsSUFBSSxNQUFNLElBQUksS0FBSyxjQUFjLFNBQVMsS0FBSyxNQUFNLENBQUM7QUFBQSxJQUN6SDtBQUNBLFFBQUksS0FBSyxlQUFlLE1BQU0sR0FBRztBQUMvQixXQUFLLFVBQVUsS0FBSyxlQUFlLENBQUM7QUFBQSxJQUN0QztBQUNBLFNBQUssV0FBVyxRQUFRLEtBQUssWUFBWSxJQUFJLHVCQUF1QixXQUFXLEdBQUc7QUFBQSxFQUNwRjtBQUFBLEVBRVEsVUFBVSxPQUFxQjtBQUNyQyxVQUFNLE9BQU8sZ0JBQWdCLEtBQUs7QUFDbEMsVUFBTSxPQUFPLG9CQUFvQixhQUFhLE1BQU0sSUFBVSxlQUFRLEdBQUcsR0FBRyxHQUFHLEdBQUcsS0FBSyxNQUFNO0FBQzdGLFNBQUssYUFBYSxJQUFJO0FBQ3RCLFNBQUssYUFBYTtBQUNsQixTQUFLLE1BQU0sYUFBYTtBQUN4QixVQUFNLE9BQU8sU0FBUyxlQUFlLGVBQWU7QUFDcEQsVUFBTSxTQUFTLFNBQVMsZUFBZSxXQUFXO0FBQ2xELFFBQUksS0FBTSxNQUFLLFVBQVUsT0FBTyxRQUFRO0FBQ3hDLFFBQUksT0FBUSxRQUFPLGNBQWMsS0FBSztBQUN0QyxTQUFLLFdBQVcsaUJBQWlCLEtBQUssTUFBTSxXQUFXLEdBQUc7QUFBQSxFQUM1RDtBQUFBLEVBRVEsYUFBYSxHQUFvQjtBQUN2QyxTQUFLLE1BQU0sSUFBSSxFQUFFLElBQUksSUFBSTtBQUN6QixVQUFNLFlBQVksU0FBUyxlQUFlLGNBQWM7QUFDeEQsUUFBSSxhQUFhLENBQUMsRUFBRSxRQUFRO0FBQzFCLFlBQU0sS0FBSyxTQUFTLGNBQWMsS0FBSztBQUN2QyxTQUFHLFlBQVk7QUFDZixTQUFHLFlBQVksb0NBQW9DLEVBQUUsU0FBUyxTQUFTLFlBQVksU0FBUyxLQUFLLEVBQUUsSUFBSSxrREFBa0QsRUFBRSxTQUFTLFNBQVMsU0FBUyxFQUFFO0FBQ3hMLGdCQUFVLFlBQVksRUFBRTtBQUN4QixRQUFFLFVBQVU7QUFBQSxJQUNkO0FBQ0EsU0FBSyxXQUFXLEtBQUssQ0FBQztBQUFBLEVBQ3hCO0FBQUEsRUFFUSxrQkFBd0I7QUFDOUIsZUFBVyxLQUFLLEtBQUssWUFBWTtBQUMvQixXQUFLLE1BQU0sT0FBTyxFQUFFLElBQUksSUFBSTtBQUM1QixRQUFFLFNBQVMsT0FBTztBQUFBLElBQ3BCO0FBQ0EsU0FBSyxXQUFXLFNBQVM7QUFDekIsU0FBSyxhQUFhO0FBQUEsRUFDcEI7QUFBQSxFQUVRLEtBQUssT0FBcUI7QUFDaEMsMEJBQXNCLENBQUMsTUFBTSxLQUFLLEtBQUssQ0FBQyxDQUFDO0FBQ3pDLFNBQUssTUFBTSxPQUFPLEtBQUs7QUFDdkIsVUFBTSxRQUFRLEtBQUssSUFBSSxLQUFLLE1BQU0sU0FBUyxHQUFHLElBQUk7QUFDbEQsUUFBSSxLQUFLLE9BQVE7QUFFakIsU0FBSyxlQUFlLEtBQUs7QUFDekIsU0FBSyxTQUFTLE9BQU87QUFBQSxFQUN2QjtBQUFBLEVBRVEsZUFBZSxPQUFxQjtBQUMxQyxTQUFLLFdBQVc7QUFFaEIsUUFBSSxLQUFLLFdBQVcsU0FBUztBQUUzQixXQUFLLFVBQVUsZ0JBQWdCLE9BQU8sUUFBUSxHQUFHLENBQUM7QUFDbEQsV0FBSyxVQUFVLEtBQUssU0FBUyxJQUFJLEtBQUssS0FBSyxPQUFPLEtBQUssSUFBSSxLQUFLLFVBQVUsR0FBRyxJQUFJO0FBQ2pGLFlBQU0sT0FBTyxLQUFLLFVBQVUsSUFBSSxNQUFNLEtBQUssSUFBSSxLQUFLLFVBQVUsSUFBSSxJQUFJO0FBQ3RFLFlBQU0sT0FBTyxLQUFLLFVBQVUsSUFBSTtBQUNoQyxXQUFLLE9BQU8sU0FBUyxJQUFJLE1BQU0sTUFBTSxJQUFJO0FBQ3pDLFdBQUssT0FBTyxPQUFPLEtBQUssVUFBVSxJQUFJLE1BQU0sTUFBTSxLQUFLLFVBQVUsQ0FBQztBQUNsRSxXQUFLLE1BQU0sT0FBTyxPQUFPLEtBQUssT0FBTztBQUNyQztBQUFBLElBQ0Y7QUFFQSxRQUFJLEtBQUssV0FBVyxVQUFXO0FBRy9CLFFBQUksS0FBSyxjQUFjLEdBQUc7QUFDeEIsV0FBSyxlQUFlO0FBQ3BCLFdBQUssWUFBa0IsaUJBQVUsS0FBSyxLQUFLLFdBQVcsTUFBTSxLQUFLLElBQUksR0FBRyxRQUFRLEVBQUUsQ0FBQztBQUFBLElBQ3JGLE9BQU87QUFDTCxXQUFLLFlBQWtCLGlCQUFVLEtBQUssS0FBSyxXQUFXLEdBQUssS0FBSyxJQUFJLEdBQUcsUUFBUSxDQUFDLENBQUM7QUFBQSxJQUNuRjtBQUVBLFVBQU0sS0FBSyxRQUFRLEtBQUs7QUFFeEIsU0FBSyxhQUFhLElBQUksS0FBSztBQUMzQixTQUFLLGlCQUFpQixFQUFFO0FBQ3hCLFNBQUssTUFBTSxPQUFPLElBQUksS0FBSyxPQUFPO0FBQ2xDLFNBQUssSUFBSSxPQUFPLEVBQUU7QUFDbEIsU0FBSyxhQUFhLEtBQUs7QUFDdkIsU0FBSyxrQkFBa0I7QUFFdkIsUUFBSSxLQUFLLGtCQUFrQixHQUFHO0FBQzVCLFdBQUssbUJBQW1CO0FBQ3hCLFVBQUksS0FBSyxtQkFBbUIsR0FBRztBQUM3QixpQkFBUyxlQUFlLGFBQWEsR0FBRyxVQUFVLE9BQU8sTUFBTTtBQUFBLE1BQ2pFO0FBQUEsSUFDRjtBQUNBLFFBQUksS0FBSyxpQkFBaUIsR0FBRztBQUMzQixXQUFLLGtCQUFrQjtBQUN2QixVQUFJLEtBQUssa0JBQWtCLEdBQUc7QUFDNUIsaUJBQVMsZUFBZSxXQUFXLEdBQUcsVUFBVSxPQUFPLFFBQVEsTUFBTTtBQUFBLE1BQ3ZFO0FBQUEsSUFDRjtBQUNBLFFBQUksS0FBSyxjQUFjLEdBQUc7QUFDeEIsV0FBSyxjQUFjLEtBQUssSUFBSSxHQUFHLEtBQUssY0FBYyxRQUFRLEdBQUc7QUFDN0QsWUFBTSxLQUFLLFNBQVMsZUFBZSxpQkFBaUI7QUFDcEQsVUFBSSxHQUFJLElBQUcsTUFBTSxVQUFVLE9BQU8sS0FBSyxXQUFXO0FBQUEsSUFDcEQ7QUFHQSxTQUFLLGdCQUFnQixFQUFFO0FBRXZCLFFBQUksS0FBSyxVQUFVLEtBQUssY0FBYyxNQUFNO0FBQzFDLFdBQUssY0FBYyxLQUFLO0FBQ3hCLFdBQUssUUFBUTtBQUNiLFdBQUssZUFBZTtBQUFBLElBQ3RCO0FBQUEsRUFDRjtBQUFBLEVBRVEsYUFBYSxJQUFZLE9BQXFCO0FBQ3BELFNBQUssTUFBTSxLQUFLO0FBQ2hCLFVBQU0sT0FBTyxLQUFLLE1BQU0sWUFBWTtBQUNwQyxVQUFNLFVBQVUsS0FBSyxNQUFNLFNBQVMsT0FBTztBQUMzQyxTQUFLLGFBQWEsS0FBSyxLQUFLO0FBQzVCLFNBQUssY0FBb0IsaUJBQVUsTUFBTSxLQUFLLGNBQWMsS0FBSyxLQUFLLFNBQVMsT0FBTyxJQUFJO0FBRTFGLFFBQUksS0FBSyxNQUFNLG9CQUFvQjtBQUNqQyxXQUFLLE1BQU0scUJBQXFCO0FBQ2hDLFdBQUssaUJBQWlCO0FBQUEsSUFDeEI7QUFHQSxRQUFJLEtBQUssTUFBTSxrQkFBa0IsTUFBTTtBQUNyQyxZQUFNLFNBQVMsWUFBWSxLQUFLLENBQUMsTUFBTSxFQUFFLFNBQVMsS0FBSyxNQUFNLGFBQWE7QUFDMUUsV0FBSyxNQUFNLGdCQUFnQjtBQUMzQixVQUFJLFVBQVUsS0FBSyxLQUFLLGdCQUFnQixTQUFTLE9BQU8sRUFBRSxLQUFLLE9BQU8sT0FBTyxLQUFLLGVBQWU7QUFDL0YsYUFBSyxrQkFBa0IsT0FBTyxFQUFFO0FBQ2hDLGFBQUssTUFBTSxZQUFZO0FBQUEsTUFDekI7QUFBQSxJQUNGLFdBQVcsS0FBSyxNQUFNLHNCQUFzQixHQUFHO0FBQzdDLFlBQU0sV0FBVyxLQUFLLEtBQUs7QUFDM0IsWUFBTSxNQUFNLFNBQVMsUUFBUSxLQUFLLGFBQWE7QUFDL0MsWUFBTSxPQUFPLFVBQVUsTUFBTSxLQUFLLE1BQU0sb0JBQW9CLFNBQVMsVUFBVSxTQUFTLE1BQU07QUFDOUYsV0FBSyxNQUFNLG9CQUFvQjtBQUMvQixVQUFJLFFBQVEsU0FBUyxLQUFLLGVBQWU7QUFDdkMsYUFBSyxrQkFBa0IsSUFBSTtBQUMzQixhQUFLLE1BQU0sWUFBWTtBQUFBLE1BQ3pCO0FBQUEsSUFDRjtBQUdBLFFBQUksS0FBSyxrQkFBa0IsRUFBRyxNQUFLLG1CQUFtQjtBQUN0RCxVQUFNLFlBQVksS0FBSyxNQUFNLFlBQVksSUFBTSxLQUFLLE1BQU0sYUFBYSxDQUFDLEtBQUssTUFBTSxTQUFTLE1BQU07QUFDbEcsVUFBTSxRQUFRLGFBQWEsS0FBSyxrQkFBa0IsSUFBSSxPQUFPO0FBRTdELFVBQU0sVUFBVSxJQUFVLGVBQVEsQ0FBQyxLQUFLLElBQUksS0FBSyxTQUFTLEdBQUcsR0FBRyxDQUFDLEtBQUssSUFBSSxLQUFLLFNBQVMsQ0FBQztBQUN6RixVQUFNLFFBQVEsSUFBVSxlQUFRLEtBQUssSUFBSSxLQUFLLFNBQVMsR0FBRyxHQUFHLENBQUMsS0FBSyxJQUFJLEtBQUssU0FBUyxDQUFDO0FBQ3RGLFVBQU0sVUFBVSxJQUFVLGVBQVEsRUFDL0IsZ0JBQWdCLFNBQVMsQ0FBQyxLQUFLLE1BQU0sS0FBSyxFQUMxQyxnQkFBZ0IsT0FBTyxLQUFLLE1BQU0sS0FBSztBQUMxQyxVQUFNLFVBQVUsS0FBSyxJQUFJLEdBQUcsUUFBUSxPQUFPLENBQUM7QUFDNUMsUUFBSSxVQUFVLEtBQU0sU0FBUSxVQUFVO0FBRXRDLFNBQUssVUFBVSxnQkFBZ0IsU0FBUyxRQUFRLFVBQVUsRUFBRTtBQUU1RCxRQUFJLEtBQUssTUFBTSxpQkFBaUIsS0FBSyxnQkFBZ0I7QUFDbkQsV0FBSyxVQUFVLElBQUk7QUFDbkIsV0FBSyxpQkFBaUI7QUFDdEIsV0FBSyxNQUFNLFlBQVk7QUFBQSxJQUN6QjtBQUNBLFNBQUssTUFBTSxnQkFBZ0I7QUFFM0IsU0FBSyxVQUFVLEtBQUssS0FBSztBQUN6QixTQUFLLFVBQVUsS0FBSyxLQUFLLFVBQVUsSUFBSTtBQUV2QyxVQUFNLE1BQU0sS0FBSyxNQUFNLG9CQUFvQixLQUFLLFdBQVcsTUFBTSxLQUFLLE1BQU0sWUFBWSxNQUFNLElBQUk7QUFDbEcsUUFBSSxLQUFLLFVBQVUsS0FBSyxJQUFJLFdBQVc7QUFDckMsV0FBSyxVQUFVLElBQUksSUFBSTtBQUN2QixXQUFLLFVBQVUsSUFBSTtBQUNuQixXQUFLLGlCQUFpQjtBQUFBLElBQ3hCO0FBR0EsZUFBVyxNQUFNLEtBQUssTUFBTSxTQUFTO0FBQ25DLFVBQUksR0FBRyxVQUFVLEtBQUssVUFBVSxXQUFXLEdBQUcsUUFBUSxJQUFJLFFBQVEsS0FBSyxXQUFXLEtBQUssZUFBZSxLQUFLLGNBQWMsS0FBSyxpQkFBaUI7QUFDN0ksV0FBRyxTQUFTO0FBQ1osV0FBRyxLQUFLLFVBQVU7QUFDbEIsV0FBRyxlQUFlO0FBQ2xCLGFBQUssV0FBVyxLQUFLLElBQUksS0FBSyxhQUFhLEtBQUssV0FBVyxFQUFFO0FBQzdELGFBQUssY0FBYyxLQUFLLElBQUksS0FBSyxnQkFBZ0IsS0FBSyxjQUFjLEVBQUU7QUFDdEUsYUFBSyxNQUFNLFlBQVk7QUFBQSxNQUN6QjtBQUFBLElBQ0Y7QUFHQSxVQUFNLFFBQVEsd0JBQXdCLEtBQUssZUFBZSxLQUFLLEtBQUssZUFBZSxLQUFLLGFBQWEsQ0FBQztBQUN0RyxRQUFJLEtBQUssY0FBYyxHQUFHO0FBQ3hCLFdBQUssZUFBZTtBQUNwQixVQUFJLEtBQUssZUFBZSxHQUFHO0FBQ3pCLGNBQU0sU0FBUyxNQUFNLFVBQVUsS0FBSztBQUNwQyxjQUFNLE9BQU8sS0FBSyxJQUFJLFFBQVEsS0FBSyxXQUFXO0FBQzlDLGFBQUssYUFBYTtBQUNsQixhQUFLLGVBQWU7QUFBQSxNQUN0QjtBQUFBLElBQ0YsT0FBTztBQUNMLFdBQUssS0FBSyxNQUFNLG1CQUFtQixLQUFLLGNBQWMsTUFBTSxLQUFLLFlBQVksTUFBTSxXQUFXLEtBQUssY0FBYyxHQUFHO0FBQ2xILGFBQUssY0FBYyxNQUFNO0FBQ3pCLGFBQUssTUFBTSxXQUFXO0FBQUEsTUFDeEI7QUFBQSxJQUNGO0FBQ0EsU0FBSyxNQUFNLGtCQUFrQjtBQUU3QixRQUFJLEtBQUssZUFBZSxFQUFHLE1BQUssZ0JBQWdCO0FBQ2hELFFBQUksS0FBSyxNQUFNLFVBQVUsS0FBSyxnQkFBZ0IsS0FBSyxLQUFLLGVBQWUsS0FBSyxLQUFLLFlBQVksR0FBRztBQUM5RixXQUFLLGlCQUFpQixLQUFLO0FBQzNCLFVBQUksQ0FBQyxNQUFNLEtBQU0sTUFBSyxNQUFNLFNBQVM7QUFBQSxJQUN2QztBQUdBLFNBQUssVUFBVSxLQUFLLFNBQVMsS0FBSyxLQUFLLFNBQVM7QUFDaEQsU0FBSyxVQUFVLEtBQUssU0FBUyxJQUFJLEtBQUs7QUFDdEMsVUFBTSxZQUFZLENBQUMsS0FBSyxpQkFDcEIsU0FDQSxLQUFLLGNBQWMsSUFDbkIsV0FDQSxLQUFLLE1BQU0sWUFDWCxXQUNBLFVBQVUsTUFDVixLQUFLLE1BQU0sWUFDVCxXQUNBLFFBQ0Y7QUFDSixTQUFLLFVBQVUsZ0JBQWdCLElBQUksV0FBVyxTQUFTLEtBQUssV0FBVztBQUd2RSxTQUFLLE1BQU0sU0FBUyxTQUFTLElBQUksS0FBSyxVQUFVLElBQUksSUFBSSxJQUFJLEtBQUssVUFBVSxJQUFJLEVBQUU7QUFDakYsU0FBSyxNQUFNLFNBQVMsT0FBTyxTQUFTLEtBQUssS0FBSyxTQUFTO0FBR3ZELFVBQU0sS0FBSyxTQUFTLGVBQWUsV0FBVztBQUM5QyxRQUFJLFVBQVUsT0FBTyxVQUFVLEtBQUssTUFBTSxNQUFNO0FBQ2hELFVBQU0sUUFBUSxTQUFTLGVBQWUsZUFBZTtBQUNyRCxXQUFPLFVBQVUsT0FBTyxVQUFVLEVBQUUsS0FBSyxNQUFNLFVBQVUsTUFBTSxTQUFTO0FBRXhFLFNBQUssV0FBVyxLQUFLLElBQUksR0FBRyxLQUFLLFdBQVcsUUFBUSxHQUFHO0FBQUEsRUFDekQ7QUFBQSxFQUVRLGlCQUFpQixPQUF5RDtBQUNoRixTQUFLLGFBQWE7QUFDbEIsU0FBSyxlQUFlLElBQUksTUFBTTtBQUM5QixTQUFLLFVBQVUsY0FBYyxNQUFNLFNBQVMsQ0FBQztBQUM3QyxTQUFLLFdBQVcsS0FBSyxJQUFJLEtBQUssS0FBSyxXQUFXLE1BQU0sU0FBUyxHQUFHO0FBQ2hFLFNBQUssY0FBb0IsaUJBQVUsTUFBTSxLQUFLLGNBQWMsTUFBTSxTQUFTLE1BQU0sT0FBTyxJQUFJO0FBQzVGLFNBQUssTUFBTSxTQUFTLE1BQU0sSUFBSSxDQUFHO0FBQ2pDLFFBQUksS0FBSyxLQUFLLFNBQVMsVUFBVyxXQUFVLFVBQVUsRUFBRTtBQUV4RCxVQUFNLFlBQVksS0FBSyxjQUNuQixLQUFLLE9BQU8sU0FBUyxNQUFNLEVBQUUsSUFBSSxJQUFVLGVBQVEsTUFBTSxPQUFPLEtBQUssRUFBRSxnQkFBZ0IsS0FBSyxPQUFPLFVBQVUsQ0FBQyxJQUM5RyxLQUFLLFVBQVUsdUJBQXVCO0FBRzFDLFVBQU0sZUFBaUMsQ0FBQyxHQUFHLEtBQUssTUFBTSxXQUFXO0FBQ2pFLGVBQVcsS0FBSyxLQUFLLE1BQU0sU0FBUztBQUNsQyxVQUFJLENBQUMsRUFBRSxTQUFVLGNBQWEsS0FBSyxFQUFFLElBQUk7QUFBQSxJQUMzQztBQUNBLGVBQVcsS0FBSyxLQUFLLFlBQVk7QUFDL0IsVUFBSSxFQUFFLFNBQVMsRUFBRSxTQUFTLFFBQVE7QUFDaEMscUJBQWEsS0FBSyxHQUFHLEVBQUUsSUFBSSxTQUFTO0FBQUEsTUFDdEM7QUFBQSxJQUNGO0FBRUEsVUFBTSxhQUFhLEtBQUssTUFBTSxTQUFTLE9BQU87QUFFOUMsYUFBUyxJQUFJLEdBQUcsSUFBSSxNQUFNLFNBQVMsS0FBSztBQUN0QyxZQUFNLFFBQVEsS0FBSyxPQUFPLElBQUksT0FBTyxNQUFNLFNBQVMsYUFBYTtBQUNqRSxZQUFNLFFBQVEsS0FBSyxPQUFPLElBQUksT0FBTyxNQUFNLFNBQVMsYUFBYTtBQUNqRSxXQUFLLFVBQVUsY0FBYyxJQUFVLGVBQVEsTUFBTSxJQUFJLEdBQUcsS0FBSyxNQUFNO0FBQ3ZFLFdBQUssVUFBVSxNQUFNLE1BQU07QUFFM0IsWUFBTSxPQUFPLEtBQUssVUFBVSxpQkFBaUIsY0FBYyxJQUFJO0FBQy9ELFVBQUksUUFBUSxLQUFLLFVBQVUsSUFBSSxPQUFPLE1BQU0sRUFBRSxnQkFBZ0IsS0FBSyxVQUFVLElBQUksV0FBVyxNQUFNLEtBQUs7QUFDdkcsVUFBSSxrQkFBa0I7QUFFdEIsVUFBSSxLQUFLLFNBQVMsR0FBRztBQUNuQixjQUFNLE1BQU0sS0FBSyxDQUFDO0FBQ2xCLGdCQUFRLElBQUk7QUFDWixjQUFNLE1BQU0sSUFBSTtBQUVoQixZQUFJLElBQUksU0FBUyxVQUFVO0FBQ3pCLGVBQUssYUFBYSxJQUFJLFNBQVMsVUFBb0IsTUFBTSxNQUFNO0FBQy9ELGVBQUssSUFBSSxjQUFjLElBQUksT0FBTyxPQUFPLEtBQUs7QUFBQSxRQUNoRCxXQUFXLElBQUksU0FBUyxVQUFVO0FBQ2hDLGdCQUFNLE9BQVEsSUFBSSxTQUFTLFdBQXVCO0FBQ2xELGdCQUFNLFNBQVMsS0FBSyxXQUFXLEtBQUssQ0FBQyxNQUFNLEVBQUUsT0FBTyxJQUFJLFNBQVMsUUFBUTtBQUN6RSxjQUFJLFVBQVUsT0FBTyxPQUFPO0FBQzFCLGtCQUFNLE9BQU8sU0FBUyxTQUFTLE1BQU0sV0FBVyxTQUFTLFNBQVMsSUFBTTtBQUN4RSxrQkFBTSxNQUFNLEtBQUssTUFBTSxNQUFNLFNBQVMsSUFBSTtBQUMxQyxnQkFBSSxTQUFTLFNBQVMsU0FBUyxNQUFPLFFBQU8sWUFBWTtBQUN6RCxrQkFBTSxTQUFTLEtBQUssdUJBQXVCLFFBQVEsS0FBSyxTQUFTLFFBQVEsSUFBSTtBQUM3RSxpQkFBSyxJQUFJLGNBQWMsSUFBSSxPQUFPLE1BQU0sU0FBUyxNQUFNO0FBQ3ZELGlCQUFLLGNBQWMsU0FBUyxNQUFNO0FBQ2xDLGlCQUFLLE1BQU0sUUFBUSxTQUFTLE1BQU07QUFFbEMsZ0JBQUksU0FBUyxXQUFXLFVBQVUsT0FBTyxTQUFTO0FBQ2hELGdDQUFrQjtBQUNsQixtQkFBSyxjQUFjLElBQUksT0FBTyxTQUFTLHlCQUF5QixxQkFBcUIsSUFBSSxPQUFPLFFBQVEsU0FBUyxPQUFPLFVBQVUsUUFBUTtBQUFBLFlBQzVJO0FBQUEsVUFDRjtBQUFBLFFBQ0YsT0FBTztBQUNMLGVBQUssSUFBSSxjQUFjLElBQUksT0FBTyxPQUFPLEtBQUs7QUFBQSxRQUNoRDtBQUFBLE1BQ0Y7QUFFQSxVQUFJLE1BQU0sR0FBRztBQUNYLGFBQUssSUFBSSxpQkFBaUIsV0FBVyxLQUFLLFVBQVUsSUFBSSxXQUFXLENBQUMsQ0FBQyxNQUFNLFFBQVE7QUFBQSxNQUNyRjtBQUNBLFdBQUssSUFBSSxZQUFZLFdBQVcsT0FBTyxNQUFNLGFBQWEsZUFBZTtBQUFBLElBQzNFO0FBQUEsRUFDRjtBQUFBLEVBRVEsYUFBYSxVQUFrQixLQUFtQjtBQUN4RCxVQUFNLFNBQVMsS0FBSyxNQUFNLFFBQVEsS0FBSyxDQUFDLE1BQU0sRUFBRSxPQUFPLFFBQVE7QUFDL0QsUUFBSSxDQUFDLFVBQVUsT0FBTyxTQUFVO0FBQ2hDLFdBQU8sTUFBTTtBQUNiLFFBQUksT0FBTyxNQUFNLEdBQUc7QUFDbEIsYUFBTyxXQUFXO0FBQ2xCLGFBQU8sS0FBSyxVQUFVO0FBQ3RCLFdBQUssSUFBSSxlQUFlLE9BQU8sUUFBUTtBQUN2QyxXQUFLLE1BQU0sY0FBYztBQUN6QixXQUFLLFdBQVcsS0FBSyxJQUFJLE1BQU0sS0FBSyxXQUFXLElBQUk7QUFDbkQsVUFBSSxLQUFLLEtBQUssU0FBUyxVQUFXLFdBQVUsVUFBVSxFQUFFO0FBRXhELFlBQU0sU0FBUztBQUNmLGlCQUFXLEtBQUssS0FBSyxZQUFZO0FBQy9CLFlBQUksQ0FBQyxFQUFFLE1BQU87QUFDZCxjQUFNLElBQUksRUFBRSxTQUFTLFdBQVcsT0FBTyxRQUFRO0FBQy9DLFlBQUksSUFBSSxRQUFRO0FBQ2QsZUFBSyx1QkFBdUIsR0FBRyxLQUFLLE1BQU0sT0FBTyxJQUFJLElBQUksT0FBTyxHQUFHLE9BQU8sSUFBSTtBQUFBLFFBQ2hGO0FBQUEsTUFDRjtBQUNBLFlBQU0sS0FBSyxLQUFLLFVBQVUsV0FBVyxPQUFPLFFBQVE7QUFDcEQsVUFBSSxLQUFLLFFBQVE7QUFDZixhQUFLLGFBQWEsS0FBSyxNQUFNLE1BQU0sSUFBSSxLQUFLLE9BQU8sQ0FBQztBQUFBLE1BQ3REO0FBQUEsSUFDRjtBQUFBLEVBQ0Y7QUFBQSxFQUVRLHVCQUF1QixHQUFjLEtBQWEsWUFBcUIsVUFBNEI7QUFDekcsUUFBSSxDQUFDLEVBQUUsTUFBTyxRQUFPO0FBQ3JCLE1BQUUsTUFBTTtBQUNSLE1BQUUsSUFBSSxnQkFBZ0I7QUFDdEIsUUFBSSxFQUFFLE1BQU0sR0FBRztBQUNiLFFBQUUsS0FBSztBQUNQLFFBQUUsUUFBUTtBQUNWLFFBQUUsYUFBYTtBQUNmLFVBQUksRUFBRSxRQUFTLEdBQUUsUUFBUSxNQUFNLFVBQVU7QUFFekMsVUFBSSxVQUFVO0FBQ1osYUFBSyxjQUFjO0FBQ25CLFlBQUksV0FBWSxNQUFLLGtCQUFrQjtBQUN2QyxhQUFLLGNBQWMsRUFBRSxTQUFTLE1BQU0sYUFBYSxNQUFNO0FBQ3ZELGFBQUssV0FBVyxFQUFFLFlBQVksYUFBYSxLQUFLO0FBQ2hELGFBQUssY0FBYyxFQUFFLGNBQWMsYUFBYSxLQUFLO0FBQ3JELGFBQUssS0FBSyxjQUFjO0FBQ3hCLFlBQUksV0FBWSxNQUFLLEtBQUssa0JBQWtCO0FBQzVDLFlBQUksRUFBRSxRQUFRO0FBQ1osZUFBSyxLQUFLLGlCQUFpQjtBQUMzQixlQUFLLEtBQUssU0FBUztBQUNuQixlQUFLLGNBQWMsRUFBRSxTQUFTLE1BQU0sRUFBRSxJQUFJLElBQVUsZUFBUSxHQUFHLEtBQUssQ0FBQyxDQUFDLEdBQUcsb0JBQW9CLElBQUksRUFBRSxRQUFRLFNBQVMsRUFBRSxVQUFVLFFBQVE7QUFDeEksbUJBQVMsZUFBZSxlQUFlLEdBQUcsVUFBVSxJQUFJLFFBQVE7QUFBQSxRQUNsRTtBQUNBLGFBQUssYUFBYSxHQUFHLEtBQUssS0FBSyxVQUFVLElBQUksYUFBYSxTQUFTLFlBQVksSUFBSSxFQUFFLElBQUksSUFBSSxVQUFVO0FBQUEsTUFDekc7QUFDQSxhQUFPO0FBQUEsSUFDVDtBQUNBLFdBQU87QUFBQSxFQUNUO0FBQUEsRUFFUSxhQUFhLFFBQXNCO0FBQ3pDLFFBQUksS0FBSyxXQUFXLFVBQVc7QUFDL0IsUUFBSSxNQUFNO0FBQ1YsUUFBSSxLQUFLLGNBQWMsR0FBRztBQUN4QixZQUFNLFNBQVMsS0FBSyxJQUFJLEtBQUssYUFBYSxLQUFLLEtBQUssTUFBTSxJQUFJLENBQUM7QUFDL0QsV0FBSyxlQUFlO0FBQ3BCLGFBQU87QUFBQSxJQUNUO0FBQ0EsU0FBSyxXQUFXLEtBQUssSUFBSSxHQUFHLEtBQUssV0FBVyxHQUFHO0FBQy9DLFNBQUssY0FBYyxLQUFLLElBQUksS0FBSyxLQUFLLGNBQWMsR0FBRztBQUN2RCxTQUFLLFdBQVcsS0FBSyxJQUFJLEtBQUssS0FBSyxXQUFXLElBQUk7QUFDbEQsUUFBSSxLQUFLLFlBQVksR0FBRztBQUN0QixVQUFJLEtBQUssU0FBUyxTQUFTLEtBQUssU0FBUyxPQUFPO0FBRTlDLGFBQUssV0FBVyxLQUFLO0FBQ3JCLGFBQUssY0FBYyxLQUFLO0FBQ3hCLGFBQUssVUFBVSxLQUFLLEtBQUssT0FBTyxJQUFJLE9BQU8sSUFBSSxHQUFHLEtBQUssTUFBTSxnQkFBZ0IsRUFBRTtBQUMvRSxhQUFLLGFBQWEsR0FBRyxLQUFLLEtBQUssVUFBVSxjQUFjLEtBQUs7QUFBQSxNQUM5RCxPQUFPO0FBQ0wsYUFBSyxZQUFZLEtBQUs7QUFBQSxNQUN4QjtBQUFBLElBQ0Y7QUFBQSxFQUNGO0FBQUEsRUFFUSxpQkFBaUIsSUFBa0I7QUFDekMsYUFBUyxJQUFJLEtBQUssV0FBVyxTQUFTLEdBQUcsS0FBSyxHQUFHLEtBQUs7QUFDcEQsWUFBTSxJQUFJLEtBQUssV0FBVyxDQUFDO0FBQzNCLFVBQUksQ0FBQyxFQUFFLE9BQU87QUFDWixVQUFFLGNBQWM7QUFDaEIsVUFBRSxJQUFJLGdCQUFnQixJQUFJLFNBQVMsR0FBRyxDQUFDO0FBQ3ZDLFlBQUksRUFBRSxjQUFjLEdBQUc7QUFDckIsY0FBSSxLQUFLLFNBQVMsU0FBUyxLQUFLLFNBQVMsT0FBTztBQUU5QyxrQkFBTSxLQUFLLEtBQUssTUFBTSxZQUFZLEtBQUssTUFBTSxLQUFLLE9BQU8sSUFBSSxLQUFLLE1BQU0sWUFBWSxNQUFNLENBQUM7QUFDM0YsY0FBRSxTQUFTLEtBQUssRUFBRTtBQUNsQixjQUFFLEtBQUssRUFBRTtBQUNULGNBQUUsUUFBUTtBQUNWLGdCQUFJLEVBQUUsUUFBUyxHQUFFLFFBQVEsTUFBTSxVQUFVO0FBQUEsVUFDM0MsT0FBTztBQUNMLGlCQUFLLE1BQU0sT0FBTyxFQUFFLElBQUksSUFBSTtBQUM1QixjQUFFLFNBQVMsT0FBTztBQUNsQixpQkFBSyxXQUFXLE9BQU8sR0FBRyxDQUFDO0FBQUEsVUFDN0I7QUFBQSxRQUNGO0FBQ0E7QUFBQSxNQUNGO0FBR0EsVUFBSSxZQUFrQztBQUN0QyxVQUFJLGlCQUFpQjtBQUNyQixVQUFJLGtCQUFvQztBQUN4QyxVQUFJLFdBQVc7QUFFZixVQUFJLEVBQUUsU0FBUyxRQUFRO0FBQ3JCLGNBQU0sVUFBVSxFQUFFLFNBQVMsV0FBVyxLQUFLLFNBQVM7QUFDcEQsbUJBQVc7QUFDWCxvQkFBWSxLQUFLO0FBQ2pCLHlCQUFpQjtBQUFBLE1BQ25CO0FBRUEsaUJBQVcsU0FBUyxLQUFLLFlBQVk7QUFDbkMsWUFBSSxDQUFDLE1BQU0sU0FBUyxVQUFVLEVBQUc7QUFDakMsY0FBTSxVQUNKLEVBQUUsU0FBUyxRQUFRLE9BQU8sRUFBRSxTQUFTLFNBQVMsTUFBTSxTQUFTLFVBQVUsTUFBTSxTQUFTO0FBQ3hGLFlBQUksQ0FBQyxRQUFTO0FBQ2QsY0FBTSxJQUFJLEVBQUUsU0FBUyxXQUFXLE1BQU0sUUFBUTtBQUM5QyxZQUFJLElBQUksVUFBVTtBQUNoQixxQkFBVztBQUNYLHNCQUFZLE1BQU07QUFDbEIsMkJBQWlCO0FBQ2pCLDRCQUFrQjtBQUFBLFFBQ3BCO0FBQUEsTUFDRjtBQUVBLFVBQUksQ0FBQyxXQUFXO0FBQ2QsVUFBRSxJQUFJLGdCQUFnQixJQUFJLFFBQVEsR0FBRyxDQUFDO0FBQ3RDO0FBQUEsTUFDRjtBQUVBLFlBQU0sV0FBVyxJQUFVLGVBQVEsRUFBRSxXQUFXLFdBQVcsRUFBRSxRQUFRO0FBQ3JFLFlBQU0sV0FBVyxLQUFLLE1BQU0sU0FBUyxHQUFHLFNBQVMsQ0FBQztBQUNsRCxRQUFFLE1BQU0sS0FBSyxNQUFNLENBQUMsU0FBUyxHQUFHLENBQUMsU0FBUyxDQUFDO0FBRTNDLFVBQUksRUFBRSxZQUFZLEVBQUcsR0FBRSxhQUFhO0FBQ3BDLFFBQUUsV0FBVztBQUNiLFVBQUksRUFBRSxXQUFXLEdBQUc7QUFDbEIsVUFBRSxVQUFVLE1BQU0sS0FBSyxPQUFPLElBQUk7QUFDbEMsVUFBRSxZQUFZLEtBQUssT0FBTyxJQUFJLE1BQU0sSUFBSTtBQUN4QyxVQUFFLFVBQVUsV0FBVyxLQUFLLFdBQVc7QUFBQSxNQUN6QztBQUdBLFVBQUksRUFBRSxRQUFRO0FBQ1osWUFBSSxFQUFFLEtBQUssRUFBRSxRQUFRLE9BQU8sRUFBRSxjQUFjLEdBQUc7QUFDN0MsWUFBRSxZQUFZO0FBQ2QsWUFBRSxTQUFTO0FBQ1gsWUFBRSxZQUFZO0FBQ2QsZUFBSyxNQUFNLGFBQWE7QUFDeEIsZUFBSyxXQUFXLGlCQUFpQiwyQkFBMkIsV0FBVyxHQUFHO0FBQUEsUUFDNUU7QUFDQSxVQUFFLG9CQUFvQjtBQUN0QixZQUFJLEVBQUUsb0JBQW9CLEdBQUc7QUFDM0IsWUFBRSxtQkFBbUIsRUFBRSxjQUFjLElBQUksTUFBTTtBQUUvQyxlQUFLLElBQUksZUFBZSxFQUFFLFNBQVMsTUFBTSxFQUFFLElBQUksSUFBVSxlQUFRLEdBQUcsR0FBSyxDQUFDLENBQUMsQ0FBQztBQUM1RSxlQUFLLE1BQU0sYUFBYTtBQUN4QixjQUFJLFdBQVcsT0FBTyxnQkFBZ0I7QUFDcEMsaUJBQUssYUFBYSxLQUFLLE1BQU0sRUFBRSxTQUFTLEdBQUcsQ0FBQztBQUFBLFVBQzlDO0FBQUEsUUFDRjtBQUFBLE1BQ0Y7QUFHQSxZQUFNLFVBQVUsSUFBVSxlQUFRO0FBQ2xDLFlBQU0sZUFBZSxFQUFFLGFBQWEsV0FBVyxLQUFLLEVBQUUsa0JBQWtCLGdCQUFnQixNQUFNO0FBQzlGLFlBQU0sVUFBVSxJQUFVLGVBQVEsQ0FBQyxLQUFLLElBQUksRUFBRSxHQUFHLEdBQUcsR0FBRyxDQUFDLEtBQUssSUFBSSxFQUFFLEdBQUcsQ0FBQztBQUN2RSxZQUFNLFFBQVEsSUFBVSxlQUFRLEtBQUssSUFBSSxFQUFFLEdBQUcsR0FBRyxHQUFHLENBQUMsS0FBSyxJQUFJLEVBQUUsR0FBRyxDQUFDO0FBRXBFLFVBQUksV0FBVyxjQUFjO0FBQzNCLGdCQUFRLElBQUksT0FBTztBQUFBLE1BQ3JCLFdBQVcsV0FBVyxlQUFlLFFBQVEsRUFBRSxrQkFBa0IsZUFBZTtBQUM5RSxnQkFBUSxnQkFBZ0IsU0FBUyxJQUFJO0FBQUEsTUFDdkM7QUFDQSxjQUFRLGdCQUFnQixPQUFPLEVBQUUsWUFBWSxJQUFJO0FBRWpELFlBQU0sVUFBVSxRQUFRLE9BQU87QUFDL0IsWUFBTSxNQUFNLEVBQUUsU0FBUyxFQUFFLFlBQVksSUFBSSxPQUFPO0FBQ2hELFVBQUksVUFBVSxNQUFNO0FBQ2xCLGdCQUFRLFVBQVU7QUFDbEIsVUFBRSxTQUFTLGdCQUFnQixTQUFTLE1BQU0sRUFBRTtBQUFBLE1BQzlDO0FBRUEsWUFBTSxNQUFNLEtBQUssTUFBTSxvQkFBb0IsRUFBRSxVQUFVLE9BQU8sRUFBRSxJQUFJLE9BQU8sTUFBTSxFQUFFLElBQUksS0FBSztBQUM1RixRQUFFLFNBQVMsSUFBSSxJQUFJO0FBRW5CLFFBQUUsSUFBSSxLQUFLLFNBQVMsS0FBSyxFQUFFLFFBQVE7QUFDbkMsUUFBRSxJQUFJLEtBQUssU0FBUyxJQUFJLEVBQUU7QUFDMUIsUUFBRSxJQUFJLGdCQUFnQixJQUFJLHlCQUF5QixHQUFHLFVBQVUsT0FBTyxPQUFPLENBQUMsR0FBRyxVQUFVLE9BQU8sTUFBTSxHQUFHLENBQUM7QUFHN0csUUFBRSxnQkFBZ0I7QUFDbEIsVUFBSSxFQUFFLGdCQUFnQixLQUFLLFdBQVcsSUFBSTtBQUN4QyxVQUFFLGVBQWdCLElBQUksRUFBRSxZQUFhLE9BQU8sS0FBSyxPQUFPLElBQUk7QUFDNUQsVUFBRSxRQUFRO0FBQ1YsWUFBSSxFQUFFLFFBQVEsR0FBRztBQUNmLFlBQUUsT0FBTyxFQUFFO0FBQ1gsWUFBRSxlQUFlO0FBQ2pCLFlBQUUsVUFBVTtBQUNaO0FBQUEsUUFDRjtBQUNBLGNBQU0sU0FBUyxFQUFFLElBQUksdUJBQXVCO0FBQzVDLGNBQU0sUUFBUSxVQUFVLE1BQU0sRUFBRSxJQUFJLElBQVUsZ0JBQVMsS0FBSyxPQUFPLElBQUksT0FBTyxLQUFLLE9BQU8sS0FBSyxPQUFPLElBQUksT0FBTyxHQUFHLENBQUM7QUFDckgsY0FBTSxNQUFNLE1BQU0sTUFBTSxFQUFFLElBQUksTUFBTSxFQUFFLFVBQVU7QUFHaEQsYUFBSyxVQUFVLElBQUksUUFBUSxHQUFHO0FBQzlCLGFBQUssVUFBVSxNQUFNO0FBQ3JCLGNBQU0sWUFBWSxLQUFLLFVBQVUsaUJBQWlCLEtBQUssTUFBTSxhQUFhLElBQUk7QUFDOUUsWUFBSSxVQUFVLFdBQVcsR0FBRztBQUMxQixZQUFFLElBQUksY0FBYyxHQUFHO0FBQ3ZCLGVBQUssSUFBSSxpQkFBaUIsUUFBUSxLQUFLLEVBQUUsYUFBYSxjQUFjO0FBQ3BFLGVBQUssSUFBSSxZQUFZLFFBQVEsT0FBTyxFQUFFLFNBQVMsV0FBVyxVQUFVLEtBQUs7QUFDekUsY0FBSSxXQUFXLEdBQUksTUFBSyxNQUFNLFNBQVMsRUFBRSxVQUFVLElBQUk7QUFHdkQsZ0JBQU0sWUFBWSxFQUFFLFNBQVMsT0FBTyxFQUFFLGFBQWEsV0FBVyxPQUFPO0FBQ3JFLGNBQUksS0FBSyxPQUFPLElBQUksV0FBVztBQUM3QixnQkFBSSxnQkFBZ0I7QUFDbEIsbUJBQUssYUFBYSxFQUFFLE1BQU07QUFBQSxZQUM1QixXQUFXLGlCQUFpQjtBQUMxQixvQkFBTSxTQUFTLEtBQUssdUJBQXVCLGlCQUFpQixFQUFFLFFBQVEsT0FBTyxLQUFLO0FBQ2xGLGtCQUFJLE9BQVEsR0FBRSxTQUFTO0FBQUEsWUFDekI7QUFBQSxVQUNGO0FBQUEsUUFDRjtBQUFBLE1BQ0Y7QUFBQSxJQUNGO0FBQUEsRUFDRjtBQUFBLEVBRVEsZ0JBQWdCLElBQWtCO0FBQ3hDLFVBQU0sZUFBZSxLQUFLLFdBQVcsT0FBTyxDQUFDLE1BQU0sRUFBRSxTQUFTLEVBQUUsU0FBUyxPQUFPLEVBQUU7QUFFbEYsUUFBSSxLQUFLLFNBQVMsY0FBYyxLQUFLLFNBQVMsVUFBVSxLQUFLLFNBQVMsYUFBYTtBQUNqRixVQUFJLGlCQUFpQixHQUFHO0FBQ3RCLGFBQUssWUFBWSxJQUFJO0FBQUEsTUFDdkI7QUFBQSxJQUNGLFdBQVcsS0FBSyxTQUFTLFlBQVk7QUFDbkMsVUFBSSxpQkFBaUIsR0FBRztBQUN0QixhQUFLLGtCQUFrQjtBQUN2QixZQUFJLEtBQUssaUJBQWlCLEtBQUs7QUFDN0IsZUFBSyxpQkFBaUI7QUFDdEIsZUFBSyxnQkFBZ0I7QUFDckIsZUFBSyxrQkFBa0I7QUFBQSxRQUN6QjtBQUFBLE1BQ0Y7QUFBQSxJQUNGLFdBQVcsS0FBSyxTQUFTLE9BQU87QUFDOUIsWUFBTSxZQUFZLEtBQUssYUFBYSxLQUFLLFdBQVcsT0FBTyxDQUFDLE1BQU0sRUFBRSxTQUFTLE1BQU0sRUFBRSxPQUFPLENBQUMsR0FBRyxNQUFNLElBQUksRUFBRSxPQUFPLENBQUM7QUFDcEgsWUFBTSxhQUFhLEtBQUssV0FBVyxPQUFPLENBQUMsTUFBTSxFQUFFLFNBQVMsT0FBTyxFQUFFLE9BQU8sQ0FBQyxHQUFHLE1BQU0sSUFBSSxFQUFFLE9BQU8sQ0FBQztBQUNwRyxVQUFJLGFBQWEsR0FBSSxNQUFLLFlBQVksSUFBSTtBQUFBLGVBQ2pDLGNBQWMsR0FBSSxNQUFLLFlBQVksS0FBSztBQUFBLElBQ25ELFdBQVcsS0FBSyxTQUFTLE9BQU87QUFDOUIsVUFBSSxLQUFLLGNBQWMsR0FBSSxNQUFLLFlBQVksSUFBSTtBQUFBLElBQ2xEO0FBQUEsRUFDRjtBQUFBLEVBRVEsWUFBWSxLQUFvQjtBQUN0QyxTQUFLLFNBQVM7QUFDZCxTQUFLLE1BQU0sVUFBVSxLQUFLO0FBQzFCLFNBQUssTUFBTSxZQUFZLEdBQUc7QUFFMUIsVUFBTSxhQUFhLE1BQU0sS0FBSyxLQUFLLEtBQUssZ0JBQWdCLEtBQUs7QUFDN0QsVUFBTSxVQUFVLE1BQU0sTUFBTSxLQUFLLEtBQUssZ0JBQWdCLEtBQUs7QUFDM0QsU0FBSyxjQUFjO0FBQ25CLFNBQUssV0FBVztBQUVoQixTQUFLLEtBQUssU0FBUyxLQUFLO0FBQ3hCLFNBQUssS0FBSyxTQUFTLE1BQU0sSUFBSTtBQUM3QixnQkFBWSxLQUFLLE1BQU0sS0FBSyxPQUFPO0FBQ25DLFFBQUksT0FBTyxLQUFLLFNBQVMsWUFBWTtBQUNuQyxXQUFLLEtBQUssaUJBQWlCO0FBQUEsSUFDN0I7QUFDQSxTQUFLLGtCQUFrQixLQUFLLElBQUk7QUFFaEMsYUFBUyxlQUFlLGdCQUFnQixHQUFHLFVBQVUsT0FBTyxRQUFRO0FBQ3BFLFVBQU0sS0FBSyxTQUFTLGVBQWUsV0FBVztBQUM5QyxVQUFNLEtBQUssU0FBUyxlQUFlLFNBQVM7QUFDNUMsUUFBSSxJQUFJO0FBQ04sU0FBRyxjQUFjLE1BQU0sWUFBWTtBQUNuQyxTQUFHLE1BQU0sUUFBUSxNQUFNLFlBQVk7QUFBQSxJQUNyQztBQUNBLFFBQUksR0FBSSxJQUFHLGNBQWMsTUFBTSxpREFBNEM7QUFDM0UsVUFBTSxNQUFNLENBQUMsSUFBWSxNQUFjO0FBQ3JDLFlBQU0sSUFBSSxTQUFTLGVBQWUsRUFBRTtBQUNwQyxVQUFJLEVBQUcsR0FBRSxjQUFjO0FBQUEsSUFDekI7QUFDQSxRQUFJLGFBQWEsT0FBTyxLQUFLLFVBQVUsQ0FBQztBQUN4QyxRQUFJLFVBQVUsT0FBTyxLQUFLLGNBQWMsQ0FBQztBQUN6QyxRQUFJLFVBQVUsSUFBSSxLQUFLLE9BQU8sRUFBRTtBQUNoQyxRQUFJLGFBQWEsSUFBSSxLQUFLLFVBQVUsRUFBRTtBQUN0QyxTQUFLLGVBQWU7QUFBQSxFQUN0QjtBQUFBLEVBRVEsYUFBYSxPQUFxQjtBQUN4QyxVQUFNLFFBQVEsd0JBQXdCLEtBQUssZUFBZSxLQUFLLEtBQUssZUFBZSxLQUFLLGFBQWEsQ0FBQztBQUN0RyxVQUFNLFlBQVksS0FBSyxNQUFNLFNBQVMsTUFBTSxVQUFVO0FBQ3RELFNBQUssT0FBTyxNQUFZLGlCQUFVLEtBQUssS0FBSyxPQUFPLEtBQUssV0FBVyxLQUFLLElBQUksR0FBRyxRQUFRLEVBQUUsQ0FBQztBQUMxRixTQUFLLE9BQU8sdUJBQXVCO0FBRW5DLFFBQUksS0FBSyxjQUFjLE1BQU07QUFFM0IsWUFBTSxTQUFTLElBQVUsZUFBUSxLQUFLLEtBQUssR0FBRyxFQUFFLGVBQWUsSUFBVSxlQUFRLEdBQUcsR0FBRyxDQUFDLEdBQUcsS0FBSyxTQUFTO0FBQ3pHLFlBQU0sVUFBVSxLQUFLLFlBQVksTUFBTSxFQUFFLElBQUksTUFBTTtBQUNuRCxXQUFLLE9BQU8sU0FBUyxLQUFLLFNBQVMsS0FBSyxJQUFJLEdBQUcsUUFBUSxDQUFDLENBQUM7QUFDekQsV0FBSyxPQUFPLE9BQU8sS0FBSyxXQUFXO0FBQ25DO0FBQUEsSUFDRjtBQUVBLFVBQU0sT0FBTyxLQUFLLE1BQU0sWUFBWSxPQUFPO0FBQzNDLFVBQU0sVUFBVSxJQUFVO0FBQUEsTUFDeEIsQ0FBQyxLQUFLLElBQUksS0FBSyxTQUFTLElBQUksS0FBSyxJQUFJLEtBQUssV0FBVztBQUFBLE1BQ3JELEtBQUssSUFBSSxLQUFLLFdBQVc7QUFBQSxNQUN6QixDQUFDLEtBQUssSUFBSSxLQUFLLFNBQVMsSUFBSSxLQUFLLElBQUksS0FBSyxXQUFXO0FBQUEsSUFDdkQ7QUFFQSxVQUFNLFVBQVUsS0FBSyxPQUFPLElBQUksT0FBTyxLQUFLLFdBQVc7QUFDdkQsVUFBTSxVQUFVLEtBQUssT0FBTyxJQUFJLE9BQU8sS0FBSyxXQUFXO0FBRXZELFFBQUksS0FBSyxhQUFhO0FBQ3BCLFdBQUssT0FBTyxTQUFTLElBQUksS0FBSyxVQUFVLElBQUksUUFBUSxLQUFLLFVBQVUsSUFBSSxPQUFPLFFBQVEsS0FBSyxVQUFVLENBQUM7QUFDdEcsV0FBSyxPQUFPLE9BQU8sS0FBSyxPQUFPLFNBQVMsTUFBTSxFQUFFLElBQUksT0FBTyxDQUFDO0FBQUEsSUFDOUQsT0FBTztBQUVMLFlBQU0sUUFBUSxJQUFVLGVBQVEsS0FBSyxJQUFJLEtBQUssU0FBUyxHQUFHLEdBQUcsQ0FBQyxLQUFLLElBQUksS0FBSyxTQUFTLENBQUM7QUFDdEYsWUFBTSxPQUFPLEtBQUssTUFBTSxTQUFTLE1BQU07QUFDdkMsWUFBTSxpQkFBaUIsS0FBSyxNQUFNLFNBQVMsT0FBTztBQUNsRCxZQUFNLFFBQVEsSUFBVSxlQUFRLEtBQUssVUFBVSxHQUFHLEtBQUssVUFBVSxJQUFJLE9BQU8sTUFBTSxLQUFLLFVBQVUsQ0FBQztBQUNsRyxZQUFNLFVBQVUsTUFDYixNQUFNLEVBQ04sZ0JBQWdCLFNBQVMsQ0FBQyxJQUFJLEVBQzlCLGdCQUFnQixPQUFPLGNBQWM7QUFDeEMsY0FBUSxJQUFJLEtBQUssSUFBSSxNQUFNLFFBQVEsQ0FBQztBQUNwQyxjQUFRLEtBQUs7QUFDYixjQUFRLEtBQUs7QUFFYixXQUFLLE9BQU8sU0FBUyxLQUFLLFNBQVMsS0FBSyxJQUFJLEdBQUcsUUFBUSxFQUFFLENBQUM7QUFDMUQsWUFBTSxhQUFhLE1BQU0sTUFBTSxFQUFFLGdCQUFnQixTQUFTLEVBQUU7QUFDNUQsV0FBSyxPQUFPLE9BQU8sVUFBVTtBQUFBLElBQy9CO0FBQUEsRUFDRjtBQUFBLEVBRVEsb0JBQTBCO0FBQ2hDLFVBQU0sSUFBSSxPQUFPO0FBQ2pCLFVBQU0sSUFBSSxPQUFPO0FBQ2pCLFVBQU0sT0FBTyxJQUFVLGVBQVE7QUFDL0IsZUFBVyxLQUFLLEtBQUssWUFBWTtBQUMvQixVQUFJLENBQUMsRUFBRSxXQUFXLENBQUMsRUFBRSxNQUFPO0FBQzVCLFdBQUssS0FBSyxFQUFFLFFBQVE7QUFDcEIsV0FBSyxLQUFLLE9BQU8sRUFBRSxJQUFJO0FBQ3ZCLFdBQUssUUFBUSxLQUFLLE1BQU07QUFDeEIsVUFBSSxLQUFLLElBQUksR0FBRztBQUNkLFVBQUUsUUFBUSxNQUFNLFVBQVU7QUFDMUI7QUFBQSxNQUNGO0FBQ0EsUUFBRSxRQUFRLE1BQU0sVUFBVTtBQUMxQixRQUFFLFFBQVEsTUFBTSxPQUFPLElBQUksS0FBSyxJQUFJLE1BQU0sT0FBTyxDQUFDO0FBQ2xELFFBQUUsUUFBUSxNQUFNLE1BQU0sSUFBSSxDQUFDLEtBQUssSUFBSSxNQUFNLE9BQU8sQ0FBQztBQUNsRCxZQUFNLEtBQUssRUFBRSxRQUFRLGNBQThCLFVBQVU7QUFDN0QsVUFBSSxHQUFJLElBQUcsTUFBTSxRQUFRLEdBQUcsS0FBSyxJQUFJLEdBQUksRUFBRSxLQUFLLEVBQUUsUUFBUyxHQUFHLENBQUM7QUFBQSxJQUNqRTtBQUFBLEVBQ0Y7QUFBQSxFQUVRLGNBQWMsT0FBc0IsT0FBZSxLQUFtQjtBQUM1RSxTQUFLLGNBQWM7QUFDbkIsU0FBSyxZQUFZLEtBQUssS0FBSztBQUMzQixTQUFLLFdBQVcsT0FBTyxLQUFLLFdBQVcsSUFBSTtBQUFBLEVBQzdDO0FBQUEsRUFFUSxXQUFXLE9BQWUsS0FBYSxPQUFlLEtBQW1CO0FBQy9FLFVBQU0sSUFBSSxTQUFTLGVBQWUsYUFBYTtBQUMvQyxVQUFNLElBQUksU0FBUyxlQUFlLFlBQVk7QUFDOUMsVUFBTSxJQUFJLFNBQVMsZUFBZSxVQUFVO0FBQzVDLFFBQUksR0FBRztBQUNMLFFBQUUsY0FBYztBQUNoQixRQUFFLE1BQU0sUUFBUTtBQUFBLElBQ2xCO0FBQ0EsUUFBSSxFQUFHLEdBQUUsY0FBYztBQUN2QixPQUFHLFVBQVUsSUFBSSxNQUFNO0FBQ3ZCLFNBQUssa0JBQWtCO0FBQUEsRUFDekI7QUFBQSxFQUVRLGNBQWMsTUFBcUI7QUFDekMsVUFBTSxLQUFLLFNBQVMsZUFBZSxXQUFXO0FBQzlDLFFBQUksQ0FBQyxHQUFJO0FBQ1QsT0FBRyxVQUFVLElBQUksTUFBTTtBQUN2QixPQUFHLFVBQVUsT0FBTyxRQUFRLElBQUk7QUFDaEMsU0FBSyxpQkFBaUI7QUFBQSxFQUN4QjtBQUFBLEVBRVEsYUFBYSxLQUFhLFlBQTJCO0FBQzNELFVBQU0sS0FBSyxTQUFTLGVBQWUsV0FBVztBQUM5QyxRQUFJLENBQUMsR0FBSTtBQUNULFVBQU0sT0FBTyxTQUFTLGNBQWMsS0FBSztBQUN6QyxTQUFLLFlBQVksV0FBVyxhQUFhLE9BQU8sRUFBRTtBQUNsRCxTQUFLLGNBQWM7QUFDbkIsT0FBRyxRQUFRLElBQUk7QUFDZixXQUFPLEdBQUcsU0FBUyxTQUFTLEVBQUcsSUFBRyxrQkFBa0IsT0FBTztBQUFBLEVBQzdEO0FBQUEsRUFFUSxVQUFnQjtBQUN0QixVQUFNLE1BQU0sQ0FBQyxJQUFZLFFBQWdCO0FBQ3ZDLFlBQU0sSUFBSSxTQUFTLGVBQWUsRUFBRTtBQUNwQyxVQUFJLEVBQUcsR0FBRSxjQUFjO0FBQUEsSUFDekI7QUFDQSxVQUFNLFNBQVMsU0FBUyxlQUFlLFNBQVM7QUFDaEQsVUFBTSxVQUFVLFNBQVMsZUFBZSxZQUFZO0FBQ3BELFFBQUksT0FBUSxRQUFPLE1BQU0sUUFBUSxHQUFJLEtBQUssV0FBVyxLQUFLLGNBQWUsR0FBRztBQUM1RSxRQUFJLFFBQVMsU0FBUSxNQUFNLFFBQVEsR0FBSSxLQUFLLGNBQWMsS0FBSyxpQkFBa0IsR0FBRztBQUNwRixRQUFJLFVBQVUsT0FBTyxLQUFLLEtBQUssS0FBSyxRQUFRLENBQUMsQ0FBQztBQUM5QyxRQUFJLGFBQWEsT0FBTyxLQUFLLEtBQUssS0FBSyxXQUFXLENBQUMsQ0FBQztBQUVwRCxVQUFNLFFBQVEsd0JBQXdCLEtBQUssZUFBZSxLQUFLLEtBQUssZUFBZSxLQUFLLGFBQWEsQ0FBQztBQUN0RyxRQUFJLG1CQUFtQixNQUFNLElBQUk7QUFDakMsVUFBTSxTQUFTLFNBQVMsZUFBZSxVQUFVO0FBQ2pELFFBQUksUUFBUTtBQUNWLGFBQU8sWUFBWSxLQUFLLGNBQWMsSUFBSSxpQkFBaUIsR0FBRyxLQUFLLFNBQVMsWUFBWSxLQUFLLFdBQVc7QUFBQSxJQUMxRztBQUVBLFVBQU0sZUFBZSxLQUFLLFdBQVcsT0FBTyxDQUFDLE1BQU0sRUFBRSxTQUFTLEVBQUUsU0FBUyxPQUFPLEVBQUU7QUFDbEYsUUFBSSxnQkFBZ0IsS0FBSyxTQUFTLGFBQWEsZUFBZSxLQUFLLEtBQUssYUFBYSxLQUFLLEtBQUssS0FBSyxZQUFZLENBQUM7QUFDakg7QUFBQSxNQUNFO0FBQUEsTUFDQSxLQUFLLFNBQVMsYUFDVixRQUFRLEtBQUssWUFBWSxxQkFBZ0IsWUFBWSxLQUNyRCxhQUFhLFlBQVksa0JBQWEsS0FBSyxVQUFVO0FBQUEsSUFDM0Q7QUFFQSxRQUFJLEtBQUssY0FBYyxLQUFLLFdBQVcsT0FBTztBQUM1QyxZQUFNLEtBQUssU0FBUyxlQUFlLGNBQWM7QUFDakQsVUFBSSxHQUFJLElBQUcsTUFBTSxRQUFRLEdBQUcsS0FBSyxJQUFJLEdBQUksS0FBSyxXQUFXLEtBQUssS0FBSyxXQUFXLFFBQVMsR0FBRyxDQUFDO0FBQUEsSUFDN0Y7QUFFQSxRQUFJLEtBQUssU0FBUyxTQUFTLEtBQUssU0FBUyxPQUFPO0FBQzlDLFlBQU0sS0FBSyxTQUFTLGVBQWUsaUJBQWlCO0FBQ3BELFVBQUksSUFBSTtBQUNOLGNBQU0sT0FBTztBQUFBLFVBQ1gsRUFBRSxNQUFNLEtBQUssS0FBSyxZQUFZLE9BQU8sS0FBSyxZQUFZLElBQUksS0FBSztBQUFBLFVBQy9ELEdBQUcsS0FBSyxXQUFXLElBQUksQ0FBQyxPQUFPLEVBQUUsTUFBTSxFQUFFLE1BQU0sT0FBTyxFQUFFLE9BQU8sSUFBSSxNQUFNLEVBQUU7QUFBQSxRQUM3RSxFQUNHLEtBQUssQ0FBQyxHQUFHLE1BQU0sRUFBRSxRQUFRLEVBQUUsS0FBSyxFQUNoQyxNQUFNLEdBQUcsQ0FBQztBQUNiLFdBQUcsWUFBWSxLQUNaLElBQUksQ0FBQyxHQUFHLE1BQU0sc0JBQXNCLEVBQUUsS0FBSyxPQUFPLEVBQUUsWUFBWSxJQUFJLENBQUMsSUFBSSxFQUFFLElBQUksZ0JBQWdCLEVBQUUsS0FBSyxlQUFlLEVBQ3JILEtBQUssRUFBRTtBQUFBLE1BQ1o7QUFBQSxJQUNGO0FBQUEsRUFDRjtBQUFBLEVBRVEsaUJBQXVCO0FBQzdCLFFBQUksQ0FBQyxPQUFPLEtBQU07QUFDbEIsV0FBTyxLQUFLLFFBQVE7QUFBQSxNQUNsQixRQUFRLEtBQUs7QUFBQSxNQUNiLE1BQU0sS0FBSztBQUFBLE1BQ1gsT0FBTyxLQUFLO0FBQUEsTUFDWixPQUFPLEtBQUssV0FBVyxJQUFJLElBQUk7QUFBQSxNQUMvQixJQUFJLEtBQUssTUFBTSxLQUFLLFFBQVE7QUFBQSxNQUM1QixPQUFPLEtBQUssTUFBTSxLQUFLLFdBQVc7QUFBQSxNQUNsQyxPQUFPLEtBQUs7QUFBQSxNQUNaLFdBQVcsS0FBSztBQUFBLE1BQ2hCLGtCQUFrQixLQUFLLFdBQVcsT0FBTyxDQUFDLE1BQU0sRUFBRSxTQUFTLEVBQUUsU0FBUyxNQUFNLEVBQUU7QUFBQSxNQUM5RSxZQUFZLENBQUMsRUFBRSxLQUFLLGNBQWMsS0FBSyxXQUFXO0FBQUEsTUFDbEQsUUFBUSxLQUFLLGFBQWEsS0FBSyxNQUFNLEtBQUssV0FBVyxFQUFFLElBQUk7QUFBQSxNQUMzRCxlQUFlLEtBQUssS0FBSztBQUFBLE1BQ3pCLFFBQVEsS0FBSztBQUFBLE1BQ2IsTUFBTSxLQUFLO0FBQUEsTUFDWCxRQUFRO0FBQUEsUUFDTixHQUFHLEtBQUssTUFBTSxLQUFLLFVBQVUsSUFBSSxHQUFHLElBQUk7QUFBQSxRQUN4QyxHQUFHLEtBQUssTUFBTSxLQUFLLFVBQVUsSUFBSSxHQUFHLElBQUk7QUFBQSxRQUN4QyxHQUFHLEtBQUssTUFBTSxLQUFLLFVBQVUsSUFBSSxHQUFHLElBQUk7QUFBQSxNQUMxQztBQUFBLElBQ0Y7QUFBQSxFQUNGO0FBQ0Y7QUFFQSxJQUFNLE9BQU8sSUFBSSxtQkFBbUI7QUFDcEMsS0FBSyxLQUFLLEtBQUs7IiwKICAibmFtZXMiOiBbIlRIUkVFIiwgIm9zYyIsICJUSFJFRSIsICJUSFJFRSIsICJUSFJFRSIsICJUSFJFRSJdCn0K
