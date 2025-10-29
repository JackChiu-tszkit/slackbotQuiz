import { QuizQuestion } from './storage';

export interface LeaderboardEntry {
  rank: number;
  userName: string;
  score: number;
}

export function createQuizQuestionBlocks(question: QuizQuestion): any[] {
  return [
    {
      type: 'header',
      text: {
        type: 'plain_text',
        text: '🧠 Daily Programming Quiz'
      }
    },
    {
      type: 'section',
      text: {
        type: 'mrkdwn',
        text: '📚 *Today\'s programming challenge is ready!*\n\nClick the button below to view the question and submit your answer privately.\n• 10 points for each correct answer\n• You can answer each question only once\n• Results are shown immediately after submission'
      }
    },
    {
      type: 'actions',
      elements: [
        {
          type: 'button',
          text: {
            type: 'plain_text',
            text: 'Answer Quiz'
          },
          style: 'primary',
          action_id: 'answer_quiz',
          value: question.id.toString()
        }
      ]
    },
    {
      type: 'context',
      elements: [
        {
          type: 'mrkdwn',
          text: `Question ID: ${question.id} | Posted: ${new Date(question.timestamp).toLocaleString('en-US', { timeZone: 'Europe/Paris' })}`
        }
      ]
    }
  ];
}

export function createAnswerModalBlocks(question: QuizQuestion): any {
  return {
    type: 'modal',
    callback_id: 'quiz_answer_modal',
    title: {
      type: 'plain_text',
      text: 'Answer Quiz Question'
    },
    submit: {
      type: 'plain_text',
      text: 'Submit Answer'
    },
    close: {
      type: 'plain_text',
      text: 'Cancel'
    },
    private_metadata: question.id.toString(),
    blocks: [
      {
        type: 'section',
        text: {
          type: 'mrkdwn',
          text: `*${question.question}*`
        }
      },
      {
        type: 'section',
        text: {
          type: 'mrkdwn',
          text: question.options
            .map((option, index) => `${String.fromCharCode(65 + index)}. ${option}`)
            .join('\n')
        }
      },
      {
        type: 'input',
        block_id: 'answer_input',
        element: {
          type: 'static_select',
          action_id: 'answer_select',
          placeholder: {
            type: 'plain_text',
            text: 'Select your answer'
          },
          options: question.options.map((option, index) => ({
            text: {
              type: 'plain_text',
              text: `${String.fromCharCode(65 + index)}. ${option}`
            },
            value: option
          }))
        },
        label: {
          type: 'plain_text',
          text: 'Your Answer'
        }
      }
    ]
  };
}

export function createLeaderboardBlocks(
  entries: LeaderboardEntry[],
  title: string,
  isWeekly: boolean = false
): any[] {
  const blocks: any[] = [
    {
      type: 'header',
      text: {
        type: 'plain_text',
        text: `🏆 ${title}`
      }
    }
  ];

  if (entries.length === 0) {
    blocks.push({
      type: 'section',
      text: {
        type: 'mrkdwn',
        text: 'No scores yet! Be the first to answer a quiz question.'
      }
    });
    return blocks;
  }

  // Create leaderboard entries
  const leaderboardText = entries
    .map(entry => {
      const medal = entry.rank === 1 ? '🥇' : entry.rank === 2 ? '🥈' : entry.rank === 3 ? '🥉' : `${entry.rank}.`;
      return `${medal} *${entry.userName}* - ${entry.score} points`;
    })
    .join('\n');

  blocks.push({
    type: 'section',
    text: {
      type: 'mrkdwn',
      text: leaderboardText
    }
  });

  blocks.push({
    type: 'context',
    elements: [
      {
        type: 'mrkdwn',
        text: `${entries.length} ${isWeekly ? 'weekly' : 'all-time'} participant${entries.length !== 1 ? 's' : ''}`
      }
    ]
  });

  return blocks;
}

export function createHelpBlocks(): any[] {
  return [
    {
      type: 'header',
      text: {
        type: 'plain_text',
        text: '🤖 Quiz Bot Help'
      }
    },
    {
      type: 'section',
      text: {
        type: 'mrkdwn',
        text: '*Available Commands:*\n\n' +
              '• `/quiz help` - Show this help message\n' +
              '• `/quiz question` - Post a new quiz question\n' +
              '• `/quiz leaderboard` - Show the current leaderboard\n' +
              '• `/quiz status` - Check bot status\n' +
              '• `/quiz start` - Start the quiz bot (admin only)\n' +
              '• `/quiz stop` - Stop the quiz bot (admin only)\n' +
              '• `/quiz test` - Post a test question\n' +
              '• `/quiz reset-weekly` - Reset weekly scores (admin only)'
      }
    },
    {
      type: 'section',
      text: {
        type: 'mrkdwn',
        text: '*How it works:*\n\n' +
              '• Quiz questions are posted every weekday at 08:30 CET\n' +
              '• Click the "Answer" button to answer privately\n' +
              '• Each correct answer gives you 10 points\n' +
              '• Weekly leaderboard is posted every Friday at 16:00 CET\n' +
              '• Weekly scores automatically reset after each leaderboard\n' +
              '• You can only answer each question once'
      }
    },
    {
      type: 'context',
      elements: [
        {
          type: 'mrkdwn',
          text: 'Good luck and happy coding! 🚀'
        }
      ]
    }
  ];
}

export function createBotStatusBlocks(isActive: boolean): any[] {
  return [
    {
      type: 'header',
      text: {
        type: 'plain_text',
        text: '🤖 Quiz Bot Status'
      }
    },
    {
      type: 'section',
      text: {
        type: 'mrkdwn',
        text: `*Status:* ${isActive ? '🟢 Active' : '🔴 Inactive'}\n\n` +
              `The quiz bot is currently ${isActive ? 'running' : 'stopped'}. ` +
              `${isActive ? 'Questions will be posted automatically.' : 'No questions will be posted.'}`
      }
    },
    {
      type: 'context',
      elements: [
        {
          type: 'mrkdwn',
          text: `Last updated: ${new Date().toLocaleString('en-US', { timeZone: 'Europe/Paris' })}`
        }
      ]
    }
  ];
}

export function createAnswerResultBlocks(isCorrect: boolean, correctAnswer: string): any[] {
  const emoji = isCorrect ? '🎉' : '😔';
  const message = isCorrect 
    ? 'Correct! Well done! 🎉' 
    : `Incorrect. The correct answer was: *${correctAnswer}*`;

  return [
    {
      type: 'section',
      text: {
        type: 'mrkdwn',
        text: `${emoji} ${message}`
      }
    },
    {
      type: 'context',
      elements: [
        {
          type: 'mrkdwn',
          text: isCorrect ? 'You earned 10 points! 🏆' : 'Better luck next time! 💪'
        }
      ]
    }
  ];
}

export function createErrorBlocks(message: string): any[] {
  return [
    {
      type: 'section',
      text: {
        type: 'mrkdwn',
        text: `❌ *Error:* ${message}`
      }
    }
  ];
}

export function createSuccessBlocks(message: string): any[] {
  return [
    {
      type: 'section',
      text: {
        type: 'mrkdwn',
        text: `✅ *Success:* ${message}`
      }
    }
  ];
}

