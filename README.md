# Ramestta Testnet Faucet

Minimal Express + ethers.js faucet for the Ramestta Pingaksha testnet (chain ID 1371).

**Public deployment:** https://testnet-faucet.ramascan.com

## Features

- Single-file ~120-line backend (`server.js`) — Express + ethers.js v5
- Advanced single-page UI (`index.html`) — Network config card with copy buttons, one-click Add to MetaMask (EIP-3085), live pool status, Hardhat snippet
- Per-address + per-IP cooldown (24h default)
- On-disk claim ledger (`claims.json`)

## Setup

```
npm install --omit=dev
cp .env.example .env   # edit with real values
node server.js
```

## API

- `GET /` → UI
- `GET /status` → JSON with faucet wallet, balance, claim amount, cooldown
- `POST /claim` `{"address":"0x..."}` → tx hash or error

## License GPL-3.0
