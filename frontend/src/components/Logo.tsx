import { COMPANY } from "@/lib/config";

export function LogoMark({ className = "size-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 22 22" className={className} aria-hidden="true">
      <rect width="22" height="22" rx="5.5" fill="#0B5C63" />
      <path d="M15 6.6 A6 6 0 1 0 15 15.4" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M11 8.6 L11.7 10.3 L13.4 11 L11.7 11.7 L11 13.4 L10.3 11.7 L8.6 11 L10.3 10.3 Z" fill="#8FE0D4" />
    </svg>
  );
}

export function Logo({ inverted = false }: { inverted?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <LogoMark />
      <span className="leading-none">
        <span className={`block text-[15px] font-extrabold tracking-[0.18em] ${inverted ? "text-white" : "text-brand-700"}`}>
          CELESTRA
        </span>
        <span className={`mt-1 block text-[10px] font-medium tracking-wide ${inverted ? "text-brand-100" : "text-subtle"}`}>
          {COMPANY.name.replace("Celestra ", "")}
        </span>
      </span>
    </span>
  );
}
