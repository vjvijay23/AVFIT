$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$root = (Get-Location).Path
# App brand colors. Keep artwork independent from the screen palette so AVFIT's
# palette or emblem can be refreshed without changing feature screens.
$TileColor = [System.Drawing.Color]::FromArgb(255,58,46,69)      # plum
$MarkColor = [System.Drawing.Color]::FromArgb(255,15,14,14)     # ink
$PaperColor = [System.Drawing.Color]::FromArgb(255,236,236,236) # soft white
$AccentColor = [System.Drawing.Color]::FromArgb(255,104,168,145) # sage

function New-Canvas([int]$size) {
  $bitmap = New-Object System.Drawing.Bitmap($size, $size, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($bitmap)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $g.Clear([System.Drawing.Color]::Transparent)
  return @{ Bitmap = $bitmap; Graphics = $g; Scale = $size / 512.0 }
}

function Draw-Mark($canvas, [bool]$withTile) {
  $g = $canvas.Graphics; $s = $canvas.Scale
  if ($withTile) {
    $tile = New-Object System.Drawing.RectangleF(0,0,[single](512*$s),[single](512*$s))
    $g.FillRectangle((New-Object System.Drawing.SolidBrush($TileColor)),$tile)
    $g.DrawRectangle([System.Drawing.Pen]::new([System.Drawing.Color]::FromArgb(80,255,245,231),[single](6*$s)),0,0,[single](512*$s),[single](512*$s))
  }
  $circle = New-Object System.Drawing.RectangleF([single](73*$s),[single](70*$s),[single](366*$s),[single](366*$s))
  $g.FillEllipse((New-Object System.Drawing.SolidBrush($PaperColor)),$circle)
  $g.DrawEllipse([System.Drawing.Pen]::new([System.Drawing.Color]::FromArgb(55,15,14,14),[single](4*$s)),$circle)
  $p = New-Object System.Drawing.Drawing2D.GraphicsPath
  $p.AddPolygon([System.Drawing.PointF[]]@((New-Object System.Drawing.PointF([single](137*$s),[single](355*$s))),(New-Object System.Drawing.PointF([single](234*$s),[single](155*$s))),(New-Object System.Drawing.PointF([single](269*$s),[single](155*$s))),(New-Object System.Drawing.PointF([single](375*$s),[single](355*$s))),(New-Object System.Drawing.PointF([single](315*$s),[single](355*$s))),(New-Object System.Drawing.PointF([single](251*$s),[single](230*$s))),(New-Object System.Drawing.PointF([single](194*$s),[single](355*$s)))) )
  $g.FillPath((New-Object System.Drawing.SolidBrush($MarkColor)),$p)
  $hole = New-Object System.Drawing.Drawing2D.GraphicsPath
  $hole.AddPolygon([System.Drawing.PointF[]]@((New-Object System.Drawing.PointF([single](229*$s),[single](290*$s))),(New-Object System.Drawing.PointF([single](252*$s),[single](242*$s))),(New-Object System.Drawing.PointF([single](277*$s),[single](290*$s)))) )
  $g.FillPath((New-Object System.Drawing.SolidBrush($PaperColor)),$hole)
  $swoosh = New-Object System.Drawing.Drawing2D.GraphicsPath
  $swoosh.AddBezier([single](118*$s),[single](340*$s),[single](210*$s),[single](326*$s),[single](296*$s),[single](263*$s),[single](390*$s),[single](237*$s))
  $g.DrawPath([System.Drawing.Pen]::new($AccentColor,[single](18*$s)), $swoosh)
}

function Save-Png($bitmap,[string]$path) { $bitmap.Save($path,[System.Drawing.Imaging.ImageFormat]::Png) }
$full = New-Canvas 1024; Draw-Mark $full $true; Save-Png $full.Bitmap (Join-Path $root 'assets/icon.png')
$foreground = New-Canvas 1024
$foreground.Graphics.ScaleTransform(0.70,0.70); $foreground.Graphics.TranslateTransform(110,110); $foreground.Scale=2.0
Draw-Mark $foreground $false; Save-Png $foreground.Bitmap (Join-Path $root 'assets/adaptive-icon.png')
$mark = New-Canvas 512; Draw-Mark $mark $true;
Save-Png $mark.Bitmap (Join-Path $root 'assets/avfit-mountain-mark.png')
Save-Png $mark.Bitmap (Join-Path $root 'assets/avfit_official_logo.png')
$splash = New-Canvas 512; Draw-Mark $splash $false; Save-Png $splash.Bitmap (Join-Path $root 'assets/splash.png')
Save-Png $splash.Bitmap (Join-Path $root 'android/app/src/main/res/drawable-nodpi/avfit_splash_mark.png')

$densities = @{ 'mipmap-mdpi'=48; 'mipmap-hdpi'=72; 'mipmap-xhdpi'=96; 'mipmap-xxhdpi'=144; 'mipmap-xxxhdpi'=192 }
foreach($entry in $densities.GetEnumerator()) {
  $folder=Join-Path $root ('android/app/src/main/res/'+$entry.Key)
  foreach($name in @('ic_launcher.png','ic_launcher_round.png')) {
    $size=[int]$entry.Value; $small=New-Object System.Drawing.Bitmap($size,$size)
    $g=[System.Drawing.Graphics]::FromImage($small); $g.SmoothingMode=[System.Drawing.Drawing2D.SmoothingMode]::AntiAlias; $g.InterpolationMode=[System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.DrawImage($full.Bitmap,0,0,$size,$size); $small.Save((Join-Path $folder $name),[System.Drawing.Imaging.ImageFormat]::Png); $g.Dispose(); $small.Dispose()
  }
  $size=[int]($entry.Value*3); $small=New-Object System.Drawing.Bitmap($size,$size)
  $g=[System.Drawing.Graphics]::FromImage($small); $g.SmoothingMode=[System.Drawing.Drawing2D.SmoothingMode]::AntiAlias; $g.InterpolationMode=[System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.DrawImage($foreground.Bitmap,0,0,$size,$size); $small.Save((Join-Path $folder 'ic_launcher_foreground.png'),[System.Drawing.Imaging.ImageFormat]::Png); $g.Dispose(); $small.Dispose()
}

@'
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" fill="none"><rect width="512" height="512" rx="128" fill="#3A2E45"/><circle cx="256" cy="253" r="183" fill="#ECECEC" stroke="#B9AEB9" stroke-width="4"/><path d="M137 355 234 155h35l106 200h-60l-64-125-57 125h-57Z" fill="#0F0E0E"/><path d="m229 290 23-48 25 48h-48Z" fill="#ECECEC"/><path d="M118 340c92-14 178-77 272-103" stroke="#68A891" stroke-width="18" stroke-linecap="round"/></svg>
'@ | Set-Content -Encoding utf8 (Join-Path $root 'assets/avfit-icon.svg')
@'
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 220" fill="none"><rect x="8" y="8" width="204" height="204" rx="50" fill="#3A2E45"/><circle cx="110" cy="106" r="76" fill="#ECECEC"/><path d="m60 151 42-91h16l47 91h-27l-28-56-25 56H60Z" fill="#0F0E0E"/><path d="m100 121 10-22 12 22h-22Z" fill="#ECECEC"/><path d="M56 145c42-8 78-34 120-45" stroke="#68A891" stroke-width="9" stroke-linecap="round"/><text x="246" y="143" font-family="Arial,sans-serif" font-size="84" font-weight="900" letter-spacing="-5" fill="#CF6B56">AV</text><text x="350" y="143" font-family="Arial,sans-serif" font-size="84" font-weight="900" letter-spacing="-5" fill="#0F0E0E">FIT</text></svg>
'@ | Set-Content -Encoding utf8 (Join-Path $root 'assets/avfit-logo.svg')
foreach($canvas in @($full,$foreground,$mark,$splash)) { $canvas.Graphics.Dispose(); $canvas.Bitmap.Dispose() }
Write-Output 'Generated editorial app icon, adaptive foreground, Android densities, and logo SVGs.'
