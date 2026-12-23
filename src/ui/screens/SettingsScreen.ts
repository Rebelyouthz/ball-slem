import { sfx } from '../../audio/AudioEngine';
import { achievements } from '../../platform/Achievements';
import { rpg } from '../../rpg/Progression';
import { ControllerProfileOverride, input } from '../../input/InputManager';
import { applySettings, fullscreen } from '../../platform/Settings';
import { saveStore } from '../../rpg/SaveStore';
import { art } from '../Art';
import { heading, hints, key } from '../html';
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
  ['move', 'Rulla och styr dashen'],
  ['aim', 'Sikta, vapen och blick följer med'],
  ['fire', 'Skjut, rekylen lyfter dig'],
  ['jump', 'Hoppa, håll för högre'],
  ['dash', 'Dasha åt valfritt håll'],
  ['land', 'Precis när du landar: hopp rakt upp, rullning snett'],
  ['slam', 'Markslag'],
  ['whirl', 'Skjut runt dig åt alla håll'],
  ['jump', 'I luften: trick, spaken väljer vilket'],
  ['grapple', 'Lina: svinga, släpp på väg upp'],
  ['chrono', 'Parera skott'],
  ['interact', 'Öppna och använd'],
  ['pause', 'Paus'],
];

export class SettingsScreen extends Screen {
  readonly opaque = true;

  constructor(host: UiHost, private close: () => void) {
    super(host, 'settings-screen');
    this.el.addEventListener('input', (e) => this.slide(e.target as HTMLInputElement));
    // The browser can leave fullscreen on its own, so the switch follows what really happened.
    document.addEventListener('fullscreenchange', () => {
      if (this.el.classList.contains('show')) this.repaint();
    });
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
    const slider = (id: 'musicVolume' | 'effectsVolume', label: string) => {
      const v = Math.round(s[id] * 100);
      return `<div class="set-row"><label for="set-${id}"><b>${label}</b></label><div class="volume"><input type="range" id="set-${id}" class="range" min="0" max="100" step="10" value="${v}" style="--control-value:${v}" aria-valuetext="${v} procent" data-id="${id}" data-nav="${id}"${s.soundOn ? '' : ' disabled'}><output class="num" for="set-${id}">${v}</output></div></div>`;
    };
    const pad = input.detectedGamepadName;

    this.el.innerHTML = `
      <header class="lab-bar">
        <button type="button" class="btn btn--icon" data-act="back" data-nav="back" aria-label="Tillbaka">${icon('back')}</button>
        <h1 class="lab-bar__title">Inställningar</h1>
      </header>
      <main class="settings scroll">
        <div class="settings__col">
          <section class="plate">
            ${heading(art('set_sound'), 'Ljud', '', 2)}
            ${toggle('sound', 'Allt ljud', s.soundOn)}
            ${slider('musicVolume', 'Musik')}
            ${slider('effectsVolume', 'Effekter')}
          </section>
          <section class="plate">
            ${heading(art('set_screen'), 'Bild', '', 2)}
            ${fullscreen.available ? toggle('fullscreen', 'Helskärm', fullscreen.on) : ''}
            ${toggle('flash', 'Blixtar', s.flashEnabled, 'Stäng av om du är känslig för blinkande ljus')}
            ${choice('shake', 'Skärmskakning', SHAKE, s.shakeScale)}
          </section>
          <section class="plate">
            ${heading(art('set_help'), 'Hjälp', '', 2)}
            ${toggle('tutorial', 'Tips under spelet', s.tutorialEnabled !== false)}
            <div class="set-row"><div><b>Visa alla tips igen</b><span>Börjar om guiden från början</span></div><button type="button" class="btn" data-act="reset" data-nav="reset"><span>Visa igen</span></button></div>
            ${saveStore.hasOld ? '<div class="set-row"><div><b>Byt sparfil</b><span>Den från före historien ligger kvar. Du kan byta fram och tillbaka.</span></div><button type="button" class="btn" data-act="swap" data-nav="swap"><span>Byt</span></button></div>' : ''}
          </section>
        </div>
        <section class="plate">
          ${heading(art('set_pad'), 'Styrning', '', 2)}
          ${choice('profile', 'Kontroll', PROFILES.map((p) => ({ v: p.id as string, label: p.label })), s.controllerProfile as string, `Används nu: ${input.deviceLabel()}${pad ? `, ${escapeHtml(pad)}` : ''}`)}
          ${toggle('haptics', 'Vibration', s.hapticsEnabled)}
          <ul class="controls">${CONTROLS.map(([k, label]) => `<li>${key(k)}<span>${label}</span></li>`).join('')}</ul>
        </section>
      </main>
      ${hints(['nav', 'Välj'], ['confirm', 'Ändra'], ['back', 'Tillbaka'])}`;
  }

  /** Follows the thumb without rebuilding the page under it. */
  private slide(el: HTMLInputElement): void {
    const id = el.dataset.id;
    if (id !== 'musicVolume' && id !== 'effectsVolume') return;
    el.style.setProperty('--control-value', el.value);
    el.setAttribute('aria-valuetext', `${el.value} procent`);
    el.nextElementSibling!.textContent = el.value;
    saveStore.data.settings[id] = Number(el.value) / 100;
    applySettings();
    saveStore.saveSoon();
    if (id === 'effectsVolume') sfx.playUiMove();
  }

  act(act: string, arg: string): void {
    const s = saveStore.data.settings;
    switch (act) {
      case 'back':
        this.back();
        return;
      case 'sound':
        s.soundOn = !s.soundOn;
        break;
      case 'fullscreen':
        void fullscreen.toggle().then((ok) => ok || this.host.refuse('Klicka på knappen med musen eller fingret'));
        return;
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
        break;
      case 'tutorial':
        s.tutorialEnabled = s.tutorialEnabled === false;
        if (!s.tutorialEnabled) coach.completeCurrent(false);
        break;
      case 'swap':
        saveStore.bringBack();
        achievements.clearSuspendedRun();
        rpg.reset();
        applySettings();
        this.host.toasts.push({ title: `Sparfil bytt, rekord ${saveStore.data.bestDepth} m`, art: 'record' });
        this.repaint();
        return;
      case 'reset':
        coach.resetAllTutorials();
        this.host.toasts.push({ title: 'Tipsen visas igen', art: 'set_help' });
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
