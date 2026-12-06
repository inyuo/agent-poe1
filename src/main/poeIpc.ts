import type { PoeApiClient, PoeApiRealm, PoeApiResult, PoeRawCharacter } from '../core/PoeApiClient.ts';
import type { PoeApiTarget } from '../core/PoeApiClient.ts';
import { sanitizePoeSession, type PoeAuthKind, type PoeRealm } from '../core/PoeSession.ts';
import { extractPoeSessid } from '../core/PoeApiClient.ts';
import type { PoeAuthStatus, PoeAuthStore, PoeLoginInput } from './poeAuthStore.ts';

export interface PoeIpcTarget {
  handle(channel: string, handler: (event: any, ...args: any[]) => any): void;
}

export interface RegisterPoeIpcOptions {
  store: PoeAuthStore;
  apiClient: PoeApiClient;
  ipc: PoeIpcTarget;
}

export function registerPoeIpc(opts: RegisterPoeIpcOptions): void {
  const { store, apiClient, ipc } = opts;

  ipc.handle('poe:login', async (_e, input?: unknown): Promise<PoeAuthStatus> => store.login(sanitizePoeLogin(input)));
  ipc.handle('poe:logout', async (): Promise<PoeAuthStatus> => { store.logout(); return store.status(); });
  ipc.handle('poe:status', async (): Promise<PoeAuthStatus> => store.status());
  ipc.handle('poe:checkData', async (): Promise<unknown> => {
    const st = store.status();
    const secret = store.getSessionSecret(); // main-only；不回传值
    return {
      ...st,
      hasSecret: st.hasSecret,                 // secret 文件是否存在
      secretDecryptable: secret != null,       // 能否用 safeStorage 解密（**不返回内容**）
      secretLength: secret ? secret.length : 0, // 长度（非内容）
      poeSessidExtracted: extractPoeSessid(secret) != null, // 能否提取 POESESSID（**不返回 value**）
      poeSessidLength: extractPoeSessid(secret)?.length ?? 0,
      hasSession: st.configured,
      realm: st.session?.realm ?? null,
      authKind: st.session?.authKind ?? null,
      note: '只读诊断；不含 secret/cookie；不证明真实国服 CN API 可用（未联网 smoke）',
    };
  });
  ipc.handle('poe:listCharacters', async (): Promise<PoeApiResult<unknown>> => apiClient.getCharacters(store.getSessionSecret(), targetFromStore(store)));
  ipc.handle('poe:getRawCharacter', async (_e, input?: unknown): Promise<PoeApiResult<PoeRawCharacter>> => {
    const o = isRecord(input) ? input : {};
    const base = targetFromStore(store);
    const characterName = typeof o.characterName === 'string' ? o.characterName : undefined;
    const league = typeof o.league === 'string' ? o.league : undefined;
    // 保存选中的角色/League 到本地（非敏感；不动 secret）；不用每次都选
    store.updateSession?.({ ...(characterName ? { characterName } : {}), ...(league ? { league } : {}) });
    return apiClient.getCharacterRaw(store.getSessionSecret(), {
      ...base,
      ...(characterName ? { characterName } : {}),
      ...(league ? { league } : {}),
      ...(isPoeApiRealm(o.apiRealm) ? { apiRealm: o.apiRealm } : {}),
    });
  });
}

function sanitizePoeLogin(input: unknown): PoeLoginInput {
  const o = isRecord(input) ? input : {};
  const session = sanitizePoeSession(o);
  const realm: PoeRealm = session.realm;
  const authKind: PoeAuthKind = session.authKind;
  return {
    realm,
    authKind,
    ...(session.accountName ? { accountName: session.accountName } : {}),
    ...(session.characterName ? { characterName: session.characterName } : {}),
    ...(session.league ? { league: session.league } : {}),
    ...(typeof o.sessionSecret === 'string' ? { sessionSecret: o.sessionSecret } : {}),
  };
}

function targetFromStore(store: PoeAuthStore): PoeApiTarget {
  const session = store.getSession();
  return {
    realm: session?.realm ?? 'global',
    ...(session?.accountName ? { accountName: session.accountName } : {}),
    ...(session?.characterName ? { characterName: session.characterName } : {}),
    ...(session?.league ? { league: session.league } : {}),
  };
}

function isPoeApiRealm(value: unknown): value is PoeApiRealm {
  return value === 'pc' || value === 'xbox' || value === 'sony' || value === 'cn';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}
