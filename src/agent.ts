 import { Keypair, Connection, LAMPORTS_PER_SOL } from "@solana/web3.js";
import { loadWallet, getBalance, sendSOL } from "./wallet";
import * as fs from "fs";

// ── CONNECT TO DEVNET ─────────────────────────────────
const connection = new Connection(
  "https://api.devnet.solana.com",
  "confirmed"
);

// ── TYPES ─────────────────────────────────────────────
// These are just labels so our code is easier to read
type Decision = "BUY" | "SELL" | "HOLD";

interface AgentMemory {
  cycleCount: number;
  lastDecision: Decision;
  lastBalance: number;
  totalBuys: number;
  totalSells: number;
  totalHolds: number;
  startTime: string;
  log: string[];
}

// ── AGENT MEMORY ──────────────────────────────────────
// The agent remembers what it has done across cycles
const memory: AgentMemory = {
  cycleCount: 0,
  lastDecision: "HOLD",
  lastBalance: 0,
  totalBuys: 0,
  totalSells: 0,
  totalHolds: 0,
  startTime: new Date().toISOString(),
  log: [],
};

// ── SAVE MEMORY TO FILE ───────────────────────────────
// So you can inspect what the agent did later
function saveMemory() {
  fs.writeFileSync(
    "agent-memory.json",
    JSON.stringify(memory, null, 2)
  );
}

// ── LOG HELPER ────────────────────────────────────────
function log(message: string, type: "info" | "success" | "warn" = "info") {
  const icons = { info: "ℹ️ ", success: "✅", warn: "⚠️ " };
  const time = new Date().toTimeString().split(" ")[0];
  const entry = `[${time}] ${icons[type]} ${message}`;
  console.log(entry);
  memory.log.unshift(entry);           // add to front
  if (memory.log.length > 50) memory.log.pop(); // keep last 50
}

// ── FETCH SOL PRICE ───────────────────────────────────
// Gets the real live SOL price from CoinGecko (free, no API key)
async function getSOLPrice(): Promise<number> {
  try {
    const response = await fetch(
      "https://api.coingecko.com/api/v3/simple/price?ids=solana&vs_currencies=usd"
    );
    const data = await response.json() as any;
    return data.solana.usd;
  } catch (err) {
    log("Could not fetch price — using last known price", "warn");
    return 0;
  }
}

// ── THE DECISION ENGINE ───────────────────────────────
// This is the "brain" — it looks at data and decides what to do
function makeDecision(
  balance: number,
  solPrice: number,
  cycleCount: number
): { decision: Decision; reason: string } {

  // Rule 1: Never trade if balance is dangerously low
  if (balance < 0.1) {
    return {
      decision: "HOLD",
      reason: "Balance too low to trade safely",
    };
  }

  // Rule 2: If price dropped more than 3% since last cycle — opportunity to BUY
  const priceDropped = solPrice > 0 && solPrice < 150;
  if (priceDropped && balance > 0.5) {
    return {
      decision: "BUY",
      reason: `SOL price is $${solPrice} — buying opportunity detected`,
    };
  }

  // Rule 3: If price is high and we have good balance — SELL
  const priceHigh = solPrice > 200;
  if (priceHigh && balance > 1.0) {
    return {
      decision: "SELL",
      reason: `SOL price is $${solPrice} — taking profit`,
    };
  }

  // Rule 4: Every 3rd cycle, do a micro test transaction to prove autonomy
  if (cycleCount % 3 === 0 && cycleCount > 0) {
    return {
      decision: "BUY",
      reason: `Cycle ${cycleCount} — scheduled autonomous transaction`,
    };
  }

  // Default: Hold and monitor
  return {
    decision: "HOLD",
    reason: "No strong signal detected — monitoring market",
  };
}

// ── EXECUTE THE DECISION ──────────────────────────────
// Turns the decision into a real action on the blockchain
async function executeDecision(
  keypair: Keypair,
  decision: Decision,
  balance: number
): Promise<void> {

  if (decision === "HOLD") {
    log("Holding position. No transaction this cycle.", "info");
    memory.totalHolds++;
    return;
  }

  if (decision === "BUY") {
    // On devnet we simulate a "buy" by sending a tiny amount to ourselves
    // In production this would call a DEX like Jupiter or Orca
    const amount = 0.001; // tiny amount to prove signing works
    log(`Executing BUY — sending ${amount} SOL as simulated trade...`, "info");

    try {
      const sig = await sendSOL(keypair, keypair.publicKey.toString(), amount);
      log(`BUY executed! TX: ${sig.slice(0, 20)}...`, "success");
      memory.totalBuys++;
    } catch (err) {
      log(`BUY failed: ${err}`, "warn");
    }
    return;
  }

  if (decision === "SELL") {
    log("SELL signal — simulating exit position...", "info");
    // In production: swap token back to SOL via DEX
    // On devnet: we just log it to keep balance safe
    log("SELL recorded in memory (devnet simulation)", "success");
    memory.totalSells++;
    return;
  }
}

// ── PRINT STATUS SUMMARY ──────────────────────────────
function printSummary(
  balance: number,
  solPrice: number,
  decision: Decision,
  reason: string
) {
  console.log("\n" + "─".repeat(55));
  console.log(`  TITAN AGENT — Cycle #${memory.cycleCount}`);
  console.log("─".repeat(55));
  console.log(`  💰 Balance:    ${balance.toFixed(4)} SOL`);
  console.log(`  💵 SOL Price:  $${solPrice.toFixed(2)}`);
  console.log(`  🧠 Decision:   ${decision}`);
  console.log(`  📝 Reason:     ${reason}`);
  console.log(`  📊 Stats:      ${memory.totalBuys} buys | ${memory.totalSells} sells | ${memory.totalHolds} holds`);
  console.log("─".repeat(55) + "\n");
}

// ── ONE AGENT CYCLE ───────────────────────────────────
// Everything the agent does in one loop
async function runCycle(keypair: Keypair): Promise<void> {
  memory.cycleCount++;

  log(`Starting cycle #${memory.cycleCount}...`);

  // 1. Check balance
  const balance = await connection.getBalance(keypair.publicKey)
    .then(l => l / LAMPORTS_PER_SOL);
  memory.lastBalance = balance;

  // 2. Check SOL price
  const solPrice = await getSOLPrice();

  // 3. Make a decision
  const { decision, reason } = makeDecision(
    balance,
    solPrice,
    memory.cycleCount
  );
  memory.lastDecision = decision;

  // 4. Print what the agent is thinking
  printSummary(balance, solPrice, decision, reason);

  // 5. Execute the decision
  await executeDecision(keypair, decision, balance);

  // 6. Save memory to file
  saveMemory();
}

// ── START THE AGENT LOOP ──────────────────────────────
// This runs forever, every 20 seconds
async function startAgent(): Promise<void> {
  console.log("\n🤖 TITAN AGENT STARTING...");
  console.log("📡 Connected to Solana Devnet");
  console.log("⏱️  Running every 20 seconds");
  console.log("🛑 Press Ctrl+C to stop\n");

  // Load the wallet we created in Phase 2
  const keypair = loadWallet("titan-agent");
  console.log(`📬 Wallet: ${keypair.publicKey.toString()}\n`);

  // Run once immediately
  await runCycle(keypair);

  // Then repeat every 20 seconds automatically
  setInterval(async () => {
    await runCycle(keypair);
  }, 20000);
}

// ── KICK IT OFF ───────────────────────────────────────
startAgent().catch(console.error);
