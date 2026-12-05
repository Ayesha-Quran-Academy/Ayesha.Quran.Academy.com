import { WHATSAPP_URL } from '../data/academyData';

export function FloatingWhatsApp() {
  return (
    <a
      href={WHATSAPP_URL}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="WhatsApp us"
      className="fixed bottom-4 right-4 lg:bottom-5 lg:right-5 z-50 inline-flex items-center gap-2 min-h-[48px] px-5 py-3 rounded-full bg-brand-green text-light-on-primary border border-gold-on-dark shadow-lg hover:bg-brand-dark-green focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-on-dark transition-colors duration-state-change"
    >
      <span className="material-symbols-outlined text-[22px] text-gold-on-dark" aria-hidden="true">
        chat
      </span>
      <span className="font-label text-label-lg whitespace-nowrap">WhatsApp us</span>
    </a>
  );
}
