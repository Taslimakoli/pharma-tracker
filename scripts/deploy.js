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

// 0x4Fa75533D29de7941a9229E9b40731F61b7b33fA