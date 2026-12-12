import {bootstrapApplication} from '@angular/platform-browser';
import {provideRouter,withComponentInputBinding} from '@angular/router';
import {provideHttpClient,withFetch} from '@angular/common/http';
import {App} from './app/app';
import {routes} from './app/app.routes';
bootstrapApplication(App,{providers:[provideRouter(routes,withComponentInputBinding()),provideHttpClient(withFetch())]}).catch(console.error);
