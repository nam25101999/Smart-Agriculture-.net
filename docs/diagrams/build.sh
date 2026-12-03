#!/usr/bin/env bash
# Xuất mọi sơ đồ trong src/*.mmd ra svg/*.svg (web) và png/*.png (Word, slide) bằng mermaid-cli.
# Cần Node.js. Nếu Puppeteer không tự tải được Chrome, đặt PUPPETEER_EXECUTABLE_PATH tới Chrome/Chromium sẵn có.
set -euo pipefail
cd "$(dirname "$0")"
python3 diagrams.py
mkdir -p svg png
MMDC="${MMDC:-npx -y -p @mermaid-js/mermaid-cli@11.4.2 mmdc}"
for f in src/*.mmd; do
  name=$(basename "$f" .mmd)
  echo "→ $name"
  $MMDC -q -i "$f" -o "svg/$name.svg" -c mermaid.config.json -p puppeteer.config.json -b white
  $MMDC -q -i "$f" -o "png/$name.png" -c mermaid.config.json -p puppeteer.config.json -b white -w 1600 -s 2
done
