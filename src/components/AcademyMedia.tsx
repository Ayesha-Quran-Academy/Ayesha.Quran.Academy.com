import { useState } from 'react';
import { KAABA_IMAGE_URL } from '../data/academyData';

interface AcademyLogoProps {
  sizeClass?: string;
  variant?: 'header' | 'footer';
}

export function AcademyLogo({
  sizeClass = 'w-10 h-10 lg:w-12 lg:h-12',
  variant = 'header',
}: AcademyLogoProps) {
  const containerClass =
    variant === 'header'
      ? `${sizeClass} rounded-full bg-brand-green border-2 border-gold-on-dark flex items-center justify-center shrink-0 overflow-hidden shadow-sm`
      : `${sizeClass} rounded-full bg-brand-green border border-gold-on-dark flex items-center justify-center shrink-0 overflow-hidden`;

  return (
    <span className={containerClass} aria-hidden="true">
      <svg
        viewBox="0 0 64 64"
        width="48"
        height="48"
        className="w-full h-full block"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <circle cx="32" cy="32" r="31" fill="#14473D" />
        {/* Kaaba emblem & golden Kiswah band */}
        <rect
          x="21"
          y="15"
          width="22"
          height="19"
          rx="2"
          fill="#0A1F1B"
          stroke="#E8C77A"
          strokeWidth="1.8"
        />
        <rect x="21" y="20" width="22" height="3.2" fill="#E8C77A" />
        <rect x="30" y="25.5" width="4" height="5" rx="0.8" fill="#E8C77A" />
        {/* Open Quran cradle */}
        <path
          d="M14 39.5c6 0 12 2.2 18 5.5 6-3.3 12-5.5 18-5.5v9.5c-6 0-12 2.2-18 5.5-6-3.3-12-5.5-18-5.5v-9.5z"
          fill="#0E3029"
          stroke="#E8C77A"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path d="M32 45v9.5" stroke="#E8C77A" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    </span>
  );
}

interface KaabaBackdropProps {
  mode: 'hero' | 'footer';
}

export function KaabaBackdrop({ mode }: KaabaBackdropProps) {
  const [imgFailed, setImgFailed] = useState(false);

  if (imgFailed) {
    return null;
  }

  return (
    <img
      src={KAABA_IMAGE_URL}
      alt=""
      aria-hidden="true"
      referrerPolicy="no-referrer"
      loading={mode === 'footer' ? 'lazy' : 'eager'}
      decoding="async"
      fetchPriority={mode === 'hero' ? 'low' : undefined}
      onError={() => setImgFailed(true)}
      className={
        mode === 'hero'
          ? 'absolute inset-0 w-full h-full object-cover blur-[8px] scale-105 pointer-events-none'
          : 'absolute inset-0 w-full h-full object-cover blur-[12px] opacity-20 scale-105 pointer-events-none'
      }
    />
  );
}
