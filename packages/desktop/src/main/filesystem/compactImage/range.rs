#![no_std]

use core::slice;

#[panic_handler]
fn panic(_: &core::panic::PanicInfo) -> ! {
    core::arch::wasm32::unreachable()
}

// Frequencies never exceed 1024, and the largest combined denominator is 1024 + 32.
// Rounding the reciprocal up adds less than 4096*1056/2^33, below one step (1/1056)
// even for the largest numerator. The integer floor must match the original codec.
const fn reciprocals() -> [u32; 1057] {
    let mut table = [0; 1057];
    let mut d = 32;
    while d <= 1056 {
        table[d] = (1u64 << 33).div_ceil(d as u64) as u32;
        d += 1;
    }
    table
}

static INVERSE: [u32; 1057] = reciprocals();
const INVALID: i32 = -1;
const TRUNCATED: i32 = -2;

// Specialize the four loops at compile time, keeping a single definition of the wire format.
#[inline(always)]
fn code<const DECODE: bool, const N: usize>(
    input: &[u8],
    output: &mut [u8],
    counts: &mut [u32],
    contexts: [u32; N],
    prior: u32,
    cap: u32,
) -> i32 {
    let (mut low, mut high, mut history) = (0u32, u32::MAX, 0u32);
    let mut cursor = if DECODE { 4 } else { 0 };
    let mut value = if DECODE {
        u32::from_be_bytes(input[..4].try_into().unwrap())
    } else {
        0
    };
    let length = if DECODE { output.len() } else { input.len() };
    for pos in 0..length {
        let mut octet = if DECODE { 0 } else { input[pos] };
        for shift in 0..8 {
            let keys = contexts.map(|flag| (flag | (history & (flag - 1))) as usize);
            let mut probability = 2048;
            for key in keys {
                let pair = counts[key];
                let ones = pair >> 16;
                let d = (pair & 65535) + ones + prior;
                let numerator = ones * 4096 + probability * prior;
                probability = ((numerator as u64 * INVERSE[d as usize] as u64) >> 33) as u32;
            }

            let cut = low + (((high - low) as u64 * probability.max(1) as u64) >> 12) as u32;
            let bit = if DECODE {
                (value <= cut) as u8
            } else {
                (octet >> shift) & 1
            };
            if bit != 0 {
                high = cut;
                if DECODE {
                    octet |= 1 << shift;
                }
            } else {
                low = cut + 1;
            }
            for key in keys {
                let mut pair = counts[key];
                if (pair >> 16) + (pair & 65535) >= cap {
                    pair = (pair >> 1) & 0x7fff7fff;
                }
                counts[key] = pair + if bit != 0 { 65536 } else { 1 };
            }
            history = (history << 1) | bit as u32;

            while low >> 24 == high >> 24 {
                if DECODE {
                    if cursor >= input.len() {
                        return TRUNCATED;
                    }
                    value = (value << 8) | input[cursor] as u32;
                } else {
                    // Zero means this candidate cannot beat the current record size.
                    if cursor + 4 >= output.len() {
                        return 0;
                    }
                    output[cursor] = (high >> 24) as u8;
                }
                cursor += 1;
                high = (high << 8) | 255;
                low <<= 8;
            }
        }
        if DECODE {
            output[pos] = octet;
        }
    }
    if DECODE {
        if cursor != input.len() || value != low {
            return INVALID;
        }
        return length as i32;
    }
    output[cursor..cursor + 4].copy_from_slice(&low.to_be_bytes());
    (cursor + 4) as i32
}

/// # Safety
/// The host reserves disjoint, initialized ranges in this instance's linear memory.
/// The aligned model buffer holds 2^17 (short) or 2^19 (long) u32 counters.
#[no_mangle]
pub unsafe extern "C" fn range(
    input: *const u8,
    n: usize,
    output: *mut u8,
    capacity: usize,
    model: *mut u32,
    short: bool,
    decode: bool,
) -> i32 {
    let src = slice::from_raw_parts(input, n);
    let dst = slice::from_raw_parts_mut(output, capacity);
    let counts = slice::from_raw_parts_mut(model, if short { 1 << 17 } else { 1 << 19 });
    counts.fill(0);
    if short {
        let flags = [16, 128, 1024, 8192, 65536];
        if decode {
            code::<true, 5>(src, dst, counts, flags, 96, 32)
        } else {
            code::<false, 5>(src, dst, counts, flags, 96, 32)
        }
    } else {
        let flags = [64, 1024, 16384, 262144];
        if decode {
            code::<true, 4>(src, dst, counts, flags, 32, 1024)
        } else {
            code::<false, 4>(src, dst, counts, flags, 32, 1024)
        }
    }
}
