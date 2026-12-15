import type { ReactNode } from "react";
import { COMPANY } from "@/lib/config";

const contactLink = (
  <a className="font-semibold text-brand-700 underline hover:text-brand-900" href={`mailto:${COMPANY.email}`}>
    {COMPANY.email}
  </a>
);

const RESULTS: { tone: string; label: string; meaning: string }[] = [
  { tone: "bg-ok", label: "Authentic", meaning: "the code is registered and this is its first check." },
  { tone: "bg-warn", label: "Already verified", meaning: "genuine, but checked before. We show when and how many times." },
  { tone: "bg-warn", label: "Expired", meaning: "genuine, but past its expiry date. Do not use it." },
  { tone: "bg-bad", label: "Recalled", meaning: "Celestra has withdrawn the batch. Do not use it." },
  { tone: "bg-bad", label: "Not recognised", meaning: "the code is not in our registry. Do not use the product." },
];

/** Questions and answers. The first four follow a check from start to finish. */
const FAQ: { q: string; a: ReactNode }[] = [
  {
    q: "Where do I find the secret code?",
    a: (
      <p>
        Every strip of 10 has a printed label on its foil side with the Pack ID, batch and serial number, a small QR
        code and a silver scratch-off panel. Gently scratch the panel to reveal the 32-character secret code.
      </p>
    ),
  },
  {
    q: "How do I check it?",
    a: (
      <p>
        Type the code into the box above and press <strong>Verify pack</strong>. Dashes and spaces are optional, and
        upper or lower case both work. You can also scan the QR code on the strip, which opens this page with your Pack
        ID filled in. No app, account or crypto wallet is needed.
      </p>
    ),
  },
  {
    q: "What happens when I press Verify pack?",
    a: (
      <p>
        Your browser turns the code into a one-way fingerprint (a hash) and checks it against the batch fingerprint
        Celestra published on the public blockchain when the batch was made. It takes about ten seconds.
      </p>
    ),
  },
  {
    q: "What can the result tell me?",
    a: (
      <ul className="space-y-2">
        {RESULTS.map((r) => (
          <li key={r.label} className="flex gap-2.5">
            <span className={`mt-1.5 size-2 shrink-0 rounded-full ${r.tone}`} aria-hidden="true" />
            <span>
              <strong className="text-ink">{r.label}:</strong> {r.meaning}
            </span>
          </li>
        ))}
      </ul>
    ),
  },
  {
    q: "It says my pack was already verified. What does that mean?",
    a: (
      <p>
        If you or someone in your household checked this strip before, that was the earlier check and nothing is
        wrong. If nobody did, its code may have been copied from another pack: keep the pack and contact us at{" "}
        {contactLink}.
      </p>
    ),
  },
  {
    q: "The code doesn't match. What should I do?",
    a: (
      <p>
        Check each character again. The code uses only the digits 0–9 and the letters A–F, so a letter O is really a
        zero and an I or l is really a one. If it still doesn&apos;t match, don&apos;t use the product. Keep the pack and
        contact us at {contactLink} or ask your pharmacy.
      </p>
    ),
  },
  {
    q: "What if my pack is recalled or expired?",
    a: (
      <p>
        Don&apos;t use it. Take it back to the pharmacy where you bought it and ask your pharmacist or doctor about a
        replacement.
      </p>
    ),
  },
  {
    q: "Do you see my secret code or personal details?",
    a: (
      <p>
        No. Your browser sends us only the one-way hash of the code, which can&apos;t be turned back into the code. We
        record how many times each strip has been checked and when it was first checked. We never ask for your name,
        an account or a wallet.
      </p>
    ),
  },
];

/** The three reasons a result can be trusted (formerly one paragraph). */
const TRUST: { title: string; body: string; icon: string }[] = [
  {
    title: "Locked on the blockchain",
    body: "When a batch is made, only a fingerprint of all its codes (a Merkle root) is published on the public blockchain. After that, nobody, not even Celestra, can add a code to the batch.",
    icon: "M7 11V8a5 5 0 0 1 10 0v3M5 11h14v10H5zM12 15v2",
  },
  {
    title: "The secret stays on the pack",
    body: "The code is printed only under the scratch-off panel. It is never in the QR code or a web link, and only its one-way hash is ever sent online.",
    icon: "M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6zM9 12l2 2 4-4",
  },
  {
    title: "Copied codes stand out",
    body: "Every check is counted. If a code is checked more than once, you see when it was first verified and how many times, so a copied code is easy to spot.",
    icon: "M9 9h11v11H9zM5 15H4V4h11v1",
  },
];

/** The FAQ column on the Verify page (the footer links here as #how-verification-works). */
export function VerifyFaq({ id }: { id?: string }) {
  return (
    <section id={id} aria-labelledby="how-title" className="scroll-mt-24">
      <p className="text-xs font-semibold tracking-[0.14em] text-brand-700 uppercase">How verification works</p>
      <h2 id="how-title" className="mt-2 text-2xl font-bold tracking-tight text-ink sm:text-3xl">
        Questions about checking a pack
      </h2>
      <p className="mt-3 text-sm leading-relaxed text-muted">
        A check takes about ten seconds and works on any phone. Tap a question to see the answer.
      </p>

      <div className="mt-6 space-y-3">
        {FAQ.map((item, i) => (
          <details
            key={item.q}
            open={i === 0}
            className="group rounded-2xl border border-line bg-white transition-colors open:border-brand-200 open:shadow-sm"
          >
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-2xl px-5 py-4 font-semibold text-ink hover:bg-brand-50/60 [&::-webkit-details-marker]:hidden">
              <span>{item.q}</span>
              <svg
                viewBox="0 0 24 24"
                className="size-5 shrink-0 text-brand-700 transition-transform group-open:rotate-180"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M6 9l6 6 6-6" />
              </svg>
            </summary>
            <div className="px-5 pb-5 text-sm leading-relaxed text-muted">{item.a}</div>
          </details>
        ))}
      </div>
    </section>
  );
}

/** Contact card shown under the verification box. */
export function VerifyHelpCard() {
  return (
    <div className="rounded-2xl border border-line bg-canvas p-5 text-sm">
      <p className="font-bold text-ink">Still unsure about a pack?</p>
      <p className="mt-1 leading-relaxed text-muted">Keep the pack and contact us, or ask your pharmacy.</p>
      <p className="mt-3">{contactLink}</p>
      <p className="mt-1 text-muted">{COMPANY.phone}</p>
    </div>
  );
}

/** "Why you can trust our product": three boxes, shown on the home page just above the footer. */
export function TrustReasons() {
  return (
    <section aria-labelledby="trust-title">
      <h2 id="trust-title" className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
        Why you can trust our product
      </h2>
      <ul className="mt-6 grid gap-4 md:grid-cols-3">
        {TRUST.map((t) => (
          <li
            key={t.title}
            className="rounded-2xl border border-line bg-white p-6 shadow-[0_12px_32px_-14px_rgba(7,57,61,0.28)] transition-shadow hover:shadow-[0_18px_40px_-14px_rgba(7,57,61,0.36)]"
          >
            <span
              className="flex size-9 items-center justify-center rounded-full bg-brand-50 text-brand-700"
              aria-hidden="true"
            >
              <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                <path d={t.icon} />
              </svg>
            </span>
            <h3 className="mt-4 font-bold text-ink">{t.title}</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-muted">{t.body}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
