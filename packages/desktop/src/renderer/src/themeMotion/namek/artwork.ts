import { layer, light, mix, smooth, unit, cycle, fract, type Frame, type Pen } from './timing'
const { abs, max, min } = Math
export type Artwork = ReturnType<typeof makeScene>
// The cutouts and lighting masks use coordinates in the original 1800 × 600 illustrations.
const portrait = new Path2D(
  'M1152 -5 L1094 82 1116 127 Q1073 159 1076 221 Q1098 183 1133 168 Q1110 204 1136 246 Q1138 208 1159 195 L1167 206 1160 211 1171 224 1192 263 1206 268 1224 270 1212 316 1172 342 1158 341 1136 351 1112 371 1078 372 1078 387 1064 402 1055 405 1057 419 1047 427 1048 439 Q1026 464 1039 502 Q1002 541 1011 594 L1002 605 1420 605 1437 556 Q1412 548 1391 528 L1358 560 1397 577 1392 601 1422 607 1568 607 1578 554 1565 526 Q1560 481 1536 450 Q1554 431 1527 402 L1543 365 1540 331 1553 318 1533 308 1519 282 1491 281 1474 274 1479 260 1429 274 1412 263 1398 269 1348 259 1342 237 Q1396 243 1462 202 L1397 204 1494 145 1408 155 1460 107 1496 1 1460 19 1465 -6Z'
)
const fighter = new Path2D(
  'M1059 110 L1050 138 1037 134 1049 146 1045 152 1053 157 1048 161 1035 162 1038 167 1023 175 1036 172 1026 193 1028 208 1024 215 1029 222 1038 216 1035 209 1043 191 1048 197 1038 226 1028 233 1033 234 1025 246 1021 262 1030 257 1025 284 1032 295 1038 288 1037 275 1048 249 1059 232 1053 255 1059 253 1061 265 1060 277 1066 289 1076 290 1072 280 1074 262 1079 259 1073 246 1079 221 1085 217 1079 204 1075 199 1076 173 1068 165 1071 159 1073 149 1080 157 1079 144 1085 150 1072 120 1072 130Z'
)
const hair = new Path2D(
  'M1071 229 L1093 86 1152 -6 1500 -5 1497 147 1436 180 1461 202 1413 240 1343 238 1326 216 1295 207 1316 182 1313 157 1300 149 1280 164 1269 155 1251 164 1240 134 1223 140 1207 159 1214 120 1185 138 1169 170 1156 192 1135 247Z'
)
const rockCuts = [
  'M902 354 Q911 320 945 294 L970 283 Q984 290 966 328 L948 348 Q900 392 902 354Z',
  'M846 553 Q862 505 897 497 L908 492 Q920 506 898 533 Q843 590 846 553Z',
  'M1634 184 L1644 163 1663 149 1693 140 1700 147 1692 171 1673 184 1640 194Z',
  'M1592 409 Q1597 389 1627 384 Q1631 412 1593 419Z',
  'M953 164 Q949 149 974 138 Q984 153 956 168Z',
  'M918 467 Q915 456 936 443 Q949 456 918 468Z',
  'M866 299 Q865 289 881 283 Q885 298 869 305Z',
  'M894 580 Q893 574 910 566 L904 581Z',
  'M1639 523 L1650 508 1669 500 1662 517 1643 532Z',
  'M1590 268 L1591 258 1607 250 1605 262Z',
  'M1653 286 L1662 272 1675 269 1670 283 1656 291Z',
  'M1723 90 L1731 76 1748 70 1742 87 1726 96Z'
].map((p) => new Path2D(p))

const chunks = [
  [939, 327, 49],
  [879, 531, 44],
  [1666, 167, 44],
  [1610, 401, 26],
  [965, 152, 22],
  [929, 456, 19],
  [873, 295, 16],
  [903, 575, 12],
  [1653, 515, 20],
  [1598, 259, 14],
  [1664, 281, 16],
  [1735, 84, 18]
]
const distantRocks = [
  'M910 179 L912 167 922 163 930 155 938 158 941 179 937 189 931 197 919 194Z',
  'M967 313 L966 304 973 300 982 303 987 314 991 325 981 327 973 323Z',
  'M1127 319 L1129 311 1136 304 1142 293 1151 296 1159 313 1176 336 1172 354 1168 363 1150 358 1135 348Z',
  'M1209 216 L1214 208 1225 199 1230 213 1215 224Z',
  'M1212 341 L1213 328 1226 310 1236 306 1238 317 1222 337Z'
].map((p) => new Path2D(p))
const distanceBoxes = [
  [926, 176, 27],
  [978, 313, 19],
  [1153, 328, 39],
  [1220, 212, 18],
  [1226, 324, 23]
]

function splitStones(img: HTMLImageElement, pixels: ImageData, rift: boolean) {
  const cuts = rift ? distantRocks : rockCuts
  const boxes = rift ? distanceBoxes : chunks
  const mask = layer()
  mask.strokeStyle = '#000'
  mask.lineWidth = 12
  mask.lineJoin = 'round'
  cuts.forEach((path) => {
    mask.fill(path)
    mask.stroke(path)
  })
  const cover = mask.getImageData(0, 0, 1800, 600).data
  const color = pixels.data
  // Fill the exposed patches behind the moving rocks once, while the original pixels are available.
  const holes: number[] = []
  for (let y = 0; y < 599; y++) {
    let x = 785
    const offset = y * 7200
    while (x < 1798) {
      if (!cover[offset + x * 4 + 3]) {
        x++
        continue
      }
      const left = x - 1
      while (cover[offset + x * 4 + 3]) x++
      for (let p = left + 1; p < x; p++) {
        const q = offset + p * 4
        holes.push(q)
        const a = (p - left) / (x - left)
        for (let k = 0; k < 3; k++) {
          color[q + k] = mix(color[offset + left * 4 + k], color[offset + x * 4 + k], a)
        }
      }
    }
  }
  for (let iter = 0; iter < 36; iter++) {
    for (let j = 0; j < holes.length; j++) {
      const i = holes[iter % 2 === 0 ? j : holes.length - 1 - j]
      for (let k = i; k < i + 3; k++)
        color[k] = (color[k - 4] + color[k + 4] + color[k + 7200] + color[k - 7200]) * 0.25
    }
  }
  return boxes.map(([x, y, r], i) => {
    const tile = layer(2 * r, 2 * r)
    tile.translate(r - x, r - y)
    tile.clip(cuts[i])
    tile.drawImage(img, 0, 0)
    return { x, y, r, tile: tile.canvas }
  })
}

export function makeScene(img: HTMLImageElement, rift: boolean) {
  const shape = rift ? fighter : portrait
  const ambient = layer(),
    subject = layer(),
    rim = layer(),
    foreground = layer()
  ambient.drawImage(img, 0, 0)
  const pixels = ambient.getImageData(0, 0, 1800, 600)
  const data = pixels.data
  for (let y = 0; y < 600; y++) {
    const top = 1 - y / 600
    const boltX = 1260 + max(0, 385 - y) * 0.255
    for (let x = 380; x < 1800; x++) {
      const pos = (y * 1800 + x) * 4
      const r = data[pos],
        g = data[pos + 1],
        b = data[pos + 2]
      const zone = smooth((x - 380) / 580)

      const warm = unit((r - b - 30) / 80) * unit((g - 143) / 80)
      const ochre = rift ? smooth((y - 327) / 137) * unit((r - g) / 45) : 0
      const shade = (0.27 + top * 0.39) * zone * (1 - ochre * 0.77)
      let R = mix(r, r * 0.23 + 8, shade),
        G = mix(g, g * 0.38 + 31, shade),
        B = mix(b, b * 0.63 + 49, shade)
      if (rift) {
        const radius = abs(x - 1052) + max(0, y - 256) * 0.94
        const halo = smooth((138 - radius) / 46)
        const filament =
          unit((r - 155) / 89) *
          unit((g - 145) / 91) *
          smooth((330 - y) / 100 + 1.35) *
          smooth((x - 1090) / 70) *
          smooth((1510 - x) / 50)
        const wire = smooth((67 - abs(x - boltX)) / 42) * unit((g - 105) / 105) * smooth((505 - y) / 47)
        const cool = max(wire * 0.9, filament * 0.94) * (1 - halo)
        const heat = smooth((y - 268) / 112)
        const filamentGlow = unit((r + g + b - 601) / 137)
        R = mix(R, 76 + heat * 174 + filamentGlow * 47, cool)
        G = mix(G, 124 + heat * 13 + filamentGlow * 45, cool)
        B = mix(B, 77 - heat * 44 + filamentGlow * 12, cool)
        R = mix(R, 45, halo * warm * 0.96)
        G = mix(G, 120, halo * warm * 0.96)
        B = mix(B, 83, halo * warm * 0.96)
      } else {
        const mask = smooth((x - 735) / 100) * unit((g - 168) / 70)
        const staticGlow = mask * max(warm, unit((min(r, b) - 158) / 80))
        const intensity = staticGlow * 0.87
        R = mix(R, 47 + 18 * warm, intensity)
        G = mix(G, 127 + 13 * warm, intensity)
        B = mix(B, 119 - 16 * warm, intensity)
      }
      data[pos] = R
      data[pos + 1] = G
      data[pos + 2] = B
    }
  }
  const stones = splitStones(img, pixels, rift)
  ambient.putImageData(pixels, 0, 0)
  subject.save()
  subject.clip(shape)
  subject.drawImage(img, 0, 0)
  subject.restore()
  rim.save()
  rim.clip(shape)
  rim.strokeStyle = '#ffc84b'
  rim.shadowColor = '#ffb124'
  rim.shadowBlur = rift ? 10 : 28
  rim.lineWidth = rift ? 4 : 10
  rim.stroke(shape)
  rim.restore()
  if (rift) {
    foreground.save()
    foreground.clip(
      new Path2D(
        'M644 604 L742 476 795 454 825 409 950 402 993 394 1038 351 1047 350 1038 389 1127 391 1222 364 1256 356 1285 383 1339 354 1413 323 1630 341 1800 298 1800 610Z'
      )
    )
    foreground.drawImage(ambient.canvas, 0, 0)
    foreground.restore()
  }
  return {
    rift,
    shape,
    ambient: ambient.canvas,
    subject: subject.canvas,
    stones,
    rim: rim.canvas,
    foreground: foreground.canvas
  }
}

export function lightSubject(c: Pen, art: Artwork, f: Frame) {
  const { t, power, charge, flash } = f
  const { shape, subject, rift } = art
  c.drawImage(subject, 0, 0)
  c.save()
  c.globalCompositeOperation = 'screen'
  c.globalAlpha = unit(0.31 + charge * 0.33 + flash * 0.58)
  c.drawImage(art.rim, 0, 0)
  c.restore()
  c.save()
  c.clip(shape)
  if (rift) {
    light(c, 1040, 125, 55, 56, '255,218,67', 0.1 + 0.45 * power)
    light(c, 1097, 190, 65, 142, '155,216,255', flash * 0.8)
  } else {
    light(c, 1015, 382, 225, 210, '255,158,15', 0.14 + 0.3 * power)
    light(c, 1598, 370, 139, 315, '255,175,22', 0.15 + 0.26 * power)
    light(c, 1107, 249, 190, 264, '95,205,255', flash * 0.66)
    light(c, 1471, 280, 275, 142, '78,186,255', flash * 0.41)
    light(c, 1272, 558, 343, 75, '255,161,52', charge * 0.23)
    c.save()
    c.clip(hair)
    c.globalCompositeOperation = 'screen'
    for (let j = 0; j < 3; j++) {
      const a = fract((t / cycle) * 5 + j * 0.333)
      const x = 1140 + a * 345,
        y = 248 - a * 360
      const g = c.createLinearGradient(x - 35, y + 42, x + 35, y - 42)
      g.addColorStop(0, 'rgba(255,206,42,0)')
      g.addColorStop(0.56, 'rgba(255,249,176,' + (0.13 + power * 0.19) + ')')
      g.addColorStop(0.67, 'rgba(255,255,236,' + (0.24 + power * 0.4) + ')')
      g.addColorStop(0.74, 'rgba(255,239,135,.08)')
      g.addColorStop(1, 'rgba(255,206,42,0)')
      c.fillStyle = g
      c.fillRect(1050, 0, 490, 254)
    }
    c.restore()
    light(c, 1196, 168, 38, 19, '0,236,248', charge * 0.76)
    c.save()
    c.translate(1196, 168)
    c.rotate(-0.55)
    light(c, 0, 0, 67, 5, '108,250,255', flash)
    light(c, 0, 0, 12, 9, '220,254,255', flash * 0.68)
    c.restore()
  }
  c.restore()
}
