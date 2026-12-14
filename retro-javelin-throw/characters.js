(() => {
  'use strict';

  // ==========================================================================
  // 6 PLAYABLE 16-BIT PIXEL ATHLETES (3 COWOK & 3 CEWEK) — JAVELLIN GO!
  // ==========================================================================
  const CHARACTERS = [
    {
      id: 'damar',
      name: 'Damar',
      gender: 'Cowok',
      abilityName: 'Sprint',
      abilityTag: '+24% Accel',
      description: 'Menaikkan kecepatan lari ancang-ancang jauh lebih cepat setiap tap.',
      accent: '#ef4444',
      stats: {
        tapBoostMult: 1.24,
        throwPowerMult: 1.0,
        sweetMin: 32,
        sweetMax: 40,
        dragMult: 1.0,
        gravityMult: 1.0,
        foulTolerance: 0,
      },
      appearance: {
        bodyType: 'male',
        torsoWidth: 12,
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
      id: 'galih',
      name: 'Galih',
      gender: 'Cowok',
      abilityName: 'Power Arm',
      abilityTag: '+7% Tenaga',
      description: 'Menambah dorongan kecepatan rilis ekstra saat melepas lembing.',
      accent: '#10b981',
      stats: {
        tapBoostMult: 1.0,
        throwPowerMult: 1.07,
        sweetMin: 32,
        sweetMax: 40,
        dragMult: 1.0,
        gravityMult: 1.0,
        foulTolerance: 0,
      },
      appearance: {
        bodyType: 'male-broad',
        torsoWidth: 14,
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
      id: 'haru',
      name: 'Haru',
      gender: 'Cowok',
      abilityName: 'Precision',
      abilityTag: 'Sweet 28°–44°',
      description: 'Memperlebar zona sweet spot sudut lemparan menjadi 28° hingga 44°.',
      accent: '#0ea5e9',
      stats: {
        tapBoostMult: 1.0,
        throwPowerMult: 1.0,
        sweetMin: 28,
        sweetMax: 44,
        dragMult: 1.0,
        gravityMult: 1.0,
        foulTolerance: 0,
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
      id: 'tari',
      name: 'Tari',
      gender: 'Cewek',
      abilityName: 'Pace',
      abilityTag: '-32% Decay',
      description: 'Memperlambat penurunan kecepatan lari secara signifikan saat ada jeda tap.',
      accent: '#ec4899',
      stats: {
        tapBoostMult: 1.0,
        throwPowerMult: 1.0,
        sweetMin: 32,
        sweetMax: 40,
        dragMult: 0.68,
        gravityMult: 1.0,
        foulTolerance: 0,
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
      id: 'kira',
      name: 'Kira',
      gender: 'Cewek',
      abilityName: 'Aero Glide',
      abilityTag: '-10% Gravitasi',
      description: 'Mengurangi tarikan gravitasi lembing agar melayang lebih stabil & jauh.',
      accent: '#8b5cf6',
      stats: {
        tapBoostMult: 1.0,
        throwPowerMult: 1.0,
        sweetMin: 32,
        sweetMax: 40,
        dragMult: 1.0,
        gravityMult: 0.90,
        foulTolerance: 0,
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
      id: 'maya',
      name: 'Maya',
      gender: 'Cewek',
      abilityName: 'Safe Line',
      abilityTag: '+0.35m Toleransi',
      description: 'Memberi toleransi ekstra (+0.35m) di garis lempar sebelum dianggap foul.',
      accent: '#f97316',
      stats: {
        tapBoostMult: 1.0,
        throwPowerMult: 1.0,
        sweetMin: 32,
        sweetMax: 40,
        dragMult: 1.0,
        gravityMult: 1.0,
        foulTolerance: 0.35,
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

  function drawShoe16(ctx, x, y, baseColor, accentColor) {
    const sx = Math.round(x);
    const sy = Math.round(y);
    ctx.fillStyle = '#1a1410';
    ctx.fillRect(sx - 3, sy - 5, 10, 6);
    ctx.fillStyle = baseColor;
    ctx.fillRect(sx - 2, sy - 4, 8, 3);
    ctx.fillStyle = '#d1d5db';
    ctx.fillRect(sx - 2, sy - 1, 8, 1);
    ctx.fillStyle = accentColor;
    ctx.fillRect(sx + 1, sy - 3, 4, 2);
  }

  /**
   * 16-bit Pixel Javelin Renderer.
   * Origin (0, 0) is the grip center; tip points right (+X), tail points left (-X).
   */
  function drawJavelin16(ctx, length = 64, gripColor = '#ef4444', isSweet = false) {
    const half = Math.round(length / 2);
    const tipLen = 10;
    const shaftStart = -half;
    const shaftLen = length - tipLen;
    const gripW = Math.max(8, Math.round(length * 0.16));
    const gripX = -Math.round(gripW / 2);

    // Subtle golden aura if sweet spot flight
    if (isSweet) {
      ctx.fillStyle = 'rgba(253, 224, 71, 0.38)';
      ctx.fillRect(shaftStart - 2, -4, length + 4, 8);
    }

    // Dark pixel outline
    ctx.fillStyle = '#1a1410';
    ctx.fillRect(shaftStart - 1, -2, shaftLen + 3, 5);
    // Sharp spearhead outline
    ctx.fillRect(half - tipLen, -3, 5, 7);
    ctx.fillRect(half - tipLen + 5, -2, 3, 5);
    ctx.fillRect(half - tipLen + 8, -1, 3, 3);

    // Metallic tapered shaft (highlight + mid + shade)
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(shaftStart, -1, shaftLen + 1, 2);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(shaftStart, 1, shaftLen + 1, 1);

    // Tail cap accent
    ctx.fillStyle = gripColor;
    ctx.fillRect(shaftStart, -1, 4, 3);

    // Center wrapped grip cord
    ctx.fillStyle = gripColor;
    ctx.fillRect(gripX, -2, gripW, 5);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.fillRect(gripX + 1, -1, gripW - 2, 1);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    for (let gx = gripX + 2; gx < gripX + gripW - 1; gx += 3) {
      ctx.fillRect(gx, -1, 1, 3);
    }

    // Gleaming steel spear tip
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(half - tipLen + 1, -2, 4, 5);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(half - tipLen + 1, -1, 7, 2);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(half - tipLen + 8, 0, 2, 1);
  }

  /**
   * 16-bit procedural pixel-art javelin athlete renderer.
   * Origin (0, 0) is ground contact point under the athlete's feet.
   * Supports carrying, cocking/aiming (javAngleDeg), and follow-through poses.
   */
  function drawAthleteSprite(ctx, character, pose = {}, scale = 1) {
    const app = character.appearance;
    const isFemale = app.bodyType === 'female';
    const torsoW = app.torsoWidth || 12;
    const halfW = Math.round(torsoW / 2);
    const outline = '#1a1410';

    const bodyLean = pose.bodyLean || 0;
    const crouch = pose.crouch || 0;
    const legFront = pose.legFront ?? 4;
    const legBack = pose.legBack ?? -4;
    const armFront = pose.armFront ?? -3;
    const armBack = pose.armBack ?? 4;
    const celebrate = Boolean(pose.celebrate);
    const disappointed = Boolean(pose.disappointed);
    const animTime = pose.animTime || 0;

    // Javelin pose controls
    const hasJavelin = pose.hasJavelin !== undefined ? pose.hasJavelin : true;
    const javMode = pose.javMode || 'carry'; // 'carry' | 'aim' | 'follow'
    const javAngleDeg = pose.javAngleDeg ?? 10;
    const javLength = pose.javLength ?? 58;

    const hipY = -16 + crouch;
    const shoulderY = (isFemale ? -31 : -32) + crouch;
    const torsoH = isFemale ? 15 : 16;

    ctx.save();
    if (scale !== 1) {
      ctx.scale(scale, scale);
    }

    // 1. Back arm (balance arm)
    if (celebrate) {
      ctx.fillStyle = outline;
      ctx.fillRect(bodyLean - halfW - 5, shoulderY - 13, 6, 16);
      ctx.fillStyle = app.skinShade;
      ctx.fillRect(bodyLean - halfW - 4, shoulderY - 12, 4, 14);
    } else if (disappointed) {
      ctx.fillStyle = outline;
      ctx.fillRect(bodyLean - halfW - 4, shoulderY + 2, 6, 13);
      ctx.fillStyle = app.skinShade;
      ctx.fillRect(bodyLean - halfW - 3, shoulderY + 3, 4, 11);
    } else if (javMode === 'aim') {
      // Front/left balance arm pointing forward toward throwing angle
      drawOutlinedLimb(
        ctx,
        bodyLean + 2,
        shoulderY + 2,
        bodyLean + 14,
        shoulderY - 4,
        isFemale ? 3 : 4,
        app.skinShade,
        outline
      );
    } else if (javMode === 'follow') {
      // Balance arm swept back after release
      drawOutlinedLimb(
        ctx,
        bodyLean - 2,
        shoulderY + 3,
        bodyLean - 13,
        shoulderY + 9,
        isFemale ? 3 : 4,
        app.skinShade,
        outline
      );
    } else {
      drawOutlinedLimb(
        ctx,
        bodyLean - 2,
        shoulderY + 2,
        bodyLean - 2 + armBack,
        shoulderY + 12,
        isFemale ? 3 : 4,
        app.skinShade,
        outline
      );
    }

    // 2. Back leg + 16-bit shoe
    drawOutlinedLimb(ctx, 0, hipY, legBack, -3, isFemale ? 4 : 5, app.skinShade, outline);
    drawShoe16(ctx, legBack, 0, app.shoe, app.shoeAccent);

    // 3. Torso (16-bit shaded singlet)
    const tx = bodyLean - halfW;
    ctx.fillStyle = outline;
    ctx.fillRect(tx - 1, shoulderY - 1, torsoW + 2, torsoH + 2);
    ctx.fillStyle = app.jersey;
    ctx.fillRect(tx, shoulderY, torsoW, torsoH);
    ctx.fillStyle = app.jerseyShade;
    ctx.fillRect(tx, shoulderY, 3, torsoH);
    ctx.fillStyle = app.jerseyStripe;
    ctx.fillRect(tx + 1, shoulderY + 5, torsoW - 1, 3);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.fillRect(tx + torsoW - 3, shoulderY + 1, 2, torsoH - 2);

    // 4. Athletic shorts with shadow
    const shortsW = torsoW + 1;
    const shX = -Math.round(shortsW / 2);
    const shH = isFemale ? 6 : 7;
    ctx.fillStyle = outline;
    ctx.fillRect(shX - 1, hipY - 2, shortsW + 2, shH + 2);
    ctx.fillStyle = app.shorts;
    ctx.fillRect(shX, hipY - 1, shortsW, shH);
    ctx.fillStyle = app.shortsShade;
    ctx.fillRect(shX, hipY - 1, 3, shH);
    ctx.fillRect(shX, hipY + shH - 2, shortsW, 1);

    // 5. Front leg + highlight + 16-bit shoe
    drawOutlinedLimb(ctx, 1, hipY, legFront, -3, isFemale ? 4 : 5, app.skin, outline);
    ctx.fillStyle = app.skinLight;
    ctx.fillRect(Math.round((1 + legFront) / 2), Math.round((hipY - 3) / 2), 2, 3);
    drawShoe16(ctx, legFront, 0, app.shoe, app.shoeAccent);

    // 6. Head (16-bit outline, face shading, hair highlights & accessories)
    const headX = bodyLean - 4;
    const headY = shoulderY - 13;

    // Neck
    ctx.fillStyle = outline;
    ctx.fillRect(headX + 2, shoulderY - 3, 5, 3);
    ctx.fillStyle = app.skinShade;
    ctx.fillRect(headX + 3, shoulderY - 2, 3, 2);

    // Head outline + skin + highlight/jaw shadow
    ctx.fillStyle = outline;
    ctx.fillRect(headX - 1, headY - 1, 12, 13);
    ctx.fillStyle = app.skin;
    ctx.fillRect(headX, headY, 10, 11);
    ctx.fillStyle = app.skinLight;
    ctx.fillRect(headX + 5, headY + 3, 4, 4);
    ctx.fillStyle = app.skinShade;
    ctx.fillRect(headX, headY + 7, 4, 4);
    ctx.fillRect(headX + 2, headY + 10, 7, 1);

    // Hair with 16-bit highlight
    const wave = Math.round(Math.sin(animTime * 18) * 1.6);
    ctx.fillStyle = app.hair;

    if (app.hairStyle === 'spiky') {
      ctx.fillRect(headX - 1, headY - 2, 11, 5);
      ctx.fillRect(headX, headY - 4, 3, 2);
      ctx.fillRect(headX + 4, headY - 4, 3, 2);
      ctx.fillRect(headX + 8, headY - 3, 2, 2);
      ctx.fillStyle = app.hairHighlight;
      ctx.fillRect(headX + 2, headY - 2, 5, 1);
    } else if (app.hairStyle === 'buzz') {
      ctx.fillRect(headX - 1, headY - 1, 11, 4);
      ctx.fillRect(headX - 1, headY + 2, 3, 4);
      ctx.fillStyle = app.hairHighlight;
      ctx.fillRect(headX + 2, headY - 1, 5, 1);
    } else if (app.hairStyle === 'swept') {
      ctx.fillRect(headX - 2, headY - 2, 12, 5);
      ctx.fillRect(headX - 2, headY + 2, 4, 5);
      ctx.fillRect(headX + 7, headY + 1, 4, 2);
      ctx.fillStyle = app.hairHighlight;
      ctx.fillRect(headX + 1, headY - 1, 6, 1);
    } else if (app.hairStyle === 'ponytail') {
      ctx.fillRect(headX - 1, headY - 2, 11, 5);
      ctx.fillRect(headX - 2, headY + 2, 4, 5);
      ctx.fillStyle = outline;
      ctx.fillRect(headX - 7, headY - 2 + wave, 6, 6);
      ctx.fillRect(headX - 10, headY + 1 + wave, 6, 7);
      ctx.fillStyle = app.hair;
      ctx.fillRect(headX - 6, headY - 1 + wave, 5, 4);
      ctx.fillRect(headX - 9, headY + 2 + wave, 4, 5);
      ctx.fillStyle = app.hairHighlight;
      ctx.fillRect(headX + 1, headY - 1, 5, 1);
      ctx.fillRect(headX - 6, headY + wave, 3, 1);
      ctx.fillStyle = app.accessoryColor;
      ctx.fillRect(headX - 3, headY, 2, 3);
    } else if (app.hairStyle === 'bob') {
      ctx.fillStyle = outline;
      ctx.fillRect(headX - 4, headY - 3, 14, 14);
      ctx.fillStyle = app.hair;
      ctx.fillRect(headX - 2, headY - 2, 12, 5);
      ctx.fillRect(headX - 3, headY + 2, 5, 9);
      ctx.fillRect(headX - 4, headY + 7 + Math.round(wave * 0.5), 3, 4);
      ctx.fillStyle = app.hairHighlight;
      ctx.fillRect(headX, headY - 1, 7, 2);
      ctx.fillRect(headX - 2, headY + 4, 2, 4);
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

    // 7. Front (Throwing) Arm + Optional Javelin in Hand
    if (celebrate) {
      ctx.fillStyle = outline;
      ctx.fillRect(bodyLean + halfW - 1, shoulderY - 13, 6, 16);
      ctx.fillStyle = app.skin;
      ctx.fillRect(bodyLean + halfW, shoulderY - 12, 4, 14);
      if (app.accessory === 'wristband') {
        ctx.fillStyle = app.accessoryColor;
        ctx.fillRect(bodyLean + halfW, shoulderY - 8, 4, 3);
      }
      if (hasJavelin) {
        // Holding victory javelin upright beside body in showcase/card
        ctx.save();
        ctx.translate(bodyLean + halfW + 4, shoulderY - 8);
        ctx.rotate(-Math.PI * 0.44);
        drawJavelin16(ctx, javLength, character.accent, false);
        ctx.restore();
      }
    } else if (disappointed) {
      ctx.fillStyle = outline;
      ctx.fillRect(bodyLean + halfW - 2, shoulderY + 2, 6, 13);
      ctx.fillStyle = app.skin;
      ctx.fillRect(bodyLean + halfW - 1, shoulderY + 3, 4, 11);
    } else if (hasJavelin && javMode === 'aim') {
      // Cocked back throwing arm! Javelin tilts smoothly to match live aim angle
      const handX = bodyLean - 11;
      const handY = shoulderY - 4;
      drawOutlinedLimb(
        ctx,
        bodyLean,
        shoulderY + 2,
        handX,
        handY,
        isFemale ? 3 : 4,
        app.skin,
        outline
      );
      if (app.accessory === 'wristband') {
        ctx.fillStyle = app.accessoryColor;
        ctx.fillRect(handX - 1, handY - 1, 4, 3);
      }
      ctx.save();
      ctx.translate(handX, handY);
      ctx.rotate((-javAngleDeg * Math.PI) / 180);
      drawJavelin16(ctx, javLength, character.accent, false);
      ctx.restore();
    } else if (hasJavelin && javMode === 'carry') {
      // Classic over-shoulder run-up carry pose
      const bob = Math.round(armFront * 0.16);
      const handX = bodyLean + 2;
      const handY = shoulderY - 7 + bob;
      drawOutlinedLimb(
        ctx,
        bodyLean + 1,
        shoulderY + 2,
        handX,
        handY,
        isFemale ? 3 : 4,
        app.skin,
        outline
      );
      if (app.accessory === 'wristband') {
        ctx.fillStyle = app.accessoryColor;
        ctx.fillRect(handX - 2, handY, 4, 3);
      }
      ctx.save();
      ctx.translate(handX, handY - 1);
      ctx.rotate((-javAngleDeg * Math.PI) / 180);
      drawJavelin16(ctx, javLength, character.accent, false);
      ctx.restore();
    } else if (javMode === 'follow') {
      // Explosive whip follow-through after javelin leaves hand!
      const handX = bodyLean + 15;
      const handY = shoulderY - 7;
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
        ctx.fillRect(handX - 3, handY - 1, 4, 3);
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

  window.JavelinCharacters = {
    list: CHARACTERS,
    getById,
    drawAthleteSprite,
    drawJavelin16,
  };
})();
