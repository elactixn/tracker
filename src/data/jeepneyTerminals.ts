import { RegionGroup } from './transitNetwork';
import { haversineMeters } from '../engine/PredictionEngine';

export type TerminalPuvType = 'traditional' | 'modern' | 'mixed';

export interface JeepneyKaratulaRoute {
  id: string;
  karatulaHeader: string;
  puvMode: 'Traditional Jeep' | 'Modern PUV' | 'UV Express';
  viaRoads: string[];
  connectsToHub: string;
  baseFare: number;
  maxFare: number;
  paraPoNote: string;
}

export interface JeepneyTerminal {
  id: string;
  name: string;
  landmark: string;
  lat: number;
  lng: number;
  region: RegionGroup;
  puvType: TerminalPuvType;
  operatingHours: string;
  nearestHub: string;
  nearestHubStationId?: string;
  routes: JeepneyKaratulaRoute[];
  isOverpassSpot?: boolean;
}

export interface NearestTerminalResult {
  terminal: JeepneyTerminal;
  distanceM: number;
  walkMinutes: number;
}

export const JEEPNEY_TERMINALS: JeepneyTerminal[] = [
  // ================= METRO MANILA (NCR) =================
  {
    id: 'JEEP-NCR-CUBAO-ROMULO',
    name: 'Cubao Gen. Romulo Jeepney & Modern PUV Hub',
    landmark: 'Gen. Romulo Ave beside Mercury Drug / Ali Mall Cubao',
    lat: 14.6194,
    lng: 121.0558,
    region: 'NCR',
    puvType: 'mixed',
    operatingHours: '4:30 AM – 11:30 PM',
    nearestHub: 'MRT-3 Araneta Center–Cubao / LRT-2 Cubao',
    nearestHubStationId: 'LRT2-08',
    routes: [
      {
        id: 'kr-cubao-quiapo',
        karatulaHeader: 'QUIAPO – CUBAO via ESPAÑA',
        puvMode: 'Traditional Jeep',
        viaRoads: ['Aurora Blvd', 'E. Rodriguez Sr.', 'Welcome Rotonda', 'España Blvd'],
        connectsToHub: 'LRT-2 Cubao · LRT-1 Carriedo',
        baseFare: 13,
        maxFare: 26,
        paraPoNote: 'Para po sa tapat ng UST Gate 1, Morayta, o Quiapo Ilalim.',
      },
      {
        id: 'kr-cubao-antipolo',
        karatulaHeader: 'CUBAO – ANTIPOLO SIMBAHAN via MARCOS HWY',
        puvMode: 'Modern PUV',
        viaRoads: ['Aurora Blvd', 'Katipunan', 'Marcos Hwy', 'Masinag', 'Sumulong Hwy'],
        connectsToHub: 'LRT-2 Cubao · LRT-2 Antipolo',
        baseFare: 15,
        maxFare: 42,
        paraPoNote: 'Para po sa Sta. Lucia, Masinag, o Antipolo Cathedral.',
      },
      {
        id: 'kr-cubao-rosario',
        karatulaHeader: 'CUBAO – ROSARIO / PASIG via C-5',
        puvMode: 'Modern PUV',
        viaRoads: ['P. Tuazon', 'C-5 Katipunan', 'Ortigas Ave Ext', 'Pasig Rosario'],
        connectsToHub: 'MRT-3 Cubao · LRT-2 Cubao',
        baseFare: 15,
        maxFare: 28,
        paraPoNote: 'Para po sa Eastwood City, IPI Ortigas, o Rosario Church.',
      },
    ],
  },
  {
    id: 'JEEP-NCR-ESPANA-UST',
    name: 'España – Lacson / UST Loading Bay',
    landmark: 'España Blvd cor. Lacson Ave (UST Arch / Savemore)',
    lat: 14.6104,
    lng: 120.9901,
    region: 'NCR',
    puvType: 'mixed',
    operatingHours: '24/7 (Peak 5:00 AM – 11:00 PM)',
    nearestHub: 'LRT-2 Legarda / LRT-1 Bambang',
    nearestHubStationId: 'LRT1-09',
    routes: [
      {
        id: 'kr-fairview-quiapo',
        karatulaHeader: 'SM FAIRVIEW – QUIAPO / KALAW via ESPAÑA',
        puvMode: 'Modern PUV',
        viaRoads: ['Commonwealth Ave', 'Philcoa', 'Quezon Ave', 'Welcome Rotonda', 'España'],
        connectsToHub: 'LRT-1 Carriedo · LRT-1 United Nations',
        baseFare: 15,
        maxFare: 42,
        paraPoNote: 'Para po sa Quiapo Church, City Hall, o Kalaw Taft.',
      },
      {
        id: 'kr-tayuman-lardizabal',
        karatulaHeader: 'TAYUMAN – LARDIZABAL via LACSON',
        puvMode: 'Traditional Jeep',
        viaRoads: ['Tayuman St', 'SM San Lazaro', 'Lacson Ave', 'UST', 'Legarda'],
        connectsToHub: 'LRT-1 Tayuman · LRT-2 Legarda',
        baseFare: 13,
        maxFare: 16,
        paraPoNote: 'Para po sa SM San Lazaro, UST Hospital, o Legarda Pureza.',
      },
    ],
  },
  {
    id: 'JEEP-NCR-QUIAPO',
    name: 'Quiapo Quezon Blvd – Hidalgo Jeepney Terminal',
    landmark: 'Quezon Blvd underpass / beside Quiapo Church',
    lat: 14.5988,
    lng: 120.9838,
    region: 'NCR',
    puvType: 'traditional',
    operatingHours: '4:00 AM – 12:00 MN',
    nearestHub: 'LRT-1 Carriedo / LRT-2 Recto',
    nearestHubStationId: 'LRT1-11',
    routes: [
      {
        id: 'kr-quiapo-pasig',
        karatulaHeader: 'QUIAPO – PASIG PALENGKE via V. MAPA / SHAW',
        puvMode: 'Traditional Jeep',
        viaRoads: ['Legarda', 'Magsaysay Blvd', 'V. Mapa', 'Shaw Blvd', 'Pasig Rotonda'],
        connectsToHub: 'LRT-2 V. Mapa · MRT-3 Shaw Blvd',
        baseFare: 13,
        maxFare: 28,
        paraPoNote: 'Para po sa SM Sta. Mesa, Shaw Crossing, o Pasig Simbahan.',
      },
      {
        id: 'kr-divisoria-baclaran',
        karatulaHeader: 'DIVISORIA – BACLARAN via TAFT / MABINI',
        puvMode: 'Traditional Jeep',
        viaRoads: ['Carriedo', 'Lawton', 'Taft Ave', 'Vito Cruz', 'Libertad', 'Baclaran'],
        connectsToHub: 'LRT-1 Carriedo · LRT-1 Baclaran',
        baseFare: 13,
        maxFare: 28,
        paraPoNote: 'Para po sa Lawton, PGH, DLSU Vito Cruz, o Baclaran Redemptorist.',
      },
    ],
  },
  {
    id: 'JEEP-NCR-MONUMENTO',
    name: 'Monumento MCU / Samson Rd Transport Terminal',
    landmark: 'McArthur Hwy cor. Samson Rd (beside SM Grand Central)',
    lat: 14.6552,
    lng: 120.9837,
    region: 'NCR',
    puvType: 'mixed',
    operatingHours: '4:00 AM – 11:30 PM',
    nearestHub: 'LRT-1 Monumento / EDSA Carousel Monumento',
    nearestHubStationId: 'LRT1-03',
    routes: [
      {
        id: 'kr-monumento-malanday',
        karatulaHeader: 'MONUMENTO – MALANDAY / MEYCAUAYAN via MCARTHUR',
        puvMode: 'Modern PUV',
        viaRoads: ['McArthur Hwy', 'BBB', 'Karuhatan', 'SM Valenzuela', 'Malanday'],
        connectsToHub: 'LRT-1 Monumento · EDSA Carousel',
        baseFare: 15,
        maxFare: 26,
        paraPoNote: 'Para po sa SM Valenzuela, Fatima, o Malanday Border.',
      },
      {
        id: 'kr-monumento-navotas',
        karatulaHeader: 'MONUMENTO – NAVOTAS / MALABON via C-4',
        puvMode: 'Traditional Jeep',
        viaRoads: ['Samson Rd', 'Sangandaan', 'Letre', 'C-4 Rd', 'Navotas Agora'],
        connectsToHub: 'LRT-1 Monumento',
        baseFare: 13,
        maxFare: 20,
        paraPoNote: 'Para po sa Sangandaan, Malabon Bayan, o Navotas Fish Port.',
      },
    ],
  },
  {
    id: 'JEEP-NCR-GUADALUPE',
    name: 'Guadalupe Cloverleaf & P. Burgos Jeepney Bay',
    landmark: 'Guadalupe Nuevo beside Guadalupe Commercial Complex',
    lat: 14.5665,
    lng: 121.0457,
    region: 'NCR',
    puvType: 'mixed',
    operatingHours: '4:30 AM – 11:30 PM',
    nearestHub: 'MRT-3 Guadalupe / Pasig River Ferry Guadalupe',
    nearestHubStationId: 'MRT3-09',
    routes: [
      {
        id: 'kr-guada-bgc-gate3',
        karatulaHeader: 'GUADALUPE – FTI / BGC GATE 3 via KALAYAAN',
        puvMode: 'Modern PUV',
        viaRoads: ['Kalayaan Ave', 'Buting', 'Market! Market!', 'McKinley Pkwy', 'Gate 3'],
        connectsToHub: 'MRT-3 Guadalupe · Pasig Ferry Guadalupe',
        baseFare: 15,
        maxFare: 25,
        paraPoNote: 'Para po sa Uptown BGC, Market! Market!, o Gate 3 Plaza.',
      },
      {
        id: 'kr-guada-leon-guinto',
        karatulaHeader: 'GUADALUPE – L. GUINTO (TAFT) via JP RIZAL',
        puvMode: 'Traditional Jeep',
        viaRoads: ['JP Rizal Ave', 'Makati City Hall', 'Circuit Makati', 'Pedro Gil'],
        connectsToHub: 'MRT-3 Guadalupe · LRT-1 Pedro Gil',
        baseFare: 13,
        maxFare: 22,
        paraPoNote: 'Para po sa Makati City Hall, PRC, o LRT-1 Pedro Gil.',
      },
    ],
  },
  {
    id: 'JEEP-NCR-BGC-MARKET',
    name: 'BGC Market! Market! Transport Terminal',
    landmark: 'Market! Market! C-5 Transport Terminal Bay 1–4',
    lat: 14.5494,
    lng: 121.0556,
    region: 'NCR',
    puvType: 'modern',
    operatingHours: '5:00 AM – 11:00 PM',
    nearestHub: 'MRT-3 Ayala (via BGC Bus) / MRT-3 Guadalupe',
    nearestHubStationId: 'MRT3-11',
    routes: [
      {
        id: 'kr-bgc-ayala',
        karatulaHeader: 'MARKET! MARKET! – AYALA ONE via MCKINLEY',
        puvMode: 'Modern PUV',
        viaRoads: ['McKinley Pkwy', 'BGC High Street', '5th Ave', 'EDSA Ayala'],
        connectsToHub: 'MRT-3 Ayala · EDSA Carousel Ayala',
        baseFare: 15,
        maxFare: 15,
        paraPoNote: 'Para po sa BGC High Street, Bonifacio Stopover, o One Ayala.',
      },
      {
        id: 'kr-bgc-pateros',
        karatulaHeader: 'MARKET! MARKET! – PATEROS / PASIG via C-5',
        puvMode: 'Modern PUV',
        viaRoads: ['C-5 Rd', 'Kalayaan Flyover', 'Buting', 'Pateros Plaza'],
        connectsToHub: 'Pasig River Ferry San Joaquin',
        baseFare: 15,
        maxFare: 22,
        paraPoNote: 'Para po sa Philplans, Buting, o Pateros Balut Center.',
      },
    ],
  },
  {
    id: 'JEEP-NCR-AYALA-ONE',
    name: 'One Ayala & Washington / Landmark Jeepney Terminal',
    landmark: 'One Ayala Lower Ground PUV Bays / Ayala Ave cor. Makati Ave',
    lat: 14.5497,
    lng: 121.0283,
    region: 'NCR',
    puvType: 'mixed',
    operatingHours: '5:00 AM – 11:30 PM',
    nearestHub: 'MRT-3 Ayala / EDSA Carousel Ayala',
    nearestHubStationId: 'MRT3-11',
    routes: [
      {
        id: 'kr-ayala-washington',
        karatulaHeader: 'AYALA – WASHINGTON / LRT GIL PUYAT via AYALA AVE',
        puvMode: 'Traditional Jeep',
        viaRoads: ['Ayala Ave', 'Paseo de Roxas', 'Chino Roces', 'Washington St'],
        connectsToHub: 'MRT-3 Ayala · LRT-1 Gil Puyat',
        baseFare: 13,
        maxFare: 16,
        paraPoNote: 'Para po sa PBCom Tower, Ayala Triangle, o Washington.',
      },
      {
        id: 'kr-ayala-pateros-uv',
        karatulaHeader: 'ONE AYALA – BGC / PATEROS / PASIG UV EXPRESS',
        puvMode: 'UV Express',
        viaRoads: ['McKinley Rd', 'Kalayaan Ave', 'C-5', 'Pasig Simbahan'],
        connectsToHub: 'MRT-3 Ayala',
        baseFare: 25,
        maxFare: 40,
        paraPoNote: 'Para po sa BGC Stopover, Kalayaan, o Pasig Rotonda.',
      },
    ],
  },
  {
    id: 'JEEP-NCR-TAFT-ROTONDA',
    name: 'Pasay Rotonda / Taft Ave Jeepney Hub',
    landmark: 'EDSA cor. Taft Ave (Metropoint Mall / Winston Hotel)',
    lat: 14.5376,
    lng: 121.0007,
    region: 'NCR',
    puvType: 'mixed',
    operatingHours: '24/7',
    nearestHub: 'LRT-1 EDSA / MRT-3 Taft Avenue',
    nearestHubStationId: 'LRT1-19',
    routes: [
      {
        id: 'kr-taft-moa',
        karatulaHeader: 'MRT TAFT – SM MALL OF ASIA (MOA) via EDSA EXT',
        puvMode: 'Traditional Jeep',
        viaRoads: ['EDSA Ext', 'Macapagal Blvd', 'SMX', 'MOA Globe'],
        connectsToHub: 'MRT-3 Taft Ave · LRT-1 EDSA',
        baseFare: 13,
        maxFare: 15,
        paraPoNote: 'Para po sa Heritage Hotel, Blue Bay Walk, o MOA Arena.',
      },
      {
        id: 'kr-taft-alabang-expr',
        karatulaHeader: 'PASAY ROTONDA – ALABANG via SLEX / EAST SERVICE RD',
        puvMode: 'Modern PUV',
        viaRoads: ['Villamor', 'Nichols', 'Bicutan', 'Sucat', 'Alabang Starmall'],
        connectsToHub: 'MRT-3 Taft Ave · LRT-1 EDSA',
        baseFare: 15,
        maxFare: 38,
        paraPoNote: 'Para po sa NAIA Terminal 3, Bicutan SM, o Alabang.',
      },
    ],
  },
  {
    id: 'JEEP-NCR-PITX',
    name: 'PITX Coastal Modern PUV & Jeepney Bays',
    landmark: 'PITX Ground Floor Bays 1–6 (Macapagal Blvd, Parañaque)',
    lat: 14.5096,
    lng: 120.9911,
    region: 'NCR',
    puvType: 'modern',
    operatingHours: '24/7',
    nearestHub: 'LRT-1 Asia World (PITX) / EDSA Carousel PITX',
    nearestHubStationId: 'LRT1-22',
    routes: [
      {
        id: 'kr-pitx-laspinas',
        karatulaHeader: 'PITX – SM SOUTHMALL / ALABANG via ALABANG-ZAPOTE',
        puvMode: 'Modern PUV',
        viaRoads: ['Coastal Rd', 'Zapote', 'Casimiro', 'SM Southmall', 'Alabang'],
        connectsToHub: 'LRT-1 Asia World (PITX) · EDSA Carousel PITX',
        baseFare: 15,
        maxFare: 40,
        paraPoNote: 'Para po sa Las Piñas Bayan, Perpetual, o SM Southmall.',
      },
      {
        id: 'kr-pitx-sucat',
        karatulaHeader: 'PITX – SUCAT HI-WAY via KABIHASNAN / DR. A. SANTOS',
        puvMode: 'Modern PUV',
        viaRoads: ['NAIA Rd', 'Kabihasnan', 'SM Sucat', 'SM BF', 'Sucat Exit'],
        connectsToHub: 'LRT-1 Dr. Santos · LRT-1 Ninoy Aquino',
        baseFare: 15,
        maxFare: 30,
        paraPoNote: 'Para po sa SM Sucat, LRT Dr. Santos, o SM City BF Parañaque.',
      },
    ],
  },
  {
    id: 'JEEP-NCR-COMMONWEALTH',
    name: 'Philcoa / UP Diliman Jeepney Loading Hub',
    landmark: 'Commonwealth Ave cor. University Ave (Philcoa Terminal)',
    lat: 14.6543,
    lng: 121.0531,
    region: 'NCR',
    puvType: 'mixed',
    operatingHours: '4:30 AM – 11:30 PM',
    nearestHub: 'MRT-3 Quezon Ave / LRT-2 Katipunan (via UP Ikot)',
    nearestHubStationId: 'MRT3-04',
    routes: [
      {
        id: 'kr-up-katipunan',
        karatulaHeader: 'UP CAMPUS – KATIPUNAN LRT-2 via C.P. GARCIA',
        puvMode: 'Traditional Jeep',
        viaRoads: ['UP Palma Hall', 'UP Town Center', 'Katipunan Ave', 'Aurora Blvd'],
        connectsToHub: 'LRT-2 Katipunan',
        baseFare: 13,
        maxFare: 16,
        paraPoNote: 'Para po sa UP Town Center, Miriam, Ateneo, o LRT-2 Katipunan.',
      },
      {
        id: 'kr-philcoa-cubao',
        karatulaHeader: 'PHILCOA – CUBAO ALIMALL via KALAYAAN / EAST AVE',
        puvMode: 'Modern PUV',
        viaRoads: ['Elliptical Rd', 'Kalayaan Ave', 'Kamias', 'Anonas / Cubao'],
        connectsToHub: 'MRT-3 Kamuning · LRT-2 Araneta Cubao',
        baseFare: 15,
        maxFare: 22,
        paraPoNote: 'Para po sa QC City Hall, Heart Center, o Cubao Ali Mall.',
      },
    ],
  },
  {
    id: 'JEEP-NCR-STALUCIA-MARIKINA',
    name: 'Marikina–Pasig Sta. Lucia / Robinsons Metro East Terminal',
    landmark: 'Marcos Hwy cor. Felix Ave (Sta. Lucia Mall / LRT-2 Marikina)',
    lat: 14.6203,
    lng: 121.0997,
    region: 'NCR',
    puvType: 'mixed',
    operatingHours: '4:30 AM – 11:00 PM',
    nearestHub: 'LRT-2 Marikina–Pasig',
    nearestHubStationId: 'LRT2-12',
    routes: [
      {
        id: 'kr-stalucia-marikina',
        karatulaHeader: 'STA. LUCIA – MARIKINA BAYAN / CONCEPCION',
        puvMode: 'Traditional Jeep',
        viaRoads: ['Gil Fernando Ave', 'Marikina Sports Center', 'Bayan', 'Concepcion'],
        connectsToHub: 'LRT-2 Marikina–Pasig',
        baseFare: 13,
        maxFare: 18,
        paraPoNote: 'Para po sa Marikina Sports Center, Riverbanks, o Bayan.',
      },
      {
        id: 'kr-marikina-cainta',
        karatulaHeader: 'MARIKINA / TROPICAL – CAINTA JUNCTION via FELIX AVE',
        puvMode: 'Modern PUV',
        viaRoads: ['Felix Ave', 'Karangalan Gate', 'Cainta Junction', 'Ortigas Ext'],
        connectsToHub: 'LRT-2 Marikina–Pasig',
        baseFare: 15,
        maxFare: 20,
        paraPoNote: 'Para po sa Karangalan, Robinsons Cainta, o Junction.',
      },
    ],
  },

  // ================= CAVITE TERMINALS =================
  {
    id: 'JEEP-CAV-BACOOR',
    name: 'SM City Bacoor Transport Terminal Bay 2',
    landmark: 'Aguinaldo Hwy cor. Tirona Hwy (SM City Bacoor Annex Terminal)',
    lat: 14.4448,
    lng: 120.9514,
    region: 'CAVITE',
    puvType: 'mixed',
    operatingHours: '4:30 AM – 10:30 PM',
    nearestHub: 'LRT-1 Asia World (PITX) via Aguinaldo Hwy',
    nearestHubStationId: 'CAV-AG-02',
    routes: [
      {
        id: 'kr-bacoor-pitx',
        karatulaHeader: 'SM BACOOR – PITX / BACLARAN via TALABA COASTAL',
        puvMode: 'Modern PUV',
        viaRoads: ['Aguinaldo Hwy', 'Talaba', 'CAVITEX Coastal', 'PITX'],
        connectsToHub: 'LRT-1 Asia World (PITX) · EDSA Carousel',
        baseFare: 15,
        maxFare: 30,
        paraPoNote: 'Para po sa Zapote Kalabaw, Talaba, o PITX Terminal.',
      },
      {
        id: 'kr-bacoor-dasma',
        karatulaHeader: 'BACOOR – IMUS / DASMARIÑAS PALA-PALA via AGUINALDO',
        puvMode: 'Traditional Jeep',
        viaRoads: ['Niog', 'Imus Lumina', 'District Imus', 'Salitran', 'Pala-Pala'],
        connectsToHub: 'Cavite Aguinaldo Corridor',
        baseFare: 13,
        maxFare: 32,
        paraPoNote: 'Para po sa Imus BDO, District Imus, o Robinsons Pala-Pala.',
      },
    ],
  },
  {
    id: 'JEEP-CAV-MOLINO',
    name: 'SM Molino & Daang Hari PUV Terminal',
    landmark: 'Molino-Paliparan Rd cor. Daang Hari (SM Center Molino)',
    lat: 14.3847,
    lng: 120.9776,
    region: 'CAVITE',
    puvType: 'mixed',
    operatingHours: '4:30 AM – 10:00 PM',
    nearestHub: 'LRT-1 Dr. Santos / PITX via Molino Blvd',
    nearestHubStationId: 'CAV-ML-01',
    routes: [
      {
        id: 'kr-molino-alabang',
        karatulaHeader: 'SM MOLINO – ALABANG SOUTH STATION via DAANG HARI',
        puvMode: 'Modern PUV',
        viaRoads: ['Daang Hari', 'Evia Lifestyle Center', 'Alabang Town Center'],
        connectsToHub: 'LRT-1 Dr. Santos (via Sucat-Alabang)',
        baseFare: 15,
        maxFare: 28,
        paraPoNote: 'Para po sa Evia, Vista Mall, o Alabang South Station.',
      },
      {
        id: 'kr-molino-baclaran-uv',
        karatulaHeader: 'PALIPARAN / SM MOLINO – PITX / SAVERS UV EXPRESS',
        puvMode: 'UV Express',
        viaRoads: ['Molino Blvd', 'NOMO', 'St. Dominic', 'CAVITEX', 'PITX'],
        connectsToHub: 'LRT-1 Asia World (PITX) · LRT-1 Baclaran',
        baseFare: 30,
        maxFare: 45,
        paraPoNote: 'Para po sa NOMO Bacoor, St. Dominic, o PITX Gate.',
      },
    ],
  },
  {
    id: 'JEEP-CAV-DASMA',
    name: 'Dasmariñas Pala-Pala Robinsons Transport Terminal',
    landmark: 'Aguinaldo Hwy cor. Governor’s Dr (Robinsons Place Dasmariñas)',
    lat: 14.3008,
    lng: 120.9569,
    region: 'CAVITE',
    puvType: 'mixed',
    operatingHours: '4:00 AM – 10:00 PM',
    nearestHub: 'PITX (via Aguinaldo Bus / Modern PUV)',
    nearestHubStationId: 'CAV-AG-04',
    routes: [
      {
        id: 'kr-dasma-tagaytay',
        karatulaHeader: 'PALA-PALA – SILANG / TAGAYTAY OLIVAREZ',
        puvMode: 'Traditional Jeep',
        viaRoads: ['Aguinaldo Hwy', 'Silang Bayan', 'Maitim', 'Tagaytay Rotonda'],
        connectsToHub: 'Cavite Aguinaldo Corridor',
        baseFare: 13,
        maxFare: 45,
        paraPoNote: 'Para po sa Silang Plaza, AUP, o Tagaytay Olivarez.',
      },
      {
        id: 'kr-dasma-trece',
        karatulaHeader: 'PALA-PALA – TRECE MARTIRES / GENTRI via GOV. DRIVE',
        puvMode: 'Traditional Jeep',
        viaRoads: ['Governor’s Dr', 'Manggahan', 'Trece Capitol'],
        connectsToHub: 'Cavite Aguinaldo Corridor',
        baseFare: 13,
        maxFare: 28,
        paraPoNote: 'Para po sa Manggahan Gentri o Trece City Hall.',
      },
    ],
  },

  // ================= RIZAL TERMINALS =================
  {
    id: 'JEEP-RIZ-CAINTA',
    name: 'Cainta Junction & Felix Ave Loading Bay',
    landmark: 'Ortigas Ave Ext cor. Felix Ave (Cainta Junction)',
    lat: 14.5867,
    lng: 121.1146,
    region: 'RIZAL',
    puvType: 'mixed',
    operatingHours: '4:00 AM – 11:30 PM',
    nearestHub: 'MRT-3 Ortigas / LRT-2 Marikina–Pasig',
    nearestHubStationId: 'RIZ-MH-01',
    routes: [
      {
        id: 'kr-cainta-crossing',
        karatulaHeader: 'CAINTA / TAYTAY – CROSSING / EDSA SHAW via ORTIGAS',
        puvMode: 'Modern PUV',
        viaRoads: ['Ortigas Ave Ext', 'SM East Ortigas', 'IPI', 'Robinsons Galleria', 'Shaw'],
        connectsToHub: 'MRT-3 Ortigas · MRT-3 Shaw Blvd',
        baseFare: 15,
        maxFare: 28,
        paraPoNote: 'Para po sa SM East Ortigas, Medical City, o Starmall Shaw.',
      },
      {
        id: 'kr-junction-cubao',
        karatulaHeader: 'CAINTA JUNCTION – CUBAO / TROPICAL via FELIX AVE',
        puvMode: 'Traditional Jeep',
        viaRoads: ['Felix Ave', 'Sta. Lucia', 'Marcos Hwy', 'Katipunan', 'Cubao'],
        connectsToHub: 'LRT-2 Marikina–Pasig · LRT-2 Cubao',
        baseFare: 13,
        maxFare: 24,
        paraPoNote: 'Para po sa Sta. Lucia Mall, Katipunan, o Cubao Aurora.',
      },
    ],
  },
  {
    id: 'JEEP-RIZ-ANTIPOLO',
    name: 'Antipolo Simbahan & Robinsons Place Jeepney Terminal',
    landmark: 'Sumulong Hwy / Circumferential Rd (Antipolo Plaza / Robinsons)',
    lat: 14.5877,
    lng: 121.1757,
    region: 'RIZAL',
    puvType: 'mixed',
    operatingHours: '4:00 AM – 10:30 PM',
    nearestHub: 'LRT-2 Antipolo (Masinag)',
    nearestHubStationId: 'RIZ-MH-03',
    routes: [
      {
        id: 'kr-antipolo-masinag',
        karatulaHeader: 'ANTIPOLO SIMBAHAN – MASINAG LRT-2 / CUBAO',
        puvMode: 'Modern PUV',
        viaRoads: ['Sumulong Hwy', 'Assumption', 'Masinag LRT-2', 'Marcos Hwy'],
        connectsToHub: 'LRT-2 Antipolo · LRT-2 Cubao',
        baseFare: 15,
        maxFare: 35,
        paraPoNote: 'Para po sa SM Masinag / LRT-2 Antipolo o Aurora Cubao.',
      },
      {
        id: 'kr-antipolo-tanay',
        karatulaHeader: 'ANTIPOLO – TERESA / MORONG / TANAY via MANILA EAST',
        puvMode: 'Traditional Jeep',
        viaRoads: ['Circumferential Rd', 'Teresa', 'Morong', 'Baras', 'Tanay'],
        connectsToHub: 'Rizal East Corridor',
        baseFare: 13,
        maxFare: 50,
        paraPoNote: 'Para po sa Teresa Plaza, Morong Capitol, o Tanay Bayan.',
      },
    ],
  },

  // ================= BULACAN TERMINALS =================
  {
    id: 'JEEP-BUL-MALOLOS',
    name: 'Malolos Crossing & Robinsons Transport Terminal',
    landmark: 'McArthur Hwy cor. Paseo del Congreso (Malolos Crossing)',
    lat: 14.8435,
    lng: 120.8118,
    region: 'BULACAN',
    puvType: 'mixed',
    operatingHours: '4:00 AM – 10:00 PM',
    nearestHub: 'LRT-1 Monumento / EDSA Carousel North Ave (via NLEX P2P)',
    nearestHubStationId: 'BUL-MA-06',
    routes: [
      {
        id: 'kr-malolos-monumento',
        karatulaHeader: 'MALOLOS – MONUMENTO / DIVISORIA via MCARTHUR',
        puvMode: 'Modern PUV',
        viaRoads: ['Guiguinto', 'Balagtas', 'Bocaue', 'Marilao', 'Meycauayan', 'Monumento'],
        connectsToHub: 'LRT-1 Monumento · EDSA Carousel',
        baseFare: 15,
        maxFare: 68,
        paraPoNote: 'Para po sa SM Marilao, Meycauayan, o LRT-1 Monumento.',
      },
      {
        id: 'kr-malolos-trinoma-p2p',
        karatulaHeader: 'ROBINSONS MALOLOS – TRINOMA / NORTH AVE via NLEX',
        puvMode: 'UV Express',
        viaRoads: ['Tabang Exit', 'NLEX', 'Mindanao Ave', 'TriNoma / SM North'],
        connectsToHub: 'MRT-3 North Ave · LRT-1 Fernando Poe Jr.',
        baseFare: 45,
        maxFare: 85,
        paraPoNote: 'Para po sa Mindanao Ave Gate o MRT-3 North Ave.',
      },
    ],
  },
  {
    id: 'JEEP-BUL-SJDM',
    name: 'SJDM Tungko / Starmall San Jose del Monte Terminal',
    landmark: 'Quirino Hwy, Tungkong Mangga (Starmall SJDM / SM Tungko)',
    lat: 14.7989,
    lng: 121.0767,
    region: 'BULACAN',
    puvType: 'mixed',
    operatingHours: '4:00 AM – 10:30 PM',
    nearestHub: 'MRT-3 Quezon Ave / North Ave (via Commonwealth)',
    nearestHubStationId: 'BUL-SJ-01',
    routes: [
      {
        id: 'kr-sjdm-fairview-mrt',
        karatulaHeader: 'TUNGKO SJDM – SM FAIRVIEW / MRT QUEZON AVE',
        puvMode: 'Modern PUV',
        viaRoads: ['Quirino Hwy', 'SM Fairview', 'Regalado', 'Commonwealth', 'EDSA'],
        connectsToHub: 'MRT-3 Quezon Ave · MRT-3 North Ave',
        baseFare: 15,
        maxFare: 48,
        paraPoNote: 'Para po sa SM Fairview, Philcoa, o MRT-3 Quezon Ave.',
      },
    ],
  },
];

export const TERMINAL_BY_ID: Record<string, JeepneyTerminal> = Object.fromEntries(
  JEEPNEY_TERMINALS.map((t) => [t.id, t])
);

const OVERPASS_CACHE_KEY = 'biyahe_manila_overpass_cache_v1';

interface OverpassElement {
  id: number;
  lat: number;
  lon: number;
  tags?: {
    name?: string;
    highway?: string;
    amenity?: string;
    route_ref?: string;
  };
}

function readOverpassCache(): Record<string, JeepneyTerminal[]> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(OVERPASS_CACHE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function writeOverpassCache(key: string, items: JeepneyTerminal[]) {
  if (typeof window === 'undefined' || items.length === 0) return;
  try {
    const map = readOverpassCache();
    const keys = Object.keys(map);
    if (keys.length >= 30 && !map[key]) {
      delete map[keys[0]];
    }
    map[key] = items;
    window.localStorage.setItem(OVERPASS_CACHE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

function guessRegionFromCoords(lat: number, lng: number): RegionGroup {
  if (lat < 14.47) return 'CAVITE';
  if (lng > 121.11) return 'RIZAL';
  if (lat > 14.74) return 'BULACAN';
  return 'NCR';
}

export async function fetchOverpassLoadingStops(
  lat: number,
  lng: number,
  signal?: AbortSignal
): Promise<JeepneyTerminal[]> {
  const cellKey = `${lat.toFixed(2)},${lng.toFixed(2)}`;
  const cached = readOverpassCache()[cellKey];
  if (cached && cached.length > 0) {
    return cached;
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return [];
  }

  try {
    const query = `[out:json][timeout:6];(node(around:1200,${lat.toFixed(
      5
    )},${lng.toFixed(5)})["highway"="bus_stop"];node(around:1200,${lat.toFixed(
      5
    )},${lng.toFixed(5)})["amenity"="bus_station"];);out 6;`;

    const res = await fetch('https://overpass-api.de/api/interpreter', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: `data=${encodeURIComponent(query)}`,
      signal,
    });
    if (!res.ok) return [];
    const json = await res.json();
    const elements: OverpassElement[] = Array.isArray(json?.elements)
      ? json.elements
      : [];

    const region = guessRegionFromCoords(lat, lng);
    const mapped: JeepneyTerminal[] = elements
      .filter((el) => Number.isFinite(el.lat) && Number.isFinite(el.lon))
      .slice(0, 4)
      .map((el) => {
        const stopName = el.tags?.name?.trim() || 'OSM Loading Corner / Bus Stop';
        const ref = el.tags?.route_ref?.trim();
        return {
          id: `OSM-STOP-${el.id}`,
          name: stopName,
          landmark: `OpenStreetMap Loading Stop (${el.lat.toFixed(
            4
          )}, ${el.lon.toFixed(4)})`,
          lat: el.lat,
          lng: el.lon,
          region,
          puvType: 'mixed',
          operatingHours: '5:00 AM – 11:00 PM (Local PUV Hours)',
          nearestHub: 'Local PUV / Jeepney Corridor',
          isOverpassSpot: true,
          routes: [
            {
              id: `osm-route-${el.id}`,
              karatulaHeader: ref
                ? `PUV CORRIDOR (${ref})`
                : `LOCAL JEEPNEY / TRICYCLE LOADING CORNER`,
              puvMode: 'Traditional Jeep',
              viaRoads: [stopName, 'Nearest Main Highway / Terminal'],
              connectsToHub: 'Nearest LRT/MRT/Carousel Gateway',
              baseFare: 13,
              maxFare: 20,
              paraPoNote: `Abang lang sa ${stopName}; tanungin ang barker o drayber ng karatula papuntang pinakamalapit na istasyon.`,
            },
          ],
        };
      });

    if (mapped.length > 0) {
      writeOverpassCache(cellKey, mapped);
    }
    return mapped;
  } catch {
    return [];
  }
}

export function findNearestTerminals(
  lat: number,
  lng: number,
  extraOverpassStops: JeepneyTerminal[] = [],
  limit = 3
): NearestTerminalResult[] {
  const combined = [...JEEPNEY_TERMINALS, ...extraOverpassStops];
  const scored: NearestTerminalResult[] = combined.map((terminal) => {
    const distanceM = Math.round(
      haversineMeters(lat, lng, terminal.lat, terminal.lng)
    );
    // ~75 meters/minute walking pace
    const walkMinutes = Math.max(1, Math.round(distanceM / 75));
    return { terminal, distanceM, walkMinutes };
  });

  scored.sort((a, b) => {
    // Prefer built-in terminals with full Karatula data if distance difference < 180m
    if (
      Boolean(a.terminal.isOverpassSpot) !== Boolean(b.terminal.isOverpassSpot) &&
      Math.abs(a.distanceM - b.distanceM) < 180
    ) {
      return a.terminal.isOverpassSpot ? 1 : -1;
    }
    return a.distanceM - b.distanceM;
  });

  // Deduplicate stops closer than 60m to each other
  const results: NearestTerminalResult[] = [];
  for (const item of scored) {
    const tooClose = results.some(
      (r) =>
        haversineMeters(
          r.terminal.lat,
          r.terminal.lng,
          item.terminal.lat,
          item.terminal.lng
        ) < 60
    );
    if (tooClose) continue;
    results.push(item);
    if (results.length >= limit) break;
  }
  return results;
}
