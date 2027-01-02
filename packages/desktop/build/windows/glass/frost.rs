use windows::Foundation::{IPropertyValue, PropertyValue};
use windows::Graphics::Effects::{
    IGraphicsEffect, IGraphicsEffect_Impl, IGraphicsEffectSource, IGraphicsEffectSource_Impl,
};
use windows::UI::Composition::{
    CompositionEffectBrush, CompositionEffectSourceParameter, SpriteVisual,
};
use windows::Win32::Foundation::{E_INVALIDARG, E_NOTIMPL};
use windows::Win32::Graphics::Direct2D::{
    CLSID_D2D1GaussianBlur, Common::D2D1_BORDER_MODE_HARD, D2D1_GAUSSIANBLUR_OPTIMIZATION_BALANCED,
};
use windows::Win32::System::WinRT::Graphics::Direct2D::{
    GRAPHICS_EFFECT_PROPERTY_MAPPING, GRAPHICS_EFFECT_PROPERTY_MAPPING_DIRECT,
    IGraphicsEffectD2D1Interop, IGraphicsEffectD2D1Interop_Impl,
};
use windows::core::{GUID, HSTRING, Interface, PCWSTR, Result, h, implement, w};
use windows_collections::IIterable;

// Windows Composition consumes the Direct2D effect description without a Win2D runtime.
#[implement(IGraphicsEffect, IGraphicsEffectSource, IGraphicsEffectD2D1Interop)]
struct Blur(CompositionEffectSourceParameter);

impl IGraphicsEffectSource_Impl for Blur_Impl {}

impl IGraphicsEffect_Impl for Blur_Impl {
    fn Name(&self) -> Result<HSTRING> {
        Ok(h!("Frost").clone())
    }
    fn SetName(&self, _: &HSTRING) -> Result<()> {
        Err(E_NOTIMPL.into())
    }
}

impl IGraphicsEffectD2D1Interop_Impl for Blur_Impl {
    fn GetEffectId(&self) -> Result<GUID> {
        Ok(CLSID_D2D1GaussianBlur)
    }
    fn GetNamedPropertyMapping(
        &self,
        name: &PCWSTR,
        index: *mut u32,
        mapping: *mut GRAPHICS_EFFECT_PROPERTY_MAPPING,
    ) -> Result<()> {
        if name.is_null() || index.is_null() || mapping.is_null() {
            return Err(E_INVALIDARG.into());
        }
        // Composition owns the null-terminated property name and both output slots.
        unsafe {
            if name.as_wide() != w!("Amount").as_wide() {
                return Err(E_INVALIDARG.into());
            }
            *index = 0;
            *mapping = GRAPHICS_EFFECT_PROPERTY_MAPPING_DIRECT;
        }
        Ok(())
    }
    fn GetPropertyCount(&self) -> Result<u32> {
        Ok(3)
    }
    fn GetProperty(&self, index: u32) -> Result<IPropertyValue> {
        match index {
            0 => PropertyValue::CreateSingle(0.)?,
            1 => PropertyValue::CreateUInt32(D2D1_GAUSSIANBLUR_OPTIMIZATION_BALANCED.0 as u32)?,
            2 => PropertyValue::CreateUInt32(D2D1_BORDER_MODE_HARD.0 as u32)?,
            _ => return Err(E_INVALIDARG.into()),
        }
        .cast()
    }
    fn GetSource(&self, index: u32) -> Result<IGraphicsEffectSource> {
        if index != 0 {
            return Err(E_INVALIDARG.into());
        }
        self.0.cast()
    }
    fn GetSourceCount(&self) -> Result<u32> {
        Ok(1)
    }
}

pub fn set(sprite: &SpriteVisual, frost: u32) -> Result<()> {
    let backdrop = sprite.Brush()?;
    // The shell already blurs the host backdrop. Keep the low end subtle and allow up to 36 px extra.
    let sigma = 36. * (frost.min(100) as f32 / 100.).powi(2);
    let amount = h!("Frost.Amount");
    let existing = backdrop.cast::<CompositionEffectBrush>();
    if let Ok(brush) = existing {
        return brush.Properties()?.InsertScalar(amount, sigma);
    }
    let source = h!("Backdrop");
    let effect: IGraphicsEffect = Blur(CompositionEffectSourceParameter::Create(source)?).into();
    let properties: IIterable<HSTRING> = vec![amount.clone()].into();
    let brush = sprite
        .Compositor()?
        .CreateEffectFactoryWithProperties(&effect, &properties)?
        .CreateBrush()?;
    brush.SetSourceParameter(source, &backdrop)?;
    brush.Properties()?.InsertScalar(amount, sigma)?;
    sprite.SetBrush(&brush)
}
