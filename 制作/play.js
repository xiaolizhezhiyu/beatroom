function createPlay(canvas) {
  const ctx = canvas.getContext('2d');
  const keys = ['D', 'F', 'J', 'K'];
  const ice = ['#65E6F2', '#D1FFFF', '#198CA9'];
  const honey = ['#FFBE54', '#FFF2BB', '#CF6422'];
  const colors = [ice, honey, honey, ice];
  const perfectWindow = .065, goodWindow = .152, releaseWindow = .125;
  const approach = 1.6, farScale = .37;
  let width, height, mid, top, hit, span, keyH, unit;
  let notes, first, result, points, message, particles, previousTime;
  let held, downKeys, flashes, deck, activeColors;

  function reset(chart) {
    notes = chart.map(([start, lane, length]) => ({
      start, lane, length, end: start + length, done: false, holding: false
    }));
    first = 0;
    result = { score: 0, combo: 0, maxCombo: 0, perfect: 0, good: 0, miss: 0, accuracy: 100 };
    points = 0;
    message = null;
    particles = [];
    held = Array(4).fill(null);
    downKeys = Array(4).fill(false);
    flashes = Array(4).fill(-Infinity);
    previousTime = -Infinity;
  }

  function trapezoid(left, right, y1, y2, fill) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(xAt(left, y1), y1);
    ctx.lineTo(xAt(right, y1), y1);
    ctx.lineTo(xAt(right, y2), y2);
    ctx.lineTo(xAt(left, y2), y2);
    ctx.closePath();
    ctx.fill();
  }

  function xAt(lane, y) {
    return mid + (lane - 2) * span * (farScale + (1 - farScale) * (y - top) / (hit - top));
  }

  function yAt(delta) {
    const p = Math.max(-.2, Math.min(1, delta / approach));
    return hit - (hit - top) * p / (farScale + p * (1 - farScale));
  }

  function laneAt(x, y) {
    if (y < top - 6 || y > height) return -1;
    const row = Math.min(y, hit);
    const lane = (x - mid) / (xAt(3, row) - mid) + 2;
    if (lane < -.23 || lane > 4.23) return -1;
    return Math.min(3, Math.max(0, Math.floor(lane)));
  }

  function line(x1, y1, x2, y2, stroke, thickness) {
    ctx.lineWidth = thickness;
    ctx.strokeStyle = stroke;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  function resize(w, h) {
    width = w; height = h; mid = w / 2;
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    top = h * .416;
    hit = h * .842;
    span = Math.min(w * .225, h * .255);
    unit = Math.min(1.6, Math.max(.56, Math.min(h / 780, w / 600)));
    keyH = Math.min(span * .42, height * .076);
    deck = ctx.createLinearGradient(0, top, 0, hit + keyH);
    deck.addColorStop(0, 'rgba(7,10,22,.08)');
    deck.addColorStop(.16, 'rgba(7,10,22,.65)');
    deck.addColorStop(.75, 'rgba(6,9,19,.92)');
    deck.addColorStop(1, '#070A13');
    activeColors = colors.map(([color]) => {
      const grad = ctx.createLinearGradient(0, top, 0, hit);
      grad.addColorStop(0, color + '00');
      grad.addColorStop(.68, color + '0D');
      grad.addColorStop(1, color + '98');
      return grad;
    });
  }

  function feedback(note, grade, time, head = false) {
    const lane = note.lane;
    const color = grade === 'miss' ? '#FF786C' : grade === 'perfect' ? '#FFEDAD' : '#A2F7FF';
    message = { time, color, text: head ? 'HOLD' : grade.toUpperCase() };
    if (grade === 'miss') return;
    flashes[lane] = time;
    for (let i = 0; i < 14; i++) {
      particles.push({
        lane, time, color: i % 3 ? colors[lane][0] : '#FFFFFF',
        vx: (Math.random() - .5) * 1.24,
        vy: .34 + Math.random() * .77,
        life: .22 + Math.random() * .26
      });
    }
  }

  function finish(n, grade, time) {
    if (n.done) return;
    n.done = true;
    if (held[n.lane] === n) held[n.lane] = null;
    result[grade]++;
    result.combo = grade === 'miss' ? 0 : result.combo + 1;
    result.maxCombo = Math.max(result.maxCombo, result.combo);
    points += grade === 'perfect' ? 10 : grade === 'good' ? 6 : 0;
    result.score = Math.round(100000 * points / notes.length);
    const judged = result.perfect + result.good + result.miss;
    result.accuracy = Math.round(1000 * points / judged) / 100;
    feedback(n, grade, time);
  }

  function update(time) {
    previousTime = time;
    for (let i = first; i < notes.length && notes[i].start <= time; i++) {
      const n = notes[i];
      if (n.done) continue;
      if (!n.holding) {
        if (time > n.start + goodWindow) finish(n, 'miss', time);
      } else if (time >= n.end || (n.resumeBy && time > n.resumeBy)) {
        const passed = downKeys[n.lane] || n.end <= n.resumeBy + releaseWindow;
        finish(n, passed ? n.grade : 'miss', time);
      }
    }
    while (first < notes.length && notes[first].done) first++;
  }

  function down(lane, time) {
    if (lane < 0 || lane > 3 || downKeys[lane]) return false;
    update(time);
    downKeys[lane] = true;
    if (held[lane]) {
      held[lane].resumeBy = null;
      flashes[lane] = time;
      return true;
    }
    let nearest = null;
    let error = goodWindow + 1e-8;
    for (let i = first; i < notes.length && notes[i].start <= time + goodWindow; i++) {
      const n = notes[i];
      const diff = Math.abs(n.start - time);
      if (n.lane === lane && !n.done && !n.holding && diff < error) {
        nearest = n;
        error = diff;
      }
    }
    if (!nearest) return false;
    nearest.grade = error <= perfectWindow ? 'perfect' : 'good';
    if (nearest.length) {
      nearest.holding = true;
      held[lane] = nearest;
      feedback(nearest, nearest.grade, time, true);
    } else finish(nearest, nearest.grade, time);
    return true;
  }

  function up(lane, time) {
    if (!downKeys[lane]) return;
    update(time);
    downKeys[lane] = false;
    const n = held[lane];
    if (n) finish(n, time >= n.end - releaseWindow ? n.grade : 'miss', time);
  }

  function releaseAll() {
    downKeys.fill(false);
    // Time is frozen while paused. Resume allows the player to re-grab a held lane.
    for (const n of held) if (n) n.resumeBy = previousTime + .38;
  }

  function drawDeck(time) {
    trapezoid(-.042, 4.042, top, hit + keyH + 9 * unit, deck);
    for (let i = 0; i < 4; i++) {
      ctx.globalAlpha = downKeys[i] ? .95 : Math.max(.09, 1 - (time - flashes[i]) * 4.5);
      trapezoid(i + .012, i + .988, top, hit, activeColors[i]);
    }
    ctx.globalAlpha = 1;
    for (let i = 0; i <= 4; i++) {
      const edge = i === 0 || i === 4;
      const tint = edge ? '#C1E6FEA1' : '#CAD7E548';
      line(xAt(i, top), top, xAt(i, hit), hit, tint, edge ? 1.9 * unit : 1);
    }
    // Small moving rail marks communicate speed without introducing false beats.
    for (let j = 0; j < 11; j++) {
      const t = ((j * .16 - time) % 1.76 + 1.76) % 1.76;
      if (t > approach) continue;
      const y = yAt(t);
      for (const edge of [-.045, 4.045]) {
        line(xAt(edge, y), y, xAt(edge, yAt(t + .052)), yAt(t + .052), '#BBDAF78A', 2 * unit);
      }
    }
    const glow = ctx.createLinearGradient(0, hit - unit * 16, 0, hit + unit * 15);
    glow.addColorStop(0, '#DFFFFF00');
    glow.addColorStop(.53, '#DFFFFF6E');
    glow.addColorStop(1, '#DFFFFF00');
    trapezoid(-.06, 4.06, hit - unit * 16, hit + unit * 15, glow);
    line(mid - span * 2.05, hit, mid + span * 2.05, hit, '#F3FEFF', 2.7 * unit);
  }

  function drawKeys(time) {
    for (let i = 0; i < 4; i++) {
      const [color, light] = colors[i];
      const pressed = downKeys[i] || time - flashes[i] < .11;
      const x = mid + (i - 1.5) * span;
      const y = hit + 7 * unit + (pressed ? 3 * unit : 0);
      const w = span * .93;
      ctx.beginPath();
      ctx.roundRect(x - w / 2, y, w, keyH, 6 * unit);
      ctx.fillStyle = pressed ? color : '#101723';
      ctx.fill();
      ctx.strokeStyle = pressed ? light : color + '8F';
      ctx.lineWidth = 1.4 * unit;
      ctx.stroke();
      line(x - w * .30, y + keyH - 4 * unit, x + w * .30, y + keyH - 4 * unit,
           pressed ? '#FFFFFFBA' : color, 2 * unit);
      ctx.fillStyle = pressed ? '#09111C' : light;
      ctx.font = '900 ' + Math.round(Math.min(keyH * .58, 30 * unit)) + 'px Arial,sans-serif';
      ctx.fillText(keys[i], x, y + keyH * .46);
    }
  }

  function drawNote(n, time) {
    const dt = n.start - time;
    const y = n.holding ? hit : yAt(Math.max(dt, -.042));
    const lane = n.lane;
    const [color, light, dark] = colors[lane];
    const x = xAt(lane + .5, y);
    const w = (xAt(1, y) - mid) * -.84;
    const h = Math.min(24 * unit, Math.max(8 * unit, w * .155));
    ctx.globalAlpha = Math.min(1, (approach - dt) / .13);
    if (n.length) {
      const end = yAt(n.end - time);
      const left = lane + .25, right = lane + .75;
      trapezoid(left, right, end, y, n.holding ? color + 'CD' : color + '79');
      for (const k of [left, right]) line(xAt(k, end), end, xAt(k, y), y, light, 1.5 * unit);
      if (n.end - time < approach) line(xAt(left, end), end, xAt(right, end), end, light, 4 * unit);
      for (let marker = n.end - .14; marker > Math.max(n.start, time); marker -= .14) {
        if (marker - time > approach) continue;
        const py = yAt(marker - time);
        line(xAt(lane + .41, py), py, xAt(lane + .59, py), py, light + 'BD', 2 * unit);
      }
    }
    const bevel = Math.min(w * .09, h * .45);
    ctx.save();
    ctx.translate(x, y);
    ctx.beginPath();
    ctx.roundRect(-w / 2, -h / 2, w, h, bevel);
    ctx.shadowColor = color;
    ctx.shadowBlur = unit * 13;
    ctx.fillStyle = dark;
    ctx.fill();
    ctx.shadowBlur = 0;
    const cap = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
    cap.addColorStop(0, '#FFFFFF');
    cap.addColorStop(.28, light);
    cap.addColorStop(1, color);
    ctx.fillStyle = cap;
    ctx.beginPath();
    ctx.roundRect(-w / 2, -h / 2, w, h * .82, bevel);
    ctx.fill();
    if (n.length) {
      for (const k of [-1, 1]) line(k * h * .33, -.25 * h, k * h * .33, .13 * h, dark, 3 * unit);
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  function drawFeedback(time) {
    particles = particles.filter(p => time - p.time < p.life);
    for (const p of particles) {
      const u = Math.max(0, (time - p.time) / p.life);
      const x = mid + (p.lane - 1.5) * span + p.vx * span * u;
      const y = hit - (p.vy * u - .45 * u * u) * unit * 173;
      ctx.globalAlpha = (1 - u) ** 1.4;
      line(x, y, x + p.vx * 11 * unit, y - (p.vy - u) * 11 * unit, p.color, 2.7 * unit);
    }
    ctx.globalAlpha = 1;
    const age = message ? time - message.time : Infinity;
    if (age >= .78) return;
    ctx.save();
    ctx.translate(mid, top - 34 * unit - Math.min(.2, age) * 26 * unit);
    ctx.globalAlpha = Math.min(1, (.78 - age) * 4.5);
    ctx.shadowColor = '#070610';
    ctx.shadowBlur = 12 * unit;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#12131CC2';
    ctx.lineWidth = 4 * unit;
    const size = Math.round((30 + 7 * Math.exp(-20 * age)) * unit);
    ctx.font = 'italic 900 ' + size + 'px Arial,sans-serif';
    ctx.fillStyle = message.color;
    ctx.strokeText(message.text, 0, 0);
    ctx.fillText(message.text, 0, 0);
    if (result.combo > 1) {
      ctx.font = 'bold ' + Math.round(16 * unit) + 'px Arial,sans-serif';
      ctx.fillStyle = '#FFFFFF';
      const label = result.combo + '  COMBO';
      ctx.strokeText(label, 0, 26 * unit);
      ctx.fillText(label, 0, 26 * unit);
    }
    ctx.restore();
  }

  function draw(time, paused = false) {
    if (!paused) update(time);
    ctx.clearRect(0, 0, width, height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    drawDeck(time);
    drawKeys(time);
    let last = first;
    while (last < notes.length && notes[last].start < time + approach) last++;
    for (let i = last - 1; i >= first; i--) if (!notes[i].done) drawNote(notes[i], time);
    drawFeedback(time);
  }

  reset([]);
  resize(window.innerWidth, window.innerHeight);
  return { resize, reset, draw, down, up, laneAt, stats: () => ({ ...result }), releaseAll };
}
