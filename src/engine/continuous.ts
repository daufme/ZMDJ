
import type { CardType, Faction, Supertype, 筛选, 筛选节点, 筛选条件, 筛选属性, 层修改, Selector, StaticAbility, Ability, 关键词能力, 关键词能力条目, 事件名, 事件记录, 历史查询, 筛选比较, Value, 值表达式, 路径表达式, 求值路径, 条件值, CardDef, Condition, TriggeredAbility, 玩家连续效应, 事件参与者, 伤害产生方式 } from './types.js';
import { 牌面费用值 } from './费用.js';
import type { GameState, Obj, StackItem, LKI, 触发事件 } from './state.js';
import { 相对阵地, 相邻阵地, 斜对阵地, 加事件记录, 写事件记录, 盖章 } from './state.js';
import type { 阵地 } from './types.js';
import { 取事件字段类型 } from './事件定义.js';
import { 比较值 } from './比较.js';



/**
 * 求值作用域：结算期间的隐式变量。
 * - 事件：当前处理的事件（替代应用时是事件数据）
 * - 项：当前结算的堆叠项（替代应用/子步骤的假项同样适用）
 * - 控制器：做选择/归属判断的玩家
 * - 解析受方：由 engine 注入，用于 玩家/相对 这类需要受方表达式的根
 */
export interface 求值作用域 {
  事件?: 触发事件;
  项?: StackItem;
  控制器: number;
  来源?: Obj | null;
  解析受方?: (ref: unknown) => (Obj | number)[];
}

export type 求值结果 = unknown;

function 求值报错(g: GameState, 路径: string, 原因: string): void {
  g.log.push({ 段: [{ 文: '[T' + g.turn + '] [求值] ' + 路径 + '：' + 原因 }], 标记: null });
}

function 是物件(v: unknown): v is Obj {
  return !!v && typeof v === 'object' && 'def' in v && 'iid' in v && '记忆' in v && '标记' in v;
}
function 是快照(v: unknown): v is LKI {
  return !!v && typeof v === 'object' && 'def' in v && 'iid' in v && '名称' in v && !('记忆' in v);
}
function 是牌面(v: unknown): v is CardDef {
  return !!v && typeof v === 'object' && '全名' in v && '类别' in v && '系列' in v && !('def' in v);
}
function 是游戏状态(v: unknown): v is GameState {
  return !!v && typeof v === 'object' && 'players' in v && 'active' in v && '战场' in v;
}

function 段列(路径: 求值路径 | undefined): string[] {
  if (路径 === undefined) return [];
  return Array.isArray(路径) ? 路径.map(String) : [String(路径)];
}

function 求玩家属性(g: GameState, 座位: number, 属性: string): unknown {
  const pl = g.players[座位];
  if (!pl) { 求值报错(g, '玩家[' + 座位 + ']', '没有这个座位'); return undefined; }
  switch (属性) {
    case '体力': return pl.体力;
    case '体力上限': return pl.lifeMax;
    case '手牌数': return pl.hand.length;
    case '牌库数': return pl.library.length;
    case '墓地数': return pl.graveyard.length;
    case '座位': case 'index': return pl.index;
    case '名字': case 'name': return pl.name;
    case '标记': return pl.标记;
    default: return (pl as unknown as Record<string, unknown>)[属性];
  }
}

function 求游戏状态属性(g: GameState, 属性: string): unknown {
  switch (属性) {
    case 'active': return g.active;
    case 'turn': case '回合': return g.turn;
    case '当前步骤': return g.当前步骤;
    case '战斗中': return g.战斗中;
    case '当前进攻者': return g.当前进攻者;
    default: return (g as unknown as Record<string, unknown>)[属性];
  }
}

function 关键词名们(列: unknown[]): string[] {
  return 列.map((k) => typeof k === 'string' ? k : String((k as { 名称?: unknown }).名称 ?? '')).filter((x) => x !== '');
}

function 求物件属性(g: GameState, 值: Obj | LKI, 属性: string, 印制: boolean): unknown {
  const 牌 = 值.def;
  if (印制) {
    switch (属性) {
      case '武力': return typeof 牌.武力 === 'number' ? 牌.武力 : undefined;
      case '体力上限': return typeof 牌.体力上限 === 'number' ? 牌.体力上限 : undefined;
      case '名称': return 牌.名称;
      case '全名': return 牌.全名;
      case '称号': return 牌.称号 ?? '';
      case '类别': return 牌.类别;
      case '副类别': return 牌.副类别 ?? [];
      case '超类别': return 牌.超类别 ?? [];
      case '势力': return 牌.势力 ?? [];
      case '关键词': return 关键词名们((牌.能力?.能力 ?? []).map((a) => (a as { 名称?: string }).名称).filter(Boolean));
      case '打出费用': { const v = 牌面费用值(牌.打出费用); return v === 'X' ? 0 : v; }
      case '灵值': return 牌.灵值 ?? 0;
      default: 求值报错(g, '印制.' + 属性, '没有这个印制属性'); return undefined;
    }
  }
  if (是快照(值)) {
    const 快 = 值 as unknown as Record<string, unknown>;
    if (属性 in 快) return 快[属性];
  }
  const 活 = 是物件(值) ? 值 : null;
  switch (属性) {
    case '武力': case '体力上限': case '名称': case '类别': case '副类别': case '超类别': case '势力': case '关键词': {
      if (!活) { const 快 = 值 as unknown as Record<string, unknown>; return 快[属性]; }
      const f = 层读取上限 === undefined ? 计算特征(g, 活) : 计算到层(g, 活, 层读取上限);
      switch (属性) {
        case '武力': return f.武力;
        case '体力上限': return f.体力上限;
        case '名称': return f.名称;
        case '类别': return f.类别;
        case '副类别': return f.副类别;
        case '超类别': return f.超类别;
        case '势力': return f.势力 ?? [];
        default: return 关键词名们(f.关键词);
      }
    }
    case '全名': return 牌.全名;
    case '称号': return 牌.称号 ?? '';
    case '打出费用': { const v = 牌面费用值(牌.打出费用); return v === 'X' ? 0 : v; }
    case '灵值': return 活 ? (活.区域 === '战场' ? (活.标记['灵值']?.数量 ?? 0) : (牌.灵值 ?? 0)) : (值 as LKI).标记['灵值']?.数量 ?? 0;
    case '伤害': return 活 ? 活.damage : (值 as LKI).damage;
    case '已横置': return 活 ? 活.tapped : (值 as LKI).tapped;
    case '操控者': return 活 ? 有效控制器(g, 活) : (值 as LKI).操控者;
    case '拥有者': case 'owner': return 活 ? 活.owner : (值 as LKI).拥有者;
    case '区域': return 活 ? 活.区域 : (值 as LKI).区域;
    case '阵地': return 活 ? 活.阵地 : (值 as LKI).阵地;
    case '面': return 活 ? 活.面 : (值 as LKI).面;
    case '时间印记': return 活 ? 活.时间印记 : (值 as LKI).时间印记;
    case '标记': return 活 ? 活.标记 : (值 as LKI).标记;
    case '所附属': return 活 ? g.战场.find((x) => x.iid === 活.附属在) : undefined;
    case '所佩带': return 活 ? g.战场.find((x) => x.iid === 活.佩带在) : undefined;
    case '附属于': return 活 ? g.战场.find((x) => x.附属在 === 活.iid) : undefined;
    case '佩带于': return 活 ? g.战场.find((x) => x.佩带在 === 活.iid) : undefined;
    case '相对阵地为空': {
      const 控 = 活 ? 有效控制器(g, 活) : (值 as LKI).操控者;
      const 阵 = 活 ? 活.阵地 : (值 as LKI).阵地;
      const 区 = 活 ? 活.区域 : (值 as LKI).区域;
      if (区 !== '战场' || !阵) return true;
      const 对 = 相对阵地(阵);
      return !对 || !g.players[(控 + 1) % g.players.length]!.阵地[对];
    }
    default: {
      const 原始 = (值 as unknown as Record<string, unknown>)[属性];
      if (原始 !== undefined) return 原始;
      求值报错(g, '物件.' + 属性, '没有这个属性');
      return undefined;
    }
  }
}

/** 查名：原始字段 → 中文派生别名 → 印制值。值可以是物件/快照/牌面/玩家/游戏状态/普通对象。 */
export function 查名(g: GameState, 值: unknown, 名: string, 印制 = false): unknown {
  if (值 === undefined || 值 === null) { 求值报错(g, 名, '上一段是空'); return undefined; }
  if (typeof 值 === 'number') return 求玩家属性(g, 值, 名);
  if (是游戏状态(值)) return 求游戏状态属性(g, 名);
  if (是物件(值) || 是快照(值)) return 求物件属性(g, 值, 名, 印制);
  if (是牌面(值)) {
    const 牌 = 值 as unknown as Record<string, unknown>;
    if (名 in 牌) return 牌[名];
    求值报错(g, '牌面.' + 名, '没有这个字段');
    return undefined;
  }
  if (Array.isArray(值)) return 值.flatMap((x) => 查名(g, x, 名, 印制));
  if (typeof 值 === 'object') {
    const 记 = 值 as Record<string, unknown>;
    if (名 in 记) return 记[名];
    求值报错(g, 名, '没有这个字段');
    return undefined;
  }
  求值报错(g, 名, '这个值不能取属性');
  return undefined;
}

/** 走路径：逐段查名；中途遇到数组时，后续段对每个元素展开，结果拼平。 */
export function 走路径(g: GameState, 值: unknown, 段们: 求值路径 | undefined, 印制 = false): unknown {
  let 当前 = 值;
  for (const 段 of 段列(段们)) 当前 = 查名(g, 当前, 段, 印制);
  return 当前;
}

function 求根(g: GameState, scope: 求值作用域, 根: string, 参数: unknown, 属性: 求值路径 | undefined, 印制: boolean): unknown {
  const 源 = scope.来源 ?? scope.项?.来源 ?? scope.项?.card ?? null;
  switch (根) {
    case '事件': {
      const 事件 = scope.事件 ?? scope.项?.事件;
      if (!事件) { 求值报错(g, '事件', '当前没有事件'); return undefined; }
      return 走路径(g, 走路径(g, 事件, 参数 as 求值路径), 属性, 印制);
    }
    case '堆叠项': return 走路径(g, 走路径(g, scope.项, 参数 as 求值路径), 属性, 印制);
    case '目标': {
      const 槽 = scope.项?.目标槽;
      if (!槽) { 求值报错(g, '目标', '当前项没有目标槽'); return undefined; }
      const 段 = 段列(参数 as 求值路径);
      if (!段.length) { 求值报错(g, '目标', '没有指定目标槽名'); return undefined; }
      const 值 = 槽[段[0]!];
      return 走路径(g, 走路径(g, 值, 段.slice(1)), 属性, 印制);
    }
    case '自身': case '来源': return 走路径(g, 走路径(g, 源, 参数 as 求值路径), 属性, 印制);
    case '记忆': {
      const 记 = scope.项?.记忆 ?? scope.来源?.记忆;
      const 值 = 记 ? (Array.isArray(参数) ? 参数 : [参数]).reduce<unknown>((a, k) => (a as Record<string, unknown> | undefined)?.[String(k)], 记) : undefined;
      return 走路径(g, 值, 属性, 印制);
    }
    case '游戏状态': return 走路径(g, 走路径(g, g, 参数 as 求值路径), 属性, 印制);
    case '玩家': {
      let 座位: number | undefined;
      if (参数 === '你') 座位 = scope.控制器;
      else if (参数 === '对手') 座位 = g.players.find((p) => p.index !== scope.控制器)?.index;
      else if (typeof 参数 === 'number') 座位 = 参数;
      else if (scope.解析受方) { const 们 = scope.解析受方(参数).filter((x): x is number => typeof x === 'number'); 座位 = 们[0]; }
      if (座位 === undefined) { 求值报错(g, '玩家', '解析不出玩家'); return undefined; }
      return 走路径(g, 座位, 属性, 印制);
    }
    case '任一对手': {
      const 们 = g.players.filter((p) => p.index !== scope.控制器).map((p) => p.index);
      return 走路径(g, 们, 参数 as 求值路径, 印制);
    }
    case '相对': {
      if (!scope.解析受方) { 求值报错(g, '相对', '没有受方解析器'); return undefined; }
      const 锚 = scope.解析受方(参数).find((x): x is Obj => typeof x !== 'number');
      if (!锚 || !锚.阵地) { 求值报错(g, '相对', '锚点没有阵地'); return undefined; }
      const 对 = 相对阵地(锚.阵地);
      const 敌 = (有效控制器(g, 锚) + 1) % g.players.length;
      const 值 = 对 ? g.players[敌]!.阵地[对] : null;
      return 走路径(g, 值, 属性, 印制);
    }
    default: 求值报错(g, 根, '未知的根'); return undefined;
  }
}

/**
 * 层计算期间读武力/体力上限时的“读取上限”：
 * 按 613.4a-d 的顺序计算 7a/7b/7c/7d，层里的表达式引用数值特征时
 * 读当前层之前的状态，避免在 7c 里引用自身数值时递归。
 */
let 层读取上限: number | undefined;

function 层数值(g: GameState, 来源: Obj | null, v: unknown, 说明: string): number | undefined {
  const 旧 = 层读取上限;
  层读取上限 = Math.max(0, 当前上限层() - 1);
  try {
    const 结果 = 求值(g, { 控制器: 来源 ? 有效控制器(g, 来源) : 0, 来源 }, v as never);
    if (typeof 结果 !== 'number') { g.log.push({ 段: [{ 文: '[T' + g.turn + '] [层] ' + 说明 + '：结果不是数字' }], 标记: null }); return undefined; }
    return 结果;
  } finally {
    层读取上限 = 旧;
  }
}


/** 统一求值：一门表达式，所有槽位共用。失败返回 undefined 并记录，不返回 0 兜底。 */
export function 求值(g: GameState, scope: 求值作用域, 表达式: 值表达式 | Value | 条件值): 求值结果 {
  if (表达式 === undefined || 表达式 === null) return undefined;
  if (typeof 表达式 === 'number' || typeof 表达式 === 'boolean') return 表达式;
  if (typeof 表达式 === 'string') {
    if (表达式 === 'X') return scope.项?.宣告X ?? 0;
    if (表达式 === '你') return scope.控制器;
    if (表达式 === '对手') return g.players.find((p) => p.index !== scope.控制器)?.index;
    if (表达式 === '自身') return scope.项?.来源 ?? scope.项?.card ?? null;
    return 表达式;
  }
  if (Array.isArray(表达式)) return 表达式;
  if (typeof 表达式 !== 'object') { 求值报错(g, String(表达式), '不是表达式'); return undefined; }
  const e = 表达式 as Record<string, unknown>;
  if ('数' in e) {
    const st = e as unknown as { 数: Selector; 操作?: string; 取?: 求值路径; 印制?: boolean };
    const 来源 = scope.项?.来源 ?? scope.项?.card ?? null;
    const 池: Obj[] = [...g.战场];
    for (const p of g.players) 池.push(...p.hand, ...p.graveyard, ...p.library);
    池.push(...g.放逐区);
    const 候 = 池.filter((x) => 符合选择器(g, x, st.数, 来源, scope.控制器, 计算特征(g, x)));
    const 值们: unknown[] = [];
    for (const o of 候) {
      if (st.取 === undefined) { 值们.push(o); continue; }
      const 值 = 走路径(g, o, st.取, st.印制);
      // 取到的是集合（例如「势力」是数组）时按元素展开：
      // 105.2c 多势力物件包含的每种势力分别计入；105.2b/105.4 无势力（中立）不计数。
      if (Array.isArray(值)) 值们.push(...值.filter((x) => x !== null && x !== undefined && x !== ''));
      else if (值 !== null && 值 !== undefined && 值 !== '') 值们.push(值);
    }
    const 操作 = st.操作 ?? '数量';
    if (操作 === '数量') return 值们.length;
    if (操作 === '不同值') return new Set(值们.map(String)).size;
    const 数们 = 值们.filter((x): x is number => typeof x === 'number');
    if (操作 === '合计') return 数们.reduce((a, b) => a + b, 0);
    if (操作 === '最大') return 数们.length ? Math.max(...数们) : undefined;
    if (操作 === '最小') return 数们.length ? Math.min(...数们) : undefined;
    求值报错(g, '数', '未知的统计操作 ' + 操作);
    return undefined;
  }
  if ('历史' in e) {
    const 条 = e['历史'] as 历史查询;
    const 事件们 = 历史事件们(g, 条, undefined, scope.控制器);
    const 操作 = (条 as unknown as Record<string, unknown>)['操作'] ?? '数量';
    if (操作 === '数量') return 事件们.length;
    if (操作 === '合计' || (条 as unknown as Record<string, unknown>)['取'] === '事件量') return 历史合计(事件们);
    求值报错(g, '历史', '未知的历史操作 ' + String(操作));
    return undefined;
  }
  if ('乘以' in e) {
    const 值 = 求值(g, scope, e['乘以'] as 值表达式);
    const 数 = typeof 值 === 'number' ? 值 : undefined;
    if (数 === undefined) { 求值报错(g, '乘以', '左侧不是数字'); return undefined; }
    return 数 * Number(e['系数'] ?? 0);
  }
  if ('加' in e) {
    const 值 = 求值(g, scope, e['加'] as 值表达式);
    const 数 = typeof 值 === 'number' ? 值 : undefined;
    if (数 === undefined) { 求值报错(g, '加', '左侧不是数字'); return undefined; }
    return 数 + Number(e['值'] ?? 0);
  }
  const 根名 = ['事件','堆叠项','目标','自身','来源','记忆','游戏状态','玩家','任一对手','相对'].find((k) => k in e);
  if (!根名) { 求值报错(g, JSON.stringify(e).slice(0, 60), '不是可识别的表达式'); return undefined; }
  return 求根(g, scope, 根名, e[根名], e['属性'] as 求值路径 | undefined, e['印制'] === true);
}







export interface 特征 {
  名称: string;
  超类别: Supertype[];
  类别: CardType[];
  副类别: string[];
  势力: Faction[] | null;
  武力: number;
  体力上限: number;
  
  关键词: 关键词能力条目[];
  
  不能重置: boolean;
  
  必须发起战斗: boolean;
  
  不能启动能力: boolean;
  
  获得能力: Ability[];
  失去所有能力: boolean;
  暗置: boolean;
  
  授予动作: { 动作: string; 参数?: Record<string, string | number | boolean> }[];
}


export interface 玩家特征 {
  关键词: 关键词能力条目[];
}


interface 玩家候选 {
  时间印记: number;
  来源: Obj | null;
  控制器: number;
  适用: 玩家连续效应['适用'];
  关键词?: 关键词能力条目[];
  条件?: Condition;
}

interface 候选效应 {
  时间印记: number;
  
  
  指定?: Obj;
  
  指定实例?: number;
  
  受锁定?: number[];
  来源: Obj | null;
  控制器: number;
  范围?: Selector;
  筛选?: 筛选;
  层: 层修改;
  是特征定义: boolean;
  条件?: unknown;
}


function 基础特征(o: Obj): 特征 {
  if (o.面 === '暗置') {
    return {
      名称: '', 超类别: [], 类别: ['领土'], 副类别: [],
      势力: null, 武力: 0, 体力上限: 0, 关键词: [], 失去所有能力: false, 不能重置: false, 必须发起战斗: false, 不能启动能力: false, 获得能力: [], 暗置: true, 授予动作: [],
    };
  }
  const d = o.def;
  return {
    名称: d.名称[0] ?? d.全名,
    超类别: (d.超类别 ?? []).slice(),
    类别: (d.类别 ?? []).slice(),
    副类别: (d.副类别 ?? []).slice(),
    势力: d.势力 ? d.势力.slice() : null,
    武力: typeof d.武力 === 'number' ? d.武力 : 0,
    体力上限: typeof d.体力上限 === 'number' ? d.体力上限 : 0,
                关键词: ((d.能力?.能力 ?? []) as { 名称?: string; 数值?: number; 特征?: 筛选 }[])
      .filter((ab) => ab.名称 !== undefined && 能解析(ab.名称))
            .map((ab) => ({ 名称: ab.名称!, ...(ab.数值 !== undefined ? { 数值: ab.数值 } : {}), ...(ab.特征 !== undefined ? { 特征: ab.特征 } : {}), 印制: true })),
    失去所有能力: false,
    不能重置: false,
    必须发起战斗: false,
    不能启动能力: false,
    获得能力: [],
    暗置: false,
    授予动作: [],
  };
}


function 收集候选(g: GameState, 玩家候选表?: 玩家候选[]): 候选效应[] {
  const out: 候选效应[] = [];
    for (const o of g.战场) {
    {
            if (o.面 === '暗置') continue;
      const abs = (o.def.能力?.能力 ?? []) as StaticAbility[];
            if (((o.def.能力?.能力 ?? []) as { 名称?: string }[]).some((x) => x.名称 === '同袍') && o.阵地) {
        const 自己 = g.players[o.操控者]!;
        const 邻 = 相邻阵地(o.阵地).map((s) => 自己.阵地[s])
          .filter((x): x is Obj => !!x && x !== o);
        const 共通 = 邻.filter((x) => x.def.副类别.some((c) => o.def.副类别.includes(c)));
        const 借 = new Set<string>();
        for (const x of [o, ...共通]) {
          for (const y of (x.def.能力?.能力 ?? []) as { 名称?: string }[]) {
            if (y.名称 && y.名称 !== '同袍') 借.add(y.名称);
          }
        }
        if (借.size) {
          out.push({
            时间印记: o.时间印记, 来源: o, 控制器: o.操控者, 指定: o,
            层: { 获得关键词: [...借].map((名) => ({ 名称: 名 })) }, 是特征定义: false,
          });
        }
      }
      for (const ab of abs) {
        if (ab.种类 !== '静止式') continue;
        for (const 效应 of (ab.持续 ?? [])) {
          if (效应.类别 === '玩家持续') {
            玩家候选表?.push({
              时间印记: o.时间印记, 来源: o, 控制器: o.操控者,
              适用: 效应.适用, 关键词: 效应.关键词, 条件: 效应.条件 ?? ab.条件,
            });
          }
          if (效应.类别 === '物件持续') {
            out.push({
              时间印记: o.时间印记, 来源: o, 控制器: o.操控者,
              范围: 效应.范围, 筛选: 效应.筛选, 层: 效应.层,
              是特征定义: 效应.层.定义武力 !== undefined || 效应.层.定义体力 !== undefined,
              条件: 效应.条件 ?? ab.条件,
            });
          }
          if (效应.类别 === '特征定义') {
            const 我 = o.操控者;
            const 其他 = g.战场.filter((x) =>
              x !== o && x.操控者 === 我 && x.def.名称.some((n) => o.def.名称.includes(n))).length;
            out.push({
              时间印记: o.时间印记, 来源: o, 控制器: o.操控者,
              范围: { 筛选: [{ 属性: '区域', 值: '战场' }, { 属性: '种类', 值: '单位' }, { 属性: '自身' }] },
              层: {
                定义武力: (typeof o.def.武力 === 'number' ? o.def.武力 : 0) + (效应.每个其他同名.武力 ?? 0) * 其他,
                定义体力: (typeof o.def.体力上限 === 'number' ? o.def.体力上限 : 0) + (效应.每个其他同名.体力上限 ?? 0) * 其他,
              },
              是特征定义: true,
              条件: ab.条件,
            });
          }
        }
      }
            const 关键词标记 = Object.entries(o.标记 ?? {}).filter(([类型]) => 能解析(类型));
      if (关键词标记.length) {
        out.push({
          时间印记: Math.min(...关键词标记.map(([, m]) => m.时间印记)), 来源: o, 控制器: o.操控者,
          层: { 获得关键词: 关键词标记.map(([类型]) => ({ 名称: 类型 })) }, 是特征定义: false,
        });
      }
            for (const [类型, m] of Object.entries(o.标记 ?? {})) {
        if (类型 === '+1/+1') {
          out.push({ 时间印记: m.时间印记, 来源: null, 控制器: o.操控者, 指定: o,
            层: { 增减武力: m.数量, 增减体力: m.数量 }, 是特征定义: false });
        } else if (类型 === '-1/-1') {
          out.push({ 时间印记: m.时间印记, 来源: null, 控制器: o.操控者, 指定: o,
            层: { 增减武力: -m.数量, 增减体力: -m.数量 }, 是特征定义: false });
        }
      }
    }
  }
    for (const e of g.连续效应 ?? []) {
            if (!e.载荷.层) continue;
    out.push({
      时间印记: e.时间印记, 来源: e.来源, 控制器: e.控制器, 范围: e.范围,
      层: e.载荷.层, 是特征定义: false,
      指定: e.指定 === undefined ? undefined : 找实体(g, e.指定), 指定实例: e.指定,
      受锁定: e.受锁定, 条件: e.条件,
    });
  }
    for (const e of g.tempEffects ?? []) {
    if (e.种类 !== '加成') continue;
    if (e.targetIid !== undefined && e.target.iid !== e.targetIid) continue;
    out.push({ 时间印记: e.时间印记 ?? 0, 来源: null, 控制器: 0, 指定: e.target,
      层: { 增减武力: e.武力, 增减体力: e.体力上限 }, 是特征定义: false });
  }
  return out;
}


function 无能力集合(g: GameState, 候选表: 候选效应[]): Set<number> {
  const s = new Set<number>();
            const 剥能力 = 候选表.filter((c) => c.层.失去所有能力);
  if (!剥能力.length) return s;                 for (const x of g.战场) {
    {
      const 基础 = 基础特征(x);
      for (const c of 剥能力) {
        if (c.来源 === x) continue;                                                               if (匹配(g, c, x, 基础)) { s.add(x.iid); break; }
      }
    }
  }
  return s;
}



export const 关键词解析表: Record<string, (n: number | Value) => Ability> = {
    射击: (n) => ({
    种类: '启动式', 时机: '通常', 费用: [{ 操作: '横置', 目标: '自身' }],
    标签: '射击' + String(n) + '：对目标斜对单位造成 ' + String(n) + ' 点伤害',
    目标: { 槽: [{ 目标名: 't', 数量: { 最小: 1, 最大: 1 }, 选择: { 筛选: [{ 属性: '区域', 值: '战场' }, { 属性: '种类', 值: '单位' }, { 属性: '关系', 值: '斜对' }] } }] },
    效应: [{ 操作: '伤害', 来源: '自身', 事件: [{ 受方: { 目标: 't' }, 点数: n }] }],
  } as unknown as Ability),
    佩带: (n) => ({
    种类: '启动式', 时机: '通常', 费用: [{ 操作: '支付', 点数: { 最小: n as number, 最大: n as number } }],
    标签: '佩带' + n + '：佩带在由你操控的目标单位上',
    目标: { 槽: [{ 目标名: 't', 数量: { 最小: 1, 最大: 1 }, 选择: { 筛选: [{ 属性: '区域', 值: '战场' }, { 属性: '种类', 值: '单位' }, { 属性: '操控者', 值: '你' }] } }] },
    效应: [{ 操作: '原生', 模块: '佩带' }],
  } as unknown as Ability),
      突击: (n) => ({
    种类: '触发式', 触发: { 事件: '移动', 移动角色: '自身' },
    标签: '突击' + n,
    效应: [{ 操作: '伤害', 来源: '自身', 事件: [{ 受方: { selectRelation: '相对' }, 点数: n }] }],
  } as unknown as Ability),
    迎击: (n) => ({
    种类: '触发式', 触发: { 事件: '进入相对阵地' },
    效应: [{ 操作: '伤害', 来源: '自身', 事件: [{ 受方: { 目标: 't' }, 点数: n }] }],
  } as unknown as Ability),
    重整: () => ({
    种类: '触发式', 触发: { 事件: '步骤开始', 步骤: '结束步骤' },
    条件: { 左: { 游戏状态: 'active' }, 右: '你' },
    效应: [{ 操作: '重置', 目标: { 堆叠项: '来源' } }, { 操作: '回复', 目标: { 堆叠项: '来源' } }],
  } as unknown as Ability),
          伏击: (n) => ({ 种类: '静止式', 名称: '伏击', 数值: n }),
  神速: (n) => ({ 种类: '静止式', 名称: '神速', 数值: n }),
  致命: (n) => ({ 种类: '静止式', 名称: '致命', 数值: n }),
  洞察: (n) => ({ 种类: '静止式', 名称: '洞察', 数值: n }),
  据守: (n) => ({ 种类: '静止式', 名称: '据守', 数值: n }),
  斩获: (n) => ({ 种类: '静止式', 名称: '斩获', 数值: n }),
  坚韧: (n) => ({ 种类: '静止式', 名称: '坚韧', 数值: n }),
  坚阵: (n) => ({ 种类: '静止式', 名称: '坚阵', 数值: n }),
  不屈: (n) => ({ 种类: '静止式', 名称: '不屈', 数值: n }),
  暴击: (n) => ({ 种类: '静止式', 名称: '暴击', 数值: n }),
  压制: (n) => ({ 种类: '静止式', 名称: '压制', 数值: n }),
转移: (n) => ({ 种类: '静止式', 名称: '转移', 数值: n }),
      破竹: (n) => ({ 种类: '静止式', 名称: '破竹', 数值: n }),
        叫阵: (n) => ({ 种类: '静止式', 名称: '叫阵', 数值: n }),
    外交: (n) => ({ 种类: '静止式', 名称: '外交', 数值: n }),
    抵抗: (n) => ({ 种类: '静止式', 名称: '抵抗', 数值: n }),
    附属: (n) => ({ 种类: '静止式', 名称: '附属', 数值: n }),
        再起: (n) => ({ 种类: '启动式', 区域: '墓地', 时机: '通常', 费用: [{ 操作: '支付', 点数: { 最小: n as number, 最大: n as number } }],
    标签: '再起' + String(n) + '：将此牌从墓地移回战场', 效应: [{ 操作: '原生', 模块: '再起' }] }),
};



export function 关键词基名(名称: string): string {
  return 名称.replace(/[\d*]+$/, '');
}


export function 能解析(名称: string): boolean {
  return 名称 in 关键词解析表 || 关键词基名(名称) in 关键词解析表;
}



function 外交条件(特征?: 筛选): Condition {
  return { 筛选: [
    { 属性: '区域', 值: '战场' },
    { 属性: '操控者', 值: '你' },
    { 属性: '类别', 比较: '不是', 值: '领土' },
    ...(特征 ?? []),
  ] };
}

function 合并条件(a?: Condition, b?: Condition): Condition | undefined {
  if (a && b) return { 与: [a, b] };
  return a ?? b;
}


function 加外交条件(ab: Ability, cond: Condition): Ability {
  const 有种类 = (ab as { 种类?: string }).种类;
  if (!有种类) {
    return { 种类: '静止式', 持续: [{ 类别: '物件持续', 范围: { 筛选: [{ 属性: '区域', 值: '战场' }, { 属性: '种类', 值: '单位' }, { 属性: '自身' }] }, 层: { 获得关键词: [ab as 关键词能力] }, 条件: cond }] } as unknown as Ability;
  }
  if (有种类 === '触发式') {
        const t = ab as { 条件?: Condition };
    return { ...t, 条件: 合并条件(cond, t.条件) } as unknown as Ability;
  }
  if (有种类 === '静止式') {
    const s = ab as StaticAbility;
        if ((s as { 名称?: string }).名称 && !s.持续?.length && !s.替代?.length && !s.规则?.length) {
      return { 种类: '静止式', 持续: [{ 类别: '物件持续', 范围: { 筛选: [{ 属性: '区域', 值: '战场' }, { 属性: '种类', 值: '单位' }, { 属性: '自身' }] }, 层: { 获得关键词: [s as unknown as 关键词能力] }, 条件: cond }] } as unknown as Ability;
    }
    return { ...s, 条件: 合并条件(cond, s.条件), 持续: (s.持续 ?? []).map((e) => e.类别 === '物件持续' ? { ...e, 条件: 合并条件(cond, (e as { 条件?: Condition }).条件) } : e) } as unknown as Ability;
  }
  if (有种类 === '锦囊式') {
        const t = ab as { 条件?: Condition; 效应: unknown[] };
    return { ...t, 效应: t.效应.map((s) => ({ ...(s as object), 条件: 合并条件(cond, (s as { 条件?: Condition }).条件) })) } as unknown as Ability;
  }
  if (有种类 === '启动式' || 有种类 === '特殊动作') {
    const a = ab as { 条件?: Condition };
    return { ...a, 条件: 合并条件(cond, a.条件) } as unknown as Ability;
  }
  return ab;
}

export function 解析能力(ab: Ability): Ability {
  if ((ab as { 种类?: string }).种类) return ab;                   const k = ab as 关键词能力;
      const 基名 = 关键词基名(k.名称);
  if (基名 === '外交') {
    if (!k.关联能力) return ab;
    return 加外交条件(解析能力(k.关联能力), 外交条件(k.特征));
  }
  const 尾巴 = k.数值 === undefined && 基名 !== k.名称 ? Number(k.名称.slice(基名.length)) : undefined;
  const 定 = 关键词解析表[k.名称] ?? 关键词解析表[基名];
  if (!定) return ab;                                              if (尾巴 !== undefined && Number.isFinite(尾巴)) k.数值 = 尾巴;
    return { ...定((k.数值 ?? 0) as number | Value), 名称: k.名称, ...(k.数值 !== undefined ? { 数值: k.数值 } : {}), ...(k.特征 ? { 特征: k.特征 } : {}) } as Ability;
}



/** 把关键词条目的数值（可能是动态 Value）在指定物件上求成数字。 */
export function 关键词能力解(g: GameState, o: Obj, k: 关键词能力条目): 关键词能力 {
  const 值 = k.数值;
  return { 名称: k.名称,
    ...(值 !== undefined ? { 数值: typeof 值 === 'number' ? 值 : (层数值(g, o, 值, '关键词数值') ?? 0) } : {}),
    ...(k.特征 !== undefined ? { 特征: k.特征 } : {}) };
}


export function 关键词数值(g: GameState, o: Obj, 名: string): number {
    const abs = (o.def.能力?.能力 ?? []) as { 名称?: string; 数值?: number | Value }[];
  const 印 = abs.find((ab) => ab.名称 === 名)?.数值;
  if (印 !== undefined) return typeof 印 === 'number' ? 印 : (层数值(g, o, 印, '关键词数值') ?? 0);
      if (o.区域 !== '战场') return 0;
  for (const k of 计算特征(g, o).关键词) {
    if (k.名称 === 名) return typeof k.数值 === 'number' ? k.数值 : (k.数值 !== undefined ? (层数值(g, o, k.数值, '关键词数值') ?? 0) : 0);
        if (k.名称.startsWith(名)) { const n = Number(k.名称.slice(名.length)); if (Number.isFinite(n)) return n; }
  }
  return 0;
}

export function 记事件(g: GameState, 事件: 事件名, 数据: Record<string, unknown> = {}): void {
  加事件记录(g, { ...数据, 回合: g.turn, 步骤: g.当前步骤, 事件 });
}

const 历史查询元字段 = new Set(['事件', '时段', '次数', '角色', '谁的', '筛选', '对象', '操作', '取']);


function 找历史物(g: GameState, iid: number): Obj | undefined {
  return g.战场.find((x) => x.iid === iid)
    ?? g.stack.map((s) => s.card).find((x): x is Obj => !!x && x.iid === iid)
    ?? g.players.flatMap((pl) => [...pl.hand, ...pl.library, ...pl.graveyard]).find((x) => x.iid === iid)
    ?? g.放逐区.find((x) => x.iid === iid);
}


function 历史主体号(主体: Obj | number | undefined): number | undefined {
  return 主体 === undefined ? undefined : typeof 主体 === 'number' ? 主体 : 主体.iid;
}


function 历史控制者(g: GameState, 值: unknown): number | undefined {
  if (typeof 值 !== 'number') return undefined;
  const 物 = 找历史物(g, 值);
  if (物) return 有效控制器(g, 物);
  return g.players.some((p) => p.index === 值) ? 值 : undefined;
}


function 历史比较(实际: unknown, 比较: 筛选比较 | undefined, 值: unknown): boolean {
  return 比较值(实际, 比较, 值);
}

function 是物件快照(v: unknown): v is LKI {
  return !!v && typeof v === 'object' && 'uid' in v && 'iid' in v && 'def' in v;
}

function 历史对象号(v: unknown): number | undefined {
  if (typeof v === 'number') return v;
  if (是物件快照(v)) return v.uid;
  if (v && typeof v === 'object' && 'uid' in v && typeof (v as { uid: unknown }).uid === 'number') {
    return (v as { uid: number }).uid;
  }
  return undefined;
}

function 快照特征(p: LKI): 特征 {
  return {
    名称: p.名称,
    超类别: p.超类别 as Supertype[],
    类别: p.类别 as CardType[],
    副类别: p.副类别,
    势力: p.势力,
    武力: p.武力 ?? 0,
    体力上限: p.体力上限 ?? 0,
    关键词: p.关键词 as 关键词能力条目[],
    不能重置: false,
    必须发起战斗: false,
    不能启动能力: false,
    获得能力: [],
    失去所有能力: false,
    暗置: p.面 === '暗置',
    授予动作: [],
  };
}


function 历史字段符合(g: GameState, 事件: string, 字段: string, 实际: unknown, 条件: unknown,
  主体: Obj | number | undefined, 控制器: number, 来源?: Obj): boolean {
  const 类型 = 取事件字段类型(事件, 字段);
  if (!类型) return false;
  if (条件 && typeof 条件 === 'object' && !Array.isArray(条件)) {
    const c = 条件 as Record<string, unknown>;
    if ('筛选' in c) {
      if (类型 === '物件') {
        if (!是物件快照(实际)) return false;
        return 符合筛选(g, 实际 as unknown as Obj, c.筛选 as 筛选, 快照特征(实际), undefined, undefined,
          主体 && typeof 主体 !== 'number' ? 主体 : null, 控制器);
      }
      if (类型 === '玩家') {
        if (typeof 实际 !== 'number') return false;
        return 符合域({ g, 控制器, 锚: 主体 && typeof 主体 !== 'number' ? 主体 : null },
          实际, '玩家', c.筛选 as 筛选);
      }
      return false;
    }
    if ('比较' in c || '值' in c) {
      const 实 = 类型 === '物件' ? 历史对象号(实际) : 实际;
      const 值 = 类型 === '物件' ? 历史对象号(c.值) : c.值;
      return 历史比较(实, c.比较 as 筛选比较 | undefined, 值);
    }
    return false;
  }
  if (类型 === '物件') {
    const 实号 = 历史对象号(实际);
    if (实号 === undefined) return false;
    if (条件 === '主体') return typeof 主体 !== 'number' && 主体 !== undefined && 实号 === 主体.uid;
    if (条件 === '来源') return !!来源 && 实号 === 来源.uid;
    return 历史对象号(条件) === 实号;
  }
  if (类型 === '玩家') {
    if (typeof 实际 !== 'number') return false;
    const 期望 = 条件 === '主体' ? (typeof 主体 === 'number' ? 主体 : undefined)
      : 条件 === '来源' ? (来源 ? 有效控制器(g, 来源) : undefined)
      : 条件 === '你' ? 控制器
      : 条件 === '对手' ? g.players.find((p) => p.index !== 控制器)?.index
      : 条件;
    return 实际 === 期望;
  }
  if (条件 === '主体' || 条件 === '来源') return false;
  const 期望 = 条件 === '你' ? 控制器
    : 条件 === '对手' ? g.players.find((p) => p.index !== 控制器)?.index
    : 条件;
  return 历史比较(实际, undefined, 期望);
}


function 历史记录符合(g: GameState, e: 事件记录, 条: 历史查询, 主体: Obj | number | undefined, 控制器: number, 来源?: Obj): boolean {
  const 事件们 = Array.isArray(条.事件) ? 条.事件 : [条.事件];
  if (!事件们.includes(e.事件)) return false;
  if (条.时段 === '本回合' && e.回合 !== g.turn) return false;
  if (条.时段 === '上回合' && e.回合 !== g.turn - 1) return false;
  if (条.时段 === '本步骤' && (e.回合 !== g.turn || e.步骤 !== g.当前步骤)) return false;
  const 数据 = e as unknown as Record<string, unknown>;
  const 条记录 = 条 as Record<string, unknown>;
  const 伤害 = e.事件 === '对单位造成伤害' || e.事件 === '对玩家造成伤害';
  const 来源字段 = 伤害 ? '伤害来源' : '来源';
  const 受方字段 = 伤害 ? '受伤单位' : '受方';
  const 受方玩家字段 = 伤害 ? '受伤玩家' : '受方';
  const 主体号 = 历史主体号(主体);
    const 角色 = 条记录['角色'];
  if (角色 !== undefined && 主体号 !== undefined) {
    const 源 = 数据[来源字段];
    const 受 = 数据[受方字段] ?? 数据[受方玩家字段];
    if (角色 === '来源' ? 源 !== 主体号 : 受 !== 主体号) return false;
  }
    const 谁 = 条记录['谁的'];
  if (谁 !== undefined) {
    const 受 = 伤害 ? (数据['受伤玩家'] ?? 数据['受伤单位']) : 数据['受方'];
    const 控 = 历史控制者(g, 受);
    if (控 === undefined) return false;
    if (谁 === '你' ? 控 !== 控制器 : 控 === 控制器) return false;
  }
    const 筛 = 条记录['筛选'];
  if (筛 !== undefined) {
    const 受 = 伤害 ? 数据['受伤单位'] : 数据['受方'];
    const 物 = typeof 受 === 'number' ? 找历史物(g, 受) : undefined;
    if (!物 || !符合筛选(g, 物, 筛 as 筛选, undefined, undefined, undefined,
      主体 && typeof 主体 !== 'number' ? 主体 : null, 控制器)) return false;
  }
    for (const [键, 条件] of Object.entries(条)) {
    if (历史查询元字段.has(键)) continue;
    let 实际 = 数据[键];
    if (键 === '数量' && 伤害 && 实际 === undefined) 实际 = 数据['伤害数量'];
    if (!历史字段符合(g, String(e.事件), 键, 实际, 条件, 主体, 控制器, 来源)) return false;
  }
  return true;
}


export function 历史事件们(g: GameState, 条: 历史查询, 主体?: Obj | number, 控制器?: number, 来源?: Obj): 事件记录[] {
  const 控 = 控制器 ?? (主体 && typeof 主体 !== 'number' ? 主体.操控者 : 0);
  return g.事件记录.filter((e) => 历史记录符合(g, e, 条, 主体, 控, 来源));
}


export function 历史合计(事件们: readonly 事件记录[]): number {
  const 字段 = (事件: string): string => {
    if (事件 === '对单位造成伤害' || 事件 === '对玩家造成伤害') return '伤害数量';
    if (事件 === '抓牌') return '抓牌数量';
    if (事件 === '失去体力') return '失去体力数量';
    if (事件 === '玩家回血' || 事件 === '单位回血') return '回复数量';
    return '数量';
  };
  return 事件们.reduce((n, e) => {
    const 数据 = e as unknown as Record<string, unknown>;
    return n + Number(数据[字段(String(e.事件))] ?? 0);
  }, 0);
}


export function 发生过(g: GameState, o: Obj | undefined, 条: 历史查询, 控制器?: number, 来源?: Obj): boolean {
  const 数 = 历史事件们(g, 条, o, 控制器, 来源).length;
  if (条.次数 === undefined) return 数 > 0;
  if (typeof 条.次数 === 'number') return 数 === 条.次数;
  return 历史比较(数, 条.次数.比较 ?? '是', 条.次数.值);
}


export function 符合选择器(g: GameState, o: Obj, sel: Selector | undefined, 锚: Obj | null, 控制器: number, f: 特征, 触发受方?: Obj | number, 记忆源?: Obj, 事件?: Record<string, unknown>, 解析值?: (v: unknown) => Obj | number | null): boolean {
  if (!sel) return true;
  const 条件: 筛选 = sel.筛选 ?? [];
  return 符合筛选(g, o, 条件, f, undefined, 记忆源, 锚, 控制器, 触发受方, undefined, undefined, 事件, 解析值);
}


const 算操控权中 = new Set<number>();


export function 有效控制器(g: GameState, o: Obj): number {
    if (!('sick' in (o as unknown as Record<string, unknown>))) {
    return (o as unknown as { 操控者: number }).操控者;
  }
  if (o.区域 !== '战场') return o.操控者;
      if (算操控权中.has(o.iid)) return o.操控者;
  算操控权中.add(o.iid);
  try { return 算有效控制器(g, o); } finally { 算操控权中.delete(o.iid); }
}
function 算有效控制器(g: GameState, o: Obj): number {
        const s = 取快照(g);
  const 有 = s.操控者.get(o.iid);
  if (有 !== undefined) return 有;                          const f = 计算到层(g, o, 2);
  const 层2 = s.候选.filter((c) => c.层.操控权 !== undefined && 匹配(g, c, o, f));
  if (!层2.length) { s.操控者.set(o.iid, o.操控者); return o.操控者; }
  层2.sort((a, b) => a.时间印记 - b.时间印记);
  const 尾 = 层2[层2.length - 1]!;
  const 值 = 尾.层.操控权 === '你' ? 尾.控制器 : o.操控者;
  if (!s.构建中) s.操控者.set(o.iid, 值);
  return 值;
}

function 匹配(g: GameState, c: 候选效应, o: Obj, f: 特征, 判断?: 条件判断): boolean {
      if (c.条件 && !条件成立(g, o, c.条件, c.来源, 判断)) return false;
        if (c.受锁定) return c.受锁定.includes(o.iid);
      if (c.指定实例 !== undefined) return c.指定实例 === o.iid;
  if (c.指定) return c.指定 === o;                             if (!符合选择器(g, o, c.范围, c.来源, c.控制器, f)) return false;
  if (!符合筛选(g, o, c.筛选, f)) return false;
  return true;
}

export type 条件判断 = (c: unknown) => boolean;


let 静态条件求值: ((g: GameState, 来源: Obj, 条件: unknown) => boolean) | null = null;

/** 引擎启动时注入“条件求值”，复用触发式/启动式那套判断，避免两份实现。 */
export function 设置静态条件求值(fn: (g: GameState, 来源: Obj, 条件: unknown) => boolean): void {
  静态条件求值 = fn;
}

function 条件成立(g: GameState, o: Obj, 条件: unknown, 来源: Obj | null, 判断?: 条件判断): boolean {
  if (判断) return 判断(条件);
  if (条件 === undefined || 条件 === null) return true;
  const 源 = 来源 ?? o;
  if (静态条件求值) return 静态条件求值(g, 源, 条件);
  return true;   // 求值器尚未注入时保持旧行为
}

export function 无双名称(o: Obj): string | null {
  if (!(o.def.超类别 ?? []).includes('无双')) return null;
  const n = o.def.全名;
  const i = n.indexOf('·');
  return i >= 0 ? n.slice(i + 1) : n;
}


function 取印制值(o: Obj, a: 筛选属性): (string | number)[] {
  const d = o.def;
  switch (a) {
    case '类别': return d.类别;
    case '副类别': return d.副类别 ?? [];
    case '势力': return d.势力 ?? [];
    case '超类别': return d.超类别 ?? [];
    case '打出费用': {
            const v = 牌面费用值(d.打出费用);
    return [v === 'X' ? 0 : v];
  }
    case '伤害': return [o.damage];
    case '名称': return d.名称;
    case '全名': return [d.全名];
    case '称号': return d.称号 ? [d.称号] : [];
    case '无双名称': { const w = 无双名称(o); return w === null ? [] : [w]; }
    case '灵值': return d.灵值 === undefined ? [] : [d.灵值];
    case '武力': return typeof d.武力 === 'number' ? [d.武力] : [];
    case '体力上限': return typeof d.体力上限 === 'number' ? [d.体力上限] : [];
        default: return [];
  }
}


export function 取特征值(g: GameState | undefined, o: Obj, a: 筛选属性, f: 特征): (string | number)[] {
  const d = o.def;
  switch (a) {
    case '类别': return f.类别;
    case '副类别': return f.副类别;
    case '势力': return f.势力 ?? [];
    case '超类别': return f.超类别;
    case '打出费用': {
            const v = 牌面费用值(d.打出费用);
    return [v === 'X' ? 0 : v];
  }
    case '伤害': return [o.damage];               case '关键词': return g ? Object.keys(关键词解析表).filter((k) => 具有关键词(g, o, k)) : [];
    case '名称': return [f.名称];
    case '全名': return [d.全名];
    case '称号': return d.称号 ? [d.称号] : [];
        case '无双名称': { const w = 无双名称(o); return w === null ? [] : [w]; }
    case '灵值': return d.灵值 === undefined ? [] : [d.灵值];
    case '武力': return [f.武力];
    case '体力上限': return [f.体力上限];
  case '区域': return [o.区域];
    case '进攻中': return [g?.当前进攻者 === o ? 1 : 0];
      case '距顶': {
    if (o.区域 !== '牌库' || !g) return [];
    const lib = g.players[o.owner]?.library ?? [];
    const idx = lib.indexOf(o);
    return idx < 0 ? [] : [lib.length - idx];
  }
  case '距底': {
    if (o.区域 !== '牌库' || !g) return [];
    const lib = g.players[o.owner]?.library ?? [];
    const idx = lib.indexOf(o);
    return idx < 0 ? [] : [idx + 1];
  }
    case '面': return [o.面];
    case '已横置': return [o.tapped ? 1 : 0];
    default: return [];
  }
}



function 符合一个条件(g: GameState, o: Obj, c: 筛选条件, f: 特征, 记忆源?: Obj,
  锚?: Obj | null, 控制器?: number, 触发受方?: Obj | number, 锚阵地?: 阵地 | null, 锚操控者?: number, 事件?: Record<string, unknown>, 解析值?: (v: unknown) => Obj | number | null): boolean {
  const 比 = (是: boolean): boolean => (c.比较 ?? '是') === '不是' ? !是 : 是;
    const 符合种类0 = (k: string): boolean =>
    k === '实体' || k === '物件' ? true : k === '令符' ? false : (f.类别 as string[]).includes(k);
  switch (c.属性) {
    case '自身': {
      const 指定 = c.值 !== undefined && 解析值 ? 解析值(c.值) : undefined;
      const 比 = 指定 !== undefined && 指定 !== null ? 指定 : (锚 ?? null);
      return c.比较 === '不是' ? o !== 比 : o === 比;
    }
    case '所附属': return 比(!!锚 && 锚.附属在 !== undefined && 锚.附属在 === o.iid);
    case '所佩带': return 比(!!锚 && 锚.佩带在 !== undefined && 锚.佩带在 === o.iid);
    case '种类': {
      const 是 = 符合种类0(String(c.值 ?? ''));
      return c.比较 === '不是' ? !是 : 是;
    }
    case '相对阵地为空': {
      const 对面 = o.阵地 ? g.players[1 - 有效控制器(g, o)]?.阵地[相对阵地(o.阵地)!] : null;
      
      const 要空 = c.比较 === '不是' ? false
        : c.值 === undefined ? true
        : !(c.值 === '否' || c.值 === 0);
      return 要空 ? !对面 : !!对面;
    }
    case '附属于':
      return !!锚 && o.附属在 === 锚.iid;
    case '佩带于':
      return !!锚 && o.佩带在 === 锚.iid;
    case '操控者': {
      const 控 = 有效控制器(g, o);
      const 比 = (是: boolean): boolean => (c.比较 ?? '是') === '不是' ? !是 : 是;
            if (c.值 && typeof c.值 === 'object' && '记忆' in c.值) {
        const 存 = 记忆源?.记忆?.[(c.值 as { 记忆: string }).记忆];
        return typeof 存 === 'number' ? 比(控 === 存) : false;
      }
      if (c.值 && typeof c.值 === 'object') {
        const 解 = 解析值 ? 解析值(c.值) : null;
        if (typeof 解 === 'number') return 比(控 === 解);
        if (解 && typeof 解 === 'object') return 比(控 === 有效控制器(g, 解));
        return false;
      }
            if (typeof c.值 === 'number') return 比(控 === c.值);
      if (c.值 === undefined) return false;
      const 谁 = String(c.值);
      if (控制器 === undefined) return false;
      if (谁 === '你') return 比(控 === 控制器);
      if (谁 === '对手') return 比(控 !== 控制器);
      if (谁 === '该玩家') {
        if (触发受方 === undefined) return false;
        const 该 = typeof 触发受方 === 'number' ? 触发受方 : 有效控制器(g, 触发受方);
        return 比(控 === 该);
      }
      return false;
    }
    case '关系': {
      const 位 = 锚阵地 !== undefined ? 锚阵地 : (锚?.阵地 ?? null);
      const 控 = 锚操控者 !== undefined ? 锚操控者 : 锚?.操控者;
      if (位 === null || 控 === undefined) return false;
            const 名们 = (Array.isArray(c.值) ? c.值 : [c.值 ?? '相对']).map(String);
      const 自己 = g.players[控]!;
      const 敌 = g.players[(控 + 1) % g.players.length]!;
      const 允许: (Obj | null)[] = [];
      for (const 名 of 名们) {
        if (名 === '相对') 允许.push(敌.阵地[相对阵地(位)!]);
        else if (名 === '相邻') 允许.push(...相邻阵地(位).map((x) => 自己.阵地[x]));
        else 允许.push(...斜对阵地(位).map((x) => 敌.阵地[x]));
      }
      return 比(允许.includes(o));
    }
    default: break;
  }
  const 有的 = c.印制 ? 取印制值(o, c.属性) : 取特征值(g, o, c.属性, f);
  const 解一 = (v: unknown): unknown => {
    if (v && typeof v === 'object' && '记忆' in v) return 记忆源?.记忆[String((v as { 记忆: string }).记忆)] ?? 0;
    if (v && typeof v === 'object' && '数' in v) {
      const 规 = v as { 数: Selector; 操作?: string; 取?: string };
      const 筛 = 规.数.筛选 ?? [];
      const 候 = g.战场.filter((x) => 符合筛选(g, x, 筛, 计算特征(g, x), undefined, 记忆源, 锚 ?? null, 控制器 ?? 0));
      const 值们 = 候.map((x) => 取特征值(g, x, (规.取 ?? '武力') as 筛选属性, 计算特征(g, x)))
        .flat()
        .filter((x): x is number => typeof x === 'number');
      const 操 = 规.操作 ?? '数量';
      if (操 === '数量') return 候.length;
      if (操 === '最大') return 值们.length ? Math.max(...值们) : 0;
      if (操 === '最小') return 值们.length ? Math.min(...值们) : 0;
      if (操 === '合计') return 值们.reduce((a, b) => a + b, 0);
      return 值们.length;
    }
    return v;
  };
  const 值列: (string | number)[] = (c.值 === undefined ? [] : (Array.isArray(c.值) ? c.值 : [c.值]))
    .flatMap((v) => {
      const x = 解一(v);
      return Array.isArray(x) ? x : [x];
    })
    .filter((x): x is string | number => typeof x === 'string' || typeof x === 'number');
  return 比较值(有的, c.比较, 值列);
}



export type 筛选域 = '物件' | '玩家' | '阵地';


export interface 判定上下文 {
  g: GameState;
  控制器: number;
  item?: StackItem;
  锚?: Obj | null;
  触发受方?: Obj | number;
  记忆源?: Obj;
  
  特征?: 特征;
  
  半场?: number;
  
  锚阵地?: 阵地 | null;
  锚操控者?: number;

  解析值?: (v: unknown) => Obj | number | null;
}

function 比较数或值(有的: number | string, c: 筛选条件): boolean {
  return 比较值(有的, c.比较, c.值);
}

function 符合玩家条件(ctx: 判定上下文, p: number, c: 筛选条件): boolean {
  const pl = ctx.g.players[p];
  if (!pl) return false;
  switch (c.属性) {
    case '种类': return (Array.isArray(c.值) ? c.值 : [c.值]).includes('玩家');
    case '座位': return 比较数或值(p, c);
    case '体力': return 比较数或值(pl.体力, c);
    case '体力上限': return 比较数或值(pl.lifeMax, c);
    case '手牌数': return 比较数或值(pl.hand.length, c);
    case '玩家': {
      const 谁 = String(c.值 ?? '你');
      const 是 = 谁 === '你' || 谁 === '操控者' ? p === ctx.控制器 : 谁 === '对手' ? p !== ctx.控制器 : p === Number(谁);
      return (c.比较 ?? '是') === '不是' ? !是 : 是;
    }
    default: return false;
  }
}

function 符合阵地条件(ctx: 判定上下文, s: 阵地, c: 筛选条件): boolean {
  const 主 = ctx.半场 ?? ctx.控制器;
  switch (c.属性) {
    case '空': {
      const 空 = !ctx.g.players[主]?.阵地[s];
      return String(c.值) === 'false' || c.比较 === '不是' ? !空 : 空;
    }
    case '归属者': {
      const 谁 = String(c.值 ?? '你');
      const 是 = 谁 === '你' ? 主 === ctx.控制器 : 谁 === '对手' ? 主 !== ctx.控制器 : 主 === Number(谁);
      return (c.比较 ?? '是') === '不是' ? !是 : 是;
    }
    case '关系': {
      const 锚位 = ctx.锚 && ctx.锚.阵地 ? ctx.锚.阵地 : null;
      if (!锚位) return false;
      const 值 = String(c.值 ?? '相邻');
      const 位 = 值 === '相邻' ? 相邻阵地(锚位)
        : 值 === '斜对' ? 斜对阵地(锚位)
        : 值 === '相对' ? [相对阵地(锚位)].filter((x): x is 阵地 => x !== null)
        : [];
      return 位.includes(s);
    }
    default: return false;
  }
}


export function 符合域(ctx: 判定上下文, 主体: Obj | number | 阵地, 域: 筛选域, 条件?: 筛选): boolean {
  if (!条件 || !条件.length) return true;
  if (域 === '物件') {
    return 符合筛选(ctx.g, 主体 as Obj, 条件, ctx.特征, undefined, ctx.记忆源, ctx.锚 ?? null, ctx.控制器, ctx.触发受方, ctx.锚阵地, ctx.锚操控者, undefined, ctx.解析值);
  }
  const 符合节点 = (n: 筛选节点): boolean => {
    if ('与' in n) return n.与.every(符合节点);
    if ('或' in n) return n.或.some(符合节点);
    if ('非' in n) return !符合节点(n.非);
    if ('历史' in n) return false;       if (域 === '玩家') return 符合玩家条件(ctx, 主体 as number, n);
    return 符合阵地条件(ctx, 主体 as 阵地, n);
  };
  return 条件.every(符合节点);
}

export function 符合筛选(g: GameState, o: Obj, 条件表?: 筛选, f?: 特征, 判断?: 条件判断, 记忆源?: Obj,
  锚?: Obj | null, 控制器?: number, 触发受方?: Obj | number, 锚阵地?: 阵地 | null, 锚操控者?: number, 事件?: Record<string, unknown>, 解析值?: (v: unknown) => Obj | number | null): boolean {
  if (!条件表 || 条件表.length === 0) return true;
  const 特征 = f ?? 计算特征(g, o, 判断);
  const 符合节点 = (n: 筛选节点): boolean => {
    if ('与' in n) return n.与.every(符合节点);
    if ('或' in n) return n.或.some(符合节点);
    if ('非' in n) return !符合节点(n.非);
    if ('历史' in n) return 发生过(g, o, n.历史, 控制器);
    return 符合一个条件(g, o, n, 特征, 记忆源, 锚, 控制器, 触发受方, 锚阵地, 锚操控者, 事件, 解析值);
  };
  return 条件表.every(符合节点);
}


const 算特征中 = new Set<number>();
let 算特征深度 = 0;



export function 计算特征(g: GameState, o: Obj, 判断?: 条件判断): 特征 {
  return 计算到层(g, o, 7, 判断);
}



const 层栈: number[] = [];
export function 当前上限层(): number { return 层栈.length ? 层栈[层栈.length - 1]! : 7; }

export function 计算到层(g: GameState, o: Obj, 上限层: number, 判断?: 条件判断): 特征 {
  if (算特征中.has(o.iid)) return 基础特征(o);            const s = 取快照(g);
  const 用判断 = 判断 !== undefined;
  
  const 可缓存 = typeof o.iid === 'number';
  const 键 = o.iid + ':' + 上限层 + ':' + (用判断 ? 1 : 0);
  if (可缓存 && !s.构建中) {
    const 有 = s.特征.get(键);
    if (有) return 有;
  }
  算特征中.add(o.iid);
  算特征深度++;
  层栈.push(上限层);
  try {
                    const 值 = 计算特征内(g, o, 判断, 上限层);
    if (可缓存 && !s.构建中) s.特征.set(键, 值);               return 值;
  } finally { 层栈.pop(); 算特征中.delete(o.iid); 算特征深度--; }
}

type 层键 = '层4' | '层5' | '层6' | '层7a' | '层7b' | '层7c' | '层7d';
interface 快照 {
  版本: number;
  候选: 候选效应[];
  可用候选: 候选效应[];                        无能力: Set<number>;
  桶: Partial<Record<层键, 候选效应[]>>;
  特征: Map<string, 特征>;
  操控者: Map<number, number>;
  
  玩家候选: 玩家候选[];
  玩家特征: Map<string, 玩家特征>;
  构建中: boolean;
}
const 快照表 = new WeakMap<GameState, 快照>();

function 取快照(g: GameState): 快照 {
  const 版本 = g.状态版本 ?? 0;
  const 旧 = 快照表.get(g);
  if (旧 && 旧.版本 === 版本) return 旧;
  const s: 快照 = { 版本, 候选: [], 可用候选: [], 无能力: new Set(), 桶: {}, 特征: new Map(), 操控者: new Map(), 玩家候选: [], 玩家特征: new Map(), 构建中: true };
  快照表.set(g, s);                            const 玩家候选表: 玩家候选[] = [];
  s.候选 = 收集候选(g, 玩家候选表);
  s.玩家候选 = 玩家候选表;
  s.无能力 = 无能力集合(g, s.候选);
  s.可用候选 = s.候选.filter((c) => !(c.来源 && s.无能力.has(c.来源.iid)));
  s.构建中 = false;
  return s;
}

function 计算特征内(g: GameState, o: Obj, 判断?: 条件判断, 上限层 = 7): 特征 {
  const f = 基础特征(o);
  const s = 取快照(g);
  const 候选表 = s.候选;

    const 在战场 = o.区域 === '战场';

      const 无能力 = s.无能力;
  const 失去能力 = 无能力.has(o.iid);
  const 候选 = s.可用候选;
  f.失去所有能力 = 失去能力 || f.失去所有能力;

      const 桶 = (键: 层键, 谓: (c: 候选效应) => boolean): 候选效应[] => (s.桶[键] ??= 候选.filter(谓));
  void 候选表;
  const 适用 = (键: 层键, 谓: (c: 候选效应) => boolean): 候选效应[] =>
    桶(键, 谓).filter((c) => (在战场 || c.是特征定义) && 匹配(g, c, o, f, 判断))
      .sort((a, b) => a.时间印记 - b.时间印记);

    if (上限层 >= 4) for (const c of 适用('层4', (x) => x.层.类别 !== undefined || x.层.副类别 !== undefined || x.层.超类别 !== undefined || x.层.增加副类别 !== undefined)) {
    if (c.层.类别) f.类别 = c.层.类别.slice();
    if (c.层.超类别) f.超类别 = c.层.超类别.slice();
    if (c.层.副类别) f.副类别 = c.层.副类别.slice();
            if (c.层.增加副类别?.length) f.副类别 = [...new Set([...f.副类别, ...c.层.增加副类别])];
  }
    if (上限层 >= 5) for (const c of 适用('层5', (x) => x.层.势力 !== undefined)) f.势力 = c.层.势力!.slice();
    const 层6 = (上限层 >= 6 ? 适用('层6', (x) => x.层.获得关键词 !== undefined || x.层.失去所有能力 !== undefined
    || x.层.授予动作 !== undefined || x.层.不能重置 !== undefined || x.层.必须发起战斗 !== undefined
    || x.层.不能启动能力 !== undefined || x.层.获得能力 !== undefined) : []);
  层6.sort((a, b) => Number(b.是特征定义) - Number(a.是特征定义) || a.时间印记 - b.时间印记);
  for (const c of 层6) {
    if (c.层.失去所有能力) { f.失去所有能力 = true; }
        if (c.层.不能重置) { f.不能重置 = true; }
    if (c.层.必须发起战斗) { f.必须发起战斗 = true; }
    if (c.层.不能启动能力) { f.不能启动能力 = true; }
    if (c.层.获得能力) { f.获得能力 = [...f.获得能力, ...c.层.获得能力]; }
            if (c.层.获得关键词) {
            f.关键词 = [...f.关键词, ...c.层.获得关键词.map((k) => ({ ...k, 印制: false }))];
    }
        if (c.层.授予动作) {
      for (const a of c.层.授予动作) {
        f.授予动作 = [...f.授予动作.filter((x) => x.动作 !== a.动作), a];
      }
    }
  }
  if (上限层 < 7) return f;       for (const c of 适用('层7a', (x) => x.层.定义武力 !== undefined || x.层.定义体力 !== undefined)) {
    if (c.层.定义武力 !== undefined) { const v = 层数值(g, c.来源 ?? o, c.层.定义武力, '定义武力'); if (v !== undefined) f.武力 = v; }
    if (c.层.定义体力 !== undefined) { const v = 层数值(g, c.来源 ?? o, c.层.定义体力, '定义体力'); if (v !== undefined) f.体力上限 = v; }
  }
    for (const c of 适用('层7b', (x) => x.层.设定武力 !== undefined || x.层.设定体力 !== undefined)) {
    if (c.层.设定武力 !== undefined) { const v = typeof c.层.设定武力 === 'number' ? c.层.设定武力 : 层数值(g, c.来源 ?? o, c.层.设定武力, '设定武力'); if (v !== undefined) f.武力 = v; }
    if (c.层.设定体力 !== undefined) { const v = typeof c.层.设定体力 === 'number' ? c.层.设定体力 : 层数值(g, c.来源 ?? o, c.层.设定体力, '设定体力'); if (v !== undefined) f.体力上限 = v; }
  }
    for (const c of 适用('层7c', (x) => x.层.增减武力 !== undefined || x.层.增减体力 !== undefined)) {
        { const v = 层数值(g, c.来源 ?? o, c.层.增减武力 ?? 0, '增减武力'); if (v !== undefined) f.武力 += v; }
    { const v = 层数值(g, c.来源 ?? o, c.层.增减体力 ?? 0, '增减体力'); if (v !== undefined) f.体力上限 += v; }
  }
    for (const c of 适用('层7d', (x) => x.层.交换武力体力 === true)) {
    const t = f.武力; f.武力 = f.体力上限; f.体力上限 = t;
  }
  f.武力 = Math.max(0, f.武力);
  f.体力上限 = Math.max(0, f.体力上限);
  return f;
}

function 找实体(g: GameState, iid: number): Obj | undefined {
  for (const o of g.战场) if (o.iid === iid) return o;
  return undefined;
}


export function 属于类别(g: GameState, o: Obj, 类别: CardType, 判断?: 条件判断): boolean {
  return 计算特征(g, o, 判断).类别.includes(类别);
}


export function 具有关键词(g: GameState, o: Obj, 关键词: string, 判断?: 条件判断): boolean {
  return 计算特征(g, o, 判断).关键词.some((k) => k.名称 === 关键词);
}





export type 玩家条件判断 = (c: unknown, 来源: Obj | null) => boolean;

const 算玩家特征中 = new Set<number>();

function 玩家适用(g: GameState, 适用: 玩家连续效应['适用'], p: number, 控制器: number, 来源: Obj | null): boolean {
  if (适用 === '任意') return true;
  if (适用 === '你') return p === 控制器;
  if (适用 === '对手') return p !== 控制器;
  if (适用 && typeof 适用 === 'object' && '筛选' in 适用) {
    return 符合域({ g, 控制器, 锚: 来源 ?? null }, p, '玩家', 适用.筛选);
  }
  return false;
}


export function 计算玩家特征(g: GameState, p: number, 判断?: 玩家条件判断): 玩家特征 {
  const s = 取快照(g);
  const 键 = p + ':' + 当前上限层() + ':' + (判断 ? 1 : 0);
  if (!s.构建中) {
    const 有 = s.玩家特征.get(键);
    if (有) return 有;
  }
    if (算玩家特征中.has(p)) return { 关键词: [] };
  算玩家特征中.add(p);
  try {
    const f: 玩家特征 = { 关键词: [] };
    const 候选 = [...s.玩家候选].sort((a, b) => a.时间印记 - b.时间印记);
    for (const c of 候选) {
            if (c.来源 && s.无能力.has(c.来源.iid)) continue;
      const 控制器 = c.来源 ? 有效控制器(g, c.来源) : c.控制器;
      if (!玩家适用(g, c.适用, p, 控制器, c.来源)) continue;
            if (c.条件 && !(判断 ? 判断(c.条件, c.来源) : false)) continue;
      if (c.关键词?.length) {
                f.关键词 = [...f.关键词, ...c.关键词.map((k) => ({ ...k, 印制: false }))];
      }
    }
    if (!s.构建中) s.玩家特征.set(键, f);
    return f;
  } finally {
    算玩家特征中.delete(p);
  }
}


