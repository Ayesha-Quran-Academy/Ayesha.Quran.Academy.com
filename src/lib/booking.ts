import { WHATSAPP_URL } from '../data/academyData';

export interface BookingDetails {
  studentName: string;
  studentAge: string;
  country: string;
  course: string;
  platform: string;
  preferredTime: string;
}

export interface BookingValidationErrors {
  studentName?: boolean;
  country?: boolean;
}

export function validateBookingForm(form: BookingDetails): BookingValidationErrors {
  const studentNameMissing = !form.studentName.trim();
  const countryMissing = !form.country.trim();
  const errors: BookingValidationErrors = {};
  if (studentNameMissing) errors.studentName = true;
  if (countryMissing) errors.country = true;
  return errors;
}

export function normalizeBookingDetails(form: BookingDetails): BookingDetails {
  return {
    ...form,
    studentName: form.studentName.trim(),
    studentAge: form.studentAge.trim(),
    country: form.country.trim(),
    preferredTime: form.preferredTime.trim(),
  };
}

export function buildWhatsAppMessage(details: BookingDetails): string {
  const lines = [
    'Assalamu alaikum, I would like to book the free 3-day trial.',
    `Student name: ${details.studentName.trim()}`,
  ];
  if (details.studentAge.trim()) {
    lines.push(`Age: ${details.studentAge.trim()}`);
  }
  lines.push(`Country: ${details.country.trim()}`);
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
