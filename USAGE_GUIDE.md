# SOW Editor - Preview & Accept/Reject System

## How to Use the Preview System

The SOW Editor now works exactly like this chat interface - it shows you previews of changes before applying them, and you can accept or reject each suggestion.

### Basic Usage

1. **Start the application:**
   ```bash
   npm start
   ```

2. **Write some content** in the editor (left side)

3. **Ask for help** in the chat panel (right side). Try these commands:
   - `"hi"` - Get a friendly greeting (no changes)
   - `"improve my writing"` - Get suggestions to improve your content
   - `"add a template"` - Get a professional SOW template
   - `"fix any errors"` - Correct grammar and formatting issues

### How Previews Work

When you ask for changes:

1. **AI analyzes** your request and current content
2. **Preview appears** in the editor with highlighted changes
3. **Chat shows** a preview summary with Accept/Reject buttons
4. **You choose** to accept ✅ or reject ❌ the changes

### Preview Controls

- **✅ Accept Changes** - Apply the changes to your document
- **❌ Reject Changes** - Remove the preview and keep original text
- **✏️ Modify** - Ask for adjustments to the suggestion

### What Gets Previews

- ✅ Content improvements
- ✅ Template additions
- ✅ Grammar fixes
- ✅ Structure changes

### What Doesn't Get Previews

- ❌ Simple greetings ("hi", "hello", "thanks")
- ❌ General questions ("what can you do?", "how does this work?")
- ❌ Requests when there's no content to work with

### Example Workflow

1. Type: `"This is my project timeline"`
2. Ask: `"improve my writing"`
3. See preview in editor with highlighted changes
4. Click ✅ **Accept Changes** or ❌ **Reject Changes**
5. Changes are applied or removed based on your choice

### Tips

- Always write some content first before asking for improvements
- Be specific in your requests ("fix grammar" vs "make it better")
- You can accept some suggestions and reject others
- The system only creates previews when actually needed

That's it! The interface is now clean and simple - just like this chat where you see previews before changes are applied.
