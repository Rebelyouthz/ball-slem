import { ANDROID, DESKTOP, fillScreen } from '../edition';
import { sfx } from '../audio/AudioEngine';
import { input } from '../input/InputManager';
import { cam } from '../rendering/Camera2D';
import { saveStore } from '../rpg/SaveStore';

/** Hands the saved choices to the parts of the game that use them. */
export function applySettings(): void {
  const s = saveStore.data.settings;
  sfx.setNarration(s.narration!==false);
  sfx.setMuted(!s.soundOn);
  sfx.setVolumes(s.musicVolume, s.effectsVolume, s.voiceVolume);
  cam.shakeScale = s.shakeScale;
  cam.flashEnabled = s.flashEnabled;
  input.hapticsEnabled = s.hapticsEnabled;
  input.padDeadzone = [5,7,12,17].includes(s.padDeadzone) ? s.padDeadzone/100 : .07;
  input.touchTravel = [80,100,130,160].includes(s.touchTravel) ? s.touchTravel/100 : 1.3;
  input.flickJump = s.flickJump!==false;
  input.setProfileOverride(s.controllerProfile);
}

export function toggleSound(): void {
  saveStore.data.settings.soundOn = !saveStore.data.settings.soundOn;
  applySettings();
  saveStore.save();
}

interface KeyboardLock {
  lock?(keys: string[]): Promise<void>;
}

/** Fullscreen for the whole page, so menus and toasts come along. */
export const fullscreen = {
  /** The program opens over the whole screen. */
  filled: true,
  /** iPhones have no fullscreen for pages, and the app never has anything else. */
  get available(): boolean {
    return DESKTOP || (!ANDROID && document.fullscreenEnabled === true);
  },
  get on(): boolean {
    return DESKTOP ? this.filled : document.fullscreenElement !== null;
  },
  /** Resolves to false when the browser says no, which it does without a fresh click or key press. */
  async toggle(): Promise<boolean> {
    if (DESKTOP) {
      this.filled = await fillScreen();
      return true;
    }
    try {
      if (this.on) await document.exitFullscreen();
      else {
        await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
        // Escape pauses the dive instead of leaving fullscreen, where the browser allows it.
        await (navigator as Navigator & { keyboard?: KeyboardLock }).keyboard?.lock?.(['Escape'])?.catch(() => {});
      }
      return true;
    } catch {
      return false;
    }
  },
};
