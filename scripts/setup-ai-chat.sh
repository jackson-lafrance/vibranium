#!/bin/bash

# Vibranium AI Chat Setup Script
echo "🤖 Setting up Vibranium AI Chat System..."
echo

# Check if .env file exists
if [ ! -f .env ]; then
    echo "📝 Creating .env file from template..."
    cp .env.example .env
    echo "✅ .env file created"
else
    echo "📄 .env file already exists"
fi

echo
echo "🔑 OpenAI API Key Setup:"
echo "1. Visit https://platform.openai.com/"
echo "2. Sign up or log in to your account"
echo "3. Go to API Keys section"
echo "4. Create a new API key"
echo "5. Copy the key and paste it in your .env file:"
echo "   EXPO_PUBLIC_OPENAI_API_KEY=sk-your-api-key-here"
echo

# Check if OpenAI API key is configured
if grep -q "your_openai_api_key_here" .env 2>/dev/null; then
    echo "⚠️  Please configure your OpenAI API key in .env file"
    echo "   Current: EXPO_PUBLIC_OPENAI_API_KEY=your_openai_api_key_here"
    echo "   Replace 'your_openai_api_key_here' with your actual API key"
elif grep -q "EXPO_PUBLIC_OPENAI_API_KEY=sk-" .env 2>/dev/null; then
    echo "✅ OpenAI API key appears to be configured"
else
    echo "⚠️  OpenAI API key not found in .env file"
    echo "   Add: EXPO_PUBLIC_OPENAI_API_KEY=sk-your-api-key-here"
fi

echo
echo "💡 Tips for AI Chat System:"
echo "• The AI has access to your complete workout history"
echo "• Ask specific questions about your training"
echo "• Use multiple chat sessions for different topics"
echo "• The AI remembers context within each session"
echo
echo "📚 Example prompts to try:"
echo "• 'Analyze my recent workout performance'"
echo "• 'Create a push day workout for me'"
echo "• 'How can I improve my bench press?'"
echo "• 'Design a weekly workout schedule'"
echo
echo "🚀 Setup complete! Start the dev server and navigate to the Chat tab."
echo
