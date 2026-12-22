# Downloads openly licensed food photos from Wikimedia Commons and writes public/images/ATTRIBUTION.md.
# Only CC0, public domain, CC BY and CC BY-SA files are accepted. No Swiggy, Zomato or other proprietary imagery.
$ErrorActionPreference = "Continue"
$ProgressPreference = "SilentlyContinue"
$ua = "MealPassConcept/0.1 (student competition prototype; open-licence food photos)"
$outDir = Join-Path $PSScriptRoot "..\public\images"
New-Item -ItemType Directory -Force -Path $outDir | Out-Null

$targets = @(
  @{ name = "thali-veg";      q = "thali" },
  @{ name = "thali-light";    q = "dal roti" },
  @{ name = "paneer-thali";   q = "paneer butter masala" },
  @{ name = "jain-thali";     q = "veg thali" },
  @{ name = "rajma-chawal";   q = "rajma" },
  @{ name = "khichdi";        q = "khichdi" },
  @{ name = "chicken-curry";  q = "chicken curry" },
  @{ name = "egg-curry";      q = "egg curry" },
  @{ name = "mutton";         q = "rogan josh" },
  @{ name = "poha";           q = "poha" },
  @{ name = "idli";           q = "idli" },
  @{ name = "oats-upma";      q = "upma" },
  @{ name = "millet-bowl";    q = "bhakri" },
  @{ name = "sprouts-bowl";   q = "sprouted moong beans" },
  @{ name = "banana";         q = "bananas" },
  @{ name = "fruit-cup";      q = "fruit salad" },
  @{ name = "curd";           q = "yogurt bowl" },
  @{ name = "milk";           q = "glass of fresh milk" },
  @{ name = "eggs";           q = "boiled egg" },
  @{ name = "paneer-cubes";   q = "paneer tikka" },
  @{ name = "dry-fruits";     q = "dry fruits" },
  @{ name = "chana";          q = "chana" },
  @{ name = "mess";           q = "thali restaurant" }
)

$allowed = @("CC0", "Public domain", "CC BY", "CC BY-SA", "PD")
$rows = @()

function Invoke-Api($url) {
  for ($try = 1; $try -le 6; $try++) {
    try {
      $res = Invoke-RestMethod -Uri $url -Headers @{ "User-Agent" = $ua }
      if ($res.error) { Write-Host "  api busy ($($res.error.code)), retry $try"; Start-Sleep -Seconds (8 * $try); continue }
      return $res
    }
    catch { Write-Host "  retry $try ($($_.Exception.Message.Split("`n")[0]))"; Start-Sleep -Seconds (8 * $try) }
  }
  return $null
}

foreach ($t in $targets) {
  $dest = Join-Path $outDir ($t.name + ".jpg")
  if (Test-Path $dest) { Write-Host "skip $($t.name)"; continue }
  $q = [uri]::EscapeDataString($t.q + " filetype:bitmap")
  $url = "https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=$q&gsrnamespace=6&gsrlimit=30&prop=imageinfo&iiprop=url|size|mime|extmetadata&iiurlwidth=960&format=json"
  $r = Invoke-Api $url
  Start-Sleep -Seconds 3
  if (-not $r -or -not $r.query) { Write-Host "no results $($t.name)"; continue }
  $cands = @($r.query.pages.PSObject.Properties.Value) | Sort-Object index
  $pick = $null
  foreach ($c in $cands) {
    if (-not $c.imageinfo) { continue }
    $ii = $c.imageinfo[0]
    if ($ii.mime -ne "image/jpeg") { continue }
    if ($ii.width -lt 900 -or $ii.height -lt 600) { continue }
    $ratio = $ii.width / $ii.height
    if ($ratio -lt 1.1 -or $ratio -gt 2.0) { continue }
    $lic = $ii.extmetadata.LicenseShortName.value
    if (-not $lic) { continue }
    $ok = $false
    foreach ($a in $allowed) { if ($lic -like "$a*") { $ok = $true } }
    if (-not $ok) { continue }
    $pick = $c; break
  }
  if (-not $pick) { Write-Host "no suitable image for $($t.name)"; continue }
  $ii = $pick.imageinfo[0]
  $done = $false
  for ($try = 1; $try -le 3 -and -not $done; $try++) {
    try { Invoke-WebRequest -Uri $ii.thumburl -OutFile $dest -Headers @{ "User-Agent" = $ua }; $done = $true }
    catch { Write-Host "  download retry $try"; Start-Sleep -Seconds (6 * $try) }
  }
  if (-not $done) { continue }
  $artist = ($ii.extmetadata.Artist.value -replace "<[^>]+>", "") -replace "\|", "/"
  $title = ($pick.title -replace "^File:", "") -replace "\|", "/"
  $rows += "| $($t.name).jpg | $title | $artist | $($ii.extmetadata.LicenseShortName.value) | $($ii.descriptionurl) |"
  Write-Host "ok $($t.name) <- $title"
  Start-Sleep -Seconds 3
}

$attrFile = Join-Path $outDir "ATTRIBUTION.md"
if (-not (Test-Path $attrFile)) {
  Set-Content -Path $attrFile -Value @("# Image attribution", "", "Photos are downloaded from Wikimedia Commons by scripts/fetch-images.ps1 and used under their stated open licences.", "Each row links to the original file page. Verify the licence on that page before reuse.", "", "| File | Title | Author | Licence | Source |", "| --- | --- | --- | --- | --- |")
}
if ($rows.Count -gt 0) { Add-Content -Path $attrFile -Value $rows }


