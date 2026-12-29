function createRelay(canvas, onSolo) {
  const c = canvas.getContext('2d');
  const keys = ['D', 'F', 'J', 'K'];
  const colors = ['#6FE1FF', '#FFBA58', '#FF7966', '#AFA2FF'];
  const tau = Math.PI * 2;
  const lead = .99, good = .152, perfect = .065, release = .125;
  const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
  let w, h, radius, padW, padH, padY, ui, targets;
  let chart, cursor, now, held, pressed, bursts, points, result, judgment, solos;

  function reset(notes) {
    chart = notes.map(([start, lane, length = 0, , step]) => ({
      start, lane, length, step, end: start + length, done: false, holding: false
    }));
    solos = [];
    for (const note of chart) {
      if (note.lane !== -1) continue;
      if (note.step === 0 || !solos.length) solos.push([]);
      solos[solos.length - 1].push(note);
    }
    cursor = points = 0;
    now = 0;
    judgment = null;
    pressed = Array(4).fill(false);
    held = Array(4).fill(null);
    bursts = [];
    result = { score: 0, combo: 0, maxCombo: 0, perfect: 0, good: 0, miss: 0, accuracy: 100 };
  }

  function resize(width, height) {
    w = width; h = height;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    ui = clamp(Math.min(w / 660, h / 735), .68, 1.45);
    radius = Math.max(18, Math.min(w * .060, h * .051, 58));
    padW = Math.min(w * .228, 120 * ui);
    padH = Math.min(h * .117, Math.max(46, 56 * ui));
    padY = h - Math.max(16, .046 * h) - padH / 2;
    setTargets([.18, .39, .61, .82].map((x, i) => [x*w, (.48 + (i%2) * .085)*h]));
  }

  function setTargets(projected) {
    if (!projected || projected.length !== 4) return;
    const edge = 1.44 * radius;
    const top = Math.max(edge, .184 * h), bottom = padY - padH / 2 - 2.7 * radius;
    targets = projected.map(([x, y], i) => [
      clamp(Number.isFinite(x) ? x : (i + .5) * w / 4, edge, w - edge),
      clamp(Number.isFinite(y) ? y : .53 * h, top, bottom)
    ]);
    // Distances are in screen space. A performer may cross another lane without trading identities.
    const spacing = Math.min((w - edge * 2) / 3, radius * 2.75);
    for (let pass = 0; pass < 5; pass++) {
      for (let i = 0; i < 3; i++) for (let j = i + 1; j < 4; j++) {
        const a = targets[i], b = targets[j];
        let dx = b[0] - a[0], dy = b[1] - a[1];
        if (Math.hypot(dx,dy)<.1) dy = j===2 ? .1 : -.1;
        const distance = Math.hypot(dx,dy), amount = Math.max(0, spacing-distance)*.5/distance;
        a[0]=clamp(a[0]-dx*amount,edge,w-edge); b[0]=clamp(b[0]+dx*amount,edge,w-edge);
        a[1]=clamp(a[1]-dy*amount,top,bottom); b[1]=clamp(b[1]+dy*amount,top,bottom)
      }
    }
  }

  const padX = lane => w / 2 + (lane - 1.5) * padW;
  function laneAt(x, y) {
    if (y >= padY - padH * .8 && y <= h && Math.abs(x - w / 2) <= padW * 2.12) {
      return clamp(Math.floor((x - w / 2) / padW + 2), 0, 3);
    }
    let lane = -1, dist = Math.max(35, radius * 1.93);
    targets.forEach(([cx, cy], i) => {
      const d = Math.hypot(x - cx, y - cy);
      if (d < dist) { lane = i; dist = d; }
    });
    return lane;
  }

  function signal(n, label, time) {
    judgment = { label, time };
    if (n.lane !== -1) bursts.push({ lane: n.lane, time, miss: label === 'miss' });
  }

  function finish(n, grade, time) {
    if (n.done) return;
    n.done = true;
    if (n.holding) held[n.lane] = null;
    result[grade]++;
    result.combo = grade === 'miss' ? 0 : result.combo + 1;
    result.maxCombo = Math.max(result.maxCombo, result.combo);
    points += grade === 'perfect' ? 10 : grade === 'good' ? 6 : 0;
    result.score = Math.round(100000 * points / chart.length);
    result.accuracy = Math.round(1000 * points / (result.perfect + result.good + result.miss)) / 100;
    signal(n, grade, time);
  }

  function update(time) {
    now = time;
    for (let i = cursor; i < chart.length && chart[i].start <= time; i++) {
      const n = chart[i];
      if (n.done) continue;
      if (!n.holding) {
        if (time > n.start + good) finish(n, 'miss', time);
      } else if (time >= n.end || time > n.resumeBy) {
        const valid = pressed[n.lane] || n.end <= n.resumeBy + release;
        finish(n, valid ? n.grade : 'miss', time);
      }
    }
    while (cursor < chart.length && chart[cursor].done) cursor++;
  }

  function down(lane, time) {
    if (lane < 0 || lane > 3 || pressed[lane]) return false;
    update(time);
    pressed[lane] = true;
    if (held[lane]) {
      held[lane].resumeBy = Infinity;
      return true;
    }
    let closest = null, error = good + 1e-8;
    for (let j = cursor; j < chart.length && chart[j].start <= time + good; j++) {
      const n = chart[j];
      const dt = Math.abs(n.start - time);
      if ((n.lane === lane || n.lane === -1) && !n.done && !n.holding && dt < error) {
        closest = n; error = dt;
      }
    }
    if (!closest) return false;
    closest.grade = error <= perfect ? 'perfect' : 'good';
    if (closest.lane === -1) {
      closest.lane = lane;
      finish(closest, closest.grade, time);
      onSolo?.(lane, closest.step, closest.start);
    } else if (closest.length > 0) {
      closest.holding = true;
      closest.resumeBy = Infinity;
      held[lane] = closest;
      signal(closest, 'hold', time);
    } else finish(closest, closest.grade, time);
    return true;
  }

  function up(lane, time) {
    if (!pressed[lane]) return;
    update(time);
    pressed[lane] = false;
    const n = held[lane];
    if (n) finish(n, time >= n.end - release ? n.grade : 'miss', time);
  }

  function releaseAll() {
    pressed.fill(false);
    for (const n of held) if (n) n.resumeBy = now + .38;
  }

  function arc(r, color, lineWidth, start = 0, length = tau) {
    c.beginPath(); c.arc(0, 0, r, start, start + length);
    if (lineWidth) {
      c.strokeStyle = color; c.lineWidth = lineWidth; c.stroke();
    } else {
      c.fillStyle = color; c.fill();
    }
  }

  function text(content, x, y, size, color, italic = false) {
    c.fillStyle = color;
    c.font = (italic ? 'italic ' : '') + '900 ' + Math.round(size) + 'px Arial, "Microsoft YaHei", sans-serif';
    c.fillText(content, x, y);
  }

  function relayArrow(a, b, time) {
    const [x, y] = targets[a.lane], [u, v] = targets[b.lane];
    const distance = Math.hypot(u - x, v - y);
    const start = radius * 1.23, end = distance - start;
    if (end - start < 12) return;
    c.save(); c.translate(x, y); c.rotate(Math.atan2(v - y, u - x));
    const chord = Math.abs(a.start - b.start) < .04;
    const rise = chord ? 0 : -Math.min(33 * ui, distance * .11) * Math.sign(u - x);
    const mid = distance / 2;
    c.beginPath(); c.moveTo(start, 0); c.quadraticCurveTo(mid, rise, end, 0);
    c.strokeStyle = '#07081385'; c.lineWidth = 3.3 * ui; c.stroke();
    c.strokeStyle = chord ? '#FFE9AD' : '#FFF2D9AE'; c.lineWidth = 1.5 * ui;
    if (!chord) { c.setLineDash([2 * ui, 5 * ui]); c.lineDashOffset = -time * 32; }
    c.stroke(); c.setLineDash([]);
    const p = chord ? .5 : .26 + .5 * clamp(1 - (a.start - time) / lead);
    c.translate(start + p * (end - start), 2 * p * (1 - p) * rise);
    c.rotate(Math.atan2(2 * (1 - 2 * p) * rise, end - start));
    if (chord) {
      arc(5 * ui, '#FFE6AF');
      arc(2 * ui, '#3C2725');
    } else {
      c.scale(ui, ui); c.beginPath(); c.moveTo(-5, -5); c.lineTo(6, 0); c.lineTo(-5, 5);
      c.lineTo(-2.5, 0); c.closePath(); c.fillStyle = '#FFF7DF'; c.fill();
    }
    c.restore();
  }

  function disc(lane, n, next, current, time) {
    const [x, y] = targets[lane], color = colors[lane];
    c.save(); c.translate(x, y);
    if (!n) {
      c.globalAlpha = pressed[lane] ? 1 : .66;
      arc(radius * .46, '#11121ACE');
      arc(radius * .46, color, 1.2 * ui);
      text(keys[lane], 0, 1, Math.max(11, radius * .47), '#FFFFFF');
      c.restore(); return;
    }
    const dt = n.start - time;
    const live = n.holding || current;
    c.globalAlpha = live ? 1 : .72;
    c.shadowColor = '#03030C'; c.shadowBlur = 12 * ui;
    arc(radius * .99, '#0A0C13E5');
    c.shadowBlur = 0;
    for (let k = 0; k < 5; k++) {
      const r = radius * (.578 + k * .077);
      arc(r, '#FFFFFF20', .7 * ui);
      for (const side of [0, Math.PI]) {
        arc(r, '#FFE9D679', .89 * ui, time * 1.44 + side + k * .041, .60);
      }
    }
    arc(radius * .50, live ? color : '#272B37');
    arc(radius * .50, color, ui);
    text(keys[lane], 0, .5, radius * .63, live ? '#11131C' : '#FFFCEF');
    arc(radius, '#0D0E15', 5 * ui);
    arc(radius, live ? '#FFF8EC' : color, 1.65 * ui);
    if (n.holding) {
      const remain = clamp((n.end - time) / n.length);
      arc(radius * 1.16, '#080C18D9', 6 * ui);
      if (remain > 0) arc(radius * 1.16, color, 4.4 * ui, -Math.PI / 2, tau * remain);
    } else {
      const ring = radius * (1 + .95 * clamp(dt / lead));
      c.shadowColor = color;
      c.shadowBlur = live ? 9 * ui : 0;
      arc(ring, '#03050B95', 5 * ui);
      arc(ring, dt <= perfect ? '#FFF9DC' : color, (live ? 3.35 : 2.1) * ui);
      c.shadowBlur = 0;
      if (dt < good) {
        for (let k = 0; k < 4; k++) arc(radius * 1.23, '#FFF6D9', 2.4 * ui, k * tau / 4 - .105, .21);
      }
    }
    if (n.length || next) {
      const caption = n.length ? '长按' : '连按';
      const size = Math.max(10, 12 * ui);
      c.beginPath();
      c.roundRect(-size * 1.45, radius - size * .35, size * 2.9, size * 1.46, size * .41);
      c.fillStyle = color; c.fill();
      text(caption, 0, radius + size * .39, size, '#11131A');
    }
    c.restore();
  }

  function pad(lane, n, time) {
    const x = padX(lane), color = colors[lane];
    const on = pressed[lane] || bursts.some(b => b.lane === lane && !b.miss && time - b.time < .095);
    const dim = !n && !on;
    const pw = padW * .91;
    c.save(); c.translate(x, padY + (on ? 2 * ui : 0));
    c.beginPath(); c.roundRect(-pw / 2, -padH / 2, pw, padH, Math.min(13 * ui, padH / 3));
    c.fillStyle = on ? color : '#0C1019CC'; c.fill();
    c.lineWidth = (dim ? 1 : 1.65) * ui; c.strokeStyle = dim ? '#FFFFFF51' : color; c.stroke();
    text(keys[lane], 0, -1 * ui, Math.min(25 * ui, padH * .5), on ? '#08111B' : dim ? '#E9ECF7' : color);
    const progress = !n ? 0 : n.holding ? clamp((n.end - time) / n.length) : clamp(1 - (n.start - time) / lead);
    const half = Math.max(.09, progress) * pw * .41;
    c.beginPath(); c.moveTo(-half, padH * .355); c.lineTo(half, padH * .355);
    c.lineWidth = 2.7 * ui; c.strokeStyle = on ? '#FFF6EA' : color; c.stroke();
    c.restore();
  }

  function feedback(time) {
    bursts = bursts.filter(b => time - b.time < .39);
    for (const b of bursts) {
      const p = clamp((time - b.time) / .39);
      const color = b.miss ? '#FF6A64' : colors[b.lane];
      c.save(); c.translate(...targets[b.lane]); c.globalAlpha = (1 - p) ** 2;
      arc(radius * (1 + 1.35 * Math.sqrt(p)), color, 4 * ui);
      for (let i = 0; i < 12 && !b.miss; i++) {
        c.rotate(tau / 12);
        const x = radius * (1 + p * (1.6 + .72 * (i % 3)));
        c.fillStyle = i % 2 ? color : '#FFEAC2';
        c.fillRect(x, -ui, 7 * ui * (1 - p), 2.4 * ui);
      }
      c.restore();
    }
    if (!judgment || time - judgment.time > .77) return;
    const age = Math.max(0, time - judgment.time);
    const color = {miss:'#FF8276', perfect:'#FFE79F', good:'#B5F8FF', hold:'#FFF6DE'}[judgment.label];
    c.save(); c.globalAlpha = clamp((.77 - age) / .24);
    c.shadowColor = '#03040B'; c.shadowBlur = 9 * ui;
    const y = padY - padH / 2 - (34 + Math.min(age, .18) * 19) * ui;
    text(judgment.label.toUpperCase(), w / 2, y, (25 + 5 * Math.exp(-20 * age)) * ui, color, true);
    c.restore();
  }

  function drawSolo(beats, time) {
    const first = beats[0].start, last = beats[beats.length - 1].start;
    const size = Math.max(13, 17 * ui);
    const spacing = Math.min(w / 10, 28 * ui);
    const dot = Math.min(6 * ui, spacing * .25);
    const bannerW = Math.min(w - 16, Math.max(size * 15, spacing * 9.4));
    const y = Math.max(h * .195, Math.min(74, h * .17) + size * 1.42);
    c.save();
    c.translate(w * .5, y);
    c.globalAlpha = clamp((time - first + 1.26) / .19) * clamp((last + .6 - time) / .2);
    c.fillStyle = '#0B0D19E3';
    c.beginPath();
    c.roundRect(-bannerW / 2, -size * 1.9, bannerW, size * 3.75, size * .8);
    c.fill();
    text('即兴录制 · 每拍任选一位乐手', 0, -size * .76, size, '#FFF6E7');
    const current = beats.find(n => !n.done);
    for (const n of beats) {
      c.save();
      c.translate((n.step - 3.5) * spacing, size * .7);
      if (n.done && n.lane >= 0) {
        c.shadowBlur = 9 * ui;
        c.shadowColor = colors[n.lane];
        arc(dot, colors[n.lane]);
      } else if (n.done) {
        arc(dot, '#3C2027');
        arc(dot, '#FF7467', 1.4 * ui);
        c.rotate(Math.PI / 4);
        c.fillStyle = '#FF7467';
        c.fillRect(-dot * .68, -ui, 1.36 * dot, 2 * ui);
        c.fillRect(-ui, -dot * .68, 2 * ui, 1.36 * dot);
      } else if (n === current) {
        arc(dot, '#FFF9DE');
        const progress = clamp((n.start - time) / lead);
        arc(dot * (1.39 + progress * .65), '#FFF9DE', ui * 1.8);
      } else {
        arc(dot, '#383D4B');
        arc(dot, '#FFFFFF58', ui);
      }
      c.restore();
    }
    c.restore();
  }

  function draw(time, paused = false) {
    if (!paused) update(time);
    c.clearRect(0, 0, w, h);
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineCap = 'round';
    const upcoming = [];
    for (let i = cursor; i < chart.length && chart[i].start < time + lead; i++) {
      const n = chart[i];
      if (n.done || n.holding) continue;
      if (upcoming.length >= 3 && n.start > upcoming[2].start + .04) break;
      upcoming.push(n);
    }
    const solo = solos.find(beats => time >= beats[0].start - 1.26 &&
      time < beats[beats.length - 1].start + .6);
    const free = upcoming[0]?.lane === -1 ? upcoming[0] : null;
    if (upcoming.length > 1 && !free && upcoming[1].lane !== -1) {
      relayArrow(upcoming[0], upcoming[1], time);
    }
    for (let i = 0; i < 4; i++) {
      const cues = upcoming.filter(n => n.lane === i);
      const visible = held[i] || free || cues[0];
      const current = visible && (visible.holding || visible.start - upcoming[0].start < .04);
      disc(i, visible, free ? null : cues[1], current, time);
      pad(i, visible, time);
    }
    feedback(time);
    if (solo) drawSolo(solo, time);
  }

  reset([]);
  resize(window.innerWidth, window.innerHeight);
  return { resize, setTargets, reset, draw, down, up, laneAt, stats: () => ({ ...result }), releaseAll };
}
