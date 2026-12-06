export const KAABA_IMAGE_URL =
  'https://lh3.googleusercontent.com/aida/ALJJyrA74CtXU5jabEkFf7ZyjNQ4iKMJ4_WsUkQ118Htg3pP7FvAiPPOLFVxS16vOr_k5zkEmJeF_F9P7Ku7VzKjSP87PckmPN60r3-AgaW2Dz07lB7rE32ZkseU8rP9kUTHiab6WxKf0FfJ5UY9grb_-qoIxzLwlhdazBg6uEbjc4Ym8Vwcc9DOZ9nqjfKbfsB733KDE6D4VNith7J_PhRvFoEnwXt_C-uqHIGO08DWIRZo6_CHeYuTIAhPZjM';

export const WHATSAPP_NUMBER = '923334674334';
export const WHATSAPP_URL = `https://wa.me/${WHATSAPP_NUMBER}`;
export const PHONE_DISPLAY_LOCAL = '0333 4674334';
export const PHONE_DISPLAY_INTL = '+92 333 4674334';
export const EMAIL_ADDRESS = 'khalilfarah3@gmail.com';
export const YOUTUBE_URL = 'https://www.youtube.com/@ayeshaquranacademy9228';
export const INSTAGRAM_URL = 'https://www.instagram.com/ayeshaquranacademy/';
export const FACEBOOK_URL = 'https://www.facebook.com/ayeshaquranacademy/';

export interface CourseItem {
  id: string;
  title: string;
  audience: string;
  description: string;
  icon: string;
  selectValue: string;
}

export const COURSES: CourseItem[] = [
  {
    id: 'noorani-qaida',
    title: 'Noorani Qaida',
    audience: 'Beginners',
    description:
      'Arabic letters, sounds and joining. The right start for beginners and young children.',
    icon: 'abc',
    selectValue: 'Noorani Qaida',
  },
  {
    id: 'nazra',
    title: 'Quran Reading (Nazra)',
    audience: 'All ages',
    description: 'Read the Quran fluently with clear pronunciation.',
    icon: 'menu_book',
    selectValue: 'Quran Reading (Nazra)',
  },
  {
    id: 'tajweed',
    title: 'Tajweed',
    audience: 'After basic reading',
    description: 'Learn the rules of recitation and apply them while you read.',
    icon: 'graphic_eq',
    selectValue: 'Tajweed',
  },
  {
    id: 'hifz',
    title: 'Hifz',
    audience: 'Children and adults',
    description:
      'Memorise the Quran with a daily plan, listening practice and regular revision.',
    icon: 'psychology',
    selectValue: 'Hifz',
  },
  {
    id: 'tafseer',
    title: 'Translation and Tafseer',
    audience: 'Adults and older students',
    description: 'Understand the meaning and message of the verses you recite.',
    icon: 'translate',
    selectValue: 'Translation and Tafseer',
  },
  {
    id: 'duas',
    title: 'Duas and Islamic basics',
    audience: 'Children',
    description: 'Short surahs, daily duas, prayer and essential knowledge.',
    icon: 'auto_stories',
    selectValue: 'Not sure yet',
  },
];

export interface TrialStep {
  step: string;
  title: string;
  description: string;
}

export const TRIAL_STEPS: TrialStep[] = [
  {
    step: 'Step 1',
    title: 'Contact us',
    description:
      "Call, WhatsApp, email or use the form. Tell us the student's age, level and your country.",
  },
  {
    step: 'Step 2',
    title: 'Attend 3 free classes',
    description:
      'Each class is 30 minutes. Meet your teacher and see how lessons work.',
  },
  {
    step: 'Step 3',
    title: 'Choose your schedule',
    description:
      'If you are happy, we fix regular days and times that suit your family.',
  },
];

export interface PlatformItem {
  id: string;
  name: string;
  description: string;
  icon: string;
  ctaLabel?: string;
  href?: string;
}

export const PLATFORMS: PlatformItem[] = [
  {
    id: 'zoom',
    name: 'Zoom',
    description: 'The most widely used platform in the UK and USA.',
    icon: 'videocam',
    ctaLabel: 'Join Zoom class',
    href: 'https://us04web.zoom.us/j/2788489637?pwd=UmuS7rpzTKBI7Ugkw7ygVZcMdq3Uo2.1',
  },
  {
    id: 'whatsapp',
    name: 'WhatsApp video',
    description: 'Simple and familiar. No new app to install.',
    icon: 'chat',
    ctaLabel: 'Message us on WhatsApp',
    href: WHATSAPP_URL,
  },
  {
    id: 'google-meet',
    name: 'Google Meet',
    description: 'Join from a browser, Android or iPhone with a link.',
    icon: 'duo',
    ctaLabel: 'Join Google Meet class',
    href: 'https://meet.google.com/tpz-dfnj-epn',
  },
  {
    id: 'teams',
    name: 'Microsoft Teams',
    description: 'Join from a browser or the Teams app with a link.',
    icon: 'groups',
    ctaLabel: 'Join Teams class',
    href: 'https://teams.live.com/meet/9324951978466?p=nRP2rGtTbMxtLKpUGr',
  },
  {
    id: 'facetime',
    name: 'FaceTime',
    description: 'For families using iPhone, iPad or Mac.',
    icon: 'video_call',
  },
];

export interface TimingRow {
  country: string;
  times: string;
}

export const TIMING_ROWS: TimingRow[] = [
  {
    country: 'United Kingdom',
    times: 'After school, evenings and weekends.',
  },
  {
    country: 'United States',
    times: 'Early mornings, after school and weekends.',
  },
  {
    country: 'Pakistan',
    times: 'Any time that suits you.',
  },
  {
    country: 'Other countries',
    times: 'Tell us your time zone and we will arrange it.',
  },
];

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

export const FAQ_ITEMS: FaqItem[] = [
  {
    id: 'free-trial',
    question: 'Is the trial really free?',
    answer: 'Yes. You get 3 free classes of 30 minutes each, with no commitment.',
  },
  {
    id: 'age',
    question: 'What age can students start?',
    answer:
      "Children and adults can both learn. Contact us with the student's age and we will suggest the right course.",
  },
  {
    id: 'requirements',
    question: 'What do we need to join?',
    answer:
      'A phone, tablet or computer with internet, and a quiet place to sit. A Quran or Qaida is helpful; we can guide you.',
  },
  {
    id: 'reschedule',
    question: 'Can we change the class time?',
    answer:
      'Yes. Tell us in advance and we will try to move the class to a time that works.',
  },
  {
    id: 'countries',
    question: 'Which countries do you teach in?',
    answer:
      'UK, USA, Pakistan and any other country. We arrange class times around your time zone.',
  },
];
