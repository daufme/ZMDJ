

export type Faction = '魏' | '蜀' | '吴' | '群' | '汉' | '晋' | '神';

export type Support = '蓝' | '红' | '绿' | '黑' | '紫';
export type SupportMap = Partial<Record<Support, number>>;

export type CardType = '单位' | '化身' | '锦囊' | '领土' | '统帅' | '元神' | '战器' | '阵略';


export type Supertype = '边境' | '基本' | '军势' | '瞬发' | '通常' | '无双';


export type 稀有度 = '普通' | '非凡' | '稀有' | '传世' | '异画';


export interface FactionRequirement {
  符号: SupportMap;
  
  混色?: { a: Support; b: Support }[];
}


export type 费用步 =
  
  | {
      操作: '支付';
  点数: Value | { 最小: number; 最大: number };         
      宣告X?: boolean;
    }
  
  | { 操作: '横置'; 目标: RecipientRef; 数量?: { 最小: number; 最大: number }; 筛选?: 筛选条件[] }


  
  | {
      操作: '弃牌';
      数量: { 最小: number; 最大: number };
      筛选?: 筛选条件[];
      
      宣告X?: boolean;
    }
  
| { 操作: '牺牲'; 目标?: RecipientRef; 数量?: { 最小: number; 最大: number }; 筛选?: 筛选条件[] }

| { 操作: '放逐'; 目标?: RecipientRef; 数量?: { 最小: number; 最大: number }; 筛选?: 筛选条件[]; 从?: '墓地' | '手牌' }
  
| { 操作: '失去体力'; 目标: RecipientRef; 数量: number }
  
  | { 操作: '移动'; 目标: RecipientRef; 去处: '牌库顶' | '手牌' | '墓地' | '放逐区' }
  
| { 操作: '明置'; 目标: RecipientRef }
| { 操作: '暗置'; 目标: RecipientRef }
  | { 操作: '设'; 目标: RecipientRef; 属性: string; 值: 条件值 }
  
  | { 操作: '提供'; 点数: number; 为?: 支付筛选 };

export type 阵地 = '左边路' | '左侧翼' | '中路' | '右侧翼' | '右边路';

export const 阵地顺序: readonly 阵地[] = ['左边路', '左侧翼', '中路', '右侧翼', '右边路'];

export type 阵地关系 = '相对' | '相邻' | '斜对';

export type SelectKind =
  | '物件' | '实体' | '单位' | '元神' | '化身'
  | '锦囊' | '领土' | '战器' | '阵略'
  | '令符' | '牌' | '玩家' | '对手';


export type 事件名 =
  | '进战场' | '离开战场' | '死去'
  
  | '步骤开始' | '阶段开始'
  
  | '发起战斗' | '宣告攻击'
  | '对单位造成伤害' | '对玩家造成伤害'
  | '成为横置' | '重置'
  | '明置' | '暗置'                                | '打出牌'                                       | '移动'                                         | '被指定为目标' | '抓牌' | '弃牌' | '牺牲' | '放逐'
  
  | '启动能力'
  
  | '观星'
  
  | '玩家回血' | '单位回血'

| '失去体力';


export type 事件参与者 =
  | {
      类型: '物件';
      uid: number;
      iid: number;
      操控者: number;
      拥有者: number;
      名称: string;
      类别: string[];
    }
  | { 类型: '玩家'; 座位: number };


export type 伤害产生方式 =
  | { 类型: '战斗' }
  | {
      类型: '效应';
      载体: '令符' | '能力';
      效应实例?: number;
      来源物件?: number;
      能力种类?: '启动式' | '触发式' | '静止式';
    };


export interface 事件记录 {
  回合: number;
  步骤: string;
  事件: 事件名;
  [键: string]: unknown;
}



export type 字段类型 =
  | '物件'
  | '玩家'
  | '数值'
  | '布尔'
  | '字符串'
  | '字符串集合';


export type 玩家字段值 = '你' | '对手' | number;

export type 历史字段条件 =
  | string | number | boolean | null
  | { 比较?: 筛选比较; 值?: string | number | boolean | (string | number | boolean)[] }
  | { 筛选: 筛选 };


export interface 历史查询 {
  事件: 事件名 | 事件名[];
  
  时段?: '本回合' | '上回合' | '本步骤';
  
  次数?: number | { 比较?: 筛选比较; 值: number };
  
  [字段: string]: unknown;
}


export type 玩家动作 =
  | '打出牌'              | '发起战斗'            | '启动能力'            | '抓牌'                | '弃牌'                | '使用费用能力';      
export interface Selector {

  域?: '阵地';

  玩家?: 玩家指向;
  
  筛选?: 筛选;
  
  数量?: { 最小: number; 最大: number } | '全部';
  
  于?: RecipientRef;
  
  记到?: 记到规格;
}

export interface TargetSpec {
  目标名: string;
  
  标签?: string;
  
  数量: { 最小: number; 最大: number };
  选择?: Selector;
  
  任一?: Selector[];
  
  依赖X?: 筛选属性;
}

export type 统计操作 = '数量' | '不同值' | '合计' | '最大' | '最小';
export type 统计属性 = 筛选属性 | '手牌数' | '牌库数' | '墓地数' | '事件量' | '来源武力' | '受方武力';


/**
 * 求值表达式：一种语法，所有槽位共用。
 *
 * 设计要点：
 * - 表达式本身只描述“怎么从作用域里取出一个值/物件/玩家/列表”，
 *   不描述“这个值拿来干什么”；槽位负责结果形状（值、受方、选择器、数量）。
 * - 路径是数组，逐段往下走，支持“对象属性的属性”；
 *   中途遇到数组时，后续段逐个元素展开，结果拼成数组。
 * - 段名按“原始字段 → 中文派生别名 → 印制值”查找；
 *   数据对象（事件、CardDef、LKI、StackItem、记忆）的字段本来就是中文，可直接访问。
 * - 字段名全部在运行时解析，加新引用不需要改引擎、不需要为新字段补分支。
 */
export type 求值路径 = string | string[];


/** 路径表达式：恰好一个根，根之后可继续用 属性 往下取，印制 表示读牌面值。 */
export type 路径表达式 =
  | { 事件: 求值路径; 属性?: 求值路径; 印制?: boolean }
  | { 堆叠项: 求值路径; 属性?: 求值路径; 印制?: boolean }
  | { 目标: 求值路径; 属性?: 求值路径; 印制?: boolean }
  | { 自身: 求值路径; 属性?: 求值路径; 印制?: boolean }
  | { 来源: 求值路径; 属性?: 求值路径; 印制?: boolean }
  | { 记忆: 求值路径; 属性?: 求值路径; 印制?: boolean }
  | { 游戏状态: 求值路径; 属性?: 求值路径; 印制?: boolean }
  | { 玩家: '你' | '对手' | number | RecipientRef; 属性?: 求值路径; 印制?: boolean }
  | { 任一对手: 求值路径; 属性?: 求值路径; 印制?: boolean }
  | { 相对: RecipientRef; 属性?: 求值路径; 印制?: boolean };


/** 运算表达式：子表达式仍是表达式，可任意嵌套。 */
export type 运算表达式 =
  | { 数: Selector; 操作?: 统计操作; 取?: 求值路径; 印制?: boolean }
  | { 历史: 历史查询 }
  | { 乘以: 值表达式; 系数: number }
  | { 加: 值表达式; 值: number };


/** 值表达式：字面量、路径、运算，三门合一。 */
export type 值表达式 = number | boolean | string | 路径表达式 | 运算表达式;


/** 受方表达式：受方槽和值槽共用同一门表达式，槽位只校验结果形状。 */
export type 受方表达式 = RecipientRef | 路径表达式;


export type Value =
  
  | 'X'
  | number
  
  | { 事件: string | string[]; 属性?: string | string[]; 印制?: boolean }
  
  | { 游戏状态: string | string[]; 属性?: string | string[]; 印制?: boolean }
  
  | { 堆叠项: string | string[]; 属性?: string | string[]; 印制?: boolean }
  | { player: '你'; stat: '体力' | '体力上限' | '手牌数' }
  
  | { 任一对手: '体力' | '体力上限' | '手牌数' }
  
  | { 玩家: '你' | '对手' | number; 属性: string | string[]; 印制?: boolean }

  | { 自身: string | string[]; 属性?: string | string[]; 印制?: boolean }
    
    | { 乘以: Value; 系数: number }
  
  | { 历史: 历史查询 }
  
  | { 加: Value; 值: number }
  
  | { 数: Selector; 操作?: 统计操作; 取?: 统计属性 }
  
  | { 记忆: string }


export type 物件关系 =
  | '所附属' | '所佩带'
  | '附属于' | '佩带于'
  | '自身'
  | '相对' | '相邻' | '斜对';


export type 预定义值 = '你' | '对手' | '自身';


export type 条件值 =
  | Value
  | 预定义值
  | string
  | boolean
  | (string | number)[]
  
  | { 操控者: RecipientRef }
  | { 目标: string }
  | { 阵地: RecipientRef }
  | { 相对: RecipientRef; 属性?: 筛选属性 };


export interface 区域指向 {
  位置: '战场' | '墓地' | '手牌' | '牌库' | '放逐区' | '堆叠';
  
  谁的?: '你' | '对手';
}

export type Condition =
  
  | Condition[]
  
  | { 左: 条件值; 右: 条件值; 比较?: 筛选比较 }
  
  | { 历史: 历史查询 }
  
  | { 势力需求: { 符号: SupportMap } }
  
  | { 筛选: 筛选 }
  
  | { 关系: 物件关系 | 物件关系[]; 对象: 条件值; 锚: 条件值 }
  
  | { 目标符合: { 目标: string; 筛选: 筛选条件[] } }
  
  | { 判定牌: { 属性: '类别' | '费用值' | '势力'; 比较?: 筛选比较;
      值?: string | number | (string | number)[] | { 目标费用: string } | { 历史: 历史查询 } } }
  
  | { 记忆: string; 值?: string | number | boolean }
  | { 与: Condition[] }
  | { 或: Condition[] }
  | { 非: Condition }


export type 玩家指向 = '你' | number | RecipientRef;

export type RecipientRef =
  
  | 预定义值
  
  | { 选: Selector; 数量?: { 最小: number; 最大: number } | '全部'; 标签?: string;
  
  于?: RecipientRef }
  | { selectAll: Selector }
  
  | { 事件: string; 属性?: 筛选属性 }
  
  | { 堆叠项: string | string[]; 属性?: string | string[] }
  
  | { 游戏状态: string; 属性?: string | string[] }
  | { 目标: string }
  | { 自身: string | string[] }
  | { 相对: RecipientRef }
  
  | {
      selectAll: Selector;
      
      个数?: number;
    }
  
  
  | { selectRelation: 阵地关系; 相对?: RecipientRef }
  
  | { 随机取: Selector; 个数?: number }
  
  
  
  | { 记忆: string; 筛选?: 筛选条件[] }
  

| { selectRelation: '相对' | '相邻' | '斜对'; 相对?: RecipientRef }

| { 操控者: RecipientRef };;


export type 记到规格 = string | {
  键: string;
  
  取?: '武力' | '体力上限' | '打出费用' | '费用值' | '伤害' | '玩家号' | '数量' | '相对阵地' | 筛选属性;
  
  运算?: '设为' | '追加' | '加上' | '减去' | '乘';
  
  存到?: '来源' | '受方';
};


export interface DamageOp {
  操作: '伤害';
  来源: '自身' | { 目标: string } | { 堆叠项: string | string[]; 属性?: string | string[] };     
  
  事件: { 受方: RecipientRef; 点数: number | 'X' | '触发事件量' | '来源武力' | { 武力: RecipientRef } | Value }[];
  
  战斗伤害?: boolean;
}


export interface 指示物定义 {
  
  名称?: string;
  势力?: Faction[] | null;
  类别: CardType[];
  副类别?: string[];
  武力?: number;
  体力上限?: number;
  关键词?: string[];
}


export type 阵地目的地 =
  | { 记忆: string; 数量?: { 最小: number; 最大: number } }
  | { 筛选: 筛选; 数量?: { 最小: number; 最大: number } }
  | { 数量?: { 最小: number; 最大: number } };

type 步骤主体 =

| { 操作: '原事件' }

| {
  操作: '条件执行';
  条件?: Condition;
  目标?: 目标声明;
  效应: ResolveStep[];
}

| { 操作: '重复'; 终止: Condition; 效应: ResolveStep[]; 最多?: number }

| { 操作: '选项';
    标签: string;
    
    玩家?: 玩家指向;
    
    记到?: 记到规格;
    选项: { 标签: string; 值?: string | number; 效应?: 步骤主体[] }[] }
  | DamageOp
  
  | { 操作: '抓牌'; 玩家?: '你' | number | RecipientRef; 数量: number | Value }
  
  | { 操作: '支付'; 点数: Value | { 最小: number; 最大: number } }
  | { 操作: '取消'; to: { 目标: string } }
  
  | { 操作: '改目标'; 令符: { 目标: string } }
  | { 操作: '放逐'; to: RecipientRef }
  
  | { 操作: '放逐直到'; 目标: RecipientRef; 来源?: RecipientRef }
  
| { 操作: '移动'; to?: { 目标: string } | RecipientRef; selectAll?: Selector; 去处: string

    玩家?: number | RecipientRef

    阵地到?: 阵地目的地 }
  
  | { 操作: '守望'; 事件: 事件名; 步骤?: string; 阶段?: string;
      
      操控者?: RecipientRef;
      
      时长?: '直到回合结束' | '下一次';
      能力: TriggeredAbility }
  | { 操作: '观星'; 数量: number | Value; 玩家?: number }
  
  | { 操作: '查看'; 来源: RecipientRef;
      
      区域?: '牌库顶' | '手牌' | '牌库' | '墓地' | '放逐区' | '战场';
      
      数量?: number | '全部';
      
      等双方确认?: boolean;
      
      记到?: 记到规格;
      
      选?: Selector;
      
      去处?: '手牌' | '墓地' | '牌库顶' | '牌库底' | '放逐区' | '暂存';
      
      其余?: '手牌' | '墓地' | '牌库顶' | '牌库底' | '放逐区' | '暂存' }
  | { 操作: '加成'; to: { 目标: string }; 武力: number; 体力上限: number; duration: string }
  
  | { 操作: '明置'; to: RecipientRef }
  | { 操作: '暗置'; to: RecipientRef }
  
  | { 操作: '翻面'; to: RecipientRef }
  | { 操作: '设'; 目标: RecipientRef; 属性: string; 值: 条件值 }
  
  | { 操作: '体力'; player: '你' | { 目标: string };
      模式号: '回复至上限' | '获得' | '失去'; 点数?: number }
  
  | { 操作: '伤害数量'; 运算: '加' | '减' | '乘' | '设为'; 值: number }
  
  
  
  | { 操作: '略过'; 目标: RecipientRef; 什么: '重置步骤' | '抓牌步骤' | '结束步骤' | '回合' }
  
  | { 操作: '重置'; 目标: RecipientRef }
  
  
| { 操作: '回复'; 目标: RecipientRef; 数量?: number | '触发事件量' | Value }
  
  | { 操作: '消灭'; 目标: RecipientRef | { selectAll: Selector } }
  
  | { 操作: '牺牲'; 目标: RecipientRef | { selectAll: Selector }; 数量?: number }
  
  | { 操作: '选择牺牲'; 玩家: 玩家指向; 筛选?: 筛选;
      除自身?: boolean;
      
          
      数量?: number }
  
  
  | { 操作: '弃牌'; 玩家?: '你' | number | RecipientRef; 数量: number;  随机?: boolean;  记到?: 记到规格;
      
      选者?: '你' | number | RecipientRef;
      
      牌?: RecipientRef }
  
  | { 操作: '判定'; 玩家?: '你' | number | RecipientRef }

| { 操作: '允许打出'; 目标: RecipientRef }
  
  | {
      操作: '展示';
      玩家?: '你' | number | RecipientRef;
      
      数量?: number;
      
      从?: RecipientRef;
      
      
      记到?: 记到规格;
      
      等双方确认?: boolean;
      
      跳过记忆?: string;
    }
  
  | { 操作: '失去体力'; 目标: RecipientRef; 数量: number | Value }
  
  
  
  | {
      操作: '搜寻';
      
      玩家?: RecipientRef;
      
      从?: ('牌库' | '牌库顶' | '手牌' | '墓地' | '放逐区' | '战场')[];         
      数量?: number;
      筛选?: 筛选;
      去处?: '手牌' | '战场' | '牌库顶' | '墓地' | '暂存';         
    }
  
    
  
  | { 操作: '进战场'; to?: { 目标: string } | RecipientRef; selectAll?: Selector;
      操控者?: '你' | '拥有者'; 横置?: boolean; 面?: '明置' | '暗置';
      
      阵地?: (阵地 | null | { 死亡角色: '阵地' })[] }
  
  | { 操作: '复制'; 源?: RecipientRef;
      
      作为指示物?: boolean;
      目标?: RecipientRef;
      数量?: number | Value;
      阵地?: (阵地 | null | { 死亡角色: '阵地' })[];
      例外?: 复制例外; }
  
  | { 操作: '征召复制'; 源: RecipientRef;
      数量?: number | Value;
      阵地?: (阵地 | null | { 死亡角色: '阵地' })[];
      例外?: 复制例外; }
  
  | { 操作: '复制堆叠'; 源: RecipientRef; 新目标?: boolean }
  | { 操作: '放置暂存'; 去处: '牌库顶' | '牌库底' | '手牌' | '墓地'; 横置?: boolean; 从?: RecipientRef; 操控者?: '你' | '拥有者';
      
      顺序?: '玩家' }
  
  | { 操作: '洗牌'; 玩家?: '你' | number | RecipientRef }

| { 操作: '费用减免'; 玩家?: RecipientRef; 筛选?: 筛选; 减: number }
  
  | { 操作: '翻牌库顶'; 玩家?: '你' | number | RecipientRef; 数量: number | '直到';
  
  直到?: { 筛选?: 筛选条件[]; 张数: number };
  分流: { 筛选?: 筛选条件[]; 去处: '手牌' | '牌库顶' | '牌库底' | '墓地' | '放逐区' | '战场' | '暂存'; 横置?: boolean }[] }
  
  | { 操作: '决斗'; 甲: RecipientRef; 乙: RecipientRef;
  
  逐个?: boolean }
  
  | { 操作: '交换阵地'; 甲: RecipientRef; 乙: RecipientRef }

| { 操作: '附上'; to: RecipientRef; 在: RecipientRef; 佩带?: boolean }
  
  
  | { 操作: '记忆';
      键: string;
      运算?: '设为' | '加上' | '减去' | '乘' | '追加' | '删除' | '清空' | '并集' | '差集';
      从?: RecipientRef;
      
      取?: '武力' | '体力上限' | '打出费用' | '费用值' | '伤害' | '玩家号' | '相对阵地' | 筛选属性;
      值?: number | Value;
      
      左?: 记忆集合;
      
      右?: 记忆集合;
      范围?: '来源' | '本能力' }
  
  | { 操作: '横置'; to: RecipientRef }
  
  | { 操作: '磨牌'; 玩家?: '你' | number | RecipientRef; 数量: number | Value }
  
      | { 操作: '征召'; 指示物: CardDef; 数量: number | Value; 关键词?: string[];
      
      阵地?: (阵地 | null | { 死亡角色: '阵地' })[] }
  
  | { 操作: '放玩家标记'; 标记: string; 数量: number }
  | { 操作: '放置标记'; 目标: RecipientRef; 标记: string; 数量: number }
  
  | { 操作: '移去标记'; 目标: RecipientRef; 标记: string; 数量: number }
  | { 操作: '持续'; 目标?: RecipientRef | { selectAll: Selector } | '自己'; 时长?: string; 次数?: number;
      
      层?: 层修改;
      替代?: ReplacementSpec | ReplacementSpec[];
      防止?: 防止项 | 防止项[];
      规则?: 规则持续效应 | 规则持续效应[];
      条件?: Condition;
      }
  
  
  | { 操作: '限制玩家'; 玩家: { 目标: string } | number; 禁止: 玩家动作; 筛选?: 筛选; 时长?: '直到回合结束' }
  
  | { 操作: '豁免限制'; 玩家: RecipientRef; 禁止: 规则动作; 来源?: RecipientRef; 时长?: '直到回合结束' }
  | { 操作: '原生'; 模块: string };



export type 记忆集合 = (string | number)[] | { 记忆: string };

export type ResolveStep = 步骤主体 & {
  
  记到?: 记到规格;
  
  选?: Selector;
  
  可选?: true | { 结果?: string; 标签?: string };
  
  结果?: string;
  
  若?: string | { 键: string; 为: boolean };
  
  条件?: Condition;
  
  问谁?: RecipientRef;
  
  标签?: string };


export interface Trigger {
  
  事件: 事件名;
  
  [事件字段: string]: unknown;
}


export interface 战斗条件 {
  伤害类型?: '战斗' | '非战斗';
  攻击对象?: '玩家' | '阵地';
}

export type 模式数量 = number | { 最小: number; 最大: number };

export interface ModeSpec {
  选几项: 模式数量;
  /** 玩家可以宣告“不选择任何模式”，能力不进入堆叠。 */
  可选?: true | { 标签?: string };
  
  
  可重复?: boolean;
  记忆?: { 记忆范围: '自身'; 记忆键: string; 禁止重复: true };
  选项: { 标签: string; 目标?: 目标声明; 条件?: Condition; 效应: ResolveStep[] }[];
}


export type 能力区域 = '战场' | '墓地' | '放逐区';

export interface TriggeredAbility {
  种类: '触发式';
  触发: Trigger | { 任一: Trigger[] };
  
  条件?: Condition;
  
  生效区域?: 能力区域;
  
  

  
  限制?: '每回合一次';
  目标?: 目标声明;
  模式?: ModeSpec;
  效应: ResolveStep[];
}

export interface 特殊动作Ability {
  种类: '特殊动作';
  标签?: string;
  
  可执行者?: '操控者' | '任意';
  费用?: 费用步[];
  效应: ResolveStep[];
}

export interface ActivatedAbility {
  种类: '启动式';
  
  区域?: '战场' | '墓地';
  
  可启动者?: '操控者' | '任意' | '对手';
  

  
  标签?: string;
  
  时机?: '通常' | '瞬发';
  
  费用?: 费用步[];
  
  是费用能力?: boolean;
  
  条件?: Condition;
  
  限制?: '每回合一次';
  目标?: 目标声明;
  
  模式?: ModeSpec;
  效应: ResolveStep[];
}

export interface ReplacementSpec {
  
  说明?: string;
  
  改操控者?: '你' | '对手';
  
  暗置进场?: boolean;
  
  作为复制?: { 可选?: boolean; 从: Selector; 例外?: 复制例外 };
  替代: {
    
    事件: 事件名;
    
    [事件字段: string]: unknown;
  };
  条件?: Condition;
  
  略过?: boolean;
  
  应用?: ResolveStep[];
}



export interface 复制例外 {
  名称不变?: boolean;
  修改?: Partial<CardDef>;
  额外能力?: Ability[];
  
  不复制?: string[];
}

export interface 层修改 {
  
  操控权?: '你' | number | 玩家指向;
  
  类别?: CardType[];
  
  超类别?: Supertype[];
  
  副类别?: string[];
  
  增加副类别?: string[];
  
  势力?: Faction[];
  
  获得关键词?: 关键词能力条目[];
  
  授予动作?: { 动作: string; 参数?: Record<string, string | number | boolean> }[];
  
  不能重置?: boolean;
  
  失去所有能力?: boolean;
  
  必须发起战斗?: boolean;
  
  不能启动能力?: boolean;
  
  获得能力?: Ability[];
  
  
  定义武力?: Value;
  定义体力?: Value;
  
  设定武力?: number | 'X';
  设定体力?: number | 'X';
  
  增减武力?: number | Value;
  增减体力?: number | Value;
  
  交换武力体力?: boolean;
}



export type 筛选属性 =
  | '类别' | '副类别' | '势力' | '超类别'
  | '名称' | '全名' | '称号' | '无双名称'       | '关键词'                                    | '打出费用'                                  | '伤害'                                      | '灵值' | '武力' | '体力上限'
    | '区域' | '面' | '已横置' | '操控者' | '种类' | '相对阵地为空'
    | '座位' | '体力' | '手牌数' | '空' | '归属者' | '玩家'
| '关系' | '所附属' | '所佩带' | '自身'

| '附属于' | '佩带于'
| '距顶' | '距底'

| '进攻中'

| '目标'


export type 筛选主体类型 = '物件' | '堆叠项' | '玩家' | '阵地';


export type 筛选属性组 = '牌面' | '区域状态' | '关系' | '域' | '堆叠';

export const 筛选属性分组: Record<筛选属性组, 筛选属性[]> = {
  牌面: ['类别', '副类别', '势力', '超类别', '名称', '全名', '称号', '无双名称',
    '关键词', '打出费用', '伤害', '灵值', '武力', '体力上限'],
  区域状态: ['区域', '面', '已横置', '操控者', '距顶', '距底', '进攻中'],
  关系: ['关系', '自身', '所附属', '所佩带', '附属于', '佩带于', '相对阵地为空'],
  域: ['种类', '座位', '体力', '手牌数', '空', '归属者'],
  堆叠: ['目标'],
};


export const 筛选属性适用: Record<筛选属性, 筛选主体类型[]> = {
  类别: ['物件', '堆叠项'], 副类别: ['物件', '堆叠项'], 势力: ['物件', '堆叠项'],
  超类别: ['物件', '堆叠项'], 名称: ['物件', '堆叠项'], 全名: ['物件', '堆叠项'],
  称号: ['物件', '堆叠项'], 无双名称: ['物件', '堆叠项'], 关键词: ['物件', '堆叠项'],
  打出费用: ['物件', '堆叠项'], 伤害: ['物件'], 灵值: ['物件'],
  武力: ['物件'], 体力上限: ['物件'],
  区域: ['物件', '堆叠项'], 面: ['物件'], 已横置: ['物件'], 操控者: ['物件', '堆叠项', '玩家'],
  距顶: ['物件'], 距底: ['物件'], 进攻中: ['物件'],
  关系: ['物件'], 自身: ['物件'], 所附属: ['物件'], 所佩带: ['物件'],
  附属于: ['物件'], 佩带于: ['物件'], 相对阵地为空: ['物件'],
  种类: ['物件', '堆叠项'], 座位: ['玩家'], 玩家: ['玩家'],
  体力: ['玩家'], 手牌数: ['玩家'], 空: ['阵地'], 归属者: ['阵地'],
  目标: ['堆叠项'],
};


export type 筛选比较 = '是' | '不是' | '大于' | '小于' | '大于等于' | '小于等于';


export interface 筛选条件 {
  属性: 筛选属性;
  比较?: 筛选比较;
  
  值?: 条件值;
    
  目标?: 筛选节点;
  
  印制?: boolean;
}


export type 筛选节点 =
  | 筛选条件
  | { 历史: 历史查询 }
  | { 与: 筛选节点[] }
  | { 或: 筛选节点[] }
  | { 非: 筛选节点 };


export type 筛选 = 筛选节点[];


export interface 支付筛选 {
  用途?: '打出' | '启动能力' | '特殊动作' | '效应支付' | '发起战斗';
  物件?: 筛选;
}



export interface 连续效应定义 {
  
  范围?: Selector;
  
  筛选?: 筛选;
  层: 层修改;
  
  条件?: Condition;
}


export interface 玩家连续效应 {
  
  适用: '你' | '对手' | '任意' | { 筛选: 筛选 };
  
  关键词?: 关键词能力条目[];
  
  条件?: Condition;
}


export type 静止持续效应 =
  | ({ 类别: '物件持续' } & 连续效应定义)
  | ({ 类别: '玩家持续' } & 玩家连续效应)
  | ({ 类别: '特征定义' } & { 每个其他同名: { 武力?: number; 体力上限?: number } })
  | { 类别: '势力支持'; 值: SupportMap };


export interface StaticAbility {
  种类: '静止式';
  
  条件?: Condition;
  
  持续?: 静止持续效应[];
  
  替代?: 替代项[];
  
  防止?: 防止项[];
  
  规则?: 规则持续效应[];
}


export interface 关键词替代 {
  名称: string;
  数值?: number | Value;
}


export type 替代项 = ReplacementSpec | 关键词替代;


export type 防止方式 = '每次' | '护盾' | '下一次' | '属性护盾' | '全部';


export interface 防止效应 {
  
  事件: '对单位造成伤害' | '对玩家造成伤害';
  
  [事件字段: string]: unknown;
  
  点数?: number;
  
  方式?: 防止方式;
  条件?: Condition;
}

export type 防止项 = 防止效应 | 关键词替代;


export interface 费用修正 {
  
  
  打出费用?: number | Value;
  
  启动费用?: number | Value;
  
  条件?: Condition;
  
  适用: '你' | '对手';
  
  筛选?: 筛选;
}



export type 自身限制 = '发起战斗' | '攻击阵地' | '被取消';


export type 规则动作 = 玩家动作 | '打出令符' | '打出明置领土' | '搜寻';


export interface 伤害匹配 {
  伤害类型?: '战斗' | '非战斗' | '所有';
  
  射击伤害?: boolean;
  来源?: '自身' | Selector;
  受方?: '自身' | Selector;
}


export type 伤害性质 = '不能被防止';


export type 规则修改作用点 = '动作' | '玩家上限' | '限制' | '费用' | '许可' | '启动时机' | '伤害性质';


export type 规则修改 =
  | {
    类别: '规则修改';
    作用点: '动作';
    模式: '禁止';
    动作: 规则动作;
    适用: '你' | '对手' | '任意';
    筛选?: 筛选;
    条件?: Condition;
  }
  | {
    类别: '规则修改';
    作用点: '动作';
    模式: '要求';
    动作: string;
    对象?: string;
    条件?: Condition;
    适用?: '你' | '对手' | '任意';
    做?: 费用步[];
  }
  | {
    类别: '规则修改';
    作用点: '动作';
    模式: '必须';
    动作: '发起战斗';
  }
  | {
    类别: '规则修改';
    作用点: '玩家上限';
    上限: '手牌';
    值: number;
    适用: '你' | '对手';
  }
  | {
    类别: '规则修改';
    作用点: '限制';
    限制: 自身限制[];
  }
  | {
    类别: '规则修改';
    作用点: '费用';
    费用类型: '打出' | '启动' | '自身';
    修正: 费用修正;
  }
  | {
    类别: '规则修改';
    作用点: '费用';
    费用类型: '判定';
    值: number;
  }
  | {
    类别: '规则修改';
    作用点: '费用';
    费用类型: '自身攻击';
    点数: number;
  }
  | {
    类别: '规则修改';
    作用点: '许可';
    筛选?: 筛选;
    视同: '伏击' | '神速';
    用途: '打出' | '启动能力';
    能力?: string;
  }
  | {
    类别: '规则修改';
    作用点: '启动时机';
    能力?: string;
    适用?: Selector;
    条件?: Condition;
    修饰: { 允许: '瞬发' };
  }
  | {
    类别: '规则修改';
    作用点: '伤害性质';
    匹配?: 伤害匹配;
    条件?: Condition;
    修饰: { 增加性质: 伤害性质[] };
  };


export type 规则持续效应 = 规则修改;




export interface 关键词能力条目 extends 关键词能力 {
  
  印制?: boolean;
}

export interface 关键词能力 {
  
  名称: string;
  
  数值?: number | Value;
  
  特征?: 筛选;
  
  关联能力?: Ability;
}
export type Ability =
  | 关键词能力
  | TriggeredAbility
  | ActivatedAbility
  | 特殊动作Ability
  | StaticAbility
  
  | { 种类: '锦囊式'; 条件?: Condition; 效应: ResolveStep[] };

export interface 目标声明 {
  槽: TargetSpec[];
  约束?: Condition;
}

export interface EffectProgram {
  
  目标?: 目标声明;
  
  模式?: ModeSpec;
  
  能力?: Ability[];
}


export function 卡号(c: { 系列: string; 编号: string }): string {
  return c.系列.toUpperCase() + '-' + c.编号;
}


export function 卡图(c: { 系列: string; 编号: string }): string {
  return '/cards/' + c.系列 + '/' + 卡号(c) + '.jpg';
}

export interface CardDef {
  
  灵值?: number;
  
  系列: string;
  
  编号: string;
  全名: string;                称号?: string;                  名称: string[];                 名称限定词?: string;          修饰符: ('界' | '改')[];    
  势力: Faction[] | null;       
  打出费用: number | 'X' | 费用步[];     
  额外费用?: 费用步[];
  势力需求: FactionRequirement;   超类别: Supertype[];
  类别: CardType[];
  副类别: string[];

  武力?: number | '*';
  体力上限?: number | '*';

  
  势力支持?: SupportMap;

  
  现行文字: string;
  
  稀有度: 稀有度;
  能力: EffectProgram | null;
}

