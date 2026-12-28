import type { GraphicsQuality, PlayerSaveData, UpgradeStatKey, WeaponId } from '../types';
import {
  getEffectiveWeaponStats,
  getUpgradeCost,
  UPGRADE_LABELS,
  WEAPON_LIST,
  WEAPON_SKINS,
} from '../data/weapons';
import { getPlayerRank, xpForNextLevel } from '../data/progression';

export interface ModalCallbacks {
  onSaveChanged: () => void;
  onSoldierChanged: () => void;
  onSettingsChanged: () => void;
  onUiClick: () => void;
}

export class ModalManager {
  private backdrop = document.getElementById('modal-backdrop')!;
  private titleEl = document.getElementById('modal-title')!;
  private bodyEl = document.getElementById('modal-body')!;
  private selectedWeapon: WeaponId = 'assault_rifle';
  private armoryTab: 'weapons' | 'upgrades' | 'skins' = 'weapons';

  constructor(private save: PlayerSaveData, private cb: ModalCallbacks) {
    document.getElementById('btn-modal-close')?.addEventListener('click', () => {
      this.cb.onUiClick();
      this.close();
    });
  }

  public close(): void {
    this.backdrop.classList.add('hidden');
  }

  public openArmory(): void {
    this.selectedWeapon = this.save.equippedWeapon;
    this.titleEl.textContent = 'TACTICAL ARMORY & UPGRADES';
    this.backdrop.classList.remove('hidden');
    this.renderArmory();
  }

  private renderArmory(): void {
    const wId = this.selectedWeapon;
    const upg = this.save.weaponUpgrades[wId];
    const stats = getEffectiveWeaponStats(wId, upg);

    this.bodyEl.innerHTML = `
      <div class="tabs-row">
        <button class="tab-btn ${this.armoryTab === 'weapons' ? 'active' : ''}" data-atab="weapons">WEAPONS (7)</button>
        <button class="tab-btn ${this.armoryTab === 'upgrades' ? 'active' : ''}" data-atab="upgrades">UPGRADES (LV 1-20)</button>
        <button class="tab-btn ${this.armoryTab === 'skins' ? 'active' : ''}" data-atab="skins">WEAPON SKINS (7)</button>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;font-size:13px;color:var(--muted);">
        <span>Selected: <b style="color:var(--accent)">${stats.name}</b></span>
        <span>Coins: <b style="color:#ffd166">${this.save.coins}</b> | Parts: <b style="color:var(--cyan)">${this.save.parts}</b></span>
      </div>
      <div id="armory-content"></div>
    `;

    this.bodyEl.querySelectorAll<HTMLButtonElement>('[data-atab]').forEach((btn) => {
      btn.onclick = () => {
        this.cb.onUiClick();
        this.armoryTab = btn.dataset.atab as 'weapons' | 'upgrades' | 'skins';
        this.renderArmory();
      };
    });

    const content = this.bodyEl.querySelector('#armory-content')!;

    if (this.armoryTab === 'weapons') {
      const grid = document.createElement('div');
      grid.className = 'armory-grid';
      for (const w of WEAPON_LIST) {
        const unlocked = this.save.unlockedWeapons.includes(w.id);
        const equipped = this.save.equippedWeapon === w.id;
        const eff = getEffectiveWeaponStats(w.id, this.save.weaponUpgrades[w.id]);
        const card = document.createElement('div');
        card.className = `item-card ${this.selectedWeapon === w.id ? 'selected' : ''}`;
        card.innerHTML = `
          <div class="it-title">${w.name}</div>
          <div class="it-sub">DMG ${eff.damage} • RPM ${Math.round(eff.fireRate * 60)} • MAG ${eff.magSize}</div>
          <div class="stat-row"><span>DMG</span><div class="stat-bar"><div class="stat-fill" style="width:${Math.min(100, eff.damage)}%"></div></div></div>
          <div class="stat-row"><span>ROF</span><div class="stat-bar"><div class="stat-fill" style="width:${Math.min(100, eff.fireRate * 6.5)}%"></div></div></div>
          <button class="btn-nav" style="margin-top:4px;border-color:${equipped ? 'var(--green)' : 'var(--accent)'}">
            ${equipped ? 'EQUIPPED' : unlocked ? 'EQUIP' : `UNLOCK (${w.unlockCost} C)`}
          </button>
        `;
        card.onclick = () => {
          this.selectedWeapon = w.id;
          this.renderArmory();
        };
        card.querySelector('button')!.onclick = (e) => {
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
    } else if (this.armoryTab === 'upgrades') {
      const grid = document.createElement('div');
      grid.className = 'upgrade-grid';
      const keys = Object.keys(UPGRADE_LABELS) as UpgradeStatKey[];
      for (const key of keys) {
        const lvl = upg[key] || 1;
        const cost = getUpgradeCost(lvl);
        const maxed = lvl >= 20;
        const canAfford = !maxed && this.save.coins >= cost.coins && this.save.parts >= cost.parts;
        const card = document.createElement('div');
        card.className = 'item-card';
        card.innerHTML = `
          <div class="stat-row"><b>${UPGRADE_LABELS[key]}</b><span style="color:var(--accent)">LV ${lvl}/20</span></div>
          <div class="stat-bar"><div class="stat-fill" style="width:${(lvl / 20) * 100}%"></div></div>
          <button class="btn-nav" ${maxed ? 'disabled' : ''} style="margin-top:4px;opacity:${canAfford || maxed ? 1 : 0.55}">
            ${maxed ? 'MAX LEVEL' : `UPGRADE (${cost.coins}C + ${cost.parts}P)`}
          </button>
        `;
        card.querySelector('button')!.onclick = () => {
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
      const grid = document.createElement('div');
      grid.className = 'armory-grid';
      for (const skin of WEAPON_SKINS) {
        const owned = this.save.unlockedSkins.includes(skin.id);
        const active = this.save.weaponSkins[wId] === skin.id;
        const hex = '#' + skin.color.toString(16).padStart(6, '0');
        const card = document.createElement('div');
        card.className = `item-card ${active ? 'selected' : ''}`;
        card.innerHTML = `
          <div style="height:26px;border-radius:5px;background:${hex};border:1px solid rgba(255,255,255,0.2)"></div>
          <div class="it-title">${skin.name}</div>
          <button class="btn-nav">${active ? 'APPLIED' : owned ? 'APPLY' : `BUY (${skin.cost} C)`}</button>
        `;
        card.querySelector('button')!.onclick = () => {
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

  public openSoldier(): void {
    this.titleEl.textContent = '3D STICKMAN CUSTOMIZATION';
    this.backdrop.classList.remove('hidden');
    const bodyColors = [
      { name: 'Gloss Black', hex: 0x111318 },
      { name: 'Stealth Navy', hex: 0x16243b },
      { name: 'Crimson Ops', hex: 0x451218 },
      { name: 'Carbon Silver', hex: 0x3b424d },
      { name: 'Arctic White', hex: 0xd8e0eb },
    ];
    const helmetColors = [
      { name: 'UN Blue', hex: 0x2f6cb0 },
      { name: 'Olive Drab', hex: 0x4b5d3b },
      { name: 'Spec-Ops Black', hex: 0x1b2028 },
      { name: 'Desert Tan', hex: 0xc2a26b },
      { name: 'Crimson Gold', hex: 0xc92a2a },
    ];

    this.bodyEl.innerHTML = `
      <div class="item-card">
        <div class="it-title">HELMET & ARMOR</div>
        <div class="tabs-row">
          <button class="tab-btn ${this.save.soldier.helmetStyle === 'none' ? 'active' : ''}" data-helm="none">NO HELMET</button>
          <button class="tab-btn ${this.save.soldier.helmetStyle === 'tactical' ? 'active' : ''}" data-helm="tactical">TACTICAL HELMET</button>
          <button class="tab-btn ${this.save.soldier.helmetStyle === 'heavy' ? 'active' : ''}" data-helm="heavy">HEAVY TITAN HELMET</button>
          <button class="tab-btn ${this.save.soldier.hasVest ? 'active' : ''}" id="btn-vest-toggle">VEST: ${this.save.soldier.hasVest ? 'ON' : 'OFF'}</button>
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

    this.bodyEl.querySelectorAll<HTMLButtonElement>('[data-helm]').forEach((b) => {
      b.onclick = () => {
        this.cb.onUiClick();
        this.save.soldier.helmetStyle = b.dataset.helm as 'none' | 'tactical' | 'heavy';
        this.cb.onSaveChanged();
        this.cb.onSoldierChanged();
        this.openSoldier();
      };
    });

    this.bodyEl.querySelector<HTMLButtonElement>('#btn-vest-toggle')!.onclick = () => {
      this.cb.onUiClick();
      this.save.soldier.hasVest = !this.save.soldier.hasVest;
      this.cb.onSaveChanged();
      this.cb.onSoldierChanged();
      this.openSoldier();
    };

    const bcWrap = this.bodyEl.querySelector('#body-colors')!;
    for (const c of bodyColors) {
      const btn = document.createElement('button');
      btn.className = `tab-btn ${this.save.soldier.bodyColor === c.hex ? 'active' : ''}`;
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

    const hcWrap = this.bodyEl.querySelector('#helmet-colors')!;
    for (const c of helmetColors) {
      const btn = document.createElement('button');
      btn.className = `tab-btn ${this.save.soldier.helmetColor === c.hex ? 'active' : ''}`;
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

  public openProfile(): void {
    this.titleEl.textContent = 'OPERATIVE PROFILE & DAILY REWARDS';
    this.backdrop.classList.remove('hidden');
    const needXp = xpForNextLevel(this.save.level);
    const pct = Math.min(100, Math.round((this.save.xp / needXp) * 100));
    const today = new Date().toISOString().slice(0, 10);
    const canClaim = this.save.lastDailyClaim !== today;

    this.bodyEl.innerHTML = `
      <div class="armory-grid">
        <div class="item-card">
          <div class="it-sub">CALLSIGN & ID</div>
          <div class="it-title">${this.save.playerName}</div>
          <div class="it-sub">${this.save.playerId} • ${getPlayerRank(this.save.level)}</div>
        </div>
        <div class="item-card">
          <div class="it-sub">LEVEL ${this.save.level} PROGRESS</div>
          <div class="it-title">${this.save.xp} / ${needXp} XP</div>
          <div class="stat-bar"><div class="stat-fill" style="width:${pct}%"></div></div>
        </div>
        <div class="item-card">
          <div class="it-sub">COMBAT RECORD</div>
          <div class="it-title">${this.save.totalKills} KILLS</div>
          <div class="it-sub">${this.save.totalHeadshots} Headshots • ${this.save.bossVictories} Boss Wins</div>
        </div>
        <div class="item-card">
          <div class="it-sub">DAILY SUPPLY DROP (STREAK ${this.save.dailyStreak})</div>
          <div class="it-title">+150 COINS & +8 PARTS</div>
          <button id="btn-claim-daily" class="btn-nav" ${canClaim ? '' : 'disabled'}>
            ${canClaim ? 'CLAIM DAILY REWARD' : 'CLAIMED TODAY'}
          </button>
        </div>
      </div>
    `;

    this.bodyEl.querySelector<HTMLButtonElement>('#btn-claim-daily')!.onclick = () => {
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

  public openSettings(): void {
    this.titleEl.textContent = 'SYSTEM & GRAPHICS SETTINGS';
    this.backdrop.classList.remove('hidden');
    const s = this.save.settings;

    this.bodyEl.innerHTML = `
      <div class="item-card">
        <div class="it-title">GRAPHICS QUALITY</div>
        <div class="tabs-row">
          ${(['low', 'medium', 'high', 'ultra'] as GraphicsQuality[])
            .map((q) => `<button class="tab-btn ${s.graphics === q ? 'active' : ''}" data-gfx="${q}">${q.toUpperCase()}</button>`)
            .join('')}
        </div>
      </div>
      <div class="item-card">
        <div class="it-title">TARGET FPS CAP</div>
        <div class="tabs-row">
          ${([30, 60, 90] as const)
            .map((f) => `<button class="tab-btn ${s.fpsCap === f ? 'active' : ''}" data-fps="${f}">${f} FPS</button>`)
            .join('')}
        </div>
      </div>
      <div class="item-card">
        <div class="stat-row"><span>MUSIC VOLUME</span><span>${Math.round(s.bgmVolume * 100)}%</span></div>
        <input id="set-bgm" type="range" min="0" max="1" step="0.05" value="${s.bgmVolume}">
        <div class="stat-row"><span>SFX VOLUME</span><span>${Math.round(s.sfxVolume * 100)}%</span></div>
        <input id="set-sfx" type="range" min="0" max="1" step="0.05" value="${s.sfxVolume}">
        <div class="stat-row"><span>AIM SENSITIVITY</span><span>${s.sensitivity.toFixed(1)}x</span></div>
        <input id="set-sens" type="range" min="0.4" max="2.2" step="0.1" value="${s.sensitivity}">
        <button id="set-vib" class="tab-btn ${s.vibration ? 'active' : ''}" style="margin-top:6px;">HAPTIC VIBRATION: ${s.vibration ? 'ON' : 'OFF'}</button>
      </div>
    `;

    this.bodyEl.querySelectorAll<HTMLButtonElement>('[data-gfx]').forEach((b) => {
      b.onclick = () => {
        this.cb.onUiClick();
        s.graphics = b.dataset.gfx as GraphicsQuality;
        this.cb.onSaveChanged();
        this.cb.onSettingsChanged();
        this.openSettings();
      };
    });
    this.bodyEl.querySelectorAll<HTMLButtonElement>('[data-fps]').forEach((b) => {
      b.onclick = () => {
        this.cb.onUiClick();
        s.fpsCap = Number(b.dataset.fps) as 30 | 60 | 90;
        this.cb.onSaveChanged();
        this.cb.onSettingsChanged();
        this.openSettings();
      };
    });
    this.bodyEl.querySelector<HTMLInputElement>('#set-bgm')!.oninput = (e) => {
      s.bgmVolume = Number((e.target as HTMLInputElement).value);
      this.cb.onSettingsChanged();
      this.cb.onSaveChanged();
    };
    this.bodyEl.querySelector<HTMLInputElement>('#set-sfx')!.oninput = (e) => {
      s.sfxVolume = Number((e.target as HTMLInputElement).value);
      this.cb.onSettingsChanged();
      this.cb.onSaveChanged();
    };
    this.bodyEl.querySelector<HTMLInputElement>('#set-sens')!.oninput = (e) => {
      s.sensitivity = Number((e.target as HTMLInputElement).value);
      this.cb.onSettingsChanged();
      this.cb.onSaveChanged();
    };
    this.bodyEl.querySelector<HTMLButtonElement>('#set-vib')!.onclick = () => {
      s.vibration = !s.vibration;
      this.cb.onSaveChanged();
      this.openSettings();
    };
  }
}
