import { onRequest } from 'firebase-functions/v2/https';
import { onDocumentCreated } from 'firebase-functions/v2/firestore';
import { defineSecret } from 'firebase-functions/params';
import { initializeApp } from 'firebase-admin/app';
import { GoogleGenAI, Type } from '@google/genai';
import nodemailer from 'nodemailer';

initializeApp();

const geminiApiKey = defineSecret('GEMINI_API_KEY');
const resendApiKey = defineSecret('RESEND_API_KEY');
const smtpHost = defineSecret('SMTP_HOST');
const smtpUser = defineSecret('SMTP_USER');
const smtpPass = defineSecret('SMTP_PASS');

const FIRESTORE_DATABASE_ID = 'ai-studio-e3f0f2f4-d51a-4de3-b625-9c6c17ce93e6';
const ADMIN_NOTIFICATION_EMAIL = 'khalilfarah3@gmail.com';

const chatRateBuckets = new Map<string, { count: number; resetAt: number }>();

function checkRate(ip: string): boolean {
  const now = Date.now();
  const entry = chatRateBuckets.get(ip);
  if (!entry || now > entry.resetAt) {
    chatRateBuckets.set(ip, { count: 1, resetAt: now + 10 * 60 * 1000 });
    return true;
  }
  if (entry.count >= 25) return false;
  entry.count += 1;
  return true;
}

const SYSTEM_INSTRUCTION = `You are "Ayesha Quran Academy Assistant", a polite, respectful assistant for Ayesha Quran Academy.
Facts:
- Online 1-to-1 live Quran classes for UK, USA, Pakistan, and worldwide students.
- 30-minute classes, 3-day free trial with no payment or commitment.
- Platforms: Zoom, Google Meet, Microsoft Teams, WhatsApp video, FaceTime.
- Courses: Noorani Qaida, Nazra, Tajweed, Hifz, Translation.
- Phone & WhatsApp: +92 333 4674334. Email: khalilfarah3@gmail.com.
- Never invent prices, schedules, or promises. Reply in English, Urdu, or Roman Urdu matching the visitor.
- Collect free trial details one question at a time: 1. Full name, 2. Phone / WhatsApp number with country code (digits only, optional +), 3. Email address, 4. Country & city, 5. Student age or adult, 6. Course, 7. Platform, 8. Preferred time & timezone.
- Once all details are collected, summarize them and ask "Shall I confirm this booking?". Set shouldSubmit=true ONLY after confirmation.`;

export const assistantChat = onRequest(
  {
    cors: true,
    secrets: [geminiApiKey],
    maxInstances: 10,
  },
  async (req, res) => {
    if (req.method !== 'POST') {
      res.status(405).json({ error: 'Method not allowed' });
      return;
    }

    const body = (req.body || {}) as {
      messages?: Array<{ role: 'user' | 'assistant'; text: string }>;
      currentDraft?: Record<string, string>;
      awaitingConfirmation?: boolean;
      honeypot?: string;
    };

    if (typeof body.honeypot === 'string' && body.honeypot.trim().length > 0) {
      res.status(400).json({ error: 'Invalid request' });
      return;
    }

    const ip = String(req.headers['x-forwarded-for'] || req.ip || 'unknown').split(',')[0].trim();
    if (!checkRate(ip)) {
      res.status(429).json({ error: 'Rate limit exceeded' });
      return;
    }

    const key = geminiApiKey.value();
    if (!key) {
      res.status(503).json({ error: 'AI service unavailable', fallbackRequired: true });
      return;
    }

    const messages = Array.isArray(body.messages) ? body.messages.slice(-16) : [];
    const safeContents = messages
      .filter((m) => m && typeof m.text === 'string' && m.text.trim())
      .map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.text.trim().slice(0, 800) }],
      }));

    if (safeContents.length === 0) {
      res.status(400).json({ error: 'Empty message' });
      return;
    }

    try {
      const ai = new GoogleGenAI({
        apiKey: key,
        httpOptions: {
          headers: { 'User-Agent': 'aistudio-build' },
        },
      });

      const lastText = safeContents[safeContents.length - 1].parts[0].text;
      const result = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: [
          ...safeContents.slice(0, -1),
          {
            role: 'user',
            parts: [
              {
                text: `State context: ${JSON.stringify({
                  currentDraft: body.currentDraft || {},
                  awaitingConfirmation: Boolean(body.awaitingConfirmation),
                })}\n\nLatest visitor message: ${lastText}`,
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
              readyToConfirm: { type: Type.BOOLEAN },
              shouldSubmit: { type: Type.BOOLEAN },
              offerWhatsApp: { type: Type.BOOLEAN },
            },
            required: ['reply'],
          },
        },
      });

      const parsed = JSON.parse((result.text || '{}').trim());
      res.json({
        reply: parsed.reply,
        draft: { ...(body.currentDraft || {}), ...(parsed.extractedFields || {}) },
        readyToConfirm: Boolean(parsed.readyToConfirm),
        shouldSubmit: Boolean(parsed.shouldSubmit),
        offerWhatsApp: Boolean(parsed.offerWhatsApp),
      });
    } catch (error) {
      console.error('Cloud Function assistantChat error:', error);
      res.status(502).json({ error: 'AI error', fallbackRequired: true });
    }
  }
);

export const onTrialBookingCreated = onDocumentCreated(
  {
    document: 'trialBookings/{bookingId}',
    database: FIRESTORE_DATABASE_ID,
    secrets: [resendApiKey, smtpHost, smtpUser, smtpPass],
  },
  async (event) => {
    const data = event.data?.data();
    if (!data) return;

    const subject = `New Free Trial Request: ${String(data.name || 'Student')} (${String(data.country || '')})`;
    const text = [
      'Assalamu Alaikum,',
      'A new 3-day free trial class booking has been received:',
      '',
      `Name: ${String(data.name || '')}`,
      `Phone / WhatsApp: ${String(data.phone || '')}`,
      `Email: ${String(data.email || '')}`,
      `Location: ${String(data.city || '')}, ${String(data.country || '')}`,
      `Student Age: ${String(data.studentAge || '')}`,
      `Course: ${String(data.course || '')}`,
      `Preferred Platform: ${String(data.platform || '')}`,
      `Preferred Time: ${String(data.preferredTime || '')} (${String(data.timezone || '')})`,
      `Status: ${String(data.status || 'new')}`,
    ].join('\n');

    const rKey = resendApiKey.value()?.trim();
    if (rKey) {
      const mailRes = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${rKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: 'Ayesha Quran Academy <onboarding@resend.dev>',
          to: [ADMIN_NOTIFICATION_EMAIL],
          subject,
          text,
        }),
      });
      if (mailRes.ok) return;
      console.error('Resend notification failed:', mailRes.status);
    }

    const host = smtpHost.value();
    const user = smtpUser.value();
    const pass = smtpPass.value();

    if (!host || !user || !pass) {
      console.log('No email transport configured; booking saved to Firestore:', event.params.bookingId);
      return;
    }

    const transporter = nodemailer.createTransport({
      host,
      port: 587,
      secure: false,
      auth: { user, pass },
    });

    await transporter.sendMail({
      from: `"Ayesha Quran Academy" <${user}>`,
      to: ADMIN_NOTIFICATION_EMAIL,
      subject,
      text,
    });
  }
);
