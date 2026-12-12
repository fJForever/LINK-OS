/**
 * LINK·OS / LINK·Phone 整机零依赖构建器（冰蓝水彩手绘贴纸风）
 *
 *   node 工具-构建整机.js          -> 按 apps.manifest.json 打包全部启用中的 LINK 家族 App（含 30 张恶魔果实实图）
 *   node 工具-构建整机.js --lite   -> 轻量版（省略 800KB 恶魔果实内联 PNG，减少内存占用）
 *
 * 产物：
 *   1. index.html               —— 双击直接本地预览（完整小手机 + 清单中全部 App + 独立副 API / 统一 TTS）
 *   2. LINK-OS_全能小手机.js    —— 酒馆助手 Shadow DOM 单悬浮球整机脚本本体
 *   3. LINK-OS脚本.json         —— 酒馆助手 → 脚本库 → 一键离线导入（导入后请手动打开右侧开关）
 */
'use strict';

const fs = require('fs');
const path = require('path');

const ARGS = process.argv.slice(2);
const FLAG_LITE = ARGS.includes('--lite');

const DIR = __dirname;
const ROOT_WS = path.resolve(DIR, '..');
const CORE_DIR = path.join(DIR, 'core');

const OS_CSS = fs.readFileSync(path.join(CORE_DIR, 'os-styles.css'), 'utf8');
const OS_HTML = fs.readFileSync(path.join(CORE_DIR, 'os-markup.html'), 'utf8');
const OS_KERNEL = fs.readFileSync(path.join(CORE_DIR, 'os-kernel.js'), 'utf8');
const OS_SKINS = fs.readFileSync(path.join(CORE_DIR, 'app-skins.js'), 'utf8');
const TIFFANY_ASSETS_JS = fs.readFileSync(path.join(CORE_DIR, 'tiffany-assets.js'), 'utf8');
const TIFFANY_ENV = '    TIFFANY_ASSETS: (typeof LINKOS_TIFFANY_ASSETS !== "undefined" ? LINKOS_TIFFANY_ASSETS : {}),';
const VOICE_PACK = JSON.parse(fs.readFileSync(path.join(CORE_DIR, 'voice-pack.json'), 'utf8'));

const verM = OS_KERNEL.match(/var VERSION = '([^']+)'/);
const VERSION = verM ? verM[1] : '1.0.0';

/* ============================================================
 * 1. 从 apps.manifest.json 声明式读取家族 App 清单（含统一水彩图标与沉浸状态栏）
 * ============================================================ */
const MANIFEST_PATH = path.join(DIR, 'apps.manifest.json');
if (!fs.existsSync(MANIFEST_PATH)) {
  throw new Error('缺少家族应用清单：' + MANIFEST_PATH);
}
const MANIFEST = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));

function resolveManifestPath(p) {
  if (!p) return '';
  return path.isAbsolute(p) ? p : path.resolve(DIR, p);
}

const DEFAULT_APP_ICON = '<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg"><rect x="4" y="4" width="56" height="56" rx="16" fill="#f4f8ff" stroke="#3a3335" stroke-width="2.2"/><circle cx="22" cy="20" r="13" fill="#c7e0fc" opacity=".8"/><circle cx="44" cy="44" r="11" fill="#ffd9e6" opacity=".75"/><rect x="18" y="18" width="28" height="28" rx="9" fill="#ffffff" stroke="#3a3335" stroke-width="2.2"/><circle cx="32" cy="32" r="6" fill="#4b93c9" stroke="#3a3335" stroke-width="1.8"/></svg>';

const APP_SPECS = (MANIFEST.apps || [])
  .filter(function (a) { return a && a.enabled !== false; })
  .map(function (a) {
    return Object.assign({}, a, {
      paths: (a.paths || []).map(resolveManifestPath).filter(Boolean)
    });
  });

const DEV_APPS = (MANIFEST.apps || [])
  .filter(function (a) { return a && a.enabled === false && a.status === 'dev'; })
  .map(function (a) {
    return {
      id: a.id,
      name: a.name,
      sub: a.sub || '',
      accent: a.accent || '#4b93c9',
      status: a.status,
      statusLabel: a.statusLabel || '开发中',
      statusNote: a.statusNote || '功能打磨中，敬请期待',
      iconSvg: a.iconSvg || DEFAULT_APP_ICON
    };
  });

const MANIFEST_NATIVE_BARS = {};
APP_SPECS.forEach(function (sp) {
  if (sp.nativeBar && typeof sp.nativeBar === 'object') {
    MANIFEST_NATIVE_BARS[sp.id] = sp.nativeBar;
  }
});

/* ============================================================
 * 2. 源码直拉抽取 + LINK·OS 适配改写引擎
 * ============================================================ */
function safeReadFirst(candidates) {
  for (const p of candidates) {
    try {
      if (p && fs.existsSync(p)) {
        return { path: p, content: fs.readFileSync(p, 'utf8') };
      }
    } catch (e) { /* try next candidate */ }
  }
  return null;
}

function loadDevilFruitImages() {
  if (FLAG_LITE) return {};
  const fruitDir = path.join(ROOT_WS, '恶魔果实');
  const srcPath = path.join(fruitDir, 'index.html');
  const optDir = path.join(fruitDir, 'assets_opt');
  if (!fs.existsSync(srcPath) || !fs.existsSync(optDir)) return {};
  const src = fs.readFileSync(srcPath, 'utf8');
  const imgs = {};
  const re = /id:\s*'([a-z0-9_]+)'[^}]*?img:\s*'([^']+\.png)'/g;
  let m;
  while ((m = re.exec(src)) !== null) {
    const full = path.join(optDir, m[2]);
    if (fs.existsSync(full)) {
      imgs[m[1]] = 'data:image/png;base64,' + fs.readFileSync(full).toString('base64');
    }
  }
  return imgs;
}

function adaptAppHtml(id, srcHtml, extraOpts) {
  const opts = extraOpts || {};
  const verMatch = srcHtml.match(/var VERSION = '([^']+)'/);
  const appVer = verMatch ? verMatch[1] : '1.0.0';

  const styleM = srcHtml.match(/<style>([\s\S]*?)<\/style>/);
  if (!styleM) throw new Error('[' + id + '] 未找到 <style> 区块');
  const css = styleM[1];

  const shellStart = srcHtml.indexOf('<div id="shell"');
  const scriptAt = srcHtml.indexOf('<script>', shellStart);
  if (shellStart < 0 || scriptAt < 0) throw new Error('[' + id + '] 未找到 #shell 区块');
  const shell = srcHtml.slice(shellStart, scriptAt).trim();

  let js = srcHtml.slice(scriptAt + '<script>'.length, srcHtml.lastIndexOf('</script>')).trim();
  if (js.indexOf('</script>') !== -1) throw new Error('[' + id + '] 脚本内含未转义的 </script>');

  /* 通用 Shadow DOM 作用域改写 */
  const RULES = [
    ['document.querySelectorAll(', 'ROOT.querySelectorAll('],
    ['document.querySelector(', 'ROOT.querySelector('],
    ['window.addEventListener(', 'ONWIN('],
    ['window.removeEventListener(', 'OFFWIN('],
    ['document.addEventListener(', 'ONDOC('],
    ['document.body.appendChild(ta);', 'MOUNT(ta);'],
    ['  var S = {', '  var S = APP_S = {'],
    ["('vibrate' in navigator)", "('vibrate' in NAV)"],
    ['navigator.vibrate(', 'NAV.vibrate('],
    ['window.AudioContext || window.webkitAudioContext', 'WIN.AudioContext || WIN.webkitAudioContext'],
    ['fitSaved === null ? (window.innerWidth < 860)', 'fitSaved === null ? (viewport().w < 860)']
  ];
  RULES.forEach(function (r) { js = js.split(r[0]).join(r[1]); });

  /* 拦截 function th(name) -> 接入 LINK·OS 统一酒馆总控 / 独立副 API / 防冲突世界书调度 */
  const thAnchor = 'function th(name) {';
  if (js.indexOf(thAnchor) === -1) throw new Error('[' + id + '] 未命中 function th(name) 锚点');
  js = js.replace(
    thAnchor,
    'function th(name) { var __p = __SDK.proxyTH(__rawTh, name); if (__p !== undefined) return __p; return __rawTh(name); }\n  function __rawTh(name) {'
  );

  /* 捕获回复推送 -> 供 LINK·OS 统一 TTS 自动朗读无内置语音的 App */
  const feedAnchor = 'function pushFeed(kind, text, heart, author) {';
  if (js.indexOf(feedAnchor) !== -1) {
    js = js.replace(
      feedAnchor,
      feedAnchor + ' if (kind === "ai" && __SDK && __SDK.onReply) __SDK.onReply(text, heart, author);'
    );
  }

  /* 恶魔果实注入 30 张实图 Data URI 表 */
  if (opts.inlineFruitImages || id === 'fruit') {
    const imgAnchor = 'var FRUIT_IMGS = {};';
    if (js.indexOf(imgAnchor) === -1) throw new Error('[' + id + '] 未命中 FRUIT_IMGS 注入锚点');
    js = js.replace(imgAnchor, 'var FRUIT_IMGS = APP_FRUIT_IMGS;');
  }

  /* 禁用内置单包自更新（避免尝试覆写 LINK·OS 本体） */
  if (opts.disableSelfUpdate || id === 'toy') {
    const updCall = '    try { selfUpdate(); } catch (e) { /* noop */ }';
    if (js.indexOf(updCall) !== -1) {
      js = js.split(updCall).join('    /* LINK·OS 宿主托管，禁用单包自更新 */');
    }
  }

  /* 注入 APP_CTRL 钩子（急停 / 同步重绘 / 面板开关 / 清理释放） */
  const bootHook = "if (document.readyState === 'loading')";
  const hookIdx = js.lastIndexOf(bootHook);
  if (hookIdx < 0) throw new Error('[' + id + '] 未命中 readyState 启动锚点');

  let ctrlInject = '';
  if (id === 'toy') {
    ctrlInject = [
      '  APP_CTRL.stop = function () { try { if (typeof stop === "function" && S.on) stop("LINK·OS 急停", true); if (typeof VOC !== "undefined" && VOC.stop) VOC.stop(); } catch (e) {} };',
      '  APP_CTRL.onConfigSync = function () { try { if (typeof BRIDGE !== "undefined" && BRIDGE.probe) BRIDGE.probe(); if (typeof paintVoice === "function") paintVoice(); } catch (e) {} };',
      '  APP_CTRL.dispose = function () { APP_CTRL.stop(); };',
      '  '
    ].join('\n');
  } else if (id === 'hypno') {
    ctrlInject = [
      '  APP_CTRL.stop = function () { try { S.on = false; S.frozen = false; if (typeof AUD !== "undefined" && AUD.stop) AUD.stop(); if (typeof HAP !== "undefined" && HAP.kill) HAP.kill(); if (typeof paintAll === "function") paintAll(); } catch (e) {} };',
      '  APP_CTRL.onConfigSync = function () { try { if (typeof BRIDGE !== "undefined" && BRIDGE.probe) BRIDGE.probe(); if (typeof paintAll === "function") paintAll(); } catch (e) {} };',
      '  APP_CTRL.dispose = function () { try { if (window.__hypnolink_inner && window.__hypnolink_inner.disposeInner) window.__hypnolink_inner.disposeInner(); } catch (e) {} };',
      '  '
    ].join('\n');
  } else if (id === 'spank') {
    ctrlInject = [
      '  APP_CTRL.stop = function () { try { S.frozen = false; if (typeof HAP !== "undefined" && HAP.kill) HAP.kill(); if (typeof paintAll === "function") paintAll(); } catch (e) {} };',
      '  APP_CTRL.onOpen = function () { try { if (window.__spanklink_inner && window.__spanklink_inner.onPanelOpen) window.__spanklink_inner.onPanelOpen(); } catch (e) {} };',
      '  APP_CTRL.onConfigSync = function () { try { if (typeof BRIDGE !== "undefined" && BRIDGE.probe) BRIDGE.probe(); if (typeof paintAll === "function") paintAll(); } catch (e) {} };',
      '  APP_CTRL.dispose = function () { try { if (window.__spanklink_inner && window.__spanklink_inner.disposeInner) window.__spanklink_inner.disposeInner(); } catch (e) {} };',
      '  '
    ].join('\n');
  } else if (id === 'omni') {
    ctrlInject = [
      '  APP_CTRL.stop = function () { try { if (window.__omnilink_inner && window.__omnilink_inner.killAllPowers) window.__omnilink_inner.killAllPowers(true); } catch (e) {} };',
      '  APP_CTRL.onConfigSync = function () { try { if (typeof BRIDGE !== "undefined" && BRIDGE.probe) BRIDGE.probe(); if (typeof paintConfig === "function") paintConfig(); if (typeof paintAll === "function") paintAll(); } catch (e) {} };',
      '  APP_CTRL.dispose = function () { try { if (window.__omnilink_inner && window.__omnilink_inner.disposeInner) window.__omnilink_inner.disposeInner(); } catch (e) {} };',
      '  '
    ].join('\n');
  } else if (id === 'fruit') {
    ctrlInject = [
      '  APP_CTRL.stop = function () { try { var fi = window.__akumalink_inner || window.__omnilink_fruit_inner; if (fi && fi.deactivateFruit) fi.deactivateFruit("LINK·OS 急停", true); } catch (e) {} };',
      '  APP_CTRL.onConfigSync = function () { try { if (typeof BRIDGE !== "undefined" && BRIDGE.probe) BRIDGE.probe(); if (typeof paintConfig === "function") paintConfig(); if (typeof paintAll === "function") paintAll(); } catch (e) {} };',
      '  APP_CTRL.dispose = function () { try { var fi = window.__akumalink_inner || window.__omnilink_fruit_inner; if (fi && fi.disposeInner) fi.disposeInner(); } catch (e) {} };',
      '  '
    ].join('\n');
  } else if (id === 'sleep') {
    ctrlInject = [
      '  APP_CTRL.stop = function () { try { if (typeof stopAll === "function") stopAll("LINK·OS 急停"); if (S.ambient) S.ambient.masterMute = true; if (typeof AUDIO !== "undefined" && AUDIO.dispose) AUDIO.dispose(); if (typeof paintAll === "function") paintAll(); } catch (e) {} };',
      '  APP_CTRL.onOpen = function () { try { if (window.__sleeplink_inner && window.__sleeplink_inner.onPanelOpen) window.__sleeplink_inner.onPanelOpen(); } catch (e) {} };',
      '  APP_CTRL.onHide = function () { try { if (window.__sleeplink_inner && window.__sleeplink_inner.onPanelCollapse) window.__sleeplink_inner.onPanelCollapse(); } catch (e) {} };',
      '  APP_CTRL.onConfigSync = function () { try { if (typeof BRIDGE !== "undefined" && BRIDGE.probe) BRIDGE.probe(); if (typeof paintForms === "function") paintForms(); if (typeof paintLive === "function") paintLive(); } catch (e) {} };',
      '  APP_CTRL.dispose = function () { try { if (window.__sleeplink_inner && window.__sleeplink_inner.disposeInner) window.__sleeplink_inner.disposeInner(); } catch (e) {} };',
      '  '
    ].join('\n');
  } else {
    /* 通用兜底钩子：未来通过 apps.manifest.json 新接入的 App 无需改构建器即可响应急停与配置同步 */
    ctrlInject = [
      '  if (!APP_CTRL.stop) APP_CTRL.stop = function () { try { if (typeof S === "object" && S) { if ("on" in S) S.on = false; if ("frozen" in S) S.frozen = false; } if (typeof paintAll === "function") paintAll(); } catch (e) {} };',
      '  if (!APP_CTRL.onConfigSync) APP_CTRL.onConfigSync = function () { try { if (typeof BRIDGE !== "undefined" && BRIDGE.probe) BRIDGE.probe(); if (typeof paintAll === "function") paintAll(); } catch (e) {} };',
      '  if (!APP_CTRL.dispose) APP_CTRL.dispose = function () { if (APP_CTRL.stop) APP_CTRL.stop(); };',
      '  '
    ].join('\n');
  }

  js = js.slice(0, hookIdx) + ctrlInject + js.slice(hookIdx);

  return {
    id,
    version: appVer,
    css,
    shell,
    js,
    meta: opts
  };
}

/* ============================================================
 * 3. 状态探针（同步给灵动岛与桌面运行角标）
 * ============================================================ */
function buildStatusProbeCode(id) {
  if (id === 'toy') {
    return `function (S) {
      if (!S) return { active: false, alert: false, badge: '' };
      var alert = !!(S.on && S.target === 'user');
      return {
        active: !!S.on,
        alert: alert,
        badge: S.on ? ('TOY · ' + (S.pow || 0) + '%') : '',
        detail: S.on ? ('模式:' + (S.mode || '-') + ' 频率:' + (S.freq || 0) + ' 强度:' + (S.pow || 0)) : '装置待机中'
      };
    }`;
  }
  if (id === 'hypno') {
    return `function (S) {
      if (!S) return { active: false, alert: false, badge: '' };
      var active = !!(S.on || S.frozen);
      var alert = !!(active && S.target === 'user');
      return {
        active: active,
        alert: alert,
        badge: active ? ('催眠 · ' + Math.round(S.trance || 0) + '%') : '',
        detail: active ? ('深度 ' + Math.round(S.trance || 0) + '% · ' + (S.frozen ? '时停定格' : '诱导运行中')) : '催眠待机中'
      };
    }`;
  }
  if (id === 'spank') {
    return `function (S) {
      if (!S) return { active: false, alert: false, badge: '' };
      var hits = (S.hits && S.hits.length) || 0;
      var active = !!(hits > 0 || S.redness > 5);
      var alert = S.target === 'user';
      return {
        active: active,
        alert: alert,
        badge: active ? ('拍打 · ' + hits + '记') : (alert ? 'TA 主导中' : ''),
        detail: '本轮 ' + hits + ' 记 · 红肿 ' + Math.round(S.redness || 0) + '%' + (S.frozen ? ' · 冻结中' : '')
      };
    }`;
  }
  if (id === 'omni') {
    return `function (S) {
      if (!S) return { active: false, alert: false, badge: '' };
      var onCnt = 0;
      if (S.active) Object.keys(S.active).forEach(function (k) { if (S.active[k]) onCnt++; });
      var alert = (S.target === 'user') || (!S.sandbox && (S.temp >= 60 || S.battery <= 15));
      return {
        active: onCnt > 0,
        alert: alert,
        badge: onCnt > 0 ? ('异能 ×' + onCnt) : (alert ? '异能预警' : ''),
        detail: '电量 ' + Math.round(S.battery || 0) + '% · 温度 ' + Math.round(S.temp || 0) + '℃'
      };
    }`;
  }
  if (id === 'fruit') {
    return `function (S) {
      if (!S) return { active: false, alert: false, badge: '' };
      var active = !!(S.on && !S.seastone);
      var alert = S.target === 'user';
      return {
        active: active,
        alert: alert,
        badge: active ? ('果实 · ' + (S.awakened ? '觉醒' : '发动')) : (S.seastone ? '海楼石封印' : ''),
        detail: '装备:' + (S.fruit || '-') + (S.awakened ? '（觉醒态）' : '')
      };
    }`;
  }
  if (id === 'sleep') {
    return `function (S) {
      if (!S) return { active: false, alert: false, badge: '' };
      var active = !!(S.playing || S.lullabyRunning || (S.autoListen && S.autoListen.enabled));
      var alert = !!(S.tone === 'dominate' && active);
      return {
        active: active,
        alert: alert,
        badge: active ? ('助眠 · 睡意' + Math.round(S.drowsy || 0) + '%') : '',
        detail: (S.lullabyRunning ? '主动哄睡中' : (S.playing ? '语音播报中' : '伴眠待机')) + ' · 睡意 ' + Math.round(S.drowsy || 0) + '%'
      };
    }`;
  }
  return 'function () { return { active: false, alert: false, badge: "" }; }';
}

/* ============================================================
 * 4. 按 apps.manifest.json 收集全部启用的家族 App 并生成打包模块代码
 * ============================================================ */
const needsFruitImgs = APP_SPECS.some(function (sp) { return sp.inlineFruitImages || sp.id === 'fruit'; });
const FRUIT_IMGS = needsFruitImgs ? loadDevilFruitImages() : {};
const fruitImgCount = Object.keys(FRUIT_IMGS).length;

const compiledApps = [];
for (const sp of APP_SPECS) {
  const found = safeReadFirst(sp.paths);
  if (!found) {
    throw new Error('找不到 ' + sp.name + ' 源文件，已检查：' + sp.paths.join(' ; '));
  }
  const adapted = adaptAppHtml(sp.id, found.content, sp);
  console.log('[LINK·OS 构建] 已拉取 ' + sp.name + ' v' + adapted.version + ' <- ' + found.path);
  compiledApps.push(adapted);
}

function escapeCloseScript(str) {
  return String(str).replace(/<\/script/gi, '<\\/script');
}

function buildAppRegistryJs() {
  const blocks = compiledApps.map(function (a) {
    const sp = a.meta;
    const probeCode = buildStatusProbeCode(a.id);
    const extraFruitArg = (sp.inlineFruitImages || a.id === 'fruit') ? 'var APP_FRUIT_IMGS = __FRUIT_IMGS__;' : '';
    return [
      '  {',
      '    id: ' + JSON.stringify(a.id) + ',',
      '    name: ' + JSON.stringify(sp.name) + ',',
      '    sub: ' + JSON.stringify(sp.sub) + ',',
      '    version: ' + JSON.stringify(a.version) + ',',
      '    accent: ' + JSON.stringify(sp.accent) + ',',
      '    iconSvg: ' + JSON.stringify(sp.iconSvg || DEFAULT_APP_ICON) + ',',
      '    mount: function (ROOT, __SDK, __ENV) {',
      '      var DOC = __ENV.DOC, WIN = __ENV.WIN, NAV = __ENV.NAV, MOUNT = __ENV.MOUNT;',
      '      function ONWIN(ev, fn, opt) { try { WIN.addEventListener(ev, fn, opt); __ENV.trackListener(WIN, ev, fn, opt); } catch (e) {} }',
      '      function OFFWIN(ev, fn, opt) { try { WIN.removeEventListener(ev, fn, opt); } catch (e) {} }',
      '      function ONDOC(ev, fn, opt) { try { DOC.addEventListener(ev, fn, opt); __ENV.trackListener(DOC, ev, fn, opt); } catch (e) {} }',
      '      function viewport() { return __SDK.viewport(); }',
      '      var APP_S = null;',
      '      var APP_CTRL = {};',
      '      ' + extraFruitArg,
      '      var stEl = DOC.createElement("style");',
      '      stEl.textContent = __ENV.EMBED_OVERRIDE_CSS + "\\n" + ' + escapeCloseScript(JSON.stringify(a.css)) + ';',
      '      ROOT.appendChild(stEl);',
      '      var holder = DOC.createElement("div");',
      '      holder.innerHTML = ' + escapeCloseScript(JSON.stringify(a.shell)) + ';',
      '      while (holder.firstChild) ROOT.appendChild(holder.firstChild);',
      '      /* ---- Embedded App Logic (' + a.id + ') ---- */',
      escapeCloseScript(a.js),
      '      /* ---- End Embedded App Logic (' + a.id + ') ---- */',
      '      var __probe = ' + probeCode + ';',
      '      return {',
      '        state: APP_S,',
      '        getStatus: function () { return (APP_CTRL.getStatus ? APP_CTRL.getStatus() : __probe(APP_S)); },',
      '        stop: function () { if (APP_CTRL.stop) APP_CTRL.stop(); },',
      '        dispose: function () { if (APP_CTRL.dispose) APP_CTRL.dispose(); },',
      '        onOpen: function () { if (APP_CTRL.onOpen) APP_CTRL.onOpen(); },',
      '        onHide: function () { if (APP_CTRL.onHide) APP_CTRL.onHide(); },',
      '        onConfigSync: function () { if (APP_CTRL.onConfigSync) APP_CTRL.onConfigSync(); }',
      '      };',
      '    }',
      '  }'
    ].join('\n');
  });

  return [
    'var __FRUIT_IMGS__ = ' + escapeCloseScript(JSON.stringify(FRUIT_IMGS)) + ';',
    'var __LINK_OS_DEV_APPS__ = ' + escapeCloseScript(JSON.stringify(DEV_APPS)) + ';',
    'var __LINK_OS_BUNDLED_APPS__ = [',
    blocks.join(',\n'),
    '];'
  ].join('\n');
}

const BUNDLED_APPS_JS = buildAppRegistryJs();

/* ============================================================
 * 5. 生成独立本地预览版 index.html（双击即用）
 * ============================================================ */
const STANDALONE_HTML = [
  '<!DOCTYPE html>',
  '<html lang="zh-CN" class="linkos-standalone">',
  '<head>',
  '<meta charset="utf-8">',
  '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,maximum-scale=1,user-scalable=no">',
  '<title>LINK·OS · LINK·Phone 全能感官终端 v' + VERSION + '</title>',
  '<style>',
  OS_CSS,
  '</style>',
  '</head>',
  '<body class="linkos-standalone">',
  OS_HTML,
  '<script>',
  '(function () {',
  '  "use strict";',
  BUNDLED_APPS_JS,
  'var __LINK_OS_VOICE_PACK__ = ' + escapeCloseScript(JSON.stringify(VOICE_PACK)) + ';',
  escapeCloseScript(OS_SKINS),
  escapeCloseScript(TIFFANY_ASSETS_JS),
  escapeCloseScript(OS_KERNEL),
  '  LINKOS_KERNEL_INIT({',
  TIFFANY_ENV,
  '    ROOT: document,',
  '    DOC: document,',
  '    WIN: window,',
  '    NAV: navigator,',
  '    ONWIN: function (ev, fn, opt) { window.addEventListener(ev, fn, opt); },',
  '    MOUNT: function (el) { document.body.appendChild(el); },',
  '    BUNDLED_APPS: __LINK_OS_BUNDLED_APPS__,',
  '    DEV_APPS: __LINK_OS_DEV_APPS__,',
  '    VOICE_PACK: __LINK_OS_VOICE_PACK__,',
  '    GET_APP_SKIN_CSS: LINKOS_APP_SKIN_CSS,',
  '    NATIVE_BAR_THEMES: Object.assign({}, LINKOS_NATIVE_BAR_THEMES, ' + escapeCloseScript(JSON.stringify(MANIFEST_NATIVE_BARS)) + '),',
  '    HOST_CTRL: {}',
  '  });',
  '})();',
  '</script>',
  '</body>',
  '</html>'
].join('\n');

const suffix = FLAG_LITE ? '_轻量版' : '';
const OUT_HTML = path.join(DIR, 'index' + suffix + '.html');
fs.writeFileSync(OUT_HTML, STANDALONE_HTML, 'utf8');

/* ============================================================
 * 6. 生成酒馆助手脚本版 LINK-OS_全能小手机.js & LINK-OS脚本.json
 * ============================================================ */
/* 悬浮球跟随整机主题 */
function LINKOS_BALL_SVG(theme, u) {
  if (theme === 'tiffany' || theme === 'tiffany-dark') {
    var gift = typeof LINKOS_TIFFANY_ASSETS !== 'undefined' && LINKOS_TIFFANY_ASSETS && LINKOS_TIFFANY_ASSETS.emblemBox;
    var rimInk = theme === 'tiffany-dark' ? '#0B2340' : '#F2FAFA';
    var center = /^data:image\/webp;base64,[A-Za-z0-9+/]+=*$/.test(gift)
      ? '<image href="' + gift + '" x="4" y="4" width="56" height="56" preserveAspectRatio="xMidYMid slice"/>'
      : '<rect width="64" height="64" fill="#0B2340"/><rect x="15" y="27" width="34" height="22" rx="3" fill="#64BDBB"/>'
        + '<rect x="12" y="23" width="40" height="8" rx="2" fill="#96E2DA"/>'
        + '<path d="M32 49V24C10 24 20 5 32 24C44 5 54 24 32 24" stroke="white" stroke-width="4" fill="none"/>';
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="100%" height="100%">'
      + '<defs><clipPath id="' + u + 'gift"><circle cx="32" cy="32" r="28"/></clipPath>'
      + '<linearGradient id="' + u + 'silk" x2=".65" y2="1"><stop stop-color="#1BC6D2"/><stop offset=".32" stop-color="white"/>'
      + '<stop offset=".57" stop-color="#68C2BF"/><stop offset=".8" stop-color="#137582"/><stop offset="1" stop-color="#F2FAFA"/></linearGradient></defs>'
      + '<circle cx="32" cy="32" r="31.5" fill="url(#' + u + 'silk)" stroke="' + rimInk + '"/>'
      + '<g clip-path="url(#' + u + 'gift)">' + center + '</g>'
      + '<circle cx="32" cy="32" r="28" fill="none" stroke="white" opacity=".8"/>'
      + '<path d="M10 20A26 26 0 0 1 43 9" fill="none" stroke="white" stroke-width="2.6" stroke-linecap="round" opacity=".82"/></svg>';
  }
  var isBlush = theme === 'blush';
  var isNight = theme === 'nightink';
  var isRainbow = theme === 'rainbow';
  var bg = isNight ? '#22314d' : (isRainbow ? '#fff8cc' : (isBlush ? '#fff6f8' : '#f9fcff'));
  var wash = isRainbow ? '#bfe1ff' : (isBlush ? '#ffd6e2' : '#b8d6fa');
  var wash2 = isRainbow ? '#dec8ff' : (isBlush ? '#f9a5be' : '#7db7eb');
  var bow = isRainbow ? '#ffe27a' : (isBlush ? '#e46c8e' : '#4b93c9');
  var pink = isRainbow ? '#ffa3c0' : (isBlush ? '#5b9bd5' : '#f4789c');
  var rim = isNight ? '#9bc5f2' : (isRainbow ? '#18181d' : '#3a3335');
  var ink = isRainbow ? '#18181d' : '#3a3335';
  return '<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">'
    + '<defs>'
    + '<clipPath id="' + u + 'Cp"><circle cx="32" cy="32" r="27"/></clipPath>'
    + '<filter id="' + u + 'Sh" x="-25%" y="-25%" width="150%" height="150%"><feDropShadow dx="1.5" dy="2.2" stdDeviation="1.6" flood-color="#2c3a4f" flood-opacity=".34"/></filter>'
    + '</defs>'
    + '<g filter="url(#' + u + 'Sh)">'
    + '<circle cx="32" cy="32" r="27.5" fill="' + bg + '"/>'
    + '<g clip-path="url(#' + u + 'Cp)">'
    + '<circle cx="20" cy="18" r="18" fill="' + wash + '" opacity=".75"/>'
    + '<circle cx="46" cy="48" r="15" fill="#ffd9e4" opacity=".68"/>'
    + '<rect x="18" y="13" width="26" height="38" rx="7.5" fill="#ffffff" stroke="' + ink + '" stroke-width="2.4"/>'
    + '<rect x="22" y="20" width="18" height="22" rx="3.8" fill="' + wash + '" stroke="' + ink + '" stroke-width="1.6"/>'
    + '<rect x="26.5" y="16" width="9" height="2.2" rx="1.1" fill="' + bow + '"/>'
    + '<circle cx="27.5" cy="27.5" r="2.5" fill="' + bow + '"/>'
    + '<circle cx="34.5" cy="27.5" r="2.5" fill="' + pink + '"/>'
    + '<circle cx="27.5" cy="35" r="2.5" fill="' + wash2 + '"/>'
    + '<circle cx="34.5" cy="35" r="2.5" fill="#f29d82"/>'
    + '<rect x="27" y="45.5" width="8" height="2" rx="1" fill="' + bow + '" opacity=".85"/>'
    + '<path d="M44 16 C40 9 33 11 36 17 C38 20 42 19 44 17 Z" fill="' + bow + '" stroke="' + ink + '" stroke-width="1.8" stroke-linejoin="round"/>'
    + '<path d="M44 16 C51 11 56 16 51 21 C48 23 45 20 44 17 Z" fill="' + bow + '" stroke="' + ink + '" stroke-width="1.8" stroke-linejoin="round"/>'
    + '<circle cx="44" cy="17" r="3" fill="' + pink + '" stroke="' + ink + '" stroke-width="1.6"/>'
    + '<path d="M9 17 C8 14 11 12.5 13 14.2 C14.5 12.5 17.5 14 16 17" fill="none" stroke="' + ink + '" stroke-width="1.6" stroke-linecap="round"/>'
    + '</g>'
    + '<circle cx="32" cy="32" r="27.5" fill="none" stroke="' + rim + '" stroke-width="2.8"/>'
    + '</g></svg>';
}

const BALL_ID = '__linkos_ball__';
const HOST_ID = '__linkos_host__';
const BTN_NAME = 'LINK·OS 小手机';

const SCRIPT_EXTRA_CSS = [
  ':host{position:fixed;inset:0;z-index:2147483010;display:block;pointer-events:none;}',
  '#phone{position:fixed;pointer-events:auto;}'
].join('\n');

const SCRIPT_BODY = [
  '/* ============================================================',
  ' * LINK·OS / LINK·Phone 全能感官终端 v' + VERSION + ' · 酒馆助手本地脚本',
  ' * 由 工具-构建整机.js 自动构建（含 ' + compiledApps.length + ' 款 LINK 家族 App）',
  ' * ============================================================ */',
  'function LINKOS_BOOT() {',
  '  "use strict";',
  '  try { if (window.__LINK_OS_HOST__ && window.__LINK_OS_HOST__.stop) window.__LINK_OS_HOST__.stop(); } catch (e) {}',
  '  function resolvePage() {',
  '    try { if (typeof $ === "function" && $("body").length) { var b = $("body")[0]; if (b && b.ownerDocument && b.ownerDocument.defaultView) return { doc: b.ownerDocument, win: b.ownerDocument.defaultView, via: "jq" }; } } catch (e) {}',
  '    try { if (window.parent && window.parent !== window && window.parent.document && window.parent.document.body) return { doc: window.parent.document, win: window.parent, via: "parent" }; } catch (e) {}',
  '    return { doc: document, win: window, via: "self" };',
  '  }',
  '  var PAGE = resolvePage(), DOC = PAGE.doc, WIN = PAGE.win;',
  '  var NAV = WIN.navigator || navigator;',
  '  var FOREIGN = [];',
  '  function ONWIN(ev, fn, opt) { try { WIN.addEventListener(ev, fn, opt); FOREIGN.push([WIN, ev, fn, opt]); } catch (e) {} }',
  '  function MOUNT(el) { try { DOC.body.appendChild(el); } catch (e) { document.body.appendChild(el); } }',
  '  function viewport() {',
  '    var w = WIN.innerWidth || (DOC.documentElement && DOC.documentElement.clientWidth) || 360;',
  '    var h = WIN.innerHeight || (DOC.documentElement && DOC.documentElement.clientHeight) || 640;',
  '    return { w: w > 0 ? w : 360, h: h > 0 ? h : 640 };',
  '  }',
  '',
  '  var host = DOC.createElement("div");',
  '  host.id = "' + HOST_ID + '";',
  '  host.style.cssText = "position:fixed;inset:0;z-index:2147483010;display:none;pointer-events:none;";',
  '  var root = host.attachShadow({ mode: "open" });',
  '  var styleEl = DOC.createElement("style");',
  '  styleEl.textContent = ' + JSON.stringify(SCRIPT_EXTRA_CSS + '\n' + OS_CSS) + ';',
  '  root.appendChild(styleEl);',
  '  var holder = DOC.createElement("div");',
  '  holder.innerHTML = ' + JSON.stringify(OS_HTML) + ';',
  '  while (holder.firstChild) root.appendChild(holder.firstChild);',
  '  MOUNT(host);',
  '  var phoneEl = root.querySelector("#phone");',
  '',
  '  /* ---------- 主题同步主悬浮球 ---------- */',
  TIFFANY_ASSETS_JS,
  '  ' + LINKOS_BALL_SVG.toString(),
  '  var BALL_ID = "' + BALL_ID + '", BALL_POS_KEY = "linkos_ball_pos", WIN_POS_KEY = "linkos_win_pos", FIT_KEY = "linkos_fit_mode";',
  '  var ballPref = { size: 58, tuck: true, hidden: false, theme: "watercolor" };',
  '  var lastBallTheme = "";',
  '  var bStyle = DOC.createElement("style"); bStyle.id = BALL_ID + "_css";',
  '  bStyle.textContent = "#" + BALL_ID + "{position:fixed;right:14px;bottom:108px;width:58px;height:58px;z-index:2147483010;cursor:pointer;user-select:none;touch-action:none;border-radius:50%;transition:transform .2s,box-shadow .24s,opacity .3s;box-shadow:0 6px 18px rgba(47,74,112,.38)}"',
  '    + "#" + BALL_ID + ".active{box-shadow:0 0 22px rgba(244,120,156,.92)}"',
  '    + "#" + BALL_ID + ".tiffany.active{box-shadow:0 0 20px rgba(27,198,210,.8)}"',
  '    + "@media(prefers-reduced-motion:reduce){#" + BALL_ID + ".tiffany{transition:none}}"',
  '    + "#" + BALL_ID + ".alert{box-shadow:0 0 26px rgba(228,75,109,.96)}"',
  '    + "#" + BALL_ID + ".tucked{opacity:.56}"',
  '    + "#" + BALL_ID + ":active{transform:scale(.91)}";',
  '  try { (DOC.head || DOC.body).appendChild(bStyle); } catch (e) {}',
  '  var ball = DOC.createElement("div"); ball.id = BALL_ID; ball.setAttribute("role", "button"); ball.title = "LINK·OS 全能小手机（可拖动）";',
  '  ball.innerHTML = LINKOS_BALL_SVG("watercolor", "losb"); MOUNT(ball);',
  '  var tuckTimer = 0;',
  '  function armTuck() {',
  '    clearTimeout(tuckTimer); ball.classList.remove("tucked");',
  '    if (ballPref.tuck) tuckTimer = setTimeout(function () { ball.classList.add("tucked"); }, 4500);',
  '  }',
  '  function syncBallPref(p) {',
  '    if (p) Object.assign(ballPref, p);',
  '    var sz = (ballPref.size === 44 || ballPref.size === 58 || ballPref.size === 72) ? ballPref.size : 58;',
  '    ball.style.width = sz + "px"; ball.style.height = sz + "px";',
  '    if (ballPref.theme && ballPref.theme !== lastBallTheme) {',
  '      lastBallTheme = ballPref.theme;',
  '      ball.classList.toggle("tiffany", lastBallTheme === "tiffany" || lastBallTheme === "tiffany-dark");',
  '      ball.innerHTML = LINKOS_BALL_SVG(ballPref.theme, "losb");',
  '    }',
  '    ball.style.display = (!opened && !ballPref.hidden && hostOpts().ball !== false) ? "block" : "none";',
  '    armTuck();',
  '  }',
  '',
  '  /* ---------- 窗口开合、浮窗拖动与全屏适配 ---------- */',
  '  var opened = false, fitMode = false;',
  '  try { var fs = localStorage.getItem(FIT_KEY); fitMode = fs === null ? (viewport().w < 860) : (fs === "1"); } catch (e) {}',
  '  function layout() {',
  '    if (!phoneEl) return;',
  '    var vp = viewport();',
  '    var full = fitMode || vp.w < 540 || vp.h < 500;',
  '    phoneEl.classList.toggle("fit", full);',
  '    if (full) {',
  '      phoneEl.style.left = "0px"; phoneEl.style.top = "0px";',
  '      phoneEl.style.width = vp.w + "px"; phoneEl.style.height = vp.h + "px";',
  '    } else {',
  '      var w = Math.min(394, vp.w - 20);',
  '      var h = Math.min(820, vp.h - 32);',
  '      phoneEl.style.width = w + "px"; phoneEl.style.height = h + "px";',
  '      var left = Math.max(10, vp.w - w - 24), top = Math.max(12, Math.round((vp.h - h) / 2));',
  '      try {',
  '        var sp = (localStorage.getItem(WIN_POS_KEY) || "").split(",");',
  '        if (sp.length === 2 && !isNaN(Number(sp[0]))) {',
  '          left = Math.min(Math.max(8, Number(sp[0])), Math.max(8, vp.w - w - 8));',
  '          top = Math.min(Math.max(8, Number(sp[1])), Math.max(8, vp.h - h - 8));',
  '        }',
  '      } catch (e) {}',
  '      phoneEl.style.left = left + "px"; phoneEl.style.top = top + "px";',
  '    }',
  '  }',
  '  function applyOpen() {',
  '    host.style.display = opened ? "block" : "none";',
  '    ball.style.display = (!opened && !ballPref.hidden && hostOpts().ball !== false) ? "block" : "none";',
  '    if (opened) { layout(); setTimeout(function () { try { WIN.dispatchEvent(new Event("resize")); } catch (e) {} }, 40); }',
  '    else armTuck();',
  '  }',
  '  var bootSpoken = false;',
  '  function tiffanyBall() { return ballPref.theme === "tiffany" || ballPref.theme === "tiffany-dark"; }',
  '  var unboxedOnce = false;',
  '  // 宿主（比如狸猫机）可以在载入前设 window.__LINK_OS_HOST_OPTS__ = { unbox: "first", unboxMs: 3000 }：',
  '  //   unbox "first" = 只在这一页第一次打开时放完整版开箱；unboxMs = 放多久（毫秒）。不设就照旧：每次打开放快档。',
  '  //   ball: false = 不显示这里自己的悬浮球（宿主自己有入口，比如狸猫机桌面上的 LINK；收起以后从那里再打开）。',
  '  function hostOpts() { try { return window.__LINK_OS_HOST_OPTS__ || {}; } catch (e) { return {}; } }',
  '  function open() {',
  '    var opening = !opened, ho = hostOpts();',
  '    opened = true; applyOpen();',
  '    if (opening && tiffanyBall() && osApi && osApi.playTiffanyUnbox) {',
  '      if (ho.unbox === "first") { if (!unboxedOnce) { unboxedOnce = true; osApi.playTiffanyUnbox("cinema", ho.unboxMs); } }',
  '      else osApi.playTiffanyUnbox("quick", ho.unboxMs);',
  '    }',
  '    if (!bootSpoken) { bootSpoken = true; try { if (osApi && osApi.playPrompt) osApi.playPrompt("boot"); } catch (e) {} }',
  '  }',
  '  function collapse() { opened = false; applyOpen(); }',
  '  function toggle() { if (opened) collapse(); else open(); }',
  '  function toggleFit() {',
  '    fitMode = !fitMode;',
  '    try { localStorage.setItem(FIT_KEY, fitMode ? "1" : "0"); } catch (e) {}',
  '    layout();',
  '    setTimeout(function () { try { WIN.dispatchEvent(new Event("resize")); } catch (e) {} }, 40);',
  '  }',
  '  ONWIN("resize", function () { if (opened) layout(); });',
  '',
  '  /* 悬浮球拖动 + 点按 */',
  '  var bDrag = null, pendingBallTap = false;',
  '  ball.addEventListener("pointerdown", function (e) {',
  '    pendingBallTap = false;',
  '    armTuck();',
  '    var r = ball.getBoundingClientRect();',
  '    bDrag = { sx: e.clientX, sy: e.clientY, ox: r.left, oy: r.top, moved: false };',
  '    try { ball.setPointerCapture(e.pointerId); } catch (err) {}',
  '  });',
  '  ball.addEventListener("pointermove", function (e) {',
  '    if (!bDrag) return;',
  '    var dx = e.clientX - bDrag.sx, dy = e.clientY - bDrag.sy;',
  '    if (!bDrag.moved && dx * dx + dy * dy > 36) bDrag.moved = true;',
  '    if (!bDrag.moved) return;',
  '    var vp = viewport(), sz = ball.offsetWidth || 58;',
  '    ball.style.right = "auto"; ball.style.bottom = "auto";',
  '    ball.style.left = Math.min(Math.max(6, bDrag.ox + dx), vp.w - sz - 6) + "px";',
  '    ball.style.top = Math.min(Math.max(6, bDrag.oy + dy), vp.h - sz - 6) + "px";',
  '  });',
  '  ball.addEventListener("pointerup", function () {',
  '    if (!bDrag) return;',
  '    var wasMoved = bDrag.moved; bDrag = null;',
  '    // Keep the ball mounted through the touch click so it cannot skip the new overlay.',
  '    if (!wasMoved && tiffanyBall()) pendingBallTap = true;',
  '    else if (!wasMoved) toggle();',
  '    else { try { localStorage.setItem(BALL_POS_KEY, ball.style.left + "," + ball.style.top); } catch (e) {} armTuck(); }',
  '  });',
  '  ball.addEventListener("click", function () {',
  '    if (pendingBallTap) { pendingBallTap = false; open(); }',
  '  });',
  '  try {',
  '    var bp = (localStorage.getItem(BALL_POS_KEY) || "").split(",");',
  '    if (bp.length === 2 && bp[0].indexOf("px") > 0) { ball.style.right = "auto"; ball.style.bottom = "auto"; ball.style.left = bp[0]; ball.style.top = bp[1]; }',
  '  } catch (e) {}',
  '',
  '  /* 顶部状态栏拖动浮窗位置 */',
  '  var dragBar = root.querySelector("#os-drag-bar");',
  '  var wDrag = null;',
  '  if (dragBar) {',
  '    dragBar.addEventListener("pointerdown", function (e) {',
  '      if (phoneEl.classList.contains("fit")) return;',
  '      if (e.target && e.target.closest && e.target.closest("button")) return;',
  '      var r = phoneEl.getBoundingClientRect();',
  '      wDrag = { sx: e.clientX, sy: e.clientY, ox: r.left, oy: r.top };',
  '      try { dragBar.setPointerCapture(e.pointerId); } catch (err) {}',
  '    });',
  '    dragBar.addEventListener("pointermove", function (e) {',
  '      if (!wDrag) return;',
  '      var vp = viewport(), w = phoneEl.offsetWidth || 394, h = phoneEl.offsetHeight || 760;',
  '      var nx = Math.min(Math.max(6, wDrag.ox + e.clientX - wDrag.sx), Math.max(6, vp.w - w - 6));',
  '      var ny = Math.min(Math.max(6, wDrag.oy + e.clientY - wDrag.sy), Math.max(6, vp.h - h - 6));',
  '      phoneEl.style.left = nx + "px"; phoneEl.style.top = ny + "px";',
  '    });',
  '    dragBar.addEventListener("pointerup", function () {',
  '      if (!wDrag) return; wDrag = null;',
  '      try { localStorage.setItem(WIN_POS_KEY, parseInt(phoneEl.style.left, 10) + "," + parseInt(phoneEl.style.top, 10)); } catch (e) {}',
  '    });',
  '  }',
  '',
  '  /* ---------- 装入内置 LINK 家族 App、方案 C 皮肤引擎、离线语音包与 OS 内核 ---------- */',
  BUNDLED_APPS_JS,
  '  var __LINK_OS_VOICE_PACK__ = ' + JSON.stringify(VOICE_PACK) + ';',
  OS_SKINS,
  OS_KERNEL,
  '  var osApi = LINKOS_KERNEL_INIT({',
  TIFFANY_ENV,
  '    ROOT: root,',
  '    DOC: DOC,',
  '    WIN: WIN,',
  '    NAV: NAV,',
  '    ONWIN: ONWIN,',
  '    MOUNT: MOUNT,',
  '    BUNDLED_APPS: __LINK_OS_BUNDLED_APPS__,',
  '    DEV_APPS: __LINK_OS_DEV_APPS__,',
  '    VOICE_PACK: __LINK_OS_VOICE_PACK__,',
  '    GET_APP_SKIN_CSS: LINKOS_APP_SKIN_CSS,',
  '    NATIVE_BAR_THEMES: Object.assign({}, LINKOS_NATIVE_BAR_THEMES, ' + escapeCloseScript(JSON.stringify(MANIFEST_NATIVE_BARS)) + '),',
  '    HOST_CTRL: {',
  '      collapse: collapse,',
  '      toggleFit: toggleFit,',
  '      syncBallPref: syncBallPref,',
  '      onStatusTick: function (st) {',
  '        ball.classList.toggle("active", !!(st.active && !st.alert));',
  '        ball.classList.toggle("alert", !!st.alert);',
  '        if (st.active || st.alert) ball.classList.remove("tucked");',
  '      }',
  '    }',
  '  });',
  '',
  '  /* 注册酒馆助手快捷按钮 */',
  '  try {',
  '    if (typeof eventOn === "function" && typeof getButtonEvent === "function") {',
  '      eventOn(getButtonEvent("' + BTN_NAME + '"), toggle);',
  '    }',
  '  } catch (e) {}',
  '',
  '  window.__LINK_OS_HOST__ = {',
  '    version: "' + VERSION + '",',
  '    open: open, collapse: collapse, toggle: toggle,',
  '    stop: function () {',
  '      try { osApi.dispose(); } catch (e) {}',
  '      FOREIGN.forEach(function (x) { try { x[0].removeEventListener(x[1], x[2], x[3]); } catch (e) {} });',
  '      try { host.remove(); } catch (e) {}',
  '      try { ball.remove(); } catch (e) {}',
  '      try { bStyle.remove(); } catch (e) {}',
  '    }',
  '  };',
  '  console.log("[LINK·OS] v' + VERSION + ' 已挂载（" + PAGE.via + "），含 " + __LINK_OS_BUNDLED_APPS__.length + " 款应用");',
  '}',
  'LINKOS_BOOT();'
].join('\n');

const OUT_JS = path.join(DIR, 'LINK-OS_全能小手机' + suffix + '.js');
const OUT_JSON = path.join(DIR, 'LINK-OS脚本' + suffix + '.json');

fs.writeFileSync(OUT_JS, SCRIPT_BODY, 'utf8');

const SCRIPT_JSON = {
  type: 'script',
  enabled: false,
  name: 'LINK·OS 全能小手机 v' + VERSION + (FLAG_LITE ? ' (轻量)' : ''),
  id: 'link-os-phone-v1',
  content: SCRIPT_BODY,
  info: 'LINK·OS / LINK·Phone 随身感官终端：集成 ' + compiledApps.map(a => a.meta.name).join(' / ') + '，提供统一酒馆总控、独立副 API 直连、6 平台统一 TTS 语音中心、灵动岛后台保活与新 App 扩展插槽。导入后请手动打开右侧开关。',
  button: {
    enabled: true,
    buttons: [{ name: BTN_NAME, visible: true }]
  },
  data: {}
};

fs.writeFileSync(OUT_JSON, JSON.stringify(SCRIPT_JSON, null, 2), 'utf8');

console.log('');
console.log('✓ 构建完成！');
console.log('  · 纳入应用 (' + compiledApps.length + ' 款)：' + compiledApps.map(a => a.meta.name + ' v' + a.version).join(', '));
if (DEV_APPS.length) {
  console.log('  · 商城开发中展示 (' + DEV_APPS.length + ' 款，未打入运行时)：' + DEV_APPS.map(a => a.name).join(', '));
}
console.log('  · 恶魔果实内联实图：' + fruitImgCount + ' 张' + (FLAG_LITE ? '（--lite 已省略）' : ''));
console.log('  · 本地预览版：' + OUT_HTML + ' (' + (fs.statSync(OUT_HTML).size / 1024).toFixed(1) + ' KB)');
console.log('  · 酒馆脚本本体：' + OUT_JS + ' (' + (fs.statSync(OUT_JS).size / 1024).toFixed(1) + ' KB)');
console.log('  · 酒馆导入 JSON：' + OUT_JSON + ' (' + (fs.statSync(OUT_JSON).size / 1024).toFixed(1) + ' KB)');
