/**
 * recommended-reserve.service.ts — TrimiCash
 * Serviço responsável por calcular a Reserva Recomendada (RN-006).
 */
import type { Period } from '../../../../shared/types/period.type';
import type { PayableAccount } from '../../../accounts-payable/domain/entities/payable-account.entity';
import { openCentsUntilPeriodEnd } from './open-items';

export class RecommendedReserveService {
  recommendedReserve(input: {
    payables: PayableAccount[];
    period: Period;
    safetyMarginPct: number;
    ref: Date;
  }): number {
    const payableCents = openCentsUntilPeriodEnd(input.payables, input.period);
    const reserveCents = Math.round((payableCents * (100 + input.safetyMarginPct)) / 100);

    return Math.max(0, reserveCents) / 100;
  }
}
