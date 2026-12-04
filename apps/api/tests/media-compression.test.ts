import { randomBytes } from "node:crypto";
import { gunzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { compressMediaPayload } from "../src/infrastructure/storage/s3";

describe("media payload compression", () => {
  it("compresses WAV losslessly and marks the stored content encoding", async () => {
    const bytes = Buffer.concat([Buffer.from("RIFF"), Buffer.alloc(64_000)]);
    const result = await compressMediaPayload("audio/wav", bytes);

    expect(result.contentEncoding).toBe("gzip");
    expect(result.bytes.byteLength).toBeLessThan(bytes.byteLength);
    expect(gunzipSync(result.bytes)).toEqual(bytes);
  });

  it("leaves already-compressed audio and uncompressible WAV unchanged", async () => {
    const mp3 = randomBytes(2_000);
    const mp3Result = await compressMediaPayload("audio/mpeg", mp3);
    const noisyWav = randomBytes(2_000);
    const wavResult = await compressMediaPayload("audio/wav", noisyWav);

    expect(mp3Result).toEqual({ bytes: mp3, contentEncoding: undefined });
    expect(wavResult).toEqual({ bytes: noisyWav, contentEncoding: undefined });
  });
});
