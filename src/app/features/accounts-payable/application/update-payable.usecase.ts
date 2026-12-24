import { Injectable, inject } from '@angular/core';
import { PAYABLE_REPOSITORY } from '../../../core/tokens/injection-tokens';
import { PayableAccount } from '../domain/entities/payable-account.entity';
import { DomainError } from '../domain/errors/domain-error';

/** Campos editáveis: o status só muda ao pagar ou cancelar. */
export type PayableEdit = Partial<Omit<PayableAccount, 'id' | 'status'>>;

@Injectable({
  providedIn: 'root'
})
export class UpdatePayableUseCase {
  private readonly repository = inject(PAYABLE_REPOSITORY);

  async execute(id: string, patch: PayableEdit): Promise<PayableAccount> {
    const current = await this.repository.getById(id);
    if (current?.status === 'PAGA' || current?.status === 'CANCELADA') {
      throw new DomainError('PAYABLE_SETTLED', 'Conta paga ou cancelada não pode ser editada.');
    }

    return await this.repository.update(id, patch);
  }
}
