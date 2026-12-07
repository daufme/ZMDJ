import type { ReplacementSpec } from './types.js';


export type 替代类别 = 2 | 3 | 4 | 5;


export function 替代阶段(r: ReplacementSpec): 替代类别 {
  if (r.改操控者) return 2;         if (r.作为复制) return 3;         if (r.暗置进场) return 4;         return 5;                       }
