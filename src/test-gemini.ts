import { testGeminiIntegration } from './quiz';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

// Test the Gemini API integration
async function main() {
  const apiKey = process.env.GEMINI_API_KEY;
  
  if (!apiKey) {
    console.error('❌ GEMINI_API_KEY not found in environment variables');
    console.log('Please add your Gemini API key to the .env file');
    process.exit(1);
  }

  console.log('🧪 Testing Gemini API integration...\n');
  await testGeminiIntegration(apiKey);
}

main().catch(console.error);

