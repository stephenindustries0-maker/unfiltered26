export interface StoryCardTheme {
  id: 'emerald' | 'crush' | 'roast' | 'gold';
  name: string;
  bgTop: string;
  bgBottom: string;
  accent: string;
  accentDark: string;
  textOnBg: string;
}

export const STORY_CARD_THEMES: StoryCardTheme[] = [
  {
    id: 'emerald',
    name: 'Classic Green',
    bgTop: '#58CC02',
    bgBottom: '#46A302',
    accent: '#FFC800',
    accentDark: '#E5A400',
    textOnBg: '#FFFFFF',
  },
  {
    id: 'crush',
    name: 'Violet Crush',
    bgTop: '#CE82FF',
    bgBottom: '#8C44D6',
    accent: '#FFC800',
    accentDark: '#E5A400',
    textOnBg: '#FFFFFF',
  },
  {
    id: 'roast',
    name: 'Crimson Roast',
    bgTop: '#FF4B4B',
    bgBottom: '#C92A2A',
    accent: '#FFC800',
    accentDark: '#E5A400',
    textOnBg: '#FFFFFF',
  },
  {
    id: 'gold',
    name: 'Gold 2026',
    bgTop: '#FFC800',
    bgBottom: '#F59E0B',
    accent: '#58CC02',
    accentDark: '#46A302',
    textOnBg: '#3C3C3C',
  },
];

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, 8);
}

function extractDisplayHost(siteUrl: string): string {
  try {
    return new URL(siteUrl).host;
  } catch {
    return 'unfiltered26.vercel.app';
  }
}

export interface RenderStoryCardOptions {
  canvas: HTMLCanvasElement;
  username: string;
  prompt: string;
  siteUrl: string;
  replyMessage?: string;
  categoryLabel?: string;
  theme: StoryCardTheme;
}

export function renderStoryCardCanvas({
  canvas,
  username,
  prompt,
  siteUrl,
  replyMessage,
  categoryLabel,
  theme,
}: RenderStoryCardOptions): void {
  const W = 1080;
  const H = 1920;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const displayHost = extractDisplayHost(siteUrl);

  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, theme.bgTop);
  grad.addColorStop(1, theme.bgBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  ctx.globalAlpha = 0.12;
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(160, 260, 180, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(960, 1620, 260, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const badgeW = 390;
  const badgeH = 92;
  const badgeX = (W - badgeW) / 2;
  const badgeY = 170;
  drawRoundedRect(ctx, badgeX, badgeY + 10, badgeW, badgeH, 46);
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  ctx.fill();
  drawRoundedRect(ctx, badgeX, badgeY, badgeW, badgeH, 46);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();

  ctx.font = '900 44px "Nunito", "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = '#3C3C3C';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Unfiltered26', W / 2, badgeY + badgeH / 2 + 2);

  ctx.font = '800 38px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = theme.textOnBg;
  ctx.globalAlpha = 0.95;
  ctx.fillText(`@${username}`, W / 2, 330);
  ctx.globalAlpha = 1;

  const cardX = 84;
  const cardW = W - 168;
  const cardY = replyMessage ? 430 : 490;
  const cardH = replyMessage ? 880 : 760;

  drawRoundedRect(ctx, cardX, cardY + 20, cardW, cardH, 48);
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fill();

  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 48);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#E5E5E5';
  ctx.stroke();

  if (replyMessage) {
    ctx.save();
    drawRoundedRect(ctx, cardX, cardY, cardW, 470, 48);
    ctx.clip();
    ctx.fillStyle = '#3C3C3C';
    ctx.fillRect(cardX, cardY, cardW, 470);
    ctx.restore();

    ctx.font = '800 28px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillStyle = theme.accent;
    ctx.textAlign = 'center';
    ctx.fillText('ANONYMOUS CONFESSION', W / 2, cardY + 76);

    ctx.font = '800 50px "Nunito", "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillStyle = '#FFFFFF';
    const msgLines = wrapText(ctx, replyMessage, cardW - 120);
    const startY = cardY + 245 - ((msgLines.length - 1) * 64) / 2;
    msgLines.forEach((line, i) => {
      ctx.fillText(line, W / 2, startY + i * 64);
    });

    ctx.font = '700 32px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillStyle = '#777777';
    ctx.fillText('My reply:', W / 2, cardY + 550);

    drawRoundedRect(ctx, cardX + 64, cardY + 600, cardW - 128, 190, 28);
    ctx.fillStyle = '#F7F7F7';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#E5E5E5';
    ctx.stroke();

    ctx.font = '800 36px "Nunito", system-ui, sans-serif';
    ctx.fillStyle = '#58A700';
    ctx.fillText('Drop your reaction here...', W / 2, cardY + 695);
  } else {
    ctx.font = '800 30px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillStyle = '#777777';
    ctx.textAlign = 'center';
    ctx.fillText(
      (categoryLabel || '2026 ANONYMOUS PROMPT').toUpperCase(),
      W / 2,
      cardY + 95
    );

    ctx.font = '900 62px "Nunito", "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillStyle = '#3C3C3C';
    const lines = wrapText(ctx, prompt, cardW - 140);
    const startY = cardY + cardH / 2 + 20 - ((lines.length - 1) * 80) / 2;
    lines.forEach((line, idx) => {
      ctx.fillText(line, W / 2, startY + idx * 80);
    });
  }

  const stickerY = cardY + cardH + 110;
  const stickerW = 680;
  const stickerH = 126;
  const stickerX = (W - stickerW) / 2;

  drawRoundedRect(ctx, stickerX, stickerY + 12, stickerW, stickerH, 36);
  ctx.fillStyle = theme.accentDark;
  ctx.fill();
  drawRoundedRect(ctx, stickerX, stickerY, stickerW, stickerH, 36);
  ctx.fillStyle = theme.accent;
  ctx.fill();

  ctx.font = '900 40px "Nunito", "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = theme.accent === '#FFC800' ? '#3C3C3C' : '#FFFFFF';
  ctx.fillText('TAP LINK TO ANSWER', W / 2, stickerY + stickerH / 2 + 2);

  ctx.font = '800 34px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = theme.textOnBg;
  ctx.globalAlpha = 0.92;
  ctx.fillText(`${displayHost}/u/${username}`, W / 2, 1730);
  ctx.globalAlpha = 0.75;
  ctx.font = '700 28px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('100% Anonymous • Unfiltered26', W / 2, 1785);
  ctx.globalAlpha = 1;
}

export async function shareOrDownloadStoryCard(
  canvas: HTMLCanvasElement,
  filename: string,
  shareText: string
): Promise<'shared' | 'downloaded'> {
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), 'image/png', 1)
  );
  if (!blob) throw new Error('Could not export image.');

  const file = new File([blob], filename, { type: 'image/png' });
  if (
    typeof navigator !== 'undefined' &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [file] }) &&
    typeof navigator.share === 'function'
  ) {
    try {
      await navigator.share({
        title: 'Unfiltered26',
        text: shareText,
        files: [file],
      });
      return 'shared';
    } catch {
      // User dismissed share sheet; fall through to file download
    }
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  return 'downloaded';
}
