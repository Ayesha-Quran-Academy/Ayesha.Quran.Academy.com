import 'dotenv/config';
import express, { NextFunction, Request, Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, Type } from '@google/genai';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const isProduction = process.env.NODE_ENV === 'production';
const PORT = Number(process.env.PORT || 3000);

interface ChatHistoryMessage {
  role: 'user' | 'assistant';
  text: string;
}

interface BookingDraft {
  name?: string;
  phone?: string;
  email?: string;
  country?: string;
  city?: string;
  studentAge?: string;
  course?: string;
  platform?: string;
  preferredTime?: string;
  timezone?: string;
}

// Simple in-memory rate limiters per IP to curb spam
const chatRateMap = new Map<string, { count: number; resetAt: number }>();
const notifyRateMap = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(
  bucket: Map<string, { count: number; resetAt: number }>,
  key: string,
  maxRequests: number,
  windowMs: number
): boolean {
  const now = Date.now();
  const entry = bucket.get(key);
  if (!entry || now > entry.resetAt) {
    bucket.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= maxRequests) {
    return false;
  }
  entry.count += 1;
  return true;
}

function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || 'unknown';
}

function normalizePhoneDigits(raw: string): string {
  return raw.replace(/[\s\-().]/g, '').trim();
}

function isValidPhone(raw: string): boolean {
  const cleaned = normalizePhoneDigits(raw);
  return /^[+]?[0-9]{7,18}$/.test(cleaned);
}

function isValidEmail(raw: string): boolean {
  const trimmed = raw.trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed) && trimmed.length <= 200;
}

function sanitizeDraft(input: unknown): BookingDraft {
  if (!input || typeof input !== 'object') return {};
  const src = input as Record<string, unknown>;
  const cleanStr = (key: string, maxLen: number) =>
    typeof src[key] === 'string' ? src[key].trim().slice(0, maxLen) : '';

  const draft: BookingDraft = {};
  const name = cleanStr('name', 120);
  const phone = normalizePhoneDigits(cleanStr('phone', 25));
  const email = cleanStr('email', 200);
  const country = cleanStr('country', 100);
  const city = cleanStr('city', 100);
  const studentAge = cleanStr('studentAge', 40);
  const course = cleanStr('course', 80);
  const platform = cleanStr('platform', 60);
  const preferredTime = cleanStr('preferredTime', 80);
  const timezone = cleanStr('timezone', 80);

  if (name.length >= 2) draft.name = name;
  if (phone && isValidPhone(phone)) draft.phone = phone;
  if (email && isValidEmail(email)) draft.email = email;
  if (country.length >= 2) draft.country = country;
  if (city.length >= 1) draft.city = city;
  if (studentAge.length >= 1) draft.studentAge = studentAge;
  if (course.length >= 2) draft.course = course;
  if (platform.length >= 2) draft.platform = platform;
  if (preferredTime.length >= 1) draft.preferredTime = preferredTime;
  if (timezone.length >= 1) draft.timezone = timezone;
  return draft;
}

const SYSTEM_INSTRUCTION = `You are "Ayesha Quran Academy Assistant", a polite, respectful, and helpful assistant for Ayesha Quran Academy (online one-to-one Quran classes).

Verified facts you may share:
- Live 1-to-1 online Quran classes for children and adults in the UK, USA, Pakistan, and all other countries.
- Each class is 30 minutes.
- We offer a 3-day free trial with no payment or commitment.
- Class platforms available: Zoom, Google Meet, Microsoft Teams, WhatsApp video, or FaceTime.
- Courses available: Noorani Qaida, Nazra (Quran Reading), Tajweed, Hifz (Memorisation), Translation (and Tafseer).
- Official office Phone & WhatsApp: +92 333 4674334 (email: khalilfarah3@gmail.com).

Strict boundaries:
- Always reply in the language the visitor uses (English, Urdu script, or Roman Urdu). Keep replies concise, warm, and clear.
- NEVER invent tuition fees, pricing packages, fixed schedules, teacher names, or promises. If you do not know something (such as exact fee rates or a custom question), politely say that the academy team will reply directly and set "offerWhatsApp": true.

Free Trial Booking Flow (collect ONE question at a time, in order):
1. Full name (field: name)
2. Phone / WhatsApp number with country code (field: phone — must contain digits only, optionally starting with +; if invalid, politely ask again for a valid WhatsApp/phone number with digits and country code)
3. Email address (field: email — must be a valid email format; if invalid, politely ask again)
4. Country and city / address (fields: country and city — ask for country & city together, then extract both)
5. Student age, or "adult" (field: studentAge)
6. Course wanted: Noorani Qaida, Nazra, Tajweed, Hifz, or Translation (field: course)
7. Preferred class platform: Zoom, Google Meet, Teams, WhatsApp, or FaceTime (field: platform)
8. Preferred time and time zone (fields: preferredTime and timezone — ask for both together, then extract both)

Rules for confirmation & submission:
- Check the provided "currentDraft" JSON. Do NOT re-ask for fields that are already filled in "currentDraft" unless the user wants to correct them.
- Only ask ONE missing question per reply.
- Once ALL 10 fields (name, phone, email, country, city, studentAge, course, platform, preferredTime, timezone) are complete and valid, display a short clear summary of all details and ask: "Shall I confirm this booking?" (or in Urdu/Roman Urdu if the visitor is speaking Urdu). Set "readyToConfirm": true and "shouldSubmit": false.
- ONLY when "awaitingConfirmation" is true OR after the summary was shown and the visitor explicitly confirms ("yes", "haan", "jee", "confirm", "ok", "book it", etc.), set "shouldSubmit": true and set "reply" to: "Your free trial request has been received. Our teacher will contact you soon, in shā' Allāh."`;

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.post('/api/assistant/chat', async (req: Request, res: Response) => {
    const body = (req.body || {}) as {
      messages?: ChatHistoryMessage[];
      currentDraft?: BookingDraft;
      awaitingConfirmation?: boolean;
      honeypot?: string;
    };

    if (typeof body.honeypot === 'string' && body.honeypot.trim().length > 0) {
      return res.status(400).json({ error: 'Invalid submission.' });
    }

    const ip = getClientIp(req);
    if (!checkRateLimit(chatRateMap, ip, 25, 10 * 60 * 1000)) {
      return res.status(429).json({
        error: 'Too many messages sent. Please wait a few minutes or continue via the step-by-step form.',
      });
    }

    const ai = getAiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'AI assistant service is currently unavailable.',
        fallbackRequired: true,
      });
    }

    const rawMessages = Array.isArray(body.messages) ? body.messages.slice(-16) : [];
    const safeMessages = rawMessages
      .filter(
        (m): m is ChatHistoryMessage =>
          Boolean(m) &&
          (m.role === 'user' || m.role === 'assistant') &&
          typeof m.text === 'string' &&
          m.text.trim().length > 0
      )
      .map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.text.trim().slice(0, 800) }],
      }));

    if (safeMessages.length === 0) {
      return res.status(400).json({ error: 'Message cannot be empty.' });
    }

    const currentDraft = sanitizeDraft(body.currentDraft);
    const stateContext = JSON.stringify({
      currentDraft,
      awaitingConfirmation: Boolean(body.awaitingConfirmation),
    });

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: [
          ...safeMessages.slice(0, -1),
          {
            role: 'user',
            parts: [
              {
                text: `State context: ${stateContext}\n\nLatest visitor message: ${safeMessages[safeMessages.length - 1].parts[0].text}`,
              },
            ],
          },
        ],
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              reply: { type: Type.STRING },
              extractedFields: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  phone: { type: Type.STRING },
                  email: { type: Type.STRING },
                  country: { type: Type.STRING },
                  city: { type: Type.STRING },
                  studentAge: { type: Type.STRING },
                  course: { type: Type.STRING },
                  platform: { type: Type.STRING },
                  preferredTime: { type: Type.STRING },
                  timezone: { type: Type.STRING },
                },
              },
              invalidField: { type: Type.STRING },
              readyToConfirm: { type: Type.BOOLEAN },
              shouldSubmit: { type: Type.BOOLEAN },
              offerWhatsApp: { type: Type.BOOLEAN },
            },
            required: ['reply'],
          },
        },
      });

      const rawJson = (response.text || '{}').trim();
      const parsed = JSON.parse(rawJson) as {
        reply?: string;
        extractedFields?: Record<string, unknown>;
        invalidField?: string;
        readyToConfirm?: boolean;
        shouldSubmit?: boolean;
        offerWhatsApp?: boolean;
      };

      const rawExt = parsed.extractedFields || {};
      const nextDraft: BookingDraft = { ...currentDraft };
      let validationHint: string | undefined;

      if (typeof rawExt.name === 'string' && rawExt.name.trim().length >= 2) {
        nextDraft.name = rawExt.name.trim().slice(0, 120);
      }
      if (typeof rawExt.phone === 'string' && rawExt.phone.trim()) {
        const cleanedPhone = normalizePhoneDigits(rawExt.phone);
        if (isValidPhone(cleanedPhone)) {
          nextDraft.phone = cleanedPhone;
        } else {
          validationHint = 'phone';
        }
      }
      if (typeof rawExt.email === 'string' && rawExt.email.trim()) {
        if (isValidEmail(rawExt.email)) {
          nextDraft.email = rawExt.email.trim().slice(0, 200);
        } else {
          validationHint = 'email';
        }
      }
      if (typeof rawExt.country === 'string' && rawExt.country.trim().length >= 2) {
        nextDraft.country = rawExt.country.trim().slice(0, 100);
      }
      if (typeof rawExt.city === 'string' && rawExt.city.trim().length >= 1) {
        nextDraft.city = rawExt.city.trim().slice(0, 100);
      }
      if (typeof rawExt.studentAge === 'string' && rawExt.studentAge.trim().length >= 1) {
        nextDraft.studentAge = rawExt.studentAge.trim().slice(0, 40);
      }
      if (typeof rawExt.course === 'string' && rawExt.course.trim().length >= 2) {
        nextDraft.course = rawExt.course.trim().slice(0, 80);
      }
      if (typeof rawExt.platform === 'string' && rawExt.platform.trim().length >= 2) {
        nextDraft.platform = rawExt.platform.trim().slice(0, 60);
      }
      if (typeof rawExt.preferredTime === 'string' && rawExt.preferredTime.trim().length >= 1) {
        nextDraft.preferredTime = rawExt.preferredTime.trim().slice(0, 80);
      }
      if (typeof rawExt.timezone === 'string' && rawExt.timezone.trim().length >= 1) {
        nextDraft.timezone = rawExt.timezone.trim().slice(0, 80);
      }

      const allComplete = Boolean(
        nextDraft.name &&
          nextDraft.phone &&
          nextDraft.email &&
          nextDraft.country &&
          nextDraft.city &&
          nextDraft.studentAge &&
          nextDraft.course &&
          nextDraft.platform &&
          nextDraft.preferredTime &&
          nextDraft.timezone
      );

      let replyText =
        parsed.reply ||
        'Assalamu Alaikum! How may I help you with our 3-day free trial Quran classes today?';

      if (validationHint === 'phone' && parsed.invalidField !== 'phone') {
        replyText =
          'Please share a valid phone or WhatsApp number using digits only with your country code (for example, +923334674334 or 447700900077).';
      } else if (validationHint === 'email' && parsed.invalidField !== 'email') {
        replyText =
          'That email address does not look valid. Please enter a valid email address (for example, name@example.com).';
      }

      return res.json({
        reply: replyText,
        draft: nextDraft,
        readyToConfirm: Boolean(allComplete && (parsed.readyToConfirm || !parsed.shouldSubmit)),
        shouldSubmit: Boolean(allComplete && parsed.shouldSubmit && !validationHint),
        offerWhatsApp: Boolean(parsed.offerWhatsApp),
      });
    } catch (err) {
      console.error('Gemini assistant error:', err);
      return res.status(502).json({
        error: 'Assistant could not complete your request.',
        fallbackRequired: true,
      });
    }
  });

  app.post('/api/assistant/notify-booking', async (req: Request, res: Response) => {
    const body = (req.body || {}) as Record<string, unknown>;
    if (typeof body.honeypot === 'string' && body.honeypot.trim().length > 0) {
      return res.status(400).json({ error: 'Invalid submission.' });
    }

    const ip = getClientIp(req);
    if (!checkRateLimit(notifyRateMap, ip, 6, 15 * 60 * 1000)) {
      return res.status(429).json({ error: 'Rate limit exceeded.' });
    }

    const draft = sanitizeDraft(body);
    if (!draft.name || !draft.phone || !draft.email) {
      return res.status(400).json({ error: 'Incomplete booking payload.' });
    }

    const resendKey = process.env.RESEND_API_KEY?.trim();
    if (!resendKey) {
      return res.json({ ok: true, emailSent: false, reason: 'No mail transport configured on web host; Cloud Function handles Firestore triggers.' });
    }

    try {
      const mailRes = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: process.env.MAIL_FROM || 'Ayesha Quran Academy <onboarding@resend.dev>',
          to: ['khalilfarah3@gmail.com'],
          subject: `New Free Trial Booking: ${draft.name} (${draft.country || 'Online'})`,
          text: [
            'New Free Trial Booking Request — Ayesha Quran Academy',
            `Name: ${draft.name}`,
            `Phone / WhatsApp: ${draft.phone}`,
            `Email: ${draft.email}`,
            `Country & City: ${draft.country || '-'}, ${draft.city || '-'}`,
            `Student Age: ${draft.studentAge || '-'}`,
            `Course: ${draft.course || '-'}`,
            `Platform: ${draft.platform || '-'}`,
            `Preferred Time & Timezone: ${draft.preferredTime || '-'} (${draft.timezone || '-'})`,
          ].join('\n'),
        }),
      });
      return res.json({ ok: mailRes.ok, emailSent: mailRes.ok });
    } catch {
      return res.json({ ok: true, emailSent: false });
    }
  });

  // Return JSON 404 for unknown /api/* paths rather than HTML SPA fallback
  app.all('/api/*', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Serve hosted files under /downloads/ directly (or return clean 204 on HEAD / 404 on GET instead of SPA HTML)
  app.all('/downloads/:filename', (req: Request, res: Response) => {
    const safeName = path.basename(String(req.params.filename || ''));
    const baseDir = path.resolve(__dirname, isProduction ? 'dist' : 'public', 'downloads');
    const candidate = path.resolve(baseDir, safeName);
    const exists =
      candidate.startsWith(baseDir + path.sep) &&
      fs.existsSync(candidate) &&
      fs.statSync(candidate).isFile();

    if (!exists) {
      if (req.method === 'HEAD') {
        return res.status(204).set('X-Apk-Available', 'false').end();
      }
      return res.status(404).end();
    }
    if (req.method === 'HEAD') {
      const stat = fs.statSync(candidate);
      return res
        .status(200)
        .set('X-Apk-Available', 'true')
        .set('Content-Length', String(stat.size))
        .end();
    }
    return res.sendFile(candidate);
  });

  if (!isProduction) {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir, { fallthrough: true }));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  // Global Express error middleware prevents uncaught route errors from dropping sockets
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    console.error('Unhandled Express error:', err);
    if (res.headersSent) {
      return;
    }
    res.status(500).json({ error: 'Internal server error.' });
  });

  const httpServer = app.listen(PORT, '0.0.0.0', () => {
    console.log(`Ayesha Quran Academy server listening on http://0.0.0.0:${PORT}`);
  });

  // Keep timeouts strictly higher than reverse-proxy keepalive (~60s) to prevent ERR_CONNECTION_RESET
  httpServer.keepAliveTimeout = 65000;
  httpServer.headersTimeout = 66000;
  httpServer.requestTimeout = 30000;
}

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled Promise rejection:', reason);
});

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
