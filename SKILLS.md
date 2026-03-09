 # SKILLS.md — Titan Agentic Wallet

This file describes the capabilities of this agentic wallet system
so that other AI agents can understand and interact with it.

---

## Agent Identity

- Name: Titan Agent
- Network: Solana Devnet
- Type: Autonomous trading and transaction agent

---

## What This Agent Can Do

### WALLET
- CREATE  — Generate a new Solana keypair programmatically
- LOAD    — Load an existing wallet from a saved JSON file
- BALANCE — Check SOL balance at any time
- AIRDROP — Request devnet SOL from faucet

### TRANSACTIONS
- SIGN    — Autonomously sign transactions without human input
- SEND    — Transfer SOL to any Solana address
- VERIFY  — Confirm transactions on-chain before proceeding

### DECISIONS
- ANALYZE — Fetch live SOL price from CoinGecko
- DECIDE  — Run weighted rules to output BUY / SELL / HOLD
- EXECUTE — Act on decision by calling dApp interaction layer

### SAFETY
- CHECK   — Run pre-transaction safety checks
- BLOCK   — Reject transactions that violate risk rules
- LOG     — Record every action to agent-memory.json

### dAPP INTERACTION
- SWAP_SIM    — Simulate a token swap (SOL → USDC)
- DEPOSIT_SIM — Simulate depositing into a liquidity pool
- SELF_TEST   — Send test transaction to verify autonomy

---

## How to Invoke This Agent
```bash
# Start agent with live dashboard
npm run dashboard

# Start agent in terminal only
npm run agent
```

---

## Decision Rules

| Condition                        | Action |
|----------------------------------|--------|
| Balance < 0.1 SOL                | HOLD   |
| SOL price < $100 + balance > 0.5 | BUY    |
| SOL price > $200 + balance > 1.0 | SELL   |
| Every 3rd cycle                  | BUY    |
| No strong signal                 | HOLD   |

---

## Safety Rules

| Rule                              | Limit         |
|-----------------------------------|---------------|
| Minimum wallet reserve            | 0.05 SOL      |
| Maximum single transaction        | 50% of balance|
| Transaction fee buffer            | 0.01 SOL      |

---

## File Outputs

| File                | Contents                        |
|---------------------|---------------------------------|
| titan-agent-wallet.json | Wallet keypair (keep secret) |
| agent-memory.json   | Full agent decision history     |
| tx-history.json     | All on-chain transactions       |

---

## Integration

Other agents can import wallet functions directly:
```typescript
import { loadWallet, sendSOL, getBalance } from "./src/wallet";
import { interactWithDapp, safetyCheck } from "./src/dapp";
```
