(() => {
  'use strict';

  // ==========================================================================
  // SPRINT GO! 100M — NEO-BRUTALIST RESULT CARD GENERATOR (1200x675 PNG)
  // ==========================================================================
  const CARD_W = 1200;
  const CARD_H = 675;

  function drawRoundRect(ctx, x, y, w, h, r) {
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

  function drawBrutalBox(ctx, x, y, w, h, r, fill, shadowOffset = 8, lineWidth = 4) {
    if (shadowOffset > 0) {
      drawRoundRect(ctx, x + shadowOffset, y + shadowOffset, w, h, r);
      ctx.fillStyle = '#111111';
      ctx.fill();
    }

    drawRoundRect(ctx, x, y, w, h, r);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }

  function getTierVisuals(tier) {
    switch (tier) {
      case 'WORLD RECORD!':
        return { pillFill: '#fde047', pillText: '#111111', heroFill: '#fef9c3' };
      case 'GOLD MEDAL':
        return { pillFill: '#facc15', pillText: '#111111', heroFill: '#fefce8' };
      case 'SILVER MEDAL':
        return { pillFill: '#e2e8f0', pillText: '#111111', heroFill: '#f8fafc' };
      case 'BRONZE MEDAL':
        return { pillFill: '#fdba74', pillText: '#111111', heroFill: '#fff7ed' };
      default:
        return { pillFill: '#bbf7d0', pillText: '#111111', heroFill: '#f0fdf4' };
    }
  }

  function renderResultCardCanvas(data) {
    const canvas = document.createElement('canvas');
    canvas.width = CARD_W;
    canvas.height = CARD_H;
    const ctx = canvas.getContext('2d');

    const tier = data.tier || 'FINISHED';
    const visuals = getTierVisuals(tier);
    const char = data.character;

    // 1. Clean Warm Cream Background + Subtle Polka Dots
    ctx.fillStyle = '#f3ecdc';
    ctx.fillRect(0, 0, CARD_W, CARD_H);

    ctx.fillStyle = '#ddd3bd';
    for (let y = 24; y < CARD_H; y += 28) {
      for (let x = 24; x < CARD_W; x += 28) {
        ctx.fillRect(x, y, 3, 3);
      }
    }

    // Main Neo-Brutalist Frame
    drawBrutalBox(ctx, 32, 30, CARD_W - 76, CARD_H - 72, 22, '#fffdf5', 12, 4.5);

    // 2. Top Header: Brand + Medal Pill
    drawBrutalBox(ctx, 64, 58, 52, 52, 12, '#facc15', 4, 3.5);
    // Lightning / Sprint Bolt Icon
    ctx.fillStyle = '#111111';
    ctx.beginPath();
    ctx.moveTo(94, 67);
    ctx.lineTo(79, 86);
    ctx.lineTo(89, 86);
    ctx.lineTo(85, 102);
    ctx.lineTo(102, 81);
    ctx.lineTo(92, 81);
    ctx.closePath();
    ctx.fill();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#111111';
    ctx.font = '700 34px "Space Grotesk", "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Sprint Go! 100M', 132, 88);

    ctx.fillStyle = '#4b5563';
    ctx.font = '700 13px "JetBrains Mono", monospace';
    ctx.fillText("LARI 100M '85  •  OFFICIAL RESULT CARD", 133, 108);

    ctx.font = '800 18px "Plus Jakarta Sans", sans-serif';
    const statusW = Math.max(196, ctx.measureText(tier).width + 52);
    const statusX = CARD_W - 78 - statusW;
    drawBrutalBox(ctx, statusX, 60, statusW, 46, 10, visuals.pillFill, 4, 3.5);

    ctx.textAlign = 'center';
    ctx.fillStyle = visuals.pillText;
    ctx.fillText(tier, statusX + statusW / 2, 90);

    // Header divider
    ctx.fillStyle = '#111111';
    ctx.fillRect(64, 128, CARD_W - 140, 3);

    // 3. Left Column: 16-bit Sprinter Showcase
    const leftX = 64;
    const leftY = 152;
    const leftW = 348;
    const leftH = 424;

    drawBrutalBox(ctx, leftX, leftY, leftW, leftH, 16, '#f7f0de', 6, 3.5);

    const stageX = leftX + 18;
    const stageY = leftY + 18;
    const stageW = leftW - 36;
    const stageH = 232;

    ctx.save();
    drawRoundRect(ctx, stageX, stageY, stageW, stageH, 11);
    ctx.clip();

    // 16-bit sky, grass, terracotta track + checkered finish strip
    ctx.fillStyle = '#3f8ee8';
    ctx.fillRect(stageX, stageY, stageW, 134);
    ctx.fillStyle = '#5faef9';
    ctx.fillRect(stageX, stageY + 134, stageW, 38);
    ctx.fillStyle = '#2e7d32';
    ctx.fillRect(stageX, stageY + 172, stageW, 18);
    ctx.fillStyle = '#a83e26';
    ctx.fillRect(stageX, stageY + 190, stageW, 48);
    ctx.fillStyle = '#f5f2ea';
    ctx.fillRect(stageX, stageY + 190, stageW, 3);

    // Checkered finish line behind sprinter
    const finX = stageX + 62;
    for (let r = 0; r < 6; r++) {
      for (let c = 0; c < 2; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#ffffff' : '#111111';
        ctx.fillRect(finX + c * 6, stageY + 193 + r * 6, 6, 6);
      }
    }

    // Crisp retro confetti
    const confettiCols = ['#fde047', '#ef4444', '#4ade80', '#ffffff', '#38bdf8'];
    for (let i = 0; i < 18; i++) {
      ctx.fillStyle = confettiCols[i % confettiCols.length];
      const cx = stageX + ((i * 53 + 19) % (stageW - 20)) + 10;
      const cy = stageY + ((i * 37 + 14) % 120) + 12;
      ctx.fillRect(cx, cy, 6, 6);
    }

    // 16-bit Character Sprite
    ctx.imageSmoothingEnabled = false;
    const spriteCenterX = stageX + stageW / 2 + 8;
    const spriteFootY = stageY + 216;

    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.fillRect(spriteCenterX - 42, spriteFootY - 6, 84, 12);

    if (window.SprintCharacters) {
      ctx.save();
      ctx.translate(spriteCenterX, spriteFootY);
      window.SprintCharacters.drawAthleteSprite(
        ctx,
        char,
        {
          celebrate: true,
          bodyLean: 1,
          crouch: 0,
          legFront: 5,
          legBack: -5,
          animTime: 0.4,
        },
        3.5
      );
      ctx.restore();
    }
    ctx.restore();

    drawRoundRect(ctx, stageX, stageY, stageW, stageH, 11);
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Name + Gender pill
    ctx.textAlign = 'left';
    ctx.fillStyle = '#111111';
    ctx.font = '700 30px "Space Grotesk", "Plus Jakarta Sans", sans-serif';
    ctx.fillText(char.name, leftX + 20, leftY + 294);

    const nameW = ctx.measureText(char.name).width;
    const gX = leftX + 20 + nameW + 12;
    const genderFill = char.gender === 'Cewek' ? '#fbcfe8' : '#bfdbfe';
    drawBrutalBox(ctx, gX, leftY + 269, 76, 28, 7, genderFill, 2, 2.5);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#111111';
    ctx.font = '800 12px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(char.gender.toUpperCase(), gX + 38, leftY + 288);

    // Ability Card
    drawBrutalBox(ctx, leftX + 20, leftY + 314, leftW - 40, 88, 11, '#fffdf5', 4, 3);

    drawBrutalBox(ctx, leftX + 32, leftY + 328, 134, 24, 6, '#111111', 0, 2);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fde047';
    ctx.font = '800 10.5px "JetBrains Mono", monospace';
    ctx.fillText(char.abilityName.toUpperCase(), leftX + 99, leftY + 344);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#111111';
    ctx.font = '700 14px "Space Grotesk", "Plus Jakarta Sans", sans-serif';
    ctx.fillText(char.abilityTag, leftX + 174, leftY + 345);

    ctx.fillStyle = '#374151';
    ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
    const shortDesc =
      char.description.length > 44
        ? char.description.slice(0, 43) + '…'
        : char.description;
    ctx.fillText(shortDesc, leftX + 32, leftY + 382);

    // 4. Right Column: Giant Finish Time Hero + 4 Telemetry Boxes
    const rightX = 440;
    const rightY = 152;
    const rightW = CARD_W - rightX - 76;

    drawBrutalBox(ctx, rightX, rightY, rightW, 224, 16, visuals.heroFill, 6, 3.5);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#4b5563';
    ctx.font = '800 13px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('OFFICIAL 100M FINISH TIME', rightX + 28, rightY + 38);

    if (data.isNewRecord) {
      const recW = 224;
      const recX = rightX + rightW - recW - 22;
      drawBrutalBox(ctx, recX, rightY + 18, recW, 32, 8, '#fde047', 3, 2.5);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#111111';
      ctx.font = '800 11.5px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('★ NEW PERSONAL BEST! ★', recX + recW / 2, rightY + 39);
    }

    // Giant Time Figure
    ctx.textAlign = 'left';
    const timeStr = data.time.toFixed(2).padStart(5, '0');
    ctx.fillStyle = '#111111';
    ctx.font = '700 104px "Space Grotesk", "Plus Jakarta Sans", sans-serif';
    ctx.fillText(timeStr, rightX + 26, rightY + 152);

    const numW = ctx.measureText(timeStr).width;
    ctx.fillStyle = '#111111';
    ctx.font = '700 36px "Space Grotesk", "Plus Jakarta Sans", sans-serif';
    ctx.fillText('s', rightX + 38 + numW, rightY + 152);

    ctx.fillStyle = '#374151';
    ctx.font = '700 15px "JetBrains Mono", monospace';
    const avgSpeed = (100 / Math.max(0.1, data.time)).toFixed(2);
    ctx.fillText(`AVG SPEED ${avgSpeed} m/s  •  SOLO TIME-ATTACK`, rightX + 28, rightY + 196);

    // 4 Compact Telemetry Cards (2x2 or 4-up row) -> 4 clean boxes side-by-side
    const statY = rightY + 244;
    const statGap = 12;
    const statW = Math.floor((rightW - statGap * 3) / 4);
    const statH = 180;

    const stats = [
      {
        label: 'TOP SPEED',
        value: `${data.topSpeed.toFixed(1)}`,
        unit: 'm/s',
        sub: `${Math.round(data.topSpeed * 3.6)} km/h`,
        fill: '#fffdf5',
      },
      {
        label: 'REACTION',
        value: data.reactionTime !== null ? `${data.reactionTime.toFixed(2)}` : '--',
        unit: 's',
        sub:
          data.reactionTime !== null && data.reactionTime <= char.stats.perfectWindow
            ? 'Perfect Start!'
            : 'Start Block',
        fill:
          data.reactionTime !== null && data.reactionTime <= char.stats.perfectWindow
            ? '#dcfce7'
            : '#fffdf5',
      },
      {
        label: '50M SPLIT',
        value: data.split50 !== null ? `${data.split50.toFixed(2)}` : '--',
        unit: 's',
        sub: 'Halfway Mark',
        fill: '#fffdf5',
      },
      {
        label: 'PERSONAL BEST',
        value: data.bestTime > 0 ? `${data.bestTime.toFixed(2)}` : '--.--',
        unit: 's',
        sub: data.isNewRecord ? 'New Record!' : 'Best Time',
        fill: '#fef9c3',
      },
    ];

    stats.forEach((st, idx) => {
      const sx = rightX + idx * (statW + statGap);
      drawBrutalBox(ctx, sx, statY, statW, statH, 14, st.fill, 5, 3);

      ctx.textAlign = 'left';
      ctx.fillStyle = '#4b5563';
      ctx.font = '800 11px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(st.label, sx + 14, statY + 34);

      ctx.fillStyle = '#111111';
      ctx.font = '700 34px "Space Grotesk", "Plus Jakarta Sans", sans-serif';
      ctx.fillText(st.value, sx + 14, statY + 100);

      if (st.unit) {
        const vw = ctx.measureText(st.value).width;
        ctx.fillStyle = '#4b5563';
        ctx.font = '700 15px "JetBrains Mono", monospace';
        ctx.fillText(st.unit, sx + 18 + vw, statY + 100);
      }

      ctx.fillStyle = '#374151';
      ctx.font = '700 12px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(st.sub, sx + 14, statY + 146);
    });

    // 5. Footer Strip
    const nowDate = new Date();
    const dateStr = nowDate.toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });

    ctx.textAlign = 'left';
    ctx.fillStyle = '#4b5563';
    ctx.font = '700 12.5px "JetBrains Mono", monospace';
    ctx.fillText('ATLETIGO! • CREATED BY GEE271', 64, CARD_H - 64);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#111111';
    ctx.fillText(`${dateStr.toUpperCase()}  •  ${char.name.toUpperCase()} (${char.abilityName.toUpperCase()})`, CARD_W - 76, CARD_H - 64);

    return canvas;
  }

  function generateBlob(data) {
    return new Promise((resolve, reject) => {
      try {
        const cardCanvas = renderResultCardCanvas(data);
        if (cardCanvas.toBlob) {
          cardCanvas.toBlob((blob) => {
            if (blob) resolve(blob);
            else reject(new Error('Gagal membuat gambar PNG.'));
          }, 'image/png');
        } else {
          const dataUrl = cardCanvas.toDataURL('image/png');
          const bin = atob(dataUrl.split(',')[1]);
          const arr = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
          resolve(new Blob([arr], { type: 'image/png' }));
        }
      } catch (err) {
        reject(err);
      }
    });
  }

  function buildFilename(data) {
    const timeSlug = `${data.time.toFixed(2)}s`;
    return `sprint-go-100m-${timeSlug}.png`;
  }

  function buildShareText(data) {
    const char = data.character;
    const bestStr = data.bestTime > 0 ? `${data.bestTime.toFixed(2)} s` : '--';
    const recNote = data.isNewRecord ? ' ★ NEW PERSONAL BEST!' : '';
    const reactStr = data.reactionTime !== null ? `${data.reactionTime.toFixed(2)}s` : '--';
    return `⚡ Sprint Go! 100M: ${data.time.toFixed(2)} s (${data.tier})${recNote} | ${char.name} [${char.abilityName}] • Top ${data.topSpeed.toFixed(1)} m/s • React ${reactStr} | Best: ${bestStr}`;
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  async function copyTextToClipboard(text) {
    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch {
        // Fall through
      }
    }
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  }

  async function downloadCard(data) {
    const blob = await generateBlob(data);
    const filename = buildFilename(data);
    downloadBlob(blob, filename);
    return filename;
  }

  async function shareCard(data) {
    const blob = await generateBlob(data);
    const filename = buildFilename(data);
    const shareText = buildShareText(data);
    const file = new File([blob], filename, { type: 'image/png' });

    if (
      typeof navigator.share === 'function' &&
      typeof navigator.canShare === 'function' &&
      navigator.canShare({ files: [file] })
    ) {
      try {
        await navigator.share({
          title: 'Sprint Go! 100M — Official Result Card',
          text: shareText,
          files: [file],
        });
        return { mode: 'shared', filename };
      } catch (err) {
        if (err && err.name === 'AbortError') {
          return { mode: 'cancelled', filename };
        }
      }
    }

    downloadBlob(blob, filename);
    const copied = await copyTextToClipboard(shareText);
    return { mode: copied ? 'downloaded+copied' : 'downloaded', filename };
  }

  window.SprintResultCard = {
    renderResultCardCanvas,
    generateBlob,
    buildFilename,
    buildShareText,
    downloadBlob,
    downloadCard,
    shareCard,
  };
})();
