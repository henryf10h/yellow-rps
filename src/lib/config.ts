import { config } from 'dotenv';
config();

// Yellow Network sandbox WebSocket endpoint
export const WS_URL = process.env.WS_URL || 'wss://clearnet-sandbox.yellow.com/ws';

// Sandbox uses ytest.usd on testnets; production would use usdc on Base mainnet
export const GAME_ASSET = process.env.GAME_ASSET || 'ytest.usd';

// Token address (sandbox: ytest.usd, production: USDC on Base)
export const TOKEN_ADDRESS = process.env.TOKEN_ADDRESS || '0xDB9F293e3898c9E5536A3be1b0C56c89d2b32DEb';

// Auth configuration
export const AUTH_SCOPE = 'test.app';
export const APP_NAME = 'RPS Battle';
export const SESSION_DURATION = 3600; // 1 hour

// Game stake amount
export const STAKE_AMOUNT = '0.01';

export function getWallet1SeedPhrase(): string {
  const phrase = process.env.WALLET_1_SEED_PHRASE;
  if (!phrase) throw new Error('WALLET_1_SEED_PHRASE not set in .env');
  return phrase;
}

export function getWallet2SeedPhrase(): string {
  const phrase = process.env.WALLET_2_SEED_PHRASE;
  if (!phrase) throw new Error('WALLET_2_SEED_PHRASE not set in .env');
  return phrase;
}
