# Copies the bespoke generated Seet (Brancherz x Nymera) studio images into frontend\public\images\
$dest = Join-Path (Split-Path -Parent $PSScriptRoot) "frontend\public\images"
New-Item -ItemType Directory -Force -Path $dest | Out-Null

$srcDir = "C:\Users\DELL\.gemini\antigravity\brain\9ef3b546-9f77-4522-beb1-620344e56df7"
$map = @{
    "hero_falcon_1798379455035.jpg"   = "hero-falcon.jpg"
    "services_nest_1798379318297.jpg" = "services-nest.jpg"
    "about_falcon_1798379358217.jpg"  = "about-falcon.jpg"
    "contact_falcon_1798379373149.jpg" = "contact-falcon.jpg"
    "srv_discovery_1798382741769.jpg" = "srv-discovery.jpg"
    "srv_strategy_1798382758143.jpg"  = "srv-strategy.jpg"
    "srv_identity_1798379316135.jpg"  = "srv-identity.jpg"
    "srv_video_1798379333708.jpg"     = "srv-video.jpg"
    "srv_trends_1798382783534.jpg"    = "srv-trends.jpg"
}

foreach ($k in $map.Keys) {
    $src = Join-Path $srcDir $k
    $dst = Join-Path $dest $map[$k]
    if (Test-Path $src) {
        Copy-Item -Path $src -Destination $dst -Force
        Write-Host "Copied $($map[$k])"
    }
}
Write-Host "Done! Refresh http://localhost:3000/services to see the photorealistic 3D studio cards."
