$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$root = (Get-Location).Path
$outDir = Join-Path $root 'outputs/ui-redesign-test-plan'
$resultPath = Join-Path $outDir 'ui-source-contract-results.json'
$planPath = Join-Path $root 'docs/APP_UI_REDESIGN_TEST_PLAN.md'
$target = Join-Path $outDir 'AVFIT_Full_UI_Redesign_Test_Plan.xlsx'
$results = Get-Content $resultPath -Raw | ConvertFrom-Json
$manual = @()
foreach ($line in Get-Content $planPath) {
  if ($line -notmatch '^\|\s*([A-Z]+-\d+)\s*\|') { continue }
  $parts = $line.Trim('|').Split('|') | ForEach-Object { $_.Trim() }
  if ($parts.Count -lt 8 -or $parts[0] -eq 'ID' -or $parts[0] -match '^[-: ]+$') { continue }
  $manual += ,@($parts[0],$parts[1],$parts[2],$parts[3],$parts[4],$parts[5],$parts[6],$parts[7])
}
function XmlEscape([string]$value) { return [System.Security.SecurityElement]::Escape($value) }
function ColumnName([int]$n) {
  $name=''
  while($n -gt 0) { $r=($n-1)%26; $name=[char](65+$r)+$name; $n=[math]::Floor(($n-1)/26) }
  return $name
}
function MakeSheet([string[]]$headers,[object[]]$rows) {
  $sb=New-Object System.Text.StringBuilder
  [void]$sb.Append('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="30"/><sheetData>')
  $allRows=@(,@($headers)) + $rows
  for($ri=0;$ri -lt $allRows.Count;$ri++) {
    $rowNumber=$ri+1; [void]$sb.Append("<row r=`"$rowNumber`">")
    $values=$allRows[$ri]
    for($ci=0;$ci -lt $values.Count;$ci++) {
      $ref=(ColumnName ($ci+1))+"$rowNumber"; $value=XmlEscape ([string]$values[$ci]); $style=if($ri -eq 0){' s="1"'}else{''}
      [void]$sb.Append("<c r=`"$ref`" t=`"inlineStr`"$style><is><t xml:space=`"preserve`">$value</t></is></c>")
    }
    [void]$sb.Append('</row>')
  }
  [void]$sb.Append("</sheetData><autoFilter ref=`"A1:$(ColumnName $headers.Count)$($allRows.Count)`"/></worksheet>")
  return $sb.ToString()
}
$sourceRows=@()
foreach($c in $results.cases) { $sourceRows += ,@($c.id,$c.title,'Source and asset contract',$c.expected,$c.actual,$c.status) }
$manualRows=@()
foreach($c in $manual) { $manualRows += ,@($c[0],$c[1],$c[2],$c[3],$c[4],$c[5],$c[6],$c[7]) }
$summary=@(
  @('Source/asset contracts',$results.total,$results.passed,$results.failed,'Executed by scripts/test-ui-redesign-contracts.cjs'),
  @('Manual/device flows',$manual.Count,0,0,'Not Run until executed on target Android device/emulator'),
  @('GPS functional regressions',20,20,0,'Executed by scripts/test-gps-functional.cjs'),
  @('TypeScript check','1','1','0','npm run ts:check'),
  @('Backend changes',0,0,0,'UI-only scope; no backend code changed'),
  @('Total planned cases',($results.total+$manual.Count+20+1),($results.passed+20+1),$results.failed,'Manual device cases remain separate from source checks')
)
$summaryRows=@()
foreach($line in $summary) { $summaryRows += ,$line }

if(Test-Path -LiteralPath $target) { Remove-Item -LiteralPath $target -Force }
$stream=[System.IO.File]::Open($target,[System.IO.FileMode]::CreateNew)
$zip=New-Object System.IO.Compression.ZipArchive($stream,[System.IO.Compression.ZipArchiveMode]::Create,$false)
$encoding=New-Object System.Text.UTF8Encoding($false)
function AddEntry([string]$name,[string]$content) {
  $entry=$script:zip.CreateEntry($name)
  $writer=New-Object System.IO.StreamWriter($entry.Open(),$script:encoding)
  $writer.Write($content); $writer.Dispose()
}
AddEntry '[Content_Types].xml' '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/worksheets/sheet3.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>'
AddEntry '_rels/.rels' '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'
AddEntry 'xl/workbook.xml' '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Summary" sheetId="1" r:id="rId1"/><sheet name="Source Asset Tests" sheetId="2" r:id="rId2"/><sheet name="Manual Page Flows" sheetId="3" r:id="rId3"/></sheets></workbook>'
AddEntry 'xl/_rels/workbook.xml.rels' '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet3.xml"/><Relationship Id="rId4" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'
AddEntry 'xl/styles.xml' '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="10"/><name val="Arial"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="10"/><name val="Arial"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF9759B7"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" applyFont="1" applyFill="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>'
AddEntry 'xl/worksheets/sheet1.xml' (MakeSheet @('Area','Planned / executed','Passed','Failed','Execution note') $summaryRows)
AddEntry 'xl/worksheets/sheet2.xml' (MakeSheet @('ID','Case','Type','Expected result','Actual result','Status') $sourceRows)
AddEntry 'xl/worksheets/sheet3.xml' (MakeSheet @('ID','Page','Scenario / steps','Expected result','Actual result','Status','Type','Priority') $manualRows)
$zip.Dispose(); $stream.Dispose()
Write-Output "Workbook created: $target | source=$($sourceRows.Count), manual=$($manualRows.Count), GPS=20"

