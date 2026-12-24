import { computed, DestroyRef, inject, Injectable, signal } from '@angular/core';
import { knock } from './sound';
import { Dice } from './store';

const STRONG = 13, QUICK = 500, CALM = 350, REST = 1200, TURNS = 3;
/**
 * Distingue una sacudida de caminar, girar o dejar caer el móvil: hacen falta varios vaivenes fuertes y seguidos
 * en sentidos opuestos. Los dados salen al parar, como con un cubilete.
 */
export class ShakeDetector {
  private last: number[] | null = null; private at = 0; private turns = 0; private rested = 0; private g: number[] | null = null;
  push(a: number[], t: number, withGravity = false): '' | 'rattle' | 'roll' {
    if (withGravity) { const g = (this.g = this.g ? this.g.map((v, i) => v * .9 + a[i] * .1) : a); a = a.map((v, i) => v - g[i]); }
    if (t < this.rested) return '';
    if (this.last && t - this.at > (this.turns >= TURNS ? CALM : QUICK)) { const go = this.turns >= TURNS; this.last = null; this.turns = 0; if (go) { this.rested = t + REST; return 'roll'; } }
    if (Math.hypot(...a) < STRONG) return '';
    const back = this.last && a.reduce((s, v, i) => s + v * this.last![i], 0) < 0;
    if (!this.last || back) { this.last = a; if (back) this.turns++; }
    this.at = t; return back && this.turns >= TURNS ? 'rattle' : '';
  }
}

type Ask = { requestPermission?: () => Promise<string> };
const KEY = 'dados:sacudir';
const read = () => { try { return localStorage.getItem(KEY); } catch { return null; } };

/** Sacudir el móvil tira: la tirada abierta en la ficha o, si no hay ninguna, lo que haya en la bandeja. */
@Injectable()
export class Shake {
  private readonly dice = inject(Dice); private readonly det = new ShakeDetector();
  private readonly touch = matchMedia('(pointer:coarse)').matches; private readonly M = (globalThis as { DeviceMotionEvent?: Ask }).DeviceMotionEvent;
  private readonly asks = typeof this.M?.requestPermission === 'function';
  /** Tirada abierta en la ficha: tiene prioridad sobre la bandeja. */
  readonly target = signal<{ text: string; run: () => void } | null>(null);
  readonly wanted = signal(read() !== '0'); private readonly alive = signal(false); readonly denied = signal(false); readonly httpsPort = signal<number | null>(null);
  readonly state = computed(() => (!this.touch ? 'none' : !isSecureContext ? 'https' : this.alive() ? (this.wanted() ? 'on' : 'off') : this.asks ? 'ask' : 'none'));
  readonly on = computed(() => this.state() === 'on');
  constructor() {
    if (!this.touch) return;
    if (!isSecureContext) { void fetch('/api/health').then((r) => r.json()).then((h) => this.httpsPort.set(h.httpsPort ?? null)).catch(() => {}); return; }
    const f = (e: DeviceMotionEvent) => this.motion(e); addEventListener('devicemotion', f);
    // iOS olvida el permiso al cerrar la pestaña y solo deja pedirlo tras un toque.
    const again = () => { if (this.asks && read() === '1' && !this.alive()) void this.ask(); }; addEventListener('click', again, { once: true });
    inject(DestroyRef).onDestroy(() => { removeEventListener('devicemotion', f); removeEventListener('click', again); });
  }
  private motion(e: DeviceMotionEvent) {
    const lin = e.acceleration?.x != null, a = lin ? e.acceleration! : e.accelerationIncludingGravity; if (a?.x == null) return; // sin sensor
    if (!this.alive()) this.alive.set(true);
    if (!this.wanted() || document.hidden) return;
    const r = this.det.push([a.x, a.y ?? 0, a.z ?? 0], e.timeStamp, !lin);
    if (r === 'rattle') { navigator.vibrate?.(18); if (!this.dice.muted()) knock(.35); }
    if (r === 'roll') { navigator.vibrate?.([30, 40, 60]); const t = this.target(); if (t) t.run(); else this.dice.rollCup(); }
  }
  async ask() { try { const ok = (await this.M!.requestPermission!()) === 'granted'; this.denied.set(!ok); if (ok) this.set(true); } catch { this.denied.set(true); } }
  set(v: boolean) { this.wanted.set(v); try { localStorage.setItem(KEY, v ? '1' : '0'); } catch { /* sin almacenamiento */ } }
  secureUrl() { const p = this.httpsPort(); return p ? `https://${location.hostname}:${p}${location.pathname}${location.search}` : null; }
}
