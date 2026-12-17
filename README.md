# FeedbackDepot 问题驿站

FeedbackDepot 帮助独立开发者和小团队集中收集软件反馈。软件用户无需注册即可提交文字、截图或日志。开发者可按软件版本筛选反馈、将重复故障归入问题组、回看原始证据并复制排查说明。

当前版本为 **0.3.0**。以下步骤以 Windows 上直接安装的 MySQL 为例。 [下载 Windows 启动包](https://github.com/erialemma125-dev/FeedbackDepot/releases/tag/v0.3.0) · [0.3.0 更新说明](docs/RELEASE_NOTES_0.3.0.md)

## 界面预览

### 开发者反馈收件箱

按软件版本筛选反馈，在同一页查看相关问题组和涉及版本。

![FeedbackDepot 0.3.0 反馈收件箱，按 1.8.2 筛选，右侧显示 PNG 导出问题组](docs/images/developer-dashboard-0.3.0.png)

### 用户提交页

用户通过分享链接打开表单，可以提交说明、截图或日志。

![FeedbackDepot 0.3.0 公开提交页，显示预填版本和附件拖放区](docs/images/public-feedback-0.3.0.png)

截图来自实际运行的 0.3.0，使用演示数据。

## 1. 准备运行环境

| 需要安装 | 用途 |
| --- | --- |
| [JDK 21](https://adoptium.net/temurin/releases?version=21) | 运行应用。源码构建也使用 JDK 21 |
| [MySQL 8.4](https://dev.mysql.com/downloads/mysql/) | 保存账号、项目、反馈、附件和问题组 |
| [Maven 3.9](https://maven.apache.org/install.html) | 仅从源码构建时需要 |

使用 Windows 启动包时，先用 PowerShell 运行 `Get-FileHash .\FeedbackDepot-0.3.0-windows.zip -Algorithm SHA256`，核对 ZIP 的哈希与同目录 `.sha256` 文件中记录的值，再解压到新目录。源码构建请在包含 `pom.xml` 的目录运行 `java -version` 和 `mvn -version`，确认实际使用 JDK 21。

## 2. 配置 MySQL

Windows 启动脚本默认使用数据库和账号 `feedbackhub`。

**从 0.2.3 升级时**，先停止旧应用，备份现有数据库和旧版 JAR。在数据库备份副本上演练升级后，再用 0.3.0 连接现有库和账号。Flyway 在启动时应用尚未执行的迁移。需要回退时，使用旧版 JAR 与升版前的数据库备份副本，并先保全升级后的任何新写入。

**首次安装时**，确认 MySQL 正在运行并监听 `3306`。在 PowerShell 用 MySQL 管理员账号登录。安装目录不同时，请按实际路径替换。

```powershell
& 'C:\Program Files\MySQL\MySQL Server 8.4\bin\mysql.exe' --no-defaults --protocol=TCP -h 127.0.0.1 -P 3306 -u root -p
```

在全新的本机 MySQL 实例中执行以下 SQL，并保存 MySQL 返回的随机密码。随后输入 `exit` 返回 PowerShell。数据库只需创建一次，应用启动时会自动创建或迁移所需的表。

```sql
CREATE DATABASE feedbackhub CHARACTER SET utf8mb4;
CREATE USER 'feedbackhub'@'localhost' IDENTIFIED BY RANDOM PASSWORD;
GRANT ALL PRIVILEGES ON feedbackhub.* TO 'feedbackhub'@'localhost';
```

## 3. 启动

**Windows 启动包**已包含 JAR 和启动脚本。双击解压目录中的 `Start-FeedbackDepot.cmd`。

**从源码运行**时，在包含 `pom.xml` 的目录执行以下命令，再启动 `Start-FeedbackDepot.cmd`。启动器所在目录应只有一个 `feedbackdepot-*.jar`。

```powershell
mvn package
Copy-Item .\target\feedbackdepot-0.3.0.jar .\
.\Start-FeedbackDepot.cmd
```

按提示输入 **MySQL 项目账号**的密码。启动器检查 Java 和 MySQL 端口，网页优先使用 `8080`，占用时尝试 `8081`。看到 `Started FeedbackDepotApplication` 后打开窗口显示的网址，通常是 [http://127.0.0.1:8080](http://127.0.0.1:8080)。运行时保持窗口打开，按 `Ctrl+C` 停止。

## 4. 提交并整理反馈

1. 在首页选择 **我是开发者**，注册、登录并创建软件项目。网页账号与 MySQL 项目账号各用自己的密码。
2. 在后台按需填写软件版本和发布渠道，复制分享链接。用无痕窗口打开链接，填写类型、标题并提供说明或附件，提交后记下反馈编号。可拖入或选择 PNG、JPEG 和 UTF-8 编码的 LOG、TXT 文件，每条反馈最多 3 个附件，每个最多 2 MB。
3. 回到后台按版本筛选。在反馈详情抽屉内可预览图片和日志、下载原件，并创建问题组或加入已有组。问题组详情可回溯原始反馈、复制排查说明，并移出误归组的反馈。移出后仍可在收件箱查看原反馈、编号和附件。
4. 点 **下载全部反馈 CSV** 可导出该项目的文字反馈。列表筛选只影响页面，CSV 保留原有七列并覆盖整个项目。

## 常见问题

| 看到的提示 | 可以检查什么 |
| --- | --- |
| `UnsupportedClassVersionError` | 运行 `java -version`，核对是否使用 Java 21 或更高版本。 |
| MySQL `1045` | 直连 MySQL，核对项目账号和密码。 |
| MySQL `1049` | 确认当前 MySQL 实例已经创建项目数据库。 |
| 8080 和 8081 都被占用 | 执行 `.\Start-FeedbackDepot.cmd -Port 8082`，并访问脚本提示的地址。 |

项目数据和上传附件保存在 MySQL。启动器默认将网页绑定到本机 `127.0.0.1`。

若使用仓库自带的 Docker Compose，先设置 Compose 要求的密码变量 `FEEDBACKHUB_DB_PASSWORD`，再运行 `docker compose up -d mysql`，最后用 `.\Start-FeedbackDepot.cmd -DbPort 3307` 启动。
