import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { PayrollRecord } from '../types';

export function formatCurrency(amount: number | undefined | null): string {
  const num = Number(amount ?? 0);
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 2,
  }).format(num);
}

export function formatMonthYear(month: number, year: number): string {
  const date = new Date(year, month - 1, 1);
  return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

export function formatDateShort(dateStr: string | null | undefined): string {
  if (!dateStr) return '—';
  const parsed = new Date(dateStr.includes('T') ? dateStr : `${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function getInitials(name: string | null | undefined): string {
  if (!name) return 'MH';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function exportRowsToCsv(filename: string, headers: string[], rows: (string | number | null | undefined)[][]): void {
  const escape = (val: string | number | null | undefined) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csvContent = [
    headers.map(escape).join(','),
    ...rows.map((row) => row.map(escape).join(',')),
  ].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportReportToPdf(
  title: string,
  subtitle: string,
  headers: string[],
  rows: (string | number)[][],
  filename: string
): void {
  const doc = new jsPDF({ orientation: headers.length > 6 ? 'landscape' : 'portrait' });
  doc.setFontSize(16);
  doc.setTextColor(15, 23, 42);
  doc.text('Meridian HR — Enterprise Report', 14, 18);

  doc.setFontSize(12);
  doc.setTextColor(51, 65, 85);
  doc.text(title, 14, 26);

  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text(`${subtitle} · Generated ${new Date().toLocaleDateString('en-US')}`, 14, 32);

  autoTable(doc, {
    startY: 38,
    head: [headers],
    body: rows,
    theme: 'grid',
    headStyles: { fillColor: [30, 41, 59], textColor: 255, fontSize: 8.5 },
    styles: { fontSize: 8, cellPadding: 2.5 },
  });

  doc.save(filename);
}

export function exportSalarySlipPdf(slip: PayrollRecord): void {
  const doc = new jsPDF();
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 210, 32, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18);
  doc.text('Meridian HR', 14, 15);
  doc.setFontSize(10);
  doc.setTextColor(203, 213, 225);
  doc.text(`Earnings Statement · ${formatMonthYear(slip.pay_month, slip.pay_year)}`, 14, 23);

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(11);
  doc.text(`Employee: ${slip.full_name || ''} (${slip.employee_code || ''})`, 14, 44);
  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  doc.text(`Department: ${slip.department_name || '—'}   |   Designation: ${slip.designation_title || '—'}`, 14, 51);
  doc.text(`Status: ${slip.status}   |   Payment Date: ${slip.paid_at ? formatDateShort(slip.paid_at) : 'Scheduled'}`, 14, 58);

  autoTable(doc, {
    startY: 66,
    head: [['Component', 'Category', 'Amount (USD)']],
    body: [
      ['Basic Salary', 'Earnings', formatCurrency(slip.basic_salary)],
      ['Allowances', 'Earnings', formatCurrency(slip.allowances)],
      ['Performance Bonus', 'Earnings', formatCurrency(slip.bonus)],
      ['Benefits & Deductions', 'Deduction', `-${formatCurrency(slip.deductions)}`],
      ['Income Tax Withholding', 'Deduction', `-${formatCurrency(slip.tax_deduction)}`],
      ['Net Pay Disbursed', 'Summary', formatCurrency(slip.net_salary)],
    ],
    theme: 'striped',
    headStyles: { fillColor: [37, 99, 235], textColor: 255 },
    columnStyles: { 2: { halign: 'right' } },
  });

  doc.save(`Salary_Slip_${slip.employee_code || slip.employee_id}_${slip.pay_year}_${String(slip.pay_month).padStart(2, '0')}.pdf`);
}
