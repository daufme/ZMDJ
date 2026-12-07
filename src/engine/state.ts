
import type { TargetSpec } from './types.js';
import type { CardType, Faction, 筛选, 层修改, CardDef, 阵地, SupportMap, Support, Selector, 事件名, 玩家动作, ReplacementSpec, 规则动作, 规则持续效应, 事件参与者, 伤害产生方式, 事件记录, Condition } from './types.js';
import { 有效控制器 } from './continuous.js';
import { 阵地顺序 } from './types.js';
export { 阵地顺序 };

export type Zone = '牌库' | '手牌' | '战场' | '墓地' | '堆叠' | '放逐区'
  
  | '暂存';


export const 阵地序号: Record<阵地, number> = {
  左边路: 0, 左侧翼: 1, 中路: 2, 右侧翼: 3, 右边路: 4,
};



const 镜像阵地: Record<阵地, 阵地> = {
  左边路: '右边路', 左侧翼: '右侧翼', 中路: '中路', 右侧翼: '左侧翼', 右边路: '左边路',
};
export function 相对阵地(s: 阵地 | null): 阵地 | null { return s == null ? null : 镜像阵地[s]; }

export function 相邻阵地(s: 阵地 | null): 阵地[] {
  if (s === null) return [];
  const i = 阵地序号[s];
  return [阵地顺序[i - 1], 阵地顺序[i + 1]].filter((x): x is 阵地 => x !== undefined);
}

export function 斜对阵地(s: 阵地 | null): 阵地[] {
  if (s === null) return [];
  const 对面 = 镜像阵地[s];                        const i = 阵地序号[对面];
  return [阵地顺序[i - 1], 阵地顺序[i + 1]].filter((x): x is 阵地 => x !== undefined);
}


export interface 开局状态 {
  起手牌数: number;
  
  调度张数: (number | null)[];
  已宣告: boolean[];
  已执行: boolean[];
}





export interface 连续载荷 {
  
  层?: 层修改;
  
  替代?: ReplacementSpec | ReplacementSpec[];
  
  防止?: import('./types.js').防止项 | import('./types.js').防止项[];
  
  规则?: 规则持续效应 | 规则持续效应[];
}

export interface 连续效应 {
  
  条件?: Condition;
  id: number;
  
  时间印记: number;
  来源: Obj | null;
  控制器: number;
  时长: '直到回合结束' | '直到游戏结束' | '下一次重置步骤';
  
  到期玩家?: number;
  
  范围?: Selector;
  载荷: 连续载荷;
  
  受锁定?: number[];
  
  指定?: number;
  
  已用?: number[];

  次数?: number;
  
  防止剩余?: Record<number, number>;
}


export interface 标记 {
  数量: number;
  时间印记: number;
  
  数据?: Record<string, unknown>;
}

export type 标记表 = Record<string, 标记>;

export interface LKI {
  iid: number; uid: number; def: CardDef;
  区域: Zone; 操控者: number; 拥有者: number; 阵地: 阵地 | null;
  名称: string; 类别: string[]; 副类别: string[]; 超类别: string[]; 势力: import('./types.js').Faction[] | null;
  武力: number | null; 体力上限: number | null; 关键词: unknown[];
  damage: number; tapped: boolean; 面: '明置' | '暗置';
  标记: 标记表; 时间印记: number;
}

export interface Obj {
  
  uid: number;
  
  iid: number;
  
  lastKnown?: LKI;
  def: CardDef;
  
  owner: number;
  
  
  readonly 操控者: number;
  readonly 区域: Zone;
  readonly tapped: boolean;
  readonly 面: '明置' | '暗置';
  
  readonly damage: number;
  
  readonly 阵地: 阵地 | null;
  
  readonly sick: boolean;
  
  readonly 时间印记: number;
  
  readonly 标记: 标记表;
  
  是指示物?: boolean;
  
  readonly 佩带在?: number;
  
  readonly 附属在?: number;
  
  readonly 记忆: Record<string, unknown>;
  
  复制?: 复制标记;
}


export interface 复制标记 {
  源iid: number;
  
  原def?: CardDef;
}

export interface PlayerState {
  index: number;
  name: string;
  体力: number;
  lifeMax: number;
  library: Obj[];
  hand: Obj[];
  graveyard: Obj[];
  
  阵地: Record<阵地, Obj | null>;
  
  限制: { 禁止: 玩家动作; 筛选?: 筛选; 到期: number }[];
  
  豁免?: { 禁止: 规则动作; 来源?: number; 到期: number }[];
  landsPlayedThisTurn: number;
  
  drewFromEmptyLibrary: boolean;
  
  跳过: Record<string, number>;
  
  标记: 标记表;
  
  统帅区: Obj[];
}


export interface 触发事件 {
  事件?: string;
  
  [键: string]: unknown;
  
  来源快照?: LKI;
  
  原iid?: number;
  新iid?: number;
  
  死亡角色?: LKI;
  
  抓牌玩家?: number;
  抓牌数量?: number;
  
  明置角色?: Obj | LKI;
  明置玩家?: number;
  
  暗置角色?: Obj | LKI;
  暗置玩家?: number;
  
  横置角色?: Obj;
  
  进场角色?: Obj | LKI;
  
  被替任角色?: LKI;
  
  进场位置?: '阵地' | '阵地外';
  
  不能被防止?: boolean;
  
  移动角色?: Obj;
  
  交换对象?: Obj | LKI;
  
  目标?: Obj;
  指定来源?: Obj | null;
  
  回复玩家?: number;
  回复单位?: Obj;
  回复数量?: number;
  
  受伤单位?: Obj | LKI;
  受伤玩家?: number;
  伤害数量?: number;
  
  攻击者?: Obj;
  攻击目标玩家?: number;
  攻击目标单位?: Obj;
  
  伤害来源?: Obj;
  战斗伤害?: boolean;
  射击伤害?: boolean;
  伤害产生方式?: 伤害产生方式;
  
  进入角色?: Obj;
  
  步骤?: string;
  
  打出玩家?: number;
  打出的牌?: Obj;
  
  观星玩家?: number;
  
  弃牌玩家?: number;
  弃掉的牌?: Obj;
  
  数量?: number;
  
  死者位置?: 阵地 | null;
  
  来源?: Obj | null;
}

export interface StackItem {
  
  待放战场?: Obj[];
  
  待放战场控?: number;
  id: number;
  
  待完成?: boolean;
  
  待完成原区域?: Obj['区域'];
  种类: '令符' | '触发式' | '启动式';
  标签: string;
  操控者: number;
  来源: Obj | null;
  card: Obj | null;
  
  目标: (Obj | number | { 堆叠项: number })[];
  
  步骤目标槽?: Record<string, Obj | number>;
  
  子步?: { 步: number; 子: number };
  目标槽?: Record<string, (Obj | number | { 堆叠项: number })[] | Obj | number | { 堆叠项: number }>;
  
  目标实例?: Map<Obj, number>;
  
  目标已派发?: Set<string>;
  
  本次选择?: (Obj | number | string)[];
  
  产物?: unknown;
  
  重复轮?: Record<number, number>;
  
  本次支付源?: number[];
  
  待定目标?: TargetSpec[];
  chosenSlot?: 阵地;
  
  宣告X?: number;
  
  事件?: 触发事件;
  
  来源快照?: LKI;
  
  额外牺牲?: Obj;
  
  额外放逐?: Obj;
  
  能力名?: string;
  
  chosenModes?: number[];
  
  步骤模式?: number[];
  
  当前模式?: number;
  
  观星已问顶?: boolean;
  观星已问底?: boolean;
  steps: import('./types.js').ResolveStep[];
  
  暂存?: Obj[];
  
  判定牌?: Obj;
  
  判定主?: number;
  
  步骤游标?: number;
  
  已开始?: boolean;
  
    
    上一步生效?: boolean;
  
  可选结果?: Record<string, boolean>;
  
  可选当前?: { 结果: string; 结束: number };
  
  改目标?: { 栈id: number; 索引: number };
  
  记忆?: Record<string, unknown>;
  
  复制已选?: boolean;
  
  复制效应?: string;
  
  复制已用?: string[];
  
  复制令符?: boolean;
  
  目标规格?: import('./types.js').TargetSpec[];
  
  伤害替代序?: string[];

  事件替代序?: string[];

  进场位们?: string[];
  待选择?:
  
  | { 类型: '查看'; 标签: string;
      查看: { 键: number; 名称: string }[];
      玩家: number;
      等双方确认?: boolean }
      | {
          类型: '搜寻';
          标签: string;
          区域: string;
          数量: number;
          
          可放弃: boolean;
          
          候选: { iid: number; 名称: string }[];                查看?: { iid: number; 名称: string }[];              
          玩家?: number;
          去处?: string;
        }
      
      | {
          类型: '选';
          
  选什么: '物件' | '玩家' | '选项' | '阵地' | '支付源' | '攻击对象';
  
  门?: boolean;
  
  可选确认?: boolean;
          标签: string; 玩家: number;

          
          候选: { 键: number | string; 名称: string; 区?: string }[];
          数量: { 最小: number; 最大: number };
          
          阵地玩家?: number;
                  可取消?: boolean;             
          等双方确认?: boolean;
          
          查看?: { 键: number | string; 名称: string }[];
        }
      
      ;

  
  触发量?: number;
}


export interface TempEffect {
  
  时间印记?: number;
  种类: '加成';
  target: Obj;
  
  targetIid?: number;
  武力: number;
  体力上限: number;
  expires: '直到回合结束';
}


export type 筛选主体 =
  | { 类型: '物件'; 物件: Obj }
  | { 类型: '堆叠项'; 堆叠项: StackItem }
  | { 类型: '玩家'; 玩家: number }
  | { 类型: '阵地'; 阵地: 阵地 };


export interface 战斗上下文 {
  进攻者: Obj;
  攻击对象:
    | { 种类: '玩家'; 玩家: number }
    | { 种类: '阵地'; 玩家: number; 阵地: 阵地 };
}

export interface GameState {
  
  放逐直到?: { 来源iid: number; 卡iid: number }[];
  
  临时费用修正?: { 玩家: number; 筛选?: 筛选; 减: number }[];
  
  readonly 战场: readonly Obj[];
  players: PlayerState[];
  active: number;
  
  readonly stack: readonly StackItem[];
  
  
  守望: {
    事件: import('./types.js').事件名;
    步骤?: string; 阶段?: string;
    
    操控者?: number;
    
    时长: '直到回合结束' | '下一次';
    
    谁的: number;
    
    能力: import('./types.js').TriggeredAbility;
    
    来源?: Obj | null;
    记忆?: Record<string, unknown>;
    标签: string;
  }[];
  pending: {
    
    id?: number;
    来源: Obj; abilityIndex: number; 标签: string;
    
    操控者?: number;
    
    事件?: 触发事件;
    
    来源快照?: LKI;
    
    能力?: import('./types.js').TriggeredAbility;
    
    允许离场?: boolean;
    预选?: { 目标: (Obj | number)[]; 目标槽: Record<string, Obj | number> };
    记忆?: Record<string, unknown>;
  }[];
  readonly tempEffects: readonly TempEffect[];
  
  readonly 连续效应: readonly 连续效应[];
  turn: number;
  log: string[];

  log标记?: ({ 类型?: string; 玩家?: number } | null)[];
  nextUid: number;
  nextIid: number;
  nextStackId: number;
  
  nextPendingId: number;
  nextStamp: number;
  
  当前步骤: string;
  
  战斗中: boolean;
  
  放逐区: Obj[];
  
  判定中?: { iid: number } | null;
  
  当前进攻者?: Obj | null;
  
  当前战斗?: 战斗上下文;
  
  本回合可打出?: { iid: number; 回合: number }[];

  
  本回合不能发起战斗?: { iid: number; 回合: number }[];
  
  可见登记: readonly { 玩家: number; iid: number }[];
  
  待问?: {
    玩家: number;
    类型: '选';
    标签: string;
    
    候选: { 键: number; 名称?: string }[];
    数量: { 最小: number; 最大: number };
    
    回答?: number[];
  };
  
  先手玩家: number;
  
  开局: 开局状态 | null;
  
  随机源: () => number;
  
  readonly 事件记录: readonly 事件记录[];
  
  状态版本?: number;
  over: boolean;
  winner: number | null;
}




type 可写<T> = { -readonly [K in keyof T]: T[K] };
const 写 = <T>(x: T): 可写<T> => x as 可写<T>;

const 表 = <T>(x: readonly T[]): T[] => x as T[];


export function 盖章(g: GameState): void { g.状态版本 = (g.状态版本 ?? 0) + 1; }

export function 写面(g: GameState, o: Obj, 面: Obj['面']): void { 写(o).面 = 面; 盖章(g); }
export function 写横置(g: GameState, o: Obj, 值: boolean): void { 写(o).tapped = 值; 盖章(g); }
export function 写阵地(g: GameState, o: Obj, 阵地: Obj['阵地']): void { 写(o).阵地 = 阵地; 盖章(g); }
export function 写区域(g: GameState, o: Obj, 区域: Obj['区域']): void { 写(o).区域 = 区域; 盖章(g); }
export function 写操控者(g: GameState, o: Obj, p: number): void { 写(o).操控者 = p; 盖章(g); }
export function 写整备(g: GameState, o: Obj, 值: boolean): void { 写(o).sick = 值; 盖章(g); }
export function 写伤害(g: GameState, o: Obj, 值: number): void { 写(o).damage = 值; 盖章(g); }
export function 写附属在(g: GameState, o: Obj, iid: number | undefined): void { 写(o).附属在 = iid; 盖章(g); }
export function 写佩带在(g: GameState, o: Obj, iid: number | undefined): void { 写(o).佩带在 = iid; 盖章(g); }
export function 写时间印记(g: GameState, o: Obj, n: number): void { 写(o).时间印记 = n; 盖章(g); }

type 标记承载者 = Obj | PlayerState;


export function 加标记(g: GameState, 承载者: 标记承载者, 类型: string, 数量: number, 数据?: Record<string, unknown>): void {
  const 旧 = 承载者.标记[类型];
  写(承载者).标记 = {
    ...承载者.标记,
    [类型]: {
      数量: (旧?.数量 ?? 0) + 数量,
      时间印记: g.nextStamp++,
      ...(数据 ?? 旧?.数据 ? { 数据: 数据 ?? 旧?.数据 } : {}),
    },
  };
  盖章(g);
}
export function 写标记表(g: GameState, 承载者: 标记承载者, 表: 标记表): void {
  写(承载者).标记 = 表; 盖章(g);
}
export function 清标记(g: GameState, 承载者: 标记承载者): void { 写(承载者).标记 = {}; 盖章(g); }
export function 标记数量(承载者: 标记承载者, 类型: string): number {
  return 承载者.标记[类型]?.数量 ?? 0;
}

export function 移去标记(g: GameState, 承载者: 标记承载者, 类型: string, 数量: number): void {
  const 旧 = 承载者.标记[类型];
  if (!旧) return;
  const 剩 = 旧.数量 - 数量;
  const 表 = { ...承载者.标记 };
  if (剩 > 0) 表[类型] = { ...旧, 数量: 剩, 时间印记: g.nextStamp++ };
  else delete 表[类型];
  写标记表(g, 承载者, 表);
}

export function 改标记(g: GameState, 标记: { 数量?: number; 时间印记?: number }, 改: { 数量?: number; 时间印记?: number }): void {
  if (改.数量 !== undefined) 写(标记).数量 = 改.数量;
  if (改.时间印记 !== undefined) 写(标记).时间印记 = 改.时间印记;
  盖章(g);
}
export function 改标记数量(g: GameState, 标记: { 数量: number }, 数量: number): void {
  写(标记).数量 = 数量; 盖章(g);
}

export function 写记忆(g: GameState, o: Obj, 键: string, 值: unknown): void { 写(o).记忆[键] = 值; 盖章(g); }
export function 写复制(g: GameState, o: Obj, 值: 复制标记 | undefined): void { 写(o).复制 = 值; 盖章(g); }
export function 写def(g: GameState, o: Obj, def: CardDef): void { 写(o).def = def; 盖章(g); }
export function 清记忆(g: GameState, o: Obj): void { 写(o).记忆 = {}; 盖章(g); }

export function 战场加(g: GameState, o: Obj): void { 表(g.战场).push(o); 盖章(g); }
export function 战场删(g: GameState, o: Obj): void {
  const i = g.战场.indexOf(o);
  if (i >= 0) { 表(g.战场).splice(i, 1); 盖章(g); }
}
export function 写战场(g: GameState, 表: readonly Obj[]): void { 写(g).战场 = 表 as Obj[]; 盖章(g); }
export function 加连续效应(g: GameState, e: 连续效应): void { 表(g.连续效应).push(e); 盖章(g); }
export function 写连续效应(g: GameState, 表: readonly 连续效应[]): void { 写(g).连续效应 = 表 as 连续效应[]; 盖章(g); }
export function 加临时效应(g: GameState, e: TempEffect): void { 表(g.tempEffects).push(e); 盖章(g); }
export function 写临时效应(g: GameState, 表: readonly TempEffect[]): void { 写(g).tempEffects = 表 as TempEffect[]; 盖章(g); }
export function 加事件记录(g: GameState, e: GameState['事件记录'][number]): void { 表(g.事件记录).push(e); 盖章(g); }
export function 写事件记录(g: GameState, 表: readonly GameState['事件记录'][number][]): void {
  写(g).事件记录 = 表 as GameState['事件记录'][number][]; 盖章(g);
}
export function 堆叠加(g: GameState, item: StackItem): void { 表(g.stack).push(item); 盖章(g); }
export function 堆叠弹出(g: GameState): StackItem | undefined { const x = 表(g.stack).pop(); 盖章(g); return x; }
export function 堆叠取第(g: GameState, i: number): StackItem | undefined {
  const [x] = 表(g.stack).splice(i, 1); 盖章(g); return x;
}


export function 清检视(g: GameState, 玩家?: number): void {
  写(g).可见登记 = (玩家 === undefined
    ? []
    : g.可见登记.filter((x) => x.玩家 !== 玩家)) as { 玩家: number; iid: number }[];
  盖章(g);
}
export function 登记检视表(g: GameState, 玩家: number, iid: number): void {
  if (!g.可见登记.some((x) => x.玩家 === 玩家 && x.iid === iid)) {
    表(g.可见登记).push({ 玩家, iid });
    盖章(g);
  }
}



export function 势力支持度(g: GameState, p: number): SupportMap {
  const out: SupportMap = {};
    for (const o of g.战场) {
    if (有效控制器(g, o) !== p) continue;
        if (!o.def.类别.includes('领土') || o.面 !== '明置') continue;
    for (const [k, v] of Object.entries(o.def.势力支持 ?? {})) {
      out[k as Support] = (out[k as Support] ?? 0) + (v as number);
    }
  }
  return out;
}



export function 造对象(g: GameState, def: CardDef, owner: number, 区域: Zone): Obj {
  return {
    uid: g.nextUid++, iid: g.nextIid++, def, owner, 操控者: owner, 区域,
    tapped: false, 面: '明置', damage: 0, 阵地: null, sick: false, 记忆: {},
    时间印记: g.nextStamp++, 标记: {},
  };
}


export function 盖时间印记(g: GameState, o: Obj): void {
  写时间印记(g, o, g.nextStamp++);
}


export function 盖时间印记翻面(g: GameState, o: Obj): void {
  if (o.区域 === '战场') 写时间印记(g, o, g.nextStamp++);
}


export function 移出阵地(g: GameState, o: Obj): void {
  写阵地(g, o, null);
}
