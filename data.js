// 莫尔维克斯的五色龙巢 · D&D 5e 预置初始存档数据（第 14 天傍晚 17:30）

window.MORVEX_STORAGE_KEY = 'morvex_chromatic_lair_save_v1';

window.HEAD_PROFILES = {
  black: {
    id: 'black',
    shortLabel: '左黑龙',
    classLabel: '野蛮人',
    fullName: '左首 · 黑龙（野蛮人）',
    element: '强酸',
    colorHex: '#4ade80',
    themeKey: 'black',
    warning: '⚠️ 左黑龙主导：狂暴期间禁用施法与法术专注！天然魔法武器近战压制中。',
    quote: '腐蚀酸液在齿缝沸腾，狂怒双心泵出沸血。',
    features: [
      {
        title: '狂暴（Rage）',
        tag: '附赠动作 · 禁用施法',
        desc: '力量近战伤害 +2，钝击/穿刺/挥砍伤害抗性，力量检定与力量豁免享优势。狂暴期间无法施展法术或维持法术专注。'
      },
      {
        title: '额外攻击 ×2 & 魔法天然武器',
        tag: '+6 命中 · 1d6+3+1 元素',
        desc: '攻击动作可发动 2 次撕咬/爪击，天然武器视为魔法武器（+6 命中，1d6+3力量+1五色元素伤），可叠加鲁莽攻击优势与孢子 +1d6 暗蚀。'
      },
      {
        title: '黑龙强酸吐息（1/1 · 充能 6）',
        tag: '3d10 强酸 · 敏捷 DC 13 · 0反噬',
        desc: '5×30 尺线型强酸喷吐，豁免成功减半（0 反噬；短休或战场投 1d6 出 6 充能恢复），可与另一龙首发动 6d10 双首共鸣吐息。'
      },
      {
        title: '白龙霜骨硬鳞 & 双心三首躯干',
        tag: 'AC 14 · 警觉 +5 · 全视',
        desc: '天生霜骨硬鳞恒定 AC 14，移速 40 尺；警觉专长先攻 +5 且免疫突袭；三首全视令察觉检定常驻优势。'
      }
    ]
  },
  blue: {
    id: 'blue',
    shortLabel: '中蓝龙',
    classLabel: '风暴牧师',
    fullName: '中首 · 蓝龙（风暴牧师）',
    element: '闪电',
    colorHex: '#38bdf8',
    themeKey: 'blue',
    warning: null,
    quote: '雷霆在独角间跳跃，风暴神域随短杖指引轰鸣。',
    features: [
      {
        title: '引导神力：毁灭风暴（1/1）',
        tag: '雷电最高满伤 · 短休恢复',
        desc: '造成闪电或雷鸣伤害时，可消耗引导神力免掷骰直接打出满额伤害（召雷术 30 点 / 单发闪电吐息 30 点 / 双首共鸣 6d10 雷伤部分打满 30 点 / 粉碎音波 24 点）！'
      },
      {
        title: '风暴之怒（3/3）',
        tag: '反应 · 2d8 闪电/雷鸣',
        desc: '5 尺内可见生物命中你时，反应迫使其进行 DC 14 敏捷豁免，失败受 2d8 闪电或雷鸣伤害（成功减半，长休回满）。'
      },
      {
        title: '同调：战争法师短杖 +1',
        tag: '法术攻击 +7 · 豁免 DC 14',
        desc: '法术攻击检定 +7，发动远程法术攻击时无视半掩护（+2 AC）；全系法术豁免 DC 14。'
      },
      {
        title: '蓝龙闪电吐息 & 双首共鸣（充能 6）',
        tag: '3d10 闪电 / 共鸣 6d10 · DC 13',
        desc: '单发 3d10 闪电吐息（0 反噬，联动毁灭风暴直出 30 满伤）；或携手黑/绿龙首轰出 6d10 双首共鸣吐息（联动毁灭风暴打满 30 雷伤 + 3d10 酸/毒）！'
      }
    ]
  },
  green: {
    id: 'green',
    shortLabel: '右绿龙',
    classLabel: '孢子德鲁伊',
    fullName: '右首 · 绿龙（孢子德鲁伊）',
    element: '剧毒/暗蚀',
    colorHex: '#a855f7',
    themeKey: 'green',
    warning: null,
    quote: '翠紫菌丝缠绕龙鳞，生死腐殖皆归孢子帷幕。',
    features: [
      {
        title: '孢子共生体（荒野形态 2/2）',
        tag: '一键 +20 临时 HP · +1d6 暗蚀',
        desc: '消耗 1 次荒野形态唤醒共生菌甲，立即获得 +20 临时 HP；共生体存续期间近战武器命中额外 +1d6 暗蚀伤害，孢子光环伤害翻倍。'
      },
      {
        title: '孢子光环 & 菌丝操控',
        tag: '反应 · 10尺 · 体质 DC 14',
        desc: '10 尺内敌人进入或开始回合时，可反应令其进行 DC 14 体质豁免，失败受 1d4（共生体激活时 2d4）暗蚀伤害。'
      },
      {
        title: '绿龙剧毒吐息（1/1 · 充能 6）',
        tag: '3d10 毒素 · 体质 DC 13 · 0反噬',
        desc: '15 尺锥状剧毒瘴气喷吐，豁免成功减半（0 反噬；短休或战场投 1d6 出 6 充能恢复），可与另一龙首发动 6d10 双首共鸣吐息。'
      },
      {
        title: '结社死灵与防腐秘术',
        tag: '温柔安息 · 活化死尸 · 气体形态',
        desc: '常备【温柔安息】维持维克托遗体防腐，掌握【活化死尸】【气体形态】【失明/耳聋术】与自然控场法术。'
      }
    ]
  }
};

window.SPELLBOOK_DATA = {
  blue: {
    title: '中蓝龙 · 风暴牧师法术（0 - 3 环）',
    accent: '#38bdf8',
    badge: '攻击 +7 (无视半掩护) · DC 14',
    tiers: [
      {
        level: 0,
        label: '0 环 · 牧师戏法（不耗精力）',
        cost: 0,
        spells: [
          {
            id: 'guidance',
            name: '神导术 Guidance',
            meta: '1 动作 · 触碰 · 专注 1 分钟',
            desc: '触碰一名自愿生物，目标在法术结束前任选一次属性检定额外 +1d4。'
          },
          {
            id: 'sacred_flame',
            name: '圣火术 Sacred Flame',
            meta: '1 动作 · 60 尺 · 敏捷豁免 DC 14',
            desc: '天降辉光灼烧目标，豁免失败受 2d8 光耀伤害（5 级戏法），且该豁免无视掩护增益。'
          },
          {
            id: 'thaumaturgy',
            name: '奇术 Thaumaturgy',
            meta: '1 动作 · 30 尺 · 1 分钟',
            desc: '风暴龙威：声音放大三倍如雷鸣、地面轻微震颤、龙瞳闪烁雷光或轰然开关门窗。'
          }
        ]
      },
      {
        level: 1,
        label: '1 环 · 风暴与神圣（消耗 1 精力）',
        cost: 1,
        spells: [
          {
            id: 'thunderwave',
            name: '雷鸣波 Thunderwave',
            domain: '风暴神域',
            meta: '1 动作 · 自身(15尺立方) · 体质 DC 14',
            desc: '爆发音爆冲击，失败受 2d8 雷鸣伤害并被推离 10 尺（成功减半不推离；毁灭风暴满伤 16）。'
          },
          {
            id: 'fog_cloud',
            name: '云雾术 Fog Cloud',
            domain: '风暴神域',
            meta: '1 动作 · 120 尺 · 专注 1 小时',
            desc: '创造半径 20 尺球形浓雾，区域内重度遮蔽，封锁远程视线。'
          },
          {
            id: 'healing_word_cleric',
            name: '治愈真言 Healing Word',
            meta: '1 附赠动作 · 60 尺 · 瞬发',
            desc: '向可见生物低吼龙语真言，立即恢复 1d4 + 3 点生命值（紧急拉起倒地单位）。'
          },
          {
            id: 'guiding_bolt',
            name: '引导箭 Guiding Bolt',
            meta: '1 动作 · 120 尺 · 法术攻击 +7',
            desc: '闪电圣辉射向目标（无视半掩护），命中造成 4d6 光耀伤害，且下一次对其攻击检定享优势。'
          },
          {
            id: 'bless',
            name: '祝福术 Bless',
            meta: '1 动作 · 30 尺 · 专注 1 分钟',
            desc: '祝福至多 3 名生物，持续期间其攻击检定与豁免检定均额外 +1d4。'
          },
          {
            id: 'shield_of_faith',
            name: '虔诚护盾 Shield of Faith',
            meta: '1 附赠动作 · 60 尺 · 专注 10 分钟',
            desc: '微光雷电力场环绕目标，持续期间提供 +2 AC 加值。'
          }
        ]
      },
      {
        level: 2,
        label: '2 环 · 雷音与战阵（消耗 1 精力）',
        cost: 1,
        spells: [
          {
            id: 'shatter',
            name: '粉碎音波 Shatter',
            domain: '风暴神域',
            meta: '1 动作 · 60 尺(10尺半径) · 体质 DC 14',
            desc: '刺耳高频音爆造成 3d8 雷鸣伤害（成功减半），无机物/构装生物豁免劣势；毁灭风暴直出 24 满伤！'
          },
          {
            id: 'gust_of_wind',
            name: '造风术 Gust of Wind',
            domain: '风暴神域',
            meta: '1 动作 · 60尺长10尺宽 · 专注 1 分钟',
            desc: '狂风吹袭直线区域，顶风移动双倍消耗，回合开始生物力量豁免 DC 14 否则被吹退 15 尺，驱散毒雾。'
          },
          {
            id: 'spiritual_weapon',
            name: '灵体武器 Spiritual Weapon',
            meta: '1 附赠动作 · 60 尺 · 1 分钟(无专注)',
            desc: '唤出悬浮雷霆战戟，施放及后续每回合附赠动作近战法术攻击 +7，造成 1d8 + 3 力场伤害。'
          },
          {
            id: 'aid',
            name: '援助术 Aid',
            meta: '1 动作 · 30 尺 · 8 小时(无专注)',
            desc: '强化至多 3 名友方生物，其生命值上限与当前生命值同时提高 5 点。'
          }
        ]
      },
      {
        level: 3,
        label: '3 环 · 天罚雷暴（消耗 1 精力）',
        cost: 1,
        spells: [
          {
            id: 'call_lightning',
            name: '召雷术 Call Lightning',
            domain: '风暴神域',
            meta: '1 动作 · 120 尺 · 专注 10 分钟',
            desc: '凝聚雷云，施放及后续每回合可用动作劈落闪电：选点 5 尺内生物敏捷豁免 DC 14，受 3d10 闪电伤害（毁灭风暴直出 30 满伤；室外暴风雨 +1d10）。'
          },
          {
            id: 'sleet_storm',
            name: '雪雨暴 Sleet Storm',
            domain: '风暴神域',
            meta: '1 动作 · 150 尺(40尺半径) · 专注 1 分钟',
            desc: '冻雨席卷战场：熄灭明火、重度遮蔽、困难地形；生物敏捷豁免 DC 14 否则倒地，施法者需过 DC 14 专注检定。'
          },
          {
            id: 'spirit_guardians',
            name: '灵体卫士 Spirit Guardians',
            meta: '1 动作 · 自身(15尺光环) · 专注 10 分钟',
            desc: '龙魂雷灵环绕护体，指定敌人移速减半，进入或回合开始感知豁免 DC 14 受 3d8 光耀伤害（减半）。'
          },
          {
            id: 'dispel_magic',
            name: '解除魔法 Dispel Magic',
            meta: '1 动作 · 120 尺 · 瞬发',
            desc: '立即终结目标身上所有 3 环及以下法术；对 4 环及以上法术进行感知检定（+3，DC = 10 + 法术环阶）。'
          }
        ]
      }
    ]
  },
  green: {
    title: '右绿龙 · 孢子德鲁伊法术（0 - 3 环）',
    accent: '#a855f7',
    badge: '攻击 +7 (无视半掩护) · DC 14',
    tiers: [
      {
        level: 0,
        label: '0 环 · 孢子与自然戏法（不耗精力）',
        cost: 0,
        spells: [
          {
            id: 'chill_touch',
            name: '冻寒之触 Chill Touch',
            domain: '孢子结社',
            meta: '1 动作 · 120 尺 · 法术攻击 +7',
            desc: '腐殖鬼手缠绕目标（无视半掩护），造成 2d8 暗蚀伤害并封锁其回血至下回合；不死生物对你攻击劣势。'
          },
          {
            id: 'thorn_whip',
            name: '荆棘之鞭 Thorn Whip',
            meta: '1 动作 · 30 尺 · 近战法术攻击 +7',
            desc: '毒刺菌藤抽击，造成 2d6 穿刺伤害；若目标体型不超过大型，将其向你拉近至多 10 尺。'
          },
          {
            id: 'druidcraft',
            name: '德鲁伊伎俩 Druidcraft',
            meta: '1 动作 · 30 尺 · 瞬发',
            desc: '精准预判所在地未来 24 小时天气、催发菌盖孢子、产生沼泽气息或熄灭烛火。'
          }
        ]
      },
      {
        level: 1,
        label: '1 环 · 荒野菌林（消耗 1 精力）',
        cost: 1,
        spells: [
          {
            id: 'entangle',
            name: '纠缠术 Entangle',
            meta: '1 动作 · 90 尺(20尺方形) · 专注 1 分钟',
            desc: '菌丝与毒藤破土而出化为困难地形，区域内生物力量豁免 DC 14 失败则被束缚。'
          },
          {
            id: 'faerie_fire',
            name: '妖火 Faerie Fire',
            meta: '1 动作 · 60 尺(20尺立方) · 专注 1 分钟',
            desc: '紫绿荧光孢子附着目标，敏捷豁免 DC 14 失败者无法隐形，且针对它的所有攻击检定享优势。'
          },
          {
            id: 'healing_word_druid',
            name: '治愈真言 Healing Word',
            meta: '1 附赠动作 · 60 尺 · 瞬发',
            desc: '生机孢子远程注入盟友体内，立即恢复 1d4 + 3 点生命值。'
          },
          {
            id: 'goodberry',
            name: '神莓术 Goodberry',
            meta: '1 动作 · 触碰 · 24 小时',
            desc: '催生 10 颗翡翠菌果，吃下一颗恢复 1 点 HP 并足以维持一整天营养所需。'
          },
          {
            id: 'detect_magic',
            name: '侦测魔法 Detect Magic',
            meta: '1 动作(可仪式) · 自身30尺 · 专注 10 分钟',
            desc: '感知 30 尺内任何魔法灵光与对应法术学派（用于鉴别战利品与魔法陷阱）。'
          }
        ]
      },
      {
        level: 2,
        label: '2 环 · 腐殖秘法（消耗 1 精力）',
        cost: 1,
        spells: [
          {
            id: 'gentle_repose',
            name: '温柔安息 Gentle Repose',
            domain: '孢子结社',
            meta: '1 动作(可仪式) · 触碰 · 10 天',
            desc: '封存遗体 10 天内不腐烂且无法变成不死生物（核心任务：用于维持【维克托尸体】遗体防腐期限）。'
          },
          {
            id: 'blindness_deafness',
            name: '失明/耳聋术 Blindness/Deafness',
            domain: '孢子结社',
            meta: '1 动作 · 30 尺 · 1 分钟(无专注)',
            desc: '孢子侵入感官，体质豁免 DC 14 失败则目盲（攻击劣势、被攻击优势）或耳聋，回合末可重骰豁免。'
          },
          {
            id: 'pass_without_trace',
            name: '行动无踪 Pass without Trace',
            meta: '1 动作 · 自身(30尺光环) · 专注 1 小时',
            desc: '暗影孢子掩盖气息，你与 30 尺内选定同伴敏捷（隐匿）检定获得 +10 加值且无法被常规追踪。'
          },
          {
            id: 'moonbeam',
            name: '月华之光 Moonbeam',
            meta: '1 动作 · 120 尺(5尺半径) · 专注 1 分钟',
            desc: '银白月柱灼烧区域，体质豁免 DC 14 受 2d10 光耀伤害（变形生物豁免劣势且强行恢复原形）。'
          },
          {
            id: 'lesser_restoration',
            name: '次级复原术 Lesser Restoration',
            meta: '1 动作 · 触碰 · 瞬发',
            desc: '净化体液排异，立即解除目标身上的目盲、耳聋、麻痹或中毒状态之一。'
          }
        ]
      },
      {
        level: 3,
        label: '3 环 · 孢子死灵与畸变（消耗 1 精力）',
        cost: 1,
        spells: [
          {
            id: 'animate_dead',
            name: '活化死尸 Animate Dead',
            domain: '孢子结社',
            meta: '1 分钟 · 10 尺 · 24 小时',
            desc: '以寄生菌丝操控中型/小型骸骨或遗体化作真菌骷髅/丧尸，可用附赠动作指挥其作战，重施续控至多 4 具。'
          },
          {
            id: 'gaseous_form',
            name: '气体形态 Gaseous Form',
            domain: '孢子结社',
            meta: '1 动作 · 触碰 · 专注 1 小时',
            desc: '连同装备化为浮空孢子雾团：飞行速度 10 尺、获得非魔法伤害抗性、优势通过力量/敏捷/体质豁免并可穿过狭窄缝隙。'
          },
          {
            id: 'plant_growth',
            name: '植物滋长 Plant Growth',
            meta: '1 动作 · 150 尺(100尺半径) · 瞬发',
            desc: '沼泽菌丛瞬间疯长，区域内敌人每移动 1 尺需消耗 4 尺移动力（可划出安全通道供己方军团通行）。'
          }
        ]
      }
    ]
  }
};

window.createInitialState = function createInitialState() {
  return {
    version: 1,
    activeTab: 'panel', // 'panel' | 'dice' | 'lair' | 'spells'
    activeHead: 'black', // 'black' | 'blue' | 'green'
    character: {
      name: '莫尔维克斯（Morvex）',
      subtitle: '5 级小型三首双心五色龙',
      level: 5,
      hp: 44,
      maxHp: 44,
      tempHp: 0,
      ac: 14,
      acNote: '白龙霜骨硬鳞',
      speed: 40,
      profBonus: 3,
      initiativeBonus: 5,
      initiativeNote: '警觉专长',
      hitDice: 5,
      maxHitDice: 5,
      xp: 9523,
      nextXp: 14000,
      spellAttack: 7,
      spellDc: 14,
      naturalHit: 6,
      stats: [
        { key: 'str', label: '力量', abbr: 'STR', score: 16, mod: 3 },
        { key: 'dex', label: '敏捷', abbr: 'DEX', score: 10, mod: 0 },
        { key: 'con', label: '体质', abbr: 'CON', score: 14, mod: 2 },
        { key: 'int', label: '智力', abbr: 'INT', score: 10, mod: 0 },
        { key: 'wis', label: '感知', abbr: 'WIS', score: 16, mod: 3 },
        { key: 'cha', label: '魅力', abbr: 'CHA', score: 8, mod: -1 }
      ],
      resources: {
        energy: { current: 7, max: 7, label: '共享精力池' },
        wildShape: { current: 2, max: 2, label: '荒野形态(孢子共生体)' },
        wrathOfStorm: { current: 3, max: 3, label: '风暴之怒' },
        destructiveWrath: { current: 1, max: 1, label: '毁灭风暴' },
        breaths: {
          acid: { current: 1, max: 1, label: '左黑·强酸吐息', element: '强酸', save: '敏捷 DC 13', color: '#4ade80' },
          lightning: { current: 1, max: 1, label: '中蓝·闪电吐息', element: '闪电', save: '敏捷 DC 13', color: '#38bdf8' },
          poison: { current: 1, max: 1, label: '右绿·剧毒吐息', element: '毒素', save: '体质 DC 13', color: '#a855f7' }
        }
      },
      symbioticActive: false,
      raging: false
    },
    diceSettings: {
      guidance: false,
      rollMode: 'normal', // 'adv' | 'normal' | 'dis'
      perceptionAllSight: true,
      meleeRage: false,
      meleeSpore: false,
      meleeReckless: false,
      breathType: 'acid', // 'acid' | 'lightning' | 'poison'
      breathDestructiveWrath: false,
      resonancePair: 'acid_lightning', // 'acid_lightning' | 'lightning_poison' | 'acid_poison'
      resonanceDestructiveWrath: false,
      spellDestructiveWrath: false,
      spellSpendEnergy: true,
      customCount: 1,
      customMod: 0
    },
    rollHistory: [
      {
        id: 'init-welcome',
        time: '第14天 17:30',
        title: '龙巢纪事已载入',
        total: '4 阶觉醒',
        badge: '五色稳压场',
        accent: '#fbbf24',
        detail: '第 14 天傍晚 17:30 · 莫尔维克斯 HP 44/44 · 共享精力 7/7 · 宝库 2591.98 gp',
        report: '【莫尔维克斯的五色龙巢】第 14 天傍晚 17:30 存档就绪 | HP 44/44 | AC 14 | 精力池 7/7 | 宝库 2591.98/5000 gp'
      }
    ],
    lair: {
      day: 14,
      timeOfDay: '傍晚 17:30',
      tier: 4,
      gold: 2591.98,
      goldTarget: 5000,
      food: 23,
      blueDragonJerky: 6,
      water: 10,
      perks: [
        '五色稳压场：融血检定 +3 且享优势',
        '龙巢屏障：方圆 1 里酸雾静电屏蔽'
      ],
      countdowns: [
        {
          id: 'caravan',
          name: '红龙蜕鳞商队抵港',
          targetDay: 18,
          remainingDays: 4,
          accent: '#f87171',
          note: '目标第 18 天抵港 · 筹备交易与情报截获'
        },
        {
          id: 'victor',
          name: '维克托尸体·遗体防腐',
          targetDay: 21,
          remainingDays: 7,
          accent: '#a855f7',
          note: '到期第 21 天 · 需及时续施【温柔安息】'
        }
      ]
    },
    legion: [
      {
        id: 'basilisk',
        name: '石蜥',
        title: '成年石化蜥蜴',
        cr: 'CR 3',
        count: 1,
        maxCount: 1,
        hp: 52,
        maxHp: 52,
        ac: 15,
        accent: '#4ade80',
        note: '石化凝视 DC 12 体质，撕咬 +5 (2d6+3穿刺+2d6毒)'
      },
      {
        id: 'big_rock',
        name: '大岩',
        title: '食人魔',
        cr: 'CR 2',
        count: 1,
        maxCount: 1,
        hp: 59,
        maxHp: 59,
        ac: 14,
        accent: '#fbbf24',
        note: '铁箍巨棒 +6 (2d8+4)'
      },
      {
        id: 'one_eye',
        name: '独眼',
        title: '食人魔',
        cr: 'CR 2',
        count: 1,
        maxCount: 1,
        hp: 59,
        maxHp: 59,
        ac: 14,
        accent: '#fbbf24',
        note: '铁箍巨棒 +6 (2d8+4)'
      },
      {
        id: 'kazak',
        name: '雷牙·卡扎克',
        title: '蓝鳞龙裔',
        cr: 'CR 2',
        count: 1,
        maxCount: 1,
        hp: 45,
        maxHp: 45,
        ac: 17,
        breathReady: true,
        accent: '#38bdf8',
        note: '巨剑×2 (+5/2d6+3)、重弩 1d10、闪电吐息 1/1'
      },
      {
        id: 'bone_splitter',
        name: '裂骨',
        title: '熊地精',
        cr: 'CR 1',
        count: 1,
        maxCount: 1,
        hp: 27,
        maxHp: 27,
        ac: 17,
        accent: '#f87171',
        note: '隐匿+6、突袭+2d6、流星锤+4(2d8+2)、重弩 1d10'
      },
      {
        id: 'iron_plate',
        name: '铁板',
        title: '铁鳞护卫龙兽',
        cr: 'CR 2',
        count: 1,
        maxCount: 1,
        hp: 52,
        maxHp: 52,
        ac: 15,
        accent: '#e0f2fe',
        note: '啃咬+5(1d8+3)+尾击+5(1d6+3)'
      },
      {
        id: 'lizardfolk',
        name: '沼泽蜥蜴人 ×5',
        baseName: '沼泽蜥蜴人',
        title: '沼泽卫队',
        cr: 'CR 1/2',
        count: 5,
        maxCount: 5,
        hp: 22,
        maxHp: 22,
        ac: 15,
        accent: '#4ade80',
        note: '水下闭气 15 分钟'
      },
      {
        id: 'worgs',
        name: '座狼 ×2',
        baseName: '座狼',
        title: '巡猎凶兽',
        cr: 'CR 1/2',
        count: 2,
        maxCount: 2,
        hp: 26,
        maxHp: 26,
        ac: 13,
        accent: '#e0f2fe',
        note: '移速 50 尺，被动察觉 19'
      },
      {
        id: 'urds',
        name: '带翼狗头人(厄德) ×3',
        baseName: '带翼狗头人(厄德)',
        title: '斥候翼队',
        cr: 'CR 1/4',
        count: 3,
        maxCount: 3,
        hp: 7,
        maxHp: 7,
        ac: 13,
        accent: '#f87171',
        note: '飞行 30 尺'
      }
    ],
    inventory: [
      {
        id: 'red_dragon_serum',
        name: '红龙抗排异再生合剂',
        qty: 1,
        accent: '#f87171',
        desc: '五色融血保命秘药：镇压血脉排异并强效激发再生'
      },
      {
        id: 'fire_res_potion',
        name: '火焰抗性药水',
        qty: 1,
        accent: '#fbbf24',
        desc: '饮用后 1 小时内获得火焰伤害抗性（应对红龙商队冲突）'
      },
      {
        id: 'greater_healing_potion',
        name: '强效治疗药水',
        qty: 1,
        accent: '#f87171',
        healFormula: '4d4+4',
        desc: '饮用恢复 4d4 + 4 点生命值'
      },
      {
        id: 'healing_potion',
        name: '治疗药水',
        qty: 4,
        accent: '#f87171',
        healFormula: '2d4+2',
        desc: '饮用恢复 2d4 + 2 点生命值'
      },
      {
        id: 'spore_dew',
        name: '翠绿孢子愈合露',
        qty: 1,
        accent: '#a855f7',
        desc: '绿龙菌核浓缩灵露：快速愈合创口并中和毒素'
      },
      {
        id: 'acid_vial',
        name: '强酸瓶',
        qty: 3,
        accent: '#4ade80',
        desc: '20 尺投掷临时远程武器攻击，命中造成 2d6 强酸伤害'
      }
    ],
    ui: {
      openSpellSchools: {
        blue: true,
        green: true
      }
    },
    strategicMap: {
      activeLayer: 'local', // 'continent' | 'local'
      toolMode: 'pan', // 'pan' | 'draw' | 'pin' | 'erase'
      inkColor: '#dc2626', // '#1c1917' | '#dc2626' | '#0284c7' | '#15803d' | '#d97706'
      strokeWidth: 5, // 2.5 | 5 | 8.5
      dashedLine: false,
      pinIcon: '📌',
      showHexGrid: true,
      showAnnotations: true,
      layers: {
        continent: {
          token: { x: 565, y: 718 },
          home: { x: 565, y: 718 },
          strokes: [],
          pins: [],
          landmarkNotes: {}
        },
        local: {
          token: { x: 710, y: 536 },
          home: { x: 710, y: 536 },
          strokes: [],
          pins: [],
          landmarkNotes: {}
        }
      }
    }
  };
};

window.STRATEGIC_MAP_LANDMARKS = {
  continent: [
    {
      id: 'frostfang',
      name: '霜牙雪原与冰冠山脉',
      shortName: '霜牙雪原·冰冠山脉',
      region: '极北冻土',
      x: 495,
      y: 205,
      iconType: 'ice_peak',
      badge: '白龙栖息带 · 极寒冻土',
      badgeColor: '#0369a1',
      summary: '横亘埃尔多利亚极北的终年暴雪山系与永冻苔原。古老白龙氏族盘踞于万仞冰裂与霜晶洞窟之间，亦是莫尔维克斯白龙霜骨硬鳞血脉的远古源流。'
    },
    {
      id: 'ember_rift',
      name: '烬火裂谷与活火山群',
      shortName: '烬火裂谷·活火山群',
      region: '西境熔岩荒原',
      x: 205,
      y: 455,
      iconType: 'volcano',
      badge: '红龙祖地 · 熔岩荒原',
      badgeColor: '#b91c1c',
      summary: '大地撕裂形成的连绵活火山带与硫磺火海。暴虐傲慢的红龙领主在此筑起黄金熔炉巢穴，大陆上流通的高纯度红龙蜕鳞多源于此地险境。'
    },
    {
      id: 'thunder_desert',
      name: '雷鸣碎石大漠',
      shortName: '雷鸣碎石大漠',
      region: '东境静电沙海',
      x: 795,
      y: 465,
      iconType: 'desert_spire',
      badge: '蓝龙荒漠 · 静电沙海',
      badgeColor: '#0284c7',
      summary: '常年雷云压顶的无垠碎石沙漠，沙丘间遍布被天雷熔铸的雷击琉璃尖碑，是蓝龙宗族统御风暴与操演雷霆吐息的传统领空。'
    },
    {
      id: 'miasma_swamp',
      name: '千瘴沉沼与巨树密林',
      shortName: '千瘴沉沼·巨树密林',
      region: '南方古老大泽',
      x: 375,
      y: 965,
      iconType: 'swamp_forest',
      badge: '黑龙与绿龙的古老大泽',
      badgeColor: '#15803d',
      summary: '黑水河向南汇入的浩瀚毒瘴雨林与沉没古国遗迹。酸液泥潭深处潜伏着残忍的黑龙，而遮天菌冠与孢子迷雾中则回荡着绿龙的诡诈低语。'
    },
    {
      id: 'silver_crown',
      name: '银冠帝国腹地 & 高塔秘法议会',
      shortName: '银冠帝国·高塔议会',
      region: '中央人类王畿',
      x: 500,
      y: 495,
      iconType: 'imperial_spire',
      badge: '人类文明核心 · 大法师高塔网',
      badgeColor: '#7c2d12',
      summary: '埃尔多利亚最富庶的中央平原腹地。银冠皇室与高塔秘法议会构筑了连接各行省的奥术高塔网络，边疆法师（包括黑塔莫里克）皆与其有着千丝万缕的渊源。'
    },
    {
      id: 'free_harbors',
      name: '自由港湾群岛',
      shortName: '自由港湾群岛',
      region: '东南沿海商路',
      x: 785,
      y: 895,
      iconType: 'harbor',
      badge: '海上商路枢纽 · 商会云集',
      badgeColor: '#92400e',
      summary: '星罗棋布的自由贸易岛链，扼守黑水河入海口与远洋航线。奇珍异宝、违禁炼金材料与红龙蜕鳞商船皆经由此处溯河北上。'
    },
    {
      id: 'blackwater_portal',
      name: '黑水河流域（当前战役区）',
      shortName: '★ 黑水河流域',
      region: '莫尔维克斯崛起之地',
      x: 525,
      y: 750,
      iconType: 'campaign_portal',
      isPortal: true,
      badge: '★ 当前战役区 · 点击进入剧情地图',
      badgeColor: '#b91c1c',
      summary: '位于银冠帝国南疆边陲与千瘴沉沼交界处的险要河谷。五色三首真龙莫尔维克斯正于东坡旧采石深坑筑起 4 阶魔力龙巢，伺机席卷整片流域！'
    }
  ],
  local: [
    {
      id: 'morvex_lair',
      name: '旧采石深坑 · 莫尔维克斯 4 阶魔力龙巢',
      shortName: '旧采石深坑(4阶龙巢)',
      subLabel: '方圆1里酸雾静电屏蔽场',
      x: 710,
      y: 565,
      iconType: 'dragon_lair',
      isLair: true,
      badge: '👑 龙王大本营 · 4 阶觉醒领地',
      badgeColor: '#b45309',
      summary: '位于东侧山坡峭壁间的隐秘深坑大本营（宝库已达 4 阶觉醒）。周围笼罩着方圆 1 里的【五色稳压场 & 酸雾静电屏蔽场】，融血检定 +3 且享优势，隔绝奥术窥探。'
    },
    {
      id: 'black_tower',
      name: '黑塔（莫里克老巢）',
      shortName: '黑塔(莫里克老巢)',
      subLabel: '四层尖顶塔 · 高度警戒',
      x: 395,
      y: 575,
      iconType: 'dark_tower',
      badge: '⚠️ 头号强敌 · 四楼莫里克坐镇',
      badgeColor: '#dc2626',
      summary: '矗立于黑水河东岸官道要冲的四层阴森尖顶法师塔。大反派法师【莫里克】常年坐镇四楼；其塔底地下室已于第 8 天被莫尔维克斯潜入洗劫一空。'
    },
    {
      id: 'blackwater_ferry',
      name: '黑水渡码头',
      shortName: '黑水渡码头',
      subLabel: '水下死角 + 南侧芦苇腐泥滩',
      x: 375,
      y: 860,
      iconType: 'ferry_dock',
      badge: '🔥 战役大捷 · 商队截胡点',
      badgeColor: '#b91c1c',
      summary: '位于黑塔南侧约两里、紧靠黑水河航道的木栈渡口。具备极佳的【水下潜伏死角】与【南侧芦苇腐泥滩】掩护地形——第 18 天深夜截胡红龙蜕鳞大捷之地！'
    },
    {
      id: 'river_bend',
      name: '黑水河湾中游',
      shortName: '黑水河湾中游',
      subLabel: '第11天全歼维克托队',
      x: 345,
      y: 415,
      iconType: 'ambush_crossed',
      badge: '⚔️ 第 11 天大捷 · 伏击古战场',
      badgeColor: '#7c2d12',
      summary: '水流湍急的大河湾浅滩。第 11 天莫尔维克斯在此设伏突袭，全歼黑塔高阶学徒【维克托】率领的七人搜捕队，并将维克托遗体带回龙巢以温柔安息防腐封存。'
    },
    {
      id: 'blackwater_swamp',
      name: '西南部 · 黑水沼泽（原蜥蜴人营地）',
      shortName: '黑水沼泽(原蜥蜴人营)',
      subLabel: '已收编 5 名蜥蜴人',
      x: 220,
      y: 895,
      iconType: 'swamp_camp',
      badge: '🛡️ 已征服领地 · 蜥蜴人卫队',
      badgeColor: '#15803d',
      summary: '黑水河西南岸芦苇丛生的深水泥沼。已被莫尔维克斯武力征服，成功收编 5 名擅长水下闭气作战的沼泽蜥蜴人编入龙王军团。'
    },
    {
      id: 'troll_mudpit',
      name: '腐沼巨魔泥穴',
      shortName: '腐沼巨魔泥穴',
      subLabel: '第12天斩杀CR5沼泽巨魔',
      x: 135,
      y: 1065,
      iconType: 'skull_pit',
      badge: '💀 第 12 天讨伐 · 已肃清',
      badgeColor: '#4d7c0f',
      summary: '位于黑水沼泽更西南深处的恶臭腐殖泥穴。第 12 天莫尔维克斯率部深入毒沼，以强酸与烈焰彻底斩杀盘踞于此的 CR 5 独行沼泽巨魔。'
    },
    {
      id: 'rocky_creek',
      name: '东北部 · 乱石溪谷',
      shortName: '乱石溪谷',
      subLabel: '已收编地精与座狼',
      x: 655,
      y: 325,
      iconType: 'ravine_camp',
      badge: '🐾 已征服领地 · 斥候与狼骑',
      badgeColor: '#1d4ed8',
      summary: '东北山麓怪石嶙峋的溪流峡谷。已被莫尔维克斯征服清剿，收编熊地精裂骨、地精部众与高察觉巡猎座狼。'
    },
    {
      id: 'abandoned_watchtower',
      name: '东北乱石荒坡 · 废弃哨塔',
      shortName: '废弃哨塔(东北荒坡)',
      subLabel: '第12天天雷收编食人魔兄弟',
      x: 825,
      y: 205,
      iconType: 'ruined_tower',
      badge: '⚡ 第 12 天神威 · 碎岩兄弟臣服',
      badgeColor: '#0284c7',
      summary: '东北荒坡高地上的坍塌石砌哨塔。第 12 天莫尔维克斯引动风暴神域天雷轰击，以真龙神威震慑并收编“碎岩”食人魔兄弟【大岩】与【独眼】！'
    },
    {
      id: 'cliff_dry_valley',
      name: '西北方 · 断崖干谷（焦黑蓝龙岩洞）',
      shortName: '断崖干谷(蓝龙岩洞)',
      subLabel: '距巢4~5h · 夺取蓝龙副心首级',
      x: 190,
      y: 190,
      iconType: 'lightning_cave',
      badge: '⚡ 血脉进化圣地 · 距巢4~5小时',
      badgeColor: '#0369a1',
      summary: '距旧采石坑龙巢约 4–5 小时脚程的西北险峻裂谷，洞口遍布焦黑雷击痕。莫尔维克斯曾在此猎杀蓝龙雏龙，夺取其雷霆副心与蓝龙首级完成双心三首蜕变。'
    },
    {
      id: 'old_watermill',
      name: '废弃旧水磨坊',
      shortName: '废弃旧水磨坊',
      subLabel: '老巴克遗产交接处',
      x: 525,
      y: 510,
      iconType: 'watermill',
      badge: '🗝️ 隐秘中转点 · 老巴克遗产',
      badgeColor: '#78350f',
      summary: '位于黑水河东侧支流溪畔的破败木石水磨坊，连接河岸官道与东坡采石场。老巴克遗产交接之地，适合作为观察黑塔动向的前哨暗桩。'
    },
    {
      id: 'collapsed_barrow',
      name: '塌陷大石窖古墓',
      shortName: '塌陷大石窖古墓',
      subLabel: '早期探索遗迹',
      x: 695,
      y: 805,
      iconType: 'barrow_tomb',
      badge: '🏛️ 已探索古迹 · 早期掘金地',
      badgeColor: '#57534e',
      summary: '东坡南侧林地间塌陷的古代石砌墓窖。莫尔维克斯早期崛起阶段的探索据点，地形隐蔽幽深。'
    }
  ]
};
