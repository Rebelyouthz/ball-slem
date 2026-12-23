import { Screen, UiHost } from '../Screen';

/**
 * A panel over the game in a native `<dialog>`. The browser makes the rest of the page inert and keeps
 * it on top. Esc and the back gesture go through the game's own "back", like on every other screen.
 */
export abstract class DialogScreen extends Screen {
  private readonly box: HTMLDialogElement;

  constructor(host: UiHost, id: string) {
    super(host, id);
    this.box = this.el as HTMLDialogElement;
    this.box.addEventListener('cancel', (e) => {
      e.preventDefault();
      if (this.box.open) this.back();
    });
  }

  show(): void {
    super.show();
    if (!this.box.open) this.box.showModal();
  }

  hide(): void {
    super.hide();
    if (this.box.open) this.box.close();
  }
}
