import { ChangeDetectionStrategy, Component } from '@angular/core';
import { Topbar } from '../ui/topbar';

@Component({
  selector: 'page-home', imports: [Topbar], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<ui-topbar/><main class="page"><h1>Mis campañas</h1><div class="empty"><p>Todavía no hay campañas.</p></div></main>`,
})
export class HomePage {}
