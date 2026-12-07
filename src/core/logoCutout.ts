/**
 * StoryMap — Détourage automatique de logo (Canvas flood-fill depuis les bords + trim PNG alpha)
 */

export interface LogoCutoutOptions {
  tolerance?: number;
  featherRange?: number;
}

export interface CutoutBounds {
  changed: boolean;
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

function colorDist(data: Uint8ClampedArray, idx: number, bg: [number, number, number]): number {
  const dr = data[idx] - bg[0];
  const dg = data[idx + 1] - bg[1];
  const db = data[idx + 2] - bg[2];
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

/** Supprime un fond opaque uniforme connecté aux bords sur un buffer RGBA et calcule la boîte englobante */
export function cutoutOpaqueBackgroundFromRgba(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  options: LogoCutoutOptions = {}
): CutoutBounds {
  const tolerance = options.tolerance ?? 54;
  const feather = options.featherRange ?? 24;
  if (width < 2 || height < 2) {
    return { changed: false, minX: 0, minY: 0, maxX: Math.max(0, width - 1), maxY: Math.max(0, height - 1) };
  }

  const corners = [0, (width - 1) * 4, (height - 1) * width * 4, ((height - 1) * width + (width - 1)) * 4];
  const opaqueCorners = corners.filter((i) => data[i + 3] >= 240);
  if (opaqueCorners.length === 0) {
    return { changed: false, minX: 0, minY: 0, maxX: width - 1, maxY: height - 1 };
  }

  const avg: [number, number, number] = [0, 0, 0];
  opaqueCorners.forEach((i) => { avg[0] += data[i]; avg[1] += data[i + 1]; avg[2] += data[i + 2]; });
  avg[0] = Math.round(avg[0] / opaqueCorners.length);
  avg[1] = Math.round(avg[1] / opaqueCorners.length);
  avg[2] = Math.round(avg[2] / opaqueCorners.length);

  const visited = new Uint8Array(width * height);
  const queue = new Int32Array(width * height);
  let head = 0, tail = 0, removedCount = 0;

  const tryEnqueue = (x: number, y: number) => {
    const pos = y * width + x;
    if (visited[pos]) return;
    const idx = pos * 4;
    if (data[idx + 3] < 20 || colorDist(data, idx, avg) <= tolerance) {
      visited[pos] = 1;
      queue[tail++] = pos;
    }
  };

  for (let x = 0; x < width; x++) { tryEnqueue(x, 0); tryEnqueue(x, height - 1); }
  for (let y = 1; y < height - 1; y++) { tryEnqueue(0, y); tryEnqueue(width - 1, y); }

  while (head < tail) {
    const pos = queue[head++];
    const x = pos % width, y = (pos - x) / width;
    if (data[pos * 4 + 3] > 0) { data[pos * 4 + 3] = 0; removedCount++; }
    if (x > 0) tryEnqueue(x - 1, y);
    if (x + 1 < width) tryEnqueue(x + 1, y);
    if (y > 0) tryEnqueue(x, y - 1);
    if (y + 1 < height) tryEnqueue(x, y + 1);
  }

  // Adoucissement des bords adjacents aux pixels supprimés
  if (removedCount > 0 && feather > 0) {
    for (let pos = 0; pos < width * height; pos++) {
      if (visited[pos]) continue;
      const x = pos % width, y = (pos - x) / width;
      const touchesBg = (x > 0 && visited[pos - 1]) || (x + 1 < width && visited[pos + 1]) || (y > 0 && visited[pos - width]) || (y + 1 < height && visited[pos + width]);
      if (!touchesBg) continue;
      const d = colorDist(data, pos * 4, avg);
      if (d < tolerance + feather) {
        const ratio = Math.max(0, Math.min(1, (d - tolerance) / feather));
        data[pos * 4 + 3] = Math.round(data[pos * 4 + 3] * ratio);
      }
    }
  }

  let minX = width, minY = height, maxX = -1, maxY = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] > 12) {
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (y < minY) minY = y; if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < minX || maxY < minY) {
    return { changed: false, minX: 0, minY: 0, maxX: width - 1, maxY: height - 1 };
  }
  return { changed: removedCount > 0, minX, minY, maxX, maxY };
}

/** Détoure automatiquement un logo (DataURL/URL) dans le navigateur et renvoie un PNG transparent recadré */
export async function autoCutoutLogo(src: string, options: LogoCutoutOptions = {}): Promise<string> {
  if (!src || typeof document === 'undefined' || typeof Image === 'undefined') return src;
  return new Promise((resolve) => {
    const img = new Image();
    if (/^https?:/i.test(src)) img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
        if (w < 2 || h < 2) { resolve(src); return; }
        const canvas = document.createElement('canvas');
        canvas.width = w; canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) { resolve(src); return; }
        ctx.drawImage(img, 0, 0, w, h);
        const imgData = ctx.getImageData(0, 0, w, h);
        const bounds = cutoutOpaqueBackgroundFromRgba(imgData.data, w, h, options);
        if (!bounds.changed) { resolve(src); return; }
        ctx.putImageData(imgData, 0, 0);
        const cw = bounds.maxX - bounds.minX + 1, ch = bounds.maxY - bounds.minY + 1;
        const out = document.createElement('canvas');
        out.width = cw; out.height = ch;
        const outCtx = out.getContext('2d');
        if (!outCtx) { resolve(src); return; }
        outCtx.drawImage(canvas, bounds.minX, bounds.minY, cw, ch, 0, 0, cw, ch);
        resolve(out.toDataURL('image/png'));
      } catch {
        resolve(src);
      }
    };
    img.onerror = () => resolve(src);
    img.src = src;
  });
}

/** Détoure automatiquement les logos d'une charte graphique JSON (primary/light/dark) */
export async function cutoutCharterDocLogos<T extends { logo?: { variants?: { primary?: string | null; light?: string | null; dark?: string | null } }; variants?: Record<string, any> }>(doc: T): Promise<T> {
  const vars = doc.logo?.variants;
  if (!vars) return doc;
  const cache: Record<string, string> = {};
  const processUrl = async (u?: string | null): Promise<string | null | undefined> => {
    if (!u) return u;
    if (!cache[u]) cache[u] = await autoCutoutLogo(u);
    return cache[u];
  };
  const nextVars = {
    primary: await processUrl(vars.primary),
    light: await processUrl(vars.light),
    dark: await processUrl(vars.dark),
  };
  let nextNested: Record<string, any> | undefined = doc.variants;
  if (doc.variants) {
    nextNested = {};
    for (const k of Object.keys(doc.variants)) {
      const v = doc.variants[k];
      nextNested[k] = v ? await cutoutCharterDocLogos(v) : v;
    }
  }
  return { ...doc, logo: { ...doc.logo, variants: nextVars }, ...(nextNested ? { variants: nextNested } : {}) };
}
