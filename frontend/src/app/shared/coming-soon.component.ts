import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';

@Component({
  selector: 'erm-coming-soon', standalone: true, imports: [MatIconModule],
  template: `<div class="page-content"><div class="placeholder"><span class="placeholder-icon"><mat-icon>construction</mat-icon></span><p class="eyebrow">COMING IN A LATER MILESTONE</p><h1 class="page-heading">{{ title }}</h1><p class="page-subtitle">The {{ moduleName }} workspace will be available in a later milestone.</p></div></div>`,
  styles: [`.placeholder{min-height:55vh;display:flex;align-items:center;justify-content:center;flex-direction:column;text-align:center}.placeholder-icon{display:grid;place-items:center;width:58px;height:58px;border-radius:18px;background:#e8f0f8;color:#507ca6}.placeholder-icon mat-icon{font-size:28px;width:28px;height:28px}.eyebrow{margin:22px 0 10px;color:#56799b;font-size:10px;font-weight:800;letter-spacing:.15em}.page-subtitle{margin-top:9px}`],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ComingSoonComponent {
  private readonly route = inject(ActivatedRoute);
  readonly title = this.route.snapshot.data['title'] as string;
  readonly moduleName = this.route.snapshot.data['moduleName'] as string;
}
