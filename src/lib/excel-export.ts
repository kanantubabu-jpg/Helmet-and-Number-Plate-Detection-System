import * as XLSX from 'xlsx';
import { Violation } from '@/types';

export function exportViolationsToExcel(violations: Violation[], filename: string = 'helmet-violations') {
  const data = violations.map(v => ({
    'Date': new Date(v.created_at).toLocaleDateString(),
    'Time': new Date(v.created_at).toLocaleTimeString(),
    'Location': v.location?.name || 'Unknown',
    'Plate Number': v.plate_number || 'Not detected',
    'Confidence Score': v.confidence_score ? `${(v.confidence_score * 100).toFixed(0)}%` : 'N/A',
    'Review Status': v.review_status.charAt(0).toUpperCase() + v.review_status.slice(1),
    'Notes': v.notes || '',
    'Video Timestamp': v.frame_timestamp ? formatTimestamp(v.frame_timestamp) : 'N/A'
  }));

  const worksheet = XLSX.utils.json_to_sheet(data);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Violations');

  // Auto-size columns
  const colWidths = [
    { wch: 12 }, // Date
    { wch: 10 }, // Time
    { wch: 20 }, // Location
    { wch: 15 }, // Plate Number
    { wch: 15 }, // Confidence
    { wch: 12 }, // Status
    { wch: 30 }, // Notes
    { wch: 12 }, // Timestamp
  ];
  worksheet['!cols'] = colWidths;

  const timestamp = new Date().toISOString().split('T')[0];
  XLSX.writeFile(workbook, `${filename}-${timestamp}.xlsx`);
}

function formatTimestamp(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}