# Relay · 双语新闻聚合站

Relay 把中英文 RSS 和 Atom 订阅汇总为静态网站。**Cloudflare Workers 免费版每小时第 17 分钟触发更新**，GitHub Actions 运行 Python 抓取、去重并校验新闻，将快照提交到 `main`，再把 `site/` 发布到 GitHub Pages。浏览器只读取同站点的新闻 JSON，访问网站不会触发抓取。

本地预览可使用仓库自带的快照，只需 Python 3.11 或更高版本。启用自动更新需要一个 Cloudflare 账户和一个保存在 Worker 中的 GitHub 细粒度令牌。详见下方部署步骤。

## 阅读功能

- 首页提供可手动切换的焦点新闻、按时间排列的快讯和新闻卡片。点击标题或图片打开详情，查看完整摘要、来源和本地发布时间，选择“阅读原文”在新标签页访问发布方。
- 可以组合使用分类、新闻语言、来源和关键词。搜索覆盖标题、摘要、来源，忽略大小写，空格分隔的词需全部匹配。点击“清除筛选”可恢复列表。
- 卡片和列表视图每次显示 12 条。桌面可显示四列，平板显示两至三列，手机显示单列。窄屏可以横向滑动分类栏，展开快讯。
- 页面支持明暗主题、系统减少动态效果偏好、键盘焦点、加载占位、空状态、错误重试和本地收藏。收藏保存新闻副本，轮换出订阅源后仍可在同一浏览器中查看。
- 按 `/` 聚焦搜索框，`Esc` 清除搜索或关闭弹窗，`Tab` 访问控件，`Enter` 激活按钮。焦点新闻区域支持左右方向键。关闭弹窗后返回触发位置。

## 本地运行

在终端中克隆项目并启动静态服务器。已有仓库时直接进入项目根目录，跳过前两行。

```bash
git clone https://github.com/zyzcfzs/rss.git
cd rss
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
├── .github/workflows/news.yml   接收 Worker、手动及推送触发
├── worker/
│   ├── index.mjs               调用 GitHub workflow_dispatch
│   └── wrangler.toml           每小时调度与日志配置
├── .gitignore
├── config/feeds.json           订阅源与抓取参数
├── scripts/
│   ├── fetch_news.py           并发下载、解析、去重、回退、原子写入
│   └── check_site.py           发布前检查
├── tests/test_fetch_news.py    解析与更新测试
├── site/                       Pages 发布目录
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

## 部署到 GitHub Pages，使用 Cloudflare 每小时触发

已有站点只需更新 `.github/workflows/news.yml` 和 `README.md`，新增 `worker/index.mjs` 和 `worker/wrangler.toml`。无需修改 DNS、创建 KV 或改动 `site/`。下面以 [zyzcfzs/rss](https://github.com/zyzcfzs/rss) 的 `main` 为例。

### 1. 验证 GitHub Pages 发布

1. 在仓库 **Settings → Pages → Build and deployment → Source** 选择 **GitHub Actions**。在 **Settings → Actions → General** 确认允许 GitHub 官方 Actions 运行。已有站点能正常发布时，保留现有设置。
2. 确认分支规则允许工作流向 `main` 提交快照，`github-pages` 环境允许从 `main` 部署。若环境要求人工批准，每次发布都要等待批准。构建作业使用内置 `GITHUB_TOKEN` 的 `contents: write` 和 `pages: read`，发布作业使用 `pages: write` 和 `id-token: write`。详见 [Pages 自定义工作流](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)。
3. 如果使用增量 ZIP，在干净的本地仓库根目录同步最新提交，再将 ZIP 解压到该目录。保留隐藏的 `.github/` 路径。已合入这些文件的仓库跳过下面的提交步骤。

```bash
git switch main
git pull --ff-only
# 现在将增量 ZIP 解压到当前目录，覆盖同名文件，再执行以下命令
git add -- .github/workflows/news.yml README.md worker/index.mjs worker/wrangler.toml
git diff --cached --stat
git commit -m "Trigger hourly RSS updates from Cloudflare Workers"
git push origin main
```

打开 [Actions → News and Pages](https://github.com/zyzcfzs/rss/actions/workflows/news.yml)，确认这次推送的 `build` 和 `deploy` 成功。也可以点击 **Run workflow**，选 `main`，将 `scheduled_at` 留空。此时 GitHub 自带的定时任务已经移除，完成第 3 步前可手动更新。

### 2. 创建 GitHub 令牌

进入 [GitHub → Settings → Developer settings → Personal access tokens → Fine-grained tokens](https://github.com/settings/personal-access-tokens/new)，新建细粒度令牌。

| 设置项 | 选择 |
| --- | --- |
| Token name | 例如 `relay-rss-scheduler`，设置有效期和到期提醒 |
| Resource owner | `zyzcfzs` |
| Repository access | **Only select repositories**，只选 `zyzcfzs/rss` |
| Repository permissions | **Actions → Read and write**，保留自动附带的 Metadata 只读权限 |

点击 **Generate token**，复制后用于下一步。Worker 只调用 [创建工作流运行的 API](https://docs.github.com/en/rest/actions/workflows#create-a-workflow-dispatch-event)，无需给令牌添加 Contents 写权限或 Pages 权限。令牌只存入 Cloudflare 的 **Secret**，不要粘贴到代码、配置文件、命令参数或 GitHub 仓库中。

### 3. 部署免费 Worker

以下方式任选一种。使用 Fork 时，先修改 [worker/index.mjs](worker/index.mjs) 顶部的 `repository`，并授权自己的仓库。

**方式 A · Cloudflare 控制台**

1. 进入 [Workers & Pages](https://dash.cloudflare.com/) → **Create application**，从 Hello World 创建一个名为 `relay-rss-scheduler` 的 Worker。打开 **Edit code**，用 `worker/index.mjs` 的全部内容替换示例代码并部署。
2. 在 **Settings → Variables and Secrets** 添加类型为 **Secret** 的 `GH_TOKEN`，填入令牌并部署。在 **Domains & Routes** 下关闭公开的 `workers.dev` 和预览地址，无需绑定域名。
3. 在 **Settings → Triggers → Cron Triggers** 添加 `17 * * * *` 并保存。在 **Observability** 开启 Workers Logs，便于查看运行链接。控制台粘贴代码不会自动读取仓库里的 TOML 文件。

**方式 B · Wrangler 命令行**

准备 Cloudflare 免费账户及 [Node.js LTS 和 npm](https://developers.cloudflare.com/workers/wrangler/install-and-update/)。若账户下已有同名的其他 Worker，先修改 [worker/wrangler.toml](worker/wrangler.toml) 中的 `name`。在仓库根目录执行以下命令，首次登录会打开浏览器。

```bash
cd worker
npx wrangler@4 login
npx wrangler@4 deploy
npx wrangler@4 secret put GH_TOKEN
```

在最后一条命令的输入提示中粘贴令牌并回车。写入 [Secret](https://developers.cloudflare.com/workers/configuration/secrets/) 会立即发布新版本。首次部署后请马上设置令牌，缺少令牌时定时任务会报错。配置已关闭公开访问并自动注册一条 Cron，无需在控制台重复添加。

### 4. 确认定时更新生效

[Cron Triggers](https://developers.cloudflare.com/workers/configuration/cron-triggers/) 使用 UTC，配置变更最长可能需要 15 分钟传播。`17 * * * *` 表示每小时第 17 分钟，例如北京时间 08:17、09:17、10:17。每天计划触发 24 次。

| 在哪里看 | 如何判断成功 |
| --- | --- |
| Cloudflare → Worker → Settings → Trigger Events → View events | 有本次 Cron 记录。Workers Logs 中的 `GitHub dispatch accepted` 表示 GitHub 已接受请求 |
| GitHub → Actions → News and Pages | 出现以 `Cloudflare ·` 开头的运行，后面是 UTC 计划时间。确认 `build`、`deploy` 均为绿色 |
| [线上 JSON](https://zyzcfzs.github.io/rss/data/news.json) 和 [网站](https://zyzcfzs.github.io/rss/) | `updatedAt` 已更新，检查各源的 `status` 和 `lastSuccess`，再刷新网页。自定义域名以 Pages 部署记录中的地址为准 |

手动运行只能验证 GitHub 一侧。要确认定时链路，请至少观察一次带有 Cloudflare 计划时间的运行。Worker 成功只表示请求已被接受，Actions 排队、源站响应和 Pages 发布都可能使网站稍后才更新。

## 运行与维护

- **更新流程**。Worker 按时发送一次 `workflow_dispatch`。手动运行和推送到 `main` 也都会测试、抓取、校验、提交 `site/data/news.json`，再发布同一次构建的 `site/`。GitHub 只保留手动和推送事件，避免两套定时器重复运行。并发组 `relay-pages` 串行执行，推送冲突时不会强制覆盖远端。
- **费用与限制**。当前 10 个源每次最多读取各 5 MiB。免费 Worker 的 [Cron CPU 限额](https://developers.cloudflare.com/workers/platform/limits/#cpu-time) 为每次 10 毫秒，网络等待时间不计入 CPU。这里只发送一次 API 请求，XML 解析和去重仍由 Python 完成。GitHub Actions 的用量和 Pages 可用性按 GitHub 账户及仓库类型计算。
- **修改时间**。用 Wrangler 部署时，修改 `worker/wrangler.toml` 的 `crons` 后在 `worker/` 执行 `npx wrangler@4 deploy`。例如 `0 * * * *` 为每小时整点。控制台用户直接编辑已有 Cron。推送 GitHub 只会更新网站，不会重新部署 Worker。仅修改订阅源无需部署 Worker。
- **轮换令牌**。到期前按第 2 步创建新令牌，在 `worker/` 执行 `npx wrangler@4 secret put GH_TOKEN` 或在控制台更新同名 Secret。确认调度成功后撤销旧令牌。
- **暂停或回滚**。将 `crons` 改为 `[]` 后重新部署，或在控制台删除 Cron。等变更生效后，如需恢复旧调度，在工作流的 `on:` 下添加以下两行，与 `workflow_dispatch:` 同级并推送。停用 Worker 后撤销专用令牌。

```yaml
  schedule:
    - cron: '17 * * * *'
```

## 订阅源配置

全部订阅地址集中在 [config/feeds.json](config/feeds.json)。当前配置包含 10 个订阅，覆盖科技、国际和财经。下面是可独立使用的最小配置示例，实际文件中保留需要的其他来源即可。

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
| `keywords` | 可选字符串数组。标题包含任意一个词即保留，忽略大小写。省略或空数组表示全部接收。 |
| `limitPerFeed` | 每源最多保留 1–200 条，默认 24 |
| `timeoutSeconds` | 网络超时秒数，范围 1–60，默认 12 |

- **新增**时，在 `feeds` 中追加一项并分配全新的 `id`。请使用可公开访问的 XML 地址，避免在 URL 中放入凭据、Cookie 或令牌。
- **修改**已有来源的名称、分类、语言或同一频道地址时，保留 `id`。若换成另一家媒体，请改用新的 `id`，避免回退到不相关的内容。
- **删除**时，移除对应对象并检查相邻的逗号。下次成功生成快照时会移除该源的旧条目，本地收藏仍然保留。
- 修改后执行本地测试和抓取，确认日志及 JSON。推送到 `main` 会自动抓取并发布，无需修改 Worker。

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
2. 在本地执行下面的诊断命令，将 `ssp` 换成目标 ID。观察响应是否为 XML，有无跳转到登录页、HTML 验证页、限流提示或已停用地址。

```bash
python3 -c "from scripts.fetch_news import *; f=next(x for x in json.loads(CONFIG.read_text(encoding='utf-8'))['feeds'] if x['id']=='ssp'); print(len(download(f, 12)))"
```

3. HTTP 403/429 可能与访问限制或请求频率有关。核对发布方公开的订阅地址及使用条件，必要时更换获准使用的来源。不要把访问密钥写入配置。超时时检查 DNS、证书、站点可用性，再适度调整超时时间。
4. 本地成功但 Actions 失败时，检查来源是否限制托管运行器所在地区或网络。解析错误时先验证返回内容、编码及 XML 结构，再检查 `keywords`。修复后手动运行并核对 `sources[].status`。

### 没有按时更新

- **Cloudflare 没有事件**。核对 Worker 和 Cron 表达式，等待配置传播。直接访问 Worker URL 无法触发任务。
- **Worker 有错误**。`Missing Worker secret` 表示缺少 `GH_TOKEN`。401 检查令牌是否过期，403 检查 Actions 写权限、组织审批和限流，404 检查令牌授权范围、仓库名和工作流文件名，422 检查分支及最新版工作流是否已声明 `scheduled_at`。网络超时后先查 Actions 运行记录，确认没有对应运行再手动补跑，避免重复提交。
- **Actions 没有手动按钮**。确认已启用 Actions，默认分支为 `main`，其中包含带有 `workflow_dispatch` 的 `.github/workflows/news.yml`，当前用户有仓库写权限。
- **任务已创建但页面仍旧**。查看 Actions 是否排队、抓取失败或卡在 Pages 审批。对比运行标题里的 UTC 计划时间、实际开始时间和线上 `updatedAt`。

### 无法提交或发布

`403`、`GH006` 或 `GH013` 通常需要检查仓库写权限和分支规则。并发推送造成 `non-fast-forward` 时，在最新 `main` 上重新运行。Pages 报错时检查 Source 是否为 GitHub Actions、环境是否等待批准、组织是否允许所用官方 Actions。若提交成功而发布失败，修正设置后重新运行即可。

### 页面空白、数据加载失败或时间未变化

先检查是否用 HTTP 访问，浏览器网络面板中 `data/news.json` 是否返回 200 与 JSON。GitHub Pages 只上传 `site/` 的内容，路径应是 `/仓库名/data/news.json`。运行 `python3 scripts/check_site.py`，对照部署记录、仓库与线上 JSON，排除缓存。全部来源失败时保持旧版是预期行为。恢复损坏的 JSON 时，先备份本地编辑，再从上一次正常提交取回文件。

### 为什么定时运行后有新提交却没有新标题

每次成功生成都会更新快照时间和来源状态。发布方尚未更新、文章被去重或没有命中来源关键词时，标题列表可能保持不变。此站保留每源近期内容，不提供永久归档。
