import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';

const source = await readFile(new URL('../src/currentLocation.ts', import.meta.url), 'utf8');
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
});

function loadLocation(getCurrentPosition, androidSettings) {
  const exports = {};
  runInNewContext(outputText, {
    exports,
    navigator: { geolocation: { getCurrentPosition } },
    require: () => ({
      Capacitor: {
        getPlatform: () => androidSettings ? 'android' : 'web',
        isPluginAvailable: () => Boolean(androidSettings),
      },
      registerPlugin: () => androidSettings,
    }),
  });
  return exports;
}

test('Android with Location turned off reports the setting before asking for coordinates', async () => {
  let openedLocationSettings;
  const location = loadLocation(() => assert.fail('Device location is off'), {
    isEnabled: async () => ({ enabled: false }),
    open: async options => { openedLocationSettings = !options.appPermissions; },
  });

  await assert.rejects(location.getCurrentLocation(new AbortController().signal), { reason: 'disabled' });
  await location.openAndroidLocationSettings('disabled');
  assert.equal(openedLocationSettings, true);
});

test('location retries with lower accuracy after a precise request times out', async () => {
  const attempts = [];
  const coords = { latitude: 30.19, longitude: 31.13, accuracy: 180 };
  const location = loadLocation((success, failure, options) => {
    attempts.push(options.enableHighAccuracy);
    if (options.enableHighAccuracy) failure({ code: 3 });
    else success({ coords });
  });

  assert.equal(await location.getCurrentLocation(new AbortController().signal), coords);
  assert.deepEqual(attempts, [true, false]);
});

test('denied location permission ends the request without retrying', async () => {
  let attempts = 0;
  const location = loadLocation((success, failure) => {
    attempts++;
    failure({ code: 1 });
  });

  await assert.rejects(location.getCurrentLocation(new AbortController().signal), { reason: 'denied' });
  assert.equal(attempts, 1);
});
