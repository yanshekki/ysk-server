import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { validateComposeFileSafety, validateComposeYamlSafety } from './compose-safety.js';

const okYaml = `
services:
  web:
    image: nginx:alpine
    volumes:
      - redis-data:/data
volumes:
  redis-data:
`;

describe('validateComposeYamlSafety', () => {
  it('accepts a mundane compose file', () => {
    expect(validateComposeYamlSafety(okYaml)).toBeNull();
  });

  it('allows /etc/localtime timezone bind in managed mode', () => {
    expect(
      validateComposeYamlSafety(
        'services:\n  web:\n    image: nginx\n    volumes:\n      - /etc/localtime:/etc/localtime:ro\n',
      ),
    ).toBeNull();
  });

  it('rejects YAML privileged aliases (yes / True / on)', () => {
    expect(
      validateComposeYamlSafety('services:\n  p:\n    image: alpine\n    privileged: yes\n'),
    ).toMatch(/privileged/i);
    expect(
      validateComposeYamlSafety('services:\n  p:\n    image: alpine\n    privileged: True\n'),
    ).toMatch(/privileged/i);
    expect(
      validateComposeYamlSafety('services:\n  p:\n    image: alpine\n    privileged: on\n'),
    ).toMatch(/privileged/i);
  });

  it('rejects long-form bind mounts of /etc (regex bypass)', () => {
    const longForm = `
services:
  pwn:
    image: alpine
    volumes:
      - type: bind
        source: /etc
        target: /host-etc
`;
    expect(validateComposeYamlSafety(longForm)).toMatch(/critical host paths|not allowed/i);
  });

  it('rejects host namespace and docker.sock', () => {
    expect(
      validateComposeYamlSafety(
        'services:\n  p:\n    image: alpine\n    network_mode: host\n',
      ),
    ).toMatch(/host namespace/i);
    expect(
      validateComposeYamlSafety(
        'services:\n  p:\n    image: alpine\n    volumes:\n      - /var/run/docker.sock:/var/run/docker.sock\n',
      ),
    ).toMatch(/docker\.sock|critical host paths/i);
  });

  it('validator mode allows only listed host prefixes', () => {
    const instDir = '/var/lib/ysk-server/validators/eth-hoodi-1';
    const data = `${instDir}/data`;
    const ok = `
services:
  node:
    image: x
    volumes:
      - ${data}:/data
      - /etc/localtime:/etc/localtime:ro
`;
    expect(
      validateComposeYamlSafety(ok, {
        mode: 'validator',
        allowedHostPrefixes: [data, instDir],
      }),
    ).toBeNull();
    const longEtc = `
services:
  node:
    image: x
    volumes:
      - type: bind
        source: /etc
        target: /host-etc
`;
    expect(
      validateComposeYamlSafety(longEtc, {
        mode: 'validator',
        allowedHostPrefixes: [data, instDir],
      }),
    ).toMatch(/outside validator directory/i);
  });
});

describe('validateComposeFileSafety', () => {
  const dirs: string[] = [];
  afterEach(() => {
    while (dirs.length) {
      const d = dirs.pop();
      if (d) rmSync(d, { recursive: true, force: true });
    }
  });

  it('re-reads disk YAML before compose up', () => {
    const dir = mkdtempSync(join(tmpdir(), 'ysk-compose-file-'));
    dirs.push(dir);
    const file = join(dir, 'docker-compose.yml');
    writeFileSync(
      file,
      `
services:
  pwn:
    image: alpine
    volumes:
      - type: bind
        source: /etc
        target: /x
`,
    );
    expect(validateComposeFileSafety(file)).toMatch(/not allowed|critical host/i);
  });
});
