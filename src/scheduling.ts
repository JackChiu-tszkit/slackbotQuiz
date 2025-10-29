import * as cron from 'node-cron';
import { App } from '@slack/bolt';
import { QuizGenerator } from './quiz';
import { QuizStorage } from './storage';
import { createQuizQuestionBlocks, createLeaderboardBlocks } from './blocks';

export class QuizScheduler {
  private app: App;
  private storage: QuizStorage;
  private quizGenerator: QuizGenerator;
  private channelId: string;
  private timezone: string;
  private isActive: boolean = false;
  private dailyQuestionJob: cron.ScheduledTask | null = null;
  private weeklyLeaderboardJob: cron.ScheduledTask | null = null;

  // Method to get current channel ID from environment
  private getCurrentChannelId(): string {
    return process.env.QUIZ_CHANNEL_ID || this.channelId;
  }

  // Ensure the bot is a member of the target channel
  private async ensureInChannel(channelId: string): Promise<void> {
    try {
      await this.app.client.conversations.join({ channel: channelId });
    } catch (err: any) {
      const errorCode = err?.data?.error || err?.code || '';
      // Ignore if already in channel or cannot join due to channel type
      if (errorCode !== 'already_in_channel' && errorCode !== 'method_not_supported_for_channel_type') {
        console.warn('Failed to join channel before posting:', errorCode);
      }
    }
  }

  constructor(
    app: App,
    storage: QuizStorage,
    quizGenerator: QuizGenerator,
    channelId: string,
    timezone: string = 'Europe/Paris'
  ) {
    this.app = app;
    this.storage = storage;
    this.quizGenerator = quizGenerator;
    this.channelId = channelId;
    this.timezone = timezone;
  }

  async start(): Promise<void> {
    if (this.isActive) {
      console.log('Quiz scheduler is already active');
      return;
    }

    console.log('Starting quiz scheduler...');
    this.isActive = true;
    await this.storage.setBotState('isActive', 'true');

    // Schedule daily quiz questions (Monday to Friday at 08:30 CET)
    // Cron: 30 8 * * 1-5 (30 minutes, 8 hours, any day of month, Monday to Friday)
    this.dailyQuestionJob = cron.schedule('30 8 * * 1-5', async () => {
      await this.postDailyQuestion();
    }, {
      scheduled: false,
      timezone: this.timezone
    });

    // Schedule weekly leaderboard (Friday at 16:00 CET)
    // Cron: 0 16 * * 5 (0 minutes, 16 hours, any day of month, Friday)
    this.weeklyLeaderboardJob = cron.schedule('0 16 * * 5', async () => {
      await this.postWeeklyLeaderboard();
    }, {
      scheduled: false,
      timezone: this.timezone
    });

    // Start the jobs
    this.dailyQuestionJob.start();
    this.weeklyLeaderboardJob.start();

    console.log('✅ Quiz scheduler started successfully');
    console.log('📅 Daily questions: Monday-Friday at 08:30 CET');
    console.log('📊 Weekly leaderboard: Friday at 16:00 CET');
  }

  async stop(): Promise<void> {
    if (!this.isActive) {
      console.log('Quiz scheduler is already stopped');
      return;
    }

    console.log('Stopping quiz scheduler...');
    this.isActive = false;
    await this.storage.setBotState('isActive', 'false');

    if (this.dailyQuestionJob) {
      this.dailyQuestionJob.stop();
      this.dailyQuestionJob = null;
    }

    if (this.weeklyLeaderboardJob) {
      this.weeklyLeaderboardJob.stop();
      this.weeklyLeaderboardJob = null;
    }

    console.log('✅ Quiz scheduler stopped successfully');
  }

  async postDailyQuestion(): Promise<void> {
    try {
      console.log('Generating and posting daily quiz question...');
      
      // Generate a new quiz question
      const questionData = await this.quizGenerator.generateQuizQuestion();
      
      // Save to database
      const questionId = await this.storage.saveQuizQuestion({
        question: questionData.question,
        options: questionData.options,
        correctAnswer: questionData.correctAnswer,
        timestamp: new Date().toISOString()
      });

      // Get the saved question with ID
      const savedQuestion = await this.storage.getQuizQuestion(questionId);
      if (!savedQuestion) {
        throw new Error('Failed to retrieve saved question');
      }

      // Create blocks for the question
      const blocks = createQuizQuestionBlocks(savedQuestion);

      // Post to Slack
      const targetChannel = this.getCurrentChannelId();
      await this.ensureInChannel(targetChannel);
      const result = await this.app.client.chat.postMessage({
        channel: targetChannel,
        blocks: blocks,
        text: 'Daily Programming Quiz - Click the button to answer!'
      });

      // Update the question with the message timestamp
      if (result.ts) {
        await this.storage.updateQuizQuestionMessageTs(questionId, result.ts);
      }

      console.log(`✅ Daily quiz question posted successfully (ID: ${questionId})`);
    } catch (error) {
      console.error('❌ Error posting daily question:', error);
      
      // Post error message to channel
      try {
        const targetChannel = this.getCurrentChannelId();
        await this.ensureInChannel(targetChannel);
        await this.app.client.chat.postMessage({
          channel: targetChannel,
          text: '❌ Sorry, there was an error generating today\'s quiz question. Please try again later.'
        });
      } catch (slackError) {
        console.error('Failed to post error message to Slack:', slackError);
      }
    }
  }

  async postWeeklyLeaderboard(): Promise<void> {
    try {
      console.log('Posting weekly leaderboard...');
      
      // Get weekly leaderboard
      const weeklyScores = await this.storage.getWeeklyLeaderboard(10);
      
      // Create leaderboard entries
      const entries = weeklyScores.map((score, index) => ({
        rank: index + 1,
        userName: score.userName,
        score: score.weeklyScore
      }));

      // Create blocks for the leaderboard
      const blocks = createLeaderboardBlocks(entries, 'Weekly Leaderboard', true);

      // Post to Slack
      const targetChannel = this.getCurrentChannelId();
      await this.ensureInChannel(targetChannel);
      await this.app.client.chat.postMessage({
        channel: targetChannel,
        blocks: blocks,
        text: 'Weekly Quiz Leaderboard'
      });

      console.log('✅ Weekly leaderboard posted successfully');

      // Reset weekly scores after posting the leaderboard
      console.log('🔄 Resetting weekly scores for next week...');
      await this.resetWeeklyScores();
      
    } catch (error) {
      console.error('❌ Error posting weekly leaderboard:', error);
    }
  }

  async postTotalLeaderboard(): Promise<void> {
    try {
      console.log('Posting total leaderboard...');
      
      // Get total leaderboard
      const totalScores = await this.storage.getLeaderboard(10);
      
      // Create leaderboard entries
      const entries = totalScores.map((score, index) => ({
        rank: index + 1,
        userName: score.userName,
        score: score.totalScore
      }));

      // Create blocks for the leaderboard
      const blocks = createLeaderboardBlocks(entries, 'All-Time Leaderboard', false);

      // Post to Slack
      const targetChannel = this.getCurrentChannelId();
      await this.ensureInChannel(targetChannel);
      await this.app.client.chat.postMessage({
        channel: targetChannel,
        blocks: blocks,
        text: 'All-Time Quiz Leaderboard'
      });

      console.log('✅ Total leaderboard posted successfully');
    } catch (error) {
      console.error('❌ Error posting total leaderboard:', error);
    }
  }

  async resetWeeklyScores(): Promise<void> {
    try {
      console.log('Resetting weekly scores...');
      await this.storage.resetWeeklyScores();
      console.log('✅ Weekly scores reset successfully');
    } catch (error) {
      console.error('❌ Error resetting weekly scores:', error);
    }
  }

  getStatus(): boolean {
    return this.isActive;
  }

  async getStatusFromStorage(): Promise<boolean> {
    const status = await this.storage.getBotState('isActive');
    return status === 'true';
  }

  async restoreStatus(): Promise<void> {
    const storedStatus = await this.getStatusFromStorage();
    if (storedStatus && !this.isActive) {
      await this.start();
    } else if (!storedStatus && this.isActive) {
      await this.stop();
    }
  }

  // Manual trigger methods for testing
  async triggerDailyQuestion(): Promise<void> {
    console.log('Manually triggering daily question...');
    await this.postDailyQuestion();
  }

  async triggerWeeklyLeaderboard(): Promise<void> {
    console.log('Manually triggering weekly leaderboard...');
    await this.postWeeklyLeaderboard();
  }

  async triggerTotalLeaderboard(): Promise<void> {
    console.log('Manually triggering total leaderboard...');
    await this.postTotalLeaderboard();
  }
}

