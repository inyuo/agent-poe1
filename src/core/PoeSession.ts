export type PoeRealm = 'global' | 'tw' | 'cn';
export type PoeAuthKind = 'public' | 'cookie';

export interface PoeSession {
  realm: PoeRealm;
  authKind: PoeAuthKind;
  accountName?: string;
  characterName?: string;
  league?: string;
}

export type PoeSessionPublic = PoeSession;

export function sanitizePoeSession(input: unknown): PoeSession {
  const o = isRecord(input) ? input : {};
  const realm = o.realm === 'tw' || o.realm === 'cn' || o.realm === 'global' ? o.realm : 'global';
  const authKind = o.authKind === 'cookie' ? 'cookie' : 'public';
  const out: PoeSession = { realm, authKind };
  if (typeof o.accountName === 'string' && o.accountName.trim()) out.accountName = o.accountName.trim();
  if (typeof o.characterName === 'string' && o.characterName.trim()) out.characterName = o.characterName.trim();
  if (typeof o.league === 'string' && o.league.trim()) out.league = o.league.trim();
  return out;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}
