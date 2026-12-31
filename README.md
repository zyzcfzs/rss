# Relay · 双语新闻聚合站

Relay 把中英文 RSS 和 Atom 订阅源汇总为静态网站。GitHub Actions 每半小时生成一份新闻快照，提交到 `main` 后直接发布 `site/`。浏览器只读取同站点的 JSON，无需后端服务、数据库、API 密钥或前端构建工具。

项目附带一份已抓取的快照。完成本地预览只需要 Python 3.11 或更高版本。发布到 GitHub Pages 需要一个可以管理 Actions 和 Pages 的仓库。

## 阅读功能

- 首页提供可手动切换的焦点新闻、按时间排列的快讯和新闻卡片。点击标题或图片打开详情，查看完整摘要、来源和本地发布时间，选择“阅读原文”在新标签页访问发布方。
- 可以组合使用分类、新闻语言、来源和关键词。搜索覆盖标题、摘要、来源，忽略大小写，空格分隔的词需全部匹配。点击“清除筛选”可恢复列表。
- 卡片和列表视图每次显示 12 条。桌面可显示四列，平板显示两至三列，手机显示单列。窄屏可以横向滑动分类栏，展开快讯。
- 页面支持明暗主题、系统减少动态效果偏好、键盘焦点、加载占位、空状态、错误重试和本地收藏。收藏保存新闻副本，轮换出订阅源后仍可在同一浏览器中查看。
- 按 `/` 聚焦搜索框，`Esc` 清除搜索或关闭弹窗，`Tab` 访问控件，`Enter` 激活按钮。焦点新闻区域支持左右方向键。关闭弹窗后返回触发位置。

## 本地运行

打开终端，在项目根目录执行命令。以下示例以仓库名 `relay` 为例，先把 `YOUR_NAME` 替换为你的 GitHub 用户名或组织名。

```bash
git clone https://github.com/YOUR_NAME/relay.git
cd relay
python3 --version
python3 -m http.server 8000 --bind 127.0.0.1 --directory site
```

访问 [http://127.0.0.1:8000/](http://127.0.0.1:8000/)，按 `Ctrl+C` 停止。若从 ZIP 开始，解压后直接进入包含本 README 的目录，跳过克隆命令。Windows 可将 `python3` 换为 `py -3`。请通过 HTTP 打开，双击 `site/index.html` 时浏览器可能拦截 ES 模块和 JSON。

在第二个终端中，进入同一目录执行以下命令。

```bash
# 离线测试解析器和失败回退
python3 -m unittest discover -s tests -v

# 在线抓取全部来源，成功时更新 site/data/news.json
python3 scripts/fetch_news.py

# 离线检查目录、必需字段、来源引用、去重与排序
python3 scripts/check_site.py
```

刷新网页，或点击更新时间旁的刷新按钮。该按钮只会重新读取静态文件。要在 GitHub 上重新抓取，请运行下文的手动工作流。

## 技术栈与项目目录

前端使用语义化 HTML、移动优先 CSS、原生 JavaScript ES 模块、Fetch、Intl、dialog 和 localStorage。抓取脚本仅使用 Python 标准库。工作流负责校验、提交和发布，前端没有 npm 依赖。

```text
.
├── .github/workflows/news.yml   定时、手动与推送发布
├── .gitignore
├── config/feeds.json           订阅源与抓取参数
├── scripts/
│   ├── fetch_news.py           并发下载、解析、去重、回退、原子写入
│   └── check_site.py           发布前检查
├── tests/test_fetch_news.py    解析与更新测试
├── site/                       Pages 发布目录
│   ├── .nojekyll
│   ├── index.html
│   ├── css/style.css
│   ├── js/
│   │   ├── preferences.js      首屏语言和主题
│   │   ├── i18n.js             双语文案与时间格式
│   │   ├── icons.js            本地图标
│   │   ├── news.js             校验、过滤、焦点新闻与配图
│   │   └── app.js              页面状态与交互
│   ├── data/news.json          浏览器读取的快照
│   └── assets/
│       ├── fonts/              内嵌 Public Sans 的 CSS 与 OFL 授权
│       ├── images/             本地 WebP 主题配图
│       └── relay.svg
├── ARTWORK.md                  本地主题配图说明与生成提示词
└── README.md
```

## 在 GitHub Pages 部署

### 1. 准备仓库

已有 GitHub 仓库时，克隆后确认默认分支为 `main`，将本项目的所有文件放在仓库根目录，包含隐藏的 `.github/`。从 ZIP 新建站点时，可在 GitHub 创建一个名为 `relay` 的空仓库，然后在解压出的项目根目录执行以下命令。GitHub Free 个人账户可以用公开仓库。其他可用性见 [GitHub Pages 官方说明](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)。

```bash
git init -b main
git add .
git commit -m "Add Relay news reader"
git remote add origin https://github.com/YOUR_NAME/relay.git
git push -u origin main
```

已有远程仓库的克隆只需执行 `git add .`、`git commit` 和 `git push`。首次推送可能早于 Pages 设置完成，设置完成后按第 3 步手动运行即可。

### 2. 配置权限和发布来源

1. 进入 **Settings → Actions → General**，允许工作流和 GitHub 官方 Actions 运行。本项目使用 `actions/checkout@v7`、`actions/setup-python@v7`、`actions/configure-pages@v6`、`actions/upload-pages-artifact@v5` 和 `actions/deploy-pages@v5`。
2. 在 **Workflow permissions** 确认仓库或组织策略允许工作流申请写入仓库内容。工作流已在作业级显式申请下表中的权限。若受到组织策略限制，请由管理员允许相应权限。无需个人令牌，也无需启用创建或审批 PR。
3. 进入 **Settings → Pages → Build and deployment → Source**，选择 **GitHub Actions**。本项目从默认分支 `main` 发布 `site/` 工件，无需创建 `gh-pages` 分支或选择 `docs/`。[GitHub 官方发布来源指南](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)
4. 检查 **Settings → Environments → github-pages** 是否允许从 `main` 部署。如设置了必需的人工审批，每次定时发布都会等待审批。保护分支或规则集也必须允许自动提交，否则抓取成功后会在推送步骤停止。保留组织要求的保护措施，必要时请管理员配置允许的自动化路径。

| 作业 | 申请权限 | 用途 |
| --- | --- | --- |
| build | `contents: write`、`pages: read` | 检出代码、提交快照、读取 Pages 设置和上传静态工件 |
| deploy | `pages: write`、`id-token: write` | 向 `github-pages` 环境发布已校验的工件 |

部署权限与工件约束见 [GitHub 自定义 Pages 工作流](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)。

### 3. 手动抓取并验证

打开 **Actions → News and Pages → Run workflow**，选择 `main`，点击运行。若来自 Fork，请先启用 Actions。等待 `build` 和 `deploy` 成功，打开部署记录中的地址，通常为 `https://YOUR_NAME.github.io/relay/`。项目引用的脚本、样式、图片和快照均使用相对路径，可部署到仓库子路径。

验证时检查以下三处。

- 仓库的 `main` 分支出现 `data: refresh news snapshot` 提交，变更文件只有 `site/data/news.json`。
- 线上 `https://YOUR_NAME.github.io/relay/data/news.json` 返回 JSON，`updatedAt` 与本次成功抓取一致。
- 首页时间按访问者时区换算。尝试切换界面语言、选择英文新闻、搜索来源并打开详情。

## 调度与发布流程

| 触发方式 | 抓取并提交 JSON | 发布 |
| --- | --- | --- |
| 向 `main` 推送 | 否 | 校验并发布仓库当前快照和前端 |
| 手动运行 `workflow_dispatch` | 是 | 用本次工作的同一份文件发布 |
| 定时 `schedule` | 是 | 与手动运行相同 |

Cron 为 `7,37 * * * *`，按 UTC 每小时第 7、37 分钟运行，间隔 30 分钟。例如北京时间 08:07、08:37、09:07。高负载可能推迟或跳过运行。计划任务读取默认分支，公开仓库连续 60 天无活动时可能暂停计划工作流。详见 [GitHub 定时事件](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule)。

每次运行使用同一并发组，避免两个任务同时写入。工作流先测试再抓取，校验生成的快照，然后只暂存 JSON。有变更时用内置 `GITHUB_TOKEN` 正常推送，不强制覆盖远端。随后打包当前工作目录中的 `site/` 并在依赖作业中部署。自动提交通常不会触发另一次 `push` 工作流，因此抓取和发布在同一次运行内完成。[GitHub 工作流触发说明](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/trigger-a-workflow)

修改默认分支名时，要同步修改工作流中的 `push.branches`、`github.ref` 条件、检出分支、推送目标以及 Pages 环境允许的分支。仅修改订阅配置后，要手动运行或等待下一个计划任务才能看到新数据。

## 订阅源配置

全部订阅地址集中在 [config/feeds.json](config/feeds.json)。默认包含 14 个订阅，覆盖科技、国际、财经、科学、体育和设计。BBC 等发布方的不同频道分别配置。下面是可独立使用的最小配置示例，实际文件中保留需要的其他来源即可。

```json
{
  "limitPerFeed": 24,
  "timeoutSeconds": 12,
  "feeds": [
    {
      "id": "verge",
      "name": "The Verge",
      "url": "https://www.theverge.com/rss/index.xml",
      "language": "en",
      "category": "technology"
    }
  ]
}
```

| 字段 | 用法 |
| --- | --- |
| `id` | 唯一且稳定的英文小写字母、数字、连字符标识。失败时按此值匹配旧数据 |
| `name` | 读者看到的来源名称 |
| `url` | 可直接返回 RSS 或 Atom XML 的公开 HTTP(S) 地址，优先使用 HTTPS |
| `language` | 原文语言，一般使用 `zh` 或 `en` |
| `category` | `technology`、`world`、`business`、`science`、`sports`、`design`。自定义键会回退显示原值，双语名称在 `i18n.js` 的两份 `topics` 中补充 |
| `keywords` | 可选字符串数组。标题包含任意一个词即保留，忽略大小写。省略或空数组表示全部接收。默认在虎嗅综合源上选取科技主题 |
| `limitPerFeed` | 每源最多保留 1–200 条，默认 24 |
| `timeoutSeconds` | 网络超时秒数，范围 1–60，默认 12 |

- **新增**时，在 `feeds` 中追加一项并分配全新的 `id`。请使用可公开访问的 XML 地址，避免在 URL 中放入凭据、Cookie 或令牌。
- **修改**已有来源的名称、分类、语言或同一频道地址时，保留 `id`。若换成另一家媒体，请改用新的 `id`，避免回退到不相关的内容。
- **删除**时，移除对应对象并检查相邻的逗号。下次成功生成快照时会移除该源的旧条目，本地收藏仍然保留。
- 修改后执行本地测试和抓取，确认日志及 JSON。提交配置后，在 Actions 中运行 **News and Pages** 即可立即刷新。

## 抓取与数据格式

1. 最多 5 个线程并发请求，每个响应最多 5 MiB。拒绝带 DTD、实体声明的 XML。标准库解析 RSS 2.0、RSS 1.0/RDF 和 Atom，识别命名空间、Atom alternate 链接、相对链接、RSS GUID 和常见媒体字段。
2. 标题或可用链接缺失时跳过该条新闻。正文和摘要清除 HTML，优先取摘要，必要时从正文提取前 320 个字符。缺失时保留空字符串，页面会给出提示。
3. RFC 822 与 ISO 8601 时间转换成 UTC。没有时区的可解析时间按 UTC 处理。无法识别时保留源时间，排序放到末尾，缺失时显示“时间未知”。
4. 先在各源内部去重并限制条数，再按发布时间倒序跨源合并。去重键为去掉跟踪参数、片段和结尾斜杠后的 URL，或统一大小写、Unicode 和空白后的标题。保留较新条目，原文跳转使用原始有效 URL。不同措辞、不同 URL 的同一事件可以同时存在。
5. 某个源超时、返回 HTTP 错误、XML 无法解析或全部条目无效时，沿用该 `id` 上次的新闻，继续更新其他来源。有效源没有匹配自定义关键词时为正常空结果。所有源均失败或合并结果为空时退出码非零，不覆盖旧 JSON，不发布空站点。
6. 使用临时文件和同目录原子替换写入快照。已有 JSON 损坏时会停止，便于从 Git 恢复。日志包含来源标识、入库条数、失败原因和保留条数。

`site/data/news.json` 为 UTF-8 JSON。以下为结构示例。

```json
{
  "schemaVersion": 1,
  "updatedAt": "2026-01-02T03:07:00Z",
  "sources": [
    {
      "id": "example", "name": "示例媒体", "category": "science", "language": "zh",
      "status": "ok", "lastSuccess": "2026-01-02T03:07:00Z"
    }
  ],
  "articles": [
    {
      "sourceId": "example", "source": "示例媒体", "category": "science", "language": "zh",
      "title": "示例标题", "summary": "简短摘要", "url": "https://example.org/story",
      "publishedAt": "2026-01-02T02:30:00Z", "image": ""
    }
  ]
}
```

`updatedAt` 表示快照成功生成的时间，和文章发布时间不同。来源状态 `ok` 表示本次更新成功，`cached` 表示沿用历史条目，`unavailable` 表示不可用且没有历史条目。首次失败时 `lastSuccess` 可为 `null`。订阅源面板展示回退状态。

## 前端呈现与语言

- 浏览器语言以 `zh` 开头时默认中文，否则英文。右上角地球图标切换界面。设置存储在 `relay.locale`。新闻语言菜单只筛选内容，新闻按来源原文显示，不进行机器翻译。
- 双语导航、按钮、筛选、错误、空状态、分页和时间配置集中在 `site/js/i18n.js`。相对时间每分钟刷新，完整时间见详情。显示依据读者设备时区。
- `relay.theme`、`relay.layout`、`relay.bookmarks` 分别保存主题、布局和收藏，仅存于当前浏览器。禁用存储时本次会话仍可操作。
- 焦点区从近期新闻中尽量选取不同主题，快讯优先选取较短的无图条目。常规首页卡片按时间倒序，避免重复展示首条焦点与快讯。使用搜索、分类、语言或来源筛选时，结果覆盖完整快照。分页计数只统计当前卡片列表。
- 主题配图、字体和图标均随站点提供。其余新闻可以使用源内的 HTTPS 图片，采用懒加载、无来源请求头和失败回退。缺图时可显示文字卡片。详情标明订阅源图片或 AI 主题示意图。生成配图不代表新闻现场或产品实物，提示词见 [ARTWORK.md](ARTWORK.md)。
- 所有新闻文字通过 DOM 文本节点显示，外链限制为 HTTP(S)。原文版权和订阅源图片归相应权利人，部署者请确认各来源的摘要、图片和再发布条件。Public Sans 按 [SIL Open Font License](site/assets/fonts/OFL.txt) 随项目分发。

## 常见问题

### 只有一个订阅源抓取失败

1. 在 **Actions → News and Pages → build → Fetch and merge RSS and Atom feeds** 查找该源的 `[id]`。先看是超时、网络异常、HTTP 状态码、XML 错误还是没有有效条目。
2. 在本地执行下面的诊断命令，将 `verge` 换成目标 ID。观察响应是否为 XML，有无跳转到登录页、HTML 验证页、限流提示或已停用地址。

```bash
python3 -c "from scripts.fetch_news import *; f=next(x for x in json.loads(CONFIG.read_text(encoding='utf-8'))['feeds'] if x['id']=='verge'); print(len(download(f, 12)))"
```

3. HTTP 403/429 可能与访问限制或请求频率有关。核对发布方公开的订阅地址及使用条件，必要时更换获准使用的来源。不要把访问密钥写入配置。超时时检查 DNS、证书、站点可用性，再适度调整超时时间。
4. 本地成功但 Actions 失败时，检查来源是否限制托管运行器所在地区或网络。解析错误时先验证返回内容、编码及 XML 结构，再检查 `keywords`。修复后手动运行并核对 `sources[].status`。

### 工作流没有定时运行，或没有手动按钮

检查默认分支是否为 `main`，隐藏的 `.github/workflows/news.yml` 是否已推送，以及 Actions 是否启用。手动按钮要求工作流已在默认分支，运行者有写入权限。公开仓库长期未使用时可从 Actions 页面重新启用工作流。

### 无法提交或发布

`403`、`GH006` 或 `GH013` 通常需要检查仓库写权限和分支规则。并发推送造成 `non-fast-forward` 时，在最新 `main` 上重新运行。Pages 报错时检查 Source 是否为 GitHub Actions、环境是否等待批准、组织是否允许所用官方 Actions。若提交成功而发布失败，修正设置后重新运行即可。

### 页面空白、数据加载失败或时间未变化

先检查是否用 HTTP 访问，浏览器网络面板中 `data/news.json` 是否返回 200 与 JSON。GitHub Pages 只上传 `site/` 的内容，路径应是 `/仓库名/data/news.json`。运行 `python3 scripts/check_site.py`，对照部署记录、仓库与线上 JSON，排除缓存。全部来源失败时保持旧版是预期行为。恢复损坏的 JSON 时，先备份本地编辑，再从上一次正常提交取回文件。

### 为什么定时运行后有新提交却没有新标题

每次成功生成都会更新快照时间和来源状态。发布方尚未更新、文章被去重或没有命中来源关键词时，标题列表可能保持不变。此站保留每源近期内容，不提供永久归档。
