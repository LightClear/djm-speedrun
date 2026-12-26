# DJM SpeedRun 答辩题库

[在线查题](https://lightclear.github.io/djm-speedrun/) · [直接打开 Docker A01](https://lightclear.github.io/djm-speedrun/#docker-A01)

MVVM、JavaWeb、Docker 各有 20 道机制题和 16 道场景题，共 108 道。每题都附有精简版、完整版和示例。示例用于复习，涉及部署、删除或更改资源的命令请在演练环境中使用。

## 搜索和阅读

- 输入题号、关键词或代码。先显示题目和题号命中，再显示答案和示例命中。每组内按精确、模糊的顺序排列。
- 可用空格组合关键词，例如 `容器 namespace`。支持中文跳字（`容虚机`）、英文拼写容错（`comptued`）和省略连接符（`vmodel`）。
- 点击课程或题型缩小范围。随机抽题、上一题和下一题都在当前结果中进行。
- 在电脑上按 `/` 搜索，按左右方向键换题。手机上点题目查看答案，返回后仍可继续浏览结果。
- 点击「复制链接」分享某一题。搜索在浏览器内完成。首次在线加载并缓存后，支持 Service Worker 的浏览器可以离线复习，清除站点数据后需重新联网加载。

## 维护

使用 Node.js 24 和 npm。运行 `npm ci` 安装依赖，`npm run dev` 启动开发服务器。
修改 [data](./data) 中对应课程的 Markdown，保留二级标题中的题号、精简版和完整版的有序列表，以及带语言标记的示例代码块。

```sh
npm test
npm run build
npm run preview
```

将变更推送到 `main` 后，[发布工作流](./.github/workflows/pages.yml) 会运行测试、检查类型、构建，并将 `dist` 发布至 GitHub Pages。离线缓存仅在生产构建启用。
