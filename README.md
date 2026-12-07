# FeedbackDepot 问题驿站

FeedbackDepot 帮助独立开发者和小团队集中收集软件反馈。开发者可以创建软件项目并分享反馈链接。软件用户无需注册即可提交文字、截图或日志。开发者可以在后台查看自己项目的反馈，并下载 CSV 和原始附件。

当前版本为 **0.2.3**。以下步骤以 Windows 上直接安装的 MySQL 为例。

## 界面预览

![FeedbackDepot 开发者后台，显示演示项目、反馈列表和 CSV 下载按钮](docs/images/developer-dashboard.png)

画面为 0.2.3 的开发者后台，使用演示数据。

## 1. 准备环境和源码

| 需要安装 | 用途 |
|---|---|
| [JDK 21](https://adoptium.net/temurin/releases?version=21) | 构建和运行应用 |
| [Maven 3.9](https://maven.apache.org/install.html) | 从源码生成可运行的 JAR |
| [MySQL 8.4](https://dev.mysql.com/downloads/mysql/) | 保存开发者账号、软件项目和反馈 |

在仓库页面点击 **Code → Download ZIP**，解压后打开包含 `pom.xml` 的目录。在文件资源管理器的地址栏输入 `powershell` 并按回车，再运行 `java -version` 和 `mvn -version`，确认这两个命令都在使用 Java 21。

## 2. 配置 FeedbackDepot 的本机 MySQL

> **数据库连接兼容说明**
> FeedbackDepot 0.2.3 的启动脚本使用 `feedbackhub` 作为默认 MySQL 数据库名和项目账号名。下面的 SQL 使用这些实际连接名称。已有可用的数据库和账号时，直接去第 3 步。

第一次配置时，先确认 MySQL 正在运行并监听 `3306`。在 PowerShell 用 MySQL 管理员账号登录。安装目录不同时，请按实际路径替换。

```powershell
& 'C:\Program Files\MySQL\MySQL Server 8.4\bin\mysql.exe' --no-defaults --protocol=TCP -h 127.0.0.1 -P 3306 -u root -p
```

看到 `mysql>` 后，在全新的本机 MySQL 实例里逐条执行下面的 SQL。创建账号时，MySQL 会显示生成的密码。请保存在本机，启动应用时会用到。

```sql
CREATE DATABASE feedbackhub CHARACTER SET utf8mb4;
CREATE USER 'feedbackhub'@'localhost' IDENTIFIED BY RANDOM PASSWORD;
GRANT ALL PRIVILEGES ON feedbackhub.* TO 'feedbackhub'@'localhost';
```

输入 `exit` 回到 PowerShell。创建数据库一次即可，应用启动时会自动创建或迁移所需的表。

## 3. 构建并启动

在包含 `pom.xml` 的目录执行以下两条命令。第二条把构建好的 JAR 复制到启动脚本所在目录。

```powershell
mvn package
Copy-Item .\target\feedbackdepot-0.2.3.jar .\
```

双击目录里的 **`Start-FeedbackDepot.cmd`**，按提示输入刚才配置的 **MySQL 项目账号**的密码。脚本会检查 Java 和 MySQL 端口，网页优先使用 `8080`，占用时尝试 `8081`。

看到 **`Started FeedbackDepotApplication`** 后，打开窗口显示的网址，通常是 [http://127.0.0.1:8080](http://127.0.0.1:8080)。运行时保持窗口开着。结束试用时可在窗口按 `Ctrl+C`。

## 4. 提交第一条反馈

1. 在首页选 **我是开发者**，注册并登录，创建一个测试软件项目。这个网页账号与前面用于启动的 MySQL 账号各自使用自己的密码。
2. 用同一台电脑的无痕窗口访问首页，选 **我是用户**，找到测试项目。填写标题和反馈类型，再写说明或上传图片、日志，提交后记下反馈编号。
3. 回到开发者后台刷新。打开新反馈查看详情、下载原始附件，或点 **下载反馈 CSV** 导出该项目的文字反馈。

## 常见问题

| 看到的提示 | 可以检查什么 |
|---|---|
| `UnsupportedClassVersionError` | 在 PowerShell 运行 `java -version`，确认实际调用的是 Java 21 或更高版本。 |
| MySQL `1045` | 用第 2 步配置的项目账号直接登录 MySQL，核对启动时输入的密码。 |
| MySQL `1049` | 确认当前 MySQL 实例中已按第 2 步创建项目数据库。 |
| 8080 和 8081 都被占用 | 在项目目录运行 `.\Start-FeedbackDepot.cmd -Port 8082`，并访问脚本提示的地址。 |

项目数据和上传附件保存在本机 MySQL。

若使用仓库自带的 Docker Compose，先设置 Compose 文件要求的密码变量 `FEEDBACKHUB_DB_PASSWORD`，再运行 `docker compose up -d mysql`，最后用 `.\Start-FeedbackDepot.cmd -DbPort 3307` 启动。
