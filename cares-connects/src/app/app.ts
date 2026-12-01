import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { SiteAnalytics } from './core/site-analytics';

@Component({
  imports: [RouterOutlet],
  selector: 'app-root',
  template: '<router-outlet />',
})
export class App {
  constructor() {
    inject(SiteAnalytics).start();
  }
}
