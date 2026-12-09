
import type { GameState } from './state.js';
import { 相对阵地 } from './state.js';
import type { 阵地, 筛选, 费用步 } from './types.js';
import { 阵地顺序 } from './types.js';
import { 解析能力, 有效控制器, 符合筛选 } from './continuous.js';
import { 目标槽们 } from './engine.js';
import type { ActivatedAbility } from './types.js';
import {
  启动费用修正, 有效能力列表,
  能打出领土, 能打出, 候选目标, 能转移, 能移动许可, 转移关键词目标, 许可目标, 转移目标, 可支付数字费用,能发起战斗, 可宣告攻击, 合法攻击对象, 可用启动式能力, 处于通常时机,
  type 时机选项,
  可支付上限, 实际打出费用, 有词, 能填满所有槽, 展开目标规格, type 候选 as 引擎候选,
} from './engine.js';
import { 费用点数值, 费用点数形状, 牌面费用值, 取费用步, 支付费用 } from './费用.js';

export interface 候选 {
  
  类型: '实体' | '玩家' | '堆叠项';
  iid?: number; 玩家?: number; 名称: string; 敌?: boolean;
}

export interface 合法动作 {
  种类: '打领土' | '打出' | '启动能力' | '特殊动作' | '发起战斗' | '让过' | '转移';
  iid?: number;
  能力索引?: number;
  
  模式号?: number | number[];
  模式候选?: { 索引: number; 标签?: string }[];
  模式数量?: { 最小: number; 最大: number };
  标签: string;
  
  面?: '明置' | '暗置';
  
  必须暗置?: boolean;
  需要阵地?: { 阵地: 阵地; 标签: string }[];
  
  到?: 阵地;
  
  路径?: '转移' | '许可';
 
 是X?: boolean;
 
 费用数?: number;
  
  
  额外牺牲数?: number;
  额外牺牲候选?: { iid: number; 名称: string }[];
  
  额外需求?: { 操作: string; 数量: number; 候选: { iid: number; 名称: string }[] }[];
 
 费用X?: boolean;
 费用步进?: { 偏移: number; 步进: number };     目标规格?: { 目标名: string; 数量: { 最小: number; 最大: number }; 候选: 候选[];
    
    依赖?: string;
    按锚?: { 槽: string[]; 映射: Record<string, (number | string)[]> } }[];
  
  费用需求?: { 操作: string; 数量: number | 'X'; 候选: { iid: number; 名称: string }[] }[];
  攻击对象?: { 标签: string; 种类: '玩家' | '阵地'; 玩家: number; 阵地?: 阵地 }[];
}



export function 列出合法动作(g: GameState, p: number, opts: 时机选项): 合法动作[] {
  const out: 合法动作[] = [];
  const me = g.players[p]!;
    const 通常时机 = opts.允许通常时机 && 处于通常时机(g, p);

    for (const o of g.战场) {
    const abs = 有效能力列表(g, o) as unknown as { 种类?: string; 可执行者?: string; 费用?: { 操作?: string; 点数?: unknown }[]; 标签?: string }[];
    for (let i = 0; i < abs.length; i++) {
      const ab = abs[i]!;
      if (ab.种类 !== '特殊动作') continue;
      if (ab.可执行者 !== '任意' && o.操控者 !== p) continue;
      let 费 = 0;
      let 合法 = true;
      for (const f of ab.费用 ?? []) {
        if (f.操作 !== '支付') { 合法 = false; break; }
        费 += 费用点数值(f.点数 as never);
      }
      if (!合法) continue;
      out.push({ 种类: '特殊动作', iid: o.iid, 能力索引: i,
        标签: (ab.标签 ?? '执行特殊动作') + '（不进入堆叠）', 费用数: 费 });
    }
  }

      if (opts.允许打领土 && g.stack.length === 0) {
  for (const o of me.hand) {
                              if (能打出领土(g, p, o, '明置')) {
        out.push({ 种类: '打领土', iid: o.iid, 面: '明置', 标签: '打出领土 ' + o.def.全名 });
      }
            if (能打出领土(g, p, o, '暗置')) {
        out.push({ 种类: '打领土', iid: o.iid, 面: '暗置', 标签: '暗置打出 ' + o.def.全名 });
      }
    }
  }

            if (g.stack.length === 0) {
        for (const u of g.战场) {
      if (有效控制器(g, u) !== p) continue;
      if (能转移(g, p, u)) {
        for (const 到 of 转移关键词目标(g, u)) {
          out.push({ 种类: '转移', iid: u.iid, 到, 路径: '转移', 标签: '转移 ' + u.def.全名 + ' → ' + 到 });
        }
      }
      if (能移动许可(g, p, u)) {
        for (const 到 of 许可目标(g, u)) {
          out.push({ 种类: '转移', iid: u.iid, 到, 路径: '许可', 标签: '移动 ' + u.def.全名 + ' → ' + 到 });
        }
      }
    }
  }

    const 可打出牌 = [...me.hand, ...g.放逐区.filter((o) =>
    (g.本回合可打出 ?? []).some((x) => x.iid === o.iid && x.回合 === g.turn))];
  for (const o of 可打出牌) {
    if (o.def.类别.includes('领土')) continue;
    if (!能打出(g, p, o).ok) continue;
      const 额外费们 = (o.def.额外费用 ?? []) as 费用步[];
  const 额外支付 = 额外费们.reduce((n, f) => n + (f.操作 === '支付' ? 费用点数值(f.点数, 0) : 0), 0);
      const 是X = 牌面费用值(o.def.打出费用) === 'X';
        const X数 = (x: { def: { 打出费用?: unknown } }): number => {
      const v = 牌面费用值(x.def.打出费用 as never);
      return typeof v === 'number' ? v : 0;       };
        if (!可支付数字费用(g, p, (是X ? 0 : 实际打出费用(g, p, o)) + 额外支付, { 物件: o, 用途: '打出' })) continue;
    const 目标规格: { 目标名: string; 数量: { 最小: number; 最大: number }; 候选: 候选[];
      按锚?: { 槽: string[]; 映射: Record<string, (number | string)[]> };
      
      按X?: string }[] = [];
    const 模式 = o.def.能力?.模式;
    const 模式候选: { 索引: number; 标签?: string }[] = [];
    const 模式数量 = 模式 ? (typeof 模式.选几项 === 'number' ? { 最小: 模式.选几项, 最大: 模式.选几项 } : 模式.选几项) : undefined;
    if (模式) {
      for (let i = 0; i < 模式.选项.length; i++) {
        const 项 = 模式.选项[i]!;
        const specs = 目标槽们(项);
        if (!specs.every((sp) => 候选目标(g, p, sp, o).length >= sp.数量.最小)) continue;
        模式候选.push({ 索引: i, ...(项.标签 ? { 标签: 项.标签 } : {}) });
        for (const sp of specs) {
          const c = 候选目标(g, p, sp, o);
          目标规格.push({
            目标名: i + ':' + sp.目标名,
            数量: sp.数量,
            候选: c.map((x) => x.obj
              ? { 类型: '实体' as const, iid: x.obj.iid, 名称: x.obj.def.全名 }
              : { 类型: '玩家' as const, 玩家: x.玩家!, 名称: g.players[x.玩家!]!.name }),
            ...(sp.标签 ? { 标签: sp.标签 } : {}),
          });
        }
      }
      if (!模式候选.length) continue;
    }
    let 可行 = true;
    const 目标声明 = o.def.能力?.目标 ?? { 槽: [] };
    if (!能填满所有槽(g, p, 目标声明)) 可行 = false;
    const 展开 = 目标声明.槽.length ? 展开目标规格(g, p, 目标声明, o) : [];
    const 转键 = (x: 引擎候选): number | string => x.obj ? x.obj.iid : x.堆叠项 !== undefined ? -x.堆叠项 : '玩家' + x.玩家;
    for (const it of 展开) {
      const spec = it.sp;
      const c = it.候选;
      if (c.length < spec.数量.最小) { 可行 = false; break; }
      目标规格.push({
        目标名: spec.目标名, 数量: spec.数量,
        候选: c.map((x) => x.obj
          ? { 类型: '实体' as const, iid: x.obj.iid, 名称: x.obj.def.全名,
              ...(spec.依赖X ? { 需X: X数(x.obj) } : {}) }
        : x.堆叠项 !== undefined ? { 类型: '堆叠项' as const, iid: -x.堆叠项, 名称: '（能力）' }
          : { 类型: '玩家' as const, 玩家: x.玩家!, 名称: g.players[x.玩家!]!.name }),
        ...(spec.标签 ? { 标签: spec.标签 } : {}),
  ...(spec.依赖X ? { 按X: spec.依赖X } : {}),
        ...(it.映射 ? { 按锚: { 槽: 目标声明.槽.slice(0, 展开.indexOf(it)).filter((x) => x.数量.最小 > 0).map((x) => x.目标名), 映射: Object.fromEntries([...it.映射].map(([k, v]) => [
            k.split('|').map((x) => x.startsWith('o') ? Number(x.slice(1)) : x.startsWith('p') ? '玩家' + x.slice(1) : Number(x.slice(1))).join('|'),
            v.map((t) => (typeof t === 'number' ? '玩家' + t : ('堆叠项' in t ? -t.堆叠项 : t.iid)))])) } } : {}),
      });
    }
    if (!可行) continue;
                let 阵地表: { 阵地: 阵地; 标签: string }[] | undefined;
    if (o.def.类别.includes('单位')) {
      const 全部 = 阵地顺序.map((s) => ({
        阵地: s,
        标签: me.阵地[s] ? s + '（替任 ' + me.阵地[s]!.def.全名 + '）' : s + '（空）',
      }));
      
      const 逼格 = new Set<阵地>();
      for (let i = 0; i < g.players.length; i++) {
        if (i === p) continue;                                          for (const 叫 of Object.values(g.players[i]!.阵地)) {
          if (!叫 || 有效控制器(g, 叫) !== i || !有词(g, 叫, '叫阵')) continue;
          const 我该格 = 相对阵地(叫.阵地);                                if (我该格 && !me.阵地[我该格]) 逼格.add(我该格);               }
      }
      const 逼 = 全部.filter(({ 阵地: s }) => 逼格.has(s));
      阵地表 = 逼.length ? 逼 : 全部;
    }
            const 额外需求: { 操作: string; 数量: number; 候选: { iid: number; 名称: string }[] }[] = [];
    let 额外可行 = true;
    for (const f of 额外费们) {
      if (f.操作 === '支付') continue;
      if (f.操作 === '失去体力' || f.操作 === '明置' || f.操作 === '暗置' || f.操作 === '移动') continue;
      const 数量 = (f as { 数量?: { 最小: number; 最大: number } }).数量?.最小 ?? 1;
      const 筛选c = (f as { 筛选?: 筛选 }).筛选;
      let 候选2: { iid: number; 名称: string }[] = [];
      if (f.操作 === '弃牌') {
        候选2 = me.hand.filter((c) => c !== o && (!筛选c || 符合筛选(g, c, 筛选c))).map((c) => ({ iid: c.iid, 名称: c.def.全名 }));
      } else if (f.操作 === '牺牲') {
        候选2 = g.战场.filter((x) => 有效控制器(g, x) === p && (!筛选c || 符合筛选(g, x, 筛选c))).map((x) => ({ iid: x.iid, 名称: x.def.全名 }));
      } else if (f.操作 === '放逐') {
        const 池 = (f as { 从?: string }).从 === '手牌' ? me.hand : me.graveyard;
        候选2 = 池.filter((c) => c !== o && (!筛选c || 符合筛选(g, c, 筛选c))).map((c) => ({ iid: c.iid, 名称: c.def.全名 }));
      } else if (f.操作 === '横置' && (f as { 数量?: unknown }).数量 !== undefined) {
        候选2 = g.战场.filter((x) => x !== o && 有效控制器(g, x) === p && !x.tapped && (!筛选c || 符合筛选(g, x, 筛选c))).map((x) => ({ iid: x.iid, 名称: x.def.全名 }));
      } else { 额外可行 = false; break; }           if (候选2.length < 数量) { 额外可行 = false; break; }
      额外需求.push({ 操作: f.操作, 数量, 候选: 候选2 });
    }
    if (!额外可行) continue;
        const 额外牺牲费 = 取费用步(o.def.额外费用, '牺牲');
    out.push({
      种类: '打出', iid: o.iid,
       标签: '打出 ' + o.def.全名 + '（费用 ' + (是X ? 'X' : 实际打出费用(g, p, o)) + '）',
      目标规格: 目标规格.length ? 目标规格 : undefined,
      ...(模式 ? { 模式候选, 模式数量 } : {}),
      需要阵地: 阵地表,
              是X,                                                                          额外需求: 额外需求.length ? 额外需求 : undefined,
    额外牺牲数: 额外牺牲费?.数量?.最小 ?? 0,
        额外牺牲候选: 额外牺牲费
          ? 候选目标(g, p, { 目标名: '_', 数量: { 最小: 1, 最大: 9 }, 选择: { 筛选: [{ 属性: '区域', 值: '战场' }, { 属性: '种类', 值: '单位' }, { 属性: '操控者', 值: '你' }, ...(额外牺牲费.筛选 ?? [])] } }, null)
              .map((c) => ({ iid: c.obj!.iid, 名称: c.obj!.def.全名 }))
          : undefined,
       费用数: 是X ? 0 : 实际打出费用(g, p, o),
    });
  }

            for (const o of [...g.战场, ...me.graveyard]) {
    for (const i of 可用启动式能力(g, p, o)) {
                  const ab = 有效能力列表(g, o)[i] as unknown as ActivatedAbility | undefined;
                        type 一项 = { 模式号?: number; 目标: NonNullable<ActivatedAbility['目标']>; 标签?: string };
      const 各选项: 一项[] = ab?.模式
        ? (ab.模式.选项 as unknown as { 标签?: string; 目标?: NonNullable<ActivatedAbility['目标']> }[])
            .map((op, m) => ({ 模式号: m, 目标: op.目标 ?? { 槽: [] }, 标签: op.标签 }))
        : [{ 模式号: undefined, 目标: ab?.目标 ?? { 槽: [] }, 标签: ab?.标签 }];
      for (const 项 of 各选项) {
        const 规格: { 目标名: string; 数量: { 最小: number; 最大: number }; 候选: 候选[] }[] = [];
                if (!能填满所有槽(g, p, 项.目标, o)) continue;
                        const 弃牌费 = 取费用步(ab?.费用, '弃牌');
        if (弃牌费 && !弃牌费.宣告X && g.players[p]!.hand.length < 弃牌费.数量.最小) continue;
        const 牺牲费 = 取费用步(ab?.费用, '牺牲');
                const 牺牲自身 = !!(牺牲费 && typeof 牺牲费.目标 === 'object' && 牺牲费.目标 !== null
          && 'ref' in 牺牲费.目标 && (牺牲费.目标 as { ref?: string }).ref === '自身');
        const 可牺牲 = 牺牲费 && !牺牲自身
          ? 候选目标(g, p, { 目标名: '_', 数量: { 最小: 1, 最大: 99 },
              选择: { 筛选: [{ 属性: '区域', 值: '战场' }, { 属性: '操控者', 值: '你' }, ...(牺牲费.筛选 ?? [])] } }, o)
              .map((x) => x.obj).filter((x): x is NonNullable<typeof x> => !!x)
          : [];
  if (牺牲费 && !牺牲自身 && 可牺牲.length < (牺牲费.数量?.最小 ?? 1)) continue;
    const 横置费 = 取费用步(ab?.费用, '横置') as
    | { 操作: '横置'; 目标: import('./types.js').RecipientRef; 数量?: { 最小: number; 最大: number }; 筛选?: 筛选 }
    | undefined;
  const 可横置 = !!横置费 && (横置费 as { 数量?: unknown }).数量 !== undefined
    ? g.战场.filter((x) => x !== o && 有效控制器(g, x) === p && !x.tapped && (!(横置费 as { 筛选?: 筛选 }).筛选 || 符合筛选(g, x, 横置费.筛选)))
      .map((x) => ({ iid: x.iid, 名称: x.def.全名 }))
    : [];
  if (横置费 && 横置费.数量 && 可横置.length < (横置费.数量.最小 ?? 1)) continue;
  
  const 费用需求: { 操作: string; 数量: number | 'X'; 候选: { iid: number; 名称: string }[] }[] = [];
  if (弃牌费) 费用需求.push({ 操作: '弃牌', 数量: 弃牌费.宣告X ? 'X' : 弃牌费.数量.最小,
    候选: g.players[p]!.hand.map((c) => ({ iid: c.iid, 名称: c.def.全名 })) });
  if (牺牲费 && !牺牲自身) 费用需求.push({ 操作: '牺牲', 数量: 牺牲费.数量?.最小 ?? 1,
    候选: 可牺牲.map((x) => ({ iid: x.iid, 名称: x.def.全名 })) });
  if (横置费 && (横置费 as { 数量?: unknown }).数量 !== undefined) 费用需求.push({ 操作: '横置', 数量: 横置费.数量?.最小 ?? 1, 候选: 可横置 });
        for (const spec of 项.目标.槽) {
          const c = 候选目标(g, p, spec, o);
          if (c.length < spec.数量.最小) continue;
          规格.push({ 目标名: spec.目标名, 数量: spec.数量,
            候选: c.map((x) => (x.obj ? { 类型: '实体' as const, iid: x.obj.iid, 名称: x.obj.def.全名, 敌: x.obj.操控者 !== p }
            : x.堆叠项 !== undefined ? { 类型: '堆叠项' as const, iid: -x.堆叠项, 名称: '（能力）', 敌: false }
                                    : { 类型: '玩家' as const, 玩家: x.玩家!, 名称: g.players[x.玩家!]!.name })) });
        }
        const 支付 = 支付费用(ab?.费用);
        out.push({ 种类: '启动能力', iid: o.iid, 能力索引: i, 模式号: 项.模式号,
          目标规格: 规格.length ? 规格 : undefined,
                    费用数: 支付.宣告X ? 0 : Math.max(0, 支付.点数 + 启动费用修正(g, p, o)),
                    费用X: 支付.宣告X ? true : undefined,
                    费用步进: 支付.宣告X ? 费用点数形状(取费用步(ab?.费用, '支付')?.点数) : undefined,
                    费用需求: 费用需求.length ? 费用需求 : undefined,
          标签: '启动 ' + o.def.全名 + (项.标签 ? '：' + 项.标签 : '')
            + (支付.宣告X ? '（付 X 费）' : (支付.点数 > 0 ? '（付 ' + 支付.点数 + ' 费）' : '')) });
      }
    }
  }
  for (const u of 通常时机 ? g.战场.filter((x) => 有效控制器(g, x) === p) : []) {
    if (!可宣告攻击(g, p, u)) continue;
    out.push({ 种类: '发起战斗', iid: u.iid, 标签: '令 ' + u.def.全名 + ' 发起战斗' });
  }

  out.push({ 种类: '让过', 标签: '让过' });
  return out;
}
