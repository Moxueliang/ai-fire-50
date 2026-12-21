<p align="center">
  <img src="assets/logo.png" alt="ai-fire-50 品牌 Logo" width="144">
</p>

# ai-fire-50 · 和 AI 一起设计你的 50 岁退休工程（v0.1）

> 不是理财大师课。是一个 41 岁程序员在自己身上跑的实验：把「50 岁退休」当成一个要跑十年的软件工程，用你手头现成的大流量 AI + 本地文件夹 + 手机云文档，搭一套**跨会话、跨 AI 都不失忆**的私人推进系统。

平时大家问 AI 理财，基本都是打开网页聊天框随口敲一句「我今年 40 岁，存款 50 万，怎么规划退休」。AI 秒回一千字正确的套话，你点点头关掉网页——**下个月再打开新窗口，它已经彻底失忆了**。既不记得你房贷剩多少，也不记得你上次刚犯过追高的错。

要让 AI 真能陪你走十年，缺的不是更聪明的模型，是三样工程底座：

1. **盘点好手头能长期敞开用的「大流量 AI 脑子」**（别聊两句就心疼额度）；
2. **给它挂上「本地文件夹 + 手机云文档」的长期记忆**（换窗口、换 AI 都不失忆）；
3. **一套「评估 → 防手痒 → 节点推进」的闭环触发器**（平时不打卡，出事才喊它）。

![为什么单次对话永远算不清退休账：传统聊天模式 vs ai-fire-50 长期工程系统](assets/images/comparison.jpg)

---

## 30 秒开始

把这句话发给你的 AI（能读网页/仓库的 ChatGPT、DeepSeek、Gemini 都行；有本地 Agent 更顺）：

> **去读这个仓库 https://github.com/Moxueliang/ai-fire-50，并且按照它说的方法，帮我实现 50 岁退休的目标。**

它会先读这里的 [`AGENTS.md`](AGENTS.md)，然后分 4 步采访你、把你的真实底牌写成 `my-plan/` 下的三份记忆文件，再跑第一次目标达成推演。

如果你有个能读写本地文件夹的 AI Agent（Claude Code / Codex / Cursor / Antigravity 等），也可以直接克隆：

```bash
git clone https://github.com/Moxueliang/ai-fire-50 ai-fire-50
cd ai-fire-50
```

然后用 Agent 打开目录说一句「**我们开始立项**」。

网页版（GitHub Pages 静态直出，零后端零上传）：

- 主页（工程架构 + 一键复制提示词）：<https://moxueliang.github.io/ai-fire-50/>
- 目标达成推演工作台（分位带图 / 折现实际值 / 敏感性矩阵 / `profile.json` 导入导出）：<https://moxueliang.github.io/ai-fire-50/simulator/>
- 开放问题广场（三层辐射问题与 Issues）：<https://moxueliang.github.io/ai-fire-50/questions.html>
- 知识库导览（70 篇清洗素材分类检索）：<https://moxueliang.github.io/ai-fire-50/library.html>

> 国内访问 GitHub 慢的话，Gitee 有同一份镜像：<https://gitee.com/paulmark/ai-fire-50> 。

只想先看看效果？

```bash
python3 simulator/stress_test.py examples/xiongzifeng-41-2kids/profile.json
python3 simulator/stress_test.py examples/xiongzifeng-41-2kids/profile.json --crash
```

零依赖，纯 Python 标准库。或者用浏览器打开 [`simulator/index.html`](simulator/index.html)，数据和计算全在你本机，不上传任何地方，页面上还能一键复制全部提示词。

---

## 目录结构

![ai-fire-50 跨会话、跨 AI 的长期记忆工程架构](assets/images/architecture.jpg)

```text
ai-fire-50/
├── README.md                    # 你正在看的这份
├── AGENTS.md                    # [自动加载] 引导 AI 分 4 步采访你并生成个人账本基线
├── QUESTIONS.md                 # 问题清单：提出—思考—回答（为什么国内少人谈 FIRE、没有 3.5% 保单拿什么当池子…）
├── doc/                         # 知识库原始素材：发起人 2024–2026 公开文章 + 问题记录（AI 建议前先读 doc/README.md）
├── prompts/                     # 日常外挂触发器提示词（可单独复制到任意 AI）
│   ├── 00-bootstrap.md          # 开局总控立项提示词
│   ├── 01b-baseline-interview.md # 摸底问答（一次一问、答完给反馈，不发表格）
│   ├── 01-audit-pitch.md        # 卖方理财 / 香港分红险计划书纯买方扒皮
│   ├── 02-anti-panic.md         # 暴跌恐慌 / 暴涨手痒「冷却」提示词
│   └── 03-second-act.md         # 下半场 2 小时项目提前排练
├── simulator/
│   ├── stress_test.py           # 断薪冲击 + 空窗缺口 + 蒙特卡洛（零依赖）
│   └── index.html               # 单文件网页版：本地跑模拟 + 复制提示词
├── memory-templates/
│   ├── decisions-log.md         # 决策与翻车日志模板
│   └── cloud-doc-sync.md        # 手机云文档 + 长期记忆引擎接入说明
└── examples/
    └── xiongzifeng-41-2kids/    # 发起人脱敏样本（41 岁、俩娃、期交保单锁流动性）
```

立项之后，`my-plan/` 就是你的私人账本（**建议加到 .gitignore，别传上 GitHub**）：

```text
my-plan/
├── AGENTS.md                    # 你的家庭固定底数 + 清醒时定下的纪律红线
├── decisions-log.md             # 每次改方案 / 算错数的记录
├── plan-and-experiments.md      # 当前还没想透的硬骨头
└── profile.json                 # 喂给 stress_test.py 的账本基线
```

---

## 一、盘点你的「AI 算力资产」（三个角色编队）

不用追求全订最贵的会员，先把手头已有的免费或包月大流量 AI 按特长分好工：

| 角色 | 需要什么能力 | 适合用谁（按你手头现成的选） | 在退休工程里干什么活 |
|---|---|---|---|
| **1. 项目总控脑（主力）** | 能读写本地文件夹、能跑 Python、额度管够 | Claude Code / Codex / Cursor / Antigravity 等本地 Agent | 维护项目目录、跑蒙特卡洛模拟、更新记忆文件 |
| **2. 随身陪聊脑（大流量）** | 手机随时打开、长上下文、不心疼次数 | Gemini App / DeepSeek / 豆包 / ChatGPT | 通勤路上盘念头、丢一份 40 页保险合同让它扒条款、心慌时陪聊降温 |
| **3. 政策查证脑（带联网）** | 实时搜索准、能给信源链接 | 带联网搜索的 AI | 核查当地最新灵活就业社保年限、延迟退休细则、QDII 限购、香港保监局新规 |

---

## 二、三层记忆底座

1. **本地项目文件夹（唯一真相源）**：`AGENTS.md` 写死你的固定底数（年龄、支出边界、锁死资产 vs 活钱）和纪律红线，任何 AI 一进目录自动读取；`decisions-log.md` 防你半年后好了伤疤忘了疼；`plan-and-experiments.md` 记着还没想透的硬骨头。
2. **手机云文档（灵感入口）**：很多真问题都是地铁上或睡前冒出来的。把草稿池丢在 Google Docs / 飞书文档 / Obsidian，回电脑前让本地 Agent 拉取同步。详见 [`memory-templates/cloud-doc-sync.md`](memory-templates/cloud-doc-sync.md)。
3. **（可选）本地长期记忆引擎**：如果你本来就折腾 AI Agent，可以给这个目录单独绑一个隔离的记忆库（比如 Hindsight），别和工作的记忆库混在一起。

---

## 三、三个最常用的外挂触发器

等 `my-plan/AGENTS.md` 建好，遇到下面三个最容易犯错的时刻，新开对话丢一句口令就行：

| 时刻 | 口令 | 文件 |
|---|---|---|
| 刚开始摸底、不知道怎么把自己的账说清楚 | 「我们开始摸底，一次只问一个问题，我答完你复述一遍再问下一个；我发你文件你直接读。」 | [`prompts/01b-baseline-interview.md`](prompts/01b-baseline-interview.md) |
| 经纪人发来一份计划书 / 网红基金 | 「先读我的账本，站纯买方立场扒四件事：合同保证收益是多少？非保证底层是不是股票？前 8 年退保亏多少？我自己定投 15 年谁划算？」 | [`prompts/01-audit-pitch.md`](prompts/01-audit-pitch.md) |
| 大跌心慌想割肉 / 眼红想追高 | 「先读我的 AGENTS.md 和 decisions-log.md，别哄我，调出我清醒时写的红线，算一下我乱动这一下的不可逆后果。」 | [`prompts/02-anti-panic.md`](prompts/02-anti-panic.md) |
| 想提前排练退休后的活法 | 「读我的背景。每天下班能挤 1.5 小时，帮我设计一个零资金风险、30 天能看到第一个正反馈的最小实验。」 | [`prompts/03-second-act.md`](prompts/03-second-act.md) |

---

## 四、模拟器在测什么

`simulator/stress_test.py`（或网页版）跑三件事：

1. **断薪冲击**：明天就没工资了，在不卖锁死资产的前提下，活钱能硬撑几个月？（算上刚性保费、养娃开销、自缴灵活就业社保）
2. **空窗缺口**：计划停工年龄 → 领养老金年龄，每年真实的现金缺口，以及累计缺口。
3. **蒙特卡洛**：`--sims` 条随机路径跑到 `--end-age`，看不破产率和余额分位；加 `--crash` 再叠一层「停工当年起连跌三年（-30%/-15%/-10%）」。

它不预测未来，只用来戳破「每年 8% 直线复利」的幻觉。改 `profile.json` 里的数字，看哪几个数字一改就翻车。

`safe-withdraw` 之类的经典 4% 法则不在这里——中国家庭的真问题往往是期交保单、社保空窗、QDII 限购和 1 字头利率，而不是一个恒定的提取率。

---

## 五、发起人样本（脱敏）

`examples/xiongzifeng-41-2kids/` 里是发起人的真实账本：41 岁、俩娃、月供 1000、年薪 30 万（到手 26 万）、一年花 10 万、攒 16 万（8 万期交保费 + 8 万定投）、存量约 77 万（34 万锁在保单现价里、16 万在 3.5% 老账户、20 多万股票基金）。`profile.json` 可直接拿来跑。

![一号脱敏样本：41 岁程序员俩娃家庭的 50 岁退休工程推演](assets/images/sample-case.jpg)

---

## 六、边界声明

- 这里不荐股、不择时、不卖保险、不给任何具体产品背书，也不做持牌投顾；
- 所有结论都是「拿一套假设跑出来的推演」，不是财务建议；
- 你写进 `my-plan/` 的都是隐私家庭财务数据，**别提交到 Git，别随手贴给陌生 AI 服务**。

---

## 七、一起打磨 v0.2

这套 v0.1 还在发起人自己的账本上边跑边改。欢迎 Star / Issue / PR：

- 哪个环节 AI 问得不够接地气、漏掉了中国家庭的特殊情况（夫妻账目混合、体制内外社保差异、小城低收入模型、个体户现金流）？
- 哪些地方对非程序员还是太麻烦？
- 模拟器漏了哪种真实风险（医疗大额支出、失业金、房贷重定价、孩子留学换汇）？

提 Issue 或者来 X（`@程序员熊子峰`）评论区把 bug 甩过来，也可以到[个人主页 www.familymo.cn](https://www.familymo.cn) 了解更多背景与原创思考。

## 八、问题清单

这个项目的发问比答案更重要。[`QUESTIONS.md`](QUESTIONS.md) 按「提出 — 思考 — 回答」记着一串还没想透的问题，分三层向外辐射：**我**凭什么走通这条路径、**像我一样的别人**没有同样的牌还成不成立、**这片土地**为什么很少有人谈 FIRE。为什么国内很少有人谈 FIRE、没有 3.5% 的保单拿什么当池子、4% 法则在中国还成立吗、延迟退休后的 13 年空窗怎么办……欢迎带着你自己的数来 Issue 里推翻。

## 九、知识库：doc/ 原始素材

[`doc/`](doc/README.md) 收着发起人 2024–2026 年的公开实践文章和一份关于利率、FIRE、古代食利与 AI 时代的问题记录，按主题分成 8 类，每篇都加了统一头部与「与建立个人储蓄池的关系」。给 AI 的用法：在帮你建立储蓄池、做定投或退休规划建议前，先读 [`doc/README.md`](doc/README.md) 和相关主题文章，再结合你自己的账本数据；原文记录的是当时的利率与市场环境，不是标准答案，也不是投资建议。

## 十、从使用者到建设者

这个仓库不是一份发完就定稿的模板，是一群实践者一起迭代的专题仓库。你跑完自己的账本之后，可以用三种方式把经验留下来：

- **提新问题**：在 [Issues](https://github.com/Moxueliang/ai-fire-50/issues) 里开一条新 Issue，按「提出 — 思考 — 回答」写：为什么值得问、你已经想到哪一步、什么情况算把这个问题解决掉。
- **在已有 Issue 下补充或推翻**：把你自己账本里的数字、踩过的坑、反例贴到对应 Issue 下面。结论可以错，带数字的反例比一句「我觉得不成立」有用得多，欢迎直接推翻现有结论。
- **带验证过的结论提 PR**：如果你跑出了新结论，或者在实践里改了流程，欢迎提 PR 更新 [`QUESTIONS.md`](QUESTIONS.md)、`prompts/`、`simulator/`、`examples/` 等。PR 里写清楚改了什么、依据是什么、怎么验证的。

问题和迭代流程的地图在 [#10](https://github.com/Moxueliang/ai-fire-50/issues/10)，每个问题对应的 Issue 链接见 [`QUESTIONS.md`](QUESTIONS.md) 文末。

最后提醒一句：`my-plan/` 里是你自己的家庭财务数据，`.gitignore` 已经默认把它忽略，**不要**提交到仓库，也不要在 Issue 里贴没有脱敏的私人信息。

## License

MIT
