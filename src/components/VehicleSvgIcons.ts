export type FleetSvgKey =
  | 'lrt1_13000'
  | 'lrt1_1200'
  | 'lrt1_1100'
  | 'lrt2_2000'
  | 'lrt2_2g'
  | 'mrt3_tatra'
  | 'mrt3_crrc'
  | 'brt_yutong'
  | 'ferry_cat';

export function buildVehicleSvgHtml(fleetKey: FleetSvgKey): string {
  switch (fleetKey) {
    case 'lrt1_13000':
      // LRTA 13000 Class (CAF 4th Gen): 4-car articulated white & emerald green, sloped dark windshield, yellow safety nose, AC pods, LED headlights
      return `<svg width="16" height="40" viewBox="0 0 20 48" xmlns="http://www.w3.org/2000/svg" style="display:block;filter:drop-shadow(0 1px 1.5px rgba(0,0,0,0.45));">
        <path d="M4,8 Q10,1 16,8 L16,44 Q10,47 4,44 Z" fill="#FFFFFF" stroke="#1C1917" stroke-width="1.3"/>
        <rect x="4.5" y="10" width="2.2" height="33" fill="#1B8A3D"/>
        <rect x="13.3" y="10" width="2.2" height="33" fill="#1B8A3D"/>
        <path d="M5.5,7 Q10,3 14.5,7 L13.5,11 L6.5,11 Z" fill="#1E293B"/>
        <path d="M6.2,5.3 Q10,2.5 13.8,5.3" fill="none" stroke="#FACC15" stroke-width="1.5" stroke-linecap="round"/>
        <circle cx="6.8" cy="4.8" r="1.2" fill="#FEF08A"/>
        <circle cx="13.2" cy="4.8" r="1.2" fill="#FEF08A"/>
        <rect x="6" y="18" width="8" height="1.2" fill="#1C1917"/>
        <rect x="6" y="28" width="8" height="1.2" fill="#1C1917"/>
        <rect x="6" y="38" width="8" height="1.2" fill="#1C1917"/>
        <rect x="7.5" y="12.5" width="5" height="3.8" rx="0.8" fill="#CBD5E1" stroke="#475569" stroke-width="0.6"/>
        <rect x="7.5" y="21" width="5" height="4.5" rx="0.8" fill="#CBD5E1" stroke="#475569" stroke-width="0.6"/>
        <rect x="7.5" y="31" width="5" height="4.5" rx="0.8" fill="#CBD5E1" stroke="#475569" stroke-width="0.6"/>
      </svg>`;

    case 'lrt1_1200':
      // 1200 Class (Nippon Sharyo 3rd Gen): Silver stainless ribbed body with green & yellow waist stripes, twin-cab
      return `<svg width="16" height="40" viewBox="0 0 20 48" xmlns="http://www.w3.org/2000/svg" style="display:block;filter:drop-shadow(0 1px 1.5px rgba(0,0,0,0.45));">
        <rect x="4" y="3" width="12" height="42" rx="3" fill="#CBD5E1" stroke="#1C1917" stroke-width="1.3"/>
        <rect x="4.5" y="6" width="2.2" height="36" fill="#1B8A3D"/>
        <rect x="13.3" y="6" width="2.2" height="36" fill="#1B8A3D"/>
        <line x1="6.8" y1="6" x2="6.8" y2="42" stroke="#FACC15" stroke-width="0.9"/>
        <line x1="13.2" y1="6" x2="13.2" y2="42" stroke="#FACC15" stroke-width="0.9"/>
        <rect x="5.8" y="4.2" width="8.4" height="3.2" rx="1" fill="#0F172A"/>
        <rect x="5.8" y="40.6" width="8.4" height="3.2" rx="1" fill="#0F172A"/>
        <circle cx="6.5" cy="3.5" r="1" fill="#FEF08A"/>
        <circle cx="13.5" cy="3.5" r="1" fill="#FEF08A"/>
        <rect x="7.5" y="13" width="5" height="5" rx="0.6" fill="#94A3B8" stroke="#475569" stroke-width="0.6"/>
        <line x1="5" y1="24" x2="15" y2="24" stroke="#1C1917" stroke-width="1.3"/>
        <rect x="7.5" y="29" width="5" height="5" rx="0.6" fill="#94A3B8" stroke="#475569" stroke-width="0.6"/>
      </svg>`;

    case 'lrt1_1100':
      // 1100 Class (Hyundai 2nd Gen): Classic yellow-and-green livery body with black window band
      return `<svg width="16" height="40" viewBox="0 0 20 48" xmlns="http://www.w3.org/2000/svg" style="display:block;filter:drop-shadow(0 1px 1.5px rgba(0,0,0,0.45));">
        <rect x="4" y="3" width="12" height="42" rx="2.5" fill="#FDE047" stroke="#1C1917" stroke-width="1.3"/>
        <rect x="4.5" y="8" width="2.5" height="32" fill="#1B8A3D"/>
        <rect x="13" y="8" width="2.5" height="32" fill="#1B8A3D"/>
        <rect x="5.8" y="4" width="8.4" height="3.5" rx="0.8" fill="#1C1917"/>
        <rect x="5.8" y="40.5" width="8.4" height="3.5" rx="0.8" fill="#1C1917"/>
        <circle cx="6.8" cy="3.4" r="1" fill="#FEF9C3"/>
        <circle cx="13.2" cy="3.4" r="1" fill="#FEF9C3"/>
        <rect x="7.5" y="11" width="5" height="10" rx="0.6" fill="#1E293B"/>
        <line x1="4.5" y1="24" x2="15.5" y2="24" stroke="#1C1917" stroke-width="1.4"/>
        <rect x="7.5" y="27" width="5" height="10" rx="0.6" fill="#1E293B"/>
      </svg>`;

    case 'lrt2_2000':
    case 'lrt2_2g':
      // LRT-2 2000 Class (Rotem-Toshiba): Wide-body heavy rail in white + Megatren purple (#6B2D8F) & orange-yellow racing stripes, panoramic cab, dual diamond pantographs
      return `<svg width="18" height="42" viewBox="0 0 22 48" xmlns="http://www.w3.org/2000/svg" style="display:block;filter:drop-shadow(0 1px 1.5px rgba(0,0,0,0.45));">
        <path d="M4,7 Q11,1.5 18,7 L18,43 Q11,46.5 4,43 Z" fill="#FFFFFF" stroke="#1C1917" stroke-width="1.3"/>
        <rect x="4.5" y="9" width="2.4" height="32" fill="#6B2D8F"/>
        <rect x="15.1" y="9" width="2.4" height="32" fill="#6B2D8F"/>
        <line x1="7.2" y1="9" x2="7.2" y2="41" stroke="#F59E0B" stroke-width="1.1"/>
        <line x1="14.8" y1="9" x2="14.8" y2="41" stroke="#F59E0B" stroke-width="1.1"/>
        <path d="M5.5,6.5 Q11,3 16.5,6.5 L15.5,10 L6.5,10 Z" fill="#1E293B"/>
        <circle cx="6.8" cy="4.8" r="1.2" fill="#FEF08A"/>
        <circle cx="15.2" cy="4.8" r="1.2" fill="#FEF08A"/>
        <polygon points="11,12 14,15.5 11,19 8,15.5" fill="none" stroke="#475569" stroke-width="1.1"/>
        <line x1="5" y1="24" x2="17" y2="24" stroke="#6B2D8F" stroke-width="1.3"/>
        <polygon points="11,29 14,32.5 11,36 8,32.5" fill="none" stroke="#475569" stroke-width="1.1"/>
      </svg>`;

    case 'mrt3_tatra':
      // MRT-3 ČKD Tatra RT8D5 (3-Car): Iconic EDSA blue & yellow articulated 3-car tram-train with accordion bellows & dual round headlights
      return `<svg width="16" height="42" viewBox="0 0 20 48" xmlns="http://www.w3.org/2000/svg" style="display:block;filter:drop-shadow(0 1px 1.5px rgba(0,0,0,0.45));">
        <rect x="4" y="3" width="12" height="12.5" rx="2.5" fill="#0055A5" stroke="#1C1917" stroke-width="1.2"/>
        <rect x="5.2" y="15.5" width="9.6" height="2.6" fill="#334155" stroke="#1C1917" stroke-width="0.9"/>
        <rect x="4" y="18.1" width="12" height="11.8" rx="1" fill="#0055A5" stroke="#1C1917" stroke-width="1.2"/>
        <rect x="5.2" y="29.9" width="9.6" height="2.6" fill="#334155" stroke="#1C1917" stroke-width="0.9"/>
        <rect x="4" y="32.5" width="12" height="12.5" rx="2.5" fill="#0055A5" stroke="#1C1917" stroke-width="1.2"/>
        <rect x="4.6" y="7" width="1.6" height="34" fill="#FACC15"/>
        <rect x="13.8" y="7" width="1.6" height="34" fill="#FACC15"/>
        <rect x="6" y="4.3" width="8" height="3" rx="0.8" fill="#0F172A"/>
        <circle cx="6.6" cy="3.1" r="1.2" fill="#FEF08A" stroke="#1C1917" stroke-width="0.5"/>
        <circle cx="13.4" cy="3.1" r="1.2" fill="#FEF08A" stroke="#1C1917" stroke-width="0.5"/>
        <rect x="7.5" y="21" width="5" height="5.5" rx="0.6" fill="#E2E8F0" stroke="#1C1917" stroke-width="0.6"/>
      </svg>`;

    case 'mrt3_crrc':
      // MRT-3 CRRC Dalian (48-Seat): Sleek white body with royal blue & red-yellow PH flag accent stripe, modern flush cab
      return `<svg width="16" height="42" viewBox="0 0 20 48" xmlns="http://www.w3.org/2000/svg" style="display:block;filter:drop-shadow(0 1px 1.5px rgba(0,0,0,0.45));">
        <path d="M4,7 Q10,1.5 16,7 L16,42 Q10,46.5 4,42 Z" fill="#FFFFFF" stroke="#1C1917" stroke-width="1.3"/>
        <rect x="4.5" y="8.5" width="2" height="32" fill="#0055A5"/>
        <rect x="13.5" y="8.5" width="2" height="32" fill="#0055A5"/>
        <line x1="6.8" y1="9" x2="6.8" y2="40" stroke="#DC2626" stroke-width="1"/>
        <line x1="13.2" y1="9" x2="13.2" y2="40" stroke="#FACC15" stroke-width="1"/>
        <path d="M5.5,6.5 Q10,3 14.5,6.5 L13.8,9.8 L6.2,9.8 Z" fill="#0F172A"/>
        <circle cx="6.7" cy="4.6" r="1.2" fill="#E0F2FE"/>
        <circle cx="13.3" cy="4.6" r="1.2" fill="#E0F2FE"/>
        <rect x="7.5" y="13" width="5" height="6" rx="0.8" fill="#CBD5E1" stroke="#475569" stroke-width="0.6"/>
        <rect x="7.5" y="28" width="5" height="6" rx="0.8" fill="#CBD5E1" stroke="#475569" stroke-width="0.6"/>
      </svg>`;

    case 'brt_yutong':
      // EDSA Carousel BRT (Yutong ZK6122 / Hino): Full-length city bus in white & MMDA orange (#D95D1E), roof HVAC, front destination LED bar, warm headlights
      return `<svg width="16" height="34" viewBox="0 0 20 40" xmlns="http://www.w3.org/2000/svg" style="display:block;filter:drop-shadow(0 1px 1.5px rgba(0,0,0,0.45));">
        <rect x="3.5" y="2.5" width="13" height="35" rx="2.8" fill="#FFFDF9" stroke="#1C1917" stroke-width="1.3"/>
        <rect x="4" y="6" width="2.2" height="29" fill="#D95D1E"/>
        <rect x="13.8" y="6" width="2.2" height="29" fill="#D95D1E"/>
        <rect x="5.2" y="3.8" width="9.6" height="4" rx="1" fill="#0F172A"/>
        <rect x="6.5" y="4.3" width="7" height="1.2" fill="#F59E0B"/>
        <circle cx="5.6" cy="2.9" r="1.1" fill="#FEF08A"/>
        <circle cx="14.4" cy="2.9" r="1.1" fill="#FEF08A"/>
        <rect x="6.8" y="11" width="6.4" height="7" rx="1" fill="#E2E8F0" stroke="#475569" stroke-width="0.7"/>
        <rect x="6.8" y="21.5" width="6.4" height="9" rx="1" fill="#E2E8F0" stroke="#475569" stroke-width="0.7"/>
        <rect x="4" y="34" width="12" height="2" fill="#D95D1E"/>
      </svg>`;

    case 'ferry_cat':
    default:
      // MMDA Catamaran Ferry: Twin-hull catamaran in white & Pasig River teal (#0E7C7B), pointed bow, shaded cabin roof, life-rings, animated white water-wake V-trail
      return `<svg width="20" height="44" viewBox="0 0 24 52" xmlns="http://www.w3.org/2000/svg" style="display:block;overflow:visible;filter:drop-shadow(0 1px 1.5px rgba(0,0,0,0.4));">
        <path class="ferry-wake-trail" d="M6,38 L2,50 M18,38 L22,50 M9,40 L7,51 M15,40 L17,51" stroke="#FFFFFF" stroke-width="1.6" stroke-linecap="round" fill="none" opacity="0.85"/>
        <path d="M5,11 Q7.5,2 10,10 L10,39 L5,39 Z" fill="#FFFFFF" stroke="#1C1917" stroke-width="1.1"/>
        <path d="M14,10 Q16.5,2 19,11 L19,39 L14,39 Z" fill="#FFFFFF" stroke="#1C1917" stroke-width="1.1"/>
        <rect x="6" y="10" width="12" height="28" rx="2.5" fill="#0E7C7B" stroke="#1C1917" stroke-width="1.2"/>
        <rect x="7.8" y="13" width="8.4" height="19" rx="1.5" fill="#E0F2FE" stroke="#1C1917" stroke-width="0.8"/>
        <path d="M8.2,13.5 L15.8,13.5 L14.8,16.5 L9.2,16.5 Z" fill="#0F172A"/>
        <circle cx="7.4" cy="24" r="1.4" fill="none" stroke="#F97316" stroke-width="1.1"/>
        <circle cx="16.6" cy="24" r="1.4" fill="none" stroke="#F97316" stroke-width="1.1"/>
      </svg>`;
  }
}
