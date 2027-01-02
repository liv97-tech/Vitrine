import { readFileSync } from 'node:fs';
import deckyPlugin from '@decky/rollup';

/** The version in package.json is the only place it is written. */
const own = {
  name: 'own-version',
  resolveId: (id) => (id === 'own-version' ? '\0own-version' : null),
  load: (id) => (id === '\0own-version' ? `export const version = ${JSON.stringify(JSON.parse(readFileSync('./package.json', 'utf8')).version)};` : null),
};
export default deckyPlugin({ plugins: [own] });
