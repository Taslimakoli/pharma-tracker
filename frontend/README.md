# Celestra Pharmaceuticals: on-chain medicine verification (frontend + API)

Next.js (App Router) site for the fictional **Celestra Pharmaceuticals Ltd.**, backed by the
`PharmaTracker` contract in `../blockchain` (not modified).

- **Public:** Home, Products, Product detail (box + label pack gallery), Verify by secret code only (no wallet needed).
- **Admin** (`/admin`, only the wallet equal to `admin()`): list batches with secret pack codes and printable labels, dashboard, inventory and recall, pharmacies, custody, returns, admin transfer.
- **Pharmacy** (`/pharmacy`, only wallets with `isPharmacy`): stock and return requests.
- **API** (route handlers + Prisma/SQLite): stores pack proofs and counts verification scans.

The **Admin** and **Pharmacy** links are always in the header; each page checks the connected wallet on-chain and
explains what to do (start the node, deploy, connect Account #0, switch account). A green dot marks the portal your
wallet can use. The admin dashboard shows pending expired-stock returns with **Confirm return / Reject** buttons and
quick links to **List batch**, **Returns** and **Inventory**.

## Run locally

```bash
# 1. Blockchain (terminal 1)
cd ../blockchain
npx hardhat node

# 2. Deploy (terminal 2). The first deploy on a fresh node prints 0x5FbDB2315678afecb367f032d93F642f64180aa3
cd ../blockchain
npx hardhat run scripts/deploy.js --network localhost

# 3. Frontend (terminal 2)
cd ../frontend
npm install                # also runs `prisma generate`
cp .env.example .env       # set NEXT_PUBLIC_CONTRACT_ADDRESS if it differs
npm run db:reset           # empty SQLite DB (run again every time you restart the Hardhat node)
npm run dev                # http://localhost:3000

# 4. Optional end-to-end check (needs steps 1 to 3 running)
npm run smoke
```

**Wallet:** add the network *Hardhat Local* (RPC `http://127.0.0.1:8545`, chain ID `31337`) to MetaMask,
and import Hardhat account #0 (the deployer, so the admin). Use a second account as a pharmacy.

**Testing returns locally:** returns open only after expiry. Use `npx hardhat console --network localhost`, then
`await network.provider.send("evm_increaseTime", [731*86400]); await network.provider.send("evm_mine")`.

## Environment variables

| Variable | Where | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_CHAIN_ID` | browser + server | `31337` (Hardhat) or `11155111` (Sepolia) |
| `NEXT_PUBLIC_RPC_URL` | browser + server | JSON-RPC endpoint for reads |
| `NEXT_PUBLIC_CONTRACT_ADDRESS` | browser + server | Deployed PharmaTracker address |
| `NEXT_PUBLIC_DEPLOY_BLOCK` | browser | First block for event scans |
| `NEXT_PUBLIC_LOG_CHUNK_SIZE` | browser | Max `eth_getLogs` range (auto-halves when the RPC refuses) |
| `NEXT_PUBLIC_SITE_URL` | browser | Base URL printed in pack-label QR codes |
| `RPC_URL` | server only | Optional private RPC for API routes |
| `DATABASE_URL` | server only | SQLite file, e.g. `file:./dev.db` |

All chain settings are read in one place: `src/lib/config.ts`.

## Scripts

| Script | What it does |
| --- | --- |
| `npm run generate:abi` | Regenerates `src/generated.ts` (ABI + wagmi hooks) from `../blockchain` with `@wagmi/cli` |
| `npm run generate:packs` | Regenerates `public/packs/{slug}.svg` (box), `{slug}-strip.svg` (label pack), `{slug}-strip-front.svg` and the home page picture `public/hero/celestra-packs.svg`. **Changes box image hashes if the box art changed:** do it only before listing |
| `npm run db:reset` | Recreates the empty SQLite schema |
| `npm run smoke` | Lists a batch on local Hardhat and checks upload, admin auth, lookup, `verifyPack` and scan counting |
| `npm run typecheck` | `tsc --noEmit` (strict, `noUncheckedIndexedAccess`) |

## How the codes work

`src/lib/codes.ts` is shared by the admin page, the verify page and the API:

- `secret` = 16 random bytes (`crypto.getRandomValues`), shown as `XXXX-XXXX-…` (32 hex characters).
- `codeHash = keccak256(secret bytes)`. `parseSecret()` strips dashes and spaces, requires 32 hex characters, then hashes.
- Tree = `StandardMerkleTree.of([[serial, codeHash]…], ["uint32","bytes32"])`, matching the contract's leaf.
- Only the root goes on-chain. The server gets `{serial, codeHash, proof}`; **secrets never leave the admin's browser
  memory** except on printed labels and the CSV the admin downloads.

`POST /api/batches` trusts nothing: it checks the admin signature (valid 5 minutes, signer must equal `admin()`
on-chain), rebuilds the Merkle root and compares it with the on-chain root, checks every proof, the pack count, and that
`keccak256(public/packs/{slug}.svg)` equals the on-chain `imageHash`.

## API

| Route | Auth | Notes |
| --- | --- | --- |
| `POST /api/batches` | admin signature | Store proofs for a listed batch (one upload per batch) |
| `GET /api/admin/stats` | admin signature | Scan totals for the dashboard |
| `GET /api/lookup/{codeHash}` | public, 30/min/IP | Verify by secret code (the only verify mode) |
| `POST /api/scans` | public, 20/min/IP | Re-runs `verifyPack` on-chain; counts only valid codes |

## Packs and labels

- **Main box:** 50 tablets or capsules (5 strips of 10). Its picture, `public/packs/{slug}.svg`, is the image whose
  keccak256 is stored on-chain.
- **Label pack:** the printed foil side of a strip of 10. Tablet pockets fill the whole strip (2 x 5, no empty end);
  the brand design is printed over them: a big brand name with the strength faded behind it, the generic name, repeated
  brand rows along the edges, logo, Mfg. Lic. No. and DAR No. (fictional). **Each on-chain pack (serial 0 to 49) is one
  strip**, so a batch is 50 strips (10 boxes). Over the last column of tablets runs, top to bottom: a small QR code
  (`/verify?pack=CL-0003-017`, never the secret), the Pack ID, batch no., serial no., MFG and EXP (month/year, inkjet
  style) and the secret code in four lines under a silver scratch-off panel.
- **Strip front:** blister pockets over silver foil, every pocket holding its tablet or capsule (`{slug}-strip-front.svg`).
- **Every medicine's strip is different:** `STRIP_STYLES` in `src/lib/catalog.ts` sets tablet shape (round, small round,
  oval, caplet, rounded square, capsule) and colour, silver or colour foil, the print pattern (waves, guilloche, stripes,
  arcs, dots, ribbon) and the blister film (clear, amber, blue).
- Galleries show three pictures: box, label pack (printed side) and strip front.
- All artwork is drawn by `src/lib/packArt.ts` (`boxSvg`, `stripSvg`, `stripFrontSvg`), shared by the generator script
  and the admin label sheet. Printed labels are made in browser memory as SVG data URLs and never saved.
- **Verify** asks only for the secret code. A scanned QR shows which Pack ID was scanned, and the result warns if the
  code belongs to a different strip.

## Assumptions

- Pack serials are 0 to 49 and printed as is: `CL-0003-000` to `CL-0003-049`.
- The contract has no `removePharmacy`: "Remove" calls `setPharmacy(address, false)`.
- The on-chain batch `name` is the catalog brand (e.g. "Pyrexol 500"); the backend stores the product slug as well.
- Repeat checks count every valid verification, including the same person checking twice.
- The rate limiter is in-memory (single Node process). Use Redis or similar when running several instances.
- Batch codes are stored as SQLite `Int` (up to 2,147,483,647).
- Only browser-extension wallets (`injected`) are offered; WalletConnect would need a project ID.
- Dependency majors are pinned to stable lines (Next 15, wagmi 2, Prisma 6). `npm audit` reports advisories, mostly in
  unused wallet-connector packages and build tooling, whose fixes need wagmi 3 / Prisma 7 / Next 16.
- Pack images are hashed byte-for-byte: `.gitattributes` stops Git from changing their line endings.
- Every product has its own standard pack colour (Material Design palette), set in `PACK_COLORS` in
  `src/lib/catalog.ts`; the catalog refuses to load if two products share a colour. Category colours are still used for
  the category chips.
- Expired / Active status in the UI follows the latest block's timestamp (what the contract uses), so fast-forwarding a
  local node with `evm_increaseTime` opens returns in the UI too.
- Don't run `npm run build` while `npm run dev` is running in the same folder: both use `.next`. To run a second
  instance, set `NEXT_DIST_DIR=.next-other` for it.
