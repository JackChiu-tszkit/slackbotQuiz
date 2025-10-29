// index.ts (Main Entry 🚪)
// ↓ Create and Start
// ├── storage.ts (Data Layer 💾)
// ├── quiz.ts (AI Layer 🧠)
// ├── handlers.ts (Interaction Layer 🤖)
// ├── scheduling.ts (Scheduling Layer ⏰)
// └── blocks.ts (UI Layer 🎨)
// Running npm start is simply running index.ts file
// Data layer has a certain task to remove duplicate quiz question.

import { App, LogLevel } from '@slack/bolt';
import dotenv from 'dotenv';
import { QuizStorage } from './storage';
import { QuizGenerator } from './quiz';
import { QuizScheduler } from './scheduling';
import { QuizHandlers } from './handlers';
import * as http from 'http';

// Load environment variables (support --env-file flag)
const resolveEnvFilePath = (): string => {
  const argv = process.argv;
  // Support both "--env-file=.env.test" and "--env-file .env.test"
  const inlineArg = argv.find(arg => arg.startsWith('--env-file='));
  if (inlineArg) {
    const value = inlineArg.split('=')[1];
    if (value && value.trim().length > 0) return value.trim();
  }

  const flagIndex = argv.indexOf('--env-file');
  if (flagIndex !== -1 && argv[flagIndex + 1]) {
    return argv[flagIndex + 1];
  }

  return '.env';
};

dotenv.config({ path: resolveEnvFilePath() });

// Validate required environment variables
const requiredEnvVars = [
  'SLACK_BOT_TOKEN',
  'SLACK_SIGNING_SECRET',
  'SLACK_APP_TOKEN',
  'QUIZ_CHANNEL_ID',
  'GEMINI_API_KEY'
];

for (const envVar of requiredEnvVars) {
  if (!process.env[envVar]) {
    console.error(`❌ Missing required environment variable: ${envVar}`);
    process.exit(1);
  }
}

// Initialize Slack app
const app = new App({
  token: process.env.SLACK_BOT_TOKEN,
  signingSecret: process.env.SLACK_SIGNING_SECRET,
  socketMode: true,
  appToken: process.env.SLACK_APP_TOKEN,
  logLevel: LogLevel.INFO
});

// Initialize components
const storage = new QuizStorage(process.env.DATABASE_PATH || './quiz.db');
const quizGenerator = new QuizGenerator(process.env.GEMINI_API_KEY!, storage);
const scheduler = new QuizScheduler(
  app,
  storage,
  quizGenerator,
  process.env.QUIZ_CHANNEL_ID!,
  process.env.TIMEZONE || 'Europe/Paris'
);

// Admin users (you can add more user IDs here)
const adminUsers = process.env.ADMIN_USER_IDS?.split(',') || [];
const handlers = new QuizHandlers(app, storage, scheduler, adminUsers);

// Setup handlers
handlers.setupHandlers();

// Error handling
app.error(async (error) => {
  console.error('❌ Slack app error:', error);
});

// Graceful shutdown
process.on('SIGINT', async () => {
  console.log('\n🛑 Received SIGINT, shutting down gracefully...');
  await scheduler.stop();
  await storage.close();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  console.log('\n🛑 Received SIGTERM, shutting down gracefully...');
  await scheduler.stop();
  await storage.close();
  process.exit(0);
});

// Health check server with automatic port fallback
const startHealthServer = async (): Promise<{ server: http.Server; port: number }> => {
  const handler: http.RequestListener = (req, res) => {
    if (req.url === '/health' && req.method === 'GET') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        status: 'healthy',
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        memory: process.memoryUsage(),
        scheduler: scheduler.getStatus()
      }));
      return;
    }
    if (req.url === '/ready' && req.method === 'GET') {
      storage.getBotState('isActive').then(() => {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ status: 'ready' }));
      }).catch(() => {
        res.writeHead(503, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ status: 'not ready' }));
      });
      return;
    }
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Not Found');
  };

  const basePort = Number(process.env.HEALTH_PORT) || 3000;
  const candidates = [basePort, basePort + 1, basePort + 2, basePort + 3, basePort + 4, 0];

  for (const candidate of candidates) {
    const server = http.createServer(handler);
    try {
      const actualPort = await new Promise<number>((resolve, reject) => {
        const onError = (err: any) => reject(err);
        server.once('error', onError);
        server.listen(candidate, () => {
          server.off('error', onError);
          const address = server.address();
          const selectedPort = typeof address === 'object' && address ? address.port : candidate;
          resolve(selectedPort as number);
        });
      });
      console.log(`🏥 Health check server running on port ${actualPort}`);
      return { server, port: actualPort };
    } catch (err: any) {
      if (err && (err.code === 'EADDRINUSE' || err.code === 'EACCES')) {
        console.warn(`⚠️ Port ${candidate} unavailable (${err.code}). Trying another port...`);
        continue;
      }
      console.error('❌ Failed to start health server:', err);
    }
  }

  throw new Error('Unable to start health check server on any port');
};

// Start the app
(async () => {
  try {
    console.log('🚀 Starting Slack Quiz Bot...');
    
    // Initialize database
    await storage.initialize();
    console.log('✅ Database initialized successfully');
    
    // Restore scheduler status from storage
    await scheduler.restoreStatus();
    
    // Start the Slack app
    await app.start();
    console.log('✅ Slack app started successfully');
    
    // Start health check server
    const { server: healthServer } = await startHealthServer();
    
    // Log current status
    const isActive = scheduler.getStatus();
    console.log(`📊 Bot status: ${isActive ? 'Active' : 'Inactive'}`);
    console.log(`📅 Daily questions: Monday-Friday at 08:30 ${process.env.TIMEZONE || 'Europe/Paris'}`);
    console.log(`📊 Weekly leaderboard: Friday at 16:00 ${process.env.TIMEZONE || 'Europe/Paris'}`);
    console.log(`🎯 Target channel: ${process.env.QUIZ_CHANNEL_ID}`);
    console.log(`👑 Admin users: ${adminUsers.length > 0 ? adminUsers.join(', ') : 'None configured'}`);
    
    console.log('\n🎉 Quiz bot is ready! Use `/quiz help` to see available commands.');
    
  } catch (error) {
    console.error('❌ Failed to start the app:', error);
    process.exit(1);
  }
})();

// Export for testing
export { app, storage, quizGenerator, scheduler, handlers };

