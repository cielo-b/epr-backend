import { Tri } from './lang';

/** Emails. Written to read naturally in each language, not word for word. */
export const EMAIL = {
  hello: { en: 'Hello {name},', fr: 'Bonjour {name},', rw: 'Muraho {name},' } as Tri,
  linkFallback: {
    en: 'If the button does not work, copy this link into your browser:',
    fr: 'Si le bouton ne fonctionne pas, copiez ce lien dans votre navigateur :',
    rw: 'Niba buto idakora, koporora uyu muyoboro uwushyire muri mushakisha yawe:',
  } as Tri,
  openSystem: { en: 'Open EPR', fr: 'Ouvrir EPR', rw: 'Fungura EPR' } as Tri,
  invitation: {
    subject: { en: 'Your EPR account is ready', fr: 'Votre compte EPR est prêt', rw: 'Konti yawe ya EPR yateguwe' } as Tri,
    heading: { en: 'You have been given access to the EPR system', fr: 'Un accès au système de l’EPR vous a été ouvert', rw: 'Wahawe uburenganzira bwo gukoresha sisitemu ya EPR' } as Tri,
    body: {
      en: 'An account has been created for you. Choose your password to start using the system.',
      fr: 'Un compte a été créé à votre nom. Choisissez votre mot de passe pour commencer à utiliser le système.',
      rw: 'Wafunguriwe konti. Hitamo ijambo ry’ibanga kugira ngo utangire gukoresha sisitemu.',
    } as Tri,
    button: { en: 'Choose my password', fr: 'Choisir mon mot de passe', rw: 'Hitamo ijambo ry’ibanga' } as Tri,
    expiry: { en: 'This link is valid for 3 days.', fr: 'Ce lien est valable 3 jours.', rw: 'Uyu muyoboro uzakora mu minsi 3.' } as Tri,
  },
  reset: {
    subject: { en: 'Reset your EPR password', fr: 'Réinitialisation de votre mot de passe EPR', rw: 'Guhindura ijambo ry’ibanga rya EPR' } as Tri,
    heading: { en: 'Reset your password', fr: 'Réinitialiser votre mot de passe', rw: 'Hindura ijambo ry’ibanga' } as Tri,
    body: {
      en: 'We received a request to reset your password. Use the button below to choose a new one. The link is valid for one hour.',
      fr: 'Nous avons reçu une demande de réinitialisation de votre mot de passe. Utilisez le bouton ci-dessous pour en choisir un nouveau. Le lien est valable une heure.',
      rw: 'Twakiriye ubusabe bwo guhindura ijambo ry’ibanga ryawe. Kanda buto iri hepfo uhitemo irindi rishya. Uyu muyoboro uzakora mu isaha imwe.',
    } as Tri,
    button: { en: 'Choose a new password', fr: 'Choisir un nouveau mot de passe', rw: 'Hitamo ijambo ry’ibanga rishya' } as Tri,
    ignore: {
      en: 'If you did not ask for this, ignore this email: your password stays the same.',
      fr: 'Si vous n’êtes pas à l’origine de cette demande, ignorez ce message : votre mot de passe reste inchangé.',
      rw: 'Niba atari wowe wabisabye, wirengagize iyi meyili: ijambo ry’ibanga ryawe ntirihinduka.',
    } as Tri,
  },
  emailChanged: {
    subject: { en: 'The email address of your EPR account was changed', fr: 'L’adresse e-mail de votre compte EPR a été modifiée', rw: 'Imeyili ya konti yawe ya EPR yahinduwe' } as Tri,
    heading: { en: 'Your sign-in email was changed', fr: 'Votre adresse de connexion a été modifiée', rw: 'Imeyili winjiriraho yahinduwe' } as Tri,
    body: {
      en: '{actor} changed the email address of your EPR account to {email}. From now on you sign in with that address, and password reset links go there.',
      fr: '{actor} a remplacé l’adresse e-mail de votre compte EPR par {email}. Vous vous connectez désormais avec cette adresse, et les liens de réinitialisation du mot de passe y sont envoyés.',
      rw: '{actor} yahinduye imeyili ya konti yawe ya EPR ayigira {email}. Guhera ubu winjira ukoresheje iyo meyili, kandi imiyoboro yo guhindura ijambo ry’ibanga ni yo yoherezwaho.',
    } as Tri,
    warn: {
      en: 'If you did not expect this, contact the General Secretariat or your system administrator straight away.',
      fr: 'Si vous ne vous y attendiez pas, contactez immédiatement le Secrétariat général ou l’administrateur du système.',
      rw: 'Niba utari ubyiteze, hamagara ako kanya Ubunyamabanga Bukuru cyangwa ushinzwe sisitemu.',
    } as Tri,
  },
  footer: {
    address: { en: 'Head office: Kigali, Rwanda', fr: 'Siège : Kigali, Rwanda', rw: 'Icyicaro gikuru: Kigali, mu Rwanda' } as Tri,
    automated: {
      en: 'This message was sent automatically by the EPR management system. Please do not reply.',
      fr: 'Ce message a été envoyé automatiquement par le système de gestion de l’EPR. Merci de ne pas y répondre.',
      rw: 'Ubu butumwa bwoherejwe na sisitemu y’imicungire ya EPR. Ntukabusubize.',
    } as Tri,
  },
};

/** In-app, push and email notifications. */
export const NOTIFY = {
  newMessageTitle: { en: 'New message', fr: 'Nouveau message', rw: 'Ubutumwa bushya' } as Tri,
  newMessageBody: { en: '{name} sent you a message', fr: '{name} vous a envoyé un message', rw: '{name} akoherereje ubutumwa' } as Tri,
  testTitle: { en: 'Test notification', fr: 'Notification de test', rw: 'Ubutumwa bw’igerageza' } as Tri,
  testBody: {
    en: 'If you can see this, notifications are working on this device.',
    fr: 'Si vous voyez ce message, les notifications fonctionnent sur cet appareil.',
    rw: 'Niba ubona ubu butumwa, imenyesha rirakora kuri iki gikoresho.',
  } as Tri,
  testSent: { en: 'Test notification sent', fr: 'Notification de test envoyée', rw: 'Ubutumwa bw’igerageza bwoherejwe' } as Tri,
};

/** Spreadsheet and PDF exports. */
export const EXPORT = {
  generated: { en: 'Generated on {date} (UTC)', fr: 'Généré le {date} (UTC)', rw: 'Byakozwe ku wa {date} (UTC)' } as Tri,
  records: { en: '{count} records', fr: '{count} enregistrements', rw: 'Inyandiko {count}' } as Tri,
  page: { en: 'Page {n} of {total}', fr: 'Page {n} sur {total}', rw: 'Urupapuro {n} kuri {total}' } as Tri,
  none: { en: 'No records.', fr: 'Aucun enregistrement.', rw: 'Nta nyandiko ihari.' } as Tri,
  readme: [
    { en: 'Columns marked * must be filled in. You may keep or remove the * in the heading.', fr: 'Les colonnes marquées * sont obligatoires. Vous pouvez garder ou retirer le * dans l’en-tête.', rw: 'Inkingi ziriho * zigomba kuzuzwa. Ushobora kugumana cyangwa gukuraho * mu mutwe w’inkingi.' } as Tri,
    { en: 'Write dates as YYYY-MM-DD, for example 2024-03-15.', fr: 'Écrivez les dates sous la forme AAAA-MM-JJ, par exemple 2024-03-15.', rw: 'Andika amatariki uko bikurikira: UMWAKA-UKWEZI-UMUNSI, urugero 2024-03-15.' } as Tri,
    { en: 'Use the codes listed on this sheet for choices (for example sex: male or female).', fr: 'Pour les choix, utilisez les codes indiqués sur cette feuille (par exemple sexe : male ou female).', rw: 'Ku byo guhitamo, koresha kode ziri kuri uru rupapuro (urugero igitsina: male cyangwa female).' } as Tri,
    { en: 'Do not change the column headings: they are read by the system.', fr: 'Ne modifiez pas les en-têtes de colonnes : le système les lit tels quels.', rw: 'Ntuhindure imitwe y’inkingi: sisitemu iyisoma uko yanditse.' } as Tri,
    { en: 'At most {max} rows per file.', fr: 'Au maximum {max} lignes par fichier.', rw: 'Dosiye imwe ntirenze imirongo {max}.' } as Tri,
  ],
  readmeSheet: { en: 'Instructions', fr: 'Instructions', rw: 'Amabwiriza' } as Tri,
  modules: {
    members: { en: 'Members', fr: 'Membres', rw: 'Abakirisitu' },
    clergy: { en: 'Clergy', fr: 'Clergé', rw: 'Abakozi b’Imana' },
    expenses: { en: 'Expenses', fr: 'Dépenses', rw: 'Ibyakoreshejwe' },
    contributions: { en: 'Offerings and contributions', fr: 'Offrandes et contributions', rw: 'Amaturo n’imisanzu' },
    sacraments: { en: 'Sacraments register', fr: 'Registre des sacrements', rw: 'Igitabo cy’amasakaramentu' },
    presbyteries: { en: 'Presbyteries', fr: 'Presbytères', rw: 'Indembo' },
    parishes: { en: 'Parishes', fr: 'Paroisses', rw: 'Paruwasi' },
  } as Record<string, Tri>,
  /** Column headings for export columns that are not plain form fields. */
  columns: {
    'parish.name': { en: 'Parish', fr: 'Paroisse', rw: 'Paruwasi' },
    'community.name': { en: 'Community', fr: 'Communauté', rw: 'Itorero ry’ibanze' },
    'presbytery.name': { en: 'Presbytery', fr: 'Presbytère', rw: 'Ururembo' },
    requestedByName: { en: 'Requested by', fr: 'Demandé par', rw: 'Uwasabye' },
    approvedByName: { en: 'Approved by', fr: 'Approuvé par', rw: 'Uwemeje' },
    collectorName: { en: 'Received by', fr: 'Reçu par', rw: 'Uwakiriye' },
  } as Record<string, Tri>,
};
