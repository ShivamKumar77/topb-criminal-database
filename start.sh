#!/bin/bash
echo ""
echo "  ===================================================="
echo "   ToPB Criminal Database - Sasaram Post"
echo "  ===================================================="
echo ""

# Check Node.js
if ! command -v node &> /dev/null; then
    echo "  ERROR: Node.js not installed!"
    echo "  Install from: https://nodejs.org"
    exit 1
fi

# Install deps if needed
if [ ! -d "node_modules" ]; then
    echo "  Installing dependencies..."
    npm install
fi

echo "  Server starting at: http://localhost:3000"
echo "  Default login: admin / admin123"
echo ""
echo "  Press Ctrl+C to stop."
echo "  ===================================================="
echo ""

node server.js
