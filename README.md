# SOW Editor

A React-based Statement of Work editor with Claude AI integration via AWS Bedrock.

## Features

- Rich text editing with Slate.js
- Real-time Claude AI assistance via AWS Bedrock
- Inline text controls for suggestions
- Document state management with Zustand
- Export capabilities (PDF/DOCX ready)
- Change tracking and undo/redo

## Setup

1. **Install dependencies:**
```bash
npm install
```

2. **Configure AWS credentials:**
Set up your AWS credentials using one of these methods:
- AWS CLI: `aws configure`
- Environment variables: `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY`
- IAM roles (if running on EC2)

3. **Set environment variables (optional):**
Create a `.env` file:
```
REACT_APP_AWS_REGION=us-east-1
```

4. **Start the development server:**
```bash
npm start
```

## Project Structure

```
src/
├── components/
│   ├── SOWEditor.js       # Main Slate.js editor
│   ├── ChatPanel.js       # Claude chat interface
│   ├── InlineControls.js  # Text selection controls
│   └── Toolbar.js         # Rich text formatting
├── services/
│   └── bedrockService.js  # AWS Bedrock integration
└── stores/
    └── sowStore.js        # Zustand state management
```

## AWS Bedrock Setup

Ensure you have:
1. AWS Bedrock access enabled in your region
2. Claude 3 model access requested and approved
3. Proper IAM permissions for Bedrock API calls

## Usage

1. Start typing in the editor
2. Select text to see inline controls
3. Use the chat panel to get Claude's assistance
4. Use toolbar for rich text formatting
5. All changes are tracked for undo/redo