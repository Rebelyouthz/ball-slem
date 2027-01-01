import { StuntSchool, practiceFor } from './StuntSchool';
import { TouchEditor } from './TouchEditor';
import { LandingPractice } from './LandingPractice';
import { sfx } from '../../audio/AudioEngine';
import { lang, tr } from '../../i18n';
import { chooseLang, type Lang } from '../../i18n/choice';
import { achievements } from '../../platform/Achievements';
import { rpg } from '../../rpg/Progression';
import { ControllerProfileOverride, input } from '../../input/InputManager';
import { chooseHomeIcon, homeIcon, type HomeIcon } from '../../platform/HomeIcon';
import { nameOf, type Quality, quality } from '../../platform/Quality';
import { savedLevel } from '../../rendering/Watchman';
import { applySettings, fullscreen } from '../../platform/Settings';
import { bus } from '../../core/EventBus';
import { DEFAULT_LIGHT } from '../../rendering/light/Looks';
import { QUALITY_NAMES } from '../Meter';
import { saveStore } from '../../rpg/SaveStore';
import { artUrl } from '../../assets/artFiles';
import { art } from '../Art';
import { Cover } from '../Cover';
import { heading, hints, key } from '../html';
import { escapeHtml, icon } from '../Icons';
import { Screen, UiHost } from '../Screen';
import { coach } from '../TutorialCoach';

const PROFILES: readonly { id: ControllerProfileOverride; label: string }[] = [
  { id: 'auto', label: tr`Automatiskt` },
  { id: 'kb', label: tr`Tangentbord` },
  { id: 'ally', label: 'ROG Ally' },
  { id: 'ps', label: 'PlayStation' },
  { id: 'ipega_std', label: 'iPega X' },
  { id: 'ipega_hid', label: 'iPega HID' },
];

/** Said in both languages, for whoever ended up in the wrong one. */
const LANGUAGE = tr`Språk / Language`;
const LANGS: readonly { v: Lang; label: string }[] = [
  { v: 'en', label: 'English' },
  { v: 'sv', label: 'Svenska' },
];

/** In the order of `LOOKS`. */
const LIGHTS: readonly { v: number; label: string }[] = [
  { v: 0, label: tr`Som förr` },
  { v: 1, label: tr`Mjukt` },
  { v: 2, label: tr`Gruvljus` },
  { v: 3, label: tr`Kolmörkt` },
];
const QUALITIES: readonly { v: Quality; label: string }[] = [
  { v: 'auto', label: tr`Automatiskt` },
  { v: 'low', label: QUALITY_NAMES.low },
  { v: 'mid', label: QUALITY_NAMES.mid },
  { v: 'high', label: QUALITY_NAMES.high },
  { v: 'max', label: QUALITY_NAMES.max },
];
const SHAKE: readonly { v: number; label: string }[] = [
  { v: 1, label: 'Full' },
  { v: 0.4, label: tr`Låg` },
  { v: 0, label: tr`Av` },
];

const FRONTS: readonly { v: string; label: string; src?: string }[] = [
  { v: '', label: tr`Växla` },
  { v: 'bosses', label: tr`Bossarna`, src: 'cover-bosses-small' },
  { v: 'giant', label: tr`Jättevex`, src: 'cover-giant-small' },
  { v: 'fall', label: tr`Fallet`, src: 'cover-fall-small' },
  { v: 'splat', label: tr`Platt`, src: 'cover-splat-small' },
  { v: 'cart', label: tr`Vagnen`, src: 'cover-cart-small' },
  { v: 'eye', label: tr`Ögat`, src: 'cover-eye-small' },
  { v: 'family', label: tr`Familjen`, src: 'cover-family-small' },
  { v: 'off', label: tr`Ingen` },
];

const ICONS: readonly { v: HomeIcon; label: string; src: string }[] = [
  { v: 'saw', label: tr`Sågen`, src: 'icon-saw' },
  { v: 'splat', label: tr`Smällen`, src: 'icon-splat' },
  { v: 'pop', label: tr`Uppåt`, src: 'icon-pop' },
];

const CONTROLS: readonly [string, string][] = [
  ['move', tr`Rulla och styr dashen`],
  ['aim', tr`Sikta, vapen och blick följer med`],
  ['fire', tr`Skjut, rekylen lyfter dig`],
  ['fire', tr`Med spaken ner: slemboll i nyllet, så blir de blinda`],
  ['jump', tr`Hoppa, håll för högre`],
  ['move', tr`Vid en kant: snett upp ger volt, snett ner glider över`],
  ['dash', tr`Dasha åt valfritt håll`],
  ['land', tr`Precis när du landar: hopp rakt upp, rullning snett`],
  ['slam', tr`Markslag`],
  ['whirl', tr`Skjut runt dig åt alla håll`],
  ['jump', tr`I luften: trick, spaken väljer vilket`],
  ['grapple', tr`Håll för att svinga. Släpp när linan blir gyllene.`],
  ['chrono', tr`Parera skott mellan guldmärken`],
  ['chrono', tr`Håll kvar: dela dig, och fienderna jagar den andra halvan`],
  ['interact', tr`Öppna och använd`],
  ['pause', tr`Paus`],
];

export class SettingsScreen extends Screen {
  readonly opaque = true;
  private practice?: LandingPractice;
  private editor?: TouchEditor;
  private school?: StuntSchool;

  private fromArchive=false;
  /** The button that wipes everything has been pressed once. */
  private sure = false;

  get practising() { return !!this.practice?.falling || !!this.school?.active; }

  update(dt: number): void {
    this.practice?.update(dt);
    this.school?.update(dt);
    this.editor?.update(dt);
  }

  leave(): void {
    this.sure = false;
    this.school?.leave();
    this.school=undefined;
    this.editor?.leave();
    this.editor = undefined;
    if (this.practice) sfx.stopLine();
    this.practice = undefined;
  }

  constructor(host: UiHost, private close: () => void) {
    super(host, 'settings-screen');
    this.el.addEventListener('input', (e) => this.slide(e.target as HTMLInputElement));
    // The browser can leave fullscreen on its own, so the switch follows what really happened.
    document.addEventListener('fullscreenchange', () => {
      if (this.el.classList.contains('show')) this.repaint();
    });
  }

  /** A dive cannot be put back together after the page has loaded again. */
  private get diving(): boolean {
    return this.host.sim.mode === 'paused' && !this.host.sim.home;
  }

  startFocus(): string {
    return saveStore.data.settings.beginner ? 'storyMode-guide' : 'storyMode-normal';
  }

  /** The page stays where it was: whoever has just pressed something wants to see what happened. */
  repaint(): void {
    const at = this.el.querySelector('.settings')?.scrollTop ?? 0;
    super.repaint();
    const page = this.el.querySelector('.settings');
    if (page) page.scrollTop = at;
  }

  paint(): void {
    if (this.practice || this.editor || this.school) return;
    const s = saveStore.data.settings;
    const toggle = (act: string, label: string, on: boolean, note = '') =>
      `<div class="set-row"><div><b>${label}</b>${note ? `<span>${note}</span>` : ''}</div><button type="button" class="switch" role="switch" aria-checked="${on}" aria-label="${label}" data-act="${act}" data-nav="${act}"><i></i></button></div>`;
    const choice = <T extends string | number>(act: string, label: string, opts: readonly { v: T; label: string }[], cur: T, note = '') =>
      `<div class="set-row set-row--wide"><div><b>${label}</b>${note ? `<span>${note}</span>` : ''}</div><div class="choice" role="radiogroup" aria-label="${label}">${opts
        .map((o) => `<button type="button" role="radio" aria-checked="${o.v === cur}" class="${o.v === cur ? 'is-on' : ''}" data-act="${act}" data-arg="${o.v}" data-nav="${act}-${o.v}" ${act === 'storyMode' ? `aria-label="${o.label}"` : ''}>${act === 'storyMode' && o.v === cur ? '✓ ' : ''}${o.label}</button>`)
        .join('')}</div></div>`;
    const pictures = (act: string, label: string, opts: readonly { v: string; label: string; src?: string }[], cur: string, note: string, more = '') =>
      `<div class="set-row set-row--wide"><div><b>${label}</b><span>${note}</span></div>${more}<div class="gallery gallery--${act}" role="radiogroup" aria-label="${label}">${opts
        .map((o) => `<button type="button" role="radio" aria-checked="${o.v === cur}" data-act="${act}" data-arg="${o.v}" data-nav="${act}-${o.v}">${o.src ? `<img src="${artUrl(o.src)}" alt="" loading="lazy" decoding="async">` : ''}<span>${o.label}</span></button>`)
        .join('')}</div></div>`;
    const slider = (id: 'musicVolume' | 'effectsVolume' | 'voiceVolume', label: string) => {
      const v = Math.round(s[id] * 100);
      return `<div class="set-row"><label for="set-${id}"><b>${label}</b></label><div class="volume"><input type="range" id="set-${id}" class="range" min="0" max="100" step="10" value="${v}" style="--control-value:${v}" aria-valuetext="${tr`${v} procent`}" data-id="${id}" data-nav="${id}"${s.soundOn ? '' : ' disabled'}><output class="num" for="set-${id}">${v}</output></div></div>`;
    };
    const pad = input.detectedGamepadName;

    this.el.innerHTML = `
      <header class="lab-bar">
        <button type="button" class="btn btn--icon" data-act="back" data-nav="back" aria-label="${tr`Tillbaka`}">${icon('back')}</button>
        <h1 class="lab-bar__title">${tr`Inställningar`}</h1>
      </header>
      <main class="settings scroll">
        <div class="settings__col">
          <section class="plate guide-settings">
            ${heading(art('btn_jump'), tr`Spelläge i berättelsen`, '', 2)}
            ${choice('storyMode', s.beginner ? tr`Nybörjare` : tr`Normal`, [{ v:'normal', label:tr`Normal` },{ v:'guide', label:tr`Nybörjare` }], s.beginner ? 'guide' : 'normal',
              s.beginner ? tr`Vex siktar och skjuter. Håll ner för att landa. Du kan byta mitt i dyket.` : tr`Du styr, siktar och skjuter själv. Byt när du vill utan att börja om.`)}
          </section>
          <section class="plate">
            ${heading(art('set_sound'), tr`Ljud`, '', 2)}
            ${toggle('sound', tr`Allt ljud`, s.soundOn)}
            ${slider('musicVolume', tr`Musik`)}
            ${slider('effectsVolume', tr`Effekter`)}
            ${slider('voiceVolume', tr`Vex och röster`)}
            ${toggle('narration',tr`Talade repliker och tips`,s.narration!==false,tr`Texten syns även utan tal.`)}
          </section>
          <section class="plate">
            ${heading(art('set_screen'), tr`Bild`, '', 2)}
            ${fullscreen.available ? toggle('fullscreen', tr`Helskärm`, fullscreen.on) : ''}
            ${toggle('flash', tr`Blixtar`, s.flashEnabled, tr`Stäng av om du är känslig för blinkande ljus`)}
            ${choice('quality', tr`Grafik`, QUALITIES, s.quality ?? 'auto', (s.quality ?? 'auto') === 'auto' ? tr`Spelet känner av din maskin. Just nu: ${QUALITY_NAMES[nameOf(quality.index)]}.` + (savedLevel() ? ` ${tr`Säkrare ljus ${savedLevel()} är på.`}` : '') : tr`Högre är skarpare med fler skuggor. Välj lägre om det hackar.`)}
            ${choice('light', tr`Ljus`, LIGHTS, s.light ?? DEFAULT_LIGHT, tr`Nya ljuset har lampor som gungar och skuggor som rör sig. Går att byta mitt i ett dyk.`)}
            ${choice('shake', tr`Skärmskakning`, SHAKE, s.shakeScale)}
            ${toggle('fps', tr`Visa bilder per sekund`, !!s.showFps)}
            ${pictures('front', tr`Framsida`, FRONTS, s.cover ?? '', tr`Tavlan som möter dig när spelet startar.`, `<button type="button" class="btn" data-act="show" data-nav="show">${tr`Visa`}</button>`)}
            ${pictures('icon', tr`Ikon på hemskärmen`, ICONS, homeIcon(), tr`Välj bild, ta bort den gamla ikonen från hemskärmen och lägg till spelet igen.`)}
          </section>
          <section class="plate">
            ${heading(art('set_help'), tr`Hjälp`, '', 2)}
            ${this.diving ? `<div class="set-row"><div><b>${LANGUAGE}</b><span>${tr`Går att byta när dyket är slut`}</span></div></div>` : choice('language', LANGUAGE, LANGS, lang)}
            ${toggle('tutorial', tr`Tips under spelet`, s.tutorialEnabled !== false)}
            <div class="set-row"><div><b>${tr`Visa alla tips igen`}</b><span>${tr`Börjar om guiden från början`}</span></div><button type="button" class="btn" data-act="reset" data-nav="reset"><span>${tr`Visa igen`}</span></button></div>
            ${saveStore.hasOld ? `<div class="set-row"><div><b>${tr`Byt sparfil`}</b><span>${tr`Den du lade undan ligger kvar. Du kan byta fram och tillbaka.`}</span></div><button type="button" class="btn" data-act="swap" data-nav="swap"><span>${tr`Byt`}</span></button></div>` : ''}
            ${this.diving ? '' : `<div class="set-row"><div><b>${tr`Börja om från början`}</b><span>${this.sure ? tr`Allt nollställs: guld, hus, rörelser och historien. Den gamla sparfilen läggs undan så att du kan byta tillbaka.` : tr`Som första gången, med film och allt.`}</span></div><button type="button" class="btn${this.sure ? ' btn--sure' : ''}" data-act="wipe" data-nav="wipe"><span>${this.sure ? tr`Ja, börja om` : tr`Börja om`}</span></button></div>`}
          </section>
        </div>
        <section class="plate">
          ${heading(art('set_pad'), tr`Styrning`, '', 2)}
          ${this.diving ? '' : `<div class="set-row"><div><b>${tr`Skolan`}</b><span>${tr`Alla rörelser ligger på startskärmen nu.`}</span></div><button type="button" class="btn btn--go" data-act="to-school" data-nav="to-school">${tr`Till skolan`}</button></div>`}
          ${choice('profile', tr`Kontroll`, PROFILES.map((p) => ({ v: p.id as string, label: p.label })), s.controllerProfile as string, tr`Används nu: ${input.deviceLabel()}${pad ? `, ${escapeHtml(pad)}` : ''}`)}
          <div class="set-row"><div><b>${tr`Pekknappar`}</b><span>${tr`Egna lägen för stående och liggande spel. Djupjakten har fasta knappar.`}</span></div><button class="btn" data-act="layout" data-nav="layout">${tr`Flytta`}</button></div>
          ${choice('travel', tr`Tumrörelse på skärmen`,[80,100,130,160].map(v=>({v,label:v+' %'})),s.touchTravel,tr`Lång rörelse gör det lätt att gå sakta. Full spak är alltid full fart.`)}
          ${toggle('flick',tr`Litet hopp med svep uppåt`,s.flickJump,tr`Hoppknappen fungerar alltid.`)}
          ${choice('deadzone',tr`Dödzon för handkontroll`,[5,7,12,17].map(v=>({v,label:v+' %'})),s.padDeadzone,tr`Öka om Vex driver. Siktspaken har 3 procentenheter extra.`)}
          ${toggle('rivals',tr`Rivaler i Djupjakten`,s.showRivals!==false,tr`Visa nästa spelares djup under tävlingen. Ditt rekord syns när rivalerna är avstängda.`)}
          ${'vibrate' in navigator || pad ? toggle('haptics', 'Vibration', s.hapticsEnabled) : ''}
          <ul class="controls">${CONTROLS.map(([k, label]) => `<li>${key(k)}<span>${label}</span></li>`).join('')}</ul>
        </section>
        <p class="settings__build">${tr`Bygge ${__BUILD__}`}</p>
      </main>
      ${hints(['nav', tr`Välj`], ['confirm', tr`Ändra`], ['back', tr`Tillbaka`])}`;
  }

  /** Follows the thumb without rebuilding the page under it. */
  private slide(el: HTMLInputElement): void {
    const id = el.dataset.id;
    if (id !== 'musicVolume' && id !== 'effectsVolume' && id !== 'voiceVolume') return;
    el.style.setProperty('--control-value', el.value);
    el.setAttribute('aria-valuetext', tr`${el.value} procent`);
    el.nextElementSibling!.textContent = el.value;
    saveStore.data.settings[id] = Number(el.value) / 100;
    applySettings();
    saveStore.saveSoon();
    if (id === 'voiceVolume') sfx.react('happy');
    if (id === 'effectsVolume') sfx.playUiMove();
  }

  startSchool(fromArchive=false){
    this.fromArchive=fromArchive;
    this.school=new StuntSchool(this.el);
    const lesson=fromArchive ? practiceFor(saveStore.data.stuntTarget).id : 'rope';
    this.school.choose(lesson);
    this.host.nav.enter(this.el,lesson);
  }

  act(act: string, arg: string): void {
    const s = saveStore.data.settings;
    switch (act) {
      case 'back':
        this.back();
        return;
      case 'layout':
        this.editor = new TouchEditor(this.el);
        this.host.nav.enter(this.el, 'savePad');
        return;
      case 'defaultPad':
        this.editor?.reset();
        return;
      case 'savePad':
        this.editor?.save();
        this.back();
        return;
      case 'school':
        this.startSchool();
        return;
      case 'drill':
      case 'speed':
        this.school?.choose(arg);
        return;
      case 'to-school':
        this.host.openSchool();
        break;
      case 'practice':
        this.practice = new LandingPractice(this.el);
        this.host.nav.enter(this.el, 'drop');
        return;
      case 'drop':
        this.practice?.start();
        return;
      case 'pace':
        this.practice?.setPace(arg === 'slow');
        return;
      case 'storyMode':
        if (arg !== 'normal' && arg !== 'guide') return;
        if (s.beginner === (arg === 'guide')) return;
        s.beginner = arg === 'guide';
        this.host.sim.assistance.reset();
        input.clearPresses();
        sfx.stopLine();
        if (s.beginner) {
          sfx.warmLine('down');
          sfx.warmLine('fine');
        }
        break;
      case 'narration':
        s.narration=s.narration===false;
        applySettings();
        if(s.narration) void sfx.speak(s.beginner ? 'fine' : 'guide');
        break;
      case 'sound':
        s.soundOn = !s.soundOn;
        break;
      case 'fullscreen':
        void fullscreen.toggle().then((ok) => ok || this.host.refuse(tr`Klicka på knappen med musen eller fingret`));
        return;
      case 'flash':
        s.flashEnabled = !s.flashEnabled;
        break;
      case 'rivals':
        s.showRivals = s.showRivals===false;
        break;
      case 'haptics':
        s.hapticsEnabled = !s.hapticsEnabled;
        break;
      case 'front':
        s.cover = arg || undefined;
        break;
      case 'show':
        new Cover().reveal();
        return;
      case 'icon':
        chooseHomeIcon(arg as HomeIcon);
        break;
      case 'light':
        s.light = Number(arg);
        break;
      case 'quality':
        s.quality = arg as Quality;
        bus.emit('quality:chosen', undefined);
        break;
      case 'fps':
        s.showFps = !s.showFps;
        break;
      case 'wipe':
        if (!this.sure) {
          this.sure = true;
          sfx.playUiMove();
          this.repaint();
          return;
        }
        saveStore.startOver(true);
        achievements.clearSuspendedRun();
        // Every corner of the game starts from nothing, and the surest way there is to start it again.
        sessionStorage.setItem('abyssal_no_ident', '1');
        location.reload();
        return;
      case 'shake':
        s.shakeScale = Number(arg);
        break;
      case 'flick':
        s.flickJump=!s.flickJump;
        break;
      case 'travel':
        s.touchTravel=Number(arg);
        break;
      case 'deadzone':
        s.padDeadzone=Number(arg);
        break;
      case 'profile':
        s.controllerProfile = arg as ControllerProfileOverride;
        break;
      case 'tutorial':
        s.tutorialEnabled = s.tutorialEnabled === false;
        if (!s.tutorialEnabled) coach.completeCurrent(false);
        break;
      case 'language':
        if (arg === lang) return;
        // Names and texts are made while the game loads, so it loads again, without the logo.
        chooseLang(arg as Lang);
        saveStore.flush();
        sessionStorage.setItem('abyssal_no_ident', '1');
        location.reload();
        return;
      case 'swap':
        saveStore.bringBack();
        achievements.clearSuspendedRun();
        rpg.reset();
        applySettings();
        this.host.toasts.push({ title: tr`Sparfil bytt, rekord ${saveStore.data.bestDepth} m`, art: 'record' });
        this.repaint();
        return;
      case 'reset':
        coach.resetAllTutorials();
        this.host.toasts.push({ title: tr`Tipsen visas igen`, art: 'set_help' });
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
    if(this.school){
      if(this.fromArchive){this.close();return;}
      this.leave();
      this.paint();
      this.host.nav.enter(this.el,'school');
      this.el.querySelector('[data-nav=school]')?.scrollIntoView({block:'center'});
      return;
    }
    if (this.editor) {
      this.leave();
      this.paint();
      this.host.nav.enter(this.el, 'layout');
      this.el.querySelector('[data-nav="layout"]')?.scrollIntoView({block:'center'});
      return;
    }
    if (this.practice) {
      this.leave();
      this.paint();
      this.host.nav.enter(this.el, 'practice');
      return;
    }
    this.close();
  }
}
