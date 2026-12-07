import type { CardDef, 复制例外 } from './types.js';
import type { GameState, Obj, Zone } from './state.js';
import { 造对象, 写def, 写复制 } from './state.js';


export function 拍可复制特征(g: GameState, 源: Obj, 例外?: 复制例外, 原名?: CardDef): CardDef {
    let 快照 = JSON.parse(JSON.stringify(源.def)) as CardDef;
    if (源.面 === '暗置') {
    快照 = {
      ...快照, 称号: undefined, 名称: [], 全名: '',
      名称限定词: undefined, 修饰符: [],
      势力: null, 势力需求: { 符号: {} }, 势力支持: undefined,
      超类别: [], 类别: ['领土'], 副类别: [], 武力: undefined, 体力上限: undefined,
      灵值: undefined, 打出费用: 0, 额外费用: undefined,
      现行文字: '', 能力: null,
    };
  }
  if (例外?.修改) 快照 = { ...快照, ...(JSON.parse(JSON.stringify(例外.修改)) as Partial<CardDef>) };
        const 保留 = <K extends keyof CardDef>(键: K, 空值: CardDef[K]): CardDef[K] => {
    const 原 = 原名?.[键];
    return 原 === undefined ? 空值 : JSON.parse(JSON.stringify(原)) as CardDef[K];
  };
  const 不复制 = new Set(例外?.不复制 ?? []);
  if (不复制.has('能力')) 快照.能力 = 保留('能力', null);
  if (不复制.has('名称')) 快照.名称 = 保留('名称', []);
  if (不复制.has('称号')) 快照.称号 = 保留('称号', undefined);
  if (不复制.has('全名')) 快照.全名 = 保留('全名', '');
  if (不复制.has('名称限定词')) 快照.名称限定词 = 保留('名称限定词', undefined);
  if (不复制.has('修饰符')) 快照.修饰符 = 保留('修饰符', []);
  if (不复制.has('副类别')) 快照.副类别 = 保留('副类别', []);
  if (不复制.has('类别')) 快照.类别 = 保留('类别', []);
  if (不复制.has('超类别')) 快照.超类别 = 保留('超类别', []);
  if (不复制.has('势力')) 快照.势力 = 保留('势力', null);
  if (不复制.has('势力需求')) 快照.势力需求 = 保留('势力需求', { 符号: {} });
  if (不复制.has('势力支持')) 快照.势力支持 = 保留('势力支持', undefined);
  if (不复制.has('打出费用')) 快照.打出费用 = 保留('打出费用', 0);
  if (不复制.has('灵值')) 快照.灵值 = 保留('灵值', undefined);
  if (不复制.has('现行文字')) 快照.现行文字 = 保留('现行文字', '');
  if (不复制.has('武力')) 快照.武力 = 保留('武力', undefined);
  if (不复制.has('体力上限')) 快照.体力上限 = 保留('体力上限', undefined);
  if (例外?.名称不变 && 原名) {
    快照.名称 = 原名.名称; 快照.称号 = 原名.称号; 快照.全名 = 原名.全名;
    快照.名称限定词 = 原名.名称限定词; 快照.修饰符 = 原名.修饰符;
  }
      const 改武力 = 不复制.has('武力') || (例外?.修改 !== undefined && '武力' in 例外.修改);
  const 改体力 = 不复制.has('体力上限') || (例外?.修改 !== undefined && '体力上限' in 例外.修改);
  if (改武力 || 改体力) 去掉定义特征能力(快照, 改武力, 改体力);
  if (例外?.额外能力?.length) {
    const 旧 = (快照.能力?.能力 ?? []) as unknown[];
    快照.能力 = { ...(快照.能力 ?? {}), 能力: [...旧, ...(例外.额外能力 as unknown[])] } as CardDef['能力'];
  }
  return 快照;
}


function 去掉定义特征能力(def: CardDef, 武力: boolean, 体力: boolean): void {
  const 程序 = def.能力;
  if (!程序?.能力?.length) return;
  const 留: unknown[] = [];
  for (const ab of 程序.能力 as unknown as Record<string, unknown>[]) {
    if (ab['种类'] !== '静止式' || !Array.isArray(ab['持续'])) { 留.push(ab); continue; }
    const 旧 = ab['持续'] as Record<string, unknown>[];
    const 新: Record<string, unknown>[] = [];
    for (const e of 旧) {
            if (e['类别'] === '特征定义') continue;
      if (e['类别'] !== '物件持续' || !e['层'] || typeof e['层'] !== 'object') { 新.push(e); continue; }
      const 层 = { ...(e['层'] as Record<string, unknown>) };
      if (武力) delete 层['定义武力'];
      if (体力) delete 层['定义体力'];
      if (Object.keys(层).length === 0) continue;
      新.push({ ...e, 层 });
    }
    if (新.length) 留.push(新.length === 旧.length ? ab : { ...ab, 持续: 新 });
  }
  def.能力 = { ...程序, 能力: 留 as never };
}


export function 应用复制(g: GameState, o: Obj, 源: Obj, 保存原def = true, 例外?: 复制例外): void {
      const 当前def = o.def;
  const 原def = o.复制?.原def ?? (保存原def ? o.def : undefined);
  写def(g, o, 拍可复制特征(g, 源, 例外, 当前def));
      写复制(g, o, { 源iid: 源.iid, ...(原def ? { 原def } : {}) });
}


export function 造复制对象(g: GameState, 源: Obj, owner: number, 区域: Zone, 是指示物 = false, 例外?: 复制例外): Obj {
  const o = 造对象(g, 拍可复制特征(g, 源, 例外), owner, 区域);
      if (是指示物) (o as { 是指示物?: boolean }).是指示物 = true;
  写复制(g, o, { 源iid: 源.iid });
  return o;
}


export function 恢复复制(g: GameState, o: Obj): void {
  const 原 = o.复制?.原def;
  if (原) 写def(g, o, 原);
  写复制(g, o, undefined);
}
