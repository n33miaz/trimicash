import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '../support/angular-test-env';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import {
  CATEGORY_REPOSITORY,
  MOVEMENT_REPOSITORY,
  PAYABLE_REPOSITORY,
  RECEIVABLE_REPOSITORY,
} from '../../../src/app/core/tokens/injection-tokens';
import { AccountsPayablePageComponent } from '../../../src/app/features/accounts-payable/ui/pages/accounts-payable-page/accounts-payable-page.component';
import type { PayableAccount, PayableStatus } from '../../../src/app/features/accounts-payable/domain/entities/payable-account.entity';
import { PayableLocalAdapter } from '../../../src/app/features/accounts-payable/infrastructure/payable-local.adapter';
import { ReceivableLocalAdapter } from '../../../src/app/features/accounts-receivable/infrastructure/receivable-local.adapter';
import { MovementLocalAdapter } from '../../../src/app/features/cash-flow/infrastructure/movement-local.adapter';
import { CategoryLocalAdapter } from '../../../src/app/features/categories/infrastructure/category-local.adapter';

describe('AccountsPayablePageComponent', () => {
  const at = (day: number, hour: number) => new Date(2026, 3, day, hour);
  const account = (over: Partial<PayableAccount> = {}): PayableAccount => ({
    id: 'p1',
    description: 'Aluguel',
    amount: 100,
    dueDate: at(28, 12),
    categoryId: 'cat-1',
    status: 'PENDENTE',
    recurrence: 'NONE',
    ...over,
  });
  const stored = (): PayableAccount[] => JSON.parse(localStorage.getItem('trimicash:payables') ?? '[]');

  async function open(accounts: PayableAccount[]) {
    localStorage.setItem('trimicash:payables', JSON.stringify(accounts));
    localStorage.setItem('trimicash:categories', JSON.stringify([{ id: 'cat-1', name: 'Aluguel', color: '#000' }]));
    const fixture = TestBed.createComponent(AccountsPayablePageComponent);
    await fixture.componentInstance.ngOnInit();
    return fixture.componentInstance;
  }

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(at(28, 9));
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: PAYABLE_REPOSITORY, useClass: PayableLocalAdapter },
        { provide: RECEIVABLE_REPOSITORY, useClass: ReceivableLocalAdapter },
        { provide: MOVEMENT_REPOSITORY, useClass: MovementLocalAdapter },
        { provide: CATEGORY_REPOSITORY, useClass: CategoryLocalAdapter },
      ],
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    localStorage.clear();
  });

  it('deve manter PAGA uma conta paga aberta e salva', async () => {
    const page = await open([account({ status: 'PAGA', paidAt: at(27, 12) })]);

    page.openEditModal(page.facade.payables()[0]);
    await page.savePayable();

    expect(stored()[0].status).toBe('PAGA');
    await expect(page.facade.pay('p1')).rejects.toThrow('já está paga');
  });

  it.each<PayableStatus>(['PAGA', 'CANCELADA'])('deve abrir conta %s somente para leitura', async status => {
    const page = await open([account({ status })]);

    page.openEditModal(page.facade.payables()[0]);
    expect(page.payableForm.disabled).toBe(true);

    page.closeFormModal();
    page.openCreateModal();
    expect(page.payableForm.enabled).toBe(true);
  });

  it('deve recusar edicao de conta paga enquanto o formulario estava aberto', async () => {
    const page = await open([account()]);

    page.openEditModal(page.facade.payables()[0]);
    await page.facade.pay('p1');
    page.payableForm.patchValue({ amount: 999 });
    await page.savePayable();

    expect(stored()[0]).toMatchObject({ status: 'PAGA', amount: 100 });
  });

  it('deve editar conta pendente sem enviar status', async () => {
    const page = await open([account()]);
    const update = vi.spyOn(page.facade, 'update');

    page.openEditModal(page.facade.payables()[0]);
    page.payableForm.patchValue({ amount: 150 });
    await page.savePayable();

    expect(update.mock.calls[0][1]).not.toHaveProperty('status');
    expect(stored()[0]).toMatchObject({ status: 'PENDENTE', amount: 150 });
  });

  it('deve contar dias de calendario no texto de vencimento', async () => {
    const page = await open([]);
    const text = (day: number) => page.getDuePillText(account({ dueDate: at(day, 12) }));

    vi.setSystemTime(at(28, 18));
    expect(text(28)).toBe('Vence hoje');
    expect(text(29)).toBe('Vence em 1d');
    vi.setSystemTime(at(28, 9));
    expect(text(27)).toBe('Atrasada 1d');
    expect(text(28)).toBe('Vence hoje');
  });

  it('deve somar em "vencendo" so o que vence em ate 7 dias de calendario', async () => {
    vi.setSystemTime(at(20, 18));
    const page = await open([
      account({ id: 'd0', amount: 1, dueDate: at(20, 12) }),
      account({ id: 'd7', amount: 10, dueDate: at(27, 12) }),
      account({ id: 'd8', amount: 100, dueDate: at(28, 12) }),
    ]);

    expect(page.vencendo7d()).toBe(11);
  });

  it.each([null, 1, 2.5, 121])('deve recusar %s parcelas no formulario', async count => {
    const page = await open([]);
    const fill = (totalInstallments: number | null) => {
      page.openCreateModal();
      page.payableForm.patchValue({
        description: 'Forno', amount: 100, categoryId: 'cat-1', recurrence: 'INSTALLMENT', totalInstallments,
      });
    };

    fill(count);
    expect(page.payableForm.invalid).toBe(true);
    await page.savePayable();
    expect(stored()).toHaveLength(0);

    page.payableForm.patchValue({ recurrence: 'NONE' });
    expect(page.payableForm.valid).toBe(true);
  });
});
