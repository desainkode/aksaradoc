# Run after picture-browser.mjs and edge-fixtures.mjs (Chrome) on a machine with desktop Word.
$ErrorActionPreference = 'Stop'
$dir = (Resolve-Path (Join-Path $PSScriptRoot '../releases/fidelity/chrome')).Path
python (Join-Path $PSScriptRoot 'verify-word-edges.py') --prepare
if ($LASTEXITCODE) { exit $LASTEXITCODE }
$run = New-Item -ItemType Directory -Path (Join-Path $dir ("check-" + [guid]::NewGuid().ToString("N")))
$word = New-Object -ComObject Word.Application
try {
    $word.Visible = $false
    $word.DisplayAlerts = 0
    $word.AutomationSecurity = 3
    foreach ($name in 'brush-manual', 'brush-1x', 'brush', 'curves-manual', 'curves-1x', 'curves', 'fine-manual', 'fine-1x', 'fine') {
        Write-Output "Processing $name"
        $path = Join-Path $run.FullName "$name.docx"
        Copy-Item -LiteralPath (Join-Path $dir "$name.docx") -Destination $path
        $doc = $word.Documents.Open($path, $false, $true, $false)
        try {
            $image = $doc.InlineShapes.Item(1)
            $effect = $image.Fill.PictureEffects.Item(1)
            if ($effect.Type -ne 1) { throw 'Missing native background removal effect' }
            $doc.SaveAs2((Join-Path $run.FullName "$name-open.docx"),16)
            # Force Word to recompute the mask without changing the final selection.
            $left = $effect.EffectParameters.Item(1)
            $left.Value = 0.001
            $left.Value = 0.0
            $doc.SaveAs2((Join-Path $run.FullName "$name-recomputed.docx"),16)
        } finally { $doc.Close(0) }
    }
    Write-Output "Verified native effects in Word $($word.Version)"
} finally { $word.Quit(0) }
python (Join-Path $PSScriptRoot 'verify-word-edges.py') $run.FullName
exit $LASTEXITCODE
