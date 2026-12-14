
# 🚀 Meridian HR – Employee Management System

<p align="center">
  <strong>A Modern Workforce Management Platform</strong>
  <br/>
  Simplifying employee management through technology, automation, and intelligent insights.
</p>

<p align="center">
  <a href="https://meridian-peopleflow.ai.studio/" target="_blank">
    <img src="https://img.shields.io/badge/🌐_LIVE_DEMO-Visit_Meridian_HR-4F46E5?style=for-the-badge" alt="Live Demo"/>
  </a>
  <a href="https://github.com/JoshwaBaskar/ems-meridian-hr">
    <img src="https://img.shields.io/badge/GitHub-Source_Code-181717?style=for-the-badge&logo=github" alt="GitHub"/>
  </a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black"/>
  <img src="https://img.shields.io/badge/TypeScript-Enabled-3178C6?style=flat-square&logo=typescript&logoColor=white"/>
  <img src="https://img.shields.io/badge/Node.js-Backend-339933?style=flat-square&logo=nodedotjs&logoColor=white"/>
  <img src="https://img.shields.io/badge/SQLite-Database-003B57?style=flat-square&logo=sqlite&logoColor=white"/>
  <img src="https://img.shields.io/badge/Vite-Build_Tool-646CFF?style=flat-square&logo=vite&logoColor=white"/>
</p>

---

## 🌐 Live Application

### Experience Meridian HR

**Live Demo:** https://meridian-peopleflow.ai.studio/

**GitHub Repository:** https://github.com/JoshwaBaskar/ems-meridian-hr

Meridian HR is a modern employee management platform designed to simplify HR operations and provide a centralized workspace for workforce management.

---

## 📌 Project Overview

Meridian HR is a full-stack Employee Management System developed to streamline organizational HR operations through a modern, responsive, and user-friendly platform.

The application provides a centralized solution for managing employee information, departments, attendance, leave requests, payroll, and workforce analytics.

With secure authentication, role-based access control, and an intuitive dashboard, Meridian HR aims to make workforce administration more organized, efficient, and accessible.

## ✨ Key Features

### 👥 Employee Management
- Create, view, update, and delete employee records.
- Centralized employee information.
- Employee profile management.
- Search and filter employee records.
- Manage employee designations and departments.

### 🏢 Department Management
- Create and manage departments.
- Organize employees by department.
- Maintain department information.
- Department-wise employee overview.

### 🔐 Authentication & Security
- Secure user authentication.
- JWT-based authentication.
- Password hashing using BCrypt.
- Role-Based Access Control (RBAC).
- Protected application routes.
- Secure API access.

### ⏱️ Attendance Management
- Employee check-in and check-out.
- Daily attendance tracking.
- Working hours monitoring.
- Attendance history.
- Attendance overview.

### 📝 Leave Management
- Employee leave applications.
- Multiple leave categories.
- Leave approval and rejection workflows.
- Leave request status tracking.
- Leave history management.

### 💰 Payroll Management
- Employee salary records.
- Allowance and deduction management.
- Net salary calculation.
- Payroll history.
- Salary information management.

### 📊 Dashboard & Analytics
- Employee statistics.
- Department-wise workforce distribution.
- Attendance overview.
- Leave statistics.
- Interactive charts.
- Workforce insights.

### 📄 Reports & Documentation
- Data visualization.
- PDF report generation.
- Structured API architecture.
- Application testing support.

---

## 🛠️ Technology Stack

| Category | Technologies |
|---|---|
| Frontend | React 19 |
| Programming Language | TypeScript |
| Styling | Tailwind CSS |
| Build Tool | Vite |
| Backend | Node.js, Express.js |
| Database | SQLite |
| Authentication | JWT |
| Password Security | BCrypt |
| AI Integration | Google Gemini API |
| Data Visualization | Recharts |
| PDF Generation | jsPDF |
| Testing | Vitest, React Testing Library |
| Version Control | Git, GitHub |
| Containerization | Docker |

---

## 🏗️ Application Architecture

```text
              MERIDIAN HR
                   |
          React + TypeScript
                   |
             Vite Frontend
                   |
            Axios / API Client
                   |
            Express Server
                   |
          Authentication Layer
             JWT + BCrypt
                   |
          Application Services
                   |
          Database Operations
                   |
                SQLite
                   |
          Application Modules
                   |
       Employee / HR / Analytics
```

---

## 👤 User Roles

### 1. Admin
- Manage employee information.
- Manage departments.
- Control user access.
- Monitor workforce operations.
- Access administrative functions.

### 2. HR
- Manage employee records.
- Monitor attendance.
- Process leave requests.
- Manage payroll information.
- View HR analytics.

### 3. Employee
- View personal information.
- Access attendance records.
- Apply for leave.
- Track leave application status.
- View salary information.

---

## 📂 Project Structure

```text
ems-meridian-hr/
│
├── backend/
│
├── data/
│
├── docker/
│
├── public/
│
├── server/
│
├── src/
│   ├── components/
│   ├── pages/
│   ├── services/
│   ├── hooks/
│   └── ...
│
├── .env.example
├── .gitignore
├── docker-compose.yml
├── index.html
├── package.json
├── server.ts
├── tsconfig.json
├── vite.config.ts
├── vitest.config.ts
└── README.md
```

*The structure above summarizes the repository's main folders; individual subfolders may vary.*

---

## ⚙️ Installation & Setup

### Prerequisites

Install the following:

- Node.js
- npm
- Git

### 1. Clone the Repository

```bash
git clone https://github.com/JoshwaBaskar/ems-meridian-hr.git

cd ems-meridian-hr
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment Variables

Create a `.env` file in the project root.

Use `.env.example` as a reference.

```env
GEMINI_API_KEY=your_gemini_api_key
APP_URL=http://localhost:3000
JWT_SECRET=your_secure_random_secret
ADMIN_INITIAL_PASSWORD=your_secure_admin_password
```

Configure optional database variables if you are using the supplied Docker configuration.

**Important:** Never commit your actual `.env` file, passwords, API keys, or JWT secrets to GitHub.

### 4. Start the Development Server

```bash
npm run dev
```

### 5. Open the Application

Open the local URL displayed in your terminal.

---

## 🧪 Testing

Run the available test suite:

```bash
npm test
```

Run TypeScript checks:

```bash
npm run lint
```

Create a production frontend build:

```bash
npm run build
```

Preview the production build:

```bash
npm run preview
```

---

## 🐳 Docker Deployment

The repository includes Docker-related configuration.

To start the configured services:

```bash
docker compose up --build
```

To stop the services:

```bash
docker compose down
```

Check the Docker configuration and environment variables before running it.

---

## 🔒 Security Considerations

- JWT-based authentication.
- Password hashing with BCrypt.
- Role-based authorization.
- Protected application routes.
- Environment-based secret configuration.
- Secure API handling.

Never expose sensitive credentials in source code or public repositories.

---

## 🚀 Future Enhancements

- Advanced workforce analytics.
- Automated email notifications.
- Employee performance management.
- Advanced reporting and exports.
- Enhanced payroll automation.
- AI-powered HR insights.
- Cloud infrastructure improvements.

---

## 📚 Learning Outcomes

Through this project, I strengthened my practical understanding of:

- Full-stack web application development.
- React and TypeScript.
- Backend API development.
- Database integration.
- Authentication and authorization.
- Application security.
- Frontend and backend integration.
- Software architecture.
- Testing and deployment workflows.

---

## 👨‍💻 Developer

**Joshwa Baskar**

Final-Year B.E. Computer Science and Engineering (AI & ML)

- GitHub: [JoshwaBaskar](https://github.com/JoshwaBaskar)
- Project: [Meridian HR](https://github.com/JoshwaBaskar/ems-meridian-hr)
- Live Application: [Visit Meridian HR](https://meridian-peopleflow.ai.studio/)

---

## ⭐ Support

If you find Meridian HR interesting, consider giving this repository a ⭐ on GitHub.

Your feedback and suggestions are always welcome!

<p align="center">
  <strong>Built with ❤️ and a passion for software development.</strong>
</p>
