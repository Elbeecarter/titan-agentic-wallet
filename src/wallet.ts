import {
  Keypair,
  Connection,
  LAMPORTS_PER_SOL,
  PublicKey,
} from "@solana/web3.js";
import bs58 from "bs58";
import * as fs from "fs";

// ── CONNECT TO SOLANA DEVNET ──────────────────────────
// Devnet = test network. Fake SOL, real transactions. Safe to experiment.
const connection = new Connection(
  "https://api.devnet.solana.com",
  "confirmed"
);

// ── CREATE A BRAND NEW WALLET ─────────────────────────
export function createWallet(name: string) {
  // Keypair = a wallet. It has a public key (your address)
  // and a private key (your password — keep this secret!)
  const keypair = Keypair.generate();

  const walletData = {
    name: name,
    publicKey: keypair.publicKey.toString(),
    privateKey: bs58.encode(keypair.secretKey),
    createdAt: new Date().toISOString(),
  };

  // Save wallet to a JSON file so we can reuse it
  fs.writeFileSync(
    `${name}-wallet.json`,
    JSON.stringify(walletData, null, 2)
  );

  console.log("✅ Wallet created!");
  console.log("📬 Public Address:", walletData.publicKey);
  console.log("🔐 Private Key saved to:", `${name}-wallet.json`);
  console.log("⚠️  NEVER share your private key with anyone!\n");

  return keypair;
}

// ── LOAD AN EXISTING WALLET FROM FILE ────────────────
export function loadWallet(name: string): Keypair {
  const data = JSON.parse(
    fs.readFileSync(`${name}-wallet.json`, "utf-8")
  );
  const decoded = bs58.decode(data.privateKey);
  return Keypair.fromSecretKey(decoded);
}

// ── REQUEST FREE DEVNET SOL ───────────────────────────
// Devnet lets you request free fake SOL for testing
export async function requestAirdrop(
  keypair: Keypair,
  amount: number = 2
): Promise<void> {
  console.log(`💧 Requesting ${amount} SOL airdrop...`);

  const signature = await connection.requestAirdrop(
    keypair.publicKey,
    amount * LAMPORTS_PER_SOL  // Solana measures in lamports. 1 SOL = 1 billion lamports
  );

  // Wait for the network to confirm the transaction
  await connection.confirmTransaction(signature);
  console.log("✅ Airdrop received! TX signature:", signature, "\n");
}

// ── CHECK WALLET BALANCE ──────────────────────────────
export async function getBalance(keypair: Keypair): Promise<number> {
  const lamports = await connection.getBalance(keypair.publicKey);
  const sol = lamports / LAMPORTS_PER_SOL;
  console.log(`💰 Balance: ${sol.toFixed(4)} SOL`);
  return sol;
}

// ── SEND SOL TO ANOTHER WALLET ────────────────────────
export async function sendSOL(
  from: Keypair,
  toAddress: string,
  amount: number
): Promise<string> {
  const { Transaction, SystemProgram, sendAndConfirmTransaction } =
    await import("@solana/web3.js");

  const transaction = new Transaction().add(
    SystemProgram.transfer({
      fromPubkey: from.publicKey,
      toPubkey: new PublicKey(toAddress),
      lamports: amount * LAMPORTS_PER_SOL,
    })
  );

  const signature = await sendAndConfirmTransaction(
    connection,
    transaction,
    [from]  // This is how the wallet "signs" — proves it's really you sending
  );

  console.log(`✅ Sent ${amount} SOL!`);
  console.log(`🔗 Transaction: ${signature}`);
  return signature;
}

// ── RUN A QUICK TEST ──────────────────────────────────
// This runs when you type: npm run wallet
async function main() {
  console.log("🚀 Testing Agentic Wallet on Solana Devnet\n");

  // Load existing wallet instead of creating a new one
  // (wallet was already created successfully)
  const keypair = loadWallet("titan-agent");
  console.log("✅ Wallet loaded!");
  console.log("📬 Address:", keypair.publicKey.toString(), "\n");

  // Check balance (get SOL from faucet.solana.com first)
  await getBalance(keypair);

  console.log("🎉 Wallet is working! Ready for Phase 3.");
}

main().catch(console.error);