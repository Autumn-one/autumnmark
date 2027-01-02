#![no_std]

#[panic_handler]
fn panic(_: &core::panic::PanicInfo) -> ! {
    core::arch::wasm32::unreachable()
}

const NONSPACE: u8 = 1;
const SPACE: u8 = 2;

// The first four fields are also the JS result layout. Word boundaries ignore
// ideographs. Paragraph boundaries need only distinguish zero, one and many LFs.
#[repr(C)]
#[derive(Clone, Copy, Default)]
pub struct Summary {
    words: u64,
    characters: u64,
    paragraphs: u64,
    units: u64,
    first_token: u8,
    last_token: u8,
    leading: u8,
    trailing: u8,
    starts_lf: bool,
    ends_cr: bool,
}

impl Summary {
    #[inline(always)]
    fn push(&mut self, mut c: u32, normalize: bool) {
        if self.units == 0 {
            self.starts_lf = c == 10;
        }
        if normalize {
            let skip = self.ends_cr && c == 10;
            self.ends_cr = c == 13;
            if skip {
                return;
            }
            if self.ends_cr {
                c = 10;
            }
        }
        let width = 1 + (c > 0xffff) as u64;
        self.units += width;
        if c == 10 {
            self.trailing = (self.trailing + 1).min(2);
            if self.paragraphs == 0 {
                self.leading = self.trailing;
            }
        } else {
            self.paragraphs += (self.paragraphs == 0 || self.trailing == 2) as u64;
            self.trailing = 0;
        }
        if (0x4e00..=0x9fa5).contains(&c) {
            self.words += 1;
            self.characters += 1;
            return;
        }
        // ECMAScript \s includes FEFF but excludes U+0085.
        let space = matches!(c, 9..=13 | 32 | 0xa0 | 0x1680 | 0x2000..=0x200a |
            0x2028 | 0x2029 | 0x202f | 0x205f | 0x3000 | 0xfeff);
        if !space {
            self.words += (self.last_token != NONSPACE) as u64;
            self.characters += width;
        }
        self.last_token = if space { SPACE } else { NONSPACE };
        if self.first_token == 0 {
            self.first_token = self.last_token;
        }
    }

    fn merge(&mut self, right: Self) {
        if right.units == 0 {
            return;
        }
        if self.units == 0 {
            *self = right;
            return;
        }
        let crlf = (self.ends_cr && right.starts_lf) as u8;
        let gap = (self.trailing + right.leading - crlf).min(2);
        self.units += right.units - crlf as u64;
        self.characters += right.characters;
        self.words +=
            right.words - (self.last_token == NONSPACE && right.first_token == NONSPACE) as u64;
        if self.first_token == 0 {
            self.first_token = right.first_token;
        }
        if right.last_token != 0 {
            self.last_token = right.last_token;
        }
        if self.paragraphs == 0 {
            self.leading = gap;
        }
        self.trailing = if right.paragraphs == 0 {
            gap
        } else {
            right.trailing
        };
        self.paragraphs +=
            right.paragraphs - (self.paragraphs > 0 && right.paragraphs > 0 && gap < 2) as u64;
        self.ends_cr = right.ends_cr;
    }
}

// Each instance is confined to one JS thread. No imports can re-enter during a call.
const CAPACITY: usize = 1024 * 1024;
static mut INPUT: [u8; CAPACITY] = [0; CAPACITY];
static mut CURRENT: Summary = unsafe { core::mem::zeroed() };
static mut TOTAL: Summary = unsafe { core::mem::zeroed() };

#[no_mangle]
pub extern "C" fn input() -> *mut u8 {
    (&raw mut INPUT).cast()
}

#[no_mangle]
pub extern "C" fn slot() -> *mut Summary {
    &raw mut CURRENT
}

#[no_mangle]
pub extern "C" fn summary_size() -> usize {
    core::mem::size_of::<Summary>()
}

#[no_mangle]
pub extern "C" fn reset() {
    unsafe {
        CURRENT = Summary::default();
        TOTAL = Summary::default();
    }
}

// Chunks end at a page or scalar boundary. BOM removal belongs to the file reader.
#[no_mangle]
pub extern "C" fn feed(length: usize, encoding: u32, normalize: bool) -> bool {
    if length > CAPACITY {
        return false;
    }
    let bytes = unsafe { core::slice::from_raw_parts(input(), length) };
    let s = unsafe { &mut *slot() };
    if encoding == 0 {
        let Ok(text) = core::str::from_utf8(bytes) else {
            return false;
        };
        for c in text.chars() {
            s.push(c as u32, normalize);
        }
    } else {
        if length % 2 != 0 {
            return false;
        }
        let units = bytes.chunks_exact(2).map(|b| {
            if encoding == 1 {
                u16::from_le_bytes([b[0], b[1]])
            } else {
                u16::from_be_bytes([b[0], b[1]])
            }
        });
        for c in core::char::decode_utf16(units) {
            let Ok(c) = c else { return false };
            s.push(c as u32, normalize);
        }
    }
    true
}

#[no_mangle]
pub extern "C" fn merge() {
    unsafe {
        (*(&raw mut TOTAL)).merge(CURRENT);
        CURRENT = Summary::default();
    }
}

#[no_mangle]
pub extern "C" fn result() -> *const Summary {
    unsafe {
        // split(/\n{2,}/).filter(Boolean) treats a solitary LF as a paragraph.
        if TOTAL.units == 1 && TOTAL.paragraphs == 0 {
            TOTAL.paragraphs = 1;
        }
    }
    &raw const TOTAL
}
