const hre = require("hardhat");

async function main(){
    const [deployer] = await hre.ethers.getSigners();
    console.log(deployer.address);

    const balance = await hre.ethers.provider.getBalance(deployer.address);
    console.log(balance);

    const Pharmatracker = await hre.ethers.getContractFactory("PharmaTracker");

    const pharmatracker = await Pharmatracker.deploy();
    await pharmatracker.waitForDeployment();

    const  contractAddress = await pharmatracker.getAddress();

    console.log(contractAddress);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
