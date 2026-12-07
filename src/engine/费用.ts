
import type { 费用步 } from './types.js';


export function 取费用步<K extends 费用步['操作']>(
  费用: readonly 费用步[] | undefined,
  操作: K,
): Extract<费用步, { 操作: K }> | undefined {
  return 费用?.find((x): x is Extract<费用步, { 操作: K }> => x.操作 === 操作);
}


export function 支付费用(费用: readonly 费用步[] | undefined): { 宣告X: boolean; 点数: number } {
  const 支 = 取费用步(费用, '支付');
  const p = 支?.点数;
    const 点数 = typeof p === 'number' ? p : (p && typeof p === 'object' && '最小' in p ? (p as { 最小: number }).最小 : 0);
  return { 宣告X: 支?.宣告X === true, 点数 };
}


export function 牌面费用值(费用: number | 'X' | readonly 费用步[] | undefined): number | 'X' {
  if (费用 === undefined) return 0;
  if (typeof 费用 === 'number' || 费用 === 'X') return 费用;
        const v = 取费用步(费用, '支付')?.点数;
  if (v === 'X') return 'X';
  return 费用点数值(v, 0);
}

export function 费用点数值(点数: unknown, 宣告X?: number): number {
  if (typeof 点数 === 'number') return 点数;
  if (点数 === 'X') return 宣告X ?? 0;
  if (点数 && typeof 点数 === 'object') {
    const o = 点数 as Record<string, unknown>;
    if ('乘以' in o) return 费用点数值(o.乘以, 宣告X) * Number(o.系数 ?? 1);
    if ('加' in o) return 费用点数值(o.加, 宣告X) + Number(o.值 ?? 0);
    if ('最小' in o) return Number(o.最小 ?? 0);
  }
  return 0;
}

export function 费用点数形状(点数: unknown): { 偏移: number; 步进: number } {
  if (typeof 点数 === 'number') return { 偏移: 点数, 步进: 1 };
  if (点数 && typeof 点数 === 'object') {
    const o = 点数 as Record<string, unknown>;
    if ('乘以' in o) return { 偏移: 0, 步进: Math.max(1, Number(o.系数 ?? 1)) };
    if ('加' in o) return { 偏移: Number(o.值 ?? 0), 步进: 1 };
  }
  return { 偏移: 0, 步进: 1 };
}