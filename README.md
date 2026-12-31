# Racing Post 港译显示

一个 Edge/Chrome MV3 扩展：浏览 Racing Post 时，将页面上的马名、骑师、练马师、场地、赛事名和部分界面文案替换为香港赛马会（HKJC）官方中文译名，并支持时间 +8、隐藏广告/推广区块、首页/新闻区处理等功能。

当前版本：`0.7.1`

> **下载方式**：本仓库已经包含完整港译词典。点击右上角 **Code → Download ZIP** 下载整个项目并解压即可；只下载 `content.js` 等单个文件会缺少词典，无法汉化。

## 快速开始（edge）

1. 打开 管理拓展 edge://extensions/
2. 打开左下角 开发人员模式
3. 点击「加载解压缩的扩展」
4. 选择解压后的 `rp-hk-extension/` 文件夹
5. 打开 [racingpost.com](https://www.racingpost.com/)，点击工具栏扩展图标调整功能

## 快速开始（chrome）

1. 打开 `chrome://extensions/`
2. 打开右上角「开发者模式」
3. 点击「加载未打包的扩展程序」
4. 选择解压后的 `rp-hk-extension/` 文件夹
5. 打开 [racingpost.com](https://www.racingpost.com/)，点击工具栏扩展图标调整功能

> 详细功能、诊断、还原清理、词典来源和已知限制见 [rp-hk-extension/README.md](rp-hk-extension/README.md)。

## 目录结构

```text
.
├─ rp-hk-extension/          # 可直接加载的扩展
│  ├─ manifest.json
│  ├─ content.js             # 主要翻译/净化/诊断逻辑
│  ├─ quicknav.js            # 右上角 sky / rtv / itv 切台小窗
│  ├─ popup.html / popup.js  # 设置小窗与诊断复制按钮
│  ├─ dict_terms.js          # 术语包（约 3KB，所有页面加载）
│  ├─ dict_full.json         # 完整词典 JSON（赛马页按需加载）
│  ├─ dict.js                # 完整词典 JS（测试/构建用）
│  ├─ dict_stats.js          # 构建统计
│  ├─ icons/                 # 扩展图标
│  └─ README.md              # 扩展详细文档
├─ fixtures/                 # 真实页面片段夹具（racecards/homepage/news/login/diagnostics/profile_tabs/profile_form/horse_profile/local_hk/braze_modal/course_times）
├─ test_content_run.js       # 基础翻译与规则测试
├─ test_fixtures.js          # 89 个 Domino 真实 DOM 夹具测试
├─ test_diagnostics.js       # 结构化诊断候选测试
├─ test_logout.js
├─ test_login_always.js
├─ test_terms_only.js
├─ validate_build.js         # CSS selector/terms 冲突/同名冲突校验
├─ hkjc_all/
│  └─ dictionary.json        # 完整词典源文件（可读格式，扩展实际用 rp-hk-extension/dict_full.json）
├─ hkjc2026_build.py         # HKJC 词典构建脚本（需要外部 HKJC 原始数据）
├─ package.json              # 测试依赖与脚本（domino）
└─ .gitignore
```

## 测试

需要 Node.js 和已在 `package.json` 声明的 `domino`：

```bash
npm install
npm test
```

`npm test` 会依次运行基础测试、登录/术语包测试、fixtures 测试、诊断测试和构建校验。

## 数据说明

- 直接下载本仓库 ZIP 就包含扩展和完整词典，不需要另外下载词典文件；但必须保留 `rp-hk-extension/` 下的 `dict_terms.js`、`dict_full.json`（以及 `manifest.json`、`content.js`）才能汉化。
- `rp-hk-extension/dict_full.json` 是扩展实际加载的完整词典（约 4 MB，45,732 条）；`dict.js` 是测试/构建用版本。
- `hkjc_all/dictionary.json` 是完整词典的可读源文件，内容与 `dict_full.json` 一致，便于查阅和备份。
- `hkjc2026_build.py` 需要本机已有的 HKJC 原始数据目录、OpenCC 表和若干中间 JSON 才能重新构建，仓库不包含这些大数据文件；
  脚本里仍保留本地工作区的绝对路径，换机器运行前需改成你的数据目录。
- `node_modules/` 不提交，运行测试前执行 `npm install` 安装 `domino`。
- 本仓库包含右上角 `sky / rtv / itv` 快速切台小窗及对应站点权限。


## 其他说明
- 仓库拥有者并不懂任何开发，本插件纯为ai制作
- 关于港译词典，主要来自HKJC的GraphQL出赛表数据、HKJC Racing News报名表、HKJC2004年马场中英文对照表、wpstud马场中英文对照表等等
- 关于切换东八区功能：采用了类似日本三十小时制的计时制，因为如果直接暴力进位会导致有些美国比赛出现奇怪的时间
- 关于右上那个快速切台小窗：那是个盗播台链接而且直播流锁最高质量无法调整，流量少的不建议通过这个看比赛
- 有中文搜索功能但不是很好用，不太建议使用
- 以及如果你对这个插件有优化建议可以找qq1295535600 让我去给ai许愿

## 许可证

本项目代码以 **GNU General Public License v3.0（GPL-3.0）** 发布，详见 [LICENSE](LICENSE)。

Copyright (C) 2026 paylania

词典数据中的 HKJC 官方中文译名、赛事名和赛马资料来自 HKJC 公开页面，相关权利归原权利人所有。

GPL-3.0 仅适用于本项目代码，不代表 HKJC 对本项目或词典数据的授权，也不改变这些数据的权利归属。
