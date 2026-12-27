# Run only for a signed distribution. Never copy the private key into the repository.
$ErrorActionPreference = 'Stop'
Push-Location -LiteralPath (Join-Path $PSScriptRoot '..')
try {
    if (-not ($env:TAURI_SIGNING_PRIVATE_KEY -or $env:TAURI_SIGNING_PRIVATE_KEY_PATH)) {
        $file = Join-Path $HOME '.tauri\ouse-pets.key.dpapi'
        if (-not (Test-Path -LiteralPath $file -PathType Leaf)) {
            throw 'Missing Ouse Pets signing key. Use build:win for a local unsigned build.'
        }
        # npm can inherit a PowerShell 7 module path while running Windows PowerShell 5.
        Import-Module "$PSHOME\Modules\Microsoft.PowerShell.Security\Microsoft.PowerShell.Security.psd1"
        $secret = ConvertTo-SecureString ([IO.File]::ReadAllText($file))
        $env:TAURI_SIGNING_PRIVATE_KEY = [System.Net.NetworkCredential]::new('', $secret).Password
    }
    python -B -X utf8 tools/release.py
    if ($LASTEXITCODE) { throw 'Signing failed' }
    $env:TAURI_SIGNING_PRIVATE_KEY = $null
    $env:TAURI_SIGNING_PRIVATE_KEY_PASSWORD = $null
    cargo test --release --locked --manifest-path src-tauri/Cargo.toml verify_local_release -- --ignored
    if ($LASTEXITCODE) { throw 'Release verification failed' }
} finally {
    $env:TAURI_SIGNING_PRIVATE_KEY = $null
    $env:TAURI_SIGNING_PRIVATE_KEY_PASSWORD = $null
    Pop-Location
}
