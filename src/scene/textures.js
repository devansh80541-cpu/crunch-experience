import * as THREE from 'three';

function loadImage(url) {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

function drawRoundedRect(ctx, x, y, w, h, r) {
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

function drawCrimpedSeals(ctx, W, H, baseColor) {
  const sealH = Math.round(H * 0.068);
  // Top & bottom base darken
  const topGrad = ctx.createLinearGradient(0, 0, 0, sealH);
  topGrad.addColorStop(0, 'rgba(0,0,0,0.22)');
  topGrad.addColorStop(0.75, 'rgba(0,0,0,0.06)');
  topGrad.addColorStop(1, 'rgba(0,0,0,0.26)');
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, W, sealH);
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 0, W, sealH);

  const botGrad = ctx.createLinearGradient(0, H - sealH, 0, H);
  botGrad.addColorStop(0, 'rgba(0,0,0,0.28)');
  botGrad.addColorStop(0.25, 'rgba(0,0,0,0.05)');
  botGrad.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, H - sealH, W, sealH);
  ctx.fillStyle = botGrad;
  ctx.fillRect(0, H - sealH, W, sealH);

  // Fine vertical heat-seal crimp lines
  for (let x = 0; x < W; x += 12) {
    ctx.fillStyle = x % 24 === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.18)';
    ctx.fillRect(x, 0, 4, sealH);
    ctx.fillRect(x, H - sealH, 4, sealH);
  }

  // Horizontal fold crease
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(0, sealH - 3, W, 3);
  ctx.fillRect(0, H - sealH, W, 3);
}

function drawLaysEmblem(ctx, cx, cy, radius) {
  ctx.save();
  ctx.translate(cx, cy);

  // Soft outer drop shadow
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.34)';
  ctx.shadowBlur = 34;
  ctx.shadowOffsetY = 14;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fillStyle = '#FFC812';
  ctx.fill();
  ctx.restore();

  // Golden sun radial gradient
  const sun = ctx.createRadialGradient(-radius * 0.22, -radius * 0.28, radius * 0.08, 0, 0, radius);
  sun.addColorStop(0, '#FFF885');
  sun.addColorStop(0.55, '#FFCC0A');
  sun.addColorStop(1, '#E09700');
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fillStyle = sun;
  ctx.fill();

  // Glossy inner rim highlight
  ctx.lineWidth = Math.max(4, radius * 0.032);
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.stroke();

  // Curved top-left specular arc
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.87, Math.PI * 1.12, Math.PI * 1.88);
  ctx.lineWidth = radius * 0.09;
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(255,255,255,0.32)';
  ctx.stroke();

  // Iconic sweeping red ribbon banner
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.99, 0, Math.PI * 2);
  ctx.clip();

  const ribW = radius * 2.25;
  const ribTop = -radius * 0.26;
  const ribBot = radius * 0.34;
  const ribGrad = ctx.createLinearGradient(0, ribTop, 0, ribBot);
  ribGrad.addColorStop(0, '#FF2B2B');
  ribGrad.addColorStop(0.5, '#D9141E');
  ribGrad.addColorStop(1, '#9E0A12');

  ctx.beginPath();
  ctx.moveTo(-ribW * 0.5, ribTop + radius * 0.06);
  ctx.quadraticCurveTo(0, ribTop - radius * 0.16, ribW * 0.5, ribTop + radius * 0.06);
  ctx.lineTo(ribW * 0.5, ribBot + radius * 0.06);
  ctx.quadraticCurveTo(0, ribBot - radius * 0.14, -ribW * 0.5, ribBot + radius * 0.06);
  ctx.closePath();
  ctx.fillStyle = ribGrad;
  ctx.shadowColor = 'rgba(0,0,0,0.28)';
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 6;
  ctx.fill();

  // Crisp gold trim along ribbon top & bottom
  ctx.shadowColor = 'transparent';
  ctx.lineWidth = Math.max(4, radius * 0.025);
  ctx.strokeStyle = '#FFE46B';
  ctx.beginPath();
  ctx.moveTo(-ribW * 0.5, ribTop + radius * 0.08);
  ctx.quadraticCurveTo(0, ribTop - radius * 0.14, ribW * 0.5, ribTop + radius * 0.08);
  ctx.stroke();

  ctx.restore();

  // Slight ribbon overhang edges outside circle
  ctx.save();
  const wingGrad = ctx.createLinearGradient(0, -radius * 0.24, 0, radius * 0.34);
  wingGrad.addColorStop(0, '#F52126');
  wingGrad.addColorStop(1, '#9B0912');
  ctx.fillStyle = wingGrad;
  ctx.beginPath();
  ctx.moveTo(-radius * 1.12, -radius * 0.14);
  ctx.quadraticCurveTo(-radius * 0.9, -radius * 0.22, -radius * 0.85, -radius * 0.2);
  ctx.lineTo(-radius * 0.85, radius * 0.3);
  ctx.quadraticCurveTo(-radius * 0.98, radius * 0.32, -radius * 1.1, radius * 0.36);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(radius * 1.12, -radius * 0.14);
  ctx.quadraticCurveTo(radius * 0.9, -radius * 0.22, radius * 0.85, -radius * 0.2);
  ctx.lineTo(radius * 0.85, radius * 0.3);
  ctx.quadraticCurveTo(radius * 0.98, radius * 0.32, radius * 1.1, radius * 0.36);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Wordmark "Lay's"
  ctx.save();
  ctx.rotate(-0.08);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `400 ${Math.round(radius * 0.66)}px 'Pacifico', Georgia, serif`;
  ctx.shadowColor = 'rgba(0,0,0,0.42)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 6;
  ctx.lineWidth = Math.max(4, radius * 0.03);
  ctx.strokeStyle = 'rgba(90, 6, 10, 0.55)';
  ctx.strokeText("Lay's", 0, radius * 0.02);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText("Lay's", 0, radius * 0.02);
  ctx.restore();

  ctx.restore();
}

function drawFallbackChips(ctx, W, H, flavor) {
  ctx.save();
  const chips = [
    { x: W * 0.34, y: H * 0.72, rx: 140, ry: 95, r: -0.25 },
    { x: W * 0.64, y: H * 0.76, rx: 165, ry: 112, r: 0.18 },
    { x: W * 0.5, y: H * 0.84, rx: 155, ry: 98, r: -0.06 },
  ];
  chips.forEach((c) => {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.r);
    ctx.shadowColor = 'rgba(0,0,0,0.38)';
    ctx.shadowBlur = 28;
    ctx.shadowOffsetY = 16;
    const g = ctx.createRadialGradient(-c.rx * 0.25, -c.ry * 0.2, 12, 0, 0, c.rx);
    g.addColorStop(0, '#FFF1A8');
    g.addColorStop(0.55, flavor.chipTint);
    g.addColorStop(1, '#9E5409');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, 0, c.rx, c.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });
  ctx.restore();
}

function drawCenterVerticalBand(ctx, W, H, flavor) {
  // Subtle authentic central black/dark stripe on packs like Barbecue & Flamin' Hot
  if (flavor.id === 'flamin-hot' || flavor.id === 'barbecue') {
    const bw = W * 0.22;
    const g = ctx.createLinearGradient(0, 0, 0, H * 0.5);
    g.addColorStop(0, 'rgba(12,8,8,0.88)');
    g.addColorStop(1, 'rgba(12,8,8,0.0)');
    ctx.fillStyle = g;
    ctx.fillRect((W - bw) / 2, 0, bw, H * 0.5);
  }
}

export async function createPackTextures(flavor) {
  const W = 1024;
  const H = 1536;

  // Load food photography cutout (pre-processed transparent PNG)
  const foodImg = await loadImage(flavor.ingredientImg);

  // ---------- FRONT TEXTURE ----------
  const fCanvas = document.createElement('canvas');
  fCanvas.width = W;
  fCanvas.height = H;
  const f = fCanvas.getContext('2d');

  // Rich base foil gradient
  const bgGrad = f.createLinearGradient(0, 0, 0, H);
  bgGrad.addColorStop(0, flavor.packTop);
  bgGrad.addColorStop(0.46, flavor.packMid);
  bgGrad.addColorStop(1, flavor.packBottom);
  f.fillStyle = bgGrad;
  f.fillRect(0, 0, W, H);

  // Diagonal dynamic energy ribbons
  f.save();
  f.globalAlpha = 0.14;
  f.fillStyle = flavor.colorGlow;
  f.beginPath();
  f.moveTo(0, H * 0.18);
  f.lineTo(W, H * 0.06);
  f.lineTo(W, H * 0.3);
  f.lineTo(0, H * 0.48);
  f.closePath();
  f.fill();
  f.restore();

  // Subtle sunburst rays radiating behind emblem
  f.save();
  f.translate(W * 0.5, H * 0.33);
  for (let i = 0; i < 16; i++) {
    f.rotate((Math.PI * 2) / 16);
    f.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.03)';
    f.beginPath();
    f.moveTo(0, 0);
    f.lineTo(-90, -W);
    f.lineTo(90, -W);
    f.closePath();
    f.fill();
  }
  f.restore();

  drawCenterVerticalBand(f, W, H, flavor);

  // Radial glow behind emblem
  const glow = f.createRadialGradient(W * 0.5, H * 0.34, 40, W * 0.5, H * 0.34, 460);
  glow.addColorStop(0, 'rgba(255,255,255,0.34)');
  glow.addColorStop(0.5, 'rgba(255,255,255,0.08)');
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  f.fillStyle = glow;
  f.fillRect(0, 0, W, H * 0.72);

  // Top metallic foil highlight stripes
  const sideShade = f.createLinearGradient(0, 0, W, 0);
  sideShade.addColorStop(0, 'rgba(0,0,0,0.22)');
  sideShade.addColorStop(0.14, 'rgba(255,255,255,0.08)');
  sideShade.addColorStop(0.5, 'rgba(255,255,255,0)');
  sideShade.addColorStop(0.86, 'rgba(255,255,255,0.06)');
  sideShade.addColorStop(1, 'rgba(0,0,0,0.24)');
  f.fillStyle = sideShade;
  f.fillRect(0, 0, W, H);

  // Subtle curved bottom vignette for high contrast food shot
  const botVig = f.createLinearGradient(0, H * 0.55, 0, H);
  botVig.addColorStop(0, 'rgba(0,0,0,0)');
  botVig.addColorStop(1, 'rgba(0,0,0,0.36)');
  f.fillStyle = botVig;
  f.fillRect(0, H * 0.55, W, H * 0.45);

  // Draw photorealistic hero chips/ingredients plate on lower half
  if (foodImg) {
    f.save();
    const maxW = W * 0.94;
    const maxH = H * 0.46;
    const scale = Math.min(maxW / foodImg.width, maxH / foodImg.height);
    const dw = foodImg.width * scale;
    const dh = foodImg.height * scale;
    const dx = (W - dw) * 0.5;
    const dy = H * 0.57 + (maxH - dh) * 0.42;
    f.shadowColor = 'rgba(0,0,0,0.42)';
    f.shadowBlur = 42;
    f.shadowOffsetY = 20;
    f.drawImage(foodImg, dx, dy, dw, dh);
    f.restore();
  } else {
    drawFallbackChips(f, W, H, flavor);
  }

  // Top meta micro copy
  f.save();
  f.fillStyle = flavor.id === 'classic' || flavor.id === 'bacon-grilled-cheese' ? 'rgba(26,20,5,0.78)' : 'rgba(255,255,255,0.92)';
  f.font = '800 22px Inter, Arial, sans-serif';
  f.textAlign = 'left';
  f.fillText('NO COLORS FROM', 56, 152);
  f.fillText('ARTIFICIAL SOURCES', 56, 178);
  f.textAlign = 'right';
  const rLines = flavor.badgeRight.split('\n');
  rLines.forEach((line, idx) => f.fillText(line, W - 56, 152 + idx * 26));
  f.textAlign = 'center';
  f.font = '700 22px "JetBrains Mono", monospace';
  f.fillText('1938', W * 0.5, 166);
  f.restore();

  // Optional diagonal corner starburst badge on Salt & Vinegar / Flamin' Hot / Classic
  if (flavor.id === 'salt-vinegar' || flavor.id === 'all-dressed') {
    f.save();
    f.translate(W * 0.16, H * 0.24);
    f.rotate(-0.18);
    drawRoundedRect(f, -92, -32, 184, 64, 32);
    f.fillStyle = '#FF3838';
    f.fill();
    f.lineWidth = 4;
    f.strokeStyle = '#FFD426';
    f.stroke();
    f.fillStyle = '#FFFFFF';
    f.font = '900 24px Inter, Arial, sans-serif';
    f.textAlign = 'center';
    f.textBaseline = 'middle';
    f.fillText(flavor.id === 'salt-vinegar' ? 'BOLD TANG!' : 'FAN FAVE', 0, 2);
    f.restore();
  }

  // Iconic Lay's Sun & Ribbon Emblem
  drawLaysEmblem(f, W * 0.5, H * 0.34, 212);

  // Flavor Banner / Title Plate right under emblem
  f.save();
  const labelLines = flavor.packLabel.split('\n');
  const isFlamin = flavor.id === 'flamin-hot';
  const isDarkText = flavor.id === 'classic' || flavor.id === 'bacon-grilled-cheese';
  const bannerY = H * 0.52;

  if (flavor.id === 'sour-cream-onion' || flavor.id === 'salt-vinegar' || flavor.id === 'cheddar-sour-cream' || flavor.id === 'barbecue') {
    drawRoundedRect(f, W * 0.17, bannerY - 46, W * 0.66, labelLines.length === 1 ? 94 : 132, 22);
    f.fillStyle = flavor.id === 'barbecue' ? '#FFFFFF' : 'rgba(255,255,255,0.94)';
    f.shadowColor = 'rgba(0,0,0,0.22)';
    f.shadowBlur = 18;
    f.shadowOffsetY = 8;
    f.fill();
    f.shadowColor = 'transparent';
    f.fillStyle = flavor.id === 'barbecue' ? '#8C1D0D' : flavor.colorDeep;
  } else if (isFlamin) {
    // Fiery italic display banner
    f.fillStyle = '#FFD836';
    f.strokeStyle = '#3B0000';
    f.lineWidth = 14;
    f.lineJoin = 'round';
  } else {
    f.fillStyle = isDarkText ? '#1E1603' : '#FFFFFF';
  }

  f.textAlign = 'center';
  f.textBaseline = 'middle';
  const fontSize = labelLines.some((l) => l.length > 13) ? 54 : labelLines.length > 1 ? 62 : 76;
  f.font = isFlamin ? `400 84px 'Pacifico', Georgia, serif` : `900 ${fontSize}px 'Archivo Variable', Inter, Arial, sans-serif`;
  labelLines.forEach((line, i) => {
    const yy = bannerY + (i - (labelLines.length - 1) * 0.5) * (fontSize * 0.96) + (labelLines.length > 1 ? 14 : 2);
    if (isFlamin) {
      f.strokeText(line, W * 0.5, yy);
      f.fillText(line, W * 0.5, yy);
    } else {
      f.fillText(line, W * 0.5, yy);
    }
  });

  // Sub-label pill
  const subY = bannerY + (labelLines.length > 1 ? 114 : 74);
  f.font = '800 24px "JetBrains Mono", monospace';
  f.fillStyle = isDarkText ? 'rgba(26,20,5,0.85)' : 'rgba(255,255,255,0.92)';
  f.fillText(flavor.subLabel, W * 0.5, subY);
  f.restore();

  // Bottom packaging details
  f.save();
  f.fillStyle = isDarkText ? 'rgba(26,20,5,0.85)' : 'rgba(255,255,255,0.92)';
  f.font = '800 26px Inter, Arial, sans-serif';
  f.textAlign = 'left';
  f.fillText('POTATO CHIPS', 56, H - 144);
  f.font = '600 22px "JetBrains Mono", monospace';
  f.fillText(`NET WT. ${flavor.netWt}`, 56, H - 114);

  // Small Nutrition pill bottom-right
  drawRoundedRect(f, W - 190, H - 178, 134, 72, 14);
  f.fillStyle = 'rgba(255,255,255,0.92)';
  f.fill();
  f.fillStyle = '#14120D';
  f.textAlign = 'center';
  f.font = '900 32px Inter, Arial, sans-serif';
  f.fillText(`${flavor.calories}`, W - 123, H - 140);
  f.font = '700 13px "JetBrains Mono", monospace';
  f.fillText('CALORIES', W - 123, H - 119);
  f.restore();

  drawCrimpedSeals(f, W, H, flavor.sealColor);

  // Specular foil sheen diagonal strip for rich realism
  const sheen = f.createLinearGradient(0, 0, W, H * 0.9);
  sheen.addColorStop(0.2, 'rgba(255,255,255,0)');
  sheen.addColorStop(0.32, 'rgba(255,255,255,0.12)');
  sheen.addColorStop(0.38, 'rgba(255,255,255,0)');
  sheen.addColorStop(0.7, 'rgba(255,255,255,0.06)');
  sheen.addColorStop(0.8, 'rgba(255,255,255,0)');
  f.fillStyle = sheen;
  f.fillRect(0, 0, W, H);

  // ---------- BACK TEXTURE ----------
  const bCanvas = document.createElement('canvas');
  bCanvas.width = W;
  bCanvas.height = H;
  const b = bCanvas.getContext('2d');
  b.fillStyle = bgGrad;
  b.fillRect(0, 0, W, H);
  b.fillStyle = sideShade;
  b.fillRect(0, 0, W, H);

  const bInk = isDarkText ? '#1B1505' : '#FFFFFF';
  const bMuted = isDarkText ? 'rgba(27,21,5,0.75)' : 'rgba(255,255,255,0.82)';

  // Mini header logo on back
  drawLaysEmblem(b, W * 0.25, 225, 86);
  b.fillStyle = bInk;
  b.textAlign = 'left';
  b.font = '900 44px "Archivo Variable", Inter, Arial, sans-serif';
  b.fillText(flavor.name.toUpperCase().slice(0, 18), W * 0.38, 220);
  b.font = '600 22px "JetBrains Mono", monospace';
  b.fillStyle = bMuted;
  b.fillText('CRUNCH LAB RESERVE EDITION', W * 0.38, 258);

  // Story card on back left
  b.save();
  drawRoundedRect(b, 64, 350, 420, 460, 24);
  b.fillStyle = isDarkText ? 'rgba(255,255,255,0.45)' : 'rgba(0,0,0,0.28)';
  b.fill();
  b.fillStyle = bInk;
  b.font = '900 30px "Archivo Variable", Inter, Arial, sans-serif';
  b.fillText('FARM TO CRUNCH', 98, 412);
  b.font = '500 24px Inter, Arial, sans-serif';
  b.fillStyle = bMuted;
  wrapText(b, flavor.desc, 98, 462, 352, 36);
  b.fillStyle = bInk;
  b.font = '800 20px "JetBrains Mono", monospace';
  b.fillText('INGREDIENTS:', 98, 650);
  b.font = '500 18px Inter, Arial, sans-serif';
  b.fillStyle = bMuted;
  wrapText(b, flavor.ingredientsText, 98, 682, 352, 26);
  b.restore();

  // Nutrition Facts box on back right
  b.save();
  drawRoundedRect(b, 520, 350, 440, 620, 18);
  b.fillStyle = '#FFFFFF';
  b.fill();
  b.strokeStyle = '#14120D';
  b.lineWidth = 6;
  b.stroke();
  b.fillStyle = '#14120D';
  b.font = '900 54px Inter, Arial, sans-serif';
  b.fillText('Nutrition Facts', 548, 416);
  b.fillRect(548, 434, 384, 14);
  b.font = '700 24px Inter, Arial, sans-serif';
  b.fillText('About 8 servings per bag', 548, 474);
  b.fillRect(548, 490, 384, 6);
  b.font = '900 38px Inter, Arial, sans-serif';
  b.fillText('Calories', 548, 540);
  b.textAlign = 'right';
  b.font = '900 62px Inter, Arial, sans-serif';
  b.fillText(`${flavor.calories}`, 932, 546);
  b.textAlign = 'left';
  b.fillRect(548, 566, 384, 10);
  const rows = [
    ['Total Fat 10g', '13%'],
    ['Saturated Fat 1.5g', '8%'],
    ['Trans Fat 0g', ''],
    ['Sodium ' + flavor.sodium, '8%'],
    ['Total Carb. 15g', '5%'],
    ['Dietary Fiber 1g', '4%'],
    ['Protein 2g', ''],
  ];
  rows.forEach(([lbl, pct], idx) => {
    const ry = 616 + idx * 46;
    b.font = '700 23px Inter, Arial, sans-serif';
    b.fillText(lbl, 548, ry);
    b.textAlign = 'right';
    b.fillText(pct, 932, ry);
    b.textAlign = 'left';
    b.fillRect(548, ry + 14, 384, 2);
  });
  b.restore();

  // Back Barcode
  b.save();
  drawRoundedRect(b, 560, 1080, 360, 210, 12);
  b.fillStyle = '#FFFFFF';
  b.fill();
  let bx = 594;
  for (let i = 0; i < 42; i++) {
    const bw = (i * 7 + flavor.name.length) % 4 === 0 ? 7 : 3;
    b.fillStyle = '#14120D';
    b.fillRect(bx, 1106, bw, 134);
    bx += bw + (i % 3 === 0 ? 5 : 3);
    if (bx > 888) break;
  }
  b.fillStyle = '#14120D';
  b.font = '700 22px "JetBrains Mono", monospace';
  b.textAlign = 'center';
  b.fillText(`0 28400 00${flavor.index}4 9`, 740, 1268);
  b.restore();

  // Center vertical folded back fin shadow
  const fin = b.createLinearGradient(W * 0.45, 0, W * 0.55, 0);
  fin.addColorStop(0, 'rgba(0,0,0,0)');
  fin.addColorStop(0.45, 'rgba(0,0,0,0.34)');
  fin.addColorStop(0.5, 'rgba(255,255,255,0.28)');
  fin.addColorStop(0.55, 'rgba(0,0,0,0.24)');
  fin.addColorStop(1, 'rgba(0,0,0,0)');
  b.fillStyle = fin;
  b.fillRect(W * 0.45, 0, W * 0.1, H);

  drawCrimpedSeals(b, W, H, flavor.sealColor);

  const frontTex = new THREE.CanvasTexture(fCanvas);
  frontTex.colorSpace = THREE.SRGBColorSpace;
  frontTex.anisotropy = 4;

  const backTex = new THREE.CanvasTexture(bCanvas);
  backTex.colorSpace = THREE.SRGBColorSpace;
  backTex.anisotropy = 4;

  return { frontTex, backTex };
}

function wrapText(ctx, text, x, y, maxW, lineH) {
  const words = text.split(' ');
  let line = '';
  let cy = y;
  for (let n = 0; n < words.length; n++) {
    const test = line + words[n] + ' ';
    if (ctx.measureText(test).width > maxW && n > 0) {
      ctx.fillText(line.trim(), x, cy);
      line = words[n] + ' ';
      cy += lineH;
    } else {
      line = test;
    }
  }
  ctx.fillText(line.trim(), x, cy);
}

// Shared procedural foil crinkle bump texture for metallic bag sheen
let cachedFoilBump = null;
export function getFoilBumpTexture() {
  if (cachedFoilBump) return cachedFoilBump;
  const W = 512;
  const H = 768;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, W, H);

  // Soft organic foil crinkles
  for (let i = 0; i < 65; i++) {
    const x = Math.random() * W;
    const y = Math.random() * H;
    const rx = 25 + Math.random() * 120;
    const ry = 8 + Math.random() * 44;
    const ang = (Math.random() - 0.5) * Math.PI;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, rx);
    const bright = Math.random() > 0.5 ? 215 : 48;
    g.addColorStop(0, `rgba(${bright},${bright},${bright},0.16)`);
    g.addColorStop(1, 'rgba(128,128,128,0)');
    ctx.fillStyle = g;
    ctx.scale(1, ry / rx);
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Heat-seal crimp ridges on top & bottom
  const sealH = H * 0.068;
  for (let x = 0; x < W; x += 6) {
    ctx.fillStyle = x % 12 === 0 ? 'rgba(255,255,255,0.55)' : 'rgba(0,0,0,0.55)';
    ctx.fillRect(x, 0, 3, sealH);
    ctx.fillRect(x, H - sealH, 3, sealH);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  cachedFoilBump = tex;
  return tex;
}
