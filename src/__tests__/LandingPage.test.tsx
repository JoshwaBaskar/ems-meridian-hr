import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { ThemeProvider } from '../context/ThemeContext';
import { ToastProvider } from '../context/ToastContext';
import { AuthProvider } from '../context/AuthContext';
import { ProtectedRoute } from '../routes/ProtectedRoute';
import { LandingPage } from '../pages/LandingPage';
import { LoginPage } from '../pages/LoginPage';
import { api } from '../services/api';

function renderAtRoute(initialRoute: string) {
  return render(
    <MemoryRouter initialEntries={[initialRoute]}>
      <ThemeProvider>
        <ToastProvider>
          <AuthProvider>
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<LoginPage />} />
              <Route
                path="/dashboard"
                element={
                  <ProtectedRoute>
                    <div>Protected Dashboard Content</div>
                  </ProtectedRoute>
                }
              />
            </Routes>
          </AuthProvider>
        </ToastProvider>
      </ThemeProvider>
    </MemoryRouter>
  );
}

describe('Public LandingPage & route protection', () => {
  it('renders public PeopleFlow landing page without authentication and expands FAQ items', async () => {
    vi.spyOn(api, 'get').mockResolvedValue({ data: { initialized: true } });

    renderAtRoute('/');

    expect(await screen.findByText(/Manage Your People/i)).toBeInTheDocument();
    expect(screen.getByText('Everything Your Workforce Needs')).toBeInTheDocument();
    expect(screen.getAllByText('Sign In').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Get Started').length).toBeGreaterThan(0);

    // Interactive FAQ accordion
    const faqButton = screen.getByRole('button', { name: 'Does the system support different user roles?' });
    fireEvent.click(faqButton);
    expect(await screen.findByText(/strict Role-Based Access Control/i)).toBeInTheDocument();
  });

  it('redirects unauthenticated visitors from protected /dashboard route to /login', async () => {
    vi.spyOn(api, 'get').mockResolvedValue({ data: { initialized: true } });

    renderAtRoute('/dashboard');

    await waitFor(() => {
      expect(screen.getByText('Sign in to Meridian HR')).toBeInTheDocument();
    });
    expect(screen.queryByText('Protected Dashboard Content')).not.toBeInTheDocument();
  });

  it('shows Open Dashboard button on landing page after user authenticates', async () => {
    vi.spyOn(api, 'get').mockResolvedValue({ data: { initialized: true } });
    vi.spyOn(api, 'post').mockResolvedValueOnce({
      data: {
        token: 'test-jwt',
        user: {
          id: 1,
          email: 'admin@meridianhr.io',
          role: 'ADMIN',
          isActive: true,
          employeeId: 1,
          employee: null,
        },
      },
    });

    const { rerender } = render(
      <MemoryRouter initialEntries={['/login']}>
        <ThemeProvider>
          <ToastProvider>
            <AuthProvider>
              <Routes>
                <Route path="/" element={<LandingPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/dashboard" element={<LandingPage />} />
              </Routes>
            </AuthProvider>
          </ToastProvider>
        </ThemeProvider>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Sign in to Meridian HR')).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'StrongPass123!' } });
    fireEvent.submit(screen.getByLabelText('Password').closest('form')!);

    await waitFor(() => {
      expect(screen.getAllByText('Open Dashboard').length).toBeGreaterThan(0);
    });
    expect(rerender).toBeDefined();
  });
});
