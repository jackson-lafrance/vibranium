#!/usr/bin/env node

// Simple OpenAI API Test Script
const fetch = require('node-fetch');

async function testOpenAIAPI() {
  console.log('🧪 Testing OpenAI API connection...\n');
  
  // Get API key from environment
  const API_KEY = process.env.EXPO_PUBLIC_OPENAI_API_KEY;
  
  if (!API_KEY) {
    console.error('❌ No API key found in EXPO_PUBLIC_OPENAI_API_KEY');
    console.log('💡 Make sure to set your OpenAI API key in the .env file');
    return;
  }
  
  if (!API_KEY.startsWith('sk-')) {
    console.error('❌ API key format invalid (should start with "sk-")');
    return;
  }
  
  console.log(`✅ API key found: ${API_KEY.substring(0, 20)}...`);
  
  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${API_KEY}`
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [
          {
            role: 'user',
            content: 'Say "Hello, Vibranium!" in exactly 3 words.'
          }
        ],
        max_tokens: 50
      })
    });
    
    console.log(`📡 API Response Status: ${response.status}`);
    
    if (response.ok) {
      const data = await response.json();
      const reply = data.choices[0]?.message?.content || 'No response';
      console.log('✅ API Test Successful!');
      console.log(`🤖 AI Response: "${reply}"`);
      console.log('\n🚀 Your OpenAI integration is working correctly!');
    } else {
      const errorText = await response.text();
      console.error(`❌ API Error ${response.status}: ${response.statusText}`);
      console.error(`📄 Error Details: ${errorText}`);
      
      if (response.status === 429) {
        console.log('\n💡 Error 429 Solutions:');
        console.log('1. Check your OpenAI billing: https://platform.openai.com/account/billing');
        console.log('2. Add credits to your account');
        console.log('3. Wait a moment and try again (rate limiting)');
        console.log('4. Check your usage limits: https://platform.openai.com/account/limits');
      } else if (response.status === 401) {
        console.log('\n💡 Error 401 Solutions:');
        console.log('1. Verify your API key is correct');
        console.log('2. Check if the API key is active: https://platform.openai.com/api-keys');
        console.log('3. Make sure you copied the full key including "sk-" prefix');
      }
    }
    
  } catch (error) {
    console.error('❌ Network Error:', error.message);
    console.log('\n💡 Check your internet connection and try again');
  }
}

// Load environment variables from .env file
require('dotenv').config();

// Run the test
testOpenAIAPI();
