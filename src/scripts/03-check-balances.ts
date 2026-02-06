/**
 * 03-check-balances.ts — Show both wallets' Yellow ledger balances
 *
 * Authenticates both wallets and queries their USDC balances.
 * Both wallets need funds before playing the RPS game.
 */

import {
  createECDSAMessageSigner,
  createGetLedgerBalancesMessage,
} from '@erc7824/nitrolite';
import { Client } from 'yellow-ts';
import { createWalletClient, http } from 'viem';
import { mnemonicToAccount } from 'viem/accounts';
import { base } from 'viem/chains';
import { WS_URL, getWallet1SeedPhrase, getWallet2SeedPhrase } from '../lib/config';
import { authenticateWallet } from '../lib/auth';

async function main() {
  console.log('=== Check Wallet Balances ===\n');

  const yellow = new Client({ url: WS_URL });
  await yellow.connect();
  console.log('Connected\n');

  // Set up wallets
  const wallet1 = createWalletClient({
    account: mnemonicToAccount(getWallet1SeedPhrase()),
    chain: base,
    transport: http(),
  });

  const wallet2 = createWalletClient({
    account: mnemonicToAccount(getWallet2SeedPhrase()),
    chain: base,
    transport: http(),
  });

  console.log('Player 1:', wallet1.account?.address);
  console.log('Player 2:', wallet2.account?.address);
  console.log('');

  // Authenticate wallet 1
  console.log('[Player 1] Authenticating...');
  const sessionKey1 = await authenticateWallet(yellow, wallet1);
  const signer1 = createECDSAMessageSigner(sessionKey1.privateKey);

  // Query Player 1 balances
  const balMsg1 = await createGetLedgerBalancesMessage(signer1);
  const balResp1 = await yellow.sendMessage(balMsg1);
  console.log('[Player 1] Balances:', JSON.stringify(balResp1?.params, null, 2));

  // Authenticate wallet 2
  console.log('\n[Player 2] Authenticating...');
  const sessionKey2 = await authenticateWallet(yellow, wallet2);
  const signer2 = createECDSAMessageSigner(sessionKey2.privateKey);

  // Query Player 2 balances
  const balMsg2 = await createGetLedgerBalancesMessage(signer2);
  const balResp2 = await yellow.sendMessage(balMsg2);
  console.log('[Player 2] Balances:', JSON.stringify(balResp2?.params, null, 2));

  console.log('\nBalance check complete');
  process.exit(0);
}

main().catch((err) => {
  console.error('Balance check failed:', err.message || err);
  process.exit(1);
});
