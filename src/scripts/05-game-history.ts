/**
 * 05-game-history.ts — Query game history and app sessions
 *
 * After playing, inspect the audit trail: app sessions and RPC history.
 */

import {
  createECDSAMessageSigner,
  createGetAppSessionsMessageV2,
  createGetRPCHistoryMessage,
} from '@erc7824/nitrolite';
import { Client } from 'yellow-ts';
import { createWalletClient, http } from 'viem';
import { mnemonicToAccount } from 'viem/accounts';
import { base } from 'viem/chains';
import { WS_URL, getWallet1SeedPhrase } from '../lib/config';
import { authenticateWallet } from '../lib/auth';

async function main() {
  console.log('=== Game History & Audit Trail ===\n');

  const yellow = new Client({ url: WS_URL });
  await yellow.connect();
  console.log('Connected\n');

  // Authenticate wallet 1
  const wallet1 = createWalletClient({
    account: mnemonicToAccount(getWallet1SeedPhrase()),
    chain: base,
    transport: http(),
  });

  const p1Address = wallet1.account?.address as `0x${string}`;
  console.log('Authenticating...');
  const sessionKey = await authenticateWallet(yellow, wallet1);
  const signer = createECDSAMessageSigner(sessionKey.privateKey);

  // Query app sessions
  console.log('\n--- App Sessions ---');
  const sessionsMsg = createGetAppSessionsMessageV2(p1Address);
  const sessionsResp = await yellow.sendMessage(sessionsMsg);

  if (sessionsResp?.params?.appSessions) {
    const sessions = sessionsResp.params.appSessions;
    console.log(`Found ${sessions.length} session(s):\n`);
    for (const s of sessions) {
      console.log(`  Session: ${s.appSessionId}`);
      console.log(`    App:     ${s.application}`);
      console.log(`    Status:  ${s.status}`);
      console.log(`    Players: ${s.participants?.join(', ')}`);
      console.log(`    Created: ${s.createdAt}`);
      console.log('');
    }
  } else {
    console.log(JSON.stringify(sessionsResp, null, 2));
  }

  // Query RPC history
  console.log('--- RPC History ---');
  const historyMsg = await createGetRPCHistoryMessage(signer);
  const historyResp = await yellow.sendMessage(historyMsg);

  if (historyResp?.params?.history) {
    const entries = historyResp.params.history;
    console.log(`Found ${entries.length} RPC entries:\n`);
    for (const entry of entries.slice(-10)) {
      console.log(`  [${entry.id}] ${entry.method} from ${entry.sender?.slice(0, 10)}... @ ${entry.timestamp}`);
    }
  } else {
    console.log(JSON.stringify(historyResp, null, 2));
  }

  console.log('\nHistory query complete');
  process.exit(0);
}

main().catch((err) => {
  console.error('History query failed:', err.message || err);
  process.exit(1);
});
