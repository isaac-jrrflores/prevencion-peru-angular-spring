import {Routes} from '@angular/router';
import {Preparation,Alerts,Maps,Backpack,Health,EmergencyContacts,Donations} from './pages';
export const routes:Routes=[
  {path:'',redirectTo:'prevencion/preparacion',pathMatch:'full'},
  {path:'prevencion',redirectTo:'prevencion/preparacion',pathMatch:'full'},
  {path:'prevencion/preparacion',component:Preparation,title:'Preparación familiar · Meteoro IA'},
  {path:'prevencion/avisos',component:Alerts,title:'Avisos oficiales · Meteoro IA'},
  {path:'prevencion/mapas',component:Maps,title:'Inundación y evacuación · Meteoro IA'},
  {path:'prevencion/mochila',component:Backpack,title:'Mochila de emergencia · Meteoro IA'},
  {path:'prevencion/salud',component:Health,title:'Salud y dengue · Meteoro IA'},
  {path:'prevencion/emergencias',component:EmergencyContacts,title:'Emergencias cercanas · Meteoro IA'},
  {path:'prevencion/donaciones',component:Donations,title:'Donaciones verificadas · Meteoro IA'},
  {path:'**',redirectTo:'prevencion/preparacion'}
];
