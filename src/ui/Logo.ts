import { artUrl } from '../assets/artFiles';

/** The painted wordmark. Falls back to set type if the picture is missing. */
export function logoImg(): string {
  const url = artUrl('logo');
  return url
    ? `<img src="${url}" alt="Abyssal Slime" draggable="false">`
    : '<span class="logo__type">Abyssal<br>Slime</span>';
}
