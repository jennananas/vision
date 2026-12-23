$userId = ([guid](Read-Host "UUID Supabase de l'utilisateur")).ToString()
$secureCode = Read-Host "Phrase (20-128 caractères, sans espaces)" -AsSecureString
$pointer = [IntPtr]::Zero

try {
    $pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secureCode)
    $code = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer)
    if ($code -notmatch '^[A-Za-z0-9_-]{20,128}$') {
        throw "Format invalide : utilise 20-128 lettres, chiffres, _ ou - sans espaces."
    }

    $sha = [Security.Cryptography.SHA256]::Create()
    try {
        $bytes = [Text.Encoding]::UTF8.GetBytes($code)
        $hash = -join ($sha.ComputeHash($bytes) | ForEach-Object { $_.ToString("x2") })
    } finally {
        $sha.Dispose()
    }

    Write-Output "insert into public.login_codes (user_id, code_hash)"
    Write-Output "values ('$userId', '$hash')"
    Write-Output "on conflict (user_id) do update"
    Write-Output "set code_hash = excluded.code_hash, created_at = now();"
} finally {
    if ($pointer -ne [IntPtr]::Zero) {
        [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer)
    }
}
