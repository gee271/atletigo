(() => {
  'use strict';

  // ==========================================================================
  // HIGH JUMP GO! — 16-BIT PIXEL ART ENVIRONMENT, UPRIGHTS, CROSSBAR & ELASTIC MAT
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

  function hash2d(x, y, seed = 1) {
    let n = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0;
    n = (n ^ (n >>> 13)) * 1274126177;
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
  }

  class Pixel16Renderer {
    constructor(canvasW, groundY) {
      this.canvasW = canvasW;
      this.groundY = groundY;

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
    }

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
            const h1 = hash2d(c, r, 101);
            const h2 = hash2d(c, r, 202);
            const h3 = hash2d(c, r, 303);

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

    drawSkyAndClouds(ctx, cameraX, time) {
      ctx.drawImage(this.skyCanvas, 0, 0);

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

      const py = this.topParapetY;
      ctx.fillStyle = '#c2c7b5';
      ctx.fillRect(0, py, this.canvasW, 2);
      ctx.fillStyle = '#929987';
      ctx.fillRect(0, py + 2, this.canvasW, 7);
      ctx.fillStyle = '#676e5f';
      ctx.fillRect(0, py + 9, this.canvasW, 2);
      ctx.fillStyle = '#2d3129';
      ctx.fillRect(0, py + 11, this.canvasW, 1);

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

      const by = this.botParapetY;
      ctx.fillStyle = '#c8cdbc';
      ctx.fillRect(0, by, this.canvasW, 3);
      ctx.fillStyle = '#9aa18f';
      ctx.fillRect(0, by + 3, this.canvasW, 9);
      ctx.fillStyle = '#686f60';
      ctx.fillRect(0, by + 12, this.canvasW, 3);
      ctx.fillStyle = '#252822';
      ctx.fillRect(0, by + 15, this.canvasW, 1);

      this._drawOrnateBannerStrip(ctx, cameraX);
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

    _drawOrnateBannerStrip(ctx, cameraX) {
      const y = this.bannerY;
      const h = this.bannerH;
      const banners = ['HIGH JUMP GO!', 'LOMPAT TINGGI 85', 'HIT SWEET SPOT', 'CLEAR THE BAR'];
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
      const tile = this.grassTile;
      const tw = tile.width;
      const scroll = Math.round(cameraX * 42);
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
      const scroll = Math.round(cameraX * 42);
      const offsetX = ((scroll % tw) + tw) % tw;

      for (let tx = -offsetX; tx < this.canvasW; tx += tw) {
        ctx.drawImage(tile, tx, y);
      }

      ctx.fillStyle = 'rgba(40, 12, 6, 0.35)';
      ctx.fillRect(0, y, this.canvasW, 3);
      ctx.fillStyle = 'rgba(58, 18, 10, 0.25)';
      ctx.fillRect(0, y + 64, this.canvasW, h - 64);

      ctx.fillStyle = '#f5f2ea';
      ctx.fillRect(0, y + 5, this.canvasW, 4);
      ctx.fillStyle = 'rgba(60, 20, 12, 0.35)';
      ctx.fillRect(0, y + 9, this.canvasW, 2);

      ctx.fillStyle = '#f5f2ea';
      ctx.fillRect(0, y + 58, this.canvasW, 4);
      ctx.fillStyle = 'rgba(60, 20, 12, 0.38)';
      ctx.fillRect(0, y + 62, this.canvasW, 2);
    }

    drawTakeoffZone(ctx, zoneStartSX, foulSX) {
      if (foulSX < -10 || zoneStartSX > this.canvasW + 10) return;
      const y = this.trackTop;

      // Subtle painted take-off approach lane highlight
      const zoneW = Math.max(12, foulSX - zoneStartSX);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
      ctx.fillRect(zoneStartSX, y + 11, zoneW, 45);

      // Diagonal crisp cyan/white take-off chevrons along the zone
      ctx.save();
      ctx.beginPath();
      ctx.rect(zoneStartSX, y + 11, zoneW, 45);
      ctx.clip();
      ctx.fillStyle = 'rgba(224, 242, 254, 0.48)';
      for (let sx = zoneStartSX + 8; sx < foulSX - 10; sx += 24) {
        ctx.fillRect(sx, y + 15, 6, 37);
      }
      ctx.restore();

      // Zone entry white line
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(zoneStartSX, y + 9, 4, 49);

      // White take-off line + red plasticine foul edge right before uprights
      ctx.fillStyle = '#1a1410';
      ctx.fillRect(foulSX - 9, y + 8, 13, 51);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(foulSX - 8, y + 9, 7, 49);
      ctx.fillStyle = '#ff1744';
      ctx.fillRect(foulSX - 1, y + 9, 4, 49);
    }

    /**
     * Back High Jump Upright Stanchion with height ruler ticks & BEST record flag.
     */
    drawUprightBack(ctx, barSX, groundY, barScreenY, bestScreenY, maxHeightPx) {
      if (barSX < -50 || barSX > this.canvasW + 50) return;
      const topY = Math.round(groundY - maxHeightPx);
      const bx = Math.round(barSX);

      // Ground base shadow & weighted steel foot
      ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
      ctx.fillRect(bx - 13, groundY - 2, 26, 6);

      ctx.fillStyle = '#1a1410';
      ctx.fillRect(bx - 12, groundY - 8, 24, 9);
      ctx.fillStyle = '#64748b';
      ctx.fillRect(bx - 11, groundY - 7, 22, 6);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(bx - 10, groundY - 7, 20, 2);

      // Vertical metallic stanchion pole
      ctx.fillStyle = '#1a1410';
      ctx.fillRect(bx - 4, topY, 8, groundY - topY - 7);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(bx - 3, topY + 1, 6, groundY - topY - 9);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(bx - 2, topY + 1, 2, groundY - topY - 9);
      ctx.fillStyle = '#64748b';
      ctx.fillRect(bx + 1, topY + 1, 2, groundY - topY - 9);

      // Graduated ruler ticks along stanchion (every 0.50 m approx)
      for (let ty = groundY - 34; ty > topY + 8; ty -= 34) {
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(bx - 3, Math.round(ty), 5, 2);
      }

      // Golden BEST marker tag on stanchion
      if (bestScreenY !== null) {
        const bsy = Math.round(bestScreenY);
        ctx.fillStyle = '#1a1410';
        ctx.fillRect(bx - 26, bsy - 6, 22, 11);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(bx - 25, bsy - 5, 20, 9);
        ctx.fillStyle = '#111111';
        ctx.font = 'bold 7px "Courier New", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('PB', bx - 15, bsy + 2);
      }

      // Peg bracket supporting the crossbar
      const by = Math.round(barScreenY);
      ctx.fillStyle = '#1a1410';
      ctx.fillRect(bx - 5, by, 13, 6);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(bx - 4, by + 1, 11, 4);
    }

    drawUprightFront(ctx, barSX, barScreenY) {
      if (barSX < -50 || barSX > this.canvasW + 50) return;
      const bx = Math.round(barSX);
      const by = Math.round(barScreenY);

      // Small foreground safety cap at bar end
      ctx.fillStyle = '#1a1410';
      ctx.fillRect(bx - 3, by - 4, 6, 6);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(bx - 2, by - 3, 4, 4);
    }

    /**
     * 16-bit Crossbar (supports INTACT, WOBBLING, and KNOCKED falling physics).
     */
    drawCrossbar(ctx, barState, worldToScreenX, worldToScreenY) {
      const cx = worldToScreenX(barState.drawX);
      const cy = worldToScreenY(barState.drawY);
      if (cx < -60 || cx > this.canvasW + 60) return;

      const wobbleDy =
        barState.status === 'WOBBLING'
          ? Math.sin(barState.wobblePhase * 42) * barState.wobbleAmp * 3.5
          : 0;
      const wobbleRot =
        barState.status === 'WOBBLING'
          ? Math.sin(barState.wobblePhase * 34) * barState.wobbleAmp * 0.14
          : barState.angle || 0;

      ctx.save();
      ctx.translate(Math.round(cx), Math.round(cy + wobbleDy));
      if (wobbleRot !== 0) {
        ctx.rotate(wobbleRot);
      }

      // Striped Olympic crossbar (seen slightly angled in 2.5D perspective)
      const w = 22;
      const h = 6;
      ctx.fillStyle = '#1a1410';
      ctx.fillRect(-w / 2 - 1, -h / 2 - 1, w + 2, h + 2);

      // Red & white alternating bands
      const segs = 4;
      const segW = Math.floor(w / segs);
      for (let i = 0; i < segs; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#f8fafc' : '#ef4444';
        ctx.fillRect(-w / 2 + i * segW, -h / 2, segW + (i === segs - 1 ? w - segs * segW : 0), h);
      }
      // Top specular highlight
      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.fillRect(-w / 2, -h / 2, w, 1);

      ctx.restore();
    }

    /**
     * 16-bit Thick Elastic Landing Mat with real-time dynamic surface depression!
     * matState: { dentX (world m), dentDepth (px, + downward / - rebound), dentVel }
     */
    drawElasticLandingMat(ctx, matStartSX, matEndSX, groundY, matHeightPx, matState, worldToScreenX) {
      if (matEndSX < -20 || matStartSX > this.canvasW + 20) return;

      const leftX = Math.round(matStartSX);
      const rightX = Math.round(matEndSX);
      const matW = Math.max(24, rightX - leftX);
      const baseTopY = Math.round(groundY - matHeightPx);
      const dentSX = worldToScreenX(matState.dentX);
      const dentDepth = matState.dentDepth || 0;

      // Ground contact shadow beneath the mat
      ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
      ctx.fillRect(leftX - 4, groundY - 3, matW + 10, 8);

      // Slight horizontal bulge when compressed
      const bulgePx = Math.max(0, Math.round(dentDepth * 0.16));

      // Draw mat in 4px vertical strips so the top deck & red bolster deform smoothly!
      const step = 4;
      const deckThickness = 15;

      for (let sx = leftX - bulgePx; sx < rightX + bulgePx; sx += step) {
        if (sx + step < 0 || sx > this.canvasW) continue;
        const sw = Math.min(step, rightX + bulgePx - sx);
        const midX = sx + sw * 0.5;

        // Smooth Gaussian dent profile around impact point
        const dist = (midX - dentSX) / 42;
        const localDip = dentDepth * Math.exp(-(dist * dist));
        const topY = Math.round(Math.min(groundY - 12, baseTopY + localDip));
        const totalH = Math.max(12, groundY - topY);

        // Outer black pixel top/bottom outline
        ctx.fillStyle = '#1a1410';
        ctx.fillRect(sx, topY - 2, sw, 2);
        ctx.fillRect(sx, groundY - 1, sw, 2);

        // 1. Royal Blue Vinyl Top Deck
        ctx.fillStyle = '#2563eb';
        ctx.fillRect(sx, topY, sw, Math.min(deckThickness, totalH));
        // Top highlight edge
        ctx.fillStyle = '#60a5fa';
        ctx.fillRect(sx, topY, sw, 3);
        // Subtle depression shading inside the dent
        if (localDip > 2.5) {
          ctx.fillStyle = '#1d4ed8';
          ctx.fillRect(sx, topY + 3, sw, Math.min(8, Math.round(localDip * 0.6)));
        }

        // 2. Yellow Piping Seam between Top Deck and Red Foam Bolster
        const seamY = topY + deckThickness;
        if (seamY < groundY - 4) {
          ctx.fillStyle = '#facc15';
          ctx.fillRect(sx, seamY, sw, 3);
        }

        // 3. Crimson Red Foam Side Bolster (with segmented foam block ribs)
        const bodyY = seamY + 3;
        const bodyH = groundY - bodyY - 1;
        if (bodyH > 0) {
          const relX = sx - leftX;
          const isSeam = Math.abs(relX % 36) < step;
          ctx.fillStyle = isSeam ? '#991b1b' : '#dc2626';
          ctx.fillRect(sx, bodyY, sw, bodyH);

          // Upper bolster highlight & bottom shadow
          ctx.fillStyle = isSeam ? '#b91c1c' : '#ef4444';
          ctx.fillRect(sx, bodyY, sw, Math.min(4, bodyH));
          if (bodyH > 6) {
            ctx.fillStyle = '#7f1d1d';
            ctx.fillRect(sx, groundY - 5, sw, 4);
          }
        }
      }

      // Crisp left & right vertical 16-bit dark outlines of the mat
      const leftDist = (leftX - dentSX) / 42;
      const leftTopY = Math.round(baseTopY + dentDepth * Math.exp(-(leftDist * leftDist)));
      const rightDist = (rightX - dentSX) / 42;
      const rightTopY = Math.round(baseTopY + dentDepth * Math.exp(-(rightDist * rightDist)));

      ctx.fillStyle = '#1a1410';
      ctx.fillRect(leftX - bulgePx - 2, leftTopY - 2, 3, groundY - leftTopY + 3);
      ctx.fillRect(rightX + bulgePx - 1, rightTopY - 2, 3, groundY - rightTopY + 3);

      // Subtle quilted center straps on the mat front face
      ctx.fillStyle = '#facc15';
      const strapY = Math.round(groundY - 16);
      for (let mx = leftX + 26; mx < rightX - 20; mx += 48) {
        if (mx < -10 || mx > this.canvasW + 10) continue;
        ctx.fillRect(mx, strapY, 10, 4);
      }

      // "MATRAS" / Olympic emblem tag in center of bolster
      const centerSX = Math.round((leftX + rightX) / 2);
      if (centerSX > -40 && centerSX < this.canvasW + 40) {
        ctx.fillStyle = '#1a1410';
        ctx.fillRect(centerSX - 26, groundY - 28, 52, 12);
        ctx.fillStyle = '#fffdf5';
        ctx.fillRect(centerSX - 25, groundY - 27, 50, 10);
        ctx.fillStyle = '#111111';
        ctx.font = 'bold 8px "Courier New", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('BOUNCE MAT', centerSX, groundY - 19);
      }
    }

    drawStartSign(ctx, centerX, grassBottomY) {
      const w = 52;
      const h = 20;
      const x = Math.round(centerX - w / 2);
      const y = grassBottomY - 26;
      if (x + w < -10 || x > this.canvasW + 10) return;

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
  }

  window.Pixel16Renderer = Pixel16Renderer;
})();
