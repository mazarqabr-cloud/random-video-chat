const test = require('node:test');
const assert = require('node:assert/strict');
const {
  resolveLocale, directionOf, isSupportedLocale, TRANSLATED_LOCALES, SELECTABLE_LOCALES, DEFAULT_LOCALE,
} = require('../dist/index.js');

// resolveLocale is not wired into the app in this version (manual selection
// only). It stays covered so the extensibility path keeps working.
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

test('this version ships english and persian only', () => {
  assert.equal(DEFAULT_LOCALE, 'en');
  assert.deepEqual(TRANSLATED_LOCALES, ['en', 'fa']);
  assert.deepEqual(SELECTABLE_LOCALES, ['en', 'fa']);
  for (const locale of ['en', 'fa']) assert.ok(isSupportedLocale(locale));
});

test('the registry stays extensible beyond the shipped languages', () => {
  // A locale can be added later without touching resolution or direction logic.
  assert.ok(isSupportedLocale('ky'));
  assert.ok(isSupportedLocale('ar'));
  assert.equal(directionOf('ar'), 'rtl');
});
