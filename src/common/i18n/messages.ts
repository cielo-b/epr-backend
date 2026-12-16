import { Tri } from './lang';

/** en: the text as thrown in the code (used to recognise it); say: how it reads to a person in English. */
export type Msg = Tri & { say?: string };

/**
 * Every message the API can show a person, in English (as thrown in the code), French and Kinyarwanda.
 * {name} marks a value filled in at run time; words in it are translated through VALUES/CHURCH.
 * scripts/check-i18n.js fails the build if a thrown message is missing here.
 */
export const MESSAGES: Msg[] = [
  // ── Sign-in and accounts
  { en: 'Invalid credentials', say: 'The email or password is incorrect.', fr: 'E-mail ou mot de passe incorrect.', rw: 'Imeri cyangwa ijambo ry’ibanga si byo.' },
  { en: 'Not authenticated', say: 'Please sign in.', fr: 'Veuillez vous connecter.', rw: 'Banza winjire muri sisitemu.' },
  { en: 'Unauthorized', say: 'Please sign in.', fr: 'Veuillez vous connecter.', rw: 'Banza winjire muri sisitemu.' },
  { en: 'Session expired, please sign in again', say: 'Your session has ended. Please sign in again.', fr: 'Votre session a expiré. Veuillez vous reconnecter.', rw: 'Igihe cyawe cyarangiye. Ongera winjire.' },
  { en: 'Invalid or expired token', say: 'This link no longer works. Ask for a new one.', fr: 'Ce lien n’est plus valable. Demandez-en un nouveau.', rw: 'Uyu muyoboro ntukiri gukora. Saba undi mushya.' },
  { en: 'Invalid or missing super admin creation key', say: 'The setup key is wrong or missing.', fr: 'La clé d’installation est incorrecte ou manquante.', rw: 'Urufunguzo rwo gutangiza si rwo cyangwa ntirwatanzwe.' },
  { en: 'Setup has already been completed', say: 'Setup is already complete.', fr: 'L’installation est déjà terminée.', rw: 'Gutangiza sisitemu byararangiye.' },
  { en: 'A Superadmin already exists', say: 'A system administrator already exists.', fr: 'Un administrateur système existe déjà.', rw: 'Umuyobozi mukuru wa sisitemu asanzwe ahari.' },
  { en: 'Current password is incorrect', say: 'Your current password is incorrect.', fr: 'Le mot de passe actuel est incorrect.', rw: 'Ijambo ry’ibanga risanzwe si ryo.' },
  { en: 'The new password must be different', say: 'The new password must be different from the old one.', fr: 'Le nouveau mot de passe doit être différent de l’ancien.', rw: 'Ijambo ry’ibanga rishya rigomba gutandukana n’irya mbere.' },
  { en: 'User with this email already exists', say: 'An account already exists with this email.', fr: 'Un compte existe déjà avec cet e-mail.', rw: 'Iyi meyili isanzwe ifite konti.' },
  { en: 'User not found', say: 'User not found.', fr: 'Utilisateur introuvable.', rw: 'Uyu ukoresha sisitemu ntabonetse.' },

  // ── Permissions and scope
  { en: 'Your role cannot do this', say: 'Your role does not allow this.', fr: 'Votre rôle ne vous permet pas de faire cela.', rw: 'Inshingano zawe ntizikwemerera gukora ibi.' },
  { en: 'You are not allowed to {action} {resource}', say: 'You are not allowed to {action} {resource}.', fr: 'Vous n’êtes pas autorisé à {action} {resource}.', rw: 'Ntiwemerewe {action} {resource}.' },
  { en: 'Forbidden resource', say: 'You do not have access to this.', fr: 'Vous n’avez pas accès à cette fonction.', rw: 'Ntiwemerewe gukoresha iki gice.' },
  { en: 'Forbidden', say: 'You do not have access to this.', fr: 'Vous n’avez pas accès à cette fonction.', rw: 'Ntiwemerewe gukoresha iki gice.' },
  { en: 'This {what} is outside your part of the church', say: 'This {what} is outside your part of the church.', fr: 'Cet élément ({what}) ne relève pas de votre ressort.', rw: 'Ibi ({what}) ntibiri mu gice cy’itorero ushinzwe.' },
  { en: 'You can only manage users in your own part of the church', say: 'You can only manage users in your own part of the church.', fr: 'Vous ne pouvez gérer que les utilisateurs de votre ressort.', rw: 'Ushobora gucunga gusa abakoresha bo mu gice ushinzwe.' },
  { en: 'You cannot give a role above your own level', say: 'You cannot give a role above your own.', fr: 'Vous ne pouvez pas attribuer un rôle supérieur au vôtre.', rw: 'Ntushobora guha umuntu inshingano ziri hejuru y’izawe.' },
  { en: 'You cannot change a user above your own level', say: 'You cannot change a user above your own level.', fr: 'Vous ne pouvez pas modifier un utilisateur de niveau supérieur au vôtre.', rw: 'Ntushobora guhindura umuntu uri ku rwego ruri hejuru y’urwawe.' },
  { en: 'You cannot delete a user above your own level', say: 'You cannot delete a user above your own level.', fr: 'Vous ne pouvez pas supprimer un utilisateur de niveau supérieur au vôtre.', rw: 'Ntushobora gusiba umuntu uri ku rwego ruri hejuru y’urwawe.' },
  { en: 'You cannot delete your own account', say: 'You cannot delete your own account.', fr: 'Vous ne pouvez pas supprimer votre propre compte.', rw: 'Ntushobora gusiba konti yawe bwite.' },
  { en: 'You cannot change your own role or deactivate yourself', say: 'You cannot change your own role or deactivate your own account.', fr: 'Vous ne pouvez ni changer votre propre rôle ni désactiver votre compte.', rw: 'Ntushobora guhindura inshingano zawe cyangwa guhagarika konti yawe.' },
  { en: 'You cannot change the system administrator', say: 'The system administrator account cannot be changed.', fr: 'Le compte de l’administrateur système ne peut pas être modifié.', rw: 'Konti y’umuyobozi mukuru wa sisitemu ntishobora guhindurwa.' },
  { en: 'Cannot promote to system administrator', say: 'No one can be made system administrator.', fr: 'Personne ne peut être promu administrateur système.', rw: 'Nta muntu ushobora kugirwa umuyobozi mukuru wa sisitemu.' },
  { en: 'Cannot delete the system administrator', say: 'The system administrator account cannot be deleted.', fr: 'Le compte de l’administrateur système ne peut pas être supprimé.', rw: 'Konti y’umuyobozi mukuru wa sisitemu ntishobora gusibwa.' },
  { en: 'The system administrator account cannot be created here', say: 'The system administrator account is not created here.', fr: 'Le compte de l’administrateur système ne se crée pas ici.', rw: 'Konti y’umuyobozi mukuru wa sisitemu ntikorerwa hano.' },
  { en: 'Only the system administrator can grant individual permissions', say: 'Only the system administrator can give individual permissions.', fr: 'Seul l’administrateur système peut accorder des autorisations individuelles.', rw: 'Umuyobozi mukuru wa sisitemu wenyine ni we ushobora gutanga uburenganzira bwihariye.' },
  { en: 'Only the system administrator can assign custom roles', say: 'Only the system administrator can give custom roles.', fr: 'Seul l’administrateur système peut attribuer des rôles personnalisés.', rw: 'Umuyobozi mukuru wa sisitemu wenyine ni we ushobora gutanga inshingano zihariye.' },
  { en: 'Role not found', say: 'Role not found.', fr: 'Rôle introuvable.', rw: 'Izo nshingano ntizabonetse.' },

  // ── Church structure
  { en: 'Presbytery not found', say: 'Presbytery not found.', fr: 'Presbytère introuvable.', rw: 'Ururembo ntirwabonetse.' },
  { en: 'Presbytery with ID {id} not found', say: 'Presbytery not found.', fr: 'Presbytère introuvable.', rw: 'Ururembo ntirwabonetse.' },
  { en: 'A presbytery with this name already exists', say: 'A presbytery already has this name.', fr: 'Un presbytère porte déjà ce nom.', rw: 'Hari ururembo rusanzwe rwitwa iri zina.' },
  { en: 'Move or delete this presbytery’s parishes first', say: 'Move or delete this presbytery’s parishes first.', fr: 'Déplacez ou supprimez d’abord les paroisses de ce presbytère.', rw: 'Banza wimure cyangwa usibe paruwasi z’uru rurembo.' },
  { en: 'Unknown presbytery', say: 'This presbytery does not exist.', fr: 'Ce presbytère n’existe pas.', rw: 'Uru rurembo ntirubaho.' },
  { en: 'Parish not found', say: 'Parish not found.', fr: 'Paroisse introuvable.', rw: 'Paruwasi ntiyabonetse.' },
  { en: 'Parish with ID {id} not found', say: 'Parish not found.', fr: 'Paroisse introuvable.', rw: 'Paruwasi ntiyabonetse.' },
  { en: 'Parish with code {code} not found', say: 'No parish has the code {code}.', fr: 'Aucune paroisse n’a le code {code}.', rw: 'Nta paruwasi ifite kode {code}.' },
  { en: 'Parish code already exists', say: 'This parish code is already in use.', fr: 'Ce code de paroisse est déjà utilisé.', rw: 'Iyi kode ya paruwasi isanzwe ikoreshwa.' },
  { en: 'Unknown parish', say: 'This parish does not exist.', fr: 'Cette paroisse n’existe pas.', rw: 'Iyi paruwasi ntibaho.' },
  { en: 'parishId is required', say: 'Choose the parish.', fr: 'Choisissez la paroisse.', rw: 'Hitamo paruwasi.' },
  { en: 'This parish still has members; transfer them first', say: 'This parish still has members. Transfer them first.', fr: 'Cette paroisse compte encore des membres ; transférez-les d’abord.', rw: 'Iyi paruwasi iracyafite abakirisitu; banza ubimure.' },
  { en: 'This parish still has communities; move or delete them first', say: 'This parish still has communities. Move or delete them first.', fr: 'Cette paroisse a encore des communautés ; déplacez-les ou supprimez-les d’abord.', rw: 'Iyi paruwasi iracyafite amatorero y’ibanze; banza uyimure cyangwa uyasibe.' },
  { en: 'Community with ID {id} not found', say: 'Community not found.', fr: 'Communauté introuvable.', rw: 'Itorero ry’ibanze ntiryabonetse.' },
  { en: 'Community with code {code} not found', say: 'No community has the code {code}.', fr: 'Aucune communauté n’a le code {code}.', rw: 'Nta torero ry’ibanze rifite kode {code}.' },
  { en: 'Community code already exists', say: 'This community code is already in use.', fr: 'Ce code de communauté est déjà utilisé.', rw: 'Iyi kode y’itorero ry’ibanze isanzwe ikoreshwa.' },
  { en: 'Unknown community', say: 'This community does not exist.', fr: 'Cette communauté n’existe pas.', rw: 'Iri torero ry’ibanze ntiribaho.' },
  { en: 'The community does not belong to that parish', say: 'This community is not part of the chosen parish.', fr: 'Cette communauté n’appartient pas à la paroisse choisie.', rw: 'Iri torero ry’ibanze ntiri muri paruwasi wahisemo.' },
  { en: 'This community still has members; move them first', say: 'This community still has members. Move them first.', fr: 'Cette communauté compte encore des membres ; déplacez-les d’abord.', rw: 'Iri torero ry’ibanze riracyafite abakirisitu; banza ubimure.' },

  // ── Members
  { en: 'Member not found', say: 'Member not found.', fr: 'Membre introuvable.', rw: 'Umukirisitu ntiyabonetse.' },
  { en: 'Member with ID {id} not found', say: 'Member not found.', fr: 'Membre introuvable.', rw: 'Umukirisitu ntiyabonetse.' },
  { en: 'Member with membership number {number} not found', say: 'No member has the number {number}.', fr: 'Aucun membre n’a le numéro {number}.', rw: 'Nta mukirisitu ufite nimero {number}.' },
  { en: 'Membership number already exists', say: 'This member number is already in use.', fr: 'Ce numéro de membre est déjà attribué.', rw: 'Iyi nimero y’umukirisitu isanzwe ifitwe n’undi.' },
  { en: 'Unknown member', say: 'This member does not exist.', fr: 'Ce membre n’existe pas.', rw: 'Uyu mukirisitu ntabaho.' },
  { en: 'Use the transfer action to move a member to another parish', say: 'To move a member to another parish, use Transfer.', fr: 'Pour changer un membre de paroisse, utilisez « Transférer ».', rw: 'Kugira ngo wimure umukirisitu ajye muri indi paruwasi, koresha « Kwimura ».' },
  { en: 'Transfers are done by the parish', say: 'Transfers are done by the parish.', fr: 'Les transferts se font au niveau de la paroisse.', rw: 'Kwimura abakirisitu bikorwa na paruwasi.' },
  { en: 'The member is already in this parish', say: 'The member is already in this parish.', fr: 'Ce membre appartient déjà à cette paroisse.', rw: 'Uyu mukirisitu asanzwe ari muri iyi paruwasi.' },

  // ── Clergy
  { en: 'Clergy with ID {id} not found', say: 'Minister not found.', fr: 'Ministre du culte introuvable.', rw: 'Umukozi w’Imana ntiyabonetse.' },
  { en: 'Clergy with number {number} not found', say: 'No minister has the number {number}.', fr: 'Aucun ministre n’a le matricule {number}.', rw: 'Nta mukozi w’Imana ufite nimero {number}.' },
  { en: 'Clergy number already exists', say: 'This minister number is already in use.', fr: 'Ce matricule est déjà attribué.', rw: 'Iyi nimero isanzwe ifitwe n’undi mukozi w’Imana.' },
  { en: 'Unknown clergy', say: 'This minister does not exist.', fr: 'Ce ministre du culte n’existe pas.', rw: 'Uyu mukozi w’Imana ntabaho.' },

  // ── Sacraments
  { en: 'Sacrament with ID {id} not found', say: 'Record not found.', fr: 'Acte sacramentel introuvable.', rw: 'Isakaramentu ntiryabonetse.' },
  { en: 'Sacrament with certificate number {number} not found', say: 'No record has the certificate number {number}.', fr: 'Aucun acte ne porte le numéro de certificat {number}.', rw: 'Nta sakaramentu rifite icyemezo nimero {number}.' },
  { en: 'Certificate number already exists', say: 'This certificate number is already in use.', fr: 'Ce numéro de certificat est déjà utilisé.', rw: 'Iyi nimero y’icyemezo isanzwe ikoreshwa.' },
  { en: 'Give a memberId or the person’s name', say: 'Choose a member or write the person’s name.', fr: 'Choisissez un membre ou saisissez le nom de la personne.', rw: 'Hitamo umukirisitu cyangwa wandike izina ry’uwo muntu.' },

  // ── Contributions and expenses
  { en: 'Contribution with ID {id} not found', say: 'Contribution not found.', fr: 'Contribution introuvable.', rw: 'Ituro ntiryabonetse.' },
  { en: 'Contribution with receipt number {number} not found', say: 'No contribution has the receipt number {number}.', fr: 'Aucune contribution ne correspond au reçu {number}.', rw: 'Nta turo rihuye n’inyemezabwishyu {number}.' },
  { en: 'Receipt number already exists', say: 'This receipt number is already in use.', fr: 'Ce numéro de reçu est déjà utilisé.', rw: 'Iyi nimero y’inyemezabwishyu isanzwe ikoreshwa.' },
  { en: 'Expense with ID {id} not found', say: 'Expense not found.', fr: 'Dépense introuvable.', rw: 'Ikoreshwa ry’amafaranga ntiryabonetse.' },
  { en: 'Voucher number already exists', say: 'This voucher number is already in use.', fr: 'Ce numéro de pièce de caisse est déjà utilisé.', rw: 'Iyi nimero y’urupapuro rwo gusohora amafaranga isanzwe ikoreshwa.' },
  { en: 'Cannot approve an expense that is {status}', say: 'This expense cannot be approved: it is {status}.', fr: 'Impossible d’approuver une dépense déjà {status}.', rw: 'Ntushobora kwemeza ikoreshwa ry’amafaranga {status}.' },
  { en: 'Cannot reject an expense that is {status}', say: 'This expense cannot be rejected: it is {status}.', fr: 'Impossible de refuser une dépense déjà {status}.', rw: 'Ntushobora kwanga ikoreshwa ry’amafaranga {status}.' },
  { en: 'You cannot approve an expense you requested', say: 'You cannot approve an expense you requested yourself.', fr: 'Vous ne pouvez pas approuver une dépense que vous avez vous-même demandée.', rw: 'Ntushobora kwemeza amafaranga wowe ubwawe wasabye.' },
  { en: 'Only pending or rejected expenses can be edited', say: 'Only pending or rejected expenses can be changed.', fr: 'Seules les dépenses en attente ou refusées peuvent être modifiées.', rw: 'Hahindurwa gusa ibyasabwe bitaremezwa cyangwa byanzwe.' },
  { en: 'Only approved expenses can be paid', say: 'An expense must be approved before it is paid.', fr: 'Seules les dépenses approuvées peuvent être payées.', rw: 'Hishyurwa gusa ibyemejwe.' },
  { en: 'Approved or paid expenses are kept for the audit trail', say: 'Approved or paid expenses cannot be deleted; they are kept as a record.', fr: 'Les dépenses approuvées ou payées sont conservées pour l’audit.', rw: 'Ibyemejwe cyangwa byishyuwe bibikwa kugira ngo bigenzurwe.' },
  { en: 'Receipts must be PDF, JPEG or PNG', say: 'The receipt must be a PDF, JPEG or PNG file.', fr: 'Le justificatif doit être un fichier PDF, JPEG ou PNG.', rw: 'Inyemezabwishyu igomba kuba dosiye ya PDF, JPEG cyangwa PNG.' },
  { en: 'No receipt attached', say: 'No receipt is attached.', fr: 'Aucun justificatif n’est joint.', rw: 'Nta nyemezabwishyu yometseho.' },
  { en: 'Receipt file missing', say: 'The receipt file cannot be found.', fr: 'Le fichier du justificatif est introuvable.', rw: 'Dosiye y’inyemezabwishyu ntiyabonetse.' },
  { en: 'Invalid year or month', say: 'The year or month is not valid.', fr: 'Année ou mois invalide.', rw: 'Umwaka cyangwa ukwezi si byo.' },

  // ── Events
  { en: 'Event with ID {id} not found', say: 'Event not found.', fr: 'Activité introuvable.', rw: 'Igikorwa ntikibonetse.' },
  { en: 'The event ends before it starts', say: 'The event ends before it starts.', fr: 'La date de fin précède la date de début.', rw: 'Itariki irangiriraho iri mbere y’itariki itangiriraho.' },
  { en: 'Invalid month', say: 'The month is not valid.', fr: 'Mois invalide.', rw: 'Ukwezi si ko.' },

  // ── Settings
  { en: 'Setting with key {key} not found', say: 'Setting not found.', fr: 'Paramètre « {key} » introuvable.', rw: 'Igenamiterere « {key} » ntiryabonetse.' },
  { en: 'Invalid setting key: {key}', say: 'This setting does not exist.', fr: 'Nom de paramètre invalide : {key}', rw: 'Izina ry’igenamiterere si ryo: {key}' },
  { en: 'Setting {key} is too long', say: 'This setting’s value is too long.', fr: 'La valeur du paramètre {key} est trop longue.', rw: 'Agaciro k’igenamiterere {key} karaburebure cyane.' },
  { en: 'Send between 1 and 100 settings', say: 'Save between 1 and 100 settings at a time.', fr: 'Envoyez entre 1 et 100 paramètres.', rw: 'Ohereza igenamiterere riri hagati ya 1 na 100.' },

  // ── Files, import and export
  { en: 'No file uploaded', say: 'No file was sent.', fr: 'Aucun fichier n’a été joint.', rw: 'Nta dosiye yometseho.' },
  { en: 'No image uploaded', say: 'No image was sent.', fr: 'Aucune image n’a été jointe.', rw: 'Nta foto yometseho.' },
  { en: 'Only JPEG, PNG or WebP images', say: 'The image must be a JPEG, PNG or WebP file.', fr: 'Seules les images JPEG, PNG ou WebP sont acceptées.', rw: 'Hemerwa gusa amafoto ya JPEG, PNG cyangwa WebP.' },
  { en: 'File type not allowed', say: 'This type of file is not accepted.', fr: 'Ce type de fichier n’est pas accepté.', rw: 'Ubu bwoko bwa dosiye ntibwemewe.' },
  { en: 'File too large', say: 'The file is too large.', fr: 'Le fichier est trop volumineux.', rw: 'Dosiye ni nini cyane.' },
  { en: 'Unexpected field', say: 'The file was sent in the wrong field.', fr: 'Le fichier n’a pas été envoyé correctement.', rw: 'Dosiye ntiyoherejwe neza.' },
  { en: 'Upload an .xlsx file', say: 'Choose an Excel (.xlsx) file.', fr: 'Importez un fichier Excel (.xlsx).', rw: 'Ohereza dosiye ya Excel (.xlsx).' },
  { en: 'The file is not a valid .xlsx workbook', say: 'The file is not a valid Excel (.xlsx) file.', fr: 'Ce fichier n’est pas un classeur Excel (.xlsx) valide.', rw: 'Iyi dosiye si Excel (.xlsx) nyayo.' },
  { en: 'The workbook has no sheet', say: 'The Excel file is empty.', fr: 'Le classeur ne contient aucune feuille.', rw: 'Iyi dosiye ya Excel nta rupapuro irimo.' },
  { en: 'The file has no data rows', say: 'The file has no rows to import.', fr: 'Le fichier ne contient aucune ligne de données.', rw: 'Iyi dosiye nta makuru irimo.' },
  { en: 'At most {max} rows per file', say: 'A file can have at most {max} rows.', fr: 'Au maximum {max} lignes par fichier.', rw: 'Dosiye imwe ntirenze imirongo {max}.' },
  { en: 'Unknown module: {module}', say: 'This list cannot be exported or imported.', fr: 'Section inconnue : {module}', rw: 'Igice kitazwi: {module}' },
  { en: 'Format must be pdf or excel', say: 'Choose PDF or Excel.', fr: 'Le format doit être PDF ou Excel.', rw: 'Imiterere igomba kuba PDF cyangwa Excel.' },

  // ── Chat
  { en: 'Conversation not found', say: 'Conversation not found.', fr: 'Conversation introuvable.', rw: 'Ikiganiro ntikibonetse.' },
  { en: 'Message not found', say: 'Message not found.', fr: 'Message introuvable.', rw: 'Ubutumwa ntibubonetse.' },
  // ── Sub-parishes and local churches
  { en: 'Choose the parish this sub-parish depends on', say: 'Choose the parish this sub-parish depends on.', fr: 'Choisissez la paroisse dont dépend cette sous-paroisse.', rw: 'Hitamo paruwasi iyi paruwasi ishamikiyeho.' },
  { en: 'A sub-parish cannot depend on itself', say: 'A sub-parish cannot depend on itself.', fr: 'Une sous-paroisse ne peut pas dépendre d’elle-même.', rw: 'Paruwasi ishamikiye ntishobora kwishamikiraho ubwayo.' },
  { en: 'The mother parish must be a full parish of the same presbytery', say: 'The mother parish must be a full parish of the same presbytery.', fr: 'La paroisse mère doit être une paroisse à part entière du même presbytère.', rw: 'Paruwasi nkuru igomba kuba paruwasi yuzuye yo mu rurembo rumwe.' },
  { en: 'Only the presbytery or the Synod can change this', say: 'Only the presbytery or the Synod can change this.', fr: 'Seul le presbytère ou le Synode peut modifier ceci.', rw: 'Ururembo cyangwa Sinodi ni bo bonyine bashobora guhindura ibi.' },
  { en: 'This parish has sub-parishes, so it cannot become one', say: 'This parish has sub-parishes of its own, so it cannot become a sub-parish.', fr: 'Cette paroisse a ses propres sous-paroisses : elle ne peut pas en devenir une.', rw: 'Iyi paruwasi ifite paruwasi ziyishamikiyeho, ntishobora kuba ishamikiye.' },
  { en: 'This parish still has sub-parishes; attach them to another parish first', say: 'This parish still has sub-parishes. Attach them to another parish first.', fr: 'Cette paroisse a encore des sous-paroisses. Rattachez-les d’abord à une autre paroisse.', rw: 'Iyi paruwasi iracyafite paruwasi ziyishamikiyeho. Banza uzishamikire ku yindi paruwasi.' },
  { en: 'Local church not found', say: 'This local church does not exist or is outside your part of the church.', fr: 'Cette église locale n’existe pas ou ne relève pas de votre ressort.', rw: 'Uru rusengero ntirubaho cyangwa ntiruri mu gice cyawe.' },
  { en: 'Move this local church’s communities before moving it to another parish', say: 'Move this local church’s communities first, then move it to another parish.', fr: 'Déplacez d’abord les communautés de cette église locale, puis l’église elle-même.', rw: 'Banza wimure amatorero y’ibanze y’uru rusengero mbere yo kurwimurira muri indi paruwasi.' },
  { en: 'This local church still has communities; attach them elsewhere first', say: 'This local church still has communities. Attach them elsewhere first.', fr: 'Cette église locale a encore des communautés. Rattachez-les ailleurs d’abord.', rw: 'Uru rusengero ruracyafite amatorero y’ibanze. Banza uyashyire ahandi.' },
  { en: 'The local church must belong to the same parish', say: 'Choose a local church of the community’s own parish.', fr: 'Choisissez une église locale de la paroisse de la communauté.', rw: 'Hitamo urusengero rwo muri paruwasi y’itorero ry’ibanze.' },
  // ── Member self-service
  { en: 'No member record is linked to your account', say: 'Your account is not linked to a member record yet. Ask your parish to link it.', fr: 'Votre compte n’est pas encore lié à une fiche de membre. Demandez à votre paroisse de le lier.', rw: 'Konti yawe ntirahuzwa n’amakuru yawe nk’umukristo. Saba paruwasi yawe kuyihuza.' },
  { en: 'Choose a valid year', say: 'Choose a valid year.', fr: 'Choisissez une année valide.', rw: 'Hitamo umwaka wemewe.' },
  { en: 'Add the member’s email address first; the invitation is sent there', say: 'Add the member’s email address first. The invitation to sign in is sent there.', fr: 'Ajoutez d’abord l’adresse e-mail du membre : l’invitation y est envoyée.', rw: 'Banza ushyiremo imeri y’umukristo: ubutumire bwo kwinjira bwoherezwa kuri yo.' },
  { en: 'This member already has a sign-in', say: 'This member already has a sign-in.', fr: 'Ce membre a déjà un accès.', rw: 'Uyu mukristo asanzwe afite konti yo kwinjira.' },
  // ── Leaders as accounts
  { en: 'Choose an active account from this presbytery', say: 'Choose an active account from this presbytery, in your part of the church.', fr: 'Choisissez un compte actif de ce presbytère, dans votre ressort.', rw: 'Hitamo konti ikora yo muri uru rurembo, mu gice cyawe.' },
  { en: 'Enter a valid phone number', say: 'Enter a valid phone number, for example +250 788 123 456.', fr: 'Saisissez un numéro de téléphone valide, par ex. +250 788 123 456.', rw: 'Andika nimero ya telefoni yemewe, urugero +250 788 123 456.' },
  // ── Reports and documents
  { en: 'Choose a valid period', say: 'Choose a valid period: a start date before the end date.', fr: 'Choisissez une période valide : une date de début avant la date de fin.', rw: 'Hitamo igihe cyemewe: itariki itangira ibanziriza iyo kurangiza.' },
  { en: 'Contribution not found', say: 'This gift does not exist or is outside your part of the church.', fr: 'Ce don n’existe pas ou ne relève pas de votre ressort.', rw: 'Iri turo ntiribaho cyangwa ntiriri mu gice cyawe.' },
  // ── Document drive
  { en: 'File not found', say: 'This file or folder does not exist, or it is not shared with you.', fr: 'Ce fichier ou dossier n’existe pas, ou il n’est pas partagé avec vous.', rw: 'Iyi dosiye cyangwa ububiko ntibibaho, cyangwa ntibwagusangijwe.' },
  { en: 'This type of file cannot be stored', say: 'This type of file cannot be stored. Use PDF, Word, Excel, PowerPoint, pictures, audio, video or ZIP.', fr: 'Ce type de fichier ne peut pas être conservé. Utilisez PDF, Word, Excel, PowerPoint, images, audio, vidéo ou ZIP.', rw: 'Ubu bwoko bwa dosiye ntibushobora kubikwa. Koresha PDF, Word, Excel, PowerPoint, amafoto, amajwi, amashusho cyangwa ZIP.' },
  { en: 'Choose a file to upload', say: 'Choose a file to upload.', fr: 'Choisissez un fichier à téléverser.', rw: 'Hitamo dosiye wohereza.' },
  { en: 'This is not a folder', say: 'This is not a folder.', fr: 'Ce n’est pas un dossier.', rw: 'Iki si ububiko.' },
  { en: 'This drive is full', say: 'This drive is full. Delete files you no longer need, or ask the administrator for more space.', fr: 'Cet espace est plein. Supprimez des fichiers inutiles ou demandez plus d’espace à l’administrateur.', rw: 'Ububiko bwuzuye. Siba dosiye utagikeneye, cyangwa usabe umuyobozi wa sisitemu umwanya wiyongera.' },
  { en: 'This is not a file', say: 'This is not a file.', fr: 'Ce n’est pas un fichier.', rw: 'Iki si dosiye.' },
  { en: 'Choose a folder of the same drive', say: 'Choose a folder of the same drive.', fr: 'Choisissez un dossier du même espace.', rw: 'Hitamo ububiko bwo mu bubiko bumwe.' },
  { en: 'A folder cannot go inside itself', say: 'A folder cannot go inside itself.', fr: 'Un dossier ne peut pas être placé dans lui-même.', rw: 'Ububiko ntibushobora kujya muri bwo ubwabwo.' },
  { en: 'Only the owner can do this', say: 'Only the owner can do this.', fr: 'Seul le propriétaire peut faire ceci.', rw: 'Nyirabyo wenyine ni we ushobora gukora ibi.' },
  { en: 'You can only view this item', say: 'You can only view this item.', fr: 'Vous pouvez seulement consulter cet élément.', rw: 'Ushobora kureba gusa.' },
  { en: 'Choose an active account', say: 'Choose an active account.', fr: 'Choisissez un compte actif.', rw: 'Hitamo konti ikora.' },
  { en: 'This is already yours', say: 'This is already yours.', fr: 'Ceci vous appartient déjà.', rw: 'Ibi bisanzwe ari ibyawe.' },
  { en: 'You can share only with your own part of the church', say: 'You can share only with your own presbytery, parish or community, or those in your part of the church.', fr: 'Vous ne pouvez partager qu’avec votre presbytère, paroisse ou communauté, ou ceux de votre ressort.', rw: 'Ushobora gusangiza gusa ururembo, paruwasi cyangwa itorero ry’ibanze ubarizwamo, cyangwa ibiri mu gice cyawe.' },
  { en: 'Names cannot contain slashes', say: 'Names cannot contain slashes.', fr: 'Les noms ne peuvent pas contenir de barre oblique.', rw: 'Amazina ntashobora kugira akarongo kahengamye.' },
  // ── Website
  { en: 'Website entry not found', say: 'This website item no longer exists.', fr: 'Cet élément du site n’existe plus.', rw: 'Iki gice cy’urubuga ntikikibaho.' },
  { en: 'Give a title in at least one language', say: 'Give a title in at least one language.', fr: 'Donnez un titre dans au moins une langue.', rw: 'Andika umutwe nibura mu rurimi rumwe.' },
  { en: 'This page was already imported', say: 'This page was already imported.', fr: 'Cette page a déjà été importée.', rw: 'Uru rupapuro rwari rwarinjijwe.' },
  { en: 'Page not found', say: 'This page does not exist.', fr: 'Cette page n’existe pas.', rw: 'Uru rupapuro ntirubaho.' },
  { en: 'Use an uploaded picture or an https address', say: 'Use a picture you uploaded, or an address that starts with https://.', fr: 'Utilisez une image téléversée ou une adresse qui commence par https://.', rw: 'Koresha ifoto washyizeho cyangwa aderesi itangirwa na https://.' },
  { en: 'Enter a web address that starts with https://', say: 'Enter a web address that starts with https://.', fr: 'Saisissez une adresse web qui commence par https://.', rw: 'Andika aderesi y’urubuga itangirwa na https://.' },
  { en: 'Enter a valid email address', say: 'Enter a valid email address.', fr: 'Saisissez une adresse e-mail valide.', rw: 'Andika imeri yuzuye neza.' },
  { en: 'Only JPEG, PNG, WebP or PDF files', say: 'Only JPEG, PNG, WebP or PDF files can be uploaded.', fr: 'Seuls les fichiers JPEG, PNG, WebP ou PDF sont acceptés.', rw: 'Hemewe amadosiye ya JPEG, PNG, WebP cyangwa PDF gusa.' },
  { en: 'Choose a file', say: 'Choose a file to upload.', fr: 'Choisissez un fichier à téléverser.', rw: 'Hitamo idosiye yo gushyiraho.' },
  { en: 'You can only edit your own messages', say: 'You can only change your own messages.', fr: 'Vous ne pouvez modifier que vos propres messages.', rw: 'Ushobora guhindura ubutumwa bwawe gusa.' },
  { en: 'You can only delete your own messages', say: 'You can only delete your own messages.', fr: 'Vous ne pouvez supprimer que vos propres messages.', rw: 'Ushobora gusiba ubutumwa bwawe gusa.' },
  { en: 'Invalid conversation', say: 'This conversation is not valid.', fr: 'Conversation invalide.', rw: 'Ikiganiro si cyo.' },
  { en: 'Empty message', say: 'The message is empty.', fr: 'Le message est vide.', rw: 'Ubutumwa nta cyo burimo.' },
  { en: 'Invalid attachment', say: 'This attachment is not valid.', fr: 'Pièce jointe invalide.', rw: 'Umugereka si wo.' },
  { en: 'Too many participants', say: 'Too many people in this conversation.', fr: 'Trop de participants.', rw: 'Abitabiriye ni benshi cyane.' },
  { en: 'Nothing to update', say: 'Nothing was changed.', fr: 'Aucune modification à enregistrer.', rw: 'Nta cyahinduwe.' },

  // ── Confirmations (successful replies)
  { en: 'Key is valid.', say: 'The key is valid.', fr: 'La clé est valide.', rw: 'Urufunguzo ni rwo.' },
  { en: 'If this email exists, a password reset link has been sent.', say: 'If an account exists for this email, a link to choose a new password has been sent.', fr: 'Si un compte existe pour cet e-mail, un lien de réinitialisation vient d’être envoyé.', rw: 'Niba iyi meyili ifite konti, yoherejweho umuyoboro wo guhindura ijambo ry’ibanga.' },
  { en: 'Password set successfully', say: 'Password saved.', fr: 'Votre mot de passe est enregistré. Vous pouvez vous connecter.', rw: 'Ijambo ry’ibanga ryawe ryabitswe. Ubu ushobora kwinjira.' },
  { en: 'Password changed', say: 'Password changed.', fr: 'Mot de passe modifié. Veuillez vous reconnecter.', rw: 'Ijambo ry’ibanga ryahinduwe. Ongera winjire.' },
  { en: 'Permission deleted successfully', say: 'Permission removed.', fr: 'Autorisation retirée.', rw: 'Uburenganzira bwakuweho.' },
  { en: 'All user permissions deleted successfully', say: 'All of this user’s extra permissions were removed.', fr: 'Toutes les autorisations individuelles de cet utilisateur ont été retirées.', rw: 'Uburenganzira bwihariye bwose bw’uyu muntu bwakuweho.' },
  { en: 'User deleted successfully', say: 'User deleted.', fr: 'Utilisateur supprimé.', rw: 'Ukoresha sisitemu yasibwe.' },
  { en: 'Unsubscribed successfully', say: 'Notifications turned off on this device.', fr: 'Notifications désactivées sur cet appareil.', rw: 'Imenyesha ryahagaritswe kuri iki gikoresho.' },
  { en: 'Test notification sent', say: 'Test notification sent.', fr: 'Notification de test envoyée.', rw: 'Ubutumwa bw’igerageza bwoherejwe.' },
  { en: 'Marked as read', say: 'Marked as read.', fr: 'Marqué comme lu.', rw: 'Byashyizwe mu byasomwe.' },
  { en: 'All marked as read', say: 'All marked as read.', fr: 'Tout est marqué comme lu.', rw: 'Byose byashyizwe mu byasomwe.' },

  // ── General
  { en: 'Too Many Requests', say: 'Too many attempts. Wait a moment and try again.', fr: 'Trop de tentatives. Patientez quelques minutes puis réessayez.', rw: 'Wagerageje inshuro nyinshi. Tegereza iminota mike wongere ugerageze.' },
  { en: 'ThrottlerException: Too Many Requests', say: 'Too many attempts. Wait a moment and try again.', fr: 'Trop de tentatives. Patientez quelques minutes puis réessayez.', rw: 'Wagerageje inshuro nyinshi. Tegereza iminota mike wongere ugerageze.' },
  { en: 'Validation failed (uuid is expected)', say: 'The link or reference is not valid.', fr: 'Identifiant invalide.', rw: 'Nimero iranga si yo.' },
  { en: 'Validation failed (numeric string is expected)', say: 'A number was expected.', fr: 'Un nombre est attendu.', rw: 'Hakenewe umubare.' },
  { en: 'Internal server error', say: 'Something went wrong on the server. Please try again.', fr: 'Une erreur s’est produite sur le serveur. Réessayez ; si cela persiste, contactez l’administrateur.', rw: 'Habaye ikibazo kuri seriveri. Ongera ugerageze; nibikomeza, menyesha umuyobozi wa sisitemu.' },
  { en: 'Bad Request', say: 'The request is not valid.', fr: 'La demande est invalide.', rw: 'Icyo wasabye ntigikwiye.' },
  { en: 'Not Found', say: 'Not found.', fr: 'Introuvable.', rw: 'Ntibibonetse.' },
  { en: 'Cannot {method} {path}', say: 'This address does not exist.', fr: 'Cette adresse n’existe pas.', rw: 'Iyi aderesi ntibaho.' },
];

/** class-validator messages: {field} is replaced by the field's translated name. */
export const VALIDATION: Msg[] = [
  { en: 'property {field} should not exist', say: '“{field}” is not accepted here.', fr: 'Le champ « {field} » n’est pas accepté.', rw: 'Umwanya « {field} » ntiwemewe.' },
  { en: 'each value in {field} must be a UUID', say: 'Each item in “{field}” must be chosen from the list.', fr: '« {field} » contient un identifiant invalide.', rw: '« {field} » irimo nimero iranga itari yo.' },
  { en: 'each value in {field} must be a string', say: 'Each item in “{field}” must be text.', fr: '« {field} » doit contenir du texte.', rw: '« {field} » igomba kuba irimo inyandiko.' },
  { en: '{field} should not be empty', say: 'Fill in “{field}”.', fr: '« {field} » est obligatoire.', rw: '« {field} » ni ngombwa.' },
  { en: '{field} must be a string', say: '“{field}” must be text.', fr: '« {field} » doit être un texte.', rw: '« {field} » igomba kuba inyandiko.' },
  { en: '{field} must be an email', say: '“{field}” must be a valid email address.', fr: '« {field} » doit être une adresse e-mail valide.', rw: '« {field} » igomba kuba aderesi ya imeri nyayo.' },
  { en: '{field} must be a UUID', say: 'Choose “{field}” from the list.', fr: 'Choisissez une valeur valide pour « {field} ».', rw: 'Hitamo agaciro nyako kuri « {field} ».' },
  { en: '{field} must be one of the following values: {values}', say: 'Choose a value from the list for “{field}”.', fr: 'Choisissez une valeur de la liste pour « {field} ».', rw: 'Hitamo agaciro kari ku rutonde kuri « {field} ».' },
  { en: '{field} must be a valid ISO 8601 date string', say: '“{field}” must be a valid date.', fr: '« {field} » doit être une date valide.', rw: '« {field} » igomba kuba itariki nyayo.' },
  { en: '{field} must be a number conforming to the specified constraints', say: '“{field}” must be a number.', fr: '« {field} » doit être un nombre (2 décimales au plus).', rw: '« {field} » igomba kuba umubare (imibare ibiri nyuma y’akadomo, ntirenze).' },
  { en: '{field} must be a positive number', say: '“{field}” must be greater than zero.', fr: '« {field} » doit être supérieur à zéro.', rw: '« {field} » igomba kurenza zeru.' },
  { en: '{field} must be a boolean value', say: '“{field}” must be yes or no.', fr: '« {field} » doit être oui ou non.', rw: '« {field} » igomba kuba yego cyangwa oya.' },
  { en: '{field} must be an integer number', say: '“{field}” must be a whole number.', fr: '« {field} » doit être un nombre entier.', rw: '« {field} » igomba kuba umubare wuzuye.' },
  { en: '{field} must not be less than {n}', say: '“{field}” must be at least {n}.', fr: '« {field} » doit être au moins {n}.', rw: '« {field} » ntigomba kujya munsi ya {n}.' },
  { en: '{field} must not be greater than {n}', say: '“{field}” must be at most {n}.', fr: '« {field} » ne doit pas dépasser {n}.', rw: '« {field} » ntigomba kurenza {n}.' },
  { en: '{field} must be longer than or equal to {n} characters', say: '“{field}” must have at least {n} characters.', fr: '« {field} » doit contenir au moins {n} caractères.', rw: '« {field} » igomba kugira nibura inyuguti {n}.' },
  { en: '{field} must be shorter than or equal to {n} characters', say: '“{field}” must have at most {n} characters.', fr: '« {field} » ne doit pas dépasser {n} caractères.', rw: '« {field} » ntigomba kurenza inyuguti {n}.' },
  { en: '{field} must be an array', say: '“{field}” must be a list.', fr: '« {field} » doit être une liste.', rw: '« {field} » igomba kuba urutonde.' },
  { en: '{field} must be an object', say: '“{field}” is not in the right form.', fr: '« {field} » est mal formé.', rw: '« {field} » ntiyanditse neza.' },
  { en: '{field} must match {pattern} regular expression', say: '“{field}” is not in the right form.', fr: '« {field} » n’a pas le bon format.', rw: '« {field} » ntiyanditse uko bikwiye.' },
  { en: 'nested property {field} must be either object or array', say: '“{field}” is not in the right form.', fr: '« {field} » est mal formé.', rw: '« {field} » ntiyanditse neza.' },
];
