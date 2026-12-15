"use client";

import { useMutation } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { useId, useRef, useState, type FormEvent } from "react";
import { InvalidSecretError, SECRET_HEX_LENGTH, formatSecret, parseSecret } from "@/lib/codes";
import { appConfig } from "@/lib/config";
import { friendlyError } from "@/lib/errors";
import { formatPackId, parsePackId } from "@/lib/packId";
import { verifyPackCode, type VerifyInput } from "@/lib/verify";
import { Alert, Button, Card, Field, Input } from "../ui";
import { VerifyResult } from "./VerifyResult";

/** Keeps only hex characters and shows them in groups of four. */
function formatSecretInput(raw: string): string {
  const clean = raw.replace(/[^0-9a-fA-F]/g, "").toUpperCase().slice(0, SECRET_HEX_LENGTH);
  return formatSecret(clean);
}

export function VerifyClient() {
  const params = useSearchParams();
  // A scanned strip QR opens /verify?pack=CL-0003-017. It only tells us which
  // pack was scanned; the check itself always uses the secret code.
  const scanned = parsePackId(params.get("pack") ?? "");
  const scannedPackId = scanned ? formatPackId(scanned.batchCode, scanned.serial) : null;

  const [secret, setSecret] = useState("");
  const [fieldError, setFieldError] = useState<string | undefined>();
  const formRef = useRef<HTMLDivElement>(null);
  const secretId = useId();

  const verify = useMutation({ mutationFn: (input: VerifyInput) => verifyPackCode(input) });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    let codeHash: `0x${string}`;
    try {
      codeHash = parseSecret(secret);
    } catch (err) {
      setFieldError(err instanceof InvalidSecretError ? err.message : "Invalid code.");
      return;
    }
    setFieldError(undefined);
    verify.mutate({ codeHash });
  }

  function reset() {
    verify.reset();
    setSecret("");
    setFieldError(undefined);
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  if (!appConfig.contractAddress) {
    return (
      <Alert tone="warn" title="Verification is not configured">
        The contract address is missing. Set NEXT_PUBLIC_CONTRACT_ADDRESS in the frontend .env file.
      </Alert>
    );
  }

  if (verify.data) {
    return <VerifyResult outcome={verify.data} scannedPackId={scannedPackId} onReset={reset} />;
  }

  const secretComplete = secret.replace(/-/g, "").length === SECRET_HEX_LENGTH;

  return (
    <div ref={formRef} className="scroll-mt-24">
      <Card className="overflow-hidden">
        <div className="border-b border-line bg-canvas px-5 py-4 sm:px-6">
          <h2 className="font-bold text-ink">Enter your secret code</h2>
          <p className="mt-0.5 text-sm text-muted">
            Scratch the silver panel on the strip&apos;s label. That code is all you need.
          </p>
        </div>

        <form onSubmit={onSubmit} className="space-y-5 p-5 sm:p-6" noValidate>
          {scannedPackId && (
            <p className="rounded-lg border border-brand-100 bg-brand-50 px-3 py-2.5 text-sm text-brand-900">
              You scanned pack <strong className="font-mono">{scannedPackId}</strong>. Now scratch the silver panel on
              the same strip and type the code below.
            </p>
          )}

          <Field
            label="Secret code"
            htmlFor={secretId}
            hint="32 characters (0-9, A-F) under the silver scratch-off panel. Dashes are added for you."
            error={fieldError}
          >
            <Input
              id={secretId}
              value={secret}
              onChange={(e) => setSecret(formatSecretInput(e.target.value))}
              placeholder="XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX"
              autoComplete="off"
              autoCapitalize="characters"
              autoCorrect="off"
              spellCheck={false}
              inputMode="text"
              autoFocus={!!scannedPackId}
              className="h-12 font-mono text-[15px] tracking-wide"
              aria-invalid={!!fieldError}
            />
          </Field>

          <Button type="submit" size="lg" className="w-full" loading={verify.isPending} disabled={!secretComplete}>
            {verify.isPending ? "Checking the registry…" : "Verify pack"}
          </Button>

          {verify.isError && (
            <Alert tone="bad" title="We could not complete the check">
              {friendlyError(verify.error)} Please try again in a moment.
            </Alert>
          )}

          <p className="text-xs leading-relaxed text-subtle">
            Your code is hashed in your browser before anything is sent. We never receive or store the code itself.
          </p>
        </form>
      </Card>
    </div>
  );
}
