/**
 * suivi.js
 * Suivi et relance des partenaires (page Partenaires et Ateliers).
 * Dit chaque jour qui contacter, pourquoi, et prépare le mail. Rien ne part
 * tout seul : le mail s'ouvre dans la messagerie de la personne connectée.
 *
 * Historique gardé dans la colonne "relances" de PARTENARIATS, une ligne par
 * contact : "2027-01-08 | mail | Prénom Nom | note". Rappel choisi : colonne
 * "prochaine_relance" (AAAA-MM-JJ).
 *
 * Sens des statuts dans cet outil : "sollicite" = le partenaire a répondu (le
 * formulaire et l'espace partenaire posent ce statut), il reste à confirmer.
 * Un contact de notre part ne change donc jamais le statut.
 */
const Suivi = (function () {
  const DELAI = 14, DELAI_COURT = 7, SEUIL_COURT = 60;   // jours sans réponse avant de relancer ; délai court à partir de J-60
  const J_LIVRET = 32, J_PLAN = 14;                      // le livret part en impression, le plan est figé
  const ONGLETS = [['relancer', 'À relancer'], ['repondu', 'Réponses à confirmer'], ['contacter', 'À contacter'], ['attente', 'En attente de réponse'], ['pret', 'Complets'], ['decline', 'Déclinés']];
  // Ce qu'on demande au partenaire : clé(s) dans la fiche, libellé, échéance en J-n.
  const PIECES = [
    [['presentation_texte'], 'une courte présentation de votre structure, pour le livret', J_LIVRET, 'présentation'],
    [['descriptif_atelier'], "une courte description de votre atelier, pour le livret", J_LIVRET, "descriptif de l'atelier"],
    [['logo_url'], 'votre logo (PNG ou JPG de bonne qualité)', J_LIVRET, 'logo'],
    [['type_atelier'], "le type d'atelier (sportif, quiz, technique...)", J_LIVRET, "type d'atelier"],
    [['capacite_equipes'], "le nombre d'équipes accueillies en même temps (idéalement deux)", J_PLAN, "nombre d'équipes"],
    [['nb_tables', 'nb_chaises'], 'vos besoins en tables et en chaises', J_PLAN, 'tables et chaises']
  ];
  let liste = [], edition = {}, onglet = 'relancer', apres = () => {}, ouvrir = () => {}, auj = null, choisis = new Set();

  function n(tag, attrs) {
    const e = document.createElement(tag);
    Object.entries(attrs || {}).forEach(([k, v]) => {
      if (k === 'text') e.textContent = v;
      else if (k === 'class') e.className = v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else if (v !== false && v !== null && v !== undefined) e.setAttribute(k, v);
    });
    [].slice.call(arguments, 2).flat().forEach(c => { if (c !== null && c !== undefined) e.append(c); });
    return e;
  }
  const plein = v => v !== undefined && v !== null && String(v).trim() !== '';
  const jour = v => { if (/^\d{4}-\d{2}-\d{2}$/.test(String(v || ''))) return String(v); const d = new Date(v); return plein(v) && !isNaN(d) ? iso(d) : ''; };
  const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const plus = (j, k) => { const d = new Date(j + 'T12:00:00'); d.setDate(d.getDate() + k); return iso(d); };
  const ecart = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5);
  const clair = j => new Date(j + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
  const mail = p => { const m = String(p.contact_email || '').trim(); return /^[^\s@;,]+@[^\s@;,]+\.[^\s@;,]+$/.test(m) ? m : ''; };
  const cle = v => String(v || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const evenement = () => jour(edition.date_evenement);
  const reste = () => evenement() ? ecart(auj, evenement()) : null;

  function contacts(p) {
    return String(p.relances || '').split('\n').map(l => l.split('|').map(x => x.trim())).filter(c => /^\d{4}-\d{2}-\d{2}$/.test(c[0])).map(c => ({ j: c[0], par: c[1] || 'mail', qui: c[2] || '', note: c[3] || '' }));
  }
  const manque = p => PIECES.filter(x => !x[0].some(k => plein(p[k])));

  // Où en est ce partenaire, et faut-il agir aujourd'hui ?
  function etat(p) {
    const c = contacts(p), der = c.length ? c[c.length - 1] : null, m = manque(p), r = reste();
    const o = { p, c, der, m, sansMail: !mail(p), dossier: 'attente', urgence: 0, pourquoi: '' };
    const statut = p.statut || 'a_solliciter';
    if (statut === 'decline') { o.dossier = 'decline'; o.pourquoi = 'A décliné'; return o; }
    if (statut === 'confirme' && !m.length) { o.dossier = 'pret'; o.pourquoi = 'Confirmé, fiche complète'; return o; }
    if (statut === 'sollicite') {
      o.dossier = 'repondu';
      o.pourquoi = 'A répondu' + (jour(p.modifie_le) ? ', fiche mise à jour le ' + clair(jour(p.modifie_le)) : '') + (m.length ? '. Il manque : ' + m.map(x => x[3]).join(', ') : '. Fiche complète');
      return o;
    }
    const rappel = jour(p.prochaine_relance);
    const depuis = der ? ecart(der.j, auj) : null;
    const delai = r !== null && r <= SEUIL_COURT ? DELAI_COURT : DELAI;
    const du = rappel ? rappel <= auj : depuis === null || depuis >= delai;
    const quand = der ? (depuis === 0 ? "Contacté aujourd'hui" : 'Dernier contact il y a ' + depuis + (depuis > 1 ? ' jours' : ' jour')) : '';
    if (statut === 'a_solliciter' && !der) { o.dossier = 'contacter'; o.pourquoi = 'Aucun contact noté pour cette édition'; return o; }
    if (statut === 'confirme') {
      o.pourquoi = 'Confirmé. Il manque : ' + m.map(x => x[3]).join(', ') + (quand ? '. ' + quand : '');
      const limite = Math.max.apply(null, m.map(x => x[2]));
      if (r !== null && r <= limite + 14) o.urgence = 2;
    } else {
      o.pourquoi = 'Sans réponse' + (quand ? '. ' + quand : '. Aucune date de contact notée');
      if (c.length >= 3) { o.urgence = 1; o.pourquoi += '. Déjà ' + c.length + ' contacts : mieux vaut appeler'; }
    }
    if (rappel && rappel > auj) o.pourquoi += '. Rappel prévu le ' + clair(rappel);
    if (du) { o.dossier = 'relancer'; o.urgence += depuis === null ? 0 : Math.min(1, depuis / 60); }
    return o;
  }

  function doublons() {
    const vus = {}, paires = [];
    liste.forEach(p => {
      [['nom', cle(p.entite_nom)], ['adresse', mail(p).toLowerCase()]].forEach(([quoi, k]) => {
        if (!k) return;
        const id = quoi + ':' + k;
        if (vus[id] && !paires.some(x => x[0] === vus[id] && x[1] === p)) paires.push([vus[id], p, quoi]);
        else vus[id] = vus[id] || p;
      });
    });
    return paires;
  }

  /* ---------- Mail ---------- */
  function signature() { const u = typeof getUser === 'function' ? getUser() : null; return u && u.nom ? u.nom : ''; }
  function composer(ets) {
    const seul = ets.length === 1 ? ets[0] : null, an = edition.annee || '', j = evenement();
    const quand = j ? ', qui se tiendra le ' + new Date(j + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : '';
    const espace = 'https://organisation-rallye.dmd82.fr/espace-partenaire.html', formulaire = 'https://organisation-rallye.dmd82.fr/formulaire-partenaire.html';
    const nom = seul && plein(seul.p.contact_nom) ? 'Bonjour ' + String(seul.p.contact_nom).trim() + ',' : 'Bonjour,';
    const fin = '\n\nJe vous remercie par avance et reste à votre disposition pour en parler.\n\nCordialement,\n' + signature();
    const types = new Set(ets.map(e => ['confirme', 'sollicite'].includes(e.p.statut) ? 'completer' : e.der ? 'relance' : 'premier'));
    const type = types.size > 1 ? 'relance' : [...types][0];
    if (type === 'completer') {
      const m = seul ? seul.m : PIECES.filter(x => ets.some(e => e.m.includes(x)));
      const limite = j ? plus(j, -Math.max.apply(null, m.map(x => x[2]))) : '';
      return { objet: 'Rallye Citoyen ' + an + ' - ' + (seul ? 'il nous manque encore quelques informations' : 'informations à compléter'),
        corps: nom + '\n\n' + (ets.every(e => e.p.statut === 'confirme') ? 'Merci encore de votre participation au Rallye Citoyen ' : 'Merci de votre réponse pour le Rallye Citoyen ') + an + quand + '.\n\n' +
          (seul ? 'Pour préparer votre atelier, il nous manque encore :\n\n' : 'Pour préparer les ateliers, certaines informations nous manquent encore. Selon votre fiche, il peut s\'agir de :\n\n') +
          m.map(x => '- ' + x[1]).join('\n') + '\n\nVous pouvez les compléter vous-même dans votre espace partenaire, avec votre adresse mail :\n' + espace +
          (limite && limite > auj ? '\n\nLe livret remis aux élèves part ensuite en impression : une réponse avant le ' + clair(limite) + ' nous aiderait beaucoup.' : '\n\nUne réponse dans les prochains jours nous aiderait beaucoup.') + fin };
    }
    if (type === 'premier') return { objet: 'Rallye Citoyen ' + an + ' - tiendrez-vous un atelier ?',
      corps: nom + '\n\nLe Rallye Citoyen ' + an + quand + ', réunira environ 1 000 collégiens et lycéens de Tarn-et-Garonne autour d\'ateliers de 15 minutes.\n\nNous serions heureux de vous compter parmi les partenaires. Pour participer, il suffit de remplir ce formulaire :\n' + formulaire + '\n\nSi vous ne pouvez pas être présent cette année, un simple mot en retour nous suffit.' + fin };
    return { objet: 'Rallye Citoyen ' + an + ' - votre participation',
      corps: nom + '\n\nJe me permets de revenir vers vous au sujet du Rallye Citoyen ' + an + quand + '.\n\nPouvez-vous nous dire si vous serez des nôtres ? Si oui, ce formulaire suffit pour vous inscrire :\n' + formulaire + '\n\nSi ce n\'est pas possible cette année, un simple mot en retour nous permettra de nous organiser.' + fin };
  }

  function fermer() { const o = document.getElementById('suivi-overlay'); if (o) o.remove(); }
  async function copier(texte, b) {
    try { await navigator.clipboard.writeText(texte); const t = b.textContent; b.textContent = 'Copié'; setTimeout(() => { b.textContent = t; }, 1500); }
    catch (e) { alert('Copie impossible. Sélectionnez le texte à la main.'); }
  }

  function preparer(ets) {
    fermer();
    const avec = ets.filter(e => !e.sansMail), sans = ets.filter(e => e.sansMail);
    const m = composer(ets), adresses = [...new Set(avec.map(e => mail(e.p)))], groupe = adresses.length > 1;
    const objet = n('input', { value: m.objet, 'aria-label': 'Objet' }), corps = n('textarea', { rows: 15, 'aria-label': 'Texte du mail', style: 'width:100%;padding:10px;border:1px solid var(--border);border-radius:6px;font:inherit;font-size:0.9rem' });
    corps.value = m.corps;
    const info = n('span', { class: 'hint' });
    const lien = () => 'mailto:' + (groupe ? '' : encodeURIComponent(adresses[0] || '')) + '?' + (groupe ? 'bcc=' + encodeURIComponent(adresses.join(',')) + '&' : '') + 'subject=' + encodeURIComponent(objet.value) + '&body=' + encodeURIComponent(corps.value.replace(/\n/g, '\r\n'));
    const ouvrirMail = n('button', { type: 'button', text: 'Ouvrir dans ma messagerie', disabled: adresses.length ? false : 'disabled', onclick: () => {
      if (lien().length > 1900) { info.textContent = 'Trop long pour s\'ouvrir tout seul : copiez les adresses (en copie cachée), puis le texte.'; return; }
      window.location.href = lien(); info.textContent = 'Une fois le mail parti, touchez « C\'est envoyé ».';
    } });
    const envoye = n('button', { type: 'button', class: 'secondary', text: "C'est envoyé", disabled: adresses.length ? false : 'disabled', onclick: async () => { envoye.disabled = true; await noter(avec, 'mail', ''); fermer(); } });
    const o = n('div', { class: 'modal-overlay', id: 'suivi-overlay', onclick: e => { if (e.target === o) fermer(); } },
      n('div', { class: 'modal-box', style: 'max-width:700px', role: 'dialog', 'aria-modal': 'true' },
        n('h3', { style: 'margin-top:0', text: groupe ? 'Mail à ' + adresses.length + ' partenaires, en copie cachée' : 'Mail à ' + (ets[0].p.entite_nom || 'ce partenaire') }),
        sans.length ? n('p', { class: 'suivi-alerte', text: 'Sans adresse mail valide : ' + sans.map(e => e.p.entite_nom).join(', ') + '. À appeler, ou compléter la fiche.' }) : null,
        n('p', { class: 'hint', text: adresses.join(', ') }),
        n('label', { class: 'hint', text: 'Objet' }), objet, n('label', { class: 'hint', style: 'display:block;margin-top:10px', text: 'Texte, à adapter' }), corps,
        n('div', { class: 'suivi-bts' }, ouvrirMail, n('button', { type: 'button', class: 'secondary', text: 'Copier le texte', onclick: e => copier(corps.value, e.target) }),
          n('button', { type: 'button', class: 'secondary', text: 'Copier les adresses', onclick: e => copier(adresses.join('; '), e.target) }), envoye,
          n('button', { type: 'button', class: 'secondary', text: 'Fermer', onclick: fermer })), info));
    document.body.append(o);
    objet.focus();
  }

  /* ---------- Garder la trace ---------- */
  async function noter(ets, par, note) {
    let echecs = 0;
    for (const e of ets) {
      const propre = v => String(v || '').replace(/[|\n\r]/g, ' ').trim();
      const ligne = [auj, par, propre(signature()), propre(note)].join(' | ');
      const maj = { id: e.p.id, relances: (plein(e.p.relances) ? String(e.p.relances).trim() + '\n' : '') + ligne, prochaine_relance: '' };
      const res = await apiPost('partenaires.update', maj);
      if (res.success) { Object.assign(e.p, maj); choisis.delete(e.p.id); } else echecs++;
    }
    if (echecs) alert(echecs + ' contact(s) non enregistré(s). Réessayez.');
    apres();
  }
  function appel(e) {
    const note = prompt('Appel à ' + (e.p.entite_nom || 'ce partenaire') + '. Qu\'a-t-il répondu ?', '');
    if (note !== null) noter([e], 'téléphone', note);
  }
  async function confirmer(e) {
    const res = await apiPost('partenaires.update', { id: e.p.id, statut: 'confirme' });
    if (res.success) { e.p.statut = 'confirme'; apres(); } else alert('Erreur : ' + res.error.message);
  }
  async function plusTard(e) {
    const res = await apiPost('partenaires.update', { id: e.p.id, prochaine_relance: plus(auj, 7) });
    if (res.success) { e.p.prochaine_relance = plus(auj, 7); apres(); } else alert('Erreur : ' + res.error.message);
  }

  /* ---------- Affichage ---------- */
  function ligne(e, colonnes) {
    const actif = ['relancer', 'contacter', 'attente'].includes(e.dossier) || (e.dossier === 'repondu' && e.m.length > 0);
    const case_ = n('input', { type: 'checkbox', style: 'width:auto', 'aria-label': 'Choisir ' + (e.p.entite_nom || ''), onchange: ev => { if (ev.target.checked) choisis.add(e.p.id); else choisis.delete(e.p.id); barre(); } });
    case_.checked = choisis.has(e.p.id);
    const hist = e.c.length ? n('details', {}, n('summary', { text: e.c.length + (e.c.length > 1 ? ' contacts' : ' contact') }), e.c.slice().reverse().map(x => n('div', { class: 'hint', text: clair(x.j) + ', ' + x.par + (x.qui ? ', ' + x.qui : '') + (x.note ? ' : ' + x.note : '') }))) : null;
    return n('div', { class: 'suivi-l' + (e.urgence >= 2 ? ' urgent' : '') },
      actif && colonnes ? case_ : n('span'),
      n('div', { class: 'suivi-t' }, n('button', { type: 'button', class: 'suivi-nom', text: e.p.entite_nom || 'Sans nom', onclick: () => ouvrir(e.p) }),
        n('div', { text: e.pourquoi }), e.sansMail && actif ? n('div', { class: 'suivi-alerte', text: 'Pas d\'adresse mail valide' }) : null, hist),
      (actif && colonnes) || e.dossier === 'repondu' ? n('div', { class: 'suivi-bts' },
        e.dossier === 'repondu' ? n('button', { type: 'button', text: 'Confirmer', onclick: () => confirmer(e) }) : null,
        actif && colonnes ? n('button', { type: 'button', class: e.dossier === 'repondu' ? 'secondary' : '', text: 'Préparer le mail', onclick: () => preparer([e]) }) : null,
        actif && colonnes ? n('button', { type: 'button', class: 'secondary', text: 'Appelé', onclick: () => appel(e) }) : null,
        e.dossier === 'relancer' ? n('button', { type: 'button', class: 'secondary', text: 'Dans 7 jours', onclick: () => plusTard(e) }) : null) : n('span'));
  }
  function barre() {
    const b = document.getElementById('suivi-barre'); if (!b) return;
    const ets = liste.map(etat).filter(e => choisis.has(e.p.id));
    b.textContent = ''; b.hidden = !ets.length; if (!ets.length) return;
    b.append(n('strong', { text: ets.length + (ets.length > 1 ? ' partenaires choisis' : ' partenaire choisi') }),
      n('button', { type: 'button', text: 'Préparer le mail', onclick: () => preparer(ets) }),
      n('button', { type: 'button', class: 'secondary', text: 'Tout désélectionner', onclick: () => { choisis.clear(); dessiner(); } }));
  }

  function dessiner() {
    const z = document.getElementById('suivi'); if (!z) return;
    auj = iso(new Date());
    z.textContent = '';
    if (!liste.length) { z.hidden = true; return; }
    z.hidden = false;
    // Les deux colonnes de suivi existent-elles dans la feuille ?
    const colonnes = liste.some(p => 'relances' in p);
    const E = liste.map(etat), par = d => E.filter(e => e.dossier === d), r = reste();
    const L = par(onglet).sort((a, b) => b.urgence - a.urgence || (a.der ? a.der.j : '').localeCompare(b.der ? b.der.j : '') || String(a.p.entite_nom || '').localeCompare(String(b.p.entite_nom || ''), 'fr'));
    const j = evenement(), prets = par('pret').length, oui = E.filter(e => e.p.statut === 'confirme').length;
    z.append(n('h3', { style: 'margin-top:0', text: 'Suivi et relances' }),
      n('p', { class: 'suivi-resume', text: oui + ' confirmés, dont ' + prets + ' avec une fiche complète. ' + (par('repondu').length ? par('repondu').length + ' réponses à confirmer. ' : '') + (r !== null && r >= 0 ? 'Rallye dans ' + r + ' jours. ' + (r > J_LIVRET ? 'Le livret part en impression le ' + clair(plus(j, -J_LIVRET)) + '.' : '') : '') }));
    if (!colonnes) z.append(n('p', { class: 'suivi-alerte', text: 'La feuille PARTENARIATS n\'a pas encore les colonnes "relances" et "prochaine_relance" : les relances ne peuvent pas être enregistrées.' }));
    const nb = doublons();
    if (nb.length) z.append(n('details', { class: 'suivi-doublons' }, n('summary', { text: nb.length + (nb.length > 1 ? ' doublons possibles' : ' doublon possible') }),
      nb.map(([a, b, quoi]) => n('div', { class: 'suivi-l' }, n('span'), n('div', { class: 'suivi-t', text: (a.entite_nom || '') + ' et ' + (b.entite_nom || '') + ' : même ' + quoi + ' (' + [a, b].map(x => x.numero_atelier ? 'atelier ' + x.numero_atelier : 'sans numéro').join(', ') + ')' }),
        n('div', { class: 'suivi-bts' }, n('button', { type: 'button', class: 'secondary', text: 'Première fiche', onclick: () => ouvrir(a) }), n('button', { type: 'button', class: 'secondary', text: 'Seconde fiche', onclick: () => ouvrir(b) }))))));
    z.append(n('div', { class: 'suivi-onglets', role: 'tablist' }, ONGLETS.map(([k, t]) => n('button', { type: 'button', role: 'tab', 'aria-selected': String(k === onglet), class: k === onglet ? '' : 'secondary', text: t + ' (' + par(k).length + ')', onclick: () => { onglet = k; choisis.clear(); dessiner(); } }))));
    if (L.length > 1 && colonnes && ['relancer', 'contacter', 'attente'].includes(onglet)) z.append(n('label', { class: 'suivi-tout' }, (() => { const c = n('input', { type: 'checkbox', style: 'width:auto', onchange: ev => { L.forEach(e => { if (ev.target.checked) choisis.add(e.p.id); else choisis.delete(e.p.id); }); dessiner(); } }); c.checked = L.every(e => choisis.has(e.p.id)); return c; })(), 'Tout choisir'));
    z.append(n('div', { id: 'suivi-barre', class: 'suivi-barre', hidden: 'hidden' }));
    L.forEach(e => z.append(ligne(e, colonnes)));
    if (!L.length) z.append(n('p', { class: 'hint', text: { relancer: "Personne à relancer aujourd'hui.", contacter: 'Tout le monde a été contacté.', attente: 'Aucune réponse en attente.', repondu: 'Aucune réponse à confirmer.', pret: 'Aucune fiche complète pour le moment.', decline: 'Aucun refus.' }[onglet] }));
    barre();
  }

  return {
    // options : { liste, edition, ouvrirFiche, apres }
    afficher(o) { liste = o.liste || []; edition = o.edition || {}; ouvrir = o.ouvrirFiche || ouvrir; apres = o.apres || dessiner; dessiner(); },
    masquer() { const z = document.getElementById('suivi'); if (z) z.hidden = true; }
  };
})();
