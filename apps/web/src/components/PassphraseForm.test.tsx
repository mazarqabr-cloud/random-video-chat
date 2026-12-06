import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { Providers } from '@/app/providers';
import { LANGUAGE_PREFERENCE_KEY } from '@/i18n';
import { PassphraseForm } from './PassphraseForm';

vi.mock('@/lib/api', () => ({
  ApiError: class ApiError extends Error {},
  api: { refresh: async () => null, me: async () => null, logout: async () => undefined },
}));

function renderForm(locale?: string) {
  cleanup();
  localStorage.clear();
  sessionStorage.clear();
  if (locale) localStorage.setItem(LANGUAGE_PREFERENCE_KEY, locale);
  const onSubmit = vi.fn();
  const onSkip = vi.fn();
  render(<Providers><PassphraseForm onSubmit={onSubmit} onSkip={onSkip} /></Providers>);
  const input = screen.getByLabelText(/.+/, { selector: '#recording-passphrase' }) as HTMLInputElement;
  return { onSubmit, onSkip, input };
}

const submitButton = (): HTMLButtonElement => screen.getByRole('button', { name: /.+/ }) as HTMLButtonElement;

describe('recording passphrase form', () => {
  it('replaces window.prompt: the field is rendered in the page', () => {
    const { input } = renderForm();
    expect(input).toBeDefined();
    expect(input.type).toBe('password');
    expect(input.autocomplete).toBe('new-password');
  });

  it('uses translated strings, never a hard-coded English literal', () => {
    renderForm();
    expect(screen.getByText('Protect this recording')).toBeDefined();
    expect(screen.getByText('Start recording')).toBeDefined();
    // A missing key would render the key itself; none may leak through.
    expect(document.body.textContent).not.toContain('call.passphrase.');
  });

  it('renders Persian when the stored language is fa', () => {
    renderForm('fa');
    expect(screen.getByText('محافظت از این ضبط')).toBeDefined();
    expect(screen.getByText('شروع ضبط')).toBeDefined();
    expect(document.documentElement.dir).toBe('rtl');
    expect(document.documentElement.lang).toBe('fa');
  });

  it('keeps English and left-to-right by default', () => {
    renderForm();
    expect(document.documentElement.dir).toBe('ltr');
    expect(document.documentElement.lang).toBe('en');
  });

  it('refuses a passphrase shorter than 8 characters', () => {
    const { onSubmit, input } = renderForm();
    fireEvent.change(input, { target: { value: 'short' } });
    expect(submitButton().disabled).toBe(true);
    fireEvent.submit(input.closest('form')!);
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toBeDefined();
  });

  it('hands an accepted passphrase to the caller exactly once', () => {
    const { onSubmit, input } = renderForm();
    fireEvent.change(input, { target: { value: 'correct-horse' } });
    expect(submitButton().disabled).toBe(false);
    fireEvent.submit(input.closest('form')!);
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit).toHaveBeenCalledWith('correct-horse');
  });

  it('clears the field after submitting', () => {
    const { input } = renderForm();
    fireEvent.change(input, { target: { value: 'correct-horse' } });
    fireEvent.submit(input.closest('form')!);
    expect(input.value).toBe('');
  });

  it('never writes the passphrase to browser storage (SEC-WEB-001 regression)', () => {
    const secret = 'correct-horse-battery';
    const { input } = renderForm();
    fireEvent.change(input, { target: { value: secret } });
    fireEvent.submit(input.closest('form')!);
    const dump = (store: Storage) => Object.keys(store).map((k) => `${k}=${store.getItem(k)}`).join('|');
    expect(dump(sessionStorage)).not.toContain(secret);
    expect(dump(localStorage)).not.toContain(secret);
    expect(document.cookie).not.toContain(secret);
    expect(window.location.href).not.toContain(secret);
  });

  it('lets the user decline recording without entering anything', () => {
    const { onSkip, onSubmit } = renderForm();
    fireEvent.click(screen.getByText('Continue without recording'));
    expect(onSkip).toHaveBeenCalledTimes(1);
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
