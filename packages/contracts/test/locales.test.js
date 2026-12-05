const test = require('node:test');
const assert = require('node:assert/strict');
const { resolveLocale, directionOf, isSupportedLocale, TRANSLATED_LOCALES } = require('../dist/index.js');

test('exact device locale wins', () => {
  assert.equal(resolveLocale(['fa']), 'fa');
  assert.equal(resolveLocale(['ky']), 'ky');
});

test('region variants resolve', () => {
  assert.equal(resolveLocale(['en-GB']), 'en-GB');
  assert.equal(resolveLocale(['fa-IR']), 'fa');
  assert.equal(resolveLocale(['zh']), 'zh-HK');
});

test('underscore form is accepted', () => {
  assert.equal(resolveLocale(['fa_IR']), 'fa');
});

test('unsupported or missing detection falls back to english', () => {
  assert.equal(resolveLocale(['xx-YY']), 'en');
  assert.equal(resolveLocale([]), 'en');
  assert.equal(resolveLocale(undefined), 'en');
  assert.equal(resolveLocale([null, 42, '']), 'en');
});

test('rtl detection covers persian, arabic, hebrew', () => {
  for (const locale of ['fa', 'ar', 'iw']) assert.equal(directionOf(locale), 'rtl');
  for (const locale of ['en', 'ky', 'de']) assert.equal(directionOf(locale), 'ltr');
});

test('catalogue includes required languages', () => {
  for (const locale of ['en', 'fa', 'ky']) assert.ok(isSupportedLocale(locale));
  assert.deepEqual(TRANSLATED_LOCALES, ['en', 'fa', 'ky']);
});
