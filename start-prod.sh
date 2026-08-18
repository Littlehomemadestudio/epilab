#!/bin/bash
# EpiLab production server with auto-restart watchdog
cd /home/z/my-project/.next/standalone

while true; do
  echo "[$(date)] Starting EpiLab production server..."
  node server.js > /home/z/my-project/dev.log 2>&1 &
  SERVER_PID=$!
  
  # Wait for server to be ready
  for i in $(seq 1 30); do
    sleep 2
    if curl -s -o /dev/null http://127.0.0.1:3000/ 2>/dev/null; then
      echo "[$(date)] Server ready (PID $SERVER_PID)"
      break
    fi
  done
  
  # Pre-warm textures and JS chunks
  curl -s http://127.0.0.1:3000/ > /tmp/page.html 2>/dev/null
  for url in $(grep -oE 'src="[^"]*"' /tmp/page.html 2>/dev/null | sed 's/src="//;s/"//'); do
    curl -s -o /dev/null "http://127.0.0.1:3000$url" 2>/dev/null
    sleep 0.2
  done
  for f in earth-blue-marble.jpg earth-night.jpg earth-topology.jpg earth-water.jpg earth-clouds.jpg world-110m.json; do
    curl -s -o /dev/null "http://127.0.0.1:3000/$f" 2>/dev/null
    sleep 0.2
  done
  echo "[$(date)] Pre-warmed all files"
  
  # Wait for server to die
  wait $SERVER_PID
  echo "[$(date)] Server died (exit code $?), restarting in 3s..."
  sleep 3
done
