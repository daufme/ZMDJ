
import type { 事件名,
  CardDef, 阵地, Support, SupportMap, ResolveStep, Condition, Value,
  TargetSpec, Selector, TriggeredAbility, ActivatedAbility, ModeSpec, StaticAbility, RecipientRef, ReplacementSpec,
  指示物定义, 筛选, 筛选节点, 规则动作, 规则持续效应, 自身限制, 费用修正, 费用步,
  筛选属性, 筛选条件, 支付筛选, Ability, 关键词能力 , 玩家动作, 玩家指向, Trigger, 阵地目的地, 记到规格, 记忆集合, 伤害匹配, 事件参与者, 伤害产生方式,
  筛选比较, 字段类型, 条件值, 物件关系, 规则修改, 替代项, 关键词替代, 防止项, 防止效应 } from './types.js';
import { 阵地顺序 } from './types.js';
import type { 目标声明 } from './types.js';
import type { GameState, Obj, PlayerState, 日志行, StackItem, TempEffect, Zone, 触发事件, LKI } from './state.js';
import { 势力支持度, 造对象, 相对阵地, 相邻阵地, 斜对阵地, 盖时间印记, 盖时间印记翻面, 盖章,
  写面, 写横置, 写阵地, 写区域, 写操控者, 写整备, 写伤害, 写附属在, 写佩带在, 写时间印记,
  加标记, 写标记表, 清标记, 改标记数量, 改标记, 标记数量, 移去标记, 写记忆, 清记忆,
  战场加, 战场删, 写战场, 加连续效应, 写连续效应, 加临时效应, 写临时效应, 加事件记录, 写事件记录,
  堆叠加, 堆叠弹出, 堆叠取第, 清检视, 登记检视表, 写def, 写复制 } from './state.js';
import { 设置静态条件求值, 取特征值, 计算特征, 计算到层, 当前上限层, type 特征 as 特征类型, 符合选择器, 符合筛选, 发生过, 历史事件们, 历史合计, 无双名称, 关键词数值, 关键词基名, 关键词解析表, 关键词能力解, 解析能力, 能解析, 记事件, 有效控制器 , 符合域, 计算玩家特征, type 玩家特征 as 玩家特征类型, type 求值作用域, 求值, 查名 } from './continuous.js';
import { 费用点数值, 牌面费用值, 取费用步, 支付费用 } from './费用.js';
import { 触发匹配 } from './trigger.js';
import { 取事件字段类型 } from './事件定义.js';
import { 比较值 } from './比较.js';
import { 应用复制, 造复制对象, 恢复复制 } from './copy.js';
import { 替代阶段 } from './replacement.js';

export const 起始体力 = 30;
export const 手牌上限 = 7;



export function* 弃牌到上限G(g: GameState, p: number): Generator<请求, void, Action | null> {
  const pl = g.players[p]!;
  const 上限 = 手牌上限为(g, p);
  while (pl.hand.length > 上限) {
    const 需弃 = pl.hand.length - 上限;
    const 答 = yield {
      玩家: p, 时机: { 允许打领土: false, 允许通常时机: false }, 步骤: '弃牌步骤',
      决定: { 类型: '弃牌', 需弃, 标签: '手牌上限 ' + 上限 + '，请选 ' + 需弃 + ' 张弃掉' },
    };
    const 选 = (答 && 答.种类 === '决定' && Array.isArray(答.弃牌)) ? 答.弃牌 : [];
    const 有效 = 选.filter((iid) => pl.hand.some((c) => c.iid === iid)).slice(0, 需弃);
    if (有效.length === 0) {
      const 弃 = pl.hand[pl.hand.length - 1]!;                yield* 走弃牌操作G(g, p, [弃], '（手牌上限 ' + 上限 + '，自动）');
      continue;
    }
    yield* 走弃牌操作G(g, p, 有效.map((iid) => pl.hand.find((c) => c.iid === iid)!).filter(Boolean), '（手牌上限 ' + 上限 + '）');
  }
}


export interface 规则持续项 {
  来源: Obj;
  操控者: number;
  效应: 规则持续效应;
  持续?: import('./state.js').连续效应;
}


export function 收集规则持续(g: GameState): 规则持续项[] {
  const out: 规则持续项[] = [];
  for (const o of g.战场) {
    if (!有规则叙述(g, o)) continue;
    const 操控者 = 有效控制器(g, o);
    for (const ab of ((o.def.能力?.能力 ?? []) as StaticAbility[])) {
      if (ab.种类 !== '静止式') continue;
      if (ab.条件 && !判断(g, 操控者, ab.条件, o)) continue;
      const 规则们 = ab.规则 ? (Array.isArray(ab.规则) ? ab.规则 : [ab.规则]) : [];
      for (const e of 规则们) {
        out.push({ 来源: o, 操控者, 效应: e });
      }
    }
  }
  for (const c of g.连续效应) {
    const 规则们 = c.载荷.规则 ? (Array.isArray(c.载荷.规则) ? c.载荷.规则 : [c.载荷.规则]) : [];
    for (const e of 规则们) out.push({ 来源: c.来源 as Obj, 操控者: c.控制器, 效应: e, 持续: c });
  }
  return out;
}

function 规则适用(适用: '你' | '对手' | '任意', 操控者: number, p: number): boolean {
  return 适用 === '任意' || (适用 === '你' ? 操控者 === p : 操控者 !== p);
}

export function 规则禁止(g: GameState, p: number, 动作: 规则动作, 对象?: Obj): boolean {
  return 收集规则持续(g).some(({ 来源, 操控者, 效应 }) => {
    if (效应.作用点 !== '动作' || 效应.模式 !== '禁止' || 效应.动作 !== 动作) return false;
    if (!规则适用(效应.适用, 操控者, p)) return false;
    if (效应.筛选 && (!对象 || !符合筛选(g, 对象, 效应.筛选, 有效特征(g, 对象), undefined, undefined, 来源, 操控者))) return false;
    if (效应.条件 && (!对象 || !判断(g, 操控者, 效应.条件, 对象, undefined, 来源))) return false;
    return !(g.players[p]!.豁免 ?? []).some((e) => e.禁止 === 动作 && g.turn <= e.到期
      && (e.来源 === undefined || e.来源 === 来源.iid));
  });
}

export function 规则要求(g: GameState, p: number, 动作: string, 对象?: string): { 来源: Obj; 要求: Extract<规则修改, { 作用点: '动作'; 模式: '要求' }> }[] {
  const out: { 来源: Obj; 要求: Extract<规则修改, { 作用点: '动作'; 模式: '要求' }> }[] = [];
  for (const { 来源, 操控者, 效应 } of 收集规则持续(g)) {
    if (效应.作用点 !== '动作' || 效应.模式 !== '要求' || 效应.动作 !== 动作) continue;
    if (效应.对象 !== undefined && 效应.对象 !== 对象) continue;
    if (!规则适用(效应.适用 ?? '任意', 操控者, p)) continue;
    if (效应.条件 && !判断(g, p, 效应.条件, 来源)) continue;
    out.push({ 来源, 要求: 效应 });
  }
  return out;
}

export function 规则费用修正(g: GameState, p: number): { 来源: Obj; 修正: 费用修正 }[] {
  const out: { 来源: Obj; 修正: 费用修正 }[] = [];
  for (const { 来源, 操控者, 效应 } of 收集规则持续(g)) {
    if (效应.作用点 !== '费用' || 效应.费用类型 === '判定' || 效应.费用类型 === '自身攻击' || 效应.费用类型 === '自身') continue;
    if (!规则适用(效应.修正.适用, 操控者, p)) continue;
    out.push({ 来源, 修正: 效应.修正 });
  }
  return out;
}

export function 规则手牌上限(g: GameState, p: number): number {
  let n = 0;
  for (const { 操控者, 效应 } of 收集规则持续(g)) {
    if (效应.作用点 !== '玩家上限' || !规则适用(效应.适用, 操控者, p)) continue;
    n += 效应.值;
  }
  return n;
}

export function 规则自身限制(g: GameState, o: Obj, 哪种: 自身限制): boolean {
  if (!有规则叙述(g, o)) return false;
    return (有效能力列表(g, o) as StaticAbility[]).some((ab) =>
    ab.种类 === '静止式'
    && (!ab.条件 || 判断(g, 有效控制器(g, o), ab.条件, o))
    && (ab.规则 ?? []).some((e) => e.作用点 === '限制' && e.限制.includes(哪种)));
}

export function 规则必须动作(g: GameState, o: Obj, 动作: '发起战斗'): boolean {
  if (!有规则叙述(g, o)) return false;
  return ((o.def.能力?.能力 ?? []) as StaticAbility[]).some((ab) =>
    ab.种类 === '静止式'
    && (!ab.条件 || 判断(g, 有效控制器(g, o), ab.条件, o))
    && (ab.规则 ?? []).some((e) => e.作用点 === '动作' && e.模式 === '必须' && e.动作 === 动作));
}

export function 规则许可(g: GameState, p: number, 对象: Obj, 视同: '伏击' | '神速', 用途: '打出' | '启动能力', 能力?: string): boolean {
  return 收集规则持续(g).some(({ 操控者, 效应 }) => {
    if (效应.作用点 !== '许可' || 效应.视同 !== 视同 || 效应.用途 !== 用途 || 操控者 !== p) return false;
    if (效应.能力 !== undefined && 效应.能力 !== 能力) return false;
    return !效应.筛选 || 符合筛选(g, 对象, 效应.筛选, 有效特征(g, 对象), undefined, undefined, undefined, p);
  });
}

export function 规则判定费用修正(g: GameState, p: number): number {
  let n = 0;
  for (const { 操控者, 效应 } of 收集规则持续(g)) {
    if (效应.作用点 === '费用' && 效应.费用类型 === '判定' && 操控者 === p) n += 效应.值;
  }
  return n;
}

export function 规则自身攻击费用(g: GameState, o: Obj): number {
  if (!有规则叙述(g, o)) return 0;
  let n = 0;
  for (const ab of ((o.def.能力?.能力 ?? []) as StaticAbility[])) {
    if (ab.种类 !== '静止式') continue;
    if (ab.条件 && !判断(g, 有效控制器(g, o), ab.条件, o)) continue;
    for (const e of ab.规则 ?? []) if (e.作用点 === '费用' && e.费用类型 === '自身攻击') n += e.点数;
  }
  return n;
}

export function 手牌上限为(g: GameState, p: number): number {
  return Math.max(0, 手牌上限 + 规则手牌上限(g, p));
}



export interface 候选 { obj: Obj | null; 玩家: number | null; 堆叠项?: number }


export function 取实体(t: 目标 | undefined | null): Obj | null {
  if (t === undefined || t === null || typeof t === 'number') return null;
  return '堆叠项' in t ? null : t;
}

export function 取堆叠项(t: 目标 | undefined | null): number | undefined {
  return t && typeof t === 'object' && '堆叠项' in t ? t.堆叠项 : undefined;
}


export type 目标 = Obj | number | { 堆叠项: number };


export type 攻击对象 =
  | { 种类: '玩家'; 玩家: number }
  | { 种类: '阵地'; 玩家: number; 阵地: 阵地 };

export type Action =
  | { 种类: '打领土'; card: Obj; 面: '明置' | '暗置' }
  
  | { 种类: '转移'; card: Obj; 到: 阵地; 路径?: '转移' | '许可' }
  
  | { 种类: '开始打出'; card: Obj }
  | { 种类: '完成打出'; card: Obj; 待完成打出: number; 目标: 目标[]; 目标槽?: Record<string, 目标>; 阵地?: 阵地; 模式号?: number | number[]; X?: number; 支付源?: number[]; 额外?: { 操作: string; iid?: number }[]; 额外牺牲?: number[] }
  | { 种类: '取消打出'; 待完成打出: number }
  | { 种类: '打出'; card: Obj; 目标: 目标[]; 目标槽?: Record<string, 目标>; 阵地?: 阵地; 模式号?: number | number[]; X?: number; 支付源?: number[]; 额外?: { 操作: string; iid?: number }[]; 额外牺牲?: number[] }
  | { 种类: '发起战斗'; card: Obj; 目标?: 攻击对象;  支付源?: number[] }
    | { 种类: '特殊动作'; card: Obj; 能力索引: number; 支付源?: number[] }
  | { 种类: '启动能力'; card: Obj; 能力索引: number; 费用步进?: { 偏移: number; 步进: number }; 目标?: 目标[]; 支付源?: number[]; 模式号?: number | number[]; 费用弃牌?: number[]; 费用牺牲?: number[]; 费用横置?: number[]; 宣告X?: number }
  | { 种类: '宣告'; 模式?: number | number[]; 目标: { 目标名: string; 类型: '实体' | '玩家'; iid?: number; 玩家?: number }[] }
      | { 种类: '决定'; 接受: boolean; 弃牌?: number[]; 选?: (number | string)[] }
  | { 种类: '让过' };


export type 策略 = (g: GameState, p: number, opts: 时机选项) => Action | null;
export interface 时机选项 { 允许打领土: boolean; 允许通常时机: boolean }

/**

/** 带属性的文本：普通字符串就是没有属性的文本。 */
export interface 文本 {
  文?: string;
  类?: string;
  玩家?: number;
}

export function 牌名(o: Obj | null | undefined): 文本 {
  return { 文: o ? o.def.全名 : '', 类: '牌名' };
}

export function 玩家名(p: number | { index: number; name?: string } | null | undefined): 文本 {
  if (p === null || p === undefined) return { 文: '' };
  return typeof p === 'number' ? { 玩家: p } : { 文: p.name, 玩家: p.index };
}

export function 样式(文: string, 类: string): 文本 {
  return { 文, 类 };
}

export type 日志部分 = string | number | boolean | null | undefined | 文本 | { 标记: { 类型?: string; 玩家?: number } } | { 类型?: string; 玩家?: number };

export function 记录(g: GameState, ...部分: 日志部分[]): void {
  const 段: 日志行['段'] = [{ 文: '[T' + g.turn + '] ' }];
  let 标记: { 类型?: string; 玩家?: number } | null = null;
  for (const x of 部分) {
    if (typeof x === 'string') { if (x) 段.push({ 文: x }); continue; }
    if (typeof x === 'number' || typeof x === 'boolean') { 段.push({ 文: String(x) }); continue; }
    if (x === null || x === undefined) continue;
    if ('标记' in x) { 标记 = x.标记 ?? null; continue; }
    if ('类型' in x) { 标记 = { 类型: x.类型, 玩家: x.玩家 }; continue; }
    if ('类' in x || '文' in x || '玩家' in x) {
      const t = x as 文本;
      const 座 = t.玩家;
      if (typeof 座 === 'number') { 段.push({ 文: t.文 ?? g.players[座]?.name ?? '', 玩家: 座, ...(t.类 ? { 类: t.类 } : {}) }); continue; }
      段.push({ 文: t.文 ?? '', ...(t.类 ? { 类: t.类 } : {}) });
      continue;
    }
  }
  g.log.push({ 段, 标记 });
}

export function 日志文本(行: 日志行): string {
  return 行.段.map((x) => x.文).join('');
}



export function 洗牌<T>(arr: T[], rnd: () => number): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    const t = a[i]!; a[i] = a[j]!; a[j] = t;
  }
  return a;
}


export function 新对局(牌组: CardDef[][], 随机: () => number, 选项?: { 自动开局?: boolean; 起手牌数?: number }): GameState {
  const 起手 = 选项?.起手牌数 ?? 起手牌数_默认;
  const g: GameState = {
    players: [], 战场: [], active: 0, stack: [], pending: [], tempEffects: [], 连续效应: [],
    守望: [],                     turn: 0, log: [], nextUid: 1, nextIid: 1, nextStackId: 1, nextPendingId: 1, nextStamp: 1, 当前步骤: '', 战斗中: false, over: false, winner: null, 事件记录: [],
    放逐区: [], 可见登记: [], 先手玩家: 0, 开局: null, 随机源: 随机,
  };
  牌组.forEach((list, i) => {
    const p: PlayerState = {
      index: i, name: i === 0 ? '甲' : '乙',
      体力: 起始体力, lifeMax: 起始体力,
      library: [], hand: [], graveyard: [],
      阵地: { 左边路: null, 左侧翼: null, 中路: null, 右侧翼: null, 右边路: null },
      landsPlayedThisTurn: 0, drewFromEmptyLibrary: false, 跳过: {}, 标记: {}, 统帅区: [], 限制: [],
    };
    g.players.push(p);
        for (const def of 洗牌(list, 随机)) p.library.push(造对象(g, def, i, '牌库'));
  });
  记录(g, '对局开始：双方体力 ', 起始体力);
    const 人数 = 牌组.length;
  g.开局 = {
    起手牌数: 起手,
    调度张数: Array.from({ length: 人数 }, () => null as number | null),
    已宣告: Array.from({ length: 人数 }, () => false),
    已执行: Array.from({ length: 人数 }, () => false),
  };
  if (选项?.自动开局 !== false) {          决定先手(g, 随机() < 0.5 ? 0 : 1);
    开局直接完成(g);
  }
  return g;
}

const 起手牌数_默认 = 7;



export function 决定先手(g: GameState, 先手玩家: number): void {
  const o = g.开局;
  if (!o) return;
  g.先手玩家 = 先手玩家;
  g.active = 先手玩家;
  记录(g, '103.1：', 玩家名(g.players[先手玩家]), ' 成为先手');
  if (!o.已宣告.some((x) => x) && g.players.every((pl) => pl.hand.length === 0)) {
        for (const pl of g.players) 抓牌(g, pl.index, o.起手牌数, true);
    记录(g, '103.4：双方各抓 ', o.起手牌数, ' 张起手牌');
  }
}


export function 宣告调度(g: GameState, p: number, n: number): boolean {
  const o = g.开局;
  if (!o || o.已宣告[p]) return false;
  const pl = g.players[p]!;
  const 下限 = Math.max(0, o.起手牌数 - pl.hand.length);     if (!Number.isInteger(n) || n < 下限 || n > pl.hand.length) return false;
  o.调度张数[p] = n;
  o.已宣告[p] = true;
  记录(g, 玩家名(pl), ' 宣告调度 ', n, ' 张');
  return true;
}


export function 执行调度(g: GameState, p: number, uids: number[]): boolean {
  const o = g.开局;
  if (!o || o.已执行[p]) return false;
  const pl = g.players[p]!;
  const n = o.调度张数[p] ?? 0;
  if (n === 0) { o.已执行[p] = true; return true; }            if (uids.length !== n) return false;                         const 暂放: Obj[] = [];
  for (const uid of uids) {
    const c = pl.hand.find((x) => x.iid === uid);
    if (!c) return false;
    暂放.push(c);
  }
      for (const c of 暂放) { 移到区域(g, c, '放逐区'); 暗置(g, c, p); }
  抓牌(g, p, o.起手牌数 - pl.hand.length, true);
    for (const c of 暂放) { 明置(g, c, p); 移到区域(g, c, '牌库'); }
  pl.library = 洗牌(pl.library, g.随机源);                      记录(g, 玩家名(pl), ' 调度 ', n, ' 张（面朝下放到一边），抓 ', n, ' 张把手牌补回 ', o.起手牌数, '，再把那 ', n, ' 张洗回牌库');
  o.已执行[p] = true;
  return true;
}


function 检视区域(g: GameState, 看的人: number, 玩家们: number[],
  哪个区域: '手牌' | '牌库顶' | '牌库' | '墓地' | '放逐区' | '战场',
  只看顶几张?: number): { 牌: Obj[]; 谁们的: string[] } {
        清检视(g);     const 牌: Obj[] = [];
  const 谁们的: string[] = [];
  for (const p of 玩家们) {
    const pl = g.players[p]!;
    const 堆 = 哪个区域 === '手牌' ? pl.hand
                  : 哪个区域 === '牌库' ? (只看顶几张 === undefined ? [...pl.library].reverse() : pl.library.slice(-只看顶几张).reverse())
      : 哪个区域 === '牌库顶' ? pl.library.slice(-(只看顶几张 ?? 1)).reverse()
      : 哪个区域 === '墓地' ? pl.graveyard
      : 哪个区域 === '放逐区' ? g.放逐区
      : g.战场;
    for (const c of 堆) 登记检视(g, 看的人, c);
    牌.push(...堆);
    谁们的.push(pl.name + ' 的' + (哪个区域 === '牌库顶' ? '牌库顶' : 哪个区域));
  }
  if (牌.length) 记录(g, 玩家名(g.players[看的人]), ' 检视 ', 谁们的.join('、'));
  return { 牌, 谁们的 };
}

export function 登记检视(g: GameState, 玩家: number, o: Obj): void {
  登记检视表(g, 玩家, o.iid);
}


export function 开局直接完成(g: GameState): void {
  const o = g.开局;
  if (!o) return;
  if (g.players.every((pl) => pl.hand.length === 0)) {
    for (const pl of g.players) 抓牌(g, pl.index, o.起手牌数, true);
  }
  for (const pl of g.players) { o.调度张数[pl.index] = 0; o.已宣告[pl.index] = true; o.已执行[pl.index] = true; }
  g.开局 = null;
}



export function* 抓牌G(g: GameState, p: number, n: number, 起始: boolean = false, 首选序?: string[]) : Generator<请求, void, Action | null> {
  const pl = g.players[p]!;
  let 实抓 = 0;
  let 空库 = false;
  const 抓一张原 = (事件数据?: 触发事件): void => {
    if (pl.library.length === 0) {
            pl.drewFromEmptyLibrary = true;
      空库 = true;
      if (!起始) 记录(g, 玩家名(pl), ' 试图从空牌库抓牌');
      return;
    }
    const card = pl.library[pl.library.length - 1]!;
    移到区域(g, card, '手牌');       实抓++;
        if (!起始) {
      if (事件数据) {
        事件数据.抓牌玩家 = p;
        事件数据.抓牌数量 = 1;
        记事件(g, '抓牌', 事件数据);
        排队事件触发(g, '抓牌', p, undefined, 事件数据);
      } else {
        记事件(g, '抓牌', { 抓牌玩家: p, 抓牌数量: 1 });
        排队事件触发(g, '抓牌', p);
      }
    }
  };
  for (let i = 0; i < n; i++) {
    if (起始) {
      抓一张原();
    } else {
      const 事件数据: 触发事件 = { 事件: '抓牌', 抓牌玩家: p, 抓牌数量: 1 };
      yield* 处理事件替代G(g, '抓牌', 事件数据, p, null, () => 抓一张原(事件数据), undefined, undefined, 首选序);
    }
    if (空库) break;
  }
  if (!起始 && 实抓 > 0) 记录(g, 玩家名(pl), ' 抓 ', 实抓, ' 张牌');
}






export function 有带特征的关键词(g: GameState, o: Obj, 名称: string): boolean {
  return 有效特征(g, o).关键词.some((k) => k.名称 === 名称);
}


export function 抵抗挡得住目标(g: GameState, o: Obj, 来源: Obj | null): boolean {
  if (!有带特征的关键词(g, o, '抵抗')) return false;
  const 特 = 有效特征(g, o).关键词.find((k) => k.名称 === '抵抗')?.特征;
  if (!特) return true;                         if (!来源) return false;
  return 符合筛选(g, 来源, 特, 有效特征(g, 来源));
}

export function 抵抗挡住伤害(g: GameState, o: Obj, 来源: Obj | null): boolean {
  return 抵抗挡得住目标(g, o, 来源);
}



export function 有词(g: GameState, o: Obj, 名称: string): boolean {
          const f = 有效特征(g, o);
  if (f.失去所有能力) return false;
                              return f.关键词.some((k) => k.名称 === 名称);
}



export function 词值(g: GameState, o: Obj, 名称: string): number {
      for (const k of 有效特征(g, o).关键词) {
    if (k.名称 !== 名称) continue;
    return typeof k.数值 === 'number' ? k.数值 : (k.数值 !== undefined ? 取值(g, 有效控制器(g, o), k.数值 as Value, o) : 0);
  }
  return 0;
}


export function 词值合计(g: GameState, o: Obj, 名称: string): number {
  let 和 = 0;
  for (const k of 有效特征(g, o).关键词) if (k.名称 === 名称) 和 += typeof k.数值 === 'number' ? k.数值 : (k.数值 !== undefined ? 取值(g, 有效控制器(g, o), k.数值 as Value, o) : 0);
  return 和;
}

export function 带词(g: GameState, o: Obj, 名称: string): boolean {
  return 词值(g, o, 名称) > 0 || 有词(g, o, 名称);
}




function 取玩家特征(g: GameState, p: number): 玩家特征类型 {
  return 计算玩家特征(g, p, (c, 来源) => 判断(g, p, c as Condition, 来源 ?? undefined));
}


export function 有词玩家(g: GameState, p: number, 名称: string): boolean {
  return 取玩家特征(g, p).关键词.some((k) => 关键词基名(k.名称) === 名称);
}


export function 词值玩家(g: GameState, p: number, 名称: string): number {
  let 和 = 0;
  for (const k of 取玩家特征(g, p).关键词) {
    if (关键词基名(k.名称) !== 名称) continue;
    和 += typeof k.数值 === 'number' ? k.数值 : 0;
  }
  return 和;
}


export function 玩家抵抗挡得住目标(g: GameState, p: number, 来源: Obj | null): boolean {
  const 条 = 取玩家特征(g, p).关键词.filter((k) => 关键词基名(k.名称) === '抵抗');
  if (!条.length) return false;
  for (const k of 条) {
    if (!k.特征) return true;
    if (来源 && 符合筛选(g, 来源, k.特征, 有效特征(g, 来源))) return true;
  }
  return false;
}



function 当前拥有者(g: GameState, o: Obj): number {
  return 取物件属性(g, o, 'owner')!.值 as number;
}

function 当前伤害(g: GameState, o: Obj): number {
  return 取物件属性(g, o, '伤害')!.值 as number;
}

function 当前横置(g: GameState, o: Obj): boolean {
  return 取物件属性(g, o, '已横置')!.值 as boolean;
}

export function 有效特征(g: GameState, o: Obj): 特征类型 {
                  return 计算到层(g, o, 当前上限层(), (c) => 判断(g, 有效控制器(g, o), c as Condition, o));
}

export function 武力(g: GameState, o: Obj): number {
  return 取物件属性(g, o, '武力')!.值 as number;
}

export function 体力上限(g: GameState, o: Obj): number {
  return 取物件属性(g, o, '体力上限')!.值 as number;
}

export function 是类别(g: GameState, o: Obj, 类别: string): boolean {
  return (取物件属性(g, o, '类别')!.值 as string[]).includes(类别);
}

export function 灵值(g: GameState, o: Obj): number {
  return 取物件属性(g, o, '灵值')!.值 as number;
}





export function 自我授予关键词(g: GameState, o: Obj, 名: string): boolean {
  for (const ab of (o.def.能力?.能力 ?? []) as StaticAbility[]) {
    if (ab.种类 !== '静止式') continue;
    for (const e of ab.持续 ?? []) {
      if (e.类别 !== '物件持续') continue;
      const 授予 = (e.层.获得关键词 ?? []).some((k) => k.名称 === 名);
      if (!授予) continue;
      if (!e.条件 || 判断(g, 有效控制器(g, o), e.条件 as Condition, o)) return true;
    }
  }
  return false;
}

export function 有必须发起战斗(g: GameState, o: Obj): boolean {
  return 规则必须动作(g, o, '发起战斗') || 有效特征(g, o).必须发起战斗 === true;
}
export function 有自身限制(g: GameState, o: Obj, 哪种: 自身限制): boolean {
  return 规则自身限制(g, o, 哪种);
}
export function 有限制(g: GameState, p: number, 禁止: 规则动作): boolean {
  return 规则禁止(g, p, 禁止);
}


export function 有规则叙述(g: GameState, o: Obj): boolean {
  if (o.区域 !== '战场') return true;            if (o.面 === '暗置') return false;
  return !有效特征(g, o).失去所有能力;          }


export function 排队面触发(g: GameState, o: Obj, 面: '明置' | '暗置', 施动者: number, 变化前: LKI, 事件数据?: 触发事件): void {
  排队单位事件触发(g, 面, o, { 事件受方: o, 施动者, 变化前 }, undefined, 事件数据);
}

export function 明置(g: GameState, o: Obj, 施动者?: number): boolean {
  if (o.面 === '明置') return false;
  const 变化前 = 拍LKI(g, o);
  const 谁 = 施动者 ?? 有效控制器(g, o);
  写面(g, o, '明置');
  记录(g, 牌名(o), ' 被明置');
  记事件(g, '明置', { 明置角色: 变化前, 明置玩家: 谁 });
  排队面触发(g, o, '明置', 谁, 变化前);
  return true;
}

export function 暗置(g: GameState, o: Obj, 施动者?: number): boolean {
  if (o.面 === '暗置') return false;
  const 变化前 = 拍LKI(g, o);
  const 谁 = 施动者 ?? 有效控制器(g, o);
  写面(g, o, '暗置');
  记录(g, 牌名(o), ' 被暗置');
  记事件(g, '暗置', { 暗置角色: 变化前, 暗置玩家: 谁 });
  排队面触发(g, o, '暗置', 谁, 变化前);
  return true;
}






export function 有效势力支持度(g: GameState, p: number): SupportMap {
  const out: SupportMap = {};
  const 加 = (m: SupportMap | undefined): void => {
    for (const [k, v] of Object.entries(m ?? {})) out[k as Support] = (out[k as Support] ?? 0) + Number(v);
  };
  for (const o of g.战场) {
    if (有效控制器(g, o) !== p || o.面 === '暗置') continue;
    if (o.def.类别.includes('领土')) 加(o.def.势力支持);
    for (const ab of (o.def.能力?.能力 ?? []) as StaticAbility[]) {
      if (ab.种类 !== '静止式') continue;
      if (ab.条件 && !判断(g, p, ab.条件, o)) continue;
      for (const e of ab.持续 ?? []) if (e.类别 === '势力支持') 加(e.值);
    }
  }
  return out;
}

export function 满足势力需求(g: GameState, p: number, req: { 符号: SupportMap; 混色?: { a: Support; b: Support }[] } | undefined): boolean {
  if (!req) return true;
  const sup = 有效势力支持度(g, p);
  const need: SupportMap = {};
  for (const [k, v] of Object.entries(req.符号)) need[k as Support] = v as number;
  const 混色 = req.混色 ?? [];
    const rec = (i: number): boolean => {
    if (i === 混色.length) {
      for (const k of Object.keys(need)) if ((sup[k as Support] ?? 0) < (need[k as Support] ?? 0)) return false;
      return true;
    }
    const h = 混色[i]!;
    for (const k of [h.a, h.b]) {
      need[k] = (need[k] ?? 0) + 1;
      const ok = rec(i + 1);
      need[k] = (need[k] ?? 0) - 1;
      if (ok) return true;
    }
    return false;
  };
  return rec(0);
}


export interface 支付对象 {
  物件: Obj;
  用途: NonNullable<支付筛选['用途']>;
  能力?: ActivatedAbility;
}

interface 费用来源 { obj: Obj; 提供: number; 牺牲: boolean }


function 支付筛选命中(g: GameState, 对象: 支付对象 | undefined, 限制: 支付筛选 | undefined): boolean {
  if (!限制) return true;
  if (!限制.用途 && !限制.物件?.length) return true;
  if (!对象) return false;
  if (限制.用途 && 对象.用途 !== 限制.用途) return false;
  if (限制.物件?.length) {
    if (!符合筛选(g, 对象.物件, 限制.物件, 有效特征(g, 对象.物件))) return false;
  }
  return true;
}


function 收集费用来源(g: GameState, p: number, 对象?: 支付对象, 忽略限制 = false): 费用来源[] {
  const out: 费用来源[] = [];
  for (const o of g.战场) {
    if (有效控制器(g, o) !== p) continue;
    if (o.区域 !== '战场') continue;
            if (是类别(g, o, '领土') && !当前横置(g, o)) {
      out.push({ obj: o, 提供: 1, 牺牲: false });
    }
        for (const ab of (o.def.能力?.能力 ?? []) as ActivatedAbility[]) {
      if (ab.种类 !== '启动式' || !ab.是费用能力) continue;
      const 提 = 取费用步(ab.费用, '提供');
      if (!提 || !取费用步(ab.费用, '横置')) continue;
            if (当前横置(g, o) || (是类别(g, o, '单位') && 受整备(g, o))) continue;
            const 限制 = (提 as { 为?: 支付筛选 }).为;
      if (!忽略限制 && !支付筛选命中(g, 对象, 限制)) continue;
      out.push({ obj: o, 提供: 提.点数, 牺牲: !!取费用步(ab.费用, '牺牲') });
    }
  }
  return out;
}



export function 支付数字费用(g: GameState, p: number, 点数: number, 指定?: number[], 对象?: 支付对象): boolean {
  if (点数 <= 0) return true;
  const 来源 = 收集费用来源(g, p, 对象);
  if (指定) {
                const 挑: 费用来源[] = [];
    const 见过 = new Set<number>();
    for (const uid of 指定) {
      if (见过.has(uid)) continue;                    见过.add(uid);
      const s2 = 来源.find((x) => x.obj.iid === uid);
      if (s2) 挑.push(s2);
    }
    const 够 = 挑.reduce((n, s) => n + s.提供, 0);
    if (够 < 点数) {
      记录(g, '支付失败：挑了 ', 挑.length, ' 个来源，只能提供 ', 够, '，需要 ', 点数, '（118.3 必须全额支付）');
      return false;
    }
        const 用: 费用来源[] = []; let acc = 0;
    for (const s of 挑) { if (acc >= 点数) break; 用.push(s); acc += s.提供; }
    for (const s of 用) { 写横置(g, s.obj, true); if (s.牺牲) 牺牲(g, s.obj); }
    return true;
  }
      记录(g, '支付失败：这张牌要付 ', 点数, ' 点数字费用，请先挑要启动的领土（304.8）');
  return false;
}



export function 可支付来源(g: GameState, p: number, 对象?: 支付对象, 忽略限制 = false): { iid: number; 名称: string; 提供: number; 牺牲: boolean }[] {
  return 收集费用来源(g, p, 对象, 忽略限制).map((s) => ({ iid: s.obj.iid, 名称: s.obj.def.全名, 提供: s.提供, 牺牲: s.牺牲 }));
}


export function 可支付上限(g: GameState, p: number, 对象?: 支付对象): number {
  let n = 0;
  while (n < 40 && 可支付数字费用(g, p, n + 1, 对象)) n++;
  return n;
}



export function 可支付数字费用(g: GameState, p: number, 点数: number, 对象?: 支付对象): boolean {
  if (点数 <= 0) return true;
  const 来源 = 收集费用来源(g, p, 对象);
  let acc = 0;
  for (const s of 来源) if (!s.牺牲) acc += s.提供;
  if (acc >= 点数) return true;
  for (const s of 来源) if (s.牺牲) acc += s.提供;
  return acc >= 点数;
}



export function* 牺牲G(g: GameState, o: Obj): Generator<请求, void, Action | null> {
  yield* 置入墓地G(g, o);
  记录(g, 牺牲名(o), ' 被牺牲');
}

export function 牺牲(g: GameState, o: Obj): void {
  return 同步驱动(牺牲G(g, o));
}

function 牺牲名(o: Obj): string { return o.def.全名; }


export function 处于通常时机(g: GameState, p: number): boolean {
  return p === g.active
    && g.当前步骤 === '行动阶段'
    && !g.战斗中                                       && g.stack.length === 0;
}


export function 授予动作(g: GameState, o: Obj, 动作: string) {
  return 有效特征(g, o).授予动作.find((x) => x.动作 === 动作);
}


export function 阵地候选(g: GameState, o: Obj, 条件?: 筛选, 锚?: Obj | null): 阵地[] {
  if (o.区域 !== '战场' || !o.阵地) return [];
  const 主 = 有效控制器(g, o);
  const 空 = 阵地顺序.filter((s) => !g.players[主]!.阵地[s]);
  if (!条件 || !条件.length) return 空;
  const ctx = { g, 控制器: 主, 锚: 锚 ?? o, 半场: 主 };
  return 空.filter((s) => 符合域(ctx, s, '阵地', 条件));
}


export function 物件候选(g: GameState, ctx: { 控制器: number; 锚?: Obj | null; 触发受方?: Obj | number; 记忆源?: Obj; item?: unknown; 锚阵地?: 阵地 | null; 锚操控者?: number }, 条件?: 筛选, 区域?: Zone[]): Obj[] {
  const 区 = new Set<Zone>(区域 ?? ['战场', '手牌', '墓地', '牌库', '放逐区']);
  const 池: Obj[] = [];
  if (区.has('战场')) 池.push(...g.战场);
  for (const pl of g.players) {
    if (区.has('手牌')) 池.push(...pl.hand);
    if (区.has('墓地')) 池.push(...pl.graveyard);
    if (区.has('牌库')) 池.push(...pl.library);
  }
  if (区.has('放逐区')) 池.push(...g.放逐区);
  const 项 = ctx.item as StackItem | undefined;
  const 下 = { g, 控制器: ctx.控制器, 锚: ctx.锚 ?? null, 触发受方: ctx.触发受方, 记忆源: ctx.记忆源, 锚阵地: ctx.锚阵地, 锚操控者: ctx.锚操控者,
    解析值: 项 ? (v: unknown): Obj | number | null => {
      const r = 条件操作数(g, ctx.控制器, v as 条件值, (ctx.锚 ?? undefined) as Obj | undefined, 项);
      if (!r) return null;
      return r.类型 === '物件' ? (r.值 as Obj) : r.类型 === '玩家' ? (r.值 as number) : null;
    } : undefined };
  return 池.filter((o) => 符合域(下, o, '物件', 条件));
}


export function 玩家候选(g: GameState, 控制器: number, 条件?: 筛选): number[] {
  const 全部 = g.players.map((_, i) => i);
  if (!条件 || !条件.length) return 全部;
  const ctx = { g, 控制器 };
  return 全部.filter((p) => 符合域(ctx, p, '玩家', 条件));
}


export function 转移关键词目标(g: GameState, o: Obj): 阵地[] {
  if (o.区域 !== '战场' || !o.阵地) return [];
  return 阵地候选(g, o, [{ 属性: '关系', 值: '相邻' }]);
}

export function 许可目标(g: GameState, o: Obj): 阵地[] {
  const 授 = 授予动作(g, o, '移动');
    return 阵地候选(g, o, (授?.参数 as { 目的地?: string } | undefined)?.目的地 === '相邻空阵地'
    ? [{ 属性: '关系', 值: '相邻' }]
    : undefined);
}

export function 转移目标(g: GameState, o: Obj): 阵地[] {
  return [...new Set([
    ...(有词(g, o, '转移') ? 转移关键词目标(g, o) : []),
    ...(授予动作(g, o, '移动') ? 许可目标(g, o) : []),
  ])];
}


function 本回合用过的能力(o: Obj, 回合: number): number[] {
  const m = o.记忆['本回合已用能力'] as { 回合: number; 索引: number[] } | undefined;
  return m && m.回合 === 回合 ? m.索引 : [];
}


function 本回合触发过的能力(o: Obj, 回合: number): number[] {
  const m = o.记忆['本回合已触发能力'] as { 回合: number; 索引: number[] } | undefined;
  return m && m.回合 === 回合 ? m.索引 : [];
}
function 记一次触发(g: GameState, o: Obj, 索引: number): void {
  const 已 = 本回合触发过的能力(o, g.turn);
  写记忆(g, o, '本回合已触发能力', { 回合: g.turn, 索引: [...已, 索引] });
}



export function 受整备(g: GameState, o: Obj): boolean {
  return !!o.sick && !有词(g, o, '神速');
}

export function 能转移(g: GameState, p: number, o: Obj): boolean {
  if (p !== g.active) return false;                              if (有效控制器(g, o) !== p) return false;
  if (!有词(g, o, '转移')) return false;
  if (受整备(g, o)) return false;                                    if (o.记忆['本回合已转移'] === g.turn) return false;          if (!处于通常时机(g, p)) return false;                        return 转移关键词目标(g, o).length > 0;
}


export function 能移动许可(g: GameState, p: number, o: Obj): boolean {
  if (p !== g.active) return false;
  if (有效控制器(g, o) !== p) return false;
  if (!授予动作(g, o, '移动')) return false;
        if (o.记忆['本回合已移动许可'] === g.turn) return false;
  if (!处于通常时机(g, p)) return false;
  return 许可目标(g, o).length > 0;
}


export function 能移动(g: GameState, p: number, o: Obj): boolean {
  return 能转移(g, p, o) || 能移动许可(g, p, o);
}



export function 转移(g: GameState, p: number, o: Obj, 到: 阵地, 路径: '转移' | '许可' = '转移'): void {
    const 可以 = 路径 === '许可' ? 能移动许可(g, p, o) : 能转移(g, p, o);
  const 目标表 = 路径 === '许可' ? 许可目标(g, o) : 转移关键词目标(g, o);
  if (!可以) { 记录(g, '移动：现在不能', (路径 === '许可' ? '用这条许可' : '转移')); return; }
  if (!目标表.includes(到)) { 记录(g, '移动：', 到, ' 不是这条能力能去的空阵地'); return; }
  const pl = g.players[有效控制器(g, o)]!;     pl.阵地[o.阵地!] = null;
  写阵地(g, o, 到);
  pl.阵地[到] = o;
    写记忆(g, o, 路径 === '许可' ? '本回合已移动许可' : '本回合已转移', g.turn);
  记录(g, 牌名(o), (路径 === '许可' ? ' 移动：' : ' 转移：'), 到);
    派发移动(g, o);
  迎击检查(g, o, 到, 有效控制器(g, o));
}


export function 能打出领土(g: GameState, p: number, o: Obj, 面: '明置' | '暗置' = '明置'): boolean {
  const pl = g.players[p]!;
  if (p !== g.active) return false;                   if (o.区域 !== '手牌') return false;
  if (pl.landsPlayedThisTurn >= 1) return false;      if (!处于通常时机(g, p)) return false;                 if (面 === '明置' && 有限制(g, p, '打出明置领土')) return false;
  if (面 === '明置') return o.def.类别.includes('领土');
  return true;                                      }



export function 能打出(g: GameState, p: number, o: Obj): { ok: boolean; reason?: string } {
  const 通常时机 = 处于通常时机(g, p);
    if (o.区域 === '放逐区') {
    const 可 = (g.本回合可打出 ?? []).some((x) => x.iid === o.iid && x.回合 === g.turn);
    if (!可) return { ok: false, reason: '不在手牌' };
  } else if (o.区域 !== '手牌') return { ok: false, reason: '不在手牌' };
    if (玩家被禁(g, p, '打出牌', o)) return { ok: false, reason: '本回合不能打出这张牌（613.10）' };
  if (规则禁止(g, p, '打出令符', o)) return { ok: false, reason: '规则禁止打出令符' };
  if (o.def.类别.includes('领土')) return { ok: false, reason: '领土走特殊动作' };
  const 有许可 = (视同: '伏击'): boolean => 规则许可(g, p, o, 视同, '打出');
  const 瞬发 = ((o.def.类别 ?? []).includes('锦囊') && (o.def.超类别 ?? []).includes('瞬发'))
    || 有词(g, o, '伏击') || 自我授予关键词(g, o, '伏击') || 有许可('伏击');
  if (!瞬发 && !通常时机) return { ok: false, reason: '需要通常时机' };
  if (!满足势力需求(g, p, o.def.势力需求)) return { ok: false, reason: '势力需求不足' };
  return { ok: true };
}

export function 打出领土(g: GameState, p: number, o: Obj, 面: '明置' | '暗置'): void {
  const pl = g.players[p]!;
      if (!pl.hand.includes(o)) { 记录(g, '⚠ 打出领土：这张牌不在 ', 玩家名(pl), ' 的手牌里，忽略'); return; }
  pl.landsPlayedThisTurn++;
                          const 进场: 进场替代 = { 面 };
    if (是类别(g, o, '单位')) {
    const 空 = 阵地顺序.filter((s2) => !g.players[p]!.阵地[s2]);
    if (空.length) { 记录(g, '301.11：', 牌名(o), ' 需要选择阵地（此处由调用方保证已选）'); }
    进战场(g, o, p, 空[0] ?? null, 进场);
  } else 进战场(g, o, p, null, 进场);
  记录(g, 玩家名(pl), (面 === '暗置' ? ' 打出暗置领土' : ' 打出领土 '), 面 === '暗置' ? '' : 牌名(o));
}



function* 打出内G(g: GameState, p: number, o: Obj, 目标: 目标[], 阵地?: 阵地, 模式号?: number | number[], X?: number, 支付源?: number[],
  
  额外?: { 操作: string; iid?: number }[],
  
  额外牺牲?: number[], 已给目标槽?: Record<string, 目标>, 预置?: StackItem) : Generator<请求, void, Action | null> {
  const pl = g.players[p]!;
    const 宣告X = 牌面费用值(o.def.打出费用) === 'X' ? Math.max(0, Math.floor(X ?? 0)) : 0;
  const 模式ms = o.def.能力?.模式;
  let 模式们 = 模式数组(模式号);
  let 规格表: TargetSpec[] = 目标槽们(o.def.能力);
  let 步骤: ResolveStep[] = 锦囊能力步骤(o);
  let 步骤模式: number[] | undefined;
  if (模式ms) {
    if (!模式们) {
      模式们 = [];
      const 最少 = 模式数量范围(模式ms).最小;
      for (let i = 0; i < 模式ms.选项.length && 模式们.length < 最少; i++) 模式们.push(i);
    }
    模式们 = [...模式们].sort((a, b) => a - b);
    const 范围 = 模式数量范围(模式ms);
    if (模式们.length < 范围.最小 || 模式们.length > 范围.最大) { 记录(g, 牌名(o), '：模式数量不合法，打出失败'); return; }
    if (!模式ms.可重复 && new Set(模式们).size !== 模式们.length) { 记录(g, 牌名(o), '：同一模式不能重复选，打出失败'); return; }
    规格表 = [];
    步骤 = [];
    步骤模式 = [];
    模式们.forEach((m, 实例) => {
      const 项 = 模式ms.选项[m];
      if (!项) return;
      const specs = [...目标槽们(项), ...条件组目标们(g, o, 项.效应)];
      规格表.push(...加模式前缀(specs, 实例));
      for (const st2 of 项.效应) { 步骤.push(st2); 步骤模式!.push(实例); }
    });
    for (const st2 of 锦囊能力步骤(o)) { 步骤.push(st2); 步骤模式.push(-1); }
  }
  const 目标槽: Record<string, 目标[]> = {};
  const 选中目标: 目标[] = [];
  if (规格表.length === 1) {
        const spec = 规格表[0]!;
    const 给 = 目标.length ? 目标 : (已给目标槽?.[spec.目标名] !== undefined ? [已给目标槽[spec.目标名]] : []);
    for (const t of 给) { if (t === undefined) continue; 选中目标.push(t); (目标槽[spec.目标名] ??= []).push(t); }
    if (选中目标.length < spec.数量.最小) { 记录(g, 牌名(o), '：目标「', spec.目标名, '」缺失，打出失败'); return; }
  } else {
    for (let i = 0; i < 规格表.length; i++) {
      const spec = 规格表[i]!;
      const t = 已给目标槽?.[spec.目标名] ?? 目标[i];
      if (t === undefined) {
        if (spec.数量.最小 > 0) { 记录(g, 牌名(o), '：目标「', spec.目标名, '」缺失，打出失败'); return; }
        continue;
      }
      (目标槽[spec.目标名] ??= []).push(t);
      选中目标.push(t);
    }
  }
    let 总费用 = 牌面费用值(o.def.打出费用) === 'X' ? 宣告X : 实际打出费用(g, p, o);
      const 额外费们 = (o.def.额外费用 ?? []) as 费用步[];
  for (const f2 of 额外费们) if (f2.操作 === '支付') 总费用 += 费用点数值(f2.点数, 宣告X);
    const 额外选 = [...(额外 ?? []), ...((额外牺牲 ?? []).map((iid) => ({ 操作: '牺牲', iid })))];
  const 取选 = (操作: string) => 额外选.filter((x) => x.操作 === 操作).map((x) => x.iid)
    .filter((u): u is number => typeof u === 'number');
  const 额外计划: { f2: 费用步; 选: Obj[]; 自身?: boolean }[] = [];
  for (const f2 of 额外费们) {
    switch (f2.操作) {
      case '支付':
        break;
      case '放逐': {
        const 池 = f2.从 === '手牌' ? pl.hand : pl.graveyard;
        const 选 = 取选('放逐').map((u) => 池.find((c) => c.iid === u && c !== o))
          .filter((c): c is Obj => !!c && (!f2.筛选 || 符合筛选(g, c, f2.筛选)));
        if (选.length < (f2.数量?.最小 ?? 0)) { 记录(g, 牌名(o), '：额外费用（放逐 ', (f2.数量?.最小 ?? 0), ' 张）付不出，打出失败'); return; }
        额外计划.push({ f2, 选: 选.slice(0, f2.数量?.最小 ?? 0) });
        break;
      }
      case '弃牌': {
        const 手 = pl.hand;
        const 牌 = 取选('弃牌').map((u) => 手.find((c) => c.iid === u && c !== o))
          .filter((c): c is Obj => !!c && (!f2.筛选 || 符合筛选(g, c, f2.筛选)));
        if (牌.length < (f2.数量?.最小 ?? 0)) { 记录(g, 牌名(o), '：额外费用（弃牌 ', (f2.数量?.最小 ?? 0), ' 张）付不出，打出失败'); return; }
        额外计划.push({ f2, 选: 牌.slice(0, f2.数量?.最小 ?? 0) });
        break;
      }
      case '牺牲': {
        const 选 = 取选('牺牲').map((u) => g.战场.find((x) => x.iid === u))
          .filter((x): x is Obj => !!x && 有效控制器(g, x) === p && (!f2.筛选 || 符合筛选(g, x, f2.筛选)));
        if (选.length < (f2.数量?.最小 ?? 0)) { 记录(g, 牌名(o), '：额外费用（牺牲）付不出，打出失败'); return; }
        额外计划.push({ f2, 选: 选.slice(0, f2.数量?.最小 ?? 0) });
        break;
      }
      case '横置': {
        if (typeof f2.目标 === 'object' && '堆叠项' in f2.目标 && f2.目标.堆叠项 === '来源') { 额外计划.push({ f2, 选: [], 自身: true }); break; }
        const 筛 = (f2 as { 筛选?: 筛选 }).筛选;
        const 量 = (f2 as { 数量?: { 最小: number; 最大: number } }).数量?.最小 ?? 0;
        const 选 = 取选('横置').map((u) => g.战场.find((x) => x.iid === u))
          .filter((x): x is Obj => !!x && x !== o && 有效控制器(g, x) === p && !当前横置(g, x)
            && (!筛 || 符合筛选(g, x, 筛)));
        if (选.length < 量) { 记录(g, 牌名(o), '：额外费用（横置 ', 量, ' 个）付不出，打出失败'); return; }
        额外计划.push({ f2, 选: 选.slice(0, 量) });
        break;
      }
      default:
        记录(g, 牌名(o), '：额外费用包含不支持的「', String(f2.操作), '」，打出失败');
        return;
    }
  }
  if (!支付数字费用(g, p, 总费用, 支付源, { 物件: o, 用途: '打出' })) { 记录(g, '支付失败：', 牌名(o)); return; }
    {
    const i = (g.临时费用修正 ?? []).findIndex((r) => r.玩家 === p
      && (!r.筛选 || 符合筛选(g, o, r.筛选)));
    if (i >= 0) { 记录(g, '减费生效：', 牌名(o), ' 少付 ', g.临时费用修正![i]!.减, ' 点（034）'); g.临时费用修正!.splice(i, 1); }
  }
    let 牺牲的: Obj | undefined;
  let 放逐的: Obj | undefined;
  for (const 计 of 额外计划) {
    const f2 = 计.f2;
    if (f2.操作 === '放逐') {
      放逐的 = 计.选[0];
      if (放逐的) { yield* 移到区域G(g, 放逐的, '放逐区'); 记录(g, 玩家名(pl), ' 为 ', 牌名(o), ' 额外放逐了 ', 放逐的.def.全名, '（打出费用，601.2f）'); }
    } else if (f2.操作 === '弃牌') {
      if (计.选.length) { yield* 走弃牌操作G(g, p, 计.选, '（打出费用，601.2f）'); }
    } else if (f2.操作 === '牺牲') {
      牺牲的 = 计.选[0];
      if (牺牲的) { yield* 牺牲G(g, 牺牲的); 记录(g, 玩家名(pl), ' 为 ', 牌名(o), ' 额外牺牲了 ', 牺牲的.def.全名, '（打出费用，601.2f）'); }
    } else if (f2.操作 === '横置') {
      if (计.自身) 写横置(g, o, true);
      else for (const x of 计.选) { 写横置(g, x, true); 记录(g, 玩家名(pl), ' 为 ', 牌名(o), ' 额外横置了 ', 牌名(x), '（打出费用，601.2f）'); }
    }
  }
  const item: StackItem = 预置 ?? {
    id: g.nextStackId++, 种类: '令符', 标签: o.def.全名, 操控者: p,
    来源: null, card: o, 目标: [], 目标槽: {}, steps: [],
  };
  item.标签 = o.def.全名; item.操控者 = p; item.card = o;
  item.目标 = 选中目标; item.目标槽 = 目标槽 as never; item.chosenSlot = 阵地; item.chosenModes = 模式们;
  item.目标规格 = 规格表;
  item.宣告X = 宣告X;
  item.额外牺牲 = 牺牲的;
  item.额外放逐 = 放逐的;
  item.steps = 步骤;
  if (步骤模式) item.步骤模式 = 步骤模式; else delete item.步骤模式;
  if (!预置) {
    堆叠加(g, item);
    if (o.区域 !== '堆叠') { yield* 从当前区域摘除G(g, o, '堆叠'); 写区域(g, o, '堆叠'); }
  }
  item.待完成 = false;
      记事件(g, '打出牌', { 打出的牌: 拍LKI(g, o), 打出玩家: p });
    目标落定(g, item);
    排队事件触发(g, '打出牌', p, o);
  记录(g, 玩家名(pl), ' 打出 ', 牌名(o), (目标.length ? '，目标：' + 目标.map((t) => 目标名(g, t)).join('、') : ''), (阵地 ? '，阵地：' + 阵地 : ''));
}


export function 开始打出(g: GameState, p: number, o: Obj): StackItem | null {
  const 检查 = 能打出(g, p, o);
  if (!检查.ok) { 记录(g, '不能打出：', (检查.reason ?? 牌名(o))); return null; }
  const item: StackItem = {
    id: g.nextStackId++, 种类: '令符', 标签: o.def.全名, 操控者: p,
    来源: null, card: o, 目标: [], 目标槽: {}, steps: [],
    待完成: true, 待完成原区域: o.区域,
  };
  堆叠加(g, item);
  if (o.区域 !== '堆叠') { 从当前区域摘除(g, o, '堆叠'); 写区域(g, o, '堆叠'); }
  return item;
}


export function 取消打出(g: GameState, item: StackItem): void {
  const i = g.stack.indexOf(item);
  if (i >= 0) 堆叠取第(g, i);
  const o = item.card;
  if (o && o.区域 === '堆叠') 移到区域(g, o, item.待完成原区域 ?? '手牌');
  item.待完成 = false;
}


export function* 完成打出G(g: GameState, p: number, item: StackItem,
  目标: 目标[], 阵地?: 阵地, 模式号?: number | number[], X?: number, 支付源?: number[],
  额外?: { 操作: string; iid?: number }[], 额外牺牲?: number[], 已给目标槽?: Record<string, 目标>): Generator<请求, boolean, Action | null> {
  if (!item.待完成 || !item.card) return false;
  const 事件数 = g.事件记录.length;
  const 待触发数 = g.pending.length;
  const 临时费用 = [...(g.临时费用修正 ?? [])];
  yield* 打出内G(g, p, item.card, 目标, 阵地, 模式号, X, 支付源, 额外, 额外牺牲, 已给目标槽, item);
  if (item.待完成) {
    if (g.事件记录.length > 事件数) 写事件记录(g, g.事件记录.slice(0, 事件数));
    g.pending.length = 待触发数;
    g.临时费用修正 = 临时费用;
    取消打出(g, item);
    return false;
  }
  return true;
}


function 目标名(g: GameState, t: 目标): string {
  if (typeof t === 'number') return g.players[t]!.name;
  if ('堆叠项' in t) { const it = g.stack.find((x) => x.id === t.堆叠项); return it ? it.标签 : '（已不在堆叠的能力）'; }
  return t.def.全名;
}

function 目标对象(t: 目标): Obj | null { return 取实体(t); }




export function 候选键(x: 候选): string {
  return x.obj ? 'o' + x.obj.iid : x.堆叠项 !== undefined ? 's' + x.堆叠项 : 'p' + x.玩家;
}


export interface 展开规格 { sp: TargetSpec; 候选: 候选[]; 映射?: Map<string, 目标[]> }

function 候选到目标(x: 候选): 目标 {
  if (x.obj) return x.obj;
  if (x.堆叠项 !== undefined) return { 堆叠项: x.堆叠项 };
  return x.玩家!;
}

function 假项(槽: Record<string, 目标>, 操控者: number): StackItem {
  return { id: 0, 种类: '触发式', 标签: '', 操控者, 来源: null, card: null,
    目标: [], 目标槽: 槽, steps: [] } as unknown as StackItem;
}

function 约束成立(g: GameState, 操控者: number, 约束: Condition, 槽: Record<string, 目标>, 锚?: Obj | null): boolean {
  return 判断(g, 操控者, 约束, 锚 ?? undefined, 假项(槽, 操控者));
}

export function 展开目标规格(g: GameState, 操控者: number, 声明: 目标声明, 锚?: Obj | null): 展开规格[] {
  const 槽们 = 声明.槽;
  const 域 = 槽们.map((sp) => 候选目标(g, 操控者, sp, 锚 ?? null));
  const 各: 展开规格[] = 槽们.map((sp, i) => ({ sp, 候选: 域[i]! }));
  const 约束 = 声明.约束;
  if (!约束) return 各;
  const 参与 = 槽们.map((sp, i) => i).filter((i) => 槽们[i]!.数量.最小 > 0);
  const 合法: 目标[][] = [];
  const 走 = (k: number, 已选: 目标[]): void => {
    if (k >= 参与.length) {
      const 槽表: Record<string, 目标> = {};
      参与.forEach((i, n) => { 槽表[槽们[i]!.目标名] = 已选[n]!; });
      if (约束成立(g, 操控者, 约束, 槽表, 锚)) 合法.push([...已选]);
      return;
    }
    const i = 参与[k]!;
    for (const c of 域[i]!) { 已选.push(候选到目标(c)); 走(k + 1, 已选); 已选.pop(); }
  };
  走(0, []);
  if (!合法.length) { for (const it of 各) it.候选 = []; return 各; }
  const 键 = (t: 目标): string => (typeof t === 'number' ? 'p' + t
    : ('堆叠项' in t ? 's' + t.堆叠项 : 'o' + t.iid));
  for (let k = 0; k < 参与.length; k++) {
    const i = 参与[k]!;
    const 允许 = new Set(合法.map((组) => 键(组[k]!)));
    各[i]!.候选 = 域[i]!.filter((c) => 允许.has(键(候选到目标(c))));
    if (k === 0) continue;
    const 映射 = new Map<string, 目标[]>();
    for (const 组 of 合法) {
      const 前键 = 组.slice(0, k).map(键).join('|');
      const 值 = 组[k]!;
      const 列 = 映射.get(前键) ?? [];
      if (!列.some((x) => 键(x) === 键(值))) 列.push(值);
      映射.set(前键, 列);
    }
    各[i]!.映射 = 映射;
  }
  return 各;
}

export function 锚槽名们(声明: 目标声明): (string[] | undefined)[] {
  const 槽们 = 声明.槽;
  return 槽们.map((_, k) => k === 0 ? undefined : 槽们.slice(0, k).filter((sp) => sp.数量.最小 > 0).map((sp) => sp.目标名));
}

export function 能填满所有槽(g: GameState, 操控者: number, 声明: 目标声明, 锚?: Obj | null): boolean {
  return 展开目标规格(g, 操控者, 声明, 锚).every((it) => it.候选.length >= it.sp.数量.最小);
}

export function 目标组合合法(g: GameState, 操控者: number, 声明: 目标声明, 选: 目标[][], 锚?: Obj | null): boolean {
  const 槽们 = 声明.槽;
  if (选.length !== 槽们.length) return false;
  const 槽表: Record<string, 目标> = {};
  for (let i = 0; i < 槽们.length; i++) {
    const sp = 槽们[i]!;
    const 域 = 候选目标(g, 操控者, sp, 锚 ?? null).map(候选到目标);
    const 键们 = new Set(域.map((t) => (typeof t === 'number' ? 'p' + t : ('堆叠项' in t ? 's' + t.堆叠项 : 'o' + t.iid))));
    const 取 = 选[i]!;
    if (取.length < sp.数量.最小 || 取.length > sp.数量.最大) return false;
    for (const t of 取) {
      const k = typeof t === 'number' ? 'p' + t : ('堆叠项' in t ? 's' + t.堆叠项 : 'o' + t.iid);
      if (!键们.has(k)) return false;
      槽表[sp.目标名] ??= t;
    }
  }
  const 约束 = 声明.约束;
  if (!约束) return true;
  return 约束成立(g, 操控者, 约束, 槽表, 锚);
}

const 候选缓存 = new WeakMap<GameState, { 版本: number; 表: WeakMap<object, Map<string, 候选[]>> }>();
function 候选缓存槽(g: GameState) {
  const 版本 = g.状态版本 ?? 0;
  let c = 候选缓存.get(g);
  if (!c || c.版本 !== 版本) { c = { 版本, 表: new WeakMap() }; 候选缓存.set(g, c); }
  return c;
}
export function 候选目标(g: GameState, 操控者: number, spec: TargetSpec, 锚: Obj | null, 是目标 = true,
  
  触发受方?: Obj | number,
  
  记忆源?: Obj,
  事件?: Record<string, unknown>): 候选[] {
  const 解析值 = (v: unknown): Obj | null => {
    const r = 条件操作数(g, 操控者, v as 条件值, 锚 ?? undefined, undefined, 事件 as 触发事件 | undefined);
    return r && r.类型 === '物件' ? (r.值 as Obj) : null;
  };
            const 键选 = spec.任一 ? undefined : spec.选择;
  if (!键选) return 候选目标内(g, 操控者, spec, 锚, 是目标, 触发受方, 记忆源, 事件);
  const c = 候选缓存槽(g);
  let 按键 = c.表.get(键选);
  if (!按键) { 按键 = new Map(); c.表.set(键选, 按键); }
  const k = 操控者 + '|' + (锚?.iid ?? -1) + '|' + (是目标 ? 1 : 0) + '|'
    + (typeof 触发受方 === 'number' ? 'n' + 触发受方 : 触发受方 ? 'o' + 触发受方.iid : '-')
    + '|' + (记忆源?.iid ?? -1);
  const 有 = 按键.get(k);
  if (有) return 有;
  const 值 = 候选目标内(g, 操控者, spec, 锚, 是目标, 触发受方, 记忆源, 事件);
  按键.set(k, 值);
  return 值;
}

function 取条件(sel: Selector | undefined, 属性: string): string | undefined {
    const c = (sel?.筛选 ?? []).find((x): x is 筛选条件 => '属性' in x && x.属性 === 属性);
  return c?.值 === undefined ? undefined : String(c.值);
}


function 符合堆叠种类(g: GameState, it: StackItem, sel: Selector | undefined): boolean {
  for (const c of (sel?.筛选 ?? [])) {
    if (!('属性' in c) || c.属性 !== '种类') continue;
    const 值们 = Array.isArray(c.值) ? c.值 : [c.值];
    const 命中 = 值们.some((v) => {
      if (typeof v !== 'string') return false;
      return v === '令符' || v === '牌' || (!!it.card && 属于类别(g, it.card, v));
    });
    if ((c.比较 ?? '是') === '不是' ? 命中 : !命中) return false;
  }
  return true;
}


function 符合堆叠目标(g: GameState, it: StackItem, c: 筛选条件, 操控者: number): boolean {
    if (!c.目标) return false;
  const 命中 = it.目标.some((t) => {
    if (typeof t === 'number') {
      return 符合域({ g, 控制器: 操控者, 锚: it.card ?? null }, t, '玩家', [c.目标!]);
    }
    if (!t || typeof t !== 'object' || !('def' in t)) return false;
    return 符合筛选(g, t, [c.目标!], 有效特征(g, t), undefined, undefined, it.card ?? null, 操控者);
  });
  return (c.比较 ?? '是') === '不是' ? !命中 : 命中;
}


function 展开能力触发(abs: TriggeredAbility[]): { ab: TriggeredAbility; i: number }[] {
  void abs;
  return [];
}


export function 匹配触发能力(g: GameState, 事件: 触发事件): { 来源: Obj; 能力: TriggeredAbility; 索引: number }[] {
  const out: { 来源: Obj; 能力: TriggeredAbility; 索引: number }[] = [];
  const 候选 = [...g.战场];
  const 其他区域 = [...g.players.flatMap((p) => p.graveyard), ...g.放逐区].filter((o) => !候选.includes(o));
  const 死者uid = 事件.事件 === '死去' ? 事件.死亡角色?.uid : undefined;
  for (const o of [...候选, ...其他区域]) {
        if (o.区域 === '战场' && 死者uid !== undefined && o.uid === 死者uid) continue;
    if (!有规则叙述(g, o)) continue;
    const abs = 有效能力列表(g, o) as TriggeredAbility[];
    abs.forEach((ab, i) => {
      if (ab.种类 !== '触发式') return;
      const 触发 = ab.触发;
      if (!触发) return;
      const 区域 = ab.生效区域 ?? '战场';
      if (o.区域 !== 区域) return;
      const 控 = 区域 === '战场' ? 有效控制器(g, o) : 当前拥有者(g, o);
      const 条: Trigger[] = '任一' in 触发 && Array.isArray(触发.任一) ? 触发.任一 as Trigger[] : [触发 as Trigger];
      const 命中 = 条.some((t) => 触发匹配(g, t, 事件, o, 控));
      if (!命中) return;
      if (ab.条件 && !判断(g, 控, ab.条件, o, undefined, o, 事件)) return;
      out.push({ 来源: o, 能力: ab, 索引: i });
    });
  }
    if (事件.事件 === '死去' && 事件.死亡角色) {
    const 死 = 事件.死亡角色;
    const abs = ((死.def.能力?.能力 ?? []) as TriggeredAbility[]);
    abs.forEach((ab, i) => {
      if (ab.种类 !== '触发式') return;
      const 区域 = ab.生效区域 ?? '战场';
      if (区域 !== '战场') return;                       const 触发 = ab.触发;
      if (!触发) return;
      const 条: Trigger[] = '任一' in 触发 && Array.isArray(触发.任一) ? 触发.任一 as Trigger[] : [触发 as Trigger];
      const 命中 = 条.some((t) => 触发匹配(g, t, 事件, 死, 死.操控者));
      if (!命中) return;
      if (ab.条件 && !判断(g, 死.操控者, ab.条件, 死 as unknown as Obj, undefined, 死 as unknown as Obj, 事件)) return;
            const 当前 = 按uid找当前物件(g, 死.uid);
      if (!当前) return;
      out.push({ 来源: 当前, 能力: ab, 索引: i });
    });
  }
  return out;
}


export function 入队事件触发(g: GameState, 事件: 触发事件): void {
  扫守望(g, 事件);
  for (const { 来源, 能力, 索引 } of 匹配触发能力(g, 事件)) {
    g.pending.push({
      来源, abilityIndex: 索引, 能力, 标签: 来源.def.全名 + ' 的触发',
      事件, 允许离场: true,
    });
  }
}

function 候选目标内(g: GameState, 操控者: number, spec: TargetSpec, 锚: Obj | null, 是目标 = true,
  触发受方?: Obj | number,
  记忆源?: Obj,
  事件?: Record<string, unknown>): 候选[] {
  const 解析值 = (v: unknown): Obj | null => {
    const r = 条件操作数(g, 操控者, v as 条件值, 锚 ?? undefined, undefined, 事件 as 触发事件 | undefined);
    return r && r.类型 === '物件' ? (r.值 as Obj) : null;
  };
      const out: 候选[] = [];
  const list: Selector[] = spec.任一 ?? (spec.选择 ? [spec.选择] : []);
  for (const sel of list) {
    const 筛们 = sel.筛选 ?? [];
    const 玩家域 = 取条件(sel, '种类') === '玩家' || 取条件(sel, '种类') === '对手'
      || 筛们.some((c) => '属性' in c && String(c.属性) === '玩家');
    if (玩家域) {
      const 对手式 = 取条件(sel, '种类') === '对手';
      const 筛 = 筛们.filter((c): c is 筛选条件 => '属性' in c && c.属性 !== '种类');
      for (const p of 玩家候选(g, 操控者, 筛)) {
        if (对手式 && p === 操控者) continue;
        if (是目标 && 有词玩家(g, p, '洞察') && p !== 操控者) continue;
        if (是目标 && 玩家抵抗挡得住目标(g, p, 锚 ?? null)) continue;
        out.push({ obj: null, 玩家: p });
      }
      continue;
    }
    if (取条件(sel, '区域') === '堆叠') {
      for (const it of g.stack) {
                const 目标条件 = (sel.筛选 ?? []).filter((c): c is 筛选条件 => '属性' in c && c.属性 === '目标');
        if (目标条件.length && !目标条件.every((c) => 符合堆叠目标(g, it, c, 操控者))) continue;
                if (!it.card || it.种类 !== '令符') {
          if (!!取条件(sel, '含堆叠能力') && it.种类 !== '令符') out.push({ obj: null, 玩家: null, 堆叠项: it.id });
          continue;
        }
                if (!符合堆叠种类(g, it, sel)) continue;
                if (是目标 && 锚 === it.card) continue;
        out.push({ obj: it.card, 玩家: null });
      }
      continue;
    }
            if (取条件(sel, '区域') && 取条件(sel, '区域') !== '战场') {
      const 池: Obj[] =
        取条件(sel, '区域') === '墓地' ? g.players.flatMap((pl) => pl.graveyard)
        : 取条件(sel, '区域') === '手牌' ? g.players.flatMap((pl) => pl.hand)
        : 取条件(sel, '区域') === '牌库' ? g.players.flatMap((pl) => pl.library)
        : 取条件(sel, '区域') === '放逐区' ? g.放逐区
        : [];
      for (const o of 池) {
        if (!符合选择器(g, o, sel, 锚 ?? null, 操控者, 有效特征(g, o), 触发受方, 记忆源, 事件, 解析值)) continue;
        out.push({ obj: o, 玩家: null });
      }
      continue;
    }
    for (const o of g.战场) {
                      if (是目标 && 有词(g, o, '洞察') && 有效控制器(g, o) !== 操控者) continue;
            if (是目标 && 抵抗挡得住目标(g, o, 锚 ?? null)) continue;
            {
        const 附 = 锚 ? 有效特征(g, 锚).关键词.find((k) => k.名称 === '附属') : undefined;
        const f = 有效特征(g, o);
        if (附?.特征 && !符合筛选(g, o, 附.特征, f)) continue;
        if (!符合选择器(g, o, sel, 锚 ?? null, 操控者, f, 触发受方, 记忆源, 事件, 解析值)) continue;
      }
                  out.push({ obj: o, 玩家: null });
    }
  }
  return out;
}


function 属于类别(g: GameState, o: Obj, 种类: string): boolean {
  if (种类 === '实体') return true;                         if (种类 === '物件') return true;
  if (种类 === '令符') return false;                        return 是类别(g, o, 种类);                              }



function 记目标实例(item: StackItem, t: 目标): void {
  if (typeof t === 'number' || '堆叠项' in t) return;
  (item.目标实例 ??= new Map()).set(t as Obj, (t as Obj).iid);
}

function 目标派发键(t: 目标): string {
  if (typeof t === 'number') return '玩家' + t;
  if ('堆叠项' in t) return '堆叠' + t.堆叠项;
  return '实体' + (t as Obj).iid;
}


function 目标落定(g: GameState, item: StackItem): void {
  const 已派发 = (item.目标已派发 ??= new Set<string>());
  const 新目标: 目标[] = [];
  const 加 = (t: 目标, 键: string): void => {
    if (已派发.has(键)) return;
    已派发.add(键);
    记目标实例(item, t);
    新目标.push(t);
  };
  const 槽列 = Object.entries(item.目标槽 ?? {}).flatMap(([槽, v]) => (Array.isArray(v) ? v : [v]).map((t) => ({ 槽, t: t as 目标 })));
  const 槽目标 = new Set(槽列.map(({ t }) => 目标派发键(t)));
  for (const { 槽, t } of 槽列) 加(t, '槽:' + 槽 + '|' + 目标派发键(t));
  item.目标.forEach((t, i) => {
    if (槽目标.has(目标派发键(t as 目标))) return;
    加(t as 目标, '列:' + i + '|' + 目标派发键(t as 目标));
  });
  if (!新目标.length) return;
  const 来源 = item.来源 ?? item.card ?? null;
  if (!来源) return;
  for (const t of 新目标) {
    if (typeof t !== 'number' && !('堆叠项' in t)) 记事件(g, '被指定为目标', { 目标: 拍LKI(g, t as Obj), 指定来源: 拍LKI(g, 来源) });
  }
  排队被指定为目标触发(g, 新目标, 来源);
}

function 目标仍合法(g: GameState, item: StackItem): boolean {
  if (item.目标.length === 0) return true;
  for (const t of item.目标) {
    if (typeof t !== 'number' && !('堆叠项' in t)) {
    const 记 = item.目标实例?.get(t as Obj);
    if (记 !== undefined && (t as Obj).iid !== 记) return false;
  }
    if (typeof t === 'number') { if (!g.players[t]) return false; continue; }
        if ('堆叠项' in t) { if (!g.stack.some((x) => x.id === t.堆叠项)) return false; continue; }
            if (t.区域 !== '战场' && t.区域 !== '堆叠') {
      if (t.区域 === '墓地' && !g.players.some((pl) => pl.graveyard.includes(t))) return false;
      if (t.区域 === '手牌' && !g.players.some((pl) => pl.hand.includes(t))) return false;
      if (t.区域 === '牌库' && !g.players.some((pl) => pl.library.includes(t))) return false;
      if (t.区域 === '放逐区' && !g.放逐区.includes(t)) return false;
                  if (t.区域 === '暂存') return false;
    }
  }
  return true;
}


export interface 进场替代 { 横置?: boolean; 面?: '明置' | '暗置'; 附属在?: number }



export function 附属(g: GameState, 数术: Obj, 目标: number): void {
  if (数术.附属在 === 目标) return;                         const 改附 = 数术.区域 === '战场' && 数术.附属在 !== undefined;     写附属在(g, 数术, 目标);
  if (改附) { 盖时间印记(g, 数术); 记录(g, '613.7e：', 数术.def.全名, ' 改附 → 新的时间印记'); }
  const 实体 = 目标 > 1 ? g.战场.find((x) => x.iid === 目标) : undefined;
  记录(g, '306.4b：', 数术.def.全名, ' 附属于 ', (实体 ? 实体.def.全名 : '玩家' + 目标));
}


function 进场本体(g: GameState, o: Obj, 操控者: number, 阵地: 阵地 | null, 替代?: 进场替代): LKI | undefined {
  const pl = g.players[操控者]!;
    const 是单位0 = 替代?.面 === '暗置' ? false : 是类别(g, o, '单位');
      let 被替任: LKI | undefined;
  if (是单位0 && 阵地) {
    const 挡 = pl.阵地[阵地];
    if (挡 && 有词(g, 挡, '坚阵')) {
      记录(g, '702.80g：', 挡.def.全名, ' 具有坚阵，', 牌名(o), ' 不会进入战场');
      if (o.是指示物) 记录(g, '  （指示物：从未被征召）');
      else { 移到区域(g, o, '放逐区'); 记录(g, '  （是牌 → 放逐）'); }
      return undefined;
    }
    const 原 = 挡;
    if (原) {
      被替任 = 拍LKI(g, 原);
      记录(g, '替任（301.9）：', 牌名(o), ' 替任 ', 原.def.全名, '（后者被放逐）');
            放逐(g, 原);
    }
  }
    从当前区域摘除(g, o, '战场');
    if (替代?.面) 写面(g, o, 替代.面);
    if (替代?.附属在 !== undefined) 写附属在(g, o, 替代.附属在);
  写操控者(g, o, 操控者);
  写区域(g, o, '战场');
  盖时间印记(g, o);                      战场加(g, o);
  const 是单位 = 是类别(g, o, '单位');
    写整备(g, o, 是单位);                       if (是单位 && 阵地) {
    清出阵地(g, o);
  写阵地(g, o, 阵地); pl.阵地[阵地] = o;
  } else {
    写阵地(g, o, null);
  }
                        if (是类别(g, o, '化身') && (o.def.灵值 ?? 0) > 0) {
    加标记(g, o, '灵值', o.def.灵值!);
  }
    if (替代?.横置 && o.面 === '明置') {
    写横置(g, o, true);
    排队单位事件触发(g, '成为横置', o);
    记录(g, 牌名(o), ' 横置进场（614）');
  }
  return 被替任;
}



function 排队迎击(g: GameState, 守: Obj, 进入者: Obj): void {
  if (守.区域 !== '战场' || !有规则叙述(g, 守)) return;
  for (const ab of 有效能力列表(g, 守)) {
    const 名 = (ab as { 名称?: string }).名称;
    if (!名 || 关键词基名(名) !== '迎击') continue;
    const 原 = (ab as { 数值?: unknown }).数值;
    const n = typeof 原 === 'number' ? 原 : Number(名.slice(2));
    if (!Number.isFinite(n) || n <= 0) continue;
    g.pending.push({
      来源: 守, abilityIndex: -1, 标签: 触发标签(守, '迎击' + n), 允许离场: true,
      事件: { 事件: '进入相对阵地', 进入角色: 进入者 },
      能力: {
        种类: '触发式', 触发: { 事件: '进入相对阵地' },
        效应: [{ 操作: '伤害', 来源: '自身', 事件: [{ 受方: { 事件: '进入角色' }, 点数: n }] }],
      } as unknown as TriggeredAbility,
    });
  }
}


function 迎击检查(g: GameState, o: Obj, 阵地: 阵地 | null, 半场主: number): void {
  if (!阵地 || !是类别(g, o, '单位')) return;
  const 对面 = 相对阵地(阵地);
  if (对面 === null) return;
  const 守 = g.players[(半场主 + 1) % g.players.length]?.阵地[对面];
  if (守 && 守 !== o) 排队迎击(g, 守, o);
}


function 进战场原(g: GameState, o: Obj, 操控者: number, 阵地: 阵地 | null, 替代?: 进场替代, 事件数据?: 触发事件): void {
  const 被替任 = 进场本体(g, o, 操控者, 阵地, 替代);
  if (事件数据) {
    if (被替任) 事件数据.被替任角色 = 被替任;
    记事件(g, '进战场', 事件数据);
    排队进战场触发(g, o, 事件数据);
  } else {
    const 数据: 触发事件 = {
      事件: '进战场',
      进场角色: 拍LKI(g, o),
      ...(被替任 ? { 被替任角色: 被替任 } : {}),
    };
    记事件(g, '进战场', 数据);
    排队进战场触发(g, o, 数据);
  }
  迎击检查(g, o, 阵地, 操控者);
}


export function* 进战场G(g: GameState, o: Obj, 操控者: number, 阵地: 阵地 | null, 替代?: 进场替代, 询问?: 替代询问) : Generator<请求, void, Action | null> {
  const 事件数据: 触发事件 = { 事件: '进战场', 进场角色: o };
    if (阵地 && 是类别(g, o, '单位')) {
    const 原 = g.players[操控者]!.阵地[阵地];
    if (原) 事件数据.被替任角色 = 拍LKI(g, 原);
  }
  yield* 处理事件替代G(
    g,
    '进战场',
    事件数据,
    o,
    o,
    () => 进战场原(g, o, 操控者, 事件数据.进场位置 === '阵地外' ? null : 阵地, 替代, 事件数据),
    o,
    o,
    undefined,
    询问,
  );
}


export function* 批量进战场G(g: GameState, 项: { 对象: Obj; 操控者: number; 阵地: 阵地 | null; 替代?: 进场替代 }[], 询问?: 替代询问) : Generator<请求, Obj[], Action | null> {
    const 进了 = new Map<Obj, 触发事件>();
  for (const x of 项) {
    const 事件数据: 触发事件 = { 事件: '进战场', 进场角色: x.对象 };
    if (x.阵地 && 是类别(g, x.对象, '单位')) {
      const 原 = g.players[x.操控者]!.阵地[x.阵地];
      if (原) 事件数据.被替任角色 = 拍LKI(g, 原);
    }
    yield* 处理事件替代G(
      g,
      '进战场',
      事件数据,
      x.对象,
      x.对象,
      () => {
        const 被替任 = 进场本体(g, x.对象, x.操控者, 事件数据.进场位置 === '阵地外' ? null : x.阵地, x.替代);
        if (被替任) 事件数据.被替任角色 = 被替任;
        进了.set(x.对象, 事件数据);
      },
      x.对象,
      x.对象,
      undefined,
      询问,
    );
  }
  for (const x of 项) {
    const 事件数据 = 进了.get(x.对象);
    if (!事件数据) continue;
    记事件(g, '进战场', 事件数据);
    排队进战场触发(g, x.对象, 事件数据);
  }
  for (const x of 项) if (进了.has(x.对象) && x.对象.区域 === '战场') 迎击检查(g, x.对象, x.阵地, x.操控者);
  return 项.map((x) => x.对象);
}



export function* 放逐G(g: GameState, o: Obj): Generator<请求, void, Action | null> {
  if (o.区域 === '放逐区') return;
  const 名 = 有效特征(g, o).名称;
  const 快照 = 拍LKI(g, o);
  移到区域(g, o, '放逐区');      记事件(g, '放逐', { 放逐角色: 快照 });
  记录(g, 名, ' 被放逐');
}



function 给看<T extends object>(面板: T, 看?: { 键: number | string; 名称: string }[]):
T & { 查看: { 键: number | string; 名称: string }[] } {
  const 列 = 看 ?? ((面板 as { 候选?: { 键: number | string; 名称: string }[] }).候选 ?? []);
  return { ...面板, 查看: 列.map((c) => ({ 键: c.键, 名称: c.名称 })) };
}

export function 征召(g: GameState, p: number, def: CardDef, 数量: number, 阵地?: (阵地 | null)[], 关键词?: string[]): Obj[] {
          const 项: { 对象: Obj; 操控者: number; 阵地: 阵地 | null }[] = [];     const 名 = def.全名;
    const 定义: CardDef = 关键词 && 关键词.length
    ? { ...def, 能力: { ...(def.能力 ?? {}), 能力: [...((def.能力 as { 能力?: unknown[] } | null)?.能力 ?? []), ...关键词.map((名) => ({ 名称: 名 }))] } as never }
    : def;
  for (let i = 0; i < 数量; i++) {
    const t = 造对象(g, 定义, p, '战场');
    t.是指示物 = true;
    let 槽: 阵地 | null = 阵地?.[i] ?? null;
    if (def.类别.includes('单位')) {
      if (!槽 || g.players[p]!.阵地[槽]) {
        槽 = 阵地顺序.find((s2) => !g.players[p]!.阵地[s2]) ?? null;
        if (!槽) { 记录(g, '112.6：没有空阵地，', 名, ' 不能进场'); continue; }
      }
    } else 槽 = null;
    项.push({ 对象: t, 操控者: p, 阵地: 槽 });
  }
      const 出 = 批量进战场(g, 项);
  for (const t of 出) 记录(g, '征召：', 名, '（', (def.武力 ?? 0), '/', (def.体力上限 ?? 0), '）进场（同时 ✓）');
  return 出;
}

function 离场清理(g: GameState, o: Obj): void {
  清标记(g, o);
  写伤害(g, o, 0);
  清记忆(g, o);
  写整备(g, o, false);
          写横置(g, o, false);
      写附属在(g, o, undefined);
  写佩带在(g, o, undefined);
          const 离场挂载 = [...g.战场].filter((x) => x !== o && (x.佩带在 === o.iid || x.附属在 === o.iid));
  if (离场挂载.length) (o as unknown as { 离场挂载?: Obj[] }).离场挂载 = 离场挂载;
  for (const x of [...g.战场]) {
    if (x.佩带在 === o.iid) { 写佩带在(g, x, undefined); 记录(g, 牌名(x), ' 的佩带关系解除'); }
    if (x.附属在 === o.iid) { 写附属在(g, x, undefined); 记录(g, 牌名(x), ' 的附属关系解除（306.4c：宿主离场）'); }
  }
              写面(g, o, '明置');
}


export type Native实现 = (g: GameState, item: StackItem, 步骤: { 操作: '原生'; 模块: string }) => void;
const native模块表 = new Map<string, Native实现>();


export function 注册native(名: string, 实现: Native实现): void { native模块表.set(名, 实现); }



export function 启动费用修正(g: GameState, p: number, o: Obj): number {
  let 总 = 0;
  for (const { 修正: r } of 规则费用修正(g, p)) {
    if (r.启动费用 === undefined) continue;
    if (r.筛选 && !符合筛选(g, o, r.筛选, 有效特征(g, o))) continue;
    if (r.条件 && !判断(g, p, r.条件, o)) continue;
    总 += typeof r.启动费用 === 'number' ? r.启动费用 : 取值(g, p, r.启动费用, o);
  }
  return 总;
}

export function 实际打出费用(g: GameState, p: number, card: CardDef | Obj): number {
  const def = 'def' in card ? card.def : card;
  const 牌面 = 牌面费用值(def.打出费用);     const 基 = 牌面 === 'X' ? 0 : 牌面;
  let 总 = 基;
  {
    
    const 试一条 = (r: 费用修正, 控: number, 已适用 = false): void => {
      const 受 = 已适用 ? p : (r.适用 === '对手' ? (1 - 控) : 控);
      if (受 !== p) return;
            if (r.筛选 && !符合筛选(g, { def } as Obj, r.筛选, 有效特征(g, { def } as Obj))) return;
            if (r.条件 && !判断(g, 受, r.条件, { def } as Obj)) return;
      总 += typeof r.打出费用 === 'number' ? r.打出费用 : 取值(g, 受, r.打出费用 ?? 0, { def } as Obj);
    };
    for (const { 修正: r } of 规则费用修正(g, p)) 试一条(r, p, true);
      for (const r of g.临时费用修正 ?? []) {
    if (r.玩家 !== p) continue;
    if (r.筛选 && !符合筛选(g, { def } as Obj, r.筛选, 有效特征(g, { def } as Obj))) continue;
    总 -= r.减;
  }
      for (const ab of (def.能力?.能力 ?? []) as StaticAbility[]) {
      if (ab.种类 !== '静止式') continue;
      if (ab.条件 && !判断(g, p, ab.条件, { def } as Obj)) continue;
      for (const e of ab.规则 ?? []) if (e.作用点 === '费用' && e.费用类型 === '自身') 试一条(e.修正, p);
    }
  }
  return Math.max(0, 总);
}


export function 阵地所有者(g: GameState, o: Obj): number | null {
  if (!o.阵地) return null;
  for (const pl of g.players) if (pl.阵地[o.阵地] === o) return pl.index;
  return null;
}


function 清出阵地(g: GameState, o: Obj): void {
  if (!o.阵地) return;
  for (const pl of g.players) if (pl.阵地[o.阵地] === o) pl.阵地[o.阵地] = null;
}


export function 获得操控权时移动(g: GameState, o: Obj, 新操控者: number): void {
  if (o.区域 !== '战场' || !是类别(g, o, '单位')) return;        const 旧阵地 = o.阵地;                                         const 空 = 第一个空阵地(g, 新操控者);
    清出阵地(g, o);
  if (空) {
    写阵地(g, o, 空); g.players[新操控者]!.阵地[空] = o;
    迎击检查(g, o, 空, 新操控者);
    if (旧阵地) 派发移动(g, o);       记录(g, '301.8：', 牌名(o), ' 移到 ', 玩家名(g.players[新操控者]), ' 的 ', 空);
  } else {
    写阵地(g, o, null);
    记录(g, '301.8：', 玩家名(g.players[新操控者]), ' 没有空阵地，', 牌名(o), ' 被移出阵地');
  }
}


export function 同步操控权与阵地(g: GameState): void {
  for (const o of g.战场.slice()) {
    if (o.区域 !== '战场' || !是类别(g, o, '单位')) continue;
    if (!o.阵地) continue;                         const 控 = 有效控制器(g, o);
    const 阵主 = 阵地所有者(g, o);
    if (阵主 === 控) continue;                     记录(g, '301.8：', 牌名(o), ' 的操控权与阵地不一致（阵地属于 ', (阵主 === null ? '无人' : 玩家名(g.players[阵主])), '，操控者是 ', 玩家名(g.players[控]), '），按 301.8 搬一次');
    获得操控权时移动(g, o, 控);
  }
}


export function 玩家被禁(g: GameState, p: number, 动作: 玩家动作, 对象?: Obj): boolean {
  return (g.players[p]!.限制 ?? []).some((r) =>
    r.禁止 === 动作 && g.turn <= r.到期
        && (r.筛选 === undefined || (对象 !== undefined && 符合筛选(g, 对象, r.筛选, 有效特征(g, 对象)))));
}


export function 玩家限制清单(g: GameState, p: number): { 禁止: 玩家动作; 筛选?: 筛选; 到期: number }[] {
  return (g.players[p]!.限制 ?? []).filter((r) => g.turn <= r.到期);
}


注册native('再起', (g, item) => {
  const 牌 = item.来源 ?? item.card;
  if (!牌 || 牌.区域 !== '墓地') { 记录(g, '再起：这张牌不在墓地，什么也不发生'); return; }
  const 控 = 有效控制器(g, 牌);
  const 槽 = 阵地顺序.find((s) => !g.players[控]!.阵地[s]) ?? null;
  进战场(g, 牌, 控, 槽);
  写整备(g, 牌, false);                                    写记忆(g, 牌, '结束时放逐', true);                       记录(g, '再起（702.69b）：', 牌.def.全名, ' 从墓地移回战场', (槽 ? '（' + 槽 + '）' : ''), '，获得神速，下个结束步骤开始时放逐');
});


注册native('佩带', (g, item, 步骤) => {
  const 装 = item.来源 ?? item.card;
  const 目标 = 取实体(取目标项(item, 't'));
  if (!装 || !目标) { 记录(g, '佩带：来源或目标不对，什么也不发生'); return; }
  if (!是类别(g, 目标, '单位')) { 记录(g, '佩带：目标不是单位（305.5）'); return; }
  写佩带在(g, 装, 目标.iid);
  记录(g, 装.def.全名, ' 佩带在 ', 目标.def.全名, ' 上（702.7b）');
});



function 拍LKI(g: GameState, o: Obj): import('./state.js').LKI {
  const f = 有效特征(g, o);
  return { iid: o.iid, uid: o.uid, def: o.def, 区域: o.区域, 操控者: 有效控制器(g, o), 拥有者: 当前拥有者(g, o),
    阵地: o.阵地, 名称: f.名称, 类别: f.类别, 副类别: f.副类别, 超类别: f.超类别, 势力: f.势力,
    武力: 是类别(g, o, '单位') ? f.武力 : null, 体力上限: 是类别(g, o, '单位') ? f.体力上限 : null,
    关键词: f.关键词, damage: 当前伤害(g, o), tapped: 当前横置(g, o), 面: o.面, 标记: { ...o.标记 }, 时间印记: o.时间印记 };
}

function 转移堆叠实例效果(g: GameState, 旧iid: number, 新iid: number): void {
  for (const e of g.连续效应 ?? []) {
    if (e.指定 === 旧iid) e.指定 = 新iid;
    if (e.受锁定) e.受锁定 = e.受锁定.map((x) => x === 旧iid ? 新iid : x);
  }
  for (const e of g.tempEffects ?? []) if (e.targetIid === 旧iid) e.targetIid = 新iid;
}


function 返回放逐直到(g: GameState, 来源iid: number): void {
  const 记 = (g.放逐直到 ?? []).filter((x) => x.来源iid === 来源iid);
  if (!记.length) return;
  g.放逐直到 = (g.放逐直到 ?? []).filter((x) => x.来源iid !== 来源iid);
  for (const r of 记) {
    const card = g.放逐区.find((x) => x.iid === r.卡iid);
    if (!card) continue;
    let 槽: 阵地 | null = null;
    if (是类别(g, card, '单位')) {
      槽 = 阵地顺序.find((s) => !g.players[当前拥有者(g, card)]!.阵地[s]) ?? null;
      if (!槽) { 记录(g, '放逐直到：', 牌名(card), ' 没有空阵地，留在放逐区'); continue; }
    }
    进战场(g, card, 当前拥有者(g, card), 槽);
    记录(g, '放逐直到：', 牌名(card), ' 因来源离场返回战场');
  }
}

function* 从当前区域摘除G(g: GameState, o: Obj, 目的地?: Zone) : Generator<请求, void, Action | null> {
  if (o.区域 === '战场' && 目的地 !== undefined && 目的地 !== '战场' && 目的地 !== '放逐区') {
    const 数据: 触发事件 = { 事件: '离开战场', 离场角色: 拍LKI(g, o) };
    yield* 处理事件替代G(g, '离开战场', 数据, o, o, () => 从当前区域摘除原(g, o, 目的地), o);
    return;
  }
  从当前区域摘除原(g, o, 目的地);
}

function 从当前区域摘除原(g: GameState, o: Obj, 目的地?: Zone): void {
    const 旧区 = o.区域;
  const 旧iid = o.iid;
  o.lastKnown = 拍LKI(g, o);
    离场清理(g, o);
  if (旧区 === '战场') 返回放逐直到(g, 旧iid);
      if (旧区 === '战场' && 目的地 !== '战场' && o.复制) 恢复复制(g, o);
  o.iid = g.nextIid++;
    if (旧区 === '堆叠' && 目的地 === '战场') 转移堆叠实例效果(g, 旧iid, o.iid);
  switch (o.区域) {
    case '战场': {
            const b = g.战场.indexOf(o); if (b >= 0) 战场删(g, o);
            if (o.阵地) { g.players[有效控制器(g, o)]!.阵地[o.阵地] = null; 写阵地(g, o, null); }
      break;
    }
    case '手牌': { const i = g.players[当前拥有者(g, o)]!.hand.indexOf(o); if (i >= 0) g.players[当前拥有者(g, o)]!.hand.splice(i, 1); break; }
    case '牌库': { const i = g.players[当前拥有者(g, o)]!.library.indexOf(o); if (i >= 0) g.players[当前拥有者(g, o)]!.library.splice(i, 1); break; }
    case '墓地': { const i = g.players[当前拥有者(g, o)]!.graveyard.indexOf(o); if (i >= 0) g.players[当前拥有者(g, o)]!.graveyard.splice(i, 1); break; }
    case '放逐区': { const i = g.放逐区.indexOf(o); if (i >= 0) g.放逐区.splice(i, 1); break; }
    case '堆叠': break;       case '暂存': break;     }
}


function 放进区域(g: GameState, o: Obj, 区: Zone): void {
  const pl = g.players[当前拥有者(g, o)]!;
  switch (区) {
    case '手牌': pl.hand.push(o); break;
    case '牌库': pl.library.push(o); break;          case '墓地': pl.graveyard.push(o); break;
    case '放逐区': g.放逐区.push(o); break;          case '战场': 战场加(g, o); break;
    case '堆叠': break;
    case '暂存': break;     }
}


export function* 移到区域G(g: GameState, o: Obj, 目的地: Zone): Generator<请求, void, Action | null> {
  if (o.区域 === 目的地) return;
  const 旧区 = o.区域;
  yield* 从当前区域摘除G(g, o, 目的地);
  if (o.区域 !== 旧区) return;
    从当前区域摘除原(g, o, 目的地);
  写时间印记(g, o, g.nextStamp++);        写区域(g, o, 目的地);
  放进区域(g, o, 目的地);
}




function 记死亡(g: GameState, o: Obj, 事件数据?: 触发事件): void {
  const 曾在战场 = o.区域 === '战场';
  const 旧阵地 = o.阵地;          const 死亡快照 = 曾在战场 ? 拍LKI(g, o) : undefined;
    if (曾在战场) {
    o.lastKnown = 死亡快照;
    if (事件数据) {
      事件数据.死亡角色 = 死亡快照!;
      记事件(g, '死去', 事件数据);
      排队死去触发(g, o, 旧阵地, 事件数据);
    } else {
      记事件(g, '死去', { 死亡角色: 死亡快照! });
      排队死去触发(g, o, 旧阵地);
    }
  }
}

export function* 置入墓地G(g: GameState, o: Obj) : Generator<请求, void, Action | null> {
  if (o.区域 !== '战场') {
    yield* 移到区域G(g, o, '墓地');
    return;
  }
  const 事件数据: 触发事件 = { 事件: '死去', 死亡角色: 拍LKI(g, o) };
  yield* 处理事件替代G(
    g,
    '死去',
    事件数据,
    o,
    o,
    () => 记死亡(g, o, 事件数据),
    o,
  );
  yield* 移到区域G(g, o, '墓地');
}


function 触发条件成立(g: GameState, 来源: Obj, ab: TriggeredAbility): boolean {
  return false;
}

export function 排队死去触发(g: GameState, o: Obj, 位置?: 阵地 | null, 事件数据?: 触发事件): void {
  void 位置;
  排队单位事件触发(g, '死去', o, { 事件受方: o }, undefined, 事件数据);
}

export function 排队进战场触发(g: GameState, o: Obj, 事件数据?: 触发事件): void {
  扫守望(g, { 事件: '进战场', 进场角色: o });
  排队单位事件触发(g, '进战场', o, undefined, undefined, 事件数据);
}

export function 排队被指定为目标触发(g: GameState, 受方们: 目标[], 来源obj: Obj | null): void {
  for (const t of 受方们) {
    if (typeof t === 'number' || '堆叠项' in t) continue;
    排队单位事件触发(g, '被指定为目标', t as Obj, { 事件受方: t as Obj }, 来源obj);
  }
}


export function 排队回复体力触发(g: GameState, 受方: number | Obj, 数量 = 0, 事件数据?: 触发事件): void {
  if (typeof 受方 === 'number') 入队事件触发(g, 事件数据 ?? { 事件: '玩家回血', 回复玩家: 受方, 回复数量: 数量 });
  else 排队单位事件触发(g, '单位回血', 受方, { 事件受方: 受方, 数量 }, undefined, 事件数据);
}

export function 排队伤害触发(g: GameState, 源: Obj | null, 受方: number | Obj | undefined, 量: number, 战斗伤害 = false, 事件数据?: 触发事件): void {
  if (事件数据) {
    入队事件触发(g, 事件数据);
  } else if (typeof 受方 === 'number') {
    入队事件触发(g, { 事件: '对玩家造成伤害', 受伤玩家: 受方, 伤害数量: 量,
      ...(源 ? { 伤害来源: 源 } : {}), 战斗伤害 });
  } else if (受方) {
    入队事件触发(g, { 事件: '对单位造成伤害', 受伤单位: 受方, 伤害数量: 量,
      ...(源 ? { 伤害来源: 源 } : {}), 战斗伤害 });
  }
}

export function 排队造成伤害触发(g: GameState, 源: Obj, 受方: number | Obj | undefined, 量: number, 战斗伤害 = false, 事件数据?: 触发事件): void {
  排队伤害触发(g, 源, 受方, 量, 战斗伤害, 事件数据);
}




export function 排队玩家受到伤害触发(g: GameState, 玩家: number, 量: number): void {
  排队伤害触发(g, null, 玩家, 量);
}

export function 排队受到伤害触发(g: GameState, o: Obj, 量: number, 受方?: number | Obj): void {
  void 受方;
  排队伤害触发(g, null, o, 量);
}



export const 事件派发: Record<事件名, { 派发在哪: string; 未实现?: true; 派发?: (g: GameState, 受体: Obj) => void }> = {
  进战场: { 派发在哪: '排队进战场触发 → 排队单位事件触发（通用广播 ✓，扫全场）', 派发: (g, o) => 排队进战场触发(g, o) },
  成为横置: { 派发在哪: '排队单位事件触发（通用广播 ✓）engine.ts:1151', 派发: (g, o) => 排队单位事件触发(g, '成为横置', o) },
  死去: { 派发在哪: '排队死去触发（通用广播 排队单位事件触发 扫全场）', 派发: (g, o) => 排队死去触发(g, o) },
  离开战场: { 派发在哪: '移动流程里 记事件 ／ 排队移动触发 engine.ts:1447' },
  发起战斗: { 派发在哪: '执行战斗流程G 开头 记事件（未接触碰发）' },
  被指定为目标: { 派发在哪: '排队被指定为目标触发 engine.ts:906 / 3947' },
  对单位造成伤害: { 派发在哪: '伤害流程 记事件' },
  对玩家造成伤害: { 派发在哪: '伤害流程 记事件' },
  玩家回血: { 派发在哪: '排队回复体力触发 → 入队事件触发' },
  单位回血: { 派发在哪: '排队回复体力触发 → 排队单位事件触发' },
  移动: { 派发在哪: '排队移动触发 engine.ts:1447 / 3453 / 3492' },
  明置: { 派发在哪: '排队面触发 engine.ts:520' },
  暗置: { 派发在哪: '排队面触发 engine.ts:520' },
  宣告攻击: { 派发在哪: '排队宣告攻击触发 engine.ts:4301' },
  步骤开始: { 派发在哪: '排队步骤触发 engine.ts:4050 / 4056 / 4063 ＋ 扫守望 :1747' },
  阶段开始: { 派发在哪: '（回合流程：目前卡数据没用）' },
  打出牌: { 派发在哪: '排队事件触发 engine.ts:908' },
  抓牌: { 派发在哪: '排队事件触发 engine.ts:298' },
  重置: { 派发在哪: '（卡数据没用）' },
  弃牌: { 派发在哪: '（卡数据没用）' },
  牺牲: { 派发在哪: '（卡数据没用）' },
  放逐: { 派发在哪: '（卡数据没用）' },
  失去体力: { 派发在哪: 'case 失去体力 记事件（100 魔血祭）' },
  观星: { 派发在哪: 'case 观星 完成时 排队事件触发（035）' },
  启动能力: { 派发在哪: '启动能力() 收尾：记事件 + 入队事件触发' },
};


  
function 触发标签(o: Obj, 后缀: string): string {
  return o.def.全名 + (o.阵地 ? '（' + o.阵地 + '）' : '') + ' 的' + 后缀;
}

function 排队单位事件触发(g: GameState, 事件: '成为横置' | '进战场' | '移动' | '宣告攻击' | '单位回血' | '被指定为目标' | '死去' | '明置' | '暗置', 受体: Obj,
  额外?: { 事件受方?: number | Obj; 数量?: number; 允许离场?: boolean; 死者位置?: 阵地 | null;
    
    施动者?: number;
    
    变化前?: LKI;
    
    受方类型?: '玩家' | '实体';
    
    特征覆盖?: unknown },
  
  来源?: Obj | null,
  
  事件数据?: 触发事件): void {
  const 数量 = 额外?.数量 ?? 0;
  let 数据: 触发事件;
  if (事件数据) {
    数据 = 事件数据;
  } else {
    switch (事件) {
      case '明置': 数据 = { 事件, 明置角色: 额外?.变化前 ?? 受体, ...(额外?.施动者 !== undefined ? { 明置玩家: 额外.施动者 } : {}) }; break;
      case '暗置': 数据 = { 事件, 暗置角色: 额外?.变化前 ?? 受体, ...(额外?.施动者 !== undefined ? { 暗置玩家: 额外.施动者 } : {}) }; break;
      case '成为横置': 数据 = { 事件, 横置角色: 受体 }; break;
      case '进战场': 数据 = { 事件, 进场角色: 受体 }; break;
      case '移动': 数据 = { 事件, 移动角色: 受体 }; break;
      case '被指定为目标': 数据 = { 事件, 目标: 受体, 指定来源: 来源 ?? null }; break;
      case '单位回血': 数据 = { 事件, 回复单位: 受体, 回复数量: 数量 }; break;

      case '宣告攻击':
        数据 = {
          事件, 攻击者: 受体,
          ...(typeof 额外?.事件受方 === 'number' ? { 攻击目标玩家: 额外.事件受方 }
            : 额外?.事件受方 ? { 攻击目标单位: 额外.事件受方 } : {}),
        };
        break;
      case '死去':
        数据 = { 事件, 死亡角色: 受体.lastKnown ?? 拍LKI(g, 受体) };
        break;
    }
  }
  入队事件触发(g, 数据);
}


export function 排队事件触发(g: GameState, 事件: '抓牌' | '打出牌' | '观星', 受方: number,
  
  事件牌?: Obj,
  事件数据?: 触发事件): void {
  if (事件数据) {
    入队事件触发(g, 事件数据);
  } else if (事件 === '抓牌') {
    入队事件触发(g, { 事件: '抓牌', 抓牌玩家: 受方, 抓牌数量: 1 });
  } else if (事件 === '打出牌') {
    入队事件触发(g, { 事件: '打出牌', 打出玩家: 受方, ...(事件牌 ? { 打出的牌: 事件牌 } : {}) });
  } else {
    入队事件触发(g, { 事件: '观星', 观星玩家: 受方 });
  }
}


 export function 排队弃牌触发(g: GameState, 弃牌者: number, 牌: Obj, 事件数据?: 触发事件): void {
  入队事件触发(g, 事件数据 ?? { 事件: '弃牌', 弃牌玩家: 弃牌者, 弃掉的牌: 牌 });
}


export function 排队移动触发(g: GameState, 单位: Obj, 事件数据?: 触发事件): void {
  排队单位事件触发(g, '移动', 单位, undefined, undefined, 事件数据);
}


function 派发移动(g: GameState, 单位: Obj, 额外?: { 交换对象?: Obj }): void {
  记事件(g, '移动', {
    事件: '移动',
    移动角色: 拍LKI(g, 单位),
    ...(额外?.交换对象 ? { 交换对象: 拍LKI(g, 额外.交换对象) } : {}),
  });
  排队移动触发(g, 单位, {
    事件: '移动',
    移动角色: 单位,
    ...(额外?.交换对象 ? { 交换对象: 额外.交换对象 } : {}),
  });
}



function 扫守望(g: GameState, 事件数据: 触发事件): void {
  const 受体 = 事件角色(g, 事件数据);
  for (const w of [...g.守望]) {
    if (w.事件 !== 事件数据.事件) continue;
    if (w.步骤 !== undefined && (事件数据 as { 步骤?: string }).步骤 !== w.步骤) continue;
    if (w.操控者 !== undefined) {
      const 控 = typeof 受体 === 'number' ? 受体 : 受体 ? 有效控制器(g, 受体) : undefined;
      if (控 !== w.操控者) continue;
    }
    if (!w.来源) continue;
    if (w.能力.条件 && !判断(g, w.谁的, w.能力.条件, w.来源, undefined, w.来源, 事件数据)) continue;
    g.pending.push({
      来源: w.来源, abilityIndex: -1, 能力: w.能力, 标签: w.标签,
      允许离场: true, 操控者: w.谁的, 事件: 事件数据, ...(w.记忆 ? { 记忆: { ...w.记忆 } } : {}),
    });
    if (w.时长 === '下一次') g.守望 = g.守望.filter((x) => x !== w);
  }
}

export function 排队步骤触发(g: GameState, 步骤: string, 事件数据?: 触发事件): void {
  扫守望(g, 事件数据 ?? { 事件: '步骤开始', 步骤 });
  入队事件触发(g, 事件数据 ?? { 事件: '步骤开始', 步骤 });
}




export function 把待触发放进堆叠_AI替玩家宣告(g: GameState): void {
  const it = 把待触发放进堆叠G(g, { 允许打领土: false, 允许通常时机: false }, '');
  let r = it.next();
  while (!r.done) r = it.next(自动宣告(g, r.value.决定));
}


export function 自动宣告(g: GameState, 决定?: 请求['决定']): Action | null {
    if (决定 && 决定.类型 === '搜寻') {
    return { 种类: '决定', 接受: true, 选: 决定.候选.slice(0, 决定.数量).map((c) => c.iid) };
  }
    if (决定 && 决定.类型 === '弃牌') {
    return { 种类: '决定', 接受: true, 弃牌: g.players[g.active]!.hand.slice(-决定.需弃).map((c) => c.iid) };
  }
        if (决定 && 决定.类型 === '选') {
    const 要 = Math.max(1, 决定.数量?.最小 ?? 1);
    const 键 = (决定.候选 ?? []).slice(0, 要).map((c) => c.键);
    return { 种类: '决定', 接受: true, 选: 键 };
  }
  if (!决定 || 决定.类型 !== '宣告') return null;
  const 挑目标 = (规格: 规格[]) => 规格.flatMap((sp) => {
        const c = sp.候选.find((x) => x.敌) ?? sp.候选[0];
    return c ? [{ 目标名: sp.目标名, 类型: c.类型, uid: c.iid, 玩家: c.玩家 }] : [];
  });
  if (决定.模式候选 && 决定.模式候选.length > 0) {
    const 要 = Math.max(1, 决定.模式数量?.最小 ?? 1);
    const 模式们 = 决定.模式候选.slice(0, 要).map((m) => m.索引);
    return { 种类: '宣告', 模式: 模式们, 目标: [] };
  }
  return { 种类: '宣告', 目标: 挑目标(决定.规格 ?? []) };
}


function 模式数量范围(ms: { 选几项: number | { 最小: number; 最大: number } }): { 最小: number; 最大: number } {
  return typeof ms.选几项 === 'number' ? { 最小: ms.选几项, 最大: ms.选几项 } : ms.选几项;
}


function 加模式前缀(specs: TargetSpec[] | undefined, 实例: number): TargetSpec[] {
  return (specs ?? []).map((sp) => ({
    ...sp,
    目标名: 实例 + ':' + sp.目标名,
  }));
}


function 模式目标规格(g: GameState, src: Obj, ab: TriggeredAbility, 模式们: number[]): TargetSpec[] {
  if (!ab.模式) return [];
  const out: TargetSpec[] = [];
  模式们.forEach((m, 实例) => {
    const 项 = ab.模式!.选项[m];
    if (!项) return;
    const specs = [...目标槽们(项), ...条件组目标们(g, src, 项.效应)];
    out.push(...加模式前缀(specs, 实例));
  });
  return out;
}


function 造触发式堆叠项(
  g: GameState, src: Obj, ab: TriggeredAbility, 标签: string,
  事件?: 触发事件,
  选择?: { 模式?: number | number[]; 目标?: { 目标名: string; 类型: '实体' | '玩家'; iid?: number; 玩家?: number }[];
    步骤目标?: { 目标名: string; 类型: '实体' | '玩家'; iid?: number; 玩家?: number }[] },
  预选?: { 目标: (Obj | number)[]; 目标槽: Record<string, Obj | number> },
  操控者?: number,
): StackItem | null {
  const 目标: 目标[] = [];
  const 目标槽: Record<string, 目标> = {};
  let chosenModes: number[] | undefined;
  let 目标清单: TargetSpec[] = [...目标槽们(ab), ...条件组目标们(g, src, ab.效应 ?? [])];
  let steps: ResolveStep[] = (ab.效应 ?? []) as ResolveStep[];
  let 步骤模式: number[] | undefined;
  const 能力控制 = 操控者 ?? (ab.生效区域 && ab.生效区域 !== '战场' && src.区域 !== '战场' ? 当前拥有者(g, src) : 有效控制器(g, src));

  if (ab.模式) {
    const ms = ab.模式;
    const 已选 = (src.记忆[ms.记忆?.记忆键 ?? ''] as number[] | undefined) ?? [];
    let 模式们 = 模式数组(选择?.模式);
    if (!模式们) {
            模式们 = [];
      const 最少 = 模式数量范围(ms).最小;
      for (let i = 0; i < ms.选项.length && 模式们.length < 最少; i++) {
        if (ms.记忆?.禁止重复 && 已选.includes(i)) continue;
        模式们.push(i);
      }
    }
    模式们 = [...模式们].sort((a, b) => a - b);
    const 范围 = 模式数量范围(ms);
    if (模式们.length < 范围.最小 || 模式们.length > 范围.最大) return null;
    if (!ms.可重复 && new Set(模式们).size !== 模式们.length) return null;
    if (ms.记忆?.禁止重复 && 模式们.some((m) => 已选.includes(m))) return null;
    if (模式们.some((m) => !ms.选项[m])) return null;

    chosenModes = 模式们;
    目标清单 = [...模式目标规格(g, src, ab, 模式们), ...条件组目标们(g, src, ab.效应 ?? [])];
    steps = [];
    步骤模式 = [];
    模式们.forEach((m, 实例) => {
      for (const st of ms.选项[m]!.效应) { steps.push(st); 步骤模式!.push(实例); }
    });
        for (const st of (ab.效应 ?? []) as ResolveStep[]) { steps.push(st); 步骤模式.push(-1); }

        if (!预选) {
      const 控 = 有效控制器(g, src);
      for (const sp of 目标清单) {
        const 候 = 候选目标(g, 控, sp, src, true, 事件角色(g, 事件));
        if (候.length < sp.数量.最小) return null;
      }
    }
    if (ms.记忆?.记忆键) 写记忆(g, src, ms.记忆.记忆键, [...已选, ...模式们]);
  }

    const 步骤目标槽: Record<string, Obj | number> | undefined = (() => {
    const 给 = 选择?.步骤目标;
    if (!给 || !给.length) return undefined;
    const 出: Record<string, Obj | number> = {};
    for (const t of 给) {
      const v = t.类型 === '玩家' ? t.玩家! : 找实体(g, t.iid!);
      if (v === undefined || v === null) continue;
      出[t.目标名] = v as Obj | number;
    }
    return Object.keys(出).length ? 出 : undefined;
  })();

  if (预选) {
    for (const v of 预选.目标) 目标.push(v);
    Object.assign(目标槽, 预选.目标槽);
    return { id: g.nextStackId++, 种类: '触发式', 标签, 操控者: 能力控制,
      来源: src, card: null, 目标, 目标槽, chosenModes, steps, ...(步骤模式 ? { 步骤模式 } : {}),
      事件, 来源快照: src.lastKnown ?? 拍LKI(g, src),
      ...(步骤目标槽 ? { 步骤目标槽 } : {}) };
  }
  return {
    id: g.nextStackId++, 种类: '触发式', 标签, 操控者: 能力控制,
    来源: src, card: null, 目标: [], 目标槽: {}, 目标规格: 目标清单, 待定目标: 目标清单,
    chosenModes, steps, ...(步骤模式 ? { 步骤模式 } : {}),
    事件, 来源快照: src.lastKnown ?? 拍LKI(g, src),
    ...(步骤目标槽 ? { 步骤目标槽 } : {}),
  };
}


function 找实体(g: GameState, iid: number): Obj | null {
  for (const o of g.战场) if (o.iid === iid) return o;
  for (const it of g.stack) if (it.card && it.card.iid === iid) return it.card;
  for (const pl of g.players) {
    const 中 = [...pl.hand, ...pl.graveyard, ...pl.library].find((x) => x.iid === iid);
    if (中) return 中;
  }
  return g.放逐区.find((x) => x.iid === iid) ?? null;
}



function 条件组目标们(g: GameState, src: Obj, 步骤们: ResolveStep[]): TargetSpec[] {
  const 我 = 有效控制器(g, src);
  const 出: TargetSpec[] = [];
  const 收集 = (步骤们: ResolveStep[]): void => {
    for (const st of 步骤们 ?? []) {
      if (!st || typeof st !== 'object') continue;
      if (st.操作 !== '条件执行') continue;
      const 段 = st as { 条件?: Condition; 目标?: { 槽: TargetSpec[] }; 效应: ResolveStep[] };
      if (段.条件 && !判断(g, 我, 段.条件, src)) continue;
      if (段.目标?.槽.length) 出.push(...段.目标.槽);
      收集(段.效应);
    }
  };
  收集(步骤们);
  return 出;
}

function 组装宣告决定(g: GameState, src: Obj, ab: TriggeredAbility, 标签: string, 事件?: 触发事件): 宣告决定 | null {
  
  if (!ab.模式) {
        const 规格s = [...目标槽们(ab), ...条件组目标们(g, src, ab.效应 ?? [])];
        return 规格s.length ? { 类型: '宣告', 标签, 来源iid: src.iid, 规格: 建规格(g, src, 规格s, 事件) } : null;
  }
  const ms = ab.模式;
  const 已选 = (src.记忆[ms.记忆?.记忆键 ?? ''] as number[] | undefined) ?? [];
  const 我 = 有效控制器(g, src);
  const 模式候选: { 索引: number; 标签: string; 规格: 规格[] }[] = [];
  ms.选项.forEach((o, i) => {
    if (ms.记忆?.禁止重复 && 已选.includes(i)) return;
        if (o.条件 && !判断(g, 我, o.条件, src)) return;
        if (!目标槽们(o).every((sp: TargetSpec) => 候选目标(g, 我, sp, src, true, 事件角色(g, 事件)).length > 0)) return;
        模式候选.push({ 索引: i, 标签: o.标签, 规格: 建规格(g, src, 目标槽们(o), 事件) });
  });
  if (模式候选.length === 0) return null;
  return { 类型: '宣告', 标签: 标签, 来源iid: src.iid, 模式候选, 模式数量: 模式数量范围(ms),
    ...(ms.可选 ? { 可取消: true } : {}) };
}


const 堆叠项字段: Record<string, string> = { 打出阵地: 'chosenSlot' };

/**
 * 持续效应创建时把层里的动态值求成具体数字。
 * 依据 613：层只在创建它的那一刻读取表达式（有一次性的来源与事件上下文），
 * 创建之后不再回头求值。求不出来就整个效应不创建，不留下半个错误数值。
 */
function 定层值(g: GameState, item: StackItem, 层: Record<string, unknown>): Record<string, unknown> | null {
  const scope = 构造作用域(g, item, item.事件, item.来源 ?? item.card ?? null);
  const 数值键 = ['定义武力', '定义体力', '设定武力', '设定体力', '增减武力', '增减体力'] as const;
  const out = { ...层 } as Record<string, unknown>;
  for (const 键 of 数值键) {
    const v = out[键];
    if (v === undefined || typeof v === 'number') continue;
    const 结果 = 求值(g, scope, v as never);
    if (typeof 结果 !== 'number') {
      记录(g, '持续：层「', 键, '」求值失败，整个效应跳过');
      return null;
    }
    out[键] = 结果;
  }
  return out;
}

function 建规格(g: GameState, src: Obj, specs: TargetSpec[], 事件?: 触发事件, 声明?: 目标声明): 规格[] {
  const 我 = 有效控制器(g, src);
  const 展开 = 声明?.约束 ? 展开目标规格(g, 我, 声明, src) : null;
  const 键 = (x: 候选): number | string => x.obj ? x.obj.iid
    : x.堆叠项 !== undefined ? -x.堆叠项 : '玩家' + x.玩家;
  const 反向 = (k: string): number | string => k.startsWith('o') ? Number(k.slice(1))
    : k.startsWith('p') ? '玩家' + k.slice(1) : Number(k.slice(1));
  return specs.map((sp, i) => {
    const 候选们 = 展开 && 展开[i] ? 展开[i]!.候选 : 候选目标(g, 我, sp, src, true, 事件角色(g, 事件));
    const 映射 = 展开 && 展开[i]?.映射
      ? Object.fromEntries([...展开[i]!.映射!.entries()].map(([k, v]) =>
          [k.split('|').map(反向).join('|'), v.map((t) => 键({
            obj: typeof t === 'number' || '堆叠项' in t ? undefined : t,
            堆叠项: typeof t === 'object' && '堆叠项' in t ? t.堆叠项 : undefined,
            玩家: typeof t === 'number' ? t : undefined,
          } as 候选))]))
      : undefined;
    return {
      目标名: sp.目标名, 数量: sp.数量, ...(sp.标签 ? { 标签: sp.标签 } : {}),
      候选: 候选们.map((c) => (c.obj
        ? { 类型: '实体' as const, iid: c.obj.iid, 名称: c.obj.def.全名, 敌: 有效控制器(g, c.obj) !== 我 }
        : c.堆叠项 !== undefined ? { 类型: '实体' as const, iid: -c.堆叠项, 名称: '（能力）', 敌: true }
        : { 类型: '玩家' as const, 玩家: c.玩家!, 名称: g.players[c.玩家!]!.name, 敌: c.玩家 !== 我 })),
      ...(映射 && 声明 ? { 按锚: { 槽: (声明.槽 ?? []).slice(0, i).map((x) => x.目标名), 映射 } } : {}),
    };
  });
}



export function 目标槽们(容?: { 目标?: 目标声明 } | null): TargetSpec[] {
  return 容?.目标?.槽 ?? [];
}

export function 目标约束(容?: { 目标?: 目标声明 } | null): Condition | undefined {
  return 容?.目标?.约束;
}

export function 目标规格(def: { 目标?: 目标声明; 能力?: { 目标?: 目标声明 } }, 模式号?: number): TargetSpec[] {
  void 模式号;
  const t = 目标槽们(def);
  return t.length ? t : 目标槽们(def.能力);
}


export function 目标候选(g: GameState, 控: number, spec: TargetSpec, 锚: Obj | null): 候选[] {
  return 候选目标(g, 控, spec, 锚, true);
}

export function* 把待触发放进堆叠G(g: GameState, opts: 时机选项, 步骤: string): Generator<请求, number, Action | null> {
                          if (g.pending.length >= 2) {
    for (const t of g.pending) if (t.id === undefined) t.id = g.nextPendingId++;
    const 谁的 = (t: (typeof g.pending)[number]): number | null => {
      const ab = t.能力 ?? ((t.来源.def.能力?.能力 ?? []) as TriggeredAbility[])[t.abilityIndex];
      return ab && (t.来源.区域 === '战场' || t.允许离场) ? (t.操控者 ?? 有效控制器(g, t.来源)) : null;
    };
                        const APNAP = (t: (typeof g.pending)[number]): number => {
      const 控 = 谁的(t);
      return 控 === null ? g.players.length : (控 - g.active + g.players.length) % g.players.length;
    };
    g.pending = [...g.pending].sort((a, b) => APNAP(a) - APNAP(b));       const 头 = 谁的(g.pending[0]!);
    if (头 !== null) {
      const 同 = g.pending.filter((t) => 谁的(t) === 头);
      if (同.length >= 2) {
        const 答 = yield {
          玩家: 头, 时机: opts, 步骤,
          决定: { 类型: '选', 选什么: '触发', 玩家: 头,
            标签: '同时触发（603.3b）：决定放进堆叠的顺序 —— 最后点的最先结算',
            候选: 同.map((t) => ({ 键: '触发' + t.id!, 名称: t.标签 })),
            数量: { 最小: 同.length, 最大: 同.length } },
        };
        const 序 = (((答 as { 选?: (number | string)[] } | null)?.选) ?? [])
          .map((x) => (typeof x === 'string' && x.startsWith('触发')) ? Number(x.slice(2))
            : typeof x === 'number' ? x : NaN)
          .filter((n): n is number => Number.isFinite(n));
        if (序.length === 同.length) {
                    const 排好 = [...同].sort((a, b) => 序.indexOf(a.id!) - 序.indexOf(b.id!));
          g.pending = [...排好, ...g.pending.filter((t) => 谁的(t) !== 头)];
          记录(g, '同时触发：', 玩家名(g.players[头]), ' 决定的顺序 —— ', 排好.map((t) => t.标签).join(' → '));
        } else {
          记录(g, '同时触发的顺序没答全（', 序.length, '/', 同.length, '），按原顺序放进堆叠');
        }
      }
    }
  }
  let 放入 = 0;
  while (g.pending.length > 0) {
    if (g.over) return 放入;
    const t = g.pending[0]!;
    const ab = t.能力 ?? ((t.来源.def.能力?.能力 ?? []) as TriggeredAbility[])[t.abilityIndex];
    if (!ab || (t.来源.区域 !== '战场' && !t.允许离场)) { g.pending.shift(); continue; }
        if (ab.限制 === '每回合一次' && 本回合触发过的能力(t.来源, g.turn).includes(t.abilityIndex)) {
      g.pending.shift();
      记录(g, t.标签, '：本回合已经触发过，跳过');
      continue;
    }
    const 有模式 = !!ab.模式;
    const 决定 = t.预选 ? null : 组装宣告决定(g, t.来源, ab, t.标签, t.事件);
        if (决定) {
      const 规格们 = 决定.模式候选 ? 决定.模式候选.flatMap((m) => m.规格) : (决定.规格 ?? []);
      const 缺 = 规格们.some((sp) => sp.候选.length < sp.数量.最小);
      if (缺) {
        g.pending.shift();
        记录(g, t.标签, '：没有合法目标，从堆叠移除（603.3f）');
        continue;
      }
    }
    if (!决定) {
      g.pending.shift();
            if (有模式 && !t.预选) { 记录(g, t.标签, '：没有可选模式，从堆叠移除（603.3f）'); continue; }
      const it = 造触发式堆叠项(g, t.来源, ab, t.标签, t.事件, undefined, t.预选, t.操控者);

      if (it) { if (t.记忆) it.记忆 = { ...t.记忆 }; for (const v of t.预选?.目标 ?? []) 记目标实例(it, v as 目标); 堆叠加(g, it); 目标落定(g, it); if (ab.限制 === '每回合一次') 记一次触发(g, t.来源, t.abilityIndex); 放入++; }
      continue;
    }
    const 答 = yield { 玩家: t.操控者 ?? 有效控制器(g, t.来源), 时机: opts, 步骤, 决定 };
    g.pending.shift();
    if (!答 || 答.种类 !== '宣告') { 记录(g, t.标签, '：未宣告，能力不进入堆叠'); continue; }
    
    let 目标答 = 答.目标 ?? [];
    let 模式们: number[] | undefined;
    if (ab.模式) {
      模式们 = 模式数组(答.模式);
      if (!模式们 || !模式们.length) { 记录(g, t.标签, '：没有选模式，能力不进入堆叠（603.3c）'); continue; }
      模式们 = [...模式们].sort((a, b) => a - b);
      const 范围 = 模式数量范围(ab.模式);
      if (模式们.length < 范围.最小 || 模式们.length > 范围.最大) { 记录(g, t.标签, '：模式数量不合法，从堆叠移除（603.3f）'); continue; }
      if (!ab.模式.可重复 && new Set(模式们).size !== 模式们.length) { 记录(g, t.标签, '：同一模式不能重复选，从堆叠移除（700.2e）'); continue; }
      const 规格们 = 模式目标规格(g, t.来源, ab, 模式们);
      if (规格们.length) {
        const 控0 = 有效控制器(g, t.来源);
        if (!能填满所有槽(g, 控0, { 槽: 规格们 }, t.来源)) { 记录(g, t.标签, '：没有合法目标，从堆叠移除（603.3f）'); continue; }
        const 答2 = yield { 玩家: t.操控者 ?? 有效控制器(g, t.来源), 时机: opts, 步骤,
          决定: { 类型: '宣告', 标签: t.标签, 来源iid: t.来源.iid, 规格: 建规格(g, t.来源, 规格们, t.事件, ab.目标) } };
        if (!答2 || 答2.种类 !== '宣告') { 记录(g, t.标签, '：未宣告目标，能力从堆叠移除'); continue; }
        目标答 = 答2.目标 ?? [];
      }
    }
    
    const 预选 = (() => {
      const 目标: (Obj | number)[] = [];
      const 目标槽: Record<string, Obj | number> = {};
      for (const t2 of 目标答) {
        const v = t2.类型 === '玩家' ? t2.玩家! : 找实体(g, t2.iid!);
        if (v === undefined || v === null) continue;
        目标.push(v as Obj | number); 目标槽[t2.目标名] = v as Obj | number;
      }
      return { 目标, 目标槽 };
    })();
        {
      const 名们 = 预选.目标.map((x) => 目标名(g, x as 目标)).filter((x) => !!x);
      if (名们.length) 记录(g, t.标签, '：目标 ', 名们.join('、'));
    }
    const it = 造触发式堆叠项(g, t.来源, ab, t.标签, t.事件, { 模式: 模式们, 步骤目标: 目标答 }, 预选, t.操控者);

    if (it) { for (const v of 预选.目标) 记目标实例(it, v as 目标); 堆叠加(g, it); 目标落定(g, it); if (ab.限制 === '每回合一次') 记一次触发(g, t.来源, t.abilityIndex); 放入++; }
  }
  return 放入;
}


/** 结算一个令符：内部需要玩家决定时就地 yield 并等待回答，同一帧继续（不再靠重入）。 */


/** 执行一个堆叠项的步骤：遇到需要玩家的决定时就地 yield，回答后在同一帧继续重跑该步。 */


/**
 * 一次结算过程中的临时状态：步骤进度、面板答案、可选门结果、复制链、替代顺序等。
 * 它属于这一次结算本身，不属于堆叠项的数据，所以不放在 StackItem 上。
 * 以堆叠项为键存放在模块内，结算结束即随对象一起被回收。
 */
export interface 结算上下文 {
  待放战场?: Obj[];
  待放战场控?: number;
  子步?: { 步: number; 子: number };
  本次选择?: (Obj | number | string)[];
  本次支付源?: number[];
  观星已问顶?: boolean;
  观星已问底?: boolean;
  观星顶?: Obj[];
  观星底?: Obj[];
  观星已派?: boolean;
  步骤游标?: number;
  可选结果?: Record<string, boolean>;
  可选当前?: { 结果: string; 结束: number };
  改目标?: { 栈id: number; 索引: number };
  复制已选?: boolean;
  复制效应?: string;
  复制已用?: string[];
  事件替代序?: string[];
  选者们?: number[];
  选已答?: unknown[][];
  选当前?: number;
  征召已问?: boolean;
  曾占阵地?: boolean;
  移到进度?: number;
  进场位们?: string[];
  重复轮?: Record<number, number>;
}

const 结算上下文表 = new WeakMap<StackItem, 结算上下文>();

/** 取当前堆叠项的结算上下文（懒建）。 */
export function 上下文(item: StackItem): any {
  return 取上下文(item);
}

function 取上下文(item: StackItem): Record<string, any> {
  let c = 结算上下文表.get(item);
  if (!c) { c = {}; 结算上下文表.set(item, c); }
  return c;
}


export function* 结算堆叠顶G(g: GameState): Generator<请求, boolean, Action | null> {
  const item = g.stack[g.stack.length - 1];
  if (!item) return true;
  {
    记录(g, '结算：', (item.种类 === '令符' ? (牌名(item.card) ?? item.标签) : item.标签));
        if (!目标仍合法(g, item)) { 记录(g, item.标签, ' 因目标全部非法而被规则取消'); 堆叠弹出(g); 收尾堆叠项(g, item); return true; }
                if (item.待定目标 && item.待定目标.length) {
      const 锚 = item.来源 ?? item.card ?? null;
      const 控 = 锚 && typeof 锚 !== 'number' ? 有效控制器(g, 锚) : item.操控者;
                              if (item.目标.length === 0 && item.待定目标.length > 0) {
        let 挑得齐 = true;
        for (const sp of item.待定目标) {
          const 候 = 候选目标(g, 控, sp, 锚 as Obj | null, true, 事件角色(g, item.事件));
          if (候.length < sp.数量.最小) { 挑得齐 = false; break; }
          const 要 = Math.max(sp.数量.最小, Math.min(sp.数量.最大, 1));
                    const 挑 = [...候].sort((a, b) => {
            const 敌 = (c: { obj?: unknown; 玩家?: number | null }): number => ((c.obj ? (c.obj as { 操控者: number }).操控者 !== 控 : c.玩家 !== 控) ? 1 : 0);
            return 敌(b) - 敌(a);
          }).slice(0, 要);
          for (const c of 挑) {
            const v = c.obj ?? c.玩家!;
            item.目标.push(v); 记目标实例(item, v as 目标);
            (item.目标槽 ??= {})[sp.目标名] = c.obj ?? c.玩家!;
          }
        }
                        if (挑得齐) { item.待定目标 = undefined; 目标落定(g, item); }
      }
                        if (item.待定目标) {
        const 合法集 = new Set<unknown>();
        for (const sp of item.待定目标) for (const c of 候选目标(g, 控, sp, 锚 as Obj | null, true, 事件角色(g, item.事件))) 合法集.add(c.obj ?? c.玩家);
        const 前 = item.目标.length;
        item.目标 = item.目标.filter((t) => 合法集.has(t));
        if (item.目标.length !== 前) 记录(g, item.标签, '：挑中的目标不合法（不在候选里），已剔除');
                for (const k of Object.keys(item.目标槽 ?? {})) if (!合法集.has(item.目标槽![k])) delete item.目标槽![k];
      }
      const 缺 = item.待定目标 !== undefined && item.待定目标.length > 0
        && item.待定目标.some((sp) => 候选目标(g, 控, sp, 锚 as Obj | null).length < sp.数量.最小);
      if (缺) { 记录(g, item.标签, '：没有合法目标，从堆叠移除（603.3f），不结算'); 堆叠弹出(g); 收尾堆叠项(g, item); return true; }
    }
    if (item.种类 === '令符') {
      yield* 结算令符G(g, item);            堆叠弹出(g); 收尾堆叠项(g, item); return true;
    }
      }
  yield* 执行步骤G(g, item);              堆叠弹出(g);
  收尾堆叠项(g, item);
  return true;
}



function 可选完成(item: StackItem, 成功: boolean): void {
  if (!上下文(item).可选当前) return;
  (上下文(item).可选结果 ??= {})[上下文(item).可选当前.结果] = 成功;
  上下文(item).可选当前 = undefined;
}


function 可选失败(item: StackItem): void {
  可选完成(item, false);
}


function 会自己选择(步骤: ResolveStep): boolean {
  if (找互动引用(步骤)) return true;
  switch (步骤.操作) {
    case '支付':
    case '选择牺牲':
    case '弃牌':
    case '搜寻':
      return true;
    case '移动':
      return (步骤 as { 去处?: string }).去处 === '阵地';
    default:
      return false;
  }
}

function 找互动引用(值: unknown): { 选: Selector; 数量?: { 最小: number; 最大: number } | '全部'; 标签?: string; 于?: RecipientRef; 记到?: 记到规格 } | null {
  if (!值 || typeof 值 !== 'object') return null;
  for (const [k, v] of Object.entries(值 as Record<string, unknown>)) {
        if (!v || typeof v !== 'object') continue;
    if ('选' in (v as object)) return v as never;
    const 内 = 找互动引用(v);
    if (内) return 内;
  }
  return null;
}


function 同步驱动<E>(it: Generator<请求, E, Action | null>): E {
  let r = it.next(null);
  while (!r.done) {
    const 请 = r.value as 请求;
    const 决 = (请 as { 决定?: { 候选?: { 键: string | number }[]; 数量?: { 最小?: number; 最大?: number } } }).决定;
    const 要 = Math.max(1, 决?.数量?.最小 ?? 1);
    const 选 = 决?.候选?.length ? 决.候选.slice(0, Math.min(要, 决.候选.length)).map((c) => c.键) : undefined;
    r = it.next(选 ? ({ 种类: '决定', 选 } as unknown as Action) : ({ 种类: '让过' } as unknown as Action));
  }
  return r.value;
}


function* 执行步骤G(g: GameState, item: StackItem): Generator<请求, boolean, Action | null> {
  上下文(item).步骤游标 ??= 0;
  while (上下文(item).待放战场 && 上下文(item).待放战场.length) {
    const 待 = 上下文(item).待放战场[0]!;
    const 控 = 上下文(item).待放战场控 ?? item.操控者;
    let 阵地: 阵地 | null = (上下文(item).本次选择 && typeof 上下文(item).本次选择[0] === 'string') ? 上下文(item).本次选择[0] as 阵地 : null;
    if (阵地) 上下文(item).本次选择 = undefined;
    if (!阵地) {
      const 空 = 阵地顺序.filter((s2) => !g.players[控]!.阵地[s2]);
      if (!空.length) {
        记录(g, '301.10：没有可用的阵地，', 待.def.全名, ' 留在当前区域');
        上下文(item).待放战场.shift();
        if (!上下文(item).待放战场.length) { 上下文(item).待放战场 = undefined; 上下文(item).待放战场控 = undefined; }
        continue;
      }
      yield* 问面板G(g, item, { 类型: '选', 选什么: '阵地',
        标签: '301.11：为 ' + 待.def.全名 + ' 选择一个进战场的阵地（' + g.players[控]!.name + ' 的空阵地）',
        玩家: 控, 数量: { 最小: 1, 最大: 1 }, 候选: 空.map((x) => ({ 键: x, 名称: x })) } as never);
      continue;
    }
    进战场(g, 待, 控, 阵地);
    记录(g, 待.def.全名, ' 被放进战场（', 阵地, '）');
    上下文(item).待放战场.shift();
    if (!上下文(item).待放战场.length) { 上下文(item).待放战场 = undefined; 上下文(item).待放战场控 = undefined; }
  }
  while (上下文(item).步骤游标 < item.steps.length) {
    const 步骤: ResolveStep = item.steps[上下文(item).步骤游标]!;
    
    const 步骤选 = (步骤 as { 选?: Selector }).选;
    const 自带选 = 步骤选 && 步骤.操作 !== '查看'
      ? { 选: 步骤选, 于: 步骤选.于, 数量: 步骤选.数量, 记到: 步骤选.记到, 标签: (步骤 as { 标签?: string }).标签 }
      : null;
        const 步可选: true | { 结果?: string; 标签?: string } | undefined =
      (步骤 as { 可选?: true | { 结果?: string; 标签?: string } }).可选;
    if (步可选 !== undefined) {
      const 结果键 = typeof 步可选 === 'object' && 步可选.结果 ? 步可选.结果 : '@可选' + 上下文(item).步骤游标;
      const 已有 = 上下文(item).可选结果?.[结果键];
      if (已有 === false) { 上下文(item).步骤游标++; continue; }
      if (已有 !== true) {
        const 有互动 = 会自己选择(步骤) || !!自带选;
        if (有互动) {
          上下文(item).可选当前 = { 结果: 结果键, 结束: 上下文(item).步骤游标 + 1 };
        } else {
          上下文(item).可选当前 = { 结果: 结果键, 结束: 上下文(item).步骤游标 + 1 };
          yield* 问面板G(g, item, { 类型: '选', 选什么: '选项', 玩家: item.操控者,
            标签: (typeof 步可选 === 'object' && 步可选.标签) ? 步可选.标签 : '你可以这样做：',
            数量: { 最小: 1, 最大: 1 }, 可选确认: true,
            候选: [{ 键: '接受', 名称: '这样做' }, { 键: '放弃', 名称: '不这样做' }] } as never);
          if (上下文(item).可选结果?.[结果键] === false) continue;
        }
      }
    }
        const 实例 = item.步骤模式?.[上下文(item).步骤游标];
    if (item.步骤模式) {
      if (item.当前模式 !== (实例 === -1 ? undefined : 实例)) item.上一步生效 = false;
      item.当前模式 = 实例 === -1 ? undefined : 实例;
    }
    
    if (步骤.条件 !== undefined && !判断(g, item.操控者, 步骤.条件, item.来源 ?? item.card ?? undefined, item)) {
      if (步骤.操作 === '条件执行') { /* 条件不成立：静默跳过这一段 */ }
      item.上一步生效 = false;
      上下文(item).步骤游标++;
      continue;
    }
      const 互动 = 找互动引用(步骤) ?? 自带选;
  {
    const 多 = item as unknown as { 选者们?: number[]; 选已答?: unknown[][]; 选当前?: number };
    if (上下文(item).本次选择 && 多.选者们 && 多.选者们.length > 1) {
      (多.选已答 ??= []).push(上下文(item).本次选择);
      上下文(item).本次选择 = undefined;
      多.选当前 = (多.选当前 ?? 0) + 1;
      if (多.选当前 >= 多.选者们.length) {
        上下文(item).本次选择 = 多.选已答.flat() as never;
        多.选者们 = undefined; 多.选已答 = undefined; 多.选当前 = undefined;
      }
    }
  }
      if (!上下文(item).本次选择) {
      const r = 找互动引用(步骤) ?? 自带选;
      if (r) {
        const 多2 = item as unknown as { 选者们?: number[]; 选当前?: number };
        const 选者们2 = r.选.玩家 !== undefined ? 解析玩家们(g, item, r.选.玩家) : [item.操控者];
        if (r.选.玩家 !== undefined) { 多2.选者们 = 选者们2; 多2.选当前 = 多2.选当前 ?? 0; }
        const 当前选者 = (多2.选者们 ?? 选者们2)[多2.选当前 ?? 0] ?? item.操控者;
        if (r.选.玩家 !== undefined) 存记忆(g, item, '当前玩家', 当前选者);
        if (r.选.域 === '阵地') {
          const 主 = item.操控者;
          const 条件 = r.选.筛选 ?? [];
          const 候 = 阵地顺序.filter((w) => 符合域({ g, 控制器: 主, 半场: 主, 锚: item.来源 ?? item.card ?? null, item }, w, '阵地', 条件));
          const 挑数 = r.选.数量 === '全部' ? { 最小: 候.length, 最大: 候.length } : (r.选.数量 ?? { 最小: 1, 最大: 1 });
          if (!候.length) {
            if (上下文(item).可选当前) { yield* 问面板G(g, item, { 类型: '选', 选什么: '阵地', 标签: r.标签 ?? '选择一个阵地', 玩家: 当前选者, 候选: [], 数量: 挑数, 可取消: true } as never); continue; }
            记录(g, '选阵地：没有可选的阵地，这一步跳过');
            上下文(item).步骤游标++;
            continue;
          }
          yield* 问面板G(g, item, { 类型: '选', 选什么: '阵地', 标签: r.标签 ?? '选择一个阵地', 玩家: 当前选者,
            候选: 候.map((w) => ({ 键: w, 名称: w })), 数量: 挑数,
            ...(挑数.最小 === 0 ? { 可取消: true } : {}), ...(上下文(item).可选当前 ? { 可取消: true } : {}) } as never);
          continue;
        }
        const 于牌 = r.于
          ? 解析受方(g, item, r.于).filter((x): x is Obj => typeof x !== 'number')
          : [];
        const 候选: { obj: Obj | null; 玩家: number | null }[] = r.于
          ? 于牌.filter((x) => 符合选择器(g, x, r.选, item.来源 ?? null, 当前选者, 有效特征(g, x)))
              .map((obj) => ({ obj, 玩家: null }))
          : 候选目标(g, 当前选者, { 目标名: '_', 数量: { 最小: 1, 最大: 1 }, 选择: r.选 }, item.来源 ?? item.card, false, undefined, 记忆宿主(item) ?? undefined, item.事件)
              .map((c) => ({ obj: c.obj, 玩家: c.玩家 ?? null }));
        const 有效候选 = 候选.filter((c): c is { obj: Obj; 玩家: null } | { obj: null; 玩家: number } =>
          !!c.obj || typeof c.玩家 === 'number');
        const 看 = 于牌.length ? { 查看: 于牌.map((c) => ({ 键: c.iid, 名称: c.def.全名 })) } : {};
        const 挑数 = r.数量 === '全部'
          ? { 最小: 有效候选.length, 最大: 有效候选.length }
          : (r.数量 ?? { 最小: 1, 最大: 1 });
        if (有效候选.length === 0) {
          if (上下文(item).可选当前) {
            yield* 问面板G(g, item, { 类型: '选', 选什么: '物件', 标签: r.标签 ?? '选择', 玩家: 当前选者, 候选: [], 数量: 挑数, 可取消: true, ...看 } as never);
            continue;
          }
          记录(g, '选：没有可选的物件，这一步跳过');
          上下文(item).步骤游标++;
          continue;
        }
        const 全玩家 = 有效候选.every((c) => !!c.obj === false && typeof c.玩家 === 'number');
        yield* 问面板G(g, item, { 类型: '选', 选什么: 全玩家 ? '玩家' : '物件', 标签: r.标签 ?? '选择一个物件', 玩家: 当前选者,
          候选: 有效候选.map((c) => c.obj
            ? { 键: c.obj.iid, 名称: c.obj.def.全名 }
            : { 键: '玩家' + c.玩家, 名称: g.players[c.玩家]?.name ?? '玩家' + c.玩家 }),
          数量: 挑数,
          ...看,
          ...(上下文(item).可选当前 ? { 可取消: true } : {}) } as never);
        continue;
      }
    }
        if (互动 && 上下文(item).本次选择 !== undefined) 写到记忆(g, item, 互动.记到, 上下文(item).本次选择);
    yield* 执行一步G(g, item, 步骤);
    if (item.待选择) { const d = item.待选择; yield* 问面板G(g, item, d); continue; }
            const 记到受方 = typeof 步骤.记到 === 'object' && 步骤.记到?.存到 === '受方';
    if (步骤.记到 !== undefined && !记到受方) 写到记忆(g, item, 步骤.记到, item.产物);
    item.产物 = undefined;
    上下文(item).步骤游标++;
            if (互动) 上下文(item).本次选择 = undefined;
  }
  return true;
}


/** 原位问一次面板：设置待选择 → yield 请求 → 应用答案（同一生成器帧内，不再靠重入）。 */
function* 问面板G(g: GameState, item: StackItem, 面板: NonNullable<StackItem['待选择']>): Generator<请求, void, Action | null> {
  item.待选择 = 面板;
  const 答 = yield { 玩家: 面板.玩家 ?? item.操控者,
    时机: { 允许打领土: false, 允许通常时机: false } as 时机选项,
    步骤: 面板.标签 ?? item.标签, 决定: 面板 as never } as 请求;
  应用选择(g, item, 答);
}


export function 应用选择(g: GameState, item: StackItem, 答: Action | null): void {
  const d = item.待选择;
  item.待选择 = undefined;
  if (!d) return;
    const 选 = (答 && 答.种类 === '决定' && Array.isArray(答.选)) ? (答.选 as (number | string)[]) : [];
  if (d.类型 === '选' && d.可选确认) {
            const 拒 = 选.includes('放弃') || !!(答 && 答.种类 === '决定' && 答.接受 === false);
    const 做 = !拒 && (选.includes('接受') || !!(答 && 答.种类 === '决定' && 答.接受 === true));
    if (上下文(item).可选当前) {
      (上下文(item).可选结果 ??= {})[上下文(item).可选当前.结果] = 做;
      const 结束 = 上下文(item).可选当前.结束;
      上下文(item).可选当前 = undefined;
      if (!做) 上下文(item).步骤游标 = 结束;
    }
    return;
  }
  if (上下文(item).可选当前 && d.类型 === '选') {
        const 最少 = d.数量?.最小 ?? 1;
    const 取消 = !答 || (答.种类 === '决定' && 答.接受 === false) || 选.length < 最少;
    if (取消) {
      (上下文(item).可选结果 ??= {})[上下文(item).可选当前.结果] = false;
      item.上一步生效 = false;
      上下文(item).本次选择 = undefined;
      item.产物 = undefined;
      上下文(item).步骤游标 = 上下文(item).可选当前.结束;
      上下文(item).可选当前 = undefined;
      return;
    }
    (上下文(item).可选结果 ??= {})[上下文(item).可选当前.结果] = true;
    上下文(item).可选当前 = undefined;
  }
  if (上下文(item).可选当前 && d.类型 === '搜寻') {
    const 明确取消 = 选.some((x) => x === '@可选取消');
    if (明确取消 || !答) {
      (上下文(item).可选结果 ??= {})[上下文(item).可选当前.结果] = false;
      上下文(item).步骤游标 = 上下文(item).可选当前.结束;
      上下文(item).可选当前 = undefined;
      return;
    }
        (上下文(item).可选结果 ??= {})[上下文(item).可选当前.结果] = true;
    上下文(item).可选当前 = undefined;
  }
  const 步骤 = (item.steps ?? [])[上下文(item).步骤游标 ?? 0] as { 去处?: string; 从?: string[]; 玩家?: number } | undefined;
  if (false) {

  } else if (d.类型 === '查看') {
                    上下文(item).本次选择 = [];
    return;
  } else if (d.类型 === '选') {
            const 找 = (键: number | string): Obj | number | string => {
      if (d.选什么 === '玩家') {
        const n = typeof 键 === 'number' ? 键 : Number(String(键).replace(/^玩家/, ''));
        if (Number.isFinite(n)) return n;
      }
      if (typeof 键 !== 'number') return 键;
      return g.战场.find((x) => x.iid === 键)
        ?? g.players.flatMap((p) => [...p.hand, ...p.library, ...p.graveyard]).find((x) => x.iid === 键)
        ?? (item.暂存 ?? []).find((x) => x.iid === 键)              ?? g.放逐区.find((x) => x.iid === 键) ?? 键;
    };
    上下文(item).本次选择 = 选.map(找);
        const 源 = (答 as unknown as { 支付源?: number[] }).支付源;
    if (Array.isArray(源) && 源.length) 上下文(item).本次支付源 = 源;
        const 选名 = ((上下文(item).本次选择 ?? []) as (Obj | number | string)[])
        .map((x) => (typeof x === 'number' ? String(x) : typeof x === 'string' ? x : x.def.全名)).join('、');
      if (d.等双方确认) {  }
      else if ((d.数量?.最大 ?? 0) === 0) 记录(g, 玩家名(g.players[d.玩家]), ' 看完并确认');
      else 记录(g, 玩家名(g.players[d.玩家]), ' 选了 ', (选名 || '（没有）'));
    return;                                     } else if (d.类型 === '搜寻') 完成搜寻(g, item, d, 步骤 ?? {}, 选.filter((x): x is number => typeof x === 'number'));
  上下文(item).步骤游标 = (上下文(item).步骤游标 ?? 0) + 1;
}


function 完成搜寻(g: GameState, item: StackItem, d: Extract<NonNullable<StackItem['待选择']>, { 类型: '搜寻' }>, 步骤: { 去处?: string; 玩家?: number; 筛选?: unknown; 记到?: 记到规格 }, 选: number[]): void {
  const pl = g.players[步骤.玩家 ?? item.操控者]!;
  const 看的是谁 = (d as { 玩家?: number }).玩家 ?? 步骤.玩家 ?? item.操控者;
  const 区域表: Record<string, Obj[]> = { 牌库: pl.library, 手牌: pl.hand, 墓地: pl.graveyard, 放逐区: g.放逐区, 战场: [...g.战场] };
    const 全区域 = [...Object.values(区域表), ...g.players.flatMap((x) => [x.library, x.hand, x.graveyard])];
      const 定选 = d.可放弃 ? 选.slice(0, d.数量) : (() => {
    const 已 = 选.slice(0, d.数量);
    if (已.length >= d.数量) return 已;
    const 余 = d.候选.map((c) => c.iid).filter((u) => !已.includes(u));
    return 已.concat(余.slice(0, d.数量 - 已.length));
  })();
  const 可取 = new Set(d.候选.map((c) => c.iid));     const 取: Obj[] = [];
  for (const uid of 定选) {
    if (!可取.has(uid)) {
                        记录(g, '⚠ 内部异常：选择里出现了不在候选内的牌（uid ', uid, '），已忽略');
      continue;
    }
    for (const 区 of 全区域) {
      const i = 区.findIndex((c) => c.iid === uid);
            if (i >= 0) { 取.push(步骤.去处 === undefined ? 区[i]! : 区.splice(i, 1)[0]!); break; }
    }
  }
  if (取.length === 0) {
        记录(g, 玩家名(pl), ' 从', d.区域, '搜寻：没有找到任何牌', (d.可放弃 ? '（701.17b：可以选择不找出来）' : ''));
    return;
  }
  for (const c of 取) {
                if (步骤.去处 === '暂存') { 移到区域(g, c, '暂存'); (item.暂存 ??= []).push(c); }
    else if (步骤.去处 === '牌库顶') 移到区域(g, c, '牌库');
                                    else if (步骤.去处 === '战场') {
      if (是类别(g, c, '单位')) { (上下文(item).待放战场 ??= []).push(c); 上下文(item).待放战场控 = pl.index; }
      else 进战场(g, c, pl.index, null);
    }
        else if (步骤.去处 === '墓地') 置入墓地(g, c);
    else 移到区域(g, c, '手牌');
  }
  const 去向 = 步骤.去处 === undefined ? '留在原区域'
    : 步骤.去处 === '战场' ? '放进战场' : 步骤.去处 === '牌库顶' ? '置于牌库顶'
    : 步骤.去处 === '墓地' ? '置入墓地' : 步骤.去处 === '暂存' ? '（暂存待放）' : '置于手上';
      item.上一步生效 = true;
    item.产物 = 取;
  if (步骤.记到 !== undefined) 写到记忆(g, item, 步骤.记到, 取);
  item.产物 = undefined;
    记录(g, 玩家名(pl), ' 从', d.区域, '搜寻到 ', 取.length, ' 张牌（未展示，', 去向, '）');
}



function 收尾判定(g: GameState, item: StackItem): void {
  const 牌 = item.判定牌;
  const 主 = item.判定主 ?? item.操控者;
  if (牌 && 牌.区域 === '牌库') {
    const 库 = g.players[主]?.library;
    if (库 && 库[库.length - 1] === 牌) {
      库.pop();
      库.unshift(牌);
      记录(g, 牌.def.全名, '（判定牌）置于牌库底');
    }
  }
  item.判定牌 = undefined;
  item.判定主 = undefined;
  g.判定中 = null;
}


export function 判定费用值(g: GameState, o: Obj, 判定者: number): number {
  const v = 牌面费用值(o.def.打出费用);
  const n = v === 'X' ? 0 : v;
  return n + 规则判定费用修正(g, 判定者);
}

function 收尾堆叠项(g: GameState, item: StackItem): void {
    收尾判定(g, item);
  if (item.种类 === '令符' && item.card && item.card.区域 === '堆叠') {
    if (item.复制令符) {
            从当前区域摘除(g, item.card, '暂存');
      写区域(g, item.card, '暂存');
    } else {
            置入墓地(g, item.card);
    }
  }
}



interface 复制进场项 { 键: string; 可选: boolean; 从: Selector; 说明: string; 例外?: import('./types.js').复制例外 }


function 找作为复制们(g: GameState, o: Obj): 复制进场项[] {
  const out: 复制进场项[] = [];
    if (o.面 === '暗置') return out;
  const abs = (o.def.能力?.能力 ?? []) as StaticAbility[];
  const 控 = 有效控制器(g, o);
  abs.forEach((ab, i) => {
    if (ab.种类 !== '静止式') return;
        if (ab.条件 && !判断(g, 控, ab.条件, o)) return;
    (ab.替代 ?? []).forEach((e, j) => {
      if (是关键词替代(e)) return;
      if (e.替代.事件 !== '进战场' || !e.作为复制) return;
      if (e.条件 && !判断(g, 控, e.条件, o)) return;
                  out.push({ 键: o.iid + '#' + o.def.系列 + ':' + o.def.编号 + '#' + i + '#' + j + '#' + JSON.stringify(ab) + '#' + JSON.stringify(e),
        可选: e.作为复制.可选 === true,
        从: e.作为复制.从, 说明: e.说明 ?? (o.def.全名 + ' 的作为复制进场'), ...(e.作为复制.例外 ? { 例外: e.作为复制.例外 } : {}) });
    });
  });
  return out;
}

function* 结算令符G(g: GameState, item: StackItem): Generator<请求, boolean, Action | null> {
  const o = item.card!;
  const p = item.操控者;
  /* 结算日志在 结算堆叠顶G/结算顶端G 首次进入时记录，这里不再重复 */
  if (o.def.类别.includes('单位')) {
                        let 阵地 = item.chosenSlot ?? null;
    if (!阵地 && 上下文(item).本次选择 && typeof 上下文(item).本次选择[0] === 'string') {
      阵地 = 上下文(item).本次选择[0] as 阵地;
      上下文(item).本次选择 = undefined;
    }
    if (!阵地) {
      const 空 = 阵地顺序.filter((s2) => !g.players[p]!.阵地[s2]);
      if (!空.length) {
                记录(g, '301.10：没有可用的阵地，', 牌名(o), ' 留在当前区域');
        置入墓地(g, o);
        return true;
      }
      yield* 问面板G(g, item, { 类型: '选', 选什么: '阵地',
        标签: '301.11：为 ' + o.def.全名 + ' 选择一个进战场的阵地（' + g.players[p]!.name + ' 的空阵地）',
        玩家: p, 数量: { 最小: 1, 最大: 1 }, 候选: 空.map((x) => ({ 键: x, 名称: x })) } as never);
      阵地 = (上下文(item).本次选择 && typeof 上下文(item).本次选择[0] === 'string') ? 上下文(item).本次选择[0] as 阵地 : null;
      上下文(item).本次选择 = undefined;
      if (!阵地) { 记录(g, '301.10：没有可用的阵地，', 牌名(o), ' 留在当前区域'); 置入墓地(g, o); return true; }
    }
                    const 已用 = new Set(上下文(item).复制已用 ?? []);
    let 复制轮 = 0;
    for (; 复制轮 < 8; 复制轮++) {
      if (上下文(item).复制已选) break;
      const 复制项们 = 找作为复制们(g, o).filter((x) => !已用.has(x.键));
      if (!复制项们.length) break;
      let 复制项 = 复制项们.find((x) => x.键 === 上下文(item).复制效应);
      if (!复制项 && 复制项们.length === 1) {
        复制项 = 复制项们[0]!;
        上下文(item).复制效应 = 复制项.键;
      }
      if (!复制项) {
        if (上下文(item).本次选择 !== undefined) {
          const 挑 = 上下文(item).本次选择[0];
          上下文(item).本次选择 = undefined;
          if (typeof 挑 === 'string' && 挑 !== '不复制') 上下文(item).复制效应 = 挑;
          else { 上下文(item).复制已选 = true; 上下文(item).复制效应 = undefined; break; }
          复制项 = 复制项们.find((x) => x.键 === 上下文(item).复制效应);
        } else {
                              const 可拒绝 = 复制项们.every((x) => x.可选);
          yield* 问面板G(g, item, { 类型: '选', 选什么: '选项',
            标签: '616.1c：选择 ' + o.def.全名 + ' 的复制替代效应',
            玩家: p, 数量: { 最小: 1, 最大: 1 },
            候选: [
              ...复制项们.map((x) => ({ 键: x.键, 名称: x.说明 })),
              ...(可拒绝 ? [{ 键: '不复制', 名称: '不复制，按原牌进场' }] : []),
            ] } as never);
          continue;
        }
      }
      if (!复制项) break;
      if (上下文(item).本次选择 !== undefined) {
        const 选 = 上下文(item).本次选择 as (Obj | number | string)[];
        上下文(item).本次选择 = undefined;
        const 源 = 选.find((x): x is Obj => typeof x !== 'number' && typeof x === 'object' && 'iid' in x);
        if (源) {
          const 原名 = 有效特征(g, o).名称;
          const 源名 = 有效特征(g, 源).名称;
          应用复制(g, o, 源, true, 复制项.例外);
          记录(g, 原名, ' 作为 ', 源名, ' 的复制品进场');
        }
        已用.add(复制项.键);
        上下文(item).复制已用 = [...已用];
        上下文(item).复制效应 = undefined;
        continue;
      }
      const 候 = 候选目标(g, p, { 目标名: '_', 数量: { 最小: 0, 最大: 1 }, 选择: 复制项.从 }, o, false)
        .map((c) => c.obj).filter((x): x is Obj => !!x);
      if (!候.length) {
                已用.add(复制项.键);
        上下文(item).复制已用 = [...已用];
        上下文(item).复制效应 = undefined;
        continue;
      }
      yield* 问面板G(g, item, { 类型: '选', 选什么: '物件',
        标签: '选择 ' + o.def.全名 + ' 作为复制品进场所复制的单位（不选则按原牌进场）',
        玩家: p, 数量: { 最小: 复制项.可选 ? 0 : 1, 最大: 1 },
        候选: 候.map((c) => ({ 键: c.iid, 名称: c.def.全名 })) } as never);
      continue;
    }
    if (复制轮 >= 8) 记录(g, '708.5：复制进场链超过 8 层，停止继续替换（护栏）');
    if (阵地) 进战场(g, o, p, 阵地);
    else { 记录(g, '没有可用的阵地'); }
    return true;
  }
        if (o.def.类别.includes('阵略') || o.def.类别.includes('战器')) {
            const 首 = item.目标.find((x) => typeof x !== 'number') as Obj | undefined;
    const 玩家目标 = item.目标.find((x) => typeof x === 'number') as number | undefined;
        const 挂 = 有词(g, o, '附属') ? (首 ? 首.iid : 玩家目标) : undefined;
        进战场(g, o, p, null, 挂 !== undefined ? { 附属在: 挂 } : undefined);
    if (挂 !== undefined) 记录(g, '306.4b：', 牌名(o), ' 附属于 ', (首 ? 首.def.全名 : '玩家' + 挂));
      yield* 执行步骤G(g, item);
    return true;
  }
    写区域(g, o, '堆叠');
  yield* 执行步骤G(g, item);
  return true;      }


function 第一个空阵地(g: GameState, p: number): 阵地 | null {
  for (const s of 阵地顺序) if (!g.players[p]!.阵地[s]) return s;
  return null;
}



/** 条件/取值处的作用域：允许没有堆叠项，锚点由 o 指定。 */
function 求值作用域为(g: GameState, 控制器: number, o: Obj | undefined, item: StackItem | undefined, 事件?: 触发事件): 求值作用域 {
  return {
    事件: 事件 ?? item?.事件,
    项: item,
    控制器,
    来源: o ?? null,
    解析受方: item ? (ref) => 解析受方(g, item, ref as never) : undefined,
  };
}

function 取值核心(g: GameState, 控制器: number, v: Value, o?: Obj, 记忆源?: Obj, 宣告X?: number, 事件?: 触发事件, item?: StackItem): number {
  const scope = 求值作用域为(g, 控制器, o, item, 事件);
  if (v && typeof v === 'object') {
    const 旧 = v as { player?: '你'; stat?: string; 任一对手?: unknown };
    if (旧.player === '你' && 旧.stat) {
      const pl = g.players[控制器]!;
      if (旧.stat === '体力') return pl.体力;
      if (旧.stat === '体力上限') return pl.lifeMax;
      return pl.hand.length;
    }
    if (typeof 旧.任一对手 === 'string') {
      const 表 = g.players.filter((x) => x.index !== 控制器);
      const 取 = (pl: (typeof g.players)[number]) => 旧.任一对手 === '体力' ? pl.体力
        : 旧.任一对手 === '体力上限' ? pl.lifeMax : pl.hand.length;
      return 表.length ? Math.max(...表.map(取)) : 0;
    }
  }
  const 结果 = 求值(g, scope, v as never);
  return typeof 结果 === 'number' ? 结果 : 0;
}


function 事件字段类型按值(v: unknown): 字段类型 {
  if (typeof v === 'number') return '数值';
  if (typeof v === 'string') return '字符串';
  if (typeof v === 'boolean') return '布尔';
  if (Array.isArray(v)) return '字符串集合';
  return '物件';
}


const 游戏状态字段类型: Record<string, 字段类型> = {
  active: '玩家',
  turn: '数值',
  当前步骤: '字符串',
  战斗中: '布尔',
  当前进攻者: '物件',
  种类: '字符串',
  玩家: '玩家',
  阵地: '字符串',
  进攻者: '物件',
  操控者: '玩家',
};

function 读游戏状态(g: GameState, 字段: string, 属性?: string | string[]): { 类型: 字段类型; 值: unknown } | undefined {
  const 根 = (g as unknown as Record<string, unknown>)[字段];
  if (根 === undefined || 根 === null) return undefined;
  const 路径 = 属性 === undefined ? [] : Array.isArray(属性) ? 属性 : [属性];
  let 当前: unknown = 根;
  let 末键 = 字段;
  for (const 键 of 路径) {
    if (当前 === null || typeof 当前 !== 'object') return undefined;
    当前 = (当前 as Record<string, unknown>)[键];
    末键 = 键;
    if (当前 === undefined || 当前 === null) return undefined;
  }
  return { 类型: 游戏状态字段类型[末键] ?? 事件字段类型按值(当前), 值: 当前 };
}


function 读物件路径(
  g: GameState,
  物件: unknown,
  路径: readonly (string | number)[],
): { 类型: 字段类型; 值: unknown } | undefined {
  let 当前 = 物件;
  for (const 键 of 路径) {
    if (当前 === null || typeof 当前 !== 'object') return undefined;
    const 名 = String(键);
    if (!Array.isArray(当前) && (是物件快照(当前) || 'sick' in (当前 as Record<string, unknown>))) {
      const 读 = 取物件属性(g, 当前, 名 as 筛选属性);
      if (读) { 当前 = 读.值; continue; }
    }
    当前 = (当前 as Record<string, unknown>)[名];
    if (当前 === undefined || 当前 === null) return undefined;
  }
  if (当前 === undefined || 当前 === null) return undefined;
  return { 类型: 事件字段类型按值(当前), 值: 当前 };
}


const 堆叠项字段类型: Record<string, 字段类型> = {
  来源: '物件',
  操控者: '玩家',
  额外牺牲: '物件',
  额外放逐: '物件',
  判定牌: '物件',
  事件: '物件',
  目标: '物件',
  card: '物件',
};


function 读堆叠项(
  g: GameState,
  item: StackItem | undefined,
  字段: string | string[],
  属性?: string | string[],
): { 类型: 字段类型; 值: unknown } | undefined {
  if (!item) return undefined;
  const 路径 = Array.isArray(字段) ? 字段 : [字段];
  if (!路径.length) return undefined;
  const 首 = 路径[0]!;
  let 当前: unknown = 首 === '来源' ? (item.来源 ?? item.card) : (item as unknown as Record<string, unknown>)[首];
  let 末键 = 首;
  for (const 键 of 路径.slice(1)) {
    if (当前 === null || typeof 当前 !== 'object') return undefined;
    当前 = (当前 as Record<string, unknown>)[键];
    末键 = 键;
    if (当前 === undefined || 当前 === null) return undefined;
  }
  if (当前 === undefined || 当前 === null) return undefined;
  let 类型 = 堆叠项字段类型[末键];
  if (属性 !== undefined) {
    const 读 = 读物件路径(g, 当前, Array.isArray(属性) ? 属性 : [属性]);
    if (!读) return undefined;
    类型 = 读.类型;
    当前 = 读.值;
  }
  return { 类型: 类型 ?? 事件字段类型按值(当前), 值: 当前 };
}

function 是物件快照(v: unknown): v is LKI {
  return !!v && typeof v === 'object' && '名称' in v && '类别' in v && '拥有者' in v;
}



function 结果类型(值: unknown, 属性?: string): 字段类型 {
  if (属性 === '操控者' || 属性 === '拥有者' || 属性 === 'owner') return '玩家';
  if (Array.isArray(值)) return '字符串集合';
  if (typeof 值 === 'number') return '数值';
  if (typeof 值 === 'boolean') return '布尔';
  if (typeof 值 === 'string') return '字符串';
  if (值 && typeof 值 === 'object') return '物件';
  return '数值';
}

function 取物件属性(g: GameState, 物件: unknown, 属性: 筛选属性 | 'owner' | '拥有者'): { 类型: 字段类型; 值: unknown } | undefined {
  const 值 = 查名(g, 物件, 属性);
  if (值 === undefined) {
    if (属性 === '所附属' || 属性 === '所佩带') return { 类型: '物件', 值: undefined };
    return undefined;
  }
  return { 类型: 结果类型(值, 属性), 值 };
}


function 读事件字段(
  g: GameState, 事件: 触发事件 | undefined, 字段: string, 属性?: 筛选属性,
): { 类型: 字段类型; 值: unknown } | undefined {
  if (!事件 || typeof 事件.事件 !== 'string') return undefined;
  const 值 = (事件 as Record<string, unknown>)[字段];
  if (值 === undefined || 值 === null) return undefined;
  const 类型 = 取事件字段类型(事件.事件, 字段) ?? 事件字段类型按值(值);
  if (属性 !== undefined) {
    if (类型 !== '物件') return undefined;
    return 取物件属性(g, 值, 属性);
  }
  return { 类型, 值 };
}


function 条件操作数(
  g: GameState, 控制器: number, v: 条件值, o?: Obj, item?: StackItem, 事件?: 触发事件,
): { 类型: 字段类型; 值: unknown } | undefined {
  if (v === '你') return { 类型: '玩家', 值: 控制器 };
  if (v === '对手') {
    const 对手 = g.players.find((p) => p.index !== 控制器)?.index;
    return 对手 === undefined ? undefined : { 类型: '玩家', 值: 对手 };
  }
  if (v === '自身') {
    const 自身 = o ?? item?.来源 ?? item?.card;
    return 自身 ? { 类型: '物件', 值: 自身 } : undefined;
  }
  if (v === 'X') {
    return { 类型: '数值', 值: 取值核心(g, 控制器, v, o, 记忆宿主(item) ?? undefined, item?.宣告X, 事件 ?? item?.事件) };
  }
  if (typeof v === 'string') return { 类型: '字符串', 值: v };
  if (typeof v === 'boolean') return { 类型: '布尔', 值: v };
  if (Array.isArray(v)) return { 类型: '字符串集合', 值: v };
  if (v && typeof v === 'object' && '游戏状态' in v && typeof v.游戏状态 === 'string') {
    return 读游戏状态(g, v.游戏状态, v.属性);
  }
  if (v && typeof v === 'object' && '相对' in v && !('属性' in v)) {
    if (!item) return undefined;
    return (解析受方(g, item, (v as { 相对: RecipientRef }).相对)[0] as never) ?? undefined;
  }
  if (v && typeof v === 'object' && '相对' in v && '属性' in v) {
    if (!item) return undefined;
    const t = 解析受方(g, item, (v as { 相对: RecipientRef }).相对)[0];
    if (!t || typeof t !== 'object') return undefined;
    return 取物件属性(g, t, (v as { 属性: 筛选属性 }).属性);
  }
  if (v && typeof v === 'object' && '堆叠项' in v) {
    return 读堆叠项(g, item, v.堆叠项, v.属性);
  }
  if (v && typeof v === 'object' && '事件' in v && typeof v.事件 === 'string') {
    return 读事件字段(g, 事件 ?? item?.事件, v.事件, v.属性 as 筛选属性 | undefined);
  }
  if (v && typeof v === 'object' && '目标' in v) {
    const t = item ? 取目标项(item, (v as { 目标: string }).目标) : undefined;
    if (t === undefined || t === null) return undefined;
    if (typeof t === 'number') return { 类型: '玩家', 值: t };
    if ('堆叠项' in t) return { 类型: '物件', 值: g.stack.find((x) => x.id === t.堆叠项)?.card ?? undefined };
    return { 类型: '物件', 值: t };
  }
  if (v && typeof v === 'object' && '阵地' in v) {
    const t = item ? 解析受方(g, item, (v as { 阵地: RecipientRef }).阵地)[0] : undefined;
    return typeof t === 'object' && t && '阵地' in t ? { 类型: '字符串', 值: t.阵地 } : undefined;
  }
  if (v && typeof v === 'object' && '相对' in v) {
    const ref = (v as { 相对: Record<string, unknown> }).相对;
    const 源 = ref && typeof ref === 'object' && '事件' in ref
      ? (事件 as unknown as Record<string, unknown> | undefined)?.[String((ref as { 事件: unknown }).事件)]
      : undefined;
    if (!源 || typeof 源 !== 'object' || !(源 as Obj).阵地) return undefined;
    const 位 = 相对阵地((源 as Obj).阵地!);
    const 控 = 有效控制器(g, 源 as Obj);
    const 单位 = g.战场.find((x) => x.阵地 === 位 && 有效控制器(g, x) !== 控);
    return 单位 ? { 类型: '物件', 值: 单位 } : undefined;
  }
  if (v && typeof v === 'object' && '操控者' in v) {
    const t = item ? 解析受方(g, item, v.操控者)[0] : undefined;
    if (typeof t === 'number') return { 类型: '玩家', 值: t };
    if (t && typeof t === 'object') return { 类型: '玩家', 值: 有效控制器(g, t) };
    return undefined;
  }
  if (v && typeof v === 'object' && ('player' in v || typeof (v as { 任一对手?: unknown }).任一对手 === 'string')) {
    return { 类型: '数值', 值: 取值核心(g, 控制器, v as Value, o, 记忆宿主(item) ?? undefined, item?.宣告X, 事件 ?? item?.事件) };
  }
  {
    const scope = 求值作用域为(g, 控制器, o, item, 事件);
    const 结果 = 求值(g, scope, v as never);
    if (结果 === undefined) return undefined;
    return { 类型: 结果类型(结果, (v as { 属性?: string }).属性), 值: 结果 };
  }
}

function 取值(g: GameState, 控制器: number, v: Value, o?: Obj, 记忆源?: Obj, 宣告X?: number, 事件?: 触发事件, item?: StackItem): number {
  const r = 条件操作数(g, 控制器, v as unknown as 条件值, o, item, 事件);
  if (!r) return 0;
  return typeof r.值 === 'number' ? r.值 : (Number(r.值 ?? 0) || 0);
}


function 条件物件号(v: unknown): number | undefined {
  if (v && typeof v === 'object' && typeof (v as { uid?: unknown }).uid === 'number') {
    return (v as { uid: number }).uid;
  }
  return undefined;
}


function 关系物件号(v: unknown): number | undefined {
  if (v && typeof v === 'object' && typeof (v as { iid?: unknown }).iid === 'number') {
    return (v as { iid: number }).iid;
  }
  return undefined;
}


function 关系活物件(g: GameState, v: unknown): Obj | undefined {
  if (!v || typeof v !== 'object') return undefined;
  if (是物件快照(v)) return 按uid找当前物件(g, v.uid);
  return typeof (v as { iid?: unknown }).iid === 'number' ? v as Obj : undefined;
}

function 阵地关系成立(g: GameState, 对象: Obj, 锚: Obj, 关系: 物件关系): boolean {
  if (对象.区域 !== '战场' || 锚.区域 !== '战场' || !对象.阵地 || !锚.阵地) return false;
  const 控 = 有效控制器(g, 锚);
  const 自己 = g.players[控]!;
  const 敌 = g.players[(控 + 1) % g.players.length]!;
  const 位 = 锚.阵地;
  let 允许: (Obj | null)[] = [];
  if (关系 === '相对') {
    const 对位 = 相对阵地(位);
    允许 = 对位 ? [敌.阵地[对位]] : [];
  } else if (关系 === '相邻') {
    允许 = 相邻阵地(位).map((x) => 自己.阵地[x]);
  } else {
    允许 = 斜对阵地(位).map((x) => 敌.阵地[x]);
  }
  return 允许.includes(对象);
}


function 关系成立(g: GameState, 对象值: unknown, 关系: 物件关系, 锚值: unknown): boolean {
  const 对象号 = 关系物件号(对象值);
  const 锚号 = 关系物件号(锚值);
  if (对象号 === undefined || 锚号 === undefined) return false;
  switch (关系) {
    case '所附属': {
      const 锚 = 关系活物件(g, 锚值);
      return !!锚 && 锚.附属在 !== undefined && 锚.附属在 === 对象号;
    }
    case '附属于': {
      const 对象 = 关系活物件(g, 对象值);
      return !!对象 && 对象.附属在 !== undefined && 对象.附属在 === 锚号;
    }
    case '所佩带': {
      const 锚 = 关系活物件(g, 锚值);
      return !!锚 && 锚.佩带在 !== undefined && 锚.佩带在 === 对象号;
    }
    case '佩带于': {
      const 对象 = 关系活物件(g, 对象值);
      return !!对象 && 对象.佩带在 !== undefined && 对象.佩带在 === 锚号;
    }
    case '自身': return 对象号 === 锚号;
    case '相对':
    case '相邻':
    case '斜对': {
      const 对象 = 关系活物件(g, 对象值);
      const 锚 = 关系活物件(g, 锚值);
      return !!对象 && !!锚 && 阵地关系成立(g, 对象, 锚, 关系);
    }
    default: return false;
  }
}


function 条件比较(
  左: { 类型: 字段类型; 值: unknown },
  右: { 类型: 字段类型; 值: unknown },
  比较: 筛选比较,
): boolean {
  const l = 左.值, r = 右.值;
  if (l === undefined || r === undefined) return false;
  const 左物 = 条件物件号(l), 右物 = 条件物件号(r);
  if (左物 !== undefined || 右物 !== undefined) {
    if (左物 === undefined || 右物 === undefined) return false;
    if (比较 === '是') return 左物 === 右物;
    if (比较 === '不是') return 左物 !== 右物;
    return false;
  }
  return 比较值(l, 比较, r);
}

function 判断(g: GameState, 控制器: number, c: Condition, o?: Obj, item?: StackItem, 来源?: Obj, 事件?: 触发事件): boolean {
  const 当前事件 = 事件 ?? item?.事件;
  if (Array.isArray(c)) return c.every((x) => 判断(g, 控制器, x, o, item, 来源, 当前事件));
  if ('左' in c) {
    const 左 = 条件操作数(g, 控制器, c.左, o, item, 当前事件);
    const 右 = 条件操作数(g, 控制器, c.右, o, item, 当前事件);
    if (!左 || !右) return false;
    return 条件比较(左, 右, c.比较 ?? '是');
  }
  if ('与' in c) return c.与.every((x) => 判断(g, 控制器, x, o, item, 来源, 当前事件));
  if ('或' in c) return c.或.some((x) => 判断(g, 控制器, x, o, item, 来源, 当前事件));
  if ('非' in c) return !判断(g, 控制器, c.非, o, item, 来源, 当前事件);
    if ('历史' in c) return 发生过(g, o, c.历史, 控制器, 来源 ?? item?.来源 ?? item?.card ?? undefined);
    if ('记忆' in c) {
    const 值 = o?.记忆?.[c.记忆];
    return c.值 === undefined ? 值 !== undefined && 值 !== false : 值 === c.值;
  }
  if ('关系' in c) {
    const 对象 = 条件操作数(g, 控制器, c.对象, o, item, 当前事件);
    const 锚 = 条件操作数(g, 控制器, c.锚, o, item, 当前事件);
    if (!对象 || !锚 || 对象.类型 !== '物件' || 锚.类型 !== '物件') return false;
    return 关系们成立(g, 对象.值 as Obj, c.关系, 锚.值 as Obj);
  }
  function 关系们成立(g: GameState, 对象: Obj, 关系: 物件关系 | 物件关系[], 锚: Obj): boolean {
    return (Array.isArray(关系) ? 关系 : [关系]).some((r) => 关系成立(g, 对象, r, 锚));
  }
    if (!('操作' in c) && '筛选' in c) {
    const 候 = 候选目标内(g, 控制器, {
      目标名: '_', 数量: { 最小: 1, 最大: 1 }, 选择: { 筛选: c.筛选 },
    }, o ?? null, false, 事件角色(g, 当前事件), 记忆宿主(item) ?? undefined);
    return 候.length > 0;
  }
    if ('势力需求' in c) return 满足势力需求(g, 控制器, c.势力需求);
    if ('目标符合' in c) {
    const t = 取目标项(item, c.目标符合.目标);
    if (!t || typeof t === 'number' || '堆叠项' in t) return false;
    return 符合筛选(g, t as Obj, c.目标符合.筛选, 有效特征(g, t as Obj));
  }
    if ('判定牌' in c) {
    const 牌 = item?.判定牌;
    if (!牌) return false;
    const 判 = c.判定牌;
    const 解一项 = (v: unknown): string | number => {
      if (v && typeof v === 'object' && '历史' in (v as Record<string, unknown>)) {
        const r = 取值(g, 控制器, v as Value, o, undefined, undefined, 当前事件);
        return typeof r === 'number' ? r : String(r);
      }
      if (v && typeof v === 'object' && '目标费用' in (v as Record<string, unknown>)) {
        const 名 = String((v as { 目标费用: string }).目标费用);
        const t = 取目标项(item, 名);
        const o2 = t && typeof t === 'object' && !('堆叠项' in t) ? (t as Obj) : undefined;
        if (!o2 || !o2.def) return 0;
        const cv = 牌面费用值(o2.def.打出费用);
        return cv === 'X' ? 0 : cv;
      }
      return typeof v === 'number' ? v : String(v);
    };
    const 值列 = (判.值 === undefined ? [] : (Array.isArray(判.值) ? 判.值 : [判.值])).map(解一项);
    let 实际: (string | number)[] = [];
    if (判.属性 === '类别') 实际 = 牌.def.类别;
    else if (判.属性 === '势力') 实际 = 牌.def.势力 ?? [];
    else 实际 = [判定费用值(g, 牌, 控制器)];
    return 比较值(实际, 判.比较, 值列);
  }
  return false;
}



设置静态条件求值((g, 来源, 条件) =>
  判断(g, 有效控制器(g, 来源), 条件 as Condition, 来源,
    { 来源 } as unknown as StackItem, 来源));

function 代换目标引用(g: GameState, item: StackItem, sel: Selector | undefined): Selector | undefined {
  if (!sel || !sel.筛选) return sel;
  let 改过 = false;
  const 代换节点 = (c: 筛选节点): 筛选节点 => {
    if ('与' in c) return { 与: c.与.map(代换节点) };
    if ('或' in c) return { 或: c.或.map(代换节点) };
    if ('非' in c) return { 非: 代换节点(c.非) };
    if ('历史' in c) return c;       const v = c.值;
    if (!v || typeof v !== 'object' || Array.isArray(v) || !('目标' in v)) return c;
    const t = 取目标项(item, (v as { 目标: string }).目标);
    const 号 = typeof t === 'number' ? t
      : (t && typeof t === 'object' && 'def' in t ? 有效控制器(g, t as Obj) : undefined);
    if (typeof 号 !== 'number') return c;
    改过 = true;
    return { ...c, 值: 号 };
  };
  const 筛 = sel.筛选.map(代换节点);
  return 改过 ? { ...sel, 筛选: 筛 } : sel;
}



export function 模式数组(m: unknown): number[] | undefined {
  if (m === undefined) return undefined;
  if (Array.isArray(m)) return m.filter((x): x is number => typeof x === 'number');
  return typeof m === 'number' ? [m] : undefined;
}

function 目标键(item: StackItem | undefined, 名: string): string {
  return !item || item.当前模式 === undefined ? 名 : item.当前模式 + ':' + 名;
}
function 取目标项(item: StackItem | undefined, 名: string): 目标 | undefined {
  const v = item?.目标槽?.[目标键(item, 名)];
  return (Array.isArray(v) ? v[0] : v) as 目标 | undefined;
}

function 取目标们(item: StackItem | undefined, 名: string): 目标[] {
  const v = item?.目标槽?.[目标键(item, 名)];
  if (v === undefined) return [];
  return (Array.isArray(v) ? v : [v]) as 目标[];
}
function 取步骤目标项(item: StackItem | undefined, 名: string) {
  return item?.步骤目标槽?.[目标键(item, 名)];
}


function 取来源位置(g: GameState, item: StackItem): { 阵地: 阵地 | null; 操控者: number } | null {
  const 当前 = item.来源 ?? item.card;
    if (当前 && 当前.区域 === '战场') return { 阵地: 当前.阵地, 操控者: 有效控制器(g, 当前) };
  const 快 = item.来源快照;
  if (快) return { 阵地: 快.阵地, 操控者: 快.操控者 };
  return null;
}


function 当前牌(g: GameState, x: unknown): Obj | undefined {
  if (!x || typeof x !== 'object' || typeof (x as { uid?: unknown }).uid !== 'number') return undefined;
  if ('sick' in (x as Record<string, unknown>)) return x as Obj;
  return 按uid找当前物件(g, (x as { uid: number }).uid);
}

function 按uid找当前物件(g: GameState, uid: number): Obj | undefined {
  return g.战场.find((x) => x.uid === uid)
    ?? g.stack.map((s) => s.card).find((x): x is Obj => !!x && x.uid === uid)
    ?? g.players.flatMap((pl) => [...pl.hand, ...pl.library, ...pl.graveyard]).find((x) => x.uid === uid)
    ?? g.放逐区.find((x) => x.uid === uid);
}

const 触发元字段 = new Set(['事件', '主体', '条件', '筛选', '筛选来源', '战斗', '回复对象']);


function 事件筛选命中(g: GameState, 触发: Record<string, unknown>, 事件: 触发事件, 控制器: number): boolean {
  for (const [键, 期望] of Object.entries(触发)) {
    if (触发元字段.has(键)) continue;
    const 实际 = (事件 as Record<string, unknown>)[键];
    if (实际 === undefined) return false;
    if (期望 === '你') {
      if (typeof 实际 !== 'number' || 实际 !== 控制器) return false;
    } else if (期望 === '对手') {
      const 对手 = g.players.find((p) => p.index !== 控制器)?.index;
      if (typeof 实际 !== 'number' || 实际 !== 对手) return false;
    } else if (实际 !== 期望) return false;
  }
  return true;
}

function 事件数量(e: 触发事件 | undefined): number {
  return e?.伤害数量 ?? e?.回复数量 ?? e?.抓牌数量 ?? e?.数量 ?? 0;
}

function 事件角色(g: GameState, e: 触发事件 | undefined): Obj | number | undefined {
  if (e?.抓牌玩家 !== undefined) return e.抓牌玩家;
  if (e?.明置角色) {
    const 明 = e.明置角色;
    return 是物件快照(明) ? (按uid找当前物件(g, 明.uid) ?? (明 as unknown as Obj)) : 明;
  }
  if (e?.暗置角色) {
    const 暗 = e.暗置角色;
    return 是物件快照(暗) ? (按uid找当前物件(g, 暗.uid) ?? (暗 as unknown as Obj)) : 暗;
  }
  if (e?.横置角色) return e.横置角色;
  if (e?.进场角色) {
    const 进 = e.进场角色;
    return 是物件快照(进) ? (按uid找当前物件(g, 进.uid) ?? (进 as unknown as Obj)) : 进;
  }
  if (e?.移动角色) return e.移动角色;
  if (e?.目标) return e.目标;
  if (e?.回复玩家 !== undefined) return e.回复玩家;
  if (e?.回复单位) return e.回复单位;
  if (e?.受伤单位) {
    const 伤 = e.受伤单位;
    return 是物件快照(伤) ? (按uid找当前物件(g, 伤.uid) ?? (伤 as unknown as Obj)) : 伤;
  }
  if (e?.受伤玩家 !== undefined) return e.受伤玩家;
  if (e?.攻击者) return e.攻击者;
  if (e?.进入角色) return e.进入角色;
  if (e?.打出玩家 !== undefined) return e.打出玩家;
  if (e?.观星玩家 !== undefined) return e.观星玩家;
  if (e?.弃牌玩家 !== undefined) return e.弃牌玩家;
  if (e?.死亡角色) return 按uid找当前物件(g, e.死亡角色.uid) ?? (e.死亡角色 as unknown as Obj);
  return undefined;
}

function 解析受方(g: GameState, item: StackItem, r: any): (Obj | number)[] {
    if (typeof r === 'string') {
    if (r === '自身') { const 自 = item.来源 ?? item.card; return 自 ? [自] : []; }
    if (r === '你') return [item.操控者];
    if (r === '对手') return g.players.filter((p) => p.index !== item.操控者).map((p) => p.index);
    return [];
  }  if (r && typeof r === 'object' && '游戏状态' in r) {
    const 读 = 读游戏状态(g, r.游戏状态, r.属性);
    if (!读) return [];
    if (读.类型 === '玩家' && typeof 读.值 === 'number') return [读.值];
    if (读.类型 === '物件') return [读.值 as Obj];
    return [];
  }
  if (r && typeof r === 'object' && '堆叠项' in r) {
    const 读 = 读堆叠项(g, item, r.堆叠项, r.属性);
    if (!读) return [];
    const 值们 = Array.isArray(读.值) ? 读.值 : [读.值];
    return 值们.filter((x): x is Obj | number => typeof x === 'number'
      || (!!x && typeof x === 'object' && 'uid' in (x as Record<string, unknown>)));
  }
  if (r && typeof r === 'object' && '相对' in r && !('selectRelation' in r) && !('属性' in r)) {
    const 源 = 解析受方(g, item, (r as { 相对: unknown }).相对)[0];
    if (!源 || typeof 源 !== 'object' || !源.阵地) return [];
    const 位 = 相对阵地(源.阵地);
    const 控 = 有效控制器(g, 源);
    const 单位 = g.战场.find((x) => x.阵地 === 位 && 有效控制器(g, x) !== 控);
    return 单位 ? [单位] : [];
  }
  if (r && typeof r === 'object' && '事件' in r) {
    const 读 = 读事件字段(g, item.事件, r.事件, r.属性);
    if (!读) return [];
    if (读.类型 === '玩家' && typeof 读.值 === 'number') return [读.值];
    if (读.类型 === '物件') return [读.值 as Obj];
    return [];
  }
          if (r.记忆 !== undefined) {
    const v = 读记忆(item, r.记忆);
    if (v === undefined) return [];
    const 出 = Array.isArray(v) ? (v as (number | Obj)[]) : [v as number | Obj];
        if (!r.筛选) return 出;
    return 出.filter((x) => typeof x === 'number'
      || 符合筛选(g, x, r.筛选!, 有效特征(g, x), undefined, 记忆宿主(item) ?? undefined, item.来源 ?? null, item.操控者));
  }
      if (r.selectRelation !== undefined) {
    const 指定 = r.相对 != null
      ? 解析受方(g, item, r.相对).find((x): x is Obj => typeof x !== 'number')
      : undefined;
    if (r.相对 != null && !指定) return [];
    const 信 = 指定
      ? { 阵地: 指定.阵地, 操控者: 有效控制器(g, 指定) }
      : 取来源位置(g, item);
    if (!信 || !信.阵地) return [];
    const 自己 = g.players[信.操控者]!;
    const 敌 = g.players[(信.操控者 + 1) % g.players.length]!;
    const 邻 = r.selectRelation === '相邻';
    const 位 = r.selectRelation === '相对' ? [相对阵地(信.阵地)!]
      : 邻 ? 相邻阵地(信.阵地) : 斜对阵地(信.阵地);
    const 出: Obj[] = [];
    for (const x of 位) { const t = 邻 ? 自己.阵地[x] : 敌.阵地[x]; if (t) 出.push(t); }
    return 出;
  }
  
    if (r.操控者 !== undefined) {
    return 解析受方(g, item, r.操控者)
      .map((x) => (typeof x === 'number' ? x : 有效控制器(g, x)))
      .filter((x): x is number => typeof x === 'number');
  }
  if ('自身' in r && r.自身 !== undefined) {
    const 源 = item.来源 ?? item.card ?? null;
    if (!源) return [];
    const 路 = Array.isArray(r.自身) ? r.自身 : [String(r.自身)];
    const 读 = 读物件路径(g, 源, 路);
    const 值 = 读?.值;
    if (typeof 值 === 'number') return [值];
    return 值 && typeof 值 === 'object' ? [值 as never] : [];
  }
  if (r.目标 !== undefined) {
    const 组 = 取目标们(item, r.目标);
    if (组.length) return 组.filter((x) => !(typeof x === 'object' && x !== null && '堆叠项' in x)) as (Obj | number)[];
    const t = 取目标项(item, r.目标);
        if (t !== undefined && t !== null && !(typeof t === 'object' && '堆叠项' in t)) return [t];
    return [];
  }
        if (r.选 !== undefined) {
    const 列 = (上下文(item).本次选择 ?? []) as (Obj | number | string)[];
    if (r.选.域 === '阵地') return 列 as unknown as (Obj | number)[];
    return 列.filter((x): x is Obj | number => typeof x !== 'string');
  }
  if (r.selectAll) {
        const 条件 = 代换目标引用(g, item, r.selectAll)?.筛选 ?? [];
    const 种 = 条件.find((c): c is 筛选条件 => '属性' in c && String(c.属性) === '种类');
    const 种值 = 种 ? (Array.isArray(种.值) ? 种.值 : [种.值]) : [];
    const 信 = 取来源位置(g, item);
    const 下 = { g, 控制器: item.操控者, item, 锚: item.来源 ?? item.card ?? null, 触发受方: 事件角色(g, item.事件), 记忆源: 记忆宿主(item) ?? undefined, 锚阵地: 信?.阵地, 锚操控者: 信?.操控者 };
    const 全 = 种值.includes('玩家') || 条件.some((c) => '属性' in c && c.属性 === '玩家')
      ? 玩家候选(g, item.操控者, 条件)
      : 物件候选(g, 下, 条件);
    return r.个数 === undefined ? 全 : 全.slice(0, r.个数);
  }
  if (r.随机取) {
        const 条件 = 代换目标引用(g, item, r.随机取)?.筛选 ?? [];
    const 种 = 条件.find((c): c is 筛选条件 => '属性' in c && String(c.属性) === '种类');
    const 种值 = 种 ? (Array.isArray(种.值) ? 种.值 : [种.值]) : [];
    const 下 = { 控制器: item.操控者, item, 锚: item.来源 ?? item.card ?? null, 触发受方: 事件角色(g, item.事件), 记忆源: 记忆宿主(item) ?? undefined };
    const 池 = 种值.includes('玩家') || 条件.some((c) => '属性' in c && c.属性 === '玩家')
      ? 玩家候选(g, item.操控者, 条件)
      : 物件候选(g, 下, 条件);
    const n = r.个数 ?? 1;
    if (池.length <= n) return 池;
    const 剩 = [...池], 抽: (Obj | number)[] = [];
    for (let i = 0; i < n; i++) 抽.push(...剩.splice(Math.floor(g.随机源() * 剩.length), 1));
    return 抽;
  }
  return [];
}


function 解析玩家们(g: GameState, item: StackItem, r: 玩家指向 | undefined): number[] {
  if (r === undefined || r === '你') return [item.操控者];
  if (typeof r === 'number') return [r];
  return 解析受方(g, item, r).filter((x): x is number => typeof x === 'number');
}


function 记忆宿主(item: StackItem | null | undefined): Obj | null { return item?.来源 ?? item?.card ?? null; }

function 读记忆(item: StackItem | null, 键: string): unknown {
  if (!item) return undefined;
  if (item.记忆 && 键 in item.记忆) return item.记忆[键];
  const 宿主 = 记忆宿主(item);
    return 宿主 ? 宿主.记忆[键] : item.记忆?.[键];
}

function 存记忆(g: GameState, item: StackItem, 键: string, 值: unknown): void {
  const 宿主 = 记忆宿主(item);
  if (宿主) { 写记忆(g, 宿主, 键, 值); return; }
  (item.记忆 ??= {})[键] = 值;
}
  
  function 取物件数值(g: GameState, o: Obj, 取: '武力' | '体力上限' | '打出费用' | '费用值' | '伤害'): number {
    const d = o.def;
    if (取 === '武力') return 武力(g, o);
    if (取 === '体力上限') return 体力上限(g, o);
    if (取 === '打出费用') return typeof d.打出费用 === 'number' ? d.打出费用 : 0;
    if (取 === '费用值') { const v = 牌面费用值(d.打出费用); return v === 'X' ? 0 : v; }
    return 当前伤害(g, o);
  }
  
  function 写到记忆(g: GameState, item: StackItem | null, 规格: 记到规格 | undefined, 产物: unknown, 默认运算: '设为' | '追加' = '设为'): void {
    if (规格 === undefined) return;
    const 键 = typeof 规格 === 'string' ? 规格 : 规格.键;
    const 取 = typeof 规格 === 'string' ? undefined : 规格.取;
    const 运算 = typeof 规格 === 'string' ? 默认运算 : (规格.运算 ?? 默认运算);
    const 存到 = typeof 规格 === 'string' ? undefined : 规格.存到;
    if (存到 === '受方') {
      const 受方们 = (Array.isArray(产物) ? 产物 : [产物])
        .filter((x): x is Obj => !!x && typeof x === 'object' && 'def' in (x as object));
      for (const o of 受方们) {
        let 单值: unknown = 取 === '数量' ? 1 : 取 === '玩家号' ? 0 : 取 ? 取物件数值(g, o, 取 as '武力') : true;
        if (运算 === '追加') {
          const 旧 = o.记忆[键];
          const 列 = Array.isArray(旧) ? [...旧] : (旧 === undefined ? [] : [旧]);
          列.push(单值);
          写记忆(g, o, 键, 列);
          continue;
        }
        if (运算 === '加上' || 运算 === '减去' || 运算 === '乘') {
          const n = Number(单值 ?? 0);
          const 旧 = 运算 === '乘' ? Number(o.记忆[键] ?? 1) : Number(o.记忆[键] ?? 0);
          单值 = 运算 === '加上' ? 旧 + n : 运算 === '减去' ? 旧 - n : 旧 * n;
        }
        写记忆(g, o, 键, 单值);
      }
      return;
    }
    if (!item) return;
    let 值 = 产物;
    if (取 === '数量') {
      值 = Array.isArray(产物) ? 产物.length : (产物 === undefined || 产物 === null ? 0 : 1);
    } else if (取 === '玩家号') {
      const 数 = (Array.isArray(产物) ? 产物 : [产物]).filter((x): x is number => typeof x === 'number');
      值 = 数.length === 1 ? 数[0] : 数;
    } else if (取) {
      const 列 = (Array.isArray(产物) ? 产物 : [产物]).filter((x): x is Obj => !!x && typeof x === 'object' && 'def' in (x as object));
      const 数 = 列.map((o) => 取物件数值(g, o, 取 as '武力'));
      值 = 数.length === 1 ? 数[0] : 数;
    }
    if (运算 === '追加') {
      const 旧 = 读记忆(item, 键);
      const 列 = Array.isArray(旧) ? [...旧] : (旧 === undefined ? [] : [旧]);
      for (const x of (Array.isArray(值) ? 值 : [值])) if (x !== undefined) 列.push(x);
      存记忆(g, item, 键, 列);
    } else if (运算 === '加上' || 运算 === '减去' || 运算 === '乘') {
      const n = Number(Array.isArray(值) ? 值[0] : (值 ?? 0));
      const 旧 = 运算 === '乘' ? Number(读记忆(item, 键) ?? 1) : Number(读记忆(item, 键) ?? 0);
      const 新 = 运算 === '加上' ? 旧 + n : 运算 === '减去' ? 旧 - n : 旧 * n;
      存记忆(g, item, 键, 新);
    } else 存记忆(g, item, 键, 值);
  }



interface 伤害条目 { 目标: Obj | number; 数量: number; 来源: Obj | null;  战斗伤害?: boolean; 不能被防止?: boolean; 射击伤害?: boolean }   

function 是关键词替代(x: 替代项): x is 关键词替代 {
  return '名称' in x;
}


function 事件字段规则匹配(
  g: GameState,
  规则: { 事件: 事件名; [字段: string]: unknown },
  事件名: 事件名,
  事件数据: 触发事件,
  源: Obj | null,
  控制器: number,
  受方: Obj | number,
): boolean {
  const { 事件: 注意, ...字段 } = 规则;
  if (注意 !== 事件名) return false;
  if (Object.keys(字段).length > 0) {
    const 触发 = { 事件: 事件名, ...字段 } as unknown as Trigger;
    const 匹配源 = (源 ?? (typeof 受方 === 'object' ? 受方 : null)) as Obj;
    if (!触发匹配(g, 触发, 事件数据, 匹配源, 控制器)) return false;
  }
  return true;
}


function 事件替代字段匹配(
  g: GameState,
  r: ReplacementSpec,
  事件名: 事件名,
  事件数据: 触发事件,
  源: Obj | null,
  控制器: number,
  受方: Obj | number,
): boolean {
  return 事件字段规则匹配(g, r.替代, 事件名, 事件数据, 源, 控制器, 受方);
}


interface 关键词替代处理器 {
  事件: 事件名[];
  处理: (g: GameState, 事件数据: 触发事件, 名称: string, 数值: number, 来源: Obj | null, 控制器: number) => '继续' | '取消';
}

const 关键词替代处理表: Record<string, 关键词替代处理器> = {
    弘援: {
    事件: ['进战场'],
    处理: (g, 事件数据, _名, _n, 来源) => {
      事件数据.进场位置 = '阵地外';
      记录(g, (来源?.def.全名 ?? '牌'), ' 的弘援：改为在阵地外进场');
      return '继续';
    },
  },
    舍身: {
    事件: ['对玩家造成伤害'],
    处理: (g, 事件数据, _名, _n, 来源) => {
      const 玩家 = 事件数据.受伤玩家;
      if (!来源 || typeof 玩家 !== 'number' || 有效控制器(g, 来源) !== 玩家 || !事件数据.战斗伤害) return '继续';
      事件数据.受伤单位 = 来源;
      delete 事件数据.受伤玩家;
      事件数据.事件 = '对单位造成伤害';
      事件数据.不能被防止 = true;
      记录(g, '舍身（702.23b）：', 玩家名(g.players[玩家]), ' 的 ', 来源.def.全名, ' 替他承受伤害');
      return '继续';
    },
  },
};


function 造防止候选(
  g: GameState,
  项: 防止项,
  事件名: 事件名,
  事件数据: 触发事件,
  源: Obj | null,
  控制器: number,
  受方: Obj | number,
  说明: string,
  消耗?: (实际: number) => void,
): 事件替代候选 | null {
  if ('名称' in 项) {
    const 关 = 项 as 关键词替代;
    if (关.名称 !== '坚韧') return null;
    if (事件名 === '对玩家造成伤害') return null;
    if (事件数据.受伤单位 !== 源) return null;
    const 数值 = typeof 关.数值 === 'number' ? 关.数值 : (关.数值 !== undefined ? 取值(g, 控制器, 关.数值, 源 ?? undefined) : 0);
    return {
      类型: '防止', 键: '防止#坚韧#' + (源?.iid ?? '玩家') + '#' + 说明,
      持有者: 源, 控制器, 时间印记: 源?.时间印记 ?? 0,
      说明, 名称: '坚韧', 数值, 方式: '每次', 点数: 数值,
    };
  }
  const { 事件: 注, 点数: 防点, 方式: 防式, 条件: 防条, ...字段 } = 项;
  if (!事件字段规则匹配(g, { 事件: 注, ...字段 }, 事件名, 事件数据, 源, 控制器, 受方)) return null;
  if (防条 && !判断(g, 控制器, 防条, 源 ?? undefined)) return null;
  return {
    类型: '防止', 键: '防止#' + (源?.iid ?? '持续') + '#' + 说明,
    持有者: 源, 控制器, 时间印记: 源?.时间印记 ?? 0,
    说明, 防止: 项, 方式: 防式 ?? '每次', 点数: 防点 ?? 0, 消耗,
  };
}


interface 事件替代候选 {
  类型: '描述' | '关键词' | '防止';
  键: string;
  持有者: Obj | null;
  控制器: number;
  时间印记: number;
  说明: string;
  规格?: ReplacementSpec;
  名称?: string;
  数值?: number;
  防止?: 防止效应;
  方式?: 防止效应['方式'];
  点数?: number;
  消耗?: (实际: number) => void;
}


function 收集事件替代(
  g: GameState,
  事件名: 事件名,
  事件数据: 触发事件,
  受方: Obj | number,
  额外源?: Obj,
  实际来源: Obj | null = null,
): 事件替代候选[] {
  const out: 事件替代候选[] = [];
  const 扫源 = (源: Obj): void => {
    if (!有规则叙述(g, 源)) return;
    const 控 = 有效控制器(g, 源);
    for (const ab of 有效能力列表(g, 源) as StaticAbility[]) {
      if (ab.种类 !== '静止式') continue;
      if (ab.条件 && !判断(g, 控, ab.条件, 源)) continue;
      for (const r of ab.替代 ?? []) {
        if (是关键词替代(r)) {
          if (r.名称 === '坚韧') continue;
          const 处 = 关键词替代处理表[r.名称];
          if (!处 || !处.事件.includes(事件名)) continue;
          if (r.名称 === '坚韧' && (事件名 === '对玩家造成伤害' || 事件数据.受伤单位 !== 源)) continue;
          if (r.名称 === '弘援' && 事件数据.进场角色 !== 源) continue;
          if (r.名称 === '舍身' && (事件名 !== '对玩家造成伤害' || 事件数据.受伤玩家 !== 有效控制器(g, 源) || !事件数据.战斗伤害)) continue;
          const 数值 = typeof r.数值 === 'number' ? r.数值 : (r.数值 !== undefined ? 取值(g, 控, r.数值, 源) : 0);
          out.push({
            类型: '关键词', 键: '关键词替代#' + 源.iid + '#' + r.名称 + '#' + out.length,
            持有者: 源, 控制器: 控, 时间印记: 源.时间印记,
            说明: 源.def.全名 + ' 的' + r.名称, 名称: r.名称, 数值,
          });
          continue;
        }
        if (!r.应用?.length && !r.略过) continue;
        if (r.条件 && !判断(g, 控, r.条件, typeof 受方 === 'object' ? 受方 : undefined, undefined, 源, 事件数据)) continue;
        if (!事件替代字段匹配(g, r, 事件名, 事件数据, 源, 控, 受方)) continue;
        out.push({
          类型: '描述',
          键: '静止替代#' + 源.iid + '#' + out.length,
          规格: r,
          持有者: 源,
          控制器: 控,
          时间印记: 源.时间印记,
          说明: r.说明 ?? (源.def.全名 + ' 的替代性效应'),
        });
      }
      for (const r of ab.防止 ?? []) {
        const 候选 = 造防止候选(g, r, 事件名, 事件数据, 源, 控, 受方, 源.def.全名 + ' 的防止性效应');
        if (候选) {
          候选.键 += '#' + out.length;
          out.push(候选);
        }
      }
    }
  };
  for (const 源 of g.战场) 扫源(源);
    if (额外源 && !g.战场.includes(额外源)) 扫源(额外源);
    if (事件名 === '对单位造成伤害' && typeof 受方 === 'object') {
    const n = 词值合计(g, 受方, '坚韧');
    if (n > 0) out.push({
      类型: '防止', 键: '单位坚韧#' + 受方.iid,
      持有者: 受方, 控制器: 有效控制器(g, 受方), 时间印记: 受方.时间印记,
      说明: 受方.def.全名 + ' 的坚韧', 名称: '坚韧', 数值: n,
      方式: '每次', 点数: n,
    });
  }
  if (事件名 === '对玩家造成伤害' && typeof 受方 === 'number') {
    const n = 词值玩家(g, 受方, '坚韧');
    if (n > 0) out.push({
      类型: '防止', 键: '玩家坚韧#' + 受方,
      持有者: null, 控制器: 受方, 时间印记: 0,
      说明: g.players[受方]!.name + ' 的坚韧', 名称: '坚韧', 数值: n,
      方式: '每次', 点数: n,
    });
  }
    for (const c of g.连续效应) {
    const rs = c.载荷.替代;
    const fs = c.载荷.防止;
    if (!rs && !fs) continue;
    if (c.条件 && !判断(g, c.控制器, c.条件 as Condition, c.来源 ?? undefined, undefined, c.来源 ?? undefined)) continue;
    const 受方判断 = (o: Obj): boolean => {
      if (c.指定 !== undefined) return o.iid === c.指定;
      if (c.受锁定) return c.受锁定.includes(o.iid);
      if (c.范围) return 符合选择器(g, o, c.范围, c.来源, c.控制器, 有效特征(g, o));
      return o === c.来源;
    };
    const 匹配源 = (c.指定 !== undefined ? g.战场.find((x) => x.iid === c.指定) : undefined)
      ?? (typeof 受方 === 'object' ? 受方 : undefined)
      ?? c.来源;
    if (rs) {
      for (const [i, r] of (Array.isArray(rs) ? rs : [rs]).entries()) {
        if (!r.应用?.length && !r.略过) continue;
        if (r.条件 && !判断(g, c.控制器, r.条件, typeof 受方 === 'object' ? 受方 : undefined, undefined, c.来源 ?? undefined, 事件数据)) continue;
        if (!事件替代字段匹配(g, r, 事件名, 事件数据, 匹配源, c.控制器, 受方)) continue;
      if (typeof 受方 === 'object' && 受方 && !受方判断(受方)) continue;
      if (typeof 受方 !== 'object' && 匹配源 && !受方判断(匹配源)) continue;
        out.push({
          类型: '描述',
          键: '持续替代#' + c.id + '#' + i,
          规格: r,
          持有者: c.来源,
          控制器: c.控制器,
          时间印记: c.时间印记,
          说明: r.说明 ?? '持续性的替代性效应',
        });
      }
    }
    if (fs) {
      for (const [i, r] of (Array.isArray(fs) ? fs : [fs]).entries()) {
        const 受 = typeof 受方 === 'object' ? 受方 : 匹配源;
        const 已用 = 受 && c.已用?.includes(受.iid);
        if (已用) continue;
        const 项 = '名称' in r ? null : r as 防止效应;
        const 是护盾 = !!项 && (项.方式 === '护盾' || 项.方式 === '属性护盾');
        const 剩余 = 是护盾 && 受 ? (c.防止剩余?.[受.iid] ?? 项!.点数 ?? 0) : undefined;
        if (是护盾 && 剩余 !== undefined && 剩余 <= 0) continue;
        const 消耗 = (实际: number) => {
          if (!受) return;
          if (是护盾 && 剩余 !== undefined) {
            const 后 = Math.max(0, 剩余 - 实际);
            c.防止剩余 ??= {};
            c.防止剩余[受.iid] = 后;
            if (后 > 0) return;
          }
          c.已用 ??= [];
          if (!c.已用.includes(受.iid)) c.已用.push(受.iid);
        };
        const 候选 = 造防止候选(g, r, 事件名, 事件数据, 匹配源, c.控制器, 受方, '持续性的防止性效应', 消耗);
        if (候选) {
          候选.键 += '#' + c.id + '#' + i;
          if (是护盾 && 剩余 !== undefined) 候选.点数 = 剩余;
          out.push(候选);
        }
      }
    }
  }
  return out.sort((x, y) => x.时间印记 - y.时间印记);
}

type 伤害数量步骤 = Extract<ResolveStep, { 操作: '伤害数量' }>;

function 执行伤害数量(g: GameState, 事件数据: 触发事件, 步: 伤害数量步骤, 说明?: string): void {
  const 前 = Number(事件数据.伤害数量 ?? 0);
  const 后 = 步.运算 === '加' ? 前 + 步.值
    : 步.运算 === '减' ? 前 - 步.值
    : 步.运算 === '乘' ? 前 * 步.值 : 步.值;
  事件数据.伤害数量 = Math.max(0, 后);
  记录(g, (说明 ?? '伤害替代'), '：伤害数量 ', 前, ' → ', 事件数据.伤害数量);
}

const 专属操作名 = new Set(['伤害数量']);


function* 执行替代应用G(
  g: GameState,
  事件名: 事件名,
  r: ReplacementSpec,
  源: Obj | null,
  控制器: number,
  事件数据: 触发事件,
  原事件: () => void,
  后步表: { 假项: StackItem; 步: ResolveStep }[],
): Generator<请求, '放行' | '取消', Action | null> {
  const 假项: StackItem = {
    id: g.nextStackId++,
    种类: '触发式',
    标签: r.说明 ?? '替代性效应',
    操控者: 控制器,
    来源: 源,
    card: null,
    目标: [],
    目标槽: {},
    steps: r.应用 ?? [],
    事件: 事件数据,
  };
  // 616.1f：原事件不在这里执行。应用序列里的 原事件 只是“放行”标记，
  // 所有适用替代效应按顺序改完事件之后，由管线统一执行一次原事件。
  // 标记之后的应用步骤（原事件后横置/给进场单位加武力等）留到原事件发生后再做。
  求值作用域栈.push({ 事件: 事件数据, 项: 假项, 控制器, 解析受方: (ref) => 解析受方(g, 假项 as never, ref as never) });
  try {
  let 允许原事件 = false;
  const 是伤害事件 = 事件名 === '对单位造成伤害' || 事件名 === '对玩家造成伤害';
  for (const 步 of r.应用 ?? []) {
    if (步.操作 === '原事件') {
      允许原事件 = true;
      continue;
    }
    if (是伤害事件 && 步.操作 === '伤害数量') {
      执行伤害数量(g, 事件数据, 步, r.说明);
      continue;
    }
    if (专属操作名.has(步.操作)) {
      记录(g, '“', 步.操作, '”不是 ', 事件名, ' 事件的操作，忽略');
      continue;
    }
    if (允许原事件) 后步表.push({ 假项, 步 });
    else yield* 执行一步G(g, 假项, 步);
  }
  return 允许原事件 ? '放行' : '取消';
  } finally {
    求值作用域栈.pop();
  }
}


export class 需替代选择 extends Error {}


type 替代询问 = (候选: { 键: string; 说明: string }[]) => string | null;


function* 处理事件替代G(
  g: GameState,
  事件名: 事件名,
  事件数据: 触发事件,
  受方: Obj | number,
  源: Obj | null,
  原事件: () => void,
  额外源?: Obj,
  实际来源: Obj | null = null,
  首选序?: string[],
  询问?: 替代询问,
): Generator<请求, boolean, Action | null> {
  const 排序 = (列: 事件替代候选[]): 事件替代候选[] => {
    const 阶段 = (x: 事件替代候选): number => x.类型 === '防止' ? 0
      : (x.持有者 !== null && typeof 受方 === 'object' && x.持有者 === 受方) ? 1
      : x.类型 === '描述' && x.规格 ? 替代阶段(x.规格) : 5;
    return [...列].sort((a, b) => {
      const 阶段差 = 阶段(a) - 阶段(b);
      if (阶段差 !== 0) return 阶段差;
      const ai = 首选序?.indexOf(a.键) ?? -1;
      const bi = 首选序?.indexOf(b.键) ?? -1;
      if (ai !== bi) return (ai < 0 ? 1e9 : ai) - (bi < 0 ? 1e9 : bi);
      const 优 = (x: 事件替代候选): number => (x.控制器 === g.active ? 0 : 1);
      const 优先差 = 优(a) - 优(b);
      if (优先差 !== 0) return 优先差;
      return a.时间印记 - b.时间印记;
    });
  };
  const 已用 = new Set<string>();
  let 允许原事件 = false;
  const 后步表: { 假项: StackItem; 步: ResolveStep }[] = [];
  const 阶段值 = (x: 事件替代候选): number => x.类型 === '防止' ? 0
    : (x.持有者 !== null && typeof 受方 === 'object' && x.持有者 === 受方) ? 1
    : x.类型 === '描述' && x.规格 ? 替代阶段(x.规格) : 5;
  function* 问一次G(剩: 事件替代候选[]): Generator<请求, void, Action | null> {
    if (!剩.length) return;
    const 最低 = Math.min(...剩.map(阶段值));
    const 同档 = 剩.filter((x) => 阶段值(x) === 最低);
    if (同档.length <= 1) return;
    const 选者 = typeof 受方 === 'number' ? 受方 : 有效控制器(g, 受方);
    void 询问;
    const 答 = yield { 玩家: 选者, 时机: { 允许打领土: false, 允许通常时机: false } as 时机选项, 步骤: '616.1',
      决定: { 类型: '选', 选什么: '选项', 玩家: 选者, 数量: { 最小: 1, 最大: 1 },
        标签: '616.1：选择先应用的替代/防止效应',
        候选: 同档.map((x) => ({ 键: x.键, 名称: x.说明 })) } } as unknown as 请求;
    const 选 = 答 && 答.种类 === '决定' && Array.isArray(答.选) && typeof 答.选[0] === 'string'
      ? 答.选[0] as string : 同档[0]!.键;
    首选序 = [选, ...(首选序 ?? []).filter((x) => x !== 选)];
    候选 = 排序(候选);
  }
  let 候选 = 排序(收集事件替代(g, 事件名, 事件数据, 受方, 额外源, 实际来源));
  if (候选.length === 0) {
    原事件();
    return false;
  }
  for (;;) {
    const 剩 = 候选.filter((x) => !已用.has(x.键));
    if (!剩.length) break;
    yield* 问一次G(剩);
    const 选 = 排序(剩)[0]!;
    已用.add(选.键);
    if (候选.length > 1) {
      记录(g, '616.1：', 候选.map((x) => x.说明).join('、'), ' 都适用；先应用「', 选.说明, '」');
    }
    if (选.类型 === '防止') {
      const 前 = Number(事件数据.伤害数量 ?? 0);
      const 方式 = 选.方式 ?? '每次';
      const 不能防 = 事件数据.不能被防止 === true;
      let 实际 = 0;
      if (!不能防 && 前 > 0) {
        实际 = 方式 === '全部' || 方式 === '下一次'
          ? 前
          : Math.min(前, Math.max(0, 选.点数 ?? 0));
        事件数据.伤害数量 = 方式 === '下一次' ? 0 : Math.max(0, 前 - 实际);
      }
      记录(g, 选.说明, (不能防
        ? '：不能被防止，防止 0 点'
        : '：防止 ' + 实际 + ' 点（剩 ' + Number(事件数据.伤害数量 ?? 0) + '）'));
      if (实际 > 0) 选.消耗?.(实际);
      if (Number(事件数据.伤害数量 ?? 0) <= 0 && (方式 === '全部' || 方式 === '下一次')) return true;
      const 当前事件名 = (事件数据.事件 as 事件名 | undefined) ?? 事件名;
      候选 = 排序(收集事件替代(g, 当前事件名, 事件数据, 受方, 额外源, 实际来源)
        .filter((x) => !已用.has(x.键)));
      continue;
    }
    if (选.类型 === '关键词') {
      const 处 = 选.名称 ? 关键词替代处理表[选.名称] : undefined;
      if (!处) return true;
      const 结果 = 处.处理(g, 事件数据, 选.名称!, 选.数值 ?? 0, 选.持有者, 选.控制器);
      if (结果 === '取消') return true;
      允许原事件 = true;
            const 当前事件名 = (事件数据.事件 as 事件名 | undefined) ?? 事件名;
      候选 = 排序(收集事件替代(g, 当前事件名, 事件数据, 受方, 额外源, 实际来源)
        .filter((x) => !已用.has(x.键)));
      continue;
    }
    if (选.规格!.略过) {
      记录(g, 选.说明, '：略过这个事件');
      return true;
    }
    const 结果 = yield* 执行替代应用G(g, (事件数据.事件 as 事件名 | undefined) ?? 事件名, 选.规格!, 选.持有者 ?? 源, 选.控制器, 事件数据, 原事件, 后步表);
    if (结果 === '取消') {
      记录(g, 选.说明, '：事件被替代');
      return true;
    }
    允许原事件 = true;
    候选 = 排序(收集事件替代(g, (事件数据.事件 as 事件名 | undefined) ?? 事件名, 事件数据, 受方, 额外源, 实际来源)
      .filter((x) => !已用.has(x.键)));
  }
  // 616.1f：所有适用替代效应按顺序应用完后，原事件发生一次。
  if (允许原事件) 原事件();
  for (const x of 后步表) yield* 执行一步G(g, x.假项, x.步);
  return true;
}



function 剩余替代候选(g: GameState, 事件名: 事件名, 事件数据: 触发事件, 受方: Obj | number, 源: Obj | null, 已: string[]): { 键: string; 说明: string }[] {
  const 全 = 收集事件替代(g, 事件名, 事件数据, 受方, undefined, 源)
    .filter((x) => !已.includes(x.键))
    .map((x) => ({ 键: x.键, 说明: x.说明, 阶段: x.类型 === '防止' ? 0 : x.类型 === '描述' && x.规格 ? 替代阶段(x.规格) : 5 }));
  if (!全.length) return [];
  const 最低 = Math.min(...全.map((x) => x.阶段));
  return 全.filter((x) => x.阶段 === 最低).map((x) => ({ 键: x.键, 说明: x.说明 }));
}


function 剩余伤害替代全(g: GameState, 条目: 伤害条目, 已: string[]): { 键: string; 说明: string }[] {
  const 事件名: 事件名 = typeof 条目.目标 === 'number' ? '对玩家造成伤害' : '对单位造成伤害';
  return 剩余替代候选(g, 事件名, {
    事件: 事件名,
    ...(typeof 条目.目标 === 'number' ? { 受伤玩家: 条目.目标 } : { 受伤单位: 条目.目标 }),
    伤害数量: 条目.数量,
    伤害来源: 条目.来源 ?? undefined,
    战斗伤害: !!条目.战斗伤害,
  }, 条目.目标, 条目.来源, 已);
}






function* 询问伤害替代G(g: GameState, 条目: 伤害条目): Generator<请求, string[], Action | null> {
  const 序: string[] = [];
  for (;;) {
    const 剩 = 剩余伤害替代全(g, 条目, 序);
    if (剩.length <= 1) return 序;
    const 选者 = typeof 条目.目标 === 'number' ? 条目.目标 : 有效控制器(g, 条目.目标);
    const 答 = yield { 玩家: 选者, 时机: 战斗时机, 步骤: '结算伤害步骤',
      决定: { 类型: '选', 选什么: '选项', 标签: '616.1：选择先应用的伤害替代/防止效应（剩余 ' + 剩.length + '）',
        玩家: 选者, 数量: { 最小: 1, 最大: 1 },
        候选: 剩.map((x) => ({ 键: x.键, 名称: x.说明 })) } } as unknown as 请求;
    if (!(答 && 答.种类 === '决定' && Array.isArray(答.选) && typeof 答.选[0] === 'string')) return 序;
    if (!序.includes(答.选[0] as string)) 序.push(答.选[0] as string);
  }
}




function 伤害规则匹配(g: GameState, m: 伤害匹配 | undefined, 源: Obj, 受方: Obj | number,
  战斗伤害: boolean | undefined, 锚: Obj | null, 锚控?: number, 射击伤害?: boolean): boolean {
  if (m?.伤害类型 === '战斗' && !战斗伤害) return false;
  if (m?.伤害类型 === '非战斗' && 战斗伤害) return false;
  if (m?.射击伤害 !== undefined && !!射击伤害 !== m.射击伤害) return false;
  const 控 = 锚控 ?? 有效控制器(g, 源);
  const 命中 = (sel: Selector | undefined, o: Obj | number): boolean => {
    if (!sel) return true;
    if (typeof o === 'number') return false;
    return 符合选择器(g, o, sel, 锚, 控, 有效特征(g, o));
  };
  if (m?.来源 === '自身') { if (源 !== 锚) return false; }
  else if (m?.来源 && !命中(m.来源, 源)) return false;
  if (m?.受方 === '自身') { if (受方 !== 锚) return false; }
  else if (m?.受方 && !命中(m.受方, 受方)) return false;
  return true;
}


function 有不能防止的战斗伤害(g: GameState, 源: Obj | null, 受方: Obj | number, 战斗伤害: boolean | undefined, 射击伤害?: boolean): boolean {
  if (!源) return false;
  const 能力们 = [...((源.def.能力?.能力 ?? []) as StaticAbility[]), ...(计算特征(g, 源).获得能力 as StaticAbility[])];
  for (const ab of 能力们) {
    if (ab.种类 !== '静止式') continue;
    for (const e of ab.规则 ?? []) {
      if (e.作用点 !== '伤害性质' || !e.修饰.增加性质.includes('不能被防止')) continue;
      if (e.条件 && !判断(g, 有效控制器(g, 源), e.条件, 源)) continue;
      if (伤害规则匹配(g, e.匹配, 源, 受方, 战斗伤害, 源, undefined, 射击伤害)) return true;
    }
  }
  for (const c of g.连续效应) {
    const 规则们 = c.载荷.规则 ? (Array.isArray(c.载荷.规则) ? c.载荷.规则 : [c.载荷.规则]) : [];
    for (const e of 规则们) {
    if (e.类别 === '规则修改' && e.作用点 === '伤害性质' && e.修饰.增加性质.includes('不能被防止')) {
      const 锚 = c.来源 ?? null;
      if (e.条件 && !判断(g, c.控制器, e.条件, 锚 ?? undefined)) continue;
      if (伤害规则匹配(g, e.匹配, 源, 受方, 战斗伤害, 锚, c.控制器, 射击伤害)) return true;
    }
    }
  }
    for (const o of g.战场) {
    if (!有规则叙述(g, o)) continue;
    const 控 = 有效控制器(g, o);
    for (const ab of ((o.def.能力?.能力 ?? []) as StaticAbility[])) {
      if (ab.种类 !== '静止式') continue;
      if (ab.条件 && !判断(g, 控, ab.条件, o)) continue;
      for (const e of ab.规则 ?? []) {
        if (e.作用点 !== '伤害性质' || !e.修饰.增加性质.includes('不能被防止')) continue;
        if (e.条件 && !判断(g, 控, e.条件, o)) continue;
        if (伤害规则匹配(g, e.匹配, 源, 受方, 战斗伤害, o, 控, 射击伤害)) return true;
      }
    }
  }
  return false;
}


function* 执行伤害条目G(
  g: GameState,
  r: { 目标: Obj | number; 数量: number; 来源?: Obj | null; 战斗伤害?: boolean; 不能被防止?: boolean; 射击伤害?: boolean },
  来源: Obj | null,
  首选序?: string[],
  产生方式?: 伤害产生方式,
) : Generator<请求, { 目标: Obj | number; 数量: number; 来源: Obj | null }, Action | null> {
  const 事件名: 事件名 = typeof r.目标 === 'number' ? '对玩家造成伤害' : '对单位造成伤害';
  const 事件数据: 触发事件 = {
    事件: 事件名,
    ...(typeof r.目标 === 'number' ? { 受伤玩家: r.目标 } : { 受伤单位: r.目标 }),
    伤害数量: r.数量,
    伤害来源: (r.来源 ?? 来源) ?? undefined,
    战斗伤害: !!r.战斗伤害,
    射击伤害: !!r.射击伤害,
  };
  let 结果: { 目标: Obj | number; 数量: number; 来源: Obj | null } =
    { 目标: r.目标, 数量: 0, 来源: r.来源 ?? 来源 };
  let 原发生 = false;
  yield* 处理事件替代G(g, 事件名, 事件数据, r.目标, r.来源 ?? 来源, () => {
    原发生 = true;
    const 改后 = {
      ...r,
      目标: (事件数据.受伤单位 ?? 事件数据.受伤玩家 ?? r.目标) as Obj | number,
      数量: Number(事件数据.伤害数量 ?? r.数量),
      ...(事件数据.不能被防止 ? { 不能被防止: true } : {}),
    };
    结果 = 伤害条目原(g, 改后, 来源, 产生方式, 事件数据);
  }, undefined, r.来源 ?? 来源, 首选序);
    if (!原发生) return 结果;
  return 结果;
}


function 伤害条目原(
  g: GameState,
  r: { 目标: Obj | number; 数量: number; 来源?: Obj | null; 战斗伤害?: boolean; 不能被防止?: boolean; 射击伤害?: boolean },
  来源: Obj | null,
  产生方式?: 伤害产生方式,
  事件数据?: 触发事件,
): { 目标: Obj | number; 数量: number; 来源: Obj | null } {
      const 源 = r.来源 ?? 来源;
    const 不能防 = r.不能被防止 === true
    || 有不能防止的战斗伤害(g, 源, r.目标, r.战斗伤害, r.射击伤害);
  {
    const 被抵抗 = !不能防 && (typeof r.目标 === 'number'
      ? 玩家抵抗挡得住目标(g, r.目标, 源)
      : 抵抗挡住伤害(g, r.目标, 源));
    if (被抵抗) {
      const 受名 = typeof r.目标 === 'number' ? g.players[r.目标]!.name : r.目标.def.全名;
      记录(g, '抵抗（702.2c）：', 受名, ' 不会被 ', (源 ? 源.def.全名 : '（无来源）'), ' 造成伤害');
      return { ...r, 来源: 源, 数量: 0 };
    }
  }

    const 净 = r.数量;
  if (净 > 0) {
    const 受伤单位 = typeof r.目标 === 'number' ? undefined : 拍LKI(g, r.目标);
    const 受伤玩家 = typeof r.目标 === 'number' ? r.目标 : undefined;
    let 方式: 伤害产生方式 = 产生方式 ?? (r.战斗伤害
      ? { 类型: '战斗' }
      : { 类型: '效应', 载体: 源?.区域 === '堆叠' ? '令符' : '能力' });
    if (方式.类型 === '效应' && !方式.来源物件 && 源) 方式 = { ...方式, 来源物件: 源.iid };
        const 伤害事件 = 受伤单位 !== undefined ? '对单位造成伤害' : '对玩家造成伤害';
    if (事件数据) {
      事件数据.事件 = 伤害事件;
      事件数据.伤害数量 = 净;
      事件数据.伤害来源 = 源 ?? undefined;
      事件数据.伤害产生方式 = 方式;
      事件数据.战斗伤害 = !!r.战斗伤害;
      if (受伤单位 !== undefined) {
        事件数据.受伤单位 = r.目标 as Obj;
        delete 事件数据.受伤玩家;
      } else {
        事件数据.受伤玩家 = 受伤玩家;
        delete 事件数据.受伤单位;
      }
      记事件(g, 伤害事件, 事件数据);
      排队伤害触发(g, 源 ?? null, r.目标, 净, !!r.战斗伤害, 事件数据);
    } else {
      记事件(g, 伤害事件, {
        ...(受伤单位 !== undefined ? { 受伤单位 } : { 受伤玩家 }),
        伤害数量: 净,
        战斗伤害: !!r.战斗伤害,
        伤害来源: 源 ? 拍LKI(g, 源) : null,
        伤害产生方式: 方式,
      });
      排队伤害触发(g, 源 ?? null, r.目标, 净, !!r.战斗伤害);
    }
  }
  return { ...r, 来源: 源, 数量: 净 };
}

export function* 伤害事件G(
  g: GameState,
  来源: Obj | null,
  受方: { 目标: Obj | number; 数量: number; 来源?: Obj | null; 战斗伤害?: boolean; 不能被防止?: boolean; 射击伤害?: boolean }[],
  首选序?: string[],
  记到?: 记到规格,
  产生方式?: 伤害产生方式,
): Generator<请求, { 目标: Obj | number; 数量: number; 来源: Obj | null }[], Action | null> {
  const 有效 = 受方.filter((r) => r.目标 !== undefined && r.目标 !== null);
  if (有效.length === 0) { 记录(g, '伤害事件没有合法受方（已忽略）'); return []; }
  if (有效.every((r) => r.数量 <= 0)) return [];
    const 实际: { 目标: Obj | number; 数量: number; 来源: Obj | null }[] = [];
  for (const r of 有效) 实际.push(yield* 执行伤害条目G(g, r, 来源, 首选序, 产生方式));
  const 描述 = 实际
    .map((r) => {
      const 源 = r.来源 ?? 来源;
      const 受 = typeof r.目标 === 'number' ? g.players[r.目标]!.name : r.目标.def.全名;
      return (源 ? 源.def.全名 : '（无来源）') + '->' + 受 + ' ' + r.数量;
    })
    .join('，');
  if (实际.every((r) => r.数量 <= 0)) {
    记录(g, '伤害全部被防止或替代，该伤害事件不发生（120.9）：', 描述);
    yield* 检查状态动作G(g);
    return [];
  }
  记录(g, '伤害事件：', 描述);
  for (const r of 实际) {
    if (r.数量 <= 0) continue;
    const 源 = r.来源 ?? 来源;
    const 有致命 = 源 ? 有词(g, 源, '致命') : false;
    if (typeof r.目标 === 'number') {
      const pl = g.players[r.目标]!;
      pl.体力 -= r.数量;
            if (源 && 带词(g, 源, '斩获')) {
        const 得主 = g.players[有效控制器(g, 源)]!;           得主.体力 = Math.min(得主.体力 + r.数量, 得主.lifeMax);
        记录(g, '斩获：', 得主.name, ' 回复 ', r.数量, ' 点体力（702.14b）');
      }
            const 天命 = 标记数量(pl, '天命');
      if (天命 > 0) {
        const 移 = Math.min(天命, r.数量);
        移去标记(g, pl, '天命', 移);
        记录(g, 玩家名(pl), ' 移去 ', 移, ' 个天命标记（122.1d，剩 ', 标记数量(pl, '天命'), '）');
      }
      continue;
    }
        if (是类别(g, r.目标, '化身')) {
      const 移 = Math.min(标记数量(r.目标, '灵值'), r.数量);
      if (移 > 0) 移去标记(g, r.目标, '灵值', 移);
      记录(g, r.目标.def.全名, ' 移去 ', 移, ' 个灵值标记（302.6）');
      continue;
    }
    写伤害(g, r.目标, 当前伤害(g, r.目标) + r.数量);
    if (有致命 && 是类别(g, r.目标, '单位')) 写记忆(g, r.目标, '致命伤害', true);     }
    if (记到 !== undefined && typeof 记到 === 'object' && 记到.存到 === '受方') {
    const 受伤 = 实际.filter((r) => r.数量 > 0 && typeof r.目标 !== 'number').map((r) => r.目标);
    if (受伤.length) 写到记忆(g, null, 记到, 受伤);
  }
  yield* 检查状态动作G(g);
  return 实际.filter((r) => r.数量 > 0);
}











export function* 走弃牌操作G(g: GameState, p: number, 牌们: Obj[], 标签?: string): Generator<请求, void, Action | null> {
  if (!牌们.length) return;
  const 假 = { 操控者: p, 标签 } as unknown as StackItem;
  上下文(假).本次选择 = [...牌们];
   yield* 执行一步G(g, 假, { 操作: '弃牌', 玩家: p, 数量: 牌们.length, 标签 } as ResolveStep);
}


function* 执行子步G(g: GameState, item: StackItem, 步骤: ResolveStep): Generator<请求, void, Action | null> {
  yield* 执行一步G(g, item, 步骤);
  if (item.待选择) return;
  if (步骤.记到 !== undefined) 写到记忆(g, item, 步骤.记到, item.产物);
  item.产物 = undefined;
}

/**
 * 求值作用域栈：结算期间“当前堆叠项”就是脚本变量作用域。
 * 每执行一步推入一层，步骤结束弹出；嵌套结算内层优先。
 */
const 求值作用域栈: 求值作用域[] = [];

export function 当前求值作用域(): 求值作用域 | undefined {
  return 求值作用域栈[求值作用域栈.length - 1];
}

/** 为指定堆叠项构造求值作用域（事件可显式传入，替代应用时用事件数据）。 */
export function 构造作用域(g: GameState, item: StackItem, 事件?: import('./state.js').触发事件, 来源?: Obj | null): 求值作用域 {
  return {
    事件: 事件 ?? item.事件,
    项: item,
    控制器: item.操控者,
    来源: 来源 ?? null,
    解析受方: (ref) => 解析受方(g, item, ref as never),
  };
}
export function* 执行一步G(g: GameState, item: StackItem, 步骤: ResolveStep): Generator<请求, void, Action | null> {
  const scope: 求值作用域 = {
    事件: item.事件,
    项: item,
    控制器: item.操控者,
    解析受方: (ref) => 解析受方(g, item, ref as never),
  };
  求值作用域栈.push(scope);
  try {
    yield* 执行一步体G(g, item, 步骤);
  } finally {
    求值作用域栈.pop();
  }
}


function* 执行一步体G(g: GameState, item: StackItem, 步骤: ResolveStep): Generator<请求, void, Action | null> {       const 若条 = (步骤 as { 若?: string | { 键: string; 为: boolean } }).若;
  if (若条 !== undefined) {
    const 键 = typeof 若条 === 'string' ? 若条 : 若条.键;
    const 要 = typeof 若条 === 'string' ? true : 若条.为;
    if ((上下文(item).可选结果?.[键] === true) !== 要) {
      item.上一步生效 = false;
      return;
    }
  }
  switch (步骤.操作) {
    case '原事件': {
                  记录(g, '“原事件”步骤只能出现在替代的 应用 序列里，忽略');
      break;
    }
    case '失去体力': {
            const 失量 = typeof 步骤.数量 === 'number' ? 步骤.数量 : 取值(g, item.操控者, 步骤.数量, item.来源 ?? undefined, 记忆宿主(item) ?? undefined, item.宣告X, item.事件);
      let 总 = 0;
      for (const t of 解析受方(g, item, 步骤.目标)) {
        if (typeof t === 'number') {
          const pl = g.players[t]!;
          pl.体力 -= 失量;
          记事件(g, '失去体力', { 失去体力玩家: t, 失去体力数量: 失量 });
          记录(g, 玩家名(pl), ' 失去 ', 失量, ' 点体力');
        } else {
          写伤害(g, t, 当前伤害(g, t) + 失量);
          记事件(g, '失去体力', { 失去体力单位: 拍LKI(g, t), 失去体力数量: 失量 });
          记录(g, 牌名(t), ' 失去 ', 失量, ' 点体力（已损失 ', 当前伤害(g, t), '）');
        }
        总 += 失量;
      }
      item.产物 = 总;         break;
    }
    case '重置': {
            let 重了 = 0;
      for (const t of 解析受方(g, item, 步骤.目标)) {
        if (typeof t === 'number' || !当前横置(g, t)) continue;
        写横置(g, t, false);
        记录(g, 牌名(t), ' 被重置');
        重了++;
      }
      item.上一步生效 = 重了 > 0;
      break;
    }
      case '回复': {
        
        const 量 = 步骤.数量 === '触发事件量' ? 事件数量(item.事件)
          : (typeof 步骤.数量 === 'object' && 步骤.数量 !== null) ? 取值(g, item.操控者, 步骤.数量 as Value, item.来源 ?? undefined, 记忆宿主(item) ?? undefined, item.宣告X, item.事件)
          : (步骤.数量 === 'X' ? 0 : 步骤.数量);           for (const t2 of 解析受方(g, item, 步骤.目标)) {
          const 事件名: 事件名 = typeof t2 === 'number' ? '玩家回血' : '单位回血';
          const 事件数据: 触发事件 = typeof t2 === 'number'
            ? { 事件: 事件名, 回复玩家: t2, 回复数量: 量 ?? Math.max(0, g.players[t2]!.lifeMax - g.players[t2]!.体力) }
            : { 事件: 事件名, 回复单位: t2, 回复数量: 量 ?? 当前伤害(g, t2) };
          const 回复一个 = (): void => {
            const 实际量 = Number(事件数据.回复数量 ?? 量 ?? 0);
            if (typeof t2 === 'number') {
              const pl = g.players[t2]!;
              const 前 = pl.体力;
              if (量 === undefined) pl.体力 = pl.lifeMax;
              else if (实际量 > 0) pl.体力 = Math.min(pl.lifeMax, pl.体力 + 实际量);
              const 实 = pl.体力 - 前;
              if (实 > 0) {
                记录(g, 玩家名(pl), ' 回复 ', 实, ' 点体力');
                事件数据.回复数量 = 实;
                记事件(g, '玩家回血', 事件数据);
                排队回复体力触发(g, t2, 实, 事件数据);
              }
            } else {
                            const 原伤害 = 当前伤害(g, t2);
              const 减 = 量 === undefined ? 原伤害 : Math.min(原伤害, Math.max(0, 实际量));
              if (减 > 0) {
                写伤害(g, t2, 原伤害 - 减);
                记录(g, 牌名(t2), ' 回复 ', 减, ' 点体力（已损失 ', (原伤害 - 减), '）');
                事件数据.回复单位 = t2;
                事件数据.回复数量 = 减;
                记事件(g, '单位回血', 事件数据);
                排队回复体力触发(g, t2, 减, 事件数据);
              }
            }
          };
          yield* 处理事件替代G(g, 事件名, 事件数据, t2, null, 回复一个);
        }
        break;
      }
    case '消灭': {
      const 消灭们: Obj[] = [];
      for (const t of 解析受方(g, item, 步骤.目标)) {
        if (typeof t === 'number' || t.区域 !== '战场') continue;
        记录(g, 牌名(t), ' 被消灭');
        yield* 置入墓地G(g, t);
        消灭们.push(t);
      }
      item.产物 = 消灭们;
      item.上一步生效 = 消灭们.length > 0;
      break;
    }
    case '选择牺牲': {
      const p = 解析玩家们(g, item, 步骤.玩家)[0];
      if (p === undefined) { 记录(g, '选择牺牲：找不到那个玩家'); break; }
      const 需 = typeof (步骤 as { 数量?: number }).数量 === 'number' ? (步骤 as { 数量: number }).数量 : 1;
      if (上下文(item).本次选择 === undefined) {
        const 源 = item.来源 ?? item.card;
        const 可牺 = g.战场.filter((x) => 有效控制器(g, x) === p
          && (!步骤.除自身 || x !== 源)
          && (!步骤.筛选 || 符合筛选(g, x, 步骤.筛选, 有效特征(g, x), undefined, undefined, undefined, 有效控制器(g, x), 事件角色(g, item.事件))));
        if (可牺.length < 需) { 记录(g, 玩家名(g.players[p]), ' 没有足够的单位可牺牲（要 ', 需, '，只有 ', 可牺.length, '）'); item.上一步生效 = false; 可选失败(item); break; }
        yield* 问面板G(g, item, { 类型: '选', 选什么: '物件', 标签: '选择要牺牲的' + (需 > 1 ? ' ' + 需 + ' 个' : '一个'), 玩家: p,
          候选: 可牺.map((c) => ({ 键: c.iid, 名称: c.def.全名 })), 数量: { 最小: 需, 最大: 需 },
          ...(上下文(item).可选当前 ? { 可取消: true } : {}) } as never);
      }
      const 选 = ((上下文(item).本次选择 ?? []) as (Obj | number | string)[]).filter((t): t is Obj => !!t && typeof t !== 'number' && typeof t !== 'string');
      上下文(item).本次选择 = undefined;
      for (const t of 选.slice(0, 需)) 牺牲(g, t);
      item.上一步生效 = 选.length >= 需;
      break;
    }
    case '牺牲': {
            const 限 = typeof (步骤 as { 数量?: number }).数量 === 'number' ? (步骤 as { 数量: number }).数量 : Infinity;
      const 牺牲名单 = 解析受方(g, item, 步骤.目标);
      for (const t of (限 === Infinity ? 牺牲名单 : 牺牲名单.slice(0, 限))) {
        if (typeof t === 'number' || t.区域 !== '战场') continue;
        yield* 牺牲G(g, t);
      }
      break;
    }
    case '弃牌': {
            const 号 = 解析玩家们(g, item, 步骤.玩家)[0]!;
      const pl = g.players[号]!;
            if ((步骤 as { 牌?: RecipientRef }).牌 !== undefined) {
        const 牌们 = 解析受方(g, item, (步骤 as { 牌: RecipientRef }).牌)
          .filter((x): x is Obj => typeof x !== 'number');
        for (const t of 牌们) {
          yield* 移到区域G(g, t, '墓地');
          记事件(g, '弃牌', { 弃牌玩家: 号, 弃掉的牌: t.lastKnown ?? 拍LKI(g, t) });
          排队弃牌触发(g, 号, t);
          记录(g, 玩家名(pl), ' 弃掉 ', 牌名(t), ((步骤 as { 标签?: string }).标签 ?? ''));
        }
        item.产物 = 牌们;
        item.上一步生效 = 牌们.length > 0;
        可选完成(item, item.上一步生效);
        if (!牌们.length) 记录(g, 玩家名(pl), ' 没有可弃的牌');
        break;
      }
      const 要弃 = Math.min(步骤.数量, pl.hand.length);
      if (要弃 === 0) { 记录(g, 玩家名(pl), ' 没有手牌可弃'); item.上一步生效 = false; 可选失败(item); break; }
      if ((步骤 as { 随机?: boolean }).随机) {
        for (let k = 0; k < 要弃; k++) {
          const i2 = Math.floor(g.随机源() * pl.hand.length);
          const c = pl.hand[i2];
          if (!c) break;
          yield* 移到区域G(g, c, '墓地');
          记事件(g, '弃牌', { 弃牌玩家: 号, 弃掉的牌: c.lastKnown ?? 拍LKI(g, c) });
          排队弃牌触发(g, 号, c);
          item.产物 = [c];
          记录(g, 玩家名(pl), ' 随机弃掉 ', 牌名(c));
        }
        item.上一步生效 = !!item.产物;
        可选完成(item, item.上一步生效);
        break;
      }
      const 选者 = (步骤 as { 选者?: '你' | number | RecipientRef }).选者 !== undefined
        ? (解析玩家们(g, item, (步骤 as { 选者: '你' | number | RecipientRef }).选者)[0] ?? 号)
        : 号;
      const 面板 = { 类型: '选' as const, 选什么: '物件' as const, 标签: '选 ' + 要弃 + ' 张手牌弃掉', 玩家: 选者,
        候选: pl.hand.map((c) => ({ 键: c.iid, 名称: c.def.全名 })), 数量: { 最小: 要弃, 最大: 要弃 },
        ...(上下文(item).可选当前 ? { 可取消: true } : {}) };
      if (上下文(item).本次选择 === undefined) yield* 问面板G(g, item, 面板 as never);
      const 弃们 = ((上下文(item).本次选择 ?? []) as (Obj | number | string)[]).filter((t) => t && typeof t !== 'number' && typeof t !== 'string') as unknown as Obj[];
      for (const t of 弃们) { yield* 移到区域G(g, t, '墓地'); 记事件(g, '弃牌', { 弃牌玩家: 号, 弃掉的牌: t.lastKnown ?? 拍LKI(g, t) }); 排队弃牌触发(g, 号, t); 记录(g, 玩家名(pl), ' 弃掉 ', 牌名(t)); }
      item.产物 = 弃们;
      item.上一步生效 = 弃们.length > 0;
      上下文(item).本次选择 = undefined;
      break;
    }
    case '允许打出': {
            for (const t of 解析受方(g, item, 步骤.目标)) {
        if (typeof t === 'number') continue;
        (g.本回合可打出 ??= []).push({ iid: t.iid, 回合: g.turn });
        记录(g, 牌名(t), ' 本回合中可以被打出（来自 045 诸葛亮的授权）');
      }
      break;
    }
    case '判定': {
      const 谁 = 步骤.玩家 !== undefined ? (解析玩家们(g, item, 步骤.玩家)[0] ?? item.操控者) : item.操控者;
      收尾判定(g, item);
      const 库 = g.players[谁]!.library;
      if (!库.length) {
        item.判定牌 = null as unknown as Obj;
        item.判定主 = 谁;
        g.判定中 = null;
        记录(g, 玩家名(g.players[谁]), ' 判定：牌库是空的（判定牌信息未定义，701.25b）');
        break;
      }
      const 牌 = 库[库.length - 1]!;
      item.判定牌 = 牌;
      item.判定主 = 谁;
      g.判定中 = { iid: 牌.iid };
      记录(g, 玩家名(g.players[谁]), ' 判定：', 牌.def.全名);
      yield* 问面板G(g, item, { 类型: '选', 选什么: '物件', 玩家: item.操控者,
        标签: '判定：' + 牌.def.全名 + '（双方确认后继续）',
        数量: { 最小: 0, 最大: 0 },
        候选: [{ 键: 牌.iid, 名称: 牌.def.全名, 区: '牌库' }],
        等双方确认: true } as never);
      上下文(item).本次选择 = undefined;
      break;
    }
    case '展示': {
                                                const 挑中 = 步骤.选 ? ((上下文(item).本次选择 ?? []) as (Obj | number | string)[]).filter((x): x is Obj => typeof x !== 'number') : [];
      if (挑中.length) 上下文(item).本次选择 = undefined;
      else if (上下文(item).本次选择 !== undefined) { 上下文(item).本次选择 = undefined; break; }
      const 牌们: Obj[] = [];
      if (挑中.length) {
        牌们.push(...挑中);
        记录(g, '展示：', 牌们.map((c) => 牌名(c)).join('、'));
      } else if (步骤.从) {
                        牌们.push(...解析受方(g, item, 步骤.从).filter((x): x is Obj => typeof x !== 'number'));
        if (牌们.length) 记录(g, '展示：', 牌们.map((c) => 牌名(c)).join('、'));
      } else {
        for (const p of 解析玩家们(g, item, 步骤.玩家)) {
          const pl = g.players[p]!;
                    const 记到键 = 步骤.记到 === undefined ? undefined : (typeof 步骤.记到 === 'string' ? 步骤.记到 : 步骤.记到.键);
          const 已见 = 记到键 ? 读记忆(item, 记到键) : undefined;
          const 已数 = Array.isArray(已见) ? 已见.length : 0;
          const n = Math.min(步骤.数量 ?? 0, Math.max(0, pl.library.length - 已数));
          const 顶 = n <= 0 ? [] : pl.library.slice(-(已数 + n), 已数 > 0 ? -已数 : undefined).reverse();             牌们.push(...顶);
          if (记到键) 存记忆(g, item, 记到键, [...(Array.isArray(已见) ? 已见 as Obj[] : []), ...顶]);
          const 见 = 顶.map((c) => c.def.全名);
          记录(g, 玩家名(pl), ' 展示牌库顶 ', n, ' 张：', (见.join('、') || '（牌库空）'));
        }
      }
      if (!牌们.length) { item.上一步生效 = false; break; }         if (牌们.length) {
        item.上一步生效 = true;                                 item.产物 = 牌们;
                if (步骤.等双方确认 === false) break;
                                item.待选择 = { 类型: '查看', 玩家: item.操控者,
          标签: '展示：' + 牌们.map((c) => c.def.全名).join('、') + '（双方确认后继续）',
          查看: 牌们.map((c) => ({ 键: c.iid, 名称: c.def.全名 })),
          等双方确认: true };
        return;
      }
      break;
    }
    case '搜寻': {
            if (有限制(g, item.操控者, '搜寻')) { 记录(g, '搜寻被禁止（103 古铜镇尺），跳过'); break; }
            const pl = g.players[(步骤.玩家 === undefined ? item.操控者 : (解析玩家们(g, item, 步骤.玩家)[0] ?? item.操控者))]!;
      const 区域 = 步骤.从 ?? ['牌库'];
                              const 全部 = 区域.flatMap((z) => 检视区域(g, item.操控者, [pl.index], z as '手牌' | '牌库' | '牌库顶' | '墓地' | '放逐区' | '战场').牌);
      const 命中 = 全部.filter((c) => 符合筛选(g, c, 步骤.筛选, 有效特征(g, c)));
      const 要 = Math.min(步骤.数量 ?? 1, 命中.length);
      item.待选择 = {
        类型: '搜寻',
        标签: '从' + 区域.join('、') + '搜寻 ' + (步骤.数量 ?? 1) + ' 张（符合条件 ' + 命中.length + ' 张）',
        区域: 区域.join('、'),
        数量: 要,
                可放弃: 要 === 0 || 区域.some((z) => z === '牌库' || z === '牌库顶' || z === '手牌'),           候选: 命中.map((c) => ({ iid: c.iid, 名称: c.def.全名 })),
                        查看: 全部.map((c) => ({ iid: c.iid, 名称: c.def.全名 })),
        玩家: pl.index,
        ...(上下文(item).可选当前 ? { 可取消: true } : {}),
      };      return;                           }
    case '进战场': {
            const 对象们: Obj[] = [];
      if (步骤.to && typeof 步骤.to === 'object' && '目标' in 步骤.to) {
        for (const x of item.目标 ?? []) if (x && typeof x !== 'number' && !('堆叠项' in x)) 对象们.push(x as Obj);
      } else if (步骤.to) {
        for (const x of 解析受方(g, item, 步骤.to)) if (x && typeof x !== 'number' && !('堆叠项' in x)) 对象们.push(x as Obj);
      } else if (步骤.selectAll) {
        const 候 = 候选目标(g, item.操控者, { 目标名: '_', 数量: { 最小: 0, 最大: 99 }, 选择: 步骤.selectAll }, item.来源 ?? item.card);
        for (const c of 候) if (c.obj) 对象们.push(c.obj);
      }
      const 唯一 = [...new Map(对象们.map((o) => [o.iid, o])).values()];
      if (!唯一.length) { 记录(g, '进战场：找不到要进场的牌'); break; }
                  const 可进 = 唯一.filter((c) => c.区域 !== '战场');
      if (!可进.length) { 记录(g, '进战场：这些牌已经在战场上，跳过'); break; }
      const 控 = (c: Obj): number => (步骤.操控者 === '你' ? item.操控者 : 当前拥有者(g, c));
      const 暗置进场 = 步骤.面 === '暗置';
      // 709.2a：暗置进场的牌是暗置领土，不是单位，不选阵地；
      // 301.11/301.12：只有单位进场才选阵地，且由该单位进场后的操控者来选。
      const 单位们 = 暗置进场 ? [] : 可进.filter((c) => 是类别(g, c, '单位'));
      let 位们: (阵地 | null)[] = [];
      if (步骤.阵地) {
        位们 = 步骤.阵地.map((x) => (x && typeof x === 'object' && '死亡角色' in x) ? (item.事件?.死亡角色?.阵地 ?? null) : x);
      } else if (单位们.length) {
        type 进场分组 = { 控者: number; 单位们: Obj[]; 位: 阵地[] };
        if (!上下文(item).进场分组) {
          const 按控 = new Map<number, Obj[]>();
          for (const c of 单位们) { const k = 控(c); if (!按控.has(k)) 按控.set(k, []); 按控.get(k)!.push(c); }
          上下文(item).进场分组 = [...按控].map(([控者, 单位们2]) => ({ 控者, 单位们: 单位们2, 位: [] }));
          上下文(item).进场组序 = 0;
        }
        const 分组 = 上下文(item).进场分组 as 进场分组[];
        let 序 = 上下文(item).进场组序 ?? 0;
        while (序 < 分组.length) {
          const 组 = 分组[序]!;
          if (上下文(item).本次选择 === undefined) {
            const 可入 = Math.min(组.单位们.length, 阵地顺序.length);
            item.待选择 = { 类型: '选', 选什么: '阵地', 玩家: 组.控者,
              标签: '301.11：为 ' + 可入 + ' 个单位各选一个战场的阵地',
              数量: { 最小: 可入, 最大: 可入 },
              候选: 阵地顺序.map((x) => ({ 键: x, 名称: x })),
            };
            return;
          }
          const 答 = ((上下文(item).本次选择 ?? []) as (Obj | number | string)[]).filter((x): x is 阵地 => typeof x === 'string' && (阵地顺序 as readonly string[]).includes(x));
          上下文(item).本次选择 = undefined;
          组.位 = [...new Set(答)];
          序++;
          上下文(item).进场组序 = 序;
        }
        const 余位 = new Map<number, 阵地[]>(分组.map((x) => [x.控者, x.位.slice()]));
        位们 = 单位们.map((c) => 余位.get(控(c))?.shift() ?? null);
        上下文(item).进场分组 = undefined;
        上下文(item).进场组序 = undefined;
        上下文(item).进场位们 = 位们 as string[];
      }
      const 项: { 对象: Obj; 操控者: number; 阵地: 阵地 | null; 替代?: 进场替代 }[] = [];
      let 位序 = 0;
      for (const c of 可进) {
        if (!暗置进场 && 是类别(g, c, '单位')) {
          const 位 = 位们[位序++];
          if (!位) { 记录(g, '301.12：没有更多阵地可选，', 牌名(c), ' 留在原区域'); continue; }
          项.push({ 对象: c, 操控者: 控(c), 阵地: 位, 替代: { 横置: 步骤.横置, 面: 步骤.面 } });
        } else {
          项.push({ 对象: c, 操控者: 控(c), 阵地: null, 替代: { 横置: 步骤.横置, 面: 步骤.面 } });
        }
      }
      if (!项.length) { 记录(g, '进战场：没有牌能进战场'); break; }
      const 询问进场: 替代询问 = (候选) => {
        if (!上下文(item).本次选择?.length) {
          item.待选择 = { 类型: '选', 选什么: '选项', 玩家: item.操控者,
            标签: '616.1：选择先应用的进场替代效应', 数量: { 最小: 1, 最大: 1 },
            候选: 候选.map((c) => ({ 键: c.键, 名称: c.说明 })) };
          return null;
        }
        const 键 = 上下文(item).本次选择[0];
        上下文(item).本次选择 = undefined;
        if (typeof 键 === 'string') { 上下文(item).事件替代序 = [...(上下文(item).事件替代序 ?? []), 键]; return 键; }
        return null;
      };
      try {
        yield* 批量进战场G(g, 项, 询问进场);
      } catch (e) {
        if (e instanceof 需替代选择) return;
        throw e;
      }
      上下文(item).事件替代序 = undefined;
      记录(g, '进战场（同时）：', 项.map((x) => x.对象.def.全名 + (x.阵地 ? '（' + x.阵地 + '）' : '')).join('、'));
      item.上一步生效 = true;
      break;
    }
    case '放置暂存': {
                  if (步骤.从) {
                        const 收 = (步骤.从 && typeof 步骤.从 === 'object' && '目标' in 步骤.从)
          ? (item.目标 ?? []).filter((x): x is Obj => !!x && typeof x !== 'number' && !('堆叠项' in x))
          : 解析受方(g, item, 步骤.从).filter((x): x is Obj => typeof x !== 'number');
        if (收.length) { for (const c of 收) yield* 移到区域G(g, c, '暂存'); item.暂存 = [...(item.暂存 ?? []), ...收]; }
      }
      const 列 = item.暂存 ?? [];
      if (列.length === 0) { 记录(g, '放置暂存：暂存位是空的'); break; }
                        if (步骤.顺序 === '玩家' && 上下文(item).本次选择 === undefined) {
        item.暂存 = 列;                                           item.待选择 = { 类型: '选', 选什么: '物件', 玩家: item.操控者,
          标签: '以任意顺序放（先点的在上面/更靠底 ✓）：' + 列.map((c) => c.def.全名).join('、'),
          数量: { 最小: 列.length, 最大: 列.length },
          候选: 列.map((c) => ({ 键: c.iid, 名称: c.def.全名 })),
                                                  查看: 列.map((c) => ({ 键: c.iid, 名称: c.def.全名 })) };
        return;
      }
      const 排 = (步骤.顺序 === '玩家' && Array.isArray(上下文(item).本次选择))
        ? 列.slice().sort((a, b) => 上下文(item).本次选择!.indexOf(a.iid) - 上下文(item).本次选择!.indexOf(b.iid))
        : 列;
      if (步骤.顺序 === '玩家') 上下文(item).本次选择 = undefined;         item.暂存 = undefined;
                  for (let idx = 0; idx < 排.length; idx++) {
        const c = 排[idx]!;
        const 主人 = g.players[当前拥有者(g, c)]!;
        if (步骤.去处 === '牌库顶') { yield* 移到区域G(g, c, '牌库'); 记录(g, 牌名(c), ' 被置于 ', 主人.name, ' 的牌库顶'); }
                        else if (步骤.去处 === '牌库底') {
          yield* 移到区域G(g, c, '牌库');
          const 库 = 主人.library; const i3 = 库.indexOf(c);
          if (i3 >= 0) { 库.splice(i3, 1); 库.unshift(c); }
          记录(g, 牌名(c), ' 被置于 ', 主人.name, ' 的牌库底');
        }
        else if (步骤.去处 === '手牌') { yield* 移到区域G(g, c, '手牌'); 记录(g, 牌名(c), ' 被置于 ', 主人.name, ' 的手上'); }
        else if (步骤.去处 === '墓地') { yield* 置入墓地G(g, c); 记录(g, 牌名(c), ' 被置于墓地'); }
                                        else if (是类别(g, c, '单位')) {
          const 控 = 步骤.操控者 === '你' ? item.操控者 : 当前拥有者(g, c);
          let 阵地 = (上下文(item).本次选择 && typeof 上下文(item).本次选择[0] === 'string') ? 上下文(item).本次选择[0] as 阵地 : null;
          if (阵地) 上下文(item).本次选择 = undefined;
          if (!阵地) {
            const 空 = 阵地顺序.filter((s2) => !g.players[控]!.阵地[s2]);
            if (!空.length) { 记录(g, '301.10：没有可用的阵地，', 牌名(c), ' 留在当前区域'); continue; }
                                                            item.暂存 = 排.slice(idx + 1);
            item.待选择 = { 类型: '选', 选什么: '阵地',
              标签: '301.11：为 ' + c.def.全名 + ' 选择一个进战场的阵地（' + g.players[控]!.name + ' 的空阵地）',
              玩家: 控, 数量: { 最小: 1, 最大: 1 }, 候选: 空.map((x) => ({ 键: x, 名称: x })) };
            return;                                      }
          进战场(g, c, 控, 阵地, { 横置: 步骤.横置 });
          记录(g, 牌名(c), ' 被放进战场', ...(控 !== 当前拥有者(g, c) ? ['（在 ', 玩家名(g.players[控]), ' 的操控下）'] : []), '（', 阵地, '）');
                            }
        else {
          const 控 = 步骤.操控者 === '你' ? item.操控者 : 当前拥有者(g, c);
          进战场(g, c, 控, null, { 横置: 步骤.横置 });
          记录(g, 牌名(c), ' 被放进战场', ...(控 !== 当前拥有者(g, c) ? ['（在 ', 玩家名(g.players[控]), ' 的操控下）'] : []));
        }
      }
      item.暂存 = undefined;              break;
    }
    case '费用减免': {
            for (const p2 of 解析玩家们(g, item, 步骤.玩家)) {
        g.临时费用修正 = [...(g.临时费用修正 ?? []), { 玩家: p2, 筛选: 步骤.筛选, 减: 步骤.减 }];
        记录(g, 玩家名(g.players[p2]), ' 本回合打出的下一张牌减 ', 步骤.减, ' 点（034）');
      }
      break;
    }
    case '限制玩家': {
      const p = typeof 步骤.玩家 === 'number' ? 步骤.玩家 : (取目标项(item, 步骤.玩家.目标) as number | undefined);
      if (typeof p !== 'number') { 记录(g, '限制玩家：目标不是玩家，什么也不发生'); break; }
            const 到期 = 步骤.时长 === '直到回合结束' ? g.turn : g.turn + 9999;
      g.players[p]!.限制.push({ 禁止: 步骤.禁止, 筛选: 步骤.筛选, 到期 });
      记录(g, 玩家名(g.players[p]), ' 被限制：不能', 步骤.禁止, (步骤.筛选 ? '（限定：' + JSON.stringify(步骤.筛选) + '）' : ''), '（613.10，到第 ', 到期, ' 回合结束）');
      break;
    }
    case '豁免限制': {
            const p = 解析玩家们(g, item, 步骤.玩家)[0];
      if (typeof p !== 'number') { 记录(g, '豁免限制：找不到玩家'); break; }
      const 源 = 步骤.来源 ? 解析受方(g, item, 步骤.来源).find((x): x is Obj => typeof x !== 'number') : undefined;
      const 到期 = 步骤.时长 === '直到回合结束' ? g.turn : g.turn + 9999;
      const 表 = (g.players[p]!.豁免 ??= []);
      表.push({ 禁止: 步骤.禁止, ...(源 ? { 来源: 源.iid } : {}), 到期 });
      记录(g, 玩家名(g.players[p]), ' 无视', (源 ? 源.def.全名 + ' 的' : ''), '「不能', 步骤.禁止, '」到第 ', 到期, ' 回合结束');
      break;
    }
    case '洗牌': {
      for (const p of 解析玩家们(g, item, 步骤.玩家)) {
        const pl = g.players[p]!;
        pl.library = 洗牌(pl.library, g.随机源);
        记录(g, 玩家名(pl), ' 洗牌');
      }
      break;
    }
    case '磨牌': {
      const 磨数 = typeof 步骤.数量 === 'number' ? 步骤.数量
        : 取值(g, item.操控者, 步骤.数量, item.来源 ?? item.card ?? undefined, 记忆宿主(item) ?? undefined, item.宣告X, item.事件);
      for (const p of 解析玩家们(g, item, 步骤.玩家)) {
        const pl = g.players[p]!;
        const n = Math.min(磨数, pl.library.length);
        for (let i = 0; i < n; i++) { const c = pl.library[pl.library.length - 1]!; yield* 移到区域G(g, c, '墓地'); }
        记录(g, 玩家名(pl), ' 将牌库顶 ', n, ' 张置入墓地');
      }
      break;
    }
    case '征召复制': {
      const 源 = 解析受方(g, item, 步骤.源 ?? { 堆叠项: '来源' }).find((x): x is Obj => typeof x !== 'number' && !!x);
      if (!源) { 记录(g, '征召复制：找不到复制源'); break; }
      const 个数 = typeof 步骤.数量 === 'number' ? 步骤.数量
        : 取值(g, item.操控者, 步骤.数量 ?? 1, 源, 记忆宿主(item) ?? undefined, item.宣告X, item.事件);
      const 阵地表 = 步骤.阵地?.map((x) => (x && typeof x === 'object' && '死亡角色' in x) ? (item.事件?.死亡角色?.阵地 ?? null) : x);
      const 项: { 对象: Obj; 操控者: number; 阵地: 阵地 | null }[] = [];
      for (let k = 0; k < 个数; k++) {
        const t = 造复制对象(g, 源, item.操控者, '战场', true, 步骤.例外);
        let 槽: 阵地 | null = 阵地表?.[k] ?? null;
        if (是类别(g, t, '单位')) {
          if (!槽 || g.players[item.操控者]!.阵地[槽]) {
            槽 = 阵地顺序.find((s2) => !g.players[item.操控者]!.阵地[s2]) ?? null;
            if (!槽) { 记录(g, '征召复制：没有空阵地，', 源.def.全名, ' 的复制品不能进场'); continue; }
          }
        } else 槽 = null;
        项.push({ 对象: t, 操控者: item.操控者, 阵地: 槽 });
      }
      for (const t of 批量进战场(g, 项)) 记录(g, '征召复制：', 牌名(t), ' 的复制指示物进场');
      break;
    }
    case '复制堆叠': {
      const 引 = 步骤.源 as unknown as { 目标?: string };
      const 键 = 引 && typeof 引 === 'object' && 引.目标 ? 取目标项(item, 引.目标) : undefined;
      const id = 取堆叠项(键 as 目标);
      const 源项 = id === undefined ? undefined : g.stack.find((x) => x.id === id);
      if (!源项) { 记录(g, '复制堆叠：找不到堆叠项'); break; }
      if (源项.种类 !== '令符') {
        const 新: StackItem = { ...源项, id: g.nextStackId++, 操控者: item.操控者,
          目标: [...源项.目标], 目标槽: 源项.目标槽 ? { ...源项.目标槽 } : {},
                    目标实例: 源项.目标实例 ? new Map(源项.目标实例) : undefined,
          目标已派发: 源项.目标已派发 ? new Set(源项.目标已派发) : undefined,
          待选择: undefined,
                    记忆: 源项.记忆 ? { ...源项.记忆 } : undefined,
          暂存: undefined, 判定牌: undefined, 判定主: undefined,
          上一步生效: undefined,
          
          };
        if (步骤.新目标 && 源项.目标规格?.length) {
          新.目标 = []; 新.目标槽 = {}; 新.步骤目标槽 = undefined;
          新.目标实例 = undefined; 新.目标已派发 = undefined;
          新.待定目标 = [...源项.目标规格];
        }
        堆叠加(g, 新);
        记录(g, '708.10：复制堆叠上的能力「', 源项.标签, '」');
        break;
      }
      const 源牌 = 源项.card;
      if (!源牌) { 记录(g, '复制堆叠：令符没有实体牌'); break; }
      const 实体令符 = ['单位', '战器', '阵略'].some((c) => 源牌.def.类别.includes(c as never));
            const 复制牌 = 造复制对象(g, 源牌, item.操控者, '堆叠', 实体令符);
      const 新: StackItem = { ...源项, id: g.nextStackId++, 操控者: item.操控者, card: 复制牌,
        目标: [...源项.目标], 目标槽: 源项.目标槽 ? { ...源项.目标槽 } : {},
        目标实例: 源项.目标实例 ? new Map(源项.目标实例) : undefined,
        目标已派发: 源项.目标已派发 ? new Set(源项.目标已派发) : undefined,
        待选择: undefined, 复制令符: true,
        记忆: 源项.记忆 ? { ...源项.记忆 } : undefined,
        暂存: undefined, 判定牌: undefined, 判定主: undefined,
        上一步生效: undefined,
        
                };
      if (步骤.新目标) {
        const 规格 = 源项.目标规格 ?? 目标槽们(源项.card?.def.能力) ?? 源项.待定目标 ?? [];
        if (规格.length) {
          新.目标 = []; 新.目标槽 = {}; 新.步骤目标槽 = undefined;
          新.目标实例 = undefined; 新.目标已派发 = undefined;
          新.待定目标 = [...规格];
        }
      }
      堆叠加(g, 新);
      记录(g, '708.10：复制令符「', 源项.标签, '」');
      break;
    }
    case '复制': {
            const 源 = 解析受方(g, item, 步骤.源 ?? { 堆叠项: '来源' }).find((x): x is Obj => typeof x !== 'number' && !!x);
      if (!源) { 记录(g, '复制：找不到复制源'); break; }
      if (步骤.作为指示物) {
        const 个数 = typeof 步骤.数量 === 'number' ? 步骤.数量
          : 取值(g, item.操控者, 步骤.数量 ?? 1, 源, 记忆宿主(item) ?? undefined, item.宣告X, item.事件);
        const 阵地表 = 步骤.阵地?.map((x) => (x && typeof x === 'object' && '死亡角色' in x) ? (item.事件?.死亡角色?.阵地 ?? null) : x);
        const 项: { 对象: Obj; 操控者: number; 阵地: 阵地 | null }[] = [];
        for (let k = 0; k < 个数; k++) {
          const t = 造复制对象(g, 源, item.操控者, '战场', true, 步骤.例外);
          let 槽: 阵地 | null = 阵地表?.[k] ?? null;
          if (是类别(g, t, '单位')) {
            if (!槽 || g.players[item.操控者]!.阵地[槽]) {
              槽 = 阵地顺序.find((s2) => !g.players[item.操控者]!.阵地[s2]) ?? null;
              if (!槽) { 记录(g, '复制：没有空阵地，', 源.def.全名, ' 的复制品不能进场'); continue; }
            }
          } else 槽 = null;
          项.push({ 对象: t, 操控者: item.操控者, 阵地: 槽 });
        }
        const 出 = 批量进战场(g, 项);
        for (const t of 出) 记录(g, '复制：', 牌名(t), ' 的复制指示物进场');
      } else {
        const 目标 = 步骤.目标 ? 解析受方(g, item, 步骤.目标).find((x): x is Obj => typeof x !== 'number' && !!x) : 源;
        if (!目标) { 记录(g, '复制：找不到要成为复制品的目标'); break; }
        const 原名 = 有效特征(g, 目标).名称;
        const 源名 = 有效特征(g, 源).名称;
        应用复制(g, 目标, 源, true, 步骤.例外);
        记录(g, '复制：', 原名, ' 成为 ', 源名, ' 的复制品');
      }
      break;
    }
    case '征召': {
            const 个数 = typeof 步骤.数量 === 'number' ? 步骤.数量
        : 取值(g, item.操控者, 步骤.数量 as Value, item.来源 ?? undefined, 记忆宿主(item) ?? undefined, item.宣告X, item.事件);
                  const 阵地表 = 步骤.阵地?.map((x) =>
        (x && typeof x === 'object' && '死亡角色' in x) ? (item.事件?.死亡角色?.阵地 ?? null) : x);
                                          const 是否单位 = (步骤.指示物?.类别 ?? []).includes('单位');
      if (是否单位 && !步骤.阵地) {
        const 允许少征 = /至多/.test(JSON.stringify(步骤) + (item.标签 ?? ''));           const 空 = 阵地顺序.filter((s2) => !g.players[item.操控者]!.阵地[s2]);
        const 标记 = item as unknown as { 征召已问?: boolean };
        if (!标记.征召已问) {
                    const 可问 = Math.min(个数, 空.length);
          if (可问 <= 0) {
            记录(g, '112.6：没有可选的空阵地，其余指示物不能进场');
          } else {
            标记.征召已问 = true;
            item.待选择 = {
              类型: '选', 选什么: '阵地',
              标签: '为 ' + 可问 + ' 个指示物选阵地',
              玩家: item.操控者,
              数量: 允许少征 ? { 最小: 0, 最大: 可问 } : { 最小: 可问, 最大: 可问 },
              候选: 空.map((x) => ({ 键: x, 名称: x })),
            };
            return;                               }
        } else {
                    const 答案 = ((上下文(item).本次选择 ?? []) as (Obj | number | string)[]).filter((x): x is 阵地 => typeof x === 'string' && 空.includes(x as 阵地));
          上下文(item).本次选择 = undefined;
          if (!答案.length) 记录(g, '征召：没有指示物进场（个数 ', 个数, '）');
          else 征召(g, item.操控者, 步骤.指示物, 答案.length, 答案, 步骤.关键词);
          标记.征召已问 = undefined;
          break;
        }
      }
            征召(g, item.操控者, 步骤.指示物, 个数, 阵地表, 步骤.关键词);
      break;
    }
    case '放玩家标记': {
      const pl = g.players[item.操控者]!;
      加标记(g, pl, 步骤.标记, 步骤.数量);
      记录(g, 玩家名(pl), ' 得到 ', 步骤.数量, ' 个「', 步骤.标记, '」标记（共 ', 标记数量(pl, 步骤.标记), '）');
      break;
    }
    case '略过': {                                        for (const t of 解析受方(g, item, 步骤.目标)) {
        const p = typeof t === 'number' ? t : 有效控制器(g, t);
        const pl = g.players[p]!;
        pl.跳过[步骤.什么] = (pl.跳过[步骤.什么] ?? 0) + 1;
        记录(g, 玩家名(pl), ' 将略过下一次', 步骤.什么, '（共 ', pl.跳过[步骤.什么], ' 次）');
      }
      break;
    }
    case '放置标记': {
      for (const t of 解析受方(g, item, 步骤.目标)) {
        if (typeof t === 'number') continue;
        加标记(g, t, 步骤.标记, 步骤.数量);
        记录(g, 牌名(t), ' 得到 ', 步骤.数量, ' 个「', 步骤.标记, '」标记');
      }
      break;
    }
    case '移去标记': {
      for (const t of 解析受方(g, item, 步骤.目标)) {
        if (typeof t === 'number') continue;
        if (!t.标记[步骤.标记]) continue;
        移去标记(g, t, 步骤.标记, 步骤.数量);
        记录(g, 牌名(t), ' 移去 ', 步骤.数量, ' 个「', 步骤.标记, '」标记');
      }
      break;
    }
    case '持续': {
                  const 条件 = 步骤.条件 as Condition | undefined;
            const 时长 = 步骤.时长 === '直到回合结束' ? '直到回合结束'
        : 步骤.时长 === '下一次重置步骤' ? '下一次重置步骤' : '直到游戏结束';
      let 指定: number | undefined;
      let 受锁定: number[] | undefined;
            let 范围: Selector | undefined;
      if (步骤.目标 === '自己') {
        指定 = (item.来源 ?? item.card)?.iid;
      } else if (typeof 步骤.目标 === 'object' && 'selectAll' in 步骤.目标) {
        范围 = 步骤.目标.selectAll;
                                const 条件 = 代换目标引用(g, item, 范围)?.筛选 ?? [];
        受锁定 = 物件候选(g, { 控制器: item.操控者, item, 锚: item.来源 ?? item.card ?? null, 触发受方: 事件角色(g, item.事件), 记忆源: 记忆宿主(item) ?? undefined }, 条件)
          .map((o) => o.iid);
      } else if (步骤.目标 !== undefined) {
                const 受方们 = 解析受方(g, item, 步骤.目标 as RecipientRef).filter((x): x is Obj => typeof x !== 'number');
        if (受方们.length === 0) { 记录(g, '持续：目标解析为空，没有受方'); break; }
        if (受方们.length === 1) 指定 = 受方们[0]!.iid;
        else 受锁定 = 受方们.map((t) => t.iid);
      }
                  if (步骤.层?.操控权 !== undefined) {
        const 受 = 指定 !== undefined
          ? [取实体(item.来源 ?? item.card), ...item.目标.map(取实体)].filter((x): x is Obj => !!x && x.iid === 指定)
          : (范围 ? 候选目标(g, item.操控者, { 目标名: '_', 数量: { 最小: 1, 最大: 1 }, 选择: 范围 }, item.来源 ?? item.card).map((c) => c.obj) : []);
        for (const t of 受) {
          if (!t || t.区域 !== '战场') continue;
          if (有效控制器(g, t) === item.操控者) continue;                                                     const 空 = 阵地顺序.filter((x) => !g.players[item.操控者]!.阵地[x]);
          const 原始 = 上下文(item).本次选择 && 上下文(item).本次选择.length ? 上下文(item).本次选择[0] : undefined;
          const 答: 阵地 | null = typeof 原始 === 'string' && (阵地顺序 as readonly string[]).includes(原始)
            ? (原始 as 阵地) : null;
          if (答 === null) {
            if (空.length === 0) { 获得操控权时移动(g, t, item.操控者); continue; }                           上下文(item).曾占阵地 = 上下文(item).曾占阵地 === true || !!t.阵地;
            清出阵地(g, t);                                上下文(item).本次选择 = undefined;                                             item.待选择 = { 类型: '选', 选什么: '阵地',
              标签: '选择 ' + t.def.全名 + ' 移到哪个空阵地',
            玩家: item.操控者, 数量: { 最小: 1, 最大: 1 },
              候选: 空.map((x) => ({ 键: x as string, 名称: x as string })) };
            return;                                      }
          上下文(item).本次选择 = undefined;                     if (!g.players[item.操控者]!.阵地[答]) {
            清出阵地(g, t);
            写阵地(g, t, 答); g.players[item.操控者]!.阵地[答] = t;
            迎击检查(g, t, 答, item.操控者);
            if (上下文(item).曾占阵地) {
              派发移动(g, t);                 上下文(item).曾占阵地 = false;
            }
            记录(g, '301.8：', 牌名(t), ' 移到 ', 玩家名(g.players[item.操控者]), ' 的 ', 答);
          } else {
            获得操控权时移动(g, t, item.操控者);             }
        }
      }
      let 层求后: Record<string, unknown> | undefined;
      if (步骤.层) {
        const r = 定层值(g, item, 步骤.层 as unknown as Record<string, unknown>);
        if (!r) break;
        层求后 = r;
      }
            const 找在场 = (uid: number | undefined): Obj | null =>
        uid === undefined ? null : (g.战场.find((x) => x.iid === uid) ?? null);
      const 到期玩家 = 时长 === '下一次重置步骤'
        ? (() => {
            const u = 指定 !== undefined ? 找在场(指定) : (受锁定 && 受锁定.length ? 找在场(受锁定[0]) : null);
            return u && u.区域 === '战场' ? 有效控制器(g, u) : (item.操控者 + 1) % g.players.length;
          })()
        : undefined;
      加连续效应(g, {
        id: g.nextStackId++, 时间印记: g.nextStamp++, 来源: item.来源 ?? item.card ?? null,
        控制器: item.操控者, 时长, 范围, 受锁定, 指定, 条件, ...(到期玩家 !== undefined ? { 到期玩家 } : {}),
                载荷: {
          ...(层求后 ? { 层: 层求后 as never } : {}),
          ...(步骤.替代 ? { 替代: 步骤.替代 } : {}),
          ...(步骤.防止 ? { 防止: 步骤.防止 } : {}),
          ...(步骤.规则 ? { 规则: 步骤.规则 } : {}),
        },
      });
      const 替代说明 = 步骤.替代
        ? (Array.isArray(步骤.替代) ? 步骤.替代.find((x) => x.说明)?.说明 : 步骤.替代.说明)
        : undefined;
      记录(g, '持续效应（', 时长, '）：', (替代说明 ?? 牌名(item.card) ?? item.标签));
      break;
    }
    case '伤害': {
            const src = 步骤.来源 === '自身' ? (item.来源 ?? item.card)
        : (typeof 步骤.来源 === 'object' ? (解析受方(g, item, 步骤.来源)[0] as Obj | undefined) ?? null : null);
            const 受方: { 目标: Obj | number; 数量: number; 战斗伤害?: boolean; 射击伤害?: boolean }[] = [];
      for (const e2 of 步骤.事件) {
        
        const 算量 = (t: Obj | number): number => {
          const v = e2.点数;
          if (typeof v === 'number') return v;
          if (v === 'X') return item.宣告X ?? 0;                           if (v === '触发事件量') return 事件数量(item.事件);
          if (v === '来源武力') {
                        if (item.来源快照 && item.来源 && item.来源.iid !== item.来源快照.iid) return item.来源快照.武力 ?? 0;
            return src && typeof src !== 'number' ? 武力(g, src) : 0;
          }
          if (v && typeof v === 'object' && '武力' in v) {                   const r = 解析受方(g, item, (v as { 武力: RecipientRef }).武力).find((x): x is Obj => typeof x !== 'number');
            return r ? 武力(g, r) : 0;
          }
          return typeof t === 'number' ? 0 : 武力(g, t);                 };
                        const se = e2.受方 as unknown as { selectRelation?: string; 相对?: unknown };
        if (se && typeof se === 'object' && se.selectRelation) {
                              const 指定 = se.相对 != null
            ? 解析受方(g, item, se.相对).find((x): x is Obj => typeof x !== 'number')
            : undefined;
          if (se.相对 != null && !指定) continue;
          const 信 = 指定
            ? { 阵地: 指定.阵地, 操控者: 有效控制器(g, 指定) }
            : 取来源位置(g, item);
          if (信 && 信.阵地) {
            const 自己 = g.players[信.操控者]!;
            const 敌 = g.players[(信.操控者 + 1) % g.players.length]!;
            const 邻 = se.selectRelation === '相邻';
            const 位: 阵地[] = se.selectRelation === '相对' ? [相对阵地(信.阵地)!]
              : 邻 ? 相邻阵地(信.阵地) : 斜对阵地(信.阵地);
            for (const x of 位) {
              const t = 邻 ? 自己.阵地[x] : 敌.阵地[x];
              if (t) 受方.push({ 目标: t, 数量: 算量(t), 战斗伤害: 步骤.战斗伤害, 射击伤害: item.能力名 === '射击' });
            }
          } else 记录(g, '伤害：selectRelation 算不出锚点（来源没有阵地，也没有 LKI 阵地），这条跳过');
          continue;
        }
                for (const t of 解析受方(g, item, e2.受方)) {
          受方.push({ 目标: t, 数量: 算量(t), 战斗伤害: 步骤.战斗伤害, 射击伤害: item.能力名 === '射击' });
        }
      }

      if (受方.length === 0) { 记录(g, '伤害：解析不到受方，跳过'); break; }
      {
        const 首 = 受方[0]!;
        const 条目: 伤害条目 = { 目标: 首.目标, 数量: 首.数量, 来源: src ?? null, 战斗伤害: 首.战斗伤害, 射击伤害: 首.射击伤害 };
        const 首选序 = undefined as string[] | undefined;
        const 结果 = yield* 伤害事件G(g, src, 受方, 首选序, 步骤.记到,
          步骤.战斗伤害 ? { 类型: '战斗' } : {
            类型: '效应',
            载体: item.种类 === '令符' ? '令符' : '能力',
            效应实例: item.id,
          });
                item.产物 = 结果.filter((r) => r.数量 > 0 && typeof r.目标 !== 'number').map((r) => r.目标);
      }
      break;
    }
    case '抓牌': {
            const n = typeof 步骤.数量 === 'number' ? 步骤.数量 : 取值(g, item.操控者, 步骤.数量, item.来源 ?? undefined, 记忆宿主(item) ?? undefined, item.宣告X, item.事件);
            for (const p of 解析玩家们(g, item, 步骤.玩家)) {
        yield* 抓牌G(g, p, n);
        上下文(item).事件替代序 = undefined;
      }
      break;
    }

function 取实例列表(值: unknown): number[] {
  if (!Array.isArray(值)) return [];
  return 值
    .map((x) => (typeof x === 'number' ? x : (x && typeof x === 'object' && 'iid' in x ? (x as { iid: number }).iid : undefined)))
    .filter((x): x is number => typeof x === 'number');
}


function 付数字费待选择(g: GameState, 玩家: number, 费: number, 对象?: 支付对象) {
  return {
    类型: '选' as const, 选什么: '支付源' as const,
    标签: '支付 ' + 费 + ' 点数字费用：选你的领土（可多选）',
    玩家, 数量: { 最小: 费, 最大: 费 },       可取消: true,                            候选: 可支付来源(g, 玩家, 对象).map((x) => ({ 键: x.iid, 名称: x.名称, 提供: x.提供 })),
  };
}
    
    case '支付': {
      const 数 = (步骤 as unknown as { 点数?: { 最小?: number; 最大?: number } }).点数;
      const 费 = 数?.最小 ?? 0;         const 谁 = item.操控者;
      const 支付物 = item.来源 ?? item.card;
      const 支付对象: 支付对象 | undefined = 支付物 ? { 物件: 支付物, 用途: '效应支付' } : undefined;
      if (费 <= 0) { item.上一步生效 = true; 可选完成(item, true); break; }
      if (!可支付数字费用(g, 谁, 费, 支付对象)) {
        item.上一步生效 = false;
        可选失败(item);
        记录(g, 玩家名(g.players[谁]), ' 付不起 ', 费, ' 点，这一步跳过');
        break;
      }
      let 已 = 取实例列表(上下文(item).本次选择);
      if (!已.length) {
        yield* 问面板G(g, item, 付数字费待选择(g, 谁, 费, 支付对象));
        已 = 取实例列表(上下文(item).本次选择);
      }
      上下文(item).本次选择 = undefined;
      if (!支付数字费用(g, 谁, 费, 已, 支付对象)) {
        item.上一步生效 = false;
        可选失败(item);
        记录(g, 玩家名(g.players[谁]), ' 支付的领土不足 ', 费, ' 点，跳过');
        break;
      }
      item.上一步生效 = true;
      可选完成(item, true);
      记录(g, 玩家名(g.players[谁]), ' 支付了 ', 费, ' 点');
      break;
    }
    case '取消': {
        for (const t of 取目标们(item, 步骤.to.目标)) {
      const 栈id = 取堆叠项(t);
      const idx = 栈id !== undefined
        ? g.stack.findIndex((x) => x.id === 栈id)
        : g.stack.findIndex((x) => x.card === 取实体(t));
      if (idx >= 0) {
        const 目标项 = g.stack[idx]!;
        if (目标项.card && 有自身限制(g, 目标项.card!, '被取消')) {
          记录(g, '取消失败：', 牌名(目标项.card), ' 不能被取消');
          continue;
        }
        const rm = 堆叠取第(g, idx);
        记录(g, '取消 ', (rm!.card ? 牌名(rm!.card) : rm!.标签));
        if (rm!.card && rm!.复制令符) {
                    从当前区域摘除(g, rm!.card, '暂存');
          写区域(g, rm!.card, '暂存');
        } else if (rm!.card) 置入墓地(g, rm!.card);            } else 记录(g, '取消失败：目标不在堆叠');
      continue;
        }
        break;
    }
    case '改目标': {
            const t = 取目标项(item, 步骤.令符.目标);
      const 栈id = 取堆叠项(t);
      const 目标栈 = 栈id !== undefined
        ? g.stack.find((x) => x.id === 栈id)
        : g.stack.find((x) => x.card === 取实体(t));
      if (!目标栈) { 记录(g, '改目标：目标不在堆叠'); break; }
      if (上下文(item).改目标?.栈id !== 目标栈.id) 上下文(item).改目标 = { 栈id: 目标栈.id, 索引: 0 };
      if (!目标栈.目标?.length || !目标栈.目标规格?.length) { 上下文(item).改目标 = undefined; break; }
      const 规格 = 目标栈.目标规格;
      const 取规格 = (i: number) => 规格[Math.min(i, 规格.length - 1)]!;
      const 候选键2 = (c: 候选) => c.obj ? c.obj.iid : c.堆叠项 !== undefined ? '堆叠' + c.堆叠项 : '玩家' + c.玩家!;
      const 候选名 = (c: 候选) => c.obj ? c.obj.def.全名 : c.堆叠项 !== undefined
        ? (g.stack.find((x) => x.id === c.堆叠项)?.标签 ?? '（堆叠项）')
        : g.players[c.玩家!]!.name;
      const 当前候选 = (x: 目标): 候选 => typeof x === 'number' ? { obj: null, 玩家: x }
        : '堆叠项' in x ? { obj: null, 玩家: null, 堆叠项: x.堆叠项 }
        : { obj: x, 玩家: null };
            if (上下文(item).本次选择 !== undefined) {
        const 答 = 上下文(item).本次选择[0];
        if (答 !== undefined) {
          const 新: 目标 | undefined = typeof 答 === 'string'
            ? 答.startsWith('玩家') ? Number(答.slice(2))
              : 答.startsWith('堆叠') ? { 堆叠项: Number(答.slice(2)) } : undefined
            : 答 as 目标;
          if (新 !== undefined) {
            const i = 上下文(item).改目标.索引;
            const sp = 取规格(i);
            目标栈.目标[i] = 新;
            (目标栈.目标槽 ??= {})[目标键(目标栈, sp.目标名)] = 新;
          }
        }
        上下文(item).本次选择 = undefined;
        上下文(item).改目标.索引++;
      }
      while (上下文(item).改目标.索引 < 目标栈.目标.length) {
        const i = 上下文(item).改目标.索引;
        const 当前 = 目标栈.目标[i]!;
        const sp = 取规格(i);
        let 锚: Obj | null = 目标栈.来源 ?? 目标栈.card ?? null;
        const 候 = 候选目标(g, 目标栈.操控者, sp, 锚, true, 事件角色(g, 目标栈.事件), 记忆宿主(目标栈) ?? undefined);
        const 当前键 = 候选键2(当前候选(当前));
        const 其他键 = new Set(目标栈.目标.filter((_, j) => j !== i).map((x) => 候选键2(当前候选(x))));
        let 列 = 候.filter((c) => !其他键.has(候选键2(c)));
                        if (!列.some((c) => 候选键2(c) === 当前键)) 列.push(当前候选(当前));
        if (列.length === 0) { 上下文(item).改目标.索引++; continue; }
        item.待选择 = { 类型: '选', 选什么: '物件', 玩家: item.操控者,
          标签: '改目标：' + 候选名(当前候选(当前)) + '（' + (i + 1) + '/' + 目标栈.目标.length + '）',
          数量: { 最小: 1, 最大: 1 },
          候选: 列.map((c) => ({ 键: 候选键2(c), 名称: 候选名(c) })) };
        return;
      }
      上下文(item).改目标 = undefined;
      item.上一步生效 = true;
      break;
    }
    case '放逐直到': {
      const 源 = 步骤.来源 ? 解析受方(g, item, 步骤.来源).find((x): x is Obj => typeof x !== 'number' && !!x) : (item.来源 ?? item.card ?? undefined);
      if (!源) { 记录(g, '放逐直到：找不到返回来源，按普通放逐处理'); for (const t of 解析受方(g, item, 步骤.目标)) if (typeof t !== 'number') 放逐(g, t); break; }
      for (const t of 解析受方(g, item, 步骤.目标)) {
        if (typeof t === 'number') continue;
        放逐(g, t);
        (g.放逐直到 ??= []).push({ 来源iid: 源.iid, 卡iid: t.iid });
        记录(g, 牌名(t), ' 被放逐，直到 ', 源.def.全名, ' 离场');
      }
      break;
    }
    case '放逐':
      for (const t of 解析受方(g, item, 步骤.to)) {
        const 牌 = 当前牌(g, t);
        if (牌) 放逐(g, 牌);
      }
      break;
    case '移动': {
            item.上一步生效 = true;
      
      if (步骤.去处 === '阵地') {
        const 目规 = (步骤 as { 阵地到?: 阵地目的地 }).阵地到;
        if (!目规) { 记录(g, '移动（阵地）：卡数据没写 阵地到'); break; }
        const 是位单位 = (x: 目标 | undefined): x is Obj =>
          !!x && typeof x !== 'number' && !('堆叠项' in x) && 是类别(g, x as Obj, '单位');
                const 走们: Obj[] = (步骤.to && typeof 步骤.to === 'object' && '目标' in 步骤.to)
          ? (item.目标 ?? []).filter(是位单位)
          : 解析受方(g, item, 步骤.to).filter(是位单位);
        if (!走们.length) { 记录(g, '移动（阵地）：找不到单位'); 可选失败(item); break; }
        const 进度键 = item as unknown as { 移到进度?: number };
        const 进度 = 进度键.移到进度 ?? 0;
        const 走 = 走们[进度];
        if (!走) break;
        
        const 半场主 = (u: Obj): number => 有效控制器(g, u);
        const 谁挑 = 步骤.问谁 !== undefined ? (解析玩家们(g, item, 步骤.问谁)[0] ?? item.操控者) : item.操控者;
        
        const 名额 = 目规.数量
          ?? { 最小: 1, 最大: 1 };
        
        const 挂问 = (u: Obj): boolean => {
          const 主 = 半场主(u);
    const 空 = 阵地候选(g, u, '筛选' in 目规 ? 目规.筛选 : undefined);
          if (!空.length) { 记录(g, '移动（阵地）：', 玩家名(g.players[主]), ' 没有空阵地'); 可选失败(item); return false; }
          item.待选择 = { 类型: '选', 选什么: '阵地',
            标签: '选择 ' + u.def.全名 + ' 移到哪个空阵地（' + g.players[主]!.name + ' 的空阵地）',
            玩家: 谁挑, 阵地玩家: 主, 数量: 名额,
            候选: 空.map((x) => ({ 键: x, 名称: x })),
            ...(上下文(item).可选当前 ? { 可取消: true } : {}) };
          return true;
        };
        let 目的: 阵地 | null = null;
        const 目的地主 = 半场主(走);
        if ('记忆' in 目规) {
                    const 值 = 读记忆(item, 目规.记忆);
          目的 = typeof 值 === 'string' ? (值 as 阵地) : null;
          if (目的 === null) { 记录(g, '移动（阵地）：记忆 ', 目规.记忆, ' 里没有阵地'); break; }
          const 空 = 阵地顺序.filter((s2) => !g.players[目的地主]!.阵地[s2]);
          if (!空.includes(目的)) { 记录(g, '移动（阵地）：', 目的, ' 不是空阵地'); break; }
        } else {
                              if (上下文(item).本次选择 === undefined) { if (!挂问(走)) break; return; }
          const 答 = 上下文(item).本次选择[0];
          上下文(item).本次选择 = undefined;
          if (答 === undefined && 名额.最小 === 0) { 记录(g, '移动（阵地）：没有选择阵地，不移动'); break; }
          目的 = typeof 答 === 'string' ? (答 as 阵地) : null;
          const 空 = 阵地顺序.filter((s2) => !g.players[目的地主]!.阵地[s2]);
          if (目的 === null || !空.includes(目的)) { 记录(g, '移动（阵地）：选的目的地不合法'); break; }
        }
        if (目的 === null) { 记录(g, '移动（阵地）：目的地为空'); break; }
                if (走.阵地 === 目的 && 阵地所有者(g, 走) === 目的地主) 记录(g, 走.def.全名, ' 已经在 ', 目的);
        else {
          const 旧阵 = 走.阵地;
          if (旧阵 !== null) g.players[阵地所有者(g, 走)!]!.阵地[旧阵] = null;
          const 新主 = g.players[目的地主]!;
                    const 原 = 新主.阵地[目的];
          if (原) {
            记录(g, '取消此能力：', 目的, ' 上有 ', 原.def.全名, '（701.16a / 066 释疑）');
            上下文(item).步骤游标 = item.steps.length;
            return;
          }
          写阵地(g, 走, 目的); 新主.阵地[目的] = 走;
          记录(g, 走.def.全名, ' 移动到 ', 目的);
          派发移动(g, 走);                    
          迎击检查(g, 走, 目的, 目的地主);
        }
        进度键.移到进度 = 进度 + 1;
        if (进度 + 1 < 走们.length) {
                    上下文(item).本次选择 = undefined;
          if (!挂问(走们[进度 + 1]!)) break;
          return;
        }
        break;
      }

                  const 已洗入 = new Set<number>();
            const 谁的 = 步骤.玩家 !== undefined ? (解析玩家们(g, item, 步骤.玩家)[0] ?? item.操控者) : item.操控者;
      const 批量 = 步骤.selectAll
            ? 候选目标(g, 谁的, { 目标名: '_', 数量: { 最小: 1, 最大: 1 }, 选择: 步骤.selectAll }, item.来源 ?? item.card, false)
            .map((c) => c.obj).filter((x): x is Obj => !!x)
                                    .filter((x) => 步骤.玩家 === undefined || 当前拥有者(g, x) === 谁的)
        : null;
                              if (!['手牌', '牌库', '牌库顶', '牌库底', '墓地', '放逐区'].includes(步骤.去处)) {
        记录(g, '⚠ 移动：未知的目的地「', 步骤.去处, '」—— 按「手牌」处理，请检查卡数据');
      }
      const 洗入 = 步骤.去处 === '牌库';
    const 到底 = 步骤.去处 === '牌库底';
      const 目的区: Zone = (步骤.去处 === '牌库顶' || 洗入 || 到底) ? '牌库'
        : 步骤.去处 === '墓地' ? '墓地'
        : 步骤.去处 === '放逐区' ? '放逐区'
        : '手牌';                             const 搬 = (t: Obj) => {
        const 曾战场 = t.区域 === '战场';
        移到区域(g, t, 目的区);
        if (到底) {
                    const lib = g.players[当前拥有者(g, t)]!.library;
          const i2 = lib.indexOf(t);
          if (i2 >= 0) { lib.splice(i2, 1); lib.unshift(t); }
        }
        记录(g, 牌名(t), (目的区 === '手牌' ? ' 被移回其拥有者手上' : 到底 ? ' 被置于其拥有者的牌库底' : 目的区 === '牌库' ? ' 被置于其拥有者的牌库顶' : 目的区 === '墓地' ? ' 被置于其拥有者的墓地' : ' 被放逐'));
                if (曾战场) 记事件(g, '离开战场', { 离场角色: t.lastKnown ?? 拍LKI(g, t) });
                if (洗入) 已洗入.add(当前拥有者(g, t));
      };
      if (批量) { for (const x of 批量) 搬(x); item.产物 = 批量; for (const p2 of 已洗入) 洗牌(g.players[p2]!.library, g.随机源); break; }
                        const 受方们: Obj[] = !步骤.to
        ? (步骤.选 ? ((上下文(item).本次选择 ?? []) as (Obj | number | string)[]).map((x) => 当前牌(g, x)).filter((x): x is Obj => !!x) : [])
        : 解析受方(g, item, 步骤.to).map((x) => 当前牌(g, x)).filter((x): x is Obj => !!x);
      if (!受方们.length) { 记录(g, '移动：找不到目标'); break; }
                        if ((步骤.去处 === '牌库顶' || 步骤.去处 === '牌库底')
        && 受方们.every((t) => t.区域 === '牌库')) {
        const 组 = new Map<number, Obj[]>();
        for (const t of 受方们) {
          const 主 = 当前拥有者(g, t);
          const 列 = 组.get(主) ?? [];
          列.push(t); 组.set(主, 列);
        }
        for (const [主, 列] of 组) {
          const 库 = g.players[主]!.library;
          for (const t of 列) { const i2 = 库.indexOf(t); if (i2 >= 0) 库.splice(i2, 1); }
          if (步骤.去处 === '牌库底') 库.unshift(...列);                           else 库.push(...[...列].reverse());                                    }
        记录(g, 受方们.map((t) => 牌名(t)).join('、'), ' 被置于其拥有者的牌库', (步骤.去处 === '牌库底' ? '底' : '顶'));
        item.产物 = 受方们;
        break;
      }
      for (const t of 受方们) 搬(t);
      item.产物 = 受方们;                for (const p3 of 已洗入) 洗牌(g.players[p3]!.library, g.随机源);
      break;
    }
    case '记忆': {
            const 步 = 步骤 as {
        键: string;
        运算?: '设为' | '加上' | '减去' | '乘' | '追加' | '删除' | '清空' | '并集' | '差集';
        从?: RecipientRef;
        取?: '武力' | '体力上限' | '打出费用' | '费用值' | '伤害' | '玩家号' | '相对阵地';
        值?: number | Value;
        左?: 记忆集合;
        右?: 记忆集合;
        范围?: '来源' | '本能力';
      };
      const 本能力 = 步.范围 === '本能力';
      const 读 = (): unknown => (本能力 ? item.记忆?.[步.键] : 读记忆(item, 步.键));
      const 写 = (v: unknown): void => {
        if (本能力) (item.记忆 ??= {})[步.键] = v;
        else 存记忆(g, item, 步.键, v);
      };
      if (步.运算 === '清空') {
        if (本能力) { if (item.记忆) delete item.记忆[步.键]; }
        else { const 宿 = 记忆宿主(item); if (宿) delete 宿.记忆[步.键]; }
        break;
      }
      if (步.运算 === '并集' || 步.运算 === '差集') {
        const 读集合 = (v: 记忆集合 | undefined): (string | number)[] => {
          const 原 = v && !Array.isArray(v) && '记忆' in v
            ? (本能力 ? item.记忆?.[v.记忆] : 读记忆(item, v.记忆))
            : v;
          const 列 = Array.isArray(原) ? 原 : (原 === undefined ? [] : [原]);
          return 列.filter((x): x is string | number => typeof x === 'string' || typeof x === 'number');
        };
        const 左集 = 步.左 !== undefined ? 读集合(步.左) : 读集合({ 记忆: 步.键 });
        const 右集 = 读集合(步.右);
        const 结果 = 步.运算 === '并集'
          ? [...new Set([...左集, ...右集])]
          : [...new Set(左集)].filter((x) => !右集.includes(x));
        写(结果);
        break;
      }
      const 解析数 = (o: Obj): number => {
                if (!('sick' in (o as unknown as Record<string, unknown>))) {
          const p = o as unknown as LKI;
          if (步.取 === '武力') return p.武力 ?? 0;
          if (步.取 === '体力上限') return p.体力上限 ?? 0;
          if (步.取 === '伤害') return p.damage;
        }
        const d = o.def;
        if (步.取 === '武力') return 武力(g, o);
        if (步.取 === '体力上限') return 体力上限(g, o);
        if (步.取 === '打出费用') return typeof d.打出费用 === 'number' ? d.打出费用 : 0;
        if (步.取 === '费用值') { const v = 牌面费用值(d.打出费用); return v === 'X' ? 0 : v; }
        return 当前伤害(g, o);
      };
      const 求值 = (): unknown => {
        if (步.值 !== undefined) {
          return typeof 步.值 === 'number' ? 步.值
            : 取值(g, item.操控者, 步.值, item.来源 ?? undefined, 记忆宿主(item) ?? undefined, item.宣告X, item.事件);
        }
        if (步.从 === undefined) return undefined;
        const 们 = 解析受方(g, item, 步.从);
        if (步.取 === '玩家号') return 们.find((x): x is number => typeof x === 'number');
        const 物件们 = 们.filter((x): x is Obj => typeof x !== 'number');
        if (步.取 === '相对阵地') {
          const 锚 = 物件们[0];
          return 锚 && 锚.阵地 ? (相对阵地(锚.阵地) ?? undefined) : undefined;
        }
        if (!步.取) return 物件们.length === 1 ? 物件们[0] : 物件们;
    if (步.取 !== '武力' && 步.取 !== '体力上限' && 步.取 !== '打出费用' && 步.取 !== '费用值' && 步.取 !== '伤害' && 步.取 !== '数量') {
      const 列 = 物件们.map((o) => 取特征值(g, o, 步.取 as never, 有效特征(g, o)));
      return 列.length === 1 ? 列[0] : 列.flat();
    }
        const 数们 = 物件们.map(解析数);
        return 数们.length === 1 ? 数们[0] : 数们;
      };
      const 运算 = 步.运算 ?? '设为';
      if (运算 === '设为') {
        const v = 求值();
        if (v === undefined) break;
        写(v);
        break;
      }
      if (运算 === '追加') {
        const v = 求值();
        if (v === undefined) break;
        const 旧 = 读();
        const 列 = Array.isArray(旧) ? [...旧] : (旧 === undefined ? [] : [旧]);
        for (const x of (Array.isArray(v) ? v : [v])) if (x !== undefined) 列.push(x);
        写(列);
        break;
      }
      if (运算 === '删除') {
        const v = 求值();
        const 旧 = 读();
        const 列 = Array.isArray(旧) ? [...旧] : (旧 === undefined ? [] : [旧]);
        const 删 = Array.isArray(v) ? v : [v];
        const 键们 = new Set(删.filter((x) => x !== undefined).map((x) => (typeof x === 'number' ? x : (x as Obj).iid)));
        const 留 = 列.filter((x) => !键们.has(typeof x === 'number' ? x : (x as Obj).iid));
        写(留.length === 1 ? 留[0] : 留);
        break;
      }
            const v = 求值();
      const n = Number(Array.isArray(v) ? v[0] : (v ?? 0));
      const 旧 = 运算 === '乘' ? Number(读() ?? 1) : Number(读() ?? 0);
      const 新 = 运算 === '加上' ? 旧 + n : 运算 === '减去' ? 旧 - n : 旧 * n;
      写(新);
      break;
    }
    case '横置': {
            let 横了 = 0;
      for (const t2 of 解析受方(g, item, 步骤.to)) {
        if (typeof t2 === 'number' || 当前横置(g, t2)) continue;
        写横置(g, t2, true);
        记录(g, 牌名(t2), ' 被横置');
        记事件(g, '成为横置', { 横置角色: 拍LKI(g, t2) });
        排队单位事件触发(g, '成为横置', t2);
        横了++;
      }
            item.上一步生效 = 横了 > 0;
      break;
    }
    case '翻牌库顶': for (const p of 解析玩家们(g, item, 步骤.玩家)) {
                        const pl2 = g.players[p]!;
      const 全库 = pl2.library.length;
    let n2 = 全库;
    if (步骤.数量 === '直到') {
      const 条 = 步骤.直到 ?? { 张数: 1 };
      let 数 = 0; n2 = 0;
      for (let i = 全库 - 1; i >= 0; i--) {
        n2++;
        if (!条.筛选 || 符合筛选(g, pl2.library[i]!, 条.筛选, 有效特征(g, pl2.library[i]!))) 数++;
        if (数 >= 条.张数) break;
      }
      记录(g, '翻牌库顶（直到 ', 条.张数, ' 张', (条.筛选 ? '符合筛选的' : ''), '）：共 ', n2, ' 张');
    } else {
      n2 = Math.min(步骤.数量, 全库);
    }
      const 翻 = pl2.library.slice(-n2).reverse();                for (const c of 翻) {
                const r = 步骤.分流.find((x) => !x.筛选 || 符合筛选(g, c, x.筛选, 有效特征(g, c))) ?? 步骤.分流[步骤.分流.length - 1]!;
                        if (r.去处 === '暂存') { 移到区域(g, c, '暂存'); (item.暂存 ??= []).push(c); 记录(g, 牌名(c), ' → 暂存（等下一步放）'); continue; }
        const 区: Zone = r.去处 === '墓地' ? '墓地'
          : r.去处 === '放逐区' ? '放逐区'
          : r.去处 === '战场' ? '战场'
          : (r.去处 === '牌库顶' || r.去处 === '牌库底') ? '牌库'
          : '手牌';
        移到区域(g, c, 区);
                if (r.去处 === '牌库底') { const 库 = pl2.library; const i3 = 库.indexOf(c); if (i3 >= 0) { 库.splice(i3, 1); 库.unshift(c); } }
        if (r.去处 === '战场' && r.横置) 写横置(g, c, true);
        排队单位事件触发(g, '成为横置', c);
        记录(g, 牌名(c), ' → ', r.去处);
      }
    } break;
    case '决斗': {
            if (步骤.逐个) {
                for (const a of 解析受方(g, item, 步骤.甲)) {
          if (typeof a === 'number') continue;
          const 子 = { ...item, 来源: a } as StackItem;
          const b = 解析受方(g, 子, 步骤.乙).find((x): x is Obj => typeof x !== 'number');
          if (!b || a === b) continue;
          if (a.区域 !== '战场' || b.区域 !== '战场' || !是类别(g, a, '单位') || !是类别(g, b, '单位')) continue;
          记录(g, 牌名(a), ' 与 ', 牌名(b), ' 决斗（701.10）');
          伤害事件(g, null, [{ 目标: a, 数量: 武力(g, b) }, { 目标: b, 数量: 武力(g, a) }]);
        }
        break;
      }
      const 解斗 = (r: RecipientRef) => 解析受方(g, item, r).find((x): x is Obj => typeof x !== 'number');
      const 甲 = 解斗(步骤.甲); const 乙 = 解斗(步骤.乙);
            const 可斗 = (o: Obj | undefined): o is Obj => !!o && o.区域 === '战场' && 是类别(g, o, '单位');
      if (!可斗(甲) || !可斗(乙)) { 记录(g, '决斗（701.10b）：有一方已不在战场上或不再是单位，不造成伤害'); break; }
      if (甲 === 乙) {
                const 双倍 = 武力(g, 甲) * 2;
        记录(g, 甲.def.全名, ' 与自己决斗（701.10c）：受到 ', 双倍, ' 点伤害');
        伤害事件(g, item.来源 ?? item.card ?? null, [{ 目标: 甲, 数量: 双倍 }]);
        break;
      }
      记录(g, 甲.def.全名, ' 与 ', 乙.def.全名, ' 决斗（701.10）');
            伤害事件(g, null, [
        { 目标: 甲, 数量: 武力(g, 乙) },           { 目标: 乙, 数量: 武力(g, 甲) },         ]);
      break;
    }
    case '附上': {
            const 挂 = 解析受方(g, item, 步骤.to).find((x): x is Obj => typeof x !== 'number');
      const 新主 = 解析受方(g, item, 步骤.在).find((x): x is Obj => typeof x !== 'number');
      if (!挂 || !新主) { 记录(g, '附上：找不到要挂的牌或新的单位'); break; }
      if (步骤.佩带) 写佩带在(g, 挂, 新主.iid); else 写附属在(g, 挂, 新主.iid);
      记录(g, 挂.def.全名, (步骤.佩带 ? ' 佩带在 ' : ' 附属在 '), 新主.def.全名, ' 上（102）');
      break;
    }
    case '交换阵地': {
            const 甲 = 解析受方(g, item, 步骤.甲).find((x): x is Obj => typeof x !== 'number');
      const 乙 = 解析受方(g, item, 步骤.乙).find((x): x is Obj => typeof x !== 'number');
      if (!甲 || !乙 || !甲.阵地 || !乙.阵地) { 记录(g, '交换阵地：有一方没占阵地'); break; }
      const 甲阵 = 甲.阵地, 乙阵 = 乙.阵地;
      const 甲主 = g.players[阵地所有者(g, 甲)!]!;
      const 乙主 = g.players[阵地所有者(g, 乙)!]!;
      甲主.阵地[甲阵] = 乙;
      乙主.阵地[乙阵] = 甲;
      写阵地(g, 甲, 乙阵);
      写阵地(g, 乙, 甲阵);
      记录(g, 甲.def.全名, ' 与 ', 乙.def.全名, ' 交换阵地（', 甲阵, ' ⇄ ', 乙阵, '）');
      派发移动(g, 甲, { 交换对象: 乙 });
      派发移动(g, 乙, { 交换对象: 甲 });
      迎击检查(g, 甲, 乙阵, 乙主.index);
      迎击检查(g, 乙, 甲阵, 甲主.index);
      break;
    }
    case '守望': {
            const 谁的 = item.操控者;
      let 限谁: number | undefined;
      if (步骤.操控者 !== undefined) {
        const 解 = 解析受方(g, item, 步骤.操控者).find((x) => typeof x === 'number');
        if (解 === undefined) { 记录(g, '守望：找不到那个玩家'); break; }
        限谁 = 解;
      }
      g.守望.push({
        事件: 步骤.事件, 步骤: 步骤.步骤, 阶段: 步骤.阶段, 操控者: 限谁,
        时长: 步骤.时长 ?? '直到回合结束', 谁的,
        能力: 步骤.能力, 来源: item.card ?? item.来源 ?? null,
        记忆: { ...(记忆宿主(item)?.记忆 ?? {}), ...(item.记忆 ?? {}) },
        标签: (item.card ?? item.来源)?.def.全名 + ' 的延迟触发（' + 步骤.事件 + '）',
      });
      记录(g, '登记延迟触发（603.7）：', 步骤.事件, ...(限谁 !== undefined ? ['（限 ', 玩家名(g.players[限谁]), ' 操控的）'] : []), '，', (步骤.时长 === '下一次' ? '下一次' : '直到回合结束'));
      break;
    }

      case '条件执行': {
        
        const 段 = 步骤 as { 条件?: Condition; 目标?: TargetSpec[]; 效应: ResolveStep[] };
        const 锚 = item.来源 ?? item.card ?? null;
        const 控 = 锚 ? 有效控制器(g, 锚) : item.操控者;
                                let 缺目标 = false;
        for (const spec of 段.目标 ?? []) {
          const v = 取步骤目标项(item, spec.目标名);
          if (v === undefined) { 缺目标 = true; break; }
          item.目标槽 ??= {};
          item.目标槽[spec.目标名] = v as 目标;
          if (!item.目标.includes(v as 目标)) { item.目标.push(v as 目标); 记目标实例(item, v as 目标); }
        }
        if (缺目标) {
          记录(g, (item.标签 ?? ''), '：这一段没有在进堆叠时指定目标，跳过');
          item.上一步生效 = false;
          break;
        }
                const 已到 = 上下文(item).子步 && 上下文(item).子步.步 === 上下文(item).步骤游标 ? 上下文(item).子步.子 : 0;
        上下文(item).子步 = undefined;
        let 结束 = true;
        for (let k = 已到; k < 段.效应.length; k++) {
          const 子 = 段.效应[k]!;
          if (k > 已到 && 子.条件 !== undefined && !判断(g, 控, 子.条件, 锚 ?? undefined, item)) continue;
          yield* 执行子步G(g, item, 子);
                    if (找互动引用(子)) 上下文(item).本次选择 = undefined;
          if (item.待选择) {
            上下文(item).子步 = { 步: 上下文(item).步骤游标 ?? 0, 子: k };
            结束 = false;
            break;
          }
        }
        if (结束) item.上一步生效 = true;
        break;
      }
      case '重复': {
      
      const 步 = 步骤 as unknown as { 终止: Condition; 效应: ResolveStep[]; 最多?: number };
      const 键 = 上下文(item).步骤游标 ?? 0;
      上下文(item).重复轮 ??= {};
      let 轮 = 上下文(item).重复轮[键] ?? 0;
      const 上限 = 步.最多 ?? 99;
      const 锚 = item.来源 ?? item.card ?? null;
      for (;;) {
        const 已到 = 上下文(item).子步 && 上下文(item).子步.步 === 键 ? 上下文(item).子步.子 : 0;
        上下文(item).子步 = undefined;
        item.上一步生效 = undefined;
        let 挂起 = false;
        for (let k = 已到; k < 步.效应.length; k++) {
          const 子 = 步.效应[k]!;
          const 子条件 = (子 as { 条件?: Condition }).条件;
          if (子条件 !== undefined && !判断(g, item.操控者, 子条件, 锚 ?? undefined, item)) continue;
          yield* 执行子步G(g, item, 子);
                    if (找互动引用(子)) 上下文(item).本次选择 = undefined;
          if (item.待选择) { 上下文(item).子步 = { 步: 键, 子: k }; 挂起 = true; break; }
        }
        if (挂起) return;
        轮 += 1;
        上下文(item).重复轮[键] = 轮;
        if (判断(g, item.操控者, 步.终止, 锚 ?? undefined, item)) break;
                if (item.上一步生效 === false) { 记录(g, (item.标签 ?? ''), '：这一轮没有产生效果，停止'); break; }
        if (轮 >= 上限) { 记录(g, (item.标签 ?? ''), '：重复达到上限 ', 上限, ' 次，停止'); break; }
      }
      item.上一步生效 = true;
      break;
    }
    case '选项': {
        
        const 步 = 步骤 as { 标签?: string; 玩家?: 玩家指向; 记到?: 记到规格; 选项: { 标签: string; 值?: string | number; 效应?: ResolveStep[] }[] };
        const 选者 = 步.玩家 !== undefined ? (解析玩家们(g, item, 步.玩家)[0] ?? item.操控者) : item.操控者;
        let 下标: number | undefined;
        if (上下文(item).本次选择 !== undefined) {
          const 键 = 上下文(item).本次选择[0];
          上下文(item).本次选择 = undefined;
          下标 = typeof 键 === 'string' ? Number(键) : (typeof 键 === 'number' ? 键 : undefined);
        }
        if (下标 === undefined) {
          item.待选择 = {
            类型: '选', 选什么: '选项', 玩家: 选者,
            标签: 步.标签 ?? '选择一项', 数量: { 最小: 1, 最大: 1 },
                        候选: 步.选项.map((o, i) => ({ 键: String(i), 名称: o.标签 })),
          };
          return;
        }
        const 项 = 步.选项[下标];
        if (!项) { 记录(g, '选项：选项下标不合法（', 下标, '）'); break; }
        记录(g, (步.标签 ?? '选择'), ' → ', 项.标签);
        item.产物 = 项.值 ?? 下标;
                const 已到 = 上下文(item).子步 && 上下文(item).子步.步 === 上下文(item).步骤游标 ? 上下文(item).子步.子 : 0;
        上下文(item).子步 = undefined;
        const 列 = 项.效应 ?? [];
        for (let k = 已到; k < 列.length; k++) {
          const 子 = 列[k]!;
          if (k > 已到 && 子.条件 !== undefined && !判断(g, item.操控者, 子.条件, item.来源 ?? item.card ?? undefined, item)) continue;
          yield* 执行子步G(g, item, 子);
          if (找互动引用(子)) 上下文(item).本次选择 = undefined;
          if (item.待选择) { 上下文(item).子步 = { 步: 上下文(item).步骤游标 ?? 0, 子: k }; break; }
        }
        item.上一步生效 = true;
        break;
      }
      case '观星': {
                                                      const 谁 = 步骤.玩家 ?? item.操控者;
      const pl = g.players[谁]!;
      const X = typeof 步骤.数量 === 'number' ? 步骤.数量
        : 取值(g, item.操控者, 步骤.数量, item.来源 ?? undefined, 记忆宿主(item) ?? undefined, item.宣告X, item.事件);
            if (X <= 0) { 记录(g, 玩家名(g.players[谁]), ' 观星 0：事件不发生（701.5b）'); break; }
            if (pl.library.length === 0) { 记录(g, 玩家名(g.players[谁]), ' 观星 ', X, '：牌库是空的，省略该动作（101.3）'); break; }
      const 看 = Math.min(X, pl.library.length);
      const 牌 = 检视区域(g, item.操控者, [谁], '牌库', 看).牌;
      const 记忆 = item as unknown as { 观星顶?: Obj[]; 观星底?: Obj[] };
      const 答 = ((上下文(item).本次选择 ?? []) as (Obj | number | string)[]).filter((x): x is Obj => typeof x === 'object' && x !== null && 'uid' in x);
      上下文(item).本次选择 = undefined;
            if (记忆.观星顶 === undefined) {
        if (item.待选择 === undefined && 答.length === 0) {  }
                if (上下文(item).观星已问顶) {
          记忆.观星顶 = 答;
        } else {
          上下文(item).观星已问顶 = true;
          item.待选择 = {
            类型: '选', 选什么: '物件',
            标签: '观星 ' + X + '：点你要**置于牌库顶**的牌（先点的在上面；不点的沉底）',
            玩家: item.操控者,
            数量: { 最小: 0, 最大: 牌.length },
            候选: 牌.map((c) => ({ 键: c.iid, 名称: c.def.全名 })),
                        查看: 牌.map((c) => ({ 键: c.iid, 名称: c.def.全名 })),
          };
          return;
        }
      }
            const 余 = 牌.filter((c) => !记忆.观星顶!.includes(c));
      
      if (记忆.观星底 === undefined && 余.length > 0) {
        if (上下文(item).观星已问底) {
          记忆.观星底 = 答;
        } else {
          上下文(item).观星已问底 = true;
          item.待选择 = {
            类型: '选', 选什么: '物件',
            标签: '观星 ' + X + '：其余 ' + 余.length + ' 张**全部**按置底的顺序点（先点的在上面）',
            玩家: item.操控者,
            数量: { 最小: 余.length, 最大: 余.length },               候选: 余.map((c) => ({ 键: c.iid, 名称: c.def.全名 })),
            查看: 余.map((c) => ({ 键: c.iid, 名称: c.def.全名 })),
          };
          return;
        }
      }
                        const 底 = [...(记忆.观星底 ?? []),
        ...余.filter((c) => !(记忆.观星底 ?? []).includes(c))];
            for (const c of 牌) { const i2 = pl.library.indexOf(c); if (i2 >= 0) pl.library.splice(i2, 1); }
      for (const c of [...底].reverse()) pl.library.unshift(c);
      for (const c of [...记忆.观星顶!].reverse()) pl.library.push(c);
      记录(g, 玩家名(g.players[谁]), ' 观星 ', X, '：', (记忆.观星顶!.length ? 记忆.观星顶!.map((c) => 牌名(c)).join('、') + ' 置顶' : '没有置顶'), '，', 底.length, ' 张置底');
            if (!上下文(item).观星已派) {
        上下文(item).观星已派 = true;
        排队事件触发(g, '观星', 谁);
      }
      break;
    }
      case '查看': {
        const 要挑 = (步骤 as { 选?: Selector }).选;
        const 看的人 = item.操控者;
        const 区域 = 步骤.区域 ?? '牌库顶';
        const 玩家们 = 解析玩家们(g, item, 步骤.来源);
        const 看几张 = 步骤.数量 === '全部' ? Number.MAX_SAFE_INTEGER : Math.max(1, 步骤.数量 ?? 1);
        if (要挑) {
          const 存键 = '查看挑_' + (上下文(item).步骤游标 ?? 0);
          if (上下文(item).本次选择 === undefined) {
            const 记忆于 = 要挑.于 && typeof 要挑.于 === 'object' && '记忆' in 要挑.于
              ? (读记忆(item, (要挑.于 as { 记忆: string }).记忆) as Obj[] | undefined) : undefined;
            let 给看0: Obj[];
            let 谁0: string[];
            if (记忆于) { 给看0 = 记忆于; 谁0 = [g.players[看的人]!.name]; }
            else {
              const 视 = 检视区域(g, 看的人, 玩家们, 区域, 看几张);
              给看0 = 视.牌.slice(0, 看几张);
              谁0 = 视.谁们的;
            }
            if (!给看0.length) { 记录(g, 玩家名(g.players[看的人]), ' 查看：', 谁0.join('、'), ' 是空的'); break; }
            item.产物 = 给看0;
            存记忆(g, item, 存键, 给看0);
            const 候选0 = 给看0.filter((c) => 符合选择器(g, c, 要挑, item.来源 ?? null, item.操控者, 有效特征(g, c)));
            const 挑数 = (要挑.数量 && 要挑.数量 !== '全部') ? 要挑.数量 : { 最小: 1, 最大: 1 };
            yield* 问面板G(g, item, { 类型: '选', 选什么: '物件', 玩家: 看的人,
              标签: '查看 ' + 谁0.join('、') + '：挑一张' + (挑数.最小 === 0 ? '（可以不选）' : ''),
              数量: 挑数,
              ...(挑数.最小 === 0 ? { 可取消: true } : {}),
              候选: 候选0.map((c) => ({ 键: c.iid, 名称: c.def.全名 })),
              查看: 给看0.map((c) => ({ 键: c.iid, 名称: c.def.全名 })) } as never);
          }
          const 挑中 = ((上下文(item).本次选择 ?? []) as (Obj | number | string)[]).filter((x): x is Obj => typeof x !== 'number');
          写到记忆(g, item, 要挑.记到, 挑中);
          上下文(item).本次选择 = undefined;
          const 全 = (读记忆(item, 存键) as Obj[] | undefined) ?? [];
          const 去处 = (步骤 as { 去处?: string }).去处 ?? '手牌';
          const 其余 = (步骤 as { 其余?: string }).其余;
          const 放 = (c: Obj, 去哪: string) => {
            if (去哪 === '暂存') { 移到区域(g, c, '暂存'); (item.暂存 ??= []).push(c); return; }
            const 区: Zone = 去哪 === '墓地' ? '墓地' : 去哪 === '放逐区' ? '放逐区'
              : (去哪 === '牌库顶' || 去哪 === '牌库底') ? '牌库' : '手牌';
            移到区域(g, c, 区);
            if (去哪 === '牌库底') { const 库 = g.players[当前拥有者(g, c)]!.library; const i2 = 库.indexOf(c); if (i2 >= 0) { 库.splice(i2, 1); 库.unshift(c); } }
          };
          for (const c of 挑中) 放(c, 去处);
          if (其余) for (const c of 全) if (!挑中.includes(c)) 放(c, 其余);
          break;
        }
        const { 牌, 谁们的 } = 检视区域(g, 看的人, 玩家们, 区域, 看几张);
        if (!牌.length) { 记录(g, 玩家名(g.players[看的人]), ' 查看：', 谁们的.join('、'), ' 是空的'); break; }
        const 要看 = 步骤.数量 === '全部' ? 牌.length : Math.max(1, 步骤.数量 ?? 1);
        const 给看 = 牌.slice(0, 要看);
        item.产物 = 给看;
        yield* 问面板G(g, item, { 类型: '查看', 玩家: 看的人,
          标签: '查看 ' + 谁们的.join('、') + '（点「查看」打开）',
          查看: 给看.map((c) => ({ 键: c.iid, 名称: c.def.全名 })),
          ...(步骤.等双方确认 ? { 等双方确认: true } : {}) } as never);
        上下文(item).本次选择 = undefined;
        break;
      }
      case '设': {
        const 值 = 条件操作数(g, item.操控者, (步骤 as { 值: 条件值 }).值, item.来源 ?? undefined, item)?.值;
        const 属性 = (步骤 as { 属性: string }).属性;
        for (const t3 of 解析受方(g, item, (步骤 as { 目标: RecipientRef }).目标)) {
          if (typeof t3 === 'number') continue;
          const 项 = '堆叠项' in (t3 as unknown as object)
            ? g.stack.find((x) => x.id === (t3 as unknown as { 堆叠项: number }).堆叠项)
            : (t3 as Obj).区域 === '堆叠' ? g.stack.find((x) => x.card === t3) : undefined;
          if (项) (项 as unknown as Record<string, unknown>)[堆叠项字段[属性] ?? 属性] = 值;
          else (t3 as unknown as Record<string, unknown>)[属性] = 值;
        }
        break;
      }
      case '明置':
        for (const t2 of 解析受方(g, item, 步骤.to)) {
          if (typeof t2 === 'number') continue;
          明置(g, t2, item.操控者);
        }
        break;
      case '暗置':
                for (const t2 of 解析受方(g, item, 步骤.to)) {
          if (typeof t2 === 'number') continue;
          暗置(g, t2, item.操控者);
        }
        break;
      case '翻面':
                                                                for (const t2 of 解析受方(g, item, 步骤.to)) {
          if (typeof t2 === 'number') continue;
          记录(g, '701.27c：', 牌名(t2), ' 不是双面牌，翻面什么都不发生');
        }
        break;
    case '体力': {
      const pl = g.players[item.操控者]!;
      if (步骤.模式号 === '回复至上限') pl.体力 = pl.lifeMax;
      else if (步骤.模式号 === '获得') pl.体力 += 步骤.点数 ?? 0;
      else pl.体力 -= 步骤.点数 ?? 0;
      break;
    }
    case '加成': {
        for (const t of 取目标们(item, 步骤.to.目标).map((x) => 取实体(x)).filter((x): x is Obj => !!x)) {
          加临时效应(g, { 种类: '加成', target: t, targetIid: t.iid, 武力: 步骤.武力, 体力上限: 步骤.体力上限, expires: '直到回合结束' });
        }
      break;
    }
    case '原生': {
      const 实现 = native模块表.get(步骤.模块);
      if (!实现) {
                throw new Error('native 效应「' + 步骤.模块 + '」没有注册实现（引擎不提供默认行为）');
      }
      实现(g, item, 步骤);
      break;
    }
  }
    const 结果键 = (步骤 as { 结果?: string }).结果;
  if (结果键 !== undefined) (上下文(item).可选结果 ??= {})[结果键] = item.上一步生效 === true;
      const 步可选 = (步骤 as { 可选?: true | { 结果?: string } }).可选;
  if (步可选 !== undefined && item.上一步生效 === false) {
    const 可选键 = typeof 步可选 === 'object' && 步可选.结果 ? 步可选.结果 : '@可选' + 上下文(item).步骤游标;
    if (上下文(item).可选结果?.[可选键] === true) 上下文(item).可选结果[可选键] = false;
  }
  yield* 检查状态动作G(g);
}

export function* 检查状态动作G(g: GameState): Generator<请求, boolean, Action | null> {
  同步操控权与阵地(g);
                let 发生 = false;
  for (;;) {
    let 本轮 = false;
    for (const pl of g.players) {
            if (pl.体力 <= 0) { 结束对局(g, 1 - pl.index, pl.name + ' 的体力为 0 或更少（704.5a）'); return true; }
            if (pl.drewFromEmptyLibrary) { 结束对局(g, 1 - pl.index, pl.name + ' 试图从空牌库抓牌（704.5b）'); return true; }
    }
    {
      for (const o of g.战场.slice()) {
        const 是单位 = 是类别(g, o, '单位');                       if (是单位 && 体力上限(g, o) <= 0) { 记录(g, 牌名(o), ' 体力上限为 0（704.5c）'); yield* 置入墓地G(g, o); 本轮 = true; continue; }
                if (是单位 && o.记忆['致命伤害'] && !带词(g, o, '不屈')) { 记录(g, 牌名(o), ' 受到致命伤害被消灭（704.5e）'); yield* 置入墓地G(g, o); 本轮 = true; continue; }
        if (是单位 && o.记忆['致命伤害'] && 带词(g, o, '不屈')) 写记忆(g, o, '致命伤害', false);                   if (是单位 && 当前伤害(g, o) >= 体力上限(g, o) && 带词(g, o, '不屈')) {
                  } else if (是单位 && 当前伤害(g, o) >= 体力上限(g, o)) {
          记录(g, 牌名(o), ' 受到致死伤害被消灭');
          yield* 置入墓地G(g, o); 本轮 = true; continue;
        }
                if (是类别(g, o, '化身') && 灵值(g, o) <= 0) { 记录(g, 牌名(o), ' 的灵值为 0（704.5f）'); yield* 置入墓地G(g, o); 本轮 = true; continue; }
                                if (有词(g, o, '附属')) {
          const 在 = o.附属在;
          const 宿主 = 在 !== undefined && 在 > 1 ? g.战场.find((x) => x.iid === 在) : undefined;
          const 特 = 有效特征(g, o).关键词.find((k) => k.名称 === '附属')?.特征;
          const 合法 = 在 !== undefined && (在 <= 1 || !!宿主) && (!特 || 在 <= 1 || (!!宿主 && 符合筛选(g, 宿主, 特)));
          if (!合法) { 记录(g, 牌名(o), ' 未附属于任何合法对象（704.5l）'); yield* 置入墓地G(g, o); 本轮 = true; continue; }
        }
                if (!是单位 && 当前伤害(g, o) > 0) { 写伤害(g, o, 0); 记录(g, 牌名(o), ' 不再是单位，移去已损失的体力（704.5g）'); 本轮 = true; }
                if (!是单位 && o.阵地) { g.players[有效控制器(g, o)]!.阵地[o.阵地] = null; 写阵地(g, o, null); 记录(g, 牌名(o), ' 非单位实体被移出阵地（704.5h）'); 本轮 = true; }
      }
                              for (const pl of g.players) {
        const 无双 = g.战场.filter((o) => 有效控制器(g, o) === pl.index && (有效特征(g, o).超类别 ?? []).includes('无双'));           const seen = new Map<string, Obj[]>();
        for (const o of 无双) {
                  for (const nm of [有效特征(g, o).名称]) {
            const arr = seen.get(nm) ?? []; arr.push(o); seen.set(nm, arr);
          }
        }
        for (const [nm, arr] of seen) {
          const uniq = [...new Set(arr)];
          if (uniq.length >= 2) {
                                    const 候选 = uniq.map((o) => ({ 键: o.iid, 名称: 有效特征(g, o).名称 }));
            const 已问过 = g.待问 && g.待问.候选.length === 候选.length
              && g.待问.候选.every((c) => uniq.some((o) => o.iid === c.键));
            if (已问过) {
              const 留 = new Set(g.待问!.回答 ?? []);
              const 保留 = uniq.find((o) => 留.has(o.iid));
              if (!保留) return 发生;
              for (const o of uniq) if (o !== 保留) { 放逐(g, o); 本轮 = true; }
              g.待问 = undefined;
            } else if (!g.待问) {
              g.待问 = { 玩家: pl.index, 类型: '选',
                标签: '无双规则（704.5i）：' + pl.name + ' 操控 ' + uniq.length + ' 个同名的「' + nm + '」，选一个保留（其余的放逐）',
                候选, 数量: { 最小: 1, 最大: 1 } };
              return 发生;                                   }
          }
        }
      }
    }
        for (const pl of g.players) {
      const 化身 = g.战场.filter((o) => 有效控制器(g, o) === pl.index && o.def.类别.includes('化身'));
      const 组 = new Map<string, Obj[]>();
      for (const o of 化身) 组.set(o.def.全名, [...(组.get(o.def.全名) ?? []), o]);
      for (const [全名, 列] of 组) {
        if (列.length < 2) continue;
        const 候选 = 列.map((o) => ({ 键: o.iid, 名称: o.def.全名 }));
        const 已问过 = g.待问 && g.待问.候选.length === 候选.length
          && g.待问.候选.every((c) => 列.some((o) => o.iid === c.键));
        if (已问过) {
          const 留 = new Set(g.待问!.回答 ?? []);
          const 保留 = 列.find((o) => 留.has(o.iid)) ?? 列[0]!;
          for (const o of 列) if (o !== 保留) { 放逐(g, o); 记录(g, '化身规则：', 牌名(o), ' 被放逐（704.5j，同名）'); 本轮 = true; }
          g.待问 = undefined;
        } else if (!g.待问) {
          g.待问 = { 玩家: pl.index, 类型: '选',
            标签: '化身规则（704.5j）：' + pl.name + ' 操控 ' + 列.length + ' 个同名的「' + 全名 + '」，选一个保留（其余的放逐）',
            候选, 数量: { 最小: 1, 最大: 1 } };
          return 发生;
        }
      }
    }
        for (const q of g.players) {
      const 各区: [string, Obj[]][] = [['墓地', q.graveyard], ['牌库', q.library], ['手牌', q.hand], ['放逐区', g.放逐区]];
      for (const [区名, 区] of 各区) {
        for (let i = 区.length - 1; i >= 0; i--) {
          if (区[i]!.是指示物) { 记录(g, 区[i]!.def.全名, ' 在', 区名, '中消失'); 区.splice(i, 1); 本轮 = true; }
        }
      }
    }
    if (g.over) return true;
    if (!本轮) break;
    发生 = true;
  }
  return 发生;
}


function 结束对局(g: GameState, 胜者: number | null, 原因: string): void {
  g.over = true; g.winner = 胜者;
  记录(g, '对局结束：', (胜者 === null ? '平手' : 玩家名(g.players[胜者]) + ' 获胜'), ' —— ', 原因);
}

function* 执行动作G(g: GameState, p: number, act: Action): Generator<请求, void, Action | null> {
  if (act.种类 === '打领土') 打出领土(g, p, act.card, act.面);
  else if (act.种类 === '转移') 转移(g, p, act.card, act.到, act.路径 ?? '转移');
  else if (act.种类 === '开始打出') 开始打出(g, p, act.card);
  else if (act.种类 === '完成打出') {
    const it = g.stack.find((x) => x.id === act.待完成打出 && x.待完成);
    if (it) yield* 完成打出G(g, p, it, act.目标, act.阵地, 模式数组(act.模式号), act.X, act.支付源, act.额外, act.额外牺牲, act.目标槽);
  }
  else if (act.种类 === '取消打出') {
    const it = g.stack.find((x) => x.id === act.待完成打出 && x.待完成);
    if (it) 取消打出(g, it);
  }
  else if (act.种类 === '特殊动作') yield* 执行特殊动作G(g, p, act.card, act.能力索引, act.支付源);
  else if (act.种类 === '启动能力') yield* 启动能力G(g, p, act.card, act.能力索引, act.目标, act.支付源, 模式数组(act.模式号), act.费用弃牌, act.费用牺牲, act.费用横置, act.宣告X);
  else if (act.种类 === '发起战斗') yield* 执行战斗流程G(g, p, act.card);
}

export interface 规格候选 { 类型: '实体' | '玩家'; iid?: number; 玩家?: number; 名称: string; 敌?: boolean }
export interface 规格 { 目标名: string; 数量: { 最小: number; 最大: number }; 候选: 规格候选[];
  
  标签?: string;
  按锚?: { 槽: string[]; 映射: Record<string, (number | string)[]> } }
export interface 宣告决定 {
  类型: '宣告';
  标签: string;
  来源iid: number;
  
  模式候选?: { 索引: number; 标签: string; 规格: 规格[] }[];
  
  模式数量?: { 最小: number; 最大: number };
  
  规格?: 规格[];

  /** 可以宣告“不选择任何模式”，能力不进入堆叠。 */
  可取消?: boolean;
}

export interface 请求 {
  玩家: number;
  时机: 时机选项;
  步骤: string;
  获得?: 优先权来源;
  
  决定?:
    | { 类型: '可选触发'; 标签: string; 栈id: number }
    | 宣告决定
    
    | { 类型: '搜寻'; 标签: string; 区域: string; 数量: number; 可放弃: boolean; 候选: { iid: number; 名称: string; 可选: boolean }[] }
    
    | { 类型: '弃牌'; 需弃: number; 标签: string }
    
              | { 类型: '选'; 选什么: '物件' | '玩家' | '选项' | '阵地' | '触发'; 标签?: string; 玩家: number;
        数量?: { 最小: number; 最大: number }; 候选?: { 键: number | string; 名称: string }[];
        
        查看?: { 键: number | string; 名称: string }[] };
}

const 战斗时机: 时机选项 = { 允许打领土: false, 允许通常时机: false };

export type 优先权来源 = '步骤开始' | '结算后' | '动作后' | '让过';

export function* 处理状态与触发性G(g: GameState, opts: 时机选项, 步骤: string): Generator<请求, void, Action | null> {
  for (;;) {
    yield* 检查状态动作G(g);
    if ((yield* 触发入栈G(g, opts, 步骤)) === 0) return;
  }
}

export function 能否让过(g: GameState, p: number, 步骤: string): boolean {
  if (步骤 !== '行动阶段' || g.stack.length !== 0) return true;
  return !g.战场.some((u) => 有效控制器(g, u) === p && 有必须发起战斗(g, u) && 可宣告攻击(g, p, u));
}

export function* 优先权阶段G(g: GameState, opts: 时机选项, 步骤: string): Generator<请求, void, Action | null> {
  yield* 优先权往复G(g, opts, 步骤, g.active, 0, '步骤开始');
}

function* 优先权往复G(g: GameState, opts: 时机选项, 步骤: string,
  p: number, 连续让过: number, 获得: 优先权来源): Generator<请求, void, Action | null> {
  const n = g.players.length;
  let 守卫 = 0;
  while (!g.over) {
    if (守卫++ > 8000) { 记录(g, '守卫触发：强制结束步骤'); return; }
    if (连续让过 >= n) {
      if (g.stack.length === 0) {
        if (g.pending.length === 0 && !g.待问) return;
        连续让过 = 0; continue;
      }
      if (yield* 结算顶端G(g, opts, 步骤)) { 连续让过 = 0; p = g.active; 获得 = '结算后'; }
      continue;
    }
    const 结果 = yield* 优先权G(g, opts, 步骤, p, 获得);
    if (结果 === '动作') { 连续让过 = 0; 获得 = '动作后'; continue; }
    连续让过++; p = (p + 1) % n; 获得 = '让过';
  }
}

function* 优先权G(g: GameState, opts: 时机选项, 步骤: string, p: number, 获得: 优先权来源): Generator<请求, '动作' | '让过', Action | null> {
  yield* 处理状态与触发性G(g, opts, 步骤);
  const act = yield { 玩家: p, 时机: opts, 步骤, 获得 };
  if (act && act.种类 !== '让过' && act.种类 !== '决定') {
    yield* 执行动作G(g, p, act);
    return '动作';
  }
  if (!能否让过(g, p, 步骤)) {
    const 必须打 = g.战场.filter((u) => 有效控制器(g, u) === p && 有必须发起战斗(g, u) && 可宣告攻击(g, p, u));
    记录(g, '必须发起战斗（146）：', 玩家名(g.players[p]), ' 的 ', 必须打.map((u) => 牌名(u)).join('、'), ' 还能进攻，不能空过');
    return '动作';
  }
  return '让过';
}

function* 结算顶端G(g: GameState, opts: 时机选项, 步骤: string): Generator<请求, boolean, Action | null> {
  const 顶 = g.stack[g.stack.length - 1]!;
  if (顶.待定目标 && 顶.待定目标.length && 顶.来源) {
    const 缺目标 = 顶.待定目标.some((sp: TargetSpec) =>
      候选目标(g, 有效控制器(g, 顶.来源!), sp, 顶.来源).length < sp.数量.最小);
    if (缺目标) {
      堆叠弹出(g);
      记录(g, 顶.标签, '：没有合法目标，从堆叠移除（603.3f），不结算');
      return true;
    }
    const 规格表 = 建规格(g, 顶.来源, 顶.待定目标, 顶.事件, 顶.card?.def.能力?.目标);
    const 答 = yield { 玩家: 顶.操控者, 时机: opts, 步骤,
      决定: { 类型: '宣告', 标签: 顶.标签, 来源iid: 顶.来源.iid, 规格: 规格表 } };
    if (!答 || 答.种类 !== '宣告') {
      堆叠弹出(g);
      记录(g, 顶.标签, '：未选目标，从堆叠移除');
      return true;
    }
    const 列表: 目标[] = [];
    const 槽: Record<string, 目标> = {};
    for (const sp of 顶.待定目标) {
      const 给 = (答.目标 ?? []).find((t) => t.目标名 === sp.目标名);
      if (!给) continue;
      const 物件 = 给.类型 === '玩家' ? 给.玩家! : 找实体(g, 给.iid!);
      if (物件 === undefined || 物件 === null) continue;
      列表.push(物件); 槽[sp.目标名] = 物件;
    }
    顶.目标 = 列表; 顶.目标槽 = 槽; 顶.待定目标 = undefined;
    目标落定(g, 顶);
    return false;
  }
  yield* 结算堆叠顶G(g);
  return true;
}


export function 优先权循环(g: GameState, 策略表: 策略[], opts: 时机选项): void {
  const it = 优先权阶段G(g, opts, '');
  let r = it.next();
  while (!r.done) {
    const req = r.value;
    if (req.决定) {
      r = it.next(自动宣告(g, req.决定) ?? { 种类: '决定', 接受: true });         continue;
    }
    r = it.next(策略表[req.玩家]!(g, req.玩家, req.时机));
  }
}

export function* 进行回合G(g: GameState): Generator<请求, void, Action | null> {
  const p = g.active;
  g.turn++;
  const 该玩家 = g.players[p]!;
  该玩家.landsPlayedThisTurn = 0;
    写事件记录(g, g.事件记录.filter((e) => e.回合 >= g.turn - 1));
  if ((该玩家.跳过['重置步骤'] ?? 0) > 0) {              该玩家.跳过['重置步骤'] = 该玩家.跳过['重置步骤']! - 1;
    记录(g, 该玩家.name, ' 的重置步骤被略过（还剩 ', 该玩家.跳过['重置步骤'], ' 次）');
  } else {
    for (const o of g.战场) {
    if (有效控制器(g, o) !== p) continue;                               if (有效特征(g, o).不能重置) continue;
    写横置(g, o, false); 写整备(g, o, false);
  }
        写连续效应(g, g.连续效应.filter((e) => !(e.时长 === '下一次重置步骤' && (e.到期玩家 === undefined || e.到期玩家 === p))));
  }
  记录(g, '—— ', 玩家名(g.players[p]), ' 的第 ', g.turn, ' 回合 ——', { 类型: '回合', 玩家: p });
    for (const q of g.players) {
    if (标记数量(q, '天命') >= 9) { 结束对局(g, q.index, q.name + ' 有九个天命标记（704.5q）'); return; }
  }
  排队步骤触发(g, '准备步骤');
  g.当前步骤 = '准备步骤';
  yield* 优先权阶段G(g, { 允许打领土: false, 允许通常时机: false }, '准备步骤');
  if (g.over) return;
    if (!(g.turn === 1 && p === g.先手玩家)) { 抓牌(g, p, 1); }
  排队步骤触发(g, '抓牌步骤');
  g.当前步骤 = '抓牌步骤';
  yield* 优先权阶段G(g, { 允许打领土: false, 允许通常时机: false }, '抓牌步骤');
  if (g.over) return;
  g.当前步骤 = '行动阶段';
  yield* 优先权阶段G(g, { 允许打领土: true, 允许通常时机: true }, '行动阶段');
  if (g.over) return;
  排队步骤触发(g, '结束步骤');
  g.当前步骤 = '结束步骤';
  yield* 优先权阶段G(g, { 允许打领土: false, 允许通常时机: false }, '结束步骤');
  if (g.over) return;
  for (let 第几次 = 1; ; 第几次++) {
    g.当前步骤 = '弃牌步骤';
    排队步骤触发(g, '弃牌步骤');
    yield* 弃牌到上限G(g, p);
    写临时效应(g, []);
    g.临时费用修正 = [];
    写连续效应(g, g.连续效应.filter((e) => e.时长 !== '直到回合结束'));
    g.守望 = g.守望.filter((w) => w.时长 !== '直到回合结束');
    yield* 检查状态动作G(g);
    if (!g.pending.length && !g.待问) return;
    if (第几次 > 200) { 记录(g, '守卫触发：弃牌步骤重复次数过多，强制结束'); return; }
    yield* 优先权阶段G(g, { 允许打领土: false, 允许通常时机: false }, '弃牌步骤');
    if (g.over) return;
  }
}



export function 进行回合(g: GameState, 策略表: 策略[]): void {
  const it = 进行回合G(g);
  let r = it.next();
  while (!r.done) {
    const req = r.value;
    if (req.决定) {
      r = it.next(自动宣告(g, req.决定) ?? { 种类: '决定', 接受: true });         continue;
    }
    r = it.next(策略表[req.玩家]!(g, req.玩家, req.时机));
  }
}


function* 触发入栈G(g: GameState, opts: 时机选项, 步骤: string): Generator<请求, number, Action | null> {
  const 放入 = yield* 把待触发放进堆叠G(g, opts, 步骤);
  for (;;) {
    yield* 检查状态动作G(g);
    if (!g.待问 || g.over) break;
    const 问 = g.待问;
    const 答 = yield { 玩家: 问.玩家, 时机: opts, 步骤, 决定: 问 as never };
    问.回答 = (答 as { 选?: number[] } | null)?.选 ?? [];
  }
  return 放入;
}

function* 开局流程G(g: GameState): Generator<请求, void, Action | null> {
  const o = g.开局;
  if (!o) return;
  const 无时机: 时机选项 = { 允许打领土: false, 允许通常时机: false };
  const 人数 = g.players.length;

const 合成 = (操控者: number, 标签: string, steps: ResolveStep[]): StackItem => ({
  id: g.nextStackId++, 种类: '触发式', 标签, 操控者, 来源: null, card: null,
  目标: [], 目标槽: {}, steps,
});
const 跑链 = function* (项: StackItem): Generator<请求, void, Action | null> {
  while (!(yield* 执行步骤G(g, 项))) {
    const d = 项.待选择;
    const 答 = yield { 玩家: d?.玩家 ?? 项.操控者, 时机: 无时机, 步骤: d?.标签 ?? 项.标签, 决定: d as never };
    应用选择(g, 项, 答);
  }
};

if (g.players.every((pl) => pl.hand.length === 0)) {
  const 项 = 合成(0, '决定先后手', [{
    操作: '选项', 标签: '决定先后手', 记到: '先手',
    选项: [
      ...Array.from({ length: 人数 }, (_, i) => ({ 标签: g.players[i]!.name, 值: i })),
            { 标签: '随机', 值: '随机' },
    ],
  }]);
  yield* 跑链(项);
  const 先 = typeof 项.记忆?.先手 === 'number' ? 项.记忆.先手 : Math.floor(g.随机源() * 人数);
  决定先手(g, 先);
}

const 顺序 = Array.from({ length: 人数 }, (_, i) => (g.先手玩家 + i) % 人数);

for (const p of 顺序) {
  const pl = g.players[p]!;
  const 下限 = Math.max(0, o.起手牌数 - pl.hand.length);        const 选项: { 标签: string; 值: number }[] = [];
  for (let k = 下限; k <= pl.hand.length; k++) 选项.push({ 标签: k + ' 张', 值: k });
  const 项 = 合成(p, '调度宣告', [{ 操作: '选项', 标签: '要调度几张？', 记到: '张数', 选项 }]);
  yield* 跑链(项);
  const n = typeof 项.记忆?.张数 === 'number' ? 项.记忆.张数 : 下限;
  if (!宣告调度(g, p, n)) { 记录(g, '⚠ 调度宣告无效，按 ', 下限, ' 张处理'); 宣告调度(g, p, 下限); }
}

for (const p of 顺序) {
  const n = o.调度张数[p] ?? 0;
  if (n <= 0) continue;
  const pl = g.players[p]!;
  const 项 = 合成(p, '调度执行', []);
  项.待选择 = { 类型: '选', 选什么: '物件', 玩家: p,
    标签: '选出 ' + n + ' 张放回牌库', 数量: { 最小: n, 最大: n },
    候选: pl.hand.map((x) => ({ 键: x.iid, 名称: x.def.全名 })) };
  const d = 项.待选择;
  const 答 = yield { 玩家: p, 时机: 无时机, 步骤: d.标签, 决定: d as never };
  应用选择(g, 项, 答);
      const 选 = ((上下文(项).本次选择 ?? []) as (Obj | number | string)[])
    .map((x) => (typeof x === 'number' ? x : (x && typeof x === 'object' && 'iid' in x ? x.iid : undefined)))
    .filter((x): x is number => typeof x === 'number');
  if (!执行调度(g, p, 选)) {
    记录(g, '⚠ 调度执行无效，自动选前 ', n, ' 张');
    执行调度(g, p, pl.hand.slice(0, n).map((x) => x.iid));
  }
}

{
  const 后 = (g.先手玩家 + 1) % 人数;
  if (g.players[后]!.library.length) {
    const 项 = {
      id: g.nextStackId++, 种类: '触发式' as const, 标签: '103.6 后手的牌库顶',
      操控者: 后, 来源: null, card: null, 目标: [], 目标槽: {},
      steps: [
                        { 操作: '查看' as const, 来源: { 堆叠项: '操控者' as const }, 区域: '牌库顶' as const, 记到: '顶牌' },
        { 操作: '选项' as const, 标签: '这张牌放到哪里？',
          选项: [
                        { 标签: '放到牌库顶',
              效应: [{ 操作: '移动' as const, to: { 记忆: '顶牌' } as const, 去处: '牌库顶' }] },
            { 标签: '放到牌库底',
              效应: [{ 操作: '移动' as const, to: { 记忆: '顶牌' } as const, 去处: '牌库底' }] },
          ] },
      ],
    } as StackItem;
    while (!(yield* 执行步骤G(g, 项))) {
      const d = 项.待选择;
      const 答 = yield { 玩家: 后, 时机: 无时机, 步骤: d?.标签 ?? '103.6', 决定: d as never };
      应用选择(g, 项, 答);
    }
  }
}

      g.开局 = null;
}

export function* 整局G(g: GameState): Generator<请求, void, Action | null> {
    yield* 开局流程G(g);
  g.active = g.先手玩家;
  let 守卫 = 0;
  while (!g.over && 守卫++ < 300) {
    yield* 进行回合G(g);
    if (g.over) break;
    g.active = (g.active + 1) % g.players.length;
  }
}

function 同一攻击对象(a: 攻击对象, b: 攻击对象): boolean {
  if (a.种类 !== b.种类) return false;
  if (a.玩家 !== b.玩家) return false;
  if (a.种类 === '阵地' && b.种类 === '阵地') return a.阵地 === b.阵地;
  return true;
}

function 攻击对象描述(g: GameState, t: 攻击对象): string {
  return t.种类 === '玩家' ? g.players[t.玩家]!.name : ('相对阵地 ' + t.阵地);
}


export function 能发起战斗(g: GameState, p: number, u: Obj): boolean {
  if (p !== g.active) return false;
  if (g.over) return false;
  if (!u.def.类别.includes('单位')) return false;
    if (有效控制器(g, u) !== p || u.区域 !== '战场' || !u.阵地) return false;
  if (玩家被禁(g, p, '发起战斗', u)) return false;     if (当前横置(g, u)) return false;
  if (受整备(g, u)) return false;
  if (带词(g, u, '据守')) return false;                if (有自身限制(g, u, '发起战斗')) return false;        if (规则禁止(g, p, '发起战斗', u)) return false;
  if ((g.本回合不能发起战斗 ?? []).some((x) => x.iid === u.iid && x.回合 === g.turn)) return false;
  return 合法攻击对象(g, p, u).length > 0;
}





function 额外需求里的支付点数(r: { 做?: Record<string, unknown>[] } | undefined): number {
  let 点 = 0;
  for (const 步 of r?.做 ?? []) {
    if (!步 || 步.操作 !== '支付') continue;
    const 数 = (步.点数 ?? {}) as { 最小?: number; 最大?: number };
    点 += 数.最小 ?? 0;
  }
  return 点;
}

export function 攻击额外需求列表(g: GameState, 目标玩家: number, 攻击者: number): { 来源: number; 点名: string; 点: number }[] {
  const out: { 来源: number; 点名: string; 点: number }[] = [];
  for (const { 来源, 要求 } of 规则要求(g, 攻击者, '发起战斗', '玩家')) {
    if (有效控制器(g, 来源) !== 目标玩家) continue;
    out.push({ 来源: 来源.iid, 点名: 来源.def.全名, 点: 额外需求里的支付点数({ 做: 要求.做 as Record<string, unknown>[] }) });
  }
  return out;
}

export interface 攻击要求 {
  来源?: number;
  点名: string;
  点: number;
}

export function 合法攻击对象(g: GameState, p: number, u: Obj): 攻击对象[] {
  if (!u.阵地) return [];
  const 敌 = (p + 1) % g.players.length;
  const 相对 = 相对阵地(u.阵地)!;
  const 挡 = g.players[敌]!.阵地[相对];
  const out: 攻击对象[] = [];
  const 可攻阵地 = !有自身限制(g, u, '攻击阵地');
  const 可打玩家 = (): void => { out.push({ 种类: '玩家', 玩家: 敌 }); };
  if (!挡) 可打玩家();
  else if (当前横置(g, 挡)) { if (可攻阵地) out.push({ 种类: '阵地', 玩家: 敌, 阵地: 相对 }); 可打玩家(); }
  else if (可攻阵地) out.push({ 种类: '阵地', 玩家: 敌, 阵地: 相对 });
  return out;
}


export interface 攻击选项 {
  目标: 攻击对象;
  必需费用: 攻击要求[];
  可选费用: 攻击要求[];
  总费用: number;
}


function 自身攻击要求(g: GameState, u: Obj): 攻击要求[] {
  const 点 = 规则自身攻击费用(g, u);
  return 点 > 0 ? [{ 来源: u.iid, 点名: u.def.全名 + ' 自身攻击费用', 点 }] : [];
}


export function 攻击选项们(g: GameState, p: number, u: Obj): 攻击选项[] {
  const 自身 = 自身攻击要求(g, u);
  return 合法攻击对象(g, p, u).map((目标) => {
    const 额外 = 目标.种类 === '玩家' ? 攻击额外需求列表(g, 目标.玩家, p) : [];
    const 必需费用 = [...自身, ...额外];
    const 总费用 = 必需费用.reduce((n, r) => n + r.点, 0);
    return { 目标, 必需费用, 可选费用: [], 总费用 };
  });
}


export function 可宣告攻击(g: GameState, p: number, u: Obj): boolean {
  if (!能发起战斗(g, p, u)) return false;
  return 攻击选项们(g, p, u).some((o) => 可支付数字费用(g, p, o.总费用, { 物件: u, 用途: '发起战斗' }));
}


export function 排队宣告攻击触发(g: GameState, u: Obj, 受方?: number | Obj, 事件数据?: 触发事件): void {
  排队单位事件触发(g, '宣告攻击', u, { 事件受方: 受方 }, undefined, 事件数据);
}
export function* 执行战斗流程G(g: GameState, p: number, u: Obj, 期望目标?: 攻击对象): Generator<请求, void, Action | null> {
    g.战斗中 = true;
  g.当前进攻者 = u;                                         try {
    if (!能发起战斗(g, p, u)) { 记录(g, 牌名(u), ' 不满足发起战斗的条件，倒回发起之前（507.1b）'); return; }
  记事件(g, '发起战斗', { 发起战斗者: u });
  记录(g, '—— 战斗流程：', 牌名(u), '（507 战斗准备步骤）——');
  yield* 优先权阶段G(g, 战斗时机, '战斗准备步骤');       if (g.over) return;
  if (u.区域 !== '战场' || !u.阵地) { 记录(g, '507.3：进攻单位离开阵地，战斗流程中止'); return; }
    if (!能发起战斗(g, p, u)) {
    (g.本回合不能发起战斗 ??= []).push({ iid: u.iid, 回合: g.turn });
    记录(g, '508.1：不再满足条件，本次战斗流程中止，该单位本回合不能再次发起战斗');
    return;
  }
    let 目标: 攻击对象 | undefined;
  let 排除目标: 攻击对象 | undefined;
  for (;;) {
    const 选项 = 攻击选项们(g, p, u)
      .filter((o) => !排除目标 || !同一攻击对象(o.目标, 排除目标))
      .filter((o) => 可支付数字费用(g, p, o.总费用, { 物件: u, 用途: '发起战斗' }));
    let 选中: 攻击选项 | undefined;
    if (期望目标) 选中 = 选项.find((o) => 同一攻击对象(o.目标, 期望目标));
    else {
      if (!选项.length) {
        (g.本回合不能发起战斗 ??= []).push({ iid: u.iid, 回合: g.turn });
        记录(g, '508.2f：没有可支付且合法的攻击对象，战斗流程中止，该单位本回合不能再次发起战斗');
        return;
      }
      const 键 = (t: 攻击对象): string | number => t.种类 === '玩家'
        ? '玩家' + t.玩家
        : (g.players[t.玩家]!.阵地[t.阵地]?.iid ?? '阵地:' + t.玩家 + ':' + t.阵地);
      const 名 = (o: 攻击选项): string => {
        const 基 = o.目标.种类 === '玩家' ? '攻击 ' + g.players[o.目标.玩家]!.name
          : '攻击 ' + (g.players[o.目标.玩家]!.阵地[o.目标.阵地]?.def.全名 ?? o.目标.阵地);
        const 明细 = o.必需费用.map((r) => r.点名 + ' ' + r.点).join('、');
        return 基 + (明细 ? '（需支付 ' + o.总费用 + '：' + 明细 + '）' : '');
      };
            const 答 = yield { 玩家: p, 时机: 战斗时机, 步骤: '宣告攻击步骤',
        决定: { 类型: '选', 选什么: '攻击对象', 标签: '选择攻击对象', 数量: { 最小: 1, 最大: 1 },
          玩家: p, 候选: 选项.map((o) => ({ 键: 键(o.目标), 名称: 名(o) })) } } as unknown as 请求;
      if (!答 || 答.种类 !== '决定' || !Array.isArray(答.选) || !答.选.length) {
        (g.本回合不能发起战斗 ??= []).push({ iid: u.iid, 回合: g.turn });
        记录(g, '508.2f：未选择攻击对象，战斗流程中止，该单位本回合不能再次发起战斗');
        return;
      }
      const 选键 = String(答.选[0]);
      选中 = 选项.find((o) => String(键(o.目标)) === 选键);
    }
    if (!选中) {
      (g.本回合不能发起战斗 ??= []).push({ iid: u.iid, 回合: g.turn });
      记录(g, '508.2f：攻击对象没有可支付的组合，战斗流程中止，该单位本回合不能再次发起战斗');
      return;
    }
    目标 = 选中.目标;
        if (选中.总费用 > 0) {
      const 步 = { 操作: '支付', 点数: { 最小: 选中.总费用, 最大: 选中.总费用 } } as unknown as ResolveStep;
      const 子 = { 操控者: p, steps: [步],
        待选择: undefined as never, 上一步生效: false, 种类: '令符', id: 0,
        标签: '宣告攻击费用：' + 选中.总费用 } as unknown as StackItem;
      上下文(子).步骤游标 = 0;
      let 支付取消 = false;
      for (;;) {
         yield* 执行一步G(g, 子, 步);
        if (!子.待选择) break;
        const 答付 = yield { 玩家: p, 时机: 战斗时机, 步骤: '宣告攻击步骤', 决定: 子.待选择 } as 请求;
        if (!答付 || (答付.种类 === '决定' && 答付.接受 === false)) { 支付取消 = true; break; }
        应用选择(g, 子, 答付);
      }
      // 选择和宣告之间支付；失败只回退到选择，不会走到下面的横置/宣告。
      if (支付取消 || !子.上一步生效) {
        // 未支付时，刚才选中的对象视为不可选；还有别的可支付对象就回去重选，
        // 没有就把该对象排除后交给循环里“没有合法攻击对象”的流程处理（508.2f）。
        const 余 = 攻击选项们(g, p, u)
          .filter((o) => !同一攻击对象(o.目标, 选中.目标))
          .filter((o) => 可支付数字费用(g, p, o.总费用, { 物件: u, 用途: '发起战斗' }));
        if (!余.length) 排除目标 = 选中.目标;
        continue;
      }
      记录(g, 玩家名(g.players[p]), ' 为攻击支付了 ', 选中.总费用, ' 点（', 选中.必需费用.map((r) => r.点名 + ' ' + r.点).join('；'), '）');
    }
    break;
  }
  if (!目标) return;
      写横置(g, u, true);
  排队单位事件触发(g, '成为横置', u);
  记录(g, 牌名(u), ' 宣告攻击 ', 攻击对象描述(g, 目标));
  g.当前战斗 = { 进攻者: u, 攻击对象: 目标 };
    const 攻击受方 = 目标.种类 === '玩家'
    ? 目标.玩家
    : (g.players[目标.玩家]!.阵地[目标.阵地] ?? undefined);
  排队宣告攻击触发(g, u, 攻击受方);                                  yield* 优先权阶段G(g, 战斗时机, '宣告攻击步骤');          if (g.over) return;
      const 战力 = (x: Obj) => { const p = 武力(g, x); return 带词(g, x, '暴击') ? p * 2 : p; };     if (目标.种类 === '玩家') {
    const 力 = 战力(u);
    if (力 > 0) {
      const 首选 = yield* 询问伤害替代G(g, { 目标: 目标.玩家, 数量: 力, 来源: u, 战斗伤害: true });
      伤害事件(g, u, [{ 目标: 目标.玩家, 数量: 力, 战斗伤害: true }], 首选);
    }
    else 记录(g, 牌名(u), ' 武力为 0，不造成伤害（509.2）');
  } else {
                    const 挡 = (攻击受方 !== undefined && typeof 攻击受方 !== 'number' && 攻击受方.区域 === '战场')
      ? 攻击受方 : null;
    if (!挡) 记录(g, '结算伤害时阵地上已无单位，双方都不造成战斗伤害（509.4）');
    else {
      const 攻 = 战力(u), 防 = 战力(挡);
      const 受方: { 目标: Obj | number; 数量: number; 来源?: Obj | null; 战斗伤害?: boolean }[] = [];
      let 攻剩 = 攻;
                        if (攻 > 0 && 带词(g, u, '破竹')) {
        const 还需 = Math.max(0, 体力上限(g, 挡) - 当前伤害(g, 挡));
        const 给单位 = Math.min(攻, 还需);
        攻剩 = 攻 - 给单位;
        if (给单位 > 0) 受方.push({ 目标: 挡, 数量: 给单位, 来源: u, 战斗伤害: true });
        if (攻剩 > 0) {
          受方.push({ 目标: 目标.玩家, 数量: 攻剩, 来源: u, 战斗伤害: true });
          记录(g, '破竹（702.8b）：', 攻, ' 点中先给 ', 挡.def.全名, ' ', 给单位, ' 点，余 ', 攻剩, ' 点给玩家');
        }
      } else if (攻 > 0) {
        受方.push({ 目标: 挡, 数量: 攻, 来源: u, 战斗伤害: true });
      }
      if (防 > 0) 受方.push({ 目标: u, 数量: 防, 来源: 挡, 战斗伤害: true });
      if (受方.length) {
        const 首 = 受方[0]!;
        const 首选 = yield* 询问伤害替代G(g, { 目标: 首.目标, 数量: 首.数量, 来源: 首.来源 ?? u, 战斗伤害: true });
        伤害事件(g, u, 受方, 首选);
      }
      else 记录(g, '双方武力均为 0，不造成战斗伤害（509.2）');
    }
  }
  if (g.over) return;
  yield* 优先权阶段G(g, 战斗时机, '结算伤害步骤');          if (g.over) return;
  yield* 优先权阶段G(g, 战斗时机, '战斗结束步骤');          记录(g, '战斗流程结束，回到行动阶段（510.3）');
  } finally { g.战斗中 = false; g.当前进攻者 = null; g.当前战斗 = undefined; }
}


export function 执行战斗流程(g: GameState, p: number, u: Obj, 目标: 攻击对象): void {
  const it = 执行战斗流程G(g, p, u, 目标);
  let r = it.next();
  while (!r.done) {
    const d = r.value.决定;
    r = it.next(d ? (d.类型 === '宣告' ? 自动宣告(g, d) : { 种类: '决定', 接受: true }) : { 种类: '让过' });
  }
}


export function 有效能力列表(g: GameState, o: Obj): Ability[] {
  const 印 = ((o.def.能力?.能力 ?? []) as Ability[]).map((ab) => {
    if ((ab as { 种类?: string }).种类) return ab;
    return 解析能力(关键词能力解(g, o, ab as unknown as import('./types.js').关键词能力条目) as Ability);
  });
  if (o.区域 !== '战场') return 印;                   const f = 有效特征(g, o);
  if (f.失去所有能力) return 印;
  const 授 = f.关键词.filter((k) => !k.印制 && 能解析(k.名称))
    .map((k) => 解析能力(关键词能力解(g, o, k) as Ability));
    return [...印, ...授, ...f.获得能力];
}



function 能由启动(g: GameState, o: Obj, ab: { 可启动者?: '操控者' | '任意' | '对手' }, p: number): boolean {
  const 控 = 有效控制器(g, o);
  const 谁 = ab.可启动者 ?? '操控者';
  if (谁 === '操控者') return 控 === p;
  if (谁 === '对手') return 控 !== p;
  return true;   }

function 有启动时机许可(g: GameState, p: number, o: Obj, ab: ActivatedAbility): boolean {
  const 名 = (ab as { 名称?: string }).名称;
  return 收集规则持续(g).some(({ 来源, 操控者, 效应 }) => {
    if (效应.类别 !== '规则修改' || 效应.作用点 !== '启动时机') return false;
    if (效应.修饰.允许 !== '瞬发') return false;
    if (效应.能力 && (!名 || !(名 === 效应.能力 || 名.startsWith(效应.能力)))) return false;
    if (效应.条件 && !判断(g, 操控者, 效应.条件, 来源)) return false;
    return !效应.适用 || 符合选择器(g, o, 效应.适用, 来源, 操控者, 有效特征(g, o));
  });
}

export function 可用启动式能力(g: GameState, p: number, o: Obj): number[] {
  if (!有规则叙述(g, o)) return [];                   if (有效特征(g, o).不能启动能力 === true) return [];
  const 通常时机 = 处于通常时机(g, p);
  if (g.over) return [];

  const 已用 = 本回合用过的能力(o, g.turn);
  const out: number[] = [];
  有效能力列表(g, o).forEach((ab0, i) => {
        const ab = ab0 as unknown as ActivatedAbility;
    if (ab.种类 !== '启动式' || ab.是费用能力) return;           if (((ab as { 区域?: '战场' | '墓地' }).区域 ?? '战场') !== o.区域) return;
        if (!能由启动(g, o, ab, p)) return;
    if (ab.限制 === '每回合一次' && 已用.includes(i)) return;
    if (ab.时机 !== '瞬发' && !通常时机 && !有启动时机许可(g, p, o, ab)) return;
    const 视同神速 = 规则许可(g, p, o, '神速', '启动能力', (ab as { 名称?: string }).名称);
    if (取费用步(ab.费用, '横置') && (当前横置(g, o) || (o.sick && !有词(g, o, '神速') && !视同神速))) return;
    const 支付 = 支付费用(ab.费用);
    const 通用数 = 支付.宣告X ? 0 : Math.max(0, 支付.点数 + 启动费用修正(g, p, o));       if (通用数 && !可支付数字费用(g, p, 通用数, { 物件: o, 用途: '启动能力', 能力: ab })) return;
    if (ab.条件 && !判断(g, p, ab.条件)) return;
        if ((ab as { 名称?: string }).名称 === '佩带' && o.佩带在 !== undefined) return;
    out.push(i);
  });
  return out;
}



export function* 执行特殊动作G(g: GameState, p: number, o: Obj, 索引: number, 支付源?: number[]): Generator<请求, boolean, Action | null> {
  const ab = 有效能力列表(g, o)[索引] as unknown as { 种类?: string; 可执行者?: string; 标签?: string; 费用?: 费用步[]; 效应?: ResolveStep[] } | undefined;
  if (!ab || ab.种类 !== '特殊动作') return false;
  if (ab.可执行者 !== '任意' && 有效控制器(g, o) !== p) return false;
  let 费 = 0;
  for (const f of ab.费用 ?? []) {
    if (f.操作 !== '支付') { 记录(g, 牌名(o), '：特殊动作费用含不支持的操作，跳过'); return false; }
    费 += 费用点数值(f.点数);
  }
  if (!支付数字费用(g, p, 费, 支付源, { 物件: o, 用途: '特殊动作' })) { 记录(g, '特殊动作支付失败：', 牌名(o)); return false; }
  const item = { id: g.nextStackId++, 种类: '特殊动作' as const, 标签: o.def.全名 + (ab.标签 ? '：' + ab.标签 : ''),
    操控者: p, 来源: o, card: null, 目标: [], 目标槽: {}, 步骤游标: 0,
    steps: (ab.效应 ?? []) as ResolveStep[] } as unknown as StackItem;
  for (const step of item.steps) {
     yield* 执行一步G(g, item, step);
    if (item.待选择) return false;
  }
  记录(g, 玩家名(g.players[p]), ' 执行特殊动作：', item.标签);
  return true;
}

export function* 启动能力G(g: GameState, p: number, o: Obj, 索引: number, 目标已选?: 目标[], 支付源?: number[], 模式号?: number | number[], 费用弃牌?: number[], 费用牺牲?: number[], 费用横置?: number[], 宣告X?: number) : Generator<请求, boolean, Action | null> {
      const ab = 有效能力列表(g, o)[索引] as unknown as ActivatedAbility | undefined;
  if (!ab || ab.种类 !== '启动式') return false;
    if (!能由启动(g, o, ab, p)) return false;
    if (((ab as { 区域?: '战场' | '墓地' }).区域 ?? '战场') !== o.区域) return false;
  if (有效特征(g, o).不能启动能力 === true) return false;     if (ab.时机 !== '瞬发' && !处于通常时机(g, p) && !有启动时机许可(g, p, o, ab)) return false;
  const 目标: 目标[] = [];
  const 目标槽: Record<string, 目标> = {};
    const 模式们 = (() => {
    if (!ab.模式) return undefined;
    let ms = 模式数组(模式号);
    if (!ms) {
      ms = [];
      const 最少 = 模式数量范围(ab.模式).最小;
      for (let i = 0; i < ab.模式.选项.length && ms.length < 最少; i++) ms.push(i);
    }
    return [...ms].sort((a, b) => a - b);
  })();
  let 规格表: TargetSpec[] = 目标槽们(ab);
  let 步骤: ResolveStep[] = (ab.效应 ?? []) as ResolveStep[];
  let 步骤模式: number[] | undefined;
  if (ab.模式) {
    if (!模式们 || !模式们.length) { 记录(g, 牌名(o), '：没有选模式，启动失败'); return false; }
    const 范围 = 模式数量范围(ab.模式);
    if (模式们.length < 范围.最小 || 模式们.length > 范围.最大) { 记录(g, 牌名(o), '：模式数量不合法，启动失败'); return false; }
    if (!ab.模式.可重复 && new Set(模式们).size !== 模式们.length) { 记录(g, 牌名(o), '：同一模式不能重复选'); return false; }
    if (模式们.length === 1) {
            const 项 = ab.模式.选项[模式们[0]!];
      规格表 = [...目标槽们(项), ...条件组目标们(g, o, 项?.效应 ?? [])];
      步骤 = [...((项?.效应 ?? []) as ResolveStep[]), ...((ab.效应 ?? []) as ResolveStep[])];
    } else {
      规格表 = [];
      步骤 = [];
      步骤模式 = [];
      模式们.forEach((m, 实例) => {
        const 项 = ab.模式!.选项[m];
        const specs = [...目标槽们(项), ...条件组目标们(g, o, 项?.效应 ?? [])];
        规格表.push(...加模式前缀(specs, 实例));
        for (const st of 项?.效应 ?? []) { 步骤.push(st); 步骤模式!.push(实例); }
      });
      for (const st of (ab.效应 ?? []) as ResolveStep[]) { 步骤.push(st); 步骤模式.push(-1); }
    }
  }
  for (let i = 0; i < 规格表.length; i++) {
    const spec = 规格表[i]!;
                    const 给了 = 目标已选 ? 目标已选[i] : undefined;
    if (给了 !== undefined) { 目标.push(给了); 目标槽[spec.目标名] = 给了; continue; }
        const 候选 = 候选目标(g, p, spec, o);
    if (候选.length < spec.数量.最小) { 记录(g, 牌名(o), '：目标不足，启动失败'); return false; }
    const 敌 = 候选.find((c) => (c.obj ? c.obj.操控者 !== p : c.玩家 !== p));
    const 取 = 敌 ?? 候选[0]!;
    目标.push(取.obj ?? 取.玩家!);
    目标槽[spec.目标名] = 取.obj ?? 取.玩家!;
  }
    const 支付 = 支付费用(ab.费用);
  const 来源快照 = 拍LKI(g, o);
  const 堆叠项 = {
    id: g.nextStackId++, 种类: '启动式',
    标签: o.def.全名 + (ab.标签 ? '：' + ab.标签 : ' 的能力'),
    操控者: p, 来源: o, card: null, 目标, 目标槽, 来源快照, 目标规格: 规格表, chosenModes: 模式们, steps: 步骤, ...(步骤模式 ? { 步骤模式 } : {}),
    宣告X: 支付.宣告X ? (宣告X ?? 0) : undefined,
    能力名: (ab.标签 ?? '').startsWith('射击') ? '射击' : undefined,
  } as const;
  堆叠加(g, 堆叠项 as never);
  const 撤销 = () => { const i = g.stack.indexOf(堆叠项 as never); if (i >= 0) 堆叠取第(g, i); };

            for (const f of (ab.费用 ?? []) as 费用步[]) {
    switch (f.操作) {
      case '支付': {
                const 通用数 = Math.max(0, 费用点数值(f.点数, 宣告X) + 启动费用修正(g, p, o));
        if (通用数 && !支付数字费用(g, p, 通用数, 支付源, { 物件: o, 用途: '启动能力' })) { 记录(g, '数字费用支付失败'); 撤销(); return false; }
        break;
      }
      case '横置': {
                        if (f.目标 !== undefined) {
          const 受方们 = 解析受方(g, 堆叠项 as never, f.目标 as RecipientRef).filter((x): x is Obj => typeof x !== 'number');
          if (受方们.length) {
            for (const t of 受方们) { if (!当前横置(g, t)) { 写横置(g, t, true); 排队单位事件触发(g, '成为横置', t); } }
            break;
          }
        }
        const 选 = (费用横置 ?? []).map((iid) => g.战场.find((x) => x.iid === iid))
          .filter((x): x is Obj => !!x && x !== o && 有效控制器(g, x) === p && !当前横置(g, x)
            && (!(f as { 筛选?: 筛选 }).筛选 || 符合筛选(g, x, (f as { 筛选?: 筛选 }).筛选!)));
        const 量 = (f as { 数量?: { 最小: number; 最大: number } }).数量?.最小 ?? 0;
        if (选.length < 量) { 记录(g, 牌名(o), '：横置费用付不出（需要 ', 量, ' 个）'); 撤销(); return false; }
        for (const x of 选.slice(0, 量)) {
          写横置(g, x, true);
          排队单位事件触发(g, '成为横置', x);
          记录(g, 玩家名(g.players[p]), ' 为启动 ', 牌名(o), ' 横置 ', 牌名(x), '（启动费用，602.1d）');
        }
        break;
      }
      case '弃牌': {
        const 要弃 = f.宣告X ? (宣告X ?? 0) : f.数量.最小;

        const 选 = (费用弃牌 ?? []).filter((iid) => g.players[p]!.hand.some((c) => c.iid === iid && (!f.筛选 || 符合筛选(g, c, f.筛选))));
        if (选.length < 要弃) { 记录(g, 牌名(o), '：弃牌费用付不出（需要 ', 要弃, ' 张）'); 撤销(); return false; }
        yield* 走弃牌操作G(g, p, 选.slice(0, 要弃).map((iid) => g.players[p]!.hand.find((x) => x.iid === iid)!).filter(Boolean), '（启动费用，602.1d）');
        break;
      }
      case '牺牲': {
        if (f.目标) {
          for (const t of 解析受方(g, 堆叠项 as never, f.目标)) if (typeof t !== 'number') yield* 牺牲G(g, t);
          break;
        }
        const 数 = f.数量?.最小 ?? 0;
        const 选 = (费用牺牲 ?? []).map((iid) => g.战场.find((x) => x.iid === iid))
          .filter((x): x is Obj => !!x && 有效控制器(g, x) === p && (!f.筛选 || 符合筛选(g, x, f.筛选)));
        if (选.length < 数) { 记录(g, 牌名(o), '：牺牲费用付不出（需要 ', 数, ' 个）'); 撤销(); return false; }
        for (const x of 选.slice(0, 数)) yield* 牺牲G(g, x);
        break;
      }
      case '失去体力': {
        for (const t of 解析受方(g, 堆叠项 as never, (f as { 目标: RecipientRef }).目标)) {
          if (typeof t === 'number') g.players[t]!.体力 -= (f as { 数量: number }).数量;
          else 写伤害(g, t, 当前伤害(g, t) + (f as { 数量: number }).数量);
        }
        break;
      }
      case '移动': {
        const 去 = (f as { 去处: '牌库顶' | '手牌' | '墓地' | '放逐区' }).去处;
        for (const t of 解析受方(g, 堆叠项 as never, (f as { 目标: RecipientRef }).目标)) {
          if (typeof t !== 'number') yield* 移到区域G(g, t, 去 === '牌库顶' ? '牌库' : 去);
        }
        break;
      }
      case '明置': {
        for (const t of 解析受方(g, 堆叠项 as never, (f as { 目标: RecipientRef }).目标)) {
          if (typeof t !== 'number') 明置(g, t, 堆叠项.操控者);
        }
        break;
      }
      case '暗置': {
        for (const t of 解析受方(g, 堆叠项 as never, (f as { 目标: RecipientRef }).目标)) {
          if (typeof t !== 'number') 暗置(g, t, 堆叠项.操控者);
        }
        break;
      }
      case '放逐': {
        for (const t of 解析受方(g, 堆叠项 as never, (f as { 目标?: RecipientRef }).目标 ?? { 堆叠项: '来源' })) if (typeof t !== 'number') yield* 放逐G(g, t);
        break;
      }
      default:
        记录(g, 牌名(o), '：启动费用里有不支持的「', String((f as { 操作: string }).操作), '」，启动失败');
        撤销(); return false;
    }
  }
  目标落定(g, 堆叠项 as unknown as StackItem);
  if (ab.限制 === '每回合一次') {
    const 已用 = 本回合用过的能力(o, g.turn);
    写记忆(g, o, '本回合已用能力', { 回合: g.turn, 索引: [...已用, 索引] });
  }
  记录(g, 玩家名(g.players[p]), ' 启动 ', 牌名(o), ' 的能力', (ab.标签 ? '：' + ab.标签 : ''));
      记事件(g, '启动能力', { 启动角色: 拍LKI(g, o), 启动玩家: p });
  入队事件触发(g, { 事件: '启动能力', 启动角色: o, 启动玩家: p } as never);
  return true;
}


function 锦囊能力步骤(o: Obj): ResolveStep[] {
  const abs = (o.def.能力?.能力 ?? []) as { 种类?: string; 效应?: ResolveStep[] }[];
  return abs.filter((a) => a.种类 === '锦囊式').flatMap((a) => a.效应 ?? []);
}




export function 抓牌(g: GameState, p: number, n: number, 起始: boolean = false, 首选序?: string[]): void {
  return 同步驱动(抓牌G(g, p, n, 起始, 首选序));
}

export function 打出内(g: GameState, p: number, o: Obj, 目标: 目标[], 阵地?: 阵地, 模式号?: number | number[], X?: number, 支付源?: number[], 额外?: { 操作: string; iid?: number }[], 额外牺牲?: number[], 已给目标槽?: Record<string, 目标>, 预置?: StackItem): void {
  return 同步驱动(打出内G(g, p, o, 目标, 阵地, 模式号, X, 支付源, 额外, 额外牺牲, 已给目标槽, 预置));
}

export function 进战场(g: GameState, o: Obj, 操控者: number, 阵地: 阵地 | null, 替代?: 进场替代, 询问?: 替代询问): void {
  return 同步驱动(进战场G(g, o, 操控者, 阵地, 替代, 询问));
}

export function 批量进战场(g: GameState, 项: { 对象: Obj; 操控者: number; 阵地: 阵地 | null; 替代?: 进场替代 }[], 询问?: 替代询问): Obj[] {
  return 同步驱动(批量进战场G(g, 项, 询问));
}

export function 从当前区域摘除(g: GameState, o: Obj, 目的地?: Zone): void {
  return 同步驱动(从当前区域摘除G(g, o, 目的地));
}

export function 置入墓地(g: GameState, o: Obj): void {
  return 同步驱动(置入墓地G(g, o));
}

export function 执行伤害条目(g: GameState, r: { 目标: Obj | number; 数量: number; 来源?: Obj | null; 战斗伤害?: boolean; 不能被防止?: boolean; 射击伤害?: boolean }, 来源: Obj | null, 首选序?: string[], 产生方式?: 伤害产生方式): { 目标: Obj | number; 数量: number; 来源: Obj | null } {
  return 同步驱动(执行伤害条目G(g, r, 来源, 首选序, 产生方式));
}

export function 启动能力(g: GameState, p: number, o: Obj, 索引: number, 目标已选?: 目标[], 支付源?: number[], 模式号?: number | number[], 费用弃牌?: number[], 费用牺牲?: number[], 费用横置?: number[], 宣告X?: number): boolean {
  return 同步驱动(启动能力G(g, p, o, 索引, 目标已选, 支付源, 模式号, 费用弃牌, 费用牺牲, 费用横置, 宣告X));
}

export function 伤害事件(g: GameState, 来源: Obj | null, 受方: { 目标: Obj | number; 数量: number; 来源?: Obj | null; 战斗伤害?: boolean; 不能被防止?: boolean; 射击伤害?: boolean }[], 首选序?: string[], 记到?: 记到规格, 产生方式?: 伤害产生方式): { 目标: Obj | number; 数量: number; 来源: Obj | null }[] {
  return 同步驱动(伤害事件G(g, 来源, 受方, 首选序, 记到, 产生方式));
}

export function 结算堆叠顶(g: GameState): boolean {
  return 同步驱动(结算堆叠顶G(g));
}

export function 移到区域(g: GameState, o: Obj, 目的地: Zone): void {
  return 同步驱动(移到区域G(g, o, 目的地));
}

export function 放逐(g: GameState, o: Obj): void {
  return 同步驱动(放逐G(g, o));
}

export function 完成打出(g: GameState, p: number, item: StackItem, 目标: 目标[], 阵地?: 阵地, 模式号?: number | number[], X?: number, 支付源?: number[], 额外?: { 操作: string; iid?: number }[], 额外牺牲?: number[], 已给目标槽?: Record<string, 目标>): boolean {
  return 同步驱动(完成打出G(g, p, item, 目标, 阵地, 模式号, X, 支付源, 额外, 额外牺牲, 已给目标槽));
}
