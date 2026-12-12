# LINK 家族独立 App ↔ LINK·OS 统一接入契约

> **定位**：所有 LINK 家族玩具（`TOY·LINK` / `HYPNO·LINK` / `SPANK·LINK` / `AKUMA·LINK` / `SLEEP·LINK` 及未来新 App）均保持 **100% 独立源码、独立构建、独立发版**；`LINK·OS` 不复制维护玩具源码，而是在构建时直接按 [apps.manifest.json](apps.manifest.json) 拉取各独立目录的 `index.html` 合入整机。
>
> 只要各独立 App 在完善、重构时遵守以下 **5 条极简零侵入约定**，即可保证「独立运行完美 + 进 `LINK·OS` 零报错自动兼容」。

---

## 一、独立 App 必须保留的 5 条核心契约（锚点红线）

### 1. 标准三段式单文件结构
- 入口文件为单文件 `index.html`，依次包含：
  1. 一个 `<style>...</style>`（所有样式放这里）；
  2. 一个 `<div id="shell" ...>...</div>`（所有 UI 放这里）；
  3. 一个主 `<script>...</script>`，内含 `var VERSION = 'x.y.z';` 与 `if (document.readyState === 'loading')` 启动判断。
- 脚本内禁止出现未转义的字面量 `</script>`（如需拼接请写成 `'</scr' + 'ipt>'`）。
- DOM 查询请统一走 `document.querySelector(...)` / `document.querySelectorAll(...)`，**避免使用 `document.getElementById` / `document.head` / `document.body.innerHTML`**（除复制文本用的 `document.body.appendChild(ta);` 以外），以确保 Shadow DOM 完美隔离。

### 2. 唯一酒馆桥接函数：`function th(name) {`
- 所有对 `TavernHelper` 的调用（`generate`、`generateRaw`、`triggerSlash`、`injectPrompts`、`uninjectPrompts`、`createOrReplaceWorldbook`、`rebindCharWorldbooks`、`createChatMessages`、`getVariables`、`eventOn` 等）**必须统一通过 `function th(name) { ... }`** 获取。
- `LINK·OS` 会在合包时拦截 `th(name)`，从而无侵入地为所有 App 自动提供：
  - 独立副 API（OpenAI 兼容直连，支持离线/轻任务/全机路由）
  - 世界书与提示词注入防冲突调度
  - 统一发送通道与防回写控制

### 3. 主状态对象与可同步字段：`  var S = {`
- 主状态对象声明请保持 `  var S = {`（两个空格缩进），`LINK·OS` 会自动捕捉并驱动顶部**灵动岛状态**与**统一设置同步**。
- 推荐保留以下通用字段名（存在即自动同步，不存在则忽略）：
  - `holder`（全局「对方是谁」角色名覆盖）
  - `sendMode`（`'generate'` / `'slash'` 或 `'trigger'`）
  - `inject`（布尔，提示词注入总闸）
  - `manageWb`（布尔，是否允许自动维护世界书）
  - `haptic` 或 `hapticTap`（布尔，触觉震动总开关）
  - `target`（`'char'` / `'user'` / `'self'`，当为 `'user'` 权力反转态时灵动岛自动亮警戒红光）

### 4. 回复推送钩子（供无内置语音的 App 自动获得实时 TTS 朗读）
- 若 App 有自己的回复流，推荐保持函数签名：
  ```js
  function pushFeed(kind, text, heart, author) { ... }
  ```
- 当 `kind === 'ai'` 时，`LINK·OS` 会自动捕获最新回复并支持顶部 `🔊` 手动朗读或自动朗读。

### 5. CSS 语义变量优先（对齐永久视觉规范 `../THEME-RULES.md` 与方案 C 统皮）
- 视觉主色与质感默认遵循根目录 [`../THEME-RULES.md`](../THEME-RULES.md) 固定的**五大官方标准母版**（① 水彩手账系 `watercolor` / ② 奶白系 `milk` / ③ 油画系 `oil` / ④ 彩虹气泡系 `rainbow` / ⑤ 松石丝缎系 `tiffany`），其余既有主题全部保留不删。
- 颜色、边框、背景尽量通过 CSS 变量声明（如 `--bg`、`--card`、`--card-2`、`--line`、`--text`/`--ink`、`--dim`、`--hot`/`--accent`），避免在大量元素上写死深色十六进制背景色。
- `#shell` 在嵌入 `LINK·OS` 时会被自动覆写为 `position: relative; width: 100%; height: 100%; border: 0; border-radius: 0;`，`.phone-cam`、`#btn-close`、`#tab-hide` 会自动隐藏，无需子 App 自行判断宿主。

---

## 二、可选进阶：主动声明标准钩子（抗大重构推荐）

如果你准备大幅重构某款旧 App 或开发**全新的第 6 款 LINK App**，可在 App 闭包内主动挂载一个标准钩子对象（`LINK·OS` 会优先调用它，不再依赖内部函数名）：

```js
/* 可选：放在主脚本 boot() 末尾，独立运行时无任何副作用 */
if (typeof APP_CTRL === 'object' && APP_CTRL) {
  APP_CTRL.getStatus = function () {
    return {
      active: !!S.on,                 // 是否在后台运行中（点亮灵动岛与图标角标）
      alert: S.target === 'user',     // 是否处于权力反转/高危警戒态（红光）
      badge: S.on ? '运行中 60%' : '', // 灵动岛简短文案
      detail: '给多任务抽屉看的详细摘要'
    };
  };
  APP_CTRL.stop = function () { /* 响应 LINK·OS 全局急停 */ };
  APP_CTRL.onConfigSync = function () { /* 统一设置同步后的重绘 */ };
  APP_CTRL.onOpen = function () { /* App 切回前台 */ };
  APP_CTRL.onHide = function () { /* App 退入后台保活 */ };
  APP_CTRL.dispose = function () { /* 释放定时器与音频资源 */ };
}
```

---

## 三、新增 / 更新独立 App 后的串联工作流

1. **平时完善已有 App**：照常在各独立目录修改 `index.html` 并用它们各自的 `工具-构建脚本版.js` 测试单品。
2. **新增第 6 款新 App**：只需在 [apps.manifest.json](apps.manifest.json) 的 `apps` 数组中追加一条配置（`id`、`name`、`sub`、`paths`、`accent`、`nativeBar`、`iconSvg`），**无需修改 `工具-构建整机.js` 代码**。
3. **一键同步到小手机并检验**：在 `LINK-OS` 目录运行（或双击 **`一键同步构建.bat`**）：
   ```powershell
   node 工具-同步构建.js           # 拉取全部最新源码 -> 打印版本看板 -> 契约审计 -> 重构整机 -> 跑全套自检
   node 工具-同步构建.js --check   # 仅巡检版本变更与契约锚点，不改产物
   node 工具-同步构建.js --lite    # 同步并输出轻量版（省略恶魔果实 30 张实图）
   ```

---

## 四、跨对话开发单个 App 时，可顺手贴给 AI 的协作提示

当你在别的聊天窗口单独开发或魔改某款 LINK 玩具（如 `跳蛋模拟器` / `打屁股模拟器` / 新 App）时，把下面这段丢给那个窗口的 AI，即可保证零断链：

> 本项目同时作为原生 App 接入 `e:\文档\Antigravity\酒馆创作\LINK-OS`。视觉配色请遵循 `e:\文档\Antigravity\酒馆创作\THEME-RULES.md` 永久规范（五大官方标准母版：水彩手账系 / 奶白系 / 油画系 / 彩虹气泡系 / 松石丝缎系，保留其余既有主题）；修改 `index.html` 时请遵守 `LINK-OS/LINK-CONTRACT.md`：保持单文件 `<style>` + `<div id="shell">` + `<script>` 与 `var VERSION`、`  var S = {`、`function th(name) {`、`function pushFeed(kind, text, heart, author) {` 锚点，避免 `document.getElementById`，颜色尽量走 CSS 变量；改动完成后可运行 `node e:\文档\Antigravity\酒馆创作\LINK-OS\工具-同步构建.js` 一键同步整机并自检。
