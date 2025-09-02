#!/bin/bash

# SOW Editor - Local Development Setup Script
# This script sets up and runs the SOW Editor application

echo "🚀 Starting SOW Editor Setup..."

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js first."
    echo "Visit: https://nodejs.org/"
    exit 1
fi

# Check if npm is installed
if ! command -v npm &> /dev/null; then
    echo "❌ npm is not installed. Please install npm first."
    exit 1
fi

echo "✅ Node.js and npm are installed"

# Install dependencies if node_modules doesn't exist
if [ ! -d "node_modules" ]; then
    echo "📦 Installing dependencies..."
    npm install
    if [ $? -ne 0 ]; then
        echo "❌ Failed to install dependencies"
        exit 1
    fi
    echo "✅ Dependencies installed successfully"
else
    echo "✅ Dependencies already installed"
fi

# Check for AWS credentials (optional)
echo "🔍 Checking AWS configuration..."
if [ -z "$AWS_ACCESS_KEY_ID" ] && [ -z "$AWS_PROFILE" ] && [ ! -f ~/.aws/credentials ]; then
    echo "⚠️  AWS credentials not found. You can:"
    echo "   1. Set AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY environment variables"
    echo "   2. Run 'aws configure' to set up credentials"
    echo "   3. Use IAM roles if running on EC2"
    echo "   Note: AWS Bedrock features will not work without proper credentials"
else
    echo "✅ AWS credentials configured"
fi

# Set default environment variables if not set
export REACT_APP_AWS_REGION=${REACT_APP_AWS_REGION:-us-east-1}

echo "🌍 Using AWS Region: $REACT_APP_AWS_REGION"

# Start the development server
echo "🚀 Starting development server..."
echo "📝 SOW Editor will be available at: http://localhost:3000"
echo "🤖 Claude AI integration via AWS Bedrock"
echo ""
echo "Press Ctrl+C to stop the server"
echo ""

npm start