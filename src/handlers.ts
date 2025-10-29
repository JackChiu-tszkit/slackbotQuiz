import { App, SlackCommandMiddlewareArgs, SlackActionMiddlewareArgs, SlackViewMiddlewareArgs, SlackEventMiddlewareArgs } from '@slack/bolt';
import { QuizStorage } from './storage';
import { QuizScheduler } from './scheduling';
import { 
  createAnswerModalBlocks, 
  createAnswerResultBlocks, 
  createLeaderboardBlocks, 
  createHelpBlocks,
  createBotStatusBlocks,
  createErrorBlocks,
  createSuccessBlocks,
  LeaderboardEntry
} from './blocks';

export class QuizHandlers {
  private app: App;
  private storage: QuizStorage;
  private scheduler: QuizScheduler;
  private adminUsers: string[];

  constructor(app: App, storage: QuizStorage, scheduler: QuizScheduler, adminUsers: string[] = []) {
    this.app = app;
    this.storage = storage;
    this.scheduler = scheduler;
    this.adminUsers = adminUsers;
  }

  setupHandlers(): void {
    // Slash command handlers
    this.app.command('/quiz', this.handleQuizCommand.bind(this));
    // Note: Removed message-based triggers so only /quiz slash command is supported
    
    // Button action handlers
    this.app.action('answer_quiz', this.handleAnswerButton.bind(this));
    
    // Modal submission handlers
    this.app.view('quiz_answer_modal', this.handleAnswerSubmission.bind(this));
  }

  private async handleQuizCommand({ command, ack, respond }: SlackCommandMiddlewareArgs): Promise<void> {
    await ack();

    // Check if user is admin
    if (!this.isAdmin(command.user_id)) {
      await respond({
        text: '❌ You do not have permission to use this command. Only admins can use quiz commands.',
        response_type: 'ephemeral'
      });
      return;
    }

    const args = command.text?.trim().split(' ') || [];
    const subcommand = args[0]?.toLowerCase();

    try {
      switch (subcommand) {
        case 'help':
          await respond({
            blocks: createHelpBlocks(),
            response_type: 'ephemeral'
          });
          break;

        case 'leaderboard':
          await this.handleLeaderboardCommand(respond);
          break;

        case 'start':
          await this.handleStartCommand(command.user_id, respond);
          break;

        case 'stop':
          await this.handleStopCommand(command.user_id, respond);
          break;

        case 'status':
          await this.handleStatusCommand(respond);
          break;

        case 'test':
          await this.handleTestCommand(respond);
          break;

        case 'question': {
          // Only respond when invoked from the configured channel
          const configuredChannel = process.env.QUIZ_CHANNEL_ID;
          if (configuredChannel && command.channel_id !== configuredChannel) {
            await respond({
              text: `This bot instance only responds in <#${configuredChannel}> for /quiz question.`,
              response_type: 'ephemeral'
            });
            break;
          }
          await this.handleQuestionCommand(respond);
          break;
        }

        case 'reset-weekly':
          await this.handleResetWeeklyCommand(command.user_id, respond);
          break;

        case 'debug':
          await respond({
            text: `Debug info: User ID: ${command.user_id}, Channel: ${command.channel_id}, Admin users: ${this.adminUsers.join(', ')}`,
            response_type: 'ephemeral'
          });
          break;

        default:
          await respond({
            text: 'Unknown command. Use `/quiz help` to see available commands.',
            response_type: 'ephemeral'
          });
      }
    } catch (error) {
      console.error('Error handling quiz command:', error);
      await respond({
        text: 'An error occurred while processing your command.',
        response_type: 'ephemeral'
      });
    }
  }

  private async handleQuizMessage({ message, say }: SlackEventMiddlewareArgs<'message'>): Promise<void> {
    const text = (message as any).text || '';
    const args = text.replace(/^quiz\s+/, '').trim().split(' ');
    const subcommand = args[0]?.toLowerCase();

    try {
      switch (subcommand) {
        case 'help':
          await say({
            blocks: createHelpBlocks(),
            text: 'Quiz Bot Help'
          });
          break;

        case 'leaderboard':
          await this.handleLeaderboardMessage(say);
          break;

        case 'start':
          await this.handleStartMessage(message, say);
          break;

        case 'stop':
          await this.handleStopMessage(message, say);
          break;

        case 'status':
          await this.handleStatusMessage(say);
          break;

        case 'test': {
          // Gate by channel for message-based trigger as well
          const configuredChannel = process.env.QUIZ_CHANNEL_ID;
          const msgChannel = (message as any).channel;
          if (configuredChannel && msgChannel && msgChannel !== configuredChannel) {
            await say({
              text: `This bot instance only responds in <#${configuredChannel}> for quiz test.`,
              blocks: createErrorBlocks(`This bot instance only responds in <#${configuredChannel}> for quiz test.`)
            });
            break;
          }
          await this.handleTestMessage(say);
          break;
        }

        case 'question': {
          const configuredChannel = process.env.QUIZ_CHANNEL_ID;
          const msgChannel = (message as any).channel;
          if (configuredChannel && msgChannel && msgChannel !== configuredChannel) {
            await say({
              text: `This bot instance only responds in <#${configuredChannel}> for quiz question.`,
              blocks: createErrorBlocks(`This bot instance only responds in <#${configuredChannel}> for quiz question.`)
            });
            break;
          }
          await this.handleQuestionMessage(say);
          break;
        }

        case 'reset-weekly':
          await this.handleResetWeeklyMessage(message, say);
          break;

        default:
          await say({
            text: 'Unknown command. Use `quiz help` to see available commands.',
            blocks: createErrorBlocks('Unknown command. Use `quiz help` to see available commands.')
          });
      }
    } catch (error) {
      console.error('Error handling quiz message:', error);
      await say({
        text: 'An error occurred while processing your command.',
        blocks: createErrorBlocks('An error occurred while processing your command.')
      });
    }
  }

  private async handleLeaderboardMessage(say: any): Promise<void> {
    try {
      const weeklyScores = await this.storage.getWeeklyLeaderboard(5);
      const totalScores = await this.storage.getLeaderboard(5);

      const weeklyEntries: LeaderboardEntry[] = weeklyScores.map((score, index) => ({
        rank: index + 1,
        userName: score.userName,
        score: score.weeklyScore
      }));

      const totalEntries: LeaderboardEntry[] = totalScores.map((score, index) => ({
        rank: index + 1,
        userName: score.userName,
        score: score.totalScore
      }));

      const blocks = [
        ...createLeaderboardBlocks(weeklyEntries, '📅 Weekly Leaderboard', true),
        { type: 'divider' },
        ...createLeaderboardBlocks(totalEntries, '🏆 All-Time Leaderboard', false)
      ];

      await say({
        blocks: blocks,
        text: 'Quiz Leaderboard'
      });
    } catch (error) {
      console.error('Error handling leaderboard message:', error);
      await say({
        text: 'An error occurred while fetching the leaderboard.',
        blocks: createErrorBlocks('An error occurred while fetching the leaderboard.')
      });
    }
  }

  private async handleStartMessage(message: any, say: any): Promise<void> {
    const userId = message.user;
    // Temporarily allow all users to use start command
    // if (!this.isAdmin(userId)) {
    //   await say({
    //     text: 'You do not have permission to use this command.',
    //     blocks: createErrorBlocks('You do not have permission to use this command.')
    //   });
    //   return;
    // }

    try {
      await this.scheduler.start();
      await say({
        blocks: createSuccessBlocks('Quiz bot has been started successfully!'),
        text: 'Quiz bot started!'
      });
    } catch (error) {
      console.error('Error starting quiz bot:', error);
      await say({
        blocks: createErrorBlocks('Failed to start the quiz bot.'),
        text: 'Failed to start quiz bot'
      });
    }
  }

  private async handleStopMessage(message: any, say: any): Promise<void> {
    const userId = message.user;
    // Temporarily allow all users to use stop command
    // if (!this.isAdmin(userId)) {
    //   await say({
    //     text: 'You do not have permission to use this command.',
    //     blocks: createErrorBlocks('You do not have permission to use this command.')
    //   });
    //   return;
    // }

    try {
      await this.scheduler.stop();
      await say({
        blocks: createSuccessBlocks('Quiz bot has been stopped successfully!'),
        text: 'Quiz bot stopped!'
      });
    } catch (error) {
      console.error('Error stopping quiz bot:', error);
      await say({
        blocks: createErrorBlocks('Failed to stop the quiz bot.'),
        text: 'Failed to stop quiz bot'
      });
    }
  }

  private async handleStatusMessage(say: any): Promise<void> {
    try {
      const isActive = this.scheduler.getStatus();
      await say({
        blocks: createBotStatusBlocks(isActive),
        text: 'Bot Status'
      });
    } catch (error) {
      console.error('Error handling status message:', error);
      await say({
        text: 'An error occurred while checking the bot status.',
        blocks: createErrorBlocks('An error occurred while checking the bot status.')
      });
    }
  }

  private async handleTestMessage(say: any): Promise<void> {
    try {
      await this.scheduler.triggerDailyQuestion();
      await say({
        blocks: createSuccessBlocks('Test question posted successfully!'),
        text: 'Test question posted!'
      });
    } catch (error) {
      console.error('Error handling test message:', error);
      await say({
        blocks: createErrorBlocks('Failed to post test question.'),
        text: 'Failed to post test question'
      });
    }
  }

  private async handleAnswerButton({ action, ack, body }: SlackActionMiddlewareArgs): Promise<void> {
    await ack();

    const questionId = parseInt((action as any).value as string);
    const userId = body.user.id;

    try {
      // Check if user already answered this question
      const hasAnswered = await this.storage.hasUserAnswered(userId, questionId);
      if (hasAnswered) {
        await this.app.client.chat.postEphemeral({
          channel: body.channel?.id || '',
          user: userId,
          text: 'You have already answered this question!',
          blocks: createErrorBlocks('You have already answered this question!')
        });
        return;
      }

      // Get the question
      const question = await this.storage.getQuizQuestion(questionId);
      if (!question) {
        await this.app.client.chat.postEphemeral({
          channel: body.channel?.id || '',
          user: userId,
          text: 'Question not found!',
          blocks: createErrorBlocks('Question not found!')
        });
        return;
      }

      // Open the answer modal
      await this.app.client.views.open({
        trigger_id: (body as any).trigger_id,
        view: createAnswerModalBlocks(question)
      });
    } catch (error) {
      console.error('Error handling answer button:', error);
      await this.app.client.chat.postEphemeral({
        channel: body.channel?.id || '',
        user: userId,
        text: 'An error occurred while opening the answer form.',
        blocks: createErrorBlocks('An error occurred while opening the answer form.')
      });
    }
  }

  private async handleAnswerSubmission({ ack, body, view }: SlackViewMiddlewareArgs): Promise<void> {
    await ack();

    const userId = body.user.id;
    const questionId = parseInt(view.private_metadata);
    const answer = view.state.values.answer_input.answer_select.selected_option?.value;

    if (!answer) {
      await this.app.client.chat.postEphemeral({
        channel: body.user.id,
        user: userId,
        text: 'Please select an answer.',
        blocks: createErrorBlocks('Please select an answer.')
      });
      return;
    }

    try {
      // Check if user already answered this question
      const hasAnswered = await this.storage.hasUserAnswered(userId, questionId);
      if (hasAnswered) {
        await this.app.client.chat.postEphemeral({
          channel: body.user.id, // DM the user
          user: userId,
          text: 'You have already answered this question!',
          blocks: createErrorBlocks('You have already answered this question!')
        });
        return;
      }

      // Get the question
      const question = await this.storage.getQuizQuestion(questionId);
      if (!question) {
        await this.app.client.chat.postEphemeral({
          channel: body.user.id,
          user: userId,
          text: 'Question not found!',
          blocks: createErrorBlocks('Question not found!')
        });
        return;
      }

      // Check if answer is correct
      const isCorrect = answer === question.correctAnswer;

      // Save the answer
      const saved = await this.storage.saveUserAnswer(userId, questionId, answer, isCorrect);
      if (!saved) {
        await this.app.client.chat.postEphemeral({
          channel: body.user.id,
          user: userId,
          text: 'You have already answered this question!',
          blocks: createErrorBlocks('You have already answered this question!')
        });
        return;
      }

      // Update user score if correct
      if (isCorrect) {
        const userInfo = await this.app.client.users.info({ user: userId });
        const userName = userInfo.user?.real_name || userInfo.user?.name || 'Unknown User';
        await this.storage.updateUserScore(userId, userName, 10);
      }

      // Send result to user
      await this.app.client.chat.postEphemeral({
        channel: body.user.id,
        user: userId,
        text: isCorrect ? 'Correct!' : 'Incorrect!',
        blocks: createAnswerResultBlocks(isCorrect, question.correctAnswer)
      });

    } catch (error) {
      console.error('Error handling answer submission:', error);
      await this.app.client.chat.postEphemeral({
        channel: body.user.id,
        user: userId,
        text: 'An error occurred while processing your answer.',
        blocks: createErrorBlocks('An error occurred while processing your answer.')
      });
    }
  }

  private async handleLeaderboardCommand(respond: any): Promise<void> {
    try {
      // Get both weekly and total leaderboards
      const weeklyScores = await this.storage.getWeeklyLeaderboard(5);
      const totalScores = await this.storage.getLeaderboard(5);

      const weeklyEntries: LeaderboardEntry[] = weeklyScores.map((score, index) => ({
        rank: index + 1,
        userName: score.userName,
        score: score.weeklyScore
      }));

      const totalEntries: LeaderboardEntry[] = totalScores.map((score, index) => ({
        rank: index + 1,
        userName: score.userName,
        score: score.totalScore
      }));

      // Combine both leaderboards
      const blocks = [
        ...createLeaderboardBlocks(weeklyEntries, '📅 Weekly Leaderboard', true),
        { type: 'divider' },
        ...createLeaderboardBlocks(totalEntries, '🏆 All-Time Leaderboard', false)
      ];

      await respond({
        blocks: blocks,
        response_type: 'ephemeral'
      });
    } catch (error) {
      console.error('Error handling leaderboard command:', error);
      await respond({
        text: 'An error occurred while fetching the leaderboard.',
        response_type: 'ephemeral'
      });
    }
  }

  private async handleStartCommand(userId: string, respond: any): Promise<void> {
    console.log(`🔍 Debug: User ${userId} trying to start bot`);
    console.log(`🔍 Debug: Admin users: ${this.adminUsers.join(', ')}`);
    console.log(`🔍 Debug: Is admin: ${this.isAdmin(userId)}`);
    
    if (!this.isAdmin(userId)) {
      await respond({
        text: `You do not have permission to use this command. Your ID: ${userId}, Admin IDs: ${this.adminUsers.join(', ')}`,
        response_type: 'ephemeral'
      });
      return;
    }

    try {
      await this.scheduler.start();
      await respond({
        blocks: createSuccessBlocks('Quiz bot has been started successfully!'),
        response_type: 'ephemeral'
      });
    } catch (error) {
      console.error('Error starting quiz bot:', error);
      await respond({
        blocks: createErrorBlocks('Failed to start the quiz bot.'),
        response_type: 'ephemeral'
      });
    }
  }

  private async handleStopCommand(userId: string, respond: any): Promise<void> {
    if (!this.isAdmin(userId)) {
      await respond({
        text: 'You do not have permission to use this command.',
        response_type: 'ephemeral'
      });
      return;
    }

    try {
      await this.scheduler.stop();
      await respond({
        blocks: createSuccessBlocks('Quiz bot has been stopped successfully!'),
        response_type: 'ephemeral'
      });
    } catch (error) {
      console.error('Error stopping quiz bot:', error);
      await respond({
        blocks: createErrorBlocks('Failed to stop the quiz bot.'),
        response_type: 'ephemeral'
      });
    }
  }

  private async handleStatusCommand(respond: any): Promise<void> {
    try {
      const isActive = this.scheduler.getStatus();
      await respond({
        blocks: createBotStatusBlocks(isActive),
        response_type: 'ephemeral'
      });
    } catch (error) {
      console.error('Error handling status command:', error);
      await respond({
        text: 'An error occurred while checking the bot status.',
        response_type: 'ephemeral'
      });
    }
  }

  private async handleTestCommand(respond: any): Promise<void> {
    try {
      // Trigger a test question
      await this.scheduler.triggerDailyQuestion();
      await respond({
        blocks: createSuccessBlocks('Test question posted successfully!'),
        response_type: 'ephemeral'
      });
    } catch (error) {
      console.error('Error handling test command:', error);
      await respond({
        blocks: createErrorBlocks('Failed to post test question.'),
        response_type: 'ephemeral'
      });
    }
  }

  private async handleQuestionCommand(respond: any): Promise<void> {
    try {
      // Trigger a new question
      await this.scheduler.triggerDailyQuestion();
      await respond({
        blocks: createSuccessBlocks('New question posted successfully!'),
        response_type: 'ephemeral'
      });
    } catch (error) {
      console.error('Error handling question command:', error);
      await respond({
        blocks: createErrorBlocks('Failed to post new question.'),
        response_type: 'ephemeral'
      });
    }
  }

  private async handleQuestionMessage(say: any): Promise<void> {
    try {
      // Trigger a new question
      await this.scheduler.triggerDailyQuestion();
      await say({
        blocks: createSuccessBlocks('New question posted successfully!'),
        text: 'New question posted!'
      });
    } catch (error) {
      console.error('Error handling question message:', error);
      await say({
        blocks: createErrorBlocks('Failed to post new question.'),
        text: 'Failed to post new question'
      });
    }
  }

  private isAdmin(userId: string): boolean {
    return this.adminUsers.includes(userId);
  }

  // Method to add admin users
  addAdmin(userId: string): void {
    if (!this.adminUsers.includes(userId)) {
      this.adminUsers.push(userId);
    }
  }

  // Method to remove admin users
  removeAdmin(userId: string): void {
    this.adminUsers = this.adminUsers.filter(id => id !== userId);
  }

  // Get list of admin users
  getAdmins(): string[] {
    return [...this.adminUsers];
  }

  private async handleResetWeeklyCommand(userId: string, respond: any): Promise<void> {
    try {
      // Check if user is admin
      if (!this.adminUsers.includes(userId)) {
        await respond({
          text: '❌ You do not have permission to reset weekly scores. Only admins can use this command.',
          response_type: 'ephemeral'
        });
        return;
      }

      console.log(`Admin ${userId} is resetting weekly scores...`);
      await this.scheduler.resetWeeklyScores();
      
      await respond({
        text: '✅ Weekly scores have been reset successfully! All users\' weekly scores are now 0.',
        response_type: 'ephemeral'
      });
    } catch (error) {
      console.error('Error handling reset-weekly command:', error);
      await respond({
        text: '❌ An error occurred while resetting weekly scores.',
        response_type: 'ephemeral'
      });
    }
  }

  private async handleResetWeeklyMessage(message: any, say: any): Promise<void> {
    try {
      const userId = message.user;
      
      // Check if user is admin
      if (!this.adminUsers.includes(userId)) {
        await say({
          text: '❌ You do not have permission to reset weekly scores. Only admins can use this command.',
          blocks: createErrorBlocks('You do not have permission to reset weekly scores. Only admins can use this command.')
        });
        return;
      }

      console.log(`Admin ${userId} is resetting weekly scores...`);
      await this.scheduler.resetWeeklyScores();
      
      await say({
        text: '✅ Weekly scores have been reset successfully! All users\' weekly scores are now 0.',
        blocks: createSuccessBlocks('Weekly scores have been reset successfully! All users\' weekly scores are now 0.')
      });
    } catch (error) {
      console.error('Error handling reset-weekly message:', error);
      await say({
        text: '❌ An error occurred while resetting weekly scores.',
        blocks: createErrorBlocks('An error occurred while resetting weekly scores.')
      });
    }
  }
}

