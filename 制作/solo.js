function createSolo(canvas) {
  const c = canvas.getContext('2d');
  const keys = ['D', 'F', 'J', 'K'];
  const registers = ['低音', '中低', '中高', '高音'];
  const labels = [registers, ['底鼓', '军鼓', '踩镲·叮镲', '通鼓·吊镲'],
                  ['唇音', '圆唇', '展唇', '开口'], registers, registers];
  const colors = ['#6FE1FF', '#FFBA58', '#BEA9FF', '#87E8C4'];
  const grades = {perfect:'#FFE69F', good:'#AAF5FF', miss:'#FF8C7D', hold:'#FFF5E2'};
  const perfect = .065, good = .152, release = .125, eps = 1e-8;
  const clamp = (n, lo = 0, hi = 1) => Math.max(lo, Math.min(n, hi));
  let w, h, left, right, top, row, hit, radius, lead, speed, keyX, captionX, inset, base, edge;
  let part, level, beat, origin, chart, cursor, result, points, pressed, held, feedback, now;

  function reset(notes, lane = 0, difficulty = 1, bpm = 160, phase = 0) {
    part = lane;
    level = difficulty;
    beat = 60 / bpm;
    origin = phase;
    chart = notes.map(([start, key, hold = 0, velocity = 1]) => ({
      start, key, hold, velocity, end: start + hold, done: false, holding: false, resume: null
    }));
    cursor = points = 0;
    now = -Infinity;
    pressed = Array(4).fill(false);
    held = Array(4).fill(null);
    feedback = Array(4).fill(null);
    result = {score:0, combo:0, maxCombo:0, perfect:0, good:0, miss:0, accuracy:100};
    if (w) layout();
  }

  function layout() {
    const portrait = w <= h;
    left = Math.max(w * (portrait ? .018 : .045), (w - h * 2.12) / 2);
    right = w - left;
    const bottom = h * (portrait ? .966 : .972);
    top = h * (portrait ? .644 : .706);
    row = (bottom - top) / 4;
    inset = Math.min(row * .15, w * .013);
    radius = Math.min(row * .29, w * .029, 22);
    const pad = Math.min(row * .70, w * .086, 52);
    keyX = left + inset + pad * .57;
    const nameWidth = Math.min(w * .15, Math.max(49, row * 1.68), 104);
    captionX = keyX + pad * .53 + nameWidth * .52;
    hit = captionX + nameWidth * .57 + radius * 1.74;
    // Keep the same travel time at different aspect ratios. The narrowest
    // layouts trade a little preview for separation between fast notes.
    lead = [2.72, 2.38, 2.08][level] * clamp((right - hit) / 395, .76, 1);
    speed = (right - hit) / lead;
    base = c.createLinearGradient(left, 0, right, 0);
    base.addColorStop(0, '#10111BF7');
    base.addColorStop(.24, '#11131FF0');
    base.addColorStop(1, '#0A0D19D4');
    edge = c.createLinearGradient(hit - radius * 1.9, 0, hit + radius * 1.9, 0);
    edge.addColorStop(0, '#D4F7FF00');
    edge.addColorStop(.5, '#C4EDFF26');
    edge.addColorStop(1, '#D4F7FF00');
  }

  function resize(width, height) {
    w = width;
    h = height;
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    layout();
  }

  function laneAt(x, y) {
    if (x < left - inset || x > right + inset || y < top - inset || y > top + row * 4 + inset) return -1;
    return clamp(Math.floor((y - top) / row), 0, 3);
  }

  function finish(n, grade, t) {
    if (n.done) return;
    n.done = true;
    if (held[n.key] === n) held[n.key] = null;
    result[grade]++;
    result.combo = grade === 'miss' ? 0 : result.combo + 1;
    result.maxCombo = Math.max(result.maxCombo, result.combo);
    points += grade === 'perfect' ? 10 : grade === 'good' ? 6 : 0;
    result.score = Math.round(100000 * points / chart.length);
    result.accuracy = Math.round(1000 * points / (result.perfect + result.good + result.miss)) / 100;
    feedback[n.key] = {grade, t};
  }

  function update(t) {
    now = t;
    for (let i = cursor; i < chart.length && chart[i].start <= t; i++) {
      const n = chart[i];
      if (n.done) continue;
      if (!n.holding) {
        if (t > n.start + good + eps) finish(n, 'miss', t);
      } else if (n.resume !== null && t > n.resume && n.end > n.resume + release) {
        finish(n, 'miss', t);
      } else if (t >= n.end - eps) {
        finish(n, n.grade, t);
      }
    }
    while (cursor < chart.length && chart[cursor].done) cursor++;
  }

  function down(key, t) {
    if (!Number.isInteger(key) || key < 0 || key > 3 || pressed[key]) return false;
    update(t);
    pressed[key] = true;
    const active = held[key];
    if (active) {
      active.resume = null;
      return {hold: Math.max(0, active.end - t), velocity: active.velocity, time: active.start};
    }
    let chosen = null, diff = good + eps;
    for (let i = cursor; i < chart.length && chart[i].start <= t + good + eps; i++) {
      const n = chart[i], error = Math.abs(t - n.start);
      if (n.key === key && !n.done && !n.holding && error < diff) {
        chosen = n;
        diff = error;
      }
    }
    if (!chosen) return false;
    chosen.grade = diff <= perfect + eps ? 'perfect' : 'good';
    if (chosen.hold) {
      chosen.holding = true;
      held[key] = chosen;
      feedback[key] = {grade:'hold', t};
    } else finish(chosen, chosen.grade, t);
    return {hold: chosen.hold, velocity: chosen.velocity, time: chosen.start};
  }

  function up(key, t) {
    if (!pressed[key]) return;
    update(t);
    pressed[key] = false;
    const n = held[key];
    if (n) finish(n, t >= n.end - release - eps ? n.grade : 'miss', t);
  }

  function releaseAll() {
    pressed.fill(false);
    for (const n of held) if (n) n.resume = now + .38;
  }

  function line(x1, y1, x2, y2, color, size = 1) {
    c.beginPath();
    c.moveTo(x1, y1);
    c.lineTo(x2, y2);
    c.strokeStyle = color;
    c.lineWidth = size;
    c.stroke();
  }

  function box(x, y, width, height, r, fill, stroke) {
    c.beginPath();
    c.roundRect(x, y, width, height, r);
    c.fillStyle = fill;
    c.fill();
    if (stroke) {
      c.lineWidth = 1;
      c.strokeStyle = stroke;
      c.stroke();
    }
  }

  function disc(x, y, r, fill, stroke, size = 1) {
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.lineWidth = size; c.strokeStyle = stroke; c.stroke(); }
  }

  function label(text, x, y, size, fill, maxWidth, italic = false) {
    c.font = (italic ? 'italic 900 ' : '700 ') + size + 'px Arial,"Microsoft YaHei",sans-serif';
    c.fillStyle = fill;
    c.fillText(text, x, y, maxWidth);
  }

  const cy = key => top + (key + .5) * row;

  function guides(t) {
    const bottom = top + row * 4;
    box(left, top - inset, right - left, row * 4 + inset * 2, row * .29, base, '#DFF0FF37');
    for (let k = 0; k < 4; k++) {
      const y = cy(k);
      if (k) line(left + inset * 2, y - row * .5, right - inset * 2, y - row * .5, '#D4DEFF16');
      if (pressed[k] || held[k]) {
        box(left + inset, y - row * .45, right - left - 2 * inset, row * .90, row * .15, colors[k] + '1C');
      }
      line(hit, y, right - inset * 2, y, colors[k] + '48', Math.max(.8, row * .025));
    }
    const first = Math.ceil((t - origin) / beat);
    for (let i = first; i < first + Math.ceil(lead / beat) + 1; i++) {
      const x = hit + (origin + i * beat - t) * speed;
      if (x > right - inset * 2) break;
      const bar = i % 4 === 0;
      line(x, top, x, bottom, bar ? '#E4F0FF38' : '#D0D9F719', bar ? 1.4 : .9);
      if (bar) line(x - 2, top, x + 2, top, '#E4F0FF8A', 2);
    }
    c.fillStyle = edge;
    c.fillRect(hit - radius * 2, top, radius * 4, row * 4);
    line(hit, top, hit, bottom, '#FFF9EBEA', Math.max(1.5, radius * .15));
    for (const y of [top,bottom]) line(hit - radius * .5, y, hit + radius * .5, y, '#FFF5E6', Math.max(2,radius * .24));
    for (let key = 0; key < 4; key++) {
      disc(hit, cy(key), radius * 1.12, '#111423', colors[key], Math.max(1.2, radius * .12));
      disc(hit, cy(key), radius * .43, colors[key] + '40');
    }
  }

  function note(n, t) {
    const y = cy(n.key), color = colors[n.key], r = radius * (.74 + n.velocity * .17);
    const x = n.holding ? hit : Math.max(hit - radius * .65, hit + (n.start-t) * speed);
    c.globalAlpha = n.holding ? 1 : clamp((right - x) / (radius * 2.6));
    if (n.hold) {
      const end = Math.max(x, hit + (n.end - t) * speed);
      if (end > x) {
        box(x, y - r * .42, end - x, r * .84, r * .42, color + (n.holding ? 'DE' : '6F'), color);
        line(x, y, end, y, '#FFFFFF92', Math.max(.8, r * .105));
        disc(end, y, r * .52, '#131726', color, Math.max(1.3, r * .18));
      }
    }
    disc(x, y, r * 1.22, color + '20');
    disc(x, y, r, color, '#FFFFFFC2', Math.max(.85, r * .087));
    if (n.hold) {
      for (const side of [-1,1]) {
        line(x + side*r*.18, y - r*.33, x + side*r*.18, y + r*.33, '#131B30', r*.19);
      }
    } else {
      disc(x, y, r * .34, '#111626D9');
      disc(x - r * .24, y - r * .52, r * .13, '#FFFFFFAC');
    }
    c.globalAlpha = 1;
  }

  function pads(t) {
    const pad = Math.min(row * .70, w * .086, 52);
    for (let k = 0; k < 4; k++) {
      const y = cy(k), color = colors[k], f = feedback[k];
      const age = f ? Math.max(0, t - f.t) : Infinity;
      const lit = pressed[k] || held[k] || (age < .115 && f.grade !== 'miss');
      box(keyX - pad*.5, y - pad*.46, pad, pad*.92, pad*.22, lit ? color : color+'1E', lit ? '#FFF8E1' : color+'8A');
      label(keys[k], keyX, y + .3, pad * .58, lit ? '#0C101B' : color, pad*.80);
      const maxWidth = (captionX - keyX - pad*.5) * 1.82;
      const grade = held[k] ? 'hold' : age < .46 ? f.grade : null;
      const size = Math.min(row * .324, w * .037, 18);
      if (grade) {
        label(grade.toUpperCase(), captionX, y, size * .99, grades[grade], maxWidth, true);
      } else {
        label(labels[part][k], captionX, y, size, '#F9F2E6', maxWidth);
      }
      if (age < .34) {
        const p = age / .34;
        c.globalAlpha = (1 - p) ** 1.5;
        disc(hit, y, radius * (1.04 + .65 * p), null, grades[f.grade], radius * (.22 - .1*p));
        c.globalAlpha = 1;
      }
    }
  }

  function draw(t, paused = false) {
    if (!paused) update(t);
    c.clearRect(0, 0, w, h);
    c.save();
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.lineCap = 'round';
    guides(t);
    c.save();
    c.beginPath();
    c.rect(hit - radius * 2.2, top, right - hit + radius * 2.2 - inset, row * 4);
    c.clip();
    let first = cursor;
    // A paused preview can be the first frame after a seek. Do not pile
    // unjudged history on the receptor or change the running score.
    while (first < chart.length && !chart[first].holding && chart[first].start + good + eps < t) first++;
    let last = first;
    while (last < chart.length && chart[last].start < t + lead) last++;
    for (let i = last - 1; i >= first; i--) {
      const n = chart[i], next = chart[i+1];
      if (n.done || (!n.holding && n.start + good + eps < t)) continue;
      if (next && !next.done && next.start === n.start) {
        const x = Math.max(hit - radius * .65, hit + (n.start-t) * speed);
        line(x, cy(n.key), x, cy(next.key), '#FCF6DEA8', Math.max(1.2,radius*.14));
      }
    }
    for (let i = last - 1; i >= first; i--) {
      const n = chart[i];
      if (!n.done && (n.holding || n.start + good + eps >= t)) note(n,t);
    }
    c.restore();
    pads(t);
    c.restore();
  }

  reset([]);
  resize(window.innerWidth, window.innerHeight);
  return {resize, reset, draw, down, up, releaseAll, laneAt, stats: () => ({...result})};
}
