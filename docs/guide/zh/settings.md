---
title: 设置。
summary: 一个站点的每一项设置、默认值和它改变什么。
updated: 2026-12-11
group: operating
order: 22
---

## 设置怎样生效

设置在 desk 的“设置”标签页里修改，从下一次运行开始生效；每次修改都记在历史里。每项都有范围，超出范围的值会被 desk 拒绝。新安装从下面的默认值开始。升级从不改动已经保存的值，即使新版本带了不同的默认值。

密钥、密码和 desk 的登录方式不是设置：它们在站点运行的地方设置，desk 的编辑改不了。见[运行](running.md)和[部署到 Cloudflare](cloudflare.md)。

## 运行

- `runIntervalMinutes`（默认 `60`）：两次运行之间的分钟数，至少 15。
- `waveAlgorithm`（默认 `radar`）：由哪套规则决定榜单。`radar`：由 `@breakerdelta/radar` 的事件模型决定状态、分数、排名和邮件（ADR 0038）。`v2`：站点以前的话题规则，radar 的事件模型在旁边并行计算（影子模式），下一个版本删除。
- `waveRankOrder`（默认 `rise`）：榜单的排法。`rise` 按浪在 `riseHours` 内最大的 heat 涨幅排，正在涨的浪排在虽然高但已经平稳的浪前面；`heat` 按当前 heat 排。
- `riseHours`（默认 `24`）：`rise` 的时间窗口，单位小时，范围 1 到 168。
- `radarParams`（默认 `{}`）：覆盖 radar 默认值的参数名和值，例如 `{ "ebbHours": 72 }`。radar 不认识的名字会让本次运行的 compute 步骤带着 radar 的报错停下。
- `stepMaxAttempts`（默认 `3`）：一步重试几次后，这次运行算失败。
- `runLeaseMinutes`（默认 `30`）：被中断的运行占住时段多久，之后别的运行才能接着跑。
- `fetchTimeoutSeconds`（默认 `20`）：抓取一个来源地址，或在补充步骤里抓取一个页面的时限。
- `fetchRetries`（默认 `2`）：遇到网络错误、429 或 5xx 时的重试次数。
- `fetchRetryDelaySeconds`（默认 `2`）：第一次重试前的等待，之后每次加倍。
- `fetchPerHost`（默认 `2`）：同一主机上同时抓取的信源地址数上限，避免订阅源很多的主机被一次抓爆。
- `fetchConcurrency`（默认 `6`）：一次扫描中所有主机合计同时放在内存里的信源正文数上限（从读取到存好），用来限制扫描占用的内存。
- `fetchMaxKilobytes`（默认 `4096`）：单个信源地址最多读取的正文大小（KB），超过的这一个地址记为失败。
- `keywordsInclude`（默认为空）：设置后，只保留标题包含其中某个词的回波。
- `keywordsExclude`（默认为空）：标题包含其中某个词的回波会被丢弃。
- `topicCategories`（默认 `models`、`agents`、`developer-tools`、`open-source`、`research`、`infrastructure-chips`、`security`、`policy-business`）：归类模型可以给新话题的分类。同一次调用还会判断每条回波是否在本站范围内；被判为明显无关的回波不计入浪的形成。
- `groupRoles`（默认：`wikipedia`、`mastodon`、`stackexchange`、`app_store`、`tech_blogs` 为 `signal`，`google_news` 为 `relay`）：抓取分组的角色。`signal` 分组的回波只增加热度，既不让浪形成，也不让浪维持。`relay` 目前和其他分组一样计数。
- `staleHours`（默认 `48`）：来源日期比首次发现早超过这么多小时的回波，只增加热度，既不让浪形成，也不让浪维持。设为 `0` 关闭。

## 浪和浪高

- `waveThreshold`（默认 `3`）：话题成为浪所需的独立来源数。
- `attentionThreshold`（默认 `55`）：话题成为浪还需要的关注度分数（0 到 100）。模型读话题的回波，给出内容类型和五个维度（重要性、新意、可信度、共鸣、可行动性），由代码加权算出分数。设为 `0` 关闭这道闸门。
- `attentionBand`（默认 `12`）：第一次分数离 `attentionThreshold` 这么近时，再打一次分，取两次的平均。
- `attentionWeights`（默认：每种内容类型一行，沿用 AIHOT 的权重）：每个维度在每种内容类型里占多少。每行加起来是 10。
- `attentionPerRun`（默认 `20`）：一次运行最多做多少次关注度调用，其余话题等下一次。
- `attentionEchoes`（默认 `12`）：打分时读话题最早的多少条回波。
- `belongMode`（默认 `record`）：话题成浪之前，以及浪有新回波加入时，是否让模型核对每条回波确实属于这个话题。`record` 只把结果列在编辑台的「话题」页；`apply` 会先移出这些回波，再计算来源数；`off` 关闭核对。如果一个话题有一半以上的回波被判为不属于，就一条也不移出。
- `belongPerRun`（默认 `6`）：一次运行最多核对多少次。
- `belongEchoes`（默认 `20`）：一次核对最多问多少条回波。
- `belongKnown`（默认 `6`）：核对时最多附上多少个已确认属于话题的标题作对照。
- `belongWaitRuns`（默认 `3`）：`apply` 模式下，话题在没有核对结果时最多等多少次运行；超过后不经核对也可以成浪。
- `earlyThreshold`（默认 `70`）：还不是浪的话题，关注度分数达到这个值就作为早期信号。设为 `0` 关闭早期信号。
- `earlyScoresPerRun`（默认 `20`）：一次运行最多为早期候选做多少次关注度调用。
- `earlyGroups`（默认 `official_blogs`、`gh_releases`、`openrouter`）：只要有一条来自这些分组的回波，话题就是早期候选。
- `earlyHeatPercentile`（默认 `80`）：一条回波的关注度达到所在分组近期的这个百分位，话题就是早期候选。
- `guideHours`（默认 `daily 6, weekly 24, monthly 24`）：报告的周期还没结束时，模型为它写的导读两版之间至少隔多少小时，日报、周报、月报各一个值。周期结束后再写最后一版。某一种填 `0` 就不给它写导读。
- `guidesPerRun`（默认 `2`）：一次运行最多写多少篇导读，其余等下一次。填 `0` 关掉导读。
- `guideWaves`（默认 `12`）：写导读的模型能读到这一期最高的多少个浪的摘要。
- `categorizePerRun`（默认 `30`）：每次运行用一次调用，让模型给多少个最近没有分类的浪补上分类，好让它们进得了首页的各板块。已有的分类不会被改。`0` 关掉。
- `launchNotesPerRun`（默认 `12`）：每次运行用一次调用，让模型给新品栏里多少个还没有说明的新品各写一句话：它是什么、怎么试。`0` 关掉。
- `mediaGroups`（默认 `tech_media`、`google_news`）：计算领先时间时代表“媒体已报道”的分组。
- `companies`（默认：站长定下的 34 家公司）：数据页统计的公司。回波标题里出现某家公司的任何一个 `aliases`（不分大小写；英文别名只认整词；`#` 代表数字，例如 `GPT-#`），或者一字不差地出现它的 `exact` 词，就算提到这家公司。中文页面显示 `zh` 和 `zhHant`，其他语言显示 `name`。改了名单后，过去的回波也按新名单重新统计。
- `earlyShown`（默认 `5`）：全部的浪页面和早报最多显示几条早期信号，分数高的在前。`0` 不显示。
- `launchGroups`（默认 `producthunt`、`hackernews`、`github`、`hf_spaces`、`huggingface`、`openrouter`、`gh_releases`、`makers`）：哪些发布类分组的回波可以进入「新品」栏。一个来源就够，不必成浪。
- `launchHours`（默认 `48`）：回波首次出现后，多少小时内仍是新品候选。
- `launchShown`（默认 `12`）：新品栏最多显示几条。`0` 不显示。
- `launchPerGroup`（默认 `3`）：同一个分组最多占几条，免得一个渠道占满。
- `halfLifeHours`（默认 `24`）：回波分量减半所需的小时数。
- `heightScale`（默认 `10`）：所有浪高乘以这个数。
- `sourceBonus`（默认 `0.5`）：第一个之后每多一个独立来源增加的权重。
- `maxEchoesPerGroup`（默认 `0`）：每个来源组只计入得分最高的这么多条回波；0 表示全部计入。
- `heatNormalisation`（默认 `group`）：设为 `group` 时，每条回波的关注度除以该组的常见水平，热闹的来源就不会压过冷清的来源。
- `heatReferencePercentile`（默认 `90`）：在 `group` 下，取组内近期关注度的这个百分位作为常见水平。
- `heightPerParticipant`（默认 `true`）：计算浪高时，每个参与方（一家发布方、公司或社区）只算它最好的一条回波，同一家媒体发很多次也不会把浪抬高。设为 `false` 时每条回波都算。
- `roleWeights`（默认 `editorial: 1`、`relay: 0.6`、`signal: 0.3`）：按分组角色（`groupRoles`），一条回波在浪高里的权重。
- `calmAfterDays`（默认 `4`）：连续多少天没有新回波后，浪平息。`signal` 分组的回波不算。
- `momentumHours`（默认 `6`）：统计新参与方的时间窗口（小时）。
- `risingNewParticipants`（默认 `2`）：在 `momentumHours` 内有这么多新参与方加入，浪就算在上升。
- `risingPercent24h`（默认 `50`）：早报里 24 小时变化多少百分比算上升或下降。

## 归组和摘要

- `assignProviders`（默认：默认模型链）：把回波归入话题的模型链。见[模型](models.md)。
- `summarizeProviders`（默认：默认模型链）：写摘要的模型链。
- `queueFallbackMinutes`（默认 `30`）：任务队列排在摘要链或归组链第一位时，超过这个时间没人回答的任务交给那条链上后面的提供方。
- `modelTimeoutSeconds`（默认 `60`）：一次模型调用最多等多少秒，超时就换链上的下一个提供方。本地模型较慢时可以调大。范围 10 到 300。
- `modelSpacingSeconds`（默认 `5`）：某个提供方在本轮返回过 429（限流）后，对它的两次调用至少间隔这么多秒。
- `modelWaitSeconds`（默认 `65`）：返回 429 后，要等的时间不超过这个秒数就等完再问一次；更长（每日额度用完）就在本轮跳过这个提供方。
- `modelWaitBudgetSeconds`（默认 `300`）：一轮里因 429 等待的总秒数上限。
- `modelBudgetPerMonth`（默认 `10`）：模型链每个自然月最多花多少美元。只计入写了 `price` 的提供方（每百万 token 的美元价，如 `{"input": 0.3, "output": 1.2}`）。额度按天放开，花完就跳过这些提供方，继续问链上的其他提供方。这是按 token 数估算的，不是账单。`0` 表示不限。
- `assignBatchSize`（默认 `20`）：每次归组调用处理的新回波数。
- `assignShortlistSize`（默认 `30`）：每次归组调用提供的已有话题数。
- `assignTopicTitles`（默认 `2`）：每个已有话题附上几条最早的回波标题，让模型看清是哪件事；0 表示只给名字。
- `assignNameMinWords`（默认 `3`）：新话题的名字少于这么多个词就不收，回波留到下一轮（回波自己的标题也这么短时除外）；中日韩文的名字不计词数。
- `assignLopsidedMin`（默认 `5`）：一次回答把至少这么多条回波放进同一个话题，且过半和它没有共同词时，整组不收，留到下一轮；0 表示关闭。
- `assignActivityDays`（默认 `7`）：安静超过这么多天的话题不再提供，回来的故事会开新话题。
- `assignMaxAgeHours`（默认 `72`）：只把不超过这么多小时的回波交给模型归类，新的先处理；更旧的不归类。
- `assignStopAfterFailures`（默认 `3`）：归类连续失败这么多次后，本轮不再调用模型。
- `summariesPerRun`（默认 `3`）：每次运行最多写的摘要数。
- `rewriteAfterNewEchoes`（默认 `5`）：新来多少条回波后重写浪的摘要。标题和浪里已有的重复的不算。
- `enrichPagesPerTopic`（默认 `3`）：一篇摘要读取的来源页面数；0 表示不读，只根据标题写。
- `enrichPagesPerRun`（默认 `9`）：每次运行最多读取的来源页面数。至少设为 `summariesPerRun` 的两倍，低于时管理台会提醒。
- `firstSummaryWaitHours`（默认 `3`）：本次运行的页面预算用完、新浪潮一个来源页面都没读到时，它的第一篇摘要最多等几个小时；超过后只根据标题写。0 表示不等。
- `enrichPageMaxChars`（默认 `4000`）：一个页面交给模型的字符数。
- `enrichPageMaxKB`（默认 `1024`）：一个页面最多下载的 KB 数。
- `factGateFirstHandSources`（默认 `2`）：高风险摘要不被标为“未经证实”所需的第一手来源数。
- `languages`（默认 `en, zh, ja`）：站点的语言，也是摘要写成的语言。

## 站点

- `siteName`（默认 `Breaker Delta`）：页面标题和报头里的名字。
- `timeZone`（默认 `Asia/Tokyo`）：日期分界、站点上的时间和邮件发送时间。
- `editionDays`（默认 `7`）：站点提供多少天的期次，含今天。
- `tideMinWaves`（默认 `2`）：一天的新浪少于这个数时，潮汐表页面不画今天的图。
- `indexShown`（默认 `10`）：头版至少列出多少个浪，头条算在内。头条和它后面五个浪总会显示；完整排名在“全部的浪”页面。
- `indexFillRows`（默认 `30`）：头版最多列出多少个浪，上限是版面放得下的十五个；`0` 表示不超过 `indexShown`。
- `newsImages`（默认 `false`）：新闻图片。热链原站自己提供的预览图，显示在头版的新闻和话题页上；没有图的浪在那里不显示图片。是否打开由站点运营者决定，请先读 ADR 0031。打开之后图片随每次运行逐步采集，所以榜上已有的浪一开始没有图；运行 `PROBE_TOKEN=<token> bun run images --url <流水线地址>` 可以立即读取它们的页面，把图片补上。部署在 Cloudflare 上时，也可以在自己电脑上运行 `bun run images --d1`：在本机读取页面，再通过已登录的 wrangler 把图片地址写进 D1（ADR 0042；加 `--dry-run` 只读不写）。
- `newsImagesOffGroups`（默认空）：不使用图片的订阅组。
- `newsImageChecksPerRun`（默认 `50`）：每次运行保留图片地址前检查的数量；`0` 表示不检查。
- `trendHours`（默认 `24`）：浪高走势图往回画多少小时。
- `relatedWaves`（默认 `3`）：话题页“接着读”里的浪数。
- `feedLimit`（默认 `100`）：搜索结果每页的条数。
- `recentScans`（默认 `48`）：来源页上显示的扫描次数。
- `failingAfterMissed`（默认 `3`）：连续错过多少次扫描后来源显示为故障；更少时显示为延迟。
- `apiRateLimit`（默认 `60`）：一个客户端每分钟对 `/api/v1` 的请求上限；搜索有同样大小的单独额度。
- `siteCacheSeconds`（默认 `60`）：页面在两次清除之间在站点里缓存的秒数；0 表示不缓存。
- `siteSharedCacheSeconds`（默认 `3600`）：在 Cloudflare 上，页面在站点前面的共享缓存里最多保留的秒数；每次运行都会清除它。
- `canonicalOrigin`（默认为空）：站点唯一的公开地址，站点能通过多个地址访问时用于分享卡片。搜索引擎只在这个地址收录站点，每一页都把这个地址下的自己标为规范地址；为空时不收录任何页面。抓取来源时 User-Agent 里留的联系地址也是它；为空时是项目的仓库地址。
- `sisterBeats`（默认为空）：在报头和页脚列出的其他 Breaker Delta 站点。
- `beatsDirectory`（默认为空）：列出所有 beat 的页面，链接放在它们旁边。
- `docsUrl`（默认为空）：页脚链接到的文档。为空时页脚没有文档链接。
- `sourceRepository`（默认 `https://github.com/daiyanze/breakerdelta`，即项目自己的仓库）：页脚“GitHub”链接指向哪里。如果你运行的是改过的代码，可以指向你的 fork。为空时页脚没有这个链接。
- `socialX`（默认为空）：页脚“关注我们”一栏链接到的 X 账号，写完整地址，例如 `https://x.com/yourname`。为空时页脚没有这一栏。
- `privacyEmail`（默认为空）：隐私页上供读者申请删除或索取个人数据的邮箱。为空时页面不写任何地址。
- `correctionsEmail`（默认为空）：条款页上报告摘要错误的邮箱。为空时页面不写任何地址。

## 邮件

- `mailDelivery`（默认 `off`）：`smtp`、`cloudflare` 或 `off`。关闭，或者所选方式缺少凭据时，不发信，也不保存新地址。
- `mailFromAddress`（默认为空）：发件地址。为空时订阅表单不显示。
- `mailFromName`（默认为空）：发件人名称；为空时用 `siteName`。
- `mailReplyTo`（默认为空）：回复发到哪里；为空时发给发件人。
- `mailSendTime`（默认 `08:00`）：早报发出的时间，按 `timeZone`。
- `mailWeeklyDay`（默认 `1`）：周报在星期几发出，0 是星期日，6 是星期六。
- `weeklyMailWaves`（默认 `7`）：周报列出本周最高的几道浪。范围 1 到 20。
- `alertMailsPerDay`（默认 `3`）：每位读者一天最多收几封波浪提醒邮件，多出的留到第二天。范围 1 到 24。日报、周报、月报不算在内。
- `mailBatchSize`（默认 `50`）：一次连接发送的邮件数。
- `mailMaxAttempts`（默认 `3`）：每封邮件的尝试次数。
- `mailSendingLeaseMinutes`（默认 `15`）：正在发送的邮件被其他发送流程搁置多久。
- `mailBouncesToStop`（默认 `3`）：连续退信多少次后不再给这个地址发信。
- `mailAddLimit`（默认 `200`）：一次“手动添加”最多接受的地址数。
- `subscribeLimitPerHour`（默认 `10`）：一个客户端每小时提交订阅表单的上限。
- `subscribeMinFillSeconds`（默认 `2`）：页面加载后比这更快提交的订阅会被当作机器人；0 关闭这项检查。
- `pendingDeleteHours`（默认 `48`）：一直没确认的地址在多少小时后删除。确认链接的有效期也是这个小时数，邮件和网站页面上写的就是它。
- `unsubscribedDeleteDays`（默认 `30`）：退订多少天后删除地址。

## 保留的数据

- `echoRetentionDays`（默认 `30`）：从未成为浪的话题里的回波，在最后一次出现多少天后删除。
- `rawRetentionDays`（默认 `30`）：扫描的原始响应保留的天数。
- `runLogRetentionDays`（默认 `90`）：运行日志保留的天数。

## desk 和告警

- `deskSignInTries`（默认 `5`）：输错多少次密码后暂停密码登录。
- `deskSignInPauseMinutes`（默认 `15`）：暂停多久。
- `deskSessionHours`（默认 `12`）：一次登录有效多久。
- `deskDeleteTopicsMax`（默认 `500`）：desk 一次删除最多删多少个话题。
- `deskSlotRetriesPerHour`（默认 `3`）：每小时“重试这个时段”的次数上限。
- `reportWindowDays`（默认 `7`）：运行报告覆盖的天数。
- `alertMissedRuns`（默认 `2`）：多少个运行间隔没有运行时发出告警。
- `alertQueueMissMin`（默认 `4`）：任务队列排在摘要链或归组链第一位时，一天内结束的任务至少有这么多个、且超过一半没完成，才发告警。

## 访问统计

默认全部关闭。Umami 和 Plausible 不设 cookie；Google Analytics 会设，所以站点会先征求读者同意。

- `umamiEnabled`（默认 `false`）：用 Umami 统计访问。
- `umamiWebsiteId`（默认为空）：Umami 的网站 ID。
- `umamiScriptUrl`（默认为空）：你自己部署的 Umami 的 `script.js` 地址。为空时用 Umami Cloud 的。Umami 开启时页面会放行这个地址。
- `plausibleEnabled`（默认 `false`）：用 Plausible 统计访问。
- `plausibleDomain`（默认为空）：在 Plausible 登记的域名。
- `plausibleScriptUrl`（默认为空）：你自己部署的 Plausible 的脚本地址。为空时用 plausible.io 的。
- `googleAnalyticsEnabled`（默认 `false`）：用 Google Analytics 统计访问。
- `googleAnalyticsId`（默认为空）：衡量 ID，`G-` 加字母或数字。
