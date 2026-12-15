import type { Metadata } from "next";
import { Suspense } from "react";
import { VerifyFaq, VerifyHelpCard } from "@/components/HowItWorks";
import { VerifyClient } from "@/components/verify/VerifyClient";
import { Container, Loading, PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Verify a pack" };

export default function VerifyPage() {
  return (
    <>
      <PageHeader eyebrow="Pack verification" title="Is your pack genuine?">
        Enter the secret code from under the silver scratch-off panel. No app or wallet needed. The check runs against
        Celestra&apos;s public blockchain registry.
      </PageHeader>
      <Container className="py-10">
        {/* FAQ on the left, verification box (and its result) on the right. On phones the box comes first. */}
        <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-12">
          <div className="space-y-6 lg:order-2">
            <Suspense fallback={<Loading />}>
              <VerifyClient />
            </Suspense>
            <VerifyHelpCard />
          </div>
          <div className="lg:order-1">
            <VerifyFaq id="how-verification-works" />
          </div>
        </div>
      </Container>
    </>
  );
}
