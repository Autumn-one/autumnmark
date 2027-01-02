// @vitest-environment jsdom
import { expect, it, vi } from 'vitest';
import { mountGallery } from '../gallery.js';

function gallery() {
    const root = document.createElement('div');
    root.className = 'mu-gallery mu-gallery-filmstrip';
    root.innerHTML = `<div class="mu-gallery-list">
        <figure class="mu-gallery-item"><img alt="One"><figcaption>First</figcaption></figure>
        <figure class="mu-gallery-item"><img alt="Two" src="second.png"><figcaption>Last</figcaption></figure>
    </div>`;
    return root;
}

it('refreshes a delayed embedded preview, follows keyboard selection and releases it on teardown', async () => {
    const root = gallery();
    const view = mountGallery(root);
    const stage = root.querySelector<HTMLImageElement>('.mu-gallery-stage img')!;
    const original = root.querySelector<HTMLImageElement>('.mu-gallery-item img')!;
    expect(stage.hasAttribute('src')).toBe(false);
    original.src = 'blob:resolved';
    await Promise.resolve();
    expect(stage.getAttribute('src')).toBe('blob:resolved');
    const first = root.querySelector<HTMLButtonElement>('.mu-gallery-item .mu-gallery-zoom')!;
    first.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'ArrowRight' }));
    expect(stage.getAttribute('src')).toBe('second.png');
    expect(view.index).toBe(1);
    expect(root.querySelector('.mu-gallery-stage figcaption')?.textContent).toBe('Last');
    expect(root.querySelector('.mu-gallery-move')).toBeNull();
    root.querySelector<HTMLButtonElement>('.mu-gallery-layout-grid')!.click();
    expect(view.layout).toBe('grid');
    expect(stage.hasAttribute('src')).toBe(false);
    view.destroy();
    expect(root.querySelector('button, dialog, .mu-gallery-stage')).toBeNull();
    expect(root.querySelectorAll('img')).toHaveLength(2);
    expect(root.className).toBe('mu-gallery mu-gallery-filmstrip');
});

it('enables reordering only through an explicit editor callback and rejects drops from outside the gallery', () => {
    const root = gallery();
    const reorder = vi.fn();
    const view = mountGallery(root, { reorder });
    const [first, last] = root.querySelectorAll<HTMLElement>('.mu-gallery-item');
    last.dispatchEvent(new Event('drop', { bubbles: true }));
    expect(reorder).not.toHaveBeenCalled();
    first.querySelector('button')!.dispatchEvent(new Event('dragstart', { bubbles: true }));
    last.dispatchEvent(new Event('drop', { bubbles: true }));
    expect(reorder).toHaveBeenCalledExactlyOnceWith(0, 1);
    last.querySelector<HTMLButtonElement>('.mu-gallery-earlier')!.click();
    expect(reorder).toHaveBeenLastCalledWith(1, 0);
    view.destroy();
    expect(root.querySelector('.mu-gallery-move')).toBeNull();
});
