require("@nomicfoundation/hardhat-toolbox");
require("dotenv").config();

const sepolia_url = process.env.SEPOLIA_URL;
const  private_key = process.env.PRIVATE_KEY;

/** @type import('hardhat/config').HardhatUserConfig */
module.exports = {
  solidity: {
    version: "0.8.28",
    settings: {
      optimizer: {
        enabled: true,
        runs: 200,
      },
    },
  },
  
  networks: {
    hardhat: {
      chainId: 31337,
    },
    localhost: {
      url: "http://127.0.0.1:8545",
      chainId: 31337,
    },
    sepolia: {
      url: sepolia_url,
      accounts: private_key !== "" ? [private_key] : [],
      chainId: 11155111,
    },
  },
};
