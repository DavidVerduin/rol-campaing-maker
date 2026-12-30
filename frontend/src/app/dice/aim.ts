import { computed, effect, inject, Injectable, signal } from '@angular/core';
import { lifeOf } from '../mesa/gauges';
import { Kind, Token } from '../mesa/model';
import { Mesa } from '../mesa/store';
import { actionOf, bonusOf } from '../sheet/model';
import { Dice } from './store';

/** Un ataque de la acción: cuál de la hoja (−1, no se usa) y a quién, si no es al objetivo elegido. */
export interface Blow { i: number; to: string | null; }
const ORDER: Record<Kind, Kind[]> = { pc: ['enemy', 'npc', 'pc'], npc: ['enemy', 'npc', 'pc'], enemy: ['pc', 'npc', 'enemy'] };

/** A quién se ataca mientras la tarjeta de un ataque está abierta. Quién acierta y cuánto daño hace lo decide el servidor. */
@Injectable()
export class Aim {
  private readonly m = inject(Mesa); private readonly dice = inject(Dice); private readonly id = signal<string | null>(null);
  /** Último objetivo de cada personaje: en el turno siguiente ya está elegido. */
  private readonly main = signal<Record<string, string>>({});
  readonly blows = signal<Blow[]>([]); readonly split = signal(false);
  readonly who = computed(() => this.m.characters().find((c) => c.id === this.id()) ?? null); readonly attacks = computed(() => this.who()?.sheet?.attacks ?? []);
  /** Con varias criaturas de la misma hoja, ataca la ficha seleccionada. */
  private readonly self = computed(() => { const l = this.m.scene()?.tokens.filter((t) => t.characterId === this.id()) ?? []; return l.length > 1 ? l.find((t) => t.id === this.m.selectedId()) : l[0]; });
  /** Primero los contrarios y, de cada bando, los más cercanos. Los que el DM sabe caídos, al final. */
  readonly list = computed<Token[]>(() => {
    const who = this.who(), me = this.self(); if (!who || this.m.scene()?.kind === 'talk') return [];
    const rank = (t: Token) => { const b = lifeOf(t.bars), far = me ? Math.hypot(t.x - me.x, t.y - me.y) : 0; return (b && b.value <= 0 ? 1e7 : 0) + ORDER[who.kind].indexOf(t.kind) * 1e6 + Math.min(far, 9e5); };
    return (this.m.scene()?.tokens ?? []).filter((t) => t !== me).sort((a, b) => rank(a) - rank(b));
  });
  readonly target = computed(() => { const to = this.main()[this.id() ?? '']; return this.list().find((t) => t.id === to) ?? null; });
  /** Sin tirada de ataque, solo salvación: se elige a todos los que alcanza. */
  readonly area = computed(() => { const l = this.blows(), a = l.length === 1 && this.attacks()[l[0].i]; return !!a && bonusOf(a) === null; }); private readonly picks = signal<string[]>([]);
  readonly chosen = computed(() => (this.area() ? this.list().filter((t) => this.picks().includes(t.id)) : this.target() ? [this.target()!] : []));
  readonly ready = computed(() => this.plan().length > 0);
  private readonly plan = computed(() => { if (this.area()) { const { i } = this.blows()[0], attack = this.attacks()[i].name; return this.chosen().map((x) => ({ i, attack, target: x.id })); } const t = this.target(), on = new Set(this.list().map((x) => x.id)); return t ? this.blows().filter((b) => b.i >= 0).map((b) => ({ i: b.i, attack: this.attacks()[b.i]?.name, target: b.to && on.has(b.to) ? b.to : t.id })) : []; });
  /** Fichas que se marcan en el tablero. */
  readonly marks = computed(() => [...new Set(this.plan().map((b) => b.target))]);
  readonly open = computed(() => !!this.id());
  /** En el combate fácil, sin un ataque abierto, se marca a quién apunta quien tiene el turno. */
  readonly shown = computed(() => (this.open() ? this.marks() : this.m.fight()?.aim ?? []));
  constructor() {
    // En el combate fácil, toda la mesa ve a quién apunta quien tiene el turno. Al cerrar el ataque se queda lo elegido, hasta que pase el turno.
    let last = '';
    effect(() => {
      const c = this.m.scene()?.combat; if (!c?.easy || c.wait || !this.open() || this.self()?.id !== c.current) { last = ''; return; }
      const ids = this.marks(), k = ids.join(); if (k !== last) this.m.send({ t: 'target', ids }); last = k;
    });
  }

  aim(id: string, i: number) { this.id.set(id); this.split.set(false); this.picks.set([this.main()[id] ?? '']); const s = this.who()?.sheet; this.blows.set(s ? actionOf(s, i).map((k) => ({ i: k, to: null })) : []); }
  close() { this.id.set(null); this.blows.set([]); }
  /** Tocar otra vez al elegido lo suelta: entonces se tira como siempre, sin objetivo. */
  pick(to: string) { const id = this.id(); if (this.area()) this.picks.update((l) => (l.includes(to) ? l.filter((x) => x !== to) : [...l, to].slice(-20))); else if (id && this.list().some((t) => t.id === to)) this.main.update((l) => ({ ...l, [id]: l[id] === to ? '' : to })); }
  edit(n: number, b: Partial<Blow>) { this.blows.update((l) => l.map((x, j) => (j === n ? { ...x, ...b } : x))); }
  fire(mode: '' | 'adv' | 'dis') { this.dice.attack(this.id()!, this.plan(), mode); }
}
