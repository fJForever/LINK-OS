/**
 * LINK·OS / LINK·Phone 自动化自检与内核回归测试（零依赖，仅使用 Node 内置模块）
 *
 *   node 工具-自检.js
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const DIR = __dirname;
const HTML_PATH = path.join(DIR, 'index.html');
const JS_PATH = path.join(DIR, 'LINK-OS_全能小手机.js');
const JSON_PATH = path.join(DIR, 'LINK-OS脚本.json');
const KERNEL_PATH = path.join(DIR, 'core', 'os-kernel.js');

let passed = 0;
let failed = 0;

async function test(name, fn) {
  try {
    await fn();
    passed++;
    console.log('  ✓ ' + name);
  } catch (err) {
    failed++;
    console.error('  ✗ ' + name + '\n    ' + (err && err.stack ? err.stack.split('\n').slice(0, 3).join('\n    ') : err));
  }
}

/* ---------- 轻量模拟 DOM（供内核沙盒回归测试） ---------- */
function makeMockEl(tag, id) {
  const listeners = {};
  const classes = new Set();
  const children = [];
  const el = {
    tagName: (tag || 'div').toUpperCase(),
    id: id || '',
    value: '',
    textContent: '',
    innerHTML: '',
    hidden: false,
    dataset: {},
    style: {},
    attributes: {},
    children,
    parentNode: null,
    classList: {
      add: (...c) => c.forEach(x => classes.add(x)),
      remove: (...c) => c.forEach(x => classes.delete(x)),
      toggle: (x, force) => {
        const on = force === undefined ? !classes.has(x) : !!force;
        if (on) classes.add(x); else classes.delete(x);
        return on;
      },
      contains: x => classes.has(x)
    },
    setAttribute(k, v) { this.attributes[k] = String(v); },
    getAttribute(k) { return this.attributes[k] || null; },
    addEventListener(ev, fn) { (listeners[ev] = listeners[ev] || []).push(fn); },
    removeEventListener(ev, fn) {
      if (!listeners[ev]) return;
      listeners[ev] = listeners[ev].filter(f => f !== fn);
    },
    dispatchEvent(ev) { (listeners[ev.type] || []).forEach(fn => fn(ev)); },
    appendChild(child) { child.parentNode = this; children.push(child); return child; },
    removeChild(child) {
      const i = children.indexOf(child);
      if (i >= 0) children.splice(i, 1);
      child.parentNode = null;
      return child;
    },
    remove() { if (this.parentNode) this.parentNode.removeChild(this); },
    contains(other) { return other === this || children.some(c => c.contains && c.contains(other)); },
    getBoundingClientRect() { return { left: 0, top: 0, width: 382, height: 680 }; },
    querySelector(sel) {
      if (!sel) return null;
      if (sel.startsWith('#')) {
        const targetId = sel.slice(1);
        return findById(this, targetId);
      }
      return null;
    },
    querySelectorAll() { return []; },
    attachShadow() {
      const sh = makeMockEl('shadow-root');
      this.shadowRoot = sh;
      return sh;
    }
  };
  return el;
}

function findById(node, id) {
  if (node.id === id) return node;
  for (const c of (node.children || [])) {
    const hit = findById(c, id);
    if (hit) return hit;
  }
  return null;
}

function createKernelTestHarness(opts) {
  const options = opts || {};
  const idMap = {};
  const root = makeMockEl('root');
  const getOrMake = (sel) => {
    const key = sel.replace(/^#/, '');
    if (!idMap[key]) idMap[key] = makeMockEl('div', key);
    return idMap[key];
  };
  root.querySelector = (sel) => {
    if (sel.startsWith('#')) return getOrMake(sel);
    if (sel.startsWith('[data-open-app=')) return getOrMake('tile_' + sel);
    return null;
  };
  root.querySelectorAll = () => [];

  const storage = {};
  const localStorageMock = {
    getItem: k => (k in storage ? storage[k] : null),
    setItem: (k, v) => { storage[k] = String(v); },
    removeItem: k => { delete storage[k]; }
  };

  const doc = {
    createElement: tag => makeMockEl(tag),
    body: makeMockEl('body')
  };

  const ctx = {
    console,
    setTimeout, clearTimeout, setInterval, clearInterval,
    Date, Math, JSON, Object, Array, Number, String, Boolean, RegExp, Error, Promise, Uint8Array, Blob,
    URL: { createObjectURL: () => 'blob:mock', revokeObjectURL: () => {} },
    Event: function (t) { this.type = t; },
    localStorage: localStorageMock,
    navigator: { vibrate: () => {} },
    fetch: options.fetch || (() => Promise.reject(new Error('mock fetch not configured'))),
    TavernHelper: options.TavernHelper,
    SillyTavern: options.SillyTavern
  };
  ctx.window = ctx;
  ctx.document = doc;

  const kernelCode = fs.readFileSync(KERNEL_PATH, 'utf8');
  const skinsCode = fs.readFileSync(path.join(DIR, 'core', 'app-skins.js'), 'utf8');
  const vpack = JSON.parse(fs.readFileSync(path.join(DIR, 'core', 'voice-pack.json'), 'utf8'));
  const tiffanyCode = fs.readFileSync(path.join(DIR, 'core', 'tiffany-assets.js'), 'utf8');
  vm.runInNewContext(tiffanyCode + '\n' + skinsCode + '\n' + kernelCode, ctx);

  const api = ctx.LINKOS_KERNEL_INIT({
    ROOT: root,
    DOC: doc,
    WIN: ctx,
    NAV: ctx.navigator,
    ONWIN: () => {},
    MOUNT: () => {},
    BUNDLED_APPS: options.apps || [],
    VOICE_PACK: vpack,
    TIFFANY_ASSETS: ctx.LINKOS_TIFFANY_ASSETS,
    GET_APP_SKIN_CSS: ctx.LINKOS_APP_SKIN_CSS,
    NATIVE_BAR_THEMES: ctx.LINKOS_NATIVE_BAR_THEMES,
    HOST_CTRL: {}
  });
  return { api, ctx, idMap, storage };
}

(async function run() {
  console.log('\n=== LINK·OS 自动化自检 ===');

  const html = fs.readFileSync(HTML_PATH, 'utf8');
  const jsBundle = fs.readFileSync(JS_PATH, 'utf8');
  const jsonRaw = fs.readFileSync(JSON_PATH, 'utf8');

  await test('1. 产物存在性与体积校验', () => {
    assert(html.length > 500000, 'index.html 体积过小');
    assert(jsBundle.length > 500000, 'LINK-OS_全能小手机.js 体积过小');
    const parsed = JSON.parse(jsonRaw);
    assert.strictEqual(parsed.type, 'script');
    assert.strictEqual(parsed.enabled, false, '酒馆助手规范：导入 JSON 应默认禁用等待用户手动开启');
    assert(parsed.button && parsed.button.buttons && parsed.button.buttons.length === 1);
    assert.strictEqual(parsed.content, jsBundle, 'JSON content 与 JS 产物完全一致');
  });

  await test('2. 语法编译校验（index.html 内联脚本 & 酒馆脚本本体）', () => {
    const start = html.indexOf('<script>');
    const end = html.lastIndexOf('</script>');
    assert(start > 0 && end > start, '未找到 <script> 区块');
    const inlineJs = html.slice(start + 8, end);
    assert.strictEqual(inlineJs.indexOf('</script>'), -1, 'index.html 内联脚本存在未转义的 </script>');
    new vm.Script(inlineJs, { filename: 'index.html' });
    new vm.Script(jsBundle, { filename: 'LINK-OS_全能小手机.js' });
  });

  await test('3. 清单驱动纳入已上架 LINK 家族 App + 商城开发中占位 + 契约文件', () => {
    const manifestPath = path.join(DIR, 'apps.manifest.json');
    const contractPath = path.join(DIR, 'LINK-CONTRACT.md');
    assert(fs.existsSync(manifestPath), '缺少 apps.manifest.json');
    assert(fs.existsSync(contractPath), '缺少 LINK-CONTRACT.md');
    const allManifestApps = JSON.parse(fs.readFileSync(manifestPath, 'utf8')).apps || [];
    const manifestApps = allManifestApps.filter(a => a.enabled !== false);
    const devApps = allManifestApps.filter(a => a.enabled === false && a.status === 'dev');
    assert.strictEqual(manifestApps.length, 5, '预期清单上架 5 款 App，实际：' + manifestApps.length);
    assert.strictEqual(devApps.length, 3, '预期商城开发中展示 3 款 App，实际：' + devApps.length);
    manifestApps.forEach(a => {
      assert(jsBundle.includes('id: "' + a.id + '"'), '缺少清单内置 App: ' + a.id);
      assert(jsBundle.includes('Embedded App Logic (' + a.id + ')'), '缺少逻辑注入段: ' + a.id);
    });
    devApps.forEach(d => {
      assert(!jsBundle.includes('Embedded App Logic (' + d.id + ')'), '开发中 App 不应打入运行时：' + d.id);
      assert(jsBundle.includes('"id":"' + d.id + '"'), '商城开发中清单缺少：' + d.id);
    });
    assert(!jsBundle.includes('Embedded App Logic (omni)'), 'OMNI·LINK 异能手机应已移除');
    const pngHits = (jsBundle.match(/data:image\/png;base64,/g) || []).length;
    const fruitEnabled = manifestApps.some(a => a.inlineFruitImages || a.id === 'fruit');
    if (fruitEnabled) {
      assert(pngHits >= 30, '预期 >=30 张恶魔果实内联实图，实际：' + pngHits);
    } else {
      assert.strictEqual(pngHits, 0, '恶魔果实未上架时不应内联实图，实际：' + pngHits);
    }
    assert(jsBundle.includes('LINK·OS 宿主托管，禁用单包自更新'), 'TOY·LINK 自更新未禁用');
    assert((jsBundle.match(/__SDK\.proxyTH\(__rawTh, name\)/g) || []).length >= manifestApps.length, '并非全部上架 App 都接入了 proxyTH');
    assert((jsBundle.match(/__SDK\.onReply\(text, heart, author\)/g) || []).length >= 2, '包含 pushFeed 的 App 未接入 onReply');
  });

  await test('4. 内核：独立副 API（OpenAI 兼容）路由、上下文拼接与防回写拦截', async () => {
    let capturedUrl = '';
    let capturedBody = null;
    let chatWritten = 0;

    const h = createKernelTestHarness({
      TavernHelper: {
        generate: () => Promise.resolve('native-reply'),
        createChatMessages: () => { chatWritten++; }
      },
      SillyTavern: {
        getContext: () => ({
          name2: '斯旺',
          chat: [
            { is_user: true, mes: '医生晚上好' },
            { is_user: false, mes: '晚上好呀，老公。' }
          ]
        })
      },
      fetch: async (url, init) => {
        capturedUrl = url;
        capturedBody = JSON.parse(init.body);
        return {
          ok: true,
          status: 200,
          json: async () => ({ choices: [{ message: { content: '副API测试回包' } }] })
        };
      }
    });

    h.api.setConfig({
      subApi: {
        enabled: true,
        routeMode: 'all',
        baseUrl: 'https://api.deepseek.com/v1',
        apiKey: 'sk-test-123',
        model: 'deepseek-chat',
        historyFloors: 4,
        writeBack: false
      }
    });

    const genFn = h.api.proxyTH('hypno', () => null, 'generate');
    const reply = await genFn({
      user_input: '开始催眠诱导',
      injects: [{ id: 'hypno_state', content: '催眠深度=50%' }]
    });

    assert.strictEqual(reply, '副API测试回包');
    assert.strictEqual(capturedUrl, 'https://api.deepseek.com/v1/chat/completions');
    assert.strictEqual(capturedBody.model, 'deepseek-chat');
    assert(capturedBody.messages[0].content.includes('斯旺'));
    assert(capturedBody.messages[0].content.includes('催眠深度=50%'));
    assert(capturedBody.messages.some(m => m.content === '晚上好呀，老公。'));

    // writeBack = false should suppress createChatMessages right after sub-API turn
    const addMsg = h.api.proxyTH('hypno', () => null, 'createChatMessages');
    addMsg([{ role: 'assistant', message: reply }]);
    assert.strictEqual(chatWritten, 0, 'writeBack=false 时不应回写主聊天流');
    h.api.dispose();
  });

  await test('5. 内核：世界书与提示词注入防冲突调度策略', async () => {
    let wbCalls = 0;
    let injCalls = 0;
    const h = createKernelTestHarness({
      TavernHelper: {
        injectPrompts: () => { injCalls++; },
        uninjectPrompts: () => {},
        createOrReplaceWorldbook: () => { wbCalls++; return Promise.resolve(true); }
      },
      apps: [
        { id: 'hypno', name: 'HYPNO', mount: () => ({ getStatus: () => ({ active: false }) }) },
        { id: 'toy', name: 'TOY', mount: () => ({ getStatus: () => ({ active: true }) }) }
      ]
    });

    h.api.openApp('hypno');
    h.api.setConfig({ tavern: { inject: true, wbPolicy: 'focused' } });

    const toyInj = h.api.proxyTH('toy', () => null, 'injectPrompts');
    const hypnoInj = h.api.proxyTH('hypno', () => null, 'injectPrompts');
    toyInj([{ id: 'toy_s', content: 'x' }]);
    assert.strictEqual(injCalls, 0, 'focused 模式下非前台 App 不应注入');
    hypnoInj([{ id: 'hypno_s', content: 'y' }]);
    assert.strictEqual(injCalls, 1, 'focused 模式下前台 App 应正常注入');

    h.api.setConfig({ tavern: { wbPolicy: 'off' } });
    const wbFn = h.api.proxyTH('hypno', () => null, 'createOrReplaceWorldbook');
    await wbFn('test-wb', []);
    assert.strictEqual(wbCalls, 0, 'wbPolicy=off 时应阻止自动建书');
    h.api.dispose();
  });

  await test('6. 内核：离线系统语音提示包（8 槽位）+ 纯云端 6 平台实时 TTS API 与角色声线绑定', () => {
    const h = createKernelTestHarness({
      SillyTavern: { getContext: () => ({ name2: '斯旺' }) }
    });

    // Offline Voice Pack checks (multi-pack + default yujie + default muted)
    assert.strictEqual(h.api.getConfig().voicePack.enabled, false, '系统语音提示包默认应为关闭（静音）');
    assert.strictEqual(h.api.voicePack.getActivePackId(), 'yujie', '默认系统音色应为御姐音色 (yujie)');
    const packs = h.api.voicePack.getPacks();
    assert(packs.length >= 2, '应内置至少 2 套离线系统音色包（御姐 + 少女），实际：' + packs.length);
    const slots = h.api.voicePack.getSlots();
    assert.strictEqual(slots.length, 8, '系统语音提示包应有 8 个事件槽位');
    assert(slots.some(s => s.id === 'open_fm'), '系统语音提示包应包含 FM·LINK 启动槽位');
    assert.strictEqual(h.api.voicePack.bakedCount(), 8, '默认御姐音色 8 个槽位应全部内嵌离线音频');
    assert.strictEqual(h.api.playPrompt('boot'), false, '默认静音时自动触发不应播报');
    assert.strictEqual(h.api.playPrompt('boot', true), true, '手动强制试听应可正常触发');
    assert.strictEqual(h.api.voicePack.setActivePack('girl', false), true, '应可切换至第二套少女音色');
    assert.strictEqual(h.api.voicePack.bakedCount(), 8, '少女音色 8 个槽位应全部内嵌离线音频');
    h.api.voicePack.setActivePack('yujie', false);
    h.api.voicePack.setCustomAudio('boot', 'data:audio/mpeg;base64,SUQz');
    assert.strictEqual(h.api.voicePack.getSlots().find(s => s.id === 'boot').isCustom, true, '自定义替换音频应标记为 isCustom');

    // Pure Cloud/Proxy Real-time Fish API (no bridge required!)
    assert.strictEqual(h.api.getConfig().tts.provider, 'fish', '实时 TTS 默认应走纯云端 Fish API');
    h.api.setConfig({
      tts: {
        provider: 'fish',
        keepFishTags: true,
        fish: { baseUrl: 'https://api.fish.audio', apiKey: 'fk-cloud', referenceId: 'default-ref', model: 'drama-3', speed: 0.85 },
        charVoices: { '斯旺': { mainId: 'swan-voice-id', altId: 'swan-alt-id' } }
      }
    });

    const fishReq = h.api.tts.buildRequest('[soft] *轻笑* 「老公，听话哦。」', { mode: 'all' });
    assert.strictEqual(fishReq.url, 'https://api.fish.audio/v1/tts');
    assert.strictEqual(fishReq.headers.model, 'drama-3');
    const fishBody = JSON.parse(fishReq.body);
    assert.strictEqual(fishBody.reference_id, 'swan-voice-id', '应优先命中当前角色绑定声线');
    assert(fishBody.text.includes('[soft]'), 'drama-3 模型应原生保留 [soft] 标签');
    assert(!fishBody.text.includes('轻笑'), '开启清洗后应剥离星号动作');

    // Dialogue-only extraction
    const dlg = h.api.tts.cleanText('她推了推面具。「今晚别想逃。」然后转过身。', 'dialogue');
    assert.strictEqual(dlg, '今晚别想逃。');

    // MiniMax 2.8 tag conversion fallback
    h.api.setConfig({
      tts: {
        provider: 'minimax',
        minimax: { apiKey: 'mk-1', groupId: 'g-1', model: 'speech-2.8-hd', voiceId: 'v-1' }
      }
    });
    const mmReq = h.api.tts.buildRequest('[气声] 慢一点……');
    assert(mmReq.url.includes('GroupId=g-1'));
    const mmBody = JSON.parse(mmReq.body);
    assert(mmBody.text.includes('（breath）'), 'MiniMax 2.8 应将 [气声] 转为（breath）');

    h.api.dispose();
  });

  await test('7. 内核：方案 C 统一皮肤与松石丝缎双主题 + 实时 TTS 同步 SLEEP/TOY + 急停与扩展插槽', () => {
    let sleepStopped = false;
    let customMounted = false;
    const sleepState = {
      holder: '', inject: false, manageWb: true, haptic: false,
      provider: 'webspeech', ttsVolume: 0.5,
      fish: { apiKey: '', baseUrl: '', referenceId: '', model: '', speed: 1 },
      minimax: {}, openai: {}, local: {}, webspeech: {}, characterVoices: {}
    };
    const toyState = {
      holder: '', inject: false, sendMode: 'slash', hapticTap: false,
      ttsPlatform: 'openai', ttsTransport: 'af', ttsTarget: '', ttsKey: '', ttsVoice: '', ttsVoiceTease: '', ttsModel: '', ttsSpeed: 1, ttsAuth: 'bearer', voiceVol: 50
    };

    const h = createKernelTestHarness({
      SillyTavern: { getContext: () => ({ name2: '斯旺' }) },
      apps: [
        {
          id: 'sleep', name: 'SLEEP',
          mount: () => ({ state: sleepState, stop: () => { sleepStopped = true; }, getStatus: () => ({ active: true, badge: '助眠中' }) })
        },
        {
          id: 'toy', name: 'TOY',
          mount: () => ({ state: toyState, stop: () => {}, getStatus: () => ({ active: false }) })
        }
      ]
    });

    // Scheme C: verify watercolor + rainbow skin injection + native immersive bar switch + anti-squish CSS
    const osCss = fs.readFileSync(path.join(DIR, 'core', 'os-styles.css'), 'utf8');
    assert(osCss.includes('.os-home > * { flex: none; }'), '缺少防压缩 .os-home > * flex:none 规则');
    assert(osCss.includes('#phone[data-theme="rainbow"]'), '缺少彩虹气泡主题样式');
    const rbCss = h.ctx.LINKOS_APP_SKIN_CSS('spank', 'rainbow');
    assert(rbCss.includes('#18181d') && rbCss.includes('#fff8cc'), '彩虹气泡 App 覆写皮肤生成异常');
    const wcSpank = h.ctx.LINKOS_APP_SKIN_CSS('spank', 'watercolor');
    assert(wcSpank.includes('#shell .hud-badge') && wcSpank.includes('#shell .tabs') && wcSpank.includes('#shell .butt-stage-wrap') && wcSpank.includes('#shell .force-seg button.on'), 'SPANK·LINK 水彩皮肤缺少暗色/高对比度覆写');
    assert.strictEqual(h.api.getConfig().ui.theme, 'watercolor', 'OS 默认主题应为冰蓝水彩');
    assert.strictEqual(h.api.getConfig().ui.unifyAppSkin, true, 'OS 内所有 App 默认应启用水彩统一主题');

    assert(osCss.includes('prefers-reduced-motion: reduce'), '缺少减少动态效果支持');
    const unbox = html.match(/<button[^>]+id="tiffany-unbox-fx"[\s\S]*?<\/button>/);
    assert(unbox, '缺少可跳过的开箱层');
    for (const part of ['tuf-lid', 'tuf-bow', 'tuf-ribbon-h', 'tuf-ribbon-v', 'tuf-bloom',
                        'bow-left', 'bow-right', 'bow-tail-l', 'bow-tail-r', 'bow-knot']) {
      assert(unbox[0].includes('class="' + part + '"') && jsBundle.includes(part), '缺少开箱组件 ' + part);
    }
    assert(!/data:image\/png/i.test(unbox[0] + osCss), '开箱与主题样式不得新增 PNG');
    assert(jsBundle.includes('osApi.playTiffanyUnbox("quick"'), '悬浮球未接入快速开箱');
    assert(jsBundle.includes('osApi.playTiffanyUnbox("cinema", ho.unboxMs)'), '宿主「只在第一次打开时放开箱」没接上');
    assert.strictEqual(typeof h.api.playTiffanyUnbox, 'function');
    assert.doesNotThrow(() => h.api.playTiffanyUnbox('quick'));
    assert(!h.idMap.phone.classList.contains('tiffany-unboxing'));
    for (const key of ['wallLight', 'wallDark', 'heroBanner', 'emblemBox']) {
      const data = h.ctx.LINKOS_TIFFANY_ASSETS[key];
      assert(/^data:image\/webp;base64,UklG/.test(data), key + ' 应为内联 WebP');
      assert(html.includes(data) && jsBundle.includes(data), key + ' 未打包到整机');
    }
    const apps = JSON.parse(fs.readFileSync(path.join(DIR, 'apps.manifest.json'), 'utf8')).apps;
    if (!apps.some(a => a.enabled && (a.inlineFruitImages || a.id === 'fruit'))) {
      for (const file of [html, jsBundle, jsonRaw]) assert.strictEqual((file.match(/data:image\/png;base64,/g) || []).length, 0);
    }
    for (const [theme, label, bg, ink] of [
      ['tiffany', '松石丝缎', '#D4F6F4', '#0B3B44'],
      ['tiffany-dark', '午夜丝绒', '#071A33', '#F2FAFA']
    ]) {
      assert(osCss.includes('#phone[data-theme="' + theme + '"]'));
      const spank = h.ctx.LINKOS_APP_SKIN_CSS('spank', theme);
      assert(spank.includes('#shell .hud-badge') && spank.includes('#shell .butt-stage-wrap'));
      for (const id of ['spank', 'fruit', 'hypno', 'sleep', 'fm', 'tv', 'edge', 'toy']) {
        const css = h.ctx.LINKOS_APP_SKIN_CSS(id, theme);
        assert(css.includes(bg) && css.includes(ink) && css.includes('1.4px solid'), id + ' 缺少 ' + theme + ' 配色和细边框');
        assert(!/3px 3px 0|#3a3335|undefined/.test(css), id + ' 皮肤异常');
      }
      h.api.setConfig({ ui: { theme } });
      for (const speed of ['cinema', 'quick']) {
        assert.doesNotThrow(() => h.api.playTiffanyUnbox(speed));
        assert(!h.idMap.phone.classList.contains('tiffany-unboxing'), '无 rAF 的环境应跳过开箱');
      }
      assert.strictEqual(h.idMap.phone.getAttribute('data-theme'), theme);
      assert.strictEqual(h.idMap['hw-theme-tag'].textContent, label);
      assert(h.idMap['hw-emblem'].innerHTML.includes(h.ctx.LINKOS_TIFFANY_ASSETS.emblemBox));
    }
    h.idMap['hw-theme-tag'].dispatchEvent({ type: 'click' });
    assert.strictEqual(h.api.getConfig().ui.theme, 'watercolor');

    // Exercise the browser path without a rendering engine.
    h.ctx.requestAnimationFrame = () => 1;
    h.ctx.cancelAnimationFrame = () => {};
    h.idMap['btn-tiffany-replay'].dispatchEvent({ type: 'click' });
    assert.strictEqual(h.api.getConfig().ui.theme, 'tiffany');
    assert(!h.idMap['os-home'].hidden && h.idMap.phone.classList.contains('tiffany-unboxing'));
    h.idMap['tiffany-unbox-fx'].dispatchEvent({ type: 'click' });
    assert(!h.idMap.phone.classList.contains('tiffany-unboxing'));
    h.api.setConfig({ ui: { theme: 'tiffany-dark' } });
    h.api.playTiffanyUnbox('quick');
    assert(h.idMap.phone.classList.contains('tiffany-quick'));
    h.api.setConfig({ ui: { theme: 'watercolor' } });
    assert(!h.idMap.phone.classList.contains('tiffany-unboxing') && !h.idMap.phone.classList.contains('tiffany-quick'));

    h.api.openApp('sleep');
    h.api.setConfig({ ui: { theme: 'rainbow', unifyAppSkin: true } });
    assert.strictEqual(h.idMap.phone.getAttribute('data-theme'), 'rainbow', '彩虹气泡主题切换应生效');
    assert.strictEqual(h.idMap.phone.classList.contains('native-bar'), false, '默认统一皮肤时不应启用 native-bar');
    h.api.setConfig({ ui: { unifyAppSkin: false } });
    assert.strictEqual(h.idMap.phone.classList.contains('native-bar'), true, '切回原生皮肤时应自动启用沉浸式状态栏吸色');
    h.api.setConfig({ ui: { unifyAppSkin: true, theme: 'watercolor' } });
    assert.strictEqual(h.idMap.phone.classList.contains('native-bar'), false, '切回统一水彩时应恢复水彩状态栏');

    h.api.setConfig({
      tavern: { holder: '斯旺', sendMode: 'generate', inject: true, haptic: true },
      tts: {
        provider: 'fish', syncManaged: true, volume: 85,
        fish: { baseUrl: 'https://api.fish.audio', apiKey: 'shared-key', referenceId: 'global-ref', model: 'drama-3', speed: 0.88 },
        charVoices: { '斯旺': { mainId: 'swan-main', altId: 'swan-alt' } }
      }
    });

    h.api.openApp('toy');

    assert.strictEqual(sleepState.provider, 'fish');
    assert.strictEqual(sleepState.fish.apiKey, 'shared-key');
    assert.strictEqual(sleepState.characterVoices['斯旺'].fishReferenceId, 'swan-main');
    assert.strictEqual(toyState.ttsPlatform, 'fish');
    assert.strictEqual(toyState.ttsTarget, 'https://api.fish.audio/v1/tts');
    assert.strictEqual(toyState.ttsKey, 'shared-key');
    assert.strictEqual(toyState.ttsVoice, 'swan-main');
    assert.strictEqual(toyState.ttsVoiceTease, 'swan-alt');

    h.api.panicStopAll();
    assert.strictEqual(sleepStopped, true, '一键急停应停止正在运行的后台 App');

    h.api.registerApp({
      id: 'ext_demo', name: 'DEMO·LINK', sub: '热插拔测试',
      mount: () => { customMounted = true; return { getStatus: () => ({ active: false }) }; }
    });
    h.api.openApp('ext_demo');
    assert.strictEqual(customMounted, true, '扩展插槽 registerApp 应可立即启动');
    h.api.dispose();
  });

  await test('8. 端到端实装冒烟：在沙盒中运行完整酒馆脚本并逐一挂载全部 8 款真实 App', () => {
    const timers = [];
    const intervals = [];
    const mock2d = new Proxy({}, {
      get(_, prop) {
        if (prop === 'createLinearGradient' || prop === 'createRadialGradient') {
          return () => ({ addColorStop() {} });
        }
        if (prop === 'measureText') return () => ({ width: 20 });
        return () => {};
      }
    });

    function makeFullEl(tag, id) {
      const listeners = {};
      const classes = new Set();
      const children = [];
      const attrs = {};
      let htmlVal = '';
      const el = {
        tagName: (tag || 'div').toUpperCase(),
        id: id || '',
        value: '',
        checked: false,
        disabled: false,
        textContent: '',
        hidden: false,
        dataset: {},
        style: new Proxy({ setProperty(k, v) { this[k] = v; }, removeProperty(k) { delete this[k]; } }, { set(t, k, v) { t[k] = v; return true; }, get(t, k) { return k in t ? t[k] : ''; } }),
        children,
        parentNode: null,
        clientWidth: 382, clientHeight: 680,
        offsetWidth: 382, offsetHeight: 680,
        scrollWidth: 382, scrollHeight: 680, scrollTop: 0,
        width: 382, height: 680,
        get firstChild() { return children[0] || null; },
        get innerHTML() { return htmlVal; },
        set innerHTML(v) {
          htmlVal = String(v || '');
          children.length = 0;
          // Parse opening tags with id and/or class attributes so querySelector('#id' | '.cls') works realistically
          const tagRe = /<([a-zA-Z0-9-]+)([^>]*)>/g;
          let m;
          while ((m = tagRe.exec(htmlVal)) !== null) {
            const attrStr = m[2] || '';
            const idM = attrStr.match(/\bid="([^"]+)"/);
            const clsM = attrStr.match(/\bclass="([^"]+)"/);
            if (!idM && !clsM) continue;
            const c = makeFullEl(m[1], idM ? idM[1] : '');
            if (clsM) clsM[1].split(/\s+/).filter(Boolean).forEach(cn => c.classList.add(cn));
            c.parentNode = el;
            children.push(c);
          }
        },
        classList: {
          add: (...c) => c.forEach(x => classes.add(x)),
          remove: (...c) => c.forEach(x => classes.delete(x)),
          toggle: (x, force) => {
            const on = force === undefined ? !classes.has(x) : !!force;
            if (on) classes.add(x); else classes.delete(x);
            return on;
          },
          contains: x => classes.has(x)
        },
        setAttribute(k, v) { attrs[k] = String(v); },
        getAttribute(k) { return attrs[k] || null; },
        removeAttribute(k) { delete attrs[k]; },
        addEventListener(ev, fn) { (listeners[ev] = listeners[ev] || []).push(fn); },
        removeEventListener(ev, fn) {
          if (listeners[ev]) listeners[ev] = listeners[ev].filter(f => f !== fn);
        },
        dispatchEvent(ev) { (listeners[ev.type] || []).forEach(fn => fn(ev)); },
        appendChild(child) {
          if (child.parentNode && child.parentNode.removeChild) child.parentNode.removeChild(child);
          child.parentNode = this;
          children.push(child);
          return child;
        },
        removeChild(child) {
          const i = children.indexOf(child);
          if (i >= 0) children.splice(i, 1);
          child.parentNode = null;
          return child;
        },
        remove() { if (this.parentNode) this.parentNode.removeChild(this); },
        contains(other) { return other === this || children.some(c => c.contains && c.contains(other)); },
        closest() { return null; },
        focus() {}, blur() {}, select() {}, click() { this.dispatchEvent({ type: 'click', target: this, stopPropagation() {}, preventDefault() {} }); },
        setPointerCapture() {},
        getContext() { return mock2d; },
        getBoundingClientRect() { return { left: 0, top: 0, right: 382, bottom: 680, width: 382, height: 680 }; },
        querySelector(sel) {
          if (!sel) return null;
          if (sel.startsWith('#')) {
            return findById(this, sel.slice(1));
          }
          if (sel.startsWith('.')) {
            const cls = sel.slice(1).split(/[ .#[:]/)[0];
            const findCls = (node) => {
              if (node.classList && node.classList.contains(cls)) return node;
              for (const c of (node.children || [])) {
                const hit = findCls(c);
                if (hit) return hit;
              }
              return null;
            };
            return findCls(this);
          }
          return null;
        },
        querySelectorAll() { return []; },
        attachShadow() {
          const sh = makeFullEl('shadow-root');
          this.shadowRoot = sh;
          return sh;
        }
      };
      return el;
    }

    const storage = {};
    const doc = {
      readyState: 'complete',
      hidden: false,
      head: makeFullEl('head'),
      body: makeFullEl('body'),
      documentElement: makeFullEl('html'),
      createElement: tag => makeFullEl(tag),
      createElementNS: (_, tag) => makeFullEl(tag),
      getElementById: () => null,
      addEventListener: () => {},
      removeEventListener: () => {},
      execCommand: () => true
    };
    const errs = [];
    const ctx = {
      console: { log() {}, warn() {}, error: (...a) => errs.push(a.join(' ')) },
      setTimeout: (fn, ms) => { const id = timers.length + 1; timers.push({ id, fn, ms }); return id; },
      clearTimeout: () => {},
      setInterval: (fn, ms) => { const id = intervals.length + 1; intervals.push({ id, fn, ms }); return id; },
      clearInterval: () => {},
      requestAnimationFrame: () => 1,
      cancelAnimationFrame: () => {},
      performance: { now: () => Date.now() },
      Date, Math, JSON, Object, Array, Number, String, Boolean, RegExp, Error, Promise, Uint8Array, Float32Array, Blob, Map, Set,
      TextEncoder, TextDecoder,
      encodeURIComponent, decodeURIComponent, parseInt, parseFloat, isNaN, isFinite,
      URL: { createObjectURL: () => 'blob:mock', revokeObjectURL: () => {} },
      location: { protocol: 'http:', href: 'http://localhost/', hostname: 'localhost', search: '', hash: '' },
      Image: function () { return {}; },
      Event: function (t) { this.type = t; },
      devicePixelRatio: 1,
      innerWidth: 1280, innerHeight: 860,
      matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => {},
      localStorage: {
        getItem: k => (k in storage ? storage[k] : null),
        setItem: (k, v) => { storage[k] = String(v); },
        removeItem: k => { delete storage[k]; }
      },
      navigator: { vibrate: () => true, clipboard: { writeText: () => Promise.resolve() }, userAgent: 'MockBrowser' },
      fetch: () => Promise.reject(new Error('offline-test')),
      document: doc
    };
    ctx.window = ctx;
    ctx.self = ctx;

    vm.runInNewContext(jsBundle, ctx, { filename: 'LINK-OS_全能小手机.js' });
    assert(ctx.__LINK_OS_HOST__, '酒馆宿主控制器未挂载');
    assert(ctx.__LINK_OS__, 'LINK·OS 内核 API 未暴露');
    const allManifest = JSON.parse(fs.readFileSync(path.join(DIR, 'apps.manifest.json'), 'utf8')).apps || [];
    const enabledIds = allManifest.filter(a => a.enabled !== false).map(a => a.id);
    const devIds = allManifest.filter(a => a.enabled === false && a.status === 'dev').map(a => a.id);

    const appList = ctx.__LINK_OS__.listApps();
    assert.strictEqual(appList.length, enabledIds.length, '应注册 ' + enabledIds.length + ' 款上架应用，实际：' + appList.length);
    const devList = ctx.__LINK_OS__.listDevApps();
    assert.strictEqual(devList.length, devIds.length, '应展示 ' + devIds.length + ' 款开发中应用，实际：' + devList.length);

    // Mount and inspect EVERY SINGLE ONE of the enabled apps!
    const hostEl = doc.body.children.find(c => c.id === '__linkos_host__');
    const mountSlotParent = hostEl && hostEl.shadowRoot && findById(hostEl.shadowRoot, 'app-mount');
    assert(mountSlotParent, '未找到 #app-mount 视口容器');

    const devBox = hostEl && hostEl.shadowRoot && findById(hostEl.shadowRoot, 'store-dev-list');
    assert(devBox && String(devBox.innerHTML || '').includes('恶魔果实') && String(devBox.innerHTML || '').includes('TV·LINK') && String(devBox.innerHTML || '').includes('EDGE·LINK'), '应用商城未渲染 3 款开发中 App');

    enabledIds.forEach(id => {
      ctx.__LINK_OS__.openApp(id);
      const after = ctx.__LINK_OS__.listApps().find(x => x.id === id);
      assert(after && after.mounted, 'App 挂载失败：' + id);
      const slot = mountSlotParent.children.find(c => c.dataset && c.dataset.app === id);
      assert(slot && slot.shadowRoot, 'App ShadowRoot 缺失：' + id);
      assert(!String(slot.shadowRoot.innerHTML || '').includes('启动失败'), 'App 启动抛错：' + id + ' -> ' + slot.shadowRoot.innerHTML);
      assert(findById(slot.shadowRoot, 'shell'), 'App 未渲染 #shell：' + id);
    });

    // Check none of the 6 apps recorded a mount error in OS logs
    const mountErrs = errs.filter(x => x.includes('挂载 App 失败'));
    assert.strictEqual(mountErrs.length, 0, '存在 App 挂载异常：' + mountErrs.join('; '));

    ctx.__LINK_OS__.panicStopAll();
    ctx.__LINK_OS_HOST__.stop();
  });

  console.log('\n自检汇总：通过 ' + passed + ' 项，失败 ' + failed + ' 项。');
  if (failed > 0) process.exit(1);
})();
