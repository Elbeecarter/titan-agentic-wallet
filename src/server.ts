 import express from "express";
import { WebSocketServer, WebSocket } from "ws";
import { createServer } from "http";
import * as fs from "fs";
import * as path from "path";
import {
  Connection,
  LAMPORTS_PER_SOL,
  Keypair,
} from "@solana/web3.js";
import { loadWallet } from "./wallet";
import { interactWithDapp, getTransactionHistory } from "./dapp";

const app = express();
const server = createServer(app);
const wss = new WebSocketServer({ server });
const connection = new Connection("https://api.devnet.solana.com", "confirmed");

// ── SERVE THE DASHBOARD HTML ──────────────────────────
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "../dashboard.html"));
});

// ── BROADCAST TO ALL CONNECTED BROWSERS ──────────────
function broadcast(data: object) {
  const msg = JSON.stringify(data);
  wss.clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(msg);
    }
  });
}

// ── AGENT STATE ───────────────────────────────────────
let agentState = {
  status: "STARTING",
  address: "",
  balance: 0,
  solPrice: 0,
  cycleCount: 0,
  lastDecision: "—",
  lastReason: "—",
  totalBuys: 0,
  totalSells: 0,
  totalHolds: 0,
  transactions: [] as any[],
  log: [] as string[],
};

function addLog(msg: string) {
  const time = new Date().toTimeString().split(" ")[0];
  const entry = `[${time}] ${msg}`;
  agentState.log.unshift(entry);
  if (agentState.log.length > 30) agentState.log.pop();
  broadcast({ type: "LOG", entry });
}

// ── FETCH SOL PRICE ───────────────────────────────────
async function getSOLPrice(): Promise<number> {
  try {
    const res = await fetch(
      "https://api.coingecko.com/api/v3/simple/price?ids=solana&vs_currencies=usd"
    );
    const data = await res.json() as any;
    return data.solana.usd;
  } catch {
    return agentState.solPrice;
  }
}

// ── DECISION ENGINE ───────────────────────────────────
function makeDecision(balance: number, price: number, cycle: number) {
  if (balance < 0.1)
    return { decision: "HOLD", reason: "Balance too low to trade safely" };
  if (price < 100 && balance > 0.5)
    return { decision: "BUY", reason: `Price is $${price.toFixed(2)} — good entry` };
  if (price > 200 && balance > 1.0)
    return { decision: "SELL", reason: `Price is $${price.toFixed(2)} — taking profit` };
  if (cycle % 3 === 0 && cycle > 0)
    return { decision: "BUY", reason: `Cycle ${cycle} — scheduled autonomous tx` };
  return { decision: "HOLD", reason: "Monitoring market — no strong signal" };
}

// ── MAIN AGENT LOOP ───────────────────────────────────
async function runAgentLoop(keypair: Keypair) {
  agentState.address = keypair.publicKey.toString();
  agentState.status = "ACTIVE";

  async function cycle() {
    agentState.cycleCount++;
    addLog(`Cycle #${agentState.cycleCount} started`);

    // Get balance
    const lamports = await connection.getBalance(keypair.publicKey);
    agentState.balance = lamports / LAMPORTS_PER_SOL;

    // Get price
    agentState.solPrice = await getSOLPrice();

    // Decide
    const { decision, reason } = makeDecision(
      agentState.balance,
      agentState.solPrice,
      agentState.cycleCount
    );
    agentState.lastDecision = decision;
    agentState.lastReason = reason;

    addLog(`Decision: ${decision} — ${reason}`);

    // Execute
    if (decision === "BUY") {
      agentState.totalBuys++;
      const result = await interactWithDapp(keypair, "SWAP_SIM", 0.001);
      addLog(result.success ? `✅ BUY executed: ${result.signature.slice(0,20)}...` : `❌ BUY failed`);
    } else if (decision === "SELL") {
      agentState.totalSells++;
      addLog("SELL simulated — position closed");
    } else {
      agentState.totalHolds++;
      addLog("HOLD — no transaction this cycle");
    }

    // Load tx history
    agentState.transactions = getTransactionHistory().slice(0, 8);

    // Push full state to dashboard
    broadcast({ type: "STATE", data: agentState });
  }

  // Run immediately then every 20 seconds
  await cycle();
  setInterval(cycle, 20000);
}

// ── WEBSOCKET CONNECTION ──────────────────────────────
wss.on("connection", (ws) => {
  console.log("📺 Dashboard connected");
  // Send current state immediately to new browser
  ws.send(JSON.stringify({ type: "STATE", data: agentState }));
});

// ── START EVERYTHING ──────────────────────────────────
async function main() {
  const keypair = loadWallet("titan-agent");

  server.listen(3000, () => {
    console.log("\n🌐 Dashboard running at: http://localhost:3000");
    console.log("🤖 Agent starting...\n");
  });

  await runAgentLoop(keypair);
}

main().catch(console.error);
