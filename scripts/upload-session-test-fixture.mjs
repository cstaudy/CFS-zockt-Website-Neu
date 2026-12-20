import { createHash } from "node:crypto";

export const PART_BYTES = 256 * 1024;
export function syntheticMp4() {
  const bytes = Buffer.alloc(PART_BYTES + 19, 0x5a);
  bytes.writeUInt32BE(20, 0);
  bytes.write("ftyp", 4, "ascii");
  bytes.write("isom", 8, "ascii");
  bytes.writeUInt32BE(0, 12);
  bytes.write("mdat", 16, "ascii");
  return bytes;
}
export const digest = bytes => createHash("sha256").update(bytes).digest("hex");
