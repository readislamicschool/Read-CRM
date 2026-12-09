import type { ReactNode } from "react";

/**
 * Normalizes a phone number for https://wa.me/[phoneNumber] links:
 * strips all non-digits and removes a leading '00' international dialing prefix.
 */
export function formatWhatsAppPhone(rawPhone: string): string {
  return rawPhone.replace(/\D/g, "").replace(/^00/, "");
}

export function buildWhatsAppUrl(
  phoneNumber: string,
  studentName?: string | null
): string | null {
  const digits = formatWhatsAppPhone(phoneNumber);
  if (digits.length < 7) return null;

  const cleanedName = studentName?.trim();
  const hasNamedStudent =
    Boolean(cleanedName) && cleanedName?.toUpperCase() !== "NA";

  const message = hasNamedStudent
    ? `Assalamu Alaikum! We are contacting you from READ Online Islamic School regarding ${cleanedName}'s inquiry.`
    : "Assalamu Alaikum! We are contacting you from READ Online Islamic School regarding your student inquiry.";

  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

function WhatsAppIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2zm5.8 14.08c-.24.68-1.42 1.3-1.97 1.38-.51.08-1.15.11-1.85-.11-.43-.14-.98-.32-1.69-.63-2.98-1.29-4.93-4.3-5.08-4.5-.15-.2-1.21-1.61-1.21-3.07 0-1.46.76-2.18 1.03-2.48.27-.3.59-.37.79-.37.2 0 .4 0 .57.01.18.01.43-.07.67.51.24.59.84 2.05.91 2.2.07.15.12.32.02.52-.1.2-.15.32-.3.5-.15.17-.31.39-.45.52-.15.15-.3.31-.13.61.17.3.77 1.27 1.65 2.06 1.14 1.01 2.09 1.33 2.39 1.48.3.15.48.13.66-.08.18-.2.75-.88.95-1.18.2-.3.4-.25.67-.15.27.1 1.74.82 2.04.97.3.15.5.22.57.34.08.12.08.7-.16 1.38z" />
    </svg>
  );
}

interface WhatsAppButtonProps {
  phoneNumber: string;
  studentName?: string | null;
  compact?: boolean;
  className?: string;
  label?: ReactNode;
}

export function WhatsAppButton({
  phoneNumber,
  studentName,
  compact = false,
  className = "",
  label = "WhatsApp",
}: WhatsAppButtonProps) {
  const url = buildWhatsAppUrl(phoneNumber, studentName);
  if (!url) return null;

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Chat on WhatsApp with ${studentName || phoneNumber}`}
      className={
        compact
          ? `inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-[#25D366] px-2.5 py-1 text-[11px] font-semibold text-white shadow-2xs transition hover:bg-[#1ebe5d] active:scale-95 ${className}`
          : `inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-[#1ebe5d] active:scale-[0.98] ${className}`
      }
    >
      <WhatsAppIcon className={compact ? "h-3.5 w-3.5 shrink-0" : "h-4 w-4 shrink-0"} />
      <span>{label}</span>
    </a>
  );
}
