import { shells } from './footprint.js';

// Orthographic projection with a fixed azimuth. All dimensions are plan units.
export function render(canvas, camera, selected) {
  const { x, y, scale, flat } = camera;
  const w = canvas.clientWidth,
    h = canvas.clientHeight,
    dpr = Math.min(devicePixelRatio, 2);
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  const c = canvas.getContext('2d');
  const pitch = flat ? 1 : 0.73;
  const project = ([a, b], z = 0) => [
    w / 2 + (a - x) * scale,
    h / 2 + ((b - y) * pitch - (flat ? 0 : z)) * scale,
  ];
  c.scale(dpr, dpr);
  c.fillStyle = '#dfe4db';
  c.fillRect(0, 0, w, h);
  c.translate(w / 2, h / 2);
  c.scale(scale, scale * pitch);
  c.translate(-x, -y);
  function polygon(p, color, stroke, width = 1) {
    c.beginPath();
    for (const [a, b] of p) c.lineTo(a, b);
    c.closePath();
    if (color) {
      c.fillStyle = color;
      c.fill();
    }
    if (stroke) {
      c.strokeStyle = stroke;
      c.lineWidth = width;
      c.stroke();
    }
  }
  function line(p, color, width) {
    c.beginPath();
    for (const [a, b] of p) c.lineTo(a, b);
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke();
  }
  function box(x, y, w, h, color) {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  }
  function disc(a, b, r, color) {
    c.fillStyle = color;
    c.beginPath();
    c.arc(a, b, r, 0, Math.PI * 2);
    c.fill();
  }
  let seed = 197;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  c.lineJoin = 'round';
  // Approximate surrounding streets and illustrative surface parking.
  const ring = [
    [516, 448],
    [611, 533],
    [690, 572],
    [933, 452],
    [1059, 390],
    [1198, 451],
    [1317, 400],
    [1369, 287],
    [1407, 231],
  ];
  for (const p of [
    ring,
    [
      [253, 189],
      [1015, 43],
      [1482, 270],
    ],
    [
      [527, -30],
      [580, 316],
      [477, 504],
    ],
    [
      [257, 279],
      [579, 281],
    ],
  ]) {
    line(p, '#f7f7f0', 25);
    line(p, '#c1c9c8', 21);
    c.setLineDash([8, 7]);
    line(p, '#ffffffbb', 1);
    c.setLineDash([]);
  }
  polygon(
    [
      [541, 470],
      [598, 302],
      [594, 186],
      [724, 107],
      [843, 138],
      [933, 108],
      [978, 161],
      [1036, 78],
      [1365, 211],
      [1330, 321],
      [1301, 385],
      [1198, 430],
      [1059, 370],
      [938, 432],
      [689, 550],
    ],
    '#cccfc9',
    '#f8f7f0',
    4,
  );
  function parking(a, b, angle, rows, count) {
    c.save();
    c.translate(a, b);
    c.rotate(angle);
    for (let j = 0; j < rows; j++) {
      const u = j * 45;
      for (let i = 0; i < count; i++) {
        const v = i * 8;
        box(u, v, 29, 0.7, '#f3f3eb');
        if (flat || i === count - 1) continue;
        for (const t of [u + 1, u + 15]) {
          if (rand() > 0.42) continue;
          box(t + 1, v + 2, 12, 6, '#26374944');
          box(
            t,
            v + 1,
            12,
            5.7,
            ['#fffdf5', '#637785', '#9baeb0', '#fff', '#526477'][Math.floor(rand() * 5)],
          );
          box(t + 2, v + 1.6, 7, 4.5, '#475863');
          box(t + 3, v + 1.4, 4, 5, '#d4d9db');
        }
      }
      box(u + 14, 0, 0.7, count * 8, '#f9faf3');
    }
    c.restore();
  }
  parking(937, 257, 0.39, 4, 17);
  parking(1152, 290, 0.37, 4, 11);
  parking(614, 417, 0.28, 4, 10);
  // Pale jointed stone across the retail core.
  polygon(
    [
      [556, 407],
      [583, 300],
      [593, 188],
      [734, 111],
      [838, 143],
      [937, 116],
      [980, 159],
      [1041, 85],
      [1360, 211],
      [1331, 291],
      [1245, 254],
      [1202, 301],
      [1062, 243],
      [1018, 262],
      [935, 245],
      [901, 352],
      [889, 423],
      [807, 463],
      [730, 429],
      [654, 404],
      [603, 420],
    ],
    '#ede6d7',
  );
  c.save();
  c.clip();
  for (let i = 0; i < 1450; i += 8) {
    box(i, 0, 0.33, 550, '#d5d0c6');
    box(0, i, 1450, 0.33, '#d5d0c6');
  }
  c.restore();
  if (!flat) {
    function tree(a, b, r) {
      disc(a + 3, b + 4, r * 1.2, '#30413230');
      disc(a, b, r, '#567563');
      for (let k = 0; k < 13; k++) {
        const dx = (rand() - 0.5) * r * 1.35,
          dy = (rand() - 0.5) * r * 1.3;
        disc(
          a + dx,
          b + dy - 2,
          r * (0.25 + rand() * 0.32),
          dy + dx > 2 ? '#638466' : dy + dx > 0 ? '#86a06c' : '#a1b87a',
        );
      }
    }
    for (const [a, b, u, v] of [
      [604, 168, 717, 106],
      [740, 102, 809, 137],
      [838, 128, 944, 93],
      [1039, 67, 1356, 201],
      [925, 358, 903, 417],
      [595, 419, 793, 470],
      [666, 536, 857, 457],
      [947, 434, 1049, 383],
      [1118, 403, 1197, 433],
      [550, 402, 530, 471],
      [562, 264, 517, 400],
      [1264, 266, 1332, 294],
      [939, 252, 1017, 268],
    ]) {
      const n = Math.hypot(a - u, b - v) / 17;
      for (let i = 0; i < n; i++)
        tree(a + ((u - a) * i) / n + rand() * 5, b + ((v - b) * i) / n + rand() * 4, 4 + rand() * 5);
    }
  }
  const buildings = Object.entries(shells)
    .map(([k, p]) => {
      const X = p.map((q) => q[0]),
        Y = p.map((q) => q[1]);
      const left = Math.min(...X),
        top = Math.min(...Y),
        right = Math.max(...X),
        bottom = Math.max(...Y);
      const anchor = (right - left) * (bottom - top) > 4500;
      return { k: +k, p, left, top, right, bottom, anchor, z: flat ? 0 : anchor ? 14 : 5 + (k % 3) };
    })
    .sort((a, b) => a.bottom - b.bottom);
  if (!flat) {
    c.save();
    c.shadowColor = '#2f302d60';
    c.shadowBlur = 6 * scale * dpr;
    for (const { p, z } of buildings)
      polygon(
        p.map(([a, b]) => [a + z * 0.38, b + z * 0.45]),
        '#746e6144',
      );
    c.restore();
  }
  for (const { k, p, left, top, right, bottom, anchor, z } of buildings) {
    const active = k === selected;
    if (flat) {
      polygon(p, active ? '#ffd385' : anchor ? '#849daf' : '#a8bac4', '#f8fbfc', 1.2);
      continue;
    }
    polygon(p, '#263a46');
    p.forEach(([a, b], i) => {
      const [u, v] = p.at(i - 1);
      const len = Math.hypot(a - u, b - v);
      if (len < 0.1) return;
      c.save();
      c.transform((a - u) / len, (b - v) / len, 0, 1, u, v);
      box(0, -z, len, z, a > u ? '#344756' : '#243645');
      box(0, -z * 0.72, len, z * 0.62, '#936f50');
      for (let j = 0.45; j < len - 1; j += 3.6) {
        const width = Math.min(3, len - j);
        box(j, -z * 0.7, width, z * 0.57, rand() > 0.28 ? '#ffc57e' : '#ef9b4a');
        box(j, -z * 0.68, width, z * 0.21, '#ffe3a7');
        box(j, -z * 0.53, 0.38, z * 0.39, '#ffedbe');
      }
      box(0, -z * 0.8, len, 0.8, '#101f2c');
      box(0, -z * 0.14, len, 0.55, '#4a403d');
      c.restore();
    });
    const roof = p.map(([a, b]) => [a, b - z]);
    polygon(roof, anchor ? '#405363' : '#536779', '#203544', 1.4);
    c.save();
    c.clip();
    const tone = ['#e3ded2', '#c7cfd0', '#e7e4d9', '#b4c0c6', '#dad6ce'][k % 5];
    polygon(roof, active ? '#f6d597' : tone, '#314553', anchor ? 7 : 3);
    c.clip();
    c.save();
    c.translate((left + right) / 2, (top + bottom) / 2 - z);
    c.rotate(left > 960 ? 0.398 : -0.494);
    if (anchor) {
      for (let j = -175; j < 175; j += 3) {
        box(j, -140, 0.55, 280, '#ffffff63');
        box(j + 0.65, -140, 0.4, 280, '#13283a28');
      }
      for (let i = -1; i < 2; i++) {
        const a = i * 46;
        box(a - 17, -19, 38, 16, '#263a4544');
        box(a - 19, -21, 38, 15, '#f9f6ed');
        box(a - 18, -20, 36, 13, '#526b7a');
        for (let j = 0; j < 6; j++) box(a - 17 + j * 6, -19, 5, 10, '#93acb6');
      }
      for (let a = -78; a < 80; a += 26) {
        box(a + 2, 15, 13, 11, '#23384942');
        box(a, 13, 13, 11, '#f6f4eb');
        disc(a + 6, 18, 4, '#8b999f');
        disc(a + 6, 18, 2, '#697984');
      }
    } else {
      // Roof cutaways with display islands and a warm inset perimeter.
      for (let j = -44; j < 44; j += 5) box(-65, j, 130, 0.4, '#57667746');
      if (k % 3 === 0) {
        box(-12, -9, 24, 18, '#f9f6ed');
        box(-11, -8, 22, 16, '#597180');
        for (let j = -10; j < 10; j += 4) box(j, -7, 3, 14, '#a5bfca');
      } else
        for (let j = -18; j < 20; j += 10) {
          box(j - 2, -7, 6, 14, '#24314633');
          box(j - 3, -8, 6, 14, '#f9f1de');
          box(j - 2, -7, 4, 12, '#c49f76');
        }
    }
    c.restore();
    polygon(roof, null, anchor ? '#314658' : '#394e5a', anchor ? 6 : 2.8);
    polygon(roof, null, active ? '#ffad16' : '#f8f4e8', active ? 3 : 0.72);
    c.restore();
  }
  return project;
}
