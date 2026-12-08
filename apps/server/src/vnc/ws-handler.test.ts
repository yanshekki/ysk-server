import { describe, expect, it } from 'vitest';
import { createRfbViewOnlyFilter } from './ws-handler.js';

describe('createRfbViewOnlyFilter (SEC-15)', () => {
  it('forwards RFB handshake + framebuffer requests while dropping KeyEvent(4), PointerEvent(5), ClientCutText(6)', () => {
    const filter = createRfbViewOnlyFilter();

    // Server sends RFB 3.8 version + security types [19 (VeNCrypt), 2 (VncAuth), 1 (None)]
    const srvOut = filter.onServerChunk(
      Buffer.concat([
        Buffer.from('RFB 003.008\n', 'ascii'),
        Buffer.from([3, 19, 2, 1]),
      ]),
    );
    // Filter strips opaque VeNCrypt(19) so post-handshake RFB stream stays inspectable
    expect(srvOut.subarray(0, 12).toString('ascii')).toBe('RFB 003.008\n');
    expect([...srvOut.subarray(12)]).toEqual([2, 2, 1]);

    // Client sends RFB 3.8 version, chooses VncAuth(2), 16-byte challenge response, ClientInit(0 -> forced 1)
    const authResp = Buffer.alloc(16, 0xaa);
    const hs = filter.onClientChunk(
      Buffer.concat([
        Buffer.from('RFB 003.008\n', 'ascii'),
        Buffer.from([2]),
        authResp,
        Buffer.from([0]), // ClientInit shared-flag 0 should become 1
      ]),
    );
    expect(hs.protocolError).toBeUndefined();
    expect(hs.forward.length).toBe(12 + 1 + 16 + 1);
    expect(hs.forward[hs.forward.length - 1]).toBe(1);

    // Post-handshake coalesced frame:
    // - KeyEvent (type 4, 8 bytes) -> dropped
    // - FramebufferUpdateRequest (type 3, 10 bytes) -> kept
    // - PointerEvent (type 5, 6 bytes) -> dropped
    // - ClientCutText (type 6, 8 + 5 bytes) -> dropped
    // - SetEncodings (type 2, 4 + 4*1 = 8 bytes) -> kept
    const keyEvent = Buffer.from([4, 1, 0, 0, 0, 0, 0, 0x41]);
    const fbReq = Buffer.from([3, 1, 0, 0, 0, 0, 0x05, 0x00, 0x03, 0x20]);
    const ptrEvent = Buffer.from([5, 1, 0, 10, 0, 20]);
    const cutHeader = Buffer.alloc(8);
    cutHeader[0] = 6;
    cutHeader.writeUInt32BE(5, 4);
    const cutText = Buffer.concat([cutHeader, Buffer.from('hello', 'ascii')]);
    const setEnc = Buffer.from([2, 0, 0, 1, 0, 0, 0, 0]);

    const res = filter.onClientChunk(
      Buffer.concat([keyEvent, fbReq, ptrEvent, cutText, setEnc]),
    );
    expect(res.protocolError).toBeUndefined();
    expect(res.forward).toEqual(Buffer.concat([fbReq, setEnc]));
  });
});
