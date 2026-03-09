#!/bin/bash
# ============================================================
# Planix — Coffee Shop Layout Generator
# Start the layout visualization server
# ============================================================

set -e

# Default values
PORT="${PORT:-3000}"
BAR_FRONT="${BAR_FRONT:-./data/bar_front}"
BAR_BACK="${BAR_BACK:-./data/bar_back}"
KITCHEN="${KITCHEN:-./data/kitchen}"

# Build first (in case source changed)
echo "🔨 Building..."
npx tsc 2>/dev/null || npm run build

echo ""
echo "🚀 Starting layout server on port ${PORT}..."
echo ""

node dist/server.js \
  --bar-front "$BAR_FRONT" \
  --bar-back "$BAR_BACK" \
  --kitchen "$KITCHEN" \
  --port "$PORT"
