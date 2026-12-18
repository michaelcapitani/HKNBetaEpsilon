export const RECEIPT_MAX_DIMENSION = 1600;
export const RECEIPT_TARGET_MAX_BYTES = 600 * 1024; // 600 KB
export const RECEIPT_QUALITY_STEPS = [0.85, 0.75, 0.65, 0.55] as const;
export const RECEIPT_MAX_RAW_INPUT_BYTES = 15 * 1024 * 1024; // 15 MB

export const ALLOWED_RECEIPT_IMAGE_MIME_TYPES: ReadonlySet<string> = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

/**
 * Computes proportional target dimensions that fit within `maxDimension x maxDimension`
 * without upscaling smaller images.
 */
export function computeReceiptDimensions(
  width: number,
  height: number,
  maxDimension: number = RECEIPT_MAX_DIMENSION
): { width: number; height: number } {
  if (width <= 0 || height <= 0 || maxDimension <= 0) {
    return { width: Math.max(1, width), height: Math.max(1, height) };
  }
  if (width <= maxDimension && height <= maxDimension) {
    return { width: Math.round(width), height: Math.round(height) };
  }
  const scale = maxDimension / Math.max(width, height);
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

function stripExtension(filename: string): string {
  const idx = filename.lastIndexOf(".");
  return idx > 0 ? filename.slice(0, idx) : filename || "receipt";
}

interface DecodedImage {
  source: CanvasImageSource;
  width: number;
  height: number;
  cleanup: () => void;
}

async function decodeImageFile(file: File): Promise<DecodedImage> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file);
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        cleanup: () => bitmap.close(),
      };
    } catch {
      // Fall through to HTMLImageElement decoding
    }
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not decode receipt image."));
      el.src = objectUrl;
    });
    return {
      source: img,
      width: img.naturalWidth || img.width,
      height: img.naturalHeight || img.height,
      cleanup: () => URL.revokeObjectURL(objectUrl),
    };
  } catch (err) {
    URL.revokeObjectURL(objectUrl);
    throw err;
  }
}

function renderToCanvas(
  decoded: DecodedImage,
  width: number,
  height: number,
  fillBackground?: string
): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas 2D context is unavailable.");
  }
  if (fillBackground) {
    ctx.fillStyle = fillBackground;
    ctx.fillRect(0, 0, width, height);
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(decoded.source, 0, 0, width, height);
  return canvas;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Resizes and compresses a receipt image client-side using Canvas:
 * - Passes `application/pdf` through unchanged
 * - Max 1600px on longest side (preserving aspect ratio, no upscaling)
 * - Encodes as WebP (starting at quality 0.85), falling back to JPEG if WebP
 *   encoding is not supported by the browser
 * - Steps down quality if needed to target < 600 KB while keeping text crisp
 */
export async function compressReceiptFile(file: File): Promise<File> {
  if (file.type === "application/pdf") {
    return file;
  }

  if (!ALLOWED_RECEIPT_IMAGE_MIME_TYPES.has(file.type)) {
    throw new Error(
      "Unsupported file type. Upload a PNG, JPEG, WebP image, or PDF."
    );
  }
  if (file.size > RECEIPT_MAX_RAW_INPUT_BYTES) {
    throw new Error("Receipt image is too large. Choose a file under 15 MB.");
  }

  const decoded = await decodeImageFile(file);
  try {
    const { width, height } = computeReceiptDimensions(
      decoded.width,
      decoded.height,
      RECEIPT_MAX_DIMENSION
    );

    const webpCanvas = renderToCanvas(decoded, width, height);
    let bestBlob: Blob | null = null;
    let chosenMime: "image/webp" | "image/jpeg" = "image/webp";

    // Probe WebP encoding first; browsers without WebP canvas support return image/png or null.
    const firstWebp = await canvasToBlob(
      webpCanvas,
      "image/webp",
      RECEIPT_QUALITY_STEPS[0]
    );

    if (firstWebp && firstWebp.type === "image/webp") {
      bestBlob = firstWebp;
      if (bestBlob.size > RECEIPT_TARGET_MAX_BYTES) {
        for (const q of RECEIPT_QUALITY_STEPS.slice(1)) {
          const candidate = await canvasToBlob(webpCanvas, "image/webp", q);
          if (candidate && candidate.type === "image/webp") {
            bestBlob = candidate;
            if (candidate.size <= RECEIPT_TARGET_MAX_BYTES) break;
          }
        }
      }
    } else {
      // Fallback to JPEG with white background so transparent PNGs don't turn black.
      chosenMime = "image/jpeg";
      const jpegCanvas = renderToCanvas(decoded, width, height, "#FFFFFF");
      for (const q of RECEIPT_QUALITY_STEPS) {
        const candidate = await canvasToBlob(jpegCanvas, "image/jpeg", q);
        if (candidate) {
          bestBlob = candidate;
          if (candidate.size <= RECEIPT_TARGET_MAX_BYTES) break;
        }
      }
    }

    if (!bestBlob) {
      throw new Error("Failed to compress receipt image.");
    }

    const ext = chosenMime === "image/webp" ? "webp" : "jpg";
    const outputName = `${stripExtension(file.name)}.${ext}`;
    return new File([bestBlob], outputName, {
      type: chosenMime,
      lastModified: Date.now(),
    });
  } finally {
    decoded.cleanup();
  }
}
