import { describe, it, expect } from 'vitest';
import { RecommendedReserveService } from '../../../src/app/features/dashboard/domain/services/recommended-reserve.service';
import { ReserveHealthService } from '../../../src/app/features/dashboard/domain/services/reserve-health.service';
import type { PayableAccount } from '../../../src/app/features/accounts-payable/domain/entities/payable-account.entity';
import type { Period } from '../../../src/app/shared/types/period.type';
import { addDays, startOfDay, subDays } from 'date-fns';

describe('RecommendedReserveService', () => {
  const service = new RecommendedReserveService();
  const ref = new Date('2026-04-28T12:00:00Z');
  
  const period: Period = {
    key: 'NEXT_30',
    start: startOfDay(ref),
    end: startOfDay(addDays(ref, 30))
  };

  it('deve calcular a reserva baseada nas contas pendentes do periodo + margem de seguranca', () => {
    const payables: Partial<PayableAccount>[] = [
      { amount: 1000, status: 'PENDENTE', dueDate: addDays(ref, 5) },
      { amount: 500, status: 'PENDENTE', dueDate: addDays(ref, 10) }
    ];

    const result = service.recommendedReserve({
      payables: payables as PayableAccount[],
      period,
      safetyMarginPct: 10,
      ref
    });

    // Total: 1500. Margem 10%: 150. Reserva: 1650.
    expect(result).toBe(1650);
  });

  it('deve retornar zero se não houver contas', () => {
    const result = service.recommendedReserve({
      payables: [],
      period,
      safetyMarginPct: 10,
      ref
    });

    expect(result).toBe(0);
  });

  it('deve incluir contas atrasadas em periodo que comeca hoje', () => {
    const result = service.recommendedReserve({
      payables: [
        { amount: 300, status: 'ATRASADA', dueDate: subDays(ref, 3) },
        { amount: 100, status: 'PENDENTE', dueDate: addDays(ref, 30) },
        { amount: 900, status: 'PENDENTE', dueDate: addDays(ref, 31) },
        { amount: 700, status: 'CANCELADA', dueDate: subDays(ref, 3) },
      ] as PayableAccount[],
      period,
      safetyMarginPct: 10,
      ref
    });

    expect(result).toBe(440); // (300 + 100) * 1.1
  });

  it('deve arredondar para centavos e nao gerar deficit falso', () => {
    const reserve = (amount: number) => service.recommendedReserve({
      payables: [{ amount, status: 'PENDENTE', dueDate: ref } as PayableAccount],
      period,
      safetyMarginPct: 10,
      ref
    });

    expect(reserve(100)).toBe(110);
    expect(reserve(10.05)).toBe(11.06); // 11.055
    expect(new ReserveHealthService().reserveHealth({
      currentBalance: 110,
      recommendedReserve: reserve(100)
    })).toBe('ATTENTION');
  });
});
