/**
 * 04-rps-game.ts — THE MAIN SCRIPT: Full Rock-Paper-Scissors game
 *
 * Two players stake 0.01 USDC each, play RPS via commit-reveal,
 * winner takes the pot — all off-chain via Yellow app sessions.
 *
 * Flow:
 * 1. Connect + authenticate both wallets
 * 2. Create app session (both stake 0.01 USDC)
 * 3. Commit phase: both submit hash(move + salt)
 * 4. Reveal phase: both reveal move + salt, verify hashes
 * 5. Determine winner
 * 6. Settle: submit winning allocations
 * 7. Close session with both signatures
 * 8. Verify final balances
 */

import {
  createECDSAMessageSigner,
  createAppSessionMessage,
  createSubmitAppStateMessage,
  createCloseAppSessionMessage,
  createGetLedgerBalancesMessage,
  RPCProtocolVersion,
  type RPCAppDefinition,
  type RPCAppSessionAllocation,
  type RPCData,
} from '@erc7824/nitrolite';
import { Client } from 'yellow-ts';
import { createWalletClient, http } from 'viem';
import { mnemonicToAccount } from 'viem/accounts';
import { base } from 'viem/chains';
import {
  WS_URL,
  STAKE_AMOUNT,
  GAME_ASSET,
  getWallet1SeedPhrase,
  getWallet2SeedPhrase,
} from '../lib/config';
import { authenticateWallet } from '../lib/auth';
import {
  Move,
  MOVE_NAMES,
  hashMove,
  verifyReveal,
  determineWinner,
  generateSalt,
  randomMove,
} from '../lib/utils';

async function main() {
  console.log('╔══════════════════════════════════════╗');
  console.log('║     RPS BATTLE — Yellow Network      ║');
  console.log('║   Rock-Paper-Scissors with USDC      ║');
  console.log('╚══════════════════════════════════════╝\n');

  // ================================================================
  // STEP 1: Connect + Authenticate Both Players
  // ================================================================
  console.log('STEP 1: Setup — Connect & Authenticate\n');

  const yellow = new Client({ url: WS_URL });
  await yellow.connect();
  console.log('  Connected to Yellow Network\n');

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

  const p1Address = wallet1.account?.address as `0x${string}`;
  const p2Address = wallet2.account?.address as `0x${string}`;
  console.log(`  Player 1: ${p1Address}`);
  console.log(`  Player 2: ${p2Address}\n`);

  // Authenticate both players
  const sessionKey1 = await authenticateWallet(yellow, wallet1);
  const messageSigner1 = createECDSAMessageSigner(sessionKey1.privateKey);

  const sessionKey2 = await authenticateWallet(yellow, wallet2);
  const messageSigner2 = createECDSAMessageSigner(sessionKey2.privateKey);

  console.log('\n  Both players authenticated\n');

  // ================================================================
  // STEP 2: Create Game Session (both stake 0.01 USDC)
  // ================================================================
  console.log('STEP 2: Create Game Session\n');

  const appDefinition: RPCAppDefinition = {
    protocol: RPCProtocolVersion.NitroRPC_0_4,
    participants: [p1Address, p2Address],
    weights: [50, 50],
    quorum: 100,
    challenge: 0,
    nonce: Date.now(),
    application: 'rps-battle',
  };

  const initialAllocations: RPCAppSessionAllocation[] = [
    { participant: p1Address, asset: GAME_ASSET, amount: STAKE_AMOUNT },
    { participant: p2Address, asset: GAME_ASSET, amount: STAKE_AMOUNT },
  ];

  console.log(`  Stake: ${STAKE_AMOUNT} ${GAME_ASSET} each (${Number(STAKE_AMOUNT) * 2} total pot)`);

  const sessionMessage = await createAppSessionMessage(messageSigner1, {
    definition: appDefinition,
    allocations: initialAllocations,
  });

  const sessionResponse = await yellow.sendMessage(sessionMessage);
  const appSessionId = sessionResponse?.params?.appSessionId;
  console.log(`  Game session created: ${appSessionId}\n`);

  // ================================================================
  // STEP 3: Commit Phase
  // ================================================================
  console.log('STEP 3: Commit Phase\n');

  // Player 1 picks move and commits
  const move1 = randomMove();
  const salt1 = generateSalt();
  const commitment1 = hashMove(move1, salt1);
  console.log(`  Player 1 committed: ${commitment1.slice(0, 18)}...`);

  // Player 2 picks move and commits
  const move2 = randomMove();
  const salt2 = generateSalt();
  const commitment2 = hashMove(move2, salt2);
  console.log(`  Player 2 committed: ${commitment2.slice(0, 18)}...`);

  console.log('  (Moves are hidden until reveal phase)\n');

  // ================================================================
  // STEP 4: Reveal Phase
  // ================================================================
  console.log('STEP 4: Reveal Phase\n');

  // Verify commitments match reveals
  const valid1 = verifyReveal(commitment1, move1, salt1);
  const valid2 = verifyReveal(commitment2, move2, salt2);

  if (!valid1 || !valid2) {
    console.error('  CHEATING DETECTED! Commitment verification failed.');
    process.exit(1);
  }

  console.log(`  Player 1 reveals: ${MOVE_NAMES[move1]} (verified)`);
  console.log(`  Player 2 reveals: ${MOVE_NAMES[move2]} (verified)\n`);

  // ================================================================
  // STEP 5: Determine Winner
  // ================================================================
  console.log('STEP 5: Determine Winner\n');

  const result = determineWinner(move1, move2);
  const totalPot = (Number(STAKE_AMOUNT) * 2).toFixed(2);

  let winnerLabel: string;
  let finalAllocations: RPCAppSessionAllocation[];

  if (result === 'player1') {
    winnerLabel = 'Player 1 WINS!';
    finalAllocations = [
      { participant: p1Address, asset: GAME_ASSET, amount: totalPot },
      { participant: p2Address, asset: GAME_ASSET, amount: '0.00' },
    ];
  } else if (result === 'player2') {
    winnerLabel = 'Player 2 WINS!';
    finalAllocations = [
      { participant: p1Address, asset: GAME_ASSET, amount: '0.00' },
      { participant: p2Address, asset: GAME_ASSET, amount: totalPot },
    ];
  } else {
    winnerLabel = "It's a DRAW!";
    finalAllocations = [
      { participant: p1Address, asset: GAME_ASSET, amount: STAKE_AMOUNT },
      { participant: p2Address, asset: GAME_ASSET, amount: STAKE_AMOUNT },
    ];
  }

  console.log(`  ${MOVE_NAMES[move1]} vs ${MOVE_NAMES[move2]} => ${winnerLabel}\n`);

  // ================================================================
  // STEP 6: Settle (Submit State)
  // ================================================================
  console.log('STEP 6: Settle — Submit Winning Allocations\n');

  const submitMsg = await createSubmitAppStateMessage(messageSigner1, {
    app_session_id: appSessionId,
    allocations: finalAllocations,
  });

  const submitResponse = await yellow.sendMessage(submitMsg);
  console.log('  State submitted:', submitResponse?.method || 'ok');

  console.log('  Allocations:');
  for (const alloc of finalAllocations) {
    const who = alloc.participant === p1Address ? 'Player 1' : 'Player 2';
    console.log(`    ${who}: ${alloc.amount} ${GAME_ASSET}`);
  }
  console.log('');

  // ================================================================
  // STEP 7: Close Session (Multi-Sig)
  // ================================================================
  console.log('STEP 7: Close Session (both players sign)\n');

  // Player 1 creates and signs close message
  const closeMessage = await createCloseAppSessionMessage(messageSigner1, {
    app_session_id: appSessionId,
    allocations: finalAllocations,
  });

  const closeMessageJson = JSON.parse(closeMessage);

  // Player 2 co-signs the close message
  const sig2 = await messageSigner2(closeMessageJson.req as RPCData);
  closeMessageJson.sig.push(sig2);

  // Send fully-signed close message
  const closeResponse = await yellow.sendMessage(JSON.stringify(closeMessageJson));
  console.log('  Session closed:', closeResponse?.method || 'ok');
  console.log(`  Game settled! ${winnerLabel}\n`);

  // ================================================================
  // STEP 8: Verify Final Balances
  // ================================================================
  console.log('STEP 8: Verify Final Balances\n');

  const bal1Msg = await createGetLedgerBalancesMessage(messageSigner1);
  const bal1 = await yellow.sendMessage(bal1Msg);
  console.log('  Player 1 balances:', JSON.stringify(bal1?.params, null, 2));

  const bal2Msg = await createGetLedgerBalancesMessage(messageSigner2);
  const bal2 = await yellow.sendMessage(bal2Msg);
  console.log('  Player 2 balances:', JSON.stringify(bal2?.params, null, 2));

  console.log('\n╔══════════════════════════════════════╗');
  console.log('║          GAME COMPLETE!              ║');
  console.log('╚══════════════════════════════════════╝');

  process.exit(0);
}

main().catch((err) => {
  console.error('\nGame failed:', err.message || err);
  process.exit(1);
});
