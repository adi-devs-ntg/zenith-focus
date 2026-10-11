Add-Type -AssemblyName System.Drawing

$sourcePath = Join-Path $PSScriptRoot "public\pwa-512x512.png"
$img = [System.Drawing.Image]::FromFile($sourcePath)

$sizes = @(256, 128, 64, 48, 32, 16)
$msList = @()

foreach ($sz in $sizes) {
    $bmp = New-Object System.Drawing.Bitmap($sz, $sz)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
    $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $g.DrawImage($img, 0, 0, $sz, $sz)
    $g.Dispose()

    if ($sz -eq 256) {
        $bmp.Save((Join-Path $PSScriptRoot "build\icon.png"), [System.Drawing.Imaging.ImageFormat]::Png)
    }

    $ms = New-Object System.IO.MemoryStream
    $bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
    $bmp.Dispose()
    $msList += $ms
}
$img.Dispose()

$icoPath = Join-Path $PSScriptRoot "build\icon.ico"
$fs = [System.IO.File]::Create($icoPath)
$bw = New-Object System.IO.BinaryWriter($fs)

$bw.Write([uint16]0)
$bw.Write([uint16]1)
$bw.Write([uint16]$sizes.Count)

$offset = 6 + ($sizes.Count * 16)
for ($i = 0; $i -lt $sizes.Count; $i++) {
    $sz = $sizes[$i]
    $w = if ($sz -eq 256) { 0 } else { $sz }
    $h = if ($sz -eq 256) { 0 } else { $sz }
    $len = $msList[$i].Length

    $bw.Write([byte]$w)
    $bw.Write([byte]$h)
    $bw.Write([byte]0)
    $bw.Write([byte]0)
    $bw.Write([uint16]1)
    $bw.Write([uint16]32)
    $bw.Write([uint32]$len)
    $bw.Write([uint32]$offset)

    $offset += $len
}

for ($i = 0; $i -lt $sizes.Count; $i++) {
    $bytes = $msList[$i].ToArray()
    $bw.Write($bytes, 0, $bytes.Length)
    $msList[$i].Dispose()
}

$bw.Close()
$fs.Close()

Copy-Item $icoPath (Join-Path $PSScriptRoot "public\favicon.ico") -Force
if (Test-Path (Join-Path $PSScriptRoot "dist")) {
    Copy-Item $icoPath (Join-Path $PSScriptRoot "dist\favicon.ico") -Force
}

Write-Host "Windows ICO generated successfully with all standard resolutions: $($icoPath)"
