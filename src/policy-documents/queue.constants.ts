export const PDF_QUEUE = 'policy-pdf-generation';
export const EMAIL_QUEUE = 'policy-confirmation-email';

export interface PdfJobData {
  policyId: string;
}

export interface EmailJobData {
  policyId: string;
  email: string;
}
