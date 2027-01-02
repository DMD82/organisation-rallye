// Aide : lit l'état réel de l'édition et guide. N'écrit jamais rien.
requireAuth();
renderTopbar('aide.html');
const $ = id => document.getElementById(id);
const s = (n, m) => n + ' ' + m + (n > 1 ? 's' : '');
const lire = async (a, p) => { try { const r = await (a.startsWith('direction.') || a.startsWith('etab.') ? apiPost : apiGet)(a, p); return r.success ? r.data : null; } catch (e) { return null; } };
let D = {};
const avant = j => { if (!D.date) return ''; const d = new Date(D.date + 'T12:00:00'); d.setDate(d.getDate() - j); return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }); };

// Chaque étape : titre, échéance, état() -> [ 'ok' | 'non' | 'voir', phrase, manque ? ], pourquoi, comment, lien
const ETAPES = [
  { t: "Régler l'édition : date, thème, lieu, écusson", quand: () => 'En septembre', lien: ['generale.html', 'Ouvrir Générale'],
    etat: () => { const e = D.edition; if (!e) return ['non', 'Aucune édition active']; const m = [!e.date_evenement && 'la date', !e.theme && 'le thème', !e.lieu && 'le lieu', !e.logo_url && "l'adresse de l'écusson"].filter(Boolean); return m.length ? (m.length === 1 && !e.logo_url ? ['voir', "Tout est réglé, sauf l'adresse de l'écusson. Sans elle, les sites utilisent celui fourni avec les pages"] : ['non', 'Il manque ' + m.join(', ')]) : ['ok', e.annee + ', ' + new Date(D.date + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })]; },
    pourquoi: 'Tous les sites reprennent ces informations : page publique, PC, Notation.',
    comment: ["Dans Générale, créez l'édition de l'année et activez-la.", "Remplissez la date, le thème et le lieu.", "Ouvrez ensuite Changer d'année et choisissez « Mettre à jour l'affichage » pour que les changements s'affichent partout."] },
  { t: 'Confirmer les partenaires et leurs ateliers', quand: () => 'Avant le ' + avant(60), lien: ['partenaires.html', 'Ouvrir Partenaires'],
    etat: () => { if (!D.partenaires) return ['voir', 'État non lu']; const L = D.partenaires, n = x => L.filter(p => p.statut === x).length; return n('sollicite') ? ['non', s(n('sollicite'), 'réponse') + ' à confirmer, ' + s(n('confirme'), 'confirmé')] : n('confirme') < 30 ? ['non', s(n('confirme'), 'confirmé') + ', ' + n('a_solliciter') + ' à solliciter'] : ['ok', s(n('confirme'), 'partenaire') + ' prêts']; },
    pourquoi: 'Seuls les ateliers des partenaires confirmés reçoivent un numéro.',
    comment: ['Ouvrez le dossier « Réponses à confirmer » : ce sont les partenaires qui ont rempli le formulaire.', 'Relisez la fiche, puis cliquez sur Confirmer.', 'Pour ceux qui n\'ont pas répondu, le suivi propose une relance. Notez-la pour ne pas relancer deux fois.', 'Demandez à chacun son barème sur 10. Le comportement sur 5 est noté à part.'] },
  { t: 'Reprendre les inscriptions des établissements', quand: () => "Jusqu'au " + avant(48), lien: ['envoi-notation.html', 'Ouvrir Envoi Notation'],
    etat: () => !D.envoi ? ['voir', 'État non lu'] : D.envoi.etablissements ? ['ok', s(D.envoi.etablissements, 'établissement') + ', ' + D.envoi.prevues + ' équipes prévues'] : ['non', "Aucun établissement repris du formulaire"],
    pourquoi: "Les inscriptions arrivent par le formulaire Google. Cette étape les recopie dans Organisation.",
    comment: ['Dans Envoi Notation, partie 1, cliquez sur « Voir ce qui sera fait » : la liste s\'affiche, rien n\'est écrit.', 'Vérifiez les établissements qui ont répondu plusieurs fois.', 'Cliquez sur « Reprendre les inscriptions ». Recommencez à chaque nouvelle série : ceux déjà présents ne changent pas.'] },
  { t: 'Créer et nommer les équipes', quand: () => 'Avant le ' + avant(32), lien: ['participants.html', 'Ouvrir Participants'],
    etat: () => { if (!D.envoi) return ['voir', 'État non lu']; const e = D.envoi; if (!e.equipes) return ['non', 'Aucune équipe créée']; if (e.equipes < e.prevues) return ['non', e.equipes + ' équipes créées sur ' + e.prevues + ' prévues']; const p = (D.equipes || []).filter(x => /nom à venir/.test(x.nom_equipe)).length; return p ? ['voir', s(p, 'équipe') + ' sans vrai nom'] : ['ok', s(e.equipes, 'équipe')]; },
    pourquoi: 'Le nom et l\'établissement servent au guichet : le chef d\'équipe peut les donner s\'il a oublié son numéro.',
    comment: ['Dans Envoi Notation, « Créer les équipes prévues » les ajoute avec un nom provisoire.', 'Dans Participants, remplacez les noms quand les professeurs les envoient. Cochez les Classes de Défense.', 'Enregistrez en bas du tableau.'] },
  { t: 'Numéroter les équipes et les ateliers', quand: () => 'Avant le ' + avant(21), lien: ['envoi-notation.html', 'Ouvrir Envoi Notation'],
    etat: () => { const e = D.envoi; if (!e) return ['voir', 'État non lu']; if (!e.equipes || !e.ateliers) return ['non', 'Il faut d\'abord des équipes et des ateliers']; const a = e.equipes - e.equipesNum, b = e.ateliers - e.ateliersNum; return a || b ? ['non', a + ' équipes et ' + b + ' ateliers sans numéro'] : ['ok', 'Tout est numéroté']; },
    pourquoi: 'Un numéro donné ne change plus jamais. Il est imprimé sur les étiquettes, le livret et le plan.',
    comment: ['Attendez que la liste soit presque définitive.', 'Regardez l\'aperçu, puis numérotez. Les équipes d\'un même établissement se suivent, les Classes de Défense visent 41 à 80.', 'Une équipe ajoutée plus tard prend un numéro libre.'] },
  { t: 'Saisir le fil rouge du jour : 30 questions', quand: () => 'Avant le ' + avant(19), lien: ['contenu-pedagogique.html', 'Ouvrir Contenu pédagogique'],
    etat: () => D.questions === null ? ['voir', 'État non lu'] : D.questions.length === 30 ? ['ok', '30 questions'] : ['non', s(D.questions.length, 'question') + ' sur 30'],
    pourquoi: "Tant que rien n'est envoyé, le PC montre les questions de l'année précédente.",
    comment: ['Créez 5 feuillets de 6 questions, avec la bonne réponse de chacune.', 'Elles partent ensuite vers le PC avec « Envoyer le fil rouge », dans Envoi Notation.'] },
  { t: 'Envoyer vers la Notation', quand: () => 'Avant le ' + avant(14), lien: ['direction.html', 'Ouvrir Direction'],
    etat: () => { const e = D.envoi; if (!e) return ['voir', 'État non lu']; if (!e.pret) return ['non', 'La notation est encore sur ' + e.notation]; const m = [['equipes', 'les équipes'], ['ateliers', 'les ateliers'], ['filrouge', 'le fil rouge']].filter(([k]) => { const b = e.blocs[k]; return !b.pareils || b.ajouts.length || b.modifs.length; }).map(x => x[1]); return m.length ? ['non', 'À envoyer : ' + m.join(', ')] : ['ok', 'La Notation est à jour']; },
    pourquoi: 'Le PC et la page Notation lisent le classeur Notation, pas Organisation.',
    comment: ['Direction, page Envoyer vers la Notation : envoyez les équipes, les ateliers, puis le fil rouge.', 'Après chaque changement dans Organisation, renvoyez : seules les différences partent.', "L'envoi des équipes se ferme dès la première équipe pointée. Le jour J, on corrige au PC."] },
  { t: 'Donner les barèmes des ateliers', quand: () => 'Avant le ' + avant(10), lien: ['direction.html', 'Ouvrir Direction'],
    etat: () => { const L = D.direction && D.direction.ateliers; if (!L) return ['voir', 'État non lu']; if (!L.length) return ['non', "Aucun atelier dans la Notation"]; if (D.direction.reglages.codes_at !== 'oui') return ['ok', 'Aucun code demandé aux partenaires, barème sur 10 par défaut']; const n = L.filter(a => !a.code).length; return n ? ['non', s(n, 'atelier') + ' sans code'] : ['ok', s(L.length, 'code') + ' prêts']; },
    pourquoi: 'Le partenaire choisit son atelier dans la liste et note, sans code. Toute personne qui a l\'adresse peut donc noter : gardez les envois bloqués hors du Rallye et des essais.',
    comment: ['Dans Direction, page Ateliers, ouvrez chaque atelier qui a un barème particulier : ajoutez un critère, ou choisissez un temps au chronomètre. Sans rien faire, la note est sur 10.', '« Imprimer les cartons » prépare une étiquette par atelier, à glisser dans l\'enveloppe du partenaire.'] },
  { t: 'Régler le téléphone du PC', quand: () => 'Avant le ' + avant(7), lien: ['direction.html', 'Ouvrir Direction'],
    etat: () => !D.direction ? ['voir', 'État non lu'] : D.direction.reglages.telephone ? ['ok', D.direction.reglages.telephone] : ['non', 'Aucun numéro'],
    pourquoi: 'Il s\'affiche derrière le bouton « Appeler » des partenaires.', comment: ['Direction, page Envois et pages. Mettez un téléphone du PC, pas un numéro personnel : la page est publique.'] },
  { t: 'Créer les codes des postes du PC', quand: () => 'Avant le ' + avant(7), lien: ['direction.html', 'Ouvrir Direction'],
    etat: () => ['voir', 'À vérifier dans Direction, page Postes du PC'],
    pourquoi: 'Chaque code ouvre un poste et seulement ses pages : Accueil, Fil rouge, Bonus et malus, Speaker, Logistique, Médias, Récompenses, Cérémonie, Écran, Responsable.',
    comment: ['Direction, page Postes du PC : « Créer les codes manquants ».', 'Écrivez les prénoms et noms de chaque poste. Chacun choisira le sien en entrant : il signe les bonus, les arrivées et les réponses.', 'Choisissez, si besoin, les pages que chaque poste ouvre.', 'Donnez à chacun son code et l\'adresse rallye.dmd82.fr/PC. Un code changé ferme aussitôt l\'ancien.'] },
  { t: 'Envoyer leur lien aux établissements', quand: () => 'Vers le ' + avant(21), lien: ['direction.html', 'Ouvrir Direction'],
    etat: () => { const L = D.etab && D.etab.liste; if (!L) return ['voir', 'État non lu']; if (!L.length) return ['non', 'Aucun établissement']; const sans = L.filter(l => !l.jeton).length, v = L.filter(l => l.verifie).length; return sans ? ['non', s(sans, 'lien') + ' à créer'] : v < L.length ? ['voir', v + ' établissements ont vérifié sur ' + L.length] : ['ok', 'Tous ont vérifié']; },
    pourquoi: 'Le professeur corrige lui-même le nom et l\'effectif de ses équipes, jusqu\'à la veille à 18h00. Vous ne recopiez rien.',
    comment: ['Numérotez d\'abord les équipes : le professeur voit ses numéros.', 'Direction, page Liens des établissements : « Créer les liens », puis « Copier le message » ou « Écrire ». Rien ne part tout seul.', 'Une Classe de Défense, une équipe en plus ou en moins attendent votre accord, sur la même page.', 'Après l\'heure limite, vous pouvez rouvrir pour un seul établissement.'] },
  { t: 'Placer les ateliers sur le plan', quand: () => 'Avant le ' + avant(10), lien: ['direction.html', 'Ouvrir Direction'],
    etat: () => ['voir', 'À vérifier dans Direction, page Plan du site'],
    pourquoi: 'Chaque partenaire voit son stand en surbrillance sur son téléphone. Le PC s\'en sert pour orienter.',
    comment: ['Direction, page Plan du site : touchez un atelier dans « À placer », puis « Déplacer », puis l\'endroit sur le plan.', 'Toucher un atelier déjà placé échange les deux.', 'Après un changement, « Prévenir les ateliers déplacés » prépare le message.'] },
  { t: 'Préparer autorités, déroulé et remise des prix', quand: () => 'Avant le ' + avant(5), lien: ['direction.html', 'Ouvrir Direction'],
    etat: () => ['voir', 'À relire dans Direction'],
    pourquoi: 'Le speaker, les récompenses et l\'accueil travaillent avec ces listes.',
    comment: ['Autorités : « Reprendre d\'Organisation », puis cochez les hautes autorités. Leur arrivée affichera une alerte chez vous.', 'Déroulé et alertes : vérifiez les heures. Les alertes se décalent avec elles.', 'Speaker : ajoutez les intervenants et les ateliers à présenter.', 'Remise des prix : choisissez qui remet chaque prix. Les lauréats se remplissent avec le classement. Rien ne part avant « Transmettre ».'] },
  { t: "Ouvrir l'édition", quand: () => 'Avant l\'essai, vers le ' + avant(7), lien: null,
    etat: () => !D.direction ? ['voir', 'État non lu'] : D.direction.classement.length ? ['ok', 'Le calcul tourne'] : ['voir', "À vérifier : aucun classement calculé pour l'instant"],
    pourquoi: "Après une édition, le calcul est figé pour protéger les anciens résultats. Il faut le rouvrir.",
    comment: ["Dans Direction, page Démarrer et arrêter, cliquez sur « Ouvrir l'édition ». « Démarrer le Rallye » l'ouvre aussi.", 'Le même réglage reste dans le classeur Notation, menu Édition.', 'Le classement se remplit après les premières notes.'] },
  { t: 'Faire un essai complet', quand: () => 'Vers le ' + avant(5), lien: ['direction.html', 'Ouvrir Direction'],
    etat: () => !D.direction ? ['voir', 'État non lu'] : ['voir', D.direction.notes.total ? s(D.direction.notes.total, 'note') + ' dans la Notation. Si c\'est un essai, pensez à remettre à zéro' : 'À faire avec deux téléphones'],
    pourquoi: 'C\'est le seul moyen de voir un oubli avant le jour J.',
    comment: ['Dans Direction, page Démarrer et arrêter, cliquez sur « Démarrer le Rallye ». À la fin de l\'essai, « Arrêter le Rallye ». Recommencez le matin du Rallye.', 'Sur un téléphone, ouvrez rallye.dmd82.fr, choisissez un atelier, confirmez, notez trois équipes.', 'Coupez le réseau, notez encore, remettez le réseau : la note doit partir seule.', 'Depuis Direction, envoyez un message, fermez puis rouvrez l\'envoi des notes.', 'Au PC : pointez une équipe, saisissez un fil rouge, donnez un bonus.', 'Vérifiez le classement. Puis Direction, Relancer un traitement, « Ranger les notes d\'essai ».'] },
  { t: 'Le jour J', quand: () => avant(0), lien: ['direction.html', 'Ouvrir Direction'], etat: () => ['voir', 'À relire la veille'],
    pourquoi: 'L\'ordre des gestes, pour ne rien oublier.',
    comment: ['Accueil des partenaires : donnez le chevalet et vérifiez que la page Notation s\'ouvre sur leur téléphone.', 'Accueil des équipes : le chef d\'équipe dit son numéro, ou le nom de son équipe et son établissement. Le guichet affiche son premier atelier.', 'Pendant les ateliers : gardez Direction ouverte. Regardez les demandes et les ateliers sans note.', 'À la fin : fermez l\'envoi des notes, puis les corrections. Recalculez, vérifiez le classement, verrouillez-le, puis transmettez la liste au speaker et aux récompenses.'] },
  { t: 'Après le Rallye : bilan, archive, année suivante', quand: () => 'Dans le mois qui suit', lien: ['retex.html', 'Ouvrir RETEX et Bilan'], etat: () => ['voir', 'Après le Rallye'],
    pourquoi: 'Le bilan lit la Notation : il faut le faire avant de la vider.',
    comment: ['Dans RETEX et Bilan, choisissez l\'année et cliquez sur Importer. Complétez les points forts et les difficultés.', 'Dans Direction, page Démarrer et arrêter, « Figer les résultats ».', 'Dans Changer d\'année : archivez, créez la nouvelle édition, puis préparez l\'année suivante.'] }
];

const FAQ = [
  ['Un partenaire a choisi le mauvais atelier', "Sur son téléphone : « Changer », puis le bon atelier. Les notes déjà parties sous le mauvais numéro : il les supprime dans « Mes notes » avant de changer, ou vous les annulez dans Direction, Notes."],
  ['Des notes arrivent de quelqu\'un qui ne devrait pas noter', "Direction, Envois et pages, « Bloquer les envois », puis annulez ces notes dans Notes. Pour l'éviter : Codes et liens, « Demander un code par atelier »."],
  ['Si vous demandez un code : la page le refuse', "Vérifiez qu'il a choisi le bon numéro d'atelier. Après 30 essais ratés, l'atelier est bloqué 10 minutes."],
  ['Un partenaire n\'a pas de réseau', 'Il continue à noter. Les notes restent dans son téléphone et partent seules au retour du réseau. Il ne doit pas vider son navigateur ni changer de téléphone avant.'],
  ['Un partenaire n\'a pas de téléphone ou n\'est pas à l\'aise', "Un membre de l'équipe ouvre la page Notation, choisit cet atelier et saisit pour lui. Deux téléphones peuvent noter le même atelier."],
  ['Une note est fausse', "Le partenaire la corrige dans « Mes notes ». Sinon : Direction, Notes, « Corriger » ou « Annuler ». L'ancienne valeur reste visible."],
  ['Une équipe a été notée à la place d\'une autre', "Supprimez la note dans « Mes notes », puis notez la bonne équipe. Une note supprimée peut être rétablie."],
  ['Un partenaire arrive sans être prévu', "Direction, Ateliers, « Nouvel atelier ». Il peut noter tout de suite. Ajoutez-le ensuite dans Organisation pour garder sa trace."],
  ['Un partenaire ne vient pas', "Direction, Envois et pages, « Fermer seulement certains ateliers ». Aucune équipe n'y sera envoyée après la cérémonie."],
  ['Un établissement change ses équipes la veille', "Jusqu'à l'heure limite, le professeur corrige avec son lien. Ensuite, Direction, Équipes, « Modifier », ou le guichet du PC."],
  ['Une équipe a oublié son numéro', "Au guichet, cherchez le nom de l'équipe ou l'établissement."],
  ['Le classement est vide', "Direction, Démarrer et arrêter : l'édition doit être ouverte et le calcul automatique lancé. Sinon, Relancer un traitement, « Recalculer le classement »."],
  ['Le classement ne bouge plus', "Il suit le dernier calcul, pas chaque note. S'il reste bloqué : Direction, Relancer un traitement, « Recalculer le classement »."],
  ['Il faut arrêter toutes les notes', "Direction, « Bloquer les envois ». Le message que vous écrivez s'affiche chez tous les ateliers."],
  ['Il faut prévenir tout le monde d\'un danger', "Direction, Messages, niveau Urgent : plein écran sur les pages ouvertes. Une page fermée ne reçoit rien : doublez toujours par le micro et les équipes à pied."],
  ['Changer les poids du classement', "Direction, Poids du classement. La page montre l'effet sur les premières places avant d'enregistrer. Fixez-les avant le Rallye."],
  ['Valider les actions du Défi', "Direction, Défi Trinôme 82, ou l'administration du site du Défi : c'est la même liste. Valider ou refuser envoie un mail au professeur."],
  ['Une correction faite dans Direction disparaît après un envoi', "Le nom et l'effectif d'une équipe reviennent seuls dans Organisation. Pour un atelier, Direction vous prévient quand il faut aussi changer le nom dans Organisation."],
  ['Mettre Direction, le PC ou la Notation sur le téléphone', "iPhone : ouvrez la page dans Safari, Partager, « Sur l'écran d'accueil ». Android : dans Chrome, menu à trois points, « Installer l'application ». L'appli s'ouvre par son icône, avec les mêmes codes."],
  ['Être prévenu par un son', "Page Notifications, « Activer sur cet appareil ». Le son marche tant que l'appli reste ouverte, même derrière une autre. Fermée, ou téléphone verrouillé depuis longtemps, elle ne peut pas vous prévenir."],
  ['Un poste du PC a perdu son code, ou le code a circulé', "Direction, Postes du PC, « Changer ». L'ancien code ne marche plus."],
  ['Le speaker ne voit pas les prix', "C'est normal avant la transmission. Direction, Remise des prix, « Transmettre au speaker ». Les récompenses ont leur propre bouton."],
  ['La page du PC ne marche pas', "Le poste Responsable du PC ouvre Administration, puis les pages de secours. Elles lisent les mêmes classeurs."],
  ['Un lien d\'établissement a circulé', "Direction, Liens des établissements, « Remplacer son lien ». L'ancien ne marche plus."],
  ['Un nouveau responsable doit accéder à Organisation', "Ajoutez son adresse Google dans le classeur Organisation, onglet UTILISATEURS. Le rôle ADMIN permet de modifier dans Direction."],
  ['L\'opération « Préparer » s\'est arrêtée en route', "Relancez-la dans Changer d'année : elle reprend. L'archive ne risque rien."],
  ['Je dois copier le classeur Notation', "Ne le faites pas : la copie garde des boutons qui agissent sur les vrais formulaires. Utilisez l'archive de Changer d'année."]
];
const MOT = { ok: 'Fait', non: 'À faire', voir: 'À vérifier' };
function peindre() {
  const E = ETAPES.map((e, i) => ({ e, i, r: e.etat() })), auto = E.filter(x => x.i < 14 && ![9, 11, 12].includes(x.i)), faits = auto.filter(x => x.r[0] === 'ok').length, non = E.filter(x => x.r[0] === 'non');
  const j = D.date ? Math.ceil((new Date(D.date + 'T00:00:00') - Date.now()) / 864e5) : null;
  $('avance').innerHTML = '<p><strong>' + (j === null ? 'Aucune date réglée.' : j > 0 ? 'Rallye dans ' + s(j, 'jour') + '.' : j === 0 ? "C'est aujourd'hui." : 'Le Rallye est passé.') + '</strong> ' + faits + ' étapes faites sur ' + auto.length + '.</p><div class="ai-bar"><i style="width:' + faits / auto.length * 100 + '%"></i></div>';
  $('manque').hidden = false;
  $('manque').innerHTML = '<h3 style="margin-top:0">Ce qui manque aujourd\'hui</h3>' + (non.length ? '<ul class="ai-manque">' + non.map(x => '<li><span><strong>' + esc(x.e.t) + '</strong><br>' + esc(x.r[1]) + '. <span class="hint">' + esc(x.e.quand()) + '</span></span><button class="secondary" data-voir="' + x.i + '">Comment faire</button></li>').join('') + '</ul>' : '<p>Rien. Il reste les points à vérifier ci-dessous.</p>');
  const ouvert = [...document.querySelectorAll('.ai-et[open]')].map(x => x.id);
  $('etapes').innerHTML = E.map(({ e, i, r }) => '<details class="ai-et" id="et' + i + '"' + (ouvert.includes('et' + i) ? ' open' : '') + '><summary><b>' + (i + 1) + '</b><span><strong>' + esc(e.t) + '</strong><small>' + esc(r[1]) + '. ' + esc(e.quand()) + '.</small></span><span class="ai-tag ' + r[0] + '">' + MOT[r[0]] + '</span></summary><div class="ai-corps"><p>' + esc(e.pourquoi) + '</p><ol>' + e.comment.map(c => '<li>' + esc(c) + '</li>').join('') + '</ol>' + (e.lien ? '<a class="btn" href="' + e.lien[0] + '">' + esc(e.lien[1]) + '</a>' : '') + '</div></details>').join('');
}
function faq(q) {
  const net = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), m = net(q || '').split(/\s+/).filter(Boolean), L = FAQ.filter(f => m.every(x => net(f[0] + ' ' + f[1]).includes(x)));
  $('faq').innerHTML = L.map(f => '<details class="ai-et"><summary style="grid-template-columns:1fr"><strong>' + esc(f[0]) + '</strong></summary><div class="ai-corps" style="padding-left:0">' + esc(f[1]) + '</div></details>').join('') || '<p>Rien sur ce sujet. Essayez un autre mot.</p>';
}
document.addEventListener('click', ev => { const b = ev.target.closest('[data-voir]'); if (!b) return; const d = $('et' + b.dataset.voir); d.open = true; d.scrollIntoView({ block: 'start' }); });
$('cherche').addEventListener('input', ev => faq(ev.target.value));
faq('');
(async () => {
  D.edition = await lire('generale.editions.active');
  if (!D.edition) { D = { edition: null, questions: [] }; return peindre(); }
  const id = { edition_id: D.edition.id };
  D.date = String(D.edition.date_evenement || '').slice(0, 10);
  [D.partenaires, D.equipes, D.questions, D.envoi, D.direction, D.etab] = await Promise.all([lire('partenaires.list', id), lire('participants.equipes.list', id), lire('contenu.questions.list', id), lire('envoi.etat'), lire('direction.etat'), lire('etab.liste')]);
  peindre();
})();
