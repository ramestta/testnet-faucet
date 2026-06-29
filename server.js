// Ramestta Testnet Faucet — minimal, single-file
const express = require('express');
const path = require('path');
const fs = require('fs');
const { ethers } = require('ethers');

require('dotenv').config({ path: path.join(__dirname, '.env') });

const RPC_URL    = process.env.RPC_URL    || 'http://127.0.0.1:8545';
const DEPLOYER   = process.env.DEPLOYER_KEY;
const AMOUNT     = process.env.AMOUNT     || '10';   // RAMA per claim
const COOLDOWN_H = parseInt(process.env.COOLDOWN_HOURS || '24', 10);
const PORT       = parseInt(process.env.PORT || '3001', 10);
const CHAIN_ID   = parseInt(process.env.CHAIN_ID || '1371', 10);

if (!DEPLOYER) { console.error('ERROR: DEPLOYER_KEY not set'); process.exit(1); }

const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.set('trust proxy', true);

const provider = new ethers.providers.JsonRpcProvider(RPC_URL, CHAIN_ID);
const wallet = new ethers.Wallet(DEPLOYER, provider);

// On-disk claim ledger (address -> timestamp + IP -> timestamp)
const LEDGER = path.join(__dirname, 'claims.json');
function loadLedger() { try { return JSON.parse(fs.readFileSync(LEDGER, 'utf8')); } catch (_) { return { byAddr: {}, byIp: {} }; } }
function saveLedger(l) { fs.writeFileSync(LEDGER, JSON.stringify(l), 'utf8'); }
function cooldownMs() { return COOLDOWN_H * 3600 * 1000; }

// Serve index
app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'index.html')));

// Status endpoint
app.get('/status', async (req, res) => {
  try {
    const bal = await provider.getBalance(wallet.address);
    res.json({
      ok: true,
      faucet: wallet.address,
      balance: ethers.utils.formatEther(bal) + ' RAMA',
      amount_per_claim: AMOUNT + ' RAMA',
      cooldown_hours: COOLDOWN_H,
      chain_id: CHAIN_ID
    });
  } catch (e) { res.status(500).json({ ok: false, error: e.message }); }
});

// Claim endpoint
app.post('/claim', async (req, res) => {
  const addr = (req.body.address || '').trim();
  const ip = req.ip || 'unknown';

  if (!ethers.utils.isAddress(addr)) return res.status(400).json({ ok: false, error: 'invalid address' });

  const ledger = loadLedger();
  const now = Date.now();
  const lastAddr = ledger.byAddr[addr.toLowerCase()] || 0;
  const lastIp = ledger.byIp[ip] || 0;
  const cd = cooldownMs();

  if (now - lastAddr < cd) {
    const wait = Math.ceil((cd - (now - lastAddr)) / 60000);
    return res.status(429).json({ ok: false, error: `address cooldown: try again in ${wait} min` });
  }
  if (now - lastIp < cd) {
    const wait = Math.ceil((cd - (now - lastIp)) / 60000);
    return res.status(429).json({ ok: false, error: `ip cooldown: try again in ${wait} min` });
  }

  try {
    const tx = await wallet.sendTransaction({
      to: addr,
      value: ethers.utils.parseEther(AMOUNT),
      gasLimit: 21000
    });
    ledger.byAddr[addr.toLowerCase()] = now;
    ledger.byIp[ip] = now;
    saveLedger(ledger);
    console.log(`[claim] ${addr} ${AMOUNT} RAMA tx=${tx.hash} ip=${ip}`);
    res.json({ ok: true, tx_hash: tx.hash, amount: AMOUNT + ' RAMA' });
  } catch (e) {
    console.error(`[claim-fail] ${addr} ip=${ip} err=${e.message}`);
    res.status(500).json({ ok: false, error: e.message });
  }
});

app.listen(PORT, '127.0.0.1', () => {
  console.log(`Ramestta Testnet Faucet listening on 127.0.0.1:${PORT}`);
  console.log(`  faucet wallet:  ${wallet.address}`);
  console.log(`  rpc:            ${RPC_URL}`);
  console.log(`  amount/claim:   ${AMOUNT} RAMA`);
  console.log(`  cooldown:       ${COOLDOWN_H}h per address & IP`);
});
