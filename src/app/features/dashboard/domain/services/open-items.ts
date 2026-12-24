/**
 * open-items.ts — TrimiCash
 * Seleção das contas em aberto que pesam no período (RN-005, RN-006).
 */
import { isAfter, startOfDay } from 'date-fns';
import type { Period } from '../../../../shared/types/period.type';
import type { PayableAccount } from '../../../accounts-payable/domain/entities/payable-account.entity';
import type { ReceivableAccount } from '../../../accounts-receivable/domain/entities/receivable-account.entity';

/**
 * Soma, em centavos, as contas em aberto com vencimento até o fim do período.
 * O início do período não é limite: conta atrasada continua em aberto.
 */
export function openCentsUntilPeriodEnd(
  accounts: readonly (PayableAccount | ReceivableAccount)[],
  period: Period
): number {
  return accounts
    .filter(a => a.status === 'PENDENTE' || a.status === 'ATRASADA')
    .filter(a => !isAfter(startOfDay(a.dueDate), period.end))
    .reduce((acc, a) => acc + Math.round(a.amount * 100), 0);
}
