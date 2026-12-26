import { unit, light, rand, age, smooth, type Frame, type Pen } from './timing'

const { sin, cos, PI, pow, min, max, floor, exp, sqrt } = Math
interface Branch {
  outline: Path2D
  spine: Path2D
  width: number
  level: number
}
export const ground = [
  [1290, -12],
  [1305, 8],
  [1372, 33],
  [1358, 64],
  [1345, 85],
  [1327, 126],
  [1303, 155],
  [1299, 186],
  [1315, 227],
  [1298, 259],
  [1284, 290],
  [1268, 313],
  [1256, 353],
  [1264, 394],
  [1261, 421],
  [1266, 452],
  [1248, 499]
]
const leftArc = [
  [621, 618],
  [751, 508],
  [828, 499],
  [897, 420],
  [982, 407],
  [951, 384],
  [1043, 309],
  [1006, 292],
  [1137, 216]
]
const rightArc = [
  [1747, -25],
  [1686, 71],
  [1615, 92],
  [1630, 109],
  [1542, 160],
  [1523, 211],
  [1434, 253],
  [1440, 267],
  [1323, 326]
]
const flashes = [
  [
    leftArc,
    rightArc,
    [
      [1515, 309],
      [1591, 286],
      [1575, 322],
      [1667, 300],
      [1685, 355],
      [1772, 326],
      [1835, 341]
    ]
  ],
  [
    [
      [1167, 311],
      [1097, 349],
      [1104, 372],
      [986, 418],
      [1006, 437],
      [922, 501],
      [910, 550],
      [799, 618]
    ],
    [
      [1431, 224],
      [1480, 207],
      [1478, 174],
      [1539, 167],
      [1552, 121],
      [1591, 111]
    ]
  ],
  [
    [
      [795, -8],
      [847, 84],
      [837, 124],
      [934, 190],
      [898, 208],
      [964, 232],
      [1029, 338],
      [984, 333],
      [1041, 424]
    ],
    [
      [1465, 269],
      [1556, 248],
      [1601, 189],
      [1636, 197],
      [1718, 78],
      [1739, 92],
      [1799, 29]
    ],
    [
      [1581, 614],
      [1587, 548],
      [1543, 536],
      [1562, 487],
      [1514, 441],
      [1519, 422],
      [1464, 391]
    ]
  ],
  [
    [
      [1349, 541],
      [1442, 506],
      [1417, 499],
      [1537, 457],
      [1540, 424],
      [1582, 399],
      [1571, 388],
      [1723, 287]
    ],
    [
      [1005, 245],
      [1055, 177],
      [1024, 175],
      [1086, 105],
      [1084, 52]
    ]
  ]
]
const riftArcs = [
  [
    ground,
    [
      [1366, 33],
      [1392, 24],
      [1420, 48],
      [1435, 52],
      [1432, 79],
      [1461, 103]
    ],
    [
      [1327, 126],
      [1268, 155],
      [1253, 134],
      [1201, 152],
      [1162, 143],
      [1093, 182]
    ]
  ],
  [
    [
      [1004, 249],
      [962, 219],
      [975, 208],
      [919, 170],
      [915, 148],
      [832, 121]
    ],
    [
      [1100, 157],
      [1141, 102],
      [1128, 99],
      [1165, 31],
      [1152, -14]
    ]
  ],
  [
    [
      [1488, -16],
      [1439, 65],
      [1468, 65],
      [1361, 164],
      [1329, 141],
      [1342, 209],
      [1258, 289],
      [1275, 318],
      [1257, 399]
    ],
    [
      [1331, 151],
      [1267, 114],
      [1246, 134],
      [1176, 119],
      [1161, 151],
      [1090, 186]
    ],
    [
      [1259, 289],
      [1223, 282],
      [1163, 341],
      [1106, 349],
      [1054, 400]
    ]
  ],
  [
    [
      [1066, 265],
      [1127, 246],
      [1122, 213],
      [1215, 224],
      [1231, 181],
      [1266, 180]
    ],
    [
      [1088, 146],
      [979, 111],
      [987, 91],
      [923, 55]
    ]
  ]
]
const cloudFork = [
  [1345, 84],
  [1305, 80],
  [1270, 112],
  [1245, 102],
  [1192, 122],
  [1163, 111],
  [1116, 125]
]
// Each of the fixed strike paths has a leader and a return stroke with different branches.
const twigCache = new Map<number, Branch[]>()

function fracture(path: number[][], seed: number, amp: number, depth: number) {
  let n = seed
  const line = [path[0]]
  function split(a: number[], b: number[], d: number) {
    const dx = b[0] - a[0],
      dy = b[1] - a[1],
      len = sqrt(dx * dx + dy * dy)
    if (d === 0 || len < 9) {
      line.push(b)
      return
    }
    const f = 0.31 + 0.38 * rand(n++)
    const r = (rand(n++) - 0.5) * amp * (d === 1 ? 0.95 : 0.68)
    const m = [a[0] + dx * f - dy * r, a[1] + dy * f + dx * r]
    split(a, m, d - 1)
    split(m, b, d - 1)
  }
  for (let j = 1; j < path.length; j++) split(path[j - 1], path[j], depth)
  return line
}

export function lightningPath(
  points: number[][],
  seed: number,
  thickness: number,
  roughness: number,
  branchCount: number
) {
  const list: Branch[] = []
  function drawTwig(nodes: number[][], width: number, grain: number, branches: number, level: number) {
    const line = fracture(nodes, grain, roughness, level === 0 ? 4 : 3)
    const outline = new Path2D(),
      spine = new Path2D()
    const back = []
    for (let i = 0; i < line.length; i++) {
      const p = line[i],
        prev = line[max(0, i - 1)],
        next = line[min(i + 1, line.length - 1)]
      const dx = next[0] - prev[0],
        dy = next[1] - prev[1]
      const progress = i / (line.length - 1)
      const taper = level === 0 ? 0.045 + pow(sin(PI * progress), 0.73) : pow(1 - progress, 0.74)
      const radius = (width * taper * (0.16 + 0.62 * rand(grain + 101 + i))) / max(1, sqrt(dx * dx + dy * dy))
      const ox = -dy * radius,
        oy = dx * radius
      if (!i) {
        outline.moveTo(p[0] + ox, p[1] + oy)
        spine.moveTo(p[0], p[1])
      } else {
        outline.lineTo(p[0] + ox, p[1] + oy)
        spine.lineTo(p[0], p[1])
      }
      back.push([p[0] - ox, p[1] - oy])
    }
    for (const v of back.reverse()) outline.lineTo(v[0], v[1])
    outline.closePath()
    list.push({ outline, spine, width, level })
    for (let j = 0; j < branches; j++) {
      const key = grain + j * 31 + 200
      const n = 1 + floor((0.1 + 0.75 * rand(key)) * (line.length - 2))
      const start = line[n],
        q = line[max(n - 3, 0)]
      const theta =
        Math.atan2(start[1] - q[1], start[0] - q[0]) + (j % 2 === 0 ? 1 : -1) * (0.48 + rand(key + 1) * 0.76)
      const distance = (0.63 + rand(key + 2) * 0.86) * (level ? 42 : 129)
      const points = [start]
      let x = start[0],
        y = start[1]
      for (let k = 1; k <= 4; k++) {
        const angle = theta + 1.57 * (rand(key + 10 + k) - 0.5)
        x += distance * 0.25 * cos(angle)
        y += distance * 0.25 * sin(angle)
        points.push([x, y])
      }
      drawTwig(points, width * (0.23 + rand(key + 11) * 0.21), key + 77, j === 0 && level === 0 ? 2 : 0, level + 1)
    }
  }
  drawTwig(points, thickness, seed, branchCount, 0)
  return list
}

export function bolt(
  c: Pen,
  path: number[][],
  seed: number,
  width: number,
  opacity: number,
  amber = false,
  branches = 3,
  roughness = 0.53
) {
  const amount = unit(opacity)
  if (amount < 0.016) return
  let bolts = twigCache.get(seed)
  if (!bolts) {
    bolts = lightningPath(path, seed, width, roughness, branches)
    twigCache.set(seed, bolts)
  }
  c.save()
  const scale = c.canvas.height / 600
  c.lineJoin = 'round'
  c.lineCap = 'round'
  for (const item of bolts) {
    const { spine, outline, width: w, level } = item
    if (!level) {
      c.globalAlpha = amount * 0.78
      c.lineWidth = w * 0.66
      c.strokeStyle = amber ? '#ff9f00' : '#328eff'
      c.shadowColor = amber ? '#ff7800' : '#016aff'
      c.shadowBlur = w * 2.4 * scale
      c.stroke(outline)
      c.shadowBlur = w * 1.21 * scale
      c.stroke(outline)
      c.shadowBlur = 0
    }
    c.globalAlpha = amount * (level ? 0.7 : 0.75)
    c.lineWidth = w * (level ? 0.73 : 0.44)
    c.strokeStyle = amber ? '#ffba19' : '#4bd1ff'
    c.stroke(outline)
    c.lineWidth = w * 0.25
    c.globalAlpha = amount
    c.strokeStyle = amber ? '#fffb91' : '#83f8ff'
    c.stroke(outline)
    c.fillStyle = '#fff'
    c.fill(outline)
    c.strokeStyle = '#fff'
    c.lineWidth = level ? 0.75 : w * 0.17
    c.stroke(spine)
  }
  c.restore()
}

export function flare(c: Pen, x: number, y: number, v: number, cold = true) {
  if (v < 0.025) return
  const color = cold ? '93,200,255' : '255,183,50'
  light(c, x, y, 81, 81, color, v)
  light(c, x, y, 150, 8, color, v)
  c.save()
  c.translate(x, y)
  c.rotate(-0.18)
  c.scale(v, v)
  c.fillStyle = '#fffee8'
  c.fill(new Path2D('M-69 0 L-6 -3 0 -29 2 -4 75 0 6 3 0 38 -3 4Z'))
  c.restore()
}

export function discharge(c: Pen, f: Frame, rift: boolean) {
  for (const { d, i, strength } of f.strikes) {
    const strokes = (rift ? riftArcs : flashes)[i]
    for (let j = 0; j < strokes.length; j++) {
      const a = d - j * 0.066
      if (a < -0.1 || a > 0.7) continue
      const hot = rift && i % 2 === 0
      const channel = (rift ? 10000 : 0) + i * 1000 + j * 81
      const pale =
        a < 0 ? 0.28 * smooth(1 + a * 10) : min(1, 1.48 * exp(-a * 4.7) + 0.35 * exp(-((a - 0.185) ** 2) / 0.0019))
      const energy = pale * (0.44 + 0.64 * strength)
      const width = j === 0 ? (rift ? (hot ? 9 : 4.7) : 9.1) : rift ? 3.6 : 6
      const path = strokes[j]
      bolt(c, path, channel + 1, width, energy, hot, j === 0 ? 6 : 3, hot ? 0.4 : 0.66)
      const after =
        a < 0.105 ? 0 : 0.9 * exp(-((a - 0.205) ** 2) / 0.0034) + 0.52 * exp(-((a - 0.35) ** 2) / 0.0014)
      if (after > 0.03) {
        bolt(c, path, channel + 2, width * 0.63, after, hot, 2, 0.81)
      }
      const [x, y] = path[floor(path.length * 0.54)]
      light(c, x, y, 139, 134, hot ? '255,166,24' : '42,156,255', energy * 0.71)
      flare(c, x, y, unit(energy) * (hot ? 0.38 : 0.69), !hot)
      if (rift && !j && hot) {
        bolt(c, cloudFork, channel + 3, 3, energy * 0.85, true, 3, 0.43)
        light(c, 1261, 389, 244, 142, '255,152,4', energy)
        flare(c, 1261, 389, unit(energy) * 0.89, false)
      }
    }
  }
}

export function crawl(c: Pen, f: Frame, rift: boolean) {
  if (!f.full) return
  const { t } = f
  const little = [
    [
      [861, 301],
      [910, 368],
      [892, 346],
      [939, 356],
      [963, 402],
      [1057, 449]
    ],
    [
      [1492, 104],
      [1532, 95],
      [1551, 127],
      [1598, 98],
      [1601, 48],
      [1660, 24]
    ],
    [
      [1541, 526],
      [1575, 479],
      [1616, 463],
      [1612, 420],
      [1658, 393],
      [1695, 330]
    ],
    [
      [909, 184],
      [952, 154],
      [945, 134],
      [1007, 147],
      [991, 91],
      [1068, 10]
    ]
  ]
  c.save()
  if (rift) {
    c.translate(1053, 176)
    c.scale(0.32, 0.47)
    c.translate(-1280, -279)
  }
  for (let i = 0; i < 8; i++) {
    const d = age(t, 0.2 + 0.89 * i)
    if (d < 0 || d > 0.34) continue
    const amount = sin((PI * d) / 0.34) ** 1.16
    bolt(
      c,
      little[(i * 3) % 4],
      30000 + i * 2 + (d > 0.187 ? 1 : 0),
      rift ? 6 : 4.2,
      amount * 0.93,
      false,
      2,
      0.68
    )
  }
  c.restore()
}
