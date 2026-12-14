(() => {
  'use strict';

  // ==========================================================================
  // 6 PLAYABLE 16-BIT PIXEL HURDLERS (3 COWOK & 3 CEWEK) + HURDLE ABILITIES
  // ==========================================================================
  const CHARACTERS = [
    {
      id: 'riko',
      name: 'Riko',
      gender: 'Cowok',
      abilityName: 'Explosive Start',
      abilityTag: '+32% Accel 0–25m',
      description: 'Akselerasi ekstra kuat dari balok start hingga gawang pertama.',
      accent: '#f43f5e',
      stats: {
        earlyAccelMult: 1.32,
        fallDuration: 0.60,
        recoverSpeed: 1.8,
        perfectWindow: 0.22,
        startBoostBonus: 0,
        sweetNear: 1.45,
        sweetFar: 2.75,
        perfectBoost: 0.65,
        finalKickMult: 1.0,
        finalMaxBonus: 0,
        cleanFlowBonus: 0,
      },
      appearance: {
        bodyType: 'male',
        torsoWidth: 12,
        skin: '#f6bf8e',
        skinLight: '#ffdbb8',
        skinShade: '#c98857',
        hair: '#2a1a14',
        hairHighlight: '#54382c',
        hairStyle: 'spiky',
        accessory: 'headband',
        accessoryColor: '#f8fafc',
        jersey: '#df3330',
        jerseyShade: '#9e1c1a',
        jerseyStripe: '#fff5d6',
        shorts: '#1c4f9c',
        shortsShade: '#112f61',
        shoe: '#f8fafc',
        shoeAccent: '#df3330',
      },
    },
    {
      id: 'bima',
      name: 'Bima',
      gender: 'Cowok',
      abilityName: 'Iron Stride',
      abilityTag: 'Bangkit Cepat',
      description: 'Cepat bangkit setelah jatuh tersandung gawang dan langsung melaju lagi.',
      accent: '#10b981',
      stats: {
        earlyAccelMult: 1.0,
        fallDuration: 0.34,
        recoverSpeed: 4.2,
        perfectWindow: 0.22,
        startBoostBonus: 0,
        sweetNear: 1.45,
        sweetFar: 2.75,
        perfectBoost: 0.65,
        finalKickMult: 1.0,
        finalMaxBonus: 0,
        cleanFlowBonus: 0,
      },
      appearance: {
        bodyType: 'male-broad',
        torsoWidth: 14,
        skin: '#d4925c',
        skinLight: '#eba975',
        skinShade: '#9e6336',
        hair: '#1a191c',
        hairHighlight: '#3f3d45',
        hairStyle: 'buzz',
        accessory: 'wristband',
        accessoryColor: '#facc15',
        jersey: '#1a9e48',
        jerseyShade: '#116930',
        jerseyStripe: '#facc15',
        shorts: '#1c2026',
        shortsShade: '#0d0f12',
        shoe: '#facc15',
        shoeAccent: '#1c2026',
      },
    },
    {
      id: 'kenji',
      name: 'Kenji',
      gender: 'Cowok',
      abilityName: 'Sharp Reflex',
      abilityTag: 'Perfect 0.34s',
      description: 'Jendela Perfect Start lebih lebar & dorongan lepas balok lebih kuat.',
      accent: '#38bdf8',
      stats: {
        earlyAccelMult: 1.0,
        fallDuration: 0.60,
        recoverSpeed: 1.8,
        perfectWindow: 0.34,
        startBoostBonus: 1.0,
        sweetNear: 1.45,
        sweetFar: 2.75,
        perfectBoost: 0.65,
        finalKickMult: 1.0,
        finalMaxBonus: 0,
        cleanFlowBonus: 0,
      },
      appearance: {
        bodyType: 'male',
        torsoWidth: 12,
        skin: '#f2c69c',
        skinLight: '#ffe0c2',
        skinShade: '#c29066',
        hair: '#1e2736',
        hairHighlight: '#465873',
        hairStyle: 'swept',
        accessory: 'glasses',
        accessoryColor: '#38bdf8',
        jersey: '#0c7ec2',
        jerseyShade: '#085180',
        jerseyStripe: '#e0f2fe',
        shorts: '#1e293b',
        shortsShade: '#0f172a',
        shoe: '#e0f2fe',
        shoeAccent: '#0c7ec2',
      },
    },
    {
      id: 'sari',
      name: 'Sari',
      gender: 'Cewek',
      abilityName: 'Smooth Hurdler',
      abilityTag: 'Zona Lompat Lebar',
      description: 'Zona Perfect Clear lebih lebar dengan dorongan ekstra saat mendarat.',
      accent: '#ec4899',
      stats: {
        earlyAccelMult: 1.0,
        fallDuration: 0.60,
        recoverSpeed: 1.8,
        perfectWindow: 0.22,
        startBoostBonus: 0,
        sweetNear: 1.20,
        sweetFar: 3.15,
        perfectBoost: 1.0,
        finalKickMult: 1.0,
        finalMaxBonus: 0,
        cleanFlowBonus: 0,
      },
      appearance: {
        bodyType: 'female',
        torsoWidth: 10,
        skin: '#efb98c',
        skinLight: '#ffd6b3',
        skinShade: '#bf875d',
        hair: '#211614',
        hairHighlight: '#4d3530',
        hairStyle: 'ponytail',
        accessory: 'hairtie',
        accessoryColor: '#f472b6',
        jersey: '#e03e88',
        jerseyShade: '#9e215a',
        jerseyStripe: '#fdf2f8',
        shorts: '#1d1d22',
        shortsShade: '#0b0b0e',
        shoe: '#ffffff',
        shoeAccent: '#e03e88',
      },
    },
    {
      id: 'luna',
      name: 'Luna',
      gender: 'Cewek',
      abilityName: 'Final Kick',
      abilityTag: '+28% Kick 95–110m',
      description: 'Dorongan sprint ekstra setelah gawang ke-10 menuju pita finis.',
      accent: '#a855f7',
      stats: {
        earlyAccelMult: 1.0,
        fallDuration: 0.60,
        recoverSpeed: 1.8,
        perfectWindow: 0.22,
        startBoostBonus: 0,
        sweetNear: 1.45,
        sweetFar: 2.75,
        perfectBoost: 0.65,
        finalKickMult: 1.28,
        finalMaxBonus: 0.55,
        cleanFlowBonus: 0,
      },
      appearance: {
        bodyType: 'female',
        torsoWidth: 10,
        skin: '#fbd3af',
        skinLight: '#ffebd6',
        skinShade: '#c99b72',
        hair: '#e0ad2b',
        hairHighlight: '#ffe07d',
        hairStyle: 'bob',
        accessory: 'band',
        accessoryColor: '#c084fc',
        jersey: '#7c3aed',
        jerseyShade: '#5120ab',
        jerseyStripe: '#67e8f9',
        shorts: '#35105c',
        shortsShade: '#1d0736',
        shoe: '#f3e8ff',
        shoeAccent: '#7c3aed',
      },
    },
    {
      id: 'nadia',
      name: 'Nadia',
      gender: 'Cewek',
      abilityName: 'Clean Flow',
      abilityTag: '+20% Clean ≥3x',
      description: 'Bonus akselerasi & top speed saat lolos beruntun minimal 3 gawang.',
      accent: '#f97316',
      stats: {
        earlyAccelMult: 1.0,
        fallDuration: 0.60,
        recoverSpeed: 1.8,
        perfectWindow: 0.22,
        startBoostBonus: 0,
        sweetNear: 1.45,
        sweetFar: 2.75,
        perfectBoost: 0.65,
        finalKickMult: 1.0,
        finalMaxBonus: 0,
        cleanFlowBonus: 0.20,
      },
      appearance: {
        bodyType: 'female',
        torsoWidth: 10,
        skin: '#d99966',
        skinLight: '#f0b684',
        skinShade: '#a66a3c',
        hair: '#3a241c',
        hairHighlight: '#6b4738',
        hairStyle: 'bun',
        accessory: 'visor',
        accessoryColor: '#fb923c',
        jersey: '#ea580c',
        jerseyShade: '#9e3606',
        jerseyStripe: '#fde68a',
        shorts: '#155e59',
        shortsShade: '#0b3835',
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

  function drawHead16(ctx, app, headX, headY, animTime, outline) {
    ctx.fillStyle = outline;
    ctx.fillRect(headX - 1, headY - 1, 12, 13);
    ctx.fillStyle = app.skin;
    ctx.fillRect(headX, headY, 10, 11);
    ctx.fillStyle = app.skinLight;
    ctx.fillRect(headX + 5, headY + 3, 4, 4);
    ctx.fillStyle = app.skinShade;
    ctx.fillRect(headX, headY + 7, 4, 4);
    ctx.fillRect(headX + 2, headY + 10, 7, 1);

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

    if (app.accessory !== 'glasses') {
      ctx.fillStyle = '#111111';
      ctx.fillRect(headX + 7, headY + 5, 2, 2);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(headX + 8, headY + 5, 1, 1);
    }
  }

  /**
   * 16-bit procedural pixel-art hurdler renderer with dark outlines & multi-tone shading.
   * Supports crouchStart ('marks' | 'set'), hurdleJump, tumbleFall, celebrate, and disappointed poses.
   * Origin (0, 0) is ground contact point under the athlete's feet.
   */
  function drawAthleteSprite(ctx, character, pose = {}, scale = 1) {
    const app = character.appearance;
    const isFemale = app.bodyType === 'female';
    const torsoW = app.torsoWidth || 12;
    const halfW = Math.round(torsoW / 2);
    const outline = '#1a1410';

    const crouchStart = pose.crouchStart || null;
    const hurdleJump = pose.hurdleJump ? Math.max(0, Math.min(1, pose.hurdleJump)) : 0;
    const tumbleFall = Boolean(pose.tumbleFall);
    const fallProgress = pose.fallProgress ?? 0;

    const sprintLean = pose.sprintLean || 0;
    const bodyLean = (pose.bodyLean || 0) + Math.round(sprintLean * 4);
    const crouch = (pose.crouch || 0) + Math.round(sprintLean * 2);
    const legFront = pose.legFront ?? 4;
    const legBack = pose.legBack ?? -4;
    const armFront = pose.armFront ?? -3;
    const armBack = pose.armBack ?? 4;
    const celebrate = Boolean(pose.celebrate);
    const disappointed = Boolean(pose.disappointed);
    const animTime = pose.animTime || 0;

    ctx.save();
    if (scale !== 1) {
      ctx.scale(scale, scale);
    }

    // ----------------------------------------------------------------------
    // POSE A: Starting Block Crouch ('marks' or 'set')
    // ----------------------------------------------------------------------
    if (crouchStart) {
      const isSet = crouchStart === 'set';
      const hipY = isSet ? -18 : -11;
      const shoulderY = isSet ? -19 : -17;
      const hipX = isSet ? -8 : -9;
      const shX = isSet ? 5 : 3;

      drawOutlinedLimb(ctx, hipX - 1, hipY, -13, -3, isFemale ? 4 : 5, app.skinShade, outline);
      drawShoe16(ctx, -15, 0, app.shoe, app.shoeAccent);

      drawOutlinedLimb(ctx, hipX + 1, hipY, -3, -3, isFemale ? 4 : 5, app.skin, outline);
      drawShoe16(ctx, -5, 0, app.shoe, app.shoeAccent);

      const shortsH = isFemale ? 7 : 8;
      ctx.fillStyle = outline;
      ctx.fillRect(hipX - 5, hipY - 4, 11, shortsH + 2);
      ctx.fillStyle = app.shorts;
      ctx.fillRect(hipX - 4, hipY - 3, 9, shortsH);
      ctx.fillStyle = app.shortsShade;
      ctx.fillRect(hipX - 4, hipY - 3, 3, shortsH);

      const torsoLen = 15;
      ctx.fillStyle = outline;
      ctx.fillRect(hipX + 1, shoulderY - 5, torsoLen, 11);
      ctx.fillStyle = app.jersey;
      ctx.fillRect(hipX + 2, shoulderY - 4, torsoLen - 2, 9);
      ctx.fillStyle = app.jerseyShade;
      ctx.fillRect(hipX + 2, shoulderY + 1, torsoLen - 2, 4);
      ctx.fillStyle = app.jerseyStripe;
      ctx.fillRect(hipX + 7, shoulderY - 4, 3, 9);

      drawOutlinedLimb(ctx, shX, shoulderY + 1, 7, -1, isFemale ? 3 : 4, app.skinShade, outline);
      drawOutlinedLimb(ctx, shX + 2, shoulderY + 2, 9, -1, isFemale ? 3 : 4, app.skin, outline);

      if (app.accessory === 'wristband') {
        ctx.fillStyle = app.accessoryColor;
        ctx.fillRect(7, -5, 4, 3);
      }

      drawHead16(ctx, app, shX + 1, shoulderY - 11, animTime, outline);

      ctx.restore();
      return;
    }

    // ----------------------------------------------------------------------
    // POSE B: Tumble Fall & Scramble Back Up
    // ----------------------------------------------------------------------
    if (tumbleFall) {
      if (fallProgress < 0.55) {
        // Sprawled flat on track after tripping a hurdle
        const bounce = fallProgress < 0.2 ? Math.round(Math.sin((fallProgress / 0.2) * Math.PI) * -4) : 0;
        const baseY = -6 + bounce;

        // Splayed legs trailing behind
        drawOutlinedLimb(ctx, -6, baseY, -18, baseY - 5, isFemale ? 4 : 5, app.skinShade, outline);
        drawShoe16(ctx, -20, baseY - 2, app.shoe, app.shoeAccent);
        drawOutlinedLimb(ctx, -4, baseY + 1, -15, baseY + 3, isFemale ? 4 : 5, app.skin, outline);
        drawShoe16(ctx, -17, baseY + 5, app.shoe, app.shoeAccent);

        // Shorts
        ctx.fillStyle = outline;
        ctx.fillRect(-10, baseY - 4, 10, 9);
        ctx.fillStyle = app.shorts;
        ctx.fillRect(-9, baseY - 3, 8, 7);

        // Horizontal torso
        ctx.fillStyle = outline;
        ctx.fillRect(-2, baseY - 5, 16, 10);
        ctx.fillStyle = app.jersey;
        ctx.fillRect(-1, baseY - 4, 14, 8);
        ctx.fillStyle = app.jerseyStripe;
        ctx.fillRect(5, baseY - 4, 3, 8);

        // Outstretched arms bracing the ground
        drawOutlinedLimb(ctx, 11, baseY + 1, 18, 0, isFemale ? 3 : 4, app.skin, outline);
        drawOutlinedLimb(ctx, 9, baseY - 2, 16, baseY - 6, isFemale ? 3 : 4, app.skinShade, outline);

        // Head
        drawHead16(ctx, app, 11, baseY - 14, animTime, outline);

        // Dizzy pixel stars orbiting above head
        const starPhase = animTime * 14;
        for (let i = 0; i < 2; i++) {
          const sx = 16 + Math.round(Math.cos(starPhase + i * Math.PI) * 6);
          const sy = baseY - 19 + Math.round(Math.sin(starPhase + i * Math.PI) * 2);
          ctx.fillStyle = '#fde047';
          ctx.fillRect(sx, sy, 3, 3);
        }
      } else {
        // Scrambling back up off hands & one knee
        const p = (fallProgress - 0.55) / 0.45;
        const hipY = Math.round(-11 - p * 5);
        const shoulderY = Math.round(-19 - p * 10);

        drawOutlinedLimb(ctx, -6, hipY, -12, -2, isFemale ? 4 : 5, app.skinShade, outline);
        drawShoe16(ctx, -14, 0, app.shoe, app.shoeAccent);
        drawOutlinedLimb(ctx, -2, hipY, 2, -2, isFemale ? 4 : 5, app.skin, outline);
        drawShoe16(ctx, 0, 0, app.shoe, app.shoeAccent);

        ctx.fillStyle = outline;
        ctx.fillRect(-9, hipY - 4, 11, 8);
        ctx.fillStyle = app.shorts;
        ctx.fillRect(-8, hipY - 3, 9, 6);

        ctx.fillStyle = outline;
        ctx.fillRect(-3, shoulderY - 2, 13, 13);
        ctx.fillStyle = app.jersey;
        ctx.fillRect(-2, shoulderY - 1, 11, 11);
        ctx.fillStyle = app.jerseyStripe;
        ctx.fillRect(2, shoulderY - 1, 3, 11);

        drawOutlinedLimb(ctx, 6, shoulderY + 3, 10, -2 + Math.round(-p * 6), isFemale ? 3 : 4, app.skin, outline);
        drawHead16(ctx, app, 4, shoulderY - 12, animTime, outline);
      }

      ctx.restore();
      return;
    }

    // ----------------------------------------------------------------------
    // POSE C: Hurdle Clearance Mid-Air Pose
    // ----------------------------------------------------------------------
    if (hurdleJump > 0) {
      const hipY = -17;
      const shoulderY = (isFemale ? -30 : -31);
      const lean = 5;
      const torsoH = isFemale ? 14 : 15;

      // Back arm swept back for balance
      drawOutlinedLimb(ctx, lean - 3, shoulderY + 3, lean - 11, shoulderY + 11, isFemale ? 3 : 4, app.skinShade, outline);

      // Trail leg tucked/bent high over hurdle
      drawOutlinedLimb(ctx, -1, hipY, -9, hipY + 3, isFemale ? 4 : 5, app.skinShade, outline);
      drawOutlinedLimb(ctx, -9, hipY + 3, -14, hipY + 7, isFemale ? 4 : 5, app.skinShade, outline);
      drawShoe16(ctx, -16, hipY + 9, app.shoe, app.shoeAccent);

      // Torso leaning sharply into hurdle
      const tx = lean - halfW;
      ctx.fillStyle = outline;
      ctx.fillRect(tx - 1, shoulderY - 1, torsoW + 2, torsoH + 2);
      ctx.fillStyle = app.jersey;
      ctx.fillRect(tx, shoulderY, torsoW, torsoH);
      ctx.fillStyle = app.jerseyShade;
      ctx.fillRect(tx, shoulderY, 3, torsoH);
      ctx.fillStyle = app.jerseyStripe;
      ctx.fillRect(tx + 1, shoulderY + 5, torsoW - 1, 3);

      // Shorts
      const shortsW = torsoW + 1;
      const shX = -Math.round(shortsW / 2);
      const shH = isFemale ? 6 : 7;
      ctx.fillStyle = outline;
      ctx.fillRect(shX - 1, hipY - 2, shortsW + 2, shH + 2);
      ctx.fillStyle = app.shorts;
      ctx.fillRect(shX, hipY - 1, shortsW, shH);

      // Lead leg extended forward horizontally to attack hurdle
      const leadFootY = hipY + (hurdleJump < 0.5 ? -2 : 4);
      drawOutlinedLimb(ctx, 2, hipY, 15, leadFootY, isFemale ? 4 : 5, app.skin, outline);
      drawShoe16(ctx, 15, leadFootY + 2, app.shoe, app.shoeAccent);

      // Head tucked forward
      drawHead16(ctx, app, lean - 3, shoulderY - 12, animTime, outline);

      // Opposite lead arm reaching forward toward lead foot
      drawOutlinedLimb(ctx, lean + 2, shoulderY + 2, lean + 13, shoulderY + 6, isFemale ? 3 : 4, app.skin, outline);
      if (app.accessory === 'wristband') {
        ctx.fillStyle = app.accessoryColor;
        ctx.fillRect(lean + 10, shoulderY + 4, 4, 3);
      }

      ctx.restore();
      return;
    }

    // ----------------------------------------------------------------------
    // POSE D: Normal Sprint / Celebrate / Disappointed
    // ----------------------------------------------------------------------
    const hipY = -16 + crouch;
    const shoulderY = (isFemale ? -31 : -32) + crouch;
    const torsoH = isFemale ? 15 : 16;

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

    drawOutlinedLimb(ctx, 0, hipY, legBack, -3, isFemale ? 4 : 5, app.skinShade, outline);
    drawShoe16(ctx, legBack, 0, app.shoe, app.shoeAccent);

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

    drawOutlinedLimb(ctx, 1, hipY, legFront, -3, isFemale ? 4 : 5, app.skin, outline);
    ctx.fillStyle = app.skinLight;
    ctx.fillRect(Math.round((1 + legFront) / 2), Math.round((hipY - 3) / 2), 2, 3);
    drawShoe16(ctx, legFront, 0, app.shoe, app.shoeAccent);

    const headX = bodyLean - 4;
    const headY = shoulderY - 13;

    ctx.fillStyle = outline;
    ctx.fillRect(headX + 2, shoulderY - 3, 5, 3);
    ctx.fillStyle = app.skinShade;
    ctx.fillRect(headX + 3, shoulderY - 2, 3, 2);

    drawHead16(ctx, app, headX, headY, animTime, outline);

    if (celebrate) {
      ctx.fillStyle = outline;
      ctx.fillRect(bodyLean + halfW - 1, shoulderY - 13, 6, 16);
      ctx.fillStyle = app.skin;
      ctx.fillRect(bodyLean + halfW, shoulderY - 12, 4, 14);
      if (app.accessory === 'wristband') {
        ctx.fillStyle = app.accessoryColor;
        ctx.fillRect(bodyLean + halfW, shoulderY - 8, 4, 3);
      }
    } else if (disappointed) {
      ctx.fillStyle = outline;
      ctx.fillRect(bodyLean + halfW - 2, shoulderY + 2, 6, 13);
      ctx.fillStyle = app.skin;
      ctx.fillRect(bodyLean + halfW - 1, shoulderY + 3, 4, 11);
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
        ctx.fillRect(
          Math.round(bodyLean + 1 + armFront * 0.78),
          Math.round(shoulderY + 9),
          4,
          3
        );
      }
    }

    ctx.restore();
  }

  function drawCharacterPortrait(canvas, character) {
    if (!canvas || !character) return;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.translate(Math.round(canvas.width / 2), canvas.height - 4);
    drawAthleteSprite(
      ctx,
      character,
      { bodyLean: 1, crouch: 0, legFront: 4, legBack: -4, armFront: -3, armBack: 4, animTime: 0.3 },
      1.0
    );
    ctx.restore();
  }

  window.HurdlesCharacters = {
    list: CHARACTERS,
    getById,
    drawAthleteSprite,
    drawCharacterPortrait,
  };
})();
