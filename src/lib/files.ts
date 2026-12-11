// Client-side file handling: validation, downscaling (low bandwidth) and synthetic sample rendering.
import { SAMPLE_WATERMARK, type SampleDoc } from '../../shared/samples';

export const MAX_UPLOAD = 6 * 1024 * 1024;
const OK_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'application/pdf'];

export interface Prepared { mimeType: string; data: string; previewUrl: string | null; name: string; sampleId?: string }

const dataUrlToB64 = (u: string) => u.split(',')[1];
const readDataUrl = (f: Blob) => new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = rej; r.readAsDataURL(f); });

export async function prepareFile(file: File): Promise<Prepared> {
  const type = file.type === 'image/jpg' ? 'image/jpeg' : file.type;
  if (!OK_TYPES.includes(type)) throw new Error('Unsupported file. Please use a JPG, PNG or WEBP photo, or a PDF.');
  if (type === 'application/pdf') {
    if (file.size > MAX_UPLOAD) throw new Error('PDF is too large (max 6 MB).');
    return { mimeType: type, data: dataUrlToB64(await readDataUrl(file)), previewUrl: null, name: file.name };
  }
  if (file.size > 25 * 1024 * 1024) throw new Error('Image is too large.');
  // Downscale to max 1600px JPEG to save data on slow connections.
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('Could not read this image.')); i.src = url; });
    const scale = Math.min(1, 1600 / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(img, 0, 0, c.width, c.height);
    const out = c.toDataURL('image/jpeg', 0.85);
    return { mimeType: 'image/jpeg', data: dataUrlToB64(out), previewUrl: out, name: file.name };
  } finally { URL.revokeObjectURL(url); }
}

/** Render a synthetic sample notice to a PNG so it goes through the same image pipeline as a real photo. */
export function renderSample(s: SampleDoc): Prepared {
  const W = 1000, lh = 46, top = 150;
  const H = top + s.lines.length * lh + 120;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d')!;
  g.fillStyle = '#fffdf8'; g.fillRect(0, 0, W, H);
  g.strokeStyle = '#c9c2b0'; g.lineWidth = 3; g.strokeRect(20, 20, W - 40, H - 40);
  g.fillStyle = '#b91c1c'; g.font = 'bold 20px sans-serif'; g.fillText(SAMPLE_WATERMARK, 50, 70);
  g.fillStyle = '#6b6b6b'; g.font = '16px sans-serif'; g.fillText('Fictional names and numbers. For testing HaqAI only.', 50, 100);
  s.lines.forEach((line, i) => {
    const y = top + i * lh;
    const urdu = /[؀-ۿ]/.test(line);
    g.fillStyle = '#111';
    g.font = i === 0 ? 'bold 30px sans-serif' : urdu ? '26px "Noto Nastaliq Urdu", "Noto Naskh Arabic", serif' : '24px sans-serif';
    if (urdu) { g.direction = 'rtl'; g.textAlign = 'right'; g.fillText(line, W - 50, y); g.direction = 'ltr'; g.textAlign = 'left'; }
    else g.fillText(line, 50, y);
  });
  g.save(); g.translate(W / 2, H / 2); g.rotate(-0.35); g.fillStyle = 'rgba(185, 28, 28, 0.10)'; g.font = 'bold 90px sans-serif'; g.textAlign = 'center'; g.fillText('SYNTHETIC SAMPLE', 0, 0); g.restore();
  const url = c.toDataURL('image/png');
  return { mimeType: 'image/png', data: dataUrlToB64(url), previewUrl: url, name: `${s.id}.png`, sampleId: s.id };
}
