import { tr } from '../i18n';
import { saveStore } from '../rpg/SaveStore';

/** Create a single inline player only on request. Input changes rebuild the shelf. */
export class ArchiveReel {
  private looks=false;
  private film?: HTMLVideoElement;

  mount(root: HTMLElement) {
    const shelf = root.querySelector<HTMLDetailsElement>(this.looks ? '.look-book' : '.wild-book');
    const box = shelf?.querySelector<HTMLElement>('.wild-reel');
    const film = this.film;
    if (!box || !shelf || !film) return;
    const button = box.querySelector('button')!;
    button.dataset.idle??=button.textContent??'';
    const label = () => {
      button.textContent = film.error ? tr`Kan inte spela klippet. Försök igen.` : film.ended ? tr`Spela igen` :
        film.paused ? tr`Fortsätt` : tr`Pausa`;
    };
    shelf.ontoggle = () => { if (!shelf.open) film.pause(); };
    film.onplay = film.onpause = film.onended = film.onerror = label;
    box.prepend(film);
    label();
  }

  toggle(root: HTMLElement, looks:boolean) {
    if(this.looks!==looks) this.close();
    this.looks=looks;
    if (this.film?.error) this.close();
    if (!this.film) {
      const film = this.film = document.createElement('video');
      film.controls = true;
      film.playsInline = true;
      film.setAttribute('aria-label', looks ? tr`Sista miner` : tr`Vilda byggen`);
      const settings = saveStore.data.settings;
      film.muted = !settings.soundOn || !settings.effectsVolume;
      film.volume = settings.effectsVolume;
      film.src = looks ? 'last-looks.mp4' : 'wild-builds.mp4';
      this.mount(root);
    }
    const film = this.film;
    if (film.paused) {
      if (film.ended) film.currentTime = 0;
      void film.play().catch(() => { /* Keep native controls available for a direct tap. */ });
    } else film.pause();
    film.parentElement?.scrollIntoView({block:'center',behavior:'instant'});
  }

  close() {
    const film = this.film;
    if (!film) return;
    film.pause();
    film.onplay = film.onpause = film.onended = film.onerror = null;
    const button=film.parentElement?.querySelector('button');
    if(button?.dataset.idle) button.textContent=button.dataset.idle;
    film.removeAttribute('src');
    film.load();
    film.remove();
    this.film = undefined;
  }
}
