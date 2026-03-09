 import {
  Connection,
  Keypair,
  PublicKey,
  Transaction,
  SystemProgram,
  LAMPORTS_PER_SOL,
  sendAndConfirmTransaction,
} from "@solana/web3.js";
import * as fs from "fs";

const connection = new Connection(
  "https://api.devnet.solana.com",
  "confirmed"
);

// ── TRANSACTION RECORD ────────────────────────────────
// Every transaction the agent makes gets recorded here
interface TxRecord {
  id: string;
  type: "SEND" | "SWAP_SIM" | "DEPOSIT_SIM" | "SELF_TEST";
  amount: number;
  signature: string;
  status: "SUCCESS" | "FAILED";
  timestamp: string;
  note: string;
}

// ── LOAD / SAVE TX HISTORY ────────────────────────────
function loadHistory(): TxRecord[] {
  try {
    return JSON.parse(fs.readFileSync("tx-history.json", "utf-8"));
  } catch {
    return [];
  }
}

function saveHistory(history: TxRecord[]) {
  fs.writeFileSync("tx-history.json", JSON.stringify(history, null, 2));
}

function recordTx(tx: TxRecord) {
  const history = loadHistory();
  history.unshift(tx);                   // newest first
  if (history.length > 100) history.pop(); // keep last 100
  saveHistory(history);
  console.log(`📁 Transaction recorded in tx-history.json`);
}

// ── SAFETY CHECKS ─────────────────────────────────────
// The agent ALWAYS runs these before any transaction
export async function safetyCheck(
  keypair: Keypair,
  amountToSpend: number
): Promise<{ safe: boolean; reason: string }> {

  const balance = await connection.getBalance(keypair.publicKey)
    .then(l => l / LAMPORTS_PER_SOL);

  // Check 1: Enough balance?
  if (balance < amountToSpend + 0.01) {
    return {
      safe: false,
      reason: `Insufficient balance. Have ${balance.toFixed(4)} SOL, need ${amountToSpend + 0.01}`,
    };
  }

  // Check 2: Never spend more than 50% of balance in one go
  if (amountToSpend > balance * 0.5) {
    return {
      safe: false,
      reason: `Amount too large. Max allowed: ${(balance * 0.5).toFixed(4)} SOL`,
    };
  }

  // Check 3: Keep minimum 0.05 SOL for transaction fees
  if (balance - amountToSpend < 0.05) {
    return {
      safe: false,
      reason: "Would leave insufficient SOL for future fees",
    };
  }

  return { safe: true, reason: "All safety checks passed ✅" };
}

// ── INTERACT WITH dAPP ────────────────────────────────
// Simulates what a real dApp interaction looks like on devnet.
// On mainnet this would call Jupiter, Orca, Raydium etc.
export async function interactWithDapp(
  keypair: Keypair,
  action: "SWAP_SIM" | "DEPOSIT_SIM" | "SELF_TEST",
  amount: number
): Promise<{ success: boolean; signature: string; message: string }> {

  console.log(`\n🔗 dApp Interaction: ${action}`);
  console.log(`   Amount: ${amount} SOL`);

  // Run safety checks first — always
  const check = await safetyCheck(keypair, amount);
  console.log(`   Safety: ${check.reason}`);

  if (!check.safe) {
    recordTx({
      id: `tx_${Date.now()}`,
      type: action,
      amount,
      signature: "BLOCKED",
      status: "FAILED",
      timestamp: new Date().toISOString(),
      note: check.reason,
    });
    return { success: false, signature: "BLOCKED", message: check.reason };
  }

  try {
    // Build a real Solana transaction
    // On devnet we send to ourselves to prove signing works
    // On mainnet: replace this with actual DEX program instructions
    const transaction = new Transaction().add(
      SystemProgram.transfer({
        fromPubkey: keypair.publicKey,
        toPubkey: keypair.publicKey,  // send to self = safe devnet test
        lamports: Math.floor(amount * LAMPORTS_PER_SOL),
      })
    );

    // Agent signs and sends — no human needed
    const signature = await sendAndConfirmTransaction(
      connection,
      transaction,
      [keypair]
    );

    // What this action simulates
    const messages = {
      SWAP_SIM:    `Simulated SOL→USDC swap of ${amount} SOL`,
      DEPOSIT_SIM: `Simulated deposit of ${amount} SOL into liquidity pool`,
      SELF_TEST:   `Self-test transaction of ${amount} SOL — agent autonomy verified`,
    };

    recordTx({
      id: `tx_${Date.now()}`,
      type: action,
      amount,
      signature,
      status: "SUCCESS",
      timestamp: new Date().toISOString(),
      note: messages[action],
    });

    return {
      success: true,
      signature,
      message: messages[action],
    };

  } catch (err: any) {
    recordTx({
      id: `tx_${Date.now()}`,
      type: action,
      amount,
      signature: "ERROR",
      status: "FAILED",
      timestamp: new Date().toISOString(),
      note: err.message,
    });

    return {
      success: false,
      signature: "ERROR",
      message: err.message,
    };
  }
}

// ── GET TRANSACTION HISTORY ───────────────────────────
export function getTransactionHistory(): TxRecord[] {
  return loadHistory();
}

// ── PRINT HISTORY TABLE ───────────────────────────────
export function printTransactionHistory() {
  const history = loadHistory();

  if (history.length === 0) {
    console.log("No transactions yet.");
    return;
  }

  console.log("\n" + "─".repeat(70));
  console.log("  TRANSACTION HISTORY");
  console.log("─".repeat(70));

  history.slice(0, 10).forEach((tx, i) => {
    const status = tx.status === "SUCCESS" ? "✅" : "❌";
    const time = tx.timestamp.split("T")[1].split(".")[0];
    console.log(`  ${status} [${time}] ${tx.type} — ${tx.amount} SOL`);
    console.log(`     TX: ${tx.signature.slice(0, 30)}...`);
    console.log(`     ${tx.note}`);
  });

  console.log("─".repeat(70) + "\n");
}

// ── TEST THE dAPP LAYER ───────────────────────────────
async function main() {
  console.log("🔗 Testing dApp Interaction Layer\n");

  const { loadWallet } = await import("./wallet");
  const keypair = loadWallet("titan-agent");

  console.log("Running 3 different dApp interactions...\n");

  // Test 1: Self test
  const test1 = await interactWithDapp(keypair, "SELF_TEST", 0.001);
  console.log("Result:", test1.message, "\n");

  // Test 2: Simulated swap
  const test2 = await interactWithDapp(keypair, "SWAP_SIM", 0.001);
  console.log("Result:", test2.message, "\n");

  // Test 3: Simulated deposit
  const test3 = await interactWithDapp(keypair, "DEPOSIT_SIM", 0.001);
  console.log("Result:", test3.message, "\n");

  // Print full history
  printTransactionHistory();
}

main().catch(console.error);
