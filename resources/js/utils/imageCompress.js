/**
 * Resize + JPEG encode for camera / large photos. Non-images (PDF, DOC, SVG, GIF) are returned unchanged.
 * Supports both positional args (file, maxW, maxH, quality) and an options object (file, { maxWidth, maxHeight, quality }).
 */
export async function compressImage(file, maxWOrOpts = 1600, maxH = 1600, quality = 0.75) {
  if (!file || !file.type?.startsWith("image/")) return file;
  if (file.type === "image/gif" || file.type === "image/svg+xml") return file;

  let maxW = 1600;
  let targetMaxH = maxH;
  let targetQuality = quality;

  if (maxWOrOpts && typeof maxWOrOpts === "object") {
    maxW = maxWOrOpts.maxWidth ?? maxWOrOpts.maxW ?? 1600;
    targetMaxH = maxWOrOpts.maxHeight ?? maxWOrOpts.maxH ?? maxW;
    targetQuality = maxWOrOpts.quality ?? 0.75;
  } else if (typeof maxWOrOpts === "number") {
    maxW = maxWOrOpts;
  }

  const imgUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = imgUrl;
    });

    const ratio = Math.min(maxW / img.width, targetMaxH / img.height, 1);
    const width = Math.round(img.width * ratio);
    const height = Math.round(img.height * ratio);

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(img, 0, 0, width, height);

    const blob = await new Promise((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", targetQuality)
    );

    if (!blob) return file;
    if (blob.size >= file.size) return file;

    const baseName = file.name.replace(/\.[^/.]+$/, "");
    return new File([blob], `${baseName}.jpg`, { type: "image/jpeg" });
  } catch {
    return file;
  } finally {
    URL.revokeObjectURL(imgUrl);
  }
}
