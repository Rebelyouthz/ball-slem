/** The picture a phone puts on its home screen. The page head reads the same key before anything else has loaded. */
const KEY = 'abyssal_icon';
export const HOME_ICONS = ['saw', 'splat', 'pop'] as const;
export type HomeIcon = (typeof HOME_ICONS)[number];

export function homeIcon(): HomeIcon {
  const saved = localStorage.getItem(KEY) as HomeIcon;
  return HOME_ICONS.includes(saved) ? saved : 'saw';
}

export function chooseHomeIcon(name: HomeIcon): void {
  localStorage.setItem(KEY, name);
  for (const link of document.querySelectorAll('link[href*="icons/"]')) {
    link.setAttribute('href', link.getAttribute('href')!.replace(/icons\/[a-z]+/, `icons/${name}`));
  }
}
