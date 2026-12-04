import exifr from "exifr";

export interface PhotoMeta {
  lat: number | null;
  lng: number | null;
  takenAt: number | null;
}

/** EXIF에서 GPS 위치와 촬영 시각을 읽습니다. (리사이즈하면 EXIF가 사라지므로 원본에서 먼저 읽습니다) */
export async function readPhotoMeta(file: File): Promise<PhotoMeta> {
  try {
    // pick 옵션을 쓰면 exifr가 latitude·longitude(십진수)를 계산하지 않으므로 필요한 블록만 읽습니다.
    const data = await exifr.parse(file, { tiff: true, exif: true, gps: true, xmp: false, icc: false, iptc: false, jfif: false, ihdr: false });
    const lat = typeof data?.latitude === "number" ? data.latitude : null;
    const lng = typeof data?.longitude === "number" ? data.longitude : null;
    const when: unknown = data?.DateTimeOriginal ?? data?.CreateDate;
    return { lat, lng, takenAt: when instanceof Date ? when.getTime() : null };
  } catch {
    return { lat: null, lng: null, takenAt: null };
  }
}

/** 업로드 전에 긴 변을 maxSize로 줄이고 JPEG로 다시 저장합니다(위치 정보 등 EXIF 제거 효과도 있음). */
export async function resizeImage(file: File, maxSize = 1600, quality = 0.85): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("이미지를 변환하지 못했습니다."))), "image/jpeg", quality),
  );
}
