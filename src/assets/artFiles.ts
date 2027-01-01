/**
 * Every painted picture in the game. Files are named after the id they belong to, so a new
 * implant, relic or mutation gets its art by dropping `<id>.webp` into the folder.
 */
const FILES = {
  ...import.meta.glob<string>('./art/items/*.webp', { eager: true, query: '?url', import: 'default' }),
  ...import.meta.glob<string>('./art/cards/*.webp', { eager: true, query: '?url', import: 'default' }),
  ...import.meta.glob<string>('./art/world/*.webp', { eager: true, query: '?url', import: 'default' }),
  ...import.meta.glob<string>('./art/scenes/*.webp', { eager: true, query: '?url', import: 'default' }),
  ...import.meta.glob<string>('./art/deaths/*.webp', { eager: true, query: '?url', import: 'default' }),
  ...import.meta.glob<string>('./art/zone-*.webp', { eager: true, query: '?url', import: 'default' }),
};

const URLS = new Map<string, string>();
for (const [path, url] of Object.entries(FILES)) URLS.set(path.slice(path.lastIndexOf('/') + 1, -5), url);

export function artUrl(id: string): string {
  return URLS.get(id) ?? '';
}
