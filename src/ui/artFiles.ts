/**
 * Every painted picture in the interface. Files are named after the id they belong to, so a new
 * implant, relic or mutation gets its art by dropping `<id>.webp` into the folder.
 */
const FILES = {
  ...import.meta.glob<string>('../assets/art/items/*.webp', { eager: true, query: '?url', import: 'default' }),
  ...import.meta.glob<string>('../assets/art/cards/*.webp', { eager: true, query: '?url', import: 'default' }),
};

const URLS = new Map<string, string>();
for (const [path, url] of Object.entries(FILES)) URLS.set(path.slice(path.lastIndexOf('/') + 1, -5), url);

export function artUrl(id: string): string {
  return URLS.get(id) ?? '';
}
