#!/bin/bash

# Enhanced SOW Editor Production Deployment Script
echo "🚀 Preparing Enhanced SOW Editor for Production..."

# Check if we're in the right directory
if [ ! -f "package.json" ]; then
    echo "❌ Error: package.json not found. Please run this script from the sow_editor copy directory."
    exit 1
fi

# Install dependencies
echo "📦 Installing production dependencies..."
npm ci --production

# Switch to enhanced version
echo "🔄 Switching to enhanced version..."
if [ ! -f "src/index.js.backup" ]; then
    cp src/index.js src/index.js.backup
fi

if [ ! -f "src/App.js.backup" ]; then
    cp src/App.js src/App.js.backup
fi

cp src/indexEnhanced.js src/index.js
cp src/AppEnhanced.js src/App.js

# Build for production
echo "🏗️ Building for production..."
npm run build

# Create deployment package
echo "📦 Creating deployment package..."
mkdir -p dist/enhanced-sow-editor
cp -r build/* dist/enhanced-sow-editor/
cp enhanced-sow-demo.html dist/enhanced-sow-editor/
cp ENHANCED_README.md dist/enhanced-sow-editor/README.md

# Create deployment info
cat > dist/enhanced-sow-editor/deployment-info.txt << EOF
Enhanced SOW Editor - Production Build
=====================================

Build Date: $(date)
Version: Enhanced v1.0
Features: 
  - Professional formatting preservation
  - MAP Mobilize SOW Template
  - Dual view modes (Preview/Edit)
  - Responsive design
  - Print-ready output

Deployment:
  1. Upload contents to your web server
  2. Ensure MAPMobilizeSOWTemplate.md is accessible
  3. Configure any environment variables
  4. Test the application

Files:
  - index.html: Main application
  - enhanced-sow-demo.html: Standalone demo
  - static/: CSS, JS, and other assets
  - MAPMobilizeSOWTemplate.md: Template file
  - images/: Template images

Support: See README.md for detailed documentation
EOF

echo "✅ Production build complete!"
echo ""
echo "📁 Deployment files created in: dist/enhanced-sow-editor/"
echo "🌐 Upload the contents to your web server"
echo "📋 Demo available at: enhanced-sow-demo.html"
echo ""
echo "Next steps:"
echo "  1. Test locally: serve -s dist/enhanced-sow-editor"
echo "  2. Deploy to your web server"
echo "  3. Configure environment variables if needed"
echo "  4. Test the MAP template loading"
