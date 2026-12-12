/* ============================================================
   LINK·OS Kernel v1.0.0
   Unified API Hub (Tavern + Sub-API) · 6-Platform TTS Engine
   Shadow DOM App Sandbox · Dynamic Island · Extension Slot SDK
   ============================================================ */
function LINKOS_KERNEL_INIT(ENV) {
  'use strict';

  var VERSION = '1.0.0';
  var CFG_KEY = 'linkos_cfg_v1';
  var CUSTOM_APPS_KEY = 'linkos_custom_apps_v1';

  var ROOT = ENV.ROOT;
  var DOC = ENV.DOC;
  var WIN = ENV.WIN;
  var NAV = ENV.NAV || navigator;
  var ONWIN = ENV.ONWIN || function (ev, fn, opt) { WIN.addEventListener(ev, fn, opt); };
  var MOUNT = ENV.MOUNT || function (el) { DOC.body.appendChild(el); };
  var HOST_CTRL = ENV.HOST_CTRL || {};

  function $(s) { return ROOT.querySelector(s); }
  function $$(s) { return Array.prototype.slice.call(ROOT.querySelectorAll(s)); }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function pad2(n) { return n < 10 ? '0' + n : String(n); }
  function escHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function deepClone(obj) {
    try { return JSON.parse(JSON.stringify(obj)); } catch (e) { return obj; }
  }
  function mergeDeep(base, patch) {
    if (!patch || typeof patch !== 'object') return base;
    Object.keys(patch).forEach(function (k) {
      var v = patch[k];
      if (v && typeof v === 'object' && !Array.isArray(v) && base[k] && typeof base[k] === 'object' && !Array.isArray(base[k])) {
        mergeDeep(base[k], v);
      } else if (v !== undefined) {
        base[k] = v;
      }
    });
    return base;
  }

  /* =========================================================
   * 1. 默认配置与持久化
   * ======================================================= */
  var LOCAL_TTS_PRESETS = {
    gptsovits: {
      endpoint: 'http://127.0.0.1:9880/tts',
      method: 'POST',
      bodyTemplate: '{"text":"{{text}}","text_lang":"zh","ref_audio_path":"{{voice}}","prompt_lang":"zh","speed_factor":{{speed}}}'
    },
    cosyvoice: {
      endpoint: 'http://127.0.0.1:50000/inference_sft',
      method: 'POST',
      bodyTemplate: '{"tts_text":"{{text}}","spk_id":"{{voice}}","speed":{{speed}}}'
    },
    'fish-local': {
      endpoint: 'http://127.0.0.1:8080/v1/tts',
      method: 'POST',
      bodyTemplate: '{"text":"{{text}}","reference_id":"{{voice}}","format":"mp3"}'
    }
  };

  var SUBAPI_PRESETS = {
    deepseek: { baseUrl: 'https://api.deepseek.com/v1', model: 'deepseek-chat' },
    openai:   { baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini' },
    kimi:     { baseUrl: 'https://api.moonshot.cn/v1', model: 'moonshot-v1-8k' },
    gemini:   { baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai', model: 'gemini-2.5-flash' },
    silicon:  { baseUrl: 'https://api.siliconflow.cn/v1', model: 'Qwen/Qwen2.5-72B-Instruct' },
    local:    { baseUrl: 'http://127.0.0.1:1234/v1', model: 'local-model' }
  };

  function defaultConfig() {
    return {
      tavern: {
        holder: '',
        sendMode: 'generate',
        inject: true,
        wbPolicy: 'smart', // smart | focused | all | off
        haptic: true,
        cooldownSec: 4
      },
      subApi: {
        enabled: false,
        routeMode: 'raw_only', // fallback | raw_only | all
        baseUrl: 'https://api.deepseek.com/v1',
        apiKey: '',
        model: 'deepseek-chat',
        temperature: 0.85,
        maxTokens: 600,
        historyFloors: 6,
        writeBack: true,
        systemExtra: ''
      },
      tts: {
        provider: 'fish', // fish | minimax | openai | local | custom | webspeech
        volume: 90,
        syncManaged: true,
        autoRead: 'off',       // off | dialogue | heart | all
        stripNoise: true,
        keepFishTags: true,
        fish: {
          baseUrl: 'https://api.fish.audio',
          apiKey: '',
          referenceId: '',
          model: 'drama-3',
          speed: 0.90,
          volume: 0
        },
        minimax: {
          baseUrl: 'https://api.minimax.chat/v1/t2a_v2',
          apiKey: '',
          groupId: '',
          model: 'speech-02-hd',
          voiceId: 'female-shaonv',
          emotion: 'calm',
          speed: 0.90
        },
        openai: {
          baseUrl: 'https://api.openai.com/v1/audio/speech',
          apiKey: '',
          model: 'tts-1',
          voice: 'nova',
          speed: 0.95
        },
        local: {
          preset: 'gptsovits',
          endpoint: LOCAL_TTS_PRESETS.gptsovits.endpoint,
          method: 'POST',
          voice: '',
          speed: 0.90,
          headersJson: '{"Content-Type":"application/json"}',
          bodyTemplate: LOCAL_TTS_PRESETS.gptsovits.bodyTemplate
        },
        custom: {
          url: '',
          apiKey: '',
          authStyle: 'bearer',
          model: 's1',
          voice: '',
          modelHdr: 'model',
          voiceField: 'reference_id'
        },
        webspeech: {
          voiceName: '',
          rate: 0.90,
          pitch: 1.00
        },
        charVoices: {},
        voiceBook: []
      },
      voicePack: {
        enabled: false,
        volume: 85,
        packId: '',
        v2DefaultOff: true
      },
      ui: {
        theme: 'watercolor',
        wall: 'default',
        unifyAppSkin: true,
        v3WatercolorDefault: true,
        ballSize: 58,
        ballTuck: true,
        ballHide: false,
        exportSecrets: false
      }
    };
  }

  var THEME_LABELS = {
    watercolor: '冰蓝水彩', rainbow: '彩虹气泡', blush: '蜜桃手账', nightink: '夜空星墨',
    tiffany: '松石丝缎', 'tiffany-dark': '午夜丝绒'
  };
  var THEME_ORDER = Object.keys(THEME_LABELS);
  var CFG = defaultConfig();

  function isTiffany() {
    return CFG.ui.theme === 'tiffany' || CFG.ui.theme === 'tiffany-dark';
  }

  function loadConfig() {
    try {
      var raw = localStorage.getItem(CFG_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        CFG = mergeDeep(defaultConfig(), parsed);
        // Migrate old theme/provider ids cleanly
        var themeMap = { titanium: 'watercolor', ceramic: 'blush', cyber: 'nightink' };
        if (themeMap[CFG.ui.theme]) CFG.ui.theme = themeMap[CFG.ui.theme];
        if (THEME_ORDER.indexOf(CFG.ui.theme) < 0) CFG.ui.theme = 'watercolor';
        if (['default', 'cloud', 'sakura', 'grid'].indexOf(CFG.ui.wall) < 0) CFG.ui.wall = 'default';
        if (CFG.tts && CFG.tts.provider === 'drama3') CFG.tts.provider = 'fish';
        if (!parsed.voicePack || !parsed.voicePack.v2DefaultOff) {
          CFG.voicePack.enabled = false;
          CFG.voicePack.packId = '';
          CFG.voicePack.v2DefaultOff = true;
          saveConfig();
        }
        if (!parsed.ui || !parsed.ui.v3WatercolorDefault) {
          CFG.ui.theme = 'watercolor';
          CFG.ui.unifyAppSkin = true;
          CFG.ui.v3WatercolorDefault = true;
          saveConfig();
        }
      }
    } catch (e) {
      osLog('读取配置失败，已回落默认：' + e.message, 'err');
    }
  }

  function saveConfig() {
    if (THEME_ORDER.indexOf(CFG.ui.theme) < 0) CFG.ui.theme = 'watercolor';
    try {
      localStorage.setItem(CFG_KEY, JSON.stringify(CFG));
    } catch (e) {
      osLog('保存配置失败：' + e.message, 'err');
    }
  }

  /* =========================================================
   * 2. 系统日志 & Toast & 原生酒馆探测
   * ======================================================= */
  var OS_LOGS = [];
  var TTS_LOGS = [];

  function nowTs() {
    var d = new Date();
    return pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + ':' + pad2(d.getSeconds());
  }

  function osLog(msg, cls) {
    OS_LOGS.push({ t: nowTs(), m: String(msg), c: cls || '' });
    if (OS_LOGS.length > 100) OS_LOGS.shift();
    renderOsLogs();
  }

  function ttsLog(msg, cls) {
    TTS_LOGS.push({ t: nowTs(), m: String(msg), c: cls || '' });
    if (TTS_LOGS.length > 80) TTS_LOGS.shift();
    renderTtsLogs();
  }

  function renderOsLogs() {
    var box = $('#os-log-box');
    var cnt = $('#os-log-cnt');
    if (cnt) cnt.textContent = OS_LOGS.length + ' 条';
    if (!box) return;
    if (!OS_LOGS.length) { box.textContent = '暂无日志。'; return; }
    box.innerHTML = OS_LOGS.map(function (x) {
      return '<div class="log-line ' + x.c + '">[' + x.t + '] ' + escHtml(x.m) + '</div>';
    }).join('');
    box.scrollTop = box.scrollHeight;
  }

  function renderTtsLogs() {
    var box = $('#tts-log-box');
    var cnt = $('#tts-log-cnt');
    if (cnt) cnt.textContent = TTS_LOGS.length + ' 条';
    if (!box) return;
    if (!TTS_LOGS.length) { box.textContent = '尚未发起语音合成。'; return; }
    box.innerHTML = TTS_LOGS.map(function (x) {
      return '<div class="log-line ' + x.c + '">[' + x.t + '] ' + escHtml(x.m) + '</div>';
    }).join('');
    box.scrollTop = box.scrollHeight;
  }

  var toastTimer = 0;
  function toast(msg, ms) {
    var el = $('#os-toast');
    if (!el) return;
    el.textContent = String(msg || '');
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, ms || 2200);
  }

  function rawTH(name) {
    try { if (typeof window[name] === 'function') return window[name].bind(window); } catch (e) {}
    try { if (WIN && typeof WIN[name] === 'function') return WIN[name].bind(WIN); } catch (e) {}
    try {
      if (typeof TavernHelper !== 'undefined' && TavernHelper && typeof TavernHelper[name] === 'function') {
        return TavernHelper[name].bind(TavernHelper);
      }
    } catch (e) {}
    try {
      if (WIN && WIN.TavernHelper && typeof WIN.TavernHelper[name] === 'function') {
        return WIN.TavernHelper[name].bind(WIN.TavernHelper);
      }
    } catch (e) {}
    try {
      var p = window.parent;
      if (p && p !== window && p.TavernHelper && typeof p.TavernHelper[name] === 'function') {
        return p.TavernHelper[name].bind(p.TavernHelper);
      }
    } catch (e) {}
    return null;
  }

  function getSTContext() {
    try {
      if (typeof SillyTavern !== 'undefined' && SillyTavern && typeof SillyTavern.getContext === 'function') {
        return SillyTavern.getContext();
      }
    } catch (e) {}
    try {
      if (WIN && WIN.SillyTavern && typeof WIN.SillyTavern.getContext === 'function') {
        return WIN.SillyTavern.getContext();
      }
    } catch (e) {}
    try {
      var p = window.parent;
      if (p && p !== window && p.SillyTavern && typeof p.SillyTavern.getContext === 'function') {
        return p.SillyTavern.getContext();
      }
    } catch (e) {}
    return null;
  }

  function hasNativeTavern() {
    return !!(rawTH('getVariables') || rawTH('generate') || rawTH('generateRaw') || rawTH('triggerSlash') || getSTContext());
  }

  function rawCharName() {
    try {
      var ctx = getSTContext();
      if (ctx) {
        if (ctx.name2) return String(ctx.name2);
        if (ctx.characters && ctx.characterId != null && ctx.characters[ctx.characterId] && ctx.characters[ctx.characterId].name) {
          return String(ctx.characters[ctx.characterId].name);
        }
      }
    } catch (e) {}
    try {
      var gv = rawTH('getVariables');
      if (gv) {
        var v = gv({ type: 'chat' }) || {};
        if (v.char) return String(v.char);
      }
    } catch (e) {}
    return '当前角色';
  }

  function effectiveCharName() {
    var h = String((CFG.tavern && CFG.tavern.holder) || '').trim();
    return h || rawCharName();
  }

  function hapticTap(pat) {
    if (!CFG.tavern.haptic) return;
    try {
      if ('vibrate' in NAV && typeof NAV.vibrate === 'function') NAV.vibrate(pat || 12);
    } catch (e) {}
  }

  /* =========================================================
   * 3. 统一 API 中枢：独立副 API（OpenAI 兼容）+ 注入/世界书调度
   * ======================================================= */
  var INJECTION_REGISTRY = {}; // appId -> { ids: [...], at: ts }
  var SUB_API_SUPPRESS_WB = {}; // appId -> timestamp (suppress chat writeBack if disabled)
  var LAST_REPLY_BY_APP = {};   // appId -> { text, heart, author, at }

  function normalizeSubUrl(base) {
    var u = String(base || '').trim().replace(/\/+$/, '');
    if (!u) return '';
    if (/\/chat\/completions$/i.test(u)) return u;
    return u + '/chat/completions';
  }

  function normalizeModelsUrl(base) {
    var u = String(base || '').trim().replace(/\/+$/, '');
    if (!u) return '';
    if (/\/chat\/completions$/i.test(u)) return u.replace(/\/chat\/completions$/i, '/models');
    if (/\/models$/i.test(u)) return u;
    return u + '/models';
  }

  function collectRecentChat(maxFloors) {
    var out = [];
    if (!maxFloors || maxFloors <= 0) return out;
    try {
      var ctx = getSTContext();
      if (ctx && Array.isArray(ctx.chat) && ctx.chat.length) {
        var slice = ctx.chat.slice(-maxFloors);
        slice.forEach(function (m) {
          if (!m || !m.mes) return;
          out.push({
            role: m.is_user ? 'user' : 'assistant',
            content: String(m.mes).slice(0, 1600)
          });
        });
      }
    } catch (e) {}
    return out;
  }

  function shouldRouteToSubApi(fnName) {
    var sa = CFG.subApi;
    if (!sa || !sa.enabled || !String(sa.baseUrl || '').trim() || !String(sa.model || '').trim()) {
      return false;
    }
    var hasNative = !!rawTH(fnName);
    if (sa.routeMode === 'all') return true;
    if (sa.routeMode === 'raw_only') return fnName === 'generateRaw' || !hasNative;
    if (sa.routeMode === 'fallback') return !hasNative;
    return false;
  }

  function callSubApi(appId, cfg, isRaw) {
    var sa = CFG.subApi;
    var url = normalizeSubUrl(sa.baseUrl);
    if (!url) return Promise.reject(new Error('未配置副 API Base URL'));

    var sysParts = [];
    var cn = effectiveCharName();
    sysParts.push('你是角色「' + cn + '」。当前正在与用户通过 LINK·OS 终端（模块：' + appId + '）进行实时角色扮演互动。');
    if (sa.systemExtra && sa.systemExtra.trim()) sysParts.push(sa.systemExtra.trim());

    var injects = (cfg && Array.isArray(cfg.injects)) ? cfg.injects : [];
    injects.forEach(function (inj) {
      if (inj && inj.content) sysParts.push(String(inj.content));
    });

    var messages = [{ role: 'system', content: sysParts.join('\n\n') }];
    if (!isRaw && sa.historyFloors > 0) {
      collectRecentChat(sa.historyFloors).forEach(function (m) { messages.push(m); });
    }

    var userPrompt = '';
    if (cfg && typeof cfg === 'string') userPrompt = cfg;
    else if (cfg && cfg.user_input) userPrompt = String(cfg.user_input);
    else if (cfg && Array.isArray(cfg.ordered_prompts)) {
      userPrompt = cfg.ordered_prompts.map(function (p) {
        return typeof p === 'string' ? p : (p && p.content ? String(p.content) : '');
      }).filter(Boolean).join('\n');
    }
    if (!userPrompt) userPrompt = '请紧接当前情境继续互动。';
    messages.push({ role: 'user', content: userPrompt });

    var headers = { 'Content-Type': 'application/json' };
    if (sa.apiKey && sa.apiKey.trim()) {
      headers.Authorization = 'Bearer ' + sa.apiKey.trim();
    }

    var t0 = Date.now();
    osLog('[副 API] ' + appId + ' → ' + sa.model + '（' + (isRaw ? 'raw' : 'gen') + '）', 'hi');

    return fetch(url, {
      method: 'POST',
      headers: headers,
      body: JSON.stringify({
        model: sa.model.trim(),
        messages: messages,
        temperature: Number(sa.temperature) || 0.85,
        max_tokens: Number(sa.maxTokens) || 600,
        stream: false
      })
    }).then(function (res) {
      var ms = Date.now() - t0;
      if (!res.ok) {
        return res.text().catch(function () { return ''; }).then(function (t) {
          var errMsg = '副 API 返回 ' + res.status + '：' + t.slice(0, 140);
          osLog(errMsg, 'err');
          throw new Error(errMsg);
        });
      }
      return res.json().then(function (data) {
        var txt = '';
        if (data && data.choices && data.choices[0]) {
          var ch = data.choices[0];
          txt = (ch.message && ch.message.content) || ch.text || '';
        }
        osLog('[副 API] ' + appId + ' 成功 · ' + ms + 'ms · ' + txt.length + ' 字', 'ok');
        if (!sa.writeBack) {
          SUB_API_SUPPRESS_WB[appId] = Date.now();
        }
        return String(txt || '');
      });
    }, function (err) {
      osLog('[副 API] 网络错误：' + ((err && err.message) || err), 'err');
      throw err;
    });
  }

  function renderInjectionMonitor() {
    var box = $('#inj-monitor');
    var cnt = $('#lbl-inj-cnt');
    var keys = Object.keys(INJECTION_REGISTRY);
    var total = 0;
    var lines = [];
    keys.forEach(function (aid) {
      var rec = INJECTION_REGISTRY[aid];
      if (!rec || !rec.ids || !rec.ids.length) return;
      total += rec.ids.length;
      lines.push('[' + rec.at + '] ' + aid + ' → ' + rec.ids.join(', '));
    });
    if (cnt) cnt.textContent = total + ' 项';
    if (!box) return;
    box.innerHTML = lines.length
      ? lines.map(function (l) { return '<div class="log-line">' + escHtml(l) + '</div>'; }).join('')
      : '尚未记录活跃注入。';
  }

  function clearAllManagedInjections() {
    var uninj = rawTH('uninjectPrompts');
    var allIds = [];
    Object.keys(INJECTION_REGISTRY).forEach(function (aid) {
      var rec = INJECTION_REGISTRY[aid];
      if (rec && rec.ids) allIds = allIds.concat(rec.ids);
    });
    INJECTION_REGISTRY = {};
    if (uninj && allIds.length) {
      try { uninj(allIds); } catch (e) {}
    }
    renderInjectionMonitor();
    osLog('已清理托管注入：' + allIds.length + ' 项', 'ok');
    toast('已清理 ' + allIds.length + ' 项托管注入');
  }

  function isAppAllowedToWrite(appId, kind) {
    var pol = CFG.tavern.wbPolicy || 'smart';
    if (kind === 'wb' && pol === 'off') return false;
    if (pol === 'all') return true;
    if (pol === 'focused') return activeAppId === appId;
    // smart: foreground app OR currently running/active app
    if (activeAppId === appId) return true;
    var inst = INSTANCES[appId];
    if (inst && inst.getStatus) {
      try { return !!inst.getStatus().active; } catch (e) {}
    }
    return false;
  }

  function proxyTH(appId, fallbackRawTh, name) {
    var nativeFn = rawTH(name) || (typeof fallbackRawTh === 'function' ? fallbackRawTh(name) : null);

    if (name === 'generate' || name === 'generateRaw') {
      if (shouldRouteToSubApi(name)) {
        return function (cfg) { return callSubApi(appId, cfg, name === 'generateRaw'); };
      }
      if (!nativeFn) return null;
      return function (cfg) {
        if (!CFG.tavern.inject && cfg && cfg.injects) {
          var cloned = Object.assign({}, cfg, { injects: [] });
          return nativeFn(cloned);
        }
        return nativeFn(cfg);
      };
    }

    if (name === 'createChatMessages') {
      if (!nativeFn) return null;
      return function (msgs, opts) {
        var supAt = SUB_API_SUPPRESS_WB[appId] || 0;
        if (!CFG.subApi.writeBack && Date.now() - supAt < 3500) {
          osLog('[副 API] 已按设置拦截 ' + appId + ' 回写主聊天流', 'hi');
          return null;
        }
        return nativeFn(msgs, opts);
      };
    }

    if (name === 'injectPrompts') {
      if (!nativeFn) return null;
      return function (prompts, opts) {
        if (!CFG.tavern.inject) {
          osLog('[注入拦截] 全局注入总闸关闭，跳过 ' + appId, '');
          return null;
        }
        if (!isAppAllowedToWrite(appId, 'inject')) {
          osLog('[防冲突] ' + appId + ' 非活跃/前台，跳过提示词注入', '');
          return null;
        }
        var ids = Array.isArray(prompts) ? prompts.map(function (p) { return p && p.id; }).filter(Boolean) : [];
        if (ids.length) {
          INJECTION_REGISTRY[appId] = { ids: ids, at: nowTs() };
          renderInjectionMonitor();
        }
        return nativeFn(prompts, opts);
      };
    }

    if (name === 'uninjectPrompts') {
      if (!nativeFn) return null;
      return function (ids) {
        if (INJECTION_REGISTRY[appId]) {
          delete INJECTION_REGISTRY[appId];
          renderInjectionMonitor();
        }
        return nativeFn(ids);
      };
    }

    if (name === 'createOrReplaceWorldbook' || name === 'rebindCharWorldbooks') {
      if (!nativeFn) return null;
      return function () {
        if (!isAppAllowedToWrite(appId, 'wb')) {
          osLog('[世界书调度] 已按「' + CFG.tavern.wbPolicy + '」策略拦截 ' + appId + ' 写书', '');
          return Promise.resolve(false);
        }
        osLog('[世界书调度] 允许 ' + appId + ' 执行 ' + name, 'ok');
        return nativeFn.apply(null, arguments);
      };
    }

    return nativeFn;
  }

  /* =========================================================
   * 4. 统一 6 平台 TTS 语音引擎
   * ======================================================= */
  var MM_FX = {
    '气声': 'breath', '喘息': 'pant', '抽气': 'gasps', '吸气': 'inhale', '呼气': 'exhale',
    '笑': 'laughs', '轻笑': 'chuckle', '闷哼': 'groans', '叹气': 'sighs', '哼': 'humming'
  };
  ['laughs', 'chuckle', 'groans', 'breath', 'pant', 'inhale', 'exhale', 'gasps', 'sighs', 'humming'].forEach(function (k) {
    MM_FX[k] = k;
  });

  var TTS = (function () {
    var playing = false;
    var activeAudio = null;
    var activeUrl = null;
    var abortCtrl = null;
    var currentText = '';

    function providerLabel(p) {
      var m = {
        fish: 'Fish API', minimax: 'MiniMax T2A', openai: 'OpenAI TTS',
        local: '本地 TTS', custom: '自定义中转', webspeech: '浏览器语音'
      };
      return m[p] || p;
    }

    function resolveCharVoice(useAlt) {
      var cn = effectiveCharName();
      var rec = CFG.tts.charVoices && CFG.tts.charVoices[cn];
      if (!rec) return '';
      return useAlt ? (rec.altId || rec.mainId || '') : (rec.mainId || '');
    }

    function cleanText(raw, mode) {
      var s = String(raw || '');
      // Strip thinking blocks & XML/HTML tags
      s = s.replace(/<think[\s\S]*?<\/think>/gi, ' ');
      s = s.replace(/<(HYPNO|SPANK|OMNI|AKUMA|SLEEP|TOY)[\s\S]*?<\/\1>/gi, ' ');
      s = s.replace(/<[^>]+>/g, ' ');
      if (mode === 'dialogue') {
        var quotes = [];
        var re = /[「“"『]([^」”"』]{2,200})[」”"』]/g;
        var m;
        while ((m = re.exec(s)) !== null) quotes.push(m[1].trim());
        s = quotes.join('，');
      }
      if (CFG.tts.stripNoise) {
        s = s.replace(/\*[^*\n]{1,180}\*/g, ' ');
        s = s.replace(/（[^）\n]{1,60}）/g, ' ');
      }
      s = s.replace(/\s+/g, ' ').trim();
      var p = CFG.tts.provider;
      if (p === 'fish' && CFG.tts.keepFishTags) {
        if (String(CFG.tts.fish.model || '').toLowerCase() === 's1') {
          s = s.replace(/\[([^\]]+)\]/g, '($1)');
        }
      } else if (p === 'minimax' && String(CFG.tts.minimax.model || '').indexOf('2.8') >= 0) {
        s = s.replace(/\[([^\]]+)\]/g, function (_, inner) {
          var hit = MM_FX[String(inner).trim()] || MM_FX[String(inner).trim().toLowerCase()];
          return hit ? '（' + hit + '）' : ' ';
        });
      } else {
        s = s.replace(/\[[^\]]*\]\s*/g, '');
      }
      return s.trim().slice(0, 380);
    }

    function hexToBytes(hex) {
      var s = String(hex || '').replace(/[\s\r\n]+/g, '');
      if (s.length < 2) return null;
      if (s.length % 2 !== 0) s = s.slice(0, -1);
      var out = new Uint8Array(s.length >> 1);
      for (var i = 0; i < out.length; i++) {
        out[i] = parseInt(s.substr(i * 2, 2), 16);
      }
      return out;
    }

    function buildRequest(text, opts) {
      var t = CFG.tts;
      var p = t.provider;
      var bound = resolveCharVoice(opts && opts.altVoice);
      var cleaned = cleanText(text, opts && opts.mode);
      if (!cleaned) throw new Error('清洗后没有可朗读的台词');

      if (p === 'webspeech') {
        return { provider: 'webspeech', text: cleaned };
      }
      if (p === 'fish') {
        var f = t.fish;
        if (!f.apiKey.trim()) throw new Error('请先在语音中心填写 Fish Audio API Key');
        var base = String(f.baseUrl || 'https://api.fish.audio').trim().replace(/\/+$/, '');
        var url = /\/v1\/tts$/i.test(base) ? base : (base + '/v1/tts');
        var headers = {
          'Content-Type': 'application/json',
          Authorization: 'Bearer ' + f.apiKey.trim()
        };
        if (f.model && f.model.trim()) headers.model = f.model.trim();
        var body = {
          text: cleaned,
          format: 'mp3',
          latency: 'balanced',
          prosody: { speed: Number(f.speed) || 0.9, volume: Number(f.volume) || 0 }
        };
        var ref = (opts && opts.voiceId) || bound || f.referenceId.trim();
        if (ref) body.reference_id = ref;
        return { provider: 'fish', url: url, method: 'POST', headers: headers, body: JSON.stringify(body), respType: 'blob' };
      }
      if (p === 'minimax') {
        var mm = t.minimax;
        if (!mm.apiKey.trim() || !mm.groupId.trim()) throw new Error('请先填写 MiniMax API Key 与 Group ID');
        var mBase = String(mm.baseUrl || 'https://api.minimax.chat/v1/t2a_v2').trim();
        var mUrl = mBase + (mBase.indexOf('?') >= 0 ? '&' : '?') + 'GroupId=' + encodeURIComponent(mm.groupId.trim());
        var vid = (opts && opts.voiceId) || bound || mm.voiceId || 'female-shaonv';
        return {
          provider: 'minimax',
          url: mUrl,
          method: 'POST',
          headers: { Authorization: 'Bearer ' + mm.apiKey.trim(), 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: mm.model || 'speech-02-hd',
            text: cleaned,
            stream: false,
            voice_setting: { voice_id: vid, speed: Number(mm.speed) || 0.9, vol: 1, pitch: 0, emotion: mm.emotion || 'calm' },
            audio_setting: { sample_rate: 32000, bitrate: 128000, format: 'mp3' }
          }),
          respType: 'minimax_hex'
        };
      }
      if (p === 'openai') {
        var oa = t.openai;
        if (!oa.baseUrl.trim()) throw new Error('请先填写 OpenAI TTS 接口地址');
        var oh = { 'Content-Type': 'application/json' };
        if (oa.apiKey.trim()) oh.Authorization = 'Bearer ' + oa.apiKey.trim();
        var ov = (opts && opts.voiceId) || bound || oa.voice || 'nova';
        return {
          provider: 'openai',
          url: oa.baseUrl.trim(),
          method: 'POST',
          headers: oh,
          body: JSON.stringify({ model: oa.model || 'tts-1', input: cleaned, voice: ov, speed: Number(oa.speed) || 0.95, response_format: 'mp3' }),
          respType: 'blob'
        };
      }
      if (p === 'local') {
        var lc = t.local;
        if (!lc.endpoint.trim()) throw new Error('请先填写本地 TTS 端点地址');
        var lh = { 'Content-Type': 'application/json' };
        try { lh = JSON.parse(lc.headersJson || '{}'); } catch (e) {}
        var lv = (opts && opts.voiceId) || bound || lc.voice || '';
        var escJ = function (v) { return JSON.stringify(String(v == null ? '' : v)).slice(1, -1); };
        if (lc.method === 'GET') {
          var gu = lc.endpoint
            .split('{{text}}').join(encodeURIComponent(cleaned))
            .split('{{voice}}').join(encodeURIComponent(lv))
            .split('{{speed}}').join(String(lc.speed || 0.9));
          return { provider: 'local', url: gu, method: 'GET', headers: lh, body: undefined, respType: 'blob' };
        }
        var lb = (lc.bodyTemplate || '{}')
          .split('{{text}}').join(escJ(cleaned))
          .split('{{voice}}').join(escJ(lv))
          .split('{{speed}}').join(String(lc.speed || 0.9));
        return { provider: 'local', url: lc.endpoint.trim(), method: 'POST', headers: lh, body: lb, respType: 'blob' };
      }
      // custom relay
      var cu = t.custom;
      if (!cu.url.trim()) throw new Error('请先填写自定义中转合成地址');
      var ch = { 'Content-Type': 'application/json' };
      if (cu.authStyle === 'x-api-key' && cu.apiKey) ch['x-api-key'] = cu.apiKey;
      else if (cu.authStyle === 'raw' && cu.apiKey) ch.Authorization = cu.apiKey;
      else if (cu.authStyle === 'bearer' && cu.apiKey) ch.Authorization = 'Bearer ' + cu.apiKey;
      if (cu.model && cu.modelHdr) ch[cu.modelHdr] = cu.model;
      var cb = { text: cleaned, format: 'mp3' };
      var cv = (opts && opts.voiceId) || bound || cu.voice;
      if (cv && cu.voiceField) cb[cu.voiceField] = cv;
      return { provider: 'custom', url: cu.url.trim(), method: 'POST', headers: ch, body: JSON.stringify(cb), respType: 'blob' };
    }

    function updateMiniBar() {
      var pill = $('#pill-tts-txt');
      if (pill) pill.textContent = '实时TTS：' + providerLabel(CFG.tts.provider);
      if (typeof VOICE_PACK !== 'undefined' && VOICE_PACK.updateBar) VOICE_PACK.updateBar();
    }

    function stop() {
      playing = false;
      currentText = '';
      if (abortCtrl) { try { abortCtrl.abort(); } catch (e) {} abortCtrl = null; }
      if (activeAudio) {
        try { activeAudio.pause(); activeAudio.src = ''; } catch (e) {}
        activeAudio = null;
      }
      if (activeUrl) {
        try { URL.revokeObjectURL(activeUrl); } catch (e) {}
        activeUrl = null;
      }
      try {
        if (WIN.speechSynthesis && WIN.speechSynthesis.cancel) WIN.speechSynthesis.cancel();
      } catch (e) {}
      updateMiniBar();
    }

    function speak(text, opts) {
      stop();
      var req;
      try { req = buildRequest(text, opts || {}); }
      catch (err) {
        ttsLog('合成跳过：' + err.message, 'err');
        toast(err.message);
        return Promise.reject(err);
      }
      playing = true;
      currentText = req.text || String(text).slice(0, 60);
      updateMiniBar();

      if (req.provider === 'webspeech') {
        return new Promise(function (resolve, reject) {
          try {
            var syn = WIN.speechSynthesis || window.speechSynthesis;
            var Utt = WIN.SpeechSynthesisUtterance || window.SpeechSynthesisUtterance;
            if (!syn || !Utt) throw new Error('当前浏览器不支持内置语音合成');
            var u = new Utt(req.text);
            u.lang = 'zh-CN';
            u.rate = Number(CFG.tts.webspeech.rate) || 0.9;
            u.pitch = Number(CFG.tts.webspeech.pitch) || 1.0;
            u.volume = clamp((Number(CFG.tts.volume) || 90) / 100, 0, 1);
            var voices = syn.getVoices ? syn.getVoices() : [];
            if (CFG.tts.webspeech.voiceName) {
              for (var i = 0; i < voices.length; i++) {
                if (voices[i].name === CFG.tts.webspeech.voiceName) { u.voice = voices[i]; break; }
              }
            }
            u.onend = function () { playing = false; updateMiniBar(); resolve(); };
            u.onerror = function (ev) { playing = false; updateMiniBar(); reject(new Error('内置语音失败：' + (ev && ev.error || 'unknown'))); };
            ttsLog('浏览器语音播报：' + req.text.slice(0, 32), 'ok');
            syn.speak(u);
          } catch (e) {
            playing = false; updateMiniBar();
            ttsLog(e.message, 'err');
            reject(e);
          }
        });
      }

      abortCtrl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
      var t0 = Date.now();
      ttsLog('请求 ' + providerLabel(req.provider) + ' → ' + req.url, 'hi');
      var fetchOpts = { method: req.method, headers: req.headers, signal: abortCtrl ? abortCtrl.signal : undefined };
      if (req.body !== undefined) fetchOpts.body = req.body;

      return fetch(req.url, fetchOpts).then(function (res) {
        if (!res.ok) {
          return res.text().catch(function () { return ''; }).then(function (tx) {
            throw new Error(providerLabel(req.provider) + ' 返回 ' + res.status + '：' + tx.slice(0, 120));
          });
        }
        if (req.respType === 'minimax_hex') {
          return res.json().then(function (j) {
            var hex = j && j.data && j.data.audio;
            if (!hex) throw new Error('MiniMax 返回无音频：' + ((j && j.base_resp && j.base_resp.status_msg) || 'empty'));
            var bytes = hexToBytes(hex);
            return new Blob([bytes], { type: 'audio/mpeg' });
          });
        }
        return res.blob();
      }).then(function (blob) {
        if (!playing) return;
        var ms = Date.now() - t0;
        ttsLog('合成成功 · ' + ms + 'ms · ' + (blob.size / 1024).toFixed(1) + ' KB', 'ok');
        activeUrl = URL.createObjectURL(blob);
        activeAudio = new Audio(activeUrl);
        activeAudio.volume = clamp((Number(CFG.tts.volume) || 90) / 100, 0, 1);
        return new Promise(function (resolve, reject) {
          activeAudio.onended = function () { stop(); resolve(); };
          activeAudio.onerror = function () { stop(); reject(new Error('音频解码播放失败')); };
          activeAudio.play().catch(function (e) { stop(); reject(e); });
        });
      }).catch(function (err) {
        if (err && err.name === 'AbortError') return;
        playing = false; updateMiniBar();
        ttsLog('合成失败：' + ((err && err.message) || err), 'err');
        toast('语音合成失败：' + ((err && err.message) || err), 3200);
        throw err;
      });
    }

    return {
      speak: speak,
      stop: stop,
      isPlaying: function () { return playing; },
      currentText: function () { return currentText; },
      providerLabel: providerLabel,
      buildRequest: buildRequest,
      cleanText: cleanText,
      resolveCharVoice: resolveCharVoice,
      updateMiniBar: updateMiniBar
    };
  })();

  /* =========================================================
   * 4B. 离线内置「Drama-3 系统语音提示包」（开机 / 启动 App / 急停零延迟播报）
   * ======================================================= */
  var VPACK_CUSTOM_KEY = 'linkos_vpack_custom_v1';
  var VOICE_PACK = (function () {
    var rawPack = ENV.VOICE_PACK || { packName: '水彩默认提示音', slots: [] };
    var packs = Array.isArray(rawPack.packs) && rawPack.packs.length
      ? rawPack.packs
      : [{ id: 'default', label: rawPack.packName || '默认音色', badge: '默认', slots: rawPack.slots || [] }];
    var defaultPackId = rawPack.defaultPackId || (packs[0] && packs[0].id) || 'default';
    var customAudio = {};
    var curAudio = null;
    var actx = null;

    try { customAudio = JSON.parse(localStorage.getItem(VPACK_CUSTOM_KEY) || '{}') || {}; } catch (e) { customAudio = {}; }
    function saveCustom() {
      try { localStorage.setItem(VPACK_CUSTOM_KEY, JSON.stringify(customAudio)); } catch (e) { toast('音频体积过大，本地存储保存失败'); }
    }

    function getActivePackId() {
      var want = CFG.voicePack && CFG.voicePack.packId;
      if (want && packs.some(function (p) { return p.id === want; })) return want;
      return defaultPackId;
    }

    function getActivePack() {
      var pid = getActivePackId();
      for (var i = 0; i < packs.length; i++) if (packs[i].id === pid) return packs[i];
      return packs[0] || { id: 'default', label: '默认音色', badge: '', slots: [] };
    }

    function getPacks() {
      return packs.map(function (p) {
        var sls = p.slots || [];
        var cnt = sls.filter(function (s) { return !!(customAudio[p.id + ':' + s.id] || s.audio); }).length;
        return {
          id: p.id,
          label: p.label || p.id,
          badge: p.badge || '',
          isDefault: p.id === defaultPackId,
          count: cnt,
          total: sls.length
        };
      });
    }

    function setActivePack(packId, preview) {
      if (!packs.some(function (p) { return p.id === packId; })) return false;
      if (!CFG.voicePack) CFG.voicePack = { enabled: false, volume: 85, packId: packId, v2DefaultOff: true };
      CFG.voicePack.packId = packId;
      saveConfig();
      renderList();
      updateBar();
      if (preview) play('boot', true);
      return true;
    }

    function getSlots() {
      var pk = getActivePack();
      return (pk.slots || []).map(function (sl) {
        var cKey = pk.id + ':' + sl.id;
        var customUri = customAudio[cKey] || customAudio[sl.id] || '';
        return {
          id: sl.id,
          label: sl.label,
          text: sl.text,
          audio: customUri || sl.audio || '',
          isCustom: !!customUri,
          hasVoice: !!(customUri || sl.audio)
        };
      });
    }

    function bakedCount() {
      return getSlots().filter(function (s) { return s.hasVoice; }).length;
    }

    function playChime(slotId) {
      try {
        var AC = WIN.AudioContext || WIN.webkitAudioContext;
        if (!AC) return;
        if (!actx) actx = new AC();
        if (actx.state === 'suspended') actx.resume();
        var now = actx.currentTime;
        var vol = clamp((Number(CFG.voicePack && CFG.voicePack.volume) || 85) / 100, 0, 1) * 0.16;
        var notes = [587.33, 783.99]; // D5 -> G5 soft watercolor plink
        if (slotId === 'boot') notes = [523.25, 659.25, 783.99, 1046.5];
        else if (slotId === 'panic') notes = [523.25, 392.0];
        else if (slotId === 'sync') notes = [659.25, 880.0, 1046.5];
        else if (slotId === 'open_sleep') notes = [440.0, 523.25, 659.25];
        notes.forEach(function (freq, idx) {
          var osc = actx.createOscillator();
          var g = actx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, now + idx * 0.065);
          g.gain.setValueAtTime(0.0001, now + idx * 0.065);
          g.gain.exponentialRampToValueAtTime(Math.max(0.001, vol), now + idx * 0.065 + 0.015);
          g.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.065 + 0.24);
          osc.connect(g); g.connect(actx.destination);
          osc.start(now + idx * 0.065);
          osc.stop(now + idx * 0.065 + 0.26);
        });
      } catch (e) {}
    }

    function stop() {
      if (curAudio) {
        try { curAudio.pause(); curAudio.src = ''; } catch (e) {}
        curAudio = null;
      }
    }

    function play(slotId, force) {
      if (!force && (!CFG.voicePack || !CFG.voicePack.enabled)) return false;
      stop();
      var slots = getSlots();
      var hit = null;
      for (var i = 0; i < slots.length; i++) if (slots[i].id === slotId) { hit = slots[i]; break; }
      if (hit && hit.audio) {
        try {
          curAudio = new Audio(hit.audio);
          curAudio.volume = clamp((Number(CFG.voicePack && CFG.voicePack.volume) || 85) / 100, 0, 1);
          curAudio.play().catch(function () {});
          return true;
        } catch (e) {}
      }
      playChime(slotId);
      return true;
    }

    function setCustomAudio(slotId, dataUri) {
      var cKey = getActivePackId() + ':' + slotId;
      if (dataUri) customAudio[cKey] = dataUri;
      else { delete customAudio[cKey]; delete customAudio[slotId]; }
      saveCustom();
      renderList();
      updateBar();
    }

    function updateBar() {
      var on = !!(CFG.voicePack && CFG.voicePack.enabled);
      var pk = getActivePack();
      var cnt = bakedCount();
      var total = getSlots().length;
      var tEl = $('#vm-title');
      var sEl = $('#vm-sub');
      var tog = $('#vm-toggle');
      var badge = $('#vp-pack-badge');
      if (tEl) tEl.textContent = '系统语音 · ' + (pk.label || '提示音') + (on ? '（已开）' : '（静音）');
      if (sEl) {
        sEl.textContent = cnt > 0
          ? (on ? ('离线播报已开启 · ' + cnt + '/' + total + ' 句就绪（点「试听」可预览）') : ('默认已静音 · 已内置 ' + packs.length + ' 套音色，点「关」开启'))
          : ('当前水彩风铃提示音（待录 Drama-3 语音，点右侧试听）');
      }
      if (tog) {
        tog.textContent = on ? '开' : '关';
        tog.classList.toggle('ok', on);
      }
      if (badge) badge.textContent = cnt > 0 ? ((pk.label || 'Drama-3') + ' ' + cnt + '/' + total) : '水彩风铃';
    }

    function renderPackPicker() {
      var wrap = $('#vp-pack-field');
      var box = $('#vp-pack-chips');
      if (!box) return;
      if (wrap) wrap.hidden = packs.length <= 1;
      var activeId = getActivePackId();
      box.innerHTML = getPacks().map(function (p) {
        var on = p.id === activeId;
        var tag = p.badge ? (p.badge + ' · ') : '';
        var def = p.isDefault ? '（默认）' : '';
        return '<button class="chip' + (on ? ' on' : '') + '" data-vp-pack="' + escHtml(p.id) + '" type="button">'
          + escHtml(tag + p.label + def) + '</button>';
      }).join('');
      box.querySelectorAll('[data-vp-pack]').forEach(function (b) {
        b.addEventListener('click', function () {
          var pid = b.dataset.vpPack;
          setActivePack(pid, true);
          var pk = getActivePack();
          toast('已切换系统音色：' + (pk.label || pid));
        });
      });
    }

    function renderList() {
      renderPackPicker();
      var box = $('#vp-list');
      if (!box) return;
      var slots = getSlots();
      box.innerHTML = slots.map(function (sl) {
        var tag = sl.hasVoice ? (sl.isCustom ? '已替换音频' : 'Drama-3 内嵌') : '风铃兜底';
        return '<div class="list-item">'
          + '<div class="li-main"><b>' + escHtml(sl.label) + ' <small style="opacity:.68">[' + tag + ']</small></b>'
          + '<span>' + escHtml(sl.text) + '</span></div>'
          + '<button class="btn sm ok" data-vp-play="' + escHtml(sl.id) + '" type="button">▶</button>'
          + '<button class="btn sm" data-vp-up="' + escHtml(sl.id) + '" type="button">换音</button>'
          + (sl.isCustom ? '<button class="btn sm danger" data-vp-clr="' + escHtml(sl.id) + '" type="button">原</button>' : '')
          + '</div>';
      }).join('');
      box.querySelectorAll('[data-vp-play]').forEach(function (b) {
        b.addEventListener('click', function () { play(b.dataset.vpPlay, true); });
      });
      box.querySelectorAll('[data-vp-up]').forEach(function (b) {
        b.addEventListener('click', function () {
          var inp = $('#file-vp-slot');
          if (!inp) return;
          inp.dataset.slotId = b.dataset.vpUp;
          inp.click();
        });
      });
      box.querySelectorAll('[data-vp-clr]').forEach(function (b) {
        b.addEventListener('click', function () {
          setCustomAudio(b.dataset.vpClr, '');
          toast('已恢复默认提示音');
        });
      });
    }

    return {
      play: play,
      stop: stop,
      getPacks: getPacks,
      getActivePackId: getActivePackId,
      setActivePack: setActivePack,
      getSlots: getSlots,
      bakedCount: bakedCount,
      setCustomAudio: setCustomAudio,
      updateBar: updateBar,
      renderList: renderList
    };
  })();

  /* =========================================================
   * 5. 配置跨 App 同步（核心价值：一处填好，全机生效）
   * ======================================================= */
  function syncConfigToApp(appId, inst) {
    if (!inst || !inst.state) return;
    var S = inst.state;
    var tv = CFG.tavern;

    if (tv.holder && tv.holder.trim()) S.holder = tv.holder.trim();
    if ('inject' in S) S.inject = !!tv.inject;
    if ('manageWb' in S) S.manageWb = (tv.wbPolicy !== 'off');
    if ('haptic' in S) S.haptic = !!tv.haptic;
    if ('hapticTap' in S) S.hapticTap = !!tv.haptic;
    if ('sendMode' in S) {
      if (appId === 'hypno' || appId === 'spank') S.sendMode = tv.sendMode === 'slash' ? 'trigger' : 'generate';
      else S.sendMode = tv.sendMode === 'slash' ? 'slash' : 'generate';
    }

    if (CFG.tts.syncManaged) {
      var t = CFG.tts;
      if ((appId === 'sleep' || appId === 'fm') && S.fish && S.minimax && S.openai) {
        if (appId === 'sleep') {
          var sleepProv = (t.provider === 'custom') ? 'fish' : t.provider;
          if (sleepProv === 'webspeech') sleepProv = 'yujie';
          else if (sleepProv === 'fish' && !String(t.fish.apiKey || '').trim()) sleepProv = 'yujie';
          else if (sleepProv === 'minimax' && (!String(t.minimax.apiKey || '').trim() || !String(t.minimax.groupId || '').trim())) sleepProv = 'yujie';
          else if (sleepProv === 'openai' && !String(t.openai.apiKey || '').trim()) sleepProv = 'yujie';
          S.provider = sleepProv;
        } else {
          S.provider = (t.provider === 'custom') ? 'fish' : t.provider;
        }
        S.ttsVolume = clamp((Number(t.volume) || 90) / 100, 0, 1);
        S.fish.apiKey = t.fish.apiKey;
        S.fish.baseUrl = t.fish.baseUrl;
        S.fish.referenceId = t.fish.referenceId;
        S.fish.model = t.fish.model;
        S.fish.speed = t.fish.speed;
        S.minimax.apiKey = t.minimax.apiKey;
        S.minimax.groupId = t.minimax.groupId;
        S.minimax.baseUrl = t.minimax.baseUrl;
        S.minimax.model = t.minimax.model;
        S.minimax.voiceId = (appId === 'sleep' && (!t.minimax.voiceId || t.minimax.voiceId === 'female-shaonv'))
          ? 'female-yujie'
          : t.minimax.voiceId;
        S.minimax.emotion = t.minimax.emotion;
        S.minimax.speed = t.minimax.speed;
        S.openai.apiKey = t.openai.apiKey;
        S.openai.baseUrl = t.openai.baseUrl;
        S.openai.model = t.openai.model;
        S.openai.voice = t.openai.voice;
        S.openai.speed = t.openai.speed;
        if (S.local) {
          S.local.preset = t.local.preset;
          S.local.endpoint = t.local.endpoint;
          S.local.method = t.local.method;
          S.local.voice = t.local.voice;
          S.local.bodyTemplate = t.local.bodyTemplate;
        }
        if (S.webspeech) {
          S.webspeech.voiceName = t.webspeech.voiceName;
          S.webspeech.rate = t.webspeech.rate;
          S.webspeech.pitch = t.webspeech.pitch;
        }
        if (!S.characterVoices) S.characterVoices = {};
        Object.keys(t.charVoices || {}).forEach(function (cn) {
          var rec = t.charVoices[cn];
          if (!rec || !rec.mainId) return;
          S.characterVoices[cn] = Object.assign({}, S.characterVoices[cn] || {}, {
            fishReferenceId: rec.mainId,
            minimaxVoiceId: rec.mainId,
            openaiVoice: rec.mainId,
            localVoice: rec.mainId
          });
        });
      }

      if (appId === 'toy' && 'ttsPlatform' in S) {
        S.voiceVol = Number(t.volume) || 80;
        var boundMain = TTS.resolveCharVoice(false);
        var boundAlt = TTS.resolveCharVoice(true);
        if (t.provider === 'fish') {
          S.ttsPlatform = 'fish';
          S.ttsTransport = 'direct';
          var fb = String(t.fish.baseUrl || 'https://api.fish.audio').replace(/\/+$/, '');
          S.ttsTarget = /\/v1\/tts$/i.test(fb) ? fb : (fb + '/v1/tts');
          S.ttsKey = t.fish.apiKey;
          S.ttsModel = t.fish.model || 's1';
          S.ttsVoice = boundMain || t.fish.referenceId;
          S.ttsVoiceTease = boundAlt || S.ttsVoice;
          S.ttsSpeed = Number(t.fish.speed) || 1;
          S.ttsAuth = 'bearer';
        } else if (t.provider === 'openai') {
          S.ttsPlatform = 'openai';
          S.ttsTransport = 'direct';
          S.ttsTarget = t.openai.baseUrl;
          S.ttsKey = t.openai.apiKey;
          S.ttsModel = t.openai.model || 'tts-1';
          S.ttsVoice = boundMain || t.openai.voice;
          S.ttsVoiceTease = boundAlt || S.ttsVoice;
          S.ttsSpeed = Number(t.openai.speed) || 1;
          S.ttsAuth = 'bearer';
        } else if (t.provider === 'custom') {
          S.ttsPlatform = 'custom';
          S.ttsTransport = 'direct';
          S.ttsTarget = t.custom.url;
          S.ttsKey = t.custom.apiKey;
          S.ttsModel = t.custom.model;
          S.ttsVoice = boundMain || t.custom.voice;
          S.ttsVoiceTease = boundAlt || S.ttsVoice;
          S.ttsAuth = t.custom.authStyle || 'bearer';
          S.ttsModelHdr = t.custom.modelHdr || 'model';
          S.ttsRefField = t.custom.voiceField || 'reference_id';
        }
      }
    }

    if (inst.onConfigSync) {
      try { inst.onConfigSync(); } catch (e) {}
    }
  }

  function syncConfigToAllApps() {
    Object.keys(INSTANCES).forEach(function (aid) {
      syncConfigToApp(aid, INSTANCES[aid]);
    });
  }

  /* =========================================================
   * 6. App 注册表、Shadow DOM 懒挂载与后台保活调度
   * ======================================================= */
  var APPS = [];        // ordered app definitions
  var DEV_APPS = Array.isArray(ENV.DEV_APPS) ? ENV.DEV_APPS : [];
  var APP_MAP = {};     // id -> spec
  var INSTANCES = {};   // id -> { slot, shadow, state, getStatus, stop, dispose, onOpen, onHide, onConfigSync }
  var activeAppId = null;
  var activeSysView = null;

  var EMBED_OVERRIDE_CSS = [
    // The slot's inline display controls which mounted app is visible.
    ':host{position:absolute!important;inset:0!important;width:100%!important;height:100%!important;--safe-t:0px!important;--safe-b:0px!important;}',
    '#shell{position:relative!important;inset:auto!important;left:auto!important;top:auto!important;width:100%!important;height:100%!important;max-height:none!important;min-height:0!important;border:0!important;border-radius:0!important;box-shadow:none!important;}',
    '.phone-cam{display:none!important;}',
    '.bar{padding-top:8px!important;}',
    '#btn-close,#tab-hide{display:none!important;}'
  ].join('\n');

  function registerApp(spec) {
    if (!spec || !spec.id) throw new Error('registerApp 需要 id');
    if (APP_MAP[spec.id]) {
      // Update existing
      var idx = APPS.findIndex(function (x) { return x.id === spec.id; });
      if (idx >= 0) APPS[idx] = spec;
    } else {
      APPS.push(spec);
    }
    APP_MAP[spec.id] = spec;
    renderHomeGrids();
    renderStoreList();
    return spec;
  }

  function makeAppSdk(appId, slotEl) {
    return {
      appId: appId,
      version: VERSION,
      getConfig: function () { return deepClone(CFG); },
      proxyTH: function (rawFn, name) { return proxyTH(appId, rawFn, name); },
      tts: TTS,
      toast: toast,
      haptic: hapticTap,
      goHome: goHome,
      toggleFit: toggleFit,
      viewport: function () {
        var r = slotEl.getBoundingClientRect();
        return { w: Math.max(280, Math.round(r.width) || 382), h: Math.max(400, Math.round(r.height) || 680) };
      },
      onReply: function (text, heart, author) {
        LAST_REPLY_BY_APP[appId] = { text: text || '', heart: heart || '', author: author || effectiveCharName(), at: nowTs() };
        if (appId !== 'sleep' && appId !== 'toy' && appId !== 'fm' && CFG.tts.autoRead !== 'off') {
          var speakPayload = CFG.tts.autoRead === 'heart' ? (heart || text) : text;
          if (speakPayload) {
            TTS.speak(speakPayload, { mode: CFG.tts.autoRead }).catch(function () {});
          }
        }
      },
      registerState: function (stateObj, hooks) {
        if (INSTANCES[appId]) {
          INSTANCES[appId].state = stateObj;
          if (hooks) Object.assign(INSTANCES[appId], hooks);
          syncConfigToApp(appId, INSTANCES[appId]);
        }
      }
    };
  }

  function mountAppIfNeeded(appId) {
    if (INSTANCES[appId]) return INSTANCES[appId];
    var spec = APP_MAP[appId];
    if (!spec) return null;

    var mountRoot = $('#app-mount');
    var slot = DOC.createElement('div');
    slot.className = 'app-host-slot';
    slot.dataset.app = appId;
    slot.style.display = 'none';
    mountRoot.appendChild(slot);

    var shadow = slot.attachShadow({ mode: 'open' });
    var sdk = makeAppSdk(appId, slot);

    var inst = {
      id: appId,
      spec: spec,
      slot: slot,
      shadow: shadow,
      skinEl: null,
      sdk: sdk,
      state: null,
      foreign: [],
      getStatus: function () { return { active: false, alert: false, badge: '' }; },
      stop: function () {},
      dispose: function () {},
      onOpen: function () {},
      onHide: function () {},
      onConfigSync: function () {}
    };
    INSTANCES[appId] = inst;

    try {
      var res = spec.mount(shadow, sdk, {
        DOC: DOC, WIN: WIN, NAV: NAV, MOUNT: MOUNT,
        EMBED_OVERRIDE_CSS: EMBED_OVERRIDE_CSS,
        trackListener: function (target, ev, fn, opt) { inst.foreign.push([target, ev, fn, opt]); }
      });
      // Append dynamic Scheme-C watercolor overlay <style> AFTER app's own <style>
      var skinEl = DOC.createElement('style');
      skinEl.setAttribute('data-os-skin', '1');
      shadow.appendChild(skinEl);
      inst.skinEl = skinEl;
      applySkinToAppInstance(appId, inst);
      if (res && typeof res === 'object') {
        if (res.state) inst.state = res.state;
        if (res.getStatus) inst.getStatus = res.getStatus;
        if (res.stop) inst.stop = res.stop;
        if (res.dispose) inst.dispose = res.dispose;
        if (res.onOpen) inst.onOpen = res.onOpen;
        if (res.onHide) inst.onHide = res.onHide;
        if (res.onConfigSync) inst.onConfigSync = res.onConfigSync;
      }
      syncConfigToApp(appId, inst);
      osLog('已启动 App：' + spec.name + (spec.version ? ' v' + spec.version : ''), 'ok');
    } catch (err) {
      osLog('挂载 App 失败 (' + appId + ')：' + ((err && err.message) || err), 'err');
      shadow.innerHTML = '<div style="padding:20px;color:#ff6b8b;font-family:sans-serif"><h3>启动失败：' + escHtml(spec.name) + '</h3><pre style="white-space:pre-wrap;font-size:12px">' + escHtml((err && err.stack) || err) + '</pre></div>';
    }
    return inst;
  }

  function applySkinToAppInstance(appId, inst) {
    if (!inst || !inst.skinEl) return;
    if (CFG.ui.unifyAppSkin && typeof ENV.GET_APP_SKIN_CSS === 'function') {
      inst.skinEl.textContent = ENV.GET_APP_SKIN_CSS(appId, CFG.ui.theme || 'watercolor');
    } else {
      inst.skinEl.textContent = '';
    }
  }

  function applyImmersiveBar(appId) {
    var ph = $('#phone');
    var skinBtn = $('#an-skin');
    if (skinBtn) skinBtn.textContent = CFG.ui.unifyAppSkin ? (isTiffany() ? '🎨 丝缎' : '🎨 水彩') : '🎨 原版';
    if (!ph) return;
    if (!appId || CFG.ui.unifyAppSkin) {
      ph.classList.remove('native-bar');
      ['--nb-bg', '--nb-nav', '--nb-ink', '--nb-line', '--nb-pill'].forEach(function (k) {
        if (ph.style && ph.style.removeProperty) ph.style.removeProperty(k);
      });
      return;
    }
    var map = ENV.NATIVE_BAR_THEMES || {};
    var nb = map[appId];
    if (!nb) {
      ph.classList.remove('native-bar');
      return;
    }
    ph.classList.add('native-bar');
    if (ph.style && ph.style.setProperty) {
      ph.style.setProperty('--nb-bg', nb.bg);
      ph.style.setProperty('--nb-nav', nb.navBg);
      ph.style.setProperty('--nb-ink', nb.ink);
      ph.style.setProperty('--nb-line', nb.border);
      ph.style.setProperty('--nb-pill', nb.pillBg);
    }
  }

  function applySkinToAllApps() {
    Object.keys(INSTANCES).forEach(function (aid) {
      applySkinToAppInstance(aid, INSTANCES[aid]);
    });
    applyImmersiveBar(activeAppId);
  }

  function openApp(appId) {
    navigationTap(10);
    closeIslandPop();
    closeSystemViews();
    var spec = APP_MAP[appId];
    if (!spec) { toast('未找到应用：' + appId); return; }

    // Hide previously visible app (keep alive in background!)
    if (activeAppId && activeAppId !== appId && INSTANCES[activeAppId]) {
      INSTANCES[activeAppId].slot.style.display = 'none';
      try { INSTANCES[activeAppId].onHide(); } catch (e) {}
    }

    var inst = mountAppIfNeeded(appId);
    if (!inst) return;

    activeAppId = appId;
    $('#os-appstage').hidden = false;
    $('#an-title').textContent = spec.name + (spec.sub ? ' · ' + spec.sub : '');
    inst.slot.style.display = 'block';
    applySkinToAppInstance(appId, inst);
    applyImmersiveBar(appId);
    syncConfigToApp(appId, inst);
    try { inst.onOpen(); } catch (e) {}
    VOICE_PACK.play('open_' + appId);

    // Notify canvases inside the mounted shadow DOM to measure new viewport
    setTimeout(function () {
      try { WIN.dispatchEvent(new Event('resize')); } catch (e) {}
    }, 30);

    updateDockState();
    refreshDynamicIsland();
  }

  function goHome() {
    navigationTap(8);
    closeIslandPop();
    closeSystemViews();
    if (activeAppId && INSTANCES[activeAppId]) {
      INSTANCES[activeAppId].slot.style.display = 'none';
      try { INSTANCES[activeAppId].onHide(); } catch (e) {}
    }
    activeAppId = null;
    applyImmersiveBar(null);
    $('#os-appstage').hidden = true;
    updateDockState();
    refreshDynamicIsland();
  }

  function disposeApp(appId, silent) {
    var inst = INSTANCES[appId];
    if (!inst) return;
    try { inst.stop(); } catch (e) {}
    try { inst.dispose(); } catch (e) {}
    inst.foreign.forEach(function (x) {
      try { x[0].removeEventListener(x[1], x[2], x[3]); } catch (e) {}
    });
    if (inst.slot && inst.slot.parentNode) inst.slot.parentNode.removeChild(inst.slot);
    delete INSTANCES[appId];
    if (activeAppId === appId) {
      activeAppId = null;
      $('#os-appstage').hidden = true;
    }
    if (!silent) {
      osLog('已释放后台进程：' + (inst.spec ? inst.spec.name : appId), '');
      toast('已关闭 ' + (inst.spec ? inst.spec.name : appId));
    }
    refreshDynamicIsland();
    renderRecents();
    renderStoreList();
    updateDockState();
  }

  function panicStopAll() {
    hapticTap([30, 40, 30]);
    TTS.stop();
    try { if ('vibrate' in NAV && NAV.vibrate) NAV.vibrate(0); } catch (e) {}
    Object.keys(INSTANCES).forEach(function (aid) {
      try { INSTANCES[aid].stop(); } catch (e) {}
    });
    closeIslandPop();
    refreshDynamicIsland();
    VOICE_PACK.play('panic');
    osLog('已触发全局急停（全部感官输出与语音已停止）', 'hi');
    toast('■ 已全局急停所有装置与语音');
  }

  /* =========================================================
   * 7. 自定义 HTML 扩展插槽（运行时热装新 LINK App）
   * ======================================================= */
  function loadCustomApps() {
    try {
      var list = JSON.parse(localStorage.getItem(CUSTOM_APPS_KEY) || '[]');
      if (Array.isArray(list)) {
        list.forEach(function (item) { registerCustomHtmlApp(item, false); });
      }
    } catch (e) {}
  }

  function saveCustomAppsList(list) {
    try { localStorage.setItem(CUSTOM_APPS_KEY, JSON.stringify(list)); }
    catch (e) { toast('本地存储空间不足，无法保存此 App'); }
  }

  function getCustomAppsRaw() {
    try { return JSON.parse(localStorage.getItem(CUSTOM_APPS_KEY) || '[]'); } catch (e) { return []; }
  }

  function buildCustomIconSvg(glyph, color) {
    var g = escHtml((glyph || 'LK').slice(0, 3).toUpperCase());
    var c = color || '#a86bff';
    return '<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">'
      + '<rect x="4" y="4" width="56" height="56" rx="16" fill="' + c + '" opacity=".22" stroke="' + c + '" stroke-width="2.5"/>'
      + '<text x="32" y="39" text-anchor="middle" fill="' + c + '" font-size="20" font-weight="900" font-family="sans-serif">' + g + '</text>'
      + '</svg>';
  }

  function registerCustomHtmlApp(item, persist) {
    if (!item || !item.id || !item.html) return;
    var spec = {
      id: item.id,
      name: item.name || item.id,
      sub: item.sub || '自定义插件',
      version: 'custom',
      custom: true,
      accent: item.accent || '#a86bff',
      iconSvg: buildCustomIconSvg(item.glyph || item.name.slice(0, 2), item.accent || '#a86bff'),
      mount: function (shadow, sdk, env) {
        var html = item.html;
        var styleM = html.match(/<style[^>]*>([\s\S]*?)<\/style>/i);
        var css = styleM ? styleM[1] : '';
        var shellStart = html.indexOf('<div id="shell"');
        var scriptAt = html.indexOf('<script>', shellStart >= 0 ? shellStart : 0);
        var bodyHtml = (shellStart >= 0 && scriptAt > shellStart)
          ? html.slice(shellStart, scriptAt).trim()
          : (html.match(/<body[^>]*>([\s\S]*?)<script/i) || ['', '<div id="shell">无内容</div>'])[1];
        var js = scriptAt >= 0 ? html.slice(scriptAt + 8, html.lastIndexOf('</scr' + 'ipt>')) : '';

        // Apply standard LINK family Shadow DOM rewrite rules
        var rules = [
          ['document.querySelectorAll(', 'ROOT.querySelectorAll('],
          ['document.querySelector(', 'ROOT.querySelector('],
          ['window.addEventListener(', 'ONWIN('],
          ['window.removeEventListener(', 'OFFWIN('],
          ['document.addEventListener(', 'ONDOC('],
          ['document.body.appendChild(ta);', 'MOUNT(ta);'],
          ["('vibrate' in navigator)", "('vibrate' in NAV)"],
          ['navigator.vibrate(', 'NAV.vibrate('],
          ['window.AudioContext || window.webkitAudioContext', 'WIN.AudioContext || WIN.webkitAudioContext'],
          ['fitSaved === null ? (window.innerWidth < 860)', 'fitSaved === null ? (viewport().w < 860)']
        ];
        rules.forEach(function (r) { js = js.split(r[0]).join(r[1]); });
        js = js.replace(/function th\(name\)\s*\{/, 'function th(name){ var __p = __SDK.proxyTH(__rawTh, name); if (__p !== undefined) return __p; return __rawTh(name); } function __rawTh(name){');

        var stEl = env.DOC.createElement('style');
        stEl.textContent = env.EMBED_OVERRIDE_CSS + '\n' + css;
        shadow.appendChild(stEl);
        var holder = env.DOC.createElement('div');
        holder.innerHTML = bodyHtml;
        while (holder.firstChild) shadow.appendChild(holder.firstChild);

        var fn = new Function(
          'ROOT', 'DOC', 'WIN', 'NAV', 'ONWIN', 'OFFWIN', 'ONDOC', 'MOUNT', 'viewport', '__SDK',
          js
        );
        fn(
          shadow, env.DOC, env.WIN, env.NAV,
          function (ev, cb, opt) { env.WIN.addEventListener(ev, cb, opt); env.trackListener(env.WIN, ev, cb, opt); },
          function (ev, cb, opt) { env.WIN.removeEventListener(ev, cb, opt); },
          function (ev, cb, opt) { env.DOC.addEventListener(ev, cb, opt); env.trackListener(env.DOC, ev, cb, opt); },
          env.MOUNT, sdk.viewport, sdk
        );
        return { getStatus: function () { return { active: false, alert: false, badge: '' }; } };
      }
    };
    registerApp(spec);
    if (persist) {
      var list = getCustomAppsRaw().filter(function (x) { return x.id !== item.id; });
      list.push(item);
      saveCustomAppsList(list);
      renderCustomAppsList();
    }
  }

  function removeCustomApp(id) {
    disposeApp(id, true);
    APPS = APPS.filter(function (x) { return x.id !== id; });
    delete APP_MAP[id];
    var list = getCustomAppsRaw().filter(function (x) { return x.id !== id; });
    saveCustomAppsList(list);
    renderHomeGrids();
    renderStoreList();
    renderCustomAppsList();
    toast('已卸载自定义插件');
  }

  /* =========================================================
   * 8. 系统视图、灵动岛与桌面渲染
   * ======================================================= */
  function openSystemView(viewId) {
    navigationTap(8);
    closeIslandPop();
    $$('.sys-view').forEach(function (el) { el.hidden = true; });
    activeSysView = viewId;
    var target = $('#' + viewId);
    if (target) target.hidden = false;
    if (viewId === 'view-settings') paintSettingsUI();
    if (viewId === 'view-voice') paintVoiceUI();
    if (viewId === 'view-store') { renderDevAppsList(); renderStoreList(); renderCustomAppsList(); }
    if (viewId === 'view-recents') renderRecents();
    updateDockState();
  }

  function closeSystemViews() {
    $$('.sys-view').forEach(function (el) { el.hidden = true; });
    activeSysView = null;
    updateDockState();
  }

  function closeIslandPop() {
    var pop = $('#island-pop');
    if (pop) pop.hidden = true;
  }

  function updateDockState() {
    syncHomeDepth();
    $('#dock-home').classList.toggle('on', !activeAppId && !activeSysView);
    $('#dock-recents').classList.toggle('on', activeSysView === 'view-recents');
    $('#dock-voice').classList.toggle('on', activeSysView === 'view-voice');
    $('#dock-settings').classList.toggle('on', activeSysView === 'view-settings');

    var bgCount = Object.keys(INSTANCES).length;
    var badge = $('#dock-bg-cnt');
    if (badge) {
      badge.textContent = String(bgCount);
      badge.classList.toggle('show', bgCount > 0);
    }
  }

  function paintHomeMood() {
    var mood = $('#hw-mood-txt');
    if (!mood) return;
    var counts = APPS.length + ' 款 LINK 家族已装机' + (DEV_APPS.length ? (' · ' + DEV_APPS.length + ' 款开发中') : '');
    mood.textContent = isTiffany() ? counts : counts + ' · 方案 C 水彩统一皮肤';
  }

  function renderHomeGrids() {
    var fam = $('#grid-family');
    var sys = $('#grid-system');
    var cnt = $('#lbl-app-count');
    if (cnt) {
      cnt.textContent = APPS.length + ' 款已装机' + (DEV_APPS.length ? (' · ' + DEV_APPS.length + ' 款开发中') : (APPS.length < 6 ? ' · 1 空位' : ''));
    }
    paintHomeMood();

    if (fam) {
      var tilesHtml = APPS.map(function (a) {
        return '<button class="app-tile" type="button" data-open-app="' + escHtml(a.id) + '">'
          + '<div class="app-icon">'
          + (a.iconSvg || '<span>APP</span>')
          + '<span class="app-badge" data-badge="' + escHtml(a.id) + '"></span>'
          + '</div>'
          + '<span class="app-name">' + escHtml(a.name) + '</span>'
          + '<span class="app-sub">' + escHtml(a.sub || '') + '</span>'
          + '</button>';
      }).join('');
      if (APPS.length < 6) {
        tilesHtml += '<button class="app-tile slot-empty" type="button" id="tile-open-slot">'
          + '<div class="app-icon">'
          + '<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg"><circle cx="32" cy="32" r="22" fill="#e6f2ff" stroke="#4b93c9" stroke-width="2.2" stroke-dasharray="5 4"/><path d="M32 22v20M22 32h20" stroke="#4b93c9" stroke-width="3.2" stroke-linecap="round"/><circle cx="46" cy="18" r="4" fill="#f4789c" stroke="#3a3335" stroke-width="1.6"/></svg>'
          + '</div>'
          + '<span class="app-name">' + (DEV_APPS.length ? '应用商城' : '待选新玩具') + '</span>'
          + '<span class="app-sub">' + (DEV_APPS.length ? (DEV_APPS.length + ' 款开发中') : '点击扩展安装') + '</span>'
          + '</button>';
      }
      fam.innerHTML = tilesHtml;
      fam.querySelectorAll('[data-open-app]').forEach(function (btn) {
        btn.addEventListener('click', function () { openApp(btn.dataset.openApp); });
      });
      var slotBtn = fam.querySelector('#tile-open-slot');
      if (slotBtn) slotBtn.addEventListener('click', function () { openSystemView('view-store'); });
    }

    if (sys) {
      var sysApps = [
        {
          id: 'view-voice', name: '语音中心', sub: '提示音 & 实时TTS', color: '#4b93c9',
          svg: '<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg"><rect x="6" y="6" width="52" height="52" rx="16" fill="#eaf4ff" stroke="#3a3335" stroke-width="2.4"/><circle cx="48" cy="18" r="8" fill="#b8d6fa" opacity=".8"/><rect x="24" y="14" width="16" height="23" rx="8" fill="#f4789c" stroke="#3a3335" stroke-width="2.2"/><path d="M18 30a14 14 0 0 0 28 0M32 44v7M24 51h16" fill="none" stroke="#3a3335" stroke-width="2.6" stroke-linecap="round"/><path d="M28 22h8M28 27h8" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>'
        },
        {
          id: 'view-settings', name: '系统设置', sub: '酒馆 & 独立API', color: '#f4789c',
          svg: '<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg"><rect x="6" y="6" width="52" height="52" rx="16" fill="#fff0f5" stroke="#3a3335" stroke-width="2.4"/><circle cx="18" cy="18" r="7" fill="#ffd6e3" opacity=".85"/><circle cx="32" cy="32" r="10.5" fill="#b8d6fa" stroke="#3a3335" stroke-width="2.4"/><circle cx="32" cy="32" r="4.5" fill="#fff" stroke="#3a3335" stroke-width="2"/><path d="M32 14v5M32 45v5M14 32h5M45 32h5M19 19l3.5 3.5M41.5 41.5L45 45M45 19l-3.5 3.5M22.5 41.5L19 45" stroke="#4b93c9" stroke-width="3.2" stroke-linecap="round"/></svg>'
        },
        {
          id: 'view-store', name: '应用商城', sub: DEV_APPS.length ? (DEV_APPS.length + ' 款开发中') : '后台 & 扩展安装', color: '#7db7eb',
          svg: '<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg"><rect x="6" y="6" width="52" height="52" rx="16" fill="#f2f8ff" stroke="#3a3335" stroke-width="2.4"/><rect x="16" y="16" width="13" height="13" rx="4" fill="#84b8ef" stroke="#3a3335" stroke-width="2"/><rect x="35" y="16" width="13" height="13" rx="4" fill="#f4789c" stroke="#3a3335" stroke-width="2"/><rect x="16" y="35" width="13" height="13" rx="4" fill="#b8d6fa" stroke="#3a3335" stroke-width="2"/><path d="M41.5 35v13M35 41.5h13" stroke="#3a3335" stroke-width="3" stroke-linecap="round"/></svg>'
        }
      ];
      sys.innerHTML = sysApps.map(function (s) {
        return '<button class="app-tile" type="button" data-open-sys="' + s.id + '">'
          + '<div class="app-icon">' + s.svg + '</div>'
          + '<span class="app-name">' + s.name + '</span>'
          + '<span class="app-sub">' + s.sub + '</span>'
          + '</button>';
      }).join('');
      sys.querySelectorAll('[data-open-sys]').forEach(function (btn) {
        btn.addEventListener('click', function () { openSystemView(btn.dataset.openSys); });
      });
    }
  }

  /* 纯图形冰蓝水彩涂鸦小徽标（保留参考图画风与配色元素，无人物形象） */
  var EMBLEM_STYLES = ['bow', 'crystal', 'ribbon'];
  var emblemIdx = 0;

  function buildEmblemSvg(style, theme, active) {
    var isBlush = theme === 'blush';
    var isNight = theme === 'nightink';
    var isRainbow = theme === 'rainbow';
    var wash = isRainbow ? '#bfe1ff' : (isBlush ? '#ffd6e2' : '#b8d6fa');
    var wash2 = isRainbow ? '#dec8ff' : (isBlush ? '#f9a5be' : '#7db7eb');
    var bow = isRainbow ? '#ffe27a' : (isBlush ? '#e46c8e' : '#4b93c9');
    var pink = isRainbow ? '#ffa3c0' : (isBlush ? '#5b9bd5' : '#f4789c');
    var ink = isRainbow ? '#18181d' : '#3a3335';
    var bg = isNight ? '#263654' : (isRainbow ? '#ffffff' : (isBlush ? '#fff6f8' : '#f7fbff'));

    if (style === 'crystal') {
      return '<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">'
        + '<rect width="64" height="64" fill="' + bg + '"/>'
        + '<circle cx="32" cy="34" r="20" fill="' + wash + '" opacity=".75"/>'
        + '<polygon points="32,10 42,27 54,32 42,37 32,54 22,37 10,32 22,27" fill="' + wash2 + '" stroke="' + ink + '" stroke-width="2.2" stroke-linejoin="round"/>'
        + '<polygon points="32,19 37,29 45,32 37,35 32,45 27,35 19,32 27,29" fill="#ffffff" stroke="' + ink + '" stroke-width="1.8" stroke-linejoin="round"/>'
        + '<circle cx="32" cy="32" r="4" fill="' + (active ? pink : bow) + '" stroke="' + ink + '" stroke-width="1.6"/>'
        + '<path d="M12 15 L15 11 L18 15 L15 19 Z" fill="' + pink + '" stroke="' + ink + '" stroke-width="1.3"/>'
        + '</svg>';
    }
    if (style === 'ribbon') {
      return '<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">'
        + '<rect width="64" height="64" fill="' + bg + '"/>'
        + '<ellipse cx="22" cy="44" rx="11" ry="6" fill="#f29d82" opacity=".45"/>'
        + '<ellipse cx="44" cy="22" rx="12" ry="8" fill="' + wash + '" opacity=".8"/>'
        + '<path d="M32 30 C21 18 10 20 12 31 C14 40 25 38 32 32 Z" fill="' + bow + '" stroke="' + ink + '" stroke-width="2.2" stroke-linejoin="round"/>'
        + '<path d="M32 30 C43 18 54 20 52 31 C50 40 39 38 32 32 Z" fill="' + wash2 + '" stroke="' + ink + '" stroke-width="2.2" stroke-linejoin="round"/>'
        + '<path d="M28 34 L21 51 L29 47 L32 35 M36 34 L43 51 L35 47 L32 35" fill="' + pink + '" stroke="' + ink + '" stroke-width="2" stroke-linejoin="round"/>'
        + '<circle cx="32" cy="31" r="5.5" fill="' + pink + '" stroke="' + ink + '" stroke-width="2.1"/>'
        + '</svg>';
    }
    /* default: bow + mini watercolor phone sticker */
    return '<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">'
      + '<rect width="64" height="64" fill="' + bg + '"/>'
      + '<circle cx="24" cy="24" r="18" fill="' + wash + '" opacity=".72"/>'
      + '<circle cx="44" cy="46" r="13" fill="#ffd9e4" opacity=".68"/>'
      + '<rect x="17" y="13" width="28" height="40" rx="8" fill="#ffffff" stroke="' + ink + '" stroke-width="2.3"/>'
      + '<rect x="21" y="20" width="20" height="24" rx="4" fill="' + wash + '" stroke="' + ink + '" stroke-width="1.6"/>'
      + '<rect x="26" y="16" width="10" height="2.2" rx="1.1" fill="' + bow + '"/>'
      + '<circle cx="27" cy="28" r="2.7" fill="' + bow + '"/>'
      + '<circle cx="35" cy="28" r="2.7" fill="' + pink + '"/>'
      + '<circle cx="27" cy="36" r="2.7" fill="' + wash2 + '"/>'
      + '<circle cx="35" cy="36" r="2.7" fill="#f29d82"/>'
      /* 右上角水彩蝴蝶结贴纸 */
      + '<path d="M44 16 C40 9 33 11 36 17 C38 20 42 19 44 17 Z" fill="' + bow + '" stroke="' + ink + '" stroke-width="1.8" stroke-linejoin="round"/>'
      + '<path d="M44 16 C51 11 56 16 51 21 C48 23 45 20 44 17 Z" fill="' + bow + '" stroke="' + ink + '" stroke-width="1.8" stroke-linejoin="round"/>'
      + '<circle cx="44" cy="17" r="3" fill="' + pink + '" stroke="' + ink + '" stroke-width="1.6"/>'
      /* 左上小手绘气云/星芒涂鸦 */
      + (active
        ? '<path d="M9 14 L11 10 L13 14 L17 16 L13 18 L11 22 L9 18 L5 16 Z" fill="' + pink + '"/>'
        : '<path d="M7 15 C6 12 9 10.5 11 12.2 C12.5 10.5 15.5 12 14 15" fill="none" stroke="' + ink + '" stroke-width="1.6" stroke-linecap="round"/>')
      + '</svg>';
  }

  function paintEmblem(active) {
    var box = $('#hw-emblem');
    if (!box) return;
    if (isTiffany() && tiffanyGift) {
      // The status timer calls this every 850 ms. Keep the decoded image mounted.
      if (!box.querySelector('.tiffany-emblem-img')) {
        box.title = '点击切换礼盒光泽';
        box.innerHTML = '<img class="tiffany-emblem-img" src="' + tiffanyGift + '" alt="">';
      }
      return;
    }
    box.title = '点击切换水彩小徽标';
    var st = EMBLEM_STYLES[emblemIdx % EMBLEM_STYLES.length];
    box.innerHTML = buildEmblemSvg(st, CFG.ui.theme, !!active);
  }

  function refreshDynamicIsland() {
    var activeList = [];
    var anyAlert = false;

    Object.keys(INSTANCES).forEach(function (aid) {
      var inst = INSTANCES[aid];
      var st = { active: false, alert: false, badge: '', detail: '后台待机' };
      try { st = Object.assign(st, inst.getStatus() || {}); } catch (e) {}
      if (st.alert) anyAlert = true;

      var tile = ROOT.querySelector('[data-open-app="' + aid + '"]');
      if (tile) {
        tile.classList.toggle('mounted', !st.active && !st.alert);
        tile.classList.toggle('running', !!st.active && !st.alert);
        tile.classList.toggle('alert', !!st.alert);
        var b = tile.querySelector('[data-badge="' + aid + '"]');
        if (b) b.textContent = st.alert ? '!' : (st.active ? '●' : '·');
      }

      if (st.active || st.alert) {
        activeList.push({
          id: aid,
          name: inst.spec.name,
          badge: st.badge || inst.spec.name,
          detail: st.detail || '运行中',
          alert: !!st.alert
        });
      }
    });

    // Unmounted tiles clear classes
    APPS.forEach(function (a) {
      if (!INSTANCES[a.id]) {
        var tile = ROOT.querySelector('[data-open-app="' + a.id + '"]');
        if (tile) tile.classList.remove('mounted', 'running', 'alert');
      }
    });

    var island = $('#os-island');
    var iTxt = $('#island-txt');
    var ttsOn = TTS.isPlaying();

    if (island && iTxt) {
      if (activeList.length) {
        var lead = activeList[0];
        iTxt.textContent = lead.badge + (activeList.length > 1 ? (' +' + (activeList.length - 1)) : '');
        island.classList.add('active');
        island.classList.toggle('warn', anyAlert);
      } else if (ttsOn) {
        iTxt.textContent = 'TTS 朗读中…';
        island.classList.add('active');
        island.classList.remove('warn');
      } else {
        iTxt.textContent = 'LINK·OS';
        island.classList.remove('active', 'warn');
      }
    }

    // Update island popover if visible
    var pop = $('#island-pop');
    if (pop && !pop.hidden) {
      var ipList = $('#ip-list');
      if (ipList) {
        if (!activeList.length && !ttsOn) {
          ipList.innerHTML = '<div class="ip-empty">当前没有活跃运行中的装置或语音任务。</div>';
        } else {
          var html = activeList.map(function (it) {
            return '<div class="ip-item">'
              + '<div class="ip-meta"><b>' + escHtml(it.name) + ' · ' + escHtml(it.badge) + '</b><span>' + escHtml(it.detail) + '</span></div>'
              + '<button class="btn sm pri" data-jump-app="' + escHtml(it.id) + '" type="button">打开</button>'
              + '<button class="btn sm danger" data-stop-app="' + escHtml(it.id) + '" type="button">停</button>'
              + '</div>';
          }).join('');
          if (ttsOn) {
            html += '<div class="ip-item"><div class="ip-meta"><b>🎙 统一语音播报</b><span>' + escHtml(TTS.currentText().slice(0, 32)) + '</span></div>'
              + '<button class="btn sm danger" id="ip-stop-tts" type="button">静音</button></div>';
          }
          ipList.innerHTML = html;
          ipList.querySelectorAll('[data-jump-app]').forEach(function (b) {
            b.addEventListener('click', function () { openApp(b.dataset.jumpApp); });
          });
          ipList.querySelectorAll('[data-stop-app]').forEach(function (b) {
            b.addEventListener('click', function () {
              var i = INSTANCES[b.dataset.stopApp];
              if (i && i.stop) i.stop();
              refreshDynamicIsland();
            });
          });
          var stBtn = ipList.querySelector('#ip-stop-tts');
          if (stBtn) stBtn.addEventListener('click', function () { TTS.stop(); refreshDynamicIsland(); });
        }
      }
    }

    // Sync pure-graphic watercolor emblem pulse
    paintEmblem(anyAlert || activeList.length > 0 || ttsOn);

    // Notify outer floating ball if embedded
    if (HOST_CTRL.onStatusTick) {
      HOST_CTRL.onStatusTick({
        theme: CFG.ui.theme,
        active: activeList.length > 0 || ttsOn,
        alert: anyAlert,
        count: activeList.length
      });
    }
  }

  function renderRecents() {
    var box = $('#recents-list');
    if (!box) return;
    var ids = Object.keys(INSTANCES);
    if (!ids.length) {
      box.innerHTML = '<div class="ip-empty">尚未启动任何应用，回到桌面点按图标即可运行。</div>';
      return;
    }
    box.innerHTML = ids.map(function (aid) {
      var inst = INSTANCES[aid];
      var st = { active: false, alert: false, detail: '后台待机' };
      try { st = Object.assign(st, inst.getStatus() || {}); } catch (e) {}
      return '<div class="list-item">'
        + '<div class="li-main"><b>' + escHtml(inst.spec.name) + (st.active ? ' · 运行中' : '') + '</b><span>' + escHtml(st.detail || inst.spec.sub) + '</span></div>'
        + '<button class="btn sm pri" data-rec-open="' + escHtml(aid) + '" type="button">切换</button>'
        + '<button class="btn sm danger" data-rec-kill="' + escHtml(aid) + '" type="button">释放</button>'
        + '</div>';
    }).join('');
    box.querySelectorAll('[data-rec-open]').forEach(function (b) {
      b.addEventListener('click', function () { openApp(b.dataset.recOpen); });
    });
    box.querySelectorAll('[data-rec-kill]').forEach(function (b) {
      b.addEventListener('click', function () { disposeApp(b.dataset.recKill); });
    });
  }

  function renderDevAppsList() {
    var card = $('#store-dev-card');
    var box = $('#store-dev-list');
    var cnt = $('#store-dev-cnt');
    if (cnt) cnt.textContent = DEV_APPS.length + ' 款打磨中';
    if (card) card.hidden = DEV_APPS.length === 0;
    if (!box) return;
    box.innerHTML = DEV_APPS.map(function (a) {
      var note = a.statusNote || '功能打磨中，敬请期待';
      var desc = (a.sub ? (a.sub + ' · ') : '') + note;
      return '<div class="dev-item" data-dev-id="' + escHtml(a.id) + '">'
        + '<div class="dev-ico">' + (a.iconSvg || '<span>DEV</span>') + '</div>'
        + '<div class="dev-body">'
        + '<div class="dev-top"><b>' + escHtml(a.name) + '</b><span class="dev-tag">' + escHtml(a.statusLabel || '开发中') + '</span></div>'
        + '<span class="dev-sub" title="' + escHtml(desc) + '">' + escHtml(desc) + '</span>'
        + '</div>'
        + '<button class="dev-pill" type="button" data-dev-ping="' + escHtml(a.name) + '">敬请期待</button>'
        + '</div>';
    }).join('');
    box.querySelectorAll('[data-dev-ping]').forEach(function (b) {
      b.addEventListener('click', function () {
        toast('「' + b.dataset.devPing + '」正在独立打磨中，完成后可在 apps.manifest.json 启用上架');
      });
    });
  }

  function renderStoreList() {
    var box = $('#store-app-list');
    var bgCnt = $('#store-bg-cnt');
    if (bgCnt) bgCnt.textContent = Object.keys(INSTANCES).length + ' 已加载';
    if (!box) return;
    box.innerHTML = APPS.map(function (a) {
      var loaded = !!INSTANCES[a.id];
      return '<div class="list-item">'
        + '<div class="li-main"><b>' + escHtml(a.name) + ' <small style="opacity:.65">' + escHtml(a.version ? 'v' + a.version : '') + '</small></b>'
        + '<span>' + escHtml(a.sub || '') + (loaded ? ' · 已常驻后台' : ' · 懒加载待命') + '</span></div>'
        + '<button class="btn sm pri" data-st-open="' + escHtml(a.id) + '" type="button">打开</button>'
        + (loaded ? '<button class="btn sm" data-st-kill="' + escHtml(a.id) + '" type="button">释放</button>' : '')
        + '</div>';
    }).join('');
    box.querySelectorAll('[data-st-open]').forEach(function (b) {
      b.addEventListener('click', function () { openApp(b.dataset.stOpen); });
    });
    box.querySelectorAll('[data-st-kill]').forEach(function (b) {
      b.addEventListener('click', function () { disposeApp(b.dataset.stKill); });
    });
  }

  function renderCustomAppsList() {
    var box = $('#ext-custom-list');
    if (!box) return;
    var list = getCustomAppsRaw();
    if (!list.length) { box.innerHTML = ''; return; }
    box.innerHTML = list.map(function (it) {
      return '<div class="list-item">'
        + '<div class="li-main"><b>' + escHtml(it.name) + '</b><span>扩展插槽自定义 App</span></div>'
        + '<button class="btn sm danger" data-del-ext="' + escHtml(it.id) + '" type="button">卸载</button>'
        + '</div>';
    }).join('');
    box.querySelectorAll('[data-del-ext]').forEach(function (b) {
      b.addEventListener('click', function () { removeCustomApp(b.dataset.delExt); });
    });
  }

  /* =========================================================
   * 9. 顶部状态栏 & 设置 / 语音中心双向绑定
   * ======================================================= */
  function paintHeaderAndHome() {
    var d = new Date();
    var tEl = $('#sb-time');
    if (tEl) tEl.textContent = pad2(d.getHours()) + ':' + pad2(d.getMinutes());

    var hasST = hasNativeTavern();
    var subOn = !!(CFG.subApi.enabled && CFG.subApi.baseUrl && CFG.subApi.model);
    var net = $('#sb-net');
    var netTxt = $('#sb-net-txt');
    if (net && netTxt) {
      net.classList.toggle('st', hasST);
      net.classList.toggle('sub', !hasST && subOn);
      netTxt.textContent = hasST ? (subOn ? '酒馆+副API' : '酒馆') : (subOn ? '独立API' : '预览');
    }

    var cn = effectiveCharName();
    var hwChar = $('#hw-char');
    if (hwChar) hwChar.textContent = isTiffany()
      ? (CFG.tavern.holder ? '全局指定 · ' : '跟随角色卡 · ') + cn
      : '当前联动对象：' + cn + (CFG.tavern.holder ? '（全局指定）' : '（跟随角色卡）');

    var pApi = $('#pill-api-txt');
    if (pApi) {
      pApi.textContent = subOn
        ? ('副API：' + ({ fallback: '离线兜底', raw_only: '轻任务分流', all: '全机接管' }[CFG.subApi.routeMode] || '已开'))
        : ('酒馆：' + (CFG.tavern.sendMode === 'slash' ? '/trigger' : 'generate'));
    }
    var pWb = $('#pill-wb-txt');
    if (pWb) {
      pWb.textContent = '世界书：' + ({ smart: '智能防冲突', focused: '仅前台写入', all: '全部允许', off: '禁止建书' }[CFG.tavern.wbPolicy] || '智能');
    }
    TTS.updateMiniBar();
  }

  var tiffanyGift = '';
  function installTiffanyAssets() {
    var ph = $('#phone');
    var assets = ENV.TIFFANY_ASSETS || {};
    var names = { wallLight: 'wall-light', wallDark: 'wall-dark', heroBanner: 'hero-banner', emblemBox: 'emblem-box' };
    Object.keys(names).forEach(function (key) {
      var data = assets[key];
      if (typeof data !== 'string' || !/^data:image\/webp;base64,[A-Za-z0-9+/]+={0,2}$/.test(data)) return;
      if (key === 'emblemBox') tiffanyGift = data;
      if (ph && ph.style && typeof ph.style.setProperty === 'function') {
        ph.style.setProperty('--tiffany-' + names[key], 'url("' + data + '")');
      }
    });
  }

  var unboxTimer, releaseHero, releaseTaps, motionEnabled = false;
  var unboxFrame = null, warmedUp = false, lastRipple = 0;
  var motionQuery = WIN && typeof WIN.matchMedia === 'function' && WIN.matchMedia('(prefers-reduced-motion: reduce)');

  function syncHomeDepth() {
    var ph = $('#phone');
    var home = $('#os-home');
    if (ph) ph.classList.toggle('has-sys-view', !!activeSysView);
    home.hidden = !!activeAppId && !motionEnabled;
    home.inert = motionEnabled && !!(activeAppId || activeSysView);
  }

  function navigationTap(duration) {
    // The touch already vibrated on pointerdown. Keep keyboard/API feedback.
    if (!motionEnabled || Date.now() - lastRipple > 350) hapticTap(duration);
  }

  function bindHeroTilt(hero) {
    if (!hero || !hero.style || typeof hero.style.setProperty !== 'function' ||
        typeof hero.getBoundingClientRect !== 'function' || typeof hero.addEventListener !== 'function' ||
        typeof hero.removeEventListener !== 'function') return;
    var frame = null, pending = null, x = 0, y = 0, tx = 0, ty = 0, last = 0;
    var home = $('#os-home'), scrolling = false, sheen = 0, targetSheen = 0;
    function schedule() {
      if (frame === null) frame = WIN.requestAnimationFrame(tick);
    }
    function move(e) {
      if (e.pointerType === 'touch') return;
      scrolling = false;
      targetSheen = 0;
      pending = e;
      schedule();
    }
    function scroll() {
      pending = null;
      scrolling = true;
      schedule();
    }
    function leave(e) {
      if (e.pointerType === 'touch') return;
      pending = null;
      tx = ty = 0;
      schedule();
    }
    function tick(now) {
      frame = null;
      // Coalesce pointer samples. Only read bounds before writes on input frames.
      if (scrolling) {
        scrolling = false;
        var range = clamp(home.scrollHeight - home.clientHeight, 64, 170);
        var progress = clamp(home.scrollTop / range, 0, 1);
        targetSheen = progress;
        tx = .55 * Math.sin(progress * Math.PI);
        ty = -.78 * progress;
      } else if (pending) {
        var r = hero.getBoundingClientRect();
        tx = r.width ? clamp(2 * (pending.clientX - r.left) / r.width - 1, -1, 1) : 0;
        ty = r.height ? clamp(2 * (pending.clientY - r.top) / r.height - 1, -1, 1) : 0;
        pending = null;
      }
      var blend = 1 - Math.exp(-Math.min(40, last ? now - last : 16) / 82);
      x += (tx - x) * blend;
      y += (ty - y) * blend;
      sheen += (targetSheen - sheen) * blend;
      var resting = Math.abs(tx - x) + Math.abs(ty - y) + Math.abs(targetSheen - sheen) < .001;
      if (resting) { x = tx; y = ty; sheen = targetSheen; }
      hero.style.setProperty('--scroll-sheen', sheen.toFixed(4));
      hero.style.setProperty('--hx', x.toFixed(4));
      hero.style.setProperty('--hy', y.toFixed(4));
      hero.style.setProperty('--rx', (-2.8 * y).toFixed(3) + 'deg');
      hero.style.setProperty('--ry', (2.8 * x).toFixed(3) + 'deg');
      last = resting ? 0 : now;
      if (!resting) schedule();
    }
    hero.addEventListener('pointermove', move, { passive: true });
    hero.addEventListener('pointerleave', leave);
    hero.addEventListener('pointercancel', leave);
    home.addEventListener('scroll', scroll, { passive: true });
    if (home.scrollTop) scroll();
    return function () {
      home.removeEventListener('scroll', scroll);
      hero.removeEventListener('pointermove', move);
      hero.removeEventListener('pointerleave', leave);
      hero.removeEventListener('pointercancel', leave);
      if (frame !== null) WIN.cancelAnimationFrame(frame);
      ['--hx', '--hy', '--rx', '--ry', '--scroll-sheen'].forEach(function (key) { hero.style.setProperty(key, ''); });
    };
  }

  function bindTiffanyTaps(ph) {
    var taps = new Map();
    function clearTap(el) {
      clearTimeout(taps.get(el));
      taps.delete(el);
      el.classList.remove('tiffany-ripple');
      el.style.removeProperty('--tap-x');
      el.style.removeProperty('--tap-y');
    }
    function press(e) {
      if (e.button !== 0 || !e.target.closest) return;
      var el = e.target.closest('.app-icon,.btn,.hw-pill,.dock-btn,.chip,.vm-act');
      if (!el || el.disabled) return;
      var r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      el.style.setProperty('--tap-x', clamp(100 * (e.clientX - r.left) / r.width, 0, 100) + '%');
      el.style.setProperty('--tap-y', clamp(100 * (e.clientY - r.top) / r.height, 0, 100) + '%');
      if (taps.has(el)) {
        clearTimeout(taps.get(el));
        if (el.getAnimations) el.getAnimations().forEach(function (a) {
          if (a.animationName === 'tiffanyRipple') a.currentTime = 0;
        });
      }
      el.classList.add('tiffany-ripple');
      taps.set(el, setTimeout(function () { clearTap(el); }, 520));
      lastRipple = Date.now();
      hapticTap(8);
    }
    ph.addEventListener('pointerdown', press, { passive: true });
    return function () {
      ph.removeEventListener('pointerdown', press);
      taps.forEach(function (_, el) { clearTap(el); });
    };
  }

  function finishTiffanyUnbox() {
    clearTimeout(unboxTimer);
    if (unboxFrame !== null) WIN.cancelAnimationFrame(unboxFrame);
    unboxFrame = null;
    var phF = $('#phone');
    phF.classList.remove('tiffany-unboxing', 'tiffany-quick', 'tiffany-priming');
    if (phF.style && phF.style.removeProperty) phF.style.removeProperty('--tuf-time');
  }

  // ms（可选）：这一次放多久（毫秒），给宿主用，比如狸猫机第一次打开时放 3 秒；不给就是原来的完整档 1.5 秒 / 快档 0.95 秒
  function playTiffanyUnbox(mode, ms) {
    if (!motionEnabled || !isTiffany() || (motionQuery && motionQuery.matches)) return;
    var ph = $('#phone'), quick = mode === 'quick';
    var replaying = ph.classList.contains('tiffany-unboxing');
    finishTiffanyUnbox();
    // Continue the diagonal across the two three-column grids, including partial rows.
    var row = 0;
    $$('.app-grid').forEach(function (grid) {
      var tiles = grid.querySelectorAll('.app-tile');
      tiles.forEach(function (tile, i) {
        tile.style.setProperty('--tile-delay', 32 * (row + Math.floor(i / 3) + i % 3) + 'ms');
      });
      row += Math.ceil(tiles.length / 3);
    });
    ph.classList.toggle('tiffany-quick', quick);
    ph.classList.add('tiffany-unboxing');
    ms = +ms > 0 ? Math.min(+ms, 10000) : 0;
    if (ms && ph.style && ph.style.setProperty) ph.style.setProperty('--tuf-time', ms + 'ms');
    if (replaying && ph.getAnimations) {
      ph.getAnimations({ subtree: true }).forEach(function (a) {
        if (/^tuf/.test(a.animationName)) a.currentTime = 0;
      });
    }
    function startClock() {
      warmedUp = true;
      unboxFrame = null;
      ph.classList.remove('tiffany-priming');
      // Backstop for hosts that hide the shell before animationend.
      unboxTimer = setTimeout(finishTiffanyUnbox, ms ? ms + 50 : (quick ? 1000 : 1550));
    }
    if (warmedUp) startClock();
    else {
      // Let the browser rasterize the woven lid once before timing the untie.
      ph.classList.add('tiffany-priming');
      var frames = 0, stable = 0, previous = 0;
      unboxFrame = WIN.requestAnimationFrame(function prime(now) {
        stable = previous && now - previous < 42 ? stable + 1 : 0;
        previous = now;
        if (++frames < 10 && stable < 4) unboxFrame = WIN.requestAnimationFrame(prime);
        else startClock();
      });
    }
  }

  function stopTiffanyMotion() {
    motionEnabled = false;
    if (releaseHero) releaseHero();
    if (releaseTaps) releaseTaps();
    releaseHero = releaseTaps = null;
    finishTiffanyUnbox();
    syncHomeDepth();
  }

  function syncTiffanyMotion(reveal) {
    stopTiffanyMotion();
    if (!isTiffany() || (motionQuery && motionQuery.matches) || !WIN ||
        typeof WIN.requestAnimationFrame !== 'function' || typeof WIN.cancelAnimationFrame !== 'function') return;
    motionEnabled = true;
    syncHomeDepth();
    releaseHero = bindHeroTilt($('.hero-widget'));
    releaseTaps = bindTiffanyTaps($('#phone'));
    if (reveal === true) playTiffanyUnbox('cinema');
  }

  function applyTheme(skipReveal) {
    var ph = $('#phone');
    if (!ph) return;
    var tm = CFG.ui.theme || 'watercolor';
    var changed = ph.getAttribute('data-theme') !== tm;
    ph.setAttribute('data-theme', tm);
    ph.setAttribute('data-wall', CFG.ui.wall || 'default');
    var tTag = $('#hw-theme-tag');
    if (tTag) {
      tTag.textContent = THEME_LABELS[tm];
    }
    if (changed) {
      paintHomeMood();
      syncTiffanyMotion(!skipReveal);
    }
    paintEmblem(false);
    applySkinToAllApps();
    if (HOST_CTRL.syncBallPref) {
      HOST_CTRL.syncBallPref({
        size: CFG.ui.ballSize,
        tuck: CFG.ui.ballTuck,
        hidden: CFG.ui.ballHide,
        theme: CFG.ui.theme
      });
    }
  }

  function setChipGroup(sel, val) {
    $$(sel + ' .chip').forEach(function (c) {
      c.classList.toggle('on', String(c.dataset.val) === String(val));
    });
  }

  function paintSettingsUI() {
    var tv = CFG.tavern;
    var sa = CFG.subApi;
    var ui = CFG.ui;

    var stBadge = $('#st-bridge-badge');
    if (stBadge) stBadge.textContent = hasNativeTavern() ? '已连接酒馆' : '本地预览模式';

    $('#cfg-holder').value = tv.holder || '';
    setChipGroup('#chips-sendmode', tv.sendMode);
    $('#sw-inject').classList.toggle('on', !!tv.inject);
    setChipGroup('#chips-wb', tv.wbPolicy);
    $('#sw-haptic').classList.toggle('on', !!tv.haptic);
    $('#cfg-cd').value = tv.cooldownSec;
    $('#lbl-cd').textContent = tv.cooldownSec + 's';

    // Sub-API
    $('#sub-status-lbl').textContent = sa.enabled ? ('已启用 · ' + sa.model) : '未启用';
    $('#sw-sub-on').classList.toggle('on', !!sa.enabled);
    setChipGroup('#chips-sub-route', sa.routeMode);
    $('#sub-url').value = sa.baseUrl || '';
    $('#sub-key').value = sa.apiKey || '';
    $('#sub-model').value = sa.model || '';
    $('#sub-temp').value = sa.temperature;
    $('#lbl-sub-temp').textContent = Number(sa.temperature).toFixed(2);
    $('#sub-max').value = sa.maxTokens;
    $('#lbl-sub-max').textContent = String(sa.maxTokens);
    $('#sub-floors').value = sa.historyFloors;
    $('#lbl-sub-floors').textContent = sa.historyFloors + ' 楼';
    $('#sw-sub-wb').classList.toggle('on', !!sa.writeBack);
    $('#sub-sys').value = sa.systemExtra || '';

    // Appearance
    if ($('#sw-unify-skin')) $('#sw-unify-skin').classList.toggle('on', !!ui.unifyAppSkin);
    setChipGroup('#chips-theme', ui.theme);
    setChipGroup('#chips-wall', ui.wall);
    setChipGroup('#chips-ball-sz', ui.ballSize);
    $('#sw-ball-tuck').classList.toggle('on', !!ui.ballTuck);
    $('#sw-ball-hide').classList.toggle('on', !!ui.ballHide);
    $('#sw-exp-sec').classList.toggle('on', !!ui.exportSecrets);

    renderInjectionMonitor();
    renderOsLogs();
  }

  function populateWebSpeechVoices() {
    var sel = $('#tts-ws-voice');
    if (!sel) return;
    var voices = [];
    try { voices = (WIN.speechSynthesis && WIN.speechSynthesis.getVoices()) || []; } catch (e) {}
    var zh = voices.filter(function (v) { return /zh|cmn|yue/i.test(v.lang); });
    var rest = voices.filter(function (v) { return !/zh|cmn|yue/i.test(v.lang); });
    var ordered = zh.concat(rest);
    var opts = '<option value="">系统默认中文语音</option>' + ordered.map(function (v) {
      return '<option value="' + escHtml(v.name) + '">' + escHtml(v.name + ' (' + v.lang + ')') + '</option>';
    }).join('');
    sel.innerHTML = opts;
    sel.value = CFG.tts.webspeech.voiceName || '';
  }

  function showTtsProviderPane(prov) {
    $$('.tts-sub').forEach(function (el) {
      el.hidden = (el.dataset.prov !== prov);
    });
  }

  function paintVoiceBookUI() {
    var cn = effectiveCharName();
    $('#vb-cur-char').textContent = '当前角色：' + cn;
    var rec = (CFG.tts.charVoices && CFG.tts.charVoices[cn]) || {};
    $('#vb-main-id').value = rec.mainId || '';
    $('#vb-alt-id').value = rec.altId || '';

    var list = CFG.tts.voiceBook || [];
    $('#vb-cnt').textContent = list.length + ' 条';
    var box = $('#vb-list');
    if (!list.length) {
      box.innerHTML = '<div class="ip-empty">暂无收藏音色，可在上方输入备注名与音色 ID 保存。</div>';
      return;
    }
    box.innerHTML = list.map(function (v, idx) {
      return '<div class="list-item">'
        + '<div class="li-main"><b>' + escHtml(v.name) + '</b><span>' + escHtml(v.id) + '</span></div>'
        + '<button class="btn sm ok" data-vb-use="' + idx + '" type="button">选用</button>'
        + '<button class="btn sm danger" data-vb-del="' + idx + '" type="button">删</button>'
        + '</div>';
    }).join('');
    box.querySelectorAll('[data-vb-use]').forEach(function (b) {
      b.addEventListener('click', function () {
        var it = CFG.tts.voiceBook[Number(b.dataset.vbUse)];
        if (!it) return;
        $('#vb-main-id').value = it.id;
        var p = CFG.tts.provider;
        if (p === 'fish') CFG.tts.fish.referenceId = it.id;
        else if (p === 'minimax') CFG.tts.minimax.voiceId = it.id;
        else if (p === 'openai') CFG.tts.openai.voice = it.id;
        else if (p === 'local') CFG.tts.local.voice = it.id;
        else if (p === 'custom') CFG.tts.custom.voice = it.id;
        saveConfig();
        syncConfigToAllApps();
        paintVoiceUI();
        toast('已应用音色：' + it.name);
      });
    });
    box.querySelectorAll('[data-vb-del]').forEach(function (b) {
      b.addEventListener('click', function () {
        CFG.tts.voiceBook.splice(Number(b.dataset.vbDel), 1);
        saveConfig();
        paintVoiceBookUI();
      });
    });
  }

  function paintVoiceUI() {
    var t = CFG.tts;
    var vp = CFG.voicePack || { enabled: false, volume: 85, packId: '' };
    if ($('#sw-vp-on')) $('#sw-vp-on').classList.toggle('on', !!vp.enabled);
    if ($('#vp-vol')) $('#vp-vol').value = vp.volume;
    if ($('#lbl-vp-vol')) $('#lbl-vp-vol').textContent = vp.volume + '%';
    VOICE_PACK.renderList();
    VOICE_PACK.updateBar();

    $('#tts-provider').value = t.provider;
    showTtsProviderPane(t.provider);
    $('#tts-vol').value = t.volume;
    $('#lbl-tts-vol').textContent = t.volume + '%';

    $('#tts-fish-url').value = t.fish.baseUrl || '';
    $('#tts-fish-key').value = t.fish.apiKey || '';
    $('#tts-fish-ref').value = t.fish.referenceId || '';
    $('#tts-fish-model').value = t.fish.model || 's1';
    $('#tts-fish-spd').value = t.fish.speed;
    $('#lbl-fish-spd').textContent = Number(t.fish.speed).toFixed(2);

    $('#tts-mm-url').value = t.minimax.baseUrl || '';
    $('#tts-mm-key').value = t.minimax.apiKey || '';
    $('#tts-mm-gid').value = t.minimax.groupId || '';
    $('#tts-mm-model').value = t.minimax.model || 'speech-02-hd';
    $('#tts-mm-voice').value = t.minimax.voiceId || '';
    $('#tts-mm-emo').value = t.minimax.emotion || 'calm';
    $('#tts-mm-spd').value = t.minimax.speed;
    $('#lbl-mm-spd').textContent = Number(t.minimax.speed).toFixed(2);

    $('#tts-oai-url').value = t.openai.baseUrl || '';
    $('#tts-oai-key').value = t.openai.apiKey || '';
    $('#tts-oai-model').value = t.openai.model || 'tts-1';
    $('#tts-oai-voice').value = t.openai.voice || 'nova';
    $('#tts-oai-spd').value = t.openai.speed;
    $('#lbl-oai-spd').textContent = Number(t.openai.speed).toFixed(2);

    $('#tts-loc-url').value = t.local.endpoint || '';
    $('#tts-loc-method').value = t.local.method || 'POST';
    $('#tts-loc-voice').value = t.local.voice || '';
    $('#tts-loc-body').value = t.local.bodyTemplate || '';

    $('#tts-cus-url').value = t.custom.url || '';
    $('#tts-cus-key').value = t.custom.apiKey || '';
    $('#tts-cus-auth').value = t.custom.authStyle || 'bearer';
    $('#tts-cus-model').value = t.custom.model || '';
    $('#tts-cus-voice').value = t.custom.voice || '';
    $('#tts-cus-mhdr').value = t.custom.modelHdr || 'model';
    $('#tts-cus-vfield').value = t.custom.voiceField || 'reference_id';

    populateWebSpeechVoices();
    $('#tts-ws-rate').value = t.webspeech.rate;
    $('#lbl-ws-rate').textContent = Number(t.webspeech.rate).toFixed(2);
    $('#tts-ws-pitch').value = t.webspeech.pitch;
    $('#lbl-ws-pitch').textContent = Number(t.webspeech.pitch).toFixed(2);

    $('#sw-tts-sync').classList.toggle('on', !!t.syncManaged);
    setChipGroup('#chips-auto-read', t.autoRead);
    $('#sw-tts-clean').classList.toggle('on', !!t.stripNoise);
    $('#sw-tts-tags').classList.toggle('on', !!t.keepFishTags);

    paintVoiceBookUI();
    renderTtsLogs();
  }

  function toggleFit() {
    if (HOST_CTRL.toggleFit) { HOST_CTRL.toggleFit(); return; }
    var ph = $('#phone');
    if (ph) ph.classList.toggle('fit');
    setTimeout(function () { try { WIN.dispatchEvent(new Event('resize')); } catch (e) {} }, 30);
  }

  /* =========================================================
   * 10. 绑定所有系统事件
   * ======================================================= */
  function bindEvents() {
    var box = $('#tiffany-unbox-fx');
    box.addEventListener('click', finishTiffanyUnbox);
    box.addEventListener('animationend', function (e) {
      if (e.animationName === 'tufLift') finishTiffanyUnbox();
    });
    $('#btn-tiffany-replay').addEventListener('click', function () {
      if (!isTiffany()) {
        CFG.ui.theme = 'tiffany';
        saveConfig();
        applyTheme(true);
      }
      goHome();
      $('#os-home').scrollTop = 0;
      playTiffanyUnbox('cinema');
    });
    // Top bar & Island
    $('#btn-os-fit').addEventListener('click', toggleFit);
    var hideBtn = $('#btn-os-hide');
    if (hideBtn && HOST_CTRL.collapse) {
      hideBtn.style.display = 'grid';
      hideBtn.addEventListener('click', function () { HOST_CTRL.collapse(); });
    }

    $('#os-island').addEventListener('click', function (e) {
      e.stopPropagation();
      var pop = $('#island-pop');
      pop.hidden = !pop.hidden;
      if (!pop.hidden) refreshDynamicIsland();
    });
    $('#ip-panic').addEventListener('click', panicStopAll);

    // Home watercolor emblem switcher (pure graphic)
    var emblemBtn = $('#hw-emblem');
    if (emblemBtn) {
      emblemBtn.addEventListener('click', function () {
        hapticTap(10);
        if (isTiffany() && tiffanyGift) {
          var gloss = emblemBtn.classList.toggle('tiffany-gloss');
          toast(gloss ? '礼盒 · 珍珠光泽' : '礼盒 · 柔缎光泽');
          return;
        }
        emblemIdx = (emblemIdx + 1) % EMBLEM_STYLES.length;
        paintEmblem(false);
        var names = { bow: '冰蓝蝴蝶结机', crystal: '水彩冰晶星', ribbon: '樱粉领结丝带' };
        toast('已切换桌面徽标：' + names[EMBLEM_STYLES[emblemIdx]]);
      });
    }

    // Quick theme cycle pill on Hero header
    var themeTagBtn = $('#hw-theme-tag');
    if (themeTagBtn) {
      themeTagBtn.style.cursor = 'pointer';
      themeTagBtn.title = '点击快速切换主题';
      themeTagBtn.addEventListener('click', function () {
        var idx = THEME_ORDER.indexOf(CFG.ui.theme);
        CFG.ui.theme = THEME_ORDER[(idx + 1) % THEME_ORDER.length];
        saveConfig();
        applyTheme();
        toast('已切换主题：' + THEME_LABELS[CFG.ui.theme]);
      });
    }

    // Home pills & quick voice-pack bar
    $('#hw-quick-sync').addEventListener('click', function () {
      syncConfigToAllApps();
      paintHeaderAndHome();
      VOICE_PACK.play('sync');
      toast('已将统一 API 与 TTS 配置同步到全部已启动 App');
    });
    $('#pill-api').addEventListener('click', function () { openSystemView('view-settings'); });
    $('#pill-tts').addEventListener('click', function () { openSystemView('view-voice'); });
    $('#pill-wb').addEventListener('click', function () { openSystemView('view-settings'); });
    if ($('#vm-toggle')) {
      $('#vm-toggle').addEventListener('click', function () {
        CFG.voicePack.enabled = !CFG.voicePack.enabled;
        saveConfig();
        VOICE_PACK.updateBar();
        toast(CFG.voicePack.enabled ? '已开启系统语音提示包' : '已静音系统语音提示包');
      });
    }
    $('#vm-btn').addEventListener('click', function () {
      VOICE_PACK.play('boot', true);
    });

    // App Stage Top Strip
    $('#an-home').addEventListener('click', goHome);
    if ($('#an-skin')) {
      $('#an-skin').addEventListener('click', function () {
        CFG.ui.unifyAppSkin = !CFG.ui.unifyAppSkin;
        saveConfig();
        applySkinToAllApps();
        toast(CFG.ui.unifyAppSkin ? '全机 App 已跟随手机主题' : '已切换：App 原生皮肤（状态栏沉浸吸色）');
      });
    }
    $('#an-settings').addEventListener('click', function () { openSystemView('view-settings'); });
    $('#an-kill').addEventListener('click', function () { if (activeAppId) disposeApp(activeAppId); });
    $('#an-speak-last').addEventListener('click', function () {
      var rec = activeAppId && LAST_REPLY_BY_APP[activeAppId];
      if (!rec || (!rec.text && !rec.heart)) {
        toast('此 App 暂无可朗读的最新回复');
        return;
      }
      TTS.speak(rec.text || rec.heart, { mode: CFG.tts.autoRead === 'dialogue' ? 'dialogue' : 'all' }).catch(function () {});
    });

    // Bottom Dock & Home Bar
    $('#dock-home').addEventListener('click', goHome);
    $('#dock-recents').addEventListener('click', function () {
      if (activeSysView === 'view-recents') closeSystemViews();
      else openSystemView('view-recents');
    });
    $('#dock-voice').addEventListener('click', function () {
      if (activeSysView === 'view-voice') closeSystemViews();
      else openSystemView('view-voice');
    });
    $('#dock-settings').addEventListener('click', function () {
      if (activeSysView === 'view-settings') closeSystemViews();
      else openSystemView('view-settings');
    });
    $('#dock-panic').addEventListener('click', panicStopAll);

    var lastHomeTap = 0;
    $('#os-home-bar').addEventListener('click', function () {
      var now = Date.now();
      if (now - lastHomeTap < 360 && HOST_CTRL.collapse) {
        HOST_CTRL.collapse();
      } else {
        goHome();
      }
      lastHomeTap = now;
    });

    // Close system views buttons
    $$('[data-close-sys]').forEach(function (b) {
      b.addEventListener('click', closeSystemViews);
    });

    // Settings sub-tabs
    $$('#set-tabs .sys-tab').forEach(function (tab) {
      tab.addEventListener('click', function () {
        $$('#set-tabs .sys-tab').forEach(function (x) { x.classList.toggle('on', x === tab); });
        $$('.stab-pane').forEach(function (p) { p.hidden = p.dataset.spane !== tab.dataset.stab; });
      });
    });

    // Voice sub-tabs
    $$('#tts-tabs .sys-tab').forEach(function (tab) {
      tab.addEventListener('click', function () {
        $$('#tts-tabs .sys-tab').forEach(function (x) { x.classList.toggle('on', x === tab); });
        $$('.vtab-pane').forEach(function (p) { p.hidden = p.dataset.vpane !== tab.dataset.vtab; });
      });
    });

    // Tavern Settings bindings
    $$('#chips-sendmode .chip').forEach(function (c) {
      c.addEventListener('click', function () { CFG.tavern.sendMode = c.dataset.val; setChipGroup('#chips-sendmode', c.dataset.val); });
    });
    $('#sw-inject').addEventListener('click', function () { CFG.tavern.inject = !CFG.tavern.inject; $('#sw-inject').classList.toggle('on', CFG.tavern.inject); });
    $$('#chips-wb .chip').forEach(function (c) {
      c.addEventListener('click', function () { CFG.tavern.wbPolicy = c.dataset.val; setChipGroup('#chips-wb', c.dataset.val); });
    });
    $('#sw-haptic').addEventListener('click', function () { CFG.tavern.haptic = !CFG.tavern.haptic; $('#sw-haptic').classList.toggle('on', CFG.tavern.haptic); });
    $('#cfg-cd').addEventListener('input', function (e) {
      CFG.tavern.cooldownSec = Number(e.target.value);
      $('#lbl-cd').textContent = CFG.tavern.cooldownSec + 's';
    });
    $('#btn-apply-tavern').addEventListener('click', function () {
      CFG.tavern.holder = $('#cfg-holder').value.trim();
      saveConfig();
      syncConfigToAllApps();
      paintHeaderAndHome();
      toast('酒馆总控已保存并同步到全部 App');
    });
    $('#btn-clear-inj').addEventListener('click', clearAllManagedInjections);

    // Sub-API Settings bindings
    $('#sw-sub-on').addEventListener('click', function () { CFG.subApi.enabled = !CFG.subApi.enabled; $('#sw-sub-on').classList.toggle('on', CFG.subApi.enabled); });
    $$('#chips-sub-route .chip').forEach(function (c) {
      c.addEventListener('click', function () { CFG.subApi.routeMode = c.dataset.val; setChipGroup('#chips-sub-route', c.dataset.val); });
    });
    $$('#chips-sub-presets .chip').forEach(function (c) {
      c.addEventListener('click', function () {
        var pr = SUBAPI_PRESETS[c.dataset.preset];
        if (!pr) return;
        $('#sub-url').value = pr.baseUrl;
        $('#sub-model').value = pr.model;
        toast('已填充 ' + c.textContent + ' 预设');
      });
    });
    $('#btn-sub-eye').addEventListener('click', function () {
      var inp = $('#sub-key');
      inp.type = inp.type === 'password' ? 'text' : 'password';
    });
    $('#sub-temp').addEventListener('input', function (e) { $('#lbl-sub-temp').textContent = Number(e.target.value).toFixed(2); });
    $('#sub-max').addEventListener('input', function (e) { $('#lbl-sub-max').textContent = String(e.target.value); });
    $('#sub-floors').addEventListener('input', function (e) { $('#lbl-sub-floors').textContent = e.target.value + ' 楼'; });
    $('#sw-sub-wb').addEventListener('click', function () { CFG.subApi.writeBack = !CFG.subApi.writeBack; $('#sw-sub-wb').classList.toggle('on', CFG.subApi.writeBack); });

    function collectSubApiForm() {
      CFG.subApi.baseUrl = $('#sub-url').value.trim();
      CFG.subApi.apiKey = $('#sub-key').value.trim();
      CFG.subApi.model = $('#sub-model').value.trim();
      CFG.subApi.temperature = Number($('#sub-temp').value) || 0.85;
      CFG.subApi.maxTokens = Number($('#sub-max').value) || 600;
      CFG.subApi.historyFloors = Number($('#sub-floors').value) || 0;
      CFG.subApi.systemExtra = $('#sub-sys').value;
    }

    $('#btn-sub-save').addEventListener('click', function () {
      collectSubApiForm();
      saveConfig();
      paintSettingsUI();
      paintHeaderAndHome();
      toast('独立副 API 设置已保存');
    });

    $('#btn-sub-models').addEventListener('click', function () {
      collectSubApiForm();
      var url = normalizeModelsUrl(CFG.subApi.baseUrl);
      if (!url) { toast('请先填写 Base URL'); return; }
      var h = {};
      if (CFG.subApi.apiKey) h.Authorization = 'Bearer ' + CFG.subApi.apiKey;
      toast('正在拉取模型列表…');
      fetch(url, { headers: h }).then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      }).then(function (j) {
        var arr = (j && Array.isArray(j.data)) ? j.data : [];
        var dl = $('#sub-model-list');
        dl.innerHTML = arr.slice(0, 120).map(function (m) {
          return '<option value="' + escHtml(m.id || m.name || '') + '"></option>';
        }).join('');
        toast('拉取到 ' + arr.length + ' 个模型，请在输入框下拉选择');
      }).catch(function (e) {
        toast('拉取失败：' + ((e && e.message) || e), 3000);
      });
    });

    $('#btn-sub-test').addEventListener('click', function () {
      collectSubApiForm();
      saveConfig();
      var wasOn = CFG.subApi.enabled;
      CFG.subApi.enabled = true;
      toast('正在测试副 API 连通性…');
      callSubApi('os-test', { user_input: '请仅回复「LINK·OS 连通正常」六个字。' }, true).then(function (reply) {
        CFG.subApi.enabled = wasOn;
        toast('测试通过：' + reply.slice(0, 32), 3400);
      }).catch(function (e) {
        CFG.subApi.enabled = wasOn;
        toast('测试失败：' + ((e && e.message) || e), 4000);
      });
    });

    // Appearance bindings
    if ($('#sw-unify-skin')) {
      $('#sw-unify-skin').addEventListener('click', function () {
        CFG.ui.unifyAppSkin = !CFG.ui.unifyAppSkin;
        $('#sw-unify-skin').classList.toggle('on', CFG.ui.unifyAppSkin);
        saveConfig();
        applySkinToAllApps();
        toast(CFG.ui.unifyAppSkin ? '全机 App 已跟随手机主题' : '已切换：恢复各 App 原生风格');
      });
    }
    $$('#chips-theme .chip').forEach(function (c) {
      c.addEventListener('click', function () {
        var changed = CFG.ui.theme !== c.dataset.val;
        CFG.ui.theme = c.dataset.val;
        setChipGroup('#chips-theme', CFG.ui.theme);
        saveConfig();
        applyTheme();
        if (changed && motionEnabled) {
          goHome();
          $('#os-home').scrollTop = 0;
        }
      });
    });
    $$('#chips-wall .chip').forEach(function (c) {
      c.addEventListener('click', function () {
        CFG.ui.wall = c.dataset.val;
        setChipGroup('#chips-wall', CFG.ui.wall);
        saveConfig();
        applyTheme();
      });
    });
    $$('#chips-ball-sz .chip').forEach(function (c) {
      c.addEventListener('click', function () {
        CFG.ui.ballSize = Number(c.dataset.val);
        setChipGroup('#chips-ball-sz', CFG.ui.ballSize);
        saveConfig();
        applyTheme();
      });
    });
    $('#sw-ball-tuck').addEventListener('click', function () {
      CFG.ui.ballTuck = !CFG.ui.ballTuck;
      $('#sw-ball-tuck').classList.toggle('on', CFG.ui.ballTuck);
      saveConfig(); applyTheme();
    });
    $('#sw-ball-hide').addEventListener('click', function () {
      CFG.ui.ballHide = !CFG.ui.ballHide;
      $('#sw-ball-hide').classList.toggle('on', CFG.ui.ballHide);
      saveConfig(); applyTheme();
    });

    // Backup & Logs
    $('#sw-exp-sec').addEventListener('click', function () {
      CFG.ui.exportSecrets = !CFG.ui.exportSecrets;
      $('#sw-exp-sec').classList.toggle('on', CFG.ui.exportSecrets);
      saveConfig();
    });
    $('#btn-export-cfg').addEventListener('click', function () {
      var out = deepClone(CFG);
      if (!CFG.ui.exportSecrets) {
        out.subApi.apiKey = '';
        out.tts.fish.apiKey = '';
        out.tts.minimax.apiKey = '';
        out.tts.openai.apiKey = '';
        out.tts.custom.apiKey = '';
      }
      var blob = new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' });
      var a = DOC.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'LINK-OS-config.json';
      MOUNT(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 300);
      toast('已导出配置文件');
    });
    $('#btn-import-cfg').addEventListener('click', function () { $('#file-import-cfg').click(); });
    $('#file-import-cfg').addEventListener('change', function (e) {
      var file = e.target.files && e.target.files[0];
      if (!file) return;
      var fr = new FileReader();
      fr.onload = function () {
        try {
          var parsed = JSON.parse(String(fr.result || '{}'));
          CFG = mergeDeep(defaultConfig(), parsed);
          saveConfig();
          applyTheme();
          syncConfigToAllApps();
          paintSettingsUI();
          paintVoiceUI();
          paintHeaderAndHome();
          toast('配置导入成功并已全机同步');
        } catch (err) { toast('配置文件解析失败'); }
      };
      fr.readAsText(file);
      e.target.value = '';
    });
    $('#btn-reset-cfg').addEventListener('click', function () {
      CFG = defaultConfig();
      saveConfig();
      applyTheme();
      syncConfigToAllApps();
      paintSettingsUI();
      paintVoiceUI();
      paintHeaderAndHome();
      toast('已恢复默认设置');
    });
    $('#btn-copy-log').addEventListener('click', function () {
      var txt = OS_LOGS.map(function (x) { return '[' + x.t + '] ' + x.m; }).join('\n');
      try { navigator.clipboard.writeText(txt); toast('已复制诊断日志'); } catch (e) { toast('复制失败'); }
    });
    $('#btn-clear-log').addEventListener('click', function () { OS_LOGS = []; renderOsLogs(); });

    // System Voice Pack bindings
    if ($('#sw-vp-on')) {
      $('#sw-vp-on').addEventListener('click', function () {
        CFG.voicePack.enabled = !CFG.voicePack.enabled;
        $('#sw-vp-on').classList.toggle('on', CFG.voicePack.enabled);
        saveConfig(); VOICE_PACK.updateBar();
      });
    }
    if ($('#vp-vol')) {
      $('#vp-vol').addEventListener('input', function (e) {
        CFG.voicePack.volume = Number(e.target.value) || 85;
        $('#lbl-vp-vol').textContent = CFG.voicePack.volume + '%';
        saveConfig();
      });
    }
    if ($('#file-vp-slot')) {
      $('#file-vp-slot').addEventListener('change', function (e) {
        var f = e.target.files && e.target.files[0];
        var sid = e.target.dataset.slotId;
        if (!f || !sid) return;
        var fr = new FileReader();
        fr.onload = function () {
          VOICE_PACK.setCustomAudio(sid, String(fr.result || ''));
          toast('已替换提示音：' + sid);
          VOICE_PACK.play(sid, true);
        };
        fr.readAsDataURL(f);
        e.target.value = '';
      });
    }

    // Real-time TTS API bindings
    $('#tts-provider').addEventListener('change', function (e) {
      CFG.tts.provider = e.target.value;
      showTtsProviderPane(CFG.tts.provider);
    });
    $$('#chips-d3-tags .chip').forEach(function (c) {
      c.addEventListener('click', function () {
        var ta = $('#tts-test-text');
        if (!ta) return;
        ta.value = c.dataset.tag + ' ' + ta.value.replace(/^\[[^\]]+\]\s*/, '');
      });
    });
    $('#tts-vol').addEventListener('input', function (e) { $('#lbl-tts-vol').textContent = e.target.value + '%'; });
    $('#tts-fish-spd').addEventListener('input', function (e) { $('#lbl-fish-spd').textContent = Number(e.target.value).toFixed(2); });
    $('#tts-mm-spd').addEventListener('input', function (e) { $('#lbl-mm-spd').textContent = Number(e.target.value).toFixed(2); });
    $('#tts-oai-spd').addEventListener('input', function (e) { $('#lbl-oai-spd').textContent = Number(e.target.value).toFixed(2); });
    $('#tts-ws-rate').addEventListener('input', function (e) { $('#lbl-ws-rate').textContent = Number(e.target.value).toFixed(2); });
    $('#tts-ws-pitch').addEventListener('input', function (e) { $('#lbl-ws-pitch').textContent = Number(e.target.value).toFixed(2); });

    $$('#chips-local-preset .chip').forEach(function (c) {
      c.addEventListener('click', function () {
        var pr = LOCAL_TTS_PRESETS[c.dataset.lp];
        if (!pr) return;
        CFG.tts.local.preset = c.dataset.lp;
        $('#tts-loc-url').value = pr.endpoint;
        $('#tts-loc-method').value = pr.method;
        $('#tts-loc-body').value = pr.bodyTemplate;
        toast('已应用 ' + c.textContent + ' 本地模板');
      });
    });

    function collectTtsForm() {
      var t = CFG.tts;
      t.provider = $('#tts-provider').value;
      t.volume = Number($('#tts-vol').value) || 90;
      t.fish.baseUrl = $('#tts-fish-url').value.trim();
      t.fish.apiKey = $('#tts-fish-key').value.trim();
      t.fish.referenceId = $('#tts-fish-ref').value.trim();
      t.fish.model = $('#tts-fish-model').value.trim() || 's1';
      t.fish.speed = Number($('#tts-fish-spd').value) || 0.9;

      t.minimax.baseUrl = $('#tts-mm-url').value.trim();
      t.minimax.apiKey = $('#tts-mm-key').value.trim();
      t.minimax.groupId = $('#tts-mm-gid').value.trim();
      t.minimax.model = $('#tts-mm-model').value.trim() || 'speech-02-hd';
      t.minimax.voiceId = $('#tts-mm-voice').value.trim();
      t.minimax.emotion = $('#tts-mm-emo').value;
      t.minimax.speed = Number($('#tts-mm-spd').value) || 0.9;

      t.openai.baseUrl = $('#tts-oai-url').value.trim();
      t.openai.apiKey = $('#tts-oai-key').value.trim();
      t.openai.model = $('#tts-oai-model').value.trim() || 'tts-1';
      t.openai.voice = $('#tts-oai-voice').value.trim() || 'nova';
      t.openai.speed = Number($('#tts-oai-spd').value) || 0.95;

      t.local.endpoint = $('#tts-loc-url').value.trim();
      t.local.method = $('#tts-loc-method').value;
      t.local.voice = $('#tts-loc-voice').value.trim();
      t.local.bodyTemplate = $('#tts-loc-body').value;

      t.custom.url = $('#tts-cus-url').value.trim();
      t.custom.apiKey = $('#tts-cus-key').value.trim();
      t.custom.authStyle = $('#tts-cus-auth').value;
      t.custom.model = $('#tts-cus-model').value.trim();
      t.custom.voice = $('#tts-cus-voice').value.trim();
      t.custom.modelHdr = $('#tts-cus-mhdr').value.trim() || 'model';
      t.custom.voiceField = $('#tts-cus-vfield').value.trim() || 'reference_id';

      t.webspeech.voiceName = $('#tts-ws-voice').value;
      t.webspeech.rate = Number($('#tts-ws-rate').value) || 0.9;
      t.webspeech.pitch = Number($('#tts-ws-pitch').value) || 1.0;
    }

    $('#btn-tts-save').addEventListener('click', function () {
      collectTtsForm();
      saveConfig();
      syncConfigToAllApps();
      paintHeaderAndHome();
      toast('统一 TTS 已保存并同步至全机 App');
    });

    // Voice Book bindings
    $('#btn-vb-bind').addEventListener('click', function () {
      var cn = effectiveCharName();
      CFG.tts.charVoices[cn] = {
        mainId: $('#vb-main-id').value.trim(),
        altId: $('#vb-alt-id').value.trim()
      };
      saveConfig();
      syncConfigToAllApps();
      paintHeaderAndHome();
      toast('已为「' + cn + '」绑定专属声线');
    });
    $('#btn-vb-unbind').addEventListener('click', function () {
      var cn = effectiveCharName();
      delete CFG.tts.charVoices[cn];
      saveConfig();
      syncConfigToAllApps();
      paintVoiceBookUI();
      paintHeaderAndHome();
      toast('已解除「' + cn + '」的声线绑定');
    });
    $('#btn-vb-add').addEventListener('click', function () {
      var n = $('#vb-new-name').value.trim();
      var id = $('#vb-new-id').value.trim();
      if (!n || !id) { toast('请填备注名与音色 ID'); return; }
      CFG.tts.voiceBook.unshift({ name: n, id: id, provider: CFG.tts.provider });
      $('#vb-new-name').value = '';
      $('#vb-new-id').value = '';
      saveConfig();
      paintVoiceBookUI();
      toast('已收藏音色：' + n);
    });

    // Voice auto-read bindings
    $('#sw-tts-sync').addEventListener('click', function () {
      CFG.tts.syncManaged = !CFG.tts.syncManaged;
      $('#sw-tts-sync').classList.toggle('on', CFG.tts.syncManaged);
      saveConfig(); syncConfigToAllApps();
    });
    $$('#chips-auto-read .chip').forEach(function (c) {
      c.addEventListener('click', function () {
        CFG.tts.autoRead = c.dataset.val;
        setChipGroup('#chips-auto-read', CFG.tts.autoRead);
        saveConfig();
      });
    });
    $('#sw-tts-clean').addEventListener('click', function () {
      CFG.tts.stripNoise = !CFG.tts.stripNoise;
      $('#sw-tts-clean').classList.toggle('on', CFG.tts.stripNoise);
      saveConfig();
    });
    $('#sw-tts-tags').addEventListener('click', function () {
      CFG.tts.keepFishTags = !CFG.tts.keepFishTags;
      $('#sw-tts-tags').classList.toggle('on', CFG.tts.keepFishTags);
      saveConfig();
    });

    // Voice test bench
    $$('#chips-tts-samples .chip').forEach(function (c) {
      c.addEventListener('click', function () { $('#tts-test-text').value = c.dataset.sample; });
    });
    $('#btn-tts-play').addEventListener('click', function () {
      collectTtsForm();
      saveConfig();
      TTS.speak($('#tts-test-text').value).catch(function () {});
    });
    $('#btn-tts-stop').addEventListener('click', function () { TTS.stop(); });

    // Extension slot installer
    $('#btn-ext-pick').addEventListener('click', function () { $('#file-ext-html').click(); });
    $('#file-ext-html').addEventListener('change', function (e) {
      var f = e.target.files && e.target.files[0];
      if (!f) return;
      var fr = new FileReader();
      fr.onload = function () {
        var html = String(fr.result || '');
        if (html.indexOf('<script') < 0) { toast('未识别到有效 HTML 脚本内容'); return; }
        var name = $('#ext-name').value.trim() || f.name.replace(/\.html?$/i, '');
        var glyph = $('#ext-glyph').value.trim() || name.slice(0, 2);
        var sub = $('#ext-sub').value.trim() || '自定义 LINK 插件';
        var id = 'ext_' + Date.now().toString(36);
        registerCustomHtmlApp({ id: id, name: name, glyph: glyph, sub: sub, html: html, accent: '#38bdf8' }, true);
        $('#ext-name').value = '';
        $('#ext-glyph').value = '';
        $('#ext-sub').value = '';
        toast('已安装扩展 App：' + name);
      };
      fr.readAsText(f);
      e.target.value = '';
    });

    // Recents kill all
    $('#btn-kill-all-bg').addEventListener('click', function () {
      panicStopAll();
      Object.keys(INSTANCES).forEach(function (aid) { disposeApp(aid, true); });
      toast('已释放全部后台 App');
    });

    // WebSpeech voices lazy event
    try {
      if (WIN.speechSynthesis && 'onvoiceschanged' in WIN.speechSynthesis) {
        WIN.speechSynthesis.onvoiceschanged = populateWebSpeechVoices;
      }
    } catch (e) {}

    // Click outside island popover closes it
    $('#phone').addEventListener('click', function (e) {
      var pop = $('#island-pop');
      if (pop && !pop.hidden && !pop.contains(e.target) && !$('#os-island').contains(e.target)) {
        pop.hidden = true;
      }
    });
  }

  /* =========================================================
   * 11. 初始化与公开 SDK
   * ======================================================= */
  loadConfig();
  installTiffanyAssets();
  if (motionQuery && motionQuery.addEventListener) motionQuery.addEventListener('change', syncTiffanyMotion);
  applyTheme(true);
  bindEvents();

  // Register bundled apps
  var bundled = ENV.BUNDLED_APPS || [];
  bundled.forEach(function (spec) { registerApp(spec); });
  loadCustomApps();
  renderDevAppsList();

  paintHeaderAndHome();
  refreshDynamicIsland();
  updateDockState();
  if (!HOST_CTRL.collapse) playTiffanyUnbox('cinema');

  var clockTimer = setInterval(function () {
    paintHeaderAndHome();
    refreshDynamicIsland();
  }, 850);

  // Listen for SillyTavern character/chat switches
  var evOn = rawTH('eventOn');
  if (evOn) {
    try {
      evOn('chat_id_changed', function () {
        paintHeaderAndHome();
        syncConfigToAllApps();
        osLog('检测到角色/聊天切换，已同步全局角色声线：' + effectiveCharName(), 'hi');
      });
    } catch (e) {}
  }

  var publicApi = {
    version: VERSION,
    getConfig: function () { return deepClone(CFG); },
    setConfig: function (patch) {
      CFG = mergeDeep(CFG, patch || {});
      saveConfig(); applyTheme(); syncConfigToAllApps(); paintHeaderAndHome();
    },
    registerApp: registerApp,
    playTiffanyUnbox: playTiffanyUnbox,
    openApp: openApp,
    goHome: goHome,
    disposeApp: disposeApp,
    panicStopAll: panicStopAll,
    listApps: function () { return APPS.map(function (a) { return { id: a.id, name: a.name, version: a.version, mounted: !!INSTANCES[a.id] }; }); },
    listDevApps: function () { return DEV_APPS.map(function (a) { return { id: a.id, name: a.name, sub: a.sub || '', status: a.status || 'dev', statusLabel: a.statusLabel || '开发中', statusNote: a.statusNote || '' }; }); },
    tts: TTS,
    voicePack: VOICE_PACK,
    playPrompt: function (slotId, force) { return VOICE_PACK.play(slotId, force); },
    callSubApi: callSubApi,
    proxyTH: proxyTH,
    dispose: function () {
      clearInterval(clockTimer);
      if (motionQuery && motionQuery.removeEventListener) motionQuery.removeEventListener('change', syncTiffanyMotion);
      stopTiffanyMotion();
      panicStopAll();
      Object.keys(INSTANCES).forEach(function (aid) { disposeApp(aid, true); });
    }
  };

  try { window.__LINK_OS__ = publicApi; } catch (e) {}
  try { if (WIN && WIN !== window) WIN.__LINK_OS__ = publicApi; } catch (e) {}
  osLog('LINK·OS v' + VERSION + ' 启动完成 · 已装机 ' + APPS.length + ' 款应用', 'ok');

  return publicApi;
}
