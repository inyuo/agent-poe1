// `pob load` read-only 构筑导入（`pob4agents` PoE1）；纯逻辑；`PobExecutePolicy` 仍收口；**不猜 codec、不重写 share_code_to_xml、不 `--apply`、no secret 传 `pob`**。

export interface PobLoadRequest {
  /** `.xml`/`.txt`/`@file`/`-`/URL/share-code/profile；**不传 secret**. */
  source?: string;
  clipboard?: boolean;
  charName?: string;
  league?: string;
  realm?: 'pc' | 'xbox' | 'sony' | 'cn';
  stage?: string;
  spec?: string;
  itemSet?: string;
  skillSet?: string;
  target?: string;
}

const REALMS = new Set(['pc', 'xbox', 'sony', 'cn']);

export function sanitizePobLoad(input: unknown): PobLoadRequest {
  const o = (input && typeof input === 'object') ? (input as Record<string, unknown>) : {};
  const out: PobLoadRequest = {};
  if (typeof o.source === 'string' && o.source.trim() && !o.source.includes('\0')) out.source = o.source.trim().slice(0, 4096);
  if (o.clipboard === true) out.clipboard = true;
  if (typeof o.charName === 'string' && o.charName.trim()) out.charName = o.charName.trim().slice(0, 256);
  if (typeof o.league === 'string' && o.league.trim()) out.league = o.league.trim().slice(0, 256);
  if (typeof o.realm === 'string' && REALMS.has(o.realm.toLowerCase())) out.realm = o.realm.toLowerCase() as PobLoadRequest['realm'];
  if (typeof o.stage === 'string' && o.stage.trim()) out.stage = o.stage.trim().slice(0, 256);
  if (typeof o.spec === 'string' && o.spec.trim()) out.spec = o.spec.trim().slice(0, 256);
  if (typeof o.itemSet === 'string' && o.itemSet.trim()) out.itemSet = o.itemSet.trim().slice(0, 256);
  if (typeof o.skillSet === 'string' && o.skillSet.trim()) out.skillSet = o.skillSet.trim().slice(0, 256);
  if (typeof o.target === 'string' && o.target.trim()) out.target = o.target.trim().slice(0, 256);
  return out;
}

export function pobLoadArgs(r: PobLoadRequest): string[] {
  const args = ['load'];
  if (r.source) args.push(r.source);
  if (r.clipboard) args.push('--clipboard');
  if (r.charName) args.push('--char', r.charName);
  if (r.league) args.push('--league', r.league);
  if (r.realm) args.push('--realm', r.realm);
  if (r.stage) args.push('--stage', r.stage);
  if (r.spec) args.push('--spec', r.spec);
  if (r.itemSet) args.push('--item-set', r.itemSet);
  if (r.skillSet) args.push('--skill-set', r.skillSet);
  if (r.target) args.push('--target', r.target);
  args.push('--json');
  return args;
}
