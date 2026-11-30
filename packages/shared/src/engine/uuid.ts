/**
 * UUID Version 7 nach RFC 9562: 48 Bit Millisekunden, danach Zufall.
 * Das Gerät erzeugt so Kennungen, die zeitlich sortierbar sind und beim
 * Abgleich doppelte Zustellungen erkennen lassen.
 */
export function uuidv7(now: number = Date.now(), random?: Uint8Array): string {
  const bytes = new Uint8Array(16);
  const tail = random ?? crypto.getRandomValues(new Uint8Array(10));
  if (tail.length < 10) throw new Error('uuidv7 braucht zehn Zufallsbytes.');
  let time = Math.floor(now);
  for (let index = 5; index >= 0; index -= 1) {
    bytes[index] = time % 256;
    time = Math.floor(time / 256);
  }
  bytes.set(tail.subarray(0, 10), 6);
  bytes[6] = 0x70 | ((bytes[6] ?? 0) & 0x0f);
  bytes[8] = 0x80 | ((bytes[8] ?? 0) & 0x3f);
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
