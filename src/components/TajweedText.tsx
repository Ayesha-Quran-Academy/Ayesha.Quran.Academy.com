import { ReactNode } from 'react';

export const TAJWEED_CLASS_MAP: Record<string, { className: string; title: string }> = {
  ghunnah: { className: 'tj-ghunnah', title: 'Ghunna (nasalization)' },
  qalaqah: { className: 'tj-qalaqah', title: 'Qalqalah (echoing bounce)' },
  idgham_ghunnah: { className: 'tj-idgham', title: 'Idgham with Ghunna' },
  idgham_shafawi: { className: 'tj-idgham', title: 'Idgham Shafawi' },
  idgham_wo_ghunnah: { className: 'tj-idgham-no-ghunnah', title: 'Idgham without Ghunna' },
  idgham_mutajanisayn: { className: 'tj-idgham-no-ghunnah', title: 'Idgham Mutajanisayn' },
  idgham_mutaqaribayn: { className: 'tj-idgham-no-ghunnah', title: 'Idgham Mutaqaribayn' },
  ikhafa: { className: 'tj-ikhafa', title: 'Ikhfa (concealment)' },
  ikhafa_shafawi: { className: 'tj-ikhafa', title: 'Ikhfa Shafawi' },
  iqlab: { className: 'tj-iqlab', title: 'Iqlab (noon to meem)' },
  madda_normal: { className: 'tj-madd-normal', title: 'Madd Tabeei (2 counts)' },
  madda_permissible: { className: 'tj-madd-permissible', title: 'Madd Munfasil / Arid (2-4-5 counts)' },
  madda_obligatory: { className: 'tj-madd-obligatory', title: 'Madd Muttasil (4-5 counts)' },
  madda_necessary: { className: 'tj-madd-necessary', title: 'Madd Lazim (6 counts)' },
  ham_wasl: { className: 'tj-silent', title: 'Hamzatul Wasl' },
  laam_shamsiyah: { className: 'tj-silent', title: 'Laam Shamsiyyah' },
  slnt: { className: 'tj-silent', title: 'Silent letter' },
  end: { className: 'tj-end', title: 'End of Ayah' },
};

export const ALLOWED_TAJWEED_TAGS = new Set(['tajweed', 'span']);

export function getTajweedClassInfo(rawClass: string) {
  return TAJWEED_CLASS_MAP[rawClass.trim()];
}

function renderDomNode(node: ChildNode, keyPrefix: string): ReactNode {
  if (node.nodeType === Node.TEXT_NODE) {
    return node.textContent;
  }

  if (node.nodeType !== Node.ELEMENT_NODE) {
    return null;
  }

  const el = node as Element;
  const tag = el.tagName.toLowerCase();

  if (!ALLOWED_TAJWEED_TAGS.has(tag)) {
    // Strip unknown tags cleanly while preserving exact text content
    return Array.from(el.childNodes).map((child, idx) =>
      renderDomNode(child, `${keyPrefix}-${idx}`)
    );
  }

  const mapped = getTajweedClassInfo(el.getAttribute('class') || '');

  return (
    <span
      key={keyPrefix}
      className={mapped?.className}
      title={mapped?.title}
    >
      {Array.from(el.childNodes).map((child, idx) =>
        renderDomNode(child, `${keyPrefix}-${idx}`)
      )}
    </span>
  );
}

interface TajweedTextProps {
  markup: string;
}

export function TajweedText({ markup }: TajweedTextProps) {
  const parser = new DOMParser();
  const doc = parser.parseFromString(`<div>${markup}</div>`, 'text/html');
  const root = doc.body.firstElementChild;

  if (!root) {
    return <>{markup}</>;
  }

  return (
    <>
      {Array.from(root.childNodes).map((child, idx) =>
        renderDomNode(child, `tj-${idx}`)
      )}
    </>
  );
}

export const TAJWEED_LEGEND = [
  { label: 'Ghunna', detail: 'Nasalization (2 counts)', colorClass: 'tj-ghunnah', swatch: '#5BE38A' },
  { label: 'Qalqalah', detail: 'Echoing bounce', colorClass: 'tj-qalaqah', swatch: '#7CC4FF' },
  { label: 'Idgham', detail: 'Merging of letters', colorClass: 'tj-idgham', swatch: '#C4A5FF' },
  { label: 'Ikhfa', detail: 'Concealment (2 counts)', colorClass: 'tj-ikhafa', swatch: '#FF8A80' },
  { label: 'Iqlab', detail: 'Noon converted to Meem', colorClass: 'tj-iqlab', swatch: '#5CE1E6' },
  { label: 'Madd', detail: 'Elongation (2–6 counts)', colorClass: 'tj-madd-obligatory', swatch: '#FDA4AF' },
  { label: 'Silent / Wasl', detail: 'Hamzatul Wasl & Laam Shamsiyyah', colorClass: 'tj-silent', swatch: '#9BA6A1' },
];
