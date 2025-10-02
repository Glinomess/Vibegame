# Quick CTOP Launcher
# Simple script to start ctop container monitoring

Write-Host "Starting ctop container monitor..." -ForegroundColor Green
Write-Host "Press 'q' to quit when done monitoring." -ForegroundColor Yellow

docker run --rm -ti --name ctop --net host `
    -v /var/run/docker.sock:/var/run/docker.sock `
    quay.io/vektorlab/ctop:latest
