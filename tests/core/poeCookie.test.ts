import test from 'node:test';
import assert from 'node:assert/strict';

import {
  POE_CN_SESSION_COOKIE_NAMES,
  extractPoeCnCookie,
  type CookieLike,
} from '../../src/core/poeCookie.ts';

const CN_DOMAIN = 'poe.game.qq.com';

test('POE_CN_SESSION_COOKIE_NAMES covers CN + global session names', () => {
  for (const n of ['POE_CN_SESSID', 'POESESSID', 'POE_CN_COOKIE']) assert.ok(POE_CN_SESSION_COOKIE_NAMES.includes(n), n);
});

test('extractPoeCnCookie: picks session cookie on CN domain; builds cookie string; does not invent', () => {
  const cookies: CookieLike[] = [
    { name: 'other', value: 'x', domain: '.qq.com' },
    { name: 'POE_CN_SESSID', value: 'abc123', domain: '.poe.game.qq.com' },
    { name: 'lang', value: 'zh-CN', domain: CN_DOMAIN },
  ];
  const r = extractPoeCnCookie(cookies, [CN_DOMAIN]);
  assert.ok(r);
  assert.equal(r.sessid, 'abc123');
  assert.equal(r.sessionName, 'POE_CN_SESSID');
  assert.ok(r.cookieString.includes('POE_CN_SESSID=abc123'));
  assert.ok(r.cookieString.includes('lang=zh-CN'));
  assert.ok(!('POE_CN_COOKIE' in r)); // 不返回“空”字段；未验证
});

test('extractPoeCnCookie: global POESESSID on CN domain counts; case-insensitive name', () => {
  const r = extractPoeCnCookie([{ name: 'poesessid', value: 'Z', domain: '.poe.game.qq.com' }], [CN_DOMAIN]);
  assert.ok(r); assert.equal(r.sessionName, 'poesessid'); assert.equal(r.sessid, 'Z');
});

test('extractPoeCnCookie: ignores cookies on non-PoE domains; returns null when no session cookie', () => {
  assert.equal(extractPoeCnCookie([{ name: 'POESESSID', value: 'x', domain: 'evil.example' }], [CN_DOMAIN]), null);
  assert.equal(extractPoeCnCookie([{ name: 'lang', value: 'x', domain: CN_DOMAIN }], [CN_DOMAIN]), null);
  assert.equal(extractPoeCnCookie([], [CN_DOMAIN]), null);
});

test('extractPoeCnCookie: blank session value ignored', () => {
  assert.equal(extractPoeCnCookie([{ name: 'POE_CN_SESSID', value: '   ', domain: CN_DOMAIN }], [CN_DOMAIN]), null);
});
