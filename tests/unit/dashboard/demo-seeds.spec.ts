import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { getPeriod } from '../../../src/app/core/utils/date.util';
import type { SeedScenario } from '../../../src/app/core/mocks/seeds';
import { BalanceService } from '../../../src/app/features/cash-flow/domain/services/balance.service';
import { ProjectedBalanceService } from '../../../src/app/features/dashboard/domain/services/projected-balance.service';
import { RecommendedReserveService } from '../../../src/app/features/dashboard/domain/services/recommended-reserve.service';
import { ReserveHealthService } from '../../../src/app/features/dashboard/domain/services/reserve-health.service';

describe('Seeds da demo nos proximos 30 dias', () => {
  const ref = new Date(2026, 3, 15, 9);
  let seeds: typeof import('../../../src/app/core/mocks/seeds').SEEDS;

  beforeAll(async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(ref); // as datas dos seeds sao calculadas ao carregar o modulo
    seeds = (await import('../../../src/app/core/mocks/seeds')).SEEDS;
  });

  afterAll(() => vi.useRealTimers());

  const figures = (scenario: SeedScenario) => {
    const { movements, payables, receivables } = seeds[scenario];
    const period = getPeriod('NEXT_30', ref);
    const balance = new BalanceService().computeCurrentBalance(movements);
    const reserve = new RecommendedReserveService().recommendedReserve({ payables, period, safetyMarginPct: 10, ref });
    return {
      balance,
      projected: new ProjectedBalanceService().projectedBalance({ currentBalance: balance, payables, receivables, period, ref }),
      reserve,
      health: new ReserveHealthService().reserveHealth({ currentBalance: balance, recommendedReserve: reserve }),
    };
  };

  it('healthy: reserva atendida', () => {
    expect(figures('healthy')).toEqual({ balance: 29260, projected: 22190, reserve: 18612, health: 'HEALTHY' });
  });

  it('risk: aluguel e fatura atrasados entram na conta', () => {
    expect(figures('risk')).toEqual({ balance: 4400, projected: -3000, reserve: 13640, health: 'DEFICIT' });
  });

  it('blank: tudo zerado', () => {
    expect(figures('blank')).toEqual({ balance: 0, projected: 0, reserve: 0, health: 'HEALTHY' });
  });
});
