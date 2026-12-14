(() => {
  'use strict';

  // ==========================================================================
  // 6 PLAYABLE 16-BIT PIXEL ATHLETES (3 COWOK & 3 CEWEK) — SHOT PUT GO!
  // ==========================================================================
  const CHARACTERS = [
    {
      id: 'bima',
      name: 'Bima',
      gender: 'Cowok',
      abilityName: 'Explosive Drive',
      abilityTag: '+24% Accel',
      description: 'Menaikkan momentum ancang-ancang jauh lebih cepat setiap kali tap.',
      accent: '#ef4444',
      stats: {
        tapBoostMult: 1.24,
        throwPowerMult: 1.0,
        sweetMin: 36,
        sweetMax: 44,
        dragMult: 1.0,
        gravityMult: 1.0,
        foulTimeBonus: 0,
      },
      appearance: {
        bodyType: 'male',
        torsoWidth: 13,
        skin: '#f2b885',
        skinLight: '#ffd6b0',
        skinShade: '#c28352',
        hair: '#221510',
        hairHighlight: '#4d3226',
        hairStyle: 'spiky',
        accessory: 'headband',
        accessoryColor: '#f8fafc',
        jersey: '#dc2626',
        jerseyShade: '#991b1b',
        jerseyStripe: '#fef08a',
        shorts: '#1e3a8a',
        shortsShade: '#172554',
        shoe: '#f8fafc',
        shoeAccent: '#dc2626',
      },
    },
    {
      id: 'tegar',
      name: 'Tegar',
      gender: 'Cowok',
      abilityName: 'Iron Arm',
      abilityTag: '+7% Tenaga',
      description: 'Menambah dorongan tenaga ekstra saat menolak peluru besi.',
      accent: '#10b981',
      stats: {
        tapBoostMult: 1.0,
        throwPowerMult: 1.07,
        sweetMin: 36,
        sweetMax: 44,
        dragMult: 1.0,
        gravityMult: 1.0,
        foulTimeBonus: 0,
      },
      appearance: {
        bodyType: 'male-broad',
        torsoWidth: 15,
        skin: '#cf8c58',
        skinLight: '#e8a46f',
        skinShade: '#965d32',
        hair: '#18181b',
        hairHighlight: '#3f3f46',
        hairStyle: 'buzz',
        accessory: 'wristband',
        accessoryColor: '#facc15',
        jersey: '#059669',
        jerseyShade: '#065f46',
        jerseyStripe: '#fde047',
        shorts: '#18181b',
        shortsShade: '#09090b',
        shoe: '#fde047',
        shoeAccent: '#18181b',
      },
    },
    {
      id: 'yuda',
      name: 'Yuda',
      gender: 'Cowok',
      abilityName: 'Precision',
      abilityTag: 'Sweet 32°–48°',
      description: 'Memperlebar zona sweet spot sudut tolakan menjadi 32° hingga 48°.',
      accent: '#0ea5e9',
      stats: {
        tapBoostMult: 1.0,
        throwPowerMult: 1.0,
        sweetMin: 32,
        sweetMax: 48,
        dragMult: 1.0,
        gravityMult: 1.0,
        foulTimeBonus: 0,
      },
      appearance: {
        bodyType: 'male',
        torsoWidth: 12,
        skin: '#f5cb9f',
        skinLight: '#ffe3c4',
        skinShade: '#c79568',
        hair: '#1e293b',
        hairHighlight: '#475569',
        hairStyle: 'swept',
        accessory: 'glasses',
        accessoryColor: '#38bdf8',
        jersey: '#0284c7',
        jerseyShade: '#075985',
        jerseyStripe: '#e0f2fe',
        shorts: '#0f172a',
        shortsShade: '#020617',
        shoe: '#e0f2fe',
        shoeAccent: '#0284c7',
      },
    },
    {
      id: 'laras',
      name: 'Laras',
      gender: 'Cewek',
      abilityName: 'Steady Grip',
      abilityTag: '-32% Decay',
      description: 'Memperlambat penurunan momentum secara signifikan saat ada jeda tap.',
      accent: '#ec4899',
      stats: {
        tapBoostMult: 1.0,
        throwPowerMult: 1.0,
        sweetMin: 36,
        sweetMax: 44,
        dragMult: 0.68,
        gravityMult: 1.0,
        foulTimeBonus: 0,
      },
      appearance: {
        bodyType: 'female',
        torsoWidth: 10,
        skin: '#edb688',
        skinLight: '#ffd4b0',
        skinShade: '#ba8258',
        hair: '#241715',
        hairHighlight: '#543832',
        hairStyle: 'ponytail',
        accessory: 'hairtie',
        accessoryColor: '#f472b6',
        jersey: '#db2777',
        jerseyShade: '#9d174d',
        jerseyStripe: '#fce7f3',
        shorts: '#1f2937',
        shortsShade: '#111827',
        shoe: '#ffffff',
        shoeAccent: '#db2777',
      },
    },
    {
      id: 'wulan',
      name: 'Wulan',
      gender: 'Cewek',
      abilityName: 'High Arc',
      abilityTag: '-10% Gravitasi',
      description: 'Mengurangi tarikan gravitasi peluru agar melayang lebih tinggi & jauh.',
      accent: '#8b5cf6',
      stats: {
        tapBoostMult: 1.0,
        throwPowerMult: 1.0,
        sweetMin: 36,
        sweetMax: 44,
        dragMult: 1.0,
        gravityMult: 0.90,
        foulTimeBonus: 0,
      },
      appearance: {
        bodyType: 'female',
        torsoWidth: 10,
        skin: '#fad4b2',
        skinLight: '#ffecd9',
        skinShade: '#c99c74',
        hair: '#eab308',
        hairHighlight: '#fef08a',
        hairStyle: 'bob',
        accessory: 'band',
        accessoryColor: '#a78bfa',
        jersey: '#7c3aed',
        jerseyShade: '#5b21b6',
        jerseyStripe: '#67e8f9',
        shorts: '#2e1065',
        shortsShade: '#170736',
        shoe: '#f3e8ff',
        shoeAccent: '#7c3aed',
      },
    },
    {
      id: 'sari',
      name: 'Sari',
      gender: 'Cewek',
      abilityName: 'Safe Board',
      abilityTag: '+0.8s Stabilitas',
      description: 'Memberi waktu ekstra (+0.8s) menjaga keseimbangan di depan stop board.',
      accent: '#f97316',
      stats: {
        tapBoostMult: 1.0,
        throwPowerMult: 1.0,
        sweetMin: 36,
        sweetMax: 44,
        dragMult: 1.0,
        gravityMult: 1.0,
        foulTimeBonus: 0.8,
      },
      appearance: {
        bodyType: 'female',
        torsoWidth: 10,
        skin: '#d99864',
        skinLight: '#f0b482',
        skinShade: '#a6693a',
        hair: '#3b241c',
        hairHighlight: '#6e4738',
        hairStyle: 'bun',
        accessory: 'visor',
        accessoryColor: '#fb923c',
        jersey: '#ea580c',
        jerseyShade: '#9a3412',
        jerseyStripe: '#fde68a',
        shorts: '#115e59',
        shortsShade: '#042f2e',
        shoe: '#ffffff',
        shoeAccent: '#ea580c',
      },
    },
  ];

  function getById(id) {
    return CHARACTERS.find((c) => c.id === id) || CHARACTERS[0];
  }

  function drawOutlinedLimb(ctx, x1, y1, x2, y2, thickness, fillColor, outlineColor = '#1a1410') {
    const rx1 = Math.round(x1);
    const ry1 = Math.round(y1);
    const rx2 = Math.round(x2);
    const ry2 = Math.round(y2);

    ctx.lineCap = 'square';
    ctx.strokeStyle = outlineColor;
    ctx.lineWidth = thickness + 2;
    ctx.beginPath();
    ctx.moveTo(rx1, ry1);
    ctx.lineTo(rx2, ry2);
    ctx.stroke();

    ctx.strokeStyle = fillColor;
    ctx.lineWidth = thickness;
    ctx.beginPath();
    ctx.moveTo(rx1, ry1);
    ctx.lineTo(rx2, ry2);
    ctx.stroke();
  }

  /**
   * Draw a crisp 16-bit iron/brass competition shot put ball.
   * Drawn centered at (0, 0) with dark pixel outline & metallic specular highlight.
   */
  function drawShotPut16(ctx, radius = 5.5, accentColor = '#ef4444', isFlying = false) {
    ctx.save();
    const r = radius;

    // Dark pixel outline
    ctx.fillStyle = '#111111';
    ctx.beginPath();
    ctx.arc(0, 0, r + 1.4, 0, Math.PI * 2);
    ctx.fill();

    // Base iron sphere
    ctx.fillStyle = '#475569';
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    // Lower-right shadow crescent
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(r * 0.22, r * 0.22, r * 0.85, 0, Math.PI * 2);
    ctx.fill();

    // Mid-tone steel body
    ctx.fillStyle = '#64748b';
    ctx.beginPath();
    ctx.arc(-r * 0.14, -r * 0.14, r * 0.72, 0, Math.PI * 2);
    ctx.fill();

    // Bright metallic sheen
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.arc(-r * 0.28, -r * 0.28, r * 0.42, 0, Math.PI * 2);
    ctx.fill();

    // Crisp pixel specular glint
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(Math.round(-r * 0.45), Math.round(-r * 0.45), 2, 2);

    // Subtle colored competition band dot when flying
    if (isFlying && accentColor) {
      ctx.fillStyle = accentColor;
      ctx.fillRect(Math.round(r * 0.1), Math.round(r * 0.1), 2, 2);
    }

    ctx.restore();
  }

  /**
   * Draws a 16-bit pixel athlete with optional shot put ball in hand/shoulder.
   * Origin (0, 0) is bottom-center between feet.
   */
  function drawAthleteSprite(ctx, character, pose = {}, scale = 1) {
    const app = character.appearance;
    const {
      bodyLean = 0,
      crouch = 0,
      legFront = 0,
      legBack = 0,
      armFront = 0,
      armBack = 0,
      celebrate = false,
      disappointed = false,
      animTime = 0,
      hasShotPut = false,
      shotMode = 'none', // 'carry' | 'aim' | 'follow' | 'none'
      spinPhase = 0,
      isSpinning = false,
      shotRadius = 5.5,
    } = pose;

    const isFemale = app.bodyType === 'female';
    const isBroad = app.bodyType === 'male-broad';
    const torsoW = app.torsoWidth;
    const halfW = Math.floor(torsoW / 2);
    const outline = '#181412';

    ctx.save();
    const facing = isSpinning && Math.cos(spinPhase) < 0 ? -1 : 1;
    ctx.scale(facing * scale, scale);

    const hipY = -17 + crouch;
    const shoulderY = -31 + crouch;
    const headY = -43 + crouch;
    const headX = bodyLean - 4;
    const wave = Math.sin(animTime * 14) > 0 ? 1 : 0;

    // 1. Back Arm (balance arm extended forward/up in shot put stance)
    if (celebrate) {
      ctx.fillStyle = outline;
      ctx.fillRect(bodyLean - halfW - 4, shoulderY - 13, 6, 16);
      ctx.fillStyle = app.skinShade;
      ctx.fillRect(bodyLean - halfW - 3, shoulderY - 12, 4, 14);
    } else if (disappointed) {
      ctx.fillStyle = outline;
      ctx.fillRect(bodyLean - halfW - 3, shoulderY + 2, 6, 13);
      ctx.fillStyle = app.skinShade;
      ctx.fillRect(bodyLean - halfW - 2, shoulderY + 3, 4, 11);
    } else if (shotMode === 'aim') {
      drawOutlinedLimb(
        ctx,
        bodyLean + 2,
        shoulderY + 2,
        bodyLean + 12,
        shoulderY - 3,
        isFemale ? 3 : 4,
        app.skinShade,
        outline
      );
    } else {
      drawOutlinedLimb(
        ctx,
        bodyLean - 1,
        shoulderY + 2,
        bodyLean - 2 + armBack,
        shoulderY + 11,
        isFemale ? 3 : 4,
        app.skinShade,
        outline
      );
    }

    // 2. Back Leg + Shoe
    drawOutlinedLimb(
      ctx,
      bodyLean - 2,
      hipY,
      bodyLean - 2 + legBack,
      -3,
      isFemale ? 3 : 4,
      app.skinShade,
      outline
    );
    const bFootX = Math.round(bodyLean - 3 + legBack);
    ctx.fillStyle = outline;
    ctx.fillRect(bFootX - 1, -5, 9, 5);
    ctx.fillStyle = app.shoe;
    ctx.fillRect(bFootX, -4, 7, 3);
    ctx.fillStyle = app.shoeAccent;
    ctx.fillRect(bFootX + 1, -3, 3, 2);

    // 3. Torso (Jersey + 16-bit Shading + Stripe)
    const tx = bodyLean - halfW;
    ctx.fillStyle = outline;
    ctx.fillRect(tx - 1, shoulderY - 1, torsoW + 2, 16);

    ctx.fillStyle = app.jersey;
    ctx.fillRect(tx, shoulderY, torsoW, 14);

    // Left shadow band
    ctx.fillStyle = app.jerseyShade;
    ctx.fillRect(tx, shoulderY, 3, 14);

    // Racing stripe
    ctx.fillStyle = app.jerseyStripe;
    ctx.fillRect(tx + 4, shoulderY + 4, torsoW - 5, 3);
    if (isBroad) {
      ctx.fillRect(tx + 4, shoulderY + 9, torsoW - 6, 2);
    }

    // Shorts
    ctx.fillStyle = outline;
    ctx.fillRect(tx - 1, hipY - 3, torsoW + 2, 7);
    ctx.fillStyle = app.shorts;
    ctx.fillRect(tx, hipY - 2, torsoW, 5);
    ctx.fillStyle = app.shortsShade;
    ctx.fillRect(tx, hipY - 2, 4, 5);

    // 4. Front Leg + Shoe
    drawOutlinedLimb(
      ctx,
      bodyLean + 2,
      hipY,
      bodyLean + 2 + legFront,
      -3,
      isFemale ? 3 : 4,
      app.skin,
      outline
    );
    const fFootX = Math.round(bodyLean + 1 + legFront);
    ctx.fillStyle = outline;
    ctx.fillRect(fFootX - 1, -5, 9, 5);
    ctx.fillStyle = app.shoe;
    ctx.fillRect(fFootX, -4, 7, 3);
    ctx.fillStyle = app.shoeAccent;
    ctx.fillRect(fFootX + 1, -3, 3, 2);

    // 5. Ponytail (behind head for female athlete)
    if (app.hairStyle === 'ponytail') {
      ctx.fillStyle = outline;
      ctx.fillRect(headX - 8, headY + 2 + wave, 8, 6);
      ctx.fillStyle = app.hair;
      ctx.fillRect(headX - 7, headY + 3 + wave, 6, 4);
      ctx.fillStyle = app.accessoryColor;
      ctx.fillRect(headX - 2, headY + 3, 2, 3);
    }

    // 6. Head + Face + Hair + Accessories
    ctx.fillStyle = outline;
    ctx.fillRect(headX - 1, headY - 1, 11, 12);

    ctx.fillStyle = app.skin;
    ctx.fillRect(headX, headY, 9, 10);
    ctx.fillStyle = app.skinLight;
    ctx.fillRect(headX + 4, headY + 2, 5, 5);
    ctx.fillStyle = app.skinShade;
    ctx.fillRect(headX, headY + 2, 2, 7);

    // Hair Styles
    if (app.hairStyle === 'spiky') {
      ctx.fillStyle = outline;
      ctx.fillRect(headX - 2, headY - 4, 12, 5);
      ctx.fillStyle = app.hair;
      ctx.fillRect(headX - 1, headY - 3, 10, 4);
      ctx.fillRect(headX + 1, headY - 5, 3, 2);
      ctx.fillRect(headX + 5, headY - 5, 3, 2);
      ctx.fillStyle = app.hairHighlight;
      ctx.fillRect(headX + 2, headY - 3, 4, 1);
    } else if (app.hairStyle === 'buzz') {
      ctx.fillStyle = app.hair;
      ctx.fillRect(headX, headY - 2, 9, 3);
      ctx.fillStyle = app.hairHighlight;
      ctx.fillRect(headX + 2, headY - 2, 5, 1);
    } else if (app.hairStyle === 'swept') {
      ctx.fillStyle = outline;
      ctx.fillRect(headX - 2, headY - 3, 12, 5);
      ctx.fillStyle = app.hair;
      ctx.fillRect(headX - 1, headY - 2, 10, 4);
      ctx.fillRect(headX + 5, headY + 1, 5, 2);
      ctx.fillStyle = app.hairHighlight;
      ctx.fillRect(headX + 1, headY - 1, 5, 1);
    } else if (app.hairStyle === 'ponytail') {
      ctx.fillStyle = app.hair;
      ctx.fillRect(headX - 1, headY - 2, 10, 4);
      ctx.fillStyle = app.hairHighlight;
      ctx.fillRect(headX + 2, headY - 1, 4, 1);
    } else if (app.hairStyle === 'bob') {
      ctx.fillStyle = outline;
      ctx.fillRect(headX - 3, headY - 3, 12, 9);
      ctx.fillStyle = app.hair;
      ctx.fillRect(headX - 2, headY - 2, 10, 4);
      ctx.fillRect(headX - 2, headY + 2, 4, 6);
      ctx.fillStyle = app.hairHighlight;
      ctx.fillRect(headX + 1, headY - 1, 5, 1);
    } else if (app.hairStyle === 'bun') {
      ctx.fillStyle = outline;
      ctx.fillRect(headX - 6, headY - 5, 7, 7);
      ctx.fillStyle = app.hair;
      ctx.fillRect(headX - 1, headY - 2, 11, 5);
      ctx.fillRect(headX - 2, headY + 2, 3, 5);
      ctx.fillRect(headX - 5, headY - 4, 5, 5);
      ctx.fillStyle = app.hairHighlight;
      ctx.fillRect(headX - 4, headY - 3, 3, 1);
      ctx.fillRect(headX + 1, headY - 1, 5, 1);
    }

    // Accessories
    if (app.accessory === 'headband') {
      ctx.fillStyle = app.accessoryColor;
      ctx.fillRect(headX - 1, headY + 2, 11, 3);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(headX - 1, headY + 4, 11, 1);
      ctx.fillStyle = app.accessoryColor;
      ctx.fillRect(headX - 6, headY + 2 + wave, 5, 2);
    } else if (app.accessory === 'glasses') {
      ctx.fillStyle = outline;
      ctx.fillRect(headX + 4, headY + 3, 8, 5);
      ctx.fillStyle = app.accessoryColor;
      ctx.fillRect(headX + 5, headY + 4, 6, 3);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(headX + 6, headY + 5, 4, 1);
    } else if (app.accessory === 'band') {
      ctx.fillStyle = app.accessoryColor;
      ctx.fillRect(headX, headY + 1, 9, 2);
    } else if (app.accessory === 'visor') {
      ctx.fillStyle = outline;
      ctx.fillRect(headX - 2, headY, 13, 5);
      ctx.fillStyle = app.accessoryColor;
      ctx.fillRect(headX - 1, headY + 1, 11, 3);
      ctx.fillRect(headX + 9, headY + 2, 5, 2);
    }

    // Eye & brow detail
    if (app.accessory !== 'glasses') {
      ctx.fillStyle = '#111111';
      ctx.fillRect(headX + 7, headY + 5, 2, 2);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(headX + 8, headY + 5, 1, 1);
    }

    // 7. Front (Putting) Arm + Shot Put Ball Tucked at Neck/Shoulder
    if (celebrate) {
      ctx.fillStyle = outline;
      ctx.fillRect(bodyLean + halfW - 1, shoulderY - 13, 6, 16);
      ctx.fillStyle = app.skin;
      ctx.fillRect(bodyLean + halfW, shoulderY - 12, 4, 14);
      if (app.accessory === 'wristband') {
        ctx.fillStyle = app.accessoryColor;
        ctx.fillRect(bodyLean + halfW, shoulderY - 8, 4, 3);
      }
      if (hasShotPut) {
        ctx.save();
        ctx.translate(bodyLean + halfW + 3, shoulderY - 14);
        drawShotPut16(ctx, shotRadius, character.accent, false);
        ctx.restore();
      }
    } else if (disappointed) {
      ctx.fillStyle = outline;
      ctx.fillRect(bodyLean + halfW - 2, shoulderY + 2, 6, 13);
      ctx.fillStyle = app.skin;
      ctx.fillRect(bodyLean + halfW - 1, shoulderY + 3, 4, 11);
    } else if (hasShotPut && shotMode === 'aim') {
      // Coiled back putting stance: ball tucked tightly at shoulder/neck!
      const elbowX = bodyLean - 6;
      const elbowY = shoulderY + 5;
      const handX = bodyLean + 2;
      const handY = shoulderY - 2;
      drawOutlinedLimb(ctx, bodyLean - 1, shoulderY + 2, elbowX, elbowY, isFemale ? 3 : 4, app.skin, outline);
      drawOutlinedLimb(ctx, elbowX, elbowY, handX, handY, isFemale ? 3 : 4, app.skin, outline);
      if (app.accessory === 'wristband') {
        ctx.fillStyle = app.accessoryColor;
        ctx.fillRect(handX - 2, handY, 4, 3);
      }
      ctx.save();
      ctx.translate(handX + 2, handY - 2);
      drawShotPut16(ctx, shotRadius, character.accent, false);
      ctx.restore();
    } else if (hasShotPut && shotMode === 'carry') {
      // Shot put tucked against neck/chin during glide/spin build-up
      const elbowX = bodyLean + 9;
      const elbowY = shoulderY + 4;
      const handX = bodyLean + 4;
      const handY = shoulderY - 2;
      drawOutlinedLimb(ctx, bodyLean + 1, shoulderY + 2, elbowX, elbowY, isFemale ? 3 : 4, app.skin, outline);
      drawOutlinedLimb(ctx, elbowX, elbowY, handX, handY, isFemale ? 3 : 4, app.skin, outline);
      if (app.accessory === 'wristband') {
        ctx.fillStyle = app.accessoryColor;
        ctx.fillRect(handX - 1, handY, 4, 3);
      }
      ctx.save();
      ctx.translate(handX + 1, handY - 2);
      drawShotPut16(ctx, shotRadius - 0.3, character.accent, false);
      ctx.restore();
    } else if (shotMode === 'follow') {
      // Explosive upward-forward push follow-through after release!
      const handX = bodyLean + 15;
      const handY = shoulderY - 11;
      drawOutlinedLimb(
        ctx,
        bodyLean + 2,
        shoulderY + 2,
        handX,
        handY,
        isFemale ? 3 : 4,
        app.skin,
        outline
      );
      if (app.accessory === 'wristband') {
        ctx.fillStyle = app.accessoryColor;
        ctx.fillRect(handX - 3, handY, 4, 3);
      }
    } else {
      drawOutlinedLimb(
        ctx,
        bodyLean + 2,
        shoulderY + 2,
        bodyLean + 2 + armFront,
        shoulderY + 12,
        isFemale ? 3 : 4,
        app.skin,
        outline
      );
      if (app.accessory === 'wristband') {
        ctx.fillStyle = app.accessoryColor;
        ctx.fillRect(bodyLean + armFront, shoulderY + 8, 4, 3);
      }
    }

    ctx.restore();
  }

  window.ShotPutCharacters = {
    list: CHARACTERS,
    getById,
    drawAthleteSprite,
    drawShotPut16,
  };
})();
