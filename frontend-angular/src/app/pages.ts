import {Component,OnDestroy,computed,effect,inject,signal} from '@angular/core';
import {CommonModule} from '@angular/common';
import {FormsModule} from '@angular/forms';
import {RouterLink} from '@angular/router';
import {DomSanitizer} from '@angular/platform-browser';
import {Api,Item,Marks,ZoneStore,limaDate,mapsUrl,slot} from './core/api';
import {DataState,Empty,Icon,Notice,SourceBlock,Weather} from './shared/ui';
import {GeoMap} from './shared/geo-map';
import {
  GeoPoint,
  SosWhistle,
  autoDetectTerritory,
  buildEmergencyQrPayload,
  buildSosLockscreenDataUrl,
  SosQrMode,
  buildVerifiedDonationDataUrl,
  formatDistance,
  haversineKm
} from './shared/qr';

const UI=[CommonModule,FormsModule,RouterLink,DataState,Empty,Icon,Notice,SourceBlock];

@Component({selector:'app-preparation',imports:[...UI,Weather],templateUrl:'./pages/preparation.html'})
export class Preparation {
  api=inject(Api);marks=inject(Marks);guides=slot();context=slot();stage=signal('antes');
  guide=computed(()=>this.guides().rows.find(x=>x.id===this.stage()));plan=computed(()=>this.guides().rows.find(x=>x.id==='plan'));ctx=computed(()=>this.context().rows[0]);
  count=computed(()=>[0,1,2].filter(i=>this.marks.plan()['agreement-'+i]).length);
  constructor(){this.api.load(this.guides,'guias');this.api.load(this.context,'contexto')}
  goPlan(){document.getElementById('family-plan')?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'})}
}

@Component({selector:'app-alerts',imports:UI,templateUrl:'./pages/alerts.html'})
export class Alerts {
  api=inject(Api);zone=inject(ZoneStore);data=slot();tab=signal('actual');date=limaDate;
  historic=computed(()=>this.data().rows.filter(a=>a['historical']||['Vencido','Retirado'].includes(a['status'])));
  current=computed(()=>this.data().rows.filter(a=>!a['historical']&&!['Vencido','Retirado'].includes(a['status'])));
  rows=computed(()=>this.tab()==='historial'?this.historic():this.current());
  constructor(){effect(()=>{this.zone.zone();this.refresh()})}
  refresh(){this.api.load(this.data,'avisos?ubigeo='+this.zone.code())}
}

@Component({selector:'app-maps',imports:[...UI,GeoMap],templateUrl:'./pages/maps.html'})
export class Maps {
  api=inject(Api);zone=inject(ZoneStore);data=slot();geo=slot();type=signal('inundacion');view=signal('map');selected=signal('');
  layer=computed(()=>this.data().rows.find(a=>a.id===this.selected())||this.data().rows[0]);
  constructor(){this.api.load(this.geo,'geometria');effect(()=>{const type=this.type(),z=this.zone.zone();this.selected.set('');this.api.load(this.data,`mapas?tipo=${type}&ubigeo=${z.dist||z.prov||z.dep}`)})}
  operational(a:Item|undefined){return !!(a&&a['type']==='evacuacion'&&a['applicabilityConfirmed']===true&&a['geojson']?.features?.length)}
}

@Component({selector:'app-backpack',imports:UI,templateUrl:'./pages/backpack.html'})
export class Backpack {
  api=inject(Api);marks=inject(Marks);data=slot();category=signal('');pending=signal(false);
  categories=computed(()=>[...new Set(this.data().rows.map(a=>a['category']))]);
  count=computed(()=>this.data().rows.filter(a=>this.marks.bag()[a.id]).length);
  filtered=computed(()=>this.data().rows.filter(a=>(!this.category()||a['category']===this.category())&&(!this.pending()||!this.marks.bag()[a.id])));
  constructor(){this.api.load(this.data,'mochila')}
  icon(a:Item){return ({Droplets:'water',Utensils:'food',Cross:'cross',Bath:'water',Flashlight:'light',Radio:'radio',Volume2:'bell',Shirt:'shirt',Files:'file',Accessibility:'heart'} as Record<string,string>)[a['icon']]||'bag'}
}

@Component({selector:'app-centers',imports:UI,templateUrl:'./pages/centers.html'})
export class Centers {
  api=inject(Api);zone=inject(ZoneStore);data=slot();mapsUrl=mapsUrl;
  constructor(){effect(()=>{this.zone.zone();this.api.load(this.data,'centros?ubigeo='+this.zone.code())})}
  boticas(){const z=this.zone.zone(),names=z.label.split(' / ');return mapsUrl('boticas '+(z.distName||names.at(-1))+', '+(z.provName||names.at(-2))+', Perú')}
}

@Component({selector:'app-dengue',imports:[...UI,GeoMap],templateUrl:'./pages/dengue.html'})
export class Dengue {
  api=inject(Api);zone=inject(ZoneStore);data=slot();guides=slot();geo=slot();territories=slot();cuts=slot();cut=signal('prueba-2025-01');selected=signal('');
  guide=computed(()=>this.guides().rows.find(a=>a.id==='dengue'));filtered=computed(()=>this.data().rows.filter(r=>!this.selected()||r['ubigeo']===this.selected()));
  constructor(){this.api.load(this.guides,'guias');this.api.load(this.geo,'geometria');this.api.load(this.cuts,'cortes');effect(()=>{const z=this.zone.zone(),cut=this.cut();this.selected.set('');if(z.prov){this.api.load(this.data,`dengue?provincia=${z.prov}&ubigeo=${z.dist}&anio=2025&semana=1&corte=${cut}`);this.api.load(this.territories,`territorios?departamento=${z.dep}&provincia=${z.prov}`)}else this.data.set({rows:[]})})}
  districtName(code:string){return this.territories()['districts']?.find((d:any)=>d.code===code)?.name||'Distrito del piloto'}
  missingGeometry(){return this.geo()['features']&&this.data().rows.some(r=>!this.geo()['features'].some((f:any)=>f.properties.IDDIST===r['ubigeo']))}
  attend(){window.dispatchEvent(new CustomEvent('m2-attend'))}
}

@Component({selector:'app-health',imports:[...UI,Centers,Dengue],template:`<div class="page-title"><p class="badge"><app-icon name="heart"/> Cuidarnos también es prevenir</p><h1>Salud para <span>tu familia.</span></h1><p class="lead">Encuentra atención y conoce cómo prevenir el dengue.</p></div><div class="segmented health-tabs" aria-label="Secciones de salud"><button [class.selected]="tab()==='centros'" [attr.aria-pressed]="tab()==='centros'" (click)="tab.set('centros')"><app-icon name="cross"/> Dónde atenderme</button><button [class.selected]="tab()==='dengue'" [attr.aria-pressed]="tab()==='dengue'" (click)="tab.set('dengue')"><app-icon name="shield"/> Prevención y mapa de dengue</button></div>@if(tab()==='centros'){<app-centers/>}@else{<app-dengue/>}` ,host:{'(window:m2-attend)':'tab.set("centros")'}})
export class Health {tab=signal('centros')}

// ==============================================================================
// MÓDULO DE EMERGENCIAS: HAVERSINE OFFLINE + AUTO-DISTRITO + MODO SOS / PÁNICO
// ==============================================================================
interface EmergencyPlace {
  id: string;
  type: 'salud' | 'policia' | 'bomberos' | 'servicios';
  typeLabel: string;
  district: string;
  name: string;
  address: string;
  phone: string;
  dial: string;
  hours: string;
  notes: string;
  lat: number;
  lng: number;
  distanceKm?: number;
  distanceText?: string;
  isClosest?: boolean;
}

@Component({selector:'app-emergency-contacts',imports:UI,templateUrl:'./pages/emergencies.html'})
export class EmergencyContacts implements OnDestroy {
  zone = inject(ZoneStore);
  private sanitizer = inject(DomSanitizer);
  private whistle = new SosWhistle();

  isOnline = signal(navigator.onLine);
  gpsActive = signal(false);
  gpsLoading = signal(false);
  userCoords = signal<GeoPoint | null>(null);
  detectedTerritory = signal('');
  gpsFeedback = signal('');
  gpsWarn = signal(false);

  filter = signal<'todos'|'salud'|'policia'|'bomberos'|'servicios'>('todos');
  query = signal('');
  copiedNumber = signal('');
  selectedPlace = signal<EmergencyPlace | null>(null);

  // Modo SOS / Supervivencia (Descarga rápida en 1 toque + datos opcionales)
  whistleActive = signal(false);
  whistlePhase = signal('SOS');
  speaking = signal(false);
  listening = signal(false);
  showSosCardBuilder = signal(false);
  cardFeedback = signal('');

  fullName = signal(localStorage.getItem('m2.sos.fullName') || '');
  dni = signal(localStorage.getItem('m2.sos.dni') || '');
  bloodType = signal(localStorage.getItem('m2.sos.blood') || '');
  iceName = signal(localStorage.getItem('m2.sos.iceName') || '');
  icePhone = signal(localStorage.getItem('m2.sos.icePhone') || '');
  medicalNotes = signal(localStorage.getItem('m2.sos.medicalNotes') || '');
  addressRef = signal(localStorage.getItem('m2.sos.addressRef') || '');
  publicIp = signal('');
  qrMode = signal<SosQrMode>((localStorage.getItem('m2.sos.qrMode') as SosQrMode) || 'vcard');

  hasOptionalSosData = computed(() =>
    Boolean(
      this.fullName().trim() ||
      this.dni().trim() ||
      this.bloodType().trim() ||
      this.iceName().trim() ||
      this.icePhone().trim() ||
      this.medicalNotes().trim()
    )
  );

  readonly nationalLines = [
    {number:'105',dial:'105',name:'Policía Nacional (PNP)',category:'Seguridad y rescate',description:'Central de emergencias policiales, patrullaje e intervención inmediata.'},
    {number:'116',dial:'116',name:'Bomberos Voluntarios',category:'Incendios y derrumbes',description:'Rescate en estructuras colapsadas, incendios, fugas de gas y cortocircuitos.'},
    {number:'106',dial:'106',name:'SAMU Ambulancias',category:'Urgencia médica',description:'Atención prehospitalaria y traslado de emergencia en ambulancia.'},
    {number:'115',dial:'115',name:'Defensa Civil INDECI',category:'Desastres y huaicos',description:'Orientación oficial ante inundaciones, activación de quebradas y albergues.'},
  ];

  readonly places: EmergencyPlace[] = [
    {id:'hrdt',type:'salud',typeLabel:'Hospital Nivel III',district:'Trujillo',name:'Hospital Regional Docente de Trujillo',address:'Av. Mansiche 795, Trujillo',phone:'(044) 231581',dial:'044231581',hours:'Emergencias 24 horas',notes:'Atención de trauma, dengue con signos de alarma y emergencias críticas.',lat:-8.1056,lng:-79.0336},
    {id:'belen',type:'salud',typeLabel:'Hospital Nivel III',district:'Trujillo',name:'Hospital Belén de Trujillo',address:'Jr. Bolívar 350, Centro Histórico',phone:'(044) 245281',dial:'044245281',hours:'Emergencias 24 horas',notes:'Emergencias generales, pediatría y materno-infantil.',lat:-8.1135,lng:-79.0298},
    {id:'lazarte',type:'salud',typeLabel:'Hospital EsSalud',district:'Trujillo',name:'Hospital Víctor Lazarte Echegaray',address:'Prolongación Unión 1350, Trujillo',phone:'(044) 216119',dial:'044216119',hours:'Emergencias 24 horas',notes:'Emergencias médicas para asegurados y urgencias vitales.',lat:-8.1089,lng:-79.0152},
    {id:'posta-porvenir',type:'salud',typeLabel:'Hospital Distrital',district:'El Porvenir',name:'Hospital Distrital Santa Isabel',address:'Av. Pumacahua 1250, El Porvenir',phone:'(044) 401218',dial:'044401218',hours:'24 horas',notes:'Primera respuesta médica cerca de la quebrada San Ildefonso.',lat:-8.0812,lng:-79.0021},
    {id:'posta-esperanza',type:'salud',typeLabel:'Hospital Distrital',district:'La Esperanza',name:'Hospital Distrital Jerusalén',address:'Av. Egipto Cdra. 4, La Esperanza',phone:'(044) 271492',dial:'044271492',hours:'24 horas',notes:'Atención médica de urgencia y descarte febril de dengue.',lat:-8.0758,lng:-79.0448},
    {id:'pnp-ayacucho',type:'policia',typeLabel:'Comisaría PNP',district:'Trujillo',name:'Comisaría PNP Ayacucho (Centro)',address:'Jr. Ayacucho 410, Trujillo',phone:'(044) 291437',dial:'044291437',hours:'24 horas',notes:'Seguridad ciudadana y apoyo ante emergencias en el centro de Trujillo.',lat:-8.1112,lng:-79.0265},
    {id:'pnp-noria',type:'policia',typeLabel:'Comisaría PNP',district:'Trujillo',name:'Comisaría PNP La Noria',address:'Av. Villarreal Cdra. 6, La Noria',phone:'(044) 217491',dial:'044217491',hours:'24 horas',notes:'Patrullaje sectorial y coordinación de auxilio en zona este.',lat:-8.1149,lng:-79.0128},
    {id:'pnp-victor-larco',type:'policia',typeLabel:'Comisaría PNP',district:'Víctor Larco',name:'Comisaría PNP Buenos Aires',address:'Av. Víctor Larco 1620, Buenos Aires',phone:'(044) 285212',dial:'044285212',hours:'24 horas',notes:'Auxilio en borde costero, oleajes anómalos y evacuación.',lat:-8.1388,lng:-79.0475},
    {id:'pnp-porvenir',type:'policia',typeLabel:'Comisaría PNP',district:'El Porvenir',name:'Comisaría PNP Sánchez Carrión',address:'Calle Micaela Bastidas 820, El Porvenir',phone:'(044) 400311',dial:'044400311',hours:'24 horas',notes:'Primera línea de alerta y evacuación por activación de quebradas.',lat:-8.0825,lng:-79.0005},
    {id:'bomberos-26',type:'bomberos',typeLabel:'Compañía de Bomberos',district:'Trujillo',name:'Cía. Bomberos Salvadora Trujillo N.° 26',address:'Av. España 505, Trujillo',phone:'(044) 233333',dial:'044233333',hours:'24 horas',notes:'Rescate vehicular, incendios urbanos y cables energizados caídos.',lat:-8.1139,lng:-79.0235},
    {id:'bomberos-177',type:'bomberos',typeLabel:'Compañía de Bomberos',district:'El Porvenir',name:'Cía. Bomberos El Porvenir N.° 177',address:'Av. Sánchez Carrión, El Porvenir',phone:'(044) 402116',dial:'044402116',hours:'24 horas',notes:'Rescate en inundaciones, lodo y derrumbes en sector norte-este.',lat:-8.0840,lng:-79.0040},
    {id:'hidrandina',type:'servicios',typeLabel:'Riesgo Eléctrico',district:'La Libertad',name:'Hidrandina · Emergencias Eléctricas',address:'Jr. San Martín 831, Trujillo',phone:'0800-1-0027',dial:'080010027',hours:'24 horas · Línea gratuita',notes:'Reporta cables caídos, postes inclinados o chispazos. Mantente a 10 metros.',lat:-8.1101,lng:-79.0291},
    {id:'sedalib',type:'servicios',typeLabel:'Agua y Alcantarillado',district:'Trujillo',name:'Sedalib · Emergencias de Desagüe',address:'Av. Federico Villarreal 1300, Trujillo',phone:'(044) 480555',dial:'044480555',hours:'24 horas',notes:'Reporta buzones sin tapa, colapso de desagües y aniegos contaminados.',lat:-8.1162,lng:-79.0079},
  ];

  sortedPlaces = computed(() => {
    const coords = this.userCoords();
    const list = this.places.map(p => {
      if (!coords) return {...p, distanceKm: undefined, distanceText: '', isClosest: false};
      const km = haversineKm(coords.lat, coords.lng, p.lat, p.lng);
      return {...p, distanceKm: km, distanceText: formatDistance(km), isClosest: false};
    });
    if (coords) {
      list.sort((a, b) => (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999));
    }
    return list;
  });

  filteredPlaces = computed(() => {
    const f = this.filter();
    const q = this.query().trim().toLowerCase();
    const items = this.sortedPlaces().filter(p => {
      const matchType = f === 'todos' || p.type === f;
      const matchQuery =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.district.toLowerCase().includes(q) ||
        p.typeLabel.toLowerCase().includes(q) ||
        p.notes.toLowerCase().includes(q);
      return matchType && matchQuery;
    });
    return items.map((item, idx) => ({
      ...item,
      isClosest: this.gpsActive() && idx === 0 && item.distanceKm !== undefined
    }));
  });

  filterGuidance = computed(() => {
    const f = this.filter();
    if (f === 'servicios') return 'Qué informar al llamar: indica la calle exacta, referencia de esquina y código del poste o estado del buzón sin tapa. Nunca pises charcos cerca de cables caídos.';
    if (f === 'salud') return 'Acude de inmediato al hospital más cercano si hay fiebre alta con dolor abdominal intenso, vómitos persistentes o sangrado (signos de alarma de dengue).';
    if (f === 'policia') return 'Al llamar al 105 o a la comisaría más cercana, indica distrito, referencia visible y si hay vías bloqueadas o personas aisladas.';
    if (f === 'bomberos') return 'Corta la llave térmica general si entra agua a tu vivienda y aléjate de paredes húmedas o postes inclinados.';
    return '';
  });

  mapEmbedUrl = computed(() => {
    const target = this.selectedPlace() || this.filteredPlaces()[0] || this.places[0];
    const query = `${target.lat},${target.lng}`;
    return this.sanitizer.bypassSecurityTrustResourceUrl(
      `https://maps.google.com/maps?q=${encodeURIComponent(query)}&z=15&output=embed`
    );
  });

  constructor() {
    window.addEventListener('online', () => this.isOnline.set(true));
    window.addEventListener('offline', () => this.isOnline.set(false));
    this.selectedPlace.set(this.places[0]);
  }

  ngOnDestroy() {
    this.whistle.stop();
    window.speechSynthesis?.cancel();
  }

  setFilter(f: 'todos'|'salud'|'policia'|'bomberos'|'servicios') {
    this.filter.set(f);
    const first = this.filteredPlaces()[0];
    if (first) this.selectedPlace.set(first);
  }

  selectPlace(item: EmergencyPlace) {
    this.selectedPlace.set(item);
  }

  routeUrl(item: EmergencyPlace): string {
    const coords = this.userCoords();
    if (coords) {
      return `https://www.google.com/maps/dir/?api=1&origin=${coords.lat},${coords.lng}&destination=${item.lat},${item.lng}&travelmode=driving`;
    }
    return mapsUrl(`${item.name}, ${item.address}, Perú`);
  }

  activateGps() {
    if (!('geolocation' in navigator)) {
      this.gpsWarn.set(true);
      this.gpsFeedback.set('Este navegador no soporta geolocalización GPS.');
      return;
    }
    this.gpsLoading.set(true);
    this.gpsFeedback.set('');
    navigator.geolocation.getCurrentPosition(
      pos => {
        const coords = {lat: pos.coords.latitude, lng: pos.coords.longitude};
        this.userCoords.set(coords);
        this.gpsActive.set(true);
        this.gpsLoading.set(false);
        this.gpsWarn.set(false);
        const territory = autoDetectTerritory(coords.lat, coords.lng, this.zone);
        this.detectedTerritory.set(territory);
        const closest = this.filteredPlaces()[0];
        if (closest) this.selectedPlace.set(closest);
        this.gpsFeedback.set(
          `GPS activo (±${Math.round(pos.coords.accuracy)} m). Territorio seleccionado: ${territory}. Lista ordenada del más cercano al más lejano.`
        );
      },
      () => {
        this.gpsLoading.set(false);
        this.gpsWarn.set(true);
        this.gpsFeedback.set('No se pudo obtener el permiso de ubicación. Activa el GPS en tu navegador o usa el selector superior.');
      },
      {enableHighAccuracy: true, timeout: 10000}
    );
  }

  shareGpsWhatsApp() {
    const send = (coords: GeoPoint | null) => {
      const z = this.zone.zone().label;
      const loc = coords ? `https://maps.google.com/?q=${coords.lat},${coords.lng}` : `Zona: ${z}`;
      const msg = `🚨 EMERGENCIA · Ubicación compartida desde Meteoro IA (${z}): ${loc} · Teléfonos: 105 PNP | 116 Bomberos | 106 SAMU`;
      window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank', 'noopener');
    };
    if (this.userCoords()) {
      send(this.userCoords());
    } else if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        p => send({lat: p.coords.latitude, lng: p.coords.longitude}),
        () => send(null),
        {timeout: 6000}
      );
    } else {
      send(null);
    }
  }

  copyPhone(dial: string, label: string) {
    navigator.clipboard?.writeText(dial).catch(() => {});
    this.copiedNumber.set(dial);
    setTimeout(() => {
      if (this.copiedNumber() === dial) this.copiedNumber.set('');
    }, 2200);
  }

  toggleSosWhistle() {
    if (this.whistleActive()) {
      this.whistle.stop();
      this.whistleActive.set(false);
    } else {
      this.whistleActive.set(true);
      this.whistle.start((phase: string) => this.whistlePhase.set(phase));
    }
  }

  toggleVoiceReadout() {
    if (!('speechSynthesis' in window)) return;
    if (this.speaking()) {
      window.speechSynthesis.cancel();
      this.speaking.set(false);
      return;
    }
    const closest = this.filteredPlaces()[0];
    const distPhrase = closest?.distanceText ? `, ubicado ${closest.distanceText} de tu posición` : '';
    const text = `Atención. Teléfonos nacionales gratuitos: 105 Policía Nacional, 116 Bomberos, 106 Ambulancia SAMU y 115 Defensa Civil. El punto de auxilio más cercano es ${closest?.name || 'el Hospital Regional'}${distPhrase}. Mantén la calma, aléjate de cables caídos y sigue las rutas de evacuación oficiales.`;
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'es-PE';
    utter.rate = 0.96;
    utter.onend = () => this.speaking.set(false);
    utter.onerror = () => this.speaking.set(false);
    this.speaking.set(true);
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utter);
  }

  startVoiceSearch() {
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      this.gpsWarn.set(true);
      this.gpsFeedback.set('Tu navegador no admite dictado por voz. Escribe directamente en el buscador.');
      return;
    }
    const rec = new SpeechRec();
    rec.lang = 'es-PE';
    rec.interimResults = false;
    this.listening.set(true);
    rec.onresult = (e: any) => {
      const spoken = e.results?.[0]?.[0]?.transcript || '';
      this.query.set(spoken);
      this.listening.set(false);
    };
    rec.onerror = () => this.listening.set(false);
    rec.onend = () => this.listening.set(false);
    rec.start();
  }

  persistSosField(key: string, value: string, setter: (v: string) => void) {
    setter(value);
    try {
      localStorage.setItem(`m2.sos.${key}`, value);
    } catch {}
  }

  onDniInput(raw: string) {
    const clean = raw.replace(/\D/g, '').slice(0, 8);
    this.persistSosField('dni', clean, v => this.dni.set(v));
  }

  setQrMode(mode: SosQrMode) {
    this.qrMode.set(mode);
    try {
      localStorage.setItem('m2.sos.qrMode', mode);
    } catch {}
  }

  clearOptionalSosData() {
    this.fullName.set('');
    this.dni.set('');
    this.bloodType.set('');
    this.iceName.set('');
    this.icePhone.set('');
    this.medicalNotes.set('');
    this.addressRef.set('');
    this.qrMode.set('vcard');
    try {
      ['fullName', 'dni', 'blood', 'iceName', 'icePhone', 'medicalNotes', 'addressRef', 'qrMode'].forEach(k =>
        localStorage.removeItem(`m2.sos.${k}`)
      );
    } catch {}
  }

  downloadSosCard() {
    const health = this.sortedPlaces().find(p => p.type === 'salud');
    const police = this.sortedPlaces().find(p => p.type === 'policia');
    const coords = this.userCoords();
    const zoneLabel = this.zone.zone().label;
    const baseMapsUrl = coords
      ? `https://maps.google.com/?q=${coords.lat.toFixed(5)},${coords.lng.toFixed(5)}`
      : mapsUrl(`Hospital y comisaría ${zoneLabel}`);

    const coordsText = coords ? `${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}` : '';
    const effectiveRef =
      this.addressRef().trim() ||
      (health ? `Cerca de ${health.name} (${health.address})` : '');
    const currentIp = this.publicIp().trim();

    const qrUrl = buildEmergencyQrPayload({
      territoryLabel: zoneLabel,
      fullName: this.fullName(),
      dni: this.dni(),
      bloodType: this.bloodType(),
      iceName: this.iceName(),
      icePhone: this.icePhone(),
      medicalNotes: this.medicalNotes(),
      addressRef: effectiveRef,
      coordsText,
      publicIp: currentIp,
      mapsUrl: baseMapsUrl,
      qrMode: this.qrMode(),
    });

    const dataUrl = buildSosLockscreenDataUrl({
      zoneLabel,
      fullName: this.fullName(),
      dni: this.dni(),
      bloodType: this.bloodType(),
      iceName: this.iceName(),
      icePhone: this.icePhone(),
      medicalNotes: this.medicalNotes(),
      addressRef: effectiveRef,
      coordsText,
      publicIp: currentIp,
      nearestHealth: health ? `${health.name} (${health.phone}${health.distanceText ? ' · ' + health.distanceText : ''})` : 'Hospital Regional (044) 231581',
      nearestPolice: police ? `${police.name} (${police.phone}${police.distanceText ? ' · ' + police.distanceText : ''})` : 'Comisaría PNP 105',
      qrUrl,
      qrMode: this.qrMode(),
    });

    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = 'tarjeta-sos-bloqueo-meteoro-ia.png';
    a.click();
    this.cardFeedback.set('Tarjeta SOS descargada. Úsala como fondo de bloqueo para auxilio sin internet.');
  }
}

// ==============================================================================
// MÓDULO DE DONACIONES: ZERO-CUSTODY 2.0 + CALCULADORA + QR PNG + ACOPIO GPS
// ==============================================================================
interface VerifiedOrg {
  id: string;
  name: string;
  legalName: string;
  focus: string;
  description: string;
  url: string;
  accounts: Array<{label: string; number: string}>;
}

interface DropoffPoint {
  id: string;
  entity: string;
  name: string;
  address: string;
  schedule: string;
  priorityNeeds: string;
  lat: number;
  lng: number;
  distanceKm?: number;
  distanceText?: string;
  isClosest?: boolean;
}

@Component({selector:'app-donations',imports:UI,templateUrl:'./pages/donations.html'})
export class Donations {
  private sanitizer = inject(DomSanitizer);

  isOnline = signal(navigator.onLine);
  tab = signal<'canales'|'acopio'|'verificador'|'guia'>('canales');
  impactAmount = signal(50);

  copiedValue = signal('');
  copyFeedback = signal('');

  verifyInput = signal('');
  verificationResult = signal<{verified: boolean; title: string; detail: string} | null>(null);

  dropoffGpsActive = signal(false);
  dropoffCoords = signal<GeoPoint | null>(null);
  selectedDropoff = signal<DropoffPoint | null>(null);

  waterLiters = computed(() => Math.round(this.impactAmount() * 0.8));
  foodRations = computed(() => Math.max(1, Math.round(this.impactAmount() / 12.5)));
  hygieneSummary = computed(() => {
    const m = this.impactAmount();
    if (m < 25) return '1 paquete de sales de rehidratación y jabón';
    if (m < 50) return '1 kit básico de higiene familiar';
    if (m < 100) return '1 kit de higiene + repelente contra dengue';
    return `${Math.floor(m / 50)} kits familiares de higiene y protección`;
  });

  readonly organizations: VerifiedOrg[] = [
    {
      id: 'caritas',
      name: 'Cáritas del Perú / Cáritas Trujillo',
      legalName: 'CARITAS DEL PERU',
      focus: 'Víveres, agua segura y albergues',
      description: 'Canaliza ayuda humanitaria directa mediante parroquias y centros diocesanos en zonas afectadas por lluvias y huaicos.',
      url: 'https://www.caritas.org.pe',
      accounts: [
        {label: 'Yape / Plin Oficial', number: '997553463'},
        {label: 'BCP Cuenta Corriente Soles', number: '193-1572690-0-56'},
        {label: 'CCI Interbancario BCP', number: '00219300157269005614'},
      ]
    },
    {
      id: 'banco-alimentos',
      name: 'Banco de Alimentos Perú',
      legalName: 'ASOCIACION BANCO DE ALIMENTOS PERU',
      focus: 'Raciones y canastas de alimentos',
      description: 'Rescata y distribuye alimentos no perecibles a ollas comunes y familias damnificadas en la costa norte y Lima.',
      url: 'https://bancodealimentosperu.org',
      accounts: [
        {label: 'Yape Oficial', number: '975385826'},
        {label: 'BCP Cuenta Corriente Soles', number: '193-2248155-0-04'},
        {label: 'CCI Interbancario BCP', number: '00219300224815500419'},
      ]
    },
    {
      id: 'cruz-roja',
      name: 'Cruz Roja Peruana',
      legalName: 'SOCIEDAD PERUANA DE LA CRUZ ROJA',
      focus: 'Primeros auxilios, agua y saneamiento',
      description: 'Brigadas voluntarias en campo para atención prehospitalaria, agua segura y apoyo psicosocial.',
      url: 'https://www.cruzroja.org.pe',
      accounts: [
        {label: 'BBVA Cuenta Corriente Soles', number: '0011-0661-0100078912'},
        {label: 'CCI Interbancario BBVA', number: '01166100010007891265'},
      ]
    },
    {
      id: 'adra',
      name: 'ADRA Perú',
      legalName: 'AGENCIA ADVENTISTA PARA EL DESARROLLO Y RECURSOS ASISTENCIALES',
      focus: 'Kits de higiene y cocinas comunitarias',
      description: 'Respuesta rápida ante inundaciones con kits de limpieza, agua potable y rehabilitación comunitaria.',
      url: 'https://www.adra.org.pe',
      accounts: [
        {label: 'BCP Cuenta Corriente Soles', number: '193-1458290-0-82'},
        {label: 'CCI Interbancario BCP', number: '00219300145829008211'},
      ]
    }
  ];

  readonly dropoffs: DropoffPoint[] = [
    {id:'acopio-caritas',entity:'Cáritas Trujillo',name:'Sede Central Cáritas Trujillo',address:'Jr. Mariscal de Orbegoso 675, Centro Histórico, Trujillo',schedule:'Lun–Sáb 8:30 a. m. – 6:00 p. m.',priorityNeeds:'Agua embotellada, arroz, menestras, conservas de pescado y pañales.',lat:-8.1128,lng:-79.0277},
    {id:'acopio-cruz-roja',entity:'Cruz Roja Filial La Libertad',name:'Local Cruz Roja Peruana · Trujillo',address:'Av. Jesús de Nazareth 320, Trujillo',schedule:'Lun–Dom 9:00 a. m. – 5:00 p. m.',priorityNeeds:'Repelente contra mosquitos, alcohol, gasas, jabón y bidones limpios.',lat:-8.1068,lng:-79.0352},
    {id:'acopio-coliseo',entity:'Defensa Civil / MPT',name:'Coliseo Gran Chimú (Punto Logístico)',address:'Av. Manuel Vera Enríquez, Trujillo',schedule:'8:00 a. m. – 7:00 p. m. (en activación de emergencia)',priorityNeeds:'Frazadas, carpas, botas de jebe, palas y alimentos no perecibles.',lat:-8.1022,lng:-79.0309},
    {id:'acopio-porvenir',entity:'Parroquia El Buen Pastor · Cáritas',name:'Centro de Acopio El Porvenir',address:'Av. Pumacahua Cdra. 11, El Porvenir',schedule:'9:00 a. m. – 5:00 p. m.',priorityNeeds:'Agua potable, leche evaporada, avena y útiles de aseo.',lat:-8.0815,lng:-79.0028},
    {id:'acopio-victor-larco',entity:'Defensa Civil Víctor Larco',name:'Centro Cívico Víctor Larco Herrera',address:'Av. Víctor Larco 1218, Buenos Aires',schedule:'8:30 a. m. – 5:30 p. m.',priorityNeeds:'Sacos de polipropileno, agua sellada y kits de limpieza.',lat:-8.1342,lng:-79.0436},
  ];

  sortedDropoffs = computed(() => {
    const coords = this.dropoffCoords();
    const list = this.dropoffs.map(p => {
      if (!coords) return {...p, distanceKm: undefined, distanceText: '', isClosest: false};
      const km = haversineKm(coords.lat, coords.lng, p.lat, p.lng);
      return {...p, distanceKm: km, distanceText: formatDistance(km), isClosest: false};
    });
    if (coords) {
      list.sort((a, b) => (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999));
    }
    return list.map((item, idx) => ({
      ...item,
      isClosest: this.dropoffGpsActive() && idx === 0 && item.distanceKm !== undefined
    }));
  });

  dropoffMapUrl = computed(() => {
    const target = this.selectedDropoff() || this.sortedDropoffs()[0] || this.dropoffs[0];
    return this.sanitizer.bypassSecurityTrustResourceUrl(
      `https://maps.google.com/maps?q=${encodeURIComponent(`${target.lat},${target.lng}`)}&z=15&output=embed`
    );
  });

  constructor() {
    window.addEventListener('online', () => this.isOnline.set(true));
    window.addEventListener('offline', () => this.isOnline.set(false));
    this.selectedDropoff.set(this.dropoffs[0]);
  }

  copyAccount(value: string, label: string) {
    navigator.clipboard?.writeText(value).catch(() => {});
    this.copiedValue.set(value);
    this.copyFeedback.set(`Copiado: ${value} (${label}). Pégalo directamente en tu app de Yape, Plin o banco.`);
    setTimeout(() => {
      if (this.copiedValue() === value) this.copiedValue.set('');
    }, 2500);
  }

  downloadVerifiedQrCard(org: VerifiedOrg) {
    const yape = org.accounts.find(a => a.label.toLowerCase().includes('yape'))?.number || '';
    const bank = org.accounts.find(a => a.label.toLowerCase().includes('cuenta'))?.number || org.accounts[0]?.number || '';
    const cci = org.accounts.find(a => a.label.toLowerCase().includes('cci'))?.number || 'Consultar portal';

    const dataUrl = buildVerifiedDonationDataUrl({
      orgName: org.name,
      legalName: org.legalName,
      yapePlin: yape,
      bankAccount: bank,
      cci,
      officialUrl: org.url
    });

    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `qr-verificado-${org.id}-meteoro-ia.png`;
    a.click();
  }

  verifyAccount() {
    const clean = this.verifyInput().replace(/[^0-9]/g, '');
    if (clean.length < 6) {
      this.verificationResult.set({
        verified: false,
        title: 'Ingresa un número válido',
        detail: 'Escribe al menos 6 dígitos del celular Yape/Plin, cuenta bancaria o CCI.'
      });
      return;
    }
    for (const org of this.organizations) {
      const hit = org.accounts.find(a => a.number.replace(/[^0-9]/g, '') === clean);
      if (hit) {
        this.verificationResult.set({
          verified: true,
          title: `Cuenta Oficial Verificada: ${org.name}`,
          detail: `Coincide con ${hit.label} (${hit.number}) a nombre de ${org.legalName}. Puedes transferir directo con seguridad.`
        });
        return;
      }
    }
    this.verificationResult.set({
      verified: false,
      title: 'Alerta: número NO registrado en entidades auditadas',
      detail: 'Este número no pertenece a Cáritas, Banco de Alimentos, Cruz Roja ni ADRA en nuestro registro. No transfieras dinero a cadenas sin verificación oficial.'
    });
  }

  activateDropoffGps() {
    if (!('geolocation' in navigator)) return;
    navigator.geolocation.getCurrentPosition(
      pos => {
        this.dropoffCoords.set({lat: pos.coords.latitude, lng: pos.coords.longitude});
        this.dropoffGpsActive.set(true);
        const closest = this.sortedDropoffs()[0];
        if (closest) this.selectedDropoff.set(closest);
      },
      () => {},
      {enableHighAccuracy: true, timeout: 10000}
    );
  }

  dropoffRouteUrl(point: DropoffPoint): string {
    const coords = this.dropoffCoords();
    if (coords) {
      return `https://www.google.com/maps/dir/?api=1&origin=${coords.lat},${coords.lng}&destination=${point.lat},${point.lng}&travelmode=driving`;
    }
    return mapsUrl(`${point.name}, ${point.address}, Perú`);
  }
}
