import { WHATSAPP_URL } from '../data/academyData';

export interface BookingDetails {
  studentName: string;
  studentAge: string;
  phone?: string;
  email?: string;
  country: string;
  city?: string;
  course: string;
  platform: string;
  preferredTime: string;
}

export interface BookingValidationErrors {
  studentName?: boolean;
  country?: boolean;
  phone?: boolean;
  email?: boolean;
}

export function cleanBookingPhone(phone: string): string {
  return phone.replace(/[\s\-().]/g, '').trim();
}

export function isValidBookingPhone(phone: string): boolean {
  return /^[+]?[0-9]{7,18}$/.test(cleanBookingPhone(phone));
}

export function isValidBookingEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

export function validateBookingForm(
  form: BookingDetails,
  options?: { requireContactInfo?: boolean }
): BookingValidationErrors {
  const errors: BookingValidationErrors = {};
  if (!form.studentName.trim()) errors.studentName = true;
  if (!form.country.trim()) errors.country = true;

  const checkContact = options?.requireContactInfo || Boolean(form.phone !== undefined || form.email !== undefined);
  if (checkContact && (options?.requireContactInfo || (form.phone ?? '').trim().length > 0)) {
    if (!isValidBookingPhone(form.phone || '')) {
      errors.phone = true;
    }
  }
  if (checkContact && (options?.requireContactInfo || (form.email ?? '').trim().length > 0)) {
    if (!isValidBookingEmail(form.email || '')) {
      errors.email = true;
    }
  }

  return errors;
}

export function normalizeBookingDetails(form: BookingDetails): BookingDetails {
  return {
    ...form,
    studentName: form.studentName.trim(),
    studentAge: form.studentAge.trim(),
    phone: form.phone !== undefined ? cleanBookingPhone(form.phone) : undefined,
    email: form.email !== undefined ? form.email.trim() : undefined,
    country: form.country.trim(),
    city: form.city !== undefined ? form.city.trim() : undefined,
    preferredTime: form.preferredTime.trim(),
  };
}

export function buildWhatsAppMessage(details: BookingDetails): string {
  const lines = [
    'Assalamu alaikum, I would like to book the free 3-day trial.',
    `Student name: ${details.studentName.trim()}`,
  ];
  if (details.phone?.trim()) {
    lines.push(`Phone / WhatsApp: ${details.phone.trim()}`);
  }
  if (details.email?.trim()) {
    lines.push(`Email: ${details.email.trim()}`);
  }
  if (details.studentAge.trim()) {
    lines.push(`Age: ${details.studentAge.trim()}`);
  }
  lines.push(`Country: ${details.country.trim()}`);
  if (details.city?.trim()) {
    lines.push(`City: ${details.city.trim()}`);
  }
  if (details.course) {
    lines.push(`Course: ${details.course}`);
  }
  if (details.platform) {
    lines.push(`Preferred platform: ${details.platform}`);
  }
  if (details.preferredTime.trim()) {
    lines.push(`Preferred time: ${details.preferredTime.trim()}`);
  }
  return lines.join('\n');
}

export function buildWhatsAppBookingUrl(details: BookingDetails | null): string {
  if (!details) return WHATSAPP_URL;
  return `${WHATSAPP_URL}?text=${encodeURIComponent(buildWhatsAppMessage(details))}`;
}
