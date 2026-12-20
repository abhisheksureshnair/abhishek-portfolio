$ErrorActionPreference = "Stop"

$blender = "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe"
$outDir = "public/story/models"
New-Item -ItemType Directory -Path $outDir -Force | Out-Null

Write-Host "==> Generating gateway-of-awakening.glb"
& $blender --background --python tools/blender/build_gateway_arch.py -- "$outDir/gateway-of-awakening.glb"

Write-Host "==> Generating hero-floating-island.glb"
& $blender --background --python tools/blender/build_floating_island.py -- "$outDir/hero-floating-island.glb"

Write-Host "==> Generating cypress-tree.glb & broadleaf-tree.glb"
& $blender --background --python tools/blender/build_foliage_kit.py -- "$outDir"

Get-ChildItem $outDir -Filter "*.glb" | Format-Table Name, Length
