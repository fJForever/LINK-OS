/* ============================================================
   LINK·OS 方案 C：统一水彩手账皮肤覆写引擎 + 沉浸式状态栏吸色表
   支持一键在「全机水彩统一皮肤」与「各 App 原生主题（沉浸式状态栏）」间毫秒切换
   ============================================================ */
function LINKOS_APP_SKIN_CSS(appId, osTheme) {
  'use strict';
  if (osTheme === 'tiffany' || osTheme === 'tiffany-dark') {
    return LINKOS_TIFFANY_SKIN(appId, osTheme === 'tiffany-dark');
  }
  var isBlush = (osTheme === 'blush');
  var isNight = (osTheme === 'nightink');
  var isRainbow = (osTheme === 'rainbow');

  var bg = isNight ? '#182133' : (isRainbow ? '#ffffff' : (isBlush ? '#fffaf8' : '#fbfcfd'));
  var bg2 = isNight ? '#1f2b42' : (isRainbow ? '#fff8cc' : (isBlush ? '#fff2f4' : '#f1f7fe'));
  var card = isNight ? 'rgba(31,43,66,.95)' : (isRainbow ? '#ffffff' : 'rgba(255,255,255,.95)');
  var card2 = isNight ? '#273654' : (isRainbow ? '#fff6be' : (isBlush ? '#fff0f4' : '#edf5ff'));
  var ink = isNight ? '#eef5ff' : (isRainbow ? '#18181d' : (isBlush ? '#453335' : '#3a3335'));
  var dim = isNight ? '#9db4d4' : (isRainbow ? '#555766' : (isBlush ? '#8a6c72' : '#6c7486'));
  var dim2 = isNight ? '#758eb3' : (isRainbow ? '#828594' : (isBlush ? '#b09399' : '#96a0b3'));
  var line = isNight ? '#9bc5f2' : (isRainbow ? '#18181d' : (isBlush ? '#453335' : '#3a3335'));
  var sh = isNight ? '3px 3px 0 #0d1322' : ('3px 3px 0 ' + line);
  var shSm = isNight ? '2px 2px 0 #0d1322' : ('2.5px 2.5px 0 ' + line);
  var dot = isNight ? 'rgba(184,214,250,.14)' : (isRainbow ? 'transparent' : (isBlush ? 'rgba(232,122,152,.15)' : 'rgba(75,147,201,.16)'));
  var w1 = isNight ? 'rgba(125,183,235,.22)' : (isRainbow ? 'transparent' : (isBlush ? 'rgba(255,198,212,.52)' : 'rgba(184,214,250,.56)'));
  var w2 = isNight ? 'rgba(244,120,156,.18)' : (isRainbow ? 'transparent' : (isBlush ? 'rgba(255,218,178,.42)' : 'rgba(255,198,214,.38)'));
  var ribbon = isNight ? '#6eaee6' : (isRainbow ? '#bfe1ff' : (isBlush ? '#e87a98' : '#4b93c9'));
  var pink = isNight ? '#ff84a8' : (isRainbow ? '#ffa3c0' : (isBlush ? '#5b9bd5' : '#f4789c'));

  /* 每款 App 保留一抹高辨识度水彩/马卡龙强调色，同时画风/底纸/描边/贴纸硬影 100% 统一 */
  var ACCENTS = {
    toy:   { pri: isNight ? '#d58cff' : (isRainbow ? '#d8b4ff' : '#a962c7'), pri2: '#ffa3c0', soft: isNight ? 'rgba(213,140,255,.2)' : (isRainbow ? '#e8d7ff' : '#f5e8ff') },
    hypno: { pri: isNight ? '#ff85ba' : (isRainbow ? '#ffa3c0' : '#f06ea4'), pri2: '#bfe1ff', soft: isNight ? 'rgba(255,133,186,.2)' : (isRainbow ? '#ffd8e6' : '#ffe7f2') },
    spank: { pri: isNight ? '#ff7496' : (isRainbow ? '#ff9db8' : '#e4527a'), pri2: '#ffe27a', soft: isNight ? 'rgba(255,116,150,.2)' : (isRainbow ? '#ffe39a' : '#ffe6ee') },
    fruit: { pri: isNight ? '#a688ff' : (isRainbow ? '#dec8ff' : '#7360d8'), pri2: '#ffe27a', soft: isNight ? 'rgba(166,136,255,.2)' : (isRainbow ? '#e9dcff' : '#eee9ff') },
    sleep: { pri: isRainbow ? '#bfe1ff' : ribbon,                           pri2: pink,      soft: isNight ? 'rgba(110,174,230,.2)' : (isRainbow ? '#d5ecff' : '#e6f2ff') },
    fm:    { pri: isNight ? '#ff9f5a' : (isRainbow ? '#ffd18c' : '#d96c35'), pri2: ribbon,    soft: isNight ? 'rgba(255,159,90,.2)' : (isRainbow ? '#ffefc7' : '#fdebd9') },
    tv:    { pri: isNight ? '#5cc4ff' : (isRainbow ? '#a8dbff' : '#2e84b8'), pri2: '#3ad69a', soft: isNight ? 'rgba(92,196,255,.2)' : (isRainbow ? '#d8f0ff' : '#dff1fb') },
    edge:  { pri: isNight ? '#ff6987' : (isRainbow ? '#ff9db2' : '#e63960'), pri2: '#f5b731', soft: isNight ? 'rgba(255,105,135,.2)' : (isRainbow ? '#ffe2ea' : '#fde5ea') }
  };
  var ac = ACCENTS[appId] || ACCENTS.sleep;

  var rainbowExtra = isRainbow ? [
    '#shell .bar, #shell[data-theme] .bar { background: #fff8cc !important; }',
    '#shell .dock, #shell[data-theme] .dock, #shell .tabs, #shell[data-theme] .tabs { background: #ffffff !important; }',
    '#shell .card:nth-of-type(3n+1), #shell .panel:nth-of-type(3n+1) { background: #fff9d6 !important; border-radius: 20px !important; }',
    '#shell .card:nth-of-type(3n+2), #shell .panel:nth-of-type(3n+2) { background: #eef6ff !important; border-radius: 20px !important; }',
    '#shell .card:nth-of-type(3n+3), #shell .panel:nth-of-type(3n+3) { background: #f6eeff !important; border-radius: 20px !important; }',
    '#shell .chip, #shell .mode { border-radius: 999px !important; }',
    '#shell .chip.on, #shell .mode.on, #shell .force-seg button.on, #shell .sub-pill.on, #shell .seg-pills button.on { background: #ffe27a !important; color: #18181d !important; }'
  ].join('\n') : '';

  var commonPaper = [
    ':host, #shell, #shell[data-theme] {',
    '  color-scheme: ' + (isNight ? 'dark' : 'light') + ' !important;',
    '  --font: "PingFang SC","Hiragino Maru Gothic ProN","Yuanti SC","HarmonyOS Sans SC","Microsoft YaHei UI",system-ui,sans-serif !important;',
    '  color: ' + ink + ' !important;',
    '}',
    '#shell, #shell[data-theme] {',
    '  background-color: ' + bg + ' !important;',
    '  background-image:',
    '    radial-gradient(' + dot + ' 1.3px, transparent 1.3px),',
    '    radial-gradient(115% 65% at 12% 4%, ' + w1 + ', transparent 58%),',
    '    radial-gradient(95% 58% at 88% 92%, ' + w2 + ', transparent 60%) !important;',
    '  background-size: 16px 16px, 100% 100%, 100% 100% !important;',
    '}',
    '#shell .bar, #shell[data-theme] .bar {',
    '  background: ' + card + ' !important;',
    '  border-bottom: 2px solid ' + line + ' !important;',
    '  backdrop-filter: none !important;',
    '}',
    '#shell .dock, #shell[data-theme] .dock, #shell .tabs, #shell[data-theme] .tabs {',
    '  background: ' + card + ' !important;',
    '  border-top: 2px solid ' + line + ' !important;',
    '  backdrop-filter: none !important;',
    '}',
    '#shell .tab, #shell[data-theme] .tab { color: ' + dim + ' !important; font-weight: 800 !important; }',
    '#shell .tab.on, #shell[data-theme] .tab.on { color: ' + ac.pri + ' !important; }',
    '#shell .bar-btn, #shell[data-theme] .bar-btn {',
    '  background: ' + card2 + ' !important; color: ' + ink + ' !important;',
    '  border: 1.8px solid ' + line + ' !important; box-shadow: ' + shSm + ' !important;',
    '}',
    rainbowExtra
  ].join('\n');

  if (appId === 'spank') {
    var hudBg = isNight ? 'rgba(31,43,66,.94)' : 'rgba(255,255,255,.94)';
    var stageGrad = isNight
      ? 'radial-gradient(66% 58% at 50% 48%, #2a3b5c 0%, #1d2940 70%, #162033 100%)'
      : (isRainbow
        ? 'radial-gradient(66% 58% at 50% 48%, #ffffff 0%, #fff4cc 64%, #e8f4ff 100%)'
        : 'radial-gradient(66% 58% at 50% 48%, #ffffff 0%, ' + ac.soft + ' 64%, ' + card2 + ' 100%)');
    var activeBtnBg = isRainbow ? '#ffe27a' : ac.pri;
    var activeBtnInk = isRainbow ? '#18181d' : '#ffffff';
    return commonPaper + '\n' + [
      ':host, #shell, #shell.tgt-user, #shell.tgt-self {',
      '  --bg:' + bg + '; --bg-2:' + bg2 + '; --card:' + card + '; --card-2:' + card2 + '; --card-solid:' + card + ';',
      '  --line:' + line + '; --line-2:' + line + ';',
      '  --hot:' + ac.pri + '; --hot-2:' + ac.pri + '; --hot-deep:' + ac.pri + ';',
      '  --hot-a12:' + ac.soft + '; --hot-a20:' + ac.soft + '; --hot-a32:' + ac.soft + '; --hot-a50:' + ac.pri + ';',
      '  --gold:' + ribbon + '; --gold-a12:' + card2 + '; --gold-a28:' + card2 + '; --gold-a60:' + ribbon + ';',
      '  --text:' + ink + '; --dim:' + dim + '; --dim-2:' + dim2 + ';',
      '}',
      '#shell::before, #shell .butt-stage-wrap::before { display: none !important; }',
      '#shell .logo { background: ' + ac.soft + ' !important; border: 1.8px solid ' + line + ' !important; box-shadow: 1.5px 1.5px 0 ' + line + ' !important; }',
      '#shell .tgtbar { background: ' + card + ' !important; border-bottom: 2px solid ' + line + ' !important; border-top: 0 !important; border-left: 0 !important; border-right: 0 !important; box-shadow: none !important; }',
      '#shell .tgtbar button { color: ' + dim + ' !important; }',
      '#shell .tgtbar button.on { background: ' + activeBtnBg + ' !important; color: ' + activeBtnInk + ' !important; border: 1.6px solid ' + line + ' !important; box-shadow: 1.5px 1.5px 0 ' + line + ' !important; }',
      '#shell .butt-stage-wrap, #shell #butt-stage {',
      '  background: ' + stageGrad + ' !important;',
      '  border: 2px solid ' + line + ' !important;',
      '  box-shadow: ' + shSm + ' !important;',
      '}',
      '#shell #butt-base-layer svg, #shell #butt-base-layer img {',
      '  filter: drop-shadow(0 6px 14px ' + (isNight ? 'rgba(0,0,0,.45)' : 'rgba(75,147,201,.24)') + ') !important;',
      '}',
      '#shell .hud-badge {',
      '  background: ' + hudBg + ' !important; color: ' + ink + ' !important;',
      '  border: 1.8px solid ' + line + ' !important; box-shadow: 1.5px 1.5px 0 ' + line + ' !important;',
      '  backdrop-filter: none !important;',
      '}',
      '#shell .hud-badge b { color: ' + ac.pri + ' !important; }',
      '#shell .hud-badge.gold b { color: ' + ribbon + ' !important; }',
      '#shell .hud-badge.ice { background: ' + (isNight ? '#213a5c' : '#e6f4ff') + ' !important; border-color: ' + ribbon + ' !important; color: ' + (isNight ? '#cceaff' : '#1b5c8e') + ' !important; }',
      '#shell .hud-icon-btn {',
      '  background: ' + hudBg + ' !important; color: ' + ink + ' !important;',
      '  border: 1.8px solid ' + line + ' !important; box-shadow: 1.5px 1.5px 0 ' + line + ' !important;',
      '  backdrop-filter: none !important;',
      '}',
      '#shell .hud-icon-btn:hover, #shell .hud-icon-btn:active { background: ' + ac.soft + ' !important; color: ' + ac.pri + ' !important; }',
      '#shell .pill-stat.frozen, #shell .pill-stat.super, #shell .mini-chip.mode-btn.is-super {',
      '  background: ' + (isNight ? '#213a5c' : '#e4f3ff') + ' !important;',
      '  border: 1.6px solid ' + ribbon + ' !important;',
      '  color: ' + (isNight ? '#d7f1ff' : '#1b5c8e') + ' !important; box-shadow: none !important;',
      '}',
      '#shell .pill-stat.live { background: ' + ac.soft + ' !important; border-color: ' + ac.pri + ' !important; color: ' + ac.pri + ' !important; }',
      '#shell .card, #shell .panel, #shell .m-card, #shell .force-seg, #shell .tool-btn, #shell .mini-chip, #shell .skin-dots, #shell .hand-toggle, #shell .settle-box, #shell .sub-tool-bar, #shell .asset-item, #shell .stat-chip, #shell .msg-card, #shell .modal-card {',
      '  background: ' + card + ' !important; color: ' + ink + ' !important;',
      '  border: 2px solid ' + line + ' !important; box-shadow: ' + shSm + ' !important;',
      '}',
      '#shell .force-seg button { color: ' + dim + ' !important; border: 1.5px solid transparent !important; }',
      '#shell .force-seg button.on, #shell .sub-pill.on, #shell .seg-pills button.on {',
      '  background: ' + activeBtnBg + ' !important; color: ' + activeBtnInk + ' !important;',
      '  border: 1.6px solid ' + line + ' !important; box-shadow: 1.5px 1.5px 0 ' + line + ' !important;',
      '}',
      '#shell .tool-btn { color: ' + ink + ' !important; }',
      '#shell .tool-btn.on {',
      '  background: ' + ac.soft + ' !important; color: ' + ink + ' !important;',
      '  border: 2px solid ' + ac.pri + ' !important; box-shadow: 2px 2px 0 ' + ac.pri + ' !important;',
      '}',
      '#shell .m-bar, #shell .zone-trk { background: ' + (isNight ? 'rgba(255,255,255,.12)' : 'rgba(58,51,53,.12)') + ' !important; }',
      '#shell .pre-box, #shell .say-inp, #shell .sub-inp, #shell input, #shell select, #shell textarea {',
      '  background: ' + bg + ' !important; color: ' + ink + ' !important; border: 1.8px solid ' + line + ' !important;',
      '}',
      '#shell .tl-item, #shell .asset-thumb { background: ' + card2 + ' !important; border: 1.5px solid ' + line + ' !important; color: ' + ink + ' !important; }',
      '#shell .btn-sec, #shell .sub-pill, #shell .seg-pills button, #shell .as-btn, #shell .cand-btn {',
      '  background: ' + card2 + ' !important; color: ' + ink + ' !important; border: 1.8px solid ' + line + ' !important;',
      '}',
      '#shell .btn-danger { background: ' + (isNight ? 'rgba(255,70,104,.22)' : '#ffe4ea') + ' !important; color: ' + (isNight ? '#ff9eb2' : '#c42348') + ' !important; border: 1.8px solid #e44b6d !important; }',
      '#shell .rev-panel { background: ' + (isNight ? 'rgba(180,28,58,.24)' : '#fff0f3') + ' !important; border: 2px solid #e44b6d !important; }',
      '#shell .rev-tip { color: ' + (isNight ? '#ffc2ce' : '#a81e3f') + ' !important; }',
      '#shell .msg-heart { background: ' + ac.soft + ' !important; color: ' + ink + ' !important; border-left: 3px solid ' + ac.pri + ' !important; }',
      '#shell .sw { background: ' + card2 + ' !important; border: 1.8px solid ' + line + ' !important; }',
      '#shell .sw::after { background: #ffffff !important; border: 1.5px solid ' + line + ' !important; }',
      '#shell .sw.on { background: ' + ac.pri + ' !important; border-color: ' + line + ' !important; }',
      '#shell .tabs { padding: 5px 6px calc(var(--safe-b) + 5px) !important; gap: 4px !important; }',
      '#shell .tab { border: 1.6px solid transparent !important; border-radius: 11px !important; }',
      '#shell .tab.on { background: ' + ac.soft + ' !important; color: ' + ac.pri + ' !important; border: 1.6px solid ' + line + ' !important; box-shadow: 1.5px 1.5px 0 ' + line + ' !important; }',
      '#shell .toast { background: ' + card + ' !important; color: ' + ink + ' !important; border: 2px solid ' + line + ' !important; box-shadow: ' + shSm + ' !important; }'
    ].join('\n');
  }

  if (appId === 'fruit') {
    return commonPaper + '\n' + [
      ':host, #shell {',
      '  --bg:' + bg + '; --paper:' + card + '; --paper-2:' + card2 + '; --paper-deep:' + bg2 + ';',
      '  --ink:' + ink + '; --dim:' + dim + '; --dim-2:' + dim2 + ';',
      '  --fruit:' + ac.pri + '; --fruit-soft:' + ac.soft + ';',
      '  --crimson:' + pink + '; --crimson-soft:' + ac.soft + ';',
      '  --gold:' + ribbon + '; --gold-soft:' + card2 + ';',
      '  --border:' + line + '; --shadow:' + sh + '; --shadow-sm:' + shSm + '; --r: 14px;',
      '}',
      '#shell .panel, #shell .card, #shell .fruit-card, #shell .tgtbar, #shell .chip, #shell .f-card {',
      '  border-radius: 14px !important; border: 2px solid ' + line + ' !important; box-shadow: ' + shSm + ' !important;',
      '}',
      '#shell .chip.on { background: ' + ac.soft + ' !important; color: ' + ink + ' !important; }'
    ].join('\n');
  }

  if (appId === 'hypno') {
    return commonPaper + '\n' + [
      ':host, #shell {',
      '  --bg:' + bg + '; --pink:' + ac.pri + '; --pink-deep:' + pink + '; --pink-soft:' + ac.soft + ';',
      '  --card:' + card + '; --card-2:' + card2 + ';',
      '  --line:' + line + '; --line-2:' + line + '; --acc:' + ribbon + ';',
      '  --ink:' + ink + '; --dim:' + dim + '; --dim-2:' + dim2 + ';',
      '}',
      '#shell .panel, #shell .card, #shell .tgtbar, #shell .chip, #shell .preset-btn, #shell .msg-card {',
      '  border: 2px solid ' + line + ' !important; box-shadow: ' + shSm + ' !important;',
      '}',
      '#shell .chip.on, #shell .preset-btn.on { background: ' + ac.soft + ' !important; color: ' + ink + ' !important; }'
    ].join('\n');
  }

  if (appId === 'sleep') {
    return commonPaper + '\n' + [
      ':host, #shell, #shell[data-theme="plush"], #shell[data-theme="peach"], #shell[data-theme="blanket"] {',
      '  --bg:' + bg + '; --bg-2:' + bg2 + '; --bg-dot:' + dot + ';',
      '  --card:' + card + '; --card-2:' + card2 + '; --card-solid:' + card + ';',
      '  --ink-line:' + line + '; --line:' + line + '; --line-2:' + line + ';',
      '  --shadow-hard:' + sh + '; --shadow-sm:' + shSm + ';',
      '  --hot:' + ribbon + '; --hot-2:' + ac.pri2 + '; --hot-deep:' + ribbon + '; --hot-soft:' + card2 + ';',
      '  --blush:' + pink + '; --blush-soft:' + ac.soft + ';',
      '  --text:' + ink + '; --dim:' + dim + '; --dim-2:' + dim2 + ';',
      '  --inp-bg:' + bg + '; --bar-bg:' + card + '; --dock-bg:' + card + '; --pre-bg:' + card2 + ';',
      '}'
    ].join('\n');
  }

  if (appId === 'fm' || appId === 'tv' || appId === 'edge') {
    var dialBg = isNight ? '#152033' : '#243652';
    var dialInk = '#edf6ff';
    var dialSub = '#9ec0e6';
    var fmHotInk = (isRainbow || isNight) ? '#18181d' : '#ffffff';
    return commonPaper + '\n' + [
      ':host, #shell, #shell[data-theme], #shell[data-theme="cream"], #shell[data-theme="amber"], #shell[data-theme="tactical"], #shell[data-theme="crt"], #shell[data-theme="night"], #shell[data-theme="studio"], #shell[data-theme="berry"], #shell[data-theme="pudding"], #shell[data-theme="dream"] {',
      '  --bg:' + bg + '; --bg-2:' + bg2 + '; --bg-dot:' + dot + ';',
      '  --card:' + card + '; --card-2:' + card2 + '; --card-solid:' + card + ';',
      '  --dial-bg:' + dialBg + '; --dial-ink:' + dialInk + '; --dial-sub:' + dialSub + '; --dial-scale:' + pink + ';',
      '  --ink-line:' + line + '; --line:' + line + '; --line-2:' + line + ';',
      '  --shadow-hard:' + sh + '; --shadow-sm:' + shSm + ';',
      '  --hot:' + ac.pri + '; --hot-2:' + ac.pri2 + '; --hot-deep:' + ac.pri + '; --hot-soft:' + ac.soft + '; --hot-ink:' + fmHotInk + ';',
      '  --text:' + ink + '; --dim:' + dim + '; --dim-2:' + dim2 + ';',
      '  --inp-bg:' + bg + '; --bar-bg:' + card + '; --dock-bg:' + card + '; --pre-bg:' + card2 + ';',
      '}',
      '#shell[data-theme] .brand-pill, #shell[data-theme] .mini-btn.on, #shell[data-theme] .air-heart { color: ' + ac.pri + ' !important; }',
      '#shell[data-theme] .tab.on { background: ' + ac.soft + ' !important; color: ' + ac.pri + ' !important; border-color: ' + line + ' !important; }'
    ].join('\n');
  }

  // TOY·LINK (force clean light/night watercolor sticker look over any internal theme)
  return commonPaper + '\n' + [
    ':host, #shell, #shell[data-theme], #shell[data-theme="pink"], #shell[data-theme="device"], #shell[data-theme="sfx"], #shell[data-theme="minimal"] {',
    '  --bg:' + bg + '; --card:' + card + '; --card-2:' + card2 + ';',
    '  --line:' + line + '; --line-2:' + line + ';',
    '  --hot:' + ac.pri + '; --hot-2:' + ac.pri2 + '; --hot-deep:' + ribbon + ';',
    '  --cyan:' + ribbon + '; --amber:' + pink + ';',
    '  --hot-a12:' + ac.soft + '; --hot-a20:' + ac.soft + '; --hot-a28:' + ac.soft + '; --hot-a35:' + ac.soft + '; --hot-a55:' + ac.pri + ';',
    '  --text:' + ink + '; --dim:' + dim + '; --dim-2:' + dim2 + ';',
    '}',
    '#shell::after { display: none !important; }',
    '#shell .card, #shell .tgtbar, #shell .mode, #shell .wave-wrap, #shell .powerbar, #shell .sl-row, #shell .sec, #shell .mini, #shell .msg .bubble, #shell .recl, #shell .hm-card, #shell .tst {',
    '  background: ' + card + ' !important; color: ' + ink + ' !important;',
    '  border: 2px solid ' + line + ' !important; box-shadow: ' + shSm + ' !important;',
    '}',
    '#shell .power.stop { background: ' + card2 + ' !important; color: ' + ink + ' !important; border: 2px solid ' + line + ' !important; box-shadow: ' + shSm + ' !important; }',
    '#shell .mode.on { background: ' + ac.soft + ' !important; color: ' + ink + ' !important; }',
    '#shell .tgt.on { color: #ffffff !important; }',
    '#shell .tgt-ind { background: linear-gradient(135deg, ' + ac.pri + ', ' + ac.pri2 + ') !important; border: 1.5px solid ' + line + ' !important; }',
    '#shell .go-btn, #shell #go { background: linear-gradient(135deg, ' + ac.pri + ', ' + ac.pri2 + ') !important; color: #fff !important; border: 2px solid ' + line + ' !important; box-shadow: ' + sh + ' !important; }',
    '#shell input, #shell select, #shell textarea, #shell .eye, #shell .num, #shell .txt { background: ' + bg + ' !important; color: ' + ink + ' !important; color-scheme: ' + (isNight ? 'dark' : 'light') + ' !important; border: 1.8px solid ' + line + ' !important; }',
    '#shell select option { background-color: ' + bg + ' !important; color: ' + ink + ' !important; }'
  ].join('\n');
}

/* Master 05 shares surface rules across Shadow DOM apps. Keep native controls,
   warning states and artwork, with a separate accent for each app. */
function LINKOS_TIFFANY_SKIN(appId, dark) {
  var accents = {
    spank: ['#973855', '#ffadc1'], fruit: ['#60469b', '#cabdff'],
    hypno: ['#88446c', '#edb1da'], sleep: ['#285d84', '#a3d6f5'],
    fm: ['#895126', '#f5c591'], tv: ['#086581', '#8edbf4'],
    edge: ['#a3344d', '#ffabb7'], toy: ['#654777', '#d5b7eb']
  };
  var accent = (accents[appId] || accents.toy)[dark ? 1 : 0];
  var skin = `
    :host, #shell, #shell[data-theme], #shell.tgt-user, #shell.tgt-self {
      color-scheme: ${dark ? 'dark' : 'light'} !important;
      --bg: ${dark ? '#071A33' : '#D4F6F4'};
      --bg-2: ${dark ? '#0C2748' : '#BCEEEB'};
      --bg-dot: transparent;
      --card: ${dark ? 'rgba(14,45,82,.88)' : 'rgba(255,255,255,.95)'};
      --card-solid: ${dark ? '#0E2D52' : '#FFFFFF'};
      --card-2: ${dark ? '#133963' : '#E9FAF9'};
      --ink: ${dark ? '#F2FAFA' : '#0B3B44'};
      --dim: ${dark ? '#92BCC4' : '#3F7D83'};
      --dim-2: ${dark ? '#8eb4c3' : '#61999E'};
      --line: ${dark ? 'rgba(10,186,181,.38)' : '#94E2DE'};
      --line-2: ${dark ? 'rgba(58,216,208,.56)' : '#3CCEC7'};
      --shadow: ${dark ? '0 10px 24px rgba(2,12,24,.44)' : '0 8px 20px rgba(10,128,128,.12)'};
      --shadow-sm: ${dark ? '0 3px 9px rgba(2,12,24,.26)' : '0 3px 9px rgba(10,128,128,.11)'};
      --shadow-hard: var(--shadow); --shadow-soft: var(--shadow);
      --hot: ${accent}; --hot-deep: var(--hot); --hot-soft: var(--card-2);
      --hot-2: #0ABAB5;
      --hot-ink: ${dark ? '#04232A' : '#FFFFFF'};
      --satin-primary: linear-gradient(125deg,${dark ? '#0ABAB5,#4CE2DA' : '#089E9A,#0ABAB5 58%,#2DD4CC'});
      --satin-line: 1.4px solid var(--line);
      --text: var(--ink); --ink-line: var(--line); --border: var(--line);
      --bar-bg: var(--card-solid); --dock-bg: var(--card-solid);
      --inp-bg: var(--card-solid); --pre-bg: var(--card-2);
      --gold: ${dark ? '#7CECE6' : '#088E8A'}; --gold-deep: var(--gold);
      --danger: ${dark ? '#ffabc3' : '#c7385b'};
      --ok: ${dark ? '#7be1bf' : '#0e8f7e'};
      color: var(--ink) !important;
    }
    #shell, #shell[data-theme] {
      background: linear-gradient(165deg,var(--bg),var(--bg-2)) !important;
      border: none !important; box-shadow: none !important;
    }
    #shell :is(.bar,.dock,.tabs,.tgtbar,.powerbar) {
      background: var(--card-solid) !important; color: var(--ink) !important;
      box-shadow: var(--shadow-sm) !important; border: none !important;
    }
    #shell :is(.bar,.tgtbar) { border-bottom: var(--satin-line) !important; }
    #shell :is(.tabs,.dock) { border-top: var(--satin-line) !important; }
    #shell :is(.card,.panel,.modal-card,.msg-card,.toast,.fold,.hero-stage,.hero-card,.hm-card,.m-card,
        .wanted-hero,.dex-card,.radio-face,.tv-face,.signal-deck,.opt-card,.theme-card,.bubble,.wave-wrap,.sl-row,.sec) {
      background: var(--card) !important; color: var(--ink) !important;
      border: var(--satin-line) !important; box-shadow: var(--shadow) !important;
    }
    #shell :is(.logo,.bar-btn,.chip,.mini-chip,.mini-btn,.qchip,.mode,.pill,.stat-pill,.pill-tag,.theme-pill,
        .sub-pill,.seg-pills button,.force-seg,.tool-btn,.btn-sec,.preset-btn,.q-btn,.btn,.band-btn,.mode-btn,
        .as-btn,.cand-btn,.sbtn.ghost,.dual-tab,.tr-btn,.step-btn,.bias-btn,.tp-seg,.mini,.recl,.tst) {
      background: var(--card-2) !important; color: var(--ink) !important;
      border: var(--satin-line) !important; box-shadow: var(--shadow-sm) !important;
    }
    #shell :is(input:not([type=range]):not([type=checkbox]):not([type=radio]),select,textarea,.pre-box,.eye,.num,.txt) {
      color: var(--ink) !important; background: var(--inp-bg) !important; border: var(--satin-line) !important;
    }
    #shell :is(.tab,.tgtbar button,.force-seg button) { color: var(--dim) !important; }
    #shell :is(.brand-pill,.card-title,.bar-title,.air-heart) { color: var(--hot) !important; }
    #shell :is(.tab.on,.chip.on,.mode.on,.bar-btn.on,.mini-chip.on,.mini-btn.on,.qchip.on,.tgtbar button.on,
        .tool-btn.on,.mode-btn.on,.pill.on,.sp-btn.on,.tp-seg.on,.band-btn.on,.bias-btn.on,.dual-tab.on,.sub-pill.on,
        .seg-pills button.on,.force-seg button.on,.btn.pri,.btn-primary,.sbtn:not(.ghost,.danger),.tr-main,
        .pwr-main,.power:not(.stop),.hm-primary,.preset-btn.on,.go-btn,:where(#go)) {
      background: var(--satin-primary) !important; color: var(--hot-ink) !important;
      border: var(--satin-line) !important; box-shadow: var(--shadow-sm) !important;
    }
    #shell :is(.btn.danger,.sbtn.danger,.btn-danger,.power.stop) {
      background: #ad284a !important; color: white !important; border: var(--satin-line) !important;
    }
    #shell .sw::after, #shell :is(.sw,.switch,.pwr-btn,.tx-btn,.avatar-core,.theme-swatch,.subtitle-box,.opt-card,.theme-card) {
      border-width: 1.4px !important; box-shadow: var(--shadow-sm) !important;
    }
    #shell :is(.opt-card,.theme-card).on { border-color: var(--hot) !important; }
    #shell :is(.btn,.chip,.tab,.bar-btn,.sbtn,.mode) { transition: transform .38s cubic-bezier(.34,1.56,.64,1) !important; }
    #shell :is(.btn,.chip,.tab,.bar-btn,.sbtn,.mode):active { transform: scale(.95) !important; }
    @media (prefers-reduced-motion: reduce) {
      #shell :is(.btn,.chip,.tab,.bar-btn,.sbtn,.mode) { transition: none !important; transform: none !important; }
    }
  `;
  switch (appId) {
    case 'spank':
      return skin + `
        #shell, #shell.tgt-user, #shell.tgt-self {
          --hot-a12: var(--card-2); --hot-a20: var(--card-2); --hot-a32: var(--line); --hot-a50: var(--hot);
          --gold-a12: var(--card-2); --gold-a28: var(--line); --gold-a60: var(--gold);
        }
        #shell::before, #shell .butt-stage-wrap::before { display: none !important; }
        #shell .butt-stage-wrap, #shell #butt-stage {
          background: radial-gradient(ellipse,var(--card-solid),var(--card-2)) !important;
          border: var(--satin-line) !important; box-shadow: var(--shadow) !important;
        }
        #shell .hud-badge, #shell .hud-icon-btn, #shell :is(.skin-dots,.hand-toggle,.settle-box,.stat-chip,
            .sub-tool-bar,.asset-item,.asset-thumb,.tl-item,.pill-stat,.msg-heart) {
          background: var(--card-solid) !important; color: var(--ink) !important;
          border: var(--satin-line) !important; box-shadow: var(--shadow-sm) !important;
        }
        #shell .hud-badge b, #shell .pill-stat.live { color: var(--hot) !important; }
        #shell .hud-badge.gold b { color: var(--gold) !important; }
        #shell :is(.wear-btn.st-on,.wear-strip-btn,.wear-sty) {
          background: var(--card-2) !important; color: var(--hot) !important; border-color: var(--line) !important;
        }
        #shell :is(.m-bar,.zone-trk) { background: var(--line) !important; }
      `;
    case 'fruit':
      return skin + `
        #shell { --paper: var(--card-solid); --paper-2: var(--card-2); --paper-deep: var(--bg-2);
          --fruit: var(--hot); --fruit-soft: var(--card-2); --crimson: var(--danger);
          --crimson-soft: var(--card-2); --gold-soft: var(--card-2); --sea: var(--gold); }
        #shell :is(.fruit-card,.f-card,.subject-strip,.hero-tag-btn,.dex-ico,.fruit-orb,.alert-bar) {
          border: var(--satin-line) !important; box-shadow: var(--shadow-sm) !important;
          background-color: var(--card-2) !important; color: var(--ink) !important;
        }
      `;
    case 'hypno':
      return skin + `
        #shell { --pink: var(--hot); --pink-deep: var(--hot); --pink-soft: var(--card-2); --acc: var(--gold); }
        #shell :is(.pct-float,.hero-pill,.epill,.tpl-btn,.pill-stat,.comic-sub) {
          border: var(--satin-line) !important; background: var(--card-solid) !important; color: var(--ink) !important;
        }
        #shell .sp-btn b { color: inherit !important; }
      `;
    case 'sleep':
      return skin + `
        #shell[data-theme] { --blush: var(--hot); --blush-soft: var(--card-2); }
        #shell :is(.char-strip,.subtitle-box,.q-item,.vp-item) {
          background: var(--card-2) !important; color: var(--ink) !important; border-color: var(--line) !important;
        }
      `;
    case 'fm': case 'tv': case 'edge':
      return skin + `
        #shell[data-theme] {
          --dial-bg: #0B2340; --dial-ink: #F2FAFA; --dial-sub: #92BCC4; --dial-scale: #68C2BF;
          --crt-bg: #071A33; --crt-ink: #F2FAFA; --crt-sub: #92BCC4; --crt-frame: #12335A;
        }
        #shell :is(.dial-screen,.crt-bezel,.dial-frame,.air-box,.bark-box,.cassette,.vhs-deck,.lt-btn) {
          border-width: 1.4px !important; box-shadow: var(--shadow-sm) !important;
        }
      `;
    default:
      return skin + `
        #shell, #shell[data-theme] {
          --cyan: var(--gold); --amber: var(--hot); --hot-a12: var(--card-2); --hot-a20: var(--card-2);
          --hot-a28: var(--line); --hot-a35: var(--line); --hot-a55: var(--hot);
        }
        #shell::after { display: none !important; }
        #shell :is(.conn,.dmeta,.phase-head,.phases,.gate button,.tag,.ghost.act) {
          background: var(--card-solid) !important; border-color: var(--line) !important; color: var(--ink) !important;
        }
        #shell .wave-tag { color: var(--gold) !important; }
        #shell .tgt-ind { background: var(--satin-primary) !important; }
        #shell .tgt.on { color: var(--hot-ink) !important; }
      `;
  }
}

/* 切回「各 App 原生皮肤」时，OS 顶部状态栏 & 导航条的沉浸式吸色表 */
var LINKOS_NATIVE_BAR_THEMES = {
  toy:   { bg: '#fff3f8', navBg: '#ffe9f2', ink: '#3a1a2c', border: 'rgba(216,74,140,.35)', pillBg: '#ffffff' },
  hypno: { bg: '#fff4fa', navBg: '#ffe7f3', ink: '#341526', border: 'rgba(229,72,143,.35)', pillBg: '#ffffff' },
  spank: { bg: '#180810', navBg: '#220b16', ink: '#f7edf0', border: 'rgba(223,192,146,.35)', pillBg: '#2e101e' },
  fruit: { bg: '#e5cca0', navBg: '#eedbb8', ink: '#2b180e', border: '#3a2112',               pillBg: '#fbf3e1' },
  sleep: { bg: '#f4e5cd', navBg: '#fbf1e1', ink: '#463127', border: '#50392e',               pillBg: '#fffaf0' },
  fm:    { bg: '#f6efe2', navBg: '#fbf5e9', ink: '#3b2d26', border: '#3b2d26',               pillBg: '#fffbf3' },
  tv:    { bg: '#f2efe6', navBg: '#f8f5ee', ink: '#2c3138', border: '#2c3138',               pillBg: '#fffdf8' },
  edge:  { bg: '#fff6fa', navBg: '#fff2f7', ink: '#4a2b36', border: '#52323d',               pillBg: '#ffffff' }
};
