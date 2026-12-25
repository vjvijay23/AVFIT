Add-Type -AssemblyName System.Drawing

$ErrorActionPreference = 'Stop'
$srcPath = "C:\Users\sibis\.gemini\antigravity\brain\cf3cf82c-cc2d-4ad6-b15d-3978ecbcd1eb\.user_uploaded\media_1797080360727_4c0aaf68.jpg"
$root = "c:\Users\sibis\OneDrive\Documents\Tracker"

$srcImg = [System.Drawing.Image]::FromFile($srcPath)
$w = $srcImg.Width
$h = $srcImg.Height
Write-Host "Source image: ${w}x${h}"

# Sample background color near the emblem so no seam is visible
$bmpSrc = New-Object System.Drawing.Bitmap($srcImg)
$bgColor = $bmpSrc.GetPixel([int]($w * 0.2), [int]($h * 0.15))

# Crop 1: Center square containing the AV emblem + AVFIT wordmark (excluding bottom-right watermark)
$emblemCropSize = [int]([Math]::Min($w, $h) * 0.78)
$emblemX = [int](($w - $emblemCropSize) / 2)
$emblemY = [int]($h * 0.11)
$emblemRect = New-Object System.Drawing.Rectangle($emblemX, $emblemY, $emblemCropSize, $emblemCropSize)

# Crop 2: Tight rectangular crop of ONLY the AV emblem (zero text underneath, full horizontal tips)
$markCropW = [int]($w * 0.36)
$markCropH = [int]($h * 0.43)
$markX = [int](($w - $markCropW) / 2)
$markY = [int]($h * 0.18)
$markRect = New-Object System.Drawing.Rectangle($markX, $markY, $markCropW, $markCropH)

function Save-SquareIcon {
  param(
    [string]$OutPath,
    [int]$Size,
    [System.Drawing.Rectangle]$CropRect,
    [double]$FillScale = 0.82
  )
  $dir = Split-Path -Parent $OutPath
  if (-not (Test-Path $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }

  $canvas = New-Object System.Drawing.Bitmap($Size, $Size, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($canvas)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $g.Clear($bgColor)

  $maxTarget = [int]($Size * $FillScale)
  $aspect = $CropRect.Width / [double]$CropRect.Height
  if ($aspect -ge 1.0) {
    $destW = $maxTarget
    $destH = [int]($maxTarget / $aspect)
  } else {
    $destH = $maxTarget
    $destW = [int]($maxTarget * $aspect)
  }
  $offsetX = [int](($Size - $destW) / 2)
  $offsetY = [int](($Size - $destH) / 2)
  $destRect = New-Object System.Drawing.Rectangle($offsetX, $offsetY, $destW, $destH)
  $g.DrawImage($bmpSrc, $destRect, $CropRect, [System.Drawing.GraphicsUnit]::Pixel)

  $canvas.Save($OutPath, [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose()
  $canvas.Dispose()
}

function Save-RoundIcon {
  param(
    [string]$OutPath,
    [int]$Size,
    [System.Drawing.Rectangle]$CropRect,
    [double]$FillScale = 0.80
  )
  $canvas = New-Object System.Drawing.Bitmap($Size, $Size, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($canvas)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.Clear([System.Drawing.Color]::Transparent)

  $path = New-Object System.Drawing.Drawing2D.GraphicsPath
  $path.AddEllipse(0, 0, $Size, $Size)
  $g.SetClip($path)
  $g.FillRectangle((New-Object System.Drawing.SolidBrush($bgColor)), 0, 0, $Size, $Size)

  $maxTarget = [int]($Size * $FillScale)
  $aspect = $CropRect.Width / [double]$CropRect.Height
  if ($aspect -ge 1.0) {
    $destW = $maxTarget
    $destH = [int]($maxTarget / $aspect)
  } else {
    $destH = $maxTarget
    $destW = [int]($maxTarget * $aspect)
  }
  $offsetX = [int](($Size - $destW) / 2)
  $offsetY = [int](($Size - $destH) / 2)
  $destRect = New-Object System.Drawing.Rectangle($offsetX, $offsetY, $destW, $destH)
  $g.DrawImage($bmpSrc, $destRect, $CropRect, [System.Drawing.GraphicsUnit]::Pixel)

  $canvas.Save($OutPath, [System.Drawing.Imaging.ImageFormat]::Png)
  $path.Dispose()
  $g.Dispose()
  $canvas.Dispose()
}

# Root Expo / React Native assets
Save-SquareIcon -OutPath "$root\assets\icon.png" -Size 1024 -CropRect $emblemRect -FillScale 0.84
Save-SquareIcon -OutPath "$root\assets\adaptive-icon.png" -Size 1024 -CropRect $markRect -FillScale 0.64
Save-SquareIcon -OutPath "$root\assets\cafe-cal-brand-mark.png" -Size 512 -CropRect $markRect -FillScale 0.88
Save-SquareIcon -OutPath "$root\assets\avfit_official_logo.png" -Size 512 -CropRect $emblemRect -FillScale 0.88
Save-SquareIcon -OutPath "$root\assets\splash.png" -Size 512 -CropRect $emblemRect -FillScale 0.88
Save-SquareIcon -OutPath "$root\android\app\src\main\res\drawable-nodpi\avfit_splash_mark.png" -Size 512 -CropRect $emblemRect -FillScale 0.88

# Android Launcher Mipmaps
$densities = @(
  @{ name = 'mdpi';   launcher = 48;  adaptive = 144 },
  @{ name = 'hdpi';   launcher = 72;  adaptive = 216 },
  @{ name = 'xhdpi';  launcher = 96;  adaptive = 288 },
  @{ name = 'xxhdpi'; launcher = 144; adaptive = 432 },
  @{ name = 'xxxhdpi';launcher = 192; adaptive = 576 }
)

foreach ($d in $densities) {
  $dir = "$root\android\app\src\main\res\mipmap-$($d.name)"
  Save-SquareIcon -OutPath "$dir\ic_launcher.png" -Size $d.launcher -CropRect $markRect -FillScale 0.84
  Save-RoundIcon  -OutPath "$dir\ic_launcher_round.png" -Size $d.launcher -CropRect $markRect -FillScale 0.82
  Save-SquareIcon -OutPath "$dir\ic_launcher_foreground.png" -Size $d.adaptive -CropRect $markRect -FillScale 0.62
}

$bmpSrc.Dispose()
$srcImg.Dispose()
Write-Host "Generated all AVFIT brand icons and mipmaps successfully."
