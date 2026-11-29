/**
 * Import templates offered for download on the RSVP and Guest dashboards.
 * Column names must match what the import endpoints read:
 *   RSVP  -> rsvpAdminController.normalizeRow
 *   Guest -> importGuestsLambda/parseCsvExcel.normalizeKeys
 * When an importable field is added there, add its column here.
 */
type ImportTemplate = { filename: string; rows: string[][] };

// International format without "+": spreadsheets drop "+" and leading zeros.
const PHONE_1 = '2348000000001';
const PHONE_2 = '2348000000002';
const NAME_1 = 'Sample Guest One (delete this row)';
const NAME_2 = 'Sample Guest Two (delete this row)';

export const RSVP_IMPORT_TEMPLATE: ImportTemplate = {
  filename: 'softinvites_rsvp_guests_template.csv',
  rows: [
    ['fullname', 'email', 'phone', 'guestCount', 'tag', 'others'],
    [NAME_1, 'sample1@example.com', PHONE_1, '1', 'VIP', 'PLATINUM table'],
    [NAME_2, 'sample2@example.com', PHONE_2, '2', 'Batch 1', ''],
  ],
};

/** Invitation-only events store name, email and phone only. */
export const INVITATION_IMPORT_TEMPLATE: ImportTemplate = {
  filename: 'softinvites_invitation_guests_template.csv',
  rows: RSVP_IMPORT_TEMPLATE.rows.map((row) => row.slice(0, 3)),
};

export const GUEST_IMPORT_TEMPLATE: ImportTemplate = {
  filename: 'softinvites_guests_template.csv',
  rows: [
    [
      'fullname',
      'phone',
      'email',
      'TableNo',
      'message',
      'others',
      'qrCodeBgColor',
      'qrCodeCenterColor',
      'qrCodeEdgeColor',
    ],
    [
      NAME_1,
      PHONE_1,
      'sample1@example.com',
      '12',
      '<p>We are delighted to host you. Please present this QR code at the entrance.</p>',
      'VIP',
      '255,255,255',
      '0,0,0',
      '0,0,0',
    ],
    [NAME_2, PHONE_2, 'sample2@example.com', '15', '', '', '255,255,255', '0,0,0', '0,0,0'],
  ],
};

const escapeCell = (value: string) =>
  /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;

export const templateToCsv = (template: ImportTemplate) =>
  `${template.rows.map((row) => row.map(escapeCell).join(',')).join('\n')}\n`;

export const downloadImportTemplate = (template: ImportTemplate) => {
  const url = URL.createObjectURL(
    new Blob([templateToCsv(template)], { type: 'text/csv;charset=utf-8;' })
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = template.filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
};
