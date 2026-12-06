// 流派（build archetype）选择 + pob4agents 分析引导（纯逻辑）。

export const BUILD_ARCHETYPES: readonly string[] = [
  // PoE1 classes
  'Gladiator','Duelist','Slayer','Champion','Juggernaut','Berserker','Chieftain','Marauder',
  'Occultist','Elementalist','Necromancer','Summoner','Witch',
  'Deadeye','Raider','Pathfinder','Ranger',
  'Assassin','Saboteur','Trickster','Shadow',
  'Hierophant','Guardian','Inquisitor','Templar','Sanctified','Priest','Templarian','Justicar',
  'Ascendant','Scion',
  // 常见流派关键词（不穷举；可自定义）
  'Lightning','Fire','Cold','Chaos','Physical','Cyclone','Spectre','Totem','Mine','Trap','Brand','Minion','Slam','Bow','Spell','Aura','Curse','DoT','EHP','CI','MoM','Life','ES','Armour','Evasion','Block','Spellslinger','Trickster','Determination','Grace','Discipline','Wrath','Anger','Hatred','Clarity',
  '自定义 / 其他',
];

export function sanitizeArchetype(v: unknown): string {
  if (typeof v !== 'string') return '';
  return v.trim().slice(0, 80);
}

/** ai对话 `system` 引导：**参照 pob4agents；只分析给定 pob/PoE 输出；选中流派；不猜；no trade write；no pob4agents secret**。 */
export function buildAnalysisSystemPrompt(archetype: string, extraContext?: string): string {
  const a = sanitizeArchetype(archetype) || '未指定';
  return [
    '你是 PoE1 构筑分析助手。参照 pob4agents 项目 https://github.com/exilemoulei/pob4agents （PoE1 轨 `pob_cli`, `pob` CLI, GPL-3.0-or-later；`PobIntegration` / `PobCapabilityCatalog`(`pob help --json`) / `PobExecutePolicy`, 只读；no `--apply`/no trade write/no self-update/no shell/no secret 传 `pob`; `pob`/`pob4agents` 不收模型 key；不 clone/不调 api.github.com/不爬榜；**pob4agents `ALL` 未验证**）。',
    `用户在对话中选择的流派（archetype）是：${a}。围绕该流派分析。`,
    '**只分析/只根据用户提供的 `pob` 分析结果、`PoeRawCharacter`（items/passives）、`PobCapabilityCatalog`、登录/league 信息等给定输出**；**不编造、不猜、不伪造数值**；缺数据说明“未提供/未验证”；标注来源。',
    '可分析流派（class/archetype）、装备（items）、天赋（passives/tree）、keystone、联动、缺口；**只读，不交易、不下单、不自动 `pob` `--apply`、no trade write**。',
    'pob/PoE 构筑功能不调用大模型；本次是你（用户主动）用统一 `feature/llm-config` API 分析给定文本；**不要求用户提供/输出任何 secret/cookie/`POESESSID`/`LLM_API_KEY`**。',
    extraContext ? `\n额外上下文：\n${extraContext.slice(0, 12000)}` : '',
  ].join('\n');
}
