import { expect, it } from 'vitest';
import { programOf } from '../src/platform/Fresh';

it('knows one version of the page from another', () => {
  const page = (n: string) => `<head><script type="module" crossorigin src="./assets/index-${n}.js"></script></head>`;
  expect(programOf(page('AAA'))).toBe('index-AAA.js');
  expect(programOf(page('BBB'))).not.toBe(programOf(page('AAA')));
  expect(programOf('<html>404</html>')).toBe('');
});
