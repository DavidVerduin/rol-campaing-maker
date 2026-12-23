import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Toast } from './core/toast';

@Component({
  selector: 'app-root', imports: [RouterOutlet], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<router-outlet/>
    <div class="toasts" aria-live="polite">@for (t of toast.items(); track t.id) { <div class="t" [class.bad]="t.bad">{{ t.text }}</div> }</div>`,
  styles: `.toasts{position:fixed;top:calc(.8rem + env(safe-area-inset-top));left:50%;transform:translateX(-50%);display:grid;gap:.5rem;z-index:100;width:max-content;max-width:calc(100vw - 2rem);pointer-events:none}
    .t{background:var(--felt-3);border:1px solid var(--leaf);border-radius:10px;padding:.6rem 1rem;box-shadow:0 8px 30px #0008} .t.bad{border-color:var(--wine)}`,
})
export class App { readonly toast = inject(Toast); }
