import {Component,effect,inject,signal,isDevMode} from '@angular/core';
import {RouterLink,RouterLinkActive,RouterOutlet} from '@angular/router';
import {FormsModule} from '@angular/forms';
import {Api,ZoneStore,slot} from './core/api';
import {DataState,Icon,Notice} from './shared/ui';
@Component({selector:'app-root',imports:[RouterLink,RouterLinkActive,RouterOutlet,FormsModule,Icon,Notice,DataState],templateUrl:'./app.html'})
export class App {
  api=inject(Api);zone=inject(ZoneStore);departments=slot();provinces=slot();districts=slot();config=slot();
  theme=signal(this.readTheme());online=signal(navigator.onLine);offlineReady=signal(false);
  readonly navigation=[
    {path:'preparacion',title:'Preparación familiar',icon:'home'},
    {path:'avisos',title:'Avisos oficiales',icon:'bell'},
    {path:'mapas',title:'Inundación y evacuación',icon:'map'},
    {path:'mochila',title:'Mochila de emergencia',icon:'bag'},
    {path:'salud',title:'Salud',icon:'heart'},
    {path:'emergencias',title:'Contactos de emergencia',icon:'phone'},
    {path:'donaciones',title:'Donaciones y ayuda',icon:'donate'}
  ];
  constructor(){effect(()=>{document.documentElement.dataset['theme']=this.theme();document.documentElement.style.colorScheme=this.theme()});
    this.api.load(this.departments,'territorios');this.api.load(this.config,'config');
    effect(()=>{const z=this.zone.zone();this.api.load(this.provinces,'territorios?departamento='+z.dep);this.api.load(this.districts,`territorios?departamento=${z.dep}&provincia=${z.prov}`)});
    window.addEventListener('online',()=>this.online.set(true));window.addEventListener('offline',()=>this.online.set(false));
    if(!isDevMode()&&'serviceWorker' in navigator)this.prepareOffline();
  }
  private readTheme(){try{const t=localStorage.getItem('meteoro.theme');if(t==='light'||t==='dark')return t}catch{}return matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light'}
  toggleTheme(){const next=this.theme()==='light'?'dark':'light';this.theme.set(next);try{localStorage.setItem('meteoro.theme',next)}catch{}}
  skip(event:Event){event.preventDefault();const main=document.getElementById('main');main?.focus();main?.scrollIntoView({block:'start'})}
  private async prepareOffline(){try{
    for(const reg of await navigator.serviceWorker.getRegistrations())if(reg.active?.scriptURL===location.origin+'/sw.js')await reg.unregister();
    await navigator.serviceWorker.register('/prevencion/sw.js',{scope:'/prevencion/'});await navigator.serviceWorker.ready;
    if(!navigator.serviceWorker.controller)await new Promise(r=>navigator.serviceWorker.addEventListener('controllerchange',r,{once:true}));
    await Promise.all(['guias','mochila','contexto','territorios','config'].map(p=>this.api.request(p)));this.offlineReady.set(true);
  }catch{this.offlineReady.set(false)}}
  selectDepartment(event:Event){const s=event.target as HTMLSelectElement;this.zone.department(s.value,s.selectedOptions[0]?.text||'')}
  selectProvince(event:Event){const s=event.target as HTMLSelectElement;this.zone.province(s.value,s.selectedOptions[0]?.text||'')}
  selectDistrict(event:Event){const s=event.target as HTMLSelectElement;this.zone.district(s.value,s.selectedOptions[0]?.text||'')}
}