import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

const P: Record<string, string> = {
  brush: 'M20 4L10 14M14 4l6 6-7 6-5-5zM8 13c-3 0-3 4-5 6 3 1 7 0 7-4', wall: 'M3 5h18v14H3zM3 12h18M9 5v7M15 12v7M15 5v3M9 16v3', door: 'M5 21V4h10v17M15 6l4 2v13M3 21h18M12 12v1', undo: 'M8 5L4 9l4 4M4 9h10a6 6 0 010 12h-3', redo: 'M16 5l4 4-4 4M20 9H10a6 6 0 000 12h3',
  text: 'M5 6V4h14v2M12 4v16M9 20h6', eraser: 'M8 20l-5-5L14 4l7 7-9 9zM9 9l7 7M8 20h13', chair: 'M7 3v11h10V3M7 8h10M7 14v7M17 14v7', shuffle: 'M3 7h4l10 10h4M18 14l3 3-3 3M3 17h4l3-3M14 10l3-3h4M18 4l3 3-3 3', rotate: 'M20 12a8 8 0 11-3-6.200M20 3v5h-5',
  cone: 'M4 12L20 5v14z', sphere: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 12h.01', cube: 'M5 5h14v14H5z', line: 'M3 17L17 3l4 4L7 21z',
  book: 'M4 5c3-1.500 6-1.500 8 0 2-1.500 5-1.500 8 0v14c-3-1.500-6-1.500-8 0-2-1.500-5-1.500-8 0zM12 5v14',
  shake: 'M9 3h6a1 1 0 011 1v16a1 1 0 01-1 1H9a1 1 0 01-1-1V4a1 1 0 011-1zM11 18h2M4 8v8M1.500 10v4M20 8v8M22.500 10v4',
  flame: 'M12 3c1 4 6 6 6 11a6 6 0 01-12 0c0-2 1-3 2-4 0 2 1 3 2 3 1-3-1-6 2-10z',
  back: 'M15 5l-7 7 7 7', close: 'M6 6l12 12M18 6L6 18', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', check: 'M5 12l5 5L20 7',
  user: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 4-6 8-6s8 2 8 6', users: 'M9 11a4 4 0 100-8 4 4 0 000 8zM2 20c0-4 3-6 7-6s7 2 7 6M16 3.5a4 4 0 010 7M18 14c3 .7 4 3 4 6',
  gear: 'M12 15a3 3 0 100-6 3 3 0 000 6zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2',
  out: 'M10 4H5v16h5M14 8l4 4-4 4M18 12H9', trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5', copy: 'M9 9h11v11H9zM15 9V4H4v11h5',
  talk: 'M4 5h16v11H10l-5 4v-4H4zM8 9h8M8 12.5h5', edit: 'M4 20l1-5L16 4l4 4L9 19zM14 6l4 4', map: 'M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14', music: 'M9 18V5l11-2v13M9 18a3 3 0 11-6 0 3 3 0 016 0zM20 16a3 3 0 11-6 0 3 3 0 016 0z',
  image: 'M3 5h18v14H3zM3 16l5-5 5 5 3-3 5 4M15.5 9.5h.01', play: 'M7 4l13 8-13 8z', pause: 'M7 5v14M17 5v14', eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 100-6 3 3 0 000 6z',
  eyeoff: 'M4 4l16 16M9.9 5.2A10 10 0 0112 5c6 0 10 7 10 7a18 18 0 01-3 3.7M6 7.3A17 17 0 002 12s4 7 10 7a10 10 0 004-.9M10 10a3 3 0 004 4',
  dice: 'M12 2l9 5v10l-9 5-9-5V7zM12 7l5.5 9h-11zM12 2v5M21 7l-3.5 9M3 7l3.5 9M12 22v-6', up: 'M6 15l6-6 6 6', down: 'M6 9l6 6 6-6',
  sheet: 'M6 2h9l4 4v16H6zM14 2v5h5M9 12h7M9 16h7', upload: 'M12 16V4M7 9l5-5 5 5M4 16v4h16v-4', fog: 'M4 9h12M8 13h12M4 17h11M10 5h8', sound: 'M4 9v6h4l5 4V5L8 9zM17 9a4 4 0 010 6M19.5 6a8 8 0 010 12',
  mute: 'M4 9v6h4l5 4V5L8 9zM17 9l5 6M22 9l-5 6', swords: 'M4 4l11 11M20 4L9 15M13 17l4-4M7 13l4 4M5 19l3-3M19 19l-3-3', help: 'M9 9a3 3 0 116 0c0 2-3 2.5-3 5M12 18h.01M12 22a10 10 0 100-20 10 10 0 000 20z',
  target: 'M12 19a7 7 0 100-14 7 7 0 000 14zM12 2v5M12 17v5M2 12h5M17 12h5',
  fit: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5', move: 'M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3', ruler: 'M3 16L16 3l5 5L8 21zM7 12l2 2M10 9l3 3M13 6l2 2', link: 'M10 14a4 4 0 006 0l3-3a4 4 0 00-6-6l-1 1M14 10a4 4 0 00-6 0l-3 3a4 4 0 006 6l1-1', search: 'M11 18a7 7 0 100-14 7 7 0 000 14zM16 16l5 5', note: 'M4 4h16v11l-5 5H4zM15 20v-5h5', more: 'M5 12h.01M12 12h.01M19 12h.01', heart: 'M12 20S3 14 3 8.5A4.5 4.5 0 0112 7a4.5 4.5 0 019 1.5C21 14 12 20 12 20z',
};

@Component({
  selector: 'ui-icon', changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path [attr.d]="d()"/></svg>`,
  styles: `:host{display:inline-flex;width:1.25em;height:1.25em;flex:none} svg{width:100%;height:100%}`,
})
export class Icon { readonly name = input.required<string>(); readonly d = computed(() => P[this.name()] ?? ''); }
