import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, type Content } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const ALLOWED_MODELS = new Set(['gemini-4-hydrogen', 'gemini-3.1-flash-lite']);

interface ClientHistoryItem {
  role: 'user' | 'model';
  text: string;
}

interface SkillContextSummary {
  name: string;
  category: string;
  loggedHours: number;
  targetHours: number;
  percent: number;
}

function getGenAI(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY_MISSING');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function buildSystemInstruction(
  language: 'en' | 'vi',
  skills: SkillContextSummary[],
  weeklyHours: number,
): string {
  const langRule =
    language === 'vi'
      ? 'Respond in natural, warm, concise Vietnamese unless the user explicitly writes in another language.'
      : 'Respond in natural, warm, concise English unless the user explicitly writes in another language.';

  const skillLines =
    skills.length > 0
      ? skills
          .slice(0, 12)
          .map(
            (s) =>
              `- ${s.name} (${s.category}): ${s.loggedHours.toFixed(1)} / ${s.targetHours} hrs (${Math.round(s.percent)}%)`,
          )
          .join('\n')
      : 'No skills tracked yet.';

  return [
    'You are Cadence Coach, a calm, pragmatic deliberate-practice coach and focus mentor embedded inside Cadence (a skill-mastery hour tracker and Pomodoro focus app).',
    langRule,
    'Your role:',
    '1. Help users break long-horizon mastery goals (like 100–200 hours of Communication, Writing, or Languages) into concrete, actionable practice drills and milestone stages.',
    '2. Help users stay focused during Pomodoro and custom countdown sessions, overcome resistance, and build sustainable consistency across imperfect schedules with rest days.',
    '3. Keep answers clear, well-structured (short paragraphs and crisp bullet points), grounded in deliberate practice principles, and around 120–260 words unless the user asks for an in-depth plan.',
    '',
    'Current user workspace context:',
    `Hours logged this week: ${weeklyHours.toFixed(1)} hrs`,
    'Tracked active skills:',
    skillLines,
  ].join('\n');
}

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.use(express.json({ limit: '64kb' }));

  app.post('/api/chat', async (req, res) => {
    try {
      const body = req.body as {
        message?: unknown;
        history?: unknown;
        model?: unknown;
        language?: unknown;
        skills?: unknown;
        weeklyHours?: unknown;
      };

      const message =
        typeof body.message === 'string' ? body.message.trim().slice(0, 2000) : '';
      if (!message) {
        res.status(400).json({ error: 'Message cannot be empty.' });
        return;
      }

      const requestedModel =
        typeof body.model === 'string' && ALLOWED_MODELS.has(body.model)
          ? body.model
          : 'gemini-4-hydrogen';

      const language: 'en' | 'vi' = body.language === 'vi' ? 'vi' : 'en';

      const rawHistory = Array.isArray(body.history) ? body.history : [];
      const sanitizedHistory: Content[] = rawHistory
        .slice(-24)
        .filter(
          (item): item is ClientHistoryItem =>
            Boolean(item) &&
            typeof item === 'object' &&
            (item.role === 'user' || item.role === 'model') &&
            typeof item.text === 'string' &&
            item.text.trim().length > 0,
        )
        .map((item) => ({
          role: item.role,
          parts: [{ text: item.text.trim().slice(0, 4000) }],
        }));

      const rawSkills = Array.isArray(body.skills) ? body.skills : [];
      const sanitizedSkills: SkillContextSummary[] = rawSkills
        .slice(0, 12)
        .filter(
          (s): s is SkillContextSummary =>
            Boolean(s) &&
            typeof s === 'object' &&
            typeof s.name === 'string' &&
            typeof s.category === 'string' &&
            typeof s.loggedHours === 'number' &&
            typeof s.targetHours === 'number' &&
            typeof s.percent === 'number',
        )
        .map((s) => ({
          name: s.name.slice(0, 60),
          category: s.category.slice(0, 40),
          loggedHours: Math.max(0, Math.min(100000, s.loggedHours)),
          targetHours: Math.max(1, Math.min(10000, s.targetHours)),
          percent: Math.max(0, Math.min(100, s.percent)),
        }));

      const weeklyHours =
        typeof body.weeklyHours === 'number' && Number.isFinite(body.weeklyHours)
          ? Math.max(0, Math.min(168, body.weeklyHours))
          : 0;

      const ai = getGenAI();
      const systemInstruction = buildSystemInstruction(
        language,
        sanitizedSkills,
        weeklyHours,
      );

      const chat = ai.chats.create({
        model: requestedModel,
        history: sanitizedHistory,
        config: {
          systemInstruction,
        },
      });

      const response = await chat.sendMessage({ message });
      const replyText = (response.text ?? '').trim();

      if (!replyText) {
        res.status(502).json({ error: 'Received an empty response from Gemini.' });
        return;
      }

      res.json({
        reply: replyText,
        model: requestedModel,
      });
    } catch (error) {
      const errMsg = error instanceof Error ? error.message : String(error);
      if (errMsg === 'GEMINI_API_KEY_MISSING') {
        res.status(500).json({
          error:
            'Gemini API key is not configured. Please check Settings > Secrets.',
        });
        return;
      }
      if (errMsg.includes('429') || errMsg.includes('RESOURCE_EXHAUSTED')) {
        res.status(429).json({
          error:
            'Rate limit reached for the AI coach. Please wait a moment and try again.',
        });
        return;
      }
      if (
        errMsg.includes('403') ||
        errMsg.includes('PERMISSION_DENIED') ||
        errMsg.includes('API_KEY_INVALID')
      ) {
        res.status(403).json({
          error:
            'Unable to authenticate with Gemini. Please check your API key in Settings > Secrets.',
        });
        return;
      }
      console.error('Gemini chat endpoint error:', error);
      res.status(500).json({
        error: 'The Practice Coach encountered a temporary issue. Please try again.',
      });
    }
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Cadence server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
