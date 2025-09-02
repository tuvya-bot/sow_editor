#!/usr/bin/env python3
"""
HTML to Markdown Converter
Converts HTML files to clean Markdown format
"""

import html2text
import sys
import os
import argparse
from pathlib import Path
import re

def setup_html2text():
    """Configure html2text converter with optimal settings"""
    h = html2text.HTML2Text()
    
    # Configuration for clean markdown output
    h.ignore_links = False
    h.ignore_images = False
    h.ignore_emphasis = False
    h.body_width = 0  # Don't wrap lines
    h.unicode_snob = True  # Use unicode characters
    h.escape_snob = True  # Escape special characters
    h.mark_code = True  # Mark code blocks
    h.wrap_links = False  # Don't wrap links
    h.skip_internal_links = False
    h.inline_links = True  # Use inline link format
    h.protect_links = True
    h.ignore_tables = False  # Convert tables
    h.single_line_break = False  # Use proper line breaks
    
    return h

def clean_markdown(markdown_text):
    """Clean up the converted markdown"""
    # Remove excessive blank lines
    markdown_text = re.sub(r'\n\s*\n\s*\n', '\n\n', markdown_text)
    
    # Fix heading spacing
    markdown_text = re.sub(r'\n(#{1,6})', r'\n\n\1', markdown_text)
    
    # Clean up list formatting
    markdown_text = re.sub(r'\n(\s*[-*+])', r'\n\1', markdown_text)
    
    # Remove trailing whitespace
    lines = [line.rstrip() for line in markdown_text.split('\n')]
    markdown_text = '\n'.join(lines)
    
    return markdown_text.strip()

def convert_html_file(input_path, output_path=None, clean=True):
    """Convert a single HTML file to Markdown"""
    try:
        # Read HTML file
        with open(input_path, 'r', encoding='utf-8') as f:
            html_content = f.read()
        
        # Setup converter
        h = setup_html2text()
        
        # Convert to markdown
        markdown_content = h.handle(html_content)
        
        # Clean up if requested
        if clean:
            markdown_content = clean_markdown(markdown_content)
        
        # Determine output path
        if output_path is None:
            input_file = Path(input_path)
            output_path = input_file.with_suffix('.md')
        
        # Write markdown file
        with open(output_path, 'w', encoding='utf-8') as f:
            f.write(markdown_content)
        
        print(f"✅ Converted: {input_path} -> {output_path}")
        return True
        
    except Exception as e:
        print(f"❌ Error converting {input_path}: {e}")
        return False

def convert_html_string(html_string, clean=True):
    """Convert HTML string to Markdown"""
    h = setup_html2text()
    markdown_content = h.handle(html_string)
    
    if clean:
        markdown_content = clean_markdown(markdown_content)
    
    return markdown_content

def batch_convert(directory, pattern="*.html"):
    """Convert all HTML files in a directory"""
    directory = Path(directory)
    html_files = list(directory.glob(pattern))
    
    if not html_files:
        print(f"No HTML files found in {directory}")
        return
    
    print(f"Found {len(html_files)} HTML files to convert...")
    
    success_count = 0
    for html_file in html_files:
        if convert_html_file(html_file):
            success_count += 1
    
    print(f"\n🎉 Successfully converted {success_count}/{len(html_files)} files")

def main():
    parser = argparse.ArgumentParser(description='Convert HTML files to Markdown')
    parser.add_argument('input', help='Input HTML file or directory')
    parser.add_argument('-o', '--output', help='Output markdown file (for single file conversion)')
    parser.add_argument('-b', '--batch', action='store_true', help='Batch convert all HTML files in directory')
    parser.add_argument('--no-clean', action='store_true', help='Skip markdown cleanup')
    parser.add_argument('--pattern', default='*.html', help='File pattern for batch conversion (default: *.html)')
    
    args = parser.parse_args()
    
    input_path = Path(args.input)
    
    if not input_path.exists():
        print(f"❌ Error: {input_path} does not exist")
        sys.exit(1)
    
    clean = not args.no_clean
    
    if input_path.is_file():
        # Single file conversion
        convert_html_file(input_path, args.output, clean)
    elif input_path.is_dir():
        # Directory conversion
        if args.batch:
            batch_convert(input_path, args.pattern)
        else:
            print("❌ Error: Directory provided but --batch flag not set")
            print("Use --batch flag to convert all HTML files in the directory")
            sys.exit(1)
    else:
        print(f"❌ Error: {input_path} is neither a file nor directory")
        sys.exit(1)

if __name__ == "__main__":
    # Check if html2text is installed
    try:
        import html2text
    except ImportError:
        print("❌ html2text not installed. Installing...")
        os.system("pip3 install html2text")
        import html2text
    
    main()
