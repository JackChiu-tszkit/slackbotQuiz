import { GoogleGenerativeAI } from '@google/generative-ai';

export interface QuizQuestionData {
  question: string;
  options: string[];
  correctAnswer: string;
}

export class QuizGenerator {
  private genAI: GoogleGenerativeAI;
  private model: any;
  private storage: any; // Will be injected for duplicate checking

  constructor(apiKey: string, storage?: any) {
    this.genAI = new GoogleGenerativeAI(apiKey);
    this.model = this.genAI.getGenerativeModel({ model: 'gemini-2.0-flash' });
    this.storage = storage;
  }

  async generateQuizQuestion(retryCount: number = 0): Promise<QuizQuestionData> {
    // Get recent questions to avoid duplicates
    const recentQuestions = await this.getRecentQuestions();
    const recentQuestionsText = recentQuestions.length > 0 
      ? `\n\nIMPORTANT: Do not generate questions similar to these recent questions:\n${recentQuestions.map(q => `- ${q.question}`).join('\n')}`
      : '';

    const prompt = `
Generate a programming quiz question in JSON format. The question should be about programming concepts, languages, algorithms, or software development practices.

Requirements:
- The question should be challenging but fair for intermediate developers
- Provide exactly 4 multiple choice options (A, B, C, D)
- Each option MUST be under 60 characters (including spaces) - this is CRITICAL
- One option must be clearly correct
- The other 3 options should be plausible but incorrect
- Focus on practical programming knowledge
- Make sure the question is unique and different from recent questions
- Use concise, clear language for all options
- If an option is too long, use abbreviations or shorter phrases${recentQuestionsText}

Return ONLY a valid JSON object with this exact structure:
{
  "question": "Your question here?",
  "options": ["Option A", "Option B", "Option C", "Option D"],
  "correctAnswer": "Option A"
}

Do not include any text before or after the JSON. Make sure the JSON is valid and properly formatted.
`;

    try {
      const result = await this.model.generateContent(prompt);
      const response = await result.response;
      const text = response.text().trim();

      // Clean up the response to extract JSON
      let jsonText = text;
      
      // Remove any markdown code blocks if present
      if (jsonText.includes('```json')) {
        jsonText = jsonText.split('```json')[1].split('```')[0].trim();
      } else if (jsonText.includes('```')) {
        jsonText = jsonText.split('```')[1].split('```')[0].trim();
      }

      // Parse the JSON
      const quizData = JSON.parse(jsonText);

      // Clean up options and correct answer to remove A., B., C., D. prefixes
      if (quizData.options && Array.isArray(quizData.options)) {
        quizData.options = quizData.options.map((option: string) => {
          // Remove A., B., C., D. prefixes
          return option.replace(/^[A-D]\.\s*/, '');
        });
      }

      // Also clean the correct answer
      if (quizData.correctAnswer) {
        quizData.correctAnswer = quizData.correctAnswer.replace(/^[A-D]\.\s*/, '');
      }

      // Validate the structure
      if (!quizData.question || !Array.isArray(quizData.options) || !quizData.correctAnswer) {
        throw new Error('Invalid quiz question structure');
      }

      if (quizData.options.length !== 4) {
        throw new Error('Quiz question must have exactly 4 options');
      }

      if (!quizData.options.includes(quizData.correctAnswer)) {
        throw new Error('Correct answer must be one of the provided options');
      }

      // Validate option length (Slack limit is 76 chars, we use 60 for safety)
      const maxOptionLength = 60;
      for (let i = 0; i < quizData.options.length; i++) {
        if (quizData.options[i].length > maxOptionLength) {
          console.log(`⚠️ Option ${i + 1} too long (${quizData.options[i].length} chars): "${quizData.options[i]}"`);
          if (retryCount >= 3) {
            console.log('⚠️ Max retries reached for option length, using fallback question...');
            return await this.getFallbackQuestion();
          }
          console.log(`🔄 Option too long, trying again... (attempt ${retryCount + 1}/3)`);
          return await this.generateQuizQuestion(retryCount + 1);
        }
      }

      // Check for duplicates before returning
      if (this.storage && await this.storage.isQuestionDuplicate(quizData.question)) {
        if (retryCount >= 3) {
          console.log('⚠️ Max retries reached, using fallback question...');
          return await this.getFallbackQuestion();
        }
        console.log(`⚠️ Generated duplicate question: "${quizData.question}", trying again... (attempt ${retryCount + 1}/3)`);
        // Recursively try again (with a limit to prevent infinite loops)
        return await this.generateQuizQuestion(retryCount + 1);
      }

      console.log(`✅ Generated new unique question: "${quizData.question}"`);

      return quizData;
    } catch (error) {
      console.error('Error generating quiz question:', error);
      
      // Fallback question in case of API failure
      return await this.getFallbackQuestion();
    }
  }

  private async getRecentQuestions(): Promise<QuizQuestionData[]> {
    if (!this.storage) {
      return [];
    }
    
    try {
      // Get questions from the last 7 days to avoid duplicates
      const recentQuestions = await this.storage.getRecentQuizQuestions(7);
      return recentQuestions.map((q: any) => ({
        question: q.question,
        options: q.options,
        correctAnswer: q.correctAnswer
      }));
    } catch (error) {
      console.error('Error getting recent questions:', error);
      return [];
    }
  }

  private async getFallbackQuestion(): Promise<QuizQuestionData> {
    const fallbackQuestions = [
      {
        question: "What is the time complexity of binary search?",
        options: ["O(1)", "O(log n)", "O(n)", "O(n²)"],
        correctAnswer: "O(log n)"
      },
      {
        question: "Which keyword is used to define a constant in JavaScript?",
        options: ["var", "let", "const", "final"],
        correctAnswer: "const"
      },
      {
        question: "What is the primary purpose of Docker containers?",
        options: ["To compile code", "To package applications with their dependencies", "To manage databases", "To handle HTTP requests"],
        correctAnswer: "To package applications with their dependencies"
      },
      {
        question: "Which data structure follows LIFO (Last In, First Out) principle?",
        options: ["Queue", "Stack", "Array", "Linked List"],
        correctAnswer: "Stack"
      },
      {
        question: "What is the main purpose of a database index?",
        options: ["To store data", "To improve query performance", "To backup data", "To encrypt data"],
        correctAnswer: "To improve query performance"
      },
      {
        question: "Which design pattern ensures only one instance of a class exists?",
        options: ["Factory", "Singleton", "Observer", "Strategy"],
        correctAnswer: "Singleton"
      },
      {
        question: "What is the primary benefit of using TypeScript over JavaScript?",
        options: ["Faster execution", "Static type checking", "Smaller file size", "Better browser support"],
        correctAnswer: "Static type checking"
      },
      {
        question: "Which HTTP method is typically used for creating new resources?",
        options: ["GET", "POST", "PUT", "DELETE"],
        correctAnswer: "POST"
      },
      {
        question: "What does CSS stand for?",
        options: ["Computer Style Sheets", "Creative Style Sheets", "Cascading Style Sheets", "Colorful Style Sheets"],
        correctAnswer: "Cascading Style Sheets"
      },
      {
        question: "Which algorithm is used for sorting in JavaScript's Array.sort()?",
        options: ["Quick Sort", "Merge Sort", "Bubble Sort", "Implementation dependent"],
        correctAnswer: "Implementation dependent"
      }
    ];

    // Get recent questions to avoid duplicates even in fallback
    const recentQuestions = await this.getRecentQuestions();
    const recentQuestionTexts = recentQuestions.map(q => q.question);
    
    // Filter out recently used questions
    const availableQuestions = fallbackQuestions.filter(
      q => !recentQuestionTexts.includes(q.question)
    );
    
    // If all questions were recently used, use all questions
    const questionsToUse = availableQuestions.length > 0 ? availableQuestions : fallbackQuestions;
    
    console.log(`📋 Fallback: ${availableQuestions.length} available questions, using ${questionsToUse.length} questions`);
    
    const randomIndex = Math.floor(Math.random() * questionsToUse.length);
    const selectedQuestion = questionsToUse[randomIndex];
    
    console.log(`🎲 Selected fallback question: "${selectedQuestion.question}"`);
    return selectedQuestion;
  }

  async generateMultipleQuestions(count: number = 5): Promise<QuizQuestionData[]> {
    const questions: QuizQuestionData[] = [];
    
    for (let i = 0; i < count; i++) {
      try {
        const question = await this.generateQuizQuestion();
        questions.push(question);
        
        // Add a small delay to avoid rate limiting
        if (i < count - 1) {
          await new Promise(resolve => setTimeout(resolve, 1000));
        }
      } catch (error) {
        console.error(`Error generating question ${i + 1}:`, error);
        questions.push(await this.getFallbackQuestion());
      }
    }
    
    return questions;
  }
}

// Sample usage function for testing
export async function testGeminiIntegration(apiKey: string, storage?: any): Promise<void> {
  const generator = new QuizGenerator(apiKey, storage);
  
  try {
    console.log('Testing Gemini API integration...');
    const question = await generator.generateQuizQuestion();
    
    console.log('Generated question:');
    console.log(JSON.stringify(question, null, 2));
    
    console.log('✅ Gemini API integration test successful!');
  } catch (error) {
    console.error('❌ Gemini API integration test failed:', error);
  }
}

