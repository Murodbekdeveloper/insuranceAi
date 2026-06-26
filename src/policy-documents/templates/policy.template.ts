import PDFDocument from 'pdfkit';
import { Driver, Policy } from '@prisma/client';

function fmtSom(tiyinOrSom: number | null | undefined): string {
  const som = tiyinOrSom ?? 0;
  return `${som.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} so'm`;
}

function fmtDate(d: Date | null | undefined): string {
  if (!d) return '-';
  return new Intl.DateTimeFormat('uz-UZ', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(new Date(d));
}

/** Polis PDF'ini PDFKit bilan generatsiya qiladi va Buffer qaytaradi */
export function buildPolicyPdf(
  policy: Policy & { drivers: Driver[] },
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 50 });
    const chunks: Buffer[] = [];

    doc.on('data', (c: Buffer) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const indigo = '#2e3191';

    // Sarlavha
    doc.rect(0, 0, doc.page.width, 90).fill(indigo);
    doc.fillColor('#ffffff').fontSize(24).text('POLIS.UZ', 50, 30);
    doc
      .fontSize(11)
      .text("OSAGO (TVEJMQS) - Majburiy sug'urta polisi", 50, 60);
    doc
      .fontSize(10)
      .text(`Polis raqami: ${policy.policyNumber ?? '-'}`, 50, 74);

    doc.moveDown(4);
    doc.fillColor('#111111');

    const section = (title: string) => {
      doc.moveDown(0.6);
      doc.fontSize(13).fillColor(indigo).text(title);
      doc.moveTo(50, doc.y + 2).lineTo(doc.page.width - 50, doc.y + 2).stroke(indigo);
      doc.moveDown(0.5);
      doc.fillColor('#111111').fontSize(11);
    };

    const row = (label: string, value: string) => {
      const y = doc.y;
      doc.fillColor('#666666').text(label, 50, y, { width: 220 });
      doc.fillColor('#111111').text(value, 270, y, { width: 275 });
      doc.moveDown(0.4);
    };

    section('Avtomobil ma\'lumotlari');
    row('Davlat raqami', policy.plateNumber ?? '-');
    row('Model', policy.model ?? '-');
    row('Transport turi', policy.vehicleType ?? '-');
    row('Chiqarilgan yili', String(policy.manufactureYear ?? '-'));
    row('Texpasport', `${policy.techSeries ?? ''} ${policy.techNumber ?? ''}`);
    row('Kuzov / VIN', policy.vinNumber ?? '-');
    row('Hudud', policy.region ?? '-');
    row('Telefon', policy.ownerPhone ?? '-');

    section('Haydovchilar');
    if (policy.driverMode === 'UNLIMITED') {
      row('Rejim', 'Cheklanmagan (VIP)');
    } else {
      row('Rejim', 'Cheklangan');
      policy.drivers.forEach((d, i) => {
        row(
          `${i + 1}-haydovchi`,
          `${d.fullName} (${d.passportSeries} ${d.passportNumber})`,
        );
      });
    }

    section('Polis shartlari');
    row(
      'Sug\'urta egasi',
      policy.residencyType === 'NON_RESIDENT' ? 'Norezident' : 'Rezident',
    );
    row('Muddat', `${policy.durationMonths} oy`);
    row('Rasmiylashtirilgan', fmtDate(policy.paidAt ?? policy.createdAt));
    row('Sug\'urta summasi', fmtSom(policy.finalPremium));

    // Footer
    doc.moveDown(2);
    doc
      .fontSize(8)
      .fillColor('#888888')
      .text(
        'Ushbu hujjat namuna sifatida yaratilgan (demo). Haqiqiy polis sug\'urta kompaniyasi tomonidan rasmiylashtiriladi.',
        50,
        doc.page.height - 70,
        { width: doc.page.width - 100 },
      );

    doc.end();
  });
}
