import { useState } from 'react';
import { KAABA_IMAGE_URL } from '../data/academyData';

interface AcademyLogoProps {
  sizeClass?: string;
  variant?: 'header' | 'footer';
}

export function AcademyLogo({
  sizeClass = 'w-11 h-11 lg:w-12 lg:h-12',
  variant = 'header',
}: AcademyLogoProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const containerClass =
    variant === 'header'
      ? `${sizeClass} rounded-full bg-brand-dark-green border-2 border-gold-on-dark flex items-center justify-center shrink-0 overflow-hidden`
      : `${sizeClass} rounded-full bg-brand-green border border-gold-on-dark flex items-center justify-center shrink-0 overflow-hidden`;

  return (
    <div className={containerClass}>
      {!imgFailed ? (
        <img
          src={KAABA_IMAGE_URL}
          alt="Ayesha Quran Academy logo"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <span
          className="material-symbols-outlined text-[22px] text-gold-on-dark"
          aria-hidden="true"
        >
          menu_book
        </span>
      )}
    </div>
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
      onError={() => setImgFailed(true)}
      className={
        mode === 'hero'
          ? 'absolute inset-0 w-full h-full object-cover blur-[8px] scale-105 pointer-events-none'
          : 'absolute inset-0 w-full h-full object-cover blur-[12px] opacity-20 scale-105 pointer-events-none'
      }
    />
  );
}
