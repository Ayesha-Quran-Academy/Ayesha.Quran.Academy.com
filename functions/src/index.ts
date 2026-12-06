import { onRequest } from 'firebase-functions/v2/https';
import { onDocumentCreated } from 'firebase-functions/v2/firestore';
import { defineSecret } from 'firebase-functions/params';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getMessaging } from 'firebase-admin/messaging';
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

const adminDb = getFirestore(FIRESTORE_DATABASE_ID);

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

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isTransientFcmErrorCode(code?: string): boolean {
  if (!code) return false;
  return (
    code.includes('internal-error') ||
    code.includes('server-unavailable') ||
    code.includes('unknown-error') ||
    code.includes('quota-exceeded')
  );
}

function isPermanentInvalidTokenErrorCode(code?: string): boolean {
  if (!code) return false;
  return (
    code.includes('registration-token-not-registered') ||
    code.includes('invalid-registration-token') ||
    code.includes('invalid-argument')
  );
}

async function sendAdminPushWithRetries(params: {
  bookingId: string;
  name: string;
  country: string;
  phone: string;
  preferredTime: string;
  timezone: string;
}): Promise<void> {
  const tokenSnap = await adminDb.collection('adminFcmTokens').get();
  if (tokenSnap.empty) {
    console.log('No adminFcmTokens registered; skipping FCM push.');
    return;
  }

  const entries: Array<{ docId: string; token: string }> = [];
  for (const d of tokenSnap.docs) {
    const tokenVal = String(d.get('token') || '').trim();
    if (tokenVal.length >= 20) {
      entries.push({ docId: d.id, token: tokenVal });
    }
  }

  if (entries.length === 0) return;

  const title = '🎉 New Free Trial Booking!';
  const tzPart = params.timezone && params.timezone !== params.preferredTime
    ? ` (${params.timezone})`
    : '';
  const body = `${params.name} • ${params.country} • ${params.phone} • ${params.preferredTime}${tzPart}`.slice(0, 220);
  const targetUrl = `./admin?tab=bookings&booking=${encodeURIComponent(params.bookingId)}`;

  const messaging = getMessaging();
  let pending = [...entries];

  for (let attempt = 1; attempt <= 3 && pending.length > 0; attempt += 1) {
    const response = await messaging.sendEachForMulticast({
      tokens: pending.map((e) => e.token),
      data: {
        title,
        body,
        bookingId: params.bookingId,
        studentName: params.name,
        country: params.country,
        phone: params.phone,
        preferredTime: params.preferredTime,
        timezone: params.timezone,
        url: targetUrl,
      },
      android: {
        priority: 'high',
        notification: {
          title,
          body,
          sound: 'default',
          clickAction: 'FLUTTER_NOTIFICATION_CLICK',
        },
      },
      webpush: {
        headers: {
          Urgency: 'high',
          TTL: '86400',
        },
      },
    });

    const retryQueue: Array<{ docId: string; token: string }> = [];
    const invalidDocIds: string[] = [];

    response.responses.forEach((res, idx) => {
      if (res.success) return;
      const errCode = res.error?.code || '';
      if (isPermanentInvalidTokenErrorCode(errCode)) {
        invalidDocIds.push(pending[idx].docId);
      } else if (isTransientFcmErrorCode(errCode)) {
        retryQueue.push(pending[idx]);
      }
      console.error(`FCM delivery issue (${pending[idx].docId}):`, errCode, res.error?.message);
    });

    if (invalidDocIds.length > 0) {
      await Promise.all(
        invalidDocIds.map((docId) =>
          adminDb.collection('adminFcmTokens').doc(docId).delete().catch(() => undefined)
        )
      );
    }

    pending = retryQueue;
    if (pending.length > 0 && attempt < 3) {
      await sleep(attempt * 1000);
    }
  }
}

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

    const name = String(data.name || 'Student').trim();
    const country = String(data.country || 'Online').trim();
    const phone = String(data.phone || 'Not provided').trim();
    const preferredTime = String(data.preferredTime || 'Flexible').trim();
    const timezone = String(data.timezone || '').trim();

    // 1. Send immediate FCM Push Notification to all registered admin phones/devices
    try {
      await sendAdminPushWithRetries({
        bookingId: event.params.bookingId,
        name,
        country,
        phone,
        preferredTime,
        timezone,
      });
    } catch (pushErr) {
      console.error('Failed to send Admin FCM notifications:', pushErr);
    }

    // 2. Send optional email alert (Resend / SMTP)
    const subject = `New Free Trial Request: ${name} (${country})`;
    const text = [
      'Assalamu Alaikum,',
      'A new 3-day free trial class booking has been received:',
      '',
      `Name: ${name}`,
      `Phone / WhatsApp: ${phone}`,
      `Email: ${String(data.email || '')}`,
      `Location: ${String(data.city || '')}, ${country}`,
      `Student Age: ${String(data.studentAge || '')}`,
      `Course: ${String(data.course || '')}`,
      `Preferred Platform: ${String(data.platform || '')}`,
      `Preferred Time: ${preferredTime}${timezone ? ` (${timezone})` : ''}`,
      `Status: ${String(data.status || 'new')}`,
    ].join('\n');

    try {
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
    } catch (emailErr) {
      console.error('Email notification failed (non-fatal):', emailErr);
    }
  }
);
