# 问题驿站 FeedbackDepot 开发交接

**交接更新** 2026-12-17（北京时间）

**当前应用版本** `0.3.0`，Windows 本地交付已验收

**历史 Git 基线** GitHub `main` · `a442510c3002f5b19b523421cc8477d011490d5e` · 应用 `0.2.3`

- **已确认**：仓库源码、配置、提交记录或用户明确反馈支持的事实。历史运行结果注明来源。
- **历史计划**：此前 PRD、设计或讨论提出的方案。是否进入开发以最新决策为准。
- **待核验**：当前能访问的材料不足以确认的事项。

## 1. 项目基本信息

| 项目 | 交接内容 |
| --- | --- |
| 名称 | 问题驿站 FeedbackDepot，早期产品名为 FeedbackHub。 |
| 项目目标 | 给软件用户统一的反馈入口，让开发者按软件项目收集、查看和使用反馈。 |
| 核心价值 | 当前产品集中接收文字、截图和日志，保留问题上下文，减少收集和整理时间。用户明确的长期方向是用 AI 从反馈中发现可追溯的产品改进机会。 |
| 目标用户 | 首批面向维护 Windows 桌面软件的独立开发者和小团队。软件用户是反馈提交者。 |
| 产品定位 | 独立 Web 反馈工具。不同软件可各有项目和专属反馈链接，用户也可以从公共目录查找软件。 |
| 已实现范围 | 开发者账户、项目链接、匿名提交和回执、后台列表与详情、项目隔离、CSV 与原始附件下载。0.3.0 增加版本上下文、筛选、人工问题组和排查说明。 |
| PRD V1.0 的历史目标 | 先跑通最小反馈闭环，保留扩展能力。完整目标覆盖「用户提交 → 开发者查看 → AI 分析 → 产品改进建议」。历史方案还列出搜索与状态管理。 |

产品目标采用用户在 PRD 讨论中明确确认的三项决策。已读的 `design.md` 自述为 PRD V1.0 的首个开发里程碑。本次可以核对相关聊天摘录、设计与部署附件，未取得完整 PRD 正文或 Projects 的全部项目指令。当前提供的项目指令将会话置于 FeedBackHub 项目上下文中。[最小闭环设计](https://chatgpt.com/library?file_id=libfile_3bb11e358e3881919826e6d92fd173bd&account_id=personal)

## 2. 产品需求

### 2.1 已实现（0.3.0）

| 功能 | 当前行为 |
| --- | --- |
| 开发者账户 | 邮箱注册、会话登录与退出，允许同一开发者拥有多个项目。 |
| 项目管理 | 创建项目、取得专属反馈链接、查看并切换自己拥有的项目。 |
| 公开入口 | 首页有「我是用户」「我是开发者」两个入口。用户可按软件名称从公开目录查找项目，也可直接打开反馈链接。提交无需注册。 |
| 反馈提交 | 类型和标题必填，正文和附件至少提供一项，邮箱选填。保存成功返回反馈编号。 |
| 附件 | 支持 PNG、JPEG、UTF-8 的 LOG/TXT。每条最多 3 个，每个最多 2 MB，multipart 请求上限 7 MB。服务端校验文件内容，原始字节写入 MySQL。 |
| 开发者后台 | 分页查看本项目反馈，查看详情、状态与回执编号。在详情中可查看选填的联系方式和下载原始附件。 |
| 版本化反馈 | 分享链接可预填版本和渠道，提交者可修改，并可填写系统环境和复现步骤。后台支持按版本及未提供版本筛选。 |
| 人工问题组 | 所有者可创建、编辑、加入及移出问题组。组内显示成员及版本，可回溯原始反馈和附件并复制排查说明。 |
| 导出与隔离 | 按项目导出全部反馈 CSV，列序与编码保持兼容。项目所有权约束覆盖列表、详情、CSV、附件和问题组。 |

[仓库说明](README.md) · [反馈模块源码](src/main/java/com/feedbackhub/feedback)

### 2.2 未实现功能与历史规划

| 事项 | 当前状态与历史规划 |
| --- | --- |
| AI 分类、聚类、摘要与建议 | 当前源码未实现模型调用、AI 任务和分析页面。历史设计提出先保存原始反馈，再异步分析，记录失败并让洞察回链原始反馈。模型与实现范围待定。 |
| 后台反馈全文搜索 | 当前支持项目切换、反馈分页和按版本筛选。公开目录按软件名称搜索。反馈内容全文搜索和其他筛选是后续候选。 |
| 状态管理 | 库中已有 `PENDING`、`PROCESSING`、`COMPLETED`、`REJECTED`。新反馈默认为 `PENDING`，页面能显示状态，当前无状态更新入口。 |
| 项目管理扩展 | 库中有 `ACTIVE` 和 `INACTIVE`，公开接口仅返回启用项目。当前无项目编辑、停用、删除或成员协作入口。 |
| 公开试用准备 | 页面已有 AI 使用与敏感信息提醒。正式隐私说明、业务限流、删除与基础审计列在早期方案中，当前无公开部署或验收记录。 |
| React、插件与 SDK | React / TypeScript 是早期方案。插件、SDK 可以作为远期扩展讨论，当前已定范围是 Web。 |

### 2.3 已确定的产品决策

1. 目标市场为独立开发者和小型软件团队，反馈入口采用 Web 网站。
2. 先跑通最小闭环并保留扩展能力，产品方向是用 AI 从反馈中发现改进机会。
3. 正式改名为 FeedbackDepot。品牌更名和 GitHub README 更新沿用 `0.2.3`。继续兼容已有 `feedbackhub` 库、应用账号和数据。
4. 0.3.0 先验证版本归并和证据回溯的试点价值。实际付费意愿、外部试点与服务器部署方案待核验。 [市场调研](docs/MARKET_RESEARCH.md) · [PRD](docs/PRD.md) · [技术设计](docs/TECHNICAL_DESIGN_0.3.0.md)

## 3. 技术架构

### 3.1 当前实现

| 层或模块 | 实现与入口 |
| --- | --- |
| 构建 | Java 21，仓库推荐 Maven 3.9。Spring Boot `3.5.16`，使用 `spring-boot-maven-plugin` 打包。Maven 坐标 `com.feedbackhub:feedbackdepot:0.3.0`。 |
| Web 后端 | Spring Boot 单体，启动类 `src/main/java/com/feedbackhub/FeedbackDepotApplication.java`。使用 Spring MVC、Validation、Spring Security 和 JDBC。 |
| 前端 | `src/main/resources/static/` 下的 `index.html`、`app.css`、`app.js` 与后端同源部署，调用 `/api/v1`。公开 URL 形如 `/#/feedback/{slug}`。 |
| `auth/` | `AccountService`、`AuthController`、`SecurityConfiguration`。邮箱注册、BCrypt 密码哈希、表单登录、会话 Cookie 和 CSRF。 |
| `project/` | `ProjectController`、`ProjectService`。创建项目、生成唯一公开标识、列出启用项目、校验项目归属。 |
| `feedback/` | `FeedbackController`、`FeedbackService`、`AttachmentUpload`、`FeedbackCsv`。校验提交，事务内写入反馈与附件，生成 UUID 回执，支持版本筛选、分页、详情、附件和 CSV。 |
| `IssueGroupController`、`IssueGroupService` | 项目内人工分组。事务锁定反馈行并判断归属，重复加入幂等，争用其他组时返回 `409`。 |
| 数据访问 | MySQL 8.4、MySQL Connector/J、Spring `JdbcClient`、Flyway MySQL。`src/main/resources/application.yml` 配置数据源与应用端口。启动时应用待执行的迁移，JDBC 默认设置 UTC 会话。 |

[构建配置](pom.xml) · [Java 源码](src/main/java/com/feedbackhub) · [资源配置](src/main/resources)

### 3.2 数据库与 Flyway

| 迁移 | 已实现结构 |
| --- | --- |
| `V1__init_feedbackhub.sql` | 建立 `users`、`projects`、`feedbacks`。`users.email` 唯一，`projects.owner_id` 关联用户且 `slug` 唯一，`feedbacks.project_id` 关联项目且 `receipt_id` 唯一。反馈保存类别、标题、正文、可选邮箱、状态和时间，按项目、时间和 ID 建索引。 |
| `V2__feedback_attachments.sql` | 建立 `feedback_attachments`，含 `feedback_id`、`file_name`、`byte_size`、`file_data`。附件原文为 `MEDIUMBLOB`，外键对反馈删除配置级联。 |
| `V3__allow_attachment_only_feedback.sql` | 允许正文为空字符串，保留最多 5,000 字的库端约束。业务层要求正文或附件至少有一项。 |
| `V4__feedback_release_context.sql` | 给反馈增加四个可空的版本上下文字段和版本筛选索引。 |
| `V5__create_feedback_issue_groups.sql` | 建立 `feedback_issue_groups`，包含项目、标题、排查备注和创建时间。 |
| `V6__link_feedback_issue_groups.sql` | 给反馈增加可空的 `issue_group_id` 与索引，用组合外键校验问题组和反馈同属一个项目。 |

用户与项目、项目与反馈、反馈与附件均为一对多。一个问题组可包含同项目多条反馈，一条反馈最多归入一个问题组。历史反馈的新增上下文字段和分组关联默认为空。 [迁移目录](src/main/resources/db/migration)

### 3.3 当前 API

下表路径统一以 `/api/v1` 开头。写入请求从 `/auth/csrf` 取回头名称与令牌，再携带同一会话 Cookie 发送请求，包括匿名提交。管理端未登录返回 `401`，访问其他账户的项目或对应反馈资源返回 `404`。

| 方法 | 路径 | 行为 |
| --- | --- | --- |
| GET | `/auth/csrf` | 获取 CSRF 请求头名称及令牌。 |
| POST | `/auth/register` | JSON `email`、`password`，成功 `201`。 |
| POST | `/auth/login`、`/auth/logout` | 登录用表单编码 `email`、`password`，退出用 POST，成功均为 `204`。 |
| GET、POST | `/projects` | 列出或创建自己的项目。创建用 JSON `name`、`description`，成功 `201`。 |
| GET | `/public/projects`、`/public/projects/{slug}` | 获取已启用项目目录或指定项目的名称与描述。 |
| POST | `/public/projects/{slug}/feedbacks` | 接受 JSON 或 `multipart/form-data`，字段为 `category`、`title`、`content`、`contactEmail`，可附 `softwareVersion`、`releaseChannel`、`systemEnvironment`、`reproductionSteps`，multipart 可追加 `attachments`，成功 `201` 并返回 `receiptId`。 |
| GET | `/projects/{projectId}/feedbacks` | 项目反馈按时间和 ID 倒序分页。`page` 从 0 开始，`size` 默认 20、范围 1–100。`versionMode` 支持 `all`、`missing`、`exact`，精确筛选传 `version`。 |
| GET | `/projects/{projectId}/feedbacks/versions` | 列出当前项目已填写的版本。 |
| GET | `/projects/{projectId}/feedbacks/{feedbackId}` | 反馈详情，含选填联系方式、附件元数据、版本上下文和可空问题组 ID。 |
| GET | `/projects/{projectId}/feedbacks/{feedbackId}/attachments/{attachmentId}` | 下载原始附件。 |
| GET | `/projects/{projectId}/feedbacks/export` | 下载全项目 UTF-8 CSV（带 BOM），列为编号、类型、标题、详细说明、联系邮箱、状态和提交时间（UTC）。 |
| GET、POST | `/projects/{projectId}/issue-groups` | 分页列出问题组，或原子创建问题组并加入指定反馈。 |
| GET、PUT | `/projects/{projectId}/issue-groups/{groupId}` | 读取成员与涉及版本，或更新标题和排查备注。 |
| PUT、DELETE | `/projects/{projectId}/issue-groups/{groupId}/members/{feedbackId}` | 加入或移出同项目反馈。其他归属冲突返回 `409`。 |

[项目控制器](src/main/java/com/feedbackhub/project/ProjectController.java) · [反馈控制器](src/main/java/com/feedbackhub/feedback/FeedbackController.java)

## 4. 当前开发进度

| 时间（北京时间） | 进展及依据 |
| --- | --- |
| 2026-12-03 起 | 基础版本 `0.1.0` 已形成注册、创建项目、公开提交、回执及后台读取闭环，见早期 README。 |
| 2026-12-04 | 用户确认 Windows 服务 `MySQL84` 为 `RUNNING`，查询返回 `8.4.x`。历史 Windows 手册记录 Java `24.0.2` 和应用 `0.2.0`。 |
| 2026-12-07 | 用户确认双击启动正常。历史交付记录报告 `0.2.3` 在真实 MySQL 上验证了启动、新反馈提交与旧数据读取，并覆盖基本查看和下载流程。原始运行日志未取得。 |
| 2026-12-07 21:10 / 22:05 / 22:14 | GitHub 依次导入 `0.2.3` 源码和启动器、加入真实后台预览、澄清品牌和 MySQL 命名。最新提交只改了 README。 |
| 2026-12-10 | 只读核对 `0.2.3` 的源码、配置、迁移和启动器，并查到历史 Windows ZIP 交付件。 |
| 2026-12-16 | 完成 0.3.0 版本链接、版本筛选、人工归并和复制排查说明。当前发布准备产物见第 6 节。 |
| 2026-12-17 | 完成公开提交页、真实文件拖放、后台反馈详情抽屉、图片和日志预览，以及项目和问题组管理界面。Chrome 已覆盖 1440 px 桌面和 390 px 模拟窄屏。 |

### 0.3.0 本地发布验收

- **12 月 17 日最终 Windows 包。** 用 JDK 21.0.13.1 和 Maven 3.9.11 重新构建。ZIP、解压 JAR 以及 JAR 内的 `app.js`、`app.css` 均完成 SHA-256 比对。用解压目录的 `Start-FeedbackDepot.cmd -DbPort 43319 -DbUser release_test -Port 41919` 启动。独立 MySQL 8.4.13 空库成功应用 V1–V6，`scripts/smoke.py` 通过。
- **最终包浏览器回归。** Chrome 实测复制带版本和发布渠道的分享链接，匿名仅附件提交，按版本筛选，预览 PNG 和 UTF-8 日志，加入问题组，复制排查说明并移出。剪贴板与预览文本在统一换行后逐字一致。移出后原反馈编号、版本、发布渠道和两份附件仍可读取，附件与上传文件逐字节一致。返回收件箱仍保留版本筛选。验收日志位于 `target/final-release-20261217-214245/acceptance.log`。
- 12 月 16 日的交付候选包用 JDK 21.0.13.1 与 Maven 3.9.11 构建。解压所得 JAR 与当时的构建产物 SHA-256 一致。用包内 CMD 交互输入临时测试库密码，运行日志显示 0.3.0。
- 独立 MySQL 8.4.13 空库执行 V1–V6。用原版 0.2.3 生成 V1–V3 样本，备份恢复后先用旧 JAR 验证恢复，再用 0.3.0 应用 V4–V6。旧回执和详情可读，附件与 CSV 逐字节一致，升级后旧格式继续可写。独立的 V4 样本升级到 V6 也通过。
- 包内 CMD 启动实例通过仓库 `scripts/smoke.py`，并补测 PNG 和 UTF-8 日志原件、附件数量与大小、非法文件校验及 CSV 转义。
- Chrome 覆盖旧链接、版本表单、跨页筛选、问题组创建与编辑、加入、移出、证据回溯、复制和剪贴板受限回退。独立库另测跨项目与跨账户隔离、组合外键、并发创建与加入及事务回滚。
- 当前 Flyway 在 MySQL 8.4 上输出兼容性提示。本次实测新库、旧库迁移和应用回归通过。

### 已知问题和待核验项

- **连接端口。** Windows 启动器默认使用 `3306`，直接从应用配置启动默认使用 `3307`。历史上排查过 MySQL `1045`、找不到数据库与 `8080` 占用。当前机器是否仍有这些问题待复现。
- **类别显示兼容。** API 和库支持 `BUG`、`FEATURE_REQUEST`、`SUGGESTION`、`OTHER`。当前界面与 CSV 把后三类合并显示为「功能需求或建议」。若需要按原始类别分别呈现，先确认要求，再用历史数据验证。
- **测试覆盖。** 仓库冒烟脚本覆盖基础 JSON/API 和隔离。版本上下文、附件、CSV、问题组、并发和迁移由独立库回归覆盖。本地结果参见本节的发布验收记录，远端 CI 待核验。
- **公开试点。** 部署入口、HTTPS、限流、隐私说明和用户数据治理待确认。真实业务旧库升级应先用备份副本演练。

[早期上传 README](https://chatgpt.com/library?file_id=libfile_392679159b5081919be93d129ee19cde&account_id=personal) · [Windows 操作手册](https://chatgpt.com/library?file_id=libfile_68c72f8ab24c8191b353586b0d4ec5a1&account_id=personal) · [0.2.3 Windows 交付包](https://chatgpt.com/library?file_id=libfile_d65c4d41156c8191bb766843772b250b&account_id=personal) · [提交记录](https://github.com/erialemma125-dev/FeedbackDepot/commits/main/)

## 5. Windows 开发环境

### 5.1 检查工具与数据库

在包含 `pom.xml` 的仓库根目录打开 PowerShell。构建优先使用 JDK 21，通过 `mvn -version` 同时检查 Maven 和实际使用的 JDK。Windows 启动器接受 Java 21 或更高版本。

```powershell
java -version
mvn -version
Get-Service MySQL84
Test-NetConnection 127.0.0.1 -Port 3306
```

历史本机配置为 `MySQL84` 服务，配置文件 `D:/ProgramData/MySQL/MySQL Server 8.4/my.ini`，数据目录 `D:/ProgramData/MySQL/MySQL Server 8.4/Data`。新电脑的路径和服务名以实际安装为准。已有数据时沿用确认过的库、账号，升级前备份。用项目账号直连检查密码和库访问权限。

```powershell
& 'C:/Program Files/MySQL/MySQL Server 8.4/bin/mysql.exe' --no-defaults --protocol=TCP -h 127.0.0.1 -P 3306 -u feedbackhub -p -D feedbackhub
```

仅在确认是全新本机开发库时，使用管理员登录 MySQL 后按仓库 README 执行一次性配置。保存在本机的随机密码用于启动应用。

```sql
CREATE DATABASE feedbackhub CHARACTER SET utf8mb4;
CREATE USER 'feedbackhub'@'localhost' IDENTIFIED BY RANDOM PASSWORD;
GRANT ALL PRIVILEGES ON feedbackhub.* TO 'feedbackhub'@'localhost';
```

### 5.2 构建与启动

```powershell
mvn package
Copy-Item ./target/feedbackdepot-0.3.0.jar ./
./Start-FeedbackDepot.cmd
```

启动器目录需有且仅有一个 `feedbackdepot-*.jar`。按提示输入 MySQL 项目账号密码。看到 `Started FeedbackDepotApplication` 后访问窗口显示的地址，默认 `http://127.0.0.1:8080`，占用时尝试 `8081`。也可用 `./Start-FeedbackDepot.cmd -Port 8082` 指定网页端口。`Ctrl+C` 停止应用。若使用 Windows ZIP，解压后可直接使用交付件中的 JAR 与启动器。

| 运行方式 | 连接与端口 |
| --- | --- |
| Windows 启动器 | `-DbPort` 默认 `3306`，`-DbUser` 默认 `feedbackhub`，库名 `feedbackhub`，网页绑定 `127.0.0.1`。 |
| `mvn spring-boot:run` 或直接运行 JAR | 用 `FEEDBACKHUB_JDBC_URL`、`FEEDBACKHUB_DB_USER`、`FEEDBACKHUB_DB_PASSWORD` 设置连接。默认连接 `127.0.0.1:3307/feedbackhub`。本机安装版把 JDBC 端口显式设为 `3306`。`FEEDBACKHUB_BIND` 和 `FEEDBACKHUB_PORT` 控制网页绑定与端口。 |
| Docker Compose | `compose.yaml` 使用 MySQL 8.4，先设置 `FEEDBACKHUB_DB_PASSWORD`，再执行 `docker compose up -d mysql`。映射宿主机 `127.0.0.1:3307` 到容器 `3306`。搭配 Windows 启动器时加 `-DbPort 3307`。 |

本机安装 MySQL 的流程可直接工作，无需 Docker。若未来采用网站部署，MySQL 由服务器端应用访问，最终用户通过浏览器打开网址。服务器、域名、HTTPS、备份和公开试用条件尚待确认。[Windows 启动器](Start-FeedbackDepot.ps1)

### 5.3 测试方法

1. `mvn package` 验证构建，启动后检查数据库连接、Flyway 日志及实际网页端口。
2. 使用 Python 3，指向运行在专用测试库上的实例。脚本会创建两个随机账号、三个项目和样例反馈，覆盖认证、CSRF、提交校验、回执、分页和项目隔离。URL 按实际网页端口调整。

   ```powershell
   python scripts/smoke.py http://127.0.0.1:8080
   ```

3. 手动覆盖附件和 CSV。注册开发者、创建项目，在无痕窗口搜索软件并提交带截图或 UTF-8 日志的反馈，再提交一条仅有附件的反馈（仍填写类型与标题）。检查回执、后台详情、原件和 CSV，重启后复查数据，另用第二个开发者账号验证跨账户读取失败。
4. 覆盖版本化链接、精确和无版本筛选、分页回退、问题组创建与移出、回溯原始反馈、排查说明和跨项目及并发争用。并发归入不同组预期一个成功、另一个返回 `409`。
5. 在旧库备份副本上验证 V4–V6 升级，保留迁移日志，对比回执、附件和 CSV。演练回退时使用旧 JAR 和升版前的备份副本。

[API 冒烟脚本](scripts/smoke.py)

### 5.4 Windows 交付打包

1. 同步 README 和更新说明，用 JDK 21 运行 `mvn package`。
2. 在新的暂存目录创建 `FeedbackDepot-0.3.0`。将构建好的 JAR、README、两个 Windows 启动脚本，以及 `docs/RELEASE_NOTES_0.3.0.md` 和 README 引用的图片按相对路径复制进去。
3. 用 `Compress-Archive` 压缩整个版本目录，用 `Get-FileHash -Algorithm SHA256` 生成同名 `.sha256` 校验文件。将 ZIP 解压到另一个目录，比对解压 JAR 与 Maven 产物的 SHA-256。
4. 用解压目录中的 CMD 指定独立 MySQL 实例和网页端口。通过仓库冒烟脚本及浏览器用户流程后，将验收过的 ZIP 与校验文件一并放入 `target/release/`。

## 6. GitHub 与版本管理

| 项目 | 核验结果 |
| --- | --- |
| 正式仓库 | `erialemma125-dev/FeedbackDepot`，GitHub 元数据为公开仓库。旧 `FeedbackHub` 仓库由用户确认已删除。 |
| 远端默认分支 | `main`，此次可见分支列表仅返回 `main`。 |
| 历史 `main` 基线 | `a442510c3002f5b19b523421cc8477d011490d5e`，澄清品牌与 MySQL 命名。 |
| 代码导入提交 | `b3bfb5e6da42cbda47f54289d379b35d928a60f2`，导入 `0.2.3` 源码和 Windows 启动器。 |
| 本地开发分支 | `main` 工作树。0.3.0 的修改和发布产物在本地准备。 |
| 版本口径 | `pom.xml`、README 和更新说明统一为 `0.3.0`。Git 提交、标签、推送及 GitHub Release 留待单独授权。 |
| 本地产物 | `target/feedbackdepot-0.3.0.jar`、`target/release/FeedbackDepot-0.3.0-windows.zip` 及同目录的 SHA-256 校验文件。 [更新说明](docs/RELEASE_NOTES_0.3.0.md) |
| 最终 ZIP SHA-256 | `53315d1be368302305e008b08ed4d6858b66c69da724817d3078974469c47832` |
| 最终 JAR SHA-256 | `83b5d81894f384fe2eba765cd770058688c706749cb878dd326fbcf41811d0b3` |

在已有克隆或新的 Codex 工作树中先查看 `git remote -v`、`git status --short --branch` 和 `git rev-parse HEAD`。按任务做小步提交，交付时记录分支、提交及验证结果，发布或升版以用户确认的范围为准。[正式仓库](https://github.com/erialemma125-dev/FeedbackDepot) · [交接基线](https://github.com/erialemma125-dev/FeedbackDepot/commit/a442510c3002f5b19b523421cc8477d011490d5e)

## 7. 后续开发路线

以下为 0.3.0 后续候选，按试点结果和用户确认排期。

| 优先级 | 候选任务 | 验收标准 |
| --- | --- | --- |
| P0 | 验证受邀试点。 | 记录按版本整理问题的耗时、误归并与追问次数。正式启用前用真实数据备份副本演练迁移。 |
| P1 | 用测试数据验证 AI 洞察价值。 | 在确认实验范围后，用同一项目的一组重复及不同主题反馈试验分类、摘要和改进建议。每条建议关联原始反馈。若集成进应用，模拟分析失败时原始反馈与回执仍成功，失败状态可追踪。 |
| P2 候选 | 反馈全文搜索、扩展筛选或状态更新。 | 根据试用反馈选择一项。搜索仅返回授权项目数据，覆盖空结果与分页。若实现状态更新，明确允许的状态变化，验证持久化与跨账户隔离。 |
| 公开试用前 | 验证服务器部署和数据治理。 | 确认部署环境，浏览器跨设备可用，验证项目隔离、限流、隐私说明、删除、审计及备份恢复方式。 |

AI 模型、是否处理附件、试用样本、服务器和发布形式待决定。

## 8. Codex 工作要求

1. 使用中文沟通。必要时附常用英文术语和中文解释，例如 `smoke test`（冒烟测试）。
2. 小步迭代。修改前说明目的、涉及模块、影响与验证方式。范围发生变化时先说明影响。
3. 先读实际仓库、README、配置和适用的 `AGENTS.md`，确认分支与工作树状态，保留用户已有改动。
4. 保持现有架构、已交付功能和旧数据兼容。重大架构或公开接口变更、删除功能须由用户确认。
5. 修改后执行与变更匹配的构建、自动化测试和手动验证，报告命令、通过项、失败项及未执行项。
6. 数据库变更前说明受影响的表、已有数据、迁移、备份与恢复方式。Flyway 使用新增版本迁移并验证新库和旧库升级。数据库密码保留在本机受控配置中。
7. 未经用户批准，禁止删除数据库或项目数据、清理持久卷、重置 Flyway 历史、删除仓库或分支、强制推送等破坏性操作。
8. 以用户最新明确决策确定产品范围，以当前源码和可复现结果确认实现。把历史设想、待核验事项和已批准任务分别记录。
