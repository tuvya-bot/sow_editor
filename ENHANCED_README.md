# Enhanced SOW Editor

A professional Statement of Work editor with advanced formatting preservation and rich content display capabilities.

## 🌟 New Features

### Enhanced Formatting Support
- **Preserved HTML/CSS Styling**: Maintains original document formatting from Google Docs exports
- **Professional Typography**: Clean, readable fonts and spacing
- **Rich Table Support**: Enhanced table styling with hover effects and proper borders
- **Image Handling**: Proper image display with captions and responsive sizing
- **CSS Class Mapping**: Automatic conversion of document-specific CSS classes to professional styles

### Dual View Modes
- **Preview Mode**: Professional document display with preserved formatting
- **Edit Mode**: Full Slate.js editor with rich text capabilities
- **Seamless Switching**: Toggle between modes without losing content

### MAP Template Integration
- **Pre-loaded Template**: MAP Mobilize SOW Template with full formatting
- **Professional Layout**: Enterprise-grade document presentation
- **Responsive Design**: Works on desktop, tablet, and mobile devices

## 🚀 Quick Start

### Option 1: Enhanced Startup Script
```bash
./start-enhanced.sh
```

### Option 2: Manual Setup
```bash
# Install dependencies
npm install

# Start the enhanced editor
npm start
```

### Option 3: Demo Page
Open `enhanced-sow-demo.html` in your browser for a quick preview.

## 📋 Template Features

### MAP Mobilize SOW Template
The enhanced editor includes the complete MAP (Migration Acceleration Program) Mobilize SOW Template with:

- **Professional Header**: Company logos and document metadata
- **Structured Sections**: 
  - Project Overview
  - Project Approach
  - Requirements
  - Success Criteria
  - Scope of Work
  - Team Contacts
  - RACI Matrix
  - And more...

- **Rich Formatting**:
  - Professional tables with proper styling
  - Hierarchical headings
  - Bullet points and numbered lists
  - Highlighted text and emphasis
  - Proper spacing and typography

## 🎨 Styling Features

### Professional CSS Classes
The editor automatically maps document-specific CSS classes to professional styles:

```css
.c47.c160 → Large title styling
.c47.c27  → Section headings with underlines
.c47.c92  → Subsection titles
.c47.c73  → Table headers
.c73.c45  → Highlighted table cells
```

### Responsive Design
- Mobile-friendly layout
- Tablet optimization
- Desktop full-screen experience
- Print-ready formatting

### Dark/Light Theme Support
- Professional light theme (default)
- High contrast for accessibility
- Print-optimized styles

## 🔧 Technical Implementation

### Enhanced Components
- `EnhancedSOWEditor.js`: Main editor component with dual-mode support
- `EnhancedSOWEditor.css`: Professional styling system
- `AppEnhanced.js`: Enhanced application wrapper

### Content Processing
- HTML content preservation
- CSS class mapping
- Image path resolution
- Table structure maintenance

### Editor Features
- Slate.js integration for rich text editing
- CriticMarkup support for change tracking
- Real-time preview updates
- Keyboard shortcuts

## 📁 File Structure

```
sow_editor copy/
├── src/
│   ├── components/
│   │   ├── EnhancedSOWEditor.js     # Main enhanced editor
│   │   ├── EnhancedSOWEditor.css    # Professional styles
│   │   └── ...
│   ├── AppEnhanced.js               # Enhanced app wrapper
│   ├── indexEnhanced.js             # Enhanced entry point
│   └── ...
├── public/
│   ├── MAPMobilizeSOWTemplate.md    # Template file
│   ├── images/                      # Template images
│   └── ...
├── enhanced-sow-demo.html           # Demo page
├── start-enhanced.sh                # Startup script
└── ENHANCED_README.md               # This file
```

## 🎯 Usage Guide

### Loading the MAP Template
1. Start the enhanced editor
2. Click "Load MAP Mobilize SOW Template (Enhanced)"
3. Switch between Preview and Edit modes
4. Customize content as needed

### Editing Features
- **Bold**: Ctrl/Cmd + B
- **Italic**: Ctrl/Cmd + I
- **Underline**: Ctrl/Cmd + U
- **Headers**: Use toolbar or markdown syntax
- **Tables**: Visual table editor
- **Images**: Drag and drop support

### Export Options
- **PDF**: Print to PDF from preview mode
- **Markdown**: Export as enhanced markdown
- **HTML**: Export with preserved styling

## 🔍 Preview vs Edit Mode

### Preview Mode
- Professional document display
- Preserved HTML/CSS formatting
- Print-ready layout
- Read-only viewing
- Professional typography

### Edit Mode
- Full Slate.js editor
- Rich text formatting
- Real-time editing
- Toolbar controls
- Change tracking

## 🎨 Customization

### CSS Variables
Customize the professional theme by modifying CSS variables:

```css
:root {
  --primary-color: #3b82f6;
  --text-color: #1e293b;
  --background-color: #f8fafc;
  --border-color: #e2e8f0;
}
```

### Template Customization
- Modify `MAPMobilizeSOWTemplate.md` for custom content
- Update CSS classes for different styling
- Add custom components for specific needs

## 🚀 Performance

### Optimizations
- Lazy loading of large content
- Efficient HTML processing
- Optimized CSS delivery
- Responsive image handling

### Browser Support
- Chrome 90+
- Firefox 88+
- Safari 14+
- Edge 90+

## 🔧 Development

### Adding New Templates
1. Place template file in `public/` directory
2. Update template loader in `EnhancedSOWEditor.js`
3. Add CSS styling for template-specific classes
4. Test in both preview and edit modes

### Custom Styling
1. Add CSS classes to `EnhancedSOWEditor.css`
2. Map document classes in `processHTMLContent()`
3. Test responsive behavior
4. Verify print compatibility

## 📝 Known Issues

### Current Limitations
- Large images may affect performance
- Complex table editing in edit mode
- Some CSS classes may need manual mapping

### Planned Improvements
- Enhanced table editor
- Image optimization
- More template options
- Export improvements

## 🤝 Contributing

### Development Setup
1. Clone the repository
2. Install dependencies: `npm install`
3. Start development: `./start-enhanced.sh`
4. Make changes and test
5. Submit pull request

### Code Style
- Use ESLint configuration
- Follow React best practices
- Maintain CSS organization
- Add comments for complex logic

## 📄 License

This enhanced SOW editor is provided for educational and development purposes. Ensure compliance with your organization's policies before production use.

## 🆘 Support

### Troubleshooting
- Check browser console for errors
- Verify template files are in `public/` directory
- Ensure all dependencies are installed
- Try clearing browser cache

### Getting Help
- Check the original SOW editor documentation
- Review the enhanced features guide
- Test with the demo HTML file
- Verify React development server is running

---

**Enhanced SOW Editor** - Professional document editing with preserved formatting
