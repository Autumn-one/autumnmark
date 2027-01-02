// This Unicode 16 BMP mapping is part of the file format. Changes require a new URL scheme.
// ASCII, separators, controls, unassigned code points and potential NFC composition tails
// are excluded. Every digit occupies one UTF-16 code unit.
const ranges = `
a1-ac ae-2ff 305 30d-30e 310 312 33d-33f 346 34a-34c 350-352 357 35b 363-373 375-377 37a-37d
37f 384-386 388-38a 38c 38e-3a1 3a3-52f 531-556 559-58a 58d-58f 592-595 597-599 59c-5a1 5a8-5a9
5ab-5ac 5af 5be 5c0 5c3-5c4 5c6 5d0-5ea 5ef-5f4 606-617 61b 61d-64a 657-65b 65d-65e 660-66f
671-6dc 6de-6e2 6e4-6e9 6eb-6ec 6ee-70d 710 712-730 732-733 735-736 73a 73d 73f-741 743 745 747
749-74a 74d-7b1 7c0-7f1 7f3-7fa 7fe-82d 830-83e 840-858 85e 860-86a 870-88e 897-898 89c-8ce
8d4-8e1 8e4-8e5 8e7-8e8 8ea-8ec 8f3-8f5 8f7-8f8 8fb-93b 93d-94c 94e-951 953-957 960-983 985-98c
98f-990 993-9a8 9aa-9b0 9b2 9b6-9b9 9bd 9bf-9c4 9c7-9c8 9cb-9cc 9ce 9e0-9e3 9e6-9fe a01-a03
a05-a0a a0f-a10 a13-a28 a2a-a30 a32 a35 a38-a39 a3e-a42 a47-a48 a4b-a4c a51 a5c a66-a76 a81-a83
a85-a8d a8f-a91 a93-aa8 aaa-ab0 ab2-ab3 ab5-ab9 abd-ac5 ac7-ac9 acb-acc ad0 ae0-ae3 ae6-af1
af9-aff b01-b03 b05-b0c b0f-b10 b13-b28 b2a-b30 b32-b33 b35-b39 b3d b3f-b44 b47-b48 b4b-b4c b55
b5f-b63 b66-b77 b82-b83 b85-b8a b8e-b90 b92-b95 b99-b9a b9c b9e-b9f ba3-ba4 ba8-baa bae-bb9
bbf-bc2 bc6-bc8 bca-bcc bd0 be6-bfa c00-c0c c0e-c10 c12-c28 c2a-c39 c3d-c44 c46-c48 c4a-c4c
c58-c5a c5d c60-c63 c66-c6f c77-c8c c8e-c90 c92-ca8 caa-cb3 cb5-cb9 cbd-cc1 cc3-cc4 cc6-cc8
cca-ccc cdd-cde ce0-ce3 ce6-cef cf1-cf3 d00-d0c d0e-d10 d12-d3a d3d d3f-d44 d46-d48 d4a-d4c
d4e-d4f d54-d56 d58-d63 d66-d7f d81-d83 d85-d96 d9a-db1 db3-dbb dbd dc0-dc6 dd0-dd4 dd6 dd8-dde
de6-def df2-df4 e01-e37 e3f-e47 e4c-e5b e81-e82 e84 e86-e8a e8c-ea3 ea5 ea7-eb7 ebb-ebd ec0-ec4
ec6 ecc-ece ed0-ed9 edc-edf f00-f17 f1a-f34 f36 f38 f3a-f42 f44-f47 f49-f4c f4e-f51 f53-f56
f58-f5b f5d-f68 f6a-f6c f77 f79 f7e-f7f f82-f83 f85-f92 f94-f97 f99-f9c f9e-fa1 fa3-fa6 fa8-fab
fad-fb8 fba-fbc fbe-fc5 fc7-fcc fce-fda 1000-102d 102f-1036 1038 103b-108c 108e-10c5 10c7 10cd
10d0-115e 1176-11a7 11c3-1248 124a-124d 1250-1256 1258 125a-125d 1260-1288 128a-128d 1290-12b0
12b2-12b5 12b8-12be 12c0 12c2-12c5 12c8-12d6 12d8-1310 1312-1315 1318-135a 135d-137c 1380-1399
13a0-13f5 13f8-13fd 1400-167f 1681-169c 16a0-16f8 1700-1713 171f-1733 1735-1736 1740-1753
1760-176c 176e-1770 1772-1773 1780-17b3 17b6-17d1 17d3-17dd 17e0-17e9 17f0-17f9 1800-180a
1810-1819 1820-1878 1880-18a8 18aa 18b0-18f5 1900-191e 1920-192b 1930-1938 193a 1940 1944-196d
1970-1974 1980-19ab 19b0-19c9 19d0-19da 19de-1a17 1a19-1a1b 1a1e-1a5e 1a61-1a7c 1a80-1a89
1a90-1a99 1aa0-1aad 1ab0-1ab4 1abb-1abc 1abe 1ac1-1ac2 1ac5-1ac9 1acb-1ace 1b00-1b33 1b36-1b43
1b45-1b4c 1b4e-1b6b 1b6d-1ba9 1bac-1be5 1be7-1bf1 1bfc-1c36 1c3b-1c49 1c4d-1c8a 1c90-1cba
1cbd-1cc7 1cd0-1cd3 1cda-1cdb 1ce0-1ce1 1ce9-1cec 1cee-1cfa 1d00-1dc1 1dc3-1dc9 1dcb-1dcc
1dd1-1df5 1dfb 1dfe 1e00-1f15 1f18-1f1d 1f20-1f45 1f48-1f4d 1f50-1f57 1f59 1f5b 1f5d 1f5f-1f70
1f72 1f74 1f76 1f78 1f7a 1f7c 1f80-1fb4 1fb6-1fba 1fbc-1fbd 1fbf-1fc4 1fc6-1fc8 1fca 1fcc-1fd2
1fd6-1fda 1fdd-1fe2 1fe4-1fea 1fec-1fed 1ff2-1ff4 1ff6-1ff8 1ffa 1ffc 1ffe 2010-2027 2030-205e
2070-2071 2074-208e 2090-209c 20a0-20c0 20d0-20d1 20d4-20d7 20db-20e4 20e7 20e9 20f0 2100-2125
2127-2129 212c-218b 2190-2328 232b-2429 2440-244a 2460-2adb 2add-2b73 2b76-2b95 2b97-2cf3
2cf9-2d25 2d27 2d2d 2d30-2d67 2d6f-2d70 2d80-2d96 2da0-2da6 2da8-2dae 2db0-2db6 2db8-2dbe
2dc0-2dc6 2dc8-2dce 2dd0-2dd6 2dd8-2dde 2de0-2e5d 2e80-2e99 2e9b-2ef3 2f00-2fd5 2ff0-2fff
3001-3029 3030-303f 3041-3096 309b-30ff 3105-312f 3131-3163 3165-318e 3190-31e5 31ef-321e
3220-a48c a490-a4c6 a4d0-a62b a640-a6f7 a700-a7cd a7d0-a7d1 a7d3 a7d5-a7dc a7f2-a805 a807-a82b
a830-a839 a840-a877 a880-a8c3 a8c5 a8ce-a8d9 a8e0-a92a a92e-a952 a95f-a97c a980-a9b2 a9b4-a9bf
a9c1-a9cd a9cf-a9d9 a9de-a9fe aa00-aa36 aa40-aa4d aa50-aa59 aa5c-aab3 aab5-aac2 aadb-aaf5
ab01-ab06 ab09-ab0e ab11-ab16 ab20-ab26 ab28-ab2e ab30-ab6b ab70-abec abf0-abf9 ac00-d7a3
d7b0-d7c6 d7cb-d7fb e000-f8ff fa0e-fa0f fa11 fa13-fa14 fa1f fa21 fa23-fa24 fa27-fa29 fb00-fb06
fb13-fb17 fb20-fb29 fb4f-fbc2 fbd3-fd8f fd92-fdc7 fdcf fdf0-fdff fe10-fe19 fe20-fe26 fe2e-fe52
fe54-fe66 fe68-fe6b fe70-fe74 fe76-fefc ff01-ff9f ffa1-ffbe ffc2-ffc7 ffca-ffcf ffd2-ffd7
ffda-ffdc ffe0-ffe6 ffe8-ffee
`

const radix = 60_850
const blockBits = 143
const blockDigits = 9
const invalid = 0xffff
const symbols = new Uint16Array(radix)
const indices = new Uint16Array(65_536).fill(invalid)
let count = 0
for (const range of ranges.trim().split(/\s+/)) {
  const [first, last = first] = range.split('-').map(value => parseInt(value, 16))
  for (let code = first; code <= last; code++) {
    indices[code] = count
    symbols[count] = code
    count++
  }
}
if (count !== radix) throw new Error('Incomplete compact image alphabet')

function digits(bits: number): number {
  return Math.ceil(bits * blockDigits / blockBits)
}

export function encodedLength(byteLength: number) {
  return 1 + digits(byteLength * 8)
}

// Nine base-60850 digits hold 143 bits. Both directions keep the least significant digit first.
export function encodeRecord(bytes: Buffer, tag: number): string {
  const totalBits = bytes.length * 8
  const encoded = Buffer.allocUnsafe(encodedLength(bytes.length) * 2)
  // The digit count can describe two consecutive byte lengths. One parity bit disambiguates them.
  encoded.writeUInt16LE(symbols[tag * 2 + (bytes.length & 1)])
  const work = new Uint16Array(blockDigits)
  let read = 0
  let written = 2
  let bits = 0
  let buffered = 0
  for (let remaining = totalBits; remaining > 0; remaining -= blockBits) {
    const length = Math.min(remaining, blockBits)
    const size = length === blockBits ? blockDigits : digits(length)
    let width = length - 16 * (size - 1)
    for (let i = 0; i < size; i++) {
      while (buffered < width) {
        bits = (bits << 8) | bytes[read]
        buffered += 8
        read++
      }
      buffered -= width
      let carry = (bits >>> buffered) & ((1 << width) - 1)
      for (let j = 0; j < i; j++) {
        const value = ((work[j] << 16) | carry) >>> 0
        carry = (value / radix) >>> 0
        work[j] = value - carry * radix
      }
      work[i] = carry
      width = 16
    }
    for (let i = size - 1; i >= 0; i--) {
      const code = symbols[work[i]]
      encoded[written] = code
      encoded[written + 1] = code >>> 8
      written += 2
    }
  }
  return encoded.toString('utf16le')
}

export function recordTag(header: string, tagCount: number) {
  const index = indices[header.charCodeAt(0)]
  if (index === undefined || index >= tagCount * 2) throw new Error('Invalid compact image tag')
  return index >>> 1
}

export function decodeRecord(text: string, tagCount: number, maxLength: number) {
  return readRecord(text, tagCount, maxLength, maxLength)
}

/** A bounded prefix suffices to read size fields. The last digit group still uses the full record's parity. */
export function readRecord(text: string, tagCount: number, maxLength: number, prefixBytes: number) {
  const header = indices[text.charCodeAt(0)]
  if (text.length < 2 || header >= tagCount * 2) throw new Error('Invalid compact image tag')
  const chars = text.length - 1
  let byteLength = Math.floor(chars * blockBits / (blockDigits * 8))
  if ((byteLength & 1) !== (header & 1)) byteLength--
  if (byteLength < 1 || byteLength > maxLength || digits(byteLength * 8) !== chars) {
    throw new Error('Invalid compact image length')
  }
  const bytes = Buffer.allocUnsafe(Math.min(prefixBytes, byteLength))
  const work = new Uint16Array(blockDigits)
  let read = 1
  let written = 0
  let bits = 0
  let buffered = 0
  for (let remaining = byteLength * 8; remaining > 0 && written < bytes.length; remaining -= blockBits) {
    const length = Math.min(remaining, blockBits)
    const size = length === blockBits ? blockDigits : digits(length)
    for (let i = 0; i < size; i++) {
      const digit = indices[text.charCodeAt(read)]
      if (digit === invalid) throw new Error('Invalid compact image character')
      let carry = digit
      for (let j = 0; j < i; j++) {
        const value = work[j] * radix + carry
        work[j] = value & 0xffff
        carry = value >>> 16
      }
      work[i] = carry
      read++
    }
    let width = length - 16 * (size - 1)
    if (work[size - 1] >= (1 << width)) throw new Error('Invalid compact image digit group')
    for (let i = size - 1; i >= 0; i--) {
      bits = (bits << width) | work[i]
      buffered += width
      while (buffered >= 8 && written < bytes.length) {
        buffered -= 8
        bytes[written] = bits >>> buffered
        written++
      }
      width = 16
    }
  }
  return { bytes, tag: header >>> 1, byteLength }
}
