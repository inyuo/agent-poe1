import test from 'node:test';
import assert from 'node:assert/strict';

import { poeHost, marketBaseUrl, poeNinjaBuildsUrl, sanitizeOpenUrl, type PoeRealmLike } from '../../src/core/poeLinks.ts';

test('poeHost: CN/global/tw', () => {
  assert.equal(poeHost('cn'), 'https://poe.game.qq.com');
  assert.equal(poeHost('global'), 'https://www.pathofexile.com');
  assert.equal(poeHost('tw'), 'https://pathofexile.tw');
  assert.equal(poeHost('pc' as PoeRealmLike), 'https://www.pathofexile.com'); // PoeApiRealm pc -> global
});

test('marketBaseUrl: 对应服务器网页市集 read-only', () => {
  assert.equal(marketBaseUrl('cn'), 'https://poe.game.qq.com/trade');
  assert.equal(marketBaseUrl('global'), 'https://www.pathofexile.com/trade');
});

test('poeNinjaBuildsUrl: zh-tw poe1 builds; no scraping; optional query passthrough safe', () => {
  assert.equal(poeNinjaBuildsUrl(), 'https://poe.ninja/zh-tw/poe1/builds');
  assert.equal(poeNinjaBuildsUrl('zh-tw'), 'https://poe.ninja/zh-tw/poe1/builds');
  assert.ok(poeNinjaBuildsUrl('zh-tw', { league: 'S31赛季' }).startsWith('https://poe.ninja/zh-tw/poe1/builds'));
});

test('sanitizeOpenUrl: http/https only; no userinfo; no javascript/file', () => {
  assert.equal(sanitizeOpenUrl('https://poe.ninja/zh-tw/poe1/builds'), 'https://poe.ninja/zh-tw/poe1/builds');
  assert.equal(sanitizeOpenUrl('https://poe.game.qq.com/trade'), 'https://poe.game.qq.com/trade');
  assert.equal(sanitizeOpenUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeOpenUrl('file:///etc/passwd'), null);
  assert.equal(sanitizeOpenUrl('https://user:pass@x.example'), null);
  assert.equal(sanitizeOpenUrl(''), null);
});
