import './valley.css'

type Lock = [width: number, lift: number, x: number, y: number, cx: number, cy: number, dx: number, dy: number, tipX: number, tipY: number]

// The curves share the cover's 2172 × 724 coordinate system. Only the free end follows the wind.
const rift: Lock[] = [
  [19, 47, 395, 98, 308, 88, 163, 194, -52, 218],
  [13, 58, 338, 136, 253, 161, 113, 251, -38, 229],
  [11, 33, 338, 159, 262, 241, 93, 279, 21, 335],
  [10, 34, 466, 119, 437, 309, 337, 344, 277, 453],
  [5, 44, 449, 183, 418, 322, 280, 366, 265, 440],
  [8, 36, 463, 137, 424, 303, 489, 354, 352, 493],
  [8, 25, 576, 116, 652, 210, 682, 386, 580, 443],
  [3, 27, 599, 156, 615, 226, 690, 368, 604, 409],
  [20, 41, 1716, 93, 1613, 59, 1506, 120, 1421, 210],
  [7, 38, 1663, 90, 1534, 76, 1524, 147, 1424, 172],
  [21, 39, 1660, 98, 1580, 150, 1501, 177, 1486, 368],
  [13, 41, 1621, 157, 1533, 277, 1522, 360, 1441, 465],
  [20, 51, 1604, 258, 1549, 348, 1583, 431, 1499, 576],
  [6, 44, 1572, 319, 1546, 401, 1539, 496, 1466, 538],
  [9, 34, 1622, 320, 1610, 400, 1573, 565, 1537, 595],
  [8, 28, 1701, 112, 1768, 265, 1833, 377, 1719, 513],
  [17, 45, 1793, 86, 1873, 153, 2068, 154, 2192, 139],
  [23, 52, 1833, 116, 1937, 149, 2039, 227, 2199, 199]
]

const reunion: Lock[] = [
  [44, 72, 246, 172, 164, 223, 122, 46, -60, 88],
  [34, 81, 245, 186, 162, 297, 109, 152, -69, 209],
  [26, 20, 374, 94, 287, 97, 256, 93, 169, 50],
  [18, 16, 390, 98, 316, 92, 246, 151, 186, 130],
  [13, 22, 404, 114, 364, 127, 242, 183, 186, 160],
  [15, 15, 514, 108, 477, 113, 433, 146, 370, 167],
  [12, 14, 593, 125, 637, 118, 642, 102, 673, 64],
  [15, 15, 602, 161, 641, 176, 666, 146, 701, 168],
  [9, 15, 572, 128, 632, 215, 644, 239, 664, 280],
  [27, 45, 1590, 91, 1651, 33, 1736, 41, 1825, -49],
  [26, 39, 1716, 123, 1847, 110, 1994, 42, 2096, 10],
  [33, 55, 1718, 130, 1869, 96, 1970, 150, 2167, 52],
  [19, 41, 1830, 128, 1916, 141, 2024, 221, 2172, 141],
  [12, 28, 1579, 109, 1491, 186, 1515, 319, 1586, 403],
  [6, 34, 1553, 136, 1480, 281, 1599, 380, 1542, 478],
  [15, 37, 1557, 150, 1513, 247, 1601, 382, 1571, 525],
  [12, 31, 1557, 147, 1592, 202, 1606, 423, 1621, 516],
  [10, 22, 1667, 151, 1742, 209, 1733, 360, 1804, 469]
]

function strand([width, lift, x, y, cx, cy, dx, dy, tipX, tipY]: Lock, gust: number): string {
  const horizontal = Math.abs(tipX - x) > Math.abs(tipY - y)
  const offsetX = horizontal ? 0 : lift * gust
  const offsetY = horizontal ? -lift * gust : 0
  const wx = horizontal ? 0 : width
  const wy = horizontal ? width : 0
  const endX = dx + offsetX * 0.65
  const endY = dy + offsetY * 0.65
  const outer = `C${cx - wx} ${cy - wy} ${endX - wx / 2} ${endY - wy / 2} ${tipX + offsetX} ${tipY + offsetY}`
  const inner = `C${endX + wx / 2} ${endY + wy / 2} ${cx + wx} ${cy + wy} ${x} ${y}`
  return `path("M${x} ${y} ${outer} ${inner} Z")`
}

export function valleyCover(night: boolean): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(ns, 'svg')
  svg.setAttribute('viewBox', '0 0 2172 724')
  svg.classList.add('am-valley')
  const locks = night ? reunion : rift
  for (const [index, lock] of locks.entries()) {
    const hair = document.createElementNS(ns, 'path')
    const left = lock[2] < 1086
    const gold = night && left && index >= 2
    const fill = night ? (left ? '#251927' : '#131632') : (left ? '#30241e' : '#24232a')
    hair.classList.add('am-strand')
    hair.setAttribute('fill', gold ? '#f6bc4c' : fill)
    hair.setAttribute('stroke', gold ? '#ffdc86' : night ? '#57558a' : '#806d5e')
    hair.style.setProperty('--rest', strand(lock, -0.46))
    hair.style.setProperty('--gust', strand(lock, 0.91))
    hair.style.animationDuration = (gold ? 1.15 : night ? 1.9 : 2.8) + index % 4 * 0.15 + 's'
    hair.style.animationDelay = -index * 0.32 + 's'
    svg.append(hair)
  }
  const water = document.createElementNS(ns, 'path')
  water.classList.add('am-cascade')
  water.setAttribute('d', night
    ? 'M1066 577q8 14 6 87M1082 577q5 12 5 95M1104 577q-7 10-7 81M1121 577q-9 14-8 93'
    : 'M1083 605q6 15 7 59M1098 605v65M1110 605q-3 14-4 57M1123 605q-6 10-6 62')
  svg.append(water)
  if (night) {
    const lightning = document.createElementNS(ns, 'path')
    lightning.classList.add('am-bolt')
    lightning.setAttribute('d', 'M2172 44l-96 99 16 6-95 43 4 8-109 81M2172 316l-63 121-30-1-40 98-23-2-57 71-135 42-100-79-35 3-81-44')
    svg.append(lightning)
  }
  return svg
}
