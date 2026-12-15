---
name: html-deck
description: 创建、修改和设计适配 DSH HTML Deck 右侧分屏编辑器的可交互、可复用长条 HTML 汇报网页（支持零拷贝图片代理、局部引用与自定义风格 Skill）。
---

# DSH HTML Deck 汇报制作规范

编写用于 **DSH HTML Deck** 的长条 HTML 汇报时，请遵守以下实战原则。核心理念：**不得为了兼容编辑而刻意阉割视觉表现力与交互，应写出既好看又好微调的网页。**

## 1. 结构与可编辑性
- **按 `<section>` 分节**：每个汇报章节使用独立的顶层 `<section>`（带清晰的 `<h2>` 标题），插件大纲提取、跳转和章节上下调序依赖此结构。
- **对称的重复卡片**：同构列表（如多个相册、多个对比 Case、多行指标）保持一致的卡片 DOM 结构，方便用户在编辑器中直接「复制块 / 删除块」来增删数量；可用 CSS `counter` 自动编号，减少硬编码序号。
- **语义块标记（推荐）**：可在关键业务容器上标注 `data-deck-block="相册"` 或 `data-deck-block="对比案例"`，工具栏会自动显示中文块名。
- **适配右侧分屏窄宽**：汇报常在对话右侧半屏打开，优先使用响应式 Grid / `@container` 容器查询，避免写死超宽像素导致横向滚动条。

## 2. 图片与零拷贝图库
- **使用真实 `<img>` 标签**：需要展示或日后替换的图片一律用 `<img>`（不要用 CSS `background-image`），且不要用全覆盖透明层遮挡 `<img>`，确保用户可以点击换图、直接拖图调整构图与滑块缩放。
- **零拷贝引用服务器图**：优先调用 `html_deck(action="list_media")` 查询已配置的本地目录或远端 Flask 图源，直接使用 `/api/html-deck/media/<sourceId>/<relPath>`，不要拷贝图片副本。
- **多图收起**：每组只精选 3～5 张展示在主页面，其余照片可用原生 `<details><summary>`（0 JS、跨网页复用最稳）或二级弹窗收起；支持在按钮/链接上加 `data-gallery-source="<sourceId>"`（可选 `data-gallery-query="..."`）直接拉起图库抽屉。

## 3. 交互与模板复用
- **放心写交互可视化**：混淆矩阵联动、特征散点图、二级相册弹窗均可保留。编辑模式会自动拦截点击事件并在 `<html>` 上标记 `data-dsh-editing="1"`（保存 HTML 时自动清理），预览模式恢复全部原始交互。
- **样式与图标自包含**：关键样式尽量避免依赖过深的页面外壳选择器；图标优先内联 `<svg>`，便于用户「⭐ 存模板」跨网页复用。
- **常规数据表用标准 `<table>`**：避免不必要的 `colspan`/`rowspan`，这样用户在编辑器中可直接一键 `+行 / -行 / +列 / -列`。

## 4. 与 `html_deck` 工具协作
- **新建汇报**：将 HTML 写入工作区文件后，调用 `html_deck(action="register_deck", filePath, title)`，页面会自动在右侧分屏打开。
- **处理引用**：当用户消息包含 `【HTML引用1】`、`【HTML引用2】` 时，先调用 `html_deck(action="get_quotes")` 获取对应片段与文件路径，再结合用户的自然语言判断是要讨论、参考还是局部修改。

## 5. 用户自定义汇报风格 Skill（免重启热加载）
- 用户的个人汇报风格与模板规范以普通 Markdown 文件存放在目录：`~/.dsh/html-deck/skills/*.md`。
- 当用户要求“帮我生成一个汇报风格 Skill 并放进 html-deck 里”（例如老板周报风、学术复盘风、CV 聚类专用规范）时，直接用文件写入工具在该目录下新建 `.md` 文件（例如 `~/.dsh/html-deck/skills/boss-weekly.md`），建议顶部带上简短 frontmatter：
  ```markdown
  ---
  name: html-deck-boss-weekly
  description: 面向老板的详尽文字版周报留档风格规范。
  ---
  ```
- 文件保存或删除后插件会自动热刷新，无需重启 DSH，用户在下一轮对话即可通过 `/html-deck-boss-weekly` 或自然语言直接触发。
