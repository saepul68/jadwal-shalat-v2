param(
    [int]$StartPort = 8000,
    [switch]$NoBrowser
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path

$mimeTypes = @{
    ".html" = "text/html; charset=utf-8"
    ".js"   = "application/javascript; charset=utf-8"
    ".css"  = "text/css; charset=utf-8"
    ".png"  = "image/png"
    ".jpg"  = "image/jpeg"
    ".jpeg" = "image/jpeg"
    ".webp" = "image/webp"
    ".svg"  = "image/svg+xml"
    ".ico"  = "image/x-icon"
    ".mp3"  = "audio/mpeg"
    ".json" = "application/json"
}

$listener = $null
$port = $StartPort

for ($p = $StartPort; $p -le ($StartPort + 10); $p++) {
    $tryListener = New-Object System.Net.HttpListener
    $tryListener.Prefixes.Add("http://localhost:$p/")
    $tryListener.Prefixes.Add("http://127.0.0.1:$p/")
    try {
        $tryListener.Start()
        $listener = $tryListener
        $port = $p
        break
    } catch {
        $tryListener.Close()
    }
}

if (-not $listener) {
    Write-Host "[ERROR] Tidak dapat membuka port $StartPort-$($StartPort + 10)." -ForegroundColor Red
    exit 1
}

$url = "http://localhost:$port"
Write-Host "=================================================="
Write-Host " KIOSK JADWAL SHALAT - POWERSHELL SERVER"
Write-Host "=================================================="
Write-Host " Buka di browser: $url"
Write-Host " Tekan Ctrl+C untuk menghentikan server."
Write-Host "=================================================="

if (-not $NoBrowser) {
    Start-Process $url
}

try {
    while ($listener.IsListening) {
        $context = $listener.GetContext()
        $request = $context.Request
        $response = $context.Response

        $rawPath = [System.Uri]::UnescapeDataString($request.Url.AbsolutePath)
        if ($rawPath -eq "/") { $rawPath = "/index.html" }

        $relativePath = $rawPath.TrimStart("/").Replace("/", "\")
        $fullPath = [System.IO.Path]::GetFullPath((Join-Path $root $relativePath))

        # Prevent directory traversal outside app root
        if (-not $fullPath.StartsWith($root, [System.StringComparison]::OrdinalIgnoreCase) -or -not (Test-Path $fullPath -PathType Leaf)) {
            $response.StatusCode = 404
            $msg = [System.Text.Encoding]::UTF8.GetBytes("404 Not Found")
            $response.OutputStream.Write($msg, 0, $msg.Length)
            $response.Close()
            continue
        }

        $ext = [System.IO.Path]::GetExtension($fullPath).ToLowerInvariant()
        $contentType = if ($mimeTypes.ContainsKey($ext)) { $mimeTypes[$ext] } else { "application/octet-stream" }

        $bytes = [System.IO.File]::ReadAllBytes($fullPath)
        $response.ContentType = $contentType
        $response.Headers.Add("Access-Control-Allow-Origin", "*")
        $response.Headers.Add("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
        $response.ContentLength64 = $bytes.Length
        $response.OutputStream.Write($bytes, 0, $bytes.Length)
        $response.Close()
    }
} finally {
    $listener.Stop()
    $listener.Close()
}
