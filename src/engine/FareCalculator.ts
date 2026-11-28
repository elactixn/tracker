import {
  CommuterType,
  LINE_CONFIGS,
  LineId,
  ProvincialGatewayLink,
  STATIONS_BY_LINE,
} from '../data/transitNetwork';
import { PredictionEngine } from './PredictionEngine';

export interface FareQuote {
  lineId: LineId;
  beepFare: number;
  sjtFare: number;
  regularBeepFare: number;
  regularSjtFare: number;
  discountAppliedLabel: string | null;
  paymentNote: string;
  isFree: boolean;
  isPamilyaPassEligible?: boolean;
}

// Official LRTA LRT-2 13x13 Regular Beep Card Matrix (Recto -> Antipolo)
const LRT2_BEEP_MATRIX: number[][] = [
  [0, 15, 16, 18, 19, 21, 22, 23, 25, 26, 28, 31, 33],
  [15, 0, 15, 17, 18, 19, 21, 22, 24, 25, 27, 29, 32],
  [16, 15, 0, 15, 16, 18, 19, 20, 22, 23, 26, 28, 30],
  [18, 17, 15, 0, 15, 16, 17, 19, 20, 22, 24, 26, 29],
  [19, 18, 16, 15, 0, 14, 16, 17, 19, 20, 22, 24, 27],
  [21, 19, 18, 16, 14, 0, 15, 16, 18, 19, 21, 23, 26],
  [22, 21, 19, 17, 16, 15, 0, 15, 16, 18, 20, 22, 25],
  [23, 22, 20, 19, 17, 16, 15, 0, 15, 16, 19, 21, 23],
  [25, 24, 22, 20, 19, 18, 16, 15, 0, 14, 17, 19, 22],
  [26, 25, 23, 22, 20, 19, 18, 16, 14, 0, 16, 18, 21],
  [28, 27, 26, 24, 22, 21, 20, 19, 17, 16, 0, 15, 18],
  [31, 29, 28, 26, 24, 23, 22, 21, 19, 18, 15, 0, 16],
  [33, 32, 30, 29, 27, 26, 25, 23, 22, 21, 18, 16, 0],
];

export class FareCalculator {
  private engine: PredictionEngine;

  constructor(engine: PredictionEngine) {
    this.engine = engine;
  }

  public calculateProvincialFeederFare(
    link: ProvincialGatewayLink,
    distanceKm: number,
    commuterType: CommuterType
  ): FareQuote {
    // Interpolate linearly within the exact corridor minFare..maxFare range based on distance
    const maxRefKm = link.isExpressP2P
      ? 38
      : link.corridorId === 'CAV_AG'
      ? 46
      : link.corridorId === 'CAV_CX'
      ? 32
      : link.corridorId === 'BUL_NL'
      ? 45
      : link.corridorId === 'BUL_MA'
      ? 34
      : link.corridorId === 'RIZ_MH'
      ? 26
      : 18;

    const ratio = Math.max(0, Math.min(1, distanceKm / maxRefKm));
    const raw = link.minFare + ratio * (link.maxFare - link.minFare);
    const regFare = Math.round(raw);
    const factor =
      commuterType === 'concession' ? 1 - link.concessionDiscountPct / 100 : 1;
    const finalFare = Math.round(regFare * factor);

    return {
      lineId: link.corridorId,
      beepFare: finalFare,
      sjtFare: finalFare,
      regularBeepFare: regFare,
      regularSjtFare: regFare,
      discountAppliedLabel:
        commuterType === 'concession'
          ? `${link.concessionDiscountPct}% Student / SC / PWD`
          : null,
      paymentNote: link.isExpressP2P
        ? 'Cash / P2P Ticket Booth'
        : 'Cash / Modern PUV AFC',
      isFree: false,
    };
  }

  public calculateLegFare(
    lineId: LineId,
    fromIndex: number,
    toIndex: number,
    commuterType: CommuterType,
    isSunday: boolean
  ): FareQuote {
    if (fromIndex === toIndex) {
      return {
        lineId,
        beepFare: 0,
        sjtFare: 0,
        regularBeepFare: 0,
        regularSjtFare: 0,
        discountAppliedLabel: null,
        paymentNote: 'Same station',
        isFree: true,
      };
    }

    const stopCount = Math.abs(toIndex - fromIndex);

    if (lineId === 'FERRY') {
      return {
        lineId,
        beepFare: 0,
        sjtFare: 0,
        regularBeepFare: 0,
        regularSjtFare: 0,
        discountAppliedLabel: 'LIBRENG SAKAY',
        paymentNote: 'FREE with Valid ID + Passenger Manifest',
        isFree: true,
      };
    }

    if (lineId === 'LRT1') {
      const stations = STATIONS_BY_LINE.LRT1;
      const rawKm = this.engine.getStationDistanceKm('LRT1', fromIndex, toIndex);
      const trackKm = rawKm * 1.06;
      const rawFare = 16.25 + trackKm * 1.47;
      const regBeep = Math.max(16, Math.min(52, Math.round(rawFare)));
      const regSjt = Math.max(20, Math.min(55, Math.ceil(regBeep / 5) * 5));

      const fullLine = stopCount === stations.length - 1;
      const finalRegBeep = fullLine ? 52 : regBeep;
      const finalRegSjt = fullLine ? 55 : regSjt;

      const factor = commuterType === 'concession' ? 0.5 : 1;
      return {
        lineId,
        beepFare: Number((finalRegBeep * factor).toFixed(2)),
        sjtFare: Number((finalRegSjt * factor).toFixed(2)),
        regularBeepFare: finalRegBeep,
        regularSjtFare: finalRegSjt,
        discountAppliedLabel:
          commuterType === 'concession' ? '50% Student / SC / PWD' : null,
        paymentNote: 'Accepts Beep Card & Single Journey Ticket',
        isFree: false,
      };
    }

    if (lineId === 'LRT2') {
      const regBeep = LRT2_BEEP_MATRIX[fromIndex]?.[toIndex] ?? 20;
      const regSjt = Math.max(15, Math.min(35, Math.ceil(regBeep / 5) * 5));
      const promoBeep = Number((regBeep * 0.5).toFixed(2));
      const promoSjt = Math.round(regSjt * 0.5);

      return {
        lineId,
        beepFare: promoBeep,
        sjtFare: promoSjt,
        regularBeepFare: regBeep,
        regularSjtFare: regSjt,
        discountAppliedLabel:
          commuterType === 'concession'
            ? 'DOTr 50% Promo Active (No Stacking)'
            : 'DOTr 50% Across-the-Board Promo',
        paymentNote: isSunday
          ? 'Pamilya Pass 1+3 Eligible Today (Sundays)'
          : 'Beep Card or Single Journey Ticket',
        isFree: false,
        isPamilyaPassEligible: isSunday,
      };
    }

    if (lineId === 'MRT3') {
      let regBeep = 13;
      if (stopCount <= 2) regBeep = 13;
      else if (stopCount <= 4) regBeep = 16;
      else if (stopCount <= 7) regBeep = 20;
      else if (stopCount <= 10) regBeep = 24;
      else regBeep = 28;

      const regSjt = regBeep;
      const promoBeep = Number((regBeep * 0.5).toFixed(2));
      const promoSjt = Math.floor(regSjt * 0.5);

      return {
        lineId,
        beepFare: promoBeep,
        sjtFare: promoSjt,
        regularBeepFare: regBeep,
        regularSjtFare: regSjt,
        discountAppliedLabel:
          commuterType === 'concession'
            ? 'DOTr 50% Promo Active (No Stacking)'
            : 'DOTr 50% Across-the-Board Promo',
        paymentNote: 'Accepts Beep, SJT, GCash QR & NFC Bank Cards',
        isFree: false,
      };
    }

    if (lineId === 'CAROUSEL') {
      const stations = STATIONS_BY_LINE.CAROUSEL;
      const isEndToEnd = stopCount === stations.length - 1;
      const isSouthbound = toIndex > fromIndex;

      let regCash = 15;
      if (isEndToEnd) {
        regCash = isSouthbound ? 75.5 : 73.0;
      } else {
        const straightKm = this.engine.getStationDistanceKm(
          'CAROUSEL',
          fromIndex,
          toIndex
        );
        const corridorKm = straightKm * 1.28;
        if (corridorKm > 5) {
          const extra = (corridorKm - 5) * 2.65;
          regCash = Math.round((15 + extra) * 2) / 2;
        }
        regCash = isSouthbound ? Math.min(75.5, regCash) : Math.min(73.0, regCash);
      }

      const finalFare =
        commuterType === 'concession'
          ? Math.round(regCash * 0.8 * 2) / 2
          : regCash;

      return {
        lineId,
        beepFare: finalFare,
        sjtFare: finalFare,
        regularBeepFare: regCash,
        regularSjtFare: regCash,
        discountAppliedLabel:
          commuterType === 'concession' ? '20% Student / SC / PWD' : null,
        paymentNote: 'Cash / Beep / Automatic Fare Collection on Bus',
        isFree: false,
      };
    }

    // Intra-corridor provincial ride
    const cfg = LINE_CONFIGS[lineId];
    const distKm = this.engine.getStationDistanceKm(lineId, fromIndex, toIndex);
    const regFare = Math.max(15, Math.round(13 + distKm * 1.9));
    const finalFare =
      commuterType === 'concession' ? Math.round(regFare * 0.8) : regFare;

    return {
      lineId,
      beepFare: finalFare,
      sjtFare: finalFare,
      regularBeepFare: regFare,
      regularSjtFare: regFare,
      discountAppliedLabel:
        commuterType === 'concession' ? '20% Student / SC / PWD' : null,
      paymentNote: `Cash / ${cfg.operator}`,
      isFree: false,
    };
  }
}

export function formatPeso(amount: number): string {
  if (amount <= 0) return '₱0.00';
  return Number.isInteger(amount) ? `₱${amount}.00` : `₱${amount.toFixed(2)}`;
}
