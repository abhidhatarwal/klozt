export interface ExtractedImageInfo {
  dataUrl: string;
  dominantHex: string;
  dominantColorName: string;
  brightness: number;
}

const NAMED_COLORS: { name: string; hex: string }[] = [
  { name: "Matte Black", hex: "#1B1B1D" },
  { name: "Charcoal", hex: "#434448" },
  { name: "Slate Grey", hex: "#76797E" },
  { name: "Silver Mist", hex: "#B9BCC0" },
  { name: "Off-White", hex: "#F2EFEA" },
  { name: "Cream", hex: "#E9DFCC" },
  { name: "Sand Beige", hex: "#D2C3A8" },
  { name: "Camel Tan", hex: "#B68E64" },
  { name: "Espresso Brown", hex: "#4D372B" },
  { name: "Olive Sage", hex: "#6B745B" },
  { name: "Forest Green", hex: "#2F4F3E" },
  { name: "Navy", hex: "#222E4B" },
  { name: "Cobalt Blue", hex: "#2F56C6" },
  { name: "Light Denim", hex: "#8EA4BD" },
  { name: "Burgundy", hex: "#6D2935" },
  { name: "Rust Red", hex: "#A84A3A" },
  { name: "Dusty Rose", hex: "#C89D9C" },
  { name: "Butter Yellow", hex: "#E6D27D" },
];

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHex(r: number, g: number, b: number): string {
  return (
    "#" +
    [r, g, b]
      .map((x) => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, "0"))
      .join("")
      .toUpperCase()
  );
}

export function closestColorName(hex: string): string {
  const [r, g, b] = hexToRgb(hex);
  let best = NAMED_COLORS[0].name;
  let minDist = Infinity;
  for (const c of NAMED_COLORS) {
    const [cr, cg, cb] = hexToRgb(c.hex);
    const d = (r - cr) ** 2 + (g - cg) ** 2 + (b - cb) ** 2;
    if (d < minDist) {
      minDist = d;
      best = c.name;
    }
  }
  return best;
}

/**
 * Compresses an uploaded image file to max 960px JPEG and extracts
 * the dominant non-background garment color directly in the browser.
 */
export function processUploadedImage(file: File): Promise<ExtractedImageInfo> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read image file."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Unsupported image format."));
      img.onload = () => {
        const MAX_DIM = 960;
        const scale = Math.min(1, MAX_DIM / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas unavailable"));
          return;
        }
        ctx.fillStyle = "#f3f1ec";
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        // Sample center crop to avoid flat wall/floor background
        const sx = Math.floor(width * 0.22);
        const sy = Math.floor(height * 0.22);
        const sw = Math.max(1, Math.floor(width * 0.56));
        const sh = Math.max(1, Math.floor(height * 0.56));
        const data = ctx.getImageData(sx, sy, sw, sh).data;

        let rSum = 0;
        let gSum = 0;
        let bSum = 0;
        let count = 0;

        for (let i = 0; i < data.length; i += 24) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const a = data[i + 3];
          if (a < 180) continue;
          const lum = 0.299 * r + 0.587 * g + 0.114 * b;
          // Ignore near-pure studio white background pixels
          if (lum > 246 && Math.abs(r - g) < 8 && Math.abs(g - b) < 8) continue;
          rSum += r;
          gSum += g;
          bSum += b;
          count++;
        }

        const avgR = count ? rSum / count : 225;
        const avgG = count ? gSum / count : 220;
        const avgB = count ? bSum / count : 210;
        const dominantHex = rgbToHex(avgR, avgG, avgB);
        const brightness = Math.round(0.299 * avgR + 0.587 * avgG + 0.114 * avgB);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.84);

        resolve({
          dataUrl,
          dominantHex,
          dominantColorName: closestColorName(dominantHex),
          brightness,
        });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
