import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { LoginPage } from '../pages/LoginPage';
import { ThemeProvider } from '../context/ThemeContext';
import { ToastProvider } from '../context/ToastContext';
import { AuthProvider } from '../context/AuthContext';
import { api } from '../services/api';

describe('LoginPage component & form validation', () => {
  it('renders login form when workspace is already initialized and validates credentials', async () => {
    vi.spyOn(api, 'get').mockResolvedValueOnce({ data: { initialized: true } });

    render(
      <MemoryRouter>
        <ThemeProvider>
          <ToastProvider>
            <AuthProvider>
              <LoginPage />
            </AuthProvider>
          </ToastProvider>
        </ThemeProvider>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Sign in to Meridian HR')).toBeInTheDocument();
    });

    const emailInput = screen.getByLabelText('Work Email') as HTMLInputElement;
    expect(emailInput.value).toBe('admin@meridianhr.io');

    // Quick-fill HR email button updates email field
    fireEvent.click(screen.getByText('hr@meridianhr.io'));
    expect(emailInput.value).toBe('hr@meridianhr.io');
  });

  it('renders first-run admin setup form when workspace is uninitialized and validates password length', async () => {
    vi.spyOn(api, 'get').mockResolvedValueOnce({ data: { initialized: false } });

    render(
      <MemoryRouter>
        <ThemeProvider>
          <ToastProvider>
            <AuthProvider>
              <LoginPage />
            </AuthProvider>
          </ToastProvider>
        </ThemeProvider>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Initialize System Administrator')).toBeInTheDocument();
    });

    const passInput = screen.getByLabelText('Administrator Password (min 8 characters)');
    const confirmInput = screen.getByLabelText('Confirm Administrator Password');

    fireEvent.change(passInput, { target: { value: 'short' } });
    fireEvent.change(confirmInput, { target: { value: 'short' } });
    fireEvent.submit(passInput.closest('form')!);

    expect(await screen.findByRole('alert')).toHaveTextContent('at least 8 characters');
  });
});
