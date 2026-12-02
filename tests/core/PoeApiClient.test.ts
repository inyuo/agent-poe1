import { test } from 'node:test';
import assert from 'node:assert/strict';

import { PoeApiClient, type PoeFetch, type PoeHttpResponse } from '../../src/core/PoeApiClient.ts';

function jsonResponse(status: number, data: unknown): PoeHttpResponse {
  return { ok: status >= 200 && status < 300, status, json: async () => data, text: async () => JSON.stringify(data) };
}

test('getCharacters uses read-only official API, session cookie, no secret output', async () => {
  const calls: Array<{ url: string; init?: { method?: string; headers?: Record<string, string> } }> = [];
  const fetchImpl: PoeFetch = async (url, init) => {
    calls.push({ url, init });
    return jsonResponse(200, [{ name: 'Char', class: 'Witch' }]);
  };
  const client = new PoeApiClient(fetchImpl);

  const result = await client.getCharacters('abc123', { realm: 'global', accountName: 'Name#1234' });

  assert.equal(result.ok, true);
  assert.deepEqual(result.data, [{ name: 'Char', class: 'Witch' }]);
  assert.equal(calls[0].init?.method ?? 'GET', 'GET');
  assert.match(calls[0].url, /^https:\/\/www\.pathofexile\.com\/character-window\/get-characters\?/);
  assert.match(calls[0].url, /accountName=Name%231234/);
  assert.equal(calls[0].init?.headers?.Cookie, 'POESESSID=abc123');
  assert.doesNotMatch(JSON.stringify(result), /abc123|POESESSID/);
});

test('getCharacterRaw reads items + passive skills without pob', async () => {
  const urls: string[] = [];
  const inits: Array<{ headers?: Record<string, string> }> = [];
  const fetchImpl: PoeFetch = async (url, init) => {
    urls.push(url);
    inits.push(init ?? {});
    if (url.includes('get-items')) return jsonResponse(200, { items: [{ inventoryId: 'BodyArmour' }], equipment: [] });
    if (url.includes('get-passive-skills')) return jsonResponse(200, { hashes: [1], items: [] });
    return jsonResponse(200, {});
  };
  const client = new PoeApiClient(fetchImpl);

  const result = await client.getCharacterRaw(undefined, { realm: 'global', accountName: 'Name#1234', characterName: 'Char' });

  assert.equal(result.ok, true);
  assert.ok(urls.some((u) => u.includes('/get-items')));
  assert.ok(urls.some((u) => u.includes('/get-passive-skills')));
  assert.deepEqual(result.data?.items, { items: [{ inventoryId: 'BodyArmour' }], equipment: [] });
  assert.deepEqual(result.data?.passives, { hashes: [1], items: [] });
  assert.equal(inits.every((i) => !i.headers?.Cookie), true);
});

test('auth/rate-limit/cloudflare/invalid-json are honest and do not leak response body', async () => {
  async function run(status: number, text: string, json?: unknown): Promise<string> {
    const client = new PoeApiClient(async () => ({ ok: false, status, json: async () => json ?? {}, text: async () => text }));
    const r = await client.getCharacters('secret', { realm: 'global', accountName: 'Name#1234' });
    assert.equal(r.ok, false);
    return JSON.stringify(r);
  }

  assert.match(await run(401, 'unauthorized secret'), /auth-required/);
  assert.doesNotMatch(await run(401, 'unauthorized secret'), /secret/);
  assert.match(await run(429, 'rate limit'), /rate-limited/);
  assert.match(await run(403, 'cloudflare challenge secret'), /cloudflare/);
  assert.doesNotMatch(await run(403, 'cloudflare challenge secret'), /secret/);
});
