import sqlite3 from 'sqlite3';
import { promisify } from 'util';

export interface QuizQuestion {
  id: number;
  question: string;
  options: string[];
  correctAnswer: string;
  timestamp: string;
  messageTs?: string;
}

export interface UserScore {
  userId: string;
  userName: string;
  weeklyScore: number;
  totalScore: number;
  lastUpdated: string;
}

export interface UserAnswer {
  userId: string;
  questionId: number;
  answer: string;
  isCorrect: boolean;
  timestamp: string;
}

export class QuizStorage {
  private db: sqlite3.Database;
  private run: (sql: string, params?: any[]) => Promise<sqlite3.RunResult>;
  private get: (sql: string, params?: any[]) => Promise<any>;
  private all: (sql: string, params?: any[]) => Promise<any[]>;

  constructor(dbPath: string) {
    this.db = new sqlite3.Database(dbPath);
    this.run = promisify(this.db.run.bind(this.db));
    this.get = promisify(this.db.get.bind(this.db));
    this.all = promisify(this.db.all.bind(this.db));
  }

  async initialize(): Promise<void> {
    await this.initializeTables();
  }

  private async initializeTables(): Promise<void> {
    // Quiz questions table
    await this.run(`
      CREATE TABLE IF NOT EXISTS quiz_questions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        question TEXT NOT NULL,
        options TEXT NOT NULL, -- JSON array
        correctAnswer TEXT NOT NULL,
        timestamp TEXT NOT NULL,
        messageTs TEXT
      )
    `);

    // User scores table
    await this.run(`
      CREATE TABLE IF NOT EXISTS user_scores (
        userId TEXT PRIMARY KEY,
        userName TEXT NOT NULL,
        weeklyScore INTEGER DEFAULT 0,
        totalScore INTEGER DEFAULT 0,
        lastUpdated TEXT NOT NULL
      )
    `);

    // User answers table
    await this.run(`
      CREATE TABLE IF NOT EXISTS user_answers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        userId TEXT NOT NULL,
        questionId INTEGER NOT NULL,
        answer TEXT NOT NULL,
        isCorrect BOOLEAN NOT NULL,
        timestamp TEXT NOT NULL,
        UNIQUE(userId, questionId),
        FOREIGN KEY (questionId) REFERENCES quiz_questions (id)
      )
    `);

    // Bot state table
    await this.run(`
      CREATE TABLE IF NOT EXISTS bot_state (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updatedAt TEXT NOT NULL
      )
    `);
  }

  async saveQuizQuestion(question: Omit<QuizQuestion, 'id'>): Promise<number> {
    const result = await this.run(
      'INSERT INTO quiz_questions (question, options, correctAnswer, timestamp, messageTs) VALUES (?, ?, ?, ?, ?)',
      [
        question.question,
        JSON.stringify(question.options),
        question.correctAnswer,
        question.timestamp,
        question.messageTs || null
      ]
    );
    
    // Get the last inserted ID
    const lastIdResult = await this.get('SELECT last_insert_rowid() as id');
    return lastIdResult ? lastIdResult.id : 1;
  }

  async getQuizQuestion(id: number): Promise<QuizQuestion | null> {
    const row = await this.get('SELECT * FROM quiz_questions WHERE id = ?', [id]);
    if (!row) return null;

    return {
      id: row.id,
      question: row.question,
      options: JSON.parse(row.options),
      correctAnswer: row.correctAnswer,
      timestamp: row.timestamp,
      messageTs: row.messageTs
    };
  }

  async getLatestQuizQuestion(): Promise<QuizQuestion | null> {
    const row = await this.get('SELECT * FROM quiz_questions ORDER BY id DESC LIMIT 1');
    if (!row) return null;

    return {
      id: row.id,
      question: row.question,
      options: JSON.parse(row.options),
      correctAnswer: row.correctAnswer,
      timestamp: row.timestamp,
      messageTs: row.messageTs
    };
  }

  async saveUserAnswer(userId: string, questionId: number, answer: string, isCorrect: boolean): Promise<boolean> {
    try {
      await this.run(
        'INSERT INTO user_answers (userId, questionId, answer, isCorrect, timestamp) VALUES (?, ?, ?, ?, ?)',
        [userId, questionId, answer, isCorrect, new Date().toISOString()]
      );
      return true;
    } catch (error) {
      // User already answered this question
      return false;
    }
  }

  async hasUserAnswered(userId: string, questionId: number): Promise<boolean> {
    const row = await this.get(
      'SELECT 1 FROM user_answers WHERE userId = ? AND questionId = ?',
      [userId, questionId]
    );
    return !!row;
  }

  async getUserAnswer(userId: string, questionId: number): Promise<UserAnswer | null> {
    const row = await this.get(
      'SELECT * FROM user_answers WHERE userId = ? AND questionId = ?',
      [userId, questionId]
    );
    if (!row) return null;

    return {
      userId: row.userId,
      questionId: row.questionId,
      answer: row.answer,
      isCorrect: row.isCorrect,
      timestamp: row.timestamp
    };
  }

  async updateUserScore(userId: string, userName: string, points: number): Promise<void> {
    const now = new Date().toISOString();
    
    // Check if user exists
    const existing = await this.get('SELECT * FROM user_scores WHERE userId = ?', [userId]);
    
    if (existing) {
      await this.run(
        'UPDATE user_scores SET userName = ?, weeklyScore = weeklyScore + ?, totalScore = totalScore + ?, lastUpdated = ? WHERE userId = ?',
        [userName, points, points, now, userId]
      );
    } else {
      await this.run(
        'INSERT INTO user_scores (userId, userName, weeklyScore, totalScore, lastUpdated) VALUES (?, ?, ?, ?, ?)',
        [userId, userName, points, points, now]
      );
    }
  }

  async getUserScore(userId: string): Promise<UserScore | null> {
    const row = await this.get('SELECT * FROM user_scores WHERE userId = ?', [userId]);
    if (!row) return null;

    return {
      userId: row.userId,
      userName: row.userName,
      weeklyScore: row.weeklyScore,
      totalScore: row.totalScore,
      lastUpdated: row.lastUpdated
    };
  }

  async getLeaderboard(limit: number = 10): Promise<UserScore[]> {
    const rows = await this.all(
      'SELECT * FROM user_scores ORDER BY totalScore DESC LIMIT ?',
      [limit]
    );

    return rows.map(row => ({
      userId: row.userId,
      userName: row.userName,
      weeklyScore: row.weeklyScore,
      totalScore: row.totalScore,
      lastUpdated: row.lastUpdated
    }));
  }

  async getWeeklyLeaderboard(limit: number = 10): Promise<UserScore[]> {
    const rows = await this.all(
      'SELECT * FROM user_scores ORDER BY weeklyScore DESC LIMIT ?',
      [limit]
    );

    return rows.map(row => ({
      userId: row.userId,
      userName: row.userName,
      weeklyScore: row.weeklyScore,
      totalScore: row.totalScore,
      lastUpdated: row.lastUpdated
    }));
  }

  async resetWeeklyScores(): Promise<void> {
    await this.run('UPDATE user_scores SET weeklyScore = 0');
  }

  async setBotState(key: string, value: string): Promise<void> {
    const now = new Date().toISOString();
    await this.run(
      'INSERT OR REPLACE INTO bot_state (key, value, updatedAt) VALUES (?, ?, ?)',
      [key, value, now]
    );
  }

  async getBotState(key: string): Promise<string | null> {
    const row = await this.get('SELECT value FROM bot_state WHERE key = ?', [key]);
    return row ? row.value : null;
  }

  async getRecentQuizQuestions(days: number = 7): Promise<QuizQuestion[]> {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - days);
    const cutoffDateString = cutoffDate.toISOString();

    const rows = await this.all(
      'SELECT * FROM quiz_questions WHERE timestamp >= ? ORDER BY timestamp DESC',
      [cutoffDateString]
    );

    return rows.map(row => ({
      id: row.id,
      question: row.question,
      options: JSON.parse(row.options),
      correctAnswer: row.correctAnswer,
      timestamp: row.timestamp,
      messageTs: row.messageTs
    }));
  }

  async isQuestionDuplicate(question: string): Promise<boolean> {
    const row = await this.get(
      'SELECT 1 FROM quiz_questions WHERE question = ?',
      [question]
    );
    return !!row;
  }

  async updateQuizQuestionMessageTs(id: number, messageTs: string): Promise<void> {
    await this.run(
      'UPDATE quiz_questions SET messageTs = ? WHERE id = ?',
      [messageTs, id]
    );
  }

  async close(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.db.close((err) => {
        if (err) reject(err);
        else resolve();
      });
    });
  }
}

