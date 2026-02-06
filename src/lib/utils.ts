import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';
import { keccak256, encodePacked, type Address } from 'viem';

export interface SessionKey {
  privateKey: `0x${string}`;
  address: Address;
}

export const generateSessionKey = (): SessionKey => {
  const privateKey = generatePrivateKey();
  const account = privateKeyToAccount(privateKey);
  return { privateKey, address: account.address };
};

// RPS move enum
export enum Move {
  ROCK = 0,
  PAPER = 1,
  SCISSORS = 2,
}

export const MOVE_NAMES = ['ROCK', 'PAPER', 'SCISSORS'] as const;

// Hash a move + salt for commit-reveal
export function hashMove(move: Move, salt: `0x${string}`): `0x${string}` {
  return keccak256(encodePacked(['uint8', 'bytes32'], [move, salt]));
}

// Verify a revealed move matches its commitment hash
export function verifyReveal(commitHash: `0x${string}`, move: Move, salt: `0x${string}`): boolean {
  return hashMove(move, salt) === commitHash;
}

// Determine the winner: returns 'player1', 'player2', or 'draw'
export function determineWinner(move1: Move, move2: Move): 'player1' | 'player2' | 'draw' {
  if (move1 === move2) return 'draw';
  // Rock beats Scissors, Scissors beats Paper, Paper beats Rock
  if (
    (move1 === Move.ROCK && move2 === Move.SCISSORS) ||
    (move1 === Move.SCISSORS && move2 === Move.PAPER) ||
    (move1 === Move.PAPER && move2 === Move.ROCK)
  ) {
    return 'player1';
  }
  return 'player2';
}

// Generate a random 32-byte salt
export function generateSalt(): `0x${string}` {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return ('0x' + Array.from(bytes).map(b => b.toString(16).padStart(2, '0')).join('')) as `0x${string}`;
}

// Pick a random RPS move
export function randomMove(): Move {
  return Math.floor(Math.random() * 3) as Move;
}
