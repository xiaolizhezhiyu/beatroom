function createScratch(canvas) {
  const ctx = canvas.getContext('2d');
  const TAU = Math.PI * 2;
  const ice = '#78edff', amber = '#ffbd55';
  const sectionAnchors = [[22, 96], [38, 88], [30, 104]];
  const patterns = [
    [4, 6, 8, 10, 12, 14, 16, 18],
    [4, 6, 7, 8, 10, 12, 13, 14, 16, 17, 18, 20],
    [4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 20]
  ];
  let width, height, cx, cy, radius, scale, record, hardware, shade;
  let parts = [], result, period, index = 0, difficulty, feedback, paused = false;
  const touches = new Map();
  const clamp = n => Math.max(0, Math.min(1, n));
  const color = direction => direction < 0 ? ice : amber;

  function reset(track, songIndex, level) {
    period = 60 / track.bpm;
    index = songIndex;
    difficulty = level;
    touches.clear();
    paused = false;
    feedback = null;
    parts = sectionAnchors[index].map((anchor, k) => {
      const start = track.phase + Math.round((anchor - track.phase) / period) * period;
      const cues = patterns[level].map((offset, j) => {
        const repeat = level === 2 && (j === 5 || j === 11);
        const dir = (index + k + j) % 2 ? 1 : -1;
        return {time: start + period * offset, dir: repeat ? -dir : dir, done: false};
      });
      return {start, end: start + period * 22, cues, closed: false, ordinal: k};
    });
    result = {perfect: 0, good: 0, miss: 0, total: patterns[level].length * parts.length,
              combo: 0, maxCombo: 0};
    makeArt();
  }

  function resize(w, h) {
    width = w; height = h; cx = w * .5; cy = h * .616;
    radius = Math.min(h * .25, w * .327);
    scale = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    shade = ctx.createLinearGradient(0, 0, 0, height);
    shade.addColorStop(0, '#05080d11');
    shade.addColorStop(.26, '#05080dbb');
    shade.addColorStop(.7, '#04070dd9');
    shade.addColorStop(1, '#05070cfa');
    makeArt();
  }

  function disc(c, x, y, r, fill, stroke, line = 1) {
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.lineWidth = line; c.strokeStyle = stroke; c.stroke(); }
  }

  function panel(c, x, y, w, h, bend, fill, stroke) {
    c.beginPath(); c.roundRect(x, y, w, h, bend);
    c.fillStyle = fill; c.fill();
    if (stroke) { c.lineWidth = 1; c.strokeStyle = stroke; c.stroke(); }
  }

  function text(c, content, x, y, size, ink, italic = false) {
    c.fillStyle = ink;
    c.font = (italic ? 'italic 900 ' : '700 ') + size + 'px Arial,"Microsoft YaHei",sans-serif';
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(content, x, y);
  }

  function metal(c, x, y, w, h) {
    const g = c.createLinearGradient(x, y, x + w, y + h);
    ['#4a505a', '#edf5ff', '#8994a0', '#323941', '#c5d5df', '#6b7985'].forEach(
      (tone, i) => g.addColorStop(i / 5, tone));
    return g;
  }

  // Cache grooves, engraved rim, knurled knobs and brushed chassis at the target pixel density.
  function artwork(paint) {
    const layer = document.createElement('canvas');
    const pixels = Math.min(1500, Math.ceil(radius * 3.2 * scale));
    layer.width = layer.height = pixels;
    const c = layer.getContext('2d');
    c.translate(pixels / 2, pixels / 2);
    c.scale(pixels / 640, pixels / 640);
    paint(c);
    return layer;
  }

  function makeArt() {
    if (!radius) return;
    hardware = artwork(c => {
      panel(c, -285, -206, 570, 432, 25, '#080b10', '#65707a');
      panel(c, -285, -214, 570, 430, 25, '#29313c', '#87919c');
      panel(c, -279, -209, 558, 420, 20, '#1b212c', '#323b46');
      for (let y = -198; y <= 198; y += 3) {
        c.fillStyle = y % 2 ? '#7894ae09' : '#00000012';
        c.fillRect(-272, y, 544, 1);
      }
      for (const x of [-266, 266]) for (const y of [-195, 195]) {
        disc(c, x, y, 5, '#090d13', '#7f8994');
        c.fillStyle = '#62717c'; c.fillRect(x - 3, y, 6, 1);
      }
      disc(c, 0, 3, 209, '#030509');
      disc(c, 0, 0, 205, metal(c, -180, -180, 350, 290));
      disc(c, 0, 0, 201, '#272e36');
      for (let i = 0; i < 136; i++) {
        c.rotate(TAU / 136);
        c.fillStyle = i % 4 ? '#a9b3bf' : '#f7fbfb';
        c.fillRect(-1.8, 194, 3.6, i % 4 ? 3.5 : 6);
      }
      for (const y of [-142, -69]) {
        disc(c, -236, y, 22, '#06090e', '#414f5e', 2);
        disc(c, -236, y, 17, metal(c, -254, y - 9, 32, 16));
        disc(c, -236, y, 13, '#212934');
        c.fillStyle = '#b5ccdb'; c.fillRect(-237, y - 12, 2, 9);
      }
      for (let i = 0; i < 8; i++) {
        panel(c, -251, 7 + i * 13, 30, 7, 2, i < 2 ? '#643932' : i < 4 ? amber : ice);
      }
      disc(c, -236, 155, 19, '#0c1116', metal(c, -255, 145, 38, 20), 5);
      disc(c, -236, 155, 11, '#ff6439');
      disc(c, 231, -144, 31, '#07090e', '#8c9ca8', 2);
      disc(c, 231, -144, 24, metal(c, 207, -168, 48, 48));
      disc(c, 231, -144, 12, '#292e36', '#ccd8df', 2);
      panel(c, 221, 48, 20, 112, 5, '#090c11', '#58606b');
      for (let i = 0; i <= 10; i++) {
        c.fillStyle = '#88919b'; c.fillRect(246, 56 + i * 9, i % 5 ? 5 : 10, 1);
      }
      panel(c, 214, 90, 34, 17, 3, metal(c, 214, 90, 0, 18));
    });
    record = artwork(c => {
      const vinyl = c.createConicGradient(-.4, 0, 0);
      const shades = ['#060810','#111520','#333b48','#191c26','#090b11','#070a11','#131826','#11151b'];
      for (let j = 0; j <= 16; j++) vinyl.addColorStop(j / 16, shades[j % 8]);
      disc(c, 0, 0, 191, vinyl, '#04060a', 3);
      for (let r = 88; r < 190; r += 2.35)
        disc(c, 0, 0, r, null, '#a7c3d531', .63);
      for (const r of [90, 112, 138, 162, 184]) disc(c, 0, 0, r, null, '#03060d', 2);
      c.fillStyle = '#f4eedc'; c.fillRect(-4, -187, 8, 35);
      const label = ['#d64330', '#107caa', '#ce7628'][index];
      disc(c, 0, 0, 85, label, '#04060c', 3);
      disc(c, 0, 0, 79, null, '#fff1d78c');
      text(c, 'BEATROOM', 0, -62, 11, '#fff5df', true);
      text(c, 'SIDE  0' + (index + 1), 0, 62, 9, '#fff5df');
      disc(c, 0, 0, 53, '#10151d', '#ffe9ce7f', 1.2);
    });
  }

  function resolve(cue, grade, t) {
    cue.done = true;
    result[grade]++;
    result.combo = grade === 'miss' ? 0 : result.combo + 1;
    result.maxCombo = Math.max(result.maxCombo, result.combo);
    feedback = {grade, t, dir: cue.dir};
  }

  function advance(t) {
    for (const part of parts) {
      if (part.closed || t < part.start) continue;
      for (const cue of part.cues) {
        if (!cue.done && t > cue.time + .17) resolve(cue, 'miss', cue.time + .17);
      }
      if (t >= part.end) {
        part.closed = true;
        touches.clear();
        sound.endScratch();
      }
    }
  }

  function activeAt(t) {
    return parts.find(s => !s.closed && s.start <= t && t < s.end);
  }

  function down(direction, t) {
    if (paused || (direction !== 1 && direction !== -1)) return false;
    advance(t);
    const part = activeAt(t);
    if (!part) return false;
    const cue = part.cues.find(c => !c.done);
    if (!cue || Math.abs(cue.time - t) > .17) return false;
    sound.scratch(direction, 1);
    if (cue.dir !== direction) {
      resolve(cue, 'miss', t);
      return false;
    }
    resolve(cue, Math.abs(cue.time - t) <= .085 ? 'perfect' : 'good', t);
    return true;
  }

  function pointerDown(id, x, y, t) {
    if (paused || !activeAt(t) || y < height * .15) return false;
    touches.set(id, {x, y, last: -Infinity});
    return true;
  }

  function pointerMove(id, x, y, t) {
    const p = touches.get(id);
    if (!p || paused || !activeAt(t)) return false;
    const dx = x - p.x, dy = y - p.y;
    if (Math.abs(dx) < Math.max(10, Math.min(23, radius * .11))) return false;
    p.x = x; p.y = y;
    if (Math.abs(dy) > 1.45 * Math.abs(dx) || t - p.last < .16) return false;
    const count = result.good + result.perfect + result.miss;
    const hit = down(Math.sign(dx), t);
    if (count !== result.good + result.perfect + result.miss) p.last = t;
    return hit;
  }

  function pointerUp(id) { touches.delete(id); }

  function arrow(x, y, size, dir, ink) {
    ctx.save(); ctx.translate(x, y); ctx.scale(dir * size, size);
    ctx.beginPath(); ctx.moveTo(-.85, -.17); ctx.lineTo(.06, -.17);
    ctx.lineTo(.06, -.55); ctx.lineTo(.85, 0); ctx.lineTo(.06, .55);
    ctx.lineTo(.06, .17); ctx.lineTo(-.85, .17); ctx.closePath();
    ctx.fillStyle = ink; ctx.fill(); ctx.restore();
  }

  function drawTonearm(bump) {
    ctx.save(); ctx.translate(231, -144); ctx.rotate(.025 * bump);
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-26, 93); ctx.quadraticCurveTo(-29, 108, -46, 116);
    ctx.lineTo(-111, 148);
    ctx.strokeStyle = '#050609'; ctx.lineWidth = 17; ctx.stroke();
    ctx.strokeStyle = metal(ctx, -115, 0, 115, 145); ctx.lineWidth = 12; ctx.stroke();
    ctx.strokeStyle = '#ffffffaa'; ctx.lineWidth = 2; ctx.stroke();
    ctx.translate(-113, 149); ctx.rotate(-.44);
    panel(ctx, -16, -11, 39, 23, 4, '#121720', '#89929e');
    panel(ctx, -20, -8, 13, 16, 2, '#f09347');
    ctx.restore();
  }

  function drawRail(part, t) {
    const approach = 3.85 * period;
    panel(ctx, -284, -304, 568, 70, 35, '#060910e8', '#ffffff38');
    for (let k = -3; k <= 3; k++) disc(ctx, k * 65, -269, 2, '#ffffff38');
    disc(ctx, 0, -269, 32, '#19202b', '#f5f3e8', 2.5);
    for (const n of part.cues) {
      const dt = n.time - t;
      if (n.done || dt > approach) continue;
      const x = n.dir * 248 * Math.max(0, dt) / approach;
      const ink = color(n.dir);
      ctx.save();
      ctx.globalAlpha *= clamp((approach - dt) / .13);
      ctx.shadowColor = ink; ctx.shadowBlur = dt < .17 ? 20 : 5;
      disc(ctx, x, -269, 24, ink, '#faffff', 1);
      ctx.shadowBlur = 0;
      arrow(x, -269, 20, n.dir, '#09111c');
      ctx.restore();
    }
  }

  function draw(t, isPaused = false) {
    paused = isPaused;
    if (paused) touches.clear();
    else advance(t);
    ctx.clearRect(0, 0, width, height);
    const part = activeAt(t);
    if (!part) return;
    const next = part.cues.find(c => !c.done);
    const intro = t < part.cues[0].time - .24;
    const fade = Math.min(clamp((t - part.start) / .2), clamp((part.end - t) / .28));
    const age = feedback ? Math.max(0, t - feedback.t) : 10;
    const bump = age < .42 ? (1 - age / .42) ** 2 : 0;
    const feedbackTone = feedback?.grade === 'miss' ? '#ff795e' : feedback?.grade === 'perfect' ? '#ffebb5' : ice;
    ctx.save(); ctx.globalAlpha = fade;
    ctx.fillStyle = shade; ctx.fillRect(0, 0, width, height);
    ctx.translate(cx, cy + 22 * (1 - fade));
    ctx.scale(radius / 200, radius / 200);
    ctx.drawImage(hardware, -320, -320, 640, 640);
    ctx.save();
    const scratch = feedback && feedback.grade !== 'miss' ? feedback.dir * bump : 0;
    ctx.rotate((t - part.start) * 1.61 + scratch * .89);
    ctx.drawImage(record, -320, -320, 640, 640);
    ctx.restore();
    drawTonearm(bump);
    drawRail(part, t);
    if (next) {
      const progress = clamp(1 - (next.time - t) / (period * (difficulty === 0 ? 2 : 1.06)));
      const ink = color(next.dir);
      ctx.beginPath(); ctx.arc(0, 0, 49, -Math.PI / 2, -Math.PI / 2 + TAU * progress);
      ctx.lineWidth = 5; ctx.strokeStyle = ink; ctx.stroke();
      arrow(0, 0, 34 + 7 * progress, next.dir, ink);
    } else {
      text(ctx, 'END', 0, 0, 22, '#fff1d2', true);
    }
    for (let i = 0; i < part.cues.length; i++) {
      const x = (i - (part.cues.length - 1) / 2) * 14;
      disc(ctx, x, 237, 3.7, part.cues[i].done ? '#fff4da' : '#ffffff49');
    }
    ctx.restore();
    ctx.save();
    ctx.globalAlpha = fade;
    const guide = Math.max(14, Math.min(23, height * .027, width / 22));
    const top = cy - radius * 1.52 - guide * 1.12;
    ctx.shadowColor = '#000'; ctx.shadowBlur = 9;
    const prompt = intro ? '箭头到中圈时，顺势左右划碟' : '搓碟  /  SCRATCH';
    text(ctx, prompt, cx, top, guide, '#fff7e7', !intro);
    const bottom = Math.min(height - guide, cy + radius * 1.195 + guide * 1.12);
    if (age < .45 && !intro) {
      text(ctx, feedback.grade.toUpperCase(), cx, bottom, guide * (1.17 + bump * .3), feedbackTone, true);
    } else {
      text(ctx, '←   左划       方向键       右划   →', cx, bottom, guide * .92, '#eee9db');
    }
    ctx.restore();
  }

  resize(window.innerWidth, window.innerHeight);
  return {resize, reset, draw, down, pointerDown, pointerMove, pointerUp, cancelTouches:()=>touches.clear(),
    stats: () => ({...result}), sections: () => parts.map(({start, end}) => ({start, end}))};
}
