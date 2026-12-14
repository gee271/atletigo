(() => {
  'use strict';

  // ==========================================================================
  // HIGH JUMP GO! — NEO-BRUTALIST RESULT CARD GENERATOR (1200x675 PNG)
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

  function renderResultCardCanvas(data) {
    const canvas = document.createElement('canvas');
    canvas.width = CARD_W;
    canvas.height = CARD_H;
    const ctx = canvas.getContext('2d');

    const isFoul = data.status === 'FOUL';
    const isSweet = data.status === 'SWEET CLEAR!';
    const char = data.character;

    const statusFill = isFoul ? '#ef4444' : isSweet ? '#4ade80' : '#facc15';
    const statusTextCol = isFoul ? '#ffffff' : '#111111';
    const heroFill = isFoul ? '#fef2f2' : isSweet ? '#f0fdf4' : '#fffdf5';

    // 1. Clean Warm Cream Background
    ctx.fillStyle = '#f3ecdc';
    ctx.fillRect(0, 0, CARD_W, CARD_H);

    ctx.fillStyle = '#ddd3bd';
    for (let y = 24; y < CARD_H; y += 28) {
      for (let x = 24; x < CARD_W; x += 28) {
        ctx.fillRect(x, y, 3, 3);
      }
    }

    drawBrutalBox(ctx, 32, 30, CARD_W - 76, CARD_H - 72, 22, '#fffdf5', 12, 4.5);

    // 2. Top Header
    drawBrutalBox(ctx, 64, 58, 52, 52, 12, '#ef4444', 4, 3.5);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(74, 95);
    ctx.quadraticCurveTo(90, 68, 106, 86);
    ctx.moveTo(78, 89);
    ctx.lineTo(102, 89);
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#111111';
    ctx.font = '700 34px "Space Grotesk", "Plus Jakarta Sans", sans-serif';
    ctx.fillText('High Jump Go!', 132, 88);

    ctx.fillStyle = '#4b5563';
    ctx.font = '700 13px "JetBrains Mono", monospace';
    ctx.fillText("LOMPAT TINGGI '85  •  OFFICIAL RESULT CARD", 133, 108);

    const statusLabel = data.status || 'RESULT';
    ctx.font = '800 19px "Plus Jakarta Sans", sans-serif';
    const statusW = Math.max(182, ctx.measureText(statusLabel).width + 52);
    const statusX = CARD_W - 78 - statusW;
    drawBrutalBox(ctx, statusX, 60, statusW, 46, 10, statusFill, 4, 3.5);

    ctx.textAlign = 'center';
    ctx.fillStyle = statusTextCol;
    ctx.fillText(statusLabel, statusX + statusW / 2, 90);

    ctx.fillStyle = '#111111';
    ctx.fillRect(64, 128, CARD_W - 140, 3);

    // 3. Left Column: 16-bit Character + Mat Showcase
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

    // 16-bit sky, grass, track, upright + crossbar, and blue/red elastic mat
    ctx.fillStyle = '#3f8ee8';
    ctx.fillRect(stageX, stageY, stageW, 134);
    ctx.fillStyle = '#5faef9';
    ctx.fillRect(stageX, stageY + 134, stageW, 38);
    ctx.fillStyle = '#2e7d32';
    ctx.fillRect(stageX, stageY + 172, stageW, 18);
    ctx.fillStyle = '#a83e26';
    ctx.fillRect(stageX, stageY + 190, stageW, 48);

    // Upright pole & bar on left side of mini stage
    const poleX = stageX + 42;
    ctx.fillStyle = '#1a1410';
    ctx.fillRect(poleX - 3, stageY + 70, 6, 128);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(poleX - 2, stageY + 71, 4, 126);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(poleX - 4, stageY + 96, 12, 4);
    ctx.fillStyle = isFoul ? '#ef4444' : '#f8fafc';
    ctx.fillRect(poleX + 2, stageY + 92, 18, 4);

    // Thick Blue/Red Landing Mat under the athlete
    const matX = stageX + 64;
    const matW = stageW - 86;
    const matY = stageY + 166;
    ctx.fillStyle = '#1a1410';
    ctx.fillRect(matX - 2, matY - 2, matW + 4, 42);
    ctx.fillStyle = '#2563eb';
    ctx.fillRect(matX, matY, matW, 13);
    ctx.fillStyle = '#60a5fa';
    ctx.fillRect(matX, matY, matW, 3);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(matX, matY + 13, matW, 3);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(matX, matY + 16, matW, 22);

    ctx.imageSmoothingEnabled = false;
    const spriteCenterX = matX + matW * 0.52;
    const spriteFootY = matY + 4;

    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.fillRect(spriteCenterX - 36, spriteFootY - 4, 72, 8);

    if (window.HighJumpCharacters) {
      ctx.save();
      ctx.translate(spriteCenterX, spriteFootY);
      window.HighJumpCharacters.drawAthleteSprite(
        ctx,
        char,
        {
          celebrate: !isFoul,
          disappointed: isFoul,
          bodyLean: isFoul ? -2 : 0,
          crouch: isFoul ? 3 : 0,
          legFront: 5,
          legBack: -5,
          animTime: 0.4,
        },
        3.2
      );
      ctx.restore();
    }
    ctx.restore();

    drawRoundRect(ctx, stageX, stageY, stageW, stageH, 11);
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 3;
    ctx.stroke();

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

    drawBrutalBox(ctx, leftX + 20, leftY + 314, leftW - 40, 88, 11, '#fffdf5', 4, 3);

    drawBrutalBox(ctx, leftX + 34, leftY + 328, 124, 24, 6, '#111111', 0, 2);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fde047';
    ctx.font = '800 11px "JetBrains Mono", monospace';
    ctx.fillText(char.abilityName.toUpperCase(), leftX + 96, leftY + 344);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#111111';
    ctx.font = '700 15px "Space Grotesk", "Plus Jakarta Sans", sans-serif';
    ctx.fillText(char.abilityTag, leftX + 168, leftY + 346);

    ctx.fillStyle = '#374151';
    ctx.font = '600 12.5px "Plus Jakarta Sans", sans-serif';
    const shortDesc =
      char.description.length > 44
        ? char.description.slice(0, 43) + '…'
        : char.description;
    ctx.fillText(shortDesc, leftX + 34, leftY + 382);

    // 4. Right Column: Giant Cleared Height Hero + 3 Stat Boxes
    const rightX = 440;
    const rightY = 152;
    const rightW = CARD_W - rightX - 76;

    drawBrutalBox(ctx, rightX, rightY, rightW, 224, 16, heroFill, 6, 3.5);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#4b5563';
    ctx.font = '800 13px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(
      isFoul ? `TARGET BAR: ${data.barHeight.toFixed(2)} m` : 'OFFICIAL CLEARED HEIGHT',
      rightX + 28,
      rightY + 38
    );

    if (data.isNewRecord) {
      const recW = 204;
      const recX = rightX + rightW - recW - 22;
      drawBrutalBox(ctx, recX, rightY + 18, recW, 32, 8, '#fde047', 3, 2.5);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#111111';
      ctx.font = '800 12px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('★ NEW BEST RECORD ★', recX + recW / 2, rightY + 39);
    }

    ctx.textAlign = 'left';
    const heightDisplay = isFoul ? 'FOUL' : data.barHeight.toFixed(2);
    ctx.fillStyle = isFoul ? '#dc2626' : '#111111';
    ctx.font = '700 102px "Space Grotesk", "Plus Jakarta Sans", sans-serif';
    ctx.fillText(heightDisplay, rightX + 26, rightY + 150);

    if (!isFoul) {
      const numW = ctx.measureText(heightDisplay).width;
      ctx.fillStyle = '#111111';
      ctx.font = '700 36px "Space Grotesk", "Plus Jakarta Sans", sans-serif';
      ctx.fillText('m', rightX + 38 + numW, rightY + 150);
    }

    ctx.fillStyle = isFoul ? '#b91c1c' : '#374151';
    ctx.font = '700 15px "JetBrains Mono", monospace';
    const subDetail = isFoul
      ? data.foulReason || 'MISTAR TERJATUH / FOUL'
      : `CLEARANCE +${Math.max(0, data.peakHeight - data.barHeight).toFixed(2)} m  •  ${data.bounces || 1}x MAT BOUNCE`;
    ctx.fillText(subDetail, rightX + 28, rightY + 196);

    // 3 Stat Cards Row
    const statY = rightY + 244;
    const statGap = 16;
    const statW = Math.floor((rightW - statGap * 2) / 3);
    const statH = 180;

    const stats = [
      {
        label: 'SUDUT PELEPASAN',
        value: data.angle !== null ? `${Math.round(data.angle)}°` : '--',
        sub:
          data.angle !== null
            ? isSweet
              ? 'Sweet Spot!'
              : `Target ${char.stats.sweetMin}°–${char.stats.sweetMax}°`
            : 'Tidak melompat',
        fill: isSweet ? '#dcfce7' : '#fffdf5',
      },
      {
        label: 'PUNCAK & SPEED',
        value: data.peakHeight > 0 ? `${data.peakHeight.toFixed(2)}` : '--.--',
        unit: 'm',
        sub: `Speed ${data.speed.toFixed(1)} m/s`,
        fill: '#fffdf5',
      },
      {
        label: 'REKOR TERBAIK',
        value: data.bestHeight > 0 ? `${data.bestHeight.toFixed(2)}` : '--.--',
        unit: 'm',
        sub: data.isNewRecord ? 'Pecah Rekor!' : 'Personal Best',
        fill: '#fef9c3',
      },
    ];

    stats.forEach((st, idx) => {
      const sx = rightX + idx * (statW + statGap);
      drawBrutalBox(ctx, sx, statY, statW, statH, 14, st.fill, 5, 3);

      ctx.textAlign = 'left';
      ctx.fillStyle = '#4b5563';
      ctx.font = '800 11.5px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(st.label, sx + 18, statY + 34);

      ctx.fillStyle = '#111111';
      ctx.font = '700 44px "Space Grotesk", "Plus Jakarta Sans", sans-serif';
      ctx.fillText(st.value, sx + 18, statY + 104);

      if (st.unit) {
        const vw = ctx.measureText(st.value).width;
        ctx.fillStyle = '#4b5563';
        ctx.font = '700 17px "JetBrains Mono", monospace';
        ctx.fillText(st.unit, sx + 24 + vw, statY + 104);
      }

      ctx.fillStyle = '#374151';
      ctx.font = '700 13px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(st.sub, sx + 18, statY + 148);
    });

    // 5. Footer Strip
    ctx.textAlign = 'left';
    ctx.fillStyle = '#4b5563';
    ctx.font = '700 12.5px "JetBrains Mono", monospace';
    ctx.fillText("HIGH JUMP GO!  •  LOMPAT TINGGI ARCADE '85", 64, CARD_H - 64);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#111111';
    ctx.fillText(`ATLET: ${char.name.toUpperCase()} (${char.abilityName.toUpperCase()})`, CARD_W - 76, CARD_H - 64);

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
    const charSlug = (data.character?.id || 'atlet').toLowerCase();
    const scoreSlug =
      data.status === 'FOUL'
        ? 'foul'
        : `${data.barHeight.toFixed(2)}m`;
    return `high-jump-go-${scoreSlug}-${charSlug}.png`;
  }

  function buildShareText(data) {
    const char = data.character;
    const bestStr = data.bestHeight > 0 ? `${data.bestHeight.toFixed(2)} m` : '--';

    if (data.status === 'FOUL') {
      return `🚩 High Jump Go!: FOUL di mistar ${data.barHeight.toFixed(2)} m pakai ${char.name} [${char.abilityName}] | Rekor Terbaik: ${bestStr}`;
    }

    const angleStr = data.angle !== null ? `${Math.round(data.angle)}°` : '--';
    const recNote = data.isNewRecord ? ' ★ NEW RECORD!' : '';
    return `🏅 High Jump Go!: CLEAR ${data.barHeight.toFixed(2)} m (${data.status})${recNote} | ${char.name} [${char.abilityName}] • Puncak ${data.peakHeight.toFixed(2)} m • Sudut ${angleStr} | Best: ${bestStr}`;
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

  window.ResultCardGenerator = {
    renderResultCardCanvas,
    generateBlob,
    buildFilename,
    buildShareText,
    downloadBlob,
  };
})();
