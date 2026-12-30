import { bootstrapApplication } from '@angular/platform-browser';
import { provideRouter, withComponentInputBinding, withViewTransitions } from '@angular/router';
import { App } from './app/app';
import { pageTransition, touchThrough } from './app/core/transition';
import { routes } from './app/routes';

touchThrough();
bootstrapApplication(App, { providers: [provideRouter(routes, withComponentInputBinding(), withViewTransitions({ skipInitialTransition: true, onViewTransitionCreated: pageTransition }))] }).catch((e) => console.error(e));
