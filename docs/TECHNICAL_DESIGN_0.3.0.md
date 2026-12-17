# FeedbackDepot 0.3.0 技术设计

| 项目 | 内容 |
| --- | --- |
| 状态 | 设计评审稿 |
| 日期 | 2026 年 12 月 16 日 |
| 实现基线 | 0.2.3，Java 21、Spring Boot、JdbcClient、MySQL 8.4、Flyway、同源静态前端 |
| 范围 | PRD 的 FR-01 至 FR-04，覆盖版本反馈、项目内人工归并及排查说明 |
| 依据 | [PRD](PRD.md) · [市场调研](MARKET_RESEARCH.md) · [开发交接](../DEVELOPMENT_HANDOFF.md) |

## 1. 实现结构

继续使用 `/api/v1`、Spring Security 会话与 CSRF、现有项目所有者权限。公开页面读取项目名称和描述，用户提交反馈。后台负责筛选、问题组和证据回溯。

- 在现有 `FeedbackController`、`FeedbackService` 中扩展提交、列表和详情，保留事务内同时写入反馈与附件的行为。CSV 导出继续使用独立查询和现有列。
- 在反馈模块内增加问题组控制器和服务，复用 `ProjectService.requireOwner`，让分组事务集中管理。问题组通过反馈表上的一个可空外键关联成员，每条反馈最多对应一个组。
- 延续 `index.html`、`app.js`、`app.css` 及 Hash 路由，复用现有请求、错误提示和页面渲染机制。排查说明在浏览器内根据授权接口返回的数据生成。

[反馈控制器](../src/main/java/com/feedbackhub/feedback/FeedbackController.java) · [反馈服务](../src/main/java/com/feedbackhub/feedback/FeedbackService.java) · [前端路由](../src/main/resources/static/app.js)

## 2. 页面流程

| 入口 | 操作与页面结果 |
| --- | --- |
| 开发者项目后台 `/#admin/{projectId}` | 项目所有者填写可选软件版本和发布渠道，复制分享链接。保留现有通用链接和公开目录入口。使用 `URLSearchParams` 将预填值放在 Hash 内的查询段，如 `/#/feedback/{slug}?version=v1.4.0-beta.2&channel=BETA`。 |
| 公开表单 `/#/feedback/{slug}` | 前端先分离 Hash 路径和查询段，再请求原有公开项目接口。合法的版本和渠道值用于预填，用户可修改或清空。表单包含系统环境、复现步骤和手动上传附件。提交时发送表单实际值，成功后显示原有 UUID 回执。 |
| 反馈列表 `/#admin/{projectId}/page/{page}` | 提供「全部版本」「未提供版本」和具体版本。用 `?versionMode=missing` 或 `?versionMode=exact&version=1.4.0` 保存状态。改变筛选回到第 0 页，翻页保留筛选，切换项目清空筛选及页码。列表显示版本和「下载全部反馈 CSV」。 |
| 反馈详情 `/#admin/{projectId}/detail/{feedbackId}` | 显示四项上下文、原有字段及附件。详情 URL 带列表来源的页码和筛选参数，使返回列表可恢复状态。显示当前问题组，未归组时允许创建或加入。已归组时提供查看问题组和移出操作。 |
| 问题组列表 `/#admin/{projectId}/groups` | 在当前项目内分页展示组标题、成员数和已知版本。后台切换项目后重新加载该项目数据。 |
| 问题组详情 `/#admin/{projectId}/groups/{groupId}` | 编辑组标题与排查备注，查看成员列表和涉及版本，打开任一成员的原始详情。移出后刷新成员数与版本集合。空组显示 0 条并可继续接收反馈。 |
| 排查说明预览 | 从问题组详情打开可选择的纯文本预览。使用当前站点的绝对 URL、组标题、成员数、已知版本、排查备注、每条反馈的回执和授权详情链接。无备注时填「待补充复现线索」。用户点击复制时尝试 Clipboard API，失败后保留可手动选择的文本。 |

深链接路径及旧分页路由继续有效。新增路由须校验标识符，用户提交的文字用文本节点或现有转义函数渲染。已有的渲染序号校验继续用于切换项目或筛选后丢弃过期响应。分组冲突时提示刷新并重新读取详情。复制模板只读取指定字段，人工填写的排查备注会原样进入复制文本。

## 3. 接口设计

下文统一省略 `/api/v1`。项目管理接口前缀统一为 `/projects/{projectId}`。浏览器的写入请求沿用 `GET /auth/csrf` 返回的请求头和同一会话 Cookie，包括匿名提交、`PUT`、`DELETE`。前端将现有 `post` 的 CSRF 逻辑扩展至这些写入方法。

### 3.1 提交、筛选和详情

| 接口 | 契约 |
| --- | --- |
| `POST /public/projects/{slug}/feedbacks` | JSON 和 multipart 同时增加四项可选字段 `softwareVersion`、`releaseChannel`、`systemEnvironment`、`reproductionSteps`。multipart 继续使用 `attachments`。成功返回 `201` 和原有 `{receiptId}`。 |
| `GET /projects/{projectId}/feedbacks` | 在原有 `page`（从 0 开始）、`size`（默认 20，范围 1–100）上增加 `versionMode`。缺省或 `all` 表示全部，`missing` 匹配数据库空值，`exact` 要求非空 `version`。其余组合中出现 `version` 或模式非法时返回 `400`。响应仍为 `{items,page,size,hasNext}`，摘要增加 `softwareVersion`。 |
| `GET /projects/{projectId}/feedbacks/versions` | 返回当前项目全部非空去重版本 `{versions:[...]}`，使用数据库的二进制排序。前端追加「全部版本」和「未提供版本」。 |
| `GET /projects/{projectId}/feedbacks/{feedbackId}` | 保留现有扁平详情和 `attachments`，补充四项上下文字段及可空 `issueGroupId`。 |
| 原 CSV、附件下载接口 | 既有 URL、响应头和下载格式继续有效。CSV 按整个项目导出，仍是原有七列及顺序，不读取列表的筛选条件。 |

JSON 和 multipart 共用规范化及校验。可选文本去首尾空白，空白值记为 `NULL`，按 Unicode 码点计长度，上限分别为版本 64、系统环境 200、复现步骤 2,000。版本保留大小写及原有拼写，按规范化后的全文精确匹配。发布渠道只接受 `STABLE`、`BETA`、`OTHER` 或空值。客户端仅忽略无效的链接预填值，实际请求中的非法字段返回带字段名的 `400`，整笔反馈及附件无写入。复现步骤是补充字段，现有「正文或附件至少一项」仍适用。附件继续限制为 3 个、每个 2 MB、请求 7 MB，并沿用格式检查。

列表先应用项目、归属和版本条件，再按 `created_at DESC, id DESC` 取 `size + 1` 条判断 `hasNext`。使用参数化 JDBC 查询。现有无版本筛选路径和导出过滤条件保持独立。

### 3.2 问题组接口

以下路径接在 `/projects/{projectId}` 后。开发者只能在同一所属项目内操作问题组及反馈。

| 方法和路径 | 请求和响应 |
| --- | --- |
| `GET /issue-groups?page=0&size=20` | `200`，返回 `{items,page,size,hasNext}`。项目内按组 ID 倒序。每项含 `id`、`title`、`feedbackCount`、`affectedVersions`。 |
| `POST /issue-groups` | 请求 `{title,triageNotes,feedbackId}`，在一个事务中创建新组并把指定反馈加入。成功返回 `201` 和新组详情。 |
| `GET /issue-groups/{groupId}` | `200`，返回上述摘要、`triageNotes` 及 `members`。成员含 `id`、`title`、`receiptId`、`softwareVersion`、`createdAt`，按反馈提交时间与 ID 倒序。 |
| `PUT /issue-groups/{groupId}` | 请求 `{title,triageNotes}`，保存组信息，返回 `204`。成员不随组信息保存而变化。 |
| `PUT /issue-groups/{groupId}/members/{feedbackId}` | 加入未归组反馈。首次加入或已在该组均返回 `204`，已在同项目其他组返回 `409`。 |
| `DELETE /issue-groups/{groupId}/members/{feedbackId}` | 移出该组的反馈。存在于该组时清空归属并返回 `204`，当前未归组时返回 `204`，当前在其他组时返回 `409` 且保留其实际归属。 |

组标题去首尾空白后必填，最长 120 个码点。排查备注选填，最长 2,000 个码点。问题组摘要用当前成员计算数量及已知版本，版本去重，缺省版本只在成员行显示。组列表先分页取组，再批量查询本页各组的统计维度，避免逐组查询。详情一次返回成员摘要供浏览及复制，查询不读取反馈正文、邮箱或附件字节。试点前用高成员数样本核验响应大小与耗时，若超出约定预算，将详情成员分页与文本导出单独评审。

**错误语义**。未登录读取管理接口返回 `401`。写入缺失或无效 CSRF 时，Spring Security 可先返回 `403`。经认证后访问不存在、非本项目或非本人所有项目的资源统一返回 `404`。校验错误 `400`，归组冲突 `409`，分别使用 Problem Details 的 `detail`、`fieldErrors` 或稳定冲突码 `FEEDBACK_ALREADY_GROUPED`。前端原有通用错误提示仍可处理其他错误。 [现有安全配置](../src/main/java/com/feedbackhub/auth/SecurityConfiguration.java)

### 3.3 写入与并发

创建组、加入和移出均在服务层事务中执行。先验证项目所有权，按 `project_id` 和资源 ID 核对目标，再按 `project_id` 和 `feedback_id` 对反馈行执行 `SELECT … FOR UPDATE`。取得锁后读取当前归属并决定操作。

- 未归组才允许创建新组并关联。插入组和更新反馈一同提交，任何一步失败均回滚。创建响应丢失时，重试收到冲突后刷新反馈详情即可找到已创建的组。
- 同组重复加入走幂等分支。两个不同组并发认领同一反馈时，后获锁的请求读取已提交归属并返回 `409`。移出只清除请求指定组的归属。
- 创建、修改标题及成员写入均按项目约束。数据库组合外键再校验同项目，防止应用层遗漏归属条件造成跨项目关联。

## 4. 数据库与 Flyway

保留已发布 V1–V3 及其校验和。沿用现有 `BIGINT UNSIGNED` 主键类型、InnoDB、`utf8mb4` 和 UTC 时间约定。新增迁移各用一条主要 DDL，便于从迁移日志定位执行进度。MySQL 原子 DDL 以单条语句为单位，升级流程按每个迁移版本核验。 [当前迁移](../src/main/resources/db/migration) · [MySQL 8.4 原子 DDL](https://dev.mysql.com/doc/refman/8.4/en/atomic-ddl.html)

| 建议迁移 | 结构变化 |
| --- | --- |
| `V4__feedback_release_context.sql` | 一次 `ALTER TABLE feedbacks` 添加可空的 `software_version VARCHAR(64)`、`release_channel VARCHAR(16)`、`system_environment VARCHAR(200)`、`reproduction_steps VARCHAR(2000)`。加入渠道取值约束，版本列使用 `utf8mb4_0900_bin`，匹配大小写敏感并避免填充空格影响比较。新增索引 `(project_id, software_version, created_at, id)`，原项目时间索引继续服务未筛选列表和 CSV。 [MySQL 字符集与排序规则](https://dev.mysql.com/doc/refman/8.4/en/charset-unicode-sets.html) |
| `V5__create_feedback_issue_groups.sql` | 建立 `feedback_issue_groups`，列为 `id BIGINT UNSIGNED AUTO_INCREMENT` 主键、`project_id BIGINT UNSIGNED NOT NULL`、`title VARCHAR(120) NOT NULL`、可空 `triage_notes VARCHAR(2000)` 及 `created_at DATETIME(6)`。加 `UNIQUE(project_id, id)` 作为组合外键目标并支持项目内分页。项目外键指向 `projects(id)`。 |
| `V6__link_feedback_issue_groups.sql` | 一次 `ALTER TABLE feedbacks` 新增可空 `issue_group_id BIGINT UNSIGNED` 及索引 `(project_id, issue_group_id, created_at, id)`。组合外键 `(project_id, issue_group_id)` 指向 `feedback_issue_groups(project_id, id)`，删除采用限制语义。空值代表未归组。 [MySQL 外键约束](https://dev.mysql.com/doc/refman/8.4/en/create-table-foreign-keys.html) |

版本筛选和问题组读取使用专用投影。现有贯穿详情、导出的 Java record 若增加字段，必须同步调整被映射的查询，或保留独立导出投影，以免列与构造参数不匹配。组内成员数与版本集合直接查询反馈表，避免单独写入聚合结果或后续补偿。使用有代表性的旧库副本运行 `EXPLAIN`，记录新增索引及外键迁移耗时。

## 5. 旧数据兼容与升级流程

1. **升级准备**。在受控窗口停止写入并备份库与旧版 JAR。先在备份副本验证恢复，记录 Flyway V1–V3 状态、关键表行数、抽样 UUID 回执及附件下载散列值。另建空库验证从 V1 到 V6 的完整顺序。
2. **应用迁移**。用 0.3.0 在副本运行 Flyway，确认各版本分别成功并校验结构。旧记录新增的上下文和归属字段都为 `NULL`，页面显示为未提供或未归组。通过原有项目链接和旧版请求格式提交一次反馈，并将一条历史记录加入新组确认兼容。
3. **升级核对**。对比既有项目、账号、反馈正文、回执、状态、邮箱、附件字节及 CSV 输出。重启后复查新增属性、问题组和组成员。应用版本与迁移版本均写入试点记录。
4. **恢复演练**。迁移失败时根据 Flyway 日志和实际表结构确定已应用版本，暂停发布并从验证过的备份恢复到独立库。试点若已产生新写入，先保全升级后数据库和差异记录，再决定恢复和补录方式。旧 JAR 直连含 V4–V6 历史的库需要单独验证，默认恢复路径是旧 JAR 配合 V3 备份副本。

## 6. 测试方案与放行

现有 `scripts/smoke.py` 在专用测试库运行，用于回归认证、校验、基础 JSON 提交、分页和项目归属。新增用例优先放入 API 集成测试或扩展该脚本。并发及约束用例使用 MySQL 8.4，剪贴板和路由行为用浏览器验证。 [现有冒烟脚本](../scripts/smoke.py)

| 对应验收 | 层级 | 必查场景 |
| --- | --- | --- |
| AC-01 至 AC-03 | API、浏览器 | 无痕访问版本链接、改写后纯附件提交、同一字段经 JSON 与 multipart 持久化一致。验证空值、64/200/2,000 字符边界、非法渠道、特殊字符的 URL 往返、旧链接与旧请求、无效预填，以及校验失败时反馈和附件均无新增。 |
| AC-04 至 AC-06 | API、浏览器 | 同版本 21 条，另有其他版本和空版本，检查两页、倒序和同时间戳下的 ID 顺序。验证大小写或前缀不同的版本，筛选恢复、跨项目选项隔离、全量 CSV，与 0.2.3 的列序和中文、引号、换行兼容。 |
| AC-07 至 AC-09 | API、MySQL | 建组、同组重复加入、不同组并发加入、交叉项目拒绝、最后一条成员移出、重启仍可回溯。并发测试用两个独立会话同时提交，验证一方 `204`、另一方 `409`，数据库只保留一个归属。模拟建组后更新失败，验证整笔事务回滚。 |
| AC-10 至 AC-11 | 浏览器、API | 检查复制内容的中文、换行、版本和链接。校验模板省略邮箱和原始正文。验证无权限的会话不能打开详情或下载附件，浏览器拒绝剪贴板时可手动复制。 |
| 发布兼容 | 构建、数据库、回归 | `mvn package`、空库迁移、旧库备份副本升级和恢复演练、Windows 启动及重启、冒烟脚本通过。双账户与匿名会话分别覆盖问题组读写、反馈详情、导出与附件。拒绝缺少 CSRF 的写入。 |

外部受邀试点前完成 HTTPS、附件用途与删除联系渠道说明，并部署匿名提交限流。建议由受控入口对匿名反馈 POST 按客户端和项目设置额度，超限返回 `429`，把请求体上限与应用的 7 MB 配置对齐。部署环境、限流阈值和高成员数组的响应预算在试点前按实际规模确认。正式放行以 PRD 的 11 条验收通过、迁移与恢复记录齐全、旧入口及所有权回归通过为准。

**建议实施顺序**。先完成 V4 与匿名提交及筛选，验证早期数据和 CSV。再上 V5–V6 和分组事务，通过并发测试后实现问题组 UI 与复制预览。最后用独立 MySQL 测试库完成端到端验收。
