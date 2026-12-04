/**
 * Test-only module hooks, so Node's test runner can load the app's backend
 * code without a build step:
 * - files under src/ are treated as ES modules, and their extensionless
 *   relative imports resolve as the Forge bundler resolves them
 *   ('./similarity' → similarity.js, './resolvers' → resolvers/index.js);
 * - @forge/sql, @forge/api and @forge/resolver are replaced by the small
 *   in-memory fakes in tests/mocks/.
 * Registered by tests/helpers/register.mjs (see "npm test" in package.json).
 */
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const SRC = new URL('../../src/', import.meta.url).href;
const MOCKS = {
  '@forge/sql': '../mocks/forge-sql.mjs',
  '@forge/api': '../mocks/forge-api.mjs',
  '@forge/resolver': '../mocks/forge-resolver.mjs',
};

export async function resolve(specifier, context, nextResolve) {
  if (MOCKS[specifier]) {
    return { url: new URL(MOCKS[specifier], import.meta.url).href, shortCircuit: true };
  }
  const fromSrc = context.parentURL?.startsWith(SRC);
  const relative = specifier.startsWith('./') || specifier.startsWith('../');
  if (fromSrc && relative && !/\.[cm]?jsx?$/.test(specifier)) {
    for (const candidate of [`${specifier}.js`, `${specifier}/index.js`]) {
      const url = new URL(candidate, context.parentURL);
      if (existsSync(fileURLToPath(url))) return { url: url.href, shortCircuit: true };
    }
  }
  return nextResolve(specifier, context);
}

export async function load(url, context, nextLoad) {
  if (url.startsWith(SRC) && url.endsWith('.js')) {
    const result = await nextLoad(url, { ...context, format: 'module' });
    return { ...result, format: 'module', shortCircuit: true };
  }
  return nextLoad(url, context);
}
