(() => {
  'use strict';

  // ==========================================================================
  // SATU PIJAKAN — 16-BIT PIXEL ART ENVIRONMENT & TEXTURE ENGINE
  // Pre-rendered offscreen tiles for authentic 16-bit look at locked 60 FPS.
  // ==========================================================================
  function createOffscreen(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    return { canvas: c, ctx: g };
  }

  // Deterministic integer hash for crisp non-flickering pixel grain/dither
  function hash2d(x, y, seed = 1) {
    let n = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0;
    n = (n ^ (n >>> 13)) * 1274126177;
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
  }

  class Pixel16Renderer {
    constructor(canvasW, groundY) {
      this.canvasW = canvasW;
      this.groundY = groundY;

      // Exact vertical layout matching 480x500 portrait canvas
      this.skyH = 148;
      this.topParapetY = 148;
      this.topParapetH = 12;
      this.crowdY = 160;
      this.crowdH = 104;
      this.botParapetY = 264;
      this.botParapetH = 16;
      this.bannerY = 280;
      this.bannerH = 42;
      this.topGrassY = 322;
      this.topGrassH = 42;
      this.trackTop = 364;
      this.trackH = 90;
      this.botGrassY = 454;

      this.skyCanvas = this._buildSky(canvasW, this.skyH + 4);
      this.clouds = this._buildCloudSprites();
      this.crowdTiles = this._buildCrowdTiles();
      this.grassTile = this._buildGrassTile(64, 48);
      this.trackTile = this._buildTrackTile(64, this.trackH);
      this.sandTile = this._buildSandTile(64, 56);
    }

    // ------------------------------------------------------------------------
    // 1. 16-BIT DITHERED SKY & CUMULUS CLOUDS
    // ------------------------------------------------------------------------
    _buildSky(w, h) {
      const { canvas, ctx } = createOffscreen(w, h);
      const bands = ['#2d6cb5', '#4284cc', '#5b9fe0', '#79b8ef', '#9ad1f7'];
      const bandH = h / bands.length;

      for (let y = 0; y < h; y += 2) {
        const rawIdx = y / bandH;
        const idx = Math.min(bands.length - 1, Math.floor(rawIdx));
        const frac = rawIdx - idx;
        const nextIdx = Math.min(bands.length - 1, idx + 1);

        ctx.fillStyle = bands[idx];
        ctx.fillRect(0, y, w, 2);

        // Classic 16-bit ordered dithering across band transitions
        if (idx < bands.length - 1 && frac > 0.68) {
          ctx.fillStyle = bands[nextIdx];
          const dense = frac > 0.85;
          for (let x = 0; x < w; x += 2) {
            const checker = ((x >> 1) + (y >> 1)) & 1;
            if (dense ? checker === 0 || ((x >> 1) % 3 === 0) : checker === 0) {
              ctx.fillRect(x, y, 2, 2);
            }
          }
        }
      }
      return canvas;
    }

    _buildCloudSprites() {
      const specs = [
        {
          w: 168,
          h: 64,
          puffs: [
            { x: 34, y: 42, rx: 30, ry: 14 },
            { x: 66, y: 28, rx: 32, ry: 22 },
            { x: 102, y: 34, rx: 34, ry: 19 },
            { x: 136, y: 44, rx: 28, ry: 13 },
            { x: 84, y: 46, rx: 58, ry: 12 },
          ],
        },
        {
          w: 142,
          h: 54,
          puffs: [
            { x: 30, y: 36, rx: 26, ry: 12 },
            { x: 64, y: 24, rx: 28, ry: 18 },
            { x: 96, y: 32, rx: 28, ry: 15 },
            { x: 118, y: 38, rx: 20, ry: 10 },
            { x: 74, y: 40, rx: 48, ry: 10 },
          ],
        },
        {
          w: 118,
          h: 44,
          puffs: [
            { x: 26, y: 28, rx: 22, ry: 10 },
            { x: 56, y: 19, rx: 24, ry: 14 },
            { x: 88, y: 28, rx: 24, ry: 11 },
            { x: 58, y: 32, rx: 40, ry: 8 },
          ],
        },
      ];

      return specs.map((spec, sIdx) => {
        const { canvas, ctx } = createOffscreen(spec.w, spec.h);
        const grid = 2;
        const baseFlatY = spec.h - 10;

        for (let py = 0; py < spec.h; py += grid) {
          for (let px = 0; px < spec.w; px += grid) {
            if (py > baseFlatY) continue;

            // Compute signed puff density
            let maxVal = -999;
            let bestRelY = 0;
            for (let i = 0; i < spec.puffs.length; i++) {
              const p = spec.puffs[i];
              const dx = (px - p.x) / p.rx;
              const dy = (py - p.y) / p.ry;
              const val = 1 - (dx * dx + dy * dy);
              if (val > maxVal) {
                maxVal = val;
                bestRelY = dy;
              }
            }

            if (maxVal < 0) continue;

            // Slight noisy edge for organic 16-bit silhouette
            const edgeNoise = hash2d(px, py, 10 + sIdx);
            if (maxVal < 0.14 && edgeNoise < 0.45) continue;

            // Vertical + puff shading: bright white top, cool blue-gray underside
            const yNorm = py / baseFlatY;
            const shadeScore = yNorm * 0.72 + (bestRelY + 1) * 0.28 + (edgeNoise - 0.5) * 0.14;

            if (shadeScore < 0.44) {
              ctx.fillStyle = '#f8fcff'; // Bright white top highlight
            } else if (shadeScore < 0.64) {
              ctx.fillStyle = '#dceefb'; // Soft white mid
            } else if (shadeScore < 0.80) {
              ctx.fillStyle = '#a3c8e8'; // Light sky shadow
            } else if (shadeScore < 0.94) {
              ctx.fillStyle = '#6f9bc4'; // Blue-gray underside
            } else {
              ctx.fillStyle = '#567ea8'; // Deep cloud bottom shadow
            }

            ctx.fillRect(px, py, grid, grid);
          }
        }
        return canvas;
      });
    }

    // ------------------------------------------------------------------------
    // 2. DENSE 16-BIT STADIUM CROWD (PRE-RENDERED TILEABLE FRAMES)
    // ------------------------------------------------------------------------
    _buildCrowdTiles() {
      const tileW = 320;
      const tileH = this.crowdH;
      const skins = [
        { base: '#f3c195', shade: '#c48d62', hi: '#ffe0c2' },
        { base: '#d99a64', shade: '#a66b3c', hi: '#f0b684' },
        { base: '#9e623c', shade: '#6e3f23', hi: '#ba7c52' },
        { base: '#f7d2b0', shade: '#cfa078', hi: '#ffebd6' },
      ];
      const hairs = ['#231712', '#4a2e1f', '#734b28', '#d4a644', '#18181b', '#6b7280'];
      const rowShirts = [
        // Row 0 (top): red, brown, white, dark blue
        ['#cc332b', '#8c5332', '#e5e7eb', '#3b5998', '#d9483b'],
        // Row 1: predominantly red + warm tones like reference
        ['#d9342b', '#c42b23', '#e04f3a', '#e8e4d8', '#b83227'],
        // Row 2: earthy brown, tan, olive, red accents
        ['#a36236', '#c97b42', '#3f8a42', '#d9cbb8', '#8a4c2a'],
        // Row 3: predominantly green + light accents like reference
        ['#3a9445', '#2e7d38', '#52ad5a', '#449e4d', '#d9e3d5'],
        // Row 4 (front row): white, gray, tan, coral above white/dark rail blocks
        ['#f3f4f6', '#e5e7eb', '#d4844a', '#c9382e', '#cbd5e1'],
      ];

      const renderFrame = (frameMode) => {
        const { canvas, ctx } = createOffscreen(tileW, tileH);

        // Dark stadium bleacher backdrop
        ctx.fillStyle = '#25211e';
        ctx.fillRect(0, 0, tileW, tileH);

        const cols = 20; // 16px per spectator
        const rowYs = [2, 20, 38, 56, 74];

        for (let r = 0; r < 5; r++) {
          const baseY = rowYs[r];
          // Bleacher step shadow line behind row
          ctx.fillStyle = '#38322c';
          ctx.fillRect(0, baseY + 14, tileW, 3);

          for (let c = 0; c < cols; c++) {
            const h1 = hash2d(c, r, 101);
            const h2 = hash2d(c, r, 202);
            const h3 = hash2d(c, r, 303);

            const skin = skins[Math.floor(h1 * skins.length)];
            const hair = hairs[Math.floor(h2 * hairs.length)];
            const shirtList = rowShirts[r];
            const shirt = shirtList[Math.floor(h3 * shirtList.length)];
            const isBald = h2 > 0.86;

            // Subtle per-person idle or cheer bob
            let dy = 0;
            let handsUp = false;
            if (frameMode === 'idleB') {
              dy = (c + r) % 3 === 0 ? -1 : 0;
            } else if (frameMode === 'cheerA') {
              dy = (c + r) % 2 === 0 ? -3 : -1;
              handsUp = (c + r) % 2 === 0;
            } else if (frameMode === 'cheerB') {
              dy = (c + r) % 2 === 1 ? -3 : -1;
              handsUp = (c + r) % 2 === 1;
            }

            const sx = c * 16 + ((r % 2) * 4) - 2;
            const sy = baseY + dy;

            // Draw wrapped if slightly past right/left edge for seamless tiling
            const drawPersonAt = (px) => {
              // Dark outline silhouette
              ctx.fillStyle = '#1b1613';
              ctx.fillRect(px + 2, sy + 1, 10, 10);
              ctx.fillRect(px + 0, sy + 10, 14, 11);

              // Shoulders & shirt
              ctx.fillStyle = shirt;
              ctx.fillRect(px + 1, sy + 11, 12, 9);
              // Shirt side shading
              ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
              ctx.fillRect(px + 1, sy + 11, 3, 9);
              ctx.fillRect(px + 11, sy + 11, 2, 9);
              // Collar / chest highlight
              ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
              ctx.fillRect(px + 5, sy + 11, 4, 2);

              // Raised cheering arms
              if (handsUp) {
                ctx.fillStyle = '#1b1613';
                ctx.fillRect(px - 1, sy + 4, 4, 9);
                ctx.fillRect(px + 11, sy + 4, 4, 9);
                ctx.fillStyle = skin.base;
                ctx.fillRect(px, sy + 5, 2, 7);
                ctx.fillRect(px + 12, sy + 5, 2, 7);
              }

              // Face
              ctx.fillStyle = skin.base;
              ctx.fillRect(px + 3, sy + 2, 8, 8);
              ctx.fillStyle = skin.hi;
              ctx.fillRect(px + 5, sy + 3, 4, 2);
              ctx.fillStyle = skin.shade;
              ctx.fillRect(px + 3, sy + 8, 8, 2);

              // Hair
              if (!isBald) {
                ctx.fillStyle = hair;
                ctx.fillRect(px + 3, sy + 1, 8, 3);
                if (h1 > 0.45) {
                  // Longer side hair
                  ctx.fillRect(px + 2, sy + 2, 2, 6);
                  ctx.fillRect(px + 10, sy + 2, 2, 6);
                }
              }

              // Eyes & mouth expression
              ctx.fillStyle = '#1a1410';
              ctx.fillRect(px + 4, sy + 5, 2, 2);
              ctx.fillRect(px + 8, sy + 5, 2, 2);
              ctx.fillStyle = handsUp ? '#7a1f1f' : skin.shade;
              ctx.fillRect(px + 6, sy + 8, 2, 1);
            };

            drawPersonAt(sx);
            if (sx < 0) drawPersonAt(sx + tileW);
            if (sx > tileW - 14) drawPersonAt(sx - tileW);
          }
        }

        // Front stadium rail: alternating crisp white blocks & dark gaps (signature detail from reference)
        const blockY = tileH - 12;
        ctx.fillStyle = '#25211e';
        ctx.fillRect(0, blockY - 1, tileW, 13);
        for (let bx = 0; bx < tileW; bx += 20) {
          // White concrete block
          ctx.fillStyle = '#f2f2ee';
          ctx.fillRect(bx + 2, blockY, 10, 12);
          ctx.fillStyle = '#cfd3c7';
          ctx.fillRect(bx + 2, blockY + 9, 10, 3);
          ctx.fillStyle = '#d9ddd2';
          ctx.fillRect(bx + 10, blockY, 2, 12);

          // Dark recessed slot between white blocks
          ctx.fillStyle = '#383834';
          ctx.fillRect(bx + 13, blockY + 1, 6, 11);
          ctx.fillStyle = '#1e1e1c';
          ctx.fillRect(bx + 13, blockY + 1, 2, 11);
        }

        return canvas;
      };

      return {
        idleA: renderFrame('idleA'),
        idleB: renderFrame('idleB'),
        cheerA: renderFrame('cheerA'),
        cheerB: renderFrame('cheerB'),
      };
    }

    // ------------------------------------------------------------------------
    // 3. 16-BIT TEXTURED GRASS, TERRACOTTA TRACK, AND GOLDEN SAND TILES
    // ------------------------------------------------------------------------
    _buildGrassTile(w, h) {
      const { canvas, ctx } = createOffscreen(w, h);
      const greens = ['#25591f', '#317026', '#3d872f', '#4e9c3b'];
      for (let y = 0; y < h; y += 2) {
        for (let x = 0; x < w; x += 2) {
          const r = hash2d(x, y, 501);
          const idx = r < 0.22 ? 0 : r < 0.56 ? 1 : r < 0.85 ? 2 : 3;
          ctx.fillStyle = greens[idx];
          ctx.fillRect(x, y, 2, 2);
        }
      }
      return canvas;
    }

    _buildTrackTile(w, h) {
      const { canvas, ctx } = createOffscreen(w, h);
      const reds = ['#8c3726', '#9e412d', '#b04c36', '#be5840'];
      for (let y = 0; y < h; y += 2) {
        for (let x = 0; x < w; x += 2) {
          const r = hash2d(x, y, 701);
          const idx = r < 0.18 ? 0 : r < 0.54 ? 1 : r < 0.86 ? 2 : 3;
          ctx.fillStyle = reds[idx];
          ctx.fillRect(x, y, 2, 2);
        }
      }
      return canvas;
    }

    _buildSandTile(w, h) {
      const { canvas, ctx } = createOffscreen(w, h);
      const sands = ['#c4973e', '#dab054', '#ecc870', '#f7df9c'];
      for (let y = 0; y < h; y += 2) {
        for (let x = 0; x < w; x += 2) {
          const r = hash2d(x, y, 901);
          const idx = r < 0.16 ? 0 : r < 0.52 ? 1 : r < 0.84 ? 2 : 3;
          ctx.fillStyle = sands[idx];
          ctx.fillRect(x, y, 2, 2);
        }
      }
      return canvas;
    }

    // ------------------------------------------------------------------------
    // 4. PUBLIC RENDER METHODS
    // ------------------------------------------------------------------------
    drawSkyAndClouds(ctx, cameraX, time) {
      ctx.drawImage(this.skyCanvas, 0, 0);

      // Parallax 16-bit cumulus clouds across sky
      const parallax = cameraX * 7 + time * 3.5;
      const placements = [
        { idx: 0, baseX: -10, y: 2 },
        { idx: 1, baseX: 215, y: 12 },
        { idx: 2, baseX: 390, y: 42 },
        { idx: 0, baseX: 520, y: 18 },
      ];
      const span = 680;
      for (let i = 0; i < placements.length; i++) {
        const p = placements[i];
        const sprite = this.clouds[p.idx];
        const cx = Math.round((((p.baseX - parallax) % span) + span) % span) - 160;
        if (cx > this.canvasW + 10 || cx + sprite.width < -10) continue;
        ctx.drawImage(sprite, cx, p.y);
      }
    }

    drawStadium(ctx, cameraX, time, isCheering) {
      // 1. Paired Red & Yellow Stadium Flags on poles above top parapet
      const flagParallax = cameraX * 18;
      const pairSpacing = 128;
      const numPairs = Math.ceil(this.canvasW / pairSpacing) + 2;
      const startPair = Math.floor(flagParallax / pairSpacing) - 1;

      for (let i = 0; i < numPairs; i++) {
        const pairIdx = startPair + i;
        const baseX = Math.round(pairIdx * pairSpacing - flagParallax);
        const swap = ((pairIdx % 2) + 2) % 2 === 1;
        this._drawFlagPole(ctx, baseX + 12, this.topParapetY, swap ? 'yellow' : 'red', time + pairIdx * 0.6);
        this._drawFlagPole(ctx, baseX + 34, this.topParapetY, swap ? 'red' : 'yellow', time + pairIdx * 0.6 + 0.35);
      }

      // 2. Top Concrete Parapet Wall
      const py = this.topParapetY;
      ctx.fillStyle = '#c2c7b5';
      ctx.fillRect(0, py, this.canvasW, 2);
      ctx.fillStyle = '#929987';
      ctx.fillRect(0, py + 2, this.canvasW, 7);
      ctx.fillStyle = '#676e5f';
      ctx.fillRect(0, py + 9, this.canvasW, 2);
      ctx.fillStyle = '#2d3129';
      ctx.fillRect(0, py + 11, this.canvasW, 1);

      // 3. Dense 16-Bit Crowd (Tiled seamlessly with parallax)
      const crowdScroll = Math.round(cameraX * 26);
      let tile;
      if (isCheering) {
        tile = Math.floor(time * 9) % 2 === 0 ? this.crowdTiles.cheerA : this.crowdTiles.cheerB;
      } else {
        tile = Math.floor(time * 2.2) % 2 === 0 ? this.crowdTiles.idleA : this.crowdTiles.idleB;
      }
      const tw = tile.width;
      const offsetX = ((crowdScroll % tw) + tw) % tw;
      for (let x = -offsetX; x < this.canvasW; x += tw) {
        ctx.drawImage(tile, x, this.crowdY);
      }

      // 4. Bottom Concrete Parapet Wall separating crowd & banners
      const by = this.botParapetY;
      ctx.fillStyle = '#c8cdbc';
      ctx.fillRect(0, by, this.canvasW, 3);
      ctx.fillStyle = '#9aa18f';
      ctx.fillRect(0, by + 3, this.canvasW, 9);
      ctx.fillStyle = '#686f60';
      ctx.fillRect(0, by + 12, this.canvasW, 3);
      ctx.fillStyle = '#252822';
      ctx.fillRect(0, by + 15, this.canvasW, 1);

      // 5. Ornate 16-Bit Banner Strip ("SATU PIJAKAN" & "LOMPAT JAUH 85")
      this._drawOrnateBannerStrip(ctx, cameraX);
    }

    _drawFlagPole(ctx, x, baseY, colorType, wavePhase) {
      if (x < -28 || x > this.canvasW + 28) return;
      const poleH = 26;
      const topY = baseY - poleH;

      // Metallic pole with shadow & highlight
      ctx.fillStyle = '#475569';
      ctx.fillRect(x, topY, 3, poleH);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(x + 1, topY, 1, poleH);
      // Pole finial ball
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(x, topY - 2, 3, 2);

      // Waving 16-bit flag cloth with 2-tone shading
      const w1 = Math.round(Math.sin(wavePhase * 6.5) * 1.2);
      const w2 = Math.round(Math.sin(wavePhase * 6.5 - 1.1) * 1.5);
      const mainCol = colorType === 'red' ? '#dc362e' : '#f2c844';
      const shadeCol = colorType === 'red' ? '#a6201a' : '#cf9627';
      const hiCol = colorType === 'red' ? '#f26157' : '#ffe37a';

      // Left half of flag
      ctx.fillStyle = mainCol;
      ctx.fillRect(x + 3, topY + 2 + w1, 8, 10);
      ctx.fillStyle = hiCol;
      ctx.fillRect(x + 3, topY + 2 + w1, 8, 2);
      ctx.fillStyle = shadeCol;
      ctx.fillRect(x + 3, topY + 10 + w1, 8, 2);

      // Right half of flag
      ctx.fillStyle = shadeCol;
      ctx.fillRect(x + 11, topY + 2 + w2, 7, 10);
      ctx.fillStyle = mainCol;
      ctx.fillRect(x + 11, topY + 2 + w2, 7, 2);
    }

    _drawOrnateBannerStrip(ctx, cameraX) {
      const y = this.bannerY;
      const h = this.bannerH;
      const banners = ['THREE STEP GO!', 'TRIPLE JUMP 85', 'HOP STEP JUMP', 'GO FOR GOLD'];
      const panelW = 240;
      const scroll = Math.round(cameraX * 36);
      const firstIdx = Math.floor(scroll / panelW) - 1;
      const count = Math.ceil(this.canvasW / panelW) + 3;

      // Dark backing
      ctx.fillStyle = '#241f1a';
      ctx.fillRect(0, y, this.canvasW, h);

      for (let i = 0; i < count; i++) {
        const idx = firstIdx + i;
        const bx = idx * panelW - scroll;
        const label = banners[((idx % banners.length) + banners.length) % banners.length];
        this._drawOrnatePanel(ctx, bx + 2, y + 2, panelW - 4, h - 4, label);
      }
    }

    _drawOrnatePanel(ctx, x, y, w, h, text) {
      if (x + w < -4 || x > this.canvasW + 4) return;

      // Outer antique gold-gray carved border
      ctx.fillStyle = '#1f1b17';
      ctx.fillRect(x, y, w, h);

      ctx.fillStyle = '#a6997e';
      ctx.fillRect(x + 2, y + 2, w - 4, h - 4);

      // Top & left bright bevel highlight
      ctx.fillStyle = '#e3d8be';
      ctx.fillRect(x + 2, y + 2, w - 4, 2);
      ctx.fillRect(x + 2, y + 2, 2, h - 4);

      // Bottom & right bevel shadow
      ctx.fillStyle = '#5c5344';
      ctx.fillRect(x + 2, y + h - 4, w - 4, 2);
      ctx.fillRect(x + w - 4, y + 2, 2, h - 4);

      // Inner dark navy scoreboard cavity
      ctx.fillStyle = '#101426';
      ctx.fillRect(x + 6, y + 6, w - 12, h - 12);
      ctx.fillStyle = '#19213c';
      ctx.fillRect(x + 8, y + 8, w - 16, h - 16);

      // Carved ornate corner brackets (signature 16-bit motif from reference)
      const drawCorner = (cx, cy) => {
        ctx.fillStyle = '#e3d8be';
        ctx.fillRect(cx, cy, 6, 6);
        ctx.fillStyle = '#635948';
        ctx.fillRect(cx + 2, cy + 2, 3, 3);
      };
      drawCorner(x + 3, y + 3);
      drawCorner(x + w - 9, y + 3);
      drawCorner(x + 3, y + h - 9);
      drawCorner(x + w - 9, y + h - 9);

      // Crisp golden 16-bit pixel lettering with drop shadow
      ctx.font = 'bold 13px "Courier New", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#090c18';
      ctx.fillText(text, Math.round(x + w / 2) + 2, y + Math.round(h / 2) + 6);
      ctx.fillStyle = '#9c6821';
      ctx.fillText(text, Math.round(x + w / 2) + 1, y + Math.round(h / 2) + 5);
      ctx.fillStyle = '#f8d774';
      ctx.fillText(text, Math.round(x + w / 2), y + Math.round(h / 2) + 4);
    }

    drawTexturedGrassStrip(ctx, cameraX, y, h, topShadow = true) {
      const tile = this.grassTile;
      const tw = tile.width;
      const scroll = Math.round(cameraX * 38);
      const offsetX = ((scroll % tw) + tw) % tw;

      ctx.save();
      ctx.beginPath();
      ctx.rect(0, y, this.canvasW, h);
      ctx.clip();

      for (let gx = -offsetX; gx < this.canvasW; gx += tw) {
        ctx.drawImage(tile, gx, y);
        if (h > tile.height) {
          ctx.drawImage(tile, gx, y + tile.height);
        }
      }

      if (topShadow) {
        ctx.fillStyle = 'rgba(12, 28, 10, 0.36)';
        ctx.fillRect(0, y, this.canvasW, 3);
        ctx.fillStyle = 'rgba(12, 28, 10, 0.16)';
        ctx.fillRect(0, y + 3, this.canvasW, 3);
      }

      ctx.restore();
    }

    drawTexturedTrack(ctx, cameraX) {
      const y = this.trackTop;
      const h = this.trackH;
      const tile = this.trackTile;
      const tw = tile.width;
      const scroll = Math.round(cameraX * 38);
      const offsetX = ((scroll % tw) + tw) % tw;

      for (let tx = -offsetX; tx < this.canvasW; tx += tw) {
        ctx.drawImage(tile, tx, y);
      }

      // Subtle top rim shadow & bottom apron shading
      ctx.fillStyle = 'rgba(40, 12, 6, 0.35)';
      ctx.fillRect(0, y, this.canvasW, 3);
      ctx.fillStyle = 'rgba(58, 18, 10, 0.25)';
      ctx.fillRect(0, y + 64, this.canvasW, h - 64);

      // Crisp 16-bit white lane boundary lines with subtle bevel shadow
      ctx.fillStyle = '#f5f2ea';
      ctx.fillRect(0, y + 5, this.canvasW, 4);
      ctx.fillStyle = 'rgba(60, 20, 12, 0.35)';
      ctx.fillRect(0, y + 9, this.canvasW, 2);

      ctx.fillStyle = '#f5f2ea';
      ctx.fillRect(0, y + 58, this.canvasW, 4);
      ctx.fillStyle = 'rgba(60, 20, 12, 0.38)';
      ctx.fillRect(0, y + 62, this.canvasW, 2);
    }

    drawTexturedSandPit(ctx, pitSX, pitEndSX, cameraX) {
      const y = this.trackTop;
      const pitW = pitEndSX - pitSX;
      if (pitEndSX <= 0 || pitSX >= this.canvasW) return;

      // 16-bit concrete curb border around sand pit
      ctx.fillStyle = '#474c45';
      ctx.fillRect(pitSX - 1, y + 5, pitW + 8, 57);
      ctx.fillStyle = '#d4d8cc';
      ctx.fillRect(pitSX, y + 6, pitW + 6, 55);
      ctx.fillStyle = '#9aa191';
      ctx.fillRect(pitSX + 2, y + 57, pitW + 4, 4);

      // Clipped textured golden sand
      const sandX = pitSX + 3;
      const sandY = y + 10;
      const sandW = Math.max(0, pitW - 1);
      const sandH = 47;

      ctx.save();
      ctx.beginPath();
      ctx.rect(sandX, sandY, sandW, sandH);
      ctx.clip();

      const tile = this.sandTile;
      const tw = tile.width;
      const scroll = Math.round(cameraX * 38);
      const offsetX = ((scroll % tw) + tw) % tw;
      for (let sx = -offsetX; sx < this.canvasW; sx += tw) {
        ctx.drawImage(tile, sx, sandY);
      }

      // Inner recessed lip shadow inside sand pit
      ctx.fillStyle = 'rgba(112, 76, 20, 0.34)';
      ctx.fillRect(sandX, sandY, sandW, 4);
      ctx.fillRect(sandX, sandY, 3, sandH);
      ctx.restore();
    }

    /**
     * 16-bit carved wooden/bronze "START" sign placed cleanly to the LEFT of the start line
     * on the upper grass so it never overlaps or collides with the athlete!
     */
    drawStartSign(ctx, centerX, grassBottomY) {
      const w = 52;
      const h = 20;
      const x = Math.round(centerX - w / 2);
      const y = grassBottomY - 26;
      if (x + w < -10 || x > this.canvasW + 10) return;

      // Ground shadow under sign posts
      ctx.fillStyle = 'rgba(14, 34, 10, 0.45)';
      ctx.fillRect(x + 4, grassBottomY - 5, w - 8, 3);

      // Twin small support posts
      ctx.fillStyle = '#3b3326';
      ctx.fillRect(x + 8, y + h, 3, 6);
      ctx.fillRect(x + w - 11, y + h, 3, 6);

      // Outer dark frame
      ctx.fillStyle = '#1f1b14';
      ctx.fillRect(x, y, w, h);
      // Antique gold-stone bevel border
      ctx.fillStyle = '#d4c398';
      ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
      ctx.fillStyle = '#6e6045';
      ctx.fillRect(x + 2, y + h - 3, w - 4, 2);
      ctx.fillRect(x + w - 3, y + 2, 2, h - 4);
      // Inner dark olive-brown face
      ctx.fillStyle = '#4f462f';
      ctx.fillRect(x + 3, y + 3, w - 6, h - 6);

      // Crisp pixel text
      ctx.font = 'bold 11px "Courier New", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#1b160e';
      ctx.fillText('START', centerX + 1, y + 15);
      ctx.fillStyle = '#f8e296';
      ctx.fillText('START', centerX, y + 14);
    }
  }

  window.Pixel16Renderer = Pixel16Renderer;
})();
