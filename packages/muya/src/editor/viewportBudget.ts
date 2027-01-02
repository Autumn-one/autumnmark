// Renderer-wide limits include split panes. The live page isn't part of the inactive budget.
const MAX_NODES = 12000;
const MAX_BLOCKS = 2500;
const MAX_CHARS = 1500000;
const MAX_IMAGE_PIXELS = 16000000;
const BASE_INACTIVE = 3;
const MAX_INACTIVE = 6;

interface IViewportLease {
    owner: object;
    nodes: number;
    blocks: number;
    chars: number;
    pixels: number;
    release: () => void;
}

const leases = new Map<object, IViewportLease>();

export function retainViewport(
    session: object,
    owner: object,
    root: HTMLElement,
    blocks: number,
    chars: number,
    release: () => void,
): void {
    let pixels = 0;
    for (const image of root.querySelectorAll('img'))
        pixels += image.complete ? image.naturalWidth * image.naturalHeight : MAX_IMAGE_PIXELS;

    leases.set(session, { owner, blocks, chars, nodes: root.getElementsByTagName('*').length, pixels, release });
}

export function forgetViewport(session: object): void {
    leases.delete(session);
}

export function retainedViewportNodes(owner: object): number {
    let count = 0;
    for (const lease of leases.values()) {
        if (lease.owner === owner)
            count += lease.nodes;
    }
    return count;
}

export function trimViewports(): void {
    let nodes = MAX_NODES;
    let blocks = MAX_BLOCKS;
    let chars = MAX_CHARS;
    let pixels = MAX_IMAGE_PIXELS;
    const counts = new Map<object, number>();
    // Take the destination out of the pool before trimming, otherwise a four-tab cycle always misses.
    const recent = Array.from(leases.values()).reverse();
    const reserve = new Set<object>();
    const extras: IViewportLease[] = [];
    // Give each editor's most recent viewport first claim. Preserve recency
    // within each pass, and charge every retained page to the same hard caps.
    for (const lease of recent) {
        if (reserve.has(lease.owner)) {
            extras.push(lease);
        }
        else {
            reserve.add(lease.owner);
            keep(lease);
        }
    }
    for (const lease of extras)
        keep(lease);

    function keep(lease: IViewportLease) {
        const count = counts.get(lease.owner) ?? 0;
        // Even plain Markdown can include small built-in block icons.
        const small = lease.pixels <= MAX_IMAGE_PIXELS / MAX_INACTIVE && lease.nodes <= MAX_NODES / MAX_INACTIVE
            && lease.blocks <= MAX_BLOCKS / MAX_INACTIVE && lease.chars <= MAX_CHARS / MAX_INACTIVE;
        if (count >= (small ? MAX_INACTIVE : BASE_INACTIVE)
            || lease.nodes > nodes || lease.blocks > blocks || lease.chars > chars || lease.pixels > pixels) {
            lease.release();
            return;
        }
        counts.set(lease.owner, count + 1);
        nodes -= lease.nodes;
        blocks -= lease.blocks;
        chars -= lease.chars;
        pixels -= lease.pixels;
    }
}
