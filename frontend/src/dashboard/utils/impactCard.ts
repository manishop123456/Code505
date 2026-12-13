export interface ImpactCardData {
  diversionRate: number; // 0..1
  itemsLogged: number;
  rank: string;
  streakDays: number;
  co2Kg: number;
  organic?: number;
  recyclable?: number;
  nonRecyclable?: number;
}

const W = 1080;
const H = 1350;
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
const SANS = 'Inter, system-ui, sans-serif';

function rr(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function draw(d: ImpactCardData): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  const rate = Math.max(0, Math.min(1, d.diversionRate));
  const minutes = 2 + 13 * rate;
  const accent = rate >= 0.65 ? '#6FBF73' : rate >= 0.35 ? '#4FA8D8' : '#D97757';

  // background: deep black, accent glow, faint grid
  g.fillStyle = '#050607';
  g.fillRect(0, 0, W, H);
  const glow = g.createRadialGradient(W / 2, 500, 20, W / 2, 500, 640);
  glow.addColorStop(0, `${accent}33`);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(255,255,255,0.035)';
  g.lineWidth = 1;
  for (let x = 0; x <= W; x += 60) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
  for (let y = 0; y <= H; y += 60) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }

  // frame
  const fg = g.createLinearGradient(0, 0, W, H);
  fg.addColorStop(0, `${accent}`);
  fg.addColorStop(0.5, 'rgba(255,255,255,0.15)');
  fg.addColorStop(1, '#4FA8D8');
  g.strokeStyle = fg;
  g.lineWidth = 3;
  rr(g, 36, 36, W - 72, H - 72, 36);
  g.stroke();

  g.textAlign = 'left';
  g.fillStyle = '#8FA895';
  g.font = `26px ${MONO}`;
  g.fillText('[ DOOMSDAY PROTOCOL 505 ]', 84, 112);
  g.fillStyle = '#fff';
  g.font = `600 62px ${SANS}`;
  g.fillText('My impact', 84, 190);
  g.fillStyle = '#9ca3af';
  g.font = `28px ${SANS}`;
  g.fillText('ReChakra AI · Mumbai waste sorting', 84, 236);

  // rank badge
  g.fillStyle = `${accent}22`;
  rr(g, W - 84 - 270, 84, 270, 70, 35);
  g.fill();
  g.strokeStyle = accent;
  g.lineWidth = 2;
  rr(g, W - 84 - 270, 84, 270, 70, 35);
  g.stroke();
  g.fillStyle = accent;
  g.textAlign = 'center';
  g.font = `600 30px ${MONO}`;
  g.fillText(d.rank, W - 84 - 135, 130);

  // clock dial
  const cx = W / 2, cy = 560, r = 250;
  g.lineWidth = 3;
  g.strokeStyle = 'rgba(255,255,255,0.18)';
  g.beginPath(); g.arc(cx, cy, r + 26, 0, Math.PI * 2); g.stroke();
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2 - Math.PI / 2;
    const major = i % 5 === 0;
    const r1 = r + 6, r2 = r - (major ? 30 : 14);
    g.strokeStyle = i === 0 ? '#fff' : major ? 'rgba(255,255,255,0.7)' : 'rgba(255,255,255,0.22)';
    g.lineWidth = major ? 4 : 2;
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    g.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
    g.stroke();
  }
  // arc from the hand to midnight (the buffer)
  const handA = -Math.PI / 2 - (minutes / 60) * Math.PI * 2;
  g.lineCap = 'round';
  g.lineWidth = 16;
  g.strokeStyle = accent;
  g.shadowColor = accent;
  g.shadowBlur = 28;
  g.beginPath(); g.arc(cx, cy, r - 56, handA, -Math.PI / 2); g.stroke();
  g.shadowBlur = 0;
  // hand
  g.lineWidth = 8;
  g.strokeStyle = accent;
  g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(handA) * (r - 40), cy + Math.sin(handA) * (r - 40)); g.stroke();
  g.fillStyle = '#fff';
  g.beginPath(); g.arc(cx, cy, 14, 0, Math.PI * 2); g.fill();

  g.textAlign = 'center';
  g.fillStyle = '#fff';
  g.font = `600 118px ${SANS}`;
  g.fillText(minutes.toFixed(1), cx, cy + 190);
  g.fillStyle = '#9ca3af';
  g.font = `28px ${SANS}`;
  g.fillText('minutes to midnight · visual metaphor', cx, cy + 236);

  // stat tiles
  const tiles: [string, string][] = [
    ['DIVERSION', `${(rate * 100).toFixed(1)}%`],
    ['ITEMS LOGGED', String(d.itemsLogged)],
    ['STREAK', `${d.streakDays} day${d.streakDays === 1 ? '' : 's'}`],
    ['CO2 SAVED (EST.)', `${d.co2Kg.toFixed(2)} kg`],
  ];
  g.textAlign = 'left';
  tiles.forEach(([label, value], i) => {
    const x = 84 + (i % 2) * 456;
    const y = 900 + Math.floor(i / 2) * 150;
    g.fillStyle = 'rgba(255,255,255,0.045)';
    rr(g, x, y, 432, 128, 24);
    g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.12)';
    g.lineWidth = 2;
    rr(g, x, y, 432, 128, 24);
    g.stroke();
    g.fillStyle = '#8FA895';
    g.font = `21px ${MONO}`;
    g.fillText(label, x + 26, y + 40);
    g.fillStyle = '#fff';
    g.font = `600 52px ${SANS}`;
    g.fillText(value, x + 26, y + 100);
  });

  // stream split bar
  const parts = [
    ['Organic', d.organic ?? 0, '#6FBF73'],
    ['Recyclable', d.recyclable ?? 0, '#4FA8D8'],
    ['Non-recyclable', d.nonRecyclable ?? 0, '#D97757'],
  ] as const;
  const tot = parts.reduce((a, p) => a + p[1], 0);
  if (tot > 0) {
    let x = 84;
    const bw = W - 168;
    parts.forEach(([, n, col]) => {
      const w = (n / tot) * bw;
      if (w <= 0) return;
      g.fillStyle = col;
      g.fillRect(x, 1218, Math.max(w - 4, 2), 16);
      x += w;
    });
    g.fillStyle = '#9ca3af';
    g.font = `22px ${SANS}`;
    g.fillText(parts.map(([l, n]) => `${l} ${n}`).join('   ·   '), 84, 1268);
  }
  g.textAlign = 'right';
  g.fillStyle = '#6b7280';
  g.font = `20px ${MONO}`;
  g.fillText('Team Doctor Doom (TEAM11) · Code505', W - 84, 1300);
  return c;
}

function toBlob(c: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((res) => c.toBlob(res, 'image/png'));
}

/** Draws the 1080x1350 impact card from the user's own numbers and downloads it. */
export async function downloadImpactCard(d: ImpactCardData): Promise<void> {
  const blob = await toBlob(draw(d));
  if (!blob) return;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'rechakra-impact.png';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/** Opens the phone share sheet with the card when supported; otherwise downloads it. */
export async function shareImpactCard(d: ImpactCardData): Promise<void> {
  const blob = await toBlob(draw(d));
  if (!blob) return;
  const file = new File([blob], 'rechakra-impact.png', { type: 'image/png' });
  try {
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: 'My ReChakra AI impact' });
      return;
    }
  } catch {
    /* user cancelled or unsupported: fall through to download */
  }
  await downloadImpactCard(d);
}
