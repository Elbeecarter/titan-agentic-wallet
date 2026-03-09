 # Deep Dive — Titan Agentic Wallet

A full explanation of the design, security, and architecture of this
autonomous AI agent wallet built on Solana.

---

## What Problem Does This Solve?

AI agents need to act on the blockchain independently. A standard 
wallet requires a human to approve every transaction. This project 
removes that requirement — the agent creates its own wallet, makes 
its own decisions, and signs its own transactions with no human 
in the loop.

---

## Architecture

The system has 4 clearly separated layers:

### Layer 1 — Wallet (wallet.ts)
Handles all cryptographic operations.
- Generates a Keypair (public key + private key)
- Signs transactions using the private key
- Reads and writes balance from the Solana RPC
- Completely separate from decision logic

### Layer 2 — Agent Brain (agent.ts)
Handles all decision-making.
- Fetches live market data (SOL price)
- Applies decision rules to produce BUY/SELL/HOLD
- Tracks memory across cycles
- Never touches private keys directly

### Layer 3 — dApp Layer (dapp.ts)
Handles all protocol interactions.
- Runs safety checks before every transaction
- Builds and submits transactions to Solana
- Records every result to tx-history.json
- Simulates DEX interactions on devnet

### Layer 4 — Dashboard (server.ts + dashboard.html)
Handles all observation.
- WebSocket server streams live state to browser
- HTML dashboard renders decisions, balance, transactions
- Completely read-only — cannot control the agent

---

## Key Management

Private keys are handled with these protections:

1. Generated once and saved to wallet.json locally
2. Never hardcoded anywhere in the source code
3. Listed in .gitignore so they never go to GitHub
4. Loaded into memory only when needed for signing
5. Never transmitted over the network

In a production system this would use a Hardware Security Module
(HSM) or a secure enclave like AWS KMS or Google Cloud HSM.

---

## How Autonomous Signing Works
```
Agent decides to BUY
        ↓
dApp layer runs safety checks
        ↓
Transaction is built with SystemProgram.transfer()
        ↓
Keypair signs the transaction locally
        ↓
Signed transaction is sent to Solana devnet RPC
        ↓
Network confirms and returns a signature hash
        ↓
Result recorded in tx-history.json
```

No human approves any step in this flow.

---

## Safety System

Three checks run before every transaction:

1. Balance check — enough SOL to cover the trade?
2. Size check — is the amount less than 50% of balance?
3. Reserve check — will 0.05 SOL remain for future fees?

If any check fails the transaction is blocked and recorded as FAILED.
This prevents the agent from draining its own wallet.

---

## Decision Engine

The agent uses rule-based logic with clear conditions:

- Price below $100 signals a buying opportunity
- Price above $200 signals a profit-taking opportunity  
- Every 3rd cycle executes a scheduled transaction
- Low balance always overrides everything else

This can be extended with a weighted scoring system or an LLM
for more sophisticated decision-making.

---

## Scalability

Multiple agents can run independently because:

- Each agent creates its own wallet file
- Each agent has its own memory file
- The WebSocket server can broadcast for N agents
- No shared state between agent instances

To spawn multiple agents just create multiple wallet files and
run multiple agent instances pointing to different wallet files.

---

## Devnet vs Mainnet

This prototype runs entirely on Solana devnet:
- All SOL is fake test SOL
- All transactions are real but have no monetary value
- The RPC endpoint just needs to be changed to mainnet-beta
  for production deployment

---

## What I Would Add Next

- LLM integration (Claude API) for smarter decisions
- Real Jupiter DEX swap instructions for actual token swaps
- SPL token support for holding USDC and other tokens
- Hardware key storage using a Ledger or HSM
- Multi-agent coordination via a shared message bus
