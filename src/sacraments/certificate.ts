import { Sacrament, SacramentType } from '../entities/sacrament.entity';

export type CertificateLang = 'fr' | 'en' | 'rw';

interface Labels {
  church: string;
  title: Record<SacramentType, string>;
  certify: string;
  name: string;
  date: string;
  place: string;
  parish: string;
  officiant: string;
  father: string;
  mother: string;
  godparents: string;
  sponsor: string;
  spouse: string;
  witnesses: string;
  deathDate: string;
  burial: string;
  number: string;
  issued: string;
  signature: string;
  seal: string;
}

/**
 * Certificate wording. French and English are the working languages of EPR's
 * official documents. Kinyarwanda church terms follow the shared glossary
 * (docs/i18n-glossary.md), which EPR should confirm.
 */
const LABELS: Record<CertificateLang, Labels> = {
  fr: {
    church: 'Église Presbytérienne au Rwanda',
    title: {
      baptism: 'Certificat de Baptême',
      confirmation: 'Certificat de Confirmation',
      marriage: 'Certificat de Mariage Religieux',
      holy_communion: 'Attestation d’admission à la Sainte Cène',
      funeral: 'Attestation de Service Funèbre',
    },
    certify: 'Nous certifions, selon le registre de la paroisse, que :',
    name: 'Nom',
    date: 'Date',
    place: 'Lieu',
    parish: 'Paroisse',
    officiant: 'Célébrant',
    father: 'Père',
    mother: 'Mère',
    godparents: 'Parrain / Marraine',
    sponsor: 'Parrain',
    spouse: 'Conjoint(e)',
    witnesses: 'Témoins',
    deathDate: 'Date du décès',
    burial: "Lieu d'inhumation",
    number: 'N° de certificat',
    issued: 'Délivré le',
    signature: 'Signature du Pasteur',
    seal: 'Cachet de la paroisse',
  },
  en: {
    church: 'Presbyterian Church in Rwanda',
    title: {
      baptism: 'Certificate of Baptism',
      confirmation: 'Certificate of Confirmation',
      marriage: 'Certificate of Church Marriage',
      holy_communion: 'Certificate of Admission to Holy Communion',
      funeral: 'Certificate of Funeral Service',
    },
    certify: 'We certify, according to the parish register, that:',
    name: 'Name',
    date: 'Date',
    place: 'Place',
    parish: 'Parish',
    officiant: 'Officiant',
    father: 'Father',
    mother: 'Mother',
    godparents: 'Godparents',
    sponsor: 'Sponsor',
    spouse: 'Spouse',
    witnesses: 'Witnesses',
    deathDate: 'Date of death',
    burial: 'Place of burial',
    number: 'Certificate no.',
    issued: 'Issued on',
    signature: "Pastor's signature",
    seal: 'Parish seal',
  },
  // Church terms to be confirmed by EPR: see docs/i18n-glossary.md.
  rw: {
    church: 'Itorero Peresibiteriyeni mu Rwanda',
    title: {
      baptism: "Icyemezo cy'Umubatizo",
      confirmation: "Icyemezo cyo Gukomezwa",
      marriage: "Icyemezo cy'Ugushyingirwa mu Itorero",
      holy_communion: "Icyemezo cyo Kwemererwa Igaburo Ryera",
      funeral: "Icyemezo cy'Umuhango wo Gushyingura",
    },
    certify: "Twemeje, dukurikije igitabo cy'iyandikwa cya paruwasi, ko:",
    name: 'Amazina',
    date: 'Itariki',
    place: 'Aho byabereye',
    parish: 'Paruwasi',
    officiant: 'Uwayoboye umuhango',
    father: 'Se',
    mother: 'Nyina',
    godparents: 'Ababyeyi b’umubatizo',
    sponsor: 'Umwishingizi',
    spouse: 'Uwo bashakanye',
    witnesses: 'Abahamya',
    deathDate: 'Itariki yitabiye Imana',
    burial: 'Aho yashyinguwe',
    number: "Nimero y'icyemezo",
    issued: 'Bitanzwe ku wa',
    signature: 'Umukono wa Pasiteri',
    seal: "Kashe ya paruwasi",
  },
};

const fmt = (d?: Date | string | null) => {
  if (!d) return '';
  const date = new Date(d);
  return isNaN(date.getTime()) ? '' : date.toISOString().slice(0, 10).split('-').reverse().join('/');
};

export function renderCertificate(s: Sacrament, lang: CertificateLang): Promise<Buffer> {
  const L = LABELS[lang] ?? LABELS.fr;
  return new Promise((resolve, reject) => {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const PDFDocument = require('pdfkit');
    const doc = new PDFDocument({ size: 'A4', margin: 60 });
    const chunks: Buffer[] = [];
    doc.on('data', (c: Buffer) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    doc.rect(30, 30, doc.page.width - 60, doc.page.height - 60).lineWidth(2).strokeColor('#0b5d3b').stroke();
    doc.fillColor('#0b5d3b').font('Helvetica-Bold').fontSize(18).text(L.church, { align: 'center' });
    if (s.parish?.name) doc.fillColor('#333').font('Helvetica').fontSize(12).text(`${L.parish}: ${s.parish.name}`, { align: 'center' });
    doc.moveDown(2);
    doc.fillColor('#111').font('Helvetica-Bold').fontSize(22).text(L.title[s.type], { align: 'center' });
    doc.moveDown(1.5);
    doc.font('Helvetica').fontSize(12).text(L.certify);
    doc.moveDown();

    const rows: [string, string | undefined][] = [
      [L.name, s.memberName],
      [L.date, fmt(s.date)],
      [L.place, s.location || s.parish?.name],
      [L.officiant, [s.clergyRank, s.clergyName].filter(Boolean).join(' ')],
    ];
    if (s.type === SacramentType.BAPTISM) rows.push([L.father, s.fatherName], [L.mother, s.motherName], [L.godparents, s.godparentNames]);
    if (s.type === SacramentType.CONFIRMATION) rows.push([L.sponsor, s.sponsorName]);
    if (s.type === SacramentType.MARRIAGE) rows.push([L.spouse, s.spouseName], [L.witnesses, s.witnessNames]);
    if (s.type === SacramentType.FUNERAL) rows.push([L.deathDate, fmt(s.deathDate)], [L.burial, s.burialPlace]);

    for (const [label, value] of rows) {
      if (!value) continue;
      doc.font('Helvetica-Bold').text(`${label}: `, { continued: true }).font('Helvetica').text(value);
      doc.moveDown(0.4);
    }

    doc.moveDown(2);
    doc.fontSize(10).text(`${L.number}: ${s.certificateNumber}`);
    doc.text(`${L.issued}: ${fmt(new Date())}`);

    const y = doc.page.height - 170;
    doc.fontSize(11).text(L.signature, 70, y).text('______________________', 70, y + 40);
    doc.text(L.seal, doc.page.width - 230, y);
    doc.end();
  });
}
