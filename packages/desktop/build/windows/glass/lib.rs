mod frost;
mod host;

use rf_glass::{GlassState, LookParams};
use std::panic::catch_unwind;

const FAILED: i32 = -1;
const OTHER_ADAPTER: i32 = -2;
const UNSUPPORTED_OUTPUT: i32 = -3;
const DEVICE_LOST: i32 = -4;
const OFF: i32 = -5;
const CAPTURE_BLOCKED: i32 = -6;

// Send stable categories across the ABI, never arbitrary driver messages.
fn failure_kind(message: &str) -> i32 {
    let detail = message.to_ascii_lowercase();
    if detail.contains("another graphics adapter") {
        OTHER_ADAPTER
    } else if detail.contains("rotated")
        || detail.contains("unsupported format")
        || detail.contains("software or remote display")
    {
        UNSUPPORTED_OUTPUT
    } else if detail.contains("device was removed")
        || detail.contains("device reset")
        || detail.contains("device lost")
    {
        DEVICE_LOST
    } else if detail.contains("access denied")
        || detail.contains("cannot be excluded")
        || detail.contains("0x80070005")
    {
        CAPTURE_BLOCKED
    } else {
        FAILED
    }
}

fn guard(f: impl FnOnce() -> i32 + std::panic::UnwindSafe) -> i32 {
    catch_unwind(f).unwrap_or(FAILED)
}

#[unsafe(no_mangle)]
pub extern "C" fn glass_attach(hwnd: isize, dark: bool) -> i32 {
    guard(|| {
        if hwnd == 0 {
            return FAILED;
        }
        let attached = rf_glass::attach(hwnd, dark);
        if !attached {
            return match rf_glass::state(hwnd) {
                GlassState::Failed(message) => failure_kind(&message),
                _ => FAILED,
            };
        }
        rf_glass::shown(hwnd);
        0
    })
}

#[unsafe(no_mangle)]
pub extern "C" fn glass_detach(hwnd: isize) -> i32 {
    guard(|| {
        let failed = matches!(
            rf_glass::state(hwnd),
            GlassState::Failed(_) | GlassState::Off
        );
        rf_glass::detach(hwnd);
        // A running engine drops the exclusion only after its last frame is off screen.
        if failed {
            rf_glass::lift_leftover_exclusion(hwnd);
        }
        0
    })
}

#[unsafe(no_mangle)]
pub extern "C" fn glass_refresh(hwnd: isize, dark: bool) -> i32 {
    guard(|| {
        rf_glass::set_options(hwnd, rf_glass::GlassOptions::window(dark));
        rf_glass::shown(hwnd);
        0
    })
}

#[unsafe(no_mangle)]
pub extern "C" fn glass_state(hwnd: isize) -> i32 {
    guard(|| match rf_glass::state(hwnd) {
        GlassState::Starting => 0,
        GlassState::Running => i32::from(rf_glass::present_seq(hwnd) > 0),
        GlassState::Off => OFF,
        GlassState::Failed(message) => failure_kind(&message),
    })
}

fn look(refraction: u32, frost: u32) -> LookParams {
    LookParams {
        frost: frost.min(100) as f32,
        tint: 42.,
        saturation: 68.,
        refraction: refraction.min(100) as f32,
    }
}

#[unsafe(no_mangle)]
pub extern "C" fn glass_look_with_frost(refraction: u32, frost: u32) -> i32 {
    guard(|| {
        rf_glass::set_look(look(refraction, frost));
        0
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn panic_stays_inside_the_abi() {
        assert_eq!(guard(|| panic!("test failure")), FAILED);
        assert_eq!(glass_attach(0, true), FAILED);
    }

    #[test]
    fn classifies_output_failures_without_exposing_the_message() {
        assert_eq!(
            failure_kind(
                "the monitor is attached to another graphics adapter than the one the glass is drawn on"
            ),
            OTHER_ADAPTER
        );
        assert_eq!(
            failure_kind("graphics device was removed: DXGI"),
            DEVICE_LOST
        );
        assert_eq!(
            failure_kind("device lost while taking a frame"),
            DEVICE_LOST
        );
        assert_eq!(failure_kind("access denied"), CAPTURE_BLOCKED);
        assert_eq!(failure_kind("capture timed out"), FAILED);
    }

    #[test]
    fn refracts_a_synthetic_grid_without_screen_capture() {
        let size = 384u32;
        let pixels: Vec<u8> = (0..size * size)
            .flat_map(|i| {
                let stripe = ((i % size / 20 + i / size / 20) % 2) as u8 * 255;
                [stripe, 90, 255 - stripe, 255]
            })
            .collect();
        let draw = |refraction, frost| {
            rf_glass::render_offscreen_look(
                (&pixels, size, size),
                (32, 32, 320, 320),
                16.,
                1.,
                true,
                &look(refraction, frost),
                false,
                &[vec![]],
            )
            .expect("D3D11 or WARP")[0]
                .clone()
        };
        let flat = draw(0, 32);
        assert_eq!(flat.len(), 320 * 320 * 4);
        assert_ne!(flat, draw(82, 32));
        // Sample adjacent tile centers so the rim highlights cannot mask a loss of contrast.
        let contrast = |image: &[u8]| {
            let center = (158 * 320 + 158) * 4;
            image[center].abs_diff(image[center + 20 * 4])
        };
        assert!(contrast(&draw(0, 0)) > contrast(&flat));
        assert!(contrast(&flat) > contrast(&draw(0, 100)));
    }
}
