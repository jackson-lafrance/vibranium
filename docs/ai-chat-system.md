# Vibranium AI Chat System - Ironman Training Coach

## Overview

The Vibranium AI Chat System is a sophisticated **Ironman training coach** powered by OpenAI's GPT-4o-mini model. It provides personalized triathlon coaching, race strategy, and performance insights based on your complete swim-bike-run training history and Strava data.

## Features

### 🏊‍♀️🚴‍♀️🏃‍♀️ **Elite Ironman Coaching**
- **Triathlon Periodization**: Creates structured training plans leading to race day
- **Discipline Analysis**: Analyzes swimming, cycling, and running performance separately
- **Race Strategy**: Pacing plans, nutrition strategy, and transition optimization
- **Performance Tracking**: Power zones, heart rate training, and pace targets
- **Technique Coaching**: Stroke analysis, bike fit, running form corrections
- **Brick Workouts**: Bike-to-run transition training and multi-sport sessions

### 💬 Advanced Chat Features
- **Multiple Chat Sessions**: Create and manage multiple conversation threads
- **Context Awareness**: AI remembers your workout history and profile data
- **Real-time Responses**: Fast, intelligent responses powered by OpenAI
- **Persistent Storage**: Chat history saved locally on your device
- **Session Management**: Create, delete, and switch between chat sessions

### 📊 Data Integration
- **Workout History**: Access to your complete workout session history
- **Performance Metrics**: Weekly stats including workouts completed, duration, and calories
- **Personal Profile**: Uses your physical attributes for personalized advice
- **Streak Tracking**: Incorporates your current workout streak into recommendations

## Setup Instructions

### 1. Environment Configuration

Copy `.env.example` to `.env` and configure your OpenAI API key:

```bash
cp .env.example .env
```

Add your OpenAI API key to the `.env` file:
```
EXPO_PUBLIC_OPENAI_API_KEY=sk-your-openai-api-key-here
```

### 2. Get OpenAI API Key

1. Visit [OpenAI Platform](https://platform.openai.com/)
2. Sign up or log in to your account
3. Go to API Keys section
4. Create a new API key
5. Copy and paste it into your `.env` file

### 3. Install Dependencies

No additional dependencies are required - the chat system uses the existing React Native fetch API.

## System Prompt Engineering

The AI assistant uses a comprehensive system prompt that includes:

### Core Identity
- Expert personal trainer with evidence-based fitness knowledge
- Specializes in strength training, cardio, nutrition, and recovery
- Maintains supportive, motivating, and professional tone

### Dynamic User Context
- **Personal Information**: Name, age, gender, height, weight
- **Performance Data**: Current streak, recent workouts, weekly stats
- **Workout History**: Recent workout sessions with details
- **Available Workouts**: User's workout library

### Safety Guidelines
- Emphasizes proper form over heavy weights
- Recommends rest when overtraining signs are present
- Suggests medical consultation for pain or injury concerns
- Never diagnoses medical conditions

### Response Format
- Clear, structured advice with specific numbers
- Actionable recommendations
- Encouraging and motivating tone
- Follow-up questions to maintain engagement

## Architecture

### Components

#### `AIChatService`
- Handles all AI chat functionality
- Manages chat sessions and message storage
- Generates system prompts with user context
- Interfaces with OpenAI API

#### `ChatInterface`
- Main chat UI component
- Real-time message display
- Input handling and validation
- Loading states and error handling

#### `ChatScreen`
- Main chat screen with session management
- Session list view
- Create/delete session functionality
- Navigation between chat sessions

### Data Models

#### `ChatMessage`
```typescript
interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  workoutContext?: {
    workoutId?: string;
    sessionId?: string;
    exerciseName?: string;
  };
}
```

#### `ChatSession`
```typescript
interface ChatSession {
  id: string;
  userId: string;
  messages: ChatMessage[];
  createdAt: Date;
  updatedAt: Date;
  title?: string;
}
```

## Usage

### Starting a Chat
1. Navigate to the Chat tab
2. Tap the "+" button to create a new chat session
3. Start typing your fitness-related question

### Example Prompts
- "Analyze my recent workout performance"
- "Create a push day workout for me"
- "I'm feeling pain in my lower back after deadlifts"
- "How can I improve my bench press?"
- "Design a weekly workout schedule"

### Managing Sessions
- **View Sessions**: Tap the menu button to see all chat sessions
- **Switch Sessions**: Tap on any session to switch to it
- **Delete Sessions**: Tap the trash icon to delete a session

## Privacy & Security

- **Local Storage**: All chat data is stored locally on your device
- **API Security**: OpenAI API key is securely managed through environment variables
- **No Data Sharing**: Your workout data and conversations are not shared with third parties
- **User Control**: You can delete chat sessions at any time

## Troubleshooting

### Common Issues

1. **"Failed to send message"**
   - Check your internet connection
   - Verify OpenAI API key is correctly configured
   - Ensure you have sufficient API credits

2. **Slow responses**
   - AI responses may take 2-10 seconds depending on complexity
   - Ensure stable internet connection

3. **Chat not loading**
   - Check if user is properly authenticated
   - Verify local storage permissions

### Error Handling
- Graceful fallback messages when API is unavailable
- Automatic retry for network errors
- User-friendly error messages

## Future Enhancements

### Planned Features
- **Voice Input**: Voice-to-text for hands-free interaction
- **Exercise Form Videos**: AI-recommended form videos
- **Workout Plan Export**: Export AI-generated plans to workout library
- **Progress Photos**: AI analysis of progress photos
- **Nutrition Integration**: Detailed meal planning assistance

### Technical Improvements
- **Offline Mode**: Cache responses for offline access
- **Push Notifications**: Workout reminders and motivation
- **Advanced Analytics**: Deeper workout pattern analysis
- **Cloud Sync**: Sync chat sessions across devices

## Cost Management

### OpenAI API Usage
- **Model**: GPT-4o-mini (cost-effective option)
- **Token Limits**: 800 max tokens per response
- **Context Management**: Only last 10 messages sent for context
- **Estimated Cost**: ~$0.01-0.05 per conversation

### Optimization Tips
- Keep conversations focused on fitness topics
- Avoid extremely long messages
- Delete old chat sessions to reduce storage

## Contributing

When contributing to the AI chat system:

1. **System Prompt Updates**: Test thoroughly with real user data
2. **UI Changes**: Ensure accessibility and dark theme compatibility
3. **API Changes**: Consider rate limiting and error handling
4. **Security**: Never commit API keys or sensitive data

## Support

For issues related to the AI chat system:
1. Check the troubleshooting section above
2. Verify your OpenAI API configuration
3. Test with a simple message first
4. Check console logs for detailed error information
