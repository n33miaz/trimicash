import { Injectable, inject } from '@angular/core';
import { RECEIVABLE_REPOSITORY } from '../../../core/tokens/injection-tokens';
import type { ReceivableAccount } from '../domain/entities/receivable-account.entity';
import { DomainError } from '../../accounts-payable/domain/errors/domain-error';

/** Campos editáveis: o status só muda ao receber ou cancelar. */
export type ReceivableEdit = Partial<Omit<ReceivableAccount, 'id' | 'status'>>;

@Injectable({ providedIn: 'root' })
export class UpdateReceivableUseCase {
  private readonly repository = inject(RECEIVABLE_REPOSITORY);

  async execute(id: string, patch: ReceivableEdit): Promise<ReceivableAccount> {
    const current = await this.repository.getById(id);
    if (current?.status === 'RECEBIDA' || current?.status === 'CANCELADA') {
      throw new DomainError('RECEIVABLE_SETTLED', 'Conta recebida ou cancelada não pode ser editada.');
    }

    return await this.repository.update(id, patch);
  }
}
