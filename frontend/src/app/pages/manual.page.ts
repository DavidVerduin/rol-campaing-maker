import { ChangeDetectionStrategy, Component } from '@angular/core';
import { Manual } from '../manual/manual';
import { Topbar } from '../ui/topbar';

@Component({
  selector: 'page-manual', imports: [Topbar, Manual], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<ui-topbar back="/" heading="Manual"/><main class="page"><app-manual/></main>`, styles: `.page{max-width:760px}`,
})
export class ManualPage {}
