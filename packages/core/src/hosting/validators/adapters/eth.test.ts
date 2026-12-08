import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildEthComposeYaml, parseEthPeerCount, parseEthSyncing } from './eth.js';
import { ETH_CHECKPOINT } from './eth-clients.js';
import {
  avaxCChainConfig,
  buildAvaxComposeYaml,
  ensureAvaxChainConfig,
  parseAvaxHealth,
  probeAvaxStakingIdentity,
} from './avax.js';
import type { ValidatorInstanceDto } from 'ysk-server-shared';

const ethSpec = {
  id: 'eth-hoodi-1',
  chain: 'eth',
  network: 'hoodi',
  profile: 'minimal',
  slug: '1',
  dataPath: '/var/lib/ysk/validators/eth-hoodi-1/data',
  rpcHost: '127.0.0.1',
  upgradePolicy: 'notify',
  desiredState: 'stopped',
  createdAt: '',
  updatedAt: '',
  clients: {
    el: { id: 'reth', image: 'ghcr.io/paradigmxyz/reth', tag: 'v1.4.8' },
    cl: { id: 'lighthouse', image: 'sigp/lighthouse', tag: 'v8.2.2' },
  },
  ports: { rpc: 8545, p2p: 30303, p2pCl: 9000, beacon: 5052 },
} as ValidatorInstanceDto;

describe('eth adapter', () => {
  it('writes reth + lighthouse compose with localhost rpc', () => {
    const y = buildEthComposeYaml(ethSpec);
    expect(y).toContain('reth');
    expect(y).toContain('lighthouse');
    expect(y).toContain('--chain');
    expect(y).toContain('hoodi');
    expect(y).toContain('127.0.0.1:8545:8545');
    expect(y).toContain('--http.api');
    expect(y).toContain('eth,net,web3');
    expect(y).not.toContain('eth,net,web3,engine');
    expect(y).toContain('jwt.hex');
    expect(y).not.toMatch(/mnemonic|private.?key/i);
    expect(y).not.toContain('--disable-deposit-contract-sync');
    expect(y).toContain('hoodi.beaconstate.ethstaker.cc');
    expect(y).toContain('v8.2.2');
    expect(y).not.toContain('checkpoint-sync.hoodi.ethpandaops.io');
    expect(y).not.toContain('hoodi.beaconstate.info');
    expect(ETH_CHECKPOINT.hoodi).toContain('hoodi.beaconstate.ethstaker.cc');
    expect(y).not.toMatch(/":\//);
    expect(y).toContain('"/var/lib/ysk/validators/eth-hoodi-1/data/reth:/data/reth"');
    expect(y).toContain('"/var/lib/ysk/validators/eth-hoodi-1/jwt.hex:/jwt/jwt.hex:ro"');
    expect(y).toContain('30303/tcp');
    expect(y).toContain('30303/udp');
    expect(y).toContain('9000/udp');
    expect(y).toContain('publicip');
    expect(y).toContain('--discovery-port');
  });

  it('nimbus uses --el and --external-beacon-api-url, not removed trustedNodeSync flags', () => {
    const y = buildEthComposeYaml({
      ...ethSpec,
      clients: {
        el: { id: 'reth', image: 'ghcr.io/paradigmxyz/reth', tag: 'v1.4.8' },
        cl: { id: 'nimbus', image: 'statusim/nimbus-eth2', tag: 'multiarch-v25.4.1' },
      },
    });
    expect(y).toContain('--el=http://el:8551');
    expect(y).toContain('--external-beacon-api-url=');
    expect(y).not.toContain('--web3-url=');
    expect(y).not.toContain('--trusted-node-url=');
  });

  it('covers EL×CL combinations with jwt and localhost rpc', () => {
    const els = [
      { id: 'reth', image: 'ghcr.io/paradigmxyz/reth', tag: 'v1.4.8' },
      { id: 'geth', image: 'ethereum/client-go', tag: 'v1.15.11' },
      { id: 'nethermind', image: 'nethermind/nethermind', tag: '1.31.11' },
    ];
    const cls = [
      { id: 'lighthouse', image: 'sigp/lighthouse', tag: 'v8.2.2' },
      { id: 'prysm', image: 'gcr.io/prysmaticlabs/prysm/beacon-chain', tag: 'v6.0.4' },
      { id: 'teku', image: 'consensys/teku', tag: '25.4.1' },
      { id: 'nimbus', image: 'statusim/nimbus-eth2', tag: 'multiarch-v25.4.1' },
    ];
    let n = 0;
    for (const el of els) {
      for (const cl of cls) {
        const y = buildEthComposeYaml({ ...ethSpec, clients: { el, cl } });
        expect(y).toContain(el.image);
        expect(y).toContain(cl.image);
        expect(y).toContain('127.0.0.1:8545:8545');
        expect(y).toContain('30303/udp');
        expect(y).toContain('9000/udp');
        expect(y).toContain('jwt.hex');
        expect(y).not.toMatch(/mnemonic|private.?key|keystore/i);
        expect(y).not.toMatch(/":\//);
        n += 1;
      }
    }
    expect(n).toBe(12);
  });

  it('parses eth_syncing and peer count', () => {
    expect(parseEthSyncing({ result: false })).toEqual({ syncing: false, progress: 1 });
    expect(parseEthSyncing({ result: { currentBlock: '0xa', highestBlock: '0x14' } }).progress).toBe(
      0.5,
    );
    expect(parseEthPeerCount({ result: '0x10' })).toBe(16);
  });
});

describe('avax adapter', () => {
  it('enables state-sync and binds rpc localhost', () => {
    const y = buildAvaxComposeYaml({
      ...ethSpec,
      id: 'avax-fuji-1',
      chain: 'avax',
      network: 'fuji',
      clients: {
        node: { id: 'avalanchego', image: 'avaplatform/avalanchego', tag: 'v1.14.1' },
      },
      ports: { rpc: 9650, p2p: 9651 },
    });
    expect(y).toContain('avalanchego');
    expect(y).toContain('entrypoint: ["/avalanchego/build/avalanchego"]');
    expect(y).not.toMatch(/command:\n\s+- avalanchego\n/);
    expect(y).toContain('--network-id=fuji');
    expect(y).toContain('fuji');
    expect(y).toContain('--public-ip-resolution-service=ifconfigMe');
    expect(y).toContain('0.0.0.0:9651:9651/tcp');
    expect(y).toContain('--chain-config-dir=/data/configs/chains');
    expect(y).not.toContain('--state-sync-enabled');
    expect(avaxCChainConfig(true)).toContain('"state-sync-enabled": true');
    expect(y).toContain('127.0.0.1:9650:9650');
    expect(parseAvaxHealth({ healthy: true }).healthy).toBe(true);
    expect(parseAvaxHealth({ healthy: true }).lastError).toBeNull();
    expect(
      parseAvaxHealth({
        healthy: false,
        checks: {
          network: {
            error: 'network layer is unhealthy reason: not connected to a minimum of 1 peer(s) only 0',
            message: { connectedPeers: 0 },
          },
        },
      }).lastError,
    ).toMatch(/not connected to a minimum of 1 peer/i);
    expect(
      parseAvaxHealth({
        healthy: false,
        checks: { network: { message: { connectedPeers: 0 } } },
      }).peers,
    ).toBe(0);
  });

  it('writes C-Chain state-sync into config.json', () => {
    const dir = mkdtempSync(join(tmpdir(), 'ysk-avax-cfg-'));
    ensureAvaxChainConfig(dir, true);
    expect(readFileSync(join(dir, 'configs', 'chains', 'C', 'config.json'), 'utf8')).toContain(
      '"state-sync-enabled": true',
    );
    rmSync(dir, { recursive: true, force: true });
  });

  it('reads NodeID and BLS proof from info.getNodeID', async () => {
    const fetchFn = (async () =>
      new Response(
        JSON.stringify({
          result: {
            nodeID: 'NodeID-abc',
            nodePOP: { publicKey: '0xpub', proofOfPossession: '0xpop' },
          },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      )) as unknown as typeof fetch;
    const ident = await probeAvaxStakingIdentity(
      {
        ...ethSpec,
        id: 'avax-fuji-1',
        chain: 'avax',
        network: 'fuji',
        ports: { rpc: 9650, p2p: 9651 },
      },
      fetchFn,
    );
    expect(ident).toEqual({
      nodeId: 'NodeID-abc',
      blsPublicKey: '0xpub',
      blsProofOfPossession: '0xpop',
    });
  });
});

describe('near + ada adapters', () => {
  it('NEAR downloads genesis and binds rpc localhost', async () => {
    const { buildNearComposeYaml, parseNearStatus } = await import('./near.js');
    const y = buildNearComposeYaml({
      ...ethSpec,
      id: 'near-testnet-1',
      chain: 'near',
      network: 'testnet',
      clients: {
        node: { id: 'neard', image: 'nearprotocol/nearcore', tag: '2.5.0' },
      },
      ports: { rpc: 3030, p2p: 24567 },
    });
    expect(y).toContain('neard');
    expect(y).toContain('--chain-id testnet');
    expect(y).toContain('mem_limit: 12g');
    expect(y).toContain('memswap_limit: 12g');
    expect(y).toContain('pids_limit: 4096');
    expect(y).toContain('127.0.0.1:3030:3030');
    expect(y).toContain('ifconfig.me');
    expect(y).toContain('public_addr');
    expect(y).toContain('$PUB:24567');
    expect(y).toContain('$$PUB');
    expect(y).toContain('$$(wget');
    expect(y).not.toMatch(/(^|[^$])\$PUB\b/);
    expect(y).not.toMatch(/mnemonic|private.?key/i);
    const remapped = buildNearComposeYaml({
      ...ethSpec,
      id: 'near-testnet-2',
      chain: 'near',
      network: 'testnet',
      clients: {
        node: { id: 'neard', image: 'nearprotocol/nearcore', tag: '2.5.0' },
      },
      ports: { rpc: 3031, p2p: 24568 },
    });
    expect(remapped).toContain('$PUB:24568');
    expect(remapped).toContain('0.0.0.0:24568:24567');
    expect(remapped).not.toContain('$PUB:24567');
    expect(parseNearStatus({ sync_info: { syncing: false }, version: { version: '2.5.0' }, peers: [1, 2] })).toEqual({
      syncProgress: 1,
      peers: 2,
      version: '2.5.0',
    });
  });

  it('Cardano is relay-first with NETWORK env', async () => {
    const { buildAdaComposeYaml, parseAdaMetrics } = await import('./ada.js');
    const y = buildAdaComposeYaml({
      ...ethSpec,
      id: 'ada-preview-1',
      chain: 'ada',
      network: 'preview',
      clients: {
        node: { id: 'cardano-node', image: 'ghcr.io/intersectmbo/cardano-node', tag: '11.0.1' },
      },
      ports: { p2p: 3001, metrics: 12798 },
    });
    expect(y).toContain('NETWORK: preview');
    expect(y).toContain('ghcr.io/intersectmbo/cardano-node:11.0.1');
    expect(y).not.toContain('inputoutput/cardano-node');
    expect(y).toContain('cardano-node');
    expect(y).toContain('127.0.0.1:12798:12798');
    expect(y).not.toMatch(/mnemonic|--shelley-kes-key|cold\.skey|CARDANO_BLOCK_PRODUCER|CARDANO_SHELLEY_/i);
    expect(
      parseAdaMetrics('cardano_node_metrics_connectedPeers_int 8\ncardano_node_metrics_slotNum_int 99\n'),
    ).toEqual({ peers: 8, syncProgress: 1 });
    const remapped = buildAdaComposeYaml({
      ...ethSpec,
      id: 'ada-preview-1',
      chain: 'ada',
      network: 'preview',
      clients: {
        node: { id: 'cardano-node', image: 'inputoutput/cardano-node', tag: '10.1.4' },
      },
      ports: { p2p: 3001, metrics: 12798 },
    });
    expect(remapped).toContain('ghcr.io/intersectmbo/cardano-node:11.1.3');
    expect(remapped).not.toContain('inputoutput/cardano-node');
    const rpcAda = buildAdaComposeYaml({
      ...ethSpec,
      id: 'ada-preview-rpc',
      chain: 'ada',
      network: 'preview',
      profile: 'rpc',
      clients: {
        node: { id: 'cardano-node', image: 'ghcr.io/intersectmbo/cardano-node', tag: '11.1.3' },
      },
      ports: { rpc: 1337, p2p: 3001, metrics: 12798 },
    });
    expect(rpcAda).toContain('cardanosolutions/ogmios:v7.0.0');
    expect(rpcAda).toContain('127.0.0.1:1337:1337');
    expect(rpcAda).toContain('/ipc/node.socket');
  });

  it('isolates custom ETH dataPath jwt.hex and enables WS + RPC APIs', () => {
    const custom1 = buildEthComposeYaml({
      ...ethSpec,
      id: 'eth-hoodi-a',
      profile: 'rpc',
      dataPath: '/mnt/nvme/eth-a',
    });
    const custom2 = buildEthComposeYaml({
      ...ethSpec,
      id: 'eth-hoodi-b',
      profile: 'rpc',
      dataPath: '/mnt/nvme/eth-b',
    });
    expect(custom1).toContain('"/mnt/nvme/eth-a/jwt.hex:/jwt/jwt.hex:ro"');
    expect(custom2).toContain('"/mnt/nvme/eth-b/jwt.hex:/jwt/jwt.hex:ro"');
    expect(custom1).toContain('127.0.0.1:8546:8546');
    expect(custom1).toContain('eth,net,web3,txpool,debug,trace,rpc');
  });
});
