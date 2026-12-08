import { describe, expect, it } from 'vitest';
import { buildSanitizedPtyEnv } from './pty-session.js';

describe('buildSanitizedPtyEnv (SEC-19)', () => {
  it('strips control-plane secrets from base process.env and keeps only safe terminal keys', () => {
    const fakeProcEnv: NodeJS.ProcessEnv = {
      PATH: '/usr/local/bin:/usr/bin:/bin',
      HOME: '/root',
      USER: 'root',
      LOGNAME: 'root',
      LANG: 'en_US.UTF-8',
      LC_ALL: 'en_US.UTF-8',
      TERM: 'xterm-256color',
      COLORTERM: 'truecolor',
      SHELL: '/bin/bash',
      YSK_ADMIN_PASSWORD: 'super-secret-bootstrap-password',
      YSK_SECRETS_KEY: '00112233445566778899aabbccddeeff',
      YSK_DATABASE_URL: 'postgres://ysk:secret@127.0.0.1:5432/ysk',
      AWS_SECRET_ACCESS_KEY: 'should-not-leak',
      OPENAI_API_KEY: 'sk-should-not-leak',
    };

    const env = buildSanitizedPtyEnv(
      {
        HOME: '/home/ysks_demo',
        USER: 'ysks_demo',
        LOGNAME: 'ysks_demo',
      },
      fakeProcEnv,
    );

    expect(env.HOME).toBe('/home/ysks_demo');
    expect(env.USER).toBe('ysks_demo');
    expect(env.PATH).toBe('/usr/local/bin:/usr/bin:/bin');
    expect(env.TERM).toBe('xterm-256color');
    expect(env.YSK_ADMIN_PASSWORD).toBeUndefined();
    expect(env.YSK_SECRETS_KEY).toBeUndefined();
    expect(env.YSK_DATABASE_URL).toBeUndefined();
    expect(env.AWS_SECRET_ACCESS_KEY).toBeUndefined();
    expect(env.OPENAI_API_KEY).toBeUndefined();
  });
});
