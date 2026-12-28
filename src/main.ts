import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { registerAutoSave } from '@pillowfort/web-kit/platform';

import type { EnemyArchetype, GameMode, GameScreen, HitZone, PlayerSaveData, WeaponId } from './types';
import { MAPS } from './data/maps';
import { getEffectiveWeaponStats, WEAPON_LIST } from './data/weapons';
import {
  addPlayerXp,
  getBossForLevel,
  loadPlayerSave,
  persistPlayerSave,
} from './data/progression';
import { SoundEngine } from './systems/audio';
import { AssetLibrary } from './systems/assets';
import { StickmanRig } from './systems/stickman';
import { VfxSystem } from './systems/vfx';
import { ArenaBuilder } from './systems/arena';
import { InputController } from './systems/input';
import {
  type Combatant,
  createBossCombatant,
  createEnemyCombatant,
  getAnimStateForCombatant,
} from './systems/combatants';
import { ModalManager } from './ui/modals';

const ALLY_NAMES = ['ALPHA-2', 'VIPER-4', 'GHOST-7', 'HAWK-9'];
const BOT_NAMES = ['DRAKE', 'KNOX', 'REAPER', 'VOLT', 'BLAZE', 'SHADOW', 'APEX'];

class StickmanStrikeGame {
  private canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
  private renderer!: THREE.WebGLRenderer;
  private composer!: EffectComposer;
  private bloomPass!: UnrealBloomPass;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.12, 320);
  private timer = new THREE.Timer();
  private raycaster = new THREE.Raycaster();

  private sound = new SoundEngine();
  private assets = new AssetLibrary();
  private arena!: ArenaBuilder;
  private vfx!: VfxSystem;
  private input!: InputController;
  private modals!: ModalManager;
  private save!: PlayerSaveData;

  // Game state
  private screen: GameScreen = 'title';
  private mode: GameMode = 'campaign';
  private selectedMapIndex = 0;
  private paused = false;
  private elapsed = 0;

  // Player state
  private playerRig!: StickmanRig;
  private playerPos = new THREE.Vector3(0, 0, 20);
  private playerVel = new THREE.Vector3();
  private playerYaw = 0;
  private playerPitch = 0;
  private playerGrounded = true;
  private playerHp = 100;
  private playerMaxHp = 100;
  private playerArmor = 100;
  private playerMaxArmor = 100;
  private playerSlowTimer = 0;
  private firstPerson = false;

  // Weapon runtime state
  private currentWeapon: WeaponId = 'assault_rifle';
  private ammoInMag = 30;
  private ammoReserve = 150;
  private fireCooldown = 0;
  private reloadTimer = 0;
  private camShake = 0;
  private hitmarkerTimer = 0;
  private dmgVignette = 0;

  // Cinematic Slow-Motion state
  private timeScale = 1.0;
  private slowMoTimer = 0;
  private slowMoFocus = new THREE.Vector3();
  private cineBannerTimer = 0;

  // Match state
  private combatants: Combatant[] = [];
  private matchKills = 0;
  private matchHeadshots = 0;
  private matchScore = 0;
  private matchXp = 0;
  private matchCoins = 0;
  private survivalWave = 1;
  private waveSpawnTimer = 0;
  private bossEntity: Combatant | null = null;
  private lastHudSync = 0;

  public async boot(): Promise<void> {
    this.setLoadProgress(10, 'LOADING OPERATIVE PROFILE...');
    this.save = await loadPlayerSave();
    this.currentWeapon = this.save.equippedWeapon;

    // Renderer setup
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    const w = window.innerWidth || 1280;
    const h = window.innerHeight || 720;
    this.renderer.setSize(w, h);
    this.applyGraphicsSettings();

    // Post-processing composer (selective bloom)
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(w * 0.5, h * 0.5), 0.28, 0.4, 0.88);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    // Assets & Audio
    await Promise.all([
      this.assets.loadAll((p, m) => this.setLoadProgress(p, m)),
      this.sound.preload(),
    ]);
    this.sound.setVolumes(this.save.settings.bgmVolume, this.save.settings.sfxVolume);

    // Core systems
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
      },
    });

    // Build initial menu arena & hero stickman
    this.arena.buildMap(MAPS[this.selectedMapIndex]);
    this.rebuildPlayerRig();

    // Async WebGL2 shader warm-up behind loading gate
    this.setLoadProgress(88, 'COMPILING SHADERS...');
    await this.warmupShaders();
    this.setLoadProgress(100, 'READY FOR DEPLOYMENT');

    this.bindUiEvents();
    this.setupLifecycleAndDebugHandle();
    this.enterTitleScreen();

    // Remove loading gate
    const gate = document.getElementById('loading-gate');
    if (gate) {
      gate.setAttribute('data-gate', 'ready');
      gate.classList.add('hidden');
    }

    requestAnimationFrame((t) => this.loop(t));
  }

  private setLoadProgress(pct: number, text: string): void {
    const bar = document.getElementById('load-bar-fill');
    const st = document.getElementById('load-status');
    if (bar) bar.style.width = `${pct}%`;
    if (st) st.textContent = text;
  }

  private async warmupShaders(): Promise<void> {
    const staging = new THREE.Group();
    for (const o of this.vfx.warmupObjects) staging.add(o);
    this.scene.add(staging);
    try {
      await this.renderer.compileAsync(this.scene, this.camera);
      this.composer.render();
      await new Promise<void>((r) => requestAnimationFrame(() => r()));
    } finally {
      for (const o of [...staging.children]) staging.remove(o);
      this.scene.remove(staging);
    }
  }

  private applyGraphicsSettings(): void {
    const q = this.save.settings.graphics;
    const maxDpr = q === 'low' ? 1.0 : q === 'medium' ? 1.25 : q === 'high' ? 1.5 : 2.0;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    this.renderer.shadowMap.enabled = q !== 'low';
    if (this.bloomPass) {
      this.bloomPass.enabled = q !== 'low';
      this.bloomPass.strength = q === 'ultra' ? 0.34 : 0.26;
    }
  }

  private rebuildPlayerRig(): void {
    if (this.playerRig) {
      this.scene.remove(this.playerRig.root);
    }
    this.playerRig = new StickmanRig({
      entityId: 'player',
      cosmetic: this.save.soldier,
      assets: this.assets,
    });
    this.currentWeapon = this.save.equippedWeapon;
    this.playerRig.equipWeapon(this.currentWeapon, this.save.weaponSkins[this.currentWeapon]);
    this.playerRig.root.position.copy(this.playerPos);
    this.scene.add(this.playerRig.root);
  }

  private bindUiEvents(): void {
    const unlockAudio = () => {
      this.sound.unlock();
      this.sound.playBgm(this.screen === 'playing' ? 'combat' : 'menu');
    };
    window.addEventListener('pointerdown', unlockAudio, { once: true });

    document.getElementById('btn-play')?.addEventListener('click', () => {
      unlockAudio();
      this.sound.playUiClick();
      this.startMatch(this.mode);
    });

    document.querySelectorAll<HTMLButtonElement>('.btn-tac[data-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        unlockAudio();
        this.sound.playUiClick();
        this.mode = btn.dataset.mode as GameMode;
        document.querySelectorAll('.btn-tac[data-mode]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        if (this.mode === 'boss' || this.mode === 'coop_boss') {
          this.selectedMapIndex = MAPS.length - 1;
        }
        this.updateBriefingCard();
      });
    });

    document.getElementById('btn-map-prev')?.addEventListener('click', () => {
      this.sound.unlock();
      this.sound.playUiClick();
      this.selectedMapIndex = (this.selectedMapIndex - 1 + MAPS.length) % MAPS.length;
      this.arena.buildMap(MAPS[this.selectedMapIndex]);
      this.updateBriefingCard();
    });
    document.getElementById('btn-map-next')?.addEventListener('click', () => {
      this.sound.unlock();
      this.sound.playUiClick();
      this.selectedMapIndex = (this.selectedMapIndex + 1) % MAPS.length;
      this.arena.buildMap(MAPS[this.selectedMapIndex]);
      this.updateBriefingCard();
    });

    document.getElementById('btn-armory')?.addEventListener('click', () => {
      unlockAudio();
      this.sound.playUiClick();
      this.modals.openArmory();
    });
    document.getElementById('btn-soldier')?.addEventListener('click', () => {
      unlockAudio();
      this.sound.playUiClick();
      this.modals.openSoldier();
    });
    document.getElementById('btn-profile')?.addEventListener('click', () => {
      unlockAudio();
      this.sound.playUiClick();
      this.modals.openProfile();
    });
    document.getElementById('btn-settings')?.addEventListener('click', () => {
      unlockAudio();
      this.sound.playUiClick();
      this.modals.openSettings();
    });

    document.getElementById('btn-cam-toggle')?.addEventListener('click', () => {
      this.sound.playUiClick();
      this.toggleCameraView();
    });
    document.getElementById('btn-mute')?.addEventListener('click', () => {
      const muted = this.sound.toggleMute();
      const b = document.getElementById('btn-mute');
      if (b) b.textContent = muted ? 'MUTE' : 'SFX';
    });
    document.getElementById('btn-pause')?.addEventListener('click', () => {
      this.sound.playUiClick();
      this.enterTitleScreen();
    });

    document.getElementById('btn-res-next')?.addEventListener('click', () => {
      this.sound.playUiClick();
      this.startMatch(this.mode);
    });
    document.getElementById('btn-res-menu')?.addEventListener('click', () => {
      this.sound.playUiClick();
      this.enterTitleScreen();
    });
  }

  private toggleCameraView(): void {
    this.firstPerson = !this.firstPerson;
    this.playerRig.root.visible = !this.firstPerson;
    const b = document.getElementById('btn-cam-toggle');
    if (b) b.textContent = this.firstPerson ? '1P' : '3P';
  }

  private setupLifecycleAndDebugHandle(): void {
    const onResize = () => {
      const w = window.innerWidth || 1280;
      const h = window.innerHeight || 720;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
      this.composer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    this.canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.paused = true;
    });
    this.canvas.addEventListener('webglcontextrestored', () => {
      this.paused = false;
    });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.paused = true;
      } else {
        this.paused = false;
        this.timer.reset();
      }
    });

    registerAutoSave(() => ({ stickman_strike_save_v1: this.save }), { intervalMs: 12000 });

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
        player: { x: 0, y: 0, z: 20 },
      },
      sim: (seconds: number) => {
        const step = 1 / 60;
        const steps = Math.max(1, Math.round(seconds / step));
        for (let i = 0; i < steps; i++) {
          this.stepSimulation(step);
        }
        this.syncDebugState();
      },
      pause: () => (this.paused = true),
      resume: () => (this.paused = false),
      startMode: (m: GameMode) => this.startMatch(m),
    };
  }

  private enterTitleScreen(): void {
    this.screen = 'title';
    this.input.setActive(false);
    this.clearCombatants();
    this.firstPerson = false;
    this.playerRig.root.visible = true;
    this.playerPos.set(0.35, 0, 10.5);
    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.root.rotation.set(0, Math.PI - 0.35, 0);

    document.getElementById('menu-screen')?.classList.remove('hidden');
    document.getElementById('hud-screen')?.classList.add('hidden');
    document.getElementById('results-screen')?.classList.add('hidden');
    this.sound.playBgm('menu');
    this.refreshMenuStats();
    this.updateBriefingCard();
    this.syncDebugState();
  }

  private refreshMenuStats(): void {
    const el = (id: string, v: string | number) => {
      const n = document.getElementById(id);
      if (n) n.textContent = String(v);
    };
    el('m-lvl', this.save.level);
    el('m-coins', this.save.coins);
    el('m-parts', this.save.parts);
    el('m-camp-sub', `Level ${this.save.campaignLevel} - Ops`);
  }

  private updateBriefingCard(): void {
    const map = MAPS[this.selectedMapIndex];
    const modeNames: Record<GameMode, [string, string]> = {
      campaign: [
        `CAMPAIGN LEVEL ${this.save.campaignLevel}`,
        this.save.campaignLevel % 5 === 0
          ? 'BOSS MILESTONE! Eliminate the Giant Boss and its guards.'
          : 'Eliminate hostile stickman squad. Headshots trigger slow-mo!',
      ],
      boss: ['DIRECT BOSS ASSAULT', 'Face a towering Giant Boss with multi-phase attacks.'],
      tdm: ['TEAM DEATHMATCH (4v4)', 'Fight alongside tactical allies. First team to 20 kills wins.'],
      ffa: ['FREE FOR ALL SKIRMISH', 'Every stickman for themselves. Reach 15 kills to win!'],
      coop_boss: ['CO-OP TITAN RAID', 'Team up with 3 AI allies to bring down a Giant Titan Boss!'],
      survival: ['ENDLESS SURVIVAL', 'Hold out against escalating waves and mini-bosses.'],
    };
    const [t, d] = modeNames[this.mode];
    const mEl = document.getElementById('brief-mode');
    const dEl = document.getElementById('brief-desc');
    const mpEl = document.getElementById('brief-map');
    if (mEl) mEl.textContent = t;
    if (dEl) dEl.textContent = d;
    if (mpEl) mpEl.textContent = map.name;
  }

  public startMatch(mode: GameMode): void {
    this.mode = mode;
    this.screen = 'playing';
    this.modals.close();
    this.clearCombatants();

    const map = MAPS[this.selectedMapIndex];
    this.arena.buildMap(map);

    // Reset player with unobstructed sightline toward center/north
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
    this.timeScale = 1.0;
    this.slowMoTimer = 0;
    this.bossEntity = null;

    this.equipPlayerWeapon(this.save.equippedWeapon);

    document.getElementById('menu-screen')?.classList.add('hidden');
    document.getElementById('results-screen')?.classList.add('hidden');
    document.getElementById('hud-screen')?.classList.remove('hidden');
    document.getElementById('boss-bar-wrap')?.classList.add('hidden');
    document.getElementById('scoreboard-mini')?.classList.toggle('hidden', mode !== 'tdm' && mode !== 'ffa');
    const kf = document.getElementById('kill-feed');
    if (kf) kf.innerHTML = '';

    this.spawnInitialCombatants();
    this.input.setActive(true);
    this.sound.playBgm('combat');
    this.syncHud();
    this.syncDebugState();
  }

  private equipPlayerWeapon(id: WeaponId): void {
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

  private spawnInitialCombatants(): void {
    const lvl = this.save.campaignLevel;
    const spawns = this.arena.spawnPoints;

    const pickArchetype = (idx: number): EnemyArchetype => {
      if (lvl <= 3) return idx % 3 === 0 ? 'fast' : 'normal';
      if (lvl <= 10) return (['normal', 'fast', 'armored', 'sniper'] as EnemyArchetype[])[idx % 4];
      return (['fast', 'armored', 'sniper', 'heavy', 'elite', 'commander'] as EnemyArchetype[])[idx % 6];
    };

    if (this.mode === 'campaign') {
      const isBossLevel = lvl % 5 === 0;
      const count = isBossLevel ? 4 : Math.min(10, 5 + Math.floor(lvl * 0.6));
      for (let i = 0; i < count; i++) {
        const sp = spawns[i % spawns.length].clone();
        sp.x += (Math.random() - 0.5) * 4;
        this.addCombatant(createEnemyCombatant(`enemy_${i}`, pickArchetype(i), sp, lvl, 'enemy', this.assets));
      }
      if (isBossLevel) {
        this.spawnBoss(lvl);
      }
    } else if (this.mode === 'boss') {
      this.spawnBoss(Math.max(5, Math.ceil(lvl / 5) * 5));
      for (let i = 0; i < 3; i++) {
        this.addCombatant(createEnemyCombatant(`guard_${i}`, 'armored', spawns[i % spawns.length].clone(), lvl, 'enemy', this.assets));
      }
    } else if (this.mode === 'coop_boss') {
      const bossLvl = Math.max(10, Math.ceil(lvl / 5) * 5);
      this.spawnBoss(bossLvl);
      for (let i = 0; i < 3; i++) {
        const allyPos = new THREE.Vector3(-6 + i * 6, 0, this.arena.arenaHalfSize - 14);
        this.addCombatant(createEnemyCombatant(`ally_${i}`, 'elite', allyPos, lvl, 'ally', this.assets, ALLY_NAMES[i]));
      }
    } else if (this.mode === 'tdm') {
      for (let i = 0; i < 3; i++) {
        const allyPos = new THREE.Vector3(-6 + i * 6, 0, this.arena.arenaHalfSize - 14);
        this.addCombatant(createEnemyCombatant(`ally_${i}`, 'normal', allyPos, lvl, 'ally', this.assets, ALLY_NAMES[i]));
      }
      for (let i = 0; i < 4; i++) {
        this.addCombatant(createEnemyCombatant(`opp_${i}`, pickArchetype(i), spawns[i % spawns.length].clone(), lvl, 'enemy', this.assets, BOT_NAMES[i]));
      }
    } else if (this.mode === 'ffa') {
      for (let i = 0; i < 7; i++) {
        this.addCombatant(createEnemyCombatant(`ffa_${i}`, pickArchetype(i), spawns[i % spawns.length].clone(), lvl, 'ffa', this.assets, BOT_NAMES[i % BOT_NAMES.length]));
      }
    } else if (this.mode === 'survival') {
      this.spawnSurvivalWave();
    }
  }

  private spawnSurvivalWave(): void {
    const count = 4 + this.survivalWave * 2;
    const spawns = this.arena.spawnPoints;
    const pool: EnemyArchetype[] = ['normal', 'fast', 'armored', 'sniper', 'heavy', 'elite'];
    for (let i = 0; i < Math.min(count, 10); i++) {
      const arch = pool[Math.min(pool.length - 1, Math.floor(Math.random() * (1 + this.survivalWave)))];
      const sp = spawns[i % spawns.length].clone();
      sp.x += (Math.random() - 0.5) * 5;
      this.addCombatant(createEnemyCombatant(`w${this.survivalWave}_${i}`, arch, sp, this.survivalWave, 'enemy', this.assets));
    }
    if (this.survivalWave % 3 === 0) {
      this.spawnBoss(this.survivalWave * 5);
    }
    this.showBanner(`WAVE ${this.survivalWave}`, 'SURVIVE THE ASSAULT', '#34d8ff', 1.6);
  }

  private spawnBoss(level: number): void {
    const info = getBossForLevel(level);
    const boss = createBossCombatant('boss_main', info, new THREE.Vector3(0, 0, -14), this.assets);
    this.addCombatant(boss);
    this.bossEntity = boss;
    this.sound.playBossRoar();
    const wrap = document.getElementById('boss-bar-wrap');
    const nameEl = document.getElementById('boss-name');
    if (wrap) wrap.classList.remove('hidden');
    if (nameEl) nameEl.textContent = info.name;
    this.showBanner('BOSS DETECTED', info.name, '#ff3b47', 2.2);
  }

  private addCombatant(c: Combatant): void {
    this.scene.add(c.rig.root);
    const container = document.getElementById('world-labels');
    if (container && !c.isBoss) {
      const el = document.createElement('div');
      el.className = 'w-label';
      el.innerHTML = `<div class="w-name" style="color:${c.team === 'ally' ? '#64f59b' : '#ff9aa2'}">${c.name}</div><div class="w-hp-bg"><div class="w-hp-fg ${c.team === 'ally' ? 'ally' : ''}"></div></div>`;
      container.appendChild(el);
      c.labelEl = el;
    }
    this.combatants.push(c);
  }

  private clearCombatants(): void {
    for (const c of this.combatants) {
      this.scene.remove(c.rig.root);
      c.labelEl?.remove();
    }
    this.combatants.length = 0;
    this.bossEntity = null;
  }

  private loop(nowMs: number): void {
    requestAnimationFrame((t) => this.loop(t));
    this.timer.update(nowMs);
    const rawDt = Math.min(this.timer.getDelta(), 0.05);
    if (this.paused) return;

    this.stepSimulation(rawDt);
    this.composer.render();
  }

  private stepSimulation(rawDt: number): void {
    this.elapsed += rawDt;

    if (this.screen === 'title') {
      // Hero showcase camera facing the animated 3D Stickman on Main Menu
      this.playerRig.updateAnimation(rawDt, 'idle', 0, 0);
      this.playerRig.root.rotation.y = Math.PI - 0.35 + Math.sin(this.elapsed * 0.5) * 0.28;
      const camX = this.playerPos.x + 0.9 + Math.sin(this.elapsed * 0.35) * 0.35;
      const camZ = this.playerPos.z + 3.2;
      this.camera.position.set(camX, 1.42, camZ);
      this.camera.lookAt(this.playerPos.x - 0.35, 1.05, this.playerPos.z);
      this.arena.update(rawDt, this.elapsed);
      return;
    }

    if (this.screen !== 'playing') return;

    // Cinematic slow-motion time scaling
    if (this.slowMoTimer > 0) {
      this.slowMoTimer -= rawDt;
      this.timeScale = THREE.MathUtils.lerp(this.timeScale, 0.22, Math.min(1, rawDt * 18));
    } else {
      this.timeScale = THREE.MathUtils.lerp(this.timeScale, 1.0, Math.min(1, rawDt * 8));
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
        document.getElementById('cine-banner')?.classList.remove('show');
      }
    }
    if (this.hitmarkerTimer > 0) {
      this.hitmarkerTimer -= rawDt;
      if (this.hitmarkerTimer <= 0) {
        document.getElementById('hitmarker')?.classList.remove('show', 'crit');
      }
    }
    if (this.dmgVignette > 0) {
      this.dmgVignette = Math.max(0, this.dmgVignette - rawDt * 2.2);
      const dv = document.getElementById('damage-vignette');
      if (dv) dv.style.opacity = String(this.dmgVignette);
    }

    // Check match victory / wave progression
    this.checkMatchRules(dt);

    if (this.elapsed - this.lastHudSync > 0.08) {
      this.lastHudSync = this.elapsed;
      this.syncHud();
      this.syncDebugState();
    }
  }

  private updatePlayer(dt: number, rawDt: number): void {
    this.input.poll();
    const look = this.input.consumeLook();
    const aimSlow = this.input.aiming ? 0.55 : 1.0;
    this.playerYaw -= look.dx * aimSlow;
    this.playerPitch = THREE.MathUtils.clamp(this.playerPitch - look.dy * aimSlow, -0.75, 0.72);

    if (this.input.toggleCamRequested) {
      this.input.toggleCamRequested = false;
      this.toggleCameraView();
    }

    // Weapon switching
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

    // Movement
    if (this.playerSlowTimer > 0) this.playerSlowTimer -= dt;
    const baseSpeed = this.input.crouching ? 4.0 : this.input.sprinting && !this.input.aiming ? 9.8 : 6.6;
    const speed = baseSpeed * (this.playerSlowTimer > 0 ? 0.65 : 1.0);

    const forward = new THREE.Vector3(-Math.sin(this.playerYaw), 0, -Math.cos(this.playerYaw));
    const right = new THREE.Vector3(Math.cos(this.playerYaw), 0, -Math.sin(this.playerYaw));
    const moveDir = new THREE.Vector3()
      .addScaledVector(forward, -this.input.moveZ)
      .addScaledVector(right, this.input.moveX);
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

    // Pickup medkits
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

    // Reloading & Firing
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

    // Update stickman rig transform & animation
    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.root.rotation.y = this.playerYaw;
    const animState = !this.playerGrounded
      ? 'jump'
      : this.reloadTimer > 0
      ? 'reload'
      : this.input.crouching
      ? 'crouch'
      : moveMag > 0.1
      ? this.input.sprinting
        ? 'sprint'
        : 'run'
      : 'idle';
    this.playerRig.updateAnimation(dt, animState, moveMag, this.playerPitch);

    // Keep shadow frustum centered near player
    this.arena.sunLight.position.set(this.playerPos.x + 26, 42, this.playerPos.z + 22);
    this.arena.sunLight.target.position.copy(this.playerPos);

    // Sniper scope & crosshair UI
    const ch = document.getElementById('crosshair');
    ch?.classList.toggle('aiming', this.input.aiming);
    const scope = document.getElementById('scope-overlay');
    scope?.classList.toggle('hidden', !(this.input.aiming && stats.isSniper));

    this.camShake = Math.max(0, this.camShake - rawDt * 4.5);
  }

  private firePlayerWeapon(stats: ReturnType<typeof getEffectiveWeaponStats>): void {
    this.ammoInMag -= 1;
    this.fireCooldown = 1 / stats.fireRate;
    this.playerRig.triggerRecoil(stats.recoil * 9);
    this.camShake = Math.min(0.4, this.camShake + stats.recoil * 3.5);
    this.playerPitch = THREE.MathUtils.clamp(this.playerPitch + stats.recoil * 0.45, -0.75, 0.72);
    this.sound.playShot(stats.id, 1.0);
    if (this.save.settings.vibration) navigator.vibrate?.(12);

    const muzzlePos = this.firstPerson
      ? this.camera.position.clone().add(new THREE.Vector3(0.18, -0.14, -0.45).applyQuaternion(this.camera.quaternion))
      : this.playerRig.getMuzzleWorldPosition();

    // Collect raycast targets (enemy/ffa hitboxes + barrels + solid arena walls)
    const targetMeshes: THREE.Object3D[] = [...this.arena.solidMeshes];
    for (const b of this.arena.barrels) {
      if (!b.exploded) targetMeshes.push(b.mesh);
    }
    for (const c of this.combatants) {
      if (c.alive && c.team !== 'ally') {
        targetMeshes.push(...c.rig.hitMeshes);
      }
    }

    const spreadMult = this.input.aiming ? 0.35 : 1.0;

    for (let p = 0; p < stats.pellets; p++) {
      const ndcX = (Math.random() - 0.5) * stats.spread * spreadMult * 2.5;
      const ndcY = (Math.random() - 0.5) * stats.spread * spreadMult * 2.5;
      this.raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), this.camera);
      this.raycaster.far = stats.range;

      const hits = this.raycaster.intersectObjects(targetMeshes, true);
      let endPt = this.raycaster.ray.origin.clone().addScaledVector(this.raycaster.ray.direction, stats.range);
      let triggeredSlowMo = false;

      if (hits.length > 0) {
        const hit = hits[0];
        endPt = hit.point;
        const obj = hit.object;

        if (obj.userData.barrelId) {
          this.damageBarrel(obj.userData.barrelId as string, stats.damage);
          this.vfx.spawnHitBurst(hit.point, false, false);
        } else if (obj.userData.entityId) {
          const zone = (obj.userData.hitZone as HitZone) || 'body';
          const target = this.combatants.find((c) => c.id === obj.userData.entityId);
          if (target && target.alive) {
            const mult = zone === 'head' ? stats.critMult : zone === 'body' ? 1.0 : 0.72;
            const dmg = Math.round(stats.damage * mult);
            if (zone === 'leg' || zone === 'arm') target.slowTimer = 1.6;
            const killed = this.applyDamageToCombatant(target, dmg, zone === 'head', true);
            this.vfx.spawnHitBurst(hit.point, true, zone === 'head');
            this.showHitmarker(zone === 'head');
            this.sound.playHit(zone === 'head');

            if (zone === 'head' && (killed || target.isBoss)) {
              triggeredSlowMo = true;
              this.triggerSlowMo(hit.point, killed ? 'HEADSHOT ELIMINATION' : 'CRITICAL HEADSHOT', `+${target.xpReward} XP  +${target.coinReward} COINS`);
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

  private damageBarrel(barrelId: string, dmg: number): void {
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

  private applyDamageToCombatant(c: Combatant, dmg: number, isHeadshot: boolean, byPlayer: boolean): boolean {
    if (!c.alive) return false;
    c.hp -= dmg;
    c.rig.triggerHitFlash();
    if (c.hp <= 0) {
      c.hp = 0;
      c.alive = false;
      c.deathTimer = 3.2;
      if (c.labelEl) c.labelEl.style.display = 'none';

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
          this.triggerSlowMo(c.position.clone().add(new THREE.Vector3(0, 2.2, 0)), 'BOSS ELIMINATED!', `+${c.xpReward} XP  +${c.coinReward} COINS`);
          document.getElementById('boss-bar-wrap')?.classList.add('hidden');
        }
        this.pushKillFeed(`${this.save.playerName} ${isHeadshot ? '[HS]' : 'eliminated'} ${c.name}`, isHeadshot);
      }
      return true;
    }
    return false;
  }

  private damagePlayer(amount: number): void {
    if (this.screen !== 'playing') return;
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
      if (this.mode === 'tdm' || this.mode === 'ffa') {
        // Instant respawn in multiplayer arena modes
        this.playerHp = this.playerMaxHp;
        this.playerArmor = this.playerMaxArmor;
        this.playerPos.set((Math.random() - 0.5) * 16, 0, this.arena.arenaHalfSize - 10);
        this.pushKillFeed(`${this.save.playerName} respawned`, false);
      } else {
        this.finishMatch(false);
      }
    }
  }

  private updateCombatants(dt: number): void {
    for (let i = this.combatants.length - 1; i >= 0; i--) {
      const c = this.combatants[i];
      if (!c.alive) {
        c.deathTimer -= dt;
        c.rig.updateAnimation(dt, 'death', 0, 0);
        if (c.deathTimer <= 0) {
          if (this.mode === 'tdm' || this.mode === 'ffa') {
            // Respawn bot
            const sp = this.arena.spawnPoints[Math.floor(Math.random() * this.arena.spawnPoints.length)];
            c.position.copy(sp);
            c.hp = c.maxHp;
            c.alive = true;
            if (c.labelEl) c.labelEl.style.display = 'block';
          } else {
            this.scene.remove(c.rig.root);
            c.labelEl?.remove();
            this.combatants.splice(i, 1);
          }
        }
        continue;
      }

      // Acquire nearest hostile target
      let targetPos: THREE.Vector3 | null = null;
      let targetIsPlayer = false;
      let targetCombatant: Combatant | null = null;
      let bestDist = Infinity;

      if (c.team !== 'ally') {
        const dPlayer = c.position.distanceTo(this.playerPos);
        bestDist = dPlayer;
        targetPos = this.playerPos;
        targetIsPlayer = true;
      }

      for (const other of this.combatants) {
        if (!other.alive || other === c) continue;
        const hostile =
          c.team === 'ffa' ? true : c.team === 'ally' ? other.team === 'enemy' : other.team === 'ally';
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
        c.rig.updateAnimation(dt, 'idle', 0, 0);
        continue;
      }

      const toTarget = new THREE.Vector3().subVectors(targetPos, c.position);
      const flatDist = Math.hypot(toTarget.x, toTarget.z);
      c.yaw = Math.atan2(-toTarget.x, -toTarget.z);

      if (c.slowTimer > 0) c.slowTimer -= dt;
      c.aiTimer -= dt;
      if (c.aiTimer <= 0) {
        c.aiTimer = 1.6 + Math.random() * 1.8;
        c.strafeDir = Math.random() < 0.5 ? 1 : -1;
        c.aiState = flatDist < 14 ? 'strafe' : 'chase';
      }

      // Boss phase & special attack
      if (c.isBoss) {
        if (c.hp < c.maxHp * 0.5 && c.bossPhase === 1) {
          c.bossPhase = 2;
          c.speed *= 1.2;
          c.fireRate *= 1.3;
          this.sound.playBossRoar();
          this.showBanner('BOSS ENRAGED!', 'PHASE 2 ATTACK SPEED UP', '#ff3b47', 1.8);
        }
        c.bossSpecialTimer -= dt;
        if (c.bossSpecialTimer <= 0) {
          c.bossSpecialTimer = c.bossPhase === 2 ? 4.5 : 6.5;
          // Shockwave burst / rapid volley
          this.vfx.spawnExplosion(c.position.clone().add(new THREE.Vector3(0, 1.0, 0)));
          this.sound.playBossRoar();
          if (flatDist < 9.5 && targetIsPlayer) {
            this.damagePlayer(Math.round(c.damage * 1.1));
          }
        }
      }

      // Move AI
      const moveVec = new THREE.Vector3();
      const desiredRange = c.weaponId === 'sniper' ? 24 : c.bossArchetype === 'melee_giant' ? 4.5 : 13;
      const forward = new THREE.Vector3(-Math.sin(c.yaw), 0, -Math.cos(c.yaw));
      const right = new THREE.Vector3(Math.cos(c.yaw), 0, -Math.sin(c.yaw));

      if (flatDist > desiredRange) {
        moveVec.add(forward);
      } else if (flatDist < desiredRange * 0.55 && c.bossArchetype !== 'melee_giant') {
        moveVec.addScaledVector(forward, -0.7);
      }
      moveVec.addScaledVector(right, c.strafeDir * 0.65);

      const moveLen = moveVec.length();
      const spd = c.speed * (c.slowTimer > 0 ? 0.55 : 1.0);
      if (moveLen > 0.05) {
        moveVec.normalize();
        c.position.addScaledVector(moveVec, spd * dt);
      }

      const col = this.arena.resolveCylinderMove(c.position, 0.45 * c.rig.scale, 1.8 * c.rig.scale);
      c.position.y = col.groundedY;

      c.rig.root.position.copy(c.position);
      c.rig.root.rotation.y = c.yaw;
      c.rig.updateAnimation(dt, getAnimStateForCombatant(c, moveLen > 0.05 ? 0.75 : 0), moveLen > 0.05 ? 0.8 : 0, 0);

      // AI Shooting
      c.fireCooldown -= dt;
      if (c.fireCooldown <= 0 && flatDist < 42) {
        c.fireCooldown = (1 / c.fireRate) * (0.85 + Math.random() * 0.45);
        c.ammo -= 1;
        if (c.ammo <= 0) {
          c.ammo = c.maxAmmo;
          c.fireCooldown = 1.6;
          c.aiState = 'reload';
          continue;
        }
        const muzzle = c.rig.getMuzzleWorldPosition();
        const aimPt = targetPos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.4, 1.15, (Math.random() - 0.5) * 1.4));
        const dir = aimPt.clone().sub(muzzle).normalize();

        // Check line of sight against arena walls
        this.raycaster.set(muzzle, dir);
        this.raycaster.far = flatDist;
        const wallBlock = this.raycaster.intersectObjects(this.arena.solidMeshes, true);
        if (wallBlock.length === 0) {
          c.rig.triggerRecoil(0.2);
          this.vfx.spawnMuzzleFlash(muzzle, dir, c.weaponId === 'plasma_rifle');
          this.vfx.spawnTracer(muzzle, aimPt, c.isBoss ? 0xff3b47 : 0xffb347, false);
          if (flatDist < 28) this.sound.playShot(c.weaponId, 0.32);

          // Hit accuracy roll
          const hitChance = c.isBoss ? 0.45 : c.weaponId === 'sniper' ? 0.42 : 0.34;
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

  private checkMatchRules(dt: number): void {
    const aliveEnemies = this.combatants.filter((c) => c.alive && c.team === 'enemy').length;

    if (this.mode === 'campaign' || this.mode === 'boss' || this.mode === 'coop_boss') {
      if (aliveEnemies === 0) {
        this.finishMatch(true);
      }
    } else if (this.mode === 'survival') {
      if (aliveEnemies === 0) {
        this.waveSpawnTimer += dt;
        if (this.waveSpawnTimer > 2.2) {
          this.waveSpawnTimer = 0;
          this.survivalWave += 1;
          this.spawnSurvivalWave();
        }
      }
    } else if (this.mode === 'tdm') {
      const allyKills = this.matchKills + this.combatants.filter((c) => c.team === 'ally').reduce((a, b) => a + b.score, 0);
      const enemyKills = this.combatants.filter((c) => c.team === 'enemy').reduce((a, b) => a + b.score, 0);
      if (allyKills >= 20) this.finishMatch(true);
      else if (enemyKills >= 20) this.finishMatch(false);
    } else if (this.mode === 'ffa') {
      if (this.matchKills >= 15) this.finishMatch(true);
    }
  }

  private finishMatch(won: boolean): void {
    this.screen = 'gameover';
    this.input.setActive(false);
    this.sound.playVictory(won);

    const bonusCoins = won ? 90 + this.save.campaignLevel * 12 : 25;
    const bonusXp = won ? 110 + this.save.campaignLevel * 15 : 35;
    this.matchCoins += bonusCoins;
    this.matchXp += bonusXp;

    this.save.coins += this.matchCoins;
    this.save.parts += won ? 4 : 1;
    addPlayerXp(this.save, this.matchXp);
    if (won && this.mode === 'campaign') {
      this.save.campaignLevel += 1;
    }
    void persistPlayerSave(this.save);

    document.getElementById('results-screen')?.classList.remove('hidden');
    const rt = document.getElementById('res-title');
    const rs = document.getElementById('res-sub');
    if (rt) {
      rt.textContent = won ? 'VICTORY' : 'DEFEATED';
      rt.style.color = won ? '#38e27d' : '#ff3b47';
    }
    if (rs) rs.textContent = won ? 'MISSION ACCOMPLISHED — REWARDS CREDITED' : 'REGROUP & UPGRADE YOUR LOADOUT';
    const set = (id: string, v: string) => {
      const e = document.getElementById(id);
      if (e) e.textContent = v;
    };
    set('res-kills', String(this.matchKills));
    set('res-hs', String(this.matchHeadshots));
    set('res-xp', `+${this.matchXp}`);
    set('res-coins', `+${this.matchCoins}`);
    this.syncDebugState();
  }

  private updateCamera(rawDt: number): void {
    const stats = getEffectiveWeaponStats(this.currentWeapon, this.save.weaponUpgrades[this.currentWeapon]);
    const targetFov = this.input.aiming ? stats.zoomFov : 62;
    this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, Math.min(1, rawDt * 12));
    this.camera.updateProjectionMatrix();

    if (this.slowMoTimer > 0.15) {
      // Dramatic cinematic tracking camera during headshot / boss slow-mo
      const offset = new THREE.Vector3(2.8, 1.4, 3.2).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.playerYaw);
      const desired = this.slowMoFocus.clone().add(offset);
      this.camera.position.lerp(desired, Math.min(1, rawDt * 7));
      this.camera.lookAt(this.slowMoFocus);
      return;
    }

    const eyeY = this.input.crouching ? 1.12 : 1.56;
    const forward = new THREE.Vector3(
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
      // Over-the-shoulder tactical third-person camera
      const right = new THREE.Vector3(Math.cos(this.playerYaw), 0, -Math.sin(this.playerYaw));
      const dist = this.input.aiming ? 2.1 : 4.2;
      const shoulderOffset = this.input.aiming ? 0.65 : 0.78;
      const pivot = new THREE.Vector3(this.playerPos.x, this.playerPos.y + eyeY + 0.15, this.playerPos.z);
      const desired = pivot
        .clone()
        .addScaledVector(forward, -dist)
        .addScaledVector(right, shoulderOffset);
      desired.y = Math.max(0.45, desired.y);
      desired.x += shakeX;
      desired.y += shakeY;

      this.camera.position.lerp(desired, Math.min(1, rawDt * 18));
      const lookTarget = pivot.clone().addScaledVector(forward, 26);
      this.camera.lookAt(lookTarget);
    }
  }

  private updateWorldLabels(): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const proj = new THREE.Vector3();
    for (const c of this.combatants) {
      if (!c.labelEl || !c.alive) continue;
      proj.copy(c.position);
      proj.y += 2.25 * c.rig.scale;
      proj.project(this.camera);
      if (proj.z > 1) {
        c.labelEl.style.display = 'none';
        continue;
      }
      c.labelEl.style.display = 'block';
      c.labelEl.style.left = `${(proj.x * 0.5 + 0.5) * w}px`;
      c.labelEl.style.top = `${(-proj.y * 0.5 + 0.5) * h}px`;
      const fg = c.labelEl.querySelector<HTMLDivElement>('.w-hp-fg');
      if (fg) fg.style.width = `${Math.max(0, (c.hp / c.maxHp) * 100)}%`;
    }
  }

  private triggerSlowMo(focus: THREE.Vector3, title: string, sub: string): void {
    this.slowMoTimer = 0.85;
    this.slowMoFocus.copy(focus);
    this.showBanner(title, sub, '#ff4757', 1.25);
  }

  private showBanner(title: string, sub: string, color: string, dur: number): void {
    const b = document.getElementById('cine-banner');
    const t = document.getElementById('cine-title');
    const s = document.getElementById('cine-sub');
    if (t) {
      t.textContent = title;
      t.style.color = color;
    }
    if (s) s.textContent = sub;
    b?.classList.add('show');
    this.cineBannerTimer = dur;
  }

  private showHitmarker(crit: boolean): void {
    const hm = document.getElementById('hitmarker');
    if (!hm) return;
    hm.classList.add('show');
    hm.classList.toggle('crit', crit);
    this.hitmarkerTimer = 0.14;
  }

  private pushKillFeed(msg: string, isHeadshot: boolean): void {
    const kf = document.getElementById('kill-feed');
    if (!kf) return;
    const item = document.createElement('div');
    item.className = `kf-item ${isHeadshot ? 'hs' : ''}`;
    item.textContent = msg;
    kf.prepend(item);
    while (kf.children.length > 4) kf.lastElementChild?.remove();
  }

  private syncHud(): void {
    const set = (id: string, val: string) => {
      const e = document.getElementById(id);
      if (e) e.textContent = val;
    };
    const hpFill = document.getElementById('hp-fill');
    const armFill = document.getElementById('armor-fill');
    if (hpFill) hpFill.style.width = `${(this.playerHp / this.playerMaxHp) * 100}%`;
    if (armFill) armFill.style.width = `${(this.playerArmor / this.playerMaxArmor) * 100}%`;
    set('hp-num', String(Math.ceil(this.playerHp)));
    set('armor-num', String(Math.ceil(this.playerArmor)));

    const stats = getEffectiveWeaponStats(this.currentWeapon, this.save.weaponUpgrades[this.currentWeapon]);
    set('hud-weapon-name', stats.name);
    const ammoEl = document.getElementById('hud-ammo');
    if (ammoEl) {
      ammoEl.innerHTML = this.reloadTimer > 0 ? `RELOADING...` : `${this.ammoInMag} <span>/ ${this.ammoReserve}</span>`;
    }

    const aliveEnemies = this.combatants.filter((c) => c.alive && c.team === 'enemy').length;
    set('hud-mode-lbl', this.mode === 'campaign' ? `CAMPAIGN LV.${this.save.campaignLevel}` : this.mode.toUpperCase());
    set(
      'hud-obj-lbl',
      this.mode === 'survival'
        ? `Wave ${this.survivalWave} • Hostiles: ${aliveEnemies}`
        : `Hostiles: ${aliveEnemies} • Kills: ${this.matchKills}`
    );

    if (this.bossEntity && this.bossEntity.alive) {
      const bf = document.getElementById('boss-hp-fill');
      if (bf) bf.style.width = `${Math.max(0, (this.bossEntity.hp / this.bossEntity.maxHp) * 100)}%`;
    }

    if (this.mode === 'tdm' || this.mode === 'ffa') {
      const sb = document.getElementById('scoreboard-mini');
      if (sb) {
        const rows = [
          { name: this.save.playerName, score: this.matchKills, me: true },
          ...this.combatants.map((c) => ({ name: c.name, score: c.score, me: false })),
        ]
          .sort((a, b) => b.score - a.score)
          .slice(0, 5);
        sb.innerHTML = rows
          .map((r, i) => `<div class="sb-row ${r.me ? 'me' : ''}"><span>#${i + 1} ${r.name}</span><span>${r.score}</span></div>`)
          .join('');
      }
    }
  }

  private syncDebugState(): void {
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
      enemiesRemaining: this.combatants.filter((c) => c.alive && c.team !== 'ally').length,
      bossActive: !!(this.bossEntity && this.bossEntity.alive),
      bossHp: this.bossEntity ? Math.round(this.bossEntity.hp) : 0,
      campaignLevel: this.save.campaignLevel,
      weapon: this.currentWeapon,
      ammo: this.ammoInMag,
      player: {
        x: Math.round(this.playerPos.x * 100) / 100,
        y: Math.round(this.playerPos.y * 100) / 100,
        z: Math.round(this.playerPos.z * 100) / 100,
      },
    };
  }
}

const game = new StickmanStrikeGame();
void game.boot();
