/**
 * 01-connect.ts — Verify connectivity to Yellow Network sandbox
 *
 * Connects via WebSocket, sends a ping, and confirms we get a response.
 */

import { createPingMessageV2, parseAnyRPCResponse } from '@erc7824/nitrolite';
import { Client } from 'yellow-ts';
import { WS_URL } from '../lib/config';

async function main() {
  console.log('=== Yellow Network Connectivity Test ===\n');
  console.log(`Endpoint: ${WS_URL}`);

  const yellow = new Client({ url: WS_URL });
  await yellow.connect();
  console.log('WebSocket connected');

  // Send ping
  const pingMessage = createPingMessageV2();
  console.log('Sending ping...');

  const response = await yellow.sendMessage(pingMessage);
  console.log('Pong received:', response);

  console.log('\nConnectivity test PASSED');
  process.exit(0);
}

main().catch((err) => {
  console.error('Connectivity test FAILED:', err.message || err);
  process.exit(1);
});
