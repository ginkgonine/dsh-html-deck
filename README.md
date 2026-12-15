# DSH HTML Deck

面向 **DeepSeek Harness (DSH) Web** 的长条 HTML 汇报分屏工作台：将 **AI 自由生成**、**可视化直改**、**原生对话局部引用**、**零拷贝本地/远端图源代理** 与 **按需加载 Skill** 整合在同一套插件中。

- **零外部运行时依赖**：纯 Node.js ESM + React（复用 DSH Web 运行时），无需构建步骤。
- **兼容性**：面向 DSH Web `0.2.2-rc.3`，测试环境 Node.js `24.21.0`。
- **许可证**：[MIT](LICENSE)。

安装首版（不需要 npm 发布或构建脚本）：

```bash
dsh plugin --profile web add "github:ginkgonine/dsh-html-deck#v0.1.0"
```

也可从 [GitHub Releases](https://github.com/ginkgonine/dsh-html-deck/releases) 下载安装包。安装后重启 DSH，刷新 Web 页面。

> **隐私与信任边界**：只打开可信 HTML，页面脚本会在 DSH Web 同源环境中运行。请仅接入专用图像目录和可信服务，不要把整个用户主目录或含私密文件的目录作为图源。引用片段可能包含原文和文件路径，发给模型前请确认内容可分享。

---

## 快速上手（内置交互式练习页）

插件内置一份可互动的上手指南 [demo/quickstart.html](demo/quickstart.html)（《海岸慢车》），涵盖文字直改、原位拖图与滑块缩放、块复制调序、表格增删行列、收藏模板、局部引用给 AI、以及保存冲突/历史回滚。

1. 安装并启用插件后，在任意 DSH 对话右上角打开右侧边栏，新建 **「HTML 汇报」** Tab。
2. 在空白面板或 **「+ 导入/新建」** 抽屉中点击 **「上手指南 · 新建练习副本」**（或让 Agent 调用 `html_deck(action="create_quickstart")`）。
3. 每次新建都会将只读原稿复制到 `~/.dsh/html-deck/practice/<uuid>/quickstart.html` 作为独立练习副本；封面图通过 `/api/html-deck/assets/quickstart-cover.webp` 共享，不会复制图片。
4. 请在 HTML Deck 中打开练习，切换预览前先保存。封面依赖插件服务，直接双击本地文件或使用 DSH 普通文件预览时可能不显示。

---

## 架构概览

插件分为三层，随包统一安装与升级：

```text
┌─────────────────────────────────────────────────────────────────────────┐
│  Skill 知识层 (skill-provider.js · BUNDLED_SKILL_RANK = 600)            │
│    • 内置 /html-deck 核心创作规范 (skills/html-deck/SKILL.md)           │
│    • 动态热加载用户自定义风格 (~/.dsh/html-deck/skills/*.md + fs.watch) │
├─────────────────────────────────────────────────────────────────────────┤
│  Host 服务与工具层 (host.js · store.js)                                 │
│    • HTTP 路由：/api/html-deck | /view/ | /media/ | /assets/            │
│    • Agent Tool：html_deck（注册汇报、零拷贝列图、按会话读取局部引用）  │
│    • 文件保护：(mtimeMs, size) 缓存 SHA-256 冲突检测 + 5 份滚动备份     │
├─────────────────────────────────────────────────────────────────────────┤
│  Web 编辑层 (client.js · editor-bridge.js)                              │
│    • 右侧分屏 Tab (sidebar.right.pane.tab, keepMounted)                 │
│    • 原生 HTML 预览直达入口 (sidebar.right.tab.document.actions)        │
│    • 对话底部紧凑引用胶囊 (conversation.composer.dock)                  │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## 核心特性与技术细节

### 1. 原生右侧分屏与入口联动
- **对话右侧分屏**：通过 `sidebarRightTabs` 注册为当前会话的原生右侧 Tab，保留完整左侧对话上下文、流式输出与审批流；支持 `keepMounted` 切 Tab 不丢编辑状态。
- **原生 HTML 预览一键进入**：通过 DSH 文件树或对话链接打开任意 `.html` / `.htm` 文件时，预览页顶栏自动注入 **「添加到 HTML Deck」** 按钮，一键注册并切入可编辑分屏。
- **Agent 生成自动弹出**：Agent 调用 `html_deck(action="register_deck")` 后，插件自动将汇报绑定到当前会话并在右侧分屏打开；点击 **「↗ 全屏」** 可在新标签页打开无注入脚本的纯净 HTML（`?raw=1`）。

### 2. 编辑态隔离与可视化微调
[编辑桥接脚本](editor-bridge.js) 在编辑模式提供操作浮条，在预览模式提供大图浏览等交互；`?raw=1` 全屏页面不注入桥接脚本。保存时会移除编辑器注入的节点和临时标记。

- **事件隔离**：编辑态在捕获阶段以 `stopPropagation` + `stopImmediatePropagation` 拦截页面自身点击，并在 `<html>` 标记 `data-dsh-editing="1"`，使复杂交互页（混淆矩阵、弹窗、折叠层）在编辑态不打架、预览态恢复完整交互；**按住 `Alt` 点击**可在编辑态临时放行原始交互。
- **语义与 SVG 选块**：点击 `<svg>` 内部图形自动吸附至整张 `<svg>`（按住 `Shift` 点击可深入子图形）；带有 `data-deck-block` / `data-deck-role` 属性的容器会在工具栏直接显示语义名称。
- **原位拖图与滑块缩放**：选中任意 `<img>` 后可直接在原图块上按住拖动调整取景焦点，工具栏内嵌 `1.0×`–`3.0×` 连续缩放滑块与重置按钮（同时兼容 `object-position`/`transform` 及 `.frame` 的 `--x / --y / --z` 自定义变量）。
- **表格行列编辑**：选中标准 `<table>` 单元格时，悬浮条自动呈现 `+行 / -行 / +列 / -列`（检测到 `colspan`/`rowspan` 合并单元格时给出安全提示）。
- **模板库与样式提取**：底部可调高度抽屉提供 5 个内置 CV 汇报块与用户收藏块，每张卡片通过沙箱 `iframe` 实时缩放预览；点击 **「⭐ 存模板」** 自动提取匹配的样式规则（含递归 `@media` / `@container`，上限 64KB）及引用的 SVG `<symbol>` 定义。

#### 快捷键（编辑态）

| 快捷键 | 作用 |
| :--- | :--- |
| `Ctrl+S` / `⌘S` | 保存回原 HTML 文件 |
| `Esc`（两段式） | 输入文本时首次退出打字并保持选块；再次取消选中 |
| `Delete` / `Backspace` | 删除选中块（文本输入态下正常删字） |
| `Ctrl+D` / `⌘D` | 原地复制选中块到下方 |
| `Ctrl+C` → `Ctrl+V` | 复制并粘贴选中块 |
| `Alt+↑` / `Alt+↓` | 上移 / 下移选中块 |
| `Ctrl+Z` / `Ctrl+Y` (`⌘⇧Z`) | 撤销 / 重做（保留滚动位置） |
| `Alt + 点击` | 编辑态临时触发原网页交互（如展开 `<details>`） |
| `Shift + 点击` | 深入选中 `<svg>` 内部子图形 |

### 3. 彩色编号局部引用（会话隔离）
- 选中任意元素点击 **「❝ 引用到对话」**，按序分配颜色边框与悬浮角标 `HTML引用N`；
- 在左侧原生输入框光标处插入 `【HTML引用N】`，并在 `conversation.composer.dock` 渲染紧凑单行胶囊 `[● N ×]`（点击定位到视口居中，删除胶囊时联动清理输入框对应标记）；
- 引用数据严格按 `sessionId` 隔离存储于 Host 内存，Agent 通过 `html_deck(action="get_quotes")` 获取精确 `filePath`、`selector`、`sectionTitle` 与 `outerHTML`，结合用户的自然语言决定讨论、参考或局部修改。

### 4. 零拷贝本地 / 远端图源代理
- **Host 静态与代理路由**（均包含路径穿越校验与 DSH 同源鉴权）：
  - `/api/html-deck/view/<deckId>/`：服务目标 HTML 及同级相对资源（`?edit=1` / `?edit=0` / `?raw=1`）。
  - `/api/html-deck/media/<sourceId>/<relPath>`：本地目录直读，或反向代理远端 HTTP/Flask 服务（消除跨域、无需拷贝图片）。
  - `/api/html-deck/assets/<path>`：服务插件内置静态资源（如上手指南封面图）。
- **先过滤再分页**：本地遍历与远端 `?q=` 搜索均在截断 `limit` 前执行关键词过滤，适配数万张图的实验目录。
- **远端 GPU 服务器配套脚本**：[scripts/flask_gallery_agent.py](scripts/flask_gallery_agent.py)（零依赖 Python 标准库，提供 Web 浏览页、`/api/list?path=&q=&limit=` 与原图访问）：

```bash
# 在存图服务器启动
python3 scripts/flask_gallery_agent.py --dir /path/to/images --port 5050

# 本地建立 SSH 隧道
ssh -L 5050:127.0.0.1:5050 user@gpu-server
```

随后在右侧面板 **「🖼️ 图源 → + 管理图源」** 中添加远端图源 `http://127.0.0.1:5050` 即可检索、预览与一键换图。

### 5. 内置与自定义 Skill（免重启热加载）
- 通过可选注入 `ctx.inject(['skills'], ...)` 注册 `dsh-html-deck` `SkillProvider`（`BUNDLED_SKILL_RANK = 600`，不覆盖用户的原生项目/用户级 Skill，精简版无 `skills` 服务亦可正常启动）。
- **内置核心 Skill**：`/html-deck`（[skills/html-deck/SKILL.md](skills/html-deck/SKILL.md)）。
- **用户自定义风格目录**：`~/.dsh/html-deck/skills/*.md`。用户或 Agent 直接在该目录写入/编辑/删除 Markdown 文件（支持可选 YAML frontmatter，缺失时自动从标题与文件名生成合法 kebab-case 名称），`fs.watch` 防抖触发 `control.invalidate()`，下一轮对话无需重启即可直接调用。

### 6. 文件版本保护与滚动备份
- **两级缓存内容哈希**：轮询 `check_mtime` 先通过 `stat()` 比对 `(mtimeMs, size)`，无变动时直接命中缓存 `contentHash`，避免无谓 I/O；检测到外部（如 AI）更新磁盘时：
  - 无未保存改动：自动热刷新并恢复滚动位置；
  - 有未保存草稿：顶栏亮出 **「⚠️ 磁盘已更新」** 提示，保存时校验 `baseHash` 并在冲突时返回 `409 CONFLICT`，提供「放弃草稿并刷新」或「备份旧版并覆盖保存」。
- **滚动备份**：每次覆写已有内容前自动保留快照至 `~/.dsh/html-deck/backups/<deckId>/`（每份汇报最多保留 5 份），可通过顶栏 **「历史」** 一键回滚。

---

## Agent 工具接口（`html_deck`）

| `action` | 说明 |
| :--- | :--- |
| `list` | 列出已注册汇报、图源与工作区 |
| `create_quickstart` | 创建一份独立可编辑的《海岸慢车》上手指南副本 |
| `register_deck` | 注册已有 `.html` 或写入新 HTML 并在右侧分屏打开（自动绑定当前 `sessionId`） |
| `read_deck` | 读取汇报元信息、哈希与可选源码 |
| `save_deck` | 保存 HTML（支持 `baseHash` / `baseMtimeMs` 冲突校验与自动备份） |
| `add_media_source` | 添加本地目录或远端 HTTP/Flask 图源 |
| `list_media` | 按目录与关键词检索图源，返回 `/api/html-deck/media/<sourceId>/...` 路径 |
| `get_quotes` | 获取当前会话引用的 `【HTML引用N】` 元素定位与 HTML 片段 |

---

## 安装、更新与卸载

### 从 GitHub 安装

在 DSH Web 打开 **插件 → 添加插件**，使用 `github:ginkgonine/dsh-html-deck#v0.1.0`，或执行文首命令。更新时将版本号替换为目标发布标签。

### 从发布包安装

从 [v0.1.0](https://github.com/ginkgonine/dsh-html-deck/releases/tag/v0.1.0) 下载 `dsh-html-deck-0.1.0.tgz` 后，在下载目录中执行：

```bash
dsh plugin --profile web add ./dsh-html-deck-0.1.0.tgz
```

### 从本地目录安装

```bash
git clone --branch v0.1.0 --depth 1 https://github.com/ginkgonine/dsh-html-deck.git
dsh plugin --profile web add ./dsh-html-deck
```

安装或更新后**重启 DSH 并刷新 Web 页面**。若使用自定义 profile，将 `web` 替换为实际名称。

### 卸载

```bash
dsh plugin --profile web remove @local/dsh-html-deck
```

卸载不会删除用户本地 HTML 文件及 `~/.dsh/html-deck/` 下的状态、备份与自定义 Skill。

---

## 本地存储布局与开发测试

### 数据目录（默认 `~/.dsh/html-deck/`）

```text
~/.dsh/html-deck/
├── state.json            # 已注册汇报列表、图源配置、用户收藏模板
├── backups/<deckId>/     # 每次保存前的自动滚动备份（最多 5 份/汇报）
├── practice/<uuid>/      # 上手指南独立练习副本
└── skills/*.md           # 用户自定义汇报风格 Skill（热加载）
```

### 开发与测试

```bash
npm test
```

测试套件（[host.test.js](host.test.js)）覆盖：上手指南副本隔离、CRUD 与冲突/回滚、图库先过滤再分页、远端 HTTP 反代、静态资源路径穿越防护、编辑/预览注入脚本语法校验，以及 Skill 目录 `fs.watch` 热刷新。
