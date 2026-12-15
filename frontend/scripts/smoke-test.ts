/**
 * End-to-end smoke test against a LOCAL Hardhat node + the running Next.js app.
 *
 *   1. cd ../blockchain && npx hardhat node
 *   2. npx hardhat run scripts/deploy.js --network localhost
 *   3. (frontend) npm run dev
 *   4. (frontend) npm run smoke
 *
 * Lists a batch with Hardhat's well-known test account #0 (the deployer/admin),
 * uploads proofs, then exercises lookup, proofs, verifyPack and scan counting.
 * Refuses to run on any chain other than 31337.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { createPublicClient, createWalletClient, http, keccak256, parseEther, parseEventLogs, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { pharmaTrackerAbi } from "../src/generated";
import { ADMIN_AUTH_HEADERS, adminAuthMessage } from "../src/lib/adminAuth";
import { buildPackProofs, formatSecret, generatePackCodes, parseSecret } from "../src/lib/codes";

process.loadEnvFile(path.join(process.cwd(), ".env"));

// Public Hardhat test keys (never use on a real network).
const ADMIN_KEY = "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80";
const OTHER_KEY = "0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d";

const RPC = process.env.NEXT_PUBLIC_RPC_URL || "http://127.0.0.1:8545";
const APP = process.env.SMOKE_APP_URL || "http://localhost:3000";
const CONTRACT = process.env.NEXT_PUBLIC_CONTRACT_ADDRESS as Hex;

let passed = 0;
function check(cond: unknown, label: string): void {
  if (!cond) throw new Error(`FAIL: ${label}`);
  passed += 1;
  console.log(`  ✓ ${label}`);
}

async function main() {
  const pub = createPublicClient({ transport: http(RPC) });
  const chainId = await pub.getChainId();
  if (chainId !== 31337) throw new Error(`Refusing to run on chain ${chainId}; local Hardhat (31337) only.`);

  const admin = privateKeyToAccount(ADMIN_KEY);
  const other = privateKeyToAccount(OTHER_KEY);
  const chain = { id: 31337, name: "Hardhat", nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 }, rpcUrls: { default: { http: [RPC] } } } as const;
  const wallet = createWalletClient({ account: admin, chain, transport: http(RPC) });

  console.log("Listing a batch on-chain…");
  const slug = "pyrexol-500";
  const imageHash = keccak256(new Uint8Array(readFileSync(path.join(process.cwd(), "public", "packs", `${slug}.svg`))));
  const codes = generatePackCodes(50);
  const { root, proofs } = buildPackProofs(codes);
  const { request } = await pub.simulateContract({
    address: CONTRACT,
    abi: pharmaTrackerAbi,
    functionName: "listBatch",
    args: [
      {
        manufacturer: "Celestra Pharmaceuticals Ltd.",
        name: "Pyrexol 500",
        imageHash,
        merkleRoot: root,
        shelfLifeDays: 730n,
        price: parseEther("0.001"),
        packCount: 50,
      },
    ],
    account: admin,
  });
  const receipt = await pub.waitForTransactionReceipt({ hash: await wallet.writeContract(request) });
  const [listed] = parseEventLogs({ abi: pharmaTrackerAbi, logs: receipt.logs, eventName: "BatchListed" });
  check(listed, "BatchListed event emitted");
  const batchCode = listed!.args.batchCode;
  console.log(`  batch ${batchCode}`);

  async function signedHeaders(signer: typeof admin, issuedAt = Date.now()) {
    const message = adminAuthMessage({ address: signer.address, issuedAt, chainId, contract: CONTRACT });
    return {
      "Content-Type": "application/json",
      [ADMIN_AUTH_HEADERS.address]: signer.address,
      [ADMIN_AUTH_HEADERS.issuedAt]: String(issuedAt),
      [ADMIN_AUTH_HEADERS.signature]: await signer.signMessage({ message }),
    };
  }
  const body = JSON.stringify({ batchCode: Number(batchCode), productSlug: slug, packs: proofs });

  console.log("Backend upload & admin auth…");
  let res = await fetch(`${APP}/api/batches`, { method: "POST", headers: await signedHeaders(other), body });
  check(res.status === 403, "non-admin signer rejected (403)");
  res = await fetch(`${APP}/api/batches`, { method: "POST", headers: await signedHeaders(admin, Date.now() - 6 * 60_000), body });
  check(res.status === 401, "expired signature rejected (401)");
  res = await fetch(`${APP}/api/batches`, { method: "POST", body, headers: { "Content-Type": "application/json" } });
  check(res.status === 401, "unsigned request rejected (401)");
  const tampered = JSON.stringify({ batchCode: Number(batchCode), productSlug: "ibrafen-400", packs: proofs });
  res = await fetch(`${APP}/api/batches`, { method: "POST", headers: await signedHeaders(admin), body: tampered });
  check(res.status === 400, "wrong product image rejected (400)");
  res = await fetch(`${APP}/api/batches`, { method: "POST", headers: await signedHeaders(admin), body });
  check(res.status === 201, `admin upload accepted (got ${res.status})`);
  res = await fetch(`${APP}/api/batches`, { method: "POST", headers: await signedHeaders(admin), body });
  check(res.status === 409, "duplicate upload rejected (409)");

  console.log("Customer verification…");
  const pack = codes[17]!;
  const codeHash = parseSecret(formatSecret(pack.secret).toLowerCase());
  check(codeHash === pack.codeHash, "parseSecret ignores dashes and case");

  const lookup = (await (await fetch(`${APP}/api/lookup/${codeHash}`)).json()) as { batchCode: number; serial: number; proof: Hex[] };
  check(lookup.batchCode === Number(batchCode) && lookup.serial === 17, "secret-code lookup finds batch + serial");
  res = await fetch(`${APP}/api/proofs/${batchCode}/17`);
  check(res.status === 404, "no public proof lookup by Pack ID (removed route)");

  const [isRegistered, isCodeValid, isActive, isNotExpired] = await pub.readContract({
    address: CONTRACT,
    abi: pharmaTrackerAbi,
    functionName: "verifyPack",
    args: [batchCode, 17, codeHash, lookup.proof],
  });
  check(isRegistered && isCodeValid && isActive && isNotExpired, "verifyPack accepts the real code on-chain");
  const [, wrongSerial] = await pub.readContract({
    address: CONTRACT,
    abi: pharmaTrackerAbi,
    functionName: "verifyPack",
    args: [batchCode, 18, codeHash, lookup.proof],
  });
  check(!wrongSerial, "verifyPack rejects the code under another serial");

  const scan = async () =>
    (await (
      await fetch(`${APP}/api/scans`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ batchCode: Number(batchCode), serial: 17, codeHash }),
      })
    ).json()) as { isFirst: boolean; count: number; firstVerifiedAt: string | null };
  const s1 = await scan();
  check(s1.isFirst && s1.count === 1 && s1.firstVerifiedAt, "first scan is marked first");
  const s2 = await scan();
  check(!s2.isFirst && s2.count === 2 && s2.firstVerifiedAt === s1.firstVerifiedAt, "repeat scan counted, first date kept");

  const bogus = parseSecret("0123456789ABCDEF0123456789ABCDEF");
  res = await fetch(`${APP}/api/lookup/${bogus}`);
  check(res.status === 404, "unknown secret returns 404");
  res = await fetch(`${APP}/api/scans`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ batchCode: Number(batchCode), serial: 17, codeHash: bogus }),
  });
  check(res.status === 404, "scan with unknown code is not counted");

  console.log(`\nAll ${passed} checks passed.`);
  console.log(`Try it in the browser: ${APP}/verify?pack=CL-${String(batchCode).padStart(4, "0")}-017`);
  console.log(`Secret code for that pack: ${formatSecret(codes[17]!.secret)} (local test data only)`);
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
