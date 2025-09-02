# HTML to Markdown Conversion Guide

## 🚀 Quick Start

### Basic Conversion
```bash
# Convert single file
pandoc input.html -f html -t gfm -o output.md

# Convert with better formatting (recommended)
pandoc input.html -f html -t gfm --wrap=none --standalone -o output.md
```

### Batch Convert Desktop Files
```bash
# Run the helper script
./html2md_examples.sh

# Or manually convert all HTML files on desktop
cd ~/Desktop
for file in *.html; do 
    pandoc "$file" -f html -t gfm --wrap=none -o "${file%.html}.md"
done
```

## 📋 Pandoc Command Options

### Output Formats
- `-t gfm` → **GitHub-Flavored Markdown** (recommended)
- `-t markdown` → Standard Markdown
- `-t markdown_strict` → Strict Markdown compliance

### Key Options
- `--wrap=none` → Don't wrap long lines
- `--standalone` → Include document metadata
- `--preserve-tabs` → Keep tab characters
- `--extract-media=DIR` → Extract images to directory

## 🎯 Specific Use Cases

### 1. Convert HTML with Images
```bash
# Extract images to 'images' folder
pandoc input.html -f html -t gfm --extract-media=images -o output.md
```

### 2. Convert HTML with Tables
```bash
# Tables are automatically converted to Markdown tables
pandoc input.html -f html -t gfm --wrap=none -o output.md
```

### 3. Convert HTML with Code Blocks
```bash
# Code blocks with syntax highlighting are preserved
pandoc input.html -f html -t gfm --wrap=none -o output.md
```

**Input HTML:**
```html
<pre><code class="language-python">
print("Hello World")
</code></pre>
```

**Output Markdown:**
```python
print("Hello World")
```

### 4. Convert Complex HTML Documents
```bash
# Full conversion with all features
pandoc input.html \
    -f html \
    -t gfm \
    --wrap=none \
    --standalone \
    --extract-media=media \
    --preserve-tabs \
    -o output.md
```

## 🛠️ Using the Conversion Scripts

### Method 1: Advanced Script
```bash
# Use the comprehensive script
./pandoc_html_to_md.sh input.html output.md

# With options
./pandoc_html_to_md.sh -f gfm -m images input.html

# Batch convert directory
./pandoc_html_to_md.sh -b ~/Desktop
```

### Method 2: Quick Examples
```bash
# Run examples and convert desktop files
./html2md_examples.sh
```

## 📁 File Location Examples

### Convert from Desktop
```bash
# Single file
pandoc ~/Desktop/document.html -f html -t gfm -o ~/Desktop/document.md

# All HTML files on desktop
cd ~/Desktop
for file in *.html; do
    pandoc "$file" -f html -t gfm --wrap=none -o "${file%.html}.md"
done
```

### Convert from Downloads
```bash
# Single file from Downloads
pandoc ~/Downloads/webpage.html -f html -t gfm -o ~/Downloads/webpage.md

# Batch convert Downloads folder
cd ~/Downloads
for file in *.html; do
    pandoc "$file" -f html -t gfm --wrap=none -o "${file%.html}.md"
done
```

## 🎨 What Gets Converted

### ✅ Preserved Elements
- **Headers** (`<h1>` → `# Header`)
- **Bold/Italic** (`<strong>` → `**bold**`)
- **Links** (`<a href>` → `[text](url)`)
- **Images** (`<img>` → `![alt](url)`)
- **Tables** (HTML tables → Markdown tables)
- **Code blocks** (with syntax highlighting)
- **Lists** (ordered and unordered)
- **Blockquotes** (`<blockquote>` → `> quote`)

### ⚠️ Partially Converted
- **CSS styles** (converted to equivalent Markdown where possible)
- **Complex layouts** (simplified to linear Markdown)
- **JavaScript** (removed, only static content preserved)

### ❌ Not Converted
- **Interactive elements** (forms, buttons)
- **CSS animations**
- **Embedded media** (videos, audio - links preserved)

## 🔧 Troubleshooting

### Common Issues

1. **File not found**
   ```bash
   # Check file exists
   ls -la ~/Desktop/*.html
   ```

2. **Permission denied**
   ```bash
   # Make scripts executable
   chmod +x pandoc_html_to_md.sh
   chmod +x html2md_examples.sh
   ```

3. **Pandoc not found**
   ```bash
   # Install pandoc
   brew install pandoc
   ```

4. **Large files**
   ```bash
   # For very large HTML files, add memory options
   pandoc +RTS -M2G -RTS input.html -f html -t gfm -o output.md
   ```

### Quality Check
```bash
# Compare file sizes
ls -lh input.html output.md

# Preview converted file
head -20 output.md

# Check for conversion issues
grep -n "ERROR\|WARNING" output.md
```

## 📊 Example Conversions

### Simple HTML Document
**Input (document.html):**
```html
<!DOCTYPE html>
<html>
<head>
    <title>My Document</title>
</head>
<body>
    <h1>Welcome</h1>
    <p>This is a <strong>sample</strong> document.</p>
    <ul>
        <li>Item 1</li>
        <li>Item 2</li>
    </ul>
</body>
</html>
```

**Command:**
```bash
pandoc document.html -f html -t gfm -o document.md
```

**Output (document.md):**
```markdown
# Welcome

This is a **sample** document.

- Item 1
- Item 2
```

### HTML with Table
**Input:**
```html
<table>
    <tr><th>Name</th><th>Age</th></tr>
    <tr><td>John</td><td>25</td></tr>
    <tr><td>Jane</td><td>30</td></tr>
</table>
```

**Output:**
```markdown
| Name | Age |
|------|-----|
| John | 25  |
| Jane | 30  |
```

## 🎯 Integration with SOW Editor

After conversion, you can:

1. **Load into SOW Editor**
   ```bash
   # Copy converted files to SOW Editor directory
   cp ~/Desktop/*.md "/Users/tuvyakhatter/Desktop/sow_editor copy/"
   ```

2. **Upload to S3**
   ```bash
   # Use existing S3 upload scripts
   aws s3 cp document.md s3://your-bucket/templates/
   ```

3. **Use in React App**
   - Load with TemplateLoader component
   - Edit with Slate.js editor
   - Process with Claude AI

## 📝 Next Steps

1. **Find your HTML file** on desktop or downloads
2. **Run conversion** using pandoc or scripts
3. **Review output** for quality
4. **Import into SOW Editor** for further editing
5. **Upload to S3** for team access

---

*Need help? Check the troubleshooting section or run `./html2md_examples.sh` for interactive conversion.*
