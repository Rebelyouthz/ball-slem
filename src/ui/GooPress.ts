/**
 * Every button in the game is a little wet: it gives when it is pressed, springs back, and some of it comes off.
 * The drops are a handful of elements that are used over and over, and only their transform and opacity change.
 */
const SETS = 3, DROPS = 7;
const BUTTONS = 'button, .btn, [data-act]';

export function gooPress(root: HTMLElement): void {
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  if (calm.matches || !('animate' in Element.prototype)) return;
  const layer = document.createElement('div');
  layer.className = 'goo-press';
  layer.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < SETS * DROPS; i++) layer.append(document.createElement('i'));
  root.append(layer);
  const drops = [...layer.children] as HTMLElement[];
  let set = 0;

  // A click also comes from the keyboard and the gamepad, and then it is in the middle of the button.
  document.addEventListener('click', (e) => {
    const el = (e.target as Element | null)?.closest?.<HTMLElement>(BUTTONS);
    if (!el || el.closest('#touch-controls') || (el as HTMLButtonElement).disabled) return;
    const box = el.getBoundingClientRect();
    if (!box.width) return;
    const big = Math.min(1, box.width / 260), at = e.clientX || e.clientY;
    const x = at ? e.clientX : box.left + box.width / 2, y = at ? e.clientY : box.top + box.height / 2;
    el.animate([{ scale: '1 1' }, { scale: `${1.03 - big * 0.015} 0.92` }, { scale: `${0.985 + big * 0.005} 1.05` }, { scale: '1.006 0.985' }, { scale: '1 1' }], { duration: 330, easing: 'cubic-bezier(.2,.8,.3,1)' });
    const color = getComputedStyle(el).getPropertyValue('--accent').trim() || '#3df28f';
    layer.style.setProperty('--goo', color);
    for (let i = 0; i < DROPS; i++) {
      const d = drops[set * DROPS + i], a = -Math.PI / 2 + (i / (DROPS - 1) - 0.5) * 3.4 + (Math.random() - 0.5) * 0.5, far = 26 + Math.random() * 44;
      const dx = Math.cos(a) * far, dy = Math.sin(a) * far, size = 0.5 + Math.random() * 0.9;
      const from = `translate(${x}px, ${y}px)`;
      d.animate(
        [
          { transform: `${from} scale(${size * 0.4})`, opacity: 1 },
          { transform: `${from} translate(${dx}px, ${dy}px) scale(${size}, ${size * 1.15})`, opacity: 1, offset: 0.38, easing: 'cubic-bezier(.5,0,.9,.6)' },
          { transform: `${from} translate(${dx * 1.25}px, ${dy + 74}px) scale(${size * 0.55}, ${size * 1.5})`, opacity: 0 },
        ],
        { duration: 430 + Math.random() * 190, easing: 'cubic-bezier(.1,.7,.4,1)' }
      );
    }
    set = (set + 1) % SETS;
  }, { passive: true, capture: true });
}
