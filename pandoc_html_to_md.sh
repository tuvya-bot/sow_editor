#!/bin/bash

# Pandoc HTML to Markdown Converter
# Converts HTML files to GitHub-Flavored Markdown with full fidelity

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Default settings
OUTPUT_FORMAT="gfm"  # GitHub-Flavored Markdown
WRAP_MODE="none"     # Don't wrap lines
EXTRACT_MEDIA=""     # Media extraction directory

# Function to show usage
show_usage() {
    echo "🔄 Pandoc HTML to Markdown Converter"
    echo ""
    echo "Usage: $0 [OPTIONS] <input.html> [output.md]"
    echo ""
    echo "Options:"
    echo "  -f, --format FORMAT    Output format (default: gfm)"
    echo "                         Options: gfm, markdown, markdown_strict"
    echo "  -w, --wrap MODE        Text wrapping (default: none)"
    echo "                         Options: none, auto, preserve"
    echo "  -m, --media DIR        Extract media to directory"
    echo "  -b, --batch DIR        Batch convert all HTML files in directory"
    echo "  -h, --help             Show this help message"
    echo ""
    echo "Examples:"
    echo "  $0 file.html                           # Convert to file.md"
    echo "  $0 file.html output.md                 # Convert to specific output"
    echo "  $0 -f markdown file.html               # Use standard markdown"
    echo "  $0 -m images file.html                 # Extract images to 'images' folder"
    echo "  $0 -b ~/Desktop                        # Convert all HTML files on desktop"
    echo ""
    echo "Supported input formats:"
    echo "  - HTML files (.html, .htm)"
    echo "  - Web pages (with proper HTML structure)"
    echo "  - HTML fragments"
}

# Function to convert single file
convert_file() {
    local input_file="$1"
    local output_file="$2"
    
    # Validate input file
    if [[ ! -f "$input_file" ]]; then
        echo -e "${RED}❌ Error: Input file '$input_file' not found${NC}"
        return 1
    fi
    
    # Generate output filename if not provided
    if [[ -z "$output_file" ]]; then
        output_file="${input_file%.*}.md"
    fi
    
    echo -e "${BLUE}🔄 Converting: $input_file -> $output_file${NC}"
    
    # Build pandoc command
    local pandoc_cmd="pandoc"
    pandoc_cmd+=" -f html"
    pandoc_cmd+=" -t $OUTPUT_FORMAT"
    pandoc_cmd+=" --wrap=$WRAP_MODE"
    
    # Add media extraction if specified
    if [[ -n "$EXTRACT_MEDIA" ]]; then
        pandoc_cmd+=" --extract-media=$EXTRACT_MEDIA"
    fi
    
    # Add additional options for better conversion
    pandoc_cmd+=" --standalone"
    pandoc_cmd+=" --preserve-tabs"
    
    # Execute conversion
    if $pandoc_cmd "$input_file" -o "$output_file"; then
        echo -e "${GREEN}✅ Successfully converted: $output_file${NC}"
        
        # Show file size info
        local input_size=$(du -h "$input_file" | cut -f1)
        local output_size=$(du -h "$output_file" | cut -f1)
        echo -e "${YELLOW}📊 Size: $input_size (HTML) -> $output_size (MD)${NC}"
        
        return 0
    else
        echo -e "${RED}❌ Error: Conversion failed${NC}"
        return 1
    fi
}

# Function to batch convert files
batch_convert() {
    local directory="$1"
    
    if [[ ! -d "$directory" ]]; then
        echo -e "${RED}❌ Error: Directory '$directory' not found${NC}"
        return 1
    fi
    
    echo -e "${BLUE}🔍 Searching for HTML files in: $directory${NC}"
    
    # Find HTML files
    local html_files=()
    while IFS= read -r -d '' file; do
        html_files+=("$file")
    done < <(find "$directory" -maxdepth 1 -type f \( -name "*.html" -o -name "*.htm" \) -print0)
    
    if [[ ${#html_files[@]} -eq 0 ]]; then
        echo -e "${YELLOW}⚠️  No HTML files found in $directory${NC}"
        return 0
    fi
    
    echo -e "${GREEN}📁 Found ${#html_files[@]} HTML file(s)${NC}"
    echo ""
    
    local success_count=0
    local total_count=${#html_files[@]}
    
    for html_file in "${html_files[@]}"; do
        if convert_file "$html_file"; then
            ((success_count++))
        fi
        echo ""
    done
    
    echo -e "${GREEN}🎉 Batch conversion complete: $success_count/$total_count files converted${NC}"
}

# Function to show file preview
show_preview() {
    local file="$1"
    local lines="${2:-10}"
    
    echo -e "${BLUE}📄 Preview of $file (first $lines lines):${NC}"
    echo "----------------------------------------"
    head -n "$lines" "$file"
    echo "----------------------------------------"
}

# Parse command line arguments
BATCH_MODE=false
INPUT_FILE=""
OUTPUT_FILE=""

while [[ $# -gt 0 ]]; do
    case $1 in
        -f|--format)
            OUTPUT_FORMAT="$2"
            shift 2
            ;;
        -w|--wrap)
            WRAP_MODE="$2"
            shift 2
            ;;
        -m|--media)
            EXTRACT_MEDIA="$2"
            shift 2
            ;;
        -b|--batch)
            BATCH_MODE=true
            INPUT_FILE="$2"
            shift 2
            ;;
        -h|--help)
            show_usage
            exit 0
            ;;
        -*)
            echo -e "${RED}❌ Unknown option: $1${NC}"
            show_usage
            exit 1
            ;;
        *)
            if [[ -z "$INPUT_FILE" ]]; then
                INPUT_FILE="$1"
            elif [[ -z "$OUTPUT_FILE" ]]; then
                OUTPUT_FILE="$1"
            else
                echo -e "${RED}❌ Too many arguments${NC}"
                show_usage
                exit 1
            fi
            shift
            ;;
    esac
done

# Main execution
echo -e "${GREEN}🔄 Pandoc HTML to Markdown Converter${NC}"
echo -e "${BLUE}Format: $OUTPUT_FORMAT | Wrap: $WRAP_MODE${NC}"
if [[ -n "$EXTRACT_MEDIA" ]]; then
    echo -e "${BLUE}Media extraction: $EXTRACT_MEDIA${NC}"
fi
echo ""

# Validate input
if [[ -z "$INPUT_FILE" ]]; then
    echo -e "${RED}❌ Error: No input file or directory specified${NC}"
    show_usage
    exit 1
fi

# Execute based on mode
if [[ "$BATCH_MODE" == true ]]; then
    batch_convert "$INPUT_FILE"
else
    convert_file "$INPUT_FILE" "$OUTPUT_FILE"
    
    # Offer to show preview
    if [[ -f "${OUTPUT_FILE:-${INPUT_FILE%.*}.md}" ]]; then
        echo ""
        read -p "Show preview of converted file? (y/N): " -n 1 -r
        echo
        if [[ $REPLY =~ ^[Yy]$ ]]; then
            show_preview "${OUTPUT_FILE:-${INPUT_FILE%.*}.md}"
        fi
    fi
fi

echo -e "${GREEN}✨ Done!${NC}"
