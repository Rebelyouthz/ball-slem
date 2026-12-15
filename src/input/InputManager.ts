import { W, H } from '../core/Constants';

export type InputDevice = 'kb' | 'xbox' | 'ps' | 'touch';

export type ActionName =
  | 'jump'
  | 'dash'
  | 'slam'
  | 'grapple'
  | 'chrono'
  | 'fire'
  | 'wetware'
  | 'interact'
  | 'retractBridge'
  | 'pause'
  | 'menuUp'
  | 'menuDown'
  | 'menuLeft'
  | 'menuRight'
  | 'menuConfirm'
  | 'menuBack'
  | 'menuTabPrev'
  | 'menuTabNext';

const GLYPHS: Record<InputDevice, Record<string, string>> = {
  kb: {
    jump: 'SPACE',
    dash: 'SHIFT',
    slam: 'S / ▼',
    grapple: 'Q / HÖGERMUS',
    chrono: 'F / C',
    fire: 'VÄNSTERMUS',
    interact: 'E',
    retractBridge: 'ENTER',
    pause: 'ESC',
    tabPrev: 'Q',
    tabNext: 'R',
  },
  xbox: {
    jump: 'A',
    dash: 'X / LT',
    slam: 'B',
    grapple: 'LB',
    chrono: 'RB',
    fire: 'RT',
    interact: 'Y',
    retractBridge: 'START / X',
    pause: 'MENU',
    tabPrev: 'LB',
    tabNext: 'RB',
  },
  ps: {
    jump: '✕',
    dash: '□ / L2',
    slam: '○',
    grapple: 'L1',
    chrono: 'R1',
    fire: 'R2',
    interact: '△',
    retractBridge: 'OPTIONS / □',
    pause: 'OPTIONS',
    tabPrev: 'L1',
    tabNext: 'R1',
  },
  touch: {
    jump: 'HOPP',
    dash: 'DASH',
    slam: 'DYK',
    grapple: 'WHIP',
    chrono: 'KRONO',
    fire: 'ELD',
    interact: 'RIPPER',
    retractBridge: 'FALL!',
    pause: 'PAUS',
    tabPrev: '◀',
    tabNext: '▶',
  },
};

export class InputManager {
  public device: InputDevice = 'kb';
  public hapticsEnabled = true;

  // Continuous Axes
  public moveX = 0;
  public moveY = 0;
  public aimX = 0;
  public aimY = 1;
  public hasManualAim = false;
  public mouseCanvasX = W / 2;
  public mouseCanvasY = H / 2;
  public mouseDownLeft = false;
  public mouseDownRight = false;

  // Held & Edge flags
  private keys: Record<string, boolean> = {};
  private held: Record<ActionName, boolean> = {} as any;
  private queuedPress: Record<ActionName, boolean> = {} as any;
  private justPressedFrame: Record<ActionName, boolean> = {} as any;

  // Gamepad previous button states & menu stick repeat
  private prevGpBtns: boolean[] = new Array(20).fill(false);
  private menuStickCooldown = 0;
  private activeGamepad: Gamepad | null = null;

  // Touch state
  public touch = {
    left: false,
    right: false,
    down: false,
    jump: false,
    dash: false,
    grapple: false,
    chrono: false,
    fire: false,
  };

  private onDeviceChangeListeners: ((dev: InputDevice) => void)[] = [];

  init(canvas: HTMLCanvasElement): void {
    window.addEventListener('keydown', (e) => {
      this.setDevice('kb');
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) {
        e.preventDefault();
      }
      const was = !!this.keys[e.code];
      this.keys[e.code] = true;
      if (!was) {
        if (e.code === 'Space' || e.code === 'KeyW' || e.code === 'ArrowUp') this.queue('jump');
        if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') this.queue('dash');
        if (e.code === 'KeyS' || e.code === 'ArrowDown') this.queue('slam');
        if (e.code === 'KeyQ') {
          this.queue('grapple');
          this.queue('menuTabPrev');
        }
        if (e.code === 'KeyR') this.queue('menuTabNext');
        if (e.code === 'KeyF' || e.code === 'KeyC') this.queue('chrono');
        if (e.code === 'KeyE') this.queue('interact');
        if (e.code === 'Enter') {
          this.queue('retractBridge');
          this.queue('menuConfirm');
        }
        if (e.code === 'Space') this.queue('menuConfirm');
        if (e.code === 'Escape' || e.code === 'KeyP') {
          this.queue('pause');
          this.queue('menuBack');
        }
        if (e.code === 'Backspace') this.queue('menuBack');
        if (e.code === 'ArrowUp' || e.code === 'KeyW') this.queue('menuUp');
        if (e.code === 'ArrowDown' || e.code === 'KeyS') this.queue('menuDown');
        if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.queue('menuLeft');
        if (e.code === 'ArrowRight' || e.code === 'KeyD') this.queue('menuRight');
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys[e.code] = false;
    });

    // Prevent stuck movement/firing if user Alt-Tabs or loses window focus
    window.addEventListener('blur', () => {
      for (const k in this.keys) this.keys[k] = false;
      this.mouseDownLeft = false;
      this.mouseDownRight = false;
      this.touch.left = false;
      this.touch.right = false;
      this.touch.down = false;
      this.touch.jump = false;
      this.touch.dash = false;
      this.touch.grapple = false;
      this.touch.chrono = false;
      this.touch.fire = false;
    });

    canvas.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'mouse') {
        const r = canvas.getBoundingClientRect();
        this.mouseCanvasX = ((e.clientX - r.left) / r.width) * W;
        this.mouseCanvasY = ((e.clientY - r.top) / r.height) * H;
      }
    });

    canvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch') {
        this.setDevice('touch');
        return;
      }
      this.setDevice('kb');
      if (e.button === 0) {
        this.mouseDownLeft = true;
        this.queue('fire');
      } else if (e.button === 2) {
        this.mouseDownRight = true;
        this.queue('grapple');
      }
    });

    window.addEventListener('pointerup', (e) => {
      if (e.button === 0) this.mouseDownLeft = false;
      if (e.button === 2) this.mouseDownRight = false;
    });

    canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    window.addEventListener(
      'touchstart',
      () => {
        this.setDevice('touch');
        document.getElementById('touch-controls')?.classList.add('active');
      },
      { once: true }
    );
  }

  onDeviceChange(fn: (dev: InputDevice) => void): void {
    this.onDeviceChangeListeners.push(fn);
  }

  private setDevice(dev: InputDevice): void {
    if (this.device === dev) return;
    this.device = dev;
    for (const fn of this.onDeviceChangeListeners) fn(dev);
  }

  glyph(key: string): string {
    return GLYPHS[this.device][key] ?? key.toUpperCase();
  }

  queue(action: ActionName): void {
    this.queuedPress[action] = true;
  }

  /** Radial analog deadzone: preserves full 360° diagonal precision without axis-snapping! */
  private radialDeadzone(x: number, y: number, deadzone = 0.18): [number, number, number] {
    const mag = Math.hypot(x, y);
    if (mag < deadzone) return [0, 0, 0];
    const scaled = Math.min(1, (mag - deadzone) / (1 - deadzone));
    return [(x / mag) * scaled, (y / mag) * scaled, scaled];
  }

  /** Called once per animation frame in FixedLoop; latches edges cleanly for both UI and fixed step */
  poll(rawDt: number, playerX: number, playerY: number): void {
    // Reset frame edges and copy queued events
    for (const k in this.justPressedFrame) this.justPressedFrame[k as ActionName] = false;
    for (const k in this.queuedPress) {
      if (this.queuedPress[k as ActionName]) {
        this.justPressedFrame[k as ActionName] = true;
        this.queuedPress[k as ActionName] = false;
      }
    }

    // Keyboard directional vector
    let kx =
      (this.keys['ArrowRight'] || this.keys['KeyD'] || this.touch.right ? 1 : 0) -
      (this.keys['ArrowLeft'] || this.keys['KeyA'] || this.touch.left ? 1 : 0);
    let ky =
      (this.keys['ArrowDown'] || this.keys['KeyS'] || this.touch.down ? 1 : 0) -
      (this.keys['ArrowUp'] || this.keys['KeyW'] ? 1 : 0);

    // Poll XInput / ROG Ally X / DualSense Gamepad
    let gpx = 0;
    let gpy = 0;
    let rAimX = 0;
    let rAimY = 0;
    let rMag = 0;
    let gpJump = false;
    let gpDash = false;
    let gpSlam = false;
    let gpGrapple = false;
    let gpChrono = false;
    let gpFire = false;

    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const gp = pads[0] || pads[1] || pads[2] || pads[3] || null;
    this.activeGamepad = gp;

    if (gp) {
      const isPS = /dualsense|dualshock|wireless controller|054c/i.test(gp.id);
      const [lx, ly, lMag] = this.radialDeadzone(gp.axes[0] || 0, gp.axes[1] || 0, 0.18);
      const [rx, ry, rm] = this.radialDeadzone(gp.axes[2] || 0, gp.axes[3] || 0, 0.22);
      rAimX = rx;
      rAimY = ry;
      rMag = rm;

      const dpadX = (gp.buttons[15]?.pressed ? 1 : 0) - (gp.buttons[14]?.pressed ? 1 : 0);
      const dpadY = (gp.buttons[13]?.pressed ? 1 : 0) - (gp.buttons[12]?.pressed ? 1 : 0);
      gpx = Math.max(-1, Math.min(1, lx + dpadX));
      gpy = Math.max(-1, Math.min(1, ly + dpadY));

      const anyBtn = gp.buttons.some((b) => b?.pressed || b?.value > 0.35);
      if (lMag > 0.15 || rMag > 0.15 || anyBtn) {
        this.setDevice(isPS ? 'ps' : 'xbox');
      }

      const bPressed = (idx: number, thresh = 0.45) =>
        !!gp.buttons[idx] && (gp.buttons[idx].pressed || gp.buttons[idx].value > thresh);

      gpJump = bPressed(0); // A / Cross
      gpSlam = bPressed(1); // B / Circle
      gpDash = bPressed(2) || bPressed(6, 0.35); // X / LT
      const gpInteract = bPressed(3); // Y / Triangle
      gpGrapple = bPressed(4); // LB
      gpChrono = bPressed(5); // RB
      gpFire = bPressed(7, 0.3); // RT
      const gpSelect = bPressed(8); // View / Share
      const gpStart = bPressed(9); // Menu / Options

      const checkEdge = (idx: number, act: ActionName, secondary?: ActionName, thresh = 0.45) => {
        const cur = bPressed(idx, thresh);
        if (cur && !this.prevGpBtns[idx]) {
          this.justPressedFrame[act] = true;
          if (secondary) this.justPressedFrame[secondary] = true;
        }
        this.prevGpBtns[idx] = cur;
      };

      checkEdge(0, 'jump', 'menuConfirm');
      checkEdge(1, 'slam', 'menuBack');
      checkEdge(2, 'dash', 'retractBridge');
      checkEdge(3, 'interact');
      checkEdge(4, 'grapple', 'menuTabPrev');
      checkEdge(5, 'chrono', 'menuTabNext');
      checkEdge(6, 'dash', undefined, 0.35);
      checkEdge(7, 'fire', undefined, 0.3);
      checkEdge(8, 'interact');
      checkEdge(9, 'pause');
      checkEdge(12, 'menuUp');
      checkEdge(13, 'menuDown');
      checkEdge(14, 'menuLeft');
      checkEdge(15, 'menuRight');

      // Smooth analog stick menu navigation with repeat timer!
      if (this.menuStickCooldown > 0) this.menuStickCooldown -= rawDt;
      if (this.menuStickCooldown <= 0 && lMag > 0.55) {
        if (Math.abs(lx) > Math.abs(ly)) {
          this.justPressedFrame[lx > 0 ? 'menuRight' : 'menuLeft'] = true;
        } else {
          this.justPressedFrame[ly > 0 ? 'menuDown' : 'menuUp'] = true;
        }
        this.menuStickCooldown = 0.19;
      } else if (lMag < 0.3) {
        this.menuStickCooldown = 0;
      }

      void gpInteract;
      void gpSelect;
      void gpStart;
    }

    this.moveX = kx !== 0 ? kx : gpx;
    this.moveY = ky !== 0 ? ky : gpy;
    const mLen = Math.hypot(this.moveX, this.moveY);
    if (mLen > 1) {
      this.moveX /= mLen;
      this.moveY /= mLen;
    }

    // 360° Aim Vector: Gamepad Right Stick -> Mouse on KB -> Kiroshi Auto-Lock fallback!
    if (rMag > 0.2) {
      const rl = Math.hypot(rAimX, rAimY) || 1;
      this.aimX = rAimX / rl;
      this.aimY = rAimY / rl;
      this.hasManualAim = true;
    } else if (this.device === 'kb' && this.mouseDownLeft) {
      const dx = this.mouseCanvasX - playerX;
      const dy = this.mouseCanvasY - playerY;
      const dl = Math.hypot(dx, dy) || 1;
      this.aimX = dx / dl;
      this.aimY = dy / dl;
      this.hasManualAim = true;
    } else {
      this.hasManualAim = false;
    }

    this.held.jump = !!(this.keys['Space'] || this.keys['KeyW'] || this.keys['ArrowUp'] || gpJump || this.touch.jump);
    this.held.dash = !!(this.keys['ShiftLeft'] || this.keys['ShiftRight'] || gpDash || this.touch.dash);
    this.held.slam = !!(this.keys['KeyS'] || this.keys['ArrowDown'] || gpSlam || this.touch.down || gpy > 0.55);
    this.held.grapple = !!(this.keys['KeyQ'] || this.mouseDownRight || gpGrapple || this.touch.grapple);
    this.held.chrono = !!(this.keys['KeyF'] || this.keys['KeyC'] || gpChrono || this.touch.chrono);
    this.held.fire = !!(this.mouseDownLeft || this.keys['KeyJ'] || gpFire || this.touch.fire);
  }

  isHeld(action: ActionName): boolean {
    return !!this.held[action];
  }

  consumePress(action: ActionName): boolean {
    if (this.justPressedFrame[action]) {
      this.justPressedFrame[action] = false;
      return true;
    }
    return false;
  }

  peekPress(action: ActionName): boolean {
    return !!this.justPressedFrame[action];
  }

  /** Dual-Motor ROG Ally X / XInput Haptic Rumble */
  rumble(strongMag: number, weakMag: number, durationMs: number): void {
    if (!this.hapticsEnabled || !this.activeGamepad) return;
    const act = (this.activeGamepad as any).vibrationActuator;
    if (act && typeof act.playEffect === 'function') {
      act
        .playEffect('dual-rumble', {
          startDelay: 0,
          duration: Math.min(800, Math.max(20, durationMs)),
          weakMagnitude: Math.min(1, Math.max(0, weakMag)),
          strongMagnitude: Math.min(1, Math.max(0, strongMag)),
        })
        .catch(() => {});
    }
  }
}

export const input = new InputManager();
