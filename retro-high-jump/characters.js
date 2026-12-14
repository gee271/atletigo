(() => {
  'use strict';

  // ==========================================================================
  // 6 PLAYABLE 16-BIT PIXEL CHARACTERS (3 COWOK & 3 CEWEK) + HIGH JUMP ABILITIES
  // ==========================================================================
  const CHARACTERS = [
    {
      id: 'riko',
      name: 'Riko',
      gender: 'Cowok',
      abilityName: 'Sprint',
      abilityTag: '+24% Accel',
      description: 'Menaikkan kecepatan lari awalan jauh lebih cepat saat button mashing.',
      accent: '#f43f5e',
      stats: {
        tapBoostMult: 1.24,
        takeoffPowerMult: 1.0,
        sweetMin: 56,
        sweetMax: 66,
        dragMult: 1.0,
        gravityMult: 1.0,
        foulTolerance: 0,
        barGrace: 0,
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
      abilityName: 'Power',
      abilityTag: '+7% Tolakan',
      description: 'Dorongan tolakan ekstra kuat untuk melambung melewati mistar lebih tinggi.',
      accent: '#10b981',
      stats: {
        tapBoostMult: 1.0,
        takeoffPowerMult: 1.07,
        sweetMin: 56,
        sweetMax: 66,
        dragMult: 1.0,
        gravityMult: 1.0,
        foulTolerance: 0,
        barGrace: 0,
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
      abilityName: 'Precision',
      abilityTag: 'Sweet 50°–72°',
      description: 'Memperlebar zona sweet spot sudut lompat tinggi menjadi 50° hingga 72°.',
      accent: '#38bdf8',
      stats: {
        tapBoostMult: 1.0,
        takeoffPowerMult: 1.0,
        sweetMin: 50,
        sweetMax: 72,
        dragMult: 1.0,
        gravityMult: 1.0,
        foulTolerance: 0,
        barGrace: 0,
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
      abilityName: 'Pace',
      abilityTag: '-32% Decay',
      description: 'Menjaga kecepatan lari lebih stabil saat ada jeda ketukan menuju zona tolakan.',
      accent: '#ec4899',
      stats: {
        tapBoostMult: 1.0,
        takeoffPowerMult: 1.0,
        sweetMin: 56,
        sweetMax: 66,
        dragMult: 0.68,
        gravityMult: 1.0,
        foulTolerance: 0,
        barGrace: 0,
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
      abilityName: 'Glide',
      abilityTag: '-10% Gravitasi',
      description: 'Mengurangi gravitasi di udara agar melayang lebih tinggi saat melewati mistar.',
      accent: '#a855f7',
      stats: {
        tapBoostMult: 1.0,
        takeoffPowerMult: 1.0,
        sweetMin: 56,
        sweetMax: 66,
        dragMult: 1.0,
        gravityMult: 0.90,
        foulTolerance: 0,
        barGrace: 0,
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
      abilityName: 'Safe Take-Off',
      abilityTag: '+0.35m & Bar Grace',
      description: 'Toleransi garis tolakan (+0.35m) serta lebih tahan senggolan tipis mistar.',
      accent: '#f97316',
      stats: {
        tapBoostMult: 1.0,
        takeoffPowerMult: 1.0,
        sweetMin: 56,
        sweetMax: 66,
        dragMult: 1.0,
        gravityMult: 1.0,
        foulTolerance: 0.35,
        barGrace: 0.07,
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

  /**
   * 16-bit procedural pixel-art athlete renderer with dark outlines, multi-tone shading,
   * and Fosbury Flop / aerial bounce rotation support.
   * Origin (0, 0) is ground/mat contact point under the athlete.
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
    const legLiftFront = pose.legLiftFront || 0;
    const legLiftBack = pose.legLiftBack || 0;
    const armFront = pose.armFront ?? -3;
    const armBack = pose.armBack ?? 4;
    const armLiftFront = pose.armLiftFront || 0;
    const armLiftBack = pose.armLiftBack || 0;
    const celebrate = Boolean(pose.celebrate);
    const disappointed = Boolean(pose.disappointed);
    const airRotation = pose.airRotation || 0;
    const pivotY = pose.pivotY ?? -22;
    const animTime = pose.animTime || 0;

    const hipY = -16 + crouch;
    const shoulderY = (isFemale ? -31 : -32) + crouch;
    const torsoH = isFemale ? 15 : 16;

    ctx.save();
    if (scale !== 1) {
      ctx.scale(scale, scale);
    }

    if (airRotation !== 0) {
      ctx.translate(0, pivotY);
      ctx.rotate(airRotation);
      ctx.translate(0, -pivotY);
    }

    // 1. Back arm (with dark outline)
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
        shoulderY + 12 + armLiftBack,
        isFemale ? 3 : 4,
        app.skinShade,
        outline
      );
    }

    // 2. Back leg + 16-bit shoe
    drawOutlinedLimb(
      ctx,
      0,
      hipY,
      legBack,
      -3 + legLiftBack,
      isFemale ? 4 : 5,
      app.skinShade,
      outline
    );
    drawShoe16(ctx, legBack, legLiftBack, app.shoe, app.shoeAccent);

    // 3. Torso (16-bit shaded singlet with crisp outline)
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
    drawOutlinedLimb(
      ctx,
      1,
      hipY,
      legFront,
      -3 + legLiftFront,
      isFemale ? 4 : 5,
      app.skin,
      outline
    );
    ctx.fillStyle = app.skinLight;
    ctx.fillRect(
      Math.round((1 + legFront) / 2),
      Math.round((hipY - 3 + legLiftFront) / 2),
      2,
      3
    );
    drawShoe16(ctx, legFront, legLiftFront, app.shoe, app.shoeAccent);

    // 6. Head (16-bit outline, face shading, hair highlights & accessories)
    const headX = bodyLean - 4;
    const headY = shoulderY - 13;

    ctx.fillStyle = outline;
    ctx.fillRect(headX + 2, shoulderY - 3, 5, 3);
    ctx.fillStyle = app.skinShade;
    ctx.fillRect(headX + 3, shoulderY - 2, 3, 2);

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

    // 7. Front arm (with outline & optional wristband)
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
        shoulderY + 12 + armLiftFront,
        isFemale ? 3 : 4,
        app.skin,
        outline
      );
      if (app.accessory === 'wristband') {
        ctx.fillStyle = app.accessoryColor;
        ctx.fillRect(
          Math.round(bodyLean + 1 + armFront * 0.78),
          Math.round(shoulderY + 9 + armLiftFront * 0.7),
          4,
          3
        );
      }
    }

    ctx.restore();
  }

  window.HighJumpCharacters = {
    list: CHARACTERS,
    getById,
    drawAthleteSprite,
  };
})();
