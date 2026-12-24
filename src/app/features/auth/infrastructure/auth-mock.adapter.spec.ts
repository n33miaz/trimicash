import type { AuthPort } from '../domain/auth.types';
import { AuthMockAdapter } from './auth-mock.adapter';

const LEGACY_KEY = 'trimicash:demoCredentials';
const TYPED_PASSWORD = 'typed-Secret-123';

function storedValues(): string {
  return [localStorage, sessionStorage]
    .flatMap((storage) => Object.keys(storage).map((key) => `${key}=${storage.getItem(key)}`))
    .join('\n');
}

describe('AuthMockAdapter', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it('never stores the typed password', async () => {
    const adapter: AuthPort = new AuthMockAdapter();

    const user = await adapter.login('maria.silva@example.com', TYPED_PASSWORD);

    expect(user.name).toBe('Maria Silva');
    expect(adapter.current()).toEqual(user);
    expect(storedValues()).not.toContain(TYPED_PASSWORD);
  });

  it('erases the password kept by the old version and keeps the name', () => {
    localStorage.setItem('trimicash:userName', 'Maria');
    localStorage.setItem(
      LEGACY_KEY,
      JSON.stringify({ name: 'Maria', email: 'maria@example.com', password: TYPED_PASSWORD })
    );

    new AuthMockAdapter();

    expect(localStorage.getItem(LEGACY_KEY)).toBeNull();
    expect(storedValues()).not.toContain(TYPED_PASSWORD);
    expect(localStorage.getItem('trimicash:userName')).toBe('Maria');
  });
});
