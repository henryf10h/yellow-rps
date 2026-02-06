/**
 * 02-discover.ts — Discover available chains, assets, and config on Yellow Network
 *
 * Calls the public (unsigned) RPC methods to dump the sandbox configuration.
 */

import {
  createGetConfigMessageV2,
  createGetAssetsMessageV2,
} from '@erc7824/nitrolite';
import { Client } from 'yellow-ts';
import { WS_URL } from '../lib/config';

async function main() {
  console.log('=== Yellow Network Discovery ===\n');

  const yellow = new Client({ url: WS_URL });
  await yellow.connect();
  console.log('Connected to', WS_URL);

  // Get network config
  console.log('\n--- Network Configuration ---');
  const configMsg = createGetConfigMessageV2();
  const configResponse = await yellow.sendMessage(configMsg);
  console.log(JSON.stringify(configResponse, null, 2));

  // Get available assets
  console.log('\n--- Available Assets ---');
  const assetsMsg = createGetAssetsMessageV2();
  const assetsResponse = await yellow.sendMessage(assetsMsg);

  if (assetsResponse?.params?.assets) {
    const assets = assetsResponse.params.assets;
    console.log(`\nFound ${assets.length} asset(s):\n`);
    console.log('  Symbol    | Chain ID | Decimals | Token Address');
    console.log('  ----------|----------|----------|--------------');
    for (const asset of assets) {
      console.log(
        `  ${String(asset.symbol).padEnd(10)}| ${String(asset.chainId).padEnd(9)}| ${String(asset.decimals).padEnd(9)}| ${asset.token}`
      );
    }
  } else {
    console.log(JSON.stringify(assetsResponse, null, 2));
  }

  console.log('\nDiscovery complete');
  process.exit(0);
}

main().catch((err) => {
  console.error('Discovery failed:', err.message || err);
  process.exit(1);
});
