# Modern Fin for Jellyfin — installer for Windows (PowerShell 5.1+)
#
# Adds (or removes) the Modern Fin @import lines in your server's Custom CSS.
# Anything else in your Custom CSS is kept.
#
# Usage:
#   .\setup.ps1
#   .\setup.ps1 -Server http://localhost:8096 -User admin -Accent blue -Lite
#   .\setup.ps1 -Server https://media.example.com -ApiKey <KEY> -Uninstall

param(
    [string]$Server,
    [string]$User,
    [string]$ApiKey,
    [ValidateSet('violet', 'blue', 'coral', 'green')][string]$Accent,
    [switch]$Lite,
    [switch]$Uninstall
)

$ErrorActionPreference = 'Stop'
$Version = '1.0.0'
$Ref = if ($env:MODERN_FIN_REF) { $env:MODERN_FIN_REF } else { 'main' }
$Cdn = "https://cdn.jsdelivr.net/gh/JustinRijsdijk/modern-fin-theme@$Ref"
$MarkStart = '/* modern-fin:start */'
$MarkEnd = '/* modern-fin:end */'
$ClientHeader = "MediaBrowser Client=`"Modern Fin Setup`", Device=`"Windows`", DeviceId=`"modern-fin-setup`", Version=`"$Version`""

function Ok($msg) { Write-Host "  [ok] $msg" -ForegroundColor Green }
function Fail($msg) { Write-Host "  [x] $msg" -ForegroundColor Red; exit 1 }

Write-Host "`nModern Fin for Jellyfin - setup v$Version`n"

$Action = if ($Uninstall) { 'uninstall' } else { $null }
if (-not $Action) {
    Write-Host '  1) Install or update'
    Write-Host '  2) Uninstall'
    $c = Read-Host '  Choose [1]'
    $Action = if ($c -eq '2') { 'uninstall' } else { 'install' }
}

if (-not $Server) {
    $Server = Read-Host '  Server URL [http://localhost:8096]'
    if (-not $Server) { $Server = 'http://localhost:8096' }
}
$Server = $Server.TrimEnd('/')
if ($Server -notmatch '^https?://') { $Server = "http://$Server" }

try { Invoke-RestMethod "$Server/System/Info/Public" -TimeoutSec 10 | Out-Null }
catch { Fail "Can't reach a Jellyfin server at $Server." }
Ok "Found Jellyfin at $Server"

if ($ApiKey) {
    $Token = $ApiKey
} else {
    if (-not $User) { $User = Read-Host '  Admin username' }
    $Token = $null
    for ($i = 1; $i -le 3 -and -not $Token; $i++) {
        $secure = Read-Host '  Password' -AsSecureString
        $plain = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure))
        $body = @{ Username = $User; Pw = $plain } | ConvertTo-Json
        try {
            $res = Invoke-RestMethod -Method Post "$Server/Users/AuthenticateByName" -Body $body `
                -ContentType 'application/json' -Headers @{ Authorization = $ClientHeader }
            if (-not $res.User.Policy.IsAdministrator) { Fail "That account isn't an administrator." }
            $Token = $res.AccessToken
        } catch {
            Write-Host "  Wrong username or password (attempt $i/3)."
        } finally {
            $plain = $null
        }
    }
    if (-not $Token) { Fail "Couldn't sign in." }
}
$Headers = @{ Authorization = "$ClientHeader, Token=`"$Token`"" }
Ok 'Signed in'

$Block = ''
if ($Action -eq 'install') {
    if (-not $Accent) {
        Write-Host "`n  Accent colour: 1) Violet (default)  2) Blue  3) Coral  4) Green"
        switch (Read-Host '  Choose [1]') { '2' { $Accent = 'blue' } '3' { $Accent = 'coral' } '4' { $Accent = 'green' } default { $Accent = 'violet' } }
    }
    if (-not $PSBoundParameters.ContainsKey('Lite')) {
        $Lite = (Read-Host '  Use Lite mode for low-power devices? [y/N]') -match '^[Yy]'
    }
    $lines = @($MarkStart, "@import url(`"$Cdn/modern-fin.css`");")
    if ($Accent -ne 'violet') { $lines += "@import url(`"$Cdn/styles/modern-fin-$Accent.css`");" }
    if ($Lite) { $lines += "@import url(`"$Cdn/styles/modern-fin-lite.css`");" }
    $lines += $MarkEnd
    $Block = $lines -join "`n"
}

try { $cfg = Invoke-RestMethod "$Server/System/Configuration/branding" -Headers $Headers }
catch { Fail "Couldn't read the branding settings." }

$css = if ($cfg.CustomCss) { [string]$cfg.CustomCss } else { '' }
$pattern = [regex]::Escape($MarkStart) + '[\s\S]*?' + [regex]::Escape($MarkEnd) + '\r?\n?'
$css = ([regex]::Replace($css, $pattern, '')).Trim()
if ($Block) { $css = if ($css) { "$Block`n`n$css" } else { $Block } }
$cfg.CustomCss = $css

try {
    Invoke-RestMethod -Method Post "$Server/System/Configuration/branding" -Headers $Headers `
        -ContentType 'application/json' -Body ($cfg | ConvertTo-Json -Depth 5) | Out-Null
} catch { Fail "Couldn't save the branding settings." }

Write-Host ''
if ($Action -eq 'install') {
    Ok "Modern Fin installed (accent: $Accent, lite: $([bool]$Lite))"
    Write-Host "`n  Next steps"
    Write-Host '  - In each client: Settings > Display > Theme > Dark'
    Write-Host '  - Hard-refresh the web client (Ctrl + Shift + R)'
} else {
    Ok 'Modern Fin removed. Your other Custom CSS was kept.'
}
Write-Host ''
