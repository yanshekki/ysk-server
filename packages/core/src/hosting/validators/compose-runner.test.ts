import { mkdtempSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  applyComposeLimits,
  applyComposeTimezone,
  composeProjectName,
  composePsInfoFromStates,
  composePsInfoFromStdout,
  composePsStatesFromStdout,
  hostTimezoneName,
  prepareValidatorDataDir,
  restartCountFromStatus,
  validateValidatorComposeSafety,
  validatorIdFromContainerName,
} from './compose-runner.js';

describe('composePsStatesFromStdout', () => {
  it('parses a compose v2.29 JSON array without wrapping it again', () => {
    const stdout = JSON.stringify([
      { Name: 'yskval-eth-sepolia-1-el-1', State: 'running', Status: 'Up 2 seconds' },
      { Name: 'yskval-eth-sepolia-1-cl-1', State: 'running', Status: 'Up 1 second' },
    ]);
    expect(composePsStatesFromStdout(stdout)).toEqual(['running', 'running']);
  });

  it('parses NDJSON / single object', () => {
    expect(composePsStatesFromStdout('{"State":"running"}\n{"State":"running"}')).toEqual([
      'running',
      'running',
    ]);
    expect(composePsStatesFromStdout('{"State":"running"}')).toEqual(['running']);
  });

  it('prefers Status Exited over a stale State', () => {
    expect(
      composePsStatesFromStdout(
        JSON.stringify([{ State: 'running', Status: 'Exited (1) 1 second ago' }]),
      ),
    ).toEqual(['exited']);
  });
});

describe('composePsInfoFromStates', () => {
  it('treats Created-only as created, not running or stopped', () => {
    expect(composePsInfoFromStates(['created'], true)).toEqual({
      running: false,
      restarting: false,
      exited: false,
      created: true,
      missing: false,
      restartCount: null,
      exitCode: null,
    });
  });

  it('treats no rows and no ids as missing', () => {
    expect(composePsInfoFromStates([], false).missing).toBe(true);
    expect(composePsInfoFromStates([], false).running).toBe(false);
  });

  it('treats restarting as restarting not running', () => {
    const info = composePsInfoFromStates(['restarting'], true);
    expect(info.restarting).toBe(true);
    expect(info.running).toBe(false);
  });

  it('reads restart count from Status', () => {
    expect(restartCountFromStatus('Restarting (1) 3 seconds ago')).toBe(1);
    expect(
      composePsInfoFromStdout(
        JSON.stringify([{ State: 'restarting', Status: 'Restarting (2) 3 seconds ago' }]),
      ),
    ).toMatchObject({ restarting: true, running: false, restartCount: 2 });
  });

  it('reads non-zero ExitCode including OOM 137', () => {
    expect(
      composePsInfoFromStdout(
        JSON.stringify([
          { State: 'exited', Status: 'Exited (137) 1 second ago', ExitCode: 137 },
        ]),
      ),
    ).toMatchObject({ exited: true, running: false, exitCode: 137 });
  });
});

describe('validatorIdFromContainerName', () => {
  it('matches compose project prefix and does not collapse 1 vs 10', () => {
    const ids = ['eth-hoodi-1', 'eth-hoodi-10', 'avax-fuji-1'];
    expect(validatorIdFromContainerName('yskval-eth-hoodi-1-el-1', ids)).toBe('eth-hoodi-1');
    expect(validatorIdFromContainerName('/yskval-eth-hoodi-10-cl-1', ids)).toBe('eth-hoodi-10');
    expect(validatorIdFromContainerName('yskval-avax-fuji-1-node-1', ids)).toBe('avax-fuji-1');
    expect(validatorIdFromContainerName('other', ids)).toBeNull();
    expect(composeProjectName('avax-fuji-1')).toBe('yskval-avax-fuji-1');
  });
});

describe('applyComposeTimezone', () => {
  it('injects TZ after restart so container logs follow the host zone', () => {
    const y = applyComposeTimezone(
      'services:\n  node:\n    restart: unless-stopped\n    volumes:\n      - /data:/data\n',
      'Asia/Hong_Kong',
    );
    expect(y).toContain('environment:');
    expect(y).toContain('TZ: Asia/Hong_Kong');
    expect(hostTimezoneName()).toMatch(/^[A-Za-z0-9/_+-]+$/);
  });
});

describe('validator compose security and directory hardening', () => {
  it('blocks privileged, host namespace, docker.sock, and arbitrary host bind mounts (VAL-SEC-01)', () => {
    const inst = { id: 'eth-hoodi-1', dataPath: '/var/lib/ysk-server/validators/eth-hoodi-1/data' };
    expect(
      validateValidatorComposeSafety(
        '# ysk-server validators\nservices:\n  node:\n    image: x\n    privileged: true\n',
        inst,
      ),
    ).toMatch(/privileged/i);
    expect(
      validateValidatorComposeSafety(
        '# ysk-server validators\nservices:\n  node:\n    image: x\n    network_mode: host\n',
        inst,
      ),
    ).toMatch(/host namespace/i);
    expect(
      validateValidatorComposeSafety(
        '# ysk-server validators\nservices:\n  node:\n    image: x\n    volumes:\n      - "/var/run/docker.sock:/var/run/docker.sock"\n',
        inst,
      ),
    ).toMatch(/docker\.sock/i);
    expect(
      validateValidatorComposeSafety(
        '# ysk-server validators\nservices:\n  node:\n    image: x\n    volumes:\n      - "/:/host"\n',
        inst,
      ),
    ).toMatch(/outside validator directory/i);
    expect(
      validateValidatorComposeSafety(
        '# ysk-server validators\nservices:\n  node:\n    image: x\n    volumes:\n      - "/var/lib/ysk-server/validators/eth-hoodi-1/data:/data"\n      - "/etc/localtime:/etc/localtime:ro"\n',
        inst,
      ),
    ).toBeNull();
  });

  it('locks instance parent dir to 0700 and custom external dir to 0750, never 0777 (VAL-SEC-02)', () => {
    const root = mkdtempSync(join(tmpdir(), 'ysk-val-perm-'));
    try {
      const managedData = join(root, 'validators', 'sol-testnet-1', 'data');
      prepareValidatorDataDir(managedData);
      expect(statSync(join(root, 'validators')).mode & 0o777).toBe(0o700);
      expect(statSync(join(root, 'validators', 'sol-testnet-1')).mode & 0o777).toBe(0o700);

      const customData = join(root, 'nvme-sol');
      prepareValidatorDataDir(customData);
      expect(statSync(customData).mode & 0o777).toBe(0o750);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it('splits total memory across Ethereum el + cl instead of doubling (VAL-BUG-03)', () => {
    const dual = applyComposeLimits(
      'services:\n  el:\n    restart: unless-stopped\n  cl:\n    restart: unless-stopped\n',
      { memory: '20g' },
    );
    expect(dual).toContain('mem_limit: 13g');
    expect(dual).toContain('mem_limit: 7g');
  });
});
