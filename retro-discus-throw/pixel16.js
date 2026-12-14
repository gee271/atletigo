(() => {
  'use strict';

  // ==========================================================================
  // DISCUS GO! — 16-BIT PIXEL ART ENVIRONMENT & TEXTURE ENGINE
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
      this.concreteTile = this._buildConcreteTile(64, this.trackH);
      this.fieldTileA = this._buildFieldTile(64, this.trackH, false);
      this.fieldTileB = this._buildFieldTile(64, this.trackH, true);
    }

    _buildSky(w, h) {
      const { canvas, ctx } = createOffscreen(w, h);
      const bands = [
        '#3b89e4',
        '#4494ec',
        '#4ea0f4',
        '#5caaf9',
        '#6bb6fc',
        '#7ac2fe',
      ];
      const bandH = Math.ceil(h / bands.length);

      for (let i = 0; i < bands.length; i++) {
        const y0 = i * bandH;
        ctx.fillStyle = bands[i];
        ctx.fillRect(0, y0, w, bandH);

        if (i < bands.length - 1) {
          ctx.fillStyle = bands[i + 1];
          for (let y = y0 + bandH - 4; y < y0 + bandH; y += 2) {
            for (let x = ((y >> 1) % 2) * 2; x < w; x += 4) {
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
          w: 170,
          h: 56,
          puffs: [
            [42, 34, 24],
            [72, 22, 26],
            [106, 26, 23],
            [134, 36, 18],
            [86, 36, 22],
          ],
        },
        {
          w: 120,
          h: 44,
          puffs: [
            [30, 26, 17],
            [56, 18, 21],
            [84, 24, 18],
            [62, 28, 16],
          ],
        },
        {
          w: 144,
          h: 48,
          puffs: [
            [36, 30, 19],
            [66, 20, 23],
            [98, 25, 20],
            [118, 32, 15],
          ],
        },
      ];

      return specs.map((spec) => {
        const { canvas, ctx } = createOffscreen(spec.w, spec.h);
        const grid = 2;

        for (let py = 0; py < spec.h; py += grid) {
          for (let px = 0; px < spec.w; px += grid) {
            let maxField = -999;
            for (const [cx, cy, r] of spec.puffs) {
              const dx = (px - cx) / r;
              const dy = (py - cy) / (r * 0.78);
              const d = 1 - (dx * dx + dy * dy);
              if (d > maxField) maxField = d;
            }
            if (py > spec.h - 10) maxField -= (py - (spec.h - 10)) * 0.11;
            if (maxField <= 0.05) continue;

            const normY = py / spec.h;
            const dither = ((px / grid + py / grid) & 1) === 0 ? 0.06 : -0.04;
            const shadeScore = normY + dither;

            if (shadeScore < 0.44) {
              ctx.fillStyle = '#ffffff';
            } else if (shadeScore < 0.64) {
              ctx.fillStyle = '#dfeeff';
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
              ctx.fillStyle = '#171412';
              ctx.fillRect(px + 2, sy + 7, 12, 11);
              ctx.fillRect(px + 4, sy + 1, 8, 8);

              ctx.fillStyle = shirt;
              ctx.fillRect(px + 3, sy + 8, 10, 9);
              ctx.fillStyle = 'rgba(0,0,0,0.22)';
              ctx.fillRect(px + 3, sy + 8, 2, 9);
              ctx.fillStyle = 'rgba(255,255,255,0.16)';
              ctx.fillRect(px + 10, sy + 9, 2, 7);

              ctx.fillStyle = skin.base;
              ctx.fillRect(px + 5, sy + 2, 6, 6);
              ctx.fillStyle = skin.shade;
              ctx.fillRect(px + 5, sy + 6, 6, 2);

              if (isBald) {
                ctx.fillStyle = skin.hi;
                ctx.fillRect(px + 6, sy + 2, 4, 2);
              } else {
                ctx.fillStyle = hair;
                ctx.fillRect(px + 5, sy + 1, 6, 3);
                ctx.fillRect(px + 4, sy + 2, 2, 3);
              }

              ctx.fillStyle = '#1b1817';
              ctx.fillRect(px + 6, sy + 5, 1, 1);
              ctx.fillRect(px + 9, sy + 5, 1, 1);

              if (handsUp) {
                ctx.fillStyle = '#171412';
                ctx.fillRect(px, sy + 2, 3, 7);
                ctx.fillRect(px + 13, sy + 2, 3, 7);
                ctx.fillStyle = skin.base;
                ctx.fillRect(px + 1, sy + 3, 2, 5);
                ctx.fillRect(px + 13, sy + 3, 2, 5);
              }
            };

            drawPersonAt(sx);
            if (sx < 0) drawPersonAt(sx + tileW);
            if (sx + 16 > tileW) drawPersonAt(sx - tileW);
          }
        }

        ctx.fillStyle = '#6b675f';
        ctx.fillRect(0, tileH - 12, tileW, 12);
        ctx.fillStyle = '#e8e6df';
        ctx.fillRect(0, tileH - 12, tileW, 3);

        for (let bx = 0; bx < tileW; bx += 24) {
          ctx.fillStyle = '#b9b4aa';
          ctx.fillRect(bx, tileH - 9, 10, 9);
          ctx.fillStyle = '#47433d';
          ctx.fillRect(bx + 10, tileH - 9, 14, 9);
          ctx.fillStyle = '#2d2a26';
          ctx.fillRect(bx + 12, tileH - 7, 10, 5);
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
      const greens = ['#2a6b25', '#347d2c', '#3d8d33', '#235a1e'];
      const px = 2;

      for (let y = 0; y < h; y += px) {
        for (let x = 0; x < w; x += px) {
          const r = hash2d(x, y, 777);
          const col =
            r < 0.28
              ? greens[0]
              : r < 0.65
                ? greens[1]
                : r < 0.90
                  ? greens[2]
                  : greens[3];
          ctx.fillStyle = col;
          ctx.fillRect(x, y, px, px);

          if (r > 0.84) {
            ctx.fillStyle = '#4ea63d';
            ctx.fillRect(x, y, 2, 2);
          }
        }
      }
      return canvas;
    }

    /**
     * Pre-render 16-bit Concrete Pad texture for the Throwing Circle zone.
     */
    _buildConcreteTile(w, h) {
      const { canvas, ctx } = createOffscreen(w, h);
      const shades = ['#7c8591', '#88919e', '#949eab', '#6c7582'];
      const px = 2;

      for (let y = 0; y < h; y += px) {
        for (let x = 0; x < w; x += px) {
          const r = hash2d(x, y, 888);
          let col = shades[1];
          if (r < 0.2) col = shades[0];
          else if (r > 0.72) col = shades[2];
          else if (r > 0.93) col = shades[3];
          ctx.fillStyle = col;
          ctx.fillRect(x, y, px, px);
        }
      }
      return canvas;
    }

    _buildFieldTile(w, h, lightBand) {
      const { canvas, ctx } = createOffscreen(w, h);
      const greens = lightBand
        ? ['#439134', '#4ca13b', '#3a822d', '#58b045']
        : ['#347829', '#3d872f', '#2c6822', '#479437'];
      const px = 2;

      for (let y = 0; y < h; y += px) {
        for (let x = 0; x < w; x += px) {
          const r = hash2d(x, y, lightBand ? 911 : 922);
          let col = greens[0];
          if (r < 0.34) col = greens[1];
          else if (r < 0.65) col = greens[0];
          else if (r < 0.90) col = greens[2];
          else col = greens[3];
          ctx.fillStyle = col;
          ctx.fillRect(x, y, px, px);
        }
      }
      return canvas;
    }

    // ------------------------------------------------------------------------
    // RENDER STADIUM BACKDROP (WITH VERTICAL CAMERA TRACKING)
    // ------------------------------------------------------------------------
    renderBackdrop(ctx, cameraX, time, cheering, camOffsetY = 0) {
      const yShift = Math.round(camOffsetY);

      ctx.drawImage(this.skyCanvas, 0, 0);
      if (yShift > 0) {
        ctx.fillStyle = '#3b89e4';
        ctx.fillRect(0, 0, this.canvasW, Math.min(this.canvasW, yShift + 4));
        ctx.drawImage(this.skyCanvas, 0, yShift);
      }

      const cloudConfigs = [
        { sprite: this.clouds[0], baseX: 28, y: 24, speed: 5.5, span: 680 },
        { sprite: this.clouds[1], baseX: 280, y: 12, speed: 3.5, span: 680 },
        { sprite: this.clouds[2], baseX: 495, y: 42, speed: 4.4, span: 680 },
      ];
      for (const cc of cloudConfigs) {
        const cx = Math.round(
          ((cc.baseX - cameraX * cc.speed) % cc.span + cc.span) % cc.span - 170
        );
        const cy = cc.y + Math.round(yShift * 0.35);
        if (cy + cc.sprite.height > 0 && cy < 320) {
          ctx.drawImage(cc.sprite, cx, cy);
        }
      }

      const topParapetY = this.topParapetY + yShift;
      if (topParapetY < 500 && topParapetY + this.topParapetH > 0) {
        ctx.fillStyle = '#c8c3ba';
        ctx.fillRect(0, topParapetY, this.canvasW, 7);
        ctx.fillStyle = '#f2efe9';
        ctx.fillRect(0, topParapetY, this.canvasW, 2);
        ctx.fillStyle = '#6f6b63';
        ctx.fillRect(0, topParapetY + 7, this.canvasW, 5);
        const flagScroll = Math.round(cameraX * 14);
        for (let fx = -(flagScroll % 76) + 18; fx < this.canvasW + 20; fx += 76) {
          this._drawFlagPole(ctx, fx, topParapetY + 2, ((fx + flagScroll) / 76) % 2 === 0 ? 'red' : 'gold', time + fx * 0.05);
        }
      }

      const crowdY = this.crowdY + yShift;
      if (crowdY < 500 && crowdY + this.crowdH > 0) {
        let crowdImg;
        if (cheering) {
          crowdImg = Math.floor(time * 9) % 2 === 0 ? this.crowdTiles.cheerA : this.crowdTiles.cheerB;
        } else {
          crowdImg = Math.floor(time * 2.2) % 2 === 0 ? this.crowdTiles.idleA : this.crowdTiles.idleB;
        }
        const cw = crowdImg.width;
        const crowdScroll = Math.round(cameraX * 22);
        const crowdOffset = ((crowdScroll % cw) + cw) % cw;
        for (let x = -crowdOffset; x < this.canvasW; x += cw) {
          ctx.drawImage(crowdImg, x, crowdY);
        }
      }

      const botParapetY = this.botParapetY + yShift;
      if (botParapetY < 500 && botParapetY + this.botParapetH > 0) {
        ctx.fillStyle = '#dbd7ce';
        ctx.fillRect(0, botParapetY, this.canvasW, 10);
        ctx.fillStyle = '#f5f3ed';
        ctx.fillRect(0, botParapetY, this.canvasW, 2);
        ctx.fillStyle = '#736d64';
        ctx.fillRect(0, botParapetY + 10, this.canvasW, 6);
      }

      this._drawOrnateBannerStrip(ctx, cameraX, yShift);
      this.drawTexturedGrassStrip(ctx, cameraX, this.topGrassY + yShift, this.topGrassH, true);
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

      const banners = ['DISCUS GO!', "TRACK & FIELD '85", 'SWEET SPOT 34°-42°', 'GO FOR GOLD'];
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
     * Draw Lush Field Grass + Circular 16-bit Concrete Throwing Ring + Protective Cage
     * on the left side up to foulSX, and Lush Mowed Discus Turf Field past foulSX.
     */
    drawCircleAndThrowingField(ctx, cameraX, circleCenterSX, foulSX, foulLineWorldX, ppm, camOffsetY = 0) {
      const y = this.trackTop + Math.round(camOffsetY);
      const h = this.trackH;
      if (y > 500 || y + h < 0) return;

      // A. Grass around the circular throwing ring on left side (up to foulSX)
      const padRight = Math.min(this.canvasW, Math.max(0, foulSX + 4));
      if (padRight > 0) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, y, padRight, h);
        ctx.clip();

        const gTile = this.fieldTileA;
        const gtw = gTile.width;
        const scroll = Math.round(cameraX * ppm);
        const gOffsetX = ((scroll % gtw) + gtw) % gtw;
        for (let gx = -gOffsetX; gx < padRight; gx += gtw) {
          ctx.drawImage(gTile, gx, y);
        }

        // Top grass shadow & bottom apron
        ctx.fillStyle = 'rgba(12, 28, 10, 0.28)';
        ctx.fillRect(0, y, padRight, 3);
        ctx.fillStyle = 'rgba(14, 38, 12, 0.42)';
        ctx.fillRect(0, y + 65, padRight, h - 65);

        ctx.restore();

        // Circular Throwing Ring (2.5D perspective ellipse on the grass)
        const cx = Math.round(circleCenterSX);
        const cy = y + 36;
        const rx = 56; // ~112px wide concrete circle
        const ry = 25; // ~50px tall in 2.5D perspective

        if (cx + rx > -20 && cx - rx < this.canvasW + 20) {
          // Protective Throwing Cage Posts & Mesh behind the circle
          const cageLeft = cx - rx - 10;
          const cageRight = cx + rx - 12;
          ctx.save();
          ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
          for (let mx = Math.max(0, cageLeft); mx < Math.min(this.canvasW, cageRight); mx += 7) {
            ctx.fillRect(mx, y - 36, 1, 42);
          }
          ctx.fillStyle = '#334155';
          ctx.fillRect(cageLeft, y - 38, 4, 46);
          ctx.fillRect(cx - 2, y - 40, 4, 44);
          ctx.fillRect(cageRight, y - 38, 4, 42);
          ctx.fillStyle = '#94a3b8';
          ctx.fillRect(cageLeft + 1, y - 38, 1, 46);
          ctx.fillRect(cx - 1, y - 40, 1, 44);
          ctx.fillRect(cageRight + 1, y - 38, 1, 42);
          ctx.fillStyle = '#475569';
          ctx.fillRect(cageLeft, y - 38, cageRight - cageLeft + 4, 3);
          ctx.restore();

          // Outer dark concrete rim shadow
          ctx.save();
          ctx.fillStyle = '#1e293b';
          ctx.beginPath();
          ctx.ellipse(cx, cy + 2, rx + 4, ry + 3, 0, 0, Math.PI * 2);
          ctx.fill();

          // White outer ring border
          ctx.fillStyle = '#f8fafc';
          ctx.beginPath();
          ctx.ellipse(cx, cy, rx + 2, ry + 2, 0, 0, Math.PI * 2);
          ctx.fill();

          // Textured concrete inside the circle
          ctx.beginPath();
          ctx.ellipse(cx, cy, rx - 2, ry - 2, 0, 0, Math.PI * 2);
          ctx.clip();

          const cTile = this.concreteTile;
          const ctw = cTile.width;
          const cOffsetX = ((scroll % ctw) + ctw) % ctw;
          for (let tx = -cOffsetX; tx < cx + rx; tx += ctw) {
            ctx.drawImage(cTile, tx, y);
          }

          // Subtle inner rim shadow along top edge of circle
          ctx.strokeStyle = 'rgba(30, 41, 59, 0.35)';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.ellipse(cx, cy + 1, rx - 3, ry - 3, 0, Math.PI, Math.PI * 2);
          ctx.stroke();

          // Center cross-hair / pivot mark
          ctx.fillStyle = 'rgba(248, 250, 252, 0.45)';
          ctx.fillRect(cx - 5, cy - 1, 10, 2);
          ctx.fillRect(cx - 1, cy - 3, 2, 6);

          ctx.restore();

          // Red Foul Arc along the front-right edge of the circle
          ctx.save();
          ctx.strokeStyle = '#ef4444';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.ellipse(cx, cy, rx, ry, 0, -0.45 * Math.PI, 0.45 * Math.PI);
          ctx.stroke();
          ctx.restore();
        }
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

        ctx.fillStyle = 'rgba(12, 28, 10, 0.28)';
        ctx.fillRect(fieldLeft, y, this.canvasW - fieldLeft, 3);

        // Angled V-shaped Discus Sector (flares outward from circle rim)
        const cy = y + 36;
        const maxM = 95;
        const spreadAt = (m) => Math.min(31, 11 + m * 0.34);
        const x0 = foulSX;
        const xEnd = foulSX + maxM * ppm;
        const bendM = (31 - 11) / 0.34; // ~58.8m where sector meets top/bottom turf edge
        const xBend = foulSX + bendM * ppm;

        // Subtle darker grass outside the V-sector so the throwing sector pops
        ctx.fillStyle = 'rgba(14, 38, 12, 0.24)';
        ctx.beginPath();
        ctx.moveTo(x0, y);
        ctx.lineTo(xEnd, y);
        ctx.lineTo(xEnd, cy - spreadAt(maxM));
        ctx.lineTo(xBend, cy - 31);
        ctx.lineTo(x0, cy - 11);
        ctx.closePath();
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(x0, y + 65);
        ctx.lineTo(xEnd, y + 65);
        ctx.lineTo(xEnd, cy + spreadAt(maxM));
        ctx.lineTo(xBend, cy + 31);
        ctx.lineTo(x0, cy + 11);
        ctx.closePath();
        ctx.fill();

        // Crisp white angled sector chalk lines
        ctx.strokeStyle = 'rgba(248, 250, 245, 0.85)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(x0, cy - 11);
        ctx.lineTo(xBend, cy - 31);
        ctx.lineTo(xEnd, cy - 31);
        ctx.moveTo(x0, cy + 11);
        ctx.lineTo(xBend, cy + 31);
        ctx.lineTo(xEnd, cy + 31);
        ctx.stroke();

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
      ctx.fillText('SPIN', centerX + 1, y + 15);
      ctx.fillStyle = '#f8e296';
      ctx.fillText('SPIN', centerX, y + 14);
    }
  }

  window.Pixel16Renderer = Pixel16Renderer;
})();
