import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { initializeDatabase, UPLOADS_DIR } from './server/db.ts';
import { mountSwaggerRoutes } from './server/openapi.ts';
import authRoutes from './server/routes/authRoutes.ts';
import dashboardRoutes from './server/routes/dashboardRoutes.ts';
import employeeRoutes from './server/routes/employeeRoutes.ts';
import departmentRoutes from './server/routes/departmentRoutes.ts';
import designationRoutes from './server/routes/designationRoutes.ts';
import attendanceRoutes from './server/routes/attendanceRoutes.ts';
import leaveRoutes from './server/routes/leaveRoutes.ts';
import payrollRoutes from './server/routes/payrollRoutes.ts';
import adminRoutes from './server/routes/adminRoutes.ts';

export function createApp() {
  initializeDatabase();

  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '4mb' }));

  // Serve uploaded profile portraits safely
  app.use('/uploads', express.static(UPLOADS_DIR, { fallthrough: true }));

  // Serve generated assets in production (in dev, Vite middleware handles both raw URLs and ?import modules)
  const srcAssetsImages = path.resolve(process.cwd(), 'src/assets/images');
  if (process.env.NODE_ENV === 'production' && fs.existsSync(srcAssetsImages)) {
    app.use('/src/assets/images', express.static(srcAssetsImages));
  }

  // Health & OpenAPI Docs
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'meridian-ems-api' });
  });
  mountSwaggerRoutes(app);

  // API Modules
  app.use('/api/auth', authRoutes);
  app.use('/api/dashboard', dashboardRoutes);
  app.use('/api/employees', employeeRoutes);
  app.use('/api/departments', departmentRoutes);
  app.use('/api/designations', designationRoutes);
  app.use('/api/attendance', attendanceRoutes);
  app.use('/api/leaves', leaveRoutes);
  app.use('/api/payroll', payrollRoutes);
  app.use('/api', adminRoutes);

  // Global API 404
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Global error handler
  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error('Unhandled API error:', err);
    res.status(500).json({ error: err.message || 'Internal server error.' });
  });

  return app;
}

async function startServer() {
  const app = createApp();
  const port = Number(process.env.PORT) || 3000;

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Meridian HR EMS listening on http://0.0.0.0:${port}`);
  });
}

if (process.env.VITEST !== 'true') {
  startServer();
}
