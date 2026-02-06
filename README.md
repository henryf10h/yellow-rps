# RPS Battle — Rock-Paper-Scissors on Yellow Network

**Two players. Real stakes. Zero gas. Instant settlement.**

Welcome to the most over-engineered game of Rock-Paper-Scissors ever built — and we wouldn't have it any other way. This is our ETHGlobal hackathon project using Yellow Network's state channels (ERC-7824) to play RPS with actual money locked in an off-chain session. No Solidity was harmed in the making of this project.

## What Are We Actually Doing Here?

We're using **Yellow Network's App Sessions** (powered by the Nitrolite SDK) to create a peer-to-peer game where:

1. Both players lock up funds into a shared off-chain session
2. They play Rock-Paper-Scissors using a **commit-reveal scheme** (so nobody can cheat by seeing the other player's move first)
3. The winner's allocation is updated off-chain — instant, no gas
4. The session closes with both players' signatures, and funds go back to their Yellow ledger balances

The entire game — from session creation to settlement — happens in **seconds**, costs **zero gas** for the game moves, and uses real tokens locked in Yellow's custody contracts.

### Why This Is Cool

- **No smart contracts to write or deploy** — Yellow already has custody + adjudicator contracts on-chain
- **Moves are instant** — they're just signed messages over a WebSocket, not blockchain transactions
- **Commit-reveal means no cheating** — you commit a hash of your move before revealing, so neither player can peek
- **Real money movement** — the winner actually gets the loser's stake redistributed to their ledger balance
- **It's a full state channel lifecycle** — create session, update state, multi-sig close. This pattern works for any multi-party app (games, escrows, auctions, you name it)

## Important: Sandbox Details

We're running on **Yellow's sandbox** (`clearnet-sandbox.yellow.com`), NOT production. This has some important implications:

### The asset is `ytest.usd`, NOT `usdc`

The sandbox doesn't use real USDC. It uses a test token called **`ytest.usd`** deployed at:
```
0xDB9F293e3898c9E5536A3be1b0C56c89d2b32DEb
```

This token exists on all the sandbox's supported testnets (same address on each). If you see `ytest.usd` in the code or output, that's why — it's the sandbox equivalent of USDC.

### It runs on testnets, not mainnet Base

The sandbox supports these **testnet** chains:

| Chain | Chain ID | Network |
|-------|----------|---------|
| Base Sepolia | 84532 | `base_sepolia` |
| Ethereum Sepolia | 11155111 | `ethereum_sepolia` |
| Linea Sepolia | 59141 | `linea_sepolia` |
| Polygon Amoy | 80002 | `polygon_amoy` |
| XRPL EVM Testnet | 1449000 | `xrpl_evm_testnet` |

Production Yellow runs on **Base mainnet** with real USDC. The code is configured for sandbox by default — swap `WS_URL` to `wss://clearnet.yellow.com/ws` and `GAME_ASSET` to `usdc` for production.

### Both wallets need funds in their Yellow ledger

Before playing, both wallets need `ytest.usd` deposited into the Yellow custody contract on one of the supported testnets. If your balances show zero, the game session creation will fail because there's nothing to stake.

## Project Structure

```
yellow-rps/
  .env.example          # Template — copy to .env and fill in seed phrases
  package.json
  tsconfig.json
  src/
    lib/
      config.ts         # Endpoints, asset config, env var helpers
      auth.ts           # Wallet authentication (EIP-712 challenge-response)
      utils.ts          # Session keys, commit-reveal crypto, RPS logic
    scripts/
      01-connect.ts     # Ping the sandbox — verify your setup works
      02-discover.ts    # Dump all chains, assets, and config from sandbox
      03-check-balances.ts  # Show both wallets' ledger balances
      04-rps-game.ts    # THE MAIN EVENT — full RPS game
      05-game-history.ts    # Query past sessions and RPC history
```

## Setup

```bash
# Clone and install
git clone https://github.com/henryf10h/yellow-rps.git
cd yellow-rps
npm install

# Configure wallets
cp .env.example .env
# Edit .env and add your two wallet seed phrases
```

Your `.env` needs two wallet mnemonic seed phrases:
```
WALLET_1_SEED_PHRASE="your twelve word mnemonic phrase goes here like this example"
WALLET_2_SEED_PHRASE="another twelve word mnemonic for the second player wallet here"
```

## Running the Scripts

Run them in order — each one builds confidence that the next will work.

### Step 1: Test Connectivity
```bash
npx tsx src/scripts/01-connect.ts
```
Sends a ping to the Yellow sandbox and waits for a pong. If this works, your network is good.

**This script needs no `.env` — it's a public endpoint.**

### Step 2: Discover the Sandbox
```bash
npx tsx src/scripts/02-discover.ts
```
Fetches the sandbox configuration: which chains are supported, what assets exist, custody/adjudicator contract addresses. This is how we discovered the sandbox uses `ytest.usd` instead of `usdc`.

**Also needs no `.env` — these are public RPC calls.**

### Step 3: Check Balances
```bash
npx tsx src/scripts/03-check-balances.ts
```
Authenticates both wallets and queries their Yellow ledger balances.

**Will fail if:** `.env` is missing or seed phrases aren't set. Will show zero balances if wallets haven't deposited `ytest.usd` into Yellow's custody contract.

### Step 4: Play the Game!
```bash
npx tsx src/scripts/04-rps-game.ts
```

This is the main event. It runs the full game in one script:

1. **Connect** to Yellow sandbox via WebSocket
2. **Authenticate** both wallets (EIP-712 challenge-response flow)
3. **Create app session** — both players stake 0.01 `ytest.usd`
4. **Commit phase** — each player picks a random move, hashes it with a random salt
5. **Reveal phase** — moves are revealed and verified against commitments
6. **Determine winner** — standard RPS rules
7. **Settle** — submit the winning allocation to Yellow
8. **Close session** — both players co-sign the close message (100% quorum)
9. **Verify** — check final ledger balances

**Will fail if:**
- `.env` is missing or seed phrases aren't set
- Either wallet has insufficient `ytest.usd` balance (need at least 0.01 each)
- The sandbox is down (unlikely but it's a testnet)

**Both players run in the same process** — this is a hackathon demo. In production, each player would run their own client and exchange commitments via `createApplicationMessage` over the WebSocket.

### Step 5: Check History
```bash
npx tsx src/scripts/05-game-history.ts
```
Queries app sessions and RPC history to see the audit trail of your games.

**Will fail if:** `.env` is missing. May show empty results if no games have been played yet.

## The Game Flow in Detail

```
        Player 1                    Yellow Network                    Player 2
           |                             |                               |
           |---- auth_request ---------->|<---------- auth_request ------|
           |<--- auth_challenge ---------|--------- auth_challenge ----->|
           |---- auth_verify ----------->|<---------- auth_verify -------|
           |<--- authenticated ----------|---------- authenticated ----->|
           |                             |                               |
           |== create_app_session ======>|  (both stake 0.01 ytest.usd) |
           |<== session_id =============|                               |
           |                             |                               |
           |  commit = hash(ROCK + salt) |  commit = hash(PAPER + salt) |
           |                             |                               |
           |  reveal: ROCK + salt        |  reveal: PAPER + salt        |
           |  verify: hash matches       |  verify: hash matches        |
           |                             |                               |
           |  PAPER beats ROCK => Player 2 wins!                        |
           |                             |                               |
           |== submit_app_state ========>|  [P1: 0.00, P2: 0.02]       |
           |                             |                               |
           |== close_app_session =======>|  (signed by both players)    |
           |<== settled =================|========== settled ===========>|
           |                             |                               |
           |  Balance: -0.01            |  Balance: +0.01               |
```

## Tech Stack

- **TypeScript** — the whole thing, no Solidity
- **[@erc7824/nitrolite](https://github.com/erc7824/nitrolite)** — SDK for creating signed RPC messages (auth, sessions, state updates)
- **[yellow-ts](https://www.npmjs.com/package/yellow-ts)** — Yellow Network WebSocket client
- **[viem](https://viem.sh)** — Ethereum interactions, key derivation, hashing
- **EIP-712** — typed structured data signing for authentication
- **Commit-reveal** — cryptographic fairness for the game moves

## SDK Functions We Use

| Function | What It Does |
|----------|-------------|
| `createPingMessageV2()` | Health check — no auth needed |
| `createGetConfigMessageV2()` | Get network/chain config — no auth needed |
| `createGetAssetsMessageV2()` | List available assets — no auth needed |
| `createAuthRequestMessage()` | Start the auth handshake |
| `createEIP712AuthMessageSigner()` | Sign the auth challenge with your wallet |
| `createAuthVerifyMessage()` | Complete authentication |
| `createECDSAMessageSigner()` | Create a session key signer for RPC messages |
| `createGetLedgerBalancesMessage()` | Check your Yellow ledger balance |
| `createAppSessionMessage()` | Create a new app session with allocations |
| `createSubmitAppStateMessage()` | Update allocations (settle the game) |
| `createCloseAppSessionMessage()` | Close the session (requires all signatures) |
| `createGetAppSessionsMessageV2()` | Query past sessions |
| `createGetRPCHistoryMessage()` | Full RPC audit trail |

## Known Quirks

**tsc shows errors but the code is fine.** The `ox` package (a transitive dependency of `viem`) ships raw `.ts` source files instead of compiled `.js` + `.d.ts`. This causes `tsc` to report errors about `window`, `replaceAll`, and WebAuthn types that don't exist in Node. Our actual source code has zero type errors — you can verify with:
```bash
npx tsc --noEmit 2>&1 | grep "^src/"
# (should print nothing)
```
We use `tsx` to run scripts, which doesn't type-check, so this is purely cosmetic.

## ETHGlobal Hackathon — Yellow Network Track

Built for ETHGlobal using Yellow Network's ERC-7824 state channels. The key insight: **App Sessions are a general-purpose building block for any multi-party off-chain application.** We chose RPS because it's simple enough to build in a hackathon but demonstrates the full lifecycle — session creation, state updates, multi-party signatures, and settlement. The same pattern works for poker, auctions, escrows, or anything else where multiple parties need to agree on state changes without paying gas for every move.
