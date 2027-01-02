use std::cell::RefCell;
use std::collections::BTreeMap;
use windows::System::{DispatcherQueue, DispatcherQueueController};
use windows::UI::Composition::{Compositor, Desktop::DesktopWindowTarget, Visual};
use windows::Win32::Foundation::HWND;
use windows::Win32::Graphics::Dwm::{DWMWA_USE_HOSTBACKDROPBRUSH, DwmFlush, DwmSetWindowAttribute};
use windows::Win32::System::WinRT::{
    Composition::ICompositorDesktopInterop, CreateDispatcherQueueController, DQTAT_COM_NONE,
    DQTYPE_THREAD_CURRENT, DispatcherQueueOptions,
};
use windows::core::{Interface, Result};
use windows_numerics::Vector2;

// Electron owns the UI thread and its COM apartment. All calls here are synchronous on that thread.
thread_local! {
    static HOST: RefCell<Host> = RefCell::new(Host::default());
}

#[derive(Default)]
struct Host {
    targets: BTreeMap<isize, DesktopWindowTarget>,
    compositor: Option<Compositor>,
    own_queue: Option<DispatcherQueueController>,
}

fn allow_brush(handle: isize, enabled: bool) -> Result<()> {
    let flag = i32::from(enabled);
    unsafe {
        DwmSetWindowAttribute(
            HWND(handle as *mut _),
            DWMWA_USE_HOSTBACKDROPBRUSH,
            (&flag as *const i32).cast(),
            size_of::<i32>() as u32,
        )
    }
}

impl Host {
    fn compositor(&mut self) -> Result<&Compositor> {
        if self.own_queue.is_none() && DispatcherQueue::GetForCurrentThread().is_err() {
            let options = DispatcherQueueOptions {
                dwSize: size_of::<DispatcherQueueOptions>() as u32,
                threadType: DQTYPE_THREAD_CURRENT,
                apartmentType: DQTAT_COM_NONE,
            };
            self.own_queue = Some(unsafe { CreateDispatcherQueueController(options)? });
        }
        match self.compositor {
            Some(ref compositor) => Ok(compositor),
            None => Ok(self.compositor.insert(Compositor::new()?)),
        }
    }

    fn attach(&mut self, handle: isize) -> Result<()> {
        if self.targets.contains_key(&handle) {
            return Ok(());
        }
        let compositor = self.compositor()?;
        let desktop: ICompositorDesktopInterop = compositor.cast()?;
        allow_brush(handle, true)?;
        let result = (|| {
            let sprite = compositor.CreateSpriteVisual()?;
            sprite.SetRelativeSizeAdjustment(Vector2 { X: 1., Y: 1. })?;
            // The shell supplies a blurred surface. No capture session or readback is involved.
            sprite.SetBrush(&compositor.CreateHostBackdropBrush()?)?;
            let target =
                unsafe { desktop.CreateDesktopWindowTarget(HWND(handle as *mut _), false)? };
            if let Err(err) = target.SetRoot(&sprite) {
                let _ = target.Close();
                return Err(err);
            }
            Ok(target)
        })();
        match result {
            Ok(target) => {
                self.targets.insert(handle, target);
                Ok(())
            }
            Err(err) => {
                let _ = allow_brush(handle, false);
                Err(err)
            }
        }
    }

    fn detach(&mut self, handle: isize) -> Result<()> {
        let Some(target) = self.targets.remove(&handle) else {
            return Ok(());
        };
        // rf-glass needs this same non-topmost slot before it can present its first frame.
        let _ = target.SetRoot(None::<&Visual>);
        let closed = target.Close();
        drop(target);
        let reset = allow_brush(handle, false);
        if let Some(compositor) = self.compositor.as_ref() {
            let _ = compositor.RequestCommitAsync();
        }
        let _ = unsafe { DwmFlush() };
        closed.and(reset)
    }

    fn reset(&mut self) {
        while let Some(&handle) = self.targets.keys().next() {
            let _ = self.detach(handle);
        }
        if let Some(compositor) = self.compositor.take() {
            let _ = compositor.Close();
        }
    }
}

fn run(f: impl FnOnce(&mut Host) -> Result<()> + std::panic::UnwindSafe) -> i32 {
    super::guard(|| {
        HOST.with(|state| {
            let Ok(mut host) = state.try_borrow_mut() else {
                return super::FAILED;
            };
            match f(&mut host) {
                Ok(()) => 0,
                Err(error) => error.code().0,
            }
        })
    })
}

#[unsafe(no_mangle)]
pub extern "C" fn host_attach(handle: isize) -> i32 {
    if handle == 0 {
        return super::FAILED;
    }
    run(|host| host.attach(handle))
}

#[unsafe(no_mangle)]
pub extern "C" fn host_frost(handle: isize, frost: u32) -> i32 {
    run(|host| {
        let target = host
            .targets
            .get(&handle)
            .ok_or(windows::Win32::Foundation::E_INVALIDARG)?;
        super::frost::set(&target.Root()?.cast()?, frost)
    })
}

#[unsafe(no_mangle)]
pub extern "C" fn host_detach(handle: isize) -> i32 {
    run(|host| host.detach(handle))
}

#[unsafe(no_mangle)]
pub extern "C" fn host_reset(shutdown: bool) -> i32 {
    run(|host| {
        host.reset();
        if shutdown && let Some(queue) = host.own_queue.take() {
            let _ = queue.ShutdownQueueAsync()?;
        }
        Ok(())
    })
}
