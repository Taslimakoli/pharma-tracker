// Makes a MetaMask account the admin of PharmaTracker on the local Hardhat node.
//
// Run with:  npx hardhat run scripts/make-admin.js --network localhost
//
// 1. The current admin (the deployer, Hardhat account #0) calls transferAdmin(ME).
// 2. The script impersonates ME, gives it 100 ETH and calls acceptAdmin().
// 3. It prints admin() to confirm.
//
// Impersonation only works on a Hardhat node, so the script refuses any other network.

const hre = require("hardhat");

const CONTRACT = "0x5FbDB2315678afecb367f032d93F642f64180aa3";
const ME = "0x1b472175cf4fC587e1f340480e39012923143CA4";

async function main() {
  const { ethers, network } = hre;

  if (network.name !== "localhost" && network.name !== "hardhat") {
    throw new Error(`This script only works on a local Hardhat node, not on "${network.name}".`);
  }

  const contractAddress = ethers.getAddress(CONTRACT);
  const newAdmin = ethers.getAddress(ME);

  const code = await ethers.provider.getCode(contractAddress);
  if (code === "0x") {
    throw new Error(`No contract at ${contractAddress} on ${network.name}. Was it deployed to this node?`);
  }

  const [deployer] = await ethers.getSigners();
  const pharma = await ethers.getContractAt("PharmaTracker", contractAddress);

  const currentAdmin = await pharma.admin();
  console.log("Network:        ", network.name);
  console.log("Contract:       ", contractAddress);
  console.log("Current admin:  ", currentAdmin);
  console.log("Deployer (#0):  ", deployer.address);
  console.log("New admin:      ", newAdmin);

  if (currentAdmin === newAdmin) {
    console.log("\nYour account is already the admin. Nothing to do.");
    return;
  }
  if (currentAdmin !== deployer.address) {
    throw new Error(
      `The current admin is ${currentAdmin}, not Hardhat account #0 (${deployer.address}), so #0 cannot call transferAdmin.`
    );
  }

  // Step 1: the deployer nominates the new admin.
  console.log("\n[1/3] transferAdmin from account #0 ...");
  const tx1 = await pharma.connect(deployer).transferAdmin(newAdmin);
  const rc1 = await tx1.wait();
  console.log("      tx:", rc1.hash, "(block", rc1.blockNumber + ")");
  console.log("      pendingAdmin():", await pharma.pendingAdmin());

  // Step 2: act as the new admin on the local node and accept.
  console.log("\n[2/3] Impersonating the new admin, setting 100 ETH, calling acceptAdmin ...");
  await network.provider.request({ method: "hardhat_impersonateAccount", params: [newAdmin] });
  try {
    await network.provider.request({
      method: "hardhat_setBalance",
      params: [newAdmin, ethers.toQuantity(ethers.parseEther("100"))],
    });
    console.log("      balance:", ethers.formatEther(await ethers.provider.getBalance(newAdmin)), "ETH");

    const me = await ethers.getSigner(newAdmin);
    const tx2 = await pharma.connect(me).acceptAdmin();
    const rc2 = await tx2.wait();
    console.log("      tx:", rc2.hash, "(block", rc2.blockNumber + ")");
  } finally {
    await network.provider.request({ method: "hardhat_stopImpersonatingAccount", params: [newAdmin] });
  }

  // Step 3: confirm.
  const finalAdmin = await pharma.admin();
  console.log("\n[3/3] admin():       ", finalAdmin);
  console.log("      pendingAdmin():", await pharma.pendingAdmin());

  if (finalAdmin !== newAdmin) {
    throw new Error(`admin() is ${finalAdmin}, expected ${newAdmin}.`);
  }
  console.log("\nDone: your MetaMask account is now the PharmaTracker admin.");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
