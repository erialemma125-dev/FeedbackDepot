# FeedbackDepot 市场调研报告

**调研日期**　2026 年 12 月 16 日

**项目基线**　FeedbackDepot 0.2.3

**调研方法**　查阅厂商官网、帮助文档、定价页和公开客户案例，对照项目交接文档与现有功能。结论来自公开资料，客户购买意愿须通过访谈和付费试点验证。

## 结论与建议定位

**建议先服务维护桌面软件的独立开发者与小团队。** 用户点开一个链接，免注册提交截图、日志和问题描述。开发者按版本查看重复问题，从处理建议直接回到原始反馈和附件，确认下一步该复现、补问、修复还是持续观察。首轮建议招募仍通过群聊或邮件接收问题、已经能提供日志文件的 Windows 软件团队。是否扩展到命令行工具、插件和移动应用，取决于试点中的需求。

0.2.3 已有项目链接、免注册提交、截图及文本日志上传、反馈回执、后台列表与详情、原件下载和 CSV 导出。版本维度、相似问题归并、带证据的行动建议和付费能力是候选开发项。 [项目 README](../README.md) · [开发交接](../DEVELOPMENT_HANDOFF.md)

## 1. 市场上有没有类似产品？

有。对 FeedbackDepot 而言，现有供给主要覆盖三类任务。

| 用户要完成的任务 | 代表产品 | 对 FeedbackDepot 的影响 |
| --- | --- | --- |
| 收集需求、投票和公布进展 | Canny、Featurebase、UserJot、Fider | 专属链接、公开反馈入口和需求归并都已有成熟做法。 [Canny](https://canny.io/about) · [Featurebase](https://www.featurebase.app/customer-feedback) · [UserJot](https://feedback.userjot.com/help/articles/plans-and-pricing-guide) · [Fider](https://github.com/getfider/fider) |
| 让开发者拿到可诊断的问题报告 | Userback、Usersnap | 截图、标注、录屏与技术上下文已有成熟方案。Userback 还可通过组件采集控制台日志和网络请求。 [Userback 诊断文档](https://support.userback.io/en/articles/5209170-developer-tools-console-logs-and-network-requests) · [Usersnap 视觉反馈](https://usersnap.com/visual-feedback) |
| 将大量反馈转成产品决策 | Productboard、Canny、Featurebase | AI 提取、主题整理、原始反馈关联，以及路线图衔接已有供给。 [Productboard 洞察文档](https://support.productboard.com/hc/en-us/articles/10071375851155-Review-an-item-s-insights) · [Canny Autopilot](https://help.canny.io/en/articles/8202451-autopilot) · [Featurebase 反馈入口](https://feedback.featurebase.app/en/help/articles/3768903-feedback-portal-overview) |

## 2. 相关竞争对手是谁？

- **最直接的竞品是 Userback 和 Usersnap。** 它们与 FeedbackDepot 都解决「用户说有问题，开发者需要上下文」的任务。Userback 的组件支持附件和多种反馈类型，另有可通过链接访问的 Ideas Portal。试点应实测这类工具接收桌面软件截图和已有日志的步骤，并比较开发者交付修复任务所需的时间。 [Userback 组件](https://support.userback.io/en/articles/10660327-create-and-edit-your-feedback-widget) · [Userback Ideas Portal](https://support.userback.io/en/articles/17212091-getting-started-with-your-ideas-portal) · [Usersnap 截图帮助](https://help.usersnap.com/docs/feedback-with-a-screenshot)
- **Canny、Featurebase、UserJot 和 Fider 争夺同一个反馈入口。** 如果团队优先收集需求和经营公开路线图，这几款产品都有现成方案。UserJot 已提供游客发帖和按工作区固定计费，Fider 已提供自托管选项。 [Canny 产品介绍](https://canny.io/about) · [Featurebase 反馈方式](https://help.featurebase.app/en/help/articles/0523094-ways-to-collect-feedback) · [UserJot 套餐](https://feedback.userjot.com/help/articles/plans-and-pricing-guide) · [Fider 仓库](https://github.com/getfider/fider)
- **Productboard 是分析端标杆，群聊、邮箱和通用表单是实际替代方案。** 小团队通常可以沿用手头渠道，换工具的价值要体现在减少追问、去重和整理。通用表单已能提供公开链接。以 Microsoft Forms 为例，文件上传题受组织内答题设置限制。试点需要记录客户实际使用的渠道，核验中文市场产品的采用和付费情况。 [Productboard Spark](https://support.productboard.com/hc/en-us/articles/44571897288723-Productboard-Spark) · [Microsoft Forms 公开答题](https://support.microsoft.com/en-gb/forms/choose-who-can-fill-out-a-form-or-quiz) · [Microsoft Forms 文件上传](https://support.microsoft.com/en-us/forms/add-questions-that-allow-for-file-uploads-in-microsoft-forms)

## 3. 用户最多的三个产品是什么？它们有什么特征？

**市场实际用户数前三待核验。** 公开材料没有提供同一时期、同一市场范围、同一定义下的活跃用户数。厂商披露的团队数、公司数及付费客户数也无法换算为终端反馈者人数。下表选取三个有公开采用规模、分别覆盖诊断、产品决策和反馈管理的重点标杆，按披露数字的量级列示。数字均来自厂商材料。

| 重点标杆 | 可核验的公开采用信息 | 典型特征及参考价值 |
| --- | --- | --- |
| Userback | 厂商案例材料称服务 20,000+ 软件团队。活跃和付费口径待核验。 [厂商案例](https://userback.io/wp-content/uploads/2024/09/v2-Userback-success-story-5centsCDN.pdf#page=4) | 视觉反馈、截图标注、录屏、日志与网络请求。适合对照反馈能否转成可复现问题。其 Team 套餐官网列示按年计费折合 39 美元/月，按月计费 49 美元/月。 [诊断文档](https://support.userback.io/en/articles/5209170-developer-tools-console-logs-and-network-requests) · [定价](https://userback.io/pricing/) |
| Productboard | 厂商产品指南称 6,000+ 公司使用。当前活跃和付费口径待核验。 [厂商指南](https://www.productboard.com/wp-content/uploads/2024/01/AI-Product-Framework-Guide.pdf#page=13) | 多来源反馈、原始洞察关联、规划优先级与路线图。Spark 提供反馈分析与机会识别。适合对照建议如何回溯证据。 [洞察文档](https://support.productboard.com/hc/en-us/articles/10071375851155-Review-an-item-s-insights) · [Spark 功能](https://support.productboard.com/hc/en-us/articles/48438638045459-Spark-pricing-and-billing-FAQ) |
| Canny | 厂商 ReadMe 案例页面展示 2,500+ 团队。当前活跃和付费口径待核验。 [厂商案例](https://canny.io/case-studies/readme) | Portal 提交与投票，Autopilot 从其他渠道提取反馈和识别重复需求，并支持规划与进展发布。官方免费档含 25 名被追踪用户。 [Autopilot](https://help.canny.io/en/articles/8202451-autopilot) · [定价](https://canny.io/pricing) |

Featurebase 官网另披露 1,600+ 客户，覆盖其客服与产品套件。该数字也无法推算反馈模块的活跃用户数。 [Featurebase 官网](https://www.featurebase.app/)

## 4. 我们能做什么他们做不了的？

目前没有公开证据能证明某项候选功能是竞品无法实现的。**最值得验证的差异，是用一个低摩擦的工作流，把桌面软件外部用户已有的文件变成可追溯、可处理的版本问题。** 竞争优势用实际操作耗时和证据完整性衡量。

| 建议优先级 | 候选能力 | 对开发者的价值与验证方式 |
| --- | --- | --- |
| P0 | **免集成的版本反馈。** 复用项目链接，允许预填软件版本和发布渠道，表单提供可选的系统环境与复现步骤，沿用匿名提交和手动上传原件。 | 小团队能把同一个入口放到软件菜单、下载页或社群。用同一个桌面问题与 Userback、UserJot 及团队原有渠道对照，记录所需设置、用户步骤和有效报告比例。 |
| P1 | **按版本整理疑似重复故障。** 结合错误码、去敏日志片段与描述提出合并建议。每组显示原始回执、涉及版本、日志证据和仍缺少的信息。开发者确认后归并，支持撤销。 | 开发者可识别升级后集中出现的故障，核对相似但成因不同的问题。先做规则辅助，比较是否有必要引入模型。未经团队选择，试点仅使用去敏样本进行分析。 |
| P1 | **把问题组转成可处理的修复任务。** 输出已知条件、待确认事项、最短复现线索和原始证据链接，由开发者确认后复制到现有任务工具。 | 验证整理和交接是否更快，以及接手者是否仍需反复追问。先做一键复制，按试点实际工具选集成。 |

单独提供截图、AI 摘要、免注册或自托管容易被现有能力覆盖。可以用一个真实案例验证完整链路。用户提交带截图和日志的导出失败报告后，开发者看到同版本的相关报告及其共同错误码，核对原件，再把复现线索交给负责修复的人。对照竞品的准确操作路径、计划权限和耗时仍待实测。 [Userback 附件与截图](https://support.userback.io/en/articles/10660327-create-and-edit-your-feedback-widget) · [Canny 去重](https://help.canny.io/en/articles/12634403-canny-ideas-faq) · [UserJot 游客发帖](https://feedback.userjot.com/help/articles/plans-and-pricing-guide)

## 5. 卖点与付费意愿

**建议主卖点是「少问一次日志，更快确认哪个版本出了什么问题」。** 首批购买对象是自己接收反馈、自己排查问题、定期发布版本的独立开发者或小团队负责人。低频反馈场景可以继续用群聊或邮箱，优先找发布后会出现集中问题、每周都要整理反馈的团队。

| 付费假设 | 客户可能购买的结果 | 验证方法 |
| --- | --- | --- |
| 托管版按工作区订阅 | 不用维护服务，长期保留多个项目的原始附件，可以统一搜索、按版本整理并迁出数据。 | 在试点结束时提供明确报价和可付费续用的入口，记录客户愿为托管、附件历史还是整理能力付费。 |
| 高级版本分析 | 发布后更快发现重复故障，能把带证据的问题交给开发者，减少沟通轮次。 | 先让团队试用规则和人工整理，比较相同反馈样本的处理时间以及误合并率，再给出带分析能力的报价。 |
| 自托管支持或部署服务 | 日志和截图留在团队控制的环境，团队能得到升级、备份和恢复支持。 | 先确认客户的数据要求与服务预算，评估一次部署和长期支持成本。Fider 已有自托管选择，客户购买动机需要落到具体交付与服务。 [Fider](https://github.com/getfider/fider) |

建议保留一个可直接试用的基础入口，测试按工作区报价，明确附件容量和分析用量。可先试探 **39 元与 79 元/月** 两个价位，作为报价实验，依据实际托管、附件存储、分析和支持成本调整。Userback 的免费档和 UserJot 的固定工作区价都是用户可选方案。**FeedbackDepot 的可接受价格、购买比例和成本待核验，当前没有成交证据。** [Userback 套餐](https://userback.io/pricing/) · [UserJot 套餐](https://feedback.userjot.com/help/articles/plans-and-pricing-guide)

## 建议如何决定下一阶段开发

1. **获取真实场景。** 访谈 6–8 位符合目标的开发者，请他们展示最近一次发布如何收集、补问、归并和转交反馈。记录每周反馈量、处理耗时、已有工具支出和日志存放限制。
2. **先试基础入口，再试版本归并。** 招募 3 个团队试用两周。用相同类型的反馈对照原有渠道，记录有效报告比例、每条追问次数、每组反馈处理用时和误合并。样本不足时延长验证或缩小结论。
3. **用续费决定投入。** 建议将「至少 2 个试点团队继续使用、至少 1 个按明确报价付费、整理耗时中位数下降至少 30%」作为首轮推进信号。这些是试点目标。若客户主要为免运维和附件留存付费，优先打磨托管和数据迁出。若版本归并显著减少排查时间，再投入自动化分析。
