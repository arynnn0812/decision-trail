// Loaded with `node --import` before the tests (see "npm test" in package.json).
import { register } from 'node:module';

register('./loader.mjs', import.meta.url);
