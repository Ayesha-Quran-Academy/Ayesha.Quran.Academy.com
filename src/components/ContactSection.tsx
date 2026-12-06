import { FormEvent, useState } from 'react';
import {
  EMAIL_ADDRESS,
  PHONE_DISPLAY_INTL,
  WHATSAPP_URL,
  YOUTUBE_URL,
} from '../data/academyData';
import {
  BookingDetails,
  BookingValidationErrors,
  buildWhatsAppBookingUrl,
  buildWhatsAppMessage,
  normalizeBookingDetails,
  validateBookingForm,
} from '../lib/booking';
import { createTrialBooking } from '../lib/firestoreService';

const INITIAL_FORM: BookingDetails = {
  studentName: '',
  studentAge: '',
  phone: '',
  email: '',
  country: '',
  city: '',
  course: 'Noorani Qaida',
  platform: 'Zoom',
  preferredTime: '',
};

export function ContactSection() {
  const [form, setForm] = useState<BookingDetails>(INITIAL_FORM);
  const [errors, setErrors] = useState<BookingValidationErrors>({});
  const [submittedBooking, setSubmittedBooking] = useState<BookingDetails | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [savedToPortal, setSavedToPortal] = useState(false);
  const [submitWarning, setSubmitWarning] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const validationErrors = validateBookingForm(form, { requireContactInfo: true });

    if (
      validationErrors.studentName ||
      validationErrors.country ||
      validationErrors.phone ||
      validationErrors.email
    ) {
      setErrors(validationErrors);
      return;
    }

    const normalized = normalizeBookingDetails(form);
    setErrors({});
    setCopied(false);
    setSubmitting(true);
    setSubmitWarning(null);
    setSavedToPortal(false);

    const detectedTz =
      typeof Intl !== 'undefined' && Intl.DateTimeFormat
        ? Intl.DateTimeFormat().resolvedOptions().timeZone || 'Local Time'
        : 'Local Time';

    try {
      await createTrialBooking({
        name: normalized.studentName,
        phone: normalized.phone || '',
        email: normalized.email || '',
        country: normalized.country,
        city: normalized.city || normalized.country,
        studentAge: normalized.studentAge || 'Not specified',
        course: normalized.course,
        platform: normalized.platform,
        preferredTime: normalized.preferredTime || 'Flexible',
        timezone: normalized.preferredTime || detectedTz,
      });
      setSavedToPortal(true);
    } catch {
      setSubmitWarning(
        'Could not reach the portal right now due to slow internet. Please tap "Open in WhatsApp" below so our teachers receive your request immediately.'
      );
    } finally {
      setSubmitting(false);
      setSubmittedBooking(normalized);
    }
  };

  const handleCopyMessage = async () => {
    if (!submittedBooking) return;
    const text = buildWhatsAppMessage(submittedBooking);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      try {
        const textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        const ok = document.execCommand('copy');
        textarea.remove();
        setCopied(ok);
        if (ok) window.setTimeout(() => setCopied(false), 2500);
      } catch {
        setCopied(false);
      }
    }
  };

  const whatsappBookingHref = buildWhatsAppBookingUrl(submittedBooking);

  return (
    <section
      id="contact"
      className="py-12 lg:py-section bg-light-surface dark:bg-dark-surface"
    >
      <div className="max-w-[1200px] mx-auto px-gutter-md lg:px-gutter-lg grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
        <div className="lg:col-span-5 bg-brand-dark-green text-light-on-primary rounded-lg p-6 lg:p-8 flex flex-col gap-5 lg:gap-6 border border-gold-on-dark/20">
          <h2 className="font-headline text-headline-md text-gold-on-dark">
            Contact our office
          </h2>

          <div className="flex flex-col gap-4">
            <div className="flex items-start gap-3">
              <span
                className="material-symbols-outlined text-[22px] text-gold-on-dark shrink-0 mt-0.5"
                aria-hidden="true"
              >
                call
              </span>
              <div className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-light-on-primary/80">
                  Phone &amp; WhatsApp
                </span>
                <a
                  href="tel:+923334674334"
                  className="text-body-lg font-semibold text-light-on-primary hover:text-gold-on-dark transition-colors duration-state-change"
                >
                  {PHONE_DISPLAY_INTL}
                </a>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <span
                className="material-symbols-outlined text-[22px] text-gold-on-dark shrink-0 mt-0.5"
                aria-hidden="true"
              >
                mail
              </span>
              <div className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-light-on-primary/80">Email</span>
                <a
                  href={`mailto:${EMAIL_ADDRESS}`}
                  className="text-body-md text-light-on-primary hover:text-gold-on-dark transition-colors duration-state-change"
                >
                  {EMAIL_ADDRESS}
                </a>
              </div>
            </div>

            <p className="text-body-sm text-light-on-primary/85 bg-brand-green/60 px-4 py-3 rounded-DEFAULT border border-light-on-primary/10">
              The same number is used for calls and WhatsApp
            </p>
          </div>

          <a
            href={WHATSAPP_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-interactive inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3 rounded-DEFAULT bg-brand-green text-light-on-primary border border-gold-on-dark/50 font-label text-label-lg hover:bg-brand-green/80 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-on-dark"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              chat
            </span>
            <span>Message on WhatsApp</span>
          </a>

          <div className="pt-4 border-t border-light-on-primary/15 flex flex-col gap-3">
            <span className="font-label text-label-sm text-light-on-primary/80">Follow us</span>
            <div className="flex flex-wrap items-center gap-3">
              <a
                href={YOUTUBE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-interactive inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-DEFAULT bg-brand-green/50 border border-light-on-primary/15 text-light-on-primary hover:border-gold-on-dark hover:text-gold-on-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-on-dark"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  smart_display
                </span>
                <span className="font-label text-label-lg">YouTube</span>
              </a>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 bg-light-surface-card dark:bg-dark-surface-card border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-6 lg:p-8">
          {!submittedBooking ? (
            <>
              <h2 className="font-headline text-headline-md text-light-on-surface-card dark:text-dark-on-surface-card mb-5 lg:mb-6">
                Book your free trial
              </h2>

              <form
                id="trial-booking-form"
                noValidate
                onSubmit={(e) => {
                  void handleSubmit(e);
                }}
                className="grid grid-cols-1 sm:grid-cols-2 gap-4 lg:gap-5"
              >
                <label className="flex flex-col gap-1.5 sm:col-span-1">
                  <span className="font-label text-label-sm text-light-on-surface-card dark:text-dark-on-surface-card">
                    Student&apos;s name *
                  </span>
                  <input
                    id="student-name"
                    name="studentName"
                    type="text"
                    required
                    value={form.studentName}
                    onChange={(e) => {
                      const val = e.target.value;
                      setForm((prev) => ({ ...prev, studentName: val }));
                      if (errors.studentName && val.trim()) {
                        setErrors((prev) => ({ ...prev, studentName: false }));
                      }
                    }}
                    placeholder="Enter student's name"
                    aria-invalid={errors.studentName ? 'true' : undefined}
                    aria-describedby={errors.studentName ? 'student-name-error' : undefined}
                    className="min-h-[44px] px-4 py-2.5 rounded-DEFAULT bg-dark-surface border border-dark-outline-variant text-body-md text-dark-on-surface placeholder:text-dark-outline focus:outline-none focus:border-dark-primary focus:ring-2 focus:ring-dark-primary/20"
                  />
                  {errors.studentName && (
                    <span
                      id="student-name-error"
                      role="alert"
                      className="text-body-sm text-light-error dark:text-dark-error"
                    >
                      Please enter the student&apos;s name.
                    </span>
                  )}
                </label>

                <label className="flex flex-col gap-1.5 sm:col-span-1">
                  <span className="font-label text-label-sm text-light-on-surface-card dark:text-dark-on-surface-card">
                    Phone / WhatsApp *
                  </span>
                  <input
                    id="student-phone"
                    name="phone"
                    type="tel"
                    required
                    value={form.phone || ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      setForm((prev) => ({ ...prev, phone: val }));
                      if (errors.phone && val.trim()) {
                        setErrors((prev) => ({ ...prev, phone: false }));
                      }
                    }}
                    placeholder="e.g. +923334674334"
                    aria-invalid={errors.phone ? 'true' : undefined}
                    aria-describedby={errors.phone ? 'student-phone-error' : undefined}
                    className="min-h-[44px] px-4 py-2.5 rounded-DEFAULT bg-dark-surface border border-dark-outline-variant text-body-md text-dark-on-surface placeholder:text-dark-outline focus:outline-none focus:border-dark-primary focus:ring-2 focus:ring-dark-primary/20"
                  />
                  {errors.phone && (
                    <span
                      id="student-phone-error"
                      role="alert"
                      className="text-body-sm text-light-error dark:text-dark-error"
                    >
                      Please enter a valid phone or WhatsApp number with country code.
                    </span>
                  )}
                </label>

                <label className="flex flex-col gap-1.5 sm:col-span-1">
                  <span className="font-label text-label-sm text-light-on-surface-card dark:text-dark-on-surface-card">
                    Email address *
                  </span>
                  <input
                    id="student-email"
                    name="email"
                    type="email"
                    required
                    value={form.email || ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      setForm((prev) => ({ ...prev, email: val }));
                      if (errors.email && val.trim()) {
                        setErrors((prev) => ({ ...prev, email: false }));
                      }
                    }}
                    placeholder="name@example.com"
                    aria-invalid={errors.email ? 'true' : undefined}
                    aria-describedby={errors.email ? 'student-email-error' : undefined}
                    className="min-h-[44px] px-4 py-2.5 rounded-DEFAULT bg-dark-surface border border-dark-outline-variant text-body-md text-dark-on-surface placeholder:text-dark-outline focus:outline-none focus:border-dark-primary focus:ring-2 focus:ring-dark-primary/20"
                  />
                  {errors.email && (
                    <span
                      id="student-email-error"
                      role="alert"
                      className="text-body-sm text-light-error dark:text-dark-error"
                    >
                      Please enter a valid email address.
                    </span>
                  )}
                </label>

                <label className="flex flex-col gap-1.5 sm:col-span-1">
                  <span className="font-label text-label-sm text-light-on-surface-card dark:text-dark-on-surface-card">
                    Student&apos;s age
                  </span>
                  <input
                    id="student-age"
                    name="studentAge"
                    type="text"
                    value={form.studentAge}
                    onChange={(e) => setForm((prev) => ({ ...prev, studentAge: e.target.value }))}
                    placeholder="e.g. 8 years or Adult"
                    className="min-h-[44px] px-4 py-2.5 rounded-DEFAULT bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-outline dark:placeholder:text-dark-outline focus:outline-none focus:border-light-primary focus:ring-2 focus:ring-light-primary/20"
                  />
                </label>

                <label className="flex flex-col gap-1.5 sm:col-span-1">
                  <span className="font-label text-label-sm text-light-on-surface-card dark:text-dark-on-surface-card">
                    Country *
                  </span>
                  <input
                    id="student-country"
                    name="country"
                    type="text"
                    required
                    value={form.country}
                    onChange={(e) => {
                      const val = e.target.value;
                      setForm((prev) => ({ ...prev, country: val }));
                      if (errors.country && val.trim()) {
                        setErrors((prev) => ({ ...prev, country: false }));
                      }
                    }}
                    placeholder="e.g. UK, USA, Pakistan"
                    aria-invalid={errors.country ? 'true' : undefined}
                    aria-describedby={errors.country ? 'student-country-error' : undefined}
                    className="min-h-[44px] px-4 py-2.5 rounded-DEFAULT bg-dark-surface border border-dark-outline-variant text-body-md text-dark-on-surface placeholder:text-dark-outline focus:outline-none focus:border-dark-primary focus:ring-2 focus:ring-dark-primary/20"
                  />
                  {errors.country && (
                    <span
                      id="student-country-error"
                      role="alert"
                      className="text-body-sm text-light-error dark:text-dark-error"
                    >
                      Please enter your country.
                    </span>
                  )}
                </label>

                <label className="flex flex-col gap-1.5 sm:col-span-1">
                  <span className="font-label text-label-sm text-light-on-surface-card dark:text-dark-on-surface-card">
                    City
                  </span>
                  <input
                    id="student-city"
                    name="city"
                    type="text"
                    value={form.city || ''}
                    onChange={(e) => setForm((prev) => ({ ...prev, city: e.target.value }))}
                    placeholder="e.g. London, Lahore"
                    className="min-h-[44px] px-4 py-2.5 rounded-DEFAULT bg-dark-surface border border-dark-outline-variant text-body-md text-dark-on-surface placeholder:text-dark-outline focus:outline-none focus:border-dark-primary focus:ring-2 focus:ring-dark-primary/20"
                  />
                </label>

                <label className="flex flex-col gap-1.5 sm:col-span-1">
                  <span className="font-label text-label-sm text-light-on-surface-card dark:text-dark-on-surface-card">
                    Course
                  </span>
                  <select
                    id="student-course"
                    name="course"
                    value={form.course}
                    onChange={(e) => setForm((prev) => ({ ...prev, course: e.target.value }))}
                    className="min-h-[44px] px-4 py-2.5 rounded-DEFAULT bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-light-primary focus:ring-2 focus:ring-light-primary/20"
                  >
                    <option value="Noorani Qaida">Noorani Qaida</option>
                    <option value="Quran Reading (Nazra)">Quran Reading (Nazra)</option>
                    <option value="Tajweed">Tajweed</option>
                    <option value="Hifz">Hifz</option>
                    <option value="Translation and Tafseer">Translation and Tafseer</option>
                    <option value="Not sure yet">Not sure yet</option>
                  </select>
                </label>

                <label className="flex flex-col gap-1.5 sm:col-span-1">
                  <span className="font-label text-label-sm text-light-on-surface-card dark:text-dark-on-surface-card">
                    Preferred platform
                  </span>
                  <select
                    id="student-platform"
                    name="platform"
                    value={form.platform}
                    onChange={(e) => setForm((prev) => ({ ...prev, platform: e.target.value }))}
                    className="min-h-[44px] px-4 py-2.5 rounded-DEFAULT bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-light-primary focus:ring-2 focus:ring-light-primary/20"
                  >
                    <option value="Zoom">Zoom</option>
                    <option value="WhatsApp video">WhatsApp video</option>
                    <option value="Google Meet">Google Meet</option>
                    <option value="Microsoft Teams">Microsoft Teams</option>
                    <option value="FaceTime">FaceTime</option>
                  </select>
                </label>

                <label className="flex flex-col gap-1.5 sm:col-span-2">
                  <span className="font-label text-label-sm text-light-on-surface-card dark:text-dark-on-surface-card">
                    Preferred time with time zone
                  </span>
                  <input
                    id="student-time"
                    name="preferredTime"
                    type="text"
                    value={form.preferredTime}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, preferredTime: e.target.value }))
                    }
                    placeholder="e.g. 5:00 PM UK time"
                    className="min-h-[44px] px-4 py-2.5 rounded-DEFAULT bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-outline dark:placeholder:text-dark-outline focus:outline-none focus:border-light-primary focus:ring-2 focus:ring-light-primary/20"
                  />
                </label>

                <div className="sm:col-span-2 pt-2">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="btn-interactive inline-flex items-center justify-center gap-2 min-h-[48px] w-full sm:w-auto px-8 py-3 rounded-DEFAULT bg-brand-green border border-gold-on-dark/40 text-dark-on-surface font-label text-label-lg hover:bg-brand-dark-green disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-on-dark cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                      {submitting ? 'hourglass_top' : 'send'}
                    </span>
                    <span>{submitting ? 'Submitting booking...' : 'Book Free Trial'}</span>
                  </button>
                </div>
              </form>
            </>
          ) : (
            <div className="flex flex-col gap-5" aria-live="polite">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-full bg-light-surface-muted dark:bg-dark-surface-muted flex items-center justify-center text-light-primary dark:text-gold-on-dark shrink-0">
                  <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
                    check_circle
                  </span>
                </div>
                <div className="flex flex-col gap-1">
                  <h2 className="font-headline text-headline-md text-light-on-surface-card dark:text-dark-on-surface-card">
                    {savedToPortal ? 'Free trial request received' : 'Free trial details ready'}
                  </h2>
                  <p className="text-body-md text-light-outline dark:text-dark-outline">
                    {savedToPortal
                      ? "Your booking has been sent to our academy teachers and we will contact you soon, in shā' Allāh. You can also send it directly on WhatsApp below."
                      : 'Send your details directly on WhatsApp to confirm your 3-day free trial class schedule.'}
                  </p>
                </div>
              </div>

              {submitWarning && (
                <div
                  role="status"
                  className="px-4 py-3 rounded-md border border-gold-on-dark/35 bg-brand-dark-green/60 text-body-sm text-gold-on-dark"
                >
                  {submitWarning}
                </div>
              )}

              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-md bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant">
                <div>
                  <dt className="font-label text-label-sm text-light-outline dark:text-dark-outline">
                    Student&apos;s name
                  </dt>
                  <dd className="text-body-md font-semibold text-light-on-surface dark:text-dark-on-surface">
                    {submittedBooking.studentName}
                  </dd>
                </div>
                <div>
                  <dt className="font-label text-label-sm text-light-outline dark:text-dark-outline">
                    Phone / WhatsApp
                  </dt>
                  <dd className="text-body-md font-semibold text-light-on-surface dark:text-dark-on-surface">
                    {submittedBooking.phone || 'Not provided'}
                  </dd>
                </div>
                <div>
                  <dt className="font-label text-label-sm text-light-outline dark:text-dark-outline">
                    Email
                  </dt>
                  <dd className="text-body-md font-semibold text-light-on-surface dark:text-dark-on-surface break-all">
                    {submittedBooking.email || 'Not provided'}
                  </dd>
                </div>
                <div>
                  <dt className="font-label text-label-sm text-light-outline dark:text-dark-outline">
                    Location
                  </dt>
                  <dd className="text-body-md font-semibold text-light-on-surface dark:text-dark-on-surface">
                    {submittedBooking.city
                      ? `${submittedBooking.city}, ${submittedBooking.country}`
                      : submittedBooking.country}
                  </dd>
                </div>
                <div>
                  <dt className="font-label text-label-sm text-light-outline dark:text-dark-outline">
                    Course
                  </dt>
                  <dd className="text-body-md font-semibold text-light-on-surface dark:text-dark-on-surface">
                    {submittedBooking.course}
                  </dd>
                </div>
                <div>
                  <dt className="font-label text-label-sm text-light-outline dark:text-dark-outline">
                    Preferred platform
                  </dt>
                  <dd className="text-body-md font-semibold text-light-on-surface dark:text-dark-on-surface">
                    {submittedBooking.platform}
                  </dd>
                </div>
                <div>
                  <dt className="font-label text-label-sm text-light-outline dark:text-dark-outline">
                    Student&apos;s age
                  </dt>
                  <dd className="text-body-md font-semibold text-light-on-surface dark:text-dark-on-surface">
                    {submittedBooking.studentAge || 'Not specified'}
                  </dd>
                </div>
                <div>
                  <dt className="font-label text-label-sm text-light-outline dark:text-dark-outline">
                    Preferred time
                  </dt>
                  <dd className="text-body-md font-semibold text-light-on-surface dark:text-dark-on-surface">
                    {submittedBooking.preferredTime || 'Flexible'}
                  </dd>
                </div>
              </dl>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <a
                  href={whatsappBookingHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-interactive inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3 rounded-DEFAULT bg-light-primary border border-gold-on-dark/35 text-light-on-primary font-label text-label-lg hover:bg-brand-dark-green focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary"
                >
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                    chat
                  </span>
                  <span>Open in WhatsApp</span>
                </a>

                <button
                  type="button"
                  onClick={handleCopyMessage}
                  className="btn-interactive inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-3 rounded-DEFAULT border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-label text-label-lg hover:bg-light-surface-muted dark:hover:bg-dark-surface-muted cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                    {copied ? 'done' : 'content_copy'}
                  </span>
                  <span>{copied ? 'Copied message' : 'Copy message'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSubmittedBooking(null);
                    setSavedToPortal(false);
                    setSubmitWarning(null);
                  }}
                  className="btn-interactive inline-flex items-center justify-center min-h-[48px] px-4 py-3 rounded-DEFAULT text-light-primary dark:text-gold-on-dark font-label text-label-lg hover:underline cursor-pointer"
                >
                  Edit details
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
