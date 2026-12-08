/**
 * Allocate host ports for a new validator instance.
 */
import type { ValidatorChainId } from 'ysk-server-shared';
import { parseSsListenHosts } from '../panel-tls.js';
import { listValidatorInstances } from './store.js';

const ETH_BASE = { rpc: 8545, ws: 8546, engine: 8551, p2p: 30303, p2pCl: 9000, beacon: 5052 };
const AVAX_BASE = { rpc: 9650, p2p: 9651 };
const NEAR_BASE = { rpc: 3030, p2p: 24567 };
const ADA_BASE = { rpc: 1337, p2p: 3001, metrics: 12798 };
const BTC_BASE = { rpc: 8332, p2p: 8333 };
const COSMOS_BASE = { rpc: 26657, p2p: 26656, rest: 1317, grpc: 9090 };
const SUI_BASE = { rpc: 9002, p2p: 8084 };
const APTOS_BASE = { rpc: 18080, p2p: 6180 };
const DOT_BASE = { rpc: 9933, p2p: 30333 };
const SOL_BASE = { rpc: 8899, ws: 8900, p2p: 8000 };
export const SOL_GOSSIP_PORT_SPAN = 21;

export function usedValidatorPorts(dataDir: string): Set<number> {
  const used = new Set<number>();
  for (const inst of listValidatorInstances(dataDir)) {
    for (const [key, n] of Object.entries(inst.ports ?? {})) {
      if (!Number.isInteger(n)) continue;
      used.add(n);
      if (inst.chain === 'sol' && key === 'p2p') {
        for (let offset = 1; offset < SOL_GOSSIP_PORT_SPAN; offset += 1) {
          used.add(n + offset);
        }
      }
    }
  }
  return used;
}

export function hostLoopbackPortTaken(ssOut: string, port: number): boolean {
  const hosts = parseSsListenHosts(ssOut, port);
  return hosts.some(
    (h) => h === '0.0.0.0' || h === '127.0.0.1' || h === '*' || h === '::' || h === '[::]',
  );
}

/** Host TCP listen ports from `ss -lnt` (skip well-known 1–1024). */
export function parseSsListenPortSet(ssOut: string): Set<number> {
  const out = new Set<number>();
  for (const line of String(ssOut ?? '').split('\n')) {
    const m = line.match(/:(\d+)\s/);
    if (!m) continue;
    const n = Number(m[1]);
    if (Number.isInteger(n) && n > 1024 && n <= 65535) out.add(n);
  }
  return out;
}

function nextFree(used: Set<number>, start: number): number {
  let n = start;
  while (used.has(n) || n < 1024 || n > 65535) n += 1;
  used.add(n);
  return n;
}

function nextFreeRange(used: Set<number>, start: number, span: number): number {
  let n = start;
  while (n < 1024 || n + span - 1 > 65535 || rangeOverlaps(used, n, span)) {
    n += 1;
  }
  for (let i = 0; i < span; i += 1) used.add(n + i);
  return n;
}

function rangeOverlaps(used: Set<number>, start: number, span: number): boolean {
  for (let i = 0; i < span; i += 1) {
    if (used.has(start + i)) return true;
  }
  return false;
}

export function allocateValidatorPorts(
  dataDir: string,
  chain: ValidatorChainId,
  extraUsed?: Iterable<number>,
): Record<string, number> {
  const used = usedValidatorPorts(dataDir);
  if (extraUsed) {
    for (const n of extraUsed) {
      if (Number.isInteger(n)) used.add(n);
    }
  }
  if (chain === 'avax') {
    return {
      rpc: nextFree(used, AVAX_BASE.rpc),
      p2p: nextFree(used, AVAX_BASE.p2p),
    };
  }
  if (chain === 'near') {
    return {
      rpc: nextFree(used, NEAR_BASE.rpc),
      p2p: nextFree(used, NEAR_BASE.p2p),
    };
  }
  if (chain === 'ada') {
    return {
      rpc: nextFree(used, ADA_BASE.rpc),
      p2p: nextFree(used, ADA_BASE.p2p),
      metrics: nextFree(used, ADA_BASE.metrics),
    };
  }
  if (chain === 'btc') {
    return { rpc: nextFree(used, BTC_BASE.rpc), p2p: nextFree(used, BTC_BASE.p2p) };
  }
  if (chain === 'cosmos') {
    return {
      rpc: nextFree(used, COSMOS_BASE.rpc),
      p2p: nextFree(used, COSMOS_BASE.p2p),
      rest: nextFree(used, COSMOS_BASE.rest),
      grpc: nextFree(used, COSMOS_BASE.grpc),
    };
  }
  if (chain === 'sui') {
    return { rpc: nextFree(used, SUI_BASE.rpc), p2p: nextFree(used, SUI_BASE.p2p) };
  }
  if (chain === 'aptos') {
    return { rpc: nextFree(used, APTOS_BASE.rpc), p2p: nextFree(used, APTOS_BASE.p2p) };
  }
  if (chain === 'dot') {
    return { rpc: nextFree(used, DOT_BASE.rpc), p2p: nextFree(used, DOT_BASE.p2p) };
  }
  if (chain === 'sol') {
    return {
      rpc: nextFree(used, SOL_BASE.rpc),
      ws: nextFree(used, SOL_BASE.ws),
      p2p: nextFreeRange(used, SOL_BASE.p2p, SOL_GOSSIP_PORT_SPAN),
    };
  }
  return {
    rpc: nextFree(used, ETH_BASE.rpc),
    ws: nextFree(used, ETH_BASE.ws),
    engine: nextFree(used, ETH_BASE.engine),
    p2p: nextFree(used, ETH_BASE.p2p),
    p2pCl: nextFree(used, ETH_BASE.p2pCl),
    beacon: nextFree(used, ETH_BASE.beacon),
  };
}
