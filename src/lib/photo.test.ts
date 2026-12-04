import { describe, expect, test } from "vitest";
import { readPhotoMeta } from "./photo";
import { jpegWithGps } from "./photo.fixture";

describe("readPhotoMeta", () => {
  test("EXIF GPS 좌표와 촬영 시각을 읽는다", async () => {
    const file = new File([jpegWithGps() as BlobPart], "run.jpg", { type: "image/jpeg" });
    const meta = await readPhotoMeta(file);
    expect(meta.lat).toBeCloseTo(37 + 33 / 60 + 18 / 3600, 5);
    expect(meta.lng).toBeCloseTo(126 + 53 / 60 + 38.4 / 3600, 5);
    expect(meta.takenAt).not.toBeNull();
  });

  test("EXIF가 없으면 모두 null", async () => {
    const file = new File([new Uint8Array([0xff, 0xd8, 0xff, 0xd9])], "plain.jpg", { type: "image/jpeg" });
    expect(await readPhotoMeta(file)).toEqual({ lat: null, lng: null, takenAt: null });
  });
});
