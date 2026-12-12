/**
 * LINK·OS 一键同步看板 & 契约审计 & 整机构建自检（零依赖，仅使用 Node 内置模块）
 *
 *   node 工具-同步构建.js          -> 同步跨目录副本 + 打印家族版本看板 + 契约审计 + 重建整机 + 跑全套自检
 *   node 工具-同步构建.js --check  -> 仅巡检版本变更与接入契约，不改任何产物
 *   node 工具-同步构建.js --lite   -> 同步并构建轻量版（省略恶魔果实 30 张实图）
 */
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const ARGS = process.argv.slice(2);
const CHECK_ONLY = ARGS.includes('--check');
const FLAG_LITE = ARGS.includes('--lite');

const DIR = __dirname;
const MANIFEST_PATH = path.join(DIR, 'apps.manifest.json');
const STATE_PATH = path.join(DIR, 'sync-state.json');

function resolveEntryPath(p) {
  if (!p) return '';
  return path.isAbsolute(p) ? p : path.resolve(DIR, p);
}

function shaShort(text) {
  return crypto.createHash('sha256').update(text, 'utf8').digest('hex').slice(0, 8);
}

function loadPrevState() {
  try {
    if (fs.existsSync(STATE_PATH)) return JSON.parse(fs.readFileSync(STATE_PATH, 'utf8'));
  } catch (e) {}
  return { apps: {} };
}

function auditContract(id, html) {
  const issues = [];
  const warnings = [];
  if (!/<style>[\s\S]*?<\/style>/.test(html)) issues.push('缺少 <style> 区块');
  const shellStart = html.indexOf('<div id="shell"');
  const scriptAt = shellStart >= 0 ? html.indexOf('<script>', shellStart) : -1;
  if (shellStart < 0 || scriptAt < 0) issues.push('缺少 <div id="shell"> 或后续 <script>');
  if (!/var VERSION = '[^']+'/.test(html)) warnings.push('未声明 var VERSION');
  if (scriptAt >= 0) {
    const js = html.slice(scriptAt + 8, html.lastIndexOf('</script>'));
    if (js.indexOf('</script>') !== -1) issues.push('脚本内含未转义的 </script>');
    if (js.indexOf('  var S = {') === -1) issues.push('缺少主状态锚点 "  var S = {"');
    if (js.indexOf('function th(name) {') === -1) issues.push('缺少酒馆桥接锚点 "function th(name) {"');
    if (js.indexOf("if (document.readyState === 'loading')") === -1) issues.push('缺少 readyState 启动锚点');
    if (/document\.getElementById\s*\(/.test(js)) warnings.push('包含 document.getElementById（Shadow DOM 下可能失效）');
  }
  return { issues, warnings };
}

function pad(str, width) {
  const s = String(str || '');
  let len = 0;
  for (const ch of s) len += ch.charCodeAt(0) > 255 ? 2 : 1;
  return s + ' '.repeat(Math.max(0, width - len));
}

function main() {
  if (!fs.existsSync(MANIFEST_PATH)) {
    throw new Error('缺少家族注册清单：' + MANIFEST_PATH);
  }
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
  const prevState = loadPrevState();
  const nextState = { updatedAt: new Date().toISOString(), apps: {} };

  const enabledApps = (manifest.apps || []).filter(a => a.enabled !== false);
  const devApps = (manifest.apps || []).filter(a => a.enabled === false && a.status === 'dev');
  console.log('\n================ LINK 家族版本与契约同步看板 ================');
  console.log(
    pad('应用', 14) + pad('版本', 14) + pad('状态', 14) + pad('契约审计', 18) + '来源'
  );
  console.log('-'.repeat(78));

  let hasContractError = false;
  let updatedCount = 0;

  for (const sp of enabledApps) {
    const candidates = (sp.paths || []).map(resolveEntryPath).filter(Boolean);
    let pickedPath = '';
    let pickedContent = '';
    let usedFallback = false;

    for (let i = 0; i < candidates.length; i++) {
      try {
        if (fs.existsSync(candidates[i])) {
          pickedPath = candidates[i];
          pickedContent = fs.readFileSync(candidates[i], 'utf8');
          usedFallback = i > 0;
          break;
        }
      } catch (e) { /* try fallback */ }
    }

    if (!pickedPath) {
      hasContractError = true;
      console.log(pad(sp.name, 14) + pad('-', 14) + pad('[缺失源文件]', 14) + pad('✗ 找不到文件', 18) + candidates.join(' ; '));
      continue;
    }

    /* 若主路径可读且配置了 vendorSyncPath，自动把最新上游同步到本地 vendor 备份 */
    if (!usedFallback && sp.vendorSyncPath && !CHECK_ONLY) {
      const vPath = resolveEntryPath(sp.vendorSyncPath);
      if (path.resolve(vPath) !== path.resolve(pickedPath)) {
        try {
          const oldV = fs.existsSync(vPath) ? fs.readFileSync(vPath, 'utf8') : '';
          if (oldV !== pickedContent) {
            fs.mkdirSync(path.dirname(vPath), { recursive: true });
            fs.writeFileSync(vPath, pickedContent, 'utf8');
          }
        } catch (e) { /* noop */ }
      }
    }

    const verM = pickedContent.match(/var VERSION = '([^']+)'/);
    const ver = verM ? verM[1] : '0.0.0';
    const hash = shaShort(pickedContent);
    const prev = (prevState.apps && prevState.apps[sp.id]) || null;

    let statusTxt = '[首次录入]';
    if (prev) {
      if (prev.hash === hash) statusTxt = '[无变更]';
      else {
        statusTxt = prev.version !== ver ? ('[' + prev.version + '→' + ver + ']') : '[内容更新]';
        updatedCount++;
      }
    } else {
      updatedCount++;
    }
    if (usedFallback) statusTxt += '*';

    const audit = auditContract(sp.id, pickedContent);
    let auditTxt = '✓ 契约通过';
    if (audit.issues.length) {
      hasContractError = true;
      auditTxt = '✗ ' + audit.issues.length + ' 项异常';
    } else if (audit.warnings.length) {
      auditTxt = '! ' + audit.warnings.length + ' 项提示';
    }

    const srcLabel = usedFallback ? ('副本:' + path.basename(path.dirname(pickedPath))) : path.basename(path.dirname(pickedPath));
    console.log(
      pad(sp.name, 14) + pad('v' + ver + ' #' + hash.slice(0, 4), 14) + pad(statusTxt, 14) + pad(auditTxt, 18) + srcLabel
    );
    audit.issues.forEach(m => console.log('    [契约错误] ' + sp.name + '：' + m));
    audit.warnings.forEach(m => console.log('    [契约提示] ' + sp.name + '：' + m));

    nextState.apps[sp.id] = {
      name: sp.name,
      version: ver,
      hash,
      sizeKB: Number((Buffer.byteLength(pickedContent, 'utf8') / 1024).toFixed(1)),
      source: pickedPath
    };
  }

  if (devApps.length) {
    console.log('-'.repeat(78));
    for (const dp of devApps) {
      const cands = (dp.paths || []).map(resolveEntryPath).filter(Boolean);
      let dVer = '-';
      let dSrc = '商城占位';
      for (const p of cands) {
        try {
          if (fs.existsSync(p)) {
            const raw = fs.readFileSync(p, 'utf8');
            const m = raw.match(/var VERSION = '([^']+)'/);
            if (m) dVer = 'v' + m[1];
            dSrc = path.basename(path.dirname(p));
            break;
          }
        } catch (e) {}
      }
      console.log(
        pad(dp.name, 14) + pad(dVer, 14) + pad('[开发中·未打包]', 16) + pad('⏸ 商城展示', 16) + dSrc
      );
    }
  }

  console.log('-'.repeat(78));
  if (hasContractError) {
    console.error('✗ 存在契约错误，已中止构建。请按 LINK-CONTRACT.md 修复对应独立 App 后重试。');
    process.exit(1);
  }

  if (CHECK_ONLY) {
    console.log('✓ 巡检完成（--check 模式未写入产物；检测到 ' + updatedCount + ' 项变更）。');
    return;
  }

  console.log('\n[1/2] 正在执行整机构建（node 工具-构建整机.js' + (FLAG_LITE ? ' --lite' : '') + '）...');
  const buildArgs = [path.join(DIR, '工具-构建整机.js')];
  if (FLAG_LITE) buildArgs.push('--lite');
  execFileSync(process.execPath, buildArgs, { cwd: DIR, stdio: 'inherit' });

  fs.writeFileSync(STATE_PATH, JSON.stringify(nextState, null, 2), 'utf8');

  if (!FLAG_LITE) {
    console.log('\n[2/2] 正在执行 8 项自动化回归与实装冒烟自检（node 工具-自检.js）...');
    execFileSync(process.execPath, [path.join(DIR, '工具-自检.js')], { cwd: DIR, stdio: 'inherit' });
  }

  console.log('\n✓ LINK·OS 全家族同步、构建与验证完成！状态已写入 sync-state.json。');
}

main();
