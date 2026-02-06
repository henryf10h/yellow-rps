import {
  AuthChallengeResponse,
  createAuthRequestMessage,
  createEIP712AuthMessageSigner,
  createAuthVerifyMessage,
  RPCResponse,
  RPCMethod,
} from '@erc7824/nitrolite';
import { Client } from 'yellow-ts';
import { createWalletClient, http, type WalletClient } from 'viem';
import { base } from 'viem/chains';
import { generateSessionKey, type SessionKey } from './utils';
import { AUTH_SCOPE, APP_NAME, SESSION_DURATION, GAME_ASSET } from './config';

/**
 * Authenticate a wallet with Yellow Network.
 * Returns the session key (address + privateKey) for signing subsequent messages.
 *
 * Follows the tutorial's pattern: register listener -> send auth request ->
 * listener handles challenge -> verify completes.
 */
export async function authenticateWallet(
  client: Client,
  walletAccount: WalletClient,
): Promise<SessionKey> {
  const address = walletAccount.account?.address as `0x${string}`;
  console.log(`  Authenticating wallet: ${address}`);

  const sessionKey = generateSessionKey();
  const sessionExpireTimestamp = String(Math.floor(Date.now() / 1000) + SESSION_DURATION);

  const customWalletClient = createWalletClient({
    account: walletAccount.account,
    chain: base,
    transport: http(),
  });

  // Create authentication request message
  const authMessage = await createAuthRequestMessage({
    address,
    session_key: sessionKey.address,
    application: APP_NAME,
    allowances: [{ asset: GAME_ASSET, amount: '1' }],
    expires_at: BigInt(sessionExpireTimestamp),
    scope: AUTH_SCOPE,
  });

  // Wait for the auth flow to complete (challenge -> verify)
  const authComplete = new Promise<void>((resolve, reject) => {
    const timeout = setTimeout(() => {
      unsubscribe();
      reject(new Error('Auth timeout after 30s'));
    }, 30000);

    const unsubscribe = client.listen(async (message: RPCResponse) => {
      if (message.method === RPCMethod.AuthChallenge) {
        try {
          const authParams = {
            scope: AUTH_SCOPE,
            application: address,
            participant: sessionKey.address,
            expire: sessionExpireTimestamp,
            allowances: [{ asset: GAME_ASSET, amount: '1' }],
            session_key: sessionKey.address,
            expires_at: BigInt(sessionExpireTimestamp),
          };

          const eip712Signer = createEIP712AuthMessageSigner(
            customWalletClient,
            authParams,
            { name: APP_NAME },
          );

          const authVerifyMessage = await createAuthVerifyMessage(eip712Signer, message as AuthChallengeResponse);
          await client.sendMessage(authVerifyMessage);
        } catch (err) {
          clearTimeout(timeout);
          unsubscribe();
          reject(err);
        }
      }

      if (message.method === RPCMethod.AuthVerify) {
        clearTimeout(timeout);
        unsubscribe();
        resolve();
      }

      if (message.method === RPCMethod.Error) {
        clearTimeout(timeout);
        unsubscribe();
        reject(new Error(`Auth error: ${JSON.stringify((message as any).params)}`));
      }
    });
  });

  // Send auth request — the listener above will handle the challenge response
  await client.sendMessage(authMessage);

  // Wait for the full auth flow to complete
  await authComplete;
  console.log(`  Authenticated: ${address}`);

  return sessionKey;
}
