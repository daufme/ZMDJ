

export interface AI候选 {
  键: number | string;
  
  发?: unknown;
  量?: number;
  名?: string;
}

export interface AI槽 {
  名: string;
  归?: string;
  需: { 最小: number; 最大: number };
  候选: AI候选[];
  呈现?: string;
}

export interface AI需求 {
  标题?: string;
  槽: AI槽[];
  
  确认后发?: Record<string, unknown>;
  
  放弃后发?: Record<string, unknown>;
  放弃名?: string;
}

export interface AI动作 {
  种类: string;
  uid?: number;
  面?: '明置' | '暗置';
  到?: string;
  路径?: '转移' | '许可';
  能力索引?: number;
  模式号?: number;
  费用数?: number;
  是X?: boolean;
  需求?: AI需求 | null;
  标签?: string;
}


const 种类序: Record<string, number> = { 打领土: 0, 打出: 1, 启动能力: 2, 转移: 3, 发起战斗: 4, 让过: 99 };


export function AI挑动作(动作们: AI动作[] | undefined): AI动作 | null {
  const 列 = (动作们 ?? []).filter((a) => a && a.种类 !== '让过');
  if (!列.length) return (动作们 ?? []).find((a) => a.种类 === '让过') ?? null;
  列.sort((a, b) => {
    const ka = 种类序[a.种类] ?? 50, kb = 种类序[b.种类] ?? 50;
    if (ka !== kb) return ka - kb;
    if (a.种类 === '打领土') return (a.面 === '明置' ? 0 : 1) - (b.面 === '明置' ? 0 : 1);
    return (a.费用数 ?? 0) - (b.费用数 ?? 0);
  });
  return 列[0]!;
}


export function AI填需求(需求: AI需求 | null | undefined, 上下文: Record<string, unknown> = {}): Record<string, unknown> | null {
  if (!需求) return null;
  const 选择: Record<string, unknown[]> = {};
  const 阵地偏好 = ['中路', '左侧翼', '右侧翼', '左边路', '右边路'];
  for (const z of 需求.槽 ?? []) {
    const 要 = Math.max(0, z.需?.最小 ?? 0);
    let 候 = [...(z.候选 ?? [])];
        if ((z.归 ?? z.名) === '阵地' || z.名 === '阵地') {
      候.sort((a, b) => {
        const 空A = String(a.名 ?? '').includes('空') ? 0 : 1;
        const 空B = String(b.名 ?? '').includes('空') ? 0 : 1;
        if (空A !== 空B) return 空A - 空B;
        const iA = 阵地偏好.indexOf(String(a.键)), iB = 阵地偏好.indexOf(String(b.键));
        return (iA < 0 ? 99 : iA) - (iB < 0 ? 99 : iB);
      });
    }
    if (候.length < 要) return (需求.放弃后发 as Record<string, unknown> | undefined) ?? null;
    选择[z.归 ?? z.名] = 候.slice(0, 要).map((c) => (c.发 !== undefined ? c.发 : c.键));
  }
  const 解 = (v: unknown): unknown => {
    if (typeof v === 'string' && v.startsWith('$')) return 选择[v.slice(1)] ?? [];
    if (typeof v === 'string' && v.startsWith('@')) return 上下文[v.slice(1)];
    if (Array.isArray(v)) return v.map(解);
    if (v && typeof v === 'object') {
      const o: Record<string, unknown> = {};
      for (const [k, x] of Object.entries(v as Record<string, unknown>)) o[k] = 解(x);
      return o;
    }
    return v;
  };
  const 模板 = 需求.确认后发;
  if (!模板) return null;
  return 解(模板) as Record<string, unknown>;
}
