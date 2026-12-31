import { drawing, type Known } from '../core/constellation';

/** A picture of this moment: the view as it is, one line of terminal text and the visitor's own constellation. */
export function postcard(view: HTMLCanvasElement, line: string, order: string[], all: Known): Promise<Blob | null> {
  const w = view.width, h = view.height, c = document.createElement('canvas'), u = Math.max(w, h) / 1920, strip = Math.round(96 * u), pad = Math.round(34 * u); c.width = w; c.height = h + strip;
  const g = c.getContext('2d'); if (!g) return Promise.resolve(null);
  g.fillStyle = '#17191C'; g.fillRect(0, 0, c.width, c.height); g.drawImage(view, 0, 0);
  const mid = h + strip / 2, box = strip - 28 * u, left = w - pad - box; g.textBaseline = 'middle';
  if (order.length) {
    const p = drawing(order, all).map(([x, y]) => [left + x * box, h + 14 * u + y * box]);
    g.strokeStyle = 'rgba(120,200,205,.55)'; g.lineWidth = Math.max(1, 1.2 * u); g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
    p.forEach(([x, y], i) => { g.fillStyle = i === p.length - 1 ? '#F0B27A' : '#F4EAD6'; g.beginPath(); g.arc(x, y, (i === p.length - 1 ? 3.6 : 2.4) * u, 0, 7); g.fill(); });
  }
  // The text gets smaller before it would run into the stars
  let size = 21 * u; const font = () => { g.font = `400 ${size}px "B612 Mono", monospace`; }, room = w - pad * 2 - box - 20 * u; font(); while (g.measureText(line).width > room && size > 8 * u) { size *= 0.94; font(); }
  g.fillStyle = '#C9BFAE'; g.fillText(line, pad, mid);
  return new Promise((done) => c.toBlob(done, 'image/jpeg', 0.92));
}
/** On a phone the share sheet, on a computer a download. */
export async function hand(blob: Blob, name: string, phone: boolean): Promise<'shared' | 'saved' | 'closed'> {
  const file = new File([blob], name, { type: blob.type });
  if (phone && navigator.canShare?.({ files: [file] })) try { await navigator.share({ files: [file] }); return 'shared'; } catch (e) { if ((e as Error).name === 'AbortError') return 'closed'; }
  const a = document.createElement('a'), url = URL.createObjectURL(blob); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 20_000); return 'saved';
}
