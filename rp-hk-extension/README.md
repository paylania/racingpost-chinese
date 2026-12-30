# Racing Post 港译替换（Edge / Chrome 扩展）

在 https://www.racingpost.com 的赛马页面，把 **马名、骑师、练马师、赛事名** 中已知的港译直接替换成中文（**简体 / 繁體可切换，默认简体**）。
**没有港译的名称保持英文原文**，不做机器翻译。

## 安装（Edge）

1. 打开 `edge://extensions`
2. 打开左下角 **「开发人员模式」**
3. 点 **「加载解压缩的扩展」**
4. 选择本文件夹：`E:\worksub2\rp-hk-extension`（从 GitHub 下载时，选择解压后的 `rp-hk-extension` 文件夹）
5. 打开 racingpost.com，点工具栏的扩展图标按需勾选功能

Chrome 相同：`chrome://extensions` → 开发者模式 → 加载已解压的扩展程序。

> 本仓库已经包含完整港译词典；下载整个项目 ZIP 后直接加载 `rp-hk-extension` 即可，不需要另外下载词典文件。

## 使用

- 工具栏图标 → 小窗开关，切换即时生效；**没有总开关**，各功能独立：
  - **翻译（马名 / 骑手 / 赛事 / 界面）**：1+2 合并；其下子选项 **显示语言**（简体中文 / 繁體中文，翻译关闭时禁用）
  - **时间 +8（东八区）**：独立开关
  - **净化页面（广告 / 推广 / 新闻区 / 页脚 / 搜索）**：4+5+6 合并；控制广告位、博彩推广、首页新闻区、
    页脚、搜索推荐、新闻链接卡片的隐藏/不翻译
  - **登录掉线提示**：7，独立开关
  - 赛事条件自动换行（原第 3 项）为默认功能，不设开关
- **时间 +8**：Racing Post 默认 UTC+0，勾选后所有 `HH:MM` 时间加 8 小时；
  跨午夜沿用日式电视写法，不折回（`23:30 → 31:30`、`16:05 → 24:05`、`12:45 → 20:45`）。
  带小数的赛时（`2:08.44`）不会被误加。默认开启，可在插件小窗关闭。
- **净化页面（原隐藏广告等，可开关，默认开）**：优先用 Constructable Stylesheet（`document.adoptedStyleSheets`），
  不支持时退回注入 `<style>`；同一套选择器再用 JS 直接 `style.display = none !important` 兜底；
  **不拦截网络请求**——所以不会像 AdGuard 那样让站内搜索框失效（搜索框脚本照常加载）。小窗里可关闭
- **popup 不再加载 4MB 词典**：popup 只读设置和诊断数据；构建时另生成几十字节的 `dict_stats.js`
  （`{total:45732, hkjc:45692, media:0, terms:40}`）供诊断用
- **词典按需加载**：所有页面只加载约 3KB 的 `dict_terms.js`（术语包）；完整 4MB 的 `dict_full.json`
  只在首页/`/racecards`/`/results`/`/profile`/`/statistics` 页面才 fetch（新闻页等非赛马页不加载）；
  SPA 切到赛马页时也会自动补载
- **分类型子词典**：`Link__Horse`/`Link__Jockey`/`Link__Trainer`、`MeetingTitle`/`MeetingName`/
  `MeetingOverview`/`RaceTimeAndMeeting` 等元素按类型只查对应子词典（如骑师只查骑师、场地只查场地+术语），
  不再每个文本节点都在全量 45k 条上跑大正则
- **性能**：上下文字符串每个节点只计算一次；`typeHintFor` / 赛时元素判断用 WeakMap 缓存；
  广告隐藏只在启动时全页扫一次，之后只检查**新增子树**；登录状态检测只扫可点击元素和账号/登录特征元素，
  频率从 1.5 秒降到 3 秒
- **图片类博彩广告**：`img[src|alt]`、`a[href]` 里含 Coral / SpreadEX / bet365 / betfair / Ladbrokes /
  William Hill / Paddy Power / betfred / BoyleSports / Unibet / BetMGM / kwiff / Grosvenor / Star Sports /
  BetVictor / Sky Bet / Betway / toeally 等字样的一并隐藏
- **广告选择器收紧（2026-12）**：移除了仅靠 class/id 子串的 `promo / sponsor / affiliate / offer / sponsored` 规则，
  避免误伤正常区块；保留明确的广告容器、广告 iframe、`data-testid` 规则和品牌图片/链接规则，
  博彩推广继续由 `hideOfferAncestor` 按文本内容识别
- **广告规则只读诊断**：网址加 `?rphk_audit=1`，或在 DevTools Console 执行
  `location.hash = "rphk_audit"`，会在 console 用表格列出：
  当前 `AD_SELECTOR` 命中的元素，以及已移除 class/id 规则**本该命中**的元素
  （tag / id / class / data-testid / visible / 文本前 50 字）；不改页面
- **综合只读诊断**：`?rphk_diag=1` 或 `location.hash = "rphk_diag"`，输出当前开关、
  词典规模、`J:/T:` 漏翻人名、页面上仍为英文的 profile 链接，以及结构化候选
  （text / data-testid / class / 父链前 3 层 / reason）
- **诊断候选原因**：`skipped:footer / search-widget / news-link / homepage-news / news-page / owner / weather`、
  `blacklist`、`type-hint-mismatch`、`context-protection`、`no-entry`；小窗有 **复制诊断 JSON** 按钮
  可一键复制整页候选（直接贴回来就能继续加规则）
- **还原清理**：切换/关闭功能时恢复文本节点、`title`、`placeholder`、广告和推广区块的 inline `display`、
  `.rphk-ignore` 区块、adopted stylesheet / `<style>`、登录提示、定时器和 pending mutations；
  拆分文本的元素只改文本节点，不再用 `textContent` 整体替换，保留注释与子元素结构
- **术语/短语不做半截替换**：多词术语若前后紧挨着其他英文词（如 `Horse Racing Tips` 只命中 `Racing Tips`）不翻；
  `Jumps | 8 races`、`Flat | 9 races` 这类内联词仍正常
- **时间 +8 只作用于赛时元素**：`Text__RaceTime` / `Text__StartTime` / `Text__MeetingTime` /
  `Text__RaceTimeAndMeeting` / `RaceDetails` / `RaceHeader` 内的 `HH:MM` 才 +8；
  视频时长（`Container__VideoDuration`）、文章时间等其他 `HH:MM` 不动
- **页脚不翻译**：`<footer>` / `data-testid="Container__Footer"` 内全部保持英文（B2B、Bookmaker 列表等）
- **首页只翻出赛表**：首页正文区（`GridLayoutWrapperContent`）里只翻 `Upcoming races`、`Today's racecards`、
  `RaceMatrix` 这些出赛表区域；新闻卡片、专题、推荐等其余内容一律不翻（导航/顶部栏/搜索框照常翻）
- **掉登录提醒**：右上角账户入口从 `/my-account/` / `MY ACCOUNT`（或中文「我的账户」）变成
  `/auth/login/` / `LOG IN`/「登录」时，左下角弹出提示，**5 秒后自动消失**，也可点 ✕ 提前关闭；
  只有之前记录为已登录、现在检测到未登录才提示。登录状态保存在 `chrome.storage.local`，
  跨标签页 / 刷新 / 重开浏览器都记得（旧版的 sessionStorage 会在首次加载时自动迁移）。
  其下子选项 **「打开页面时未登录也提示」**（默认关闭，父开关关闭时禁用）：
  勾选后只要打开页面（含 SPA 路由切换）检测到未登录就用「当前未登录」文案提示，不必先记录过已登录
- **首页 RaceMatrix 的 `Today / Tomorrow / 日期` 切换按钮**：保持英文（`Saturday` 会撞马名→礼拜六）
- **赛果页赞助广告条（`data-testid="Container__SuccessBoxes"`）**：整块隐藏（如 ITM.ie 等第三方推广）
- **TODAY'S OFFERS / TODAY'S TOP OFFERS / MORE OFFERS 等推广区块**：按标题文字往上找最近的
  「含 offer 卡片特征」（CLAIM OFFER / T&Cs / 18+ / Free Bet）的容器整块隐藏
  （博彩公司 offer 卡片，如 betfair / Ladbrokes / bet365 / CORAL），关闭「净化页面」时恢复
- **新闻不翻译**：文章页（`/news/...`）整页不翻译；首页/栏目的 `TOP STORIES` / `TODAY'S STORIES` 区块、
  以及所有指向 `/news/...` 的新闻卡片链接内的文字也不翻译；
  **主导航内的链接除外**（如 `Stable Tours` 指向 `/news/stable-tours/`，仍按 `Stable Tours` → 马房巡礼 翻译）
- **搜索框/搜索建议不翻译**：搜索下拉里的文字保持英文（避免改文本影响站内搜索的点击跳转）；
  placeholder 仍然翻译
- **赛事条件段落（`data-testid="Container__RaceConditionsContent"`）**：用专用词表翻译（`Rated`→评分、
  `Penalty`→罚磅、`Weight for age`→马龄负重、`Handicap Mark`→让磅评分、`Penalties`→罚磅、
  `fillies`→雌马、`Bands B, C and D`→（属 B、C、D 组别）、`Sellers and Claimers`→售马赛及认领赛等），
  不走马名词典；每条条件（`> span`）独立一行显示；`guaranteed` → （保证奖金）
- **元素级整段匹配**：子节点全是文本/注释、且被拆成多个文本节点（React 用 `<!-- -->` 分隔）的元素，
  用整段 `textContent` 匹配后再替换（如 `Notable Speech` → 名演说、`Stable Tours` → 马房巡礼）；
  另外支持“跨内联子元素拼接”：`<span>Notable</span> <span>Speech</span>`、`<b>Notable</b> Speech`
  这类嵌套 `span/strong/b/i/em/a` 的拆分也会整段匹配（只翻整段命中的词条/带国码名字/赛事名）
- 鼠标悬停在替换后的名字上：显示英文原文（`title` 提示）
- 页面动态加载（赛卡切换、筛选）也会自动处理（MutationObserver）
- **Owner（马主）字段暂不翻译**：以 `Owner:` / `Owners:` / `O:` 开头的文本（或所在小块的文字以它开头）整段跳过
- **场地状况 / 天气不翻译**：`GOOD TO SOFT (Chs 5.2, Hdl 5.6)`、`(Mostly cloudy)` 这类整段跳过
  （否则会被一匹叫 `Mostly Cloudy` 的港马译成「云起有晴」）
- **毛色 / 性别标记**：`9yo: (18May17 b g)` → `9yo: (18May17 枣色阉马)`；
  `Sex: Gelding` → `性别: 阉马`、`Colour: Bay` → `毛色: 枣色`。
  毛色：`b` 枣、`ch` 栗、`gr` 灰、`br` 褐、`ro` 沙、`bl` 黑、`wh` 白、`db` 深枣；
  性别：`g` 阉马、`c` 公马、`h` 雄马、`m` 母马、`f` 雌马、`rig` 隐睾马
- **日期不翻译**：`22 June 2025`、`June 2025`、`June 22, 2025` 这类整段保护，
  避免月份被同名马改掉（`June` → 猎鹰六月、`May` → 猎鹰五月）

## 词典来源与规模

词典由三部分组成：

| 组 | 来源 | 规模（条） |
|---|---|---|
| `hkjc` | **HKJC 越洋转播数据**（GraphQL 出赛表 **2008–2026** + racingnews 报名表 **2018–2026**）+ 手工核实条目 + 自动变体 + 马场表补漏 + **香港本地赛事（2023–2026）** + **2007 年前香港国际赛马日** | 45,692 |
| `media` | 非 HKJC 来源、待核对词条（2026-12 已清空） | 0 |
| `terms` | 通用赛马用语 / UI 标签 / 赛事条件词 | 40 |

> `media` 原 10 条已核对：8 匹马的 HKJC 出赛资料均有官方中文名（现留在 `hkjc`；`Yaroogh` 以 HKJC 的「逸龍驥」为准）；
> Punchestown 由 wpstud 表收录（现留在 `hkjc`）；`Deep Brillante` 在 HKJC 资料中只以种马英文名出现、无官方中文名，
> 按「只用 HKJC 数据」规则删除。

**数据覆盖**：725 个转播赛马日、3,686 场赛事、51,707 条出赛记录。

| 年份 | 转播赛马日 | 赛事 | 出赛记录 |
|---|---:|---:|---:|
| 2008–2022 | 403 | 2,008 | 28,499 |
| 2023 | 61 | 362 | 4,993 |
| 2024 | 68 | 323 | 4,597 |
| 2025 | 79 | 389 | 5,304 |
| 2026 | 114 | 604 | 8,314 |

- 2007 年的 GraphQL 接口返回的骑师/练马师/马名全是空字符串，**已弃用**；2008 年只有部分场次有人名（7 场/145 条中 69 条），2009 年起完整。
- 2008–2022 共补抓出赛记录 28,499 条；报名表补抓 2018–2022（2017 及更早的赛车新闻归档里没有「报名马匹名单」）。
- 同英文名冲突仍按「新年份优先」；同马不同年份写法用变体/首字母兜底。

合并后词典：
- 马名 35,353 对（中英；含 HK 本地马 3,099 条 + 香港国际赛旧马 1,223 条）
- 骑师 2,408 对（含 HK 本地骑师）
- 练马师 5,201 对（含 HK 本地练马师）
- 赛事名 1,205 对（**只在平地分级赛 / 表列赛时翻译**，详见「赛事名与级别标注」）
- **赛道名 1,525 条**（HKJC 数据 + 2004 年 HKJC 表 + wpstud 表 + 国家码别名；**已去掉「馬場／競馬場」后缀**）

### 香港本地赛事（2023–2026）

来源：HKJC 本地赛果页 `LocalResults.aspx`（中文/英文，逐场抓取）+ 马匹评分表（中英）+ 骑师/练马师排名 + 英文档案页补全。

- 2023–2026 本地赛马日 **342 个**、逐场 4,104 次抓取
- 收集 **3,101 匹马、56 位骑师、62 位练马师**
- 马匹英文名取「马匹评分表」（中文页即含英文名+中文名+烙号）；
  海外访港骑师/练马师（如 `Yuga Kawada`、`Andre Fabre`）已在越洋词典里，本地抓取缺英文者自动跳过
- 结果：新增 **马 3,099 / 骑师 43 / 练马师 48** 对（英文名可取到的部分）
- **2024–2026 本地 Group/Grade/Listed 赛事名**：从本地赛果页补入 33 个唯一赛事名（94 场记录），
  兼容 Racing Post 的 `(Group 2 Handicap)`、开头 `THE` 等写法
- **114 个本地与海外同名马**：保留原主词条，另存 `cc.HK` 本地译名；在 Sha Tin / Happy Valley
  的 racecards、results 页面优先显示本地译名，其他页面保持原译名
- 已丢弃抓取时混入的通用标签（如英文档案页无名字时标题只剩 `Trainers` → 会误配成「伯特」），
  构建与补全脚本都加了 `Trainers/Jockeys/Horses/...` 过滤；`K R Burke` / `Karl Burke` 仍为伯特

### 香港国际赛马日（1993–2006）

越洋转播 GraphQL 最早到 2007 年（数据本身还缺人名），2007 年以前的 HKJC 官方来源只有**本地赛果页**。
因此只抓了 2007 年以前的 **香港国际赛马日（HKIR）** 赛果：

- 日期（15 天）：1993-04-18（1992 年延期补赛）、1993-12-12、1994-12-11、1995-12-10、1996-12-08、
  1997-12-14、1998-12-13、1999-12-12、2000-12-17、2001-12-16、2002-12-15、2003-12-14、
  2004-12-12、2005-12-11、2006-12-10
- 逐场抓中英文赛果页，按马号配对：**131 场、1,800 条出赛**
- 收集 **1,319 匹马、219 位骑师、249 位练马师**
- 合并后新增 **马 1,223 / 骑师 126 / 练马师 151** 对（其余是词典里已有的）
- 例：`RED BISHOP` 紅主教、`STATE TAJ` 塔傑邦、`SOVIET LINE` 蘇式路線、`M Kinane` 靳能、`D Holland` 贺伦

### 北美数据（重点核查）

2023–2026 四年 HKJC 只转播了 **22 场北美赛事**（美国/加拿大），全部已覆盖：

| 年份 | 日期 | 马场 | 场次 |
|---|---|---|---:|
| 2023-11-05 | 聖雅尼塔 | Breeders' Cup Turf / Classic | 2 |
| 2024-09-29 | 聖雅尼塔 | John Henry Turf、Eddie D、California Crown、City of Hope Mile | 4 |
| 2024-11-03 | 德爾馬 | Breeders' Cup Turf / Classic | 2 |
| 2025-11-02 | 德爾馬 | BC Turf / Classic / Mile / Dirt Mile / Filly & Mare Turf | 5 |
| 2026-11-01 | 堅蘭 | Breeders' Cup 全天 9 场 | 9 |

共 271 条出赛记录。校对结果：**马名、骑师、练马师 0 条缺失**（全部能在词典中查到）。
- 同名马冲突：默认取**出现次数最多的中文**；另存 `cc` 产地码变体（**单一产地也存**），
  扩展按页面上的 `(IRE)` / `(JPN)` 或裸码（如 `FR`）选正确译名；
  **页面产地码不在该马已知产地内 → 视为另一匹同名马，保持英文**。
  例：`Los Angeles` → 默认「南加名城」（IRE 的岳伯仁马），`Los Angeles (JPN)` → 洛杉矶；
  `Salvator Mundi` 只有 `SAF`（沙爾瓦多，南非马），页面写 `FR`（法国马）→ 不译

### 赛道名（`course`）

来源（按优先级）：
1. 2024–2026 数据中每场赛事的 `raceCourse`（`description_en` → `description_ch`），如
   `Hanshin Racecourse → 阪神競馬場`、`ParisLongchamp Racecourse → 巴黎隆尚馬場`；
   同一马场多种写法时取出现次数最多的中文。
2. 手工补录此前整理的那张表：**Aintree 安樹、Cheltenham 卓定咸、Curragh 卻拉、Leopardstown 李奧柏**，
   以及 Racing Post 常用短写 `Longchamp→巴黎隆尚`、`Ascot→雅士谷`、`Meydan→美丹` 等；
   `Lingfield→嶺飛` 取自 HKJC「英國經典賽事系列」的嶺飛打吡預賽页面。
3. 香港賽馬會「**馬場名稱中英對照**」（2004 年小冊子，90 条）补漏：`Kempton→金頓`、
   `Salisbury→梭士百利`、`Saratoga→沙拉托加`、`Nottingham→諾定咸` 等
   （PDF 抽出的兼容汉字已做 NFKC 规范化）。
4. [`wpstud《馬場中－英－日對照》`](https://www.wpstud.com/Translation/racecourse/RaceCourse.htm)（459 行，含国家）：
   `Limerick→利莫里克`、`Wolverhampton→溫伐咸頓`、`Wincanton→溫坎頓`、`Market Rasen→韋森市場`、
   `Fontwell→方韋園`、`Down Royal→唐恩皇家`、`Jebel Ali→捷貝阿里`、`Santa Anita→聖雅尼塔` 等；
   同时按国家生成 `Name (GB/IRE/AUS/USA/UAE...)` 别名。
5. `Punchestown → 品卓市`（wpstud 表；早期只知道媒体译法「彭奇斯敦」，现在按 wpstud 改用「品卓市」）。
6. 赛道名后带国码时不再阻止翻译（之前 `Lingfield (AW)`、`Santa Anita (USA)` 会被一条保护规则跳过）；
   `AW` 也作为全天候标记翻译（`Lingfield (AW)` → `岭飞 (全天候)`）。

> 所有赛道中文名都**去掉了「馬場／競馬場」后缀**（`雅士谷馬場→雅士谷`、`東京競馬場→東京`、
> `新市場馬場(七月賽道)→新市場(七月賽道)`），避免在页面上出现「安樹馬場」这类尾缀。

**同名马场按国家码区分**：Racing Post 会在同名场地后加国码（`Ascot (AUS)`）。
构建时为每个赛道加了 `Name (CODE)` / `Name(CODE)` 形式的别名（CODE 来自 HKJC 数据的 `country_en`），
按国家取该国自己的中文写法：

- `Ascot (AUS)` → 雅士閣（澳大利亚）
- `Ascot (GB)` → 雅士谷（英国）
- `Sandown (AUS)` / `Sandown (GB)` → 沙丘園（HKJC 对两处同名，中文相同）

另外匹配层有兜底：如果页面写的是 `Name (XXX)` 而词典里**没有**这个国码的版本，
不会退回到裸名替换（避免把澳洲 Sandown 误译成英国那个）。

**项目口径：以 HKJC 为准。** 数据直接取自 HKJC 的官方 GraphQL 接口，不是港媒二手转引；
Flameracing 等港媒只用于交叉验证。

> 说明：GraphQL 那份数据是**出赛表（declarations）**口径，包含被退回（Scratched）的马。
> **2023–2026 的报名表（entries）** 另从 racingnews.hkjc.com 的「報名馬匹名單」新闻页抓取
> （内嵌 HTML 表格：馬名 + 練馬師，含未出赛的报名马/练马师），补充马名与练马师；
> 报名表不含骑师，骑师仍来自 GraphQL 出赛表。
>
> 「宣佈出賽馬匹名單」页面是 JS 动态加载的，抓不到内容；出赛表已有 GraphQL 数据（2024–26）。

### 赛事名与级别标注

**只有平地的分组/分级赛（Group 1–3 / Grade 1–3）和表列赛（Listed）才翻译赛事名**，
其他（让赛、条件赛、跳栏赛等）保持英文，只把级别标注译成中文。
> 例外（用户指定）：`Grand National` 英國國家大賽、`Cheltenham Gold Cup` 卓定咸金盃
> 虽然名字没有 Chase/Hurdle 字样，也照译。

| Racing Post | 译文 |
|---|---|
| `(Listed Race)` | (表列赛) |
| `(Group 1)` / `(Grade 1)` | (一级赛) |
| `(Group 2)` / `(Grade 2)` | (二级赛) |
| `(Group 3)` / `(Grade 3)` | (三级赛) |

平地分级/表列赛的赛事名会查 `hkjc.race`（1,205 条 HKJC 官译），输出「中文名 (级别)」：

| Racing Post | 译文 |
|---|---|
| `QIPCO King George VI And Queen Elizabeth Stakes (Group 1)` | 英皇锦标 (一级赛) |
| `Qatar Prix de l'Arc de Triomphe (Group 1)` | 凯旋门大赛 (一级赛) |
| `Coral-Eclipse Stakes (Group 1)` | 日蚀大赛 (一级赛) |
| `Prix de Diane Longines (Group 1)` | 法国橡树大赛 (一级赛) |
| `Ryanair Chase (Grade 1)` | Ryanair Chase (一级赛)（跳栏，不译名） |
| `Bet365 Handicap (Class 2)` | 原样（不译名） |

**赞助商处理**：查名之前先归一化（大小写、`&`→`and`、标点/撇号、括号别名），
再逐步去掉开头的 1–6 个词（QIPCO / Qatar / Coral / bet365 / William Hill / Longines …）
或结尾 1–3 个词后重查；所以 `Coral-Eclipse Stakes` → 去掉 `Coral` → `Eclipse Stakes` → 日蚀大赛，
`Prix de Diane Longines` → 去掉 `Longines` → `Prix de Diane` → 法国橡树大赛。
查不到就保持英文，只标级别。

> 注意：`(Class 4)` 这类**赛事级别标注**也会被识别为赛事语境（`Class\s*\d+`），保持英文不译；
> 否则会被一匹名叫 `CLASS`（高班）的港马的名字撞上，误译成「(高班 4)」。
> 另外，独立的 `Class`（即使被拆成单独文字节点、后面没跟着数字）和 `Licence`（骑师/练马师执照字段）
> 也一律不当马名翻译——否则会撞上马名 `CLASS`（高班）和 `Licence`（特准）。
> 同类界面词还有 `Exit`（华丽出路）、`Next`（接棒）、`Previous`（前尘）、`Live`（活生）、`Skip`（冰壶主将），
> 都不再当马名翻译。

### 通用用语（`terms`）

| Racing Post | 译文 |
|---|---|
| `Flat` | 平地 |
| `Jumps` | 跳跳 |
| `A.W` / `A.W.` / `All Weather` | 全天候（`Lingfield (A.W)` → `岭飞 (全天候)`） |
| `NH Flat` | 國家狩獵平地 |
| `Today's` | 今日（避免被马名 `Today`「今天」误替成「今天's」） |
| `Today's racecards, tips, form and betting for every racecourse in the UK and Ireland, and for the biggest racing fixtures in the international calendar.` | 今日英国及爱尔兰各马场的排位表、贴士、近绩与投注，以及国际赛历中最重大赛事的资讯。 |
| `Today's Racing` | 今日赛马 |
| 顶部导航：`Racecards / Results / News / Stable Tours / Racing Tips / Bloodstock / Sport Tips / Casino / Greyhounds / Statistics / RP Recommends / More` | 排位表 / 赛果 / 新闻 / 马房巡礼 / 赛马贴士 / 血统 / 体育贴士 / 娱乐场 / 赛狗 / 统计 / RP 推荐 / 更多 |
| 顶栏：`DIGITAL NEWSPAPER / HORSE TRACKER / MY BOOKMAKERS / SUBSCRIBE / LOG IN` | 电子报 / 马匹追踪 / 我的博彩公司 / 订阅 / 登录 |
| 搜索框 placeholder：`Search horses, jockeys and trainers ...` | 搜索马匹、骑师和练马师…（placeholder 属性也会翻译，不只是文本节点） |

单词同形的普通英文（`Jumps racing`、`Flat race`）会被上下文保护跳过，不会误伤。

## 误匹配防护

词典里有不少**常见的英文单词型马名**（`Sir`→爵爷、`Cash`、`Data`、`Son`、`Spirit`…），所以匹配层加了几道保险：

- **单词边界**：`Sir` 不会命中 `Sire`、`Cash` 不会命中 `Cashed`（lookaround 代替裸正则）
- **全小写跳过**：普通英文单词（`son`/`data`/`cash`）即使与马名同形也不替换
- **单词名的上下文**：前后若紧邻另一个英文单词（`Sir Michael Stoute`、`Son of Deep Impact`、`Invincible Spirit`）→ 视为更长的专名，不替换
- **多词马名的上下文**：马名命中后，若左右还紧挨着别的英文名（如 `Rock My Way` 只命中 `My Way`）→ 说明只是更长名字的一部分，**不替换**（称谓 `Mr/Sir`、国家码 `IRE/FR` 例外）；单独 `My Way` 仍译「走我路」、`Lord My Way` 仍译「我走我路」
- **马场元素（`data-testid="Text__MeetingTitle"`）**：只查马场/场地词典（`Leopardstown` → 李奥柏），
  保留 `(IRE)` 等国家码后缀；元素里的其他词不会被当成马名
- **赛事名元素（`data-testid="Text__RaceTitle"`）**：只按赛事名规则处理——平地 Group/Grade 1–3 + Listed 查港译，
  其余保持英文并标级别；标题里的词不再被当成马名/人名
- **元素类型提示（Racing Post 的 `data-testid`/href）**：
  `<a data-testid="Link__Horse" href="/profile/horse/...">` 里的文字只查马名词典；
  `Link__Jockey` / `Link__Trainer`（或 href 里是 `/profile/jockey|trainer/`）只查对应词典。
  这样骑师链接里的词不会误配成马名、反之亦然

因此 `Dam's Sire`、`Dam's Sire Invincible Spirit (IRE)` 这类血统字段不会被误伤；单独出现的 `Sir (IRE)` 仍会正常译成「爵爷」。

## 名称变体处理（Racing Post 写法差异）

Racing Post 常用**首字母缩写**，HKJC 用全名，扩展在匹配层做了归一化：

- 直接别名：`F-H Graffard`（HKJC 本身也有）、`J & T Gosden` / `J&T Gosden`、`Christophe-Patrice Lemaire`、
  `Kevin Philippart De Foy` → `K Philippart de Foy`（符定峰）
- **全名兜底**：Racing Post 写全名、HKJC 只写「首字母 + 姓」时（如 `Kevin Philippart De Foy`），
  用「名 + 中间名 + 姓」匹配后按「首字母|姓」回查（`k|foy`）
- **运行期首字母索引**：按「首字母 + 姓」归一（`A P O'Brien` / `A O'Brien` → `a|o'brien`；`W P Mullins` → `w|mullins`；`F-H Graffard` → `f|graffard`），自动匹配全名条目
- 匹配顺序：先整名匹配（长词条优先），再跑首字母归一化收尾
- **防误伤**：首字母缩写匹配若前面紧挨着另一个大写名字（如 `Craig A Williams` 里的 `A Williams`），
  就不拿它去匹配（否则会错配成练马师 `A & J Williams`），改由全名/中间名规则整段匹配
- **组合练马师名**（含 `&` / `/` / `and`，如 `B & J Hayes`、`Ben, Will & JD Hayes`）不参与「首字母|姓」索引，
  否则 `B Hayes` 会被错配成三人合名「比安希斯、威希斯及詹希斯」；
  完整的组合名仍由词典精确匹配（`B & J Hayes` → 比安希斯、威希斯及詹希斯）
- **含 `&` 的组合名**只走精确匹配，不再对其中每个人单独做首字母/全名兜底
  （否则 `Jamie Moore & Josh Moore` 会被拆成两个「施丹摩亚」）
- **全名→首字母兜底**（如 `Kevin Philippart De Foy` → `K Philippart de Foy`）只对词典里确为
  「单个首字母 + 姓」的条目生效；词典若写全名（`James Moore`）或带中间首字母（`J S Moore`），
  页面写 `Jamie Moore` / `Josh Moore` 时不拿首字母凑，保持英文

因此 `A P O'Brien → 岳伯仁`、`W P Mullins → 莫威利`、`F-H Graffard → 葛威法` 都能命中。

**构建时自动生成变体**（`hkjc2026_build.py` 的 `name_variants`）：
同一 HKJC 中文名下的英文写法会按规则自动展开——
- 空白折叠、弯撇号 → 直撇号
- `&` ↔ `and`、`&` 前后补空格
- 逗号/句号变体（`Irad Ortiz, Jr` ↔ `Irad Ortiz Jr` ↔ `Irad Ortiz, Jr.`）
- `Jr / Sr / II / III / IV / V` 带/不带、带/不带句点、带/不带逗号
- 同时大小写不敏感去重（`GOBLET OF FIRE` / `Goblet of Fire` 只留一个）

这样 `Joseph Patrick O'Brien`、`J P O'Brien`、`Joseph P O'Brien`、`Kevin Philippart De Foy`、
`W P Mullins` 等写法都自动归到同一个中文名，不再需要逐条手工加别名。
运行期仍有首字母/中间名/全名兜底，能命中词典里没出现过的写法变体。

## 测试

在 `E:\worksub2` 下运行：

```
node test_content_run.js      # 81 个基础用例 + 类型提示/赛事条件/时间/拼接
node test_logout.js           # 登录掉线提示
node test_login_always.js     # 打开页面未登录也提示（子选项）
node test_terms_only.js       # 只加载 3KB 术语包时仍能启动
node test_fixtures.js         # 89 个真实页面片段夹具测试（Domino + fixtures/）
node test_diagnostics.js      # 诊断候选的 text/testid/class/父链/reason
node validate_build.js        # CSS selector 合法性、terms/专名冲突、同名冲突统计
npm test                      # 上面全部（含 test_diagnostics 和 validate_build）
```

`test_fixtures.js` 使用 `fixtures/` 里的真实页面片段（赛马卡、首页、新闻页、登录/未登录页、
搜索建议、footer 等）；DOM 用 `domino` 解析（`node_modules/domino`，package.json 已声明）。
覆盖翻译、+8、广告/推广隐藏、恢复、翻译关闭、净化关闭、登录检测和子选项提示。

> Playwright 真实页面冒烟未启用：Racing Post 有反爬，当前环境 headless 浏览器无法启动；
> 现有 fixtures 已经覆盖真实页面结构回归（含首页新闻、footer、搜索建议）。

## 诊断（popup + console）

**未翻译人名（J/T）**

扩展会把页面上 **`J: <英文名>` / `T: <英文名>`** 中翻译后仍是英文的人名收集起来：

- 每个页面加载/切换设置时重置，最多 300 个；
- 有未翻译人名时显示 **复制未翻译人名** 按钮；
- 用于快速区分「数据缺口」和「规则/写法问题」。

**结构化候选（用于继续加规则）**

- `chrome.storage.local` 里保存本页的 `rphkDiagCandidates` / `rphkDiagPage`；
- 每条记录：`text`、`data-testid`、`class`、父链前 3 层 `parents`、`reason`；
- 小窗 **复制诊断 JSON** 按钮会复制整段 `{ page, missedNames, candidates }`；
- `reason` 包括：`blacklist`、`type-hint-mismatch`、`context-protection`、`no-entry`，
  以及 `skipped:footer / search-widget / news-link / homepage-news / news-page / owner / weather`；
- 同一页按 reason 分组限量记录，避免被 footer/搜索建议等刷满（跳过类每类 30、其他每类 80，总上限 300）。

## 简繁切换

所有 `hkjc` 词条同时存了 `hk`（繁体，马会原用字）和 `cn`（简体）两个版本。
简体由 **OpenCC** 的 `TSCharacters.txt` / `TSPhrases.txt` 在构建时转换生成，不依赖运行库。
扩展默认显示**简体中文**；popup 里可切到繁體。

## 重新构建词典

在 `E:\worksub2` 下：

```
python hkjc_fetch_year.py 2024   # 年度拉取（每天一次，venueCode 为空返回当天所有转播赛马日）
python hkjc_fetch_year.py 2025
python hkjc_fetch_year.py 2026
python fetch_entries.py 2023 2024 2025 2026   # 抓 racingnews 报名表（缓存到 news_cache/）
python hkjc2026_build.py         # 汇总、繁简转换、生成 dict.js，并自动调用 validate_build.js 校验
```

中间数据在 `E:\worksub2\hkjc2024\`、`hkjc2025\`、`hkjc2026\`（每天一个 YYYY-MM-DD.json），
OpenCC 表在 `E:\worksub2\opencc\`；合并后的 JSON 在 `E:\worksub2\hkjc_all\dictionary.json`。

## 已知限制

- **覆盖只到 2024–2026 年**：更早/更晚的赛事需重新构建（把年份加进 `YEARS`）。
- 只匹配 `racingpost.com`；其他站点需自行在 `manifest.json` 的 `matches` 里添加。
- 只替换**整名**、长词条优先，没有模糊匹配（避免「短名抢先命中」）。
- 同一英文名跨年若指向不同马：默认取出现最多的中文，并按页面上的产地码 `(IRE)/(JPN)` 区分
  （如 `Los Angeles`：IRE=南加名城、JPN=洛杉磯）。
- 只改页面文本节点，不改数据；不联网、不抓取、不发送任何数据。
- 关闭开关会还原文本，但不会回滚关闭后新加载的内容。

## 许可证

本项目代码以 **GNU General Public License v3.0（GPL-3.0）** 发布，详见仓库根目录的 [LICENSE](../LICENSE)。

词典数据中的 HKJC 官方中文译名、赛事名和赛马资料来自 HKJC 公开页面，相关权利归原权利人所有。GPL-3.0 仅适用于本项目代码，不代表 HKJC 对本项目或词典数据的授权，也不改变这些数据的权利归属。
