import { describe, expect, it } from 'vitest';
import QRCode from 'qrcode';
import { buildRoomShareUrl } from '../../src/client/components/multiplayer/RoomSharePopover';

describe('Room share URL & QR code generation', () => {
  it('builds a clean encoded share URL from origin, slug, and room code', () => {
    expect(buildRoomShareUrl('https://dreamerize.app/', 'vietnam-heritage', 'AB12CD')).toBe(
      'https://dreamerize.app/space/vietnam-heritage?room=AB12CD'
    );
    expect(buildRoomShareUrl('http://localhost:5173', 'my space', 'A B&C')).toBe(
      'http://localhost:5173/space/my%20space?room=A%20B%26C'
    );
  });

  it('generates a valid PNG data URI QR code automatically', async () => {
    const shareUrl = buildRoomShareUrl('https://dreamerize.app', 'starry-night', 'ROOM42');
    const dataUrl = await QRCode.toDataURL(shareUrl, {
      width: 240,
      margin: 2,
      errorCorrectionLevel: 'M',
    });
    expect(dataUrl.startsWith('data:image/png;base64,')).toBe(true);
    expect(dataUrl.length).toBeGreaterThan(200);
  });
});
