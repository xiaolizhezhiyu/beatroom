from pathlib import Path
import json,numpy as np
from scipy.ndimage import gaussian_filter1d,median_filter
from dataclasses import dataclass

ROOT = Path(__file__).resolve().parent
RATE = 22050 / 220
SETS = [
    ('谭 Sir', 0, 154.0, 155.83, 165),
    ('下水道蚂蚁', 155.83, 287.8, 288.85, 153),
    ('数钱的女孩', 288.85, 433.9, 441.50, 160),
]


@dataclass
class Cue:
    t: float
    step: int
    power: float
    band: int
    level: int
    lane: int = -1
    hold: float = 0.0


def spectral_onsets():
    spec = np.load(ROOT / 'spec.npy', mmap_mode='r')
    bands = []
    for lo, hi in [(2, 14), (15, 180), (210, 750)]:
        mag = np.log1p(spec[:, lo:hi] * 3)
        flux = np.maximum(0, mag[2:] - mag[:-2]).mean(1)
        flux = gaussian_filter1d(flux, 1.15)
        bands.append(flux / (median_filter(flux, 181) + np.median(flux) * .6))
    return np.array(bands)


def grid_hits(start, stop, period, power, bands):
    frames = np.arange(round((start + 1) * RATE), round(stop * RATE))
    rhythm = np.sum(power[frames] * np.exp(2j * np.pi * (frames + 1) / RATE / period))
    phase = np.angle(rhythm) * period / (2 * np.pi) % period
    grid = np.arange(phase, stop, period / 2)
    hits = []
    # Lock to the eighth-note pulse, then let the strongest nearby onset
    # shift each note by up to 25 ms for the live band's timing.
    for t in grid[grid >= start + .3]:
        center = round(t * RATE) - 1
        area = np.arange(center - 6, center + 7)
        nearby = power[area] * np.exp(-.5 * ((area - center) / 4.7) ** 2)
        peak = area[np.argmax(nearby)]
        time = round(float(.62 * t + .38 * (peak + 1) / RATE - start), 3)
        hits.append(Cue(time, len(hits), power[peak], int(bands[:, peak].argmax()), 2))
    return round((phase - start) % period, 4), hits


def difficulty_layers(hits):
    strengths = np.array([h.power for h in hits])
    low, pickup, loud, accent = np.quantile(strengths, [.28, .54, .82, .89])
    beat = int(np.argmax([strengths[k::2].sum() for k in range(2)]))
    primary = beat + 2 * int(np.argmax([strengths[beat + 2*k::4].sum() for k in range(2)]))
    standard = []
    for h in hits:
        if h.power < low * .76:
            continue
        onbeat = (h.step - beat) % 2 == 0
        main = (h.step - primary) % 4 == 0
        if not onbeat and h.power < loud:
            continue
        if onbeat and not main and h.power < low:
            continue
        if standard and h.t - standard[-1].t < .154:
            continue
        h.level = 1
        standard.append(h)

    # At half tempo the player can follow the kick and backbeat. Keep
    # occasional strong pickups, avoid making every dense fill compulsory.
    last_easy = -2
    for h in standard:
        if (h.step - primary) % 4 == 0 or (h.t - last_easy > 1.08 and h.power >= pickup):
            if h.t - last_easy >= .32:
                h.level = 0
                last_easy = h.t

    # Use all the original standard timings. Hard adds only accented syncopation
    # and short eighth-note runs, with a breath between adjacent phrases.
    chosen = {h.step for h in standard}
    chart = []
    for h in hits:
        if h.step not in chosen:
            if h.t < 3 or h.power < max(low * .92, pickup * .81):
                continue
            if h.step % 16 in (13, 15) and h.power < pickup:
                continue
            if len(chart) >= 4 and h.step - chart[-4].step == 4 and h.power < accent:
                continue
            if chart and h.t - chart[-1].t < .153:
                continue
            if h.step + 1 in chosen and hits[h.step + 1].t - h.t < .153:
                continue
        chart.append(h)
    return chart, accent


def assign_lanes(chart, track_index):
    # Four-bar motifs and their reflections give each song a recurring figure.
    motifs = [
        [0, 2, 1, 3, 1, 2, 0, 3],
        [1, 3, 0, 2, 1, 2, 0, 3],
        [3, 1, 2, 0, 2, 1, 3, 0],
    ]
    motif = motifs[track_index]
    counts = np.zeros((3, 4))
    last = np.full(4, -5.0)
    prev_by_level = [-1] * 3
    for i, h in enumerate(chart):
        target = motif[(h.step // 2 + h.step // 32) % 8]
        if h.step // 16 % 2:
            target = 3 - target
        costs = []
        for lane in range(4):
            cost = .23 * sum(counts[level, lane] - counts[level].min()
                              for level in range(h.level, 3))
            cost += .79 * (lane != target)
            cost += .52 * ((lane in (0, 3)) != (h.band == 0))
            cost += 2.4 * (prev_by_level[h.level] == lane)
            if h.t - last[lane] < .305:
                cost += 100
            if i and h.t - chart[i-1].t < .27 and lane // 2 == chart[i-1].lane // 2:
                cost += 9
            costs.append(cost)
        h.lane = int(np.argmin(costs))
        last[h.lane] = h.t
        for level in range(h.level, 3):
            counts[level, h.lane] += 1
            prev_by_level[level] = h.lane


def holds_and_chords(chart, period, accent):
    # Only single holds. An easy hold resolves at or before the next easy beat.
    last_end = 2.25
    last_easy_hold = -2
    for i,h in enumerate(chart[:-4]):
        if h.t - last_end < 1.25 or h.power < accent * .49:
            continue
        if h.level == 0 and h.t - last_easy_hold < 8:
            continue
        ahead = chart[i+1:i+10]
        clearance = min([n.t-h.t for n in ahead if n.lane == h.lane] + [2.0])
        length = 1.5 * period if h.level == 0 else 2 * period
        if h.level == 0 and any(n.level == 0 and n.t - h.t < length+.06 for n in ahead):
            continue
        if clearance < length+.225:
            continue
        if h.level == 0:
            last_easy_hold = h.t
        h.hold = round(length, 3)
        last_end = h.t + h.hold
    added = []
    last_chord = 1.0
    for i in range(2,len(chart)-2):
        h = chart[i]
        if h.t - last_chord < 2.15 or h.power < accent or h.hold:
            continue
        if any(n.hold and n.t+n.hold > h.t-.24 for n in chart[max(i-9,0):i]):
            continue
        if min(h.t-chart[i-1].t, chart[i+1].t-h.t) < .265:
            continue
        other = 3-h.lane
        added.append(Cue(h.t,h.step,h.power,h.band,2,other))
        last_chord = h.t
    return sorted(chart+added,key=lambda h:(h.t,h.lane))


def audit(chart, length, period, phase):
    for level in range(3):
        visible = [n for n in chart if n.level <= level]
        times = np.array([n.t for n in visible])
        gaps = np.diff(np.unique(times))
        assert times[0] > 0 and max(n.t+n.hold for n in visible) < length
        assert (np.abs((times - phase + period/4) % (period/2) - period/4) < .027).all()
        assert min(gaps) > .15 and max(gaps) < 3.2
        occupied = [-1.0] * 4
        for n in visible:
            assert n.t - occupied[n.lane] >= .224
            assert sum(v >= n.t for v in occupied) < 2
            occupied[n.lane] = n.t+n.hold
        print('level',level, 'notes',len(times),'holds',sum(n.hold>0 for n in visible),
              'chords',len(times)-len(set(times)), 'lanes',np.bincount([n.lane for n in visible]),
              'gaps', np.round([gaps.min(),np.median(gaps),gaps.max()],3))


def main():
    bands = spectral_onsets()
    power = np.average(bands,axis=0,weights=(.36,.34,.30))
    tracks = []
    for index, (name, start, stop, end, bpm) in enumerate(SETS):
        period = 60 / bpm
        phase, hits = grid_hits(start, stop, period, power, bands)
        chart, accent = difficulty_layers(hits)
        assign_lanes(chart,index)
        chart = holds_and_chords(chart,period,accent)
        print(name,phase)
        audit(chart,end-start,period,phase)
        notes = [[n.t,n.lane,n.hold,n.level] for n in chart]
        tracks.append(dict(name=name,start=start,end=end,bpm=bpm,phase=phase,notes=notes))
    output = ROOT.parent / '资源' / 'charts.js'
    data = json.dumps(tracks,ensure_ascii=False,separators=(',',':'))
    output.write_text('const TRACKS='+data+';',encoding='utf8')


if __name__=='__main__':
    main()

