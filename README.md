# Slack Quiz Bot

A TypeScript-based Slack bot that posts daily programming quiz questions using Google Gemini API. The bot features automated scheduling, user scoring, leaderboards, and private answer submission.

## Features

- 🧠 **Daily Quiz Questions**: Automatically posts programming quiz questions every weekday at 08:30 CET
- 🤖 **AI-Generated Questions**: Uses Google Gemini API to generate dynamic quiz questions
- 🔒 **Private Answers**: Users submit answers privately through Slack modals
- 🏆 **Scoring System**: +10 points per correct answer with weekly and total leaderboards
- 📊 **Automated Leaderboards**: Weekly leaderboard posted every Friday at 16:00 CET
- ⚙️ **Admin Controls**: Start/stop bot, view status, and manage settings
- 💾 **Persistent Storage**: SQLite database for scores and quiz history
- 🌍 **Timezone Support**: Configurable timezone (default: Europe/Paris)

## Prerequisites

- Node.js 18+ 
- npm or yarn
- Slack workspace with admin permissions
- Google Gemini API key

## Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd slackbotQuiz
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Set up environment variables**
   ```bash
   cp env.example .env
   ```
   
   Edit `.env` with your configuration:
   ```env
   # Slack Bot Configuration
   SLACK_BOT_TOKEN=xoxb-your-bot-token-here
   SLACK_SIGNING_SECRET=your-signing-secret-here
   SLACK_APP_TOKEN=xapp-your-app-token-here
   
   # Channel Configuration
   QUIZ_CHANNEL_ID=C1234567890
   
   # Google Gemini API
   GEMINI_API_KEY=your-gemini-api-key-here
   
   # Timezone (CET)
   TIMEZONE=Europe/Paris
   
   # Database
   DATABASE_PATH=./quiz.db
   
   # Admin Users (optional)
   ADMIN_USER_IDS=U1234567890,U0987654321
   ```

## Slack App Setup

### 1. Create a Slack App

1. Go to [api.slack.com/apps](https://api.slack.com/apps)
2. Click "Create New App" → "From scratch"
3. Name your app (e.g., "Quiz Bot") and select your workspace

### 2. Configure OAuth & Permissions

1. Go to "OAuth & Permissions" in the sidebar
2. Add the following Bot Token Scopes:
   - `app_mentions:read`
   - `channels:history`
   - `channels:read`
   - `chat:write`
   - `commands`
   - `users:read`
   - `views:write`

3. Install the app to your workspace
4. Copy the "Bot User OAuth Token" (starts with `xoxb-`) to your `.env` file

### 3. Configure Slash Commands

1. Go to "Slash Commands" in the sidebar
2. Click "Create New Command"
3. Configure:
   - **Command**: `/quiz`
   - **Request URL**: `https://your-domain.com/slack/events` (for production) or use ngrok for development
   - **Short Description**: `Quiz bot commands`
   - **Usage Hint**: `help | leaderboard | start | stop`

### 4. Enable Socket Mode (for development)

1. Go to "Socket Mode" in the sidebar
2. Enable Socket Mode
3. Generate an App-Level Token with `connections:write` scope
4. Copy the token (starts with `xapp-`) to your `.env` file

### 5. Get Signing Secret

1. Go to "Basic Information" in the sidebar
2. Copy the "Signing Secret" to your `.env` file

### 6. Get Channel ID

1. In Slack, right-click on your target channel
2. Click "Copy link"
3. Extract the channel ID from the URL (e.g., `C1234567890`)

## Google Gemini API Setup

1. Go to [Google AI Studio](https://makersuite.google.com/app/apikey)
2. Create a new API key
3. Copy the key to your `.env` file

## Usage

### Development

```bash
npm run dev
```

### Production

```bash
npm run build
npm start
```

## Commands

### User Commands

- `/quiz help` - Show help message
- `/quiz leaderboard` - Display weekly and total leaderboards
- `/quiz status` - Check bot status
- `/quiz question` - Manually publish a new question
- `/quiz reset-weekly` - Reset weekly scores (admin only)
- `/quiz test` - Post a test question

### Admin Commands

- `/quiz start` - Start the quiz bot
- `/quiz stop` - Stop the quiz bot

## Command Details

### 1. `/quiz start` - Start automatic scheduling

✅ **Start scheduled tasks**: From the moment it's activated, the bot will automatically publish questions according to the schedule

❓ **Auto publish**: Publish daily questions Monday to Friday at 08:30

❓ **Auto leaderboard**: Publish the weekly leaderboard every Friday at 16:00

❓ **Continuous running**: Runs until you stop it with `/quiz stop`

### 2. `/quiz question` - Manually publish a question

🎯 **Instant publish**: Immediately publish a new question in the channel

⚡ **One-time**: Only one question will be published, no repeats

📝 **Normal question**: A new AI-generated question

### 3. `/quiz test` - Publish a test question

❓ **Test purpose**: Mainly used to test bot functions

⚡ **One-time**: Only one question will be published

📝 **May use fallback**: If AI fails, a preset test question will be used

## Scoring System

✅ **All questions will be scored**:

- Whether published automatically, manually, or as test questions
- Users earn points for answering any question
- **Correct answer**: +10 points
- **Wrong answer**: 0 points

## Question Sources

- **AI-generated**: New questions generated using the Gemini API
- **Fallback questions**: If AI fails, use preset questions
- **De-duplication mechanism**: Ensures that duplicate questions are not generated

## Question Frequency

- **Standard schedule**: 5 questions per week (Monday-Friday at 08:30)
- **With manual triggers**: Additional questions when using `/quiz question`
- **Example**: `/quiz start` + `/quiz question` = 6 questions per week

## How It Works

1. **Daily Questions**: Every weekday at 08:30 CET, the bot generates a new quiz question using Gemini API and posts it to the configured channel
2. **Answer Submission**: Users click the "Answer" button to open a private modal where they can select their answer
3. **Scoring**: Correct answers award 10 points to the user's weekly and total scores
4. **Leaderboards**: Weekly leaderboard is automatically posted every Friday at 16:00 CET, and weekly scores are automatically reset after each leaderboard
5. **One Answer Per Question**: Users can only submit one answer per question

## Project Structure

```
src/
├── index.ts          # Main application entry point
├── storage.ts        # SQLite database operations
├── quiz.ts           # Gemini API integration
├── scheduling.ts     # Cron job management
├── blocks.ts         # Slack Block Kit UI components
└── handlers.ts       # Slack event handlers
```

## Database Schema

### quiz_questions
- `id` (INTEGER PRIMARY KEY)
- `question` (TEXT)
- `options` (TEXT - JSON array)
- `correctAnswer` (TEXT)
- `timestamp` (TEXT)
- `messageTs` (TEXT)

### user_scores
- `userId` (TEXT PRIMARY KEY)
- `userName` (TEXT)
- `weeklyScore` (INTEGER)
- `totalScore` (INTEGER)
- `lastUpdated` (TEXT)

### user_answers
- `id` (INTEGER PRIMARY KEY)
- `userId` (TEXT)
- `questionId` (INTEGER)
- `answer` (TEXT)
- `isCorrect` (BOOLEAN)
- `timestamp` (TEXT)

### bot_state
- `key` (TEXT PRIMARY KEY)
- `value` (TEXT)
- `updatedAt` (TEXT)

## Configuration

### Environment Variables

| Variable | Description | Required | Default |
|----------|-------------|----------|---------|
| `SLACK_BOT_TOKEN` | Bot user OAuth token | Yes | - |
| `SLACK_SIGNING_SECRET` | App signing secret | Yes | - |
| `SLACK_APP_TOKEN` | App-level token for Socket Mode | Yes | - |
| `QUIZ_CHANNEL_ID` | Target channel ID | Yes | - |
| `GEMINI_API_KEY` | Google Gemini API key | Yes | - |
| `TIMEZONE` | Timezone for scheduling | No | `Europe/Paris` |
| `DATABASE_PATH` | SQLite database file path | No | `./quiz.db` |
| `ADMIN_USER_IDS` | Comma-separated admin user IDs | No | - |

### Timezone Configuration

The bot uses the `node-cron` library for scheduling. Supported timezones include:
- `Europe/Paris` (CET/CEST)
- `America/New_York` (EST/EDT)
- `Asia/Tokyo` (JST)
- And many more...

## Troubleshooting

### Common Issues

1. **Bot not responding to commands**
   - Check that Socket Mode is enabled
   - Verify the App Token has `connections:write` scope
   - Ensure the bot is invited to the channel

2. **Questions not being posted**
   - Check the cron schedule in `scheduling.ts`
   - Verify the timezone configuration
   - Ensure the bot is started with `/quiz start`

3. **Gemini API errors**
   - Verify your API key is correct
   - Check your API quota and billing
   - The bot includes fallback questions for API failures

4. **Database errors**
   - Ensure the database file path is writable
   - Check file permissions
   - The database will be created automatically on first run

### Logs

The bot logs important events to the console:
- ✅ Successful operations
- ❌ Errors and failures
- 📅 Scheduled events
- 🎯 User interactions

## Development

### Adding New Features

1. **New Commands**: Add handlers in `handlers.ts`
2. **New UI Components**: Add blocks in `blocks.ts`
3. **Database Changes**: Update schema in `storage.ts`
4. **Scheduling**: Modify cron jobs in `scheduling.ts`

### Testing

```bash
# Test Gemini API integration
npm run test:gemini

# Test database operations
npm run test:storage
```

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## License

MIT License - see LICENSE file for details

## Support

For issues and questions:
1. Check the troubleshooting section
2. Review the logs for error messages
3. Open an issue on GitHub
4. Contact the development team

---

**Happy Quizzing! 🧠🚀**