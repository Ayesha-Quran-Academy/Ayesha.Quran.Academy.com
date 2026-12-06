export type AssistantLanguage = 'en' | 'ur' | 'roman_ur';

export interface TrialBookingDraft {
  name: string;
  phone: string;
  email: string;
  country: string;
  city: string;
  studentAge: string;
  course: string;
  platform: string;
  preferredTime: string;
  timezone: string;
}

export interface AssistantChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  offerWhatsApp?: boolean;
  quickReplies?: string[];
}

export type BookingStepKey =
  | 'name'
  | 'phone'
  | 'email'
  | 'location'
  | 'studentAge'
  | 'course'
  | 'platform'
  | 'schedule';

export const BOOKING_CONFIRMED_REPLY =
  "Your free trial request has been received. Our teacher will contact you soon, in shā' Allāh.";

export const TRIAL_COURSE_OPTIONS = [
  'Noorani Qaida',
  'Nazra',
  'Tajweed',
  'Hifz',
  'Translation',
] as const;

export const TRIAL_PLATFORM_OPTIONS = [
  'Zoom',
  'Google Meet',
  'Teams',
  'WhatsApp',
  'FaceTime',
] as const;

export const INITIAL_BOOKING_DRAFT: TrialBookingDraft = {
  name: '',
  phone: '',
  email: '',
  country: '',
  city: '',
  studentAge: '',
  course: '',
  platform: '',
  preferredTime: '',
  timezone: '',
};

export function normalizeBookingPhone(raw: string): string {
  return raw.replace(/[\s\-().]/g, '').trim();
}

export function isValidBookingPhone(raw: string): boolean {
  const cleaned = normalizeBookingPhone(raw);
  return /^[+]?[0-9]{7,18}$/.test(cleaned);
}

export function isValidBookingEmail(raw: string): boolean {
  const trimmed = raw.trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed) && trimmed.length <= 200;
}

export function isDraftComplete(draft: Partial<TrialBookingDraft>): draft is TrialBookingDraft {
  return Boolean(
    draft.name?.trim() &&
      draft.phone?.trim() &&
      isValidBookingPhone(draft.phone) &&
      draft.email?.trim() &&
      isValidBookingEmail(draft.email) &&
      draft.country?.trim() &&
      draft.city?.trim() &&
      draft.studentAge?.trim() &&
      draft.course?.trim() &&
      draft.platform?.trim() &&
      draft.preferredTime?.trim() &&
      draft.timezone?.trim()
  );
}

export function detectVisitorLanguage(text: string): AssistantLanguage {
  if (/[\u0600-\u06FF]/.test(text)) {
    return 'ur';
  }
  const lower = text.toLowerCase();
  const romanUrduTokens = [
    'salam',
    'assalam',
    'assalamu',
    'walaikum',
    'jee',
    'ji ',
    'haan',
    'han ',
    'nahi',
    'kya',
    'kaise',
    'kitni',
    'chahiye',
    'mera',
    'naam',
    'umar',
    'shukriya',
    'parhna',
    'seekhna',
    'bachay',
    'bacche',
    'beti',
    'beta',
    'waqt',
    'shehar',
    'mulk',
    'aap',
    'karna',
    'karein',
  ];
  if (romanUrduTokens.some((tok) => lower.includes(tok))) {
    return 'roman_ur';
  }
  return 'en';
}

export function getGreetingMessage(): AssistantChatMessage {
  return {
    id: 'greeting',
    role: 'assistant',
    text: 'Assalamu Alaikum! Welcome to Ayesha Quran Academy. I can answer questions about our 1-to-1 online Quran classes or book your 3-day free trial (30 minutes per class). How may I help you today?\n\nآپ اردو یا انگریزی میں بات کر سکتے ہیں۔',
    quickReplies: ['Book 3-Day Free Trial', 'Class platforms', 'Countries & timings'],
  };
}

export function isStartBookingIntent(text: string): boolean {
  const lower = text.toLowerCase();
  return (
    lower.includes('book') ||
    lower.includes('trial') ||
    lower.includes('register') ||
    lower.includes('join') ||
    lower.includes('admission') ||
    lower.includes('enroll') ||
    lower.includes('demo') ||
    lower.includes('ٹرائل') ||
    lower.includes('بک') ||
    lower.includes('داخلہ')
  );
}

export function isConfirmationPhrase(text: string): boolean {
  const lower = text.trim().toLowerCase();
  const positives = [
    'yes',
    'yeah',
    'yep',
    'confirm',
    'confirm booking',
    'yes, confirm booking',
    'ok',
    'okay',
    'sure',
    'submit',
    'proceed',
    'book it',
    'haan',
    'han',
    'ji',
    'jee',
    'ji haan',
    'jee haan',
    'theek hai',
    'جی',
    'جی ہاں',
    'ہاں',
    'کنفرم',
  ];
  return positives.some((p) => lower === p || lower.startsWith(`${p} `) || lower.includes('confirm'));
}

export function isResetOrCancelPhrase(text: string): boolean {
  const lower = text.trim().toLowerCase();
  return (
    lower === 'start over' ||
    lower === 'reset' ||
    lower === 'restart' ||
    lower === 'cancel' ||
    lower.includes('edit details') ||
    lower.includes('start over')
  );
}

export function extractCountryAndCity(input: string): { country: string; city: string } {
  const cleaned = input.trim().replace(/\s+/g, ' ');
  const parts = cleaned
    .split(/[,/\n|]+|\s+-\s+|\s+in\s+/i)
    .map((p) => p.trim())
    .filter(Boolean);

  if (parts.length >= 2) {
    return {
      country: parts[0].slice(0, 100),
      city: parts.slice(1).join(', ').slice(0, 100),
    };
  }
  const words = cleaned.split(' ').filter(Boolean);
  if (words.length >= 2) {
    return {
      country: words[0].slice(0, 100),
      city: words.slice(1).join(' ').slice(0, 100),
    };
  }
  return {
    country: cleaned.slice(0, 100),
    city: cleaned.slice(0, 100),
  };
}

export function extractTimeAndTimezone(input: string): { preferredTime: string; timezone: string } {
  const cleaned = input.trim().replace(/\s+/g, ' ');
  const tzMatch = cleaned.match(
    /\b(GMT|UTC|BST|EST|EDT|CST|CDT|MST|MDT|PST|PDT|PKT|IST|GST|AST|AEST|CET|CEST|UK\s*time|US\s*time|Pakistan\s*time|ET|PT|CT)\b.*$/i
  );
  if (tzMatch && tzMatch.index !== undefined && tzMatch.index > 0) {
    const timePart = cleaned.slice(0, tzMatch.index).replace(/[,-]+$/, '').trim();
    const tzPart = cleaned.slice(tzMatch.index).trim();
    return {
      preferredTime: (timePart || cleaned).slice(0, 80),
      timezone: tzPart.slice(0, 80),
    };
  }

  const commaParts = cleaned.split(/[,/]+/).map((p) => p.trim()).filter(Boolean);
  if (commaParts.length >= 2) {
    return {
      preferredTime: commaParts[0].slice(0, 80),
      timezone: commaParts.slice(1).join(' ').slice(0, 80),
    };
  }

  return {
    preferredTime: cleaned.slice(0, 80),
    timezone: 'Local time',
  };
}

export function matchCourseSelection(input: string): string {
  const lower = input.toLowerCase();
  if (lower.includes('qaida') || lower.includes('قاعدہ')) return 'Noorani Qaida';
  if (lower.includes('nazra') || lower.includes('ناظرہ') || lower.includes('reading')) return 'Nazra';
  if (lower.includes('tajweed') || lower.includes('تجوید')) return 'Tajweed';
  if (lower.includes('hifz') || lower.includes('memor') || lower.includes('حفظ')) return 'Hifz';
  if (lower.includes('translat') || lower.includes('tafseer') || lower.includes('ترجمہ')) {
    return 'Translation';
  }
  return input.trim().slice(0, 80);
}

export function matchPlatformSelection(input: string): string {
  const lower = input.toLowerCase();
  if (lower.includes('zoom')) return 'Zoom';
  if (lower.includes('meet') || lower.includes('google')) return 'Google Meet';
  if (lower.includes('team') || lower.includes('microsoft')) return 'Teams';
  if (lower.includes('whatsapp')) return 'WhatsApp';
  if (lower.includes('facetime') || lower.includes('apple')) return 'FaceTime';
  return input.trim().slice(0, 60);
}

export function getNextMissingStep(draft: TrialBookingDraft): BookingStepKey | null {
  if (!draft.name.trim()) return 'name';
  if (!draft.phone.trim() || !isValidBookingPhone(draft.phone)) return 'phone';
  if (!draft.email.trim() || !isValidBookingEmail(draft.email)) return 'email';
  if (!draft.country.trim() || !draft.city.trim()) return 'location';
  if (!draft.studentAge.trim()) return 'studentAge';
  if (!draft.course.trim()) return 'course';
  if (!draft.platform.trim()) return 'platform';
  if (!draft.preferredTime.trim() || !draft.timezone.trim()) return 'schedule';
  return null;
}

export function getStepPrompt(
  step: BookingStepKey,
  lang: AssistantLanguage
): { text: string; quickReplies?: string[] } {
  switch (step) {
    case 'name':
      return {
        text:
          lang === 'ur'
            ? 'شکریہ! براہِ کرم طالبِ علم یا والدین کا مکمل نام بتائیں:'
            : lang === 'roman_ur'
            ? 'Zaroor! Barah-e-karam apna mukammal naam (Full Name) batayein:'
            : 'I would be glad to arrange your 3-day free trial! First, what is your full name?',
      };
    case 'phone':
      return {
        text:
          lang === 'ur'
            ? 'براہِ کرم اپنا فون / واٹس ایپ نمبر ملک کے کوڈ کے ساتھ درج کریں (مثال: +923334674334):'
            : lang === 'roman_ur'
            ? 'Apna Phone / WhatsApp number country code ke sath likhein (maslan +923334674334 ya +447700900077):'
            : 'What is your phone / WhatsApp number (including country code, e.g. +923334674334 or +447700900077)?',
      };
    case 'email':
      return {
        text:
          lang === 'ur'
            ? 'براہِ کرم اپنا ای میل ایڈریس لکھیں:'
            : lang === 'roman_ur'
            ? 'Apna Email address likhein:'
            : 'What is your email address?',
      };
    case 'location':
      return {
        text:
          lang === 'ur'
            ? 'آپ کس ملک اور شہر سے ہیں؟ (مثال: UK, London)'
            : lang === 'roman_ur'
            ? 'Aap kis mulk aur shehar se hain? (maslan UK, London ya Pakistan, Lahore):'
            : 'Which country and city are you located in? (e.g. UK, London)',
      };
    case 'studentAge':
      return {
        text:
          lang === 'ur'
            ? 'طالبِ علم کی عمر کیا ہے؟ (یا "Adult" لکھیں):'
            : lang === 'roman_ur'
            ? 'Student ki umar (age) kya hai? (ya "Adult" likhein):'
            : 'What is the student’s age? (or type "Adult")',
        quickReplies: ['6 years', '10 years', 'Adult'],
      };
    case 'course':
      return {
        text:
          lang === 'ur'
            ? 'آپ کون سا کورس شروع کرنا چاہتے ہیں؟'
            : lang === 'roman_ur'
            ? 'Aap kaunsa course parhna chahte hain?'
            : 'Which course would you like to start?',
        quickReplies: [...TRIAL_COURSE_OPTIONS],
      };
    case 'platform':
      return {
        text:
          lang === 'ur'
            ? 'کلاس کے لیے آپ کون سا پلیٹ فارم پسند کرتے ہیں؟'
            : lang === 'roman_ur'
            ? 'Online class ke liye aap kaunsa platform pasand karte hain?'
            : 'Which class platform do you prefer?',
        quickReplies: [...TRIAL_PLATFORM_OPTIONS],
      };
    case 'schedule':
      return {
        text:
          lang === 'ur'
            ? 'کلاس کا مناسب وقت اور ٹائم زون بتائیں (مثال: 5:00 PM UK time):'
            : lang === 'roman_ur'
            ? 'Class ka munasib waqt aur time zone batayein (maslan 5:00 PM UK time):'
            : 'What is your preferred class time and time zone? (e.g. 5:00 PM GMT / UK time)',
      };
  }
}

export function formatBookingSummary(draft: TrialBookingDraft, lang: AssistantLanguage): string {
  const lines = [
    `• Name: ${draft.name}`,
    `• Phone / WhatsApp: ${draft.phone}`,
    `• Email: ${draft.email}`,
    `• Location: ${draft.country}, ${draft.city}`,
    `• Student age: ${draft.studentAge}`,
    `• Course: ${draft.course}`,
    `• Platform: ${draft.platform}`,
    `• Preferred time: ${draft.preferredTime} (${draft.timezone})`,
  ];

  if (lang === 'ur') {
    return `براہِ کرم اپنی تفصیلات چیک کریں:\n${lines.join('\n')}\n\nShall I confirm this booking? (تصدیق کرنے کے لیے Yes لکھیں)`;
  }
  if (lang === 'roman_ur') {
    return `Barah-e-karam apni tafseelat check karein:\n${lines.join('\n')}\n\nShall I confirm this booking?`;
  }
  return `Here is a summary of your free trial details:\n${lines.join('\n')}\n\nShall I confirm this booking?`;
}

export interface FallbackTurnInput {
  text: string;
  draft: TrialBookingDraft;
  awaitingConfirmation: boolean;
  inBookingFlow: boolean;
  honeypot?: string;
}

export interface FallbackTurnOutput {
  reply: string;
  draft: TrialBookingDraft;
  inBookingFlow: boolean;
  readyToConfirm: boolean;
  shouldSubmit: boolean;
  offerWhatsApp: boolean;
  quickReplies?: string[];
}

export function processFallbackTurn(input: FallbackTurnInput): FallbackTurnOutput {
  if (input.honeypot && input.honeypot.trim().length > 0) {
    return {
      reply: 'Unable to process request.',
      draft: input.draft,
      inBookingFlow: input.inBookingFlow,
      readyToConfirm: false,
      shouldSubmit: false,
      offerWhatsApp: false,
    };
  }

  const trimmed = input.text.trim();
  const lang = detectVisitorLanguage(trimmed);
  const lower = trimmed.toLowerCase();

  if (isResetOrCancelPhrase(trimmed)) {
    const prompt = getStepPrompt('name', lang);
    return {
      reply:
        lang === 'ur'
          ? `ٹھیک ہے، دوبارہ شروع کرتے ہیں۔ ${prompt.text}`
          : `No problem, let’s start fresh. ${prompt.text}`,
      draft: { ...INITIAL_BOOKING_DRAFT },
      inBookingFlow: true,
      readyToConfirm: false,
      shouldSubmit: false,
      offerWhatsApp: false,
    };
  }

  // Handle confirmation stage
  if (input.awaitingConfirmation && isDraftComplete(input.draft)) {
    if (isConfirmationPhrase(trimmed)) {
      return {
        reply: BOOKING_CONFIRMED_REPLY,
        draft: input.draft,
        inBookingFlow: false,
        readyToConfirm: false,
        shouldSubmit: true,
        offerWhatsApp: false,
      };
    }

    return {
      reply:
        'Would you like to confirm and submit this booking, or choose "Start over" to re-enter your details?',
      draft: input.draft,
      inBookingFlow: true,
      readyToConfirm: true,
      shouldSubmit: false,
      offerWhatsApp: false,
      quickReplies: ['Yes, confirm booking', 'Start over'],
    };
  }

  // Handle general academy questions if user is NOT actively answering a step or asks a clear FAQ
  const currentStep = getNextMissingStep(input.draft);

  // Unknown pricing / fees / teacher salary / unsupported requests -> honest + WhatsApp button
  if (
    lower.includes('fee') ||
    lower.includes('price') ||
    lower.includes('cost') ||
    lower.includes('charge') ||
    lower.includes('payment') ||
    lower.includes('tuition') ||
    lower.includes('monthly') ||
    lower.includes('فیس')
  ) {
    return {
      reply:
        lang === 'ur'
          ? 'ہم فیس کی تفصیلات یہاں سے طے نہیں کرتے۔ براہِ کرم ماہانہ فیس اور شیڈول کے لیے براہِ راست واٹس ایپ پر ہماری اکیڈمی سے رابطہ کریں، یا 3 دن کی مفت آزمائشی کلاس بک کریں۔'
          : lang === 'roman_ur'
          ? 'Monthly fee ki tafseelat hamari academy WhatsApp par directly batati hai. Aap neeche Chat on WhatsApp button se rabta kar sakte hain, ya 3 din ka free trial book kar sakte hain.'
          : 'Fee details are discussed directly with the family after the free trial. Please message our office on WhatsApp using the button below, or say "Book 3-Day Free Trial" to try 3 free classes first.',
      draft: input.draft,
      inBookingFlow: input.inBookingFlow,
      readyToConfirm: false,
      shouldSubmit: false,
      offerWhatsApp: true,
      quickReplies: input.inBookingFlow ? undefined : ['Book 3-Day Free Trial'],
    };
  }

  if (!input.inBookingFlow) {
    if (isStartBookingIntent(trimmed)) {
      const firstPrompt = getStepPrompt('name', lang);
      return {
        reply: firstPrompt.text,
        draft: input.draft,
        inBookingFlow: true,
        readyToConfirm: false,
        shouldSubmit: false,
        offerWhatsApp: false,
      };
    }

    if (lower.includes('platform') || lower.includes('zoom') || lower.includes('meet') || lower.includes('teams') || lower.includes('facetime')) {
      return {
        reply:
          'We teach live 1-to-1 classes on Zoom, Google Meet, Microsoft Teams, WhatsApp video, and FaceTime. Would you like to book your 3-day free trial?',
        draft: input.draft,
        inBookingFlow: false,
        readyToConfirm: false,
        shouldSubmit: false,
        offerWhatsApp: false,
        quickReplies: ['Book 3-Day Free Trial'],
      };
    }

    if (
      lower.includes('country') ||
      lower.includes('countries') ||
      lower.includes('uk') ||
      lower.includes('usa') ||
      lower.includes('us') ||
      lower.includes('pakistan') ||
      lower.includes('timing') ||
      lower.includes('time') ||
      lower.includes('duration') ||
      lower.includes('minute') ||
      lower.includes('30') ||
      lower.includes('3-day') ||
      lower.includes('free')
    ) {
      return {
        reply:
          'We offer 1-to-1 live Quran classes for students in the UK, USA, Pakistan, and worldwide. Each class lasts 30 minutes, and you get a 3-day free trial with no commitment. Would you like to book your free trial now?',
        draft: input.draft,
        inBookingFlow: false,
        readyToConfirm: false,
        shouldSubmit: false,
        offerWhatsApp: false,
        quickReplies: ['Book 3-Day Free Trial', 'Class platforms'],
      };
    }

    return {
      reply:
        lang === 'ur'
          ? 'وعلیکم السلام! عائشہ قرآن اکیڈمی میں خوش آمدید۔ ہم برطانیہ، امریکہ، پاکستان اور دنیا بھر کے طلبہ کے لیے 30 منٹ کی 1-to-1 آن لائن کلاسز اور 3 دن کا مفت ٹرائل پیش کرتے ہیں۔ کیا آپ مفت ٹرائل بک کرنا چاہیں گے؟'
          : lang === 'roman_ur'
          ? 'Walaikum Assalam! Ayesha Quran Academy mein khush aamdeed. Hum UK, US, Pakistan aur duniya bhar ke liye 30-minute 1-to-1 online Quran classes aur 3-day free trial dete hain. Kya aap free trial book karna chahenge?'
          : 'Walaikum Assalam! We offer 1-to-1 live 30-minute online Quran classes for the UK, US, Pakistan, and all countries on Zoom, Google Meet, Microsoft Teams, WhatsApp video, or FaceTime — starting with a 3-day free trial. Would you like to book a free trial or ask a question on WhatsApp?',
      draft: input.draft,
      inBookingFlow: false,
      readyToConfirm: false,
      shouldSubmit: false,
      offerWhatsApp: true,
      quickReplies: ['Book 3-Day Free Trial', 'Class platforms'],
    };
  }

  // Active booking flow: validate and store answer for currentStep
  const nextDraft: TrialBookingDraft = { ...input.draft };
  if (currentStep === 'name') {
    if (trimmed.length < 2) {
      return {
        reply: 'Please enter a valid full name (at least 2 characters).',
        draft: nextDraft,
        inBookingFlow: true,
        readyToConfirm: false,
        shouldSubmit: false,
        offerWhatsApp: false,
      };
    }
    nextDraft.name = trimmed.slice(0, 120);
  } else if (currentStep === 'phone') {
    const cleanedPhone = normalizeBookingPhone(trimmed);
    if (!isValidBookingPhone(cleanedPhone)) {
      return {
        reply:
          'Please enter a valid phone / WhatsApp number using digits only with your country code (for example, +923334674334 or 447700900077).',
        draft: nextDraft,
        inBookingFlow: true,
        readyToConfirm: false,
        shouldSubmit: false,
        offerWhatsApp: false,
      };
    }
    nextDraft.phone = cleanedPhone;
  } else if (currentStep === 'email') {
    if (!isValidBookingEmail(trimmed)) {
      return {
        reply: 'Please enter a valid email address (for example, name@example.com).',
        draft: nextDraft,
        inBookingFlow: true,
        readyToConfirm: false,
        shouldSubmit: false,
        offerWhatsApp: false,
      };
    }
    nextDraft.email = trimmed.slice(0, 200);
  } else if (currentStep === 'location') {
    if (trimmed.length < 2) {
      return {
        reply: 'Please share both your country and city (for example, UK, London).',
        draft: nextDraft,
        inBookingFlow: true,
        readyToConfirm: false,
        shouldSubmit: false,
        offerWhatsApp: false,
      };
    }
    const { country, city } = extractCountryAndCity(trimmed);
    nextDraft.country = country;
    nextDraft.city = city;
  } else if (currentStep === 'studentAge') {
    if (trimmed.length < 1) {
      return {
        reply: 'Please share the student’s age (or type "Adult").',
        draft: nextDraft,
        inBookingFlow: true,
        readyToConfirm: false,
        shouldSubmit: false,
        offerWhatsApp: false,
      };
    }
    nextDraft.studentAge = trimmed.slice(0, 40);
  } else if (currentStep === 'course') {
    nextDraft.course = matchCourseSelection(trimmed);
  } else if (currentStep === 'platform') {
    nextDraft.platform = matchPlatformSelection(trimmed);
  } else if (currentStep === 'schedule') {
    if (trimmed.length < 2) {
      return {
        reply: 'Please share your preferred class time and time zone (e.g. 5:00 PM UK time).',
        draft: nextDraft,
        inBookingFlow: true,
        readyToConfirm: false,
        shouldSubmit: false,
        offerWhatsApp: false,
      };
    }
    const { preferredTime, timezone } = extractTimeAndTimezone(trimmed);
    nextDraft.preferredTime = preferredTime;
    nextDraft.timezone = timezone;
  }

  const nextStep = getNextMissingStep(nextDraft);
  if (!nextStep && isDraftComplete(nextDraft)) {
    return {
      reply: formatBookingSummary(nextDraft, lang),
      draft: nextDraft,
      inBookingFlow: true,
      readyToConfirm: true,
      shouldSubmit: false,
      offerWhatsApp: false,
      quickReplies: ['Yes, confirm booking', 'Start over'],
    };
  }

  const prompt = getStepPrompt(nextStep!, lang);
  return {
    reply: prompt.text,
    draft: nextDraft,
    inBookingFlow: true,
    readyToConfirm: false,
    shouldSubmit: false,
    offerWhatsApp: false,
    quickReplies: prompt.quickReplies,
  };
}

const BOOKING_COOLDOWN_KEY = 'aqa_trial_submissions_v1';

export function checkClientBookingCooldown(now = Date.now()): boolean {
  if (typeof window === 'undefined' || !window.localStorage) return true;
  try {
    const raw = window.localStorage.getItem(BOOKING_COOLDOWN_KEY);
    const list: number[] = raw ? (JSON.parse(raw) as number[]) : [];
    const recent = list.filter((ts) => typeof ts === 'number' && now - ts < 60 * 60 * 1000);
    return recent.length < 4;
  } catch {
    return true;
  }
}

export function recordClientBookingSubmission(now = Date.now()): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const raw = window.localStorage.getItem(BOOKING_COOLDOWN_KEY);
    const list: number[] = raw ? (JSON.parse(raw) as number[]) : [];
    const recent = list.filter((ts) => typeof ts === 'number' && now - ts < 60 * 60 * 1000);
    recent.push(now);
    window.localStorage.setItem(BOOKING_COOLDOWN_KEY, JSON.stringify(recent));
  } catch {
    // Ignore storage quota errors
  }
}
