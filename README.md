 # Titan Agentic Wallet — Solana Devnet

An autonomous AI agent wallet built on Solana that creates wallets 
programmatically, signs transactions automatically, and interacts 
with dApp protocols without any human intervention.

---

## What It Does

- Creates a Solana wallet in code — no manual setup
- Fetches live SOL price every cycle and makes BUY/SELL/HOLD decisions
- Signs and broadcasts real transactions on Solana devnet autonomously
- Runs safety checks before every transaction
- Saves full transaction history and agent memory to disk
- Live HTML dashboard shows everything in real time

---

## Project Structure
```
titan-agentic-wallet/
├── src/
│   ├── wallet.ts      — wallet creation, signing, balance checks
│   ├── agent.ts       — decision engine and autonomous loop
│   ├── dapp.ts        — dApp interaction + safety checks
│   └── server.ts      — WebSocket server + dashboard backend
├── dashboard.html     — live frontend dashboard
├── SKILLS.md          — agent-readable capability file
├── DEEP-DIVE.md       — design and security documentation
├── README.md          — this file
└── package.json
```

---

## Setup Instructions

### 1. Requirements
- Node.js v18 or higher
- VS Code or any code editor

### 2. Clone and Install
```bash
git clone <your-repo-url>
cd titan-agentic-wallet
npm install
```

### 3. Get Devnet SOL

- Go to https://faucet.solana.com
- Paste your wallet address
- Select Devnet and request SOL

### 4. Run Options
```bash
# Create a new wallet
npm run wallet

# Run agent only (terminal output)
npm run agent

# Run agent + live dashboard
npm run dashboard
```

### 5. Open Dashboard
```
http://localhost:3000
```

---

## How the Agent Works
```
Every 20 seconds:
  1. Check wallet balance
  2. Fetch live SOL price from CoinGecko
  3. Run decision rules → BUY / SELL / HOLD
  4. Run safety checks before any transaction
  5. Sign and send transaction autonomously
  6. Save memory and broadcast to dashboard
```

---

## Security

- Private keys stored locally in wallet.json — never hardcoded
- .gitignore prevents keys from being pushed to GitHub
- Safety checks block any transaction that would overdraw the wallet
- Minimum reserve of 0.05 SOL always kept for fees
- Devnet only — no mainnet access by default

---

## Tech Stack

- Solana Web3.js — blockchain interaction
- TypeScript — type-safe agent logic
- Express + WebSocket — dashboard server
- HTML / CSS / JS — live frontend
- CoinGecko API — live price feed

---

## Live Demo

The agent runs autonomously every 20 seconds. Open the dashboard
at http://localhost:3000 to observe all decisions and transactions
in real time.
"# titan-agentic-wallet" 
