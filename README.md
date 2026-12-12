# Meridian HR — Enterprise Employee Management System

A full-stack, role-based Employee Management System (EMS) covering employee lifecycle management, departments & designations, attendance tracking, leave approvals & balances, payroll calculation & PDF salary slips, analytics reporting, and security audit logging.

## Live App

- **Live Application:** https://ais-pre-z7q63yukgefmqsct6ztroi-966968029349.asia-east1.run.app
- **Live API Docs:** https://ais-pre-z7q63yukgefmqsct6ztroi-966968029349.asia-east1.run.app/api/docs

## Architecture Overview

- **Frontend (`/src`)**: React 19, TypeScript, Tailwind CSS v4, React Router, Axios, Recharts, Lucide Icons, jsPDF (`jspdf-autotable`).
- **Live Preview Full-Stack Runtime (`/server.ts`, `/server/*`)**: Express REST API on port `3000` with SQLite (`better-sqlite3`), BCrypt password hashing, JWT Bearer authentication, role-based access control (`ADMIN`, `HR`, `EMPLOYEE`), multipart avatar uploads, and OpenAPI 3.0 documentation at `/api/docs`.
- **Java 21 / Spring Boot 3 + MySQL Production Backend (`/backend`)**: Complete Spring Boot 3, Spring Security 6, Spring Data JPA, Flyway MySQL 8 migrations (`V1__init_schema.sql`), JJWT, Springdoc OpenAPI, and JUnit 5 + Mockito tests organized into `config`, `controller`, `service`, `repository`, `entity`, `dto`, `security`, `exception`, and `mapper`.
- **Containerized Deployment (`/docker`, `docker-compose.yml`)**: Multi-stage Dockerfiles for the Java 21 backend and Nginx-served React frontend with a MySQL 8.4 service.

## Database Schema (9 Normalized Tables)

1. `users` — Authentication credentials (BCrypt), role (`ADMIN`, `HR`, `EMPLOYEE`), active flag, and optional link to `employees`.
2. `departments` — Department codes, names, budgets, and assigned manager.
3. `designations` — Job titles, levels, salary bands, and department foreign keys.
4. `employees` — Core workforce directory, employee codes, compensation, status, and reporting managers.
5. `attendance` — Daily check-in/out timestamps, working hours, and status (`PRESENT`, `LATE`, `ABSENT`, `HALF_DAY`, `ON_LEAVE`).
6. `leaves` — Leave requests (`CASUAL`, `SICK`, `EARNED`, `UNPAID`) with overlap prevention and reviewer audit trail.
7. `leave_balances` — Per-employee annual quotas and used days.
8. `payroll` — Monthly basic salary, allowances, bonus, deductions, tax withholding, computed net pay, and disbursement status.
9. `audit_logs` — Immutable security & action trail across all modules.

## Quick Start (Local Development)

1. **Install dependencies**:
   ```bash
   npm install
   ```
2. **Configure environment** (optional—copy `.env.example` to `.env` if you want to set `ADMIN_INITIAL_PASSWORD` or `JWT_SECRET` ahead of time):
   ```bash
   cp .env.example .env
   ```
3. **Run the full-stack server** (port `3000`):
   ```bash
   npm run dev
   ```
4. **Initialize workspace**:
   - Open `http://localhost:3000`.
   - On first launch (when `ADMIN_INITIAL_PASSWORD` is not set), complete the **Initialize System Administrator** card to set your password and optionally provision `hr@meridianhr.io` and `employee@meridianhr.io` for role testing.
5. **Explore API Docs**:
   - Visit `http://localhost:3000/api/docs` or `http://localhost:3000/api/openapi.json`.

## Docker Compose Deployment (MySQL 8 + Spring Boot 3 + Nginx)

1. Create a `.env` file based on `.env.example` with `MYSQL_PASSWORD`, `MYSQL_ROOT_PASSWORD`, `JWT_SECRET`, and `ADMIN_INITIAL_PASSWORD`.
2. Start all services:
   ```bash
   docker compose up --build -d
   ```
3. Access the Nginx-served application at `http://localhost` (API proxied to `backend:8080`).

## Automated Tests

Run the backend API, RBAC, CRUD, and frontend component validation test suite:

```bash
npm test
```

Run the Java backend JUnit + Mockito test suite (with Maven & JDK 21 installed):

```bash
cd backend && mvn test
```
