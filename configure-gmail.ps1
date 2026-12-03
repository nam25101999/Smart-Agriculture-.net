$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$envPath = Join-Path $root '.env'

if (-not (Test-Path -LiteralPath $envPath)) {
    throw 'Không tìm thấy .env ở thư mục gốc. Tạo từ .env.example trước.'
}

$settings = @{}
foreach ($line in Get-Content -LiteralPath $envPath) {
    if ($line -match '^\s*([^#=\s]+)\s*=\s*(.*)$') { $settings[$Matches[1]] = $Matches[2].Trim() }
}
if ([string]::IsNullOrWhiteSpace($settings['SMTP_USER'])) {
    throw 'Hãy điền địa chỉ Gmail vào SMTP_USER trong .env trước.'
}

$securePassword = Read-Host 'Nhập App Password Gmail mới (ký tự được ẩn)' -AsSecureString
$passwordPointer = [IntPtr]::Zero
try {
    $passwordPointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($securePassword)
    $password = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($passwordPointer)
    $password = $password -replace '\s', ''
    if ($password.Length -ne 16) { throw 'App Password cần đủ 16 ký tự; bỏ khoảng trắng khi nhập.' }

    $updated = [System.Collections.Generic.List[string]]::new()
    $found = $false
    foreach ($line in Get-Content -LiteralPath $envPath) {
        if ($line -match '^\s*SMTP_PASSWORD\s*=') {
            if (-not $found) { $updated.Add('SMTP_PASSWORD=' + $password); $found = $true }
        } else {
            $updated.Add($line)
        }
    }
    if (-not $found) { $updated.Add('SMTP_PASSWORD=' + $password) }

    $utf8 = [System.Text.UTF8Encoding]::new($false)
    [System.IO.File]::WriteAllText($envPath, (($updated -join "`r`n") + "`r`n"), $utf8)
    Write-Host 'Đã lưu App Password mới trong .env cục bộ (không hiển thị mật khẩu).'
} finally {
    if ($passwordPointer -ne [IntPtr]::Zero) { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($passwordPointer) }
    if ($securePassword) { $securePassword.Dispose() }
    $password = $null
}
