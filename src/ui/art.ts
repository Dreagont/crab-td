import type { SkinId } from '../data/rules';
import type { Assets } from '../render/assets';
import { h } from './dom';

/** Draws pictures from the art pack into the page. Sheets load on demand; pictures fill in when they arrive. */
export class ArtView {
  constructor(private readonly assets: Assets) {
    assets.onChange(() => {
      for (const ref of [...this.waiting]) { const job = ref(); if (job) this.waiting.delete(ref); }
    });
  }
  private readonly waiting = new Set<() => boolean>();

  /** A decorative picture of one manifest entry. `size` is its CSS width in pixels. */
  picture(id: string, size: number, o: { skin?: SkinId | null; cls?: string; alt?: string; flip?: boolean } = {}): HTMLCanvasElement {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const c = h('canvas', { class: `art ${o.cls ?? ''}`, ...(o.alt ? { role: 'img', 'aria-label': o.alt } : { 'aria-hidden': 'true' }) });
    c.width = c.height = Math.round(size * dpr);
    c.style.setProperty('--art', `${size}px`);
    const e = this.assets.entry(id), weak = new WeakRef(c);
    const draw = (): boolean => {
      const el = weak.deref();
      if (!el) return true;
      if (!this.assets.ready(id)) return false;
      const s = this.assets.sprite(id, el.width, { skin: o.skin ?? null, flip: !!o.flip }), g = el.getContext('2d')!;
      g.clearRect(0, 0, el.width, el.height);
      g.drawImage(s.image, 0, (el.height - s.h) / 2);
      return true;
    };
    if (!draw()) { this.waiting.add(draw); if (e) void this.assets.load([e.source]); }
    return c;
  }
  portrait(form: string, size: number, o: { skin?: SkinId | null; cls?: string; alt?: string } = {}): HTMLCanvasElement { return this.picture(`${form}_portrait`, size, o); }

  /** Address of a full scene, for CSS backgrounds; empty when the pack has none. */
  sceneUrl(id: string): string {
    const e = this.assets.entry(id), s = e && this.assets.manifest.sources.get(e.source);
    // Absolute on purpose: inside a custom property a relative url() is resolved against the stylesheet, not the page.
    return s ? `url("${new URL(`${import.meta.env.BASE_URL}assets/td/${s.path}`, document.baseURI).href}")` : 'none';
  }
}
