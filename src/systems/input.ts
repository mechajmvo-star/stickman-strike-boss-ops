export class InputController {
  public moveX = 0;
  public moveZ = 0;
  public lookDeltaX = 0;
  public lookDeltaY = 0;
  public firing = false;
  public aiming = false;
  public sprinting = false;
  public crouching = false;
  public jumpRequested = false;
  public reloadRequested = false;
  public switchWeaponDelta = 0;
  public requestedSlot: number | null = null;
  public toggleCamRequested = false;
  public isTouchDevice = false;
  public pointerLocked = false;

  private keys = new Set<string>();
  private sensitivity = 1.0;
  private canvas: HTMLCanvasElement;
  private active = false;

  // Touch tracking
  private joyTouchId: number | null = null;
  private joyOriginX = 0;
  private joyOriginY = 0;
  private lookTouchId: number | null = null;
  private lookLastX = 0;
  private lookLastY = 0;
  private mouseDragging = false;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.isTouchDevice =
      window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
    this.bindDesktop();
    this.bindTouch();
  }

  public setSensitivity(s: number): void {
    this.sensitivity = s;
  }

  public setActive(active: boolean): void {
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
    const touchLayer = document.getElementById('touch-layer');
    if (touchLayer) {
      touchLayer.classList.toggle('hidden', !active || !this.isTouchDevice);
    }
    const lockBanner = document.getElementById('lock-banner');
    if (lockBanner) {
      lockBanner.classList.toggle('hidden', !active || this.isTouchDevice || this.pointerLocked);
    }
  }

  private bindDesktop(): void {
    window.addEventListener('keydown', (e) => {
      if (!this.active) return;
      this.keys.add(e.code);
      if (e.code === 'Space') this.jumpRequested = true;
      if (e.code === 'KeyR') this.reloadRequested = true;
      if (e.code === 'KeyC') this.crouching = !this.crouching;
      if (e.code === 'KeyQ') this.switchWeaponDelta = 1;
      if (e.code === 'KeyV') this.toggleCamRequested = true;
      if (e.code.startsWith('Digit')) {
        const n = parseInt(e.code.replace('Digit', ''), 10);
        if (n >= 1 && n <= 7) this.requestedSlot = n;
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    this.canvas.addEventListener('mousedown', (e) => {
      if (!this.active || this.isTouchDevice) return;
      if (!this.pointerLocked && this.canvas.requestPointerLock) {
        try {
          this.canvas.requestPointerLock();
        } catch {
          // fallback drag look
        }
      }
      if (e.button === 0) {
        this.firing = true;
        this.mouseDragging = true;
      } else if (e.button === 2) {
        this.aiming = true;
      }
    });

    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) {
        this.firing = false;
        this.mouseDragging = false;
      } else if (e.button === 2) {
        this.aiming = false;
      }
    });

    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    window.addEventListener('mousemove', (e) => {
      if (!this.active || this.isTouchDevice) return;
      if (this.pointerLocked || this.mouseDragging) {
        this.lookDeltaX += e.movementX * 0.0024 * this.sensitivity;
        this.lookDeltaY += e.movementY * 0.0022 * this.sensitivity;
      }
    });

    document.addEventListener('pointerlockchange', () => {
      this.pointerLocked = document.pointerLockElement === this.canvas;
      const lockBanner = document.getElementById('lock-banner');
      if (lockBanner && this.active && !this.isTouchDevice) {
        lockBanner.classList.toggle('hidden', this.pointerLocked);
      }
    });

    window.addEventListener('wheel', (e) => {
      if (!this.active) return;
      this.switchWeaponDelta = e.deltaY > 0 ? 1 : -1;
    });
  }

  private bindTouch(): void {
    const joyZone = document.getElementById('joy-zone');
    const joyKnob = document.getElementById('joy-knob');
    const lookZone = document.getElementById('look-zone');

    const updateJoy = (cx: number, cy: number) => {
      const dx = cx - this.joyOriginX;
      const dy = cy - this.joyOriginY;
      const maxR = 46;
      const dist = Math.hypot(dx, dy);
      const clamped = Math.min(dist, maxR);
      const ang = Math.atan2(dy, dx);
      const nx = dist > 4 ? (Math.cos(ang) * clamped) / maxR : 0;
      const ny = dist > 4 ? (Math.sin(ang) * clamped) / maxR : 0;
      this.moveX = nx;
      this.moveZ = ny;
      if (joyKnob) {
        joyKnob.style.transform = `translate(${nx * maxR}px, ${ny * maxR}px)`;
      }
    };

    joyZone?.addEventListener('touchstart', (e) => {
      e.preventDefault();
      this.isTouchDevice = true;
      const t = e.changedTouches[0];
      this.joyTouchId = t.identifier;
      const rect = joyZone.getBoundingClientRect();
      this.joyOriginX = rect.left + rect.width / 2;
      this.joyOriginY = rect.top + rect.height / 2;
      updateJoy(t.clientX, t.clientY);
    }, { passive: false });

    window.addEventListener('touchmove', (e) => {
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
          this.lookDeltaX += dx * 0.0055 * this.sensitivity;
          this.lookDeltaY += dy * 0.0045 * this.sensitivity;
        }
      }
    }, { passive: false });

    const endTouch = (e: TouchEvent) => {
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (t.identifier === this.joyTouchId) {
          this.joyTouchId = null;
          this.moveX = 0;
          this.moveZ = 0;
          if (joyKnob) joyKnob.style.transform = 'translate(0px, 0px)';
        }
        if (t.identifier === this.lookTouchId) {
          this.lookTouchId = null;
        }
      }
    };
    window.addEventListener('touchend', endTouch);
    window.addEventListener('touchcancel', endTouch);

    lookZone?.addEventListener('touchstart', (e) => {
      e.preventDefault();
      const t = e.changedTouches[0];
      this.lookTouchId = t.identifier;
      this.lookLastX = t.clientX;
      this.lookLastY = t.clientY;
    }, { passive: false });

    const bindHold = (id: string, onSet: (down: boolean) => void) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('touchstart', (e) => {
        e.preventDefault();
        el.classList.add('active');
        onSet(true);
      }, { passive: false });
      const off = () => {
        el.classList.remove('active');
        onSet(false);
      };
      el.addEventListener('touchend', off);
      el.addEventListener('touchcancel', off);
    };

    const bindTap = (id: string, onTap: () => void) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('touchstart', (e) => {
        e.preventDefault();
        onTap();
      }, { passive: false });
    };

    bindHold('t-shoot', (v) => (this.firing = v));
    bindTap('t-aim', () => {
      this.aiming = !this.aiming;
      document.getElementById('t-aim')?.classList.toggle('active', this.aiming);
    });
    bindTap('t-reload', () => (this.reloadRequested = true));
    bindTap('t-jump', () => (this.jumpRequested = true));
    bindTap('t-crouch', () => {
      this.crouching = !this.crouching;
      document.getElementById('t-crouch')?.classList.toggle('active', this.crouching);
    });
    bindTap('t-switch', () => (this.switchWeaponDelta = 1));
    bindTap('t-sprint', () => {
      this.sprinting = !this.sprinting;
      document.getElementById('t-sprint')?.classList.toggle('active', this.sprinting);
    });
  }

  public poll(): void {
    if (!this.active) return;

    // Keyboard movement (only overrides when keys pressed)
    if (this.joyTouchId === null) {
      let kx = 0;
      let kz = 0;
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) kz -= 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) kz += 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) kx -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) kx += 1;
      const len = Math.hypot(kx, kz);
      if (len > 0) {
        this.moveX = kx / len;
        this.moveZ = kz / len;
      } else {
        this.moveX = 0;
        this.moveZ = 0;
      }
      if (!this.isTouchDevice) {
        this.sprinting = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
      }
    }

    // Hardware gamepad support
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

  public consumeLook(): { dx: number; dy: number } {
    const out = { dx: this.lookDeltaX, dy: this.lookDeltaY };
    this.lookDeltaX = 0;
    this.lookDeltaY = 0;
    return out;
  }
}
