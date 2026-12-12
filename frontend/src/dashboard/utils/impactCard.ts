export interface ImpactCardData {
  diversionRate: number; // 0..1
  itemsLogged: number;
  rank: string;
  streakDays: number;
  co2Kg: number;
}

/** Draws a shareable 1080x1350 PNG of the user's own numbers and downloads it. */
export function downloadImpactCard(d: ImpactCardData): void {
  const W = 1080;
  const H = 1350;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  if (!g) return;
  const mono = "ui-monospace, Menlo, Consolas, monospace";
  const sans = "Inter, system-ui, sans-serif";

  g.fillStyle = '#000';
  g.fillRect(0, 0, W, H);
  const grad = g.createRadialGradient(W / 2, 520, 40, W / 2, 520, 620);
  grad.addColorStop(0, 'rgba(111,191,115,0.18)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);

  g.fillStyle = '#8FA895';
  g.font = `28px ${mono}`;
  g.fillText('[ DOOMSDAY PROTOCOL 505 ]', 80, 120);
  g.fillStyle = '#fff';
  g.font = `600 64px ${sans}`;
  g.fillText('My impact · ReChakra AI', 80, 210);

  // Clock
  const rate = Math.max(0, Math.min(1, d.diversionRate));
  const minutes = 2 + 13 * rate;
  const cx = W / 2;
  const cy = 560;
  const r = 230;
  g.lineWidth = 18;
  g.strokeStyle = 'rgba(255,255,255,0.14)';
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  g.stroke();
  g.strokeStyle = rate >= 0.65 ? '#6FBF73' : rate >= 0.35 ? '#4FA8D8' : '#D97757';
  g.lineCap = 'round';
  g.beginPath();
  g.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + (minutes / 15) * Math.PI * 2 * 0.5);
  g.stroke();
  g.fillStyle = '#fff';
  g.textAlign = 'center';
  g.font = `600 150px ${sans}`;
  g.fillText(minutes.toFixed(1), cx, cy + 40);
  g.fillStyle = '#9ca3af';
  g.font = `32px ${sans}`;
  g.fillText('minutes to midnight', cx, cy + 100);
  g.font = `22px ${mono}`;
  g.fillText('(visual metaphor)', cx, cy + 140);

  // Stats
  const stats: [string, string][] = [
    ['DIVERSION', `${(rate * 100).toFixed(1)}%`],
    ['ITEMS LOGGED', String(d.itemsLogged)],
    ['RANK', d.rank],
    ['STREAK', `${d.streakDays}d`],
  ];
  g.textAlign = 'left';
  stats.forEach(([label, value], i) => {
    const x = 80 + (i % 2) * 460;
    const y = 920 + Math.floor(i / 2) * 170;
    g.fillStyle = '#0B0D10';
    g.fillRect(x, y, 440, 140);
    g.strokeStyle = 'rgba(255,255,255,0.12)';
    g.lineWidth = 2;
    g.strokeRect(x, y, 440, 140);
    g.fillStyle = '#8FA895';
    g.font = `22px ${mono}`;
    g.fillText(label, x + 24, y + 42);
    g.fillStyle = '#fff';
    g.font = `600 56px ${sans}`;
    g.fillText(value, x + 24, y + 108);
  });

  g.fillStyle = '#9ca3af';
  g.font = `24px ${sans}`;
  g.fillText(`CO2 saved so far: ${d.co2Kg.toFixed(2)} kg (estimate)`, 80, 1290);

  c.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'rechakra-impact.png';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, 'image/png');
}
