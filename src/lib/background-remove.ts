/**
 * Fast, zero-dependency client-side background cutout tool for Klozt.
 * Flood-fills from the image perimeter matching the border color within a
 * tolerance threshold, outputting a clean studio-style cutout onto #F3F1EC.
 * Works instantaneously offline with no 80MB WASM downloads.
 */
export function removeImageBackground(
  dataUrl: string,
  tolerance = 32
): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onerror = () => reject(new Error("Could not load image for cutout"));
    img.onload = () => {
      const MAX = 820;
      const scale = Math.min(1, MAX / Math.max(img.width, img.height));
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));

      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) return reject(new Error("Canvas unavailable"));

      ctx.drawImage(img, 0, 0, w, h);
      const imageData = ctx.getImageData(0, 0, w, h);
      const px = imageData.data;

      // Sample 4 corner averages as background seed color
      const corners = [
        [2, 2],
        [w - 3, 2],
        [2, h - 3],
        [w - 3, h - 3],
      ];
      let sr = 0;
      let sg = 0;
      let sb = 0;
      for (const [cx, cy] of corners) {
        const i = (Math.max(0, cy) * w + Math.max(0, cx)) * 4;
        sr += px[i];
        sg += px[i + 1];
        sb += px[i + 2];
      }
      sr /= corners.length;
      sg /= corners.length;
      sb /= corners.length;

      const visited = new Uint8Array(w * h);
      const stack: number[] = [];

      const pushIfBg = (x: number, y: number) => {
        if (x < 0 || y < 0 || x >= w || y >= h) return;
        const pos = y * w + x;
        if (visited[pos]) return;
        const idx = pos * 4;
        const dist = Math.sqrt(
          (px[idx] - sr) ** 2 +
            (px[idx + 1] - sg) ** 2 +
            (px[idx + 2] - sb) ** 2
        );
        if (dist <= tolerance) {
          visited[pos] = 1;
          stack.push(pos);
        }
      };

      for (let x = 0; x < w; x++) {
        pushIfBg(x, 0);
        pushIfBg(x, h - 1);
      }
      for (let y = 0; y < h; y++) {
        pushIfBg(0, y);
        pushIfBg(w - 1, y);
      }

      while (stack.length > 0) {
        const pos = stack.pop()!;
        const x = pos % w;
        const y = Math.floor(pos / w);
        const idx = pos * 4;
        // Replace removed background pixels with Klozt studio paper #F3F1EC
        px[idx] = 243;
        px[idx + 1] = 241;
        px[idx + 2] = 236;
        px[idx + 3] = 255;

        pushIfBg(x + 1, y);
        pushIfBg(x - 1, y);
        pushIfBg(x, y + 1);
        pushIfBg(x, y - 1);
      }

      ctx.putImageData(imageData, 0, 0);
      resolve(canvas.toDataURL("image/jpeg", 0.88));
    };
    img.src = dataUrl;
  });
}
