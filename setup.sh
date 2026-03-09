#!/bin/bash
# ============================================================
# Planix — Coffee Shop Layout Generator
# Setup script: install dependencies and build the project
# ============================================================

set -e

echo "📦 Installing dependencies..."
npm install

echo ""
echo "🔨 Building TypeScript..."
npm run build

echo ""
echo "✅ Setup complete!"
echo ""
echo "Run the following command to start the layout server:"
echo ""
echo "  ./start.sh"
echo ""
