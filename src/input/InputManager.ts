import { W, H } from '../core/Constants';
import { tr } from '../i18n';
import { TwinPull } from './TwinPull';
import { Whirl } from './Whirl';

export type InputDevice = 'kb' | 'ally' | 'xbox' | 'ps' | 'ipega' | 'touch';
export type ControllerProfileOverride = 'auto' | 'ally' | 'ps' | 'ipega_std' | 'ipega_hid' | 'kb';

export type ActionName =
  | 'jump'
  | 'dash'
  | 'slam'
  | 'whirl'
  | 'grapple'
  | 'chrono'
  | 'fire'
  | 'wetware'
  | 'interact'
  | 'swapGun'
  | 'retractBridge'
  | 'pause'
  | 'menuUp'
  | 'menuDown'
  | 'menuLeft'
  | 'menuRight'
  | 'menuConfirm'
  | 'menuBack'
  | 'menuTabPrev'
  | 'menuTabNext'
  | 'pick1'
  | 'pick2'
  | 'pick3';

/** What each control is called on the device in use. */
const GLYPHS: Record<InputDevice, Record<string, string>> = {
  kb: {
    move: 'A D', aim: tr`Mus`, jump: 'Space', land: 'W', catch: 'S', dash: 'Shift', slam: 'Ctrl', whirl: 'R', grapple: 'Q', chrono: 'F', fire: tr`Vänsterklick`, interact: 'E',
    pause: 'Esc', confirm: 'Enter', back: 'Esc', tabPrev: 'Q', tabNext: 'R', leave: 'Enter', nav: tr`Piltangenter`,
    deviceLabel: tr`Tangentbord och mus`,
  },
  ally: {
    move: tr`Vänster spak`, aim: tr`Höger spak`, jump: 'RB', land: tr`Vänster spak upp`, catch: tr`ner`, dash: 'LT', slam: tr`Båda spakarna ner`, whirl: tr`Snurra höger spak`, grapple: 'LB', chrono: 'X', fire: 'RT', interact: 'Y',
    pause: 'Menu', confirm: 'A', back: 'B', tabPrev: 'LB', tabNext: 'RB', leave: 'X', nav: tr`Styrkors`,
    deviceLabel: 'ROG Ally',
  },
  xbox: {
    move: tr`Vänster spak`, aim: tr`Höger spak`, jump: 'RB', land: tr`Vänster spak upp`, catch: tr`ner`, dash: 'LT', slam: tr`Båda spakarna ner`, whirl: tr`Snurra höger spak`, grapple: 'LB', chrono: 'X', fire: 'RT', interact: 'Y',
    pause: 'Menu', confirm: 'A', back: 'B', tabPrev: 'LB', tabNext: 'RB', leave: 'X', nav: tr`Styrkors`,
    deviceLabel: tr`Xbox-kontroll`,
  },
  ps: {
    move: tr`Vänster spak`, aim: tr`Höger spak`, jump: 'R1', land: tr`Vänster spak upp`, catch: tr`ner`, dash: 'L2', slam: tr`Båda spakarna ner`, whirl: tr`Snurra höger spak`, grapple: 'L1', chrono: '□', fire: 'R2', interact: '△',
    pause: 'Options', confirm: '✕', back: '○', tabPrev: 'L1', tabNext: 'R1', leave: '□', nav: tr`Styrkors`,
    deviceLabel: tr`PlayStation-kontroll`,
  },
  ipega: {
    move: tr`Vänster spak`, aim: tr`Höger spak`, jump: 'R1', land: tr`Vänster spak upp`, catch: tr`ner`, dash: 'L2', slam: tr`Båda spakarna ner`, whirl: tr`Snurra höger spak`, grapple: 'L1', chrono: 'X', fire: 'R2', interact: 'Y',
    pause: 'Start', confirm: 'A', back: 'B', tabPrev: 'L1', tabNext: 'R1', leave: 'X', nav: tr`Styrkors`,
    deviceLabel: 'iPega-kontroll',
  },
  touch: {
    move: tr`Gröna spaken`, aim: tr`Orange spaken`, jump: tr`Hoppknappen`, dash: tr`Dashknappen`, slam: tr`Båda spakarna ner`, whirl: tr`Snurra orange spaken`, land: tr`Gröna spaken upp`, catch: tr`ner`, grapple: tr`Linknappen`,
    chrono: tr`Skölden`, fire: tr`Orange spaken`, interact: tr`Tryck`,
    pause: tr`Paus`, confirm: tr`Tryck`, back: tr`Tillbaka`, tabPrev: '', tabNext: '', leave: '', nav: '',
    deviceLabel: tr`Pekskärm`,
  },
};

/** Seconds the aim stays after the stick is let go. */
const AIM_HOLD = 0.35;

export class InputManager {
  public device: InputDevice = 'kb';
  public profileOverride: ControllerProfileOverride = 'auto';
  public hapticsEnabled = true;
  public padDeadzone = .07;
  public touchTravel = 1.3;
  public flickJump = true;
  public detectedGamepadName = '';

  // Continuous Axes
  public moveX = 0;
  public moveY = 0;
  public aimX = 0;
  public aimY = 1;
  public hasManualAim = false;
  public mouseCanvasX = W / 2;
  public mouseCanvasY = H * 0.65;
  public mouseActive = false;
  public mouseDownLeft = false;
  public mouseDownRight = false;

  // Held & Edge flags
  private keys: Record<string, boolean> = {};
  private held: Record<ActionName, boolean> = {} as any;
  private queuedPress: Record<ActionName, boolean> = {} as any;
  private justPressedFrame: Record<ActionName, boolean> = {} as any;

  // Gamepad previous logical action states & menu stick repeat
  private prevLogicalGp: Record<string, boolean> = {};
  private menuStickCooldown = 0;
  private activeGamepad: Gamepad | null = null;
  private twin = new TwinPull();
  private whirl = new Whirl();
  /** Which way the aim went around when 'whirl' was pressed. */
  public whirlDir = 1;

  /** True while a stick does the aiming. A thumb is less exact than a mouse, so it gets some help. */
  public aimFromStick = false;
  private aimIsMemory = false;
  get activelyAiming(): boolean {
    return this.aimFromStick && !this.aimIsMemory;
  }

  // Gameplay edges survive render frames without a simulation step and short hit stops.
  private pendingTime: Partial<Record<ActionName, number>> = {};
  private readonly buffered = ['jump', 'dash', 'slam', 'grapple', 'chrono', 'whirl', 'fire'] as const;
  /** Keeps the latest aim for a moment after the stick is let go. */
  private aimHold = 0;

  /** What the thumbs do on the glass. Written by `TouchPad`. */
  public touch = {
    moveX: 0,
    moveY: 0,
    aimX: 0,
    aimY: 0,
    aiming: false,
    jump: false,
    dash: false,
    slam: false,
    grapple: false,
    chrono: false,
    fire: false,
  };

  releaseTouch(): void {
    const t = this.touch;
    t.moveX = t.moveY = t.aimX = t.aimY = 0;
    t.aiming = t.jump = t.dash = t.slam = t.grapple = t.chrono = t.fire = false;
  }

  private onDeviceChangeListeners: ((dev: InputDevice) => void)[] = [];

  init(canvas: HTMLCanvasElement): void {
    // A phone has no keys to explain, not even before the first touch.
    if (window.matchMedia('(hover: none) and (pointer: coarse)').matches) this.setDevice('touch');
    window.addEventListener('keydown', (e) => {
      if (this.profileOverride === 'auto' || this.profileOverride === 'kb') {
        this.setDevice('kb');
      }
      // Enter is included: a focused button would otherwise fire a native click on top of menuConfirm.
      if (['Space', 'Enter', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) {
        e.preventDefault();
      }
      const was = !!this.keys[e.code];
      this.keys[e.code] = true;
      if (!was) {
        if (e.code === 'Space' || e.code === 'KeyW' || e.code === 'ArrowUp') this.queue('jump');
        if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') this.queue('dash');
        // Separate Meteor Dive (Ctrl / X) from Down/Fast-Fall (S / ArrowDown) so players never accidentally smash floors.
        if (e.code === 'KeyX' || e.code === 'ControlLeft' || e.code === 'ControlRight') this.queue('slam');
        if (e.code === 'KeyQ') {
          this.queue('grapple');
          this.queue('menuTabPrev');
        }
        if (e.code === 'KeyR' || e.code === 'Tab') this.queue('menuTabNext');
        if (e.code === 'KeyR') this.queue('whirl');
        if (e.code === 'KeyF' || e.code === 'KeyC') this.queue('chrono');
        if (e.code === 'KeyV') this.queue('swapGun');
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
        if (e.code === 'Digit1' || e.code === 'Numpad1') this.queue('pick1');
        if (e.code === 'Digit2' || e.code === 'Numpad2') this.queue('pick2');
        if (e.code === 'Digit3' || e.code === 'Numpad3') this.queue('pick3');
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
      this.releaseTouch();
      this.clearPresses();
    });

    canvas.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'mouse') {
        const r = canvas.getBoundingClientRect();
        this.mouseCanvasX = ((e.clientX - r.left) / r.width) * W;
        this.mouseCanvasY = ((e.clientY - r.top) / r.height) * H;
        this.mouseActive = true;
        if (this.profileOverride === 'auto' || this.profileOverride === 'kb') {
          this.setDevice('kb');
        }
      }
    });

    canvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch') {
        if (this.profileOverride === 'auto') this.setDevice('touch');
        return;
      }
      this.mouseActive = true;
      const r = canvas.getBoundingClientRect();
      this.mouseCanvasX = ((e.clientX - r.left) / r.width) * W;
      this.mouseCanvasY = ((e.clientY - r.top) / r.height) * H;
      if (this.profileOverride === 'auto' || this.profileOverride === 'kb') {
        this.setDevice('kb');
      }
      if (e.button === 0) {
        this.mouseDownLeft = true;
        this.queue('fire');
      } else if (e.button === 2) {
        this.mouseDownRight = true;
        this.queue('grapple');
      } else if (e.button === 1) {
        e.preventDefault();
        this.queue('chrono');
      }
    });

    window.addEventListener('pointerup', (e) => {
      if (e.button === 0) this.mouseDownLeft = false;
      if (e.button === 2) this.mouseDownRight = false;
    });

    canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    window.addEventListener('touchstart', () => {
      if (this.profileOverride === 'auto') {
        this.setDevice('touch');
      }
    });

    window.addEventListener('gamepadconnected', (e) => {
      this.detectedGamepadName = e.gamepad.id || tr`Gamepad ansluten`;
      this.setDevice(this.classifyGamepadDevice(e.gamepad));
    });
  }

  onDeviceChange(fn: (dev: InputDevice) => void): void {
    this.onDeviceChangeListeners.push(fn);
  }

  setProfileOverride(profile: ControllerProfileOverride): void {
    if (profile === this.profileOverride) return;
    this.profileOverride = profile;
    if (profile === 'kb') this.setDevice('kb');
    else if (profile === 'ally') this.setDevice('ally');
    else if (profile === 'ps') this.setDevice('ps');
    else if (profile === 'ipega_std' || profile === 'ipega_hid') this.setDevice('ipega');
    else if (this.activeGamepad) this.setDevice(this.classifyGamepadDevice(this.activeGamepad));
  }

  private classifyGamepadDevice(gp: Gamepad): InputDevice {
    if (this.profileOverride === 'ally') return 'ally';
    if (this.profileOverride === 'ps') return 'ps';
    if (this.profileOverride === 'ipega_std' || this.profileOverride === 'ipega_hid') return 'ipega';
    if (this.profileOverride === 'kb') return 'kb';

    const id = (gp.id || '').toLowerCase();
    if (/asus|ally|rog/i.test(id)) return 'ally';
    const handheld = window.screen.width === 1920 && window.screen.height === 1080 && navigator.maxTouchPoints > 0;
    if (/xbox|xinput/i.test(id)) return handheld ? 'ally' : 'xbox';
    if (/dualsense|dualshock|054c|playstation|ps4|ps5|wireless controller/i.test(id)) {
      return 'ps';
    }
    if (/ipega|pg-9|pg-8|1949|0e8f|2563|shanwan|android gamepad|mocute|gamesir/i.test(id)) {
      return 'ipega';
    }
    if (handheld && gp.mapping === 'standard') {
      return 'ally';
    }
    if (gp.mapping !== 'standard') {
      return 'ipega';
    }
    return 'xbox';
  }

  private setDevice(dev: InputDevice): void {
    if (this.device === dev) return;
    if (dev !== 'kb') this.mouseActive = false;
    this.device = dev;
    for (const fn of this.onDeviceChangeListeners) fn(dev);
  }

  glyph(key: string): string {
    return GLYPHS[this.device][key] ?? key.toUpperCase();
  }

  deviceLabel(): string {
    return GLYPHS[this.device].deviceLabel;
  }

  queue(action: ActionName): void {
    this.queuedPress[action] = true;
  }

  /** As far as the stick is pushed, that fast: straight from nothing at the dead zone to everything at the edge. */
  private radialDeadzone(x: number, y: number, deadzone = 0.07): [number, number, number] {
    const mag = Math.hypot(x, y);
    if (mag < deadzone) return [0, 0, 0];
    const push = Math.min(1, (mag - deadzone) / (1 - deadzone));
    return [(x / mag) * push, (y / mag) * push, push];
  }

  /** Decodes 8-way DirectInput POV Hat axis (used by iPega HID & raw Bluetooth PS4 DualShock 4 on axes[9]) */
  private decodePovHat(val: number | undefined): [number, number] {
    if (val === undefined || Math.abs(val) > 1.05 || (val === 0 && false)) return [0, 0];
    // Neutral on Windows Chromium POV hat is ~1.2857 or >1.05 (or exact 0 on sticks without POV hat, handled by caller checking axes.length >= 10)
    if (val > 1.05 || val < -1.05) return [0, 0];
    // Chromium POV Hat encoding: -1 = Up, -0.714 = UpRight, -0.428 = Right, -0.142 = DownRight, +0.142 = Down, +0.428 = DownLeft, +0.714 = Left, +1.0 = UpLeft
    const step = Math.round(((val + 1) / 2) * 7);
    const dirs: [number, number][] = [
      [0, -1],  // 0: Up (-1.0)
      [1, -1],  // 1: Up-Right (-0.714)
      [1, 0],   // 2: Right (-0.428)
      [1, 1],   // 3: Down-Right (-0.143)
      [0, 1],   // 4: Down (+0.143)
      [-1, 1],  // 5: Down-Left (+0.428)
      [-1, 0],  // 6: Left (+0.714)
      [-1, -1], // 7: Up-Left (+1.0)
    ];
    // Note: if an axis sits at exact 0.0000, it is NOT a pressed POV hat value (none of the 8 steps equal 0.0)
    if (Math.abs(val) < 0.06) return [0, 0];
    return dirs[Math.max(0, Math.min(7, step))] || [0, 0];
  }

  /** Called once per animation frame in FixedLoop; normalizes ROG Ally X, PS4 DS4, iPega HID/XInput & KB+Mouse. */
  poll(rawDt: number, playerX: number, playerY: number): void {
    for (const k in this.justPressedFrame) {
      const action = k as ActionName;
      const left = (this.pendingTime[action] ?? 0) - rawDt;
      this.justPressedFrame[action] = this.justPressedFrame[action] && left > 0;
      if (this.pendingTime[action]) this.pendingTime[action] = Math.max(0, left);
    }
    for (const k in this.queuedPress) {
      if (this.queuedPress[k as ActionName]) {
        this.justPressedFrame[k as ActionName] = true;
        this.queuedPress[k as ActionName] = false;
      }
    }

    // Keyboard directional vector
    const kx =
      (this.keys['ArrowRight'] || this.keys['KeyD'] ? 1 : 0) -
      (this.keys['ArrowLeft'] || this.keys['KeyA'] ? 1 : 0);
    const ky =
      (this.keys['ArrowDown'] || this.keys['KeyS'] ? 1 : 0) -
      (this.keys['ArrowUp'] || this.keys['KeyW'] ? 1 : 0);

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
    let leftX = this.touch.moveX;
    let leftY = this.touch.moveY;

    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    // Pick active gamepad (prefer one with standard mapping or most buttons if multiple virtual HID devices exist, e.g. on ROG Ally X!)
    let gp: Gamepad | null = null;
    for (let i = 0; i < pads.length; i++) {
      const cand = pads[i];
      if (!cand || !cand.connected) continue;
      const standard = cand.mapping === 'standard';
      if (!gp || (standard && gp.mapping !== 'standard') ||
          (standard === (gp.mapping === 'standard') && cand.buttons.length > gp.buttons.length)) {
        gp = cand;
      }
    }
    this.activeGamepad = gp;

    if (gp) {
      this.detectedGamepadName = gp.id || 'Gamepad';
      const devType = this.classifyGamepadDevice(gp);
      const isRawPS4 = devType === 'ps' && gp.mapping !== 'standard';
      const isIpegaHid =
        this.profileOverride === 'ipega_hid' ||
        (devType === 'ipega' && gp.mapping !== 'standard' && this.profileOverride !== 'ipega_std');

      // Left Analog Stick (axes 0, 1 on all XInput, PS4, ROG Ally X & iPega models)
      const [lx, ly, lMag] = this.radialDeadzone(gp.axes[0] || 0, gp.axes[1] || 0, this.padDeadzone);

      // Right Analog Stick: standard uses axes[2],[3]; raw DS4 / iPega HID Z-Rz often puts RY on axes[5] (or axes[3]).
      const rawRx = gp.axes[2] || 0;
      // On a raw DS4 axis 3 is the left trigger, which rests at -1 and would always aim straight up.
      const rawRy =
        gp.axes.length >= 6 &&
        (isRawPS4 || (isIpegaHid && Math.abs(gp.axes[5] || 0) > Math.abs(gp.axes[3] || 0)))
          ? gp.axes[5] || 0
          : gp.axes[3] || 0;
      const [rx, ry, rm] = this.radialDeadzone(rawRx, rawRy, this.padDeadzone + .03);
      rAimX = rx;
      rAimY = ry;
      rMag = rm;
      leftX ||= lx;
      leftY ||= ly;

      const bPressed = (idx: number, thresh = 0.42) =>
        !!gp!.buttons[idx] && (gp!.buttons[idx].pressed || gp!.buttons[idx].value > thresh);

      // D-Pad: Standard buttons 12..15 + iPega/DS4 axes[6]/[7] + POV Hat axes[9] fallback.
      let dpadX = (bPressed(15) ? 1 : 0) - (bPressed(14) ? 1 : 0);
      let dpadY = (bPressed(13) ? 1 : 0) - (bPressed(12) ? 1 : 0);
      if (dpadX === 0 && dpadY === 0 && gp.axes.length >= 8 && gp.mapping !== 'standard') {
        if (Math.abs(gp.axes[6] || 0) > 0.5) dpadX = Math.sign(gp.axes[6]);
        if (Math.abs(gp.axes[7] || 0) > 0.5) dpadY = Math.sign(gp.axes[7]);
      }
      if (dpadX === 0 && dpadY === 0 && gp.axes.length >= 10) {
        const [hx, hy] = this.decodePovHat(gp.axes[9]);
        dpadX = hx;
        dpadY = hy;
      }

      gpx = Math.max(-1, Math.min(1, lx + dpadX));
      gpy = Math.max(-1, Math.min(1, ly + dpadY));

      const anyBtn = gp.buttons.some((b) => b?.pressed || b?.value > 0.35);
      if ((lMag > 0.16 || rMag > 0.16 || dpadX !== 0 || dpadY !== 0 || anyBtn) && this.profileOverride !== 'kb') {
        this.setDevice(devType);
      }

      // Normalize Face, Shoulder, Trigger & System Buttons across ROG Ally X / Xbox, PS4 (Standard & Raw DInput), and iPega (XInput & Android HID).
      // Both thumbs stay on the sticks, so everything that happens often sits under the index fingers.
      let btnSouth = false; // Confirm, and a second jump (A / Cross)
      let btnEast = false;  // Stomp / Back (B / Circle)
      let btnWest = false;  // Parry (X / Square)
      let btnNorth = false; // Use (Y / Triangle)
      let btnL1 = false;    // Rope / Tab Prev
      let btnR1 = false;    // Jump / Tab Next
      let btnL2 = false;    // Dash
      let btnR2 = false;    // Fire
      let btnR3 = false;    // Parry without letting go of the aim
      let btnSelect = false;
      let btnStart = false;

      if (isRawPS4) {
        // Raw DirectInput DualShock 4: 0=Square, 1=Cross, 2=Circle, 3=Triangle, 4=L1, 5=R1, 6=L2, 7=R2, 8=Share, 9=Options
        btnWest = bPressed(0);
        btnSouth = bPressed(1);
        btnEast = bPressed(2);
        btnNorth = bPressed(3);
        btnL1 = bPressed(4);
        btnR1 = bPressed(5);
        btnL2 = bPressed(6, 0.3) || (gp.axes.length >= 5 && (gp.axes[3] || -1) > -0.2);
        btnR2 = bPressed(7, 0.28) || (gp.axes.length >= 5 && (gp.axes[4] || -1) > -0.2);
        btnSelect = bPressed(8);
        btnStart = bPressed(9) || bPressed(13); // Touchpad click = 13 on raw DS4
      } else if (isIpegaHid) {
        // iPega Android/PC HID D-Input layout (PG-9076 / 9083 / 9021 / 9167):
        // Often 0=A, 1=B, 3=X, 4=Y, 6=L1, 7=R1, 8=L2, 9=R2, 10=Select, 11=Start (if >12 buttons without standard mapping)
        const shiftedHid = bPressed(3) || bPressed(4) || bPressed(10) || bPressed(11);
        if (gp.buttons.length >= 12 && !gp.buttons[2]?.pressed && shiftedHid && gp.mapping === '') {
          btnSouth = bPressed(0);
          btnEast = bPressed(1);
          btnWest = bPressed(3) || bPressed(2);
          btnNorth = bPressed(4);
          btnL1 = bPressed(6) || bPressed(4);
          btnR1 = bPressed(7) || bPressed(5);
          btnL2 = bPressed(8, 0.3);
          btnR2 = bPressed(9, 0.28);
          btnSelect = bPressed(10);
          btnStart = bPressed(11);
        } else {
          btnSouth = bPressed(0);
          btnEast = bPressed(1);
          btnWest = bPressed(2);
          btnNorth = bPressed(3);
          btnL1 = bPressed(4);
          btnR1 = bPressed(5);
          btnL2 = bPressed(6, 0.32);
          btnR2 = bPressed(7, 0.28);
          btnSelect = bPressed(8);
          btnStart = bPressed(9);
        }
      } else {
        // Standard W3C Gamepad (ASUS ROG Ally X, Xbox Series/One, Standard PS4/PS5, iPega X-Mode)
        btnSouth = bPressed(0);
        btnEast = bPressed(1);
        btnWest = bPressed(2);
        btnNorth = bPressed(3);
        btnL1 = bPressed(4);
        btnR1 = bPressed(5);
        btnL2 = bPressed(6, 0.32);
        btnR2 = bPressed(7, 0.26);
        btnSelect = bPressed(8);
        btnStart = bPressed(9);
        btnR3 = bPressed(11);
      }

      gpJump = btnR1 || btnSouth;
      gpSlam = btnEast;
      gpDash = btnL2;
      gpGrapple = btnL1;
      gpChrono = btnWest || btnR3;
      gpFire = btnR2;

      const latchEdge = (id: string, cur: boolean, act: ActionName, secondary?: ActionName) => {
        if (cur && !this.prevLogicalGp[id]) {
          this.justPressedFrame[act] = true;
          if (secondary) this.justPressedFrame[secondary] = true;
        }
        this.prevLogicalGp[id] = cur;
      };

      latchEdge('south', btnSouth, 'jump', 'menuConfirm');
      latchEdge('east', btnEast, 'slam', 'menuBack');
      latchEdge('west', btnWest, 'chrono', 'retractBridge');
      latchEdge('north', btnNorth, 'interact');
      latchEdge('l1', btnL1, 'grapple', 'menuTabPrev');
      latchEdge('r1', btnR1, 'jump', 'menuTabNext');
      latchEdge('l2', btnL2, 'dash');
      latchEdge('r2', btnR2, 'fire');
      latchEdge('l3', !isIpegaHid && bPressed(10), 'swapGun');
      latchEdge('r3', btnR3, 'chrono');
      latchEdge('select', btnSelect, 'interact');
      latchEdge('start', btnStart, 'pause', 'retractBridge');
      latchEdge('dpU', dpadY < -0.5, 'menuUp');
      latchEdge('dpD', dpadY > 0.5, 'menuDown');
      latchEdge('dpL', dpadX < -0.5, 'menuLeft');
      latchEdge('dpR', dpadX > 0.5, 'menuRight');

      // Smooth analog stick menu navigation with repeat timer.
      if (this.menuStickCooldown > 0) this.menuStickCooldown -= rawDt;
      if (this.menuStickCooldown <= 0 && lMag > 0.55) {
        if (Math.abs(lx) > Math.abs(ly)) {
          this.justPressedFrame[lx > 0 ? 'menuRight' : 'menuLeft'] = true;
        } else {
          this.justPressedFrame[ly > 0 ? 'menuDown' : 'menuUp'] = true;
        }
        this.menuStickCooldown = 0.18;
      } else if (lMag < 0.3) {
        this.menuStickCooldown = 0;
      }
    }

    this.moveX = kx || this.touch.moveX || gpx;
    this.moveY = ky || this.touch.moveY || gpy;
    const mLen = Math.hypot(this.moveX, this.moveY);
    if (mLen > 1) {
      this.moveX /= mLen;
      this.moveY /= mLen;
    }

    // Aim: a stick first, then the mouse, then the nearest target.
    if (this.touch.aiming) {
      rAimX = this.touch.aimX;
      rAimY = this.touch.aimY;
    }
    if (this.twin.update(rawDt, leftX, leftY, rAimX, rAimY)) this.justPressedFrame.slam = true;
    this.aimHold -= rawDt;
    this.aimIsMemory = false;
    if (this.touch.aiming || rMag > 0.2) {
      const rl = Math.hypot(rAimX, rAimY) || 1;
      this.aimX = rAimX / rl;
      this.aimY = rAimY / rl;
      this.hasManualAim = this.aimFromStick = true;
      this.aimHold = AIM_HOLD;
    } else if (this.aimFromStick && this.aimHold > 0) {
      this.aimIsMemory = true;
      // Let go: the weapon stays where it pointed for a moment instead of jumping to a target.
    } else if (this.device === 'kb' && (this.mouseActive || this.mouseDownLeft)) {
      const dx = this.mouseCanvasX - playerX;
      const dy = this.mouseCanvasY - playerY;
      const dl = Math.hypot(dx, dy) || 1;
      this.aimX = dx / dl;
      this.aimY = dy / dl;
      this.hasManualAim = true;
      this.aimFromStick = false;
    } else {
      this.hasManualAim = this.aimFromStick = false;
    }

    const whirled = this.whirl.update(rawDt, this.aimX, this.aimY, this.aimFromStick ? this.aimHold === AIM_HOLD : this.mouseDownLeft);
    if (whirled) {
      this.justPressedFrame.whirl = true;
      this.whirlDir = whirled;
    }

    for (const action of this.buffered) {
      if (this.justPressedFrame[action] && !this.pendingTime[action]) this.pendingTime[action] = 0.165;
    }
    this.held.jump = !!(this.keys['Space'] || this.keys['KeyW'] || this.keys['ArrowUp'] || gpJump || this.touch.jump);
    this.held.dash = !!(this.keys['ShiftLeft'] || this.keys['ShiftRight'] || gpDash || this.touch.dash);
    this.held.slam = !!(this.keys['KeyS'] || this.keys['ArrowDown'] || gpSlam || this.touch.slam || gpy > 0.58);
    this.held.grapple = !!(this.keys['KeyQ'] || this.mouseDownRight || gpGrapple || this.touch.grapple);
    this.held.chrono = !!(this.keys['KeyF'] || this.keys['KeyC'] || gpChrono || this.touch.chrono);
    this.held.fire = !!(this.mouseDownLeft || this.keys['KeyJ'] || gpFire || this.touch.fire);
  }

  /** Somebody else has the sticks for a moment: whoever shows how it is done. */
  puppet: { press: Set<ActionName>; hold: Set<ActionName> } | null = null;

  /** In slow motion a tap is over long before the jump is, so it counts as held until the top. */
  latched = false;
  /** The jump that is waiting came out of a flick of the stick: a small one, and at an edge none at all. */
  flicked = false;
  /** Somebody else keeps the line held: whoever learns it only has to know when to throw. */
  hangs = false;

  isHeld(action: ActionName): boolean {
    if (this.latched && action === 'jump') return true;
    if (this.hangs && action === 'grapple') return true;
    if (this.puppet) return this.puppet.hold.has(action) || this.puppet.press.has(action);
    return !!this.held[action];
  }

  consumePress(action: ActionName): boolean {
    if (this.puppet) return this.puppet.press.delete(action);
    if (this.justPressedFrame[action]) {
      this.justPressedFrame[action] = false;
      this.pendingTime[action] = 0;
      return true;
    }
    return false;
  }

  /** Drops buffered presses so a key that closed a menu does not also act in the game (or the reverse). */
  clearPresses(): void {
    this.pendingTime = {};
    for (const k in this.justPressedFrame) this.justPressedFrame[k as ActionName] = false;
    for (const k in this.queuedPress) this.queuedPress[k as ActionName] = false;
  }

  peekPress(action: ActionName): boolean {
    if (this.puppet) return this.puppet.press.has(action);
    return !!this.justPressedFrame[action];
  }

  /** Dual-Motor ROG Ally X / PS4 DualShock / iPega Haptic Rumble */
  rumble(strongMag: number, weakMag: number, durationMs: number): void {
    if (!this.hapticsEnabled || !this.activeGamepad) return;
    const act = (this.activeGamepad as any).vibrationActuator;
    if (act && typeof act.playEffect === 'function') {
      act
        .playEffect('dual-rumble', {
          startDelay: 0,
          duration: durationMs,
          weakMagnitude: Math.min(1, weakMag),
          strongMagnitude: Math.min(1, strongMag),
        })
        .catch(() => {});
    } else if (Array.isArray((this.activeGamepad as any).hapticActuators) && (this.activeGamepad as any).hapticActuators[0]?.pulse) {
      (this.activeGamepad as any).hapticActuators[0].pulse(Math.min(1, strongMag), durationMs);
    }
  }
}

export const input = new InputManager();
