// @vitest-environment jsdom
import { expect, it, vi } from 'vitest';
import { mountComparison } from '../compare.js';

it('clamps keyboard motion, responds only to the active pointer and cleans up slider state', () => {
    const root = document.createElement('div');
    root.innerHTML = '<figure class="mu-compare-item"><img></figure>'.repeat(2);
    vi.spyOn(root, 'getBoundingClientRect').mockReturnValue(new DOMRect(20, 0, 100, 90));
    const view = mountComparison(root, '前后效果');
    const slider = root.querySelector('[role="slider"]')!;
    expect(slider.getAttribute('aria-label')).toBe('前后效果');
    expect(slider.getAttribute('aria-valuenow')).toBe('50');
    slider.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', shiftKey: true }));
    expect(root.style.getPropertyValue('--mu-compare-position')).toBe('40%');
    function dispatch(type: string, clientX: number, pointerId = 1) {
        root.dispatchEvent(new PointerEvent(type, { clientX, pointerId, button: 0 }));
    }
    dispatch('pointerdown', 45);
    dispatch('pointermove', 80, 2);
    expect(slider.getAttribute('aria-valuenow')).toBe('25');
    dispatch('pointermove', 160);
    dispatch('pointercancel', 80);
    dispatch('pointermove', 70);
    expect(slider.getAttribute('aria-valuenow')).toBe('100');
    slider.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    expect(slider.getAttribute('aria-valuenow')).toBe('100');
    slider.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home' }));
    expect(slider.getAttribute('aria-valuenow')).toBe('0');
    view.destroy();
    dispatch('pointerdown', 60);
    expect(root.querySelector('[role="slider"]')).toBeNull();
    expect(root.style.getPropertyValue('--mu-compare-position')).toBe('');
    expect(root.classList.contains('mu-compare-dragging')).toBe(false);
});
