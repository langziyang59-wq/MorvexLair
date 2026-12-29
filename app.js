(function () {
  'use strict';

  const STORAGE_KEY = window.MORVEX_STORAGE_KEY;
  let state = loadState();
  let undoSnapshot = null;
  let toastTimer = null;
  let spellFilterLevel = 'all'; // 'all' | 0 | 1 | 2 | 3
  let pendingGoldInput = '';

  // ==================== UTILITIES ====================
  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function clamp(val, min, max) {
    return Math.min(max, Math.max(min, val));
  }

  function roundGp(val) {
    return Math.round((Number(val) + Number.EPSILON) * 100) / 100;
  }

  function formatGp(val) {
    const rounded = roundGp(val);
    return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2).replace(/\.?0+$/, (m) => (m === '.00' ? '' : m));
  }

  function formatGpFixed(val) {
    const rounded = roundGp(val);
    return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2);
  }

  function formatMod(mod) {
    return mod >= 0 ? `+${mod}` : `${mod}`;
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function nowStamp() {
    const d = new Date();
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    const ss = String(d.getSeconds()).padStart(2, '0');
    return `第${state.lair.day}天 · ${hh}:${mm}:${ss}`;
  }

  function rollDie(sides) {
    if (window.crypto && window.crypto.getRandomValues) {
      const arr = new Uint32Array(1);
      window.crypto.getRandomValues(arr);
      return (arr[0] % sides) + 1;
    }
    return Math.floor(Math.random() * sides) + 1;
  }

  function rollDice(count, sides) {
    const rolls = [];
    for (let i = 0; i < count; i++) {
      rolls.push(rollDie(sides));
    }
    return {
      rolls,
      sum: rolls.reduce((a, b) => a + b, 0)
    };
  }

  function rollD20WithMode(mode) {
    if (mode === 'adv') {
      const r1 = rollDie(20);
      const r2 = rollDie(20);
      const kept = Math.max(r1, r2);
      return { kept, rolls: [r1, r2], modeLabel: '优势', rawText: `[${r1}, ${r2}]取高${kept}` };
    }
    if (mode === 'dis') {
      const r1 = rollDie(20);
      const r2 = rollDie(20);
      const kept = Math.min(r1, r2);
      return { kept, rolls: [r1, r2], modeLabel: '劣势', rawText: `[${r1}, ${r2}]取低${kept}` };
    }
    const r1 = rollDie(20);
    return { kept: r1, rolls: [r1], modeLabel: '平投', rawText: `[${r1}]` };
  }

  // ==================== STATE PERSISTENCE ====================
  function loadState() {
    const fallback = window.createInitialState();
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || !parsed.character || !parsed.lair) {
        return fallback;
      }
      return {
        ...fallback,
        ...parsed,
        character: {
          ...fallback.character,
          ...parsed.character,
          resources: {
            ...fallback.character.resources,
            ...(parsed.character.resources || {}),
            breaths: {
              ...fallback.character.resources.breaths,
              ...((parsed.character.resources && parsed.character.resources.breaths) || {})
            }
          }
        },
        diceSettings: {
          ...fallback.diceSettings,
          ...(parsed.diceSettings || {})
        },
        lair: {
          ...fallback.lair,
          ...(parsed.lair || {})
        },
        ui: {
          ...fallback.ui,
          ...(parsed.ui || {}),
          openSpellSchools: {
            ...fallback.ui.openSpellSchools,
            ...((parsed.ui && parsed.ui.openSpellSchools) || {})
          }
        },
        strategicMap: {
          ...fallback.strategicMap,
          ...(parsed.strategicMap || {}),
          layers: {
            continent: {
              ...fallback.strategicMap.layers.continent,
              ...((parsed.strategicMap && parsed.strategicMap.layers && parsed.strategicMap.layers.continent) || {}),
              token: {
                ...fallback.strategicMap.layers.continent.token,
                ...((parsed.strategicMap && parsed.strategicMap.layers && parsed.strategicMap.layers.continent && parsed.strategicMap.layers.continent.token) || {})
              },
              landmarkNotes: {
                ...((parsed.strategicMap && parsed.strategicMap.layers && parsed.strategicMap.layers.continent && parsed.strategicMap.layers.continent.landmarkNotes) || {})
              }
            },
            local: {
              ...fallback.strategicMap.layers.local,
              ...((parsed.strategicMap && parsed.strategicMap.layers && parsed.strategicMap.layers.local) || {}),
              token: {
                ...fallback.strategicMap.layers.local.token,
                ...((parsed.strategicMap && parsed.strategicMap.layers && parsed.strategicMap.layers.local && parsed.strategicMap.layers.local.token) || {})
              },
              landmarkNotes: {
                ...((parsed.strategicMap && parsed.strategicMap.layers && parsed.strategicMap.layers.local && parsed.strategicMap.layers.local.landmarkNotes) || {})
              }
            }
          }
        }
      };
    } catch (err) {
      console.warn('存档解析失败，已回退初始存档:', err);
      return fallback;
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      console.warn('保存存档至 localStorage 失败:', err);
    }
  }

  function captureUndo() {
    undoSnapshot = deepClone(state);
  }

  function showToast(message, allowUndo = false) {
    const bar = document.getElementById('toast-bar');
    const msgEl = document.getElementById('toast-msg');
    const undoBtn = document.getElementById('toast-undo-btn');
    if (!bar || !msgEl || !undoBtn) return;

    msgEl.textContent = message;
    undoBtn.hidden = !(allowUndo && undoSnapshot);
    bar.classList.add('visible');

    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      bar.classList.remove('visible');
    }, allowUndo ? 6000 : 2800);
  }

  async function copyToClipboard(text) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (_) {
      // Fallback below
    }
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch (_) {
      ok = false;
    }
    document.body.removeChild(ta);
    return ok;
  }

  function pushRollRecord(entry) {
    const record = {
      id: 'roll-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7),
      time: nowStamp(),
      ...entry
    };
    state.rollHistory.unshift(record);
    if (state.rollHistory.length > 35) {
      state.rollHistory = state.rollHistory.slice(0, 35);
    }
    saveState();
    return record;
  }

  // ==================== RENDERERS ====================
  function renderAll() {
    document.body.setAttribute('data-head', state.activeHead);

    // Header
    const profile = window.HEAD_PROFILES[state.activeHead] || window.HEAD_PROFILES.black;
    const headStatusEl = document.getElementById('header-head-status');
    const dayEl = document.getElementById('header-day-text');
    const timeEl = document.getElementById('header-time-text');
    if (headStatusEl) {
      const rageSuffix = state.character.raging ? ' · 狂暴中' : '';
      headStatusEl.textContent = `${profile.shortLabel}主导 (${profile.classLabel})${rageSuffix}`;
    }
    if (dayEl) dayEl.textContent = `第 ${state.lair.day} 天`;
    if (timeEl) timeEl.textContent = state.lair.timeOfDay || '傍晚 17:30';

    // Nav tabs
    document.querySelectorAll('.nav-tab').forEach((btn) => {
      const isActive = btn.dataset.tab === state.activeTab;
      btn.classList.toggle('active', isActive);
      if (isActive) btn.setAttribute('aria-current', 'page');
      else btn.removeAttribute('aria-current');
    });

    document.querySelectorAll('.tab-panel').forEach((sec) => {
      sec.classList.toggle('active', sec.id === `tab-${state.activeTab}`);
    });

    renderTabPanel();
    renderTabDice();
    renderTabLair();
    renderTabSpells();
    if (window.MorvexMap && typeof window.MorvexMap.render === 'function') {
      window.MorvexMap.render();
    }
  }

  function renderTabPanel() {
    const container = document.getElementById('tab-panel');
    if (!container) return;

    const c = state.character;
    const res = c.resources;
    const profile = window.HEAD_PROFILES[state.activeHead] || window.HEAD_PROFILES.black;
    const hpPct = clamp(Math.round((c.hp / c.maxHp) * 100), 0, 100);
    const hpBarColor = hpPct > 55 ? 'var(--dragon-black)' : hpPct > 25 ? 'var(--hoard-gold)' : 'var(--dragon-red)';

    let pipsHtml = '';
    for (let i = 0; i < res.energy.max; i++) {
      pipsHtml += `<span class="energy-pip ${i < res.energy.current ? 'filled' : ''}"></span>`;
    }

    const abilitiesHtml = c.stats
      .map(
        (s) => `
        <button type="button" class="ability-box" id="btn-ability-${s.key}" data-action="roll-ability" data-ability="${s.key}" title="点击进行${s.label}检定">
          <span class="ability-name">${s.label}</span>
          <span class="ability-mod">${formatMod(s.mod)}</span>
          <span class="ability-score">${s.score}</span>
        </button>`
      )
      .join('');

    const featuresHtml = profile.features
      .map(
        (f) => `
        <div class="feature-item">
          <div class="feature-item-top">
            <span class="feature-item-title">${escapeHtml(f.title)}</span>
            <span class="feature-item-tag">${escapeHtml(f.tag)}</span>
          </div>
          <p class="feature-item-desc">${escapeHtml(f.desc)}</p>
        </div>`
      )
      .join('');

    let headQuickReactionHtml = '';
    if (state.activeHead === 'blue') {
      headQuickReactionHtml = `
        <div style="margin-top:9px;">
          <button type="button" class="btn-roll-primary blue-theme" id="btn-quick-wrath-storm" data-action="trigger-wrath-storm">
            <span>⚡ 反应：风暴之怒（2d8 雷电 · 敏DC 14）</span>
            <span class="roll-formula-tag">余 ${res.wrathOfStorm.current}/${res.wrathOfStorm.max}</span>
          </button>
        </div>`;
    } else if (state.activeHead === 'green') {
      const sporeDice = c.tempHp > 0 && c.symbioticActive ? '2d4' : '1d4';
      headQuickReactionHtml = `
        <div style="margin-top:9px;">
          <button type="button" class="btn-roll-primary purple-theme" id="btn-quick-halo-spores" data-action="trigger-halo-spores">
            <span>🍄 反应：孢子光环（${sporeDice} 暗蚀 · 体DC 14）</span>
            <span class="roll-formula-tag">${c.tempHp > 0 && c.symbioticActive ? '共生翻倍' : '常规10尺'}</span>
          </button>
        </div>`;
    }

    const rageWarningHtml =
      state.activeHead === 'black' || c.raging
        ? `
        <div class="rage-banner" id="black-dragon-rage-banner">
          <div class="rage-banner-text">
            ⚠️ 狂暴 / 禁用施法：左黑龙主导近战压制，开启狂暴期间禁用一切施法与专注！
          </div>
          <button type="button" class="rage-toggle-btn ${c.raging ? 'on' : ''}" id="btn-panel-rage-toggle" data-action="toggle-rage">
            ${c.raging ? '🔥 狂暴中' : '开启狂暴'}
          </button>
        </div>`
        : '';

    const breaths = res.breaths;

    container.innerHTML = `
      <!-- Top Vitals Card -->
      <article class="card card-accent">
        <div class="hero-identity">
          <div>
            <h2 class="hero-name">${escapeHtml(c.name)}</h2>
            <div class="hero-meta">${escapeHtml(c.subtitle)}</div>
          </div>
          <button type="button" class="xp-pill" id="btn-edit-xp" data-action="open-xp-modal" title="点击增减经验值">
            XP ${c.xp} / ${c.nextXp}
          </button>
        </div>

        <div class="vitals-stack">
          <!-- True HP -->
          <div class="vital-block">
            <div class="vital-top">
              <span class="vital-label">❤️ 生命值 HP</span>
              <span class="vital-value hp-color" id="display-hp">${c.hp} / ${c.maxHp}</span>
            </div>
            <div class="bar-track" aria-hidden="true">
              <div class="bar-fill" style="width:${hpPct}%; background:${hpBarColor};"></div>
            </div>
            <div class="stepper-row">
              <button type="button" class="btn-step minus" id="hp-minus-5" data-action="mod-hp" data-delta="-5">-5</button>
              <button type="button" class="btn-step minus" id="hp-minus-1" data-action="mod-hp" data-delta="-1">-1</button>
              <button type="button" class="btn-step plus" id="hp-plus-1" data-action="mod-hp" data-delta="1">+1</button>
              <button type="button" class="btn-step plus" id="hp-plus-5" data-action="mod-hp" data-delta="5">+5</button>
            </div>
          </div>

          <!-- Temp HP -->
          <div class="vital-block">
            <div class="vital-top">
              <span class="vital-label">
                🛡️ 临时 HP
                ${c.tempHp > 0 && c.symbioticActive ? '<span class="section-tag" style="color:var(--dragon-green);border-color:rgba(168,85,247,0.4);">孢子共生中</span>' : ''}
              </span>
              <span class="vital-value temphp-color" id="display-temp-hp">+${c.tempHp}</span>
            </div>
            <div class="stepper-row">
              <button type="button" class="btn-step minus" id="temphp-minus-5" data-action="mod-temphp" data-delta="-5">-5</button>
              <button type="button" class="btn-step minus" id="temphp-minus-1" data-action="mod-temphp" data-delta="-1">-1</button>
              <button type="button" class="btn-step plus" id="temphp-plus-1" data-action="mod-temphp" data-delta="1">+1</button>
              <button type="button" class="btn-step plus" id="temphp-plus-5" data-action="mod-temphp" data-delta="5">+5</button>
            </div>
          </div>

          <!-- AC & Shared Energy Pool -->
          <div class="vitals-duo">
            <div class="vital-block">
              <div class="vital-top" style="margin-bottom:2px;">
                <span class="vital-label">❄️ 护甲 AC</span>
                <span class="vital-value ac-color" id="display-ac">${c.ac}</span>
              </div>
              <div style="font-size:0.7rem;color:var(--text-muted);">${escapeHtml(c.acNote)}</div>
              <div class="duo-controls">
                <button type="button" class="btn-step" id="ac-minus-1" data-action="mod-ac" data-delta="-1">-1</button>
                <button type="button" class="btn-step" id="ac-plus-1" data-action="mod-ac" data-delta="1">+1</button>
              </div>
            </div>

            <div class="vital-block">
              <div class="vital-top" style="margin-bottom:2px;">
                <span class="vital-label">💎 共享精力池</span>
                <span class="vital-value energy-color" id="display-energy">${res.energy.current}/${res.energy.max}</span>
              </div>
              <div class="energy-pips" aria-hidden="true">${pipsHtml}</div>
              <div class="duo-controls">
                <button type="button" class="btn-step minus" id="energy-minus-1" data-action="mod-resource" data-res="energy" data-delta="-1">-1</button>
                <button type="button" class="btn-step plus" id="energy-plus-1" data-action="mod-resource" data-res="energy" data-delta="1">+1</button>
              </div>
            </div>
          </div>
        </div>

        <!-- Combat Quick Metrics -->
        <div class="stats-strip">
          <div class="stat-chip"><span class="stat-chip-k">移速</span><span class="stat-chip-v">${c.speed} 尺</span></div>
          <div class="stat-chip"><span class="stat-chip-k">先攻(警觉)</span><span class="stat-chip-v">+${c.initiativeBonus}</span></div>
          <div class="stat-chip"><span class="stat-chip-k">熟练加值</span><span class="stat-chip-v">+${c.profBonus}</span></div>
          <div class="stat-chip"><span class="stat-chip-k">生命骰</span><span class="stat-chip-v" id="display-hitdice">${c.hitDice}/${c.maxHitDice}</span></div>
        </div>

        <!-- Six Ability Scores (Tap to Roll Check) -->
        <div class="abilities-grid" aria-label="六维属性（点击可直接投掷检定）">
          ${abilitiesHtml}
        </div>
      </article>

      <!-- Three Heads Dominance Switcher -->
      <article class="card">
        <div class="section-header">
          <h2 class="section-title">🐉 三首主导权切换</h2>
          <span class="section-tag" style="color:var(--accent);">${escapeHtml(profile.shortLabel)}主导</span>
        </div>

        <div class="heads-switcher" role="tablist" aria-label="三首主导权">
          <button type="button" class="head-btn ${state.activeHead === 'black' ? 'active' : ''}" id="head-switch-black" data-action="switch-head" data-target-head="black">
            <span class="head-icon">🧪</span>
            <span class="head-title">左黑龙</span>
            <span class="head-class">野蛮人</span>
          </button>
          <button type="button" class="head-btn ${state.activeHead === 'blue' ? 'active' : ''}" id="head-switch-blue" data-action="switch-head" data-target-head="blue">
            <span class="head-icon">⚡</span>
            <span class="head-title">中蓝龙</span>
            <span class="head-class">风暴牧师</span>
          </button>
          <button type="button" class="head-btn ${state.activeHead === 'green' ? 'active' : ''}" id="head-switch-green" data-action="switch-head" data-target-head="green">
            <span class="head-icon">🍄</span>
            <span class="head-title">右绿龙</span>
            <span class="head-class">孢子德鲁伊</span>
          </button>
        </div>

        ${rageWarningHtml}
        ${headQuickReactionHtml}

        <div class="head-features">
          ${featuresHtml}
        </div>
      </article>

      <!-- Quick Rest & Symbiotic One-Tap Actions -->
      <article class="card">
        <div class="section-header">
          <h2 class="section-title">⚡ 核心状态与休整</h2>
          <span class="section-tag">单手快捷触发</span>
        </div>

        <div class="action-trio">
          <button type="button" class="btn-hero-action spore" id="btn-activate-spore" data-action="activate-spore">
            <div>
              <div class="action-main-text" style="color:#e9d5ff;">🍄 开启孢子共生体（+20 临时 HP）</div>
              <div class="action-sub-text">扣 1 次荒野形态 · 自动激活近战 +1d6 暗蚀</div>
            </div>
            <span class="action-badge">余 ${res.wildShape.current}/${res.wildShape.max}</span>
          </button>

          <div class="rest-row-duo">
            <button type="button" class="btn-hero-action short-rest" id="btn-short-rest" data-action="short-rest">
              <div class="action-main-text" style="color:var(--dragon-blue);">⏳ 一键短休</div>
              <div class="action-sub-text">回满三首吐息、毁灭风暴、荒野形态</div>
            </button>

            <button type="button" class="btn-hero-action long-rest" id="btn-long-rest" data-action="long-rest">
              <div class="action-main-text" style="color:var(--hoard-gold);">🌙 一键长休</div>
              <div class="action-sub-text">状态全满 · 天数+1 · 粮水-2 · 倒计时-1</div>
            </button>
          </div>
        </div>
      </article>

      <!-- Core Resources & Attuned Gear Card -->
      <article class="card">
        <div class="section-header">
          <h2 class="section-title">🔥 核心资源与同调武装</h2>
          <button type="button" class="section-tag" id="btn-spend-hitdie" data-action="roll-hit-die" style="color:var(--dragon-black);border-color:rgba(74,222,128,0.35);">
            🎲 生命骰回血 (${c.hitDice}/${c.maxHitDice})
          </button>
        </div>

        <div class="resource-list">
          <div class="resource-tile">
            <div class="resource-head">
              <span class="resource-name">🍄 荒野形态(孢子)</span>
              <span class="resource-count" style="color:var(--dragon-green);">${res.wildShape.current}/${res.wildShape.max}</span>
            </div>
            <div class="mini-stepper">
              <button type="button" class="mini-btn" data-action="mod-resource" data-res="wildShape" data-delta="-1">-1</button>
              <button type="button" class="mini-btn" data-action="mod-resource" data-res="wildShape" data-delta="1">+1</button>
            </div>
          </div>

          <div class="resource-tile">
            <div class="resource-head">
              <span class="resource-name">⚡ 毁灭风暴(满伤)</span>
              <span class="resource-count" style="color:var(--dragon-blue);">${res.destructiveWrath.current}/${res.destructiveWrath.max}</span>
            </div>
            <div class="mini-stepper">
              <button type="button" class="mini-btn" data-action="mod-resource" data-res="destructiveWrath" data-delta="-1">-1</button>
              <button type="button" class="mini-btn" data-action="mod-resource" data-res="destructiveWrath" data-delta="1">+1</button>
            </div>
          </div>

          <div class="resource-tile">
            <div class="resource-head">
              <span class="resource-name">🌩️ 风暴之怒(反应)</span>
              <span class="resource-count" style="color:var(--dragon-blue);">${res.wrathOfStorm.current}/${res.wrathOfStorm.max}</span>
            </div>
            <div class="mini-stepper">
              <button type="button" class="mini-btn" data-action="mod-resource" data-res="wrathOfStorm" data-delta="-1">-1</button>
              <button type="button" class="mini-btn" data-action="mod-resource" data-res="wrathOfStorm" data-delta="1">+1</button>
            </div>
          </div>

          <div class="resource-tile">
            <div class="resource-head">
              <span class="resource-name">❤️ 生命骰 (d10+2)</span>
              <span class="resource-count" style="color:var(--dragon-red);">${c.hitDice}/${c.maxHitDice}</span>
            </div>
            <div class="mini-stepper">
              <button type="button" class="mini-btn" data-action="mod-hitdice" data-delta="-1">-1</button>
              <button type="button" class="mini-btn" data-action="mod-hitdice" data-delta="1">+1</button>
            </div>
          </div>

          <div class="resource-tile full-span">
            <div class="resource-head">
              <span class="resource-name">🐉 三首吐息 (3d10 / 共鸣6d10 · DC 13 · 0反噬)</span>
              <button type="button" class="section-tag" id="btn-panel-breath-recharge" data-action="roll-breath-recharge" style="color:var(--hoard-gold);border-color:rgba(251,191,36,0.4);">
                🎲 战场充能 6 (1d6)
              </button>
            </div>
            <div class="breaths-row">
              <button type="button" class="breath-pill-btn ${breaths.acid.current > 0 ? 'ready' : ''}" id="pill-breath-acid" data-action="toggle-breath-ready" data-breath="acid">
                <span style="font-weight:700;font-size:0.78rem;">左黑·强酸</span>
                <span style="font-family:var(--font-mono);font-size:0.75rem;">${breaths.acid.current}/${breaths.acid.max}</span>
              </button>
              <button type="button" class="breath-pill-btn ${breaths.lightning.current > 0 ? 'ready' : ''}" id="pill-breath-lightning" data-action="toggle-breath-ready" data-breath="lightning">
                <span style="font-weight:700;font-size:0.78rem;">中蓝·闪电</span>
                <span style="font-family:var(--font-mono);font-size:0.75rem;">${breaths.lightning.current}/${breaths.lightning.max}</span>
              </button>
              <button type="button" class="breath-pill-btn ${breaths.poison.current > 0 ? 'ready' : ''}" id="pill-breath-poison" data-action="toggle-breath-ready" data-breath="poison">
                <span style="font-weight:700;font-size:0.78rem;">右绿·剧毒</span>
                <span style="font-family:var(--font-mono);font-size:0.75rem;">${breaths.poison.current}/${breaths.poison.max}</span>
              </button>
            </div>
          </div>
        </div>

        <div class="equip-list" style="margin-top:10px;">
          <div class="equip-row">
            <span>🪄 已同调【战争法师短杖 +1】</span>
            <span style="font-family:var(--font-mono);color:var(--dragon-blue);font-weight:700;">法术 +7 (无视半掩护) / DC 14</span>
          </div>
          <div class="equip-row">
            <span>🦴 魔法天然武器（爪/咬）</span>
            <span style="font-family:var(--font-mono);color:var(--dragon-black);font-weight:700;">命中 +6 / 1d6+3+1元素</span>
          </div>
        </div>
      </article>
    `;
  }

  function renderTabDice() {
    const container = document.getElementById('tab-dice');
    if (!container) return;

    const ds = state.diceSettings;
    const res = state.character.resources;
    const breaths = res.breaths;
    const selectedBreath = breaths[ds.breathType] || breaths.acid;
    const breathThemeClass =
      ds.breathType === 'lightning' ? 'blue-theme' : ds.breathType === 'poison' ? 'purple-theme' : 'black-theme';

    const resPair = ds.resonancePair || 'acid_lightning';
    const pairHasBlue = resPair === 'acid_lightning' || resPair === 'lightning_poison';
    const pairPartnerLabel =
      resPair === 'acid_lightning' ? '3d10酸' : resPair === 'lightning_poison' ? '3d10毒' : '';

    const historyHtml = state.rollHistory
      .map(
        (item, idx) => `
        <div class="history-item ${idx === 0 ? 'latest' : ''}">
          <div class="history-top">
            <span class="history-title" style="color:${escapeHtml(item.accent || 'var(--text-primary)')};">${escapeHtml(item.title)}</span>
            <span class="history-total">${escapeHtml(item.total)}</span>
          </div>
          <div class="history-detail">${escapeHtml(item.detail)}</div>
          <div class="history-footer">
            <span class="history-time">${escapeHtml(item.time)}</span>
            <button type="button" class="btn-copy-report" id="btn-copy-roll-${idx}" data-action="copy-roll-report" data-roll-id="${escapeHtml(item.id)}">
              📋 一键复制战报
            </button>
          </div>
        </div>`
      )
      .join('');

    container.innerHTML = `
      <!-- Global Modifiers Bar -->
      <article class="card">
        <div class="global-roll-bar">
          <button type="button" class="toggle-chip ${ds.guidance ? 'active-blue' : ''}" id="toggle-guidance" data-action="toggle-dice-setting" data-key="guidance">
            ✨ 神导术 +1d4
          </button>
          <div class="mode-segmented" role="group" aria-label="优势与劣势切换">
            <button type="button" class="mode-btn ${ds.rollMode === 'adv' ? 'active' : ''}" id="mode-adv" data-action="set-roll-mode" data-mode="adv">优势</button>
            <button type="button" class="mode-btn ${ds.rollMode === 'normal' ? 'active' : ''}" id="mode-normal" data-action="set-roll-mode" data-mode="normal">正常</button>
            <button type="button" class="mode-btn ${ds.rollMode === 'dis' ? 'active' : ''}" id="mode-dis" data-action="set-roll-mode" data-mode="dis">劣势</button>
          </div>
        </div>
      </article>

      <!-- Left Black Dragon: Extra Attack x2 -->
      <article class="card">
        <div class="section-header">
          <h2 class="section-title">🧪 左黑龙 · 额外攻击 ×2</h2>
          <span class="section-tag">命中 +6 · 1d6+3+1元素</span>
        </div>
        <div class="tactic-switches">
          <button type="button" class="toggle-chip ${ds.meleeRage ? 'active-red' : ''}" id="toggle-melee-rage" data-action="toggle-melee-rage">
            🔥 狂暴 +2
          </button>
          <button type="button" class="toggle-chip ${ds.meleeSpore ? 'active-purple' : ''}" id="toggle-melee-spore" data-action="toggle-dice-setting" data-key="meleeSpore">
            🍄 孢子 +1d6
          </button>
          <button type="button" class="toggle-chip ${ds.meleeReckless ? 'active-green' : ''}" id="toggle-melee-reckless" data-action="toggle-dice-setting" data-key="meleeReckless">
            ⚔️ 鲁莽优势
          </button>
        </div>
        <button type="button" class="btn-roll-primary black-theme" id="btn-roll-extra-attack" data-action="roll-extra-attack">
          <span>⚔️ 发动额外攻击 ×2</span>
          <span class="roll-formula-tag">2连击自动汇总</span>
        </button>
      </article>

      <!-- Three-Headed Breath Attack 3d10 & Dual-Head Resonance 6d10 -->
      <article class="card">
        <div class="section-header">
          <h2 class="section-title">🐉 三首吐息 3d10 · 0反噬</h2>
          <button type="button" class="toggle-chip active-gold" id="btn-breath-recharge" data-action="roll-breath-recharge" style="min-height:34px;padding:0 10px;font-size:0.74rem;">
            🎲 战场充能 6 (1d6)
          </button>
        </div>

        <div class="tactic-switches">
          <button type="button" class="toggle-chip ${ds.breathType === 'acid' ? 'active-green' : ''}" id="breath-sel-acid" data-action="select-breath-type" data-breath="acid">
            强酸 (${breaths.acid.current}/1)
          </button>
          <button type="button" class="toggle-chip ${ds.breathType === 'lightning' ? 'active-blue' : ''}" id="breath-sel-lightning" data-action="select-breath-type" data-breath="lightning">
            闪电 (${breaths.lightning.current}/1)
          </button>
          <button type="button" class="toggle-chip ${ds.breathType === 'poison' ? 'active-purple' : ''}" id="breath-sel-poison" data-action="select-breath-type" data-breath="poison">
            剧毒 (${breaths.poison.current}/1)
          </button>
        </div>

        ${
          ds.breathType === 'lightning'
            ? `<div style="margin-bottom:9px;">
                <button type="button" style="width:100%;" class="toggle-chip ${ds.breathDestructiveWrath ? 'active-gold' : ''}" id="toggle-breath-dw" data-action="toggle-dice-setting" data-key="breathDestructiveWrath">
                  ⚡ 引导神力：毁灭风暴（单发直出满伤 30！余 ${res.destructiveWrath.current}/1）
                </button>
              </div>`
            : ''
        }

        <button type="button" class="btn-roll-primary ${breathThemeClass}" id="btn-roll-breath" data-action="roll-breath">
          <span>🔥 单发【${escapeHtml(selectedBreath.label)}】</span>
          <span class="roll-formula-tag">${ds.breathType === 'lightning' && ds.breathDestructiveWrath ? '⚡满伤 30!' : '3d10'} · ${selectedBreath.save} · 0反噬</span>
        </button>

        <!-- Dual-Head Resonance Breath 6d10 -->
        <div style="margin-top:12px;padding-top:12px;border-top:1px solid var(--border-subtle);">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">
            <span style="font-weight:700;font-size:0.86rem;color:var(--hoard-gold);">⚡ 双首共鸣吐息 6d10（消耗双首吐息）</span>
            <span class="section-tag">DC 13 · 0反噬</span>
          </div>

          <div class="tactic-switches">
            <button type="button" class="toggle-chip ${resPair === 'acid_lightning' ? 'active-blue' : ''}" id="res-pair-acid-lightning" data-action="select-resonance-pair" data-pair="acid_lightning">
              黑+蓝 (酸+雷)
            </button>
            <button type="button" class="toggle-chip ${resPair === 'lightning_poison' ? 'active-blue' : ''}" id="res-pair-lightning-poison" data-action="select-resonance-pair" data-pair="lightning_poison">
              蓝+绿 (雷+毒)
            </button>
            <button type="button" class="toggle-chip ${resPair === 'acid_poison' ? 'active-purple' : ''}" id="res-pair-acid-poison" data-action="select-resonance-pair" data-pair="acid_poison">
              黑+绿 (酸+毒)
            </button>
          </div>

          ${
            pairHasBlue
              ? `<div style="margin-bottom:9px;">
                  <button type="button" style="width:100%;" class="toggle-chip ${ds.resonanceDestructiveWrath ? 'active-gold' : ''}" id="toggle-resonance-dw" data-action="toggle-dice-setting" data-key="resonanceDestructiveWrath">
                    ⚡ 联动毁灭风暴（打满 30 雷伤 + ${pairPartnerLabel}！余 ${res.destructiveWrath.current}/1）
                  </button>
                </div>`
              : ''
          }

          <button type="button" class="btn-roll-primary ${pairHasBlue ? 'blue-theme' : 'purple-theme'}" id="btn-roll-resonance-breath" data-action="roll-resonance-breath">
            <span>🐉🔥 双首共鸣吐息 6d10</span>
            <span class="roll-formula-tag">${pairHasBlue && ds.resonanceDestructiveWrath ? `⚡30雷伤 + ${pairPartnerLabel}` : '3d10 + 3d10 共鸣'}</span>
          </button>
        </div>
      </article>

      <!-- Center Blue Dragon: Storm Spells -->
      <article class="card">
        <div class="section-header">
          <h2 class="section-title">⚡ 中蓝龙 · 风暴轰击</h2>
          <span class="section-tag">豁免 DC 14</span>
        </div>

        <div style="display:grid;grid-template-columns:1.25fr 1fr;gap:6px;">
          <button type="button" class="toggle-chip ${ds.spellDestructiveWrath ? 'active-gold' : ''}" id="toggle-spell-dw" data-action="toggle-dice-setting" data-key="spellDestructiveWrath">
            ⚡ 毁灭风暴满伤 (${res.destructiveWrath.current}/1)
          </button>
          <button type="button" class="toggle-chip ${ds.spellSpendEnergy ? 'active-blue' : ''}" id="toggle-spell-energy" data-action="toggle-dice-setting" data-key="spellSpendEnergy">
            💎 扣1精力 (${res.energy.current}/7)
          </button>
        </div>

        <div class="spell-strike-grid">
          <button type="button" class="btn-roll-primary blue-theme" id="btn-roll-call-lightning" data-action="roll-storm-spell" data-spell="call_lightning">
            <span>🌩️ 3环 · 召雷术</span>
            <span class="roll-formula-tag">${ds.spellDestructiveWrath ? '⚡ 满伤 30 点闪电!' : '3d10 闪电 · 敏DC14'}</span>
          </button>
          <button type="button" class="btn-roll-primary blue-theme" id="btn-roll-shatter" data-action="roll-storm-spell" data-spell="shatter">
            <span>🔊 2环 · 粉碎音波</span>
            <span class="roll-formula-tag">${ds.spellDestructiveWrath ? '⚡ 满伤 24 点雷鸣!' : '3d8 雷鸣 · 体DC14'}</span>
          </button>
        </div>
      </article>

      <!-- Common Skill Checks -->
      <article class="card">
        <div class="section-header">
          <h2 class="section-title">🎯 常用技能检定</h2>
          <button type="button" class="toggle-chip ${ds.perceptionAllSight ? 'active-green' : ''}" id="toggle-perception-allsight" data-action="toggle-dice-setting" data-key="perceptionAllSight" style="min-height:32px;padding:0 9px;font-size:0.72rem;">
            👁️ 三首全视优势 ${ds.perceptionAllSight ? '开' : '关'}
          </button>
        </div>

        <div class="skills-grid">
          <button type="button" class="btn-skill" id="btn-skill-init" data-action="roll-skill" data-skill="init">
            <div><span class="skill-name">⚡ 先攻</span><span class="skill-note">警觉专长 · 免突袭</span></div>
            <span class="skill-mod">+5</span>
          </button>
          <button type="button" class="btn-skill" id="btn-skill-animal" data-action="roll-skill" data-skill="animal">
            <div><span class="skill-name">🐾 驯兽</span><span class="skill-note">统御军团凶兽</span></div>
            <span class="skill-mod">+6</span>
          </button>
          <button type="button" class="btn-skill" id="btn-skill-perception" data-action="roll-skill" data-skill="perception">
            <div><span class="skill-name">👁️ 察觉</span><span class="skill-note">${ds.perceptionAllSight ? '三首全视常驻优势' : '常规检定'}</span></div>
            <span class="skill-mod">+3</span>
          </button>
          <button type="button" class="btn-skill" id="btn-skill-intimidation" data-action="roll-skill" data-skill="intimidation">
            <div><span class="skill-name">🐲 力量威吓</span><span class="skill-note">${state.character.raging ? '狂暴力量优势中' : '真龙威压'}</span></div>
            <span class="skill-mod">+3</span>
          </button>
          <button type="button" class="btn-skill" id="btn-skill-survival" data-action="roll-skill" data-skill="survival">
            <div><span class="skill-name">🧭 生存</span><span class="skill-note">沼泽追踪觅食</span></div>
            <span class="skill-mod">+3</span>
          </button>
          <button type="button" class="btn-skill" id="btn-skill-stealth" data-action="roll-skill" data-skill="stealth">
            <div><span class="skill-name">🌑 隐匿</span><span class="skill-note">小型龙躯潜伏</span></div>
            <span class="skill-mod">+0</span>
          </button>
        </div>
      </article>

      <!-- Custom Polyhedral Dice Bar -->
      <article class="card">
        <div class="section-header">
          <h2 class="section-title">🎲 通用自定义骰盘</h2>
          <button type="button" class="section-tag" id="btn-reset-custom-dice" data-action="reset-custom-dice">
            重置 1d+0
          </button>
        </div>

        <div class="dice-adjust-row">
          <div class="adjust-box">
            <button type="button" class="adjust-btn" data-action="mod-custom-dice" data-field="customCount" data-delta="-1">-</button>
            <span class="adjust-val">骰数: ${ds.customCount}d</span>
            <button type="button" class="adjust-btn" data-action="mod-custom-dice" data-field="customCount" data-delta="1">+</button>
          </div>
          <div class="adjust-box">
            <button type="button" class="adjust-btn" data-action="mod-custom-dice" data-field="customMod" data-delta="-1">-</button>
            <span class="adjust-val">修正: ${formatMod(ds.customMod)}</span>
            <button type="button" class="adjust-btn" data-action="mod-custom-dice" data-field="customMod" data-delta="1">+</button>
          </div>
        </div>

        <div class="dice-poly-grid">
          <button type="button" class="btn-die" id="btn-die-d4" data-action="roll-poly" data-sides="4">${ds.customCount}d4</button>
          <button type="button" class="btn-die" id="btn-die-d6" data-action="roll-poly" data-sides="6">${ds.customCount}d6</button>
          <button type="button" class="btn-die" id="btn-die-d8" data-action="roll-poly" data-sides="8">${ds.customCount}d8</button>
          <button type="button" class="btn-die" id="btn-die-d10" data-action="roll-poly" data-sides="10">${ds.customCount}d10</button>
          <button type="button" class="btn-die" id="btn-die-d12" data-action="roll-poly" data-sides="12">${ds.customCount}d12</button>
          <button type="button" class="btn-die" id="btn-die-d100" data-action="roll-poly" data-sides="100">${ds.customCount}d100</button>
          <button type="button" class="btn-die d20-highlight" id="btn-die-d20" data-action="roll-poly" data-sides="20">🎲 投掷 ${ds.customCount}d20${ds.customMod !== 0 ? formatMod(ds.customMod) : ''}</button>
        </div>
      </article>

      <!-- Roll History & One-Tap Battle Report Copy -->
      <article class="card">
        <div class="section-header">
          <h2 class="section-title">📜 掷骰战报记录</h2>
          <button type="button" class="section-tag" id="btn-clear-history" data-action="clear-roll-history">清空记录</button>
        </div>
        <div class="history-list" id="roll-history-list">
          ${historyHtml || '<div style="font-size:0.8rem;color:var(--text-muted);text-align:center;padding:12px;">暂无掷骰记录</div>'}
        </div>
      </article>
    `;
  }

  function renderTabLair() {
    const container = document.getElementById('tab-lair');
    if (!container) return;

    const lair = state.lair;
    const goldPct = clamp(roundGp((lair.gold / lair.goldTarget) * 100), 0, 100);
    const remainGp = Math.max(0, roundGp(lair.goldTarget - lair.gold));

    const countdownsHtml = lair.countdowns
      .map((cd) => {
        const urgent = cd.remainingDays <= 2;
        const badgeBg = urgent ? 'rgba(248, 113, 113, 0.2)' : 'rgba(255, 255, 255, 0.06)';
        const badgeColor = cd.accent || 'var(--hoard-gold)';
        return `
          <div class="countdown-card">
            <div class="countdown-top">
              <span class="countdown-name" style="color:${escapeHtml(badgeColor)};">⏳ ${escapeHtml(cd.name)}</span>
              <span class="countdown-days" style="background:${badgeBg};color:${escapeHtml(badgeColor)};border:1px solid ${escapeHtml(badgeColor)}55;">
                ${cd.remainingDays <= 0 ? '今日到期!' : `剩余 ${cd.remainingDays} 天`}
              </span>
            </div>
            <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-top:8px;flex-wrap:wrap;">
              <span style="font-size:0.74rem;color:var(--text-secondary);">目标第 ${cd.targetDay} 天 · 当前第 ${lair.day} 天</span>
              <div style="display:flex;gap:5px;flex-shrink:0;">
                <button type="button" class="mini-btn" style="padding:0 9px;min-height:32px;font-size:0.76rem;" data-action="mod-countdown" data-id="${cd.id}" data-delta="-1">-1天</button>
                <button type="button" class="mini-btn" style="padding:0 9px;min-height:32px;font-size:0.76rem;" data-action="mod-countdown" data-id="${cd.id}" data-delta="1">+1天</button>
                ${
                  cd.id === 'victor'
                    ? `<button type="button" class="mini-btn" style="padding:0 9px;min-height:32px;font-size:0.76rem;color:var(--dragon-green);border-color:rgba(168,85,247,0.4);" data-action="renew-victor-repose" title="施放温柔安息刷新防腐10天">+10天防腐</button>`
                    : ''
                }
              </div>
            </div>
          </div>`;
      })
      .join('');

    const legionHtml = state.legion
      .map((unit) => {
        const pct = clamp(Math.round((unit.hp / unit.maxHp) * 100), 0, 100);
        const barColor = pct === 0 ? '#6b7280' : pct > 50 ? unit.accent || 'var(--dragon-black)' : pct > 25 ? 'var(--hoard-gold)' : 'var(--dragon-red)';
        const displayTitle = unit.maxCount > 1 ? `${unit.baseName || unit.name} ×${unit.count}` : unit.name;
        return `
          <div class="legion-card ${unit.hp === 0 ? 'downed' : ''}" id="legion-card-${unit.id}">
            <div class="legion-top">
              <div>
                <span class="legion-name">${escapeHtml(displayTitle)}</span>
                <span style="font-size:0.73rem;color:var(--text-muted);margin-left:5px;">${escapeHtml(unit.title)}</span>
              </div>
              <div class="legion-badges">
                <span class="ac-badge">AC ${unit.ac}</span>
                <span class="cr-badge">${escapeHtml(unit.cr)}</span>
              </div>
            </div>
            <p class="legion-note">${escapeHtml(unit.note)}</p>

            ${
              unit.id === 'kazak'
                ? `<div style="margin-bottom:8px;">
                    <button type="button" class="toggle-chip ${unit.breathReady !== false ? 'active-blue' : ''}" style="min-height:32px;font-size:0.73rem;padding:0 10px;" data-action="toggle-kazak-breath">
                      ⚡ 闪电吐息: ${unit.breathReady !== false ? '1/1 就绪' : '0/1 冷却'}
                    </button>
                  </div>`
                : ''
            }

            ${
              unit.maxCount > 1
                ? `<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:7px;font-size:0.74rem;color:var(--text-secondary);">
                    <span>在编存活数量: <strong style="color:var(--text-primary);font-family:var(--font-mono);">${unit.count} / ${unit.maxCount}</strong></span>
                    <div style="display:flex;gap:5px;">
                      <button type="button" class="mini-btn" style="min-height:28px;padding:0 9px;" data-action="mod-legion-count" data-id="${unit.id}" data-delta="-1">-1名</button>
                      <button type="button" class="mini-btn" style="min-height:28px;padding:0 9px;" data-action="mod-legion-count" data-id="${unit.id}" data-delta="1">+1名</button>
                    </div>
                  </div>`
                : ''
            }

            <div class="legion-hp-row">
              <span style="color:var(--text-secondary);">${unit.maxCount > 1 ? '当前前排个体 HP' : '当前生命 HP'}</span>
              <span style="font-weight:800;color:${unit.hp === 0 ? 'var(--dragon-red)' : 'var(--text-primary)'};">${unit.hp} / ${unit.maxHp}</span>
            </div>
            <div class="bar-track" style="height:7px;margin-bottom:8px;">
              <div class="bar-fill" style="width:${pct}%;background:${barColor};"></div>
            </div>
            <div class="legion-actions">
              <button type="button" class="btn-step minus" data-action="mod-legion-hp" data-id="${unit.id}" data-delta="-5">-5</button>
              <button type="button" class="btn-step minus" data-action="mod-legion-hp" data-id="${unit.id}" data-delta="-1">-1</button>
              <button type="button" class="btn-step plus" data-action="mod-legion-hp" data-id="${unit.id}" data-delta="1">+1</button>
              <button type="button" class="btn-step plus" data-action="mod-legion-hp" data-id="${unit.id}" data-delta="5">+5</button>
              <button type="button" class="btn-step" style="font-size:0.74rem;color:var(--hoard-gold);" data-action="reset-legion-unit" data-id="${unit.id}">满血</button>
            </div>
          </div>`;
      })
      .join('');

    container.innerHTML = `
      <!-- Tier 4 Dragon Hoard -->
      <article class="card">
        <div class="section-header">
          <h2 class="section-title">👑 4 阶魔力龙巢 · 巨龙宝库</h2>
          <span class="section-tag" style="color:var(--hoard-gold);border-color:rgba(251,191,36,0.35);">4 阶已觉醒</span>
        </div>

        <div class="hoard-amount-row">
          <span class="hoard-gp" id="display-hoard-gp">${formatGpFixed(lair.gold)} gp</span>
          <span class="hoard-target">/ ${lair.goldTarget} gp (${goldPct}%)</span>
        </div>

        <div class="bar-track" style="height:11px;">
          <div class="bar-fill" style="width:${goldPct}%;background:linear-gradient(90deg,#d97706,#fbbf24,#fde68a);"></div>
        </div>
        <div style="font-size:0.73rem;color:var(--text-secondary);display:flex;justify-content:space-between;">
          <span>距 5 阶龙巢觉醒还需 <strong style="color:var(--hoard-gold);font-family:var(--font-mono);">${formatGpFixed(remainGp)} gp</strong></span>
        </div>

        <div class="hoard-input-row">
          <input type="number" step="0.01" min="0" inputmode="decimal" class="gold-input" id="hoard-gold-input" placeholder="输入金币数 (如 50)" value="${escapeHtml(pendingGoldInput)}" aria-label="输入增减金币数额" />
          <button type="button" class="btn-gold-op deposit" id="btn-gold-deposit" data-action="apply-gold-input" data-sign="1">+ 存入</button>
          <button type="button" class="btn-gold-op withdraw" id="btn-gold-withdraw" data-action="apply-gold-input" data-sign="-1">- 支取</button>
        </div>

        <div class="gold-quick-row">
          <button type="button" class="mini-btn" style="color:var(--hoard-gold);" data-action="quick-gold" data-delta="10">+10</button>
          <button type="button" class="mini-btn" style="color:var(--hoard-gold);" data-action="quick-gold" data-delta="100">+100</button>
          <button type="button" class="mini-btn" style="color:#fca5a5;" data-action="quick-gold" data-delta="-10">-10</button>
          <button type="button" class="mini-btn" style="color:#fca5a5;" data-action="quick-gold" data-delta="-50">-50</button>
        </div>

        <div class="perks-box">
          <div class="perk-line" style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <span>✦ 五色稳压场：融血检定 +3 且享优势</span>
            <button type="button" class="section-tag" id="btn-roll-blood-fusion" data-action="roll-blood-fusion" style="color:var(--hoard-gold);border-color:rgba(251,191,36,0.4);flex-shrink:0;">🎲 融血检定</button>
          </div>
          <div class="perk-line">✦ 龙巢迷障：方圆 1 里酸雾静电屏蔽</div>
        </div>
      </article>

      <!-- Countdowns & Food/Water Supplies -->
      <article class="card">
        <div class="section-header">
          <h2 class="section-title">📅 关键倒计时与物资</h2>
          <div style="display:flex;align-items:center;gap:5px;">
            <button type="button" class="mini-btn" style="min-height:30px;padding:0 8px;" data-action="mod-day" data-delta="-1">-1天</button>
            <span class="section-tag" style="color:var(--hoard-gold);">第 ${lair.day} 天</span>
            <button type="button" class="mini-btn" style="min-height:30px;padding:0 8px;" data-action="mod-day" data-delta="1">+1天</button>
          </div>
        </div>

        <div class="countdown-grid">
          ${countdownsHtml}
        </div>

        <div class="supplies-grid">
          <div class="resource-tile">
            <div class="resource-head">
              <span class="resource-name">🍖 存粮(份)</span>
              <span class="resource-count" style="color:var(--hoard-gold);" id="display-food">${lair.food}</span>
            </div>
            <div style="font-size:0.7rem;color:var(--dragon-blue);display:flex;align-items:center;justify-content:space-between;">
              <span>含蓝龙肉干: ${lair.blueDragonJerky}份</span>
              <span>
                <button type="button" style="color:var(--text-secondary);padding:0 4px;" data-action="mod-supply" data-key="blueDragonJerky" data-delta="-1">[-]</button>
                <button type="button" style="color:var(--dragon-blue);padding:0 4px;" data-action="mod-supply" data-key="blueDragonJerky" data-delta="1">[+]</button>
              </span>
            </div>
            <div class="mini-stepper">
              <button type="button" class="mini-btn" id="food-minus-1" data-action="mod-supply" data-key="food" data-delta="-1">-1</button>
              <button type="button" class="mini-btn" id="food-plus-1" data-action="mod-supply" data-key="food" data-delta="1">+1</button>
            </div>
          </div>

          <div class="resource-tile">
            <div class="resource-head">
              <span class="resource-name">💧 清水(加仑)</span>
              <span class="resource-count" style="color:var(--dragon-blue);" id="display-water">${lair.water}</span>
            </div>
            <div style="font-size:0.7rem;color:var(--text-muted);">长休每日消耗 2 加仑</div>
            <div class="mini-stepper">
              <button type="button" class="mini-btn" id="water-minus-1" data-action="mod-supply" data-key="water" data-delta="-1">-1</button>
              <button type="button" class="mini-btn" id="water-plus-1" data-action="mod-supply" data-key="water" data-delta="1">+1</button>
            </div>
          </div>
        </div>
      </article>

      <!-- Dragon King Legion Roster -->
      <article class="card">
        <div class="section-header">
          <h2 class="section-title">🛡️ 龙王军团名册 (9 编队)</h2>
          <button type="button" class="toggle-chip active-green" id="btn-legion-full-heal" data-action="legion-full-heal" style="min-height:36px;padding:0 11px;font-size:0.76rem;">
            ✨ 一键全军满血
          </button>
        </div>

        <div class="legion-list">
          ${legionHtml}
        </div>
      </article>
    `;
  }

  function renderSpellSchool(schoolKey) {
    const school = window.SPELLBOOK_DATA[schoolKey];
    if (!school) return '';
    const isOpen = state.ui.openSpellSchools[schoolKey] !== false;
    const castClass = schoolKey === 'blue' ? 'blue' : 'green';
    const icon = schoolKey === 'blue' ? '⚡' : '🍄';

    const tiersHtml = school.tiers
      .filter((t) => spellFilterLevel === 'all' || String(t.level) === String(spellFilterLevel))
      .map((tier) => {
        const cards = tier.spells
          .map(
            (sp) => `
            <div class="spell-card">
              <div class="spell-card-top">
                <div>
                  <div class="spell-name" style="color:${school.accent};">
                    ${escapeHtml(sp.name)}
                    ${sp.domain ? `<span class="section-tag" style="font-size:0.65rem;padding:1px 6px;margin-left:4px;">${escapeHtml(sp.domain)}</span>` : ''}
                  </div>
                  <div class="spell-meta">${escapeHtml(sp.meta)}</div>
                </div>
                <button type="button" class="btn-cast ${castClass}" id="btn-cast-${sp.id}" data-action="cast-spell" data-school="${schoolKey}" data-level="${tier.level}" data-spell-id="${sp.id}" data-spell-name="${escapeHtml(sp.name)}">
                  ${tier.cost > 0 ? '施放 (-1精力)' : '施放 (戏法)'}
                </button>
              </div>
              <p class="spell-desc">${escapeHtml(sp.desc)}</p>
            </div>`
          )
          .join('');
        return `
          <div>
            <div class="spell-tier-title">${escapeHtml(tier.label)}</div>
            <div class="spell-cards">${cards}</div>
          </div>`;
      })
      .join('');

    return `
      <article class="card">
        <button type="button" class="accordion-header" id="accordion-btn-${schoolKey}" data-action="toggle-spell-school" data-school="${schoolKey}" aria-expanded="${isOpen}">
          <div>
            <div style="font-weight:700;font-size:0.92rem;color:${school.accent};">${icon} ${escapeHtml(school.title)}</div>
            <div style="font-size:0.72rem;color:var(--text-secondary);margin-top:2px;">${escapeHtml(school.badge)}</div>
          </div>
          <span style="font-family:var(--font-mono);font-size:0.85rem;color:var(--text-secondary);">${isOpen ? '收起 ▲' : '展开 ▼'}</span>
        </button>
        ${isOpen ? `<div class="accordion-body">${tiersHtml}</div>` : ''}
      </article>`;
  }

  function renderTabSpells() {
    const container = document.getElementById('tab-spells');
    if (!container) return;

    const energy = state.character.resources.energy;

    const invHtml = state.inventory
      .map(
        (item) => `
        <div class="inv-item">
          <div class="inv-info">
            <div class="inv-name" style="color:${escapeHtml(item.accent || 'var(--text-primary)')};">【${escapeHtml(item.name)}】</div>
            <div class="inv-desc">${escapeHtml(item.desc || '')}</div>
          </div>
          <div class="inv-controls">
            <button type="button" class="inv-btn" id="inv-minus-${item.id}" data-action="mod-inventory" data-id="${item.id}" data-delta="-1" aria-label="减少${escapeHtml(item.name)}">-</button>
            <span class="inv-qty" id="inv-qty-${item.id}">${item.qty}</span>
            <button type="button" class="inv-btn" id="inv-plus-${item.id}" data-action="mod-inventory" data-id="${item.id}" data-delta="1" aria-label="增加${escapeHtml(item.name)}">+</button>
          </div>
        </div>`
      )
      .join('');

    const filterLevels = [
      { key: 'all', label: '全部环阶' },
      { key: '0', label: '0环' },
      { key: '1', label: '1环' },
      { key: '2', label: '2环' },
      { key: '3', label: '3环' }
    ];
    const filterHtml = filterLevels
      .map(
        (f) => `
        <button type="button" class="toggle-chip ${String(spellFilterLevel) === f.key ? 'active-blue' : ''}" style="min-height:34px;padding:0 9px;font-size:0.74rem;flex:1;" data-action="filter-spell-level" data-level="${f.key}">
          ${f.label}
        </button>`
      )
      .join('');

    container.innerHTML = `
      <!-- Shared Energy Pool & Spellcasting Bar -->
      <article class="card">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;">
          <div>
            <div style="font-weight:700;font-size:0.94rem;">💎 共享精力池: <span style="font-family:var(--font-mono);color:var(--dragon-blue);font-size:1.15rem;">${energy.current} / ${energy.max}</span></div>
            <div style="font-size:0.73rem;color:var(--text-secondary);margin-top:2px;">战争法师短杖+1 · 法术攻击 +7 (无视半掩护) · 豁免 DC 14</div>
          </div>
          <div style="display:flex;gap:6px;">
            <button type="button" class="inv-btn" data-action="mod-resource" data-res="energy" data-delta="-1">-</button>
            <button type="button" class="inv-btn" data-action="mod-resource" data-res="energy" data-delta="1">+</button>
          </div>
        </div>
        <div style="display:flex;gap:5px;margin-top:10px;">
          ${filterHtml}
        </div>
      </article>

      <!-- Collapsible Spellbooks -->
      ${renderSpellSchool('blue')}
      ${renderSpellSchool('green')}

      <!-- Core Consumables Inventory -->
      <article class="card">
        <div class="section-header">
          <h2 class="section-title">🧪 核心保命消耗品</h2>
          <button type="button" class="section-tag" id="btn-add-custom-item" data-action="open-add-item-modal" style="color:var(--hoard-gold);">+ 新增物品</button>
        </div>
        <div class="inv-list">
          ${invHtml}
        </div>
      </article>

      <!-- DM Status Report & Save Backup Tools -->
      <article class="card">
        <div class="section-header">
          <h2 class="section-title">📤 DM 面板汇报与存档管理</h2>
          <span class="section-tag">实时自动保存</span>
        </div>

        <div class="dm-tools-stack">
          <button type="button" class="btn-dm-copy" id="btn-copy-dm-status" data-action="copy-dm-status">
            📋 一键复制完整状态给 DM
          </button>

          <div class="save-actions-row">
            <button type="button" class="btn-util" id="btn-export-json" data-action="export-json">⬇️ 导出 JSON 存档</button>
            <button type="button" class="btn-util" id="btn-import-json" data-action="open-import-modal">⬆️ 导入 JSON 存档</button>
          </div>

          <button type="button" class="btn-reset-danger" id="btn-reset-day14" data-action="open-reset-modal">
            🔄 重置为第 14 天初始存档
          </button>
        </div>
      </article>
    `;
  }

  // ==================== GAMEPLAY ACTIONS & DICE ENGINE ====================
  function getEffectiveRollMode(forceAdv = false) {
    const globalMode = state.diceSettings.rollMode;
    if (!forceAdv) return globalMode;
    if (globalMode === 'dis') return 'normal'; // D&D 5e advantage + disadvantage cancel out
    return 'adv';
  }

  function handleExtraAttack() {
    const ds = state.diceSettings;
    const hitBonus = state.character.naturalHit; // +6
    const mode = getEffectiveRollMode(ds.meleeReckless);
    const activeTags = [];
    if (ds.meleeReckless) activeTags.push('鲁莽优势');
    if (ds.meleeRage) activeTags.push('狂暴+2');
    if (ds.meleeSpore) activeTags.push('孢子+1d6暗蚀');
    if (!ds.meleeReckless && mode !== 'normal') activeTags.push(mode === 'adv' ? '全局优势' : '全局劣势');

    const strikes = [];
    let totalDamage = 0;

    for (let i = 1; i <= 2; i++) {
      const atk = rollD20WithMode(mode);
      const isCrit = atk.kept === 20;
      const isFumble = atk.kept === 1;
      const attackTotal = atk.kept + hitBonus;

      const baseDiceCount = isCrit ? 2 : 1;
      const wpnRoll = rollDice(baseDiceCount, 6);
      const rageDmg = ds.meleeRage ? 2 : 0;
      const physElemDmg = wpnRoll.sum + 3 + 1 + rageDmg;

      let sporeDmg = 0;
      let sporeText = '';
      if (ds.meleeSpore) {
        const spRoll = rollDice(baseDiceCount, 6);
        sporeDmg = spRoll.sum;
        sporeText = ` + 暗蚀${sporeDmg}[${spRoll.rolls.join('+')}]`;
      }

      const strikeDmg = physElemDmg + sporeDmg;
      totalDamage += strikeDmg;

      const critLabel = isCrit ? '🌟暴击! ' : isFumble ? '💀大失败! ' : '';
      strikes.push({
        idx: i,
        attackTotal,
        isCrit,
        isFumble,
        strikeDmg,
        line: `第${i}击: ${critLabel}命中 ${attackTotal} (${atk.rawText}+6) ➔ 伤害 ${strikeDmg} (爪咬[${wpnRoll.rolls.join('+')}] +3力+1元素${rageDmg ? '+2狂暴' : ''}${sporeText})`
      });
    }

    const tagStr = activeTags.length ? `（${activeTags.join('/')}）` : '';
    const detail = strikes.map((s) => s.line).join(' ｜ ');
    const report = `🎲【莫尔维克斯 · 额外攻击×2】${tagStr} ➔ ${strikes[0].line}；${strikes[1].line} ✦ 两击合计伤害: ${totalDamage}`;

    pushRollRecord({
      title: `⚔️ 左黑龙 · 额外攻击 ×2 ${tagStr}`,
      total: `总伤 ${totalDamage}`,
      accent: '#4ade80',
      detail,
      report
    });
    renderAll();
    showToast(`额外攻击×2 已结算：两击合计 ${totalDamage} 点伤害`);
  }

  function handleBreathAttack() {
    const ds = state.diceSettings;
    const breathKey = ds.breathType;
    const breathObj = state.character.resources.breaths[breathKey];
    if (!breathObj) return;

    if (breathObj.current <= 0) {
      showToast(`⚠️ ${breathObj.label} 次数已耗尽（0/1），可点击【战场充能 6】或短休恢复！`);
      return;
    }

    const useDW = breathKey === 'lightning' && ds.breathDestructiveWrath;
    if (useDW && state.character.resources.destructiveWrath.current <= 0) {
      showToast('⚠️ 毁灭风暴次数已耗尽（0/1），请取消勾选毁灭风暴或短休！');
      return;
    }

    captureUndo();

    // Deduct breath charge (0 HP backlash)
    breathObj.current = Math.max(0, breathObj.current - 1);

    let dmg = 0;
    let diceDetail = '';
    if (useDW) {
      state.character.resources.destructiveWrath.current -= 1;
      dmg = 30;
      diceDetail = '⚡引导神力【毁灭风暴】免掷骰直出满伤 30 (3d10满额)';
    } else {
      const r = rollDice(3, 10);
      dmg = r.sum;
      diceDetail = `3d10 [${r.rolls.join(', ')}] = ${dmg}`;
    }

    const halfDmg = Math.floor(dmg / 2);
    const detail = `${diceDetail} 点${breathObj.element}伤害 ｜ ${breathObj.save}（成功减半 ${halfDmg}）｜ 0 反噬`;
    const report = `🎲【莫尔维克斯 · ${breathObj.label}】${useDW ? '（⚡毁灭风暴满伤！）' : ''}➔ ${dmg} 点${breathObj.element}伤害（${breathObj.save}，减半 ${halfDmg} ｜ 0反噬）`;

    pushRollRecord({
      title: `🐉 ${breathObj.label} (3d10)${useDW ? ' · ⚡满伤!' : ''}`,
      total: `${dmg} ${breathObj.element}`,
      accent: breathObj.color,
      detail,
      report
    });
    renderAll();
    showToast(`${breathObj.label} 轰出 ${dmg} 点${breathObj.element}伤害（0 反噬）`, true);
  }

  function handleBreathRecharge() {
    const breaths = state.character.resources.breaths;
    const selectedKey = state.diceSettings.breathType || 'acid';
    const r = rollDie(6);

    if (r === 6) {
      captureUndo();
      let rechargedLabel = '';
      if (breaths[selectedKey] && breaths[selectedKey].current < breaths[selectedKey].max) {
        breaths[selectedKey].current = breaths[selectedKey].max;
        rechargedLabel = breaths[selectedKey].label;
      } else {
        const order = ['acid', 'lightning', 'poison'];
        const firstEmpty = order.find((k) => breaths[k].current < breaths[k].max);
        if (firstEmpty) {
          breaths[firstEmpty].current = breaths[firstEmpty].max;
          rechargedLabel = breaths[firstEmpty].label;
        }
      }

      const statusNote = rechargedLabel
        ? `🌟充能成功！【${rechargedLabel}】已恢复就绪 (1/1)！`
        : '🌟掷出 6！（当前三首吐息均已处于 1/1 满额就绪状态）';

      pushRollRecord({
        title: '🎲 战场充能 6 (1d6) · 🌟成功!',
        total: '1d6 = 6!',
        accent: '#fbbf24',
        detail: `1d6 = [6] ｜ ${statusNote}`,
        report: `🎲【莫尔维克斯 · 战场充能 6】1d6 = [6] ➔ ${statusNote}`
      });
      renderAll();
      showToast(`🌟 战场充能 1d6 = 6！${rechargedLabel ? `${rechargedLabel}已恢复 1/1` : '全部吐息均已就绪'}`, Boolean(rechargedLabel));
    } else {
      pushRollRecord({
        title: '🎲 战场充能 6 (1d6)',
        total: `1d6 = ${r}`,
        accent: '#a6b0c3',
        detail: `1d6 = [${r}] ｜ 未达 6，吐息暂未充能`,
        report: `🎲【莫尔维克斯 · 战场充能 6】1d6 = [${r}] ➔ 未充能（需掷出 6）`
      });
      renderAll();
      showToast(`战场充能 1d6 = ${r}（未达 6，未充能）`);
    }
  }

  function handleResonanceBreath() {
    const ds = state.diceSettings;
    const breaths = state.character.resources.breaths;
    const pairKey = ds.resonancePair || 'acid_lightning';

    const pairConfigs = {
      acid_lightning: {
        keys: ['acid', 'lightning'],
        label: '左黑+中蓝 (酸雷双首共鸣)',
        hasLightning: true,
        partnerKey: 'acid',
        accent: '#38bdf8',
        saveText: '敏捷豁免 DC 13'
      },
      lightning_poison: {
        keys: ['lightning', 'poison'],
        label: '中蓝+右绿 (雷毒双首共鸣)',
        hasLightning: true,
        partnerKey: 'poison',
        accent: '#38bdf8',
        saveText: '敏/体豁免 DC 13'
      },
      acid_poison: {
        keys: ['acid', 'poison'],
        label: '左黑+右绿 (酸毒双首共鸣)',
        hasLightning: false,
        partnerKey: null,
        accent: '#a855f7',
        saveText: '敏/体豁免 DC 13'
      }
    };

    const cfg = pairConfigs[pairKey] || pairConfigs.acid_lightning;
    const emptyHeads = cfg.keys.filter((k) => breaths[k].current <= 0).map((k) => breaths[k].label);
    if (emptyHeads.length > 0) {
      showToast(`⚠️ 共鸣所需【${emptyHeads.join('、')}】冷却中（0/1），请先战场充能 6 或短休！`);
      return;
    }

    const useDW = cfg.hasLightning && ds.resonanceDestructiveWrath;
    if (useDW && state.character.resources.destructiveWrath.current <= 0) {
      showToast('⚠️ 毁灭风暴次数已耗尽（0/1），请取消勾选毁灭风暴或短休！');
      return;
    }

    captureUndo();

    // Deduct 1 breath charge from each of the two resonating heads (0 HP backlash)
    cfg.keys.forEach((k) => {
      breaths[k].current = Math.max(0, breaths[k].current - 1);
    });

    let totalDmg = 0;
    let breakdown = '';

    if (useDW) {
      state.character.resources.destructiveWrath.current -= 1;
      const lightningDmg = 30; // 3d10 lightning maximized by Destructive Wrath
      const partnerObj = breaths[cfg.partnerKey];
      const partnerRoll = rollDice(3, 10);
      totalDmg = lightningDmg + partnerRoll.sum;
      breakdown = `⚡30 点闪电[毁灭风暴打满!] + ${partnerRoll.sum} 点${partnerObj.element}[3d10: ${partnerRoll.rolls.join(', ')}]`;
    } else {
      const b1 = breaths[cfg.keys[0]];
      const b2 = breaths[cfg.keys[1]];
      const r1 = rollDice(3, 10);
      const r2 = rollDice(3, 10);
      totalDmg = r1.sum + r2.sum;
      breakdown = `${r1.sum} 点${b1.element}[3d10: ${r1.rolls.join(', ')}] + ${r2.sum} 点${b2.element}[3d10: ${r2.rolls.join(', ')}]`;
    }

    const halfDmg = Math.floor(totalDmg / 2);
    const detail = `6d10 双首共鸣 ➔ ${breakdown} = 总计 ${totalDmg} ｜ ${cfg.saveText}（减半 ${halfDmg}）｜ 0 反噬`;
    const report = `🎲【莫尔维克斯 · 双首共鸣吐息 6d10】(${cfg.label}${useDW ? ' / ⚡毁灭风暴满雷30！' : ''}) ➔ 总伤 ${totalDmg}（${breakdown} ｜ ${cfg.saveText}，减半 ${halfDmg} ｜ 0反噬）`;

    pushRollRecord({
      title: `🐉🔥 双首共鸣 6d10 · ${cfg.label}${useDW ? ' (⚡30满雷!)' : ''}`,
      total: `总伤 ${totalDmg}`,
      accent: useDW ? '#fbbf24' : cfg.accent,
      detail,
      report
    });
    renderAll();
    showToast(`双首共鸣吐息轰出 ${totalDmg} 点总伤（${useDW ? '含⚡30满额雷伤 · ' : ''}0 反噬）`, true);
  }

  function handleStormSpell(spellType) {
    if (state.character.raging) {
      showToast('⚠️ 左黑龙正在狂暴中，禁用施法！请先在三首面板或战技栏关闭狂暴。');
      return;
    }

    const ds = state.diceSettings;
    const res = state.character.resources;

    if (ds.spellSpendEnergy && res.energy.current <= 0) {
      showToast('⚠️ 共享精力池已耗尽（0/7），无法扣费施法！');
      return;
    }

    if (ds.spellDestructiveWrath && res.destructiveWrath.current <= 0) {
      showToast('⚠️ 毁灭风暴已耗尽（0/1），请先关闭【毁灭风暴满伤】开关或短休！');
      return;
    }

    captureUndo();

    if (ds.spellSpendEnergy) {
      res.energy.current -= 1;
    }

    const isCallLightning = spellType === 'call_lightning';
    const spellName = isCallLightning ? '3环 · 召雷术' : '2环 · 粉碎音波';
    const dmgType = isCallLightning ? '闪电' : '雷鸣';
    const saveText = isCallLightning ? '敏捷豁免 DC 14' : '体质豁免 DC 14（无机物劣势）';
    const diceCount = 3;
    const diceSides = isCallLightning ? 10 : 8;
    const maxVal = isCallLightning ? 30 : 24;

    let dmg = 0;
    let rollNote = '';
    if (ds.spellDestructiveWrath) {
      res.destructiveWrath.current -= 1;
      dmg = maxVal;
      rollNote = `⚡引导神力【毁灭风暴】直出满伤 ${maxVal}`;
    } else {
      const r = rollDice(diceCount, diceSides);
      dmg = r.sum;
      rollNote = `${diceCount}d${diceSides} [${r.rolls.join(', ')}] = ${dmg}`;
    }

    const halfDmg = Math.floor(dmg / 2);
    const energyNote = ds.spellSpendEnergy ? ` ｜ 精力池 ${res.energy.current}/${res.energy.max}` : ' ｜ 维持呼雷(0精力)';
    const detail = `${rollNote} 点${dmgType}伤害 ｜ ${saveText}（减半 ${halfDmg}）${energyNote}`;
    const report = `🎲【莫尔维克斯 · 中蓝龙】施放【${spellName}】${ds.spellDestructiveWrath ? '（⚡毁灭风暴满伤！）' : ''}➔ ${dmg} 点${dmgType}伤害（${saveText}，减半 ${halfDmg}）${energyNote}`;

    pushRollRecord({
      title: `⚡ ${spellName}${ds.spellDestructiveWrath ? ' · 满伤!' : ''}`,
      total: `${dmg} ${dmgType}`,
      accent: '#38bdf8',
      detail,
      report
    });
    renderAll();
    showToast(`${spellName} 造成 ${dmg} 点${dmgType}伤害！`, true);
  }

  function handleSkillRoll(skillKey) {
    const ds = state.diceSettings;
    const skillMap = {
      init: { name: '先攻检定', mod: 5, forceAdv: false, tag: '警觉专长' },
      animal: { name: '驯兽检定', mod: 6, forceAdv: false, tag: '感知+熟练' },
      perception: { name: '察觉检定', mod: 3, forceAdv: ds.perceptionAllSight, tag: ds.perceptionAllSight ? '三首全视优势' : '感知' },
      intimidation: { name: '力量威吓检定', mod: 3, forceAdv: state.character.raging, tag: state.character.raging ? '狂暴力量优势' : '力量威压' },
      survival: { name: '生存检定', mod: 3, forceAdv: false, tag: '感知' },
      stealth: { name: '隐匿检定', mod: 0, forceAdv: false, tag: '敏捷' }
    };
    const sk = skillMap[skillKey];
    if (!sk) return;

    const mode = getEffectiveRollMode(sk.forceAdv);
    const d20 = rollD20WithMode(mode);
    let total = d20.kept + sk.mod;
    let guidancePart = '';

    if (ds.guidance) {
      const g = rollDie(4);
      total += g;
      guidancePart = ` + 神导术${g}[1d4]`;
    }

    const natNote = d20.kept === 20 ? ' 🌟Nat 20!' : d20.kept === 1 ? ' 💀Nat 1!' : '';
    const detail = `d20(${d20.modeLabel}) ${d20.rawText} ${formatMod(sk.mod)}(${sk.tag})${guidancePart} = ${total}${natNote}`;
    const report = `🎲【莫尔维克斯】${sk.name} ➔ ${total}${natNote}（${d20.rawText}${formatMod(sk.mod)}${guidancePart}）`;

    pushRollRecord({
      title: `🎯 ${sk.name} (${d20.modeLabel})`,
      total: String(total),
      accent: d20.kept === 20 ? '#fbbf24' : d20.kept === 1 ? '#f87171' : '#e0f2fe',
      detail,
      report
    });
    renderAll();
    showToast(`${sk.name}：${total}${natNote}`);
  }

  function handleAbilityRoll(abilityKey) {
    const stat = state.character.stats.find((s) => s.key === abilityKey);
    if (!stat) return;
    const forceAdv = abilityKey === 'str' && state.character.raging;
    const mode = getEffectiveRollMode(forceAdv);
    const d20 = rollD20WithMode(mode);
    let total = d20.kept + stat.mod;
    let guidancePart = '';
    if (state.diceSettings.guidance) {
      const g = rollDie(4);
      total += g;
      guidancePart = ` + 神导术${g}[1d4]`;
    }
    const detail = `d20(${d20.modeLabel}) ${d20.rawText} ${formatMod(stat.mod)}(${stat.label})${guidancePart} = ${total}`;
    const report = `🎲【莫尔维克斯】${stat.label}属性检定 ➔ ${total}（${d20.rawText}${formatMod(stat.mod)}${guidancePart}）`;
    pushRollRecord({
      title: `🦴 ${stat.label}检定`,
      total: String(total),
      accent: 'var(--accent)',
      detail,
      report
    });
    renderAll();
    showToast(`${stat.label}检定结果：${total}（已记入掷骰战报）`);
  }

  function handlePolyRoll(sides) {
    const count = clamp(state.diceSettings.customCount, 1, 20);
    const mod = state.diceSettings.customMod;
    let total = 0;
    let detail = '';
    let formula = `${count}d${sides}${mod !== 0 ? formatMod(mod) : ''}`;

    if (sides === 20 && count === 1 && state.diceSettings.rollMode !== 'normal') {
      const d20 = rollD20WithMode(state.diceSettings.rollMode);
      total = d20.kept + mod;
      detail = `1d20(${d20.modeLabel}) ${d20.rawText}${mod !== 0 ? ' ' + formatMod(mod) : ''} = ${total}`;
      formula = `1d20(${d20.modeLabel})${mod !== 0 ? formatMod(mod) : ''}`;
    } else {
      const r = rollDice(count, sides);
      total = r.sum + mod;
      detail = `${count}d${sides} [${r.rolls.join(', ')}]${mod !== 0 ? ' ' + formatMod(mod) : ''} = ${total}`;
    }

    const report = `🎲【莫尔维克斯】投掷 ${formula} ➔ ${total}（${detail}）`;
    pushRollRecord({
      title: `🎲 自定义投掷 ${formula}`,
      total: String(total),
      accent: '#fbbf24',
      detail,
      report
    });
    renderAll();
    showToast(`投掷 ${formula} = ${total}`);
  }

  function handleActivateSpore() {
    const c = state.character;
    const ws = c.resources.wildShape;
    if (ws.current <= 0) {
      showToast('⚠️ 荒野形态(孢子共生体)次数已耗尽（0/2），请先短休或长休！');
      return;
    }
    captureUndo();
    ws.current -= 1;
    c.tempHp += 20;
    c.symbioticActive = true;
    state.diceSettings.meleeSpore = true;

    pushRollRecord({
      title: '🍄 开启孢子共生体',
      total: `+20 临时HP`,
      accent: '#a855f7',
      detail: `消耗 1 次荒野形态（余 ${ws.current}/${ws.max}）｜ 当前临时 HP: ${c.tempHp} ｜ 近战额外 +1d6 暗蚀已同步勾选`,
      report: `🍄【莫尔维克斯 · 右绿龙】唤醒【孢子共生体】！获得 +20 临时 HP（当前临时 HP ${c.tempHp}），近战附加 +1d6 暗蚀伤害（荒野形态余 ${ws.current}/${ws.max}）`
    });
    renderAll();
    showToast(`已开启孢子共生体：临时 HP +20（当前 ${c.tempHp}），荒野形态余 ${ws.current}/${ws.max}`, true);
  }

  function handleShortRest() {
    captureUndo();
    const res = state.character.resources;
    res.breaths.acid.current = res.breaths.acid.max;
    res.breaths.lightning.current = res.breaths.lightning.max;
    res.breaths.poison.current = res.breaths.poison.max;
    res.destructiveWrath.current = res.destructiveWrath.max;
    res.wildShape.current = res.wildShape.max;

    pushRollRecord({
      title: '⏳ 完成短休',
      total: '吐息&神力回满',
      accent: '#38bdf8',
      detail: '三首吐息（酸/雷/毒 1/1）、毁灭风暴（1/1）、荒野形态（2/2）均已恢复就绪',
      report: `⏳【莫尔维克斯】完成短休：三首吐息(1/1×3)、毁灭风暴(1/1)、荒野形态(2/2)已全部回满 | 当前 HP ${state.character.hp}/${state.character.maxHp}`
    });
    renderAll();
    showToast('短休完成：三首吐息、毁灭风暴、荒野形态已回满！', true);
  }

  function handleLongRest() {
    captureUndo();
    const c = state.character;
    const res = c.resources;
    const lair = state.lair;

    c.hp = c.maxHp;
    c.tempHp = 0;
    c.symbioticActive = false;
    c.raging = false;
    state.diceSettings.meleeRage = false;
    state.diceSettings.meleeSpore = false;

    res.energy.current = res.energy.max;
    res.wildShape.current = res.wildShape.max;
    res.wrathOfStorm.current = res.wrathOfStorm.max;
    res.destructiveWrath.current = res.destructiveWrath.max;
    res.breaths.acid.current = res.breaths.acid.max;
    res.breaths.lightning.current = res.breaths.lightning.max;
    res.breaths.poison.current = res.breaths.poison.max;
    c.hitDice = c.maxHitDice;

    const prevFood = lair.food;
    const prevWater = lair.water;
    lair.day += 1;
    lair.timeOfDay = '清晨 07:00';
    lair.food = Math.max(0, lair.food - 2);
    if (lair.blueDragonJerky > lair.food) {
      lair.blueDragonJerky = lair.food;
    }
    lair.water = Math.max(0, lair.water - 2);

    lair.countdowns.forEach((cd) => {
      cd.remainingDays = Math.max(0, cd.remainingDays - 1);
    });

    const supplyWarn = prevFood < 2 || prevWater < 2 ? '（⚠️注意：粮水库存不足 2 份！）' : '';
    const cdSummary = lair.countdowns.map((cd) => `${cd.name}:余${cd.remainingDays}天`).join('，');

    pushRollRecord({
      title: `🌙 完成长休 · 进入第 ${lair.day} 天`,
      total: `第 ${lair.day} 天`,
      accent: '#fbbf24',
      detail: `HP/精力池(7/7)/风暴之怒(3/3)/生命骰(5/5)/吐息全满 ｜ 食物-2(余${lair.food}) 清水-2(余${lair.water})${supplyWarn} ｜ ${cdSummary}`,
      report: `🌙【莫尔维克斯】完成长休进入第 ${lair.day} 天！全状态&资源回满(HP 44/44, 精力 7/7) | 存粮 ${lair.food}份(-2), 清水 ${lair.water}加仑(-2) | ${cdSummary}`
    });
    renderAll();
    showToast(`长休完成：进入第 ${lair.day} 天，状态回满，粮水 -2，倒计时 -1`, true);
  }

  function handleCastSpellFromBook(schoolKey, level, spellId, spellName) {
    if (state.character.raging) {
      showToast('⚠️ 左黑龙狂暴激活中，狂暴期间无法施展法术！');
      return;
    }
    const lvl = Number(level);
    const energy = state.character.resources.energy;
    if (lvl > 0 && energy.current <= 0) {
      showToast('⚠️ 共享精力池不足（0/7），无法施放环阶法术！');
      return;
    }

    captureUndo();
    if (lvl > 0) {
      energy.current -= 1;
    }

    // Optional automatic dice helper for common combat/heal spells
    let effectSummary = lvl > 0 ? `消耗 1 点共享精力（剩余 ${energy.current}/${energy.max}）` : '0 环戏法（不消耗精力池）';
    let totalBadge = lvl > 0 ? `${lvl}环施法` : '戏法';

    if (spellId === 'healing_word_cleric' || spellId === 'healing_word_druid') {
      const r = rollDie(4);
      const heal = r + 3;
      totalBadge = `治疗 +${heal}`;
      effectSummary = `恢复 1d4+3 = ${heal} [${r}+3] HP ｜ ${effectSummary}`;
    } else if (spellId === 'guiding_bolt') {
      const atk = rollD20WithMode(state.diceSettings.rollMode);
      const dmg = rollDice(4, 6);
      totalBadge = `命中${atk.kept + 7} / ${dmg.sum}伤`;
      effectSummary = `法术攻击 ${atk.rawText}+7 = ${atk.kept + 7}（无视半掩护）｜ 4d6 [${dmg.rolls.join('+')}] = ${dmg.sum} 光耀伤害 ｜ ${effectSummary}`;
    } else if (spellId === 'spiritual_weapon') {
      const atk = rollD20WithMode(state.diceSettings.rollMode);
      const dmg = rollDie(8) + 3;
      totalBadge = `命中${atk.kept + 7} / ${dmg}伤`;
      effectSummary = `灵体武器攻击 ${atk.rawText}+7 = ${atk.kept + 7} ｜ 1d8+3 = ${dmg} 力场伤害 ｜ ${effectSummary}`;
    } else if (spellId === 'sacred_flame') {
      const dmg = rollDice(2, 8);
      totalBadge = `${dmg.sum} 光耀`;
      effectSummary = `2d8 [${dmg.rolls.join('+')}] = ${dmg.sum} 光耀伤害（敏DC 14 无视掩护）｜ ${effectSummary}`;
    } else if (spellId === 'chill_touch') {
      const atk = rollD20WithMode(state.diceSettings.rollMode);
      const dmg = rollDice(2, 8);
      totalBadge = `命中${atk.kept + 7} / ${dmg.sum}暗蚀`;
      effectSummary = `法术攻击 ${atk.rawText}+7 = ${atk.kept + 7} ｜ 2d8 [${dmg.rolls.join('+')}] = ${dmg.sum} 暗蚀且禁回血 ｜ ${effectSummary}`;
    } else if (spellId === 'thorn_whip') {
      const atk = rollD20WithMode(state.diceSettings.rollMode);
      const dmg = rollDice(2, 6);
      totalBadge = `命中${atk.kept + 7} / ${dmg.sum}穿刺`;
      effectSummary = `近战法术攻击 ${atk.rawText}+7 = ${atk.kept + 7} ｜ 2d6 [${dmg.rolls.join('+')}] = ${dmg.sum} 穿刺并拉近10尺 ｜ ${effectSummary}`;
    } else if (spellId === 'thunderwave') {
      const dmg = rollDice(2, 8);
      totalBadge = `${dmg.sum} 雷鸣`;
      effectSummary = `2d8 [${dmg.rolls.join('+')}] = ${dmg.sum} 雷鸣伤害并推离10尺（体DC 14）｜ ${effectSummary}`;
    } else if (spellId === 'moonbeam') {
      const dmg = rollDice(2, 10);
      totalBadge = `${dmg.sum} 光耀`;
      effectSummary = `2d10 [${dmg.rolls.join('+')}] = ${dmg.sum} 光耀伤害（体DC 14）｜ ${effectSummary}`;
    }

    const headLabel = schoolKey === 'blue' ? '中蓝龙' : '右绿龙';
    const accent = schoolKey === 'blue' ? '#38bdf8' : '#a855f7';

    pushRollRecord({
      title: `✨ ${headLabel}施放【${spellName}】`,
      total: totalBadge,
      accent,
      detail: effectSummary,
      report: `✨【莫尔维克斯 · ${headLabel}】施放【${spellName}】➔ ${effectSummary}`
    });
    renderAll();
    showToast(`已施放【${spellName}】${lvl > 0 ? `（精力池 ${energy.current}/${energy.max}）` : '（0耗戏法）'}`, lvl > 0);
  }

  function buildDmStatusReport() {
    const c = state.character;
    const res = c.resources;
    const lair = state.lair;
    const headProfile = window.HEAD_PROFILES[state.activeHead] || window.HEAD_PROFILES.black;
    const breathsText = `酸${res.breaths.acid.current}/1 雷${res.breaths.lightning.current}/1 毒${res.breaths.poison.current}/1`;
    const cdText = lair.countdowns.map((cd) => `${cd.name}(目标第${cd.targetDay}天/余${cd.remainingDays}天)`).join('；');
    const invText = state.inventory
      .filter((i) => i.qty > 0)
      .map((i) => `${i.name}×${i.qty}`)
      .join('、');
    const legionText = state.legion
      .map((u) => {
        const nameStr = u.maxCount > 1 ? `${u.baseName || u.name}×${u.count}` : u.name;
        return `${nameStr}(HP ${u.hp}/${u.maxHp}, AC${u.ac})`;
      })
      .join(' | ');

    return [
      `══ 莫尔维克斯的五色龙巢 · 状态汇报 ══`,
      `【时间】第 ${lair.day} 天 (${lair.timeOfDay}) | 4阶觉醒龙巢`,
      `【本体】${c.name} (${c.subtitle}) | XP ${c.xp}/${c.nextXp}`,
      `【状态】HP ${c.hp}/${c.maxHp} | 临时HP ${c.tempHp}${c.symbioticActive ? '(孢子共生)' : ''} | AC ${c.ac} | 先攻 +${c.initiativeBonus} | 主导: ${headProfile.shortLabel}${c.raging ? '(狂暴中)' : ''}`,
      `【资源】共享精力 ${res.energy.current}/${res.energy.max} | 荒野形态 ${res.wildShape.current}/${res.wildShape.max} | 风暴之怒 ${res.wrathOfStorm.current}/${res.wrathOfStorm.max} | 毁灭风暴 ${res.destructiveWrath.current}/${res.destructiveWrath.max} | 吐息(${breathsText}) | 生命骰 ${c.hitDice}/${c.maxHitDice}`,
      `【龙巢】宝库 ${formatGpFixed(lair.gold)}/${lair.goldTarget} gp | 存粮 ${lair.food}份(蓝龙肉干${lair.blueDragonJerky}份) | 清水 ${lair.water}加仑`,
      `【倒计时】${cdText}`,
      `【消耗品】${invText || '无'}`,
      `【龙王军团】${legionText}`
    ].join('\n');
  }

  // ==================== MODALS ====================
  function openModal(innerHtml) {
    const backdrop = document.getElementById('modal-backdrop');
    const sheet = document.getElementById('modal-sheet');
    if (!backdrop || !sheet) return;
    sheet.innerHTML = innerHtml;
    backdrop.classList.add('open');
  }

  function closeModal() {
    const backdrop = document.getElementById('modal-backdrop');
    if (backdrop) backdrop.classList.remove('open');
  }

  // ==================== EVENT DELEGATION ====================
  document.addEventListener('input', (e) => {
    if (e.target && e.target.id === 'hoard-gold-input') {
      pendingGoldInput = e.target.value;
    }
  });

  document.addEventListener('click', async (e) => {
    // Bottom nav tab switching
    const navBtn = e.target.closest('.nav-tab');
    if (navBtn && navBtn.dataset.tab) {
      state.activeTab = navBtn.dataset.tab;
      saveState();
      renderAll();
      window.scrollTo({ top: 0, behavior: 'instant' });
      return;
    }

    // Undo button
    if (e.target.id === 'toast-undo-btn') {
      if (undoSnapshot) {
        state = deepClone(undoSnapshot);
        undoSnapshot = null;
        saveState();
        renderAll();
        showToast('↩️ 已撤销上一步操作');
      }
      return;
    }

    // Close modal if clicking backdrop directly
    if (e.target.id === 'modal-backdrop') {
      closeModal();
      return;
    }

    const actionEl = e.target.closest('[data-action]');
    if (!actionEl) return;

    const action = actionEl.dataset.action;

    switch (action) {
      case 'mod-hp': {
        const delta = Number(actionEl.dataset.delta);
        state.character.hp = clamp(state.character.hp + delta, 0, state.character.maxHp);
        saveState();
        renderAll();
        break;
      }

      case 'mod-temphp': {
        const delta = Number(actionEl.dataset.delta);
        state.character.tempHp = Math.max(0, state.character.tempHp + delta);
        if (state.character.tempHp === 0 && state.character.symbioticActive) {
          state.character.symbioticActive = false;
          state.diceSettings.meleeSpore = false;
          showToast('临时 HP 归零，孢子共生体已解除');
        }
        saveState();
        renderAll();
        break;
      }

      case 'mod-ac': {
        const delta = Number(actionEl.dataset.delta);
        state.character.ac = clamp(state.character.ac + delta, 1, 35);
        saveState();
        renderAll();
        break;
      }

      case 'mod-resource': {
        const key = actionEl.dataset.res;
        const delta = Number(actionEl.dataset.delta);
        const obj = state.character.resources[key];
        if (obj) {
          obj.current = clamp(obj.current + delta, 0, obj.max);
          saveState();
          renderAll();
        }
        break;
      }

      case 'mod-hitdice': {
        const delta = Number(actionEl.dataset.delta);
        state.character.hitDice = clamp(state.character.hitDice + delta, 0, state.character.maxHitDice);
        saveState();
        renderAll();
        break;
      }

      case 'roll-hit-die': {
        if (state.character.hitDice <= 0) {
          showToast('⚠️ 生命骰已耗尽（0/5），长休可恢复！');
          return;
        }
        captureUndo();
        state.character.hitDice -= 1;
        const r = rollDie(10);
        const heal = r + 2; // CON +2
        const before = state.character.hp;
        state.character.hp = clamp(state.character.hp + heal, 0, state.character.maxHp);
        pushRollRecord({
          title: '❤️ 消耗生命骰疗伤',
          total: `+${heal} HP`,
          accent: '#f87171',
          detail: `1d10[${r}] + 2(体质) = ${heal} ｜ HP ${before} ➔ ${state.character.hp}/${state.character.maxHp} ｜ 生命骰余 ${state.character.hitDice}/${state.character.maxHitDice}`,
          report: `❤️【莫尔维克斯】消耗 1 颗生命骰恢复 ${heal} 点 HP (1d10[${r}]+2)，当前 HP ${state.character.hp}/${state.character.maxHp}（生命骰余 ${state.character.hitDice}/${state.character.maxHitDice}）`
        });
        renderAll();
        showToast(`生命骰回血 +${heal}（当前 HP ${state.character.hp}/${state.character.maxHp}）`, true);
        break;
      }

      case 'toggle-breath-ready': {
        const bKey = actionEl.dataset.breath;
        const bObj = state.character.resources.breaths[bKey];
        if (bObj) {
          bObj.current = bObj.current > 0 ? 0 : bObj.max;
          saveState();
          renderAll();
        }
        break;
      }

      case 'switch-head': {
        const target = actionEl.dataset.targetHead;
        if (window.HEAD_PROFILES[target]) {
          state.activeHead = target;
          const breathMap = { black: 'acid', blue: 'lightning', green: 'poison' };
          state.diceSettings.breathType = breathMap[target] || 'acid';
          saveState();
          renderAll();
        }
        break;
      }

      case 'toggle-rage':
      case 'toggle-melee-rage': {
        state.character.raging = !state.character.raging;
        state.diceSettings.meleeRage = state.character.raging;
        saveState();
        renderAll();
        showToast(state.character.raging ? '🔥 已开启狂暴：近战伤害+2，期间禁用施法！' : '已解除狂暴状态，恢复施法能力');
        break;
      }

      case 'trigger-wrath-storm': {
        const w = state.character.resources.wrathOfStorm;
        if (w.current <= 0) {
          showToast('⚠️ 风暴之怒次数已用尽（0/3），长休恢复！');
          return;
        }
        captureUndo();
        w.current -= 1;
        const r = rollDice(2, 8);
        const half = Math.floor(r.sum / 2);
        pushRollRecord({
          title: '⚡ 反应：风暴之怒',
          total: `${r.sum} 雷电`,
          accent: '#38bdf8',
          detail: `2d8 [${r.rolls.join(', ')}] = ${r.sum} 闪电/雷鸣伤害（敏捷 DC 14 减半为 ${half}）｜ 剩余 ${w.current}/${w.max}`,
          report: `⚡【莫尔维克斯 · 风暴之怒】反应电击近战攻击者 ➔ ${r.sum} 点闪电/雷鸣伤害（敏捷豁免 DC 14，减半 ${half}）｜ 余 ${w.current}/${w.max}`
        });
        renderAll();
        showToast(`风暴之怒反击 ${r.sum} 点伤害（剩余 ${w.current}/${w.max}）`, true);
        break;
      }

      case 'trigger-halo-spores': {
        const doubled = state.character.tempHp > 0 && state.character.symbioticActive;
        const r = rollDice(doubled ? 2 : 1, 4);
        const formula = doubled ? '2d4(共生翻倍)' : '1d4';
        pushRollRecord({
          title: '🍄 反应：孢子光环',
          total: `${r.sum} 暗蚀`,
          accent: '#a855f7',
          detail: `${formula} [${r.rolls.join(', ')}] = ${r.sum} 暗蚀伤害（10尺 · 体质豁免 DC 14 失败受全伤）`,
          report: `🍄【莫尔维克斯 · 孢子光环】反应侵蚀 10 尺目标 ➔ 体质豁免 DC 14，失败受 ${r.sum} 点暗蚀伤害（${formula} [${r.rolls.join('+')}]）`
        });
        renderAll();
        showToast(`孢子光环：${r.sum} 点暗蚀伤害（体质 DC 14）`);
        break;
      }

      case 'activate-spore':
        handleActivateSpore();
        break;

      case 'short-rest':
        handleShortRest();
        break;

      case 'long-rest':
        handleLongRest();
        break;

      case 'roll-ability':
        handleAbilityRoll(actionEl.dataset.ability);
        break;

      // Tab 2 Dice Actions
      case 'toggle-dice-setting': {
        const key = actionEl.dataset.key;
        if (key in state.diceSettings) {
          state.diceSettings[key] = !state.diceSettings[key];
          saveState();
          renderAll();
        }
        break;
      }

      case 'set-roll-mode': {
        state.diceSettings.rollMode = actionEl.dataset.mode;
        saveState();
        renderAll();
        break;
      }

      case 'select-breath-type': {
        state.diceSettings.breathType = actionEl.dataset.breath;
        saveState();
        renderAll();
        break;
      }

      case 'select-resonance-pair': {
        state.diceSettings.resonancePair = actionEl.dataset.pair;
        saveState();
        renderAll();
        break;
      }

      case 'roll-extra-attack':
        handleExtraAttack();
        break;

      case 'roll-breath':
        handleBreathAttack();
        break;

      case 'roll-breath-recharge':
        handleBreathRecharge();
        break;

      case 'roll-resonance-breath':
        handleResonanceBreath();
        break;

      case 'roll-storm-spell':
        handleStormSpell(actionEl.dataset.spell);
        break;

      case 'roll-skill':
        handleSkillRoll(actionEl.dataset.skill);
        break;

      case 'mod-custom-dice': {
        const field = actionEl.dataset.field;
        const delta = Number(actionEl.dataset.delta);
        if (field === 'customCount') {
          state.diceSettings.customCount = clamp(state.diceSettings.customCount + delta, 1, 20);
        } else if (field === 'customMod') {
          state.diceSettings.customMod = clamp(state.diceSettings.customMod + delta, -20, 30);
        }
        saveState();
        renderAll();
        break;
      }

      case 'reset-custom-dice': {
        state.diceSettings.customCount = 1;
        state.diceSettings.customMod = 0;
        saveState();
        renderAll();
        break;
      }

      case 'roll-poly':
        handlePolyRoll(Number(actionEl.dataset.sides));
        break;

      case 'copy-roll-report': {
        const rollId = actionEl.dataset.rollId;
        const item = state.rollHistory.find((r) => r.id === rollId);
        if (item) {
          const ok = await copyToClipboard(item.report);
          if (ok) {
            actionEl.classList.add('copied');
            actionEl.textContent = '✓ 已复制战报';
            showToast('战报已复制，可直接粘贴至跑团聊天框！');
            setTimeout(() => {
              renderAll();
            }, 1400);
          }
        }
        break;
      }

      case 'clear-roll-history': {
        state.rollHistory = [];
        saveState();
        renderAll();
        showToast('已清空掷骰历史记录');
        break;
      }

      // Tab 3 Lair & Legion Actions
      case 'apply-gold-input': {
        const inputEl = document.getElementById('hoard-gold-input');
        const val = parseFloat(inputEl ? inputEl.value : pendingGoldInput);
        if (!val || isNaN(val) || val <= 0) {
          showToast('请输入有效的正数金币金额');
          return;
        }
        const sign = Number(actionEl.dataset.sign);
        state.lair.gold = Math.max(0, roundGp(state.lair.gold + sign * val));
        pendingGoldInput = '';
        saveState();
        renderAll();
        showToast(`巨龙宝库已${sign > 0 ? '存入' : '支取'} ${formatGp(val)} gp（当前 ${formatGpFixed(state.lair.gold)} gp）`);
        break;
      }

      case 'quick-gold': {
        const delta = Number(actionEl.dataset.delta);
        state.lair.gold = Math.max(0, roundGp(state.lair.gold + delta));
        saveState();
        renderAll();
        break;
      }

      case 'roll-blood-fusion': {
        // 4阶五色稳压场：融血检定 +3 且享优势（体质 +2 + 稳压场 +3 = +5，优势）
        const d20 = rollD20WithMode('adv');
        let total = d20.kept + 2 + 3;
        let gText = '';
        if (state.diceSettings.guidance) {
          const g = rollDie(4);
          total += g;
          gText = ` + 神导术${g}`;
        }
        pushRollRecord({
          title: '👑 4阶龙巢 · 五色稳压场融血检定',
          total: String(total),
          accent: '#fbbf24',
          detail: `优势 ${d20.rawText} + 2(体质) + 3(五色稳压场)${gText} = ${total}`,
          report: `👑【莫尔维克斯 · 五色稳压场】进行融血检定(优势+3) ➔ ${total}（${d20.rawText}+2体质+3稳压场${gText}）`
        });
        renderAll();
        showToast(`融血检定（优势+稳压场）：${total}（战报已生成）`);
        break;
      }

      case 'mod-day': {
        const delta = Number(actionEl.dataset.delta);
        state.lair.day = Math.max(1, state.lair.day + delta);
        state.lair.countdowns.forEach((cd) => {
          cd.remainingDays = Math.max(0, cd.targetDay - state.lair.day);
        });
        saveState();
        renderAll();
        break;
      }

      case 'mod-countdown': {
        const cd = state.lair.countdowns.find((c) => c.id === actionEl.dataset.id);
        const delta = Number(actionEl.dataset.delta);
        if (cd) {
          cd.remainingDays = Math.max(0, cd.remainingDays + delta);
          cd.targetDay = state.lair.day + cd.remainingDays;
          saveState();
          renderAll();
        }
        break;
      }

      case 'renew-victor-repose': {
        const cd = state.lair.countdowns.find((c) => c.id === 'victor');
        if (cd) {
          cd.remainingDays = 10;
          cd.targetDay = state.lair.day + 10;
          saveState();
          renderAll();
          showToast(`已刷新【维克托遗体防腐】为 10 天（到期第 ${cd.targetDay} 天）`);
        }
        break;
      }

      case 'mod-supply': {
        const key = actionEl.dataset.key;
        const delta = Number(actionEl.dataset.delta);
        if (key === 'food') {
          state.lair.food = Math.max(0, state.lair.food + delta);
          if (state.lair.blueDragonJerky > state.lair.food) {
            state.lair.blueDragonJerky = state.lair.food;
          }
        } else if (key === 'blueDragonJerky') {
          state.lair.blueDragonJerky = clamp(state.lair.blueDragonJerky + delta, 0, state.lair.food);
        } else if (key === 'water') {
          state.lair.water = Math.max(0, state.lair.water + delta);
        }
        saveState();
        renderAll();
        break;
      }

      case 'mod-legion-hp': {
        const unit = state.legion.find((u) => u.id === actionEl.dataset.id);
        const delta = Number(actionEl.dataset.delta);
        if (unit) {
          unit.hp = clamp(unit.hp + delta, 0, unit.maxHp);
          saveState();
          renderAll();
        }
        break;
      }

      case 'mod-legion-count': {
        const unit = state.legion.find((u) => u.id === actionEl.dataset.id);
        const delta = Number(actionEl.dataset.delta);
        if (unit) {
          unit.count = clamp(unit.count + delta, 0, 20);
          saveState();
          renderAll();
        }
        break;
      }

      case 'toggle-kazak-breath': {
        const kazak = state.legion.find((u) => u.id === 'kazak');
        if (kazak) {
          kazak.breathReady = kazak.breathReady === false;
          saveState();
          renderAll();
        }
        break;
      }

      case 'reset-legion-unit': {
        const unit = state.legion.find((u) => u.id === actionEl.dataset.id);
        if (unit) {
          unit.hp = unit.maxHp;
          if (unit.id === 'kazak') unit.breathReady = true;
          saveState();
          renderAll();
          showToast(`${unit.name} 已恢复满血 (${unit.maxHp}/${unit.maxHp})`);
        }
        break;
      }

      case 'legion-full-heal': {
        captureUndo();
        state.legion.forEach((u) => {
          u.hp = u.maxHp;
          if (u.id === 'kazak') u.breathReady = true;
        });
        saveState();
        renderAll();
        showToast('🛡️ 龙王军团全员已恢复满血状态！', true);
        break;
      }

      // Tab 4 Spells, Inventory & Save Management
      case 'toggle-spell-school': {
        const sc = actionEl.dataset.school;
        state.ui.openSpellSchools[sc] = state.ui.openSpellSchools[sc] === false;
        saveState();
        renderAll();
        break;
      }

      case 'filter-spell-level': {
        spellFilterLevel = actionEl.dataset.level;
        renderAll();
        break;
      }

      case 'cast-spell': {
        handleCastSpellFromBook(
          actionEl.dataset.school,
          actionEl.dataset.level,
          actionEl.dataset.spellId,
          actionEl.dataset.spellName
        );
        break;
      }

      case 'mod-inventory': {
        const item = state.inventory.find((i) => i.id === actionEl.dataset.id);
        const delta = Number(actionEl.dataset.delta);
        if (item) {
          item.qty = Math.max(0, item.qty + delta);
          saveState();
          renderAll();
        }
        break;
      }

      case 'copy-dm-status': {
        const report = buildDmStatusReport();
        const ok = await copyToClipboard(report);
        if (ok) {
          showToast('📋 完整龙巢与角色状态已复制，可直接发送给 DM！');
        } else {
          openModal(`
            <h3 id="modal-title" style="margin:0;font-size:1rem;">复制完整状态给 DM</h3>
            <textarea class="modal-textarea" readonly>${escapeHtml(report)}</textarea>
            <button type="button" class="btn-util" data-action="close-modal">关闭</button>
          `);
        }
        break;
      }

      case 'export-json': {
        const jsonStr = JSON.stringify(state, null, 2);
        try {
          const blob = new Blob([jsonStr], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `morvex-lair-day${state.lair.day}.json`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          URL.revokeObjectURL(url);
          showToast(`⬇️ 已导出第 ${state.lair.day} 天 JSON 存档文件`);
        } catch (_) {
          openModal(`
            <h3 id="modal-title" style="margin:0;font-size:1rem;">复制 JSON 存档备份</h3>
            <textarea class="modal-textarea" readonly>${escapeHtml(jsonStr)}</textarea>
            <button type="button" class="btn-util" data-action="close-modal">关闭</button>
          `);
        }
        break;
      }

      case 'open-import-modal': {
        openModal(`
          <h3 id="modal-title" style="margin:0;font-size:1rem;">⬆️ 导入 JSON 存档</h3>
          <div style="font-size:0.78rem;color:var(--text-secondary);">可选择本地 .json 存档文件，或直接在下方粘贴存档 JSON 文本：</div>
          <button type="button" class="btn-util" id="btn-pick-json-file" data-action="trigger-file-picker">📂 选择本地 JSON 文件</button>
          <textarea class="modal-textarea" id="import-json-textarea" placeholder='在此粘贴 {"version":1, ...} 存档内容'></textarea>
          <div class="save-actions-row">
            <button type="button" class="btn-util" data-action="close-modal">取消</button>
            <button type="button" class="btn-util" style="background:rgba(74,222,128,0.2);border-color:var(--dragon-black);color:var(--dragon-black);" id="btn-confirm-import-json" data-action="confirm-import-text">确认导入</button>
          </div>
        `);
        break;
      }

      case 'trigger-file-picker': {
        const fileInput = document.getElementById('json-file-input');
        if (fileInput) fileInput.click();
        break;
      }

      case 'confirm-import-text': {
        const ta = document.getElementById('import-json-textarea');
        if (!ta || !ta.value.trim()) {
          showToast('请先粘贴 JSON 内容或选择文件');
          return;
        }
        applyImportedJson(ta.value.trim());
        break;
      }

      case 'open-reset-modal': {
        openModal(`
          <h3 id="modal-title" style="margin:0;font-size:1rem;color:var(--dragon-red);">🔄 重置为第 14 天初始存档？</h3>
          <div style="font-size:0.82rem;color:var(--text-secondary);">
            将恢复至【第 14 天傍晚 17:30】初始设定（莫尔维克斯 44/44 HP、7/7 精力、2591.98 gp 宝库、军团与消耗品初始状态）。重置后也可在 6 秒内点“撤销”。
          </div>
          <div class="save-actions-row">
            <button type="button" class="btn-util" data-action="close-modal">取消</button>
            <button type="button" class="btn-reset-danger" id="btn-confirm-reset-day14" data-action="confirm-reset-day14">确认重置</button>
          </div>
        `);
        break;
      }

      case 'confirm-reset-day14': {
        captureUndo();
        const currentTab = state.activeTab;
        state = window.createInitialState();
        state.activeTab = currentTab;
        saveState();
        closeModal();
        renderAll();
        showToast('✅ 已重置为第 14 天傍晚 17:30 初始存档', true);
        break;
      }

      case 'open-xp-modal': {
        openModal(`
          <h3 id="modal-title" style="margin:0;font-size:1rem;color:var(--hoard-gold);">✨ 调整经验值 XP</h3>
          <div style="font-size:0.8rem;color:var(--text-secondary);">当前经验值：${state.character.xp} / ${state.character.nextXp}（6 级升级线 14000）</div>
          <input type="number" class="gold-input" id="xp-edit-input" value="${state.character.xp}" inputmode="numeric" />
          <div class="save-actions-row">
            <button type="button" class="btn-util" data-action="close-modal">取消</button>
            <button type="button" class="btn-util" style="color:var(--hoard-gold);border-color:var(--hoard-gold);" data-action="save-xp">保存 XP</button>
          </div>
        `);
        break;
      }

      case 'save-xp': {
        const xpIn = document.getElementById('xp-edit-input');
        const val = parseInt(xpIn ? xpIn.value : '', 10);
        if (!isNaN(val) && val >= 0) {
          state.character.xp = val;
          saveState();
          closeModal();
          renderAll();
          showToast(`经验值已更新为 ${val} / ${state.character.nextXp}`);
        }
        break;
      }

      case 'open-add-item-modal': {
        openModal(`
          <h3 id="modal-title" style="margin:0;font-size:1rem;color:var(--hoard-gold);">🎒 新增背包消耗品 / 战利品</h3>
          <input type="text" class="gold-input" id="new-item-name" placeholder="物品名称（如：抗毒药剂）" />
          <input type="text" class="gold-input" id="new-item-desc" placeholder="效果备注（如：饮用1小时毒素免疫）" />
          <input type="number" class="gold-input" id="new-item-qty" value="1" min="1" inputmode="numeric" />
          <div class="save-actions-row">
            <button type="button" class="btn-util" data-action="close-modal">取消</button>
            <button type="button" class="btn-util" style="color:var(--dragon-black);border-color:var(--dragon-black);" id="btn-save-new-item" data-action="save-new-item">加入背包</button>
          </div>
        `);
        break;
      }

      case 'save-new-item': {
        const nameEl = document.getElementById('new-item-name');
        const descEl = document.getElementById('new-item-desc');
        const qtyEl = document.getElementById('new-item-qty');
        const name = nameEl ? nameEl.value.trim() : '';
        if (!name) {
          showToast('请输入物品名称');
          return;
        }
        state.inventory.push({
          id: 'item-' + Date.now(),
          name,
          desc: descEl ? descEl.value.trim() : '',
          qty: Math.max(1, parseInt(qtyEl ? qtyEl.value : '1', 10) || 1),
          accent: '#e0f2fe'
        });
        saveState();
        closeModal();
        renderAll();
        showToast(`已添加【${name}】至背包`);
        break;
      }

      case 'close-modal':
        closeModal();
        break;
    }
  });

  // File input handler for JSON import
  const fileInputEl = document.getElementById('json-file-input');
  if (fileInputEl) {
    fileInputEl.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        applyImportedJson(String(reader.result || ''));
        fileInputEl.value = '';
      };
      reader.readAsText(file);
    });
  }

  function applyImportedJson(rawText) {
    try {
      const parsed = JSON.parse(rawText);
      if (!parsed || !parsed.character || !parsed.lair) {
        showToast('⚠️ JSON 格式无效：缺少角色或龙巢核心字段');
        return;
      }
      captureUndo();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
      state = loadState();
      closeModal();
      renderAll();
      showToast(`✅ 成功导入第 ${state.lair.day} 天存档！`, true);
    } catch (err) {
      showToast('⚠️ JSON 解析失败，请检查存档格式');
    }
  }

  // Register Service Worker for offline PWA installation on HTTPS / GitHub Pages
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }

  window.MorvexApp = {
    getState: () => state,
    saveState,
    captureUndo,
    showToast,
    openModal,
    closeModal,
    renderAll,
    escapeHtml
  };

  // Initial render
  saveState();
  renderAll();
})();
