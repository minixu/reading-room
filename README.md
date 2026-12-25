# 阅览室

Mini 的阅读网站，收录 **AI 前沿简报**、**Agent 开发课** 和 **每日英语**。页面为简体中文，简报和课程都用网页排版阅读，文字可以选中复制。

## 本地打开

直接用浏览器打开 `index.html` 即可。文字内容已经写进 `js/content-data.js`，不需要启动网页服务。

新增或修改简报、课程、名词解释、每日英语之后，运行：

```bash
python3 ops/bundle-content.py
```

这样 `js/content-data.js` 会跟上最新内容。

## 每日更新

内容和目录都放在 `content/`。新增一期时，只加文件并改清单，不必改页面代码。

### 新增一期简报

网站上的报纸用网页排版，不用报纸图片。

1. 新建文件夹 `content/briefings/YYYY-MM-DD/`。
2. 参照 `content/briefings/2026-12-22/paper.html` 写报纸网页 `paper.html`。
3. 如有来源，可放入 `sources.md`，格式与现有 `content/briefings/2026-12-22/sources.md` 相同。网站报纸页不展示来源。
4. 打开 `content/manifest.json`，在 `briefings` 数组中增加一条，写明日期、星期、`html` 路径和封面图片。若是样刊，加上 `"label": "样刊"`。
5. 如有新的名词解释，把名词补进 `content/glossary-history.md`。只收录已经在简报里讲解过的名词，不要另写释义。

### 新增一课

1. 把该课图片放到 `content/course/`，例如 `lesson-03.png`。竖版长图和以后可能改成的横版报纸页都可以，网站会按图片宽高自动排版。
2. 在 `content/manifest.json` 的 `course` 数组中增加一条，写明课号、标题、图片路径和宽高。

刷新网站即可看到新一期。首页会自动显示日期最新的简报，以及课号最大的一课。

每日更新的具体做法以 `ops/DAILY-UPDATE.md` 为准。网站上的 Agent 开发课用网页排版，不用课程长图。

## 每日英语

`content/english/YYYY-MM-DD.json` 是一天的 10 个单词，读音文件在 `content/english/audio/YYYY-MM-DD/`。`content/english/word-index.json` 记录已经教过的单词。清单在 `content/manifest.json` 的 `english.days`。栏目地址是 `#/english` 和 `#/english/YYYY-MM-DD`。

