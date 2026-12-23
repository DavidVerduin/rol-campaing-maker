import { computed, inject, Injectable, signal } from '@angular/core';
import { api, get } from '../core/api';
import { Toast } from '../core/toast';
import { Character } from '../sheet/model';
import { Scene, SceneItem, Token } from './model';

/** Estado de la mesa. Las escrituras van por HTTP. */
@Injectable()
export class Mesa {
  private readonly toast = inject(Toast);
  readonly campaign = signal<any>(null); readonly scenes = signal<SceneItem[]>([]); readonly activeId = signal<string | null>(null); readonly scene = signal<Scene | null>(null); readonly characters = signal<Character[]>([]);
  readonly selectedId = signal<string | null>(null);
  readonly selected = computed(() => this.scene()?.tokens.find((t) => t.id === this.selectedId()) ?? null);
  readonly isDM = computed(() => !!this.campaign()?.isDM);

  async open(id: string, sceneId?: string | null) {
    this.campaign.set(await get(`/campaigns/${id}`));
    await Promise.all([this.loadScenes(), this.loadCharacters()]);
    const want = sceneId ?? this.activeId() ?? this.scenes()[0]?.id;
    if (want) await this.view(want);
  }
  async loadCharacters() { this.characters.set(await get(`/campaigns/${this.campaign().id}/characters`)); }
  async loadScenes() { const r = await get(`/campaigns/${this.campaign().id}/scenes`); this.scenes.set(r.scenes); this.activeId.set(r.activeId); }
  async view(id: string) { await this.toast.try(async () => { if (this.scene()?.id !== id) this.selectedId.set(null); this.scene.set(await get(`/scenes/${id}`)); }); }
  /** Escritura + refresco del escenario. */
  async write<T = any>(method: string, url: string, body?: unknown): Promise<T | undefined> {
    const r = await this.toast.try(() => api<T>(method, url, body));
    await this.refresh();
    return r;
  }
  async refresh() { const s = this.scene(); if (s) await this.view(s.id); await this.loadScenes(); }
  patchScene(b: object) { return this.write('PATCH', `/scenes/${this.scene()!.id}`, b); }
  patchToken(id: string, b: Partial<Token>) {
    this.scene.update((s) => s && { ...s, tokens: s.tokens.map((t) => (t.id === id ? { ...t, ...b } : t)) }); // se ve al instante
    return this.write('PATCH', `/tokens/${id}`, b);
  }
  async activate(id: string) { await this.write('PUT', `/campaigns/${this.campaign().id}/active-scene`, { id }); }
}
