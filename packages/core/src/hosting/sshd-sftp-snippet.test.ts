import { describe, expect, it } from 'vitest';
import { buildSshdSftpSnippet } from './sshd-sftp-snippet.js';

describe('sshd sftp snippet', () => {
  it('matches ysk project users and forces internal-sftp', () => {
    const s = buildSshdSftpSnippet();
    expect(s).toContain('Match User ysks_*,ysk_*');
    expect(s).toContain('ForceCommand internal-sftp');
    expect(s).toContain('AuthorizedKeysFile .ssh/authorized_keys');
    expect(s).toContain('PasswordAuthentication no');
  });

  it('optional chroot requires root-owned chrootDirectory to avoid bad ownership or modes (OPS-17)', () => {
    const withoutRootBase = buildSshdSftpSnippet({ chroot: true });
    expect(withoutRootBase).toContain('ChrootDirectory');
    expect(withoutRootBase).not.toMatch(/^\s*ChrootDirectory\s+%h\s*$/m);

    const withRootBase = buildSshdSftpSnippet({
      chroot: true,
      chrootDirectory: '/var/chroot/ysk-sftp/%u',
    });
    expect(withRootBase).toContain('    ChrootDirectory /var/chroot/ysk-sftp/%u');
  });
});
