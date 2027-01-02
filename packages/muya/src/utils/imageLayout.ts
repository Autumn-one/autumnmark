export const imageLayouts = {
    'inline': 'Inline Image',
    'left': 'Align Left',
    'center': 'Align Center',
    'right': 'Align Right',
    'wrap-left': 'Image left, text right',
    'wrap-right': 'Image right, text left',
    'background': 'Paragraph background',
} as const;

export type TImageLayout = keyof typeof imageLayouts;
export const imageOpacities = ['0.1', '0.15', '0.25', '0.4', '0.6'] as const;
export type TImageOpacity = typeof imageOpacities[number];
export const defaultOpacity = '0.15';

type Attributes = Record<string, string | null | undefined>;

export function imageLayout(attrs: Attributes): TImageLayout {
    const layout = attrs['data-am-layout'];
    if (layout === 'wrap-left' || layout === 'wrap-right' || layout === 'background')
        return layout;
    const align = attrs['data-align'];
    return align === 'left' || align === 'center' || align === 'right' ? align : 'inline';
}

export function layoutAttributes(layout: TImageLayout, opacity?: string | null) {
    const values: Record<string, string> = {};
    if (layout === 'left' || layout === 'center' || layout === 'right')
        values['data-align'] = layout;
    else if (layout === 'wrap-left' || layout === 'wrap-right' || layout === 'background')
        values['data-am-layout'] = layout;
    if (layout === 'background')
        values['data-am-opacity'] = imageOpacities.find(value => value === opacity) ?? defaultOpacity;
    return values;
}

export function setLayoutAttributes(attrs: Attributes, layout: TImageLayout, opacity?: string | null) {
    delete attrs['data-align'];
    delete attrs['data-am-layout'];
    delete attrs['data-am-opacity'];
    Object.assign(attrs, layoutAttributes(layout, opacity));
}
