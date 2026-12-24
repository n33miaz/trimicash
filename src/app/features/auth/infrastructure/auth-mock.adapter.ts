import { Injectable } from '@angular/core';
import type { AuthPort, DemoUser } from '../domain/auth.types';

export const SESSION_KEY = 'trimicash:session';
export const USER_NAME_KEY = 'trimicash:userName';
/** Preenche o formulário da demo: qualquer senha funciona e nenhuma é guardada. */
export const DEMO_PASSWORD = 'demonstracao';

/** Versões antigas guardavam a senha digitada nesta chave. */
const LEGACY_CREDENTIALS_KEY = 'trimicash:demoCredentials';

export function buildDemoEmail(name: string): string {
  const normalized = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '');

  return normalized ? `${normalized}@gmail.com` : '';
}

function inferDemoName(email: string): string {
  const localPart = email.split('@')[0]?.trim();
  if (!localPart) return localStorage.getItem(USER_NAME_KEY) || 'Empreendedor';

  const words = localPart
    .replace(/[._-]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (words.length === 0) return localStorage.getItem(USER_NAME_KEY) || 'Empreendedor';

  return words
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

@Injectable({
  providedIn: 'root'
})
export class AuthMockAdapter implements AuthPort {
  constructor() {
    localStorage.removeItem(LEGACY_CREDENTIALS_KEY);
  }

  current(): DemoUser | null {
    const data = sessionStorage.getItem(SESSION_KEY);
    if (!data) return null;

    try {
      return JSON.parse(data);
    } catch {
      return null;
    }
  }

  async login(email: string): Promise<DemoUser> {
    await new Promise(resolve => setTimeout(resolve, 500));

    const userName = localStorage.getItem(USER_NAME_KEY) || inferDemoName(email);
    localStorage.setItem(USER_NAME_KEY, userName);

    const user: DemoUser = {
      id: 'demo-user-123',
      name: userName,
      businessName: 'Nome da Minha Empresa',
    };

    sessionStorage.setItem(SESSION_KEY, JSON.stringify(user));
    return user;
  }

  logout(): void {
    sessionStorage.removeItem(SESSION_KEY);
  }
}
