import { Component, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { bootstrapApplication } from '@angular/platform-browser';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter, RouterOutlet } from '@angular/router';
import { routes } from './app.routes';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, CommonModule],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App {
  protected readonly title = signal('mini-proyecto');
  flakes = Array.from({ length: 50 }).map(() => {
    const size = ((Math.floor(Math.random() * 5) + 1) * 0.2).toFixed(1) + 'vw';
    const leftIni = (Math.floor(Math.random() * 20) - 10) + 'vw';
    const leftEnd = (Math.floor(Math.random() * 20) - 10) + 'vw';
    const left = Math.floor(Math.random() * 100) + 'vw';
    const duration = (5 + Math.floor(Math.random() * 10)) + 's';
    const delay = '-' + Math.floor(Math.random() * 10) + 's';
    return {
      size,
      leftIni,
      leftEnd,
      left,
      animation: `snowfall ${duration} linear infinite`,
      delay
    };
  });
}

bootstrapApplication(App, {
  providers: [
    provideHttpClient(),
    provideRouter(routes)
  ]
});

