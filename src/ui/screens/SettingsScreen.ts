import { sfx } from '../../audio/AudioEngine';
import { ControllerProfileOverride, input } from '../../input/InputManager';
import { cam } from '../../rendering/Camera2D';
import { saveStore } from '../../rpg/Progression';
import { hints } from '../html';
import { escapeHtml, icon } from '../Icons';
import { Screen, UiHost } from '../Screen';
import { coach } from '../TutorialCoach';

const PROFILES: readonly { id: ControllerProfileOverride; label: string }[] = [
  { id: 'auto', label: 'Automatiskt' },
  { id: 'kb', label: 'Tangentbord' },
  { id: 'ally', label: 'ROG Ally' },
  { id: 'ps', label: 'PlayStation' },
  { id: 'ipega_std', label: 'iPega X' },
  { id: 'ipega_hid', label: 'iPega HID' },
];

const SHAKE: readonly { v: number; label: string }[] = [
  { v: 1, label: 'Full' },
  { v: 0.4, label: 'Låg' },
  { v: 0, label: 'Av' },
];

const CONTROLS: readonly [string, string][] = [
  ['move', 'Rulla och sikta dash'],
  ['jump', 'Hoppa, håll för högre'],
  ['dash', 'Dasha åt valfritt håll'],
  ['fire', 'Skjut, rekylen lyfter dig'],
  ['slam', 'Stomp-dash rakt ner'],
  ['grapple', 'Lina: svinga, släpp på väg upp'],
  ['chrono', 'Parera skott'],
  ['interact', 'Öppna och använd'],
  ['pause', 'Paus'],
];

export class SettingsScreen extends Screen {
  readonly opaque = true;

  constructor(host: UiHost, private close: () => void) {
    super(host, 'settings-screen');
  }

  startFocus(): string {
    return 'sound';
  }

  paint(): void {
    const s = saveStore.data.settings;
    const toggle = (act: string, label: string, on: boolean, note = '') =>
      `<div class="set-row"><div><b>${label}</b>${note ? `<span>${note}</span>` : ''}</div><button type="button" class="switch" role="switch" aria-checked="${on}" aria-label="${label}" data-act="${act}" data-nav="${act}"><i></i></button></div>`;
    const choice = <T extends string | number>(act: string, label: string, opts: readonly { v: T; label: string }[], cur: T, note = '') =>
      `<div class="set-row set-row--wide"><div><b>${label}</b>${note ? `<span>${note}</span>` : ''}</div><div class="choice" role="radiogroup" aria-label="${label}">${opts
        .map((o) => `<button type="button" role="radio" aria-checked="${o.v === cur}" class="${o.v === cur ? 'is-on' : ''}" data-act="${act}" data-arg="${o.v}" data-nav="${act}-${o.v}">${o.label}</button>`)
        .join('')}</div></div>`;
    const pad = input.detectedGamepadName;

    this.el.innerHTML = `
      <header class="lab-bar">
        <button type="button" class="btn btn--icon" data-act="back" data-nav="back" aria-label="Tillbaka">${icon('back')}</button>
        <h1 class="lab-bar__title">Inställningar</h1>
      </header>
      <main class="settings scroll">
        <section class="plate">
          <h2 class="section-title">${icon('sound')}Ljud och bild</h2>
          ${toggle('sound', 'Ljud', !sfx.muted)}
          ${toggle('flash', 'Blixtar', s.flashEnabled, 'Stäng av om du är känslig för blinkande ljus')}
          ${choice('shake', 'Skärmskakning', SHAKE, s.shakeScale)}
        </section>
        <section class="plate">
          <h2 class="section-title">${icon('gamepad')}Styrning</h2>
          ${choice('profile', 'Kontroll', PROFILES.map((p) => ({ v: p.id as string, label: p.label })), s.controllerProfile as string, `Används nu: ${input.deviceLabel()}${pad ? `, ${escapeHtml(pad)}` : ''}`)}
          ${toggle('haptics', 'Vibration', s.hapticsEnabled)}
          <ul class="controls">${CONTROLS.map(([k, label]) => `<li><kbd>${input.glyph(k)}</kbd><span>${label}</span></li>`).join('')}</ul>
        </section>
        <section class="plate">
          <h2 class="section-title">${icon('info')}Hjälp</h2>
          ${toggle('tutorial', 'Tips under spelet', s.tutorialEnabled !== false)}
          <div class="set-row"><div><b>Visa alla tips igen</b><span>Börjar om guiden från början</span></div><button type="button" class="btn" data-act="reset" data-nav="reset"><span>Visa igen</span></button></div>
        </section>
      </main>
      ${hints(['nav', 'Välj'], ['confirm', 'Ändra'], ['back', 'Tillbaka'])}`;
  }

  act(act: string, arg: string): void {
    const s = saveStore.data.settings;
    switch (act) {
      case 'back':
        this.back();
        return;
      case 'sound':
        sfx.setMuted(!sfx.muted);
        break;
      case 'flash':
        s.flashEnabled = !s.flashEnabled;
        break;
      case 'haptics':
        s.hapticsEnabled = !s.hapticsEnabled;
        break;
      case 'shake':
        s.shakeScale = Number(arg);
        break;
      case 'profile':
        s.controllerProfile = arg as ControllerProfileOverride;
        input.setProfileOverride(s.controllerProfile);
        break;
      case 'tutorial':
        s.tutorialEnabled = s.tutorialEnabled === false;
        if (!s.tutorialEnabled) coach.completeCurrent(false);
        break;
      case 'reset':
        coach.resetAllTutorials();
        this.host.toasts.push({ title: 'Tipsen visas igen', iconName: 'info' });
        break;
      default:
        return;
    }
    applySettings();
    saveStore.save();
    sfx.playUiMove();
    this.repaint();
  }

  back(): void {
    this.close();
  }
}

/** Hands the saved choices to the parts of the game that use them. */
export function applySettings(): void {
  const s = saveStore.data.settings;
  cam.shakeScale = s.shakeScale;
  cam.flashEnabled = s.flashEnabled;
  input.hapticsEnabled = s.hapticsEnabled;
}
