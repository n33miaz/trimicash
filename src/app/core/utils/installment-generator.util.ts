/**
 * installment-generator.util.ts — TrimiCash
 * Utilitário compartilhado para geração de parcelas (Contas a Pagar e a Receber).
 * TypeScript puro — sem imports Angular.
 */

import { addMonths } from 'date-fns';
import type { RecurrenceFrequency } from '../../features/accounts-payable/domain/entities/payable-account.entity';

export interface InstallmentInput {
  description: string;
  totalAmount: number;
  totalInstallments: number;
  firstDueDate: Date;
  categoryId: string;
  recurrence: RecurrenceFrequency;
}

export interface InstallmentDraft {
  description: string;
  amount: number;
  dueDate: Date;
  categoryId: string;
  recurrence: RecurrenceFrequency;
  installmentGroupId: string;
  installmentNumber: number;
  totalInstallments: number;
}

/** Limite padrão de parcelas: 10 anos de parcelas mensais. */
export const MAX_INSTALLMENTS = 120;

/**
 * Valida a quantidade de parcelas: número inteiro entre 2 e `max`.
 * Retorna a mensagem de erro, ou `null` se a quantidade é válida.
 */
export function installmentCountError(count: number, max: number = MAX_INSTALLMENTS): string | null {
  if (!Number.isInteger(count)) return 'Informe um número inteiro de parcelas';
  if (count < 2 || count > max) return `Informe entre 2 e ${max} parcelas`;
  return null;
}

/**
 * Gera N parcelas a partir de um input.
 * - a divisão é feita em centavos inteiros; a sobra fica na última parcela,
 *   então a soma das parcelas é exatamente o valor total
 * - dueDate: incremento mensal a partir de firstDueDate
 * - installmentGroupId: UUID compartilhado por todas as parcelas
 */
export function generateInstallments(
  input: InstallmentInput,
  maxInstallments: number = MAX_INSTALLMENTS
): InstallmentDraft[] {
  const { description, totalAmount, totalInstallments, firstDueDate, categoryId, recurrence } = input;

  const countError = installmentCountError(totalInstallments, maxInstallments);
  if (countError) {
    throw new Error(countError);
  }

  const totalCents = Math.round(totalAmount * 100);
  const baseCents = Math.floor(totalCents / totalInstallments);
  if (baseCents < 1) {
    throw new Error('Cada parcela deve ter pelo menos R$ 0,01');
  }
  const lastCents = totalCents - baseCents * (totalInstallments - 1);

  const groupId = crypto.randomUUID();

  return Array.from({ length: totalInstallments }, (_, i) => {
    const isLast = i === totalInstallments - 1;
    return {
      description,
      amount: (isLast ? lastCents : baseCents) / 100,
      dueDate: addMonths(firstDueDate, i),
      categoryId,
      recurrence,
      installmentGroupId: groupId,
      installmentNumber: i + 1,
      totalInstallments,
    };
  });
}
