/**
 * projected-balance.service.ts — TrimiCash
 * Serviço responsável por calcular o Saldo Projetado (RN-005).
 */
import type { Period } from '../../../../shared/types/period.type';
import type { PayableAccount } from '../../../accounts-payable/domain/entities/payable-account.entity';
import type { ReceivableAccount } from '../../../accounts-receivable/domain/entities/receivable-account.entity';
import { openCentsUntilPeriodEnd } from './open-items';

export class ProjectedBalanceService {
  projectedBalance(input: {
    currentBalance: number;
    payables: PayableAccount[];
    receivables?: ReceivableAccount[];
    period: Period;
    ref: Date;
  }): number {
    const payableCents = openCentsUntilPeriodEnd(input.payables, input.period);
    const receivableCents = openCentsUntilPeriodEnd(input.receivables ?? [], input.period);

    return (Math.round(input.currentBalance * 100) + receivableCents - payableCents) / 100;
  }
}
