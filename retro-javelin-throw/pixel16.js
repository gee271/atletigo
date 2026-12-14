(() => {
  'use strict';

  // ==========================================================================
  // JAVELLIN GO! — 16-BIT PIXEL ART ENVIRONMENT & TEXTURE ENGINE
  // Pre-rendered offscreen tiles + seamless vertical sky pan for high throws.
  // ==========================================================================
  function createOffscreen(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    return { canvas: c, ctx: g };
  }

  function hash2d(x, y, seed = 1) {
    let n = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0;
    n = (n ^ (n >>> 13)) * 1274126177;
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
  }

  class Pixel16Renderer {
    constructor(canvasW, groundY) {
      this.canvasW = canvasW;
      this.groundY = groundY;

      // Vertical layout matching 480x500 portrait canvas (base world coordinates when camOffsetY = 0)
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

      // Extra upper-sky canvas for high-altitude javelin tracking
      this.skyCanvas = this._buildSky(canvasW, this.skyH + 4);
      this.highSkyCanvas = this._buildHighSky(canvasW, 560);
      this.clouds = this._buildCloudSprites();
      this.crowdTiles = this._buildCrowdTiles();
      this.grassTile = this._buildGrassTile(64, 48, 501, ['#25591f', '#317026', '#3d872f', '#4e9c3b']);
      this.fieldTileA = this._buildGrassTile(64, 90, 611, ['#276321', '#347d2a', '#429635', '#52ad42']);
      this.fieldTileB = this._buildGrassTile(64, 90, 623, ['#20541b', '#2b6b23', '#38822d', '#479638']);
      this.trackTile = this._buildTrackTile(64, this.trackH);
    }

    // ------------------------------------------------------------------------
    // 1. 16-BIT DITHERED SKY, HIGH-ALTITUDE SKY & CUMULUS CLOUDS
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

    _buildHighSky(w, h) {
      const { canvas, ctx } = createOffscreen(w, h);
      const bands = ['#14366b', '#1b4887', '#2359a1', '#2d6cb5'];
      const bandH = h / bands.length;

      for (let y = 0; y < h; y += 2) {
        const rawIdx = y / bandH;
        const idx = Math.min(bands.length - 1, Math.floor(rawIdx));
        const frac = rawIdx - idx;
        const nextIdx = Math.min(bands.length - 1, idx + 1);

        ctx.fillStyle = bands[idx];
        ctx.fillRect(0, y, w, 2);

        if (idx < bands.length - 1 && frac > 0.68) {
          ctx.fillStyle = bands[nextIdx];
          for (let x = 0; x < w; x += 2) {
            const checker = ((x >> 1) + (y >> 1)) & 1;
            if (checker === 0) {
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

            const edgeNoise = hash2d(px, py, 10 + sIdx);
            if (maxVal < 0.14 && edgeNoise < 0.45) continue;

            const yNorm = py / baseFlatY;
            const shadeScore = yNorm * 0.72 + (bestRelY + 1) * 0.28 + (edgeNoise - 0.5) * 0.14;

            if (shadeScore < 0.44) {
              ctx.fillStyle = '#f8fcff';
            } else if (shadeScore < 0.64) {
              ctx.fillStyle = '#dceefb';
            } else if (shadeScore < 0.80) {
              ctx.fillStyle = '#a3c8e8';
            } else if (shadeScore < 0.94) {
              ctx.fillStyle = '#6f9bc4';
            } else {
              ctx.fillStyle = '#567ea8';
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
        ['#cc332b', '#8c5332', '#e5e7eb', '#3b5998', '#d9483b'],
        ['#d9342b', '#c42b23', '#e04f3a', '#e8e4d8', '#b83227'],
        ['#a36236', '#c97b42', '#3f8a42', '#d9cbb8', '#8a4c2a'],
        ['#3a9445', '#2e7d38', '#52ad5a', '#449e4d', '#d9e3d5'],
        ['#f3f4f6', '#e5e7eb', '#d4844a', '#c9382e', '#cbd5e1'],
      ];

      const renderFrame = (frameMode) => {
        const { canvas, ctx } = createOffscreen(tileW, tileH);

        ctx.fillStyle = '#25211e';
        ctx.fillRect(0, 0, tileW, tileH);

        const cols = 20;
        const rowYs = [2, 20, 38, 56, 74];

        for (let r = 0; r < 5; r++) {
          const baseY = rowYs[r];
          ctx.fillStyle = '#38322c';
          ctx.fillRect(0, baseY + 14, tileW, 3);

          for (let c = 0; c < cols; c++) {
            const h1 = hash2d(c, r, 107);
            const h2 = hash2d(c, r, 211);
            const h3 = hash2d(c, r, 313);

            const skin = skins[Math.floor(h1 * skins.length)];
            const hair = hairs[Math.floor(h2 * hairs.length)];
            const shirtList = rowShirts[r];
            const shirt = shirtList[Math.floor(h3 * shirtList.length)];
            const isBald = h2 > 0.86;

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

            const drawPersonAt = (px) => {
              ctx.fillStyle = '#1b1613';
              ctx.fillRect(px + 2, sy + 1, 10, 10);
              ctx.fillRect(px + 0, sy + 10, 14, 11);

              ctx.fillStyle = shirt;
              ctx.fillRect(px + 1, sy + 11, 12, 9);
              ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
              ctx.fillRect(px + 1, sy + 11, 3, 9);
              ctx.fillRect(px + 11, sy + 11, 2, 9);
              ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
              ctx.fillRect(px + 5, sy + 11, 4, 2);

              if (handsUp) {
                ctx.fillStyle = '#1b1613';
                ctx.fillRect(px - 1, sy + 4, 4, 9);
                ctx.fillRect(px + 11, sy + 4, 4, 9);
                ctx.fillStyle = skin.base;
                ctx.fillRect(px, sy + 5, 2, 7);
                ctx.fillRect(px + 12, sy + 5, 2, 7);
              }

              ctx.fillStyle = skin.base;
              ctx.fillRect(px + 3, sy + 2, 8, 8);
              ctx.fillStyle = skin.hi;
              ctx.fillRect(px + 5, sy + 3, 4, 2);
              ctx.fillStyle = skin.shade;
              ctx.fillRect(px + 3, sy + 8, 8, 2);

              if (!isBald) {
                ctx.fillStyle = hair;
                ctx.fillRect(px + 3, sy + 1, 8, 3);
                if (h1 > 0.45) {
                  ctx.fillRect(px + 2, sy + 2, 2, 6);
                  ctx.fillRect(px + 10, sy + 2, 2, 6);
                }
              }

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

        const blockY = tileH - 12;
        ctx.fillStyle = '#25211e';
        ctx.fillRect(0, blockY - 1, tileW, 13);
        for (let bx = 0; bx < tileW; bx += 20) {
          ctx.fillStyle = '#f2f2ee';
          ctx.fillRect(bx + 2, blockY, 10, 12);
          ctx.fillStyle = '#cfd3c7';
          ctx.fillRect(bx + 2, blockY + 9, 10, 3);
          ctx.fillStyle = '#d9ddd2';
          ctx.fillRect(bx + 10, blockY, 2, 12);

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
    // 3. 16-BIT TEXTURED GRASS, FIELD TURF & TERRACOTTA RUNWAY TILES
    // ------------------------------------------------------------------------
    _buildGrassTile(w, h, seed, palette) {
      const { canvas, ctx } = createOffscreen(w, h);
      for (let y = 0; y < h; y += 2) {
        for (let x = 0; x < w; x += 2) {
          const r = hash2d(x, y, seed);
          const idx = r < 0.22 ? 0 : r < 0.56 ? 1 : r < 0.85 ? 2 : 3;
          ctx.fillStyle = palette[idx];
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

    // ------------------------------------------------------------------------
    // 4. PUBLIC RENDER METHODS (SUPPORTS VERTICAL CAMERA PAN camOffsetY)
    // ------------------------------------------------------------------------
    drawSkyAndClouds(ctx, cameraX, time, camOffsetY = 0) {
      const yShift = Math.round(camOffsetY);

      // Deep upper sky fill when camera pans up into high flight
      if (yShift > 0) {
        ctx.fillStyle = '#14366b';
        ctx.fillRect(0, 0, this.canvasW, 500);
        const highY = yShift - this.highSkyCanvas.height;
        ctx.drawImage(this.highSkyCanvas, 0, highY);
      }

      // Main horizon sky band
      ctx.drawImage(this.skyCanvas, 0, yShift);

      // Parallax 16-bit cumulus clouds across both horizon & upper sky
      const parallax = cameraX * 7 + time * 3.5;
      const placements = [
        { idx: 0, baseX: -10, y: 2 },
        { idx: 1, baseX: 215, y: 12 },
        { idx: 2, baseX: 390, y: 42 },
        { idx: 0, baseX: 520, y: 18 },
        // High-altitude clouds visible during towering javelin arcs
        { idx: 1, baseX: 80, y: -125 },
        { idx: 2, baseX: 310, y: -185 },
        { idx: 0, baseX: 510, y: -260 },
        { idx: 1, baseX: 170, y: -340 },
        { idx: 2, baseX: 420, y: -430 },
      ];
      const span = 680;
      const cloudYParallax = Math.round(camOffsetY * 0.65);

      for (let i = 0; i < placements.length; i++) {
        const p = placements[i];
        const sprite = this.clouds[p.idx];
        const cx = Math.round((((p.baseX - parallax) % span) + span) % span) - 160;
        const cy = p.y + cloudYParallax;
        if (cx > this.canvasW + 10 || cx + sprite.width < -10) continue;
        if (cy > 500 || cy + sprite.height < -20) continue;
        ctx.drawImage(sprite, cx, cy);
      }
    }

    drawStadium(ctx, cameraX, time, isCheering, camOffsetY = 0) {
      const yShift = Math.round(camOffsetY);
      if (this.topParapetY - 30 + yShift > 500) return;

      // 1. Paired Red & Yellow Stadium Flags on poles above top parapet
      const flagParallax = cameraX * 18;
      const pairSpacing = 128;
      const numPairs = Math.ceil(this.canvasW / pairSpacing) + 2;
      const startPair = Math.floor(flagParallax / pairSpacing) - 1;

      for (let i = 0; i < numPairs; i++) {
        const pairIdx = startPair + i;
        const baseX = Math.round(pairIdx * pairSpacing - flagParallax);
        const swap = ((pairIdx % 2) + 2) % 2 === 1;
        this._drawFlagPole(ctx, baseX + 12, this.topParapetY + yShift, swap ? 'yellow' : 'red', time + pairIdx * 0.6);
        this._drawFlagPole(ctx, baseX + 34, this.topParapetY + yShift, swap ? 'red' : 'yellow', time + pairIdx * 0.6 + 0.35);
      }

      // 2. Top Concrete Parapet Wall
      const py = this.topParapetY + yShift;
      ctx.fillStyle = '#c2c7b5';
      ctx.fillRect(0, py, this.canvasW, 2);
      ctx.fillStyle = '#929987';
      ctx.fillRect(0, py + 2, this.canvasW, 7);
      ctx.fillStyle = '#676e5f';
      ctx.fillRect(0, py + 9, this.canvasW, 2);
      ctx.fillStyle = '#2d3129';
      ctx.fillRect(0, py + 11, this.canvasW, 1);

      // 3. Dense 16-Bit Crowd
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
        ctx.drawImage(tile, x, this.crowdY + yShift);
      }

      // 4. Bottom Concrete Parapet Wall
      const by = this.botParapetY + yShift;
      ctx.fillStyle = '#c8cdbc';
      ctx.fillRect(0, by, this.canvasW, 3);
      ctx.fillStyle = '#9aa18f';
      ctx.fillRect(0, by + 3, this.canvasW, 9);
      ctx.fillStyle = '#686f60';
      ctx.fillRect(0, by + 12, this.canvasW, 3);
      ctx.fillStyle = '#252822';
      ctx.fillRect(0, by + 15, this.canvasW, 1);

      // 5. Ornate 16-Bit Banner Strip
      this._drawOrnateBannerStrip(ctx, cameraX, yShift);
    }

    _drawFlagPole(ctx, x, baseY, colorType, wavePhase) {
      if (x < -28 || x > this.canvasW + 28) return;
      const poleH = 26;
      const topY = baseY - poleH;

      ctx.fillStyle = '#475569';
      ctx.fillRect(x, topY, 3, poleH);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(x + 1, topY, 1, poleH);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(x, topY - 2, 3, 2);

      const w1 = Math.round(Math.sin(wavePhase * 6.5) * 1.2);
      const w2 = Math.round(Math.sin(wavePhase * 6.5 - 1.1) * 1.5);
      const mainCol = colorType === 'red' ? '#dc362e' : '#f2c844';
      const shadeCol = colorType === 'red' ? '#a6201a' : '#cf9627';
      const hiCol = colorType === 'red' ? '#f26157' : '#ffe37a';

      ctx.fillStyle = mainCol;
      ctx.fillRect(x + 3, topY + 2 + w1, 8, 10);
      ctx.fillStyle = hiCol;
      ctx.fillRect(x + 3, topY + 2 + w1, 8, 2);
      ctx.fillStyle = shadeCol;
      ctx.fillRect(x + 3, topY + 10 + w1, 8, 2);

      ctx.fillStyle = shadeCol;
      ctx.fillRect(x + 11, topY + 2 + w2, 7, 10);
      ctx.fillStyle = mainCol;
      ctx.fillRect(x + 11, topY + 2 + w2, 7, 2);
    }

    _drawOrnateBannerStrip(ctx, cameraX, yShift = 0) {
      const y = this.bannerY + yShift;
      const h = this.bannerH;
      if (y > 500 || y + h < 0) return;

      const banners = ['JAVELLIN GO!', "TRACK & FIELD '85", 'SWEET SPOT 32°-40°', 'GO FOR GOLD'];
      const panelW = 240;
      const scroll = Math.round(cameraX * 36);
      const firstIdx = Math.floor(scroll / panelW) - 1;
      const count = Math.ceil(this.canvasW / panelW) + 3;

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

      ctx.fillStyle = '#1f1b17';
      ctx.fillRect(x, y, w, h);

      ctx.fillStyle = '#a6997e';
      ctx.fillRect(x + 2, y + 2, w - 4, h - 4);

      ctx.fillStyle = '#e3d8be';
      ctx.fillRect(x + 2, y + 2, w - 4, 2);
      ctx.fillRect(x + 2, y + 2, 2, h - 4);

      ctx.fillStyle = '#5c5344';
      ctx.fillRect(x + 2, y + h - 4, w - 4, 2);
      ctx.fillRect(x + w - 4, y + 2, 2, h - 4);

      ctx.fillStyle = '#101426';
      ctx.fillRect(x + 6, y + 6, w - 12, h - 12);
      ctx.fillStyle = '#19213c';
      ctx.fillRect(x + 8, y + 8, w - 16, h - 16);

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
      if (y > 500 || y + h < 0) return;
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

    /**
     * Draw Terracotta Runway up to foulSX, and Lush Mowed Javelin Turf Field past foulSX.
     */
    drawRunwayAndThrowingField(ctx, cameraX, foulSX, foulLineWorldX, ppm, camOffsetY = 0) {
      const y = this.trackTop + Math.round(camOffsetY);
      const h = this.trackH;
      if (y > 500 || y + h < 0) return;

      // A. Terracotta Runway on left side (up to foulSX)
      const runwayRight = Math.min(this.canvasW, Math.max(0, foulSX + 4));
      if (runwayRight > 0) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, y, runwayRight, h);
        ctx.clip();

        const tile = this.trackTile;
        const tw = tile.width;
        const scroll = Math.round(cameraX * ppm);
        const offsetX = ((scroll % tw) + tw) % tw;
        for (let tx = -offsetX; tx < runwayRight; tx += tw) {
          ctx.drawImage(tile, tx, y);
        }

        ctx.fillStyle = 'rgba(40, 12, 6, 0.35)';
        ctx.fillRect(0, y, runwayRight, 3);
        ctx.fillStyle = 'rgba(58, 18, 10, 0.25)';
        ctx.fillRect(0, y + 64, runwayRight, h - 64);

        // Crisp white runway lane lines
        ctx.fillStyle = '#f5f2ea';
        ctx.fillRect(0, y + 5, runwayRight, 4);
        ctx.fillStyle = 'rgba(60, 20, 12, 0.35)';
        ctx.fillRect(0, y + 9, runwayRight, 2);

        ctx.fillStyle = '#f5f2ea';
        ctx.fillRect(0, y + 58, runwayRight, 4);
        ctx.fillStyle = 'rgba(60, 20, 12, 0.38)';
        ctx.fillRect(0, y + 62, runwayRight, 2);

        ctx.restore();
      }

      // B. Lush Mowed-Stripe Throwing Field on right side (from foulSX onward)
      const fieldLeft = Math.max(0, foulSX);
      if (fieldLeft < this.canvasW) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(fieldLeft, y, this.canvasW - fieldLeft, h);
        ctx.clip();

        const bandMeters = 10;
        const startM = Math.max(0, Math.floor((cameraX - foulLineWorldX) / bandMeters) * bandMeters);
        const endM = Math.ceil((cameraX + this.canvasW / ppm - foulLineWorldX) / bandMeters) * bandMeters + bandMeters;
        const scroll = Math.round(cameraX * ppm);

        for (let m = startM; m <= endM; m += bandMeters) {
          const bx1 = Math.round((foulLineWorldX + m - cameraX) * ppm);
          const bx2 = Math.round((foulLineWorldX + m + bandMeters - cameraX) * ppm);
          const bw = bx2 - bx1;
          if (bx2 < fieldLeft || bx1 > this.canvasW) continue;

          const tile = (Math.floor(m / bandMeters) % 2 === 0) ? this.fieldTileA : this.fieldTileB;
          const tw = tile.width;
          const offsetX = ((scroll % tw) + tw) % tw;

          ctx.save();
          ctx.beginPath();
          ctx.rect(Math.max(fieldLeft, bx1), y, Math.min(this.canvasW, bx2) - Math.max(fieldLeft, bx1), h);
          ctx.clip();
          for (let gx = -offsetX; gx < this.canvasW; gx += tw) {
            ctx.drawImage(tile, gx, y);
          }
          ctx.restore();
        }

        // Subtle turf border & sector chalk guidelines
        ctx.fillStyle = 'rgba(12, 28, 10, 0.28)';
        ctx.fillRect(fieldLeft, y, this.canvasW - fieldLeft, 3);

        // Sector upper & lower white chalk lines
        ctx.fillStyle = 'rgba(248, 250, 245, 0.78)';
        ctx.fillRect(fieldLeft, y + 6, this.canvasW - fieldLeft, 3);
        ctx.fillRect(fieldLeft, y + 60, this.canvasW - fieldLeft, 3);

        // Darker foreground apron band at bottom for crisp meter numerals
        ctx.fillStyle = 'rgba(14, 38, 12, 0.42)';
        ctx.fillRect(fieldLeft, y + 65, this.canvasW - fieldLeft, h - 65);

        ctx.restore();
      }
    }

    drawStartSign(ctx, centerX, grassBottomY) {
      const w = 52;
      const h = 20;
      const x = Math.round(centerX - w / 2);
      const y = grassBottomY - 26;
      if (x + w < -10 || x > this.canvasW + 10 || y > 500 || y + h < -10) return;

      ctx.fillStyle = 'rgba(14, 34, 10, 0.45)';
      ctx.fillRect(x + 4, grassBottomY - 5, w - 8, 3);

      ctx.fillStyle = '#3b3326';
      ctx.fillRect(x + 8, y + h, 3, 6);
      ctx.fillRect(x + w - 11, y + h, 3, 6);

      ctx.fillStyle = '#1f1b14';
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#d4c398';
      ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
      ctx.fillStyle = '#6e6045';
      ctx.fillRect(x + 2, y + h - 3, w - 4, 2);
      ctx.fillRect(x + w - 3, y + 2, 2, h - 4);
      ctx.fillStyle = '#4f462f';
      ctx.fillRect(x + 3, y + 3, w - 6, h - 6);

      ctx.font = 'bold 11px "Courier New", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#1b160e';
      ctx.fillText('START', centerX + 1, y + 15);
      ctx.fillStyle = '#f8e296';
      ctx.fillText('START', centerX, y + 14);
    }

    /**
     * 16-bit distance board along the throwing sector (e.g., 20M, 40M, 60M, 80M, 100M)
     */
    drawDistanceBoard(ctx, centerX, grassBottomY, label, isMilestone = false) {
      const w = label.length >= 4 ? 42 : 36;
      const h = 16;
      const x = Math.round(centerX - w / 2);
      const y = grassBottomY - 22;
      if (x + w < -10 || x > this.canvasW + 10 || y > 500 || y + h < -10) return;

      ctx.fillStyle = '#2d3748';
      ctx.fillRect(centerX - 1, y + h, 3, 6);

      ctx.fillStyle = '#111111';
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = isMilestone ? '#fde047' : '#f8fafc';
      ctx.fillRect(x + 1, y + 1, w - 2, h - 2);

      ctx.font = 'bold 10px "Courier New", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#111111';
      ctx.fillText(label, centerX, y + 12);
    }
  }

  window.Pixel16Renderer = Pixel16Renderer;
})();
