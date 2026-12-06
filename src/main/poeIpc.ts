import type { PoeApiClient, PoeApiRealm, PoeApiResult, PoeRawCharacter } from '../core/PoeApiClient.ts';
import type { PoeApiTarget } from '../core/PoeApiClient.ts';
import { sanitizePoeSession, type PoeAuthKind, type PoeRealm } from '../core/PoeSession.ts';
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
  ipc.handle('poe:listCharacters', async (): Promise<PoeApiResult<unknown>> => apiClient.getCharacters(store.getSessionSecret(), targetFromStore(store)));
  ipc.handle('poe:getRawCharacter', async (_e, input?: unknown): Promise<PoeApiResult<PoeRawCharacter>> => {
    const o = isRecord(input) ? input : {};
    const base = targetFromStore(store);
    return apiClient.getCharacterRaw(store.getSessionSecret(), {
      ...base,
      ...(typeof o.characterName === 'string' ? { characterName: o.characterName } : {}),
      ...(typeof o.league === 'string' ? { league: o.league } : {}),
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
