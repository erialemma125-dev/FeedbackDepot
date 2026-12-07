[CmdletBinding()]
param(
    [ValidateRange(1, 65535)]
    [int]$DbPort = 3306,

    [ValidateRange(1, 65535)]
    [int]$Port,

    [ValidateNotNullOrEmpty()]
    [string]$DbUser = 'feedbackhub'
)

$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $false

function Find-Java {
    $candidates = @(Get-Command java -All -CommandType Application -ErrorAction SilentlyContinue |
        Select-Object -ExpandProperty Path)
    if ($env:JAVA_HOME) {
        $candidates += Join-Path $env:JAVA_HOME 'bin/java.exe'
    }
    if ($env:ProgramFiles) {
        foreach ($vendor in 'Eclipse Adoptium', 'Java', 'Microsoft') {
            $vendorDirectory = Join-Path $env:ProgramFiles $vendor
            if (Test-Path -LiteralPath $vendorDirectory -PathType Container) {
                $candidates += Get-ChildItem -LiteralPath $vendorDirectory -Directory |
                    ForEach-Object { Join-Path $_.FullName 'bin/java.exe' }
            }
        }
    }

    # Java writes its version to stderr on some distributions.
    $ErrorActionPreference = 'Continue'
    foreach ($candidate in ($candidates | Select-Object -Unique)) {
        if (Test-Path -LiteralPath $candidate -PathType Leaf) {
            $version = (& $candidate -version 2>&1 | ForEach-Object { $_.ToString() }) -join "`n"
            if ($LASTEXITCODE -eq 0 -and $version -match '(?m)^(?:openjdk|java) version "(\d+)') {
                if ([int]$Matches[1] -ge 21) {
                    return $candidate
                }
            }
        }
    }
    throw '找不到 Java 21 或更高版本。请安装 JDK 21，或将 JAVA_HOME 指向已安装的 JDK 21。'
}

function Test-DatabasePort([int]$Number) {
    $client = [System.Net.Sockets.TcpClient]::new()
    try {
        $connection = $client.ConnectAsync([System.Net.IPAddress]::Loopback, $Number)
        return $connection.Wait(2000) -and $client.Connected
    } catch [System.AggregateException] {
        return $false
    } finally {
        $client.Dispose()
    }
}

function Test-AvailablePort([int]$Number) {
    $listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, $Number)
    try {
        $listener.ExclusiveAddressUse = $true
        $listener.Start()
        return $true
    } catch [System.Net.Sockets.SocketException] {
        return $false
    } finally {
        $listener.Stop()
    }
}

try {
    $jars = @(Get-ChildItem -LiteralPath $PSScriptRoot -Filter 'feedbackdepot-*.jar' -File)
    if ($jars.Count -ne 1) {
        throw '启动脚本所在目录需要有且只有一个 feedbackdepot-*.jar。请在新版解压目录中启动。'
    }

    Write-Host '正在启动 FeedbackDepot，检查 Java 和本机 MySQL。'
    $java = Find-Java
    if (-not (Test-DatabasePort $DbPort)) {
        throw "本机 MySQL 端口 $DbPort 无法连接。请确认 MySQL 服务已启动，端口正确。"
    }

    $candidates = if ($PSBoundParameters.ContainsKey('Port')) { @($Port) } else { @(8080, 8081) }
    $webPort = $candidates | Where-Object { Test-AvailablePort $_ } | Select-Object -First 1
    if (-not $webPort) {
        throw "网页端口 $($candidates -join '、') 均无法使用。请先停止旧版 FeedbackDepot，或用 -Port 指定空闲端口。"
    }

    $password = Read-Host "请输入 MySQL 账号 $DbUser 的密码" -AsSecureString
    if ($password.Length -eq 0) {
        $password.Dispose()
        throw '未输入数据库密码。请重新运行启动脚本，在提示出现后输入密码。'
    }

    $databaseUrl = "jdbc:mysql://127.0.0.1:${DbPort}/feedbackhub?connectionTimeZone=UTC&forceConnectionTimeZoneToSession=true"
    $previousPassword = $env:SPRING_DATASOURCE_PASSWORD
    try {
        $env:SPRING_DATASOURCE_PASSWORD = [System.Management.Automation.PSCredential]::new($DbUser, $password).GetNetworkCredential().Password
        if ([string]::IsNullOrEmpty($env:SPRING_DATASOURCE_PASSWORD)) {
            throw '启动密码未成功读取。请在 PowerShell 窗口内重新运行启动脚本。'
        }
        Write-Host "Java 路径 $java"
        Write-Host "看到 Started FeedbackDepotApplication 后，打开 http://127.0.0.1:$webPort"
        Write-Host '运行期间保持窗口开着。按 Ctrl+C 停止应用。'
        & $java -jar $jars[0].FullName "--spring.datasource.url=$databaseUrl" "--spring.datasource.username=$DbUser" '--server.address=127.0.0.1' "--server.port=$webPort"
        $javaExit = $LASTEXITCODE
    } finally {
        $env:SPRING_DATASOURCE_PASSWORD = $previousPassword
        $password.Dispose()
    }
    if ($javaExit -ne 0) {
        throw "FeedbackDepot 已退出，退出代码 $javaExit。请查看上面的应用日志。"
    }
} catch {
    Write-Host $_.Exception.Message -ForegroundColor Red
    exit 1
}
