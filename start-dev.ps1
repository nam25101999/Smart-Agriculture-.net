param(
    [ValidateSet('', 'backend', 'frontend', 'mobile')]
    [string]$Role = '',
    [switch]$Demo
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$mobileEnvPath = Join-Path $root 'mobile\.env.local'

# Let the API validate the same public OAuth audiences configured for the mobile clients.
if (Test-Path -LiteralPath $mobileEnvPath) {
    $mobileGoogleIds = @{}
    foreach ($line in Get-Content -LiteralPath $mobileEnvPath) {
        if ($line -match '^\s*(EXPO_PUBLIC_GOOGLE_(WEB|ANDROID|IOS)_CLIENT_ID)\s*=\s*(.*?)\s*$') {
            $mobileGoogleIds[$Matches[2]] = $Matches[3].Trim('"').Trim("'")
        }
    }
    $allowedGoogleIds = @()
    foreach ($platform in @('WEB', 'ANDROID', 'IOS')) {
        $clientId = $mobileGoogleIds[$platform]
        if (-not [string]::IsNullOrWhiteSpace($clientId)) { $allowedGoogleIds += $clientId }
    }
    for ($index = 0; $index -lt $allowedGoogleIds.Count; $index++) {
        Set-Item -Path "Env:Google__ClientIds__$index" -Value $allowedGoogleIds[$index]
    }
}

if ($Role) {
    $Host.UI.RawUI.WindowTitle = "Smart Farm - $Role"
    switch ($Role) {
        'backend' {
            Set-Location -LiteralPath $root
            $env:ASPNETCORE_ENVIRONMENT = 'Development'
            $env:ASPNETCORE_URLS = 'http://0.0.0.0:5153'

            # ASP.NET Core does not load the Docker .env file automatically.
            # Import only the API settings here so SMTP credentials are not passed to web/mobile.
            $rootEnvPath = Join-Path $root '.env'
            $localConfig = @{}
            if (Test-Path -LiteralPath $rootEnvPath) {
                foreach ($line in Get-Content -LiteralPath $rootEnvPath) {
                    if ($line -match '^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$') {
                        $key = $Matches[1]
                        $value = $Matches[2].Trim()
                        if ($value.Length -ge 2 -and (($value.StartsWith('"') -and $value.EndsWith('"')) -or ($value.StartsWith("'") -and $value.EndsWith("'")))) {
                            $value = $value.Substring(1, $value.Length - 2)
                        }
                        $localConfig[$key] = $value
                    }
                }
            }

            $smtpHost = $localConfig['SMTP_HOST']
            $smtpUser = $localConfig['SMTP_USER']
            $smtpPassword = $localConfig['SMTP_PASSWORD']
            if ([string]::IsNullOrWhiteSpace($smtpPassword)) { $smtpPassword = $localConfig['SMTP_PASS'] }
            if ($smtpHost -ieq 'smtp.gmail.com') {
                if ([string]::IsNullOrWhiteSpace($smtpUser) -or [string]::IsNullOrWhiteSpace($smtpPassword)) {
                    Write-Warning 'Gmail OTP chưa sẵn sàng. Điền SMTP_USER và SMTP_PASSWORD trong .env bằng App Password mới; không gửi mật khẩu qua chat.'
                } else {
                    $smtpPort = $localConfig['SMTP_PORT']
                    if ($smtpPort -eq '465') {
                        Write-Warning 'Đổi SMTP_PORT 465 thành 587 cho STARTTLS mà ứng dụng này hỗ trợ.'
                        $smtpPort = '587'
                    }
                    if ([string]::IsNullOrWhiteSpace($smtpPort)) { $smtpPort = '587' }
                    $smtpFrom = $localConfig['SMTP_FROM']
                    if ([string]::IsNullOrWhiteSpace($smtpFrom)) { $smtpFrom = $smtpUser }
                    $env:Smtp__Host = $smtpHost
                    $env:Smtp__Port = $smtpPort
                    $env:Smtp__EnableSsl = 'true'
                    $env:Smtp__UserName = $smtpUser
                    $env:Smtp__Password = $smtpPassword
                    $env:Smtp__From = $smtpFrom
                }
            }

            if ($Demo) {
                $env:Database__Provider = 'InMemory'
                $env:SmartFarm__SeedDemoData = 'true'
            }
            dotnet run --project 'src/SmartFarm.Api' --no-launch-profile
            if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
        }
        'frontend' {
            Set-Location -LiteralPath (Join-Path $root 'frontend')
            npm run dev -- --host 0.0.0.0
            if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
        }
        'mobile' {
            Set-Location -LiteralPath (Join-Path $root 'mobile')
            npm run start -- --lan
            if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
        }
    }
    exit
}

foreach ($folder in @('frontend\node_modules', 'mobile\node_modules')) {
    if (-not (Test-Path (Join-Path $root $folder))) {
        throw "Chưa cài thư viện của $folder. Chạy npm install trong thư mục tương ứng rồi thử lại."
    }
}

$childProcesses = foreach ($childRole in @('backend', 'frontend', 'mobile')) {
    $arguments = @(
        '-NoExit', '-ExecutionPolicy', 'Bypass', '-File', ('"{0}"' -f $PSCommandPath),
        '-Role', $childRole
    )
    if ($Demo) { $arguments += '-Demo' }
    Start-Process -FilePath 'powershell.exe' -ArgumentList $arguments -WorkingDirectory $root -PassThru
}

$lanIp = $null
try {
    $lanIp = Get-NetIPConfiguration |
        Where-Object { $_.IPv4DefaultGateway -and $_.IPv4Address } |
        ForEach-Object { $_.IPv4Address.IPAddress } |
        Where-Object { $_ -and $_ -notlike '169.254.*' } |
        Select-Object -First 1
} catch { }
if (-not $lanIp) {
    try {
        $lanIp = Get-NetIPAddress -AddressFamily IPv4 -ErrorAction Stop |
            Where-Object { $_.IPAddress -and $_.IPAddress -notlike '127.*' -and $_.IPAddress -notlike '169.254.*' } |
            Select-Object -First 1 -ExpandProperty IPAddress
    } catch { }
}
if (-not $lanIp) {
    try {
        $lanIp = ipconfig | Where-Object { $_ -match 'IPv4' } |
            ForEach-Object { [regex]::Match($_, '(?:\d{1,3}\.){3}\d{1,3}').Value } |
            Where-Object { $_ -and $_ -notlike '127.*' -and $_ -notlike '169.254.*' } |
            Select-Object -First 1
    } catch { }
}

Write-Host 'Đã mở ba cửa sổ chạy Smart Farm.' -ForegroundColor Green
Write-Host 'Web:     http://localhost:5173'
Write-Host 'API:     http://localhost:5153/swagger'
Write-Host 'Mobile:  quét mã QR trong cửa sổ Expo'
if ($lanIp) { Write-Host "API trên điện thoại: http://${lanIp}:5153" }
if ($Demo) { Write-Host 'Backend đang dùng CSDL demo trong bộ nhớ; dữ liệu sẽ mất khi tắt.' -ForegroundColor Yellow }

if ($childProcesses) {
    Wait-Process -Id $childProcesses.Id
}
