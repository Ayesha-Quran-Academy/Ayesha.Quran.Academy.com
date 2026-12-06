"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.onTrialBookingCreated = exports.assistantChat = void 0;
const https_1 = require("firebase-functions/v2/https");
const firestore_1 = require("firebase-functions/v2/firestore");
const params_1 = require("firebase-functions/params");
const app_1 = require("firebase-admin/app");
const firestore_2 = require("firebase-admin/firestore");
const messaging_1 = require("firebase-admin/messaging");
const genai_1 = require("@google/genai");
const nodemailer_1 = __importDefault(require("nodemailer"));
(0, app_1.initializeApp)();
const geminiApiKey = (0, params_1.defineSecret)('GEMINI_API_KEY');
const resendApiKey = (0, params_1.defineSecret)('RESEND_API_KEY');
const smtpHost = (0, params_1.defineSecret)('SMTP_HOST');
const smtpUser = (0, params_1.defineSecret)('SMTP_USER');
const smtpPass = (0, params_1.defineSecret)('SMTP_PASS');
const FIRESTORE_DATABASE_ID = 'ai-studio-e3f0f2f4-d51a-4de3-b625-9c6c17ce93e6';
const ADMIN_NOTIFICATION_EMAIL = 'khalilfarah3@gmail.com';
const adminDb = (0, firestore_2.getFirestore)(FIRESTORE_DATABASE_ID);
const chatRateBuckets = new Map();
function checkRate(ip) {
    const now = Date.now();
    const entry = chatRateBuckets.get(ip);
    if (!entry || now > entry.resetAt) {
        chatRateBuckets.set(ip, { count: 1, resetAt: now + 10 * 60 * 1000 });
        return true;
    }
    if (entry.count >= 25)
        return false;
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
function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}
function isTransientFcmErrorCode(code) {
    if (!code)
        return false;
    return (code.includes('internal-error') ||
        code.includes('server-unavailable') ||
        code.includes('unknown-error') ||
        code.includes('quota-exceeded'));
}
function isPermanentInvalidTokenErrorCode(code) {
    if (!code)
        return false;
    return (code.includes('registration-token-not-registered') ||
        code.includes('invalid-registration-token') ||
        code.includes('invalid-argument'));
}
async function sendAdminPushWithRetries(params) {
    const tokenSnap = await adminDb.collection('adminFcmTokens').get();
    if (tokenSnap.empty) {
        console.log('No adminFcmTokens registered; skipping FCM push.');
        return;
    }
    const entries = [];
    for (const d of tokenSnap.docs) {
        const tokenVal = String(d.get('token') || '').trim();
        if (tokenVal.length >= 20) {
            entries.push({ docId: d.id, token: tokenVal });
        }
    }
    if (entries.length === 0)
        return;
    const title = '🎉 New Free Trial Booking!';
    const tzPart = params.timezone && params.timezone !== params.preferredTime
        ? ` (${params.timezone})`
        : '';
    const body = `${params.name} • ${params.country} • ${params.phone} • ${params.preferredTime}${tzPart}`.slice(0, 220);
    const targetUrl = `./admin?tab=bookings&booking=${encodeURIComponent(params.bookingId)}`;
    const messaging = (0, messaging_1.getMessaging)();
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
        const retryQueue = [];
        const invalidDocIds = [];
        response.responses.forEach((res, idx) => {
            if (res.success)
                return;
            const errCode = res.error?.code || '';
            if (isPermanentInvalidTokenErrorCode(errCode)) {
                invalidDocIds.push(pending[idx].docId);
            }
            else if (isTransientFcmErrorCode(errCode)) {
                retryQueue.push(pending[idx]);
            }
            console.error(`FCM delivery issue (${pending[idx].docId}):`, errCode, res.error?.message);
        });
        if (invalidDocIds.length > 0) {
            await Promise.all(invalidDocIds.map((docId) => adminDb.collection('adminFcmTokens').doc(docId).delete().catch(() => undefined)));
        }
        pending = retryQueue;
        if (pending.length > 0 && attempt < 3) {
            await sleep(attempt * 1000);
        }
    }
}
exports.assistantChat = (0, https_1.onRequest)({
    cors: true,
    secrets: [geminiApiKey],
    maxInstances: 10,
}, async (req, res) => {
    if (req.method !== 'POST') {
        res.status(405).json({ error: 'Method not allowed' });
        return;
    }
    const body = (req.body || {});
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
        const ai = new genai_1.GoogleGenAI({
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
                    type: genai_1.Type.OBJECT,
                    properties: {
                        reply: { type: genai_1.Type.STRING },
                        extractedFields: {
                            type: genai_1.Type.OBJECT,
                            properties: {
                                name: { type: genai_1.Type.STRING },
                                phone: { type: genai_1.Type.STRING },
                                email: { type: genai_1.Type.STRING },
                                country: { type: genai_1.Type.STRING },
                                city: { type: genai_1.Type.STRING },
                                studentAge: { type: genai_1.Type.STRING },
                                course: { type: genai_1.Type.STRING },
                                platform: { type: genai_1.Type.STRING },
                                preferredTime: { type: genai_1.Type.STRING },
                                timezone: { type: genai_1.Type.STRING },
                            },
                        },
                        readyToConfirm: { type: genai_1.Type.BOOLEAN },
                        shouldSubmit: { type: genai_1.Type.BOOLEAN },
                        offerWhatsApp: { type: genai_1.Type.BOOLEAN },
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
    }
    catch (error) {
        console.error('Cloud Function assistantChat error:', error);
        res.status(502).json({ error: 'AI error', fallbackRequired: true });
    }
});
exports.onTrialBookingCreated = (0, firestore_1.onDocumentCreated)({
    document: 'trialBookings/{bookingId}',
    database: FIRESTORE_DATABASE_ID,
    secrets: [resendApiKey, smtpHost, smtpUser, smtpPass],
}, async (event) => {
    const data = event.data?.data();
    if (!data)
        return;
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
    }
    catch (pushErr) {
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
            if (mailRes.ok)
                return;
            console.error('Resend notification failed:', mailRes.status);
        }
        const host = smtpHost.value();
        const user = smtpUser.value();
        const pass = smtpPass.value();
        if (!host || !user || !pass) {
            console.log('No email transport configured; booking saved to Firestore:', event.params.bookingId);
            return;
        }
        const transporter = nodemailer_1.default.createTransport({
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
    catch (emailErr) {
        console.error('Email notification failed (non-fatal):', emailErr);
    }
});
//# sourceMappingURL=index.js.map