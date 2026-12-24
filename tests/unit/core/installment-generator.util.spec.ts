import { describe, it, expect } from 'vitest';
import { generateInstallments } from '../../../src/app/core/utils/installment-generator.util';

describe('generateInstallments', () => {
  const input = (totalAmount: number, totalInstallments: number) => ({
    description: 'Forno',
    totalAmount,
    totalInstallments,
    firstDueDate: new Date(2026, 0, 31, 12),
    categoryId: 'cat-1',
    recurrence: 'INSTALLMENT' as const,
  });
  const amounts = (total: number, count: number) =>
    generateInstallments(input(total, count)).map(i => i.amount);
  const cents = (values: number[]) => values.reduce((acc, v) => acc + Math.round(v * 100), 0);

  it('deve recusar 2.5 parcelas em vez de perder R$ 20 de R$ 100', () => {
    expect(() => generateInstallments(input(100, 2.5))).toThrow('número inteiro');
  });

  it('deve recusar quantidade acima do limite recebido por parâmetro', () => {
    expect(generateInstallments(input(100, 12), 12)).toHaveLength(12);
    expect(() => generateInstallments(input(100, 13), 12)).toThrow('entre 2 e 12');
  });

  it('deve recusar menos de 2 parcelas', () => {
    expect(() => generateInstallments(input(100, 1))).toThrow('entre 2 e');
  });

  it('deve dividir em centavos exatos: R$ 0,87 em 3 dá 0,29 cada', () => {
    expect(amounts(0.87, 3)).toEqual([0.29, 0.29, 0.29]);
  });

  it('deve recusar valor que deixaria parcela zerada', () => {
    expect(() => generateInstallments(input(0.02, 3))).toThrow('R$ 0,01');
  });

  it('deve somar exatamente o total, com a sobra na última parcela', () => {
    expect(amounts(100, 3)).toEqual([33.33, 33.33, 33.34]);
    for (const total of [0.87, 100, 1234.56, 8999.99]) {
      for (const count of [2, 3, 7, 12]) {
        expect(cents(amounts(total, count))).toBe(Math.round(total * 100));
      }
    }
  });
});
