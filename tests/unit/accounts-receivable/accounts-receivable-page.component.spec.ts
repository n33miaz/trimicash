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
import { AccountsReceivablePageComponent } from '../../../src/app/features/accounts-receivable/ui/pages/accounts-receivable-page/accounts-receivable-page.component';
import type { ReceivableAccount, ReceivableStatus } from '../../../src/app/features/accounts-receivable/domain/entities/receivable-account.entity';
import { PayableLocalAdapter } from '../../../src/app/features/accounts-payable/infrastructure/payable-local.adapter';
import { ReceivableLocalAdapter } from '../../../src/app/features/accounts-receivable/infrastructure/receivable-local.adapter';
import { MovementLocalAdapter } from '../../../src/app/features/cash-flow/infrastructure/movement-local.adapter';
import { CategoryLocalAdapter } from '../../../src/app/features/categories/infrastructure/category-local.adapter';

describe('AccountsReceivablePageComponent', () => {
  const at = (day: number, hour: number) => new Date(2026, 3, day, hour);
  const account = (over: Partial<ReceivableAccount> = {}): ReceivableAccount => ({
    id: 'r1',
    description: 'Aluguel',
    amount: 100,
    dueDate: at(28, 12),
    categoryId: 'cat-1',
    status: 'PENDENTE',
    recurrence: 'NONE',
    ...over,
  });
  const stored = (): ReceivableAccount[] => JSON.parse(localStorage.getItem('trimicash:receivables') ?? '[]');

  async function open(accounts: ReceivableAccount[]) {
    localStorage.setItem('trimicash:receivables', JSON.stringify(accounts));
    localStorage.setItem('trimicash:categories', JSON.stringify([{ id: 'cat-1', name: 'Aluguel', color: '#000' }]));
    const fixture = TestBed.createComponent(AccountsReceivablePageComponent);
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

  it('deve manter RECEBIDA uma conta recebida aberta e salva', async () => {
    const page = await open([account({ status: 'RECEBIDA', receivedAt: at(27, 12) })]);

    page.openEditModal(page.facade.receivables()[0]);
    await page.saveReceivable();

    expect(stored()[0].status).toBe('RECEBIDA');
    await expect(page.facade.receive('r1')).rejects.toThrow('já foi recebida');
  });

  it.each<ReceivableStatus>(['RECEBIDA', 'CANCELADA'])('deve abrir conta %s somente para leitura', async status => {
    const page = await open([account({ status })]);

    page.openEditModal(page.facade.receivables()[0]);
    expect(page.receivableForm.disabled).toBe(true);

    page.closeFormModal();
    page.openCreateModal();
    expect(page.receivableForm.enabled).toBe(true);
  });

  it('deve recusar edicao de conta recebida enquanto o formulario estava aberto', async () => {
    const page = await open([account()]);

    page.openEditModal(page.facade.receivables()[0]);
    await page.facade.receive('r1');
    page.receivableForm.patchValue({ amount: 999 });
    await page.saveReceivable();

    expect(stored()[0]).toMatchObject({ status: 'RECEBIDA', amount: 100 });
  });

  it('deve editar conta pendente sem enviar status', async () => {
    const page = await open([account()]);
    const update = vi.spyOn(page.facade, 'update');

    page.openEditModal(page.facade.receivables()[0]);
    page.receivableForm.patchValue({ amount: 150 });
    await page.saveReceivable();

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
      page.receivableForm.patchValue({
        description: 'Forno', amount: 100, categoryId: 'cat-1', recurrence: 'INSTALLMENT', totalInstallments,
      });
    };

    fill(count);
    expect(page.receivableForm.invalid).toBe(true);
    await page.saveReceivable();
    expect(stored()).toHaveLength(0);

    page.receivableForm.patchValue({ recurrence: 'NONE' });
    expect(page.receivableForm.valid).toBe(true);
  });
});
