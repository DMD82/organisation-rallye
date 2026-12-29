// Direction : le jour J sur le téléphone des responsables. Lit et règle le classeur Notation par l'API d'Organisation.
requireAuth();
const $ = s => document.querySelector(s), E = esc;
const heure = iso => { const d = new Date(iso); return isNaN(d) ? '' : d.getHours() + 'h' + String(d.getMinutes()).padStart(2, '0'); };
const vg = n => n === '' || n === null || n === undefined ? '-' : String(n).replace('.', ',');
const pl = (n, m) => n + ' ' + m + (n > 1 ? 's' : '');
const PAGES = { direct: 'En direct', ateliers: 'Ateliers', messages: 'Messages', classement: 'Classement', reglages: 'Réglages' };
const ICONES = {"direct": "<svg class=\"i\" viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2\" /></svg>", "ateliers": "<svg class=\"i\" viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M13 5h8\" /> <path d=\"M13 12h8\" /> <path d=\"M13 19h8\" /> <path d=\"m3 17 2 2 4-4\" /> <path d=\"m3 7 2 2 4-4\" /></svg>", "messages": "<svg class=\"i\" viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M22 17a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 21.286V5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2z\" /></svg>", "classement": "<svg class=\"i\" viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M10 14.66V17a1 1 0 0 1-1 1 2 2 0 0 0-2 2v2\" /> <path d=\"M14 14.66V17a1 1 0 0 0 1 1 2 2 0 0 1 2 2v2\" /> <path d=\"M17.916 10H19.5A2.5 2.5 0 0 0 22 7.5V5a1 1 0 0 0-1-1h-3\" /> <path d=\"M4 22h16\" /> <path d=\"M6 9a6 6 0 0 0 12 0V3a1 1 0 0 0-1-1H7a1 1 0 0 0-1 1z\" /> <path d=\"M6.084 10H4.5A2.5 2.5 0 0 1 2 7.5V5a1 1 0 0 1 1-1h3\" /></svg>", "reglages": "<svg class=\"i\" viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M10 5H3\" /> <path d=\"M12 19H3\" /> <path d=\"M14 3v4\" /> <path d=\"M16 17v4\" /> <path d=\"M21 12h-9\" /> <path d=\"M21 19h-5\" /> <path d=\"M21 5h-7\" /> <path d=\"M8 10v4\" /> <path d=\"M8 12H3\" /></svg>"};
const S = { page: 'direct', D: null, q: '', at: null, notes: null, err: '', niv: 'info', txt: '', cible: '', rep: null, filtre: 'tous', cl: 'general', creer: false };
function dire(t) { const x = $('#toast'); x.textContent = t; x.hidden = false; clearTimeout(dire.t); dire.t = setTimeout(() => { x.hidden = true; }, 4000); }
const minutes = iso => Math.round((new Date(S.D.heure) - new Date(iso)) / 60000);

async function charger(discret) {
  try { const r = await apiPost('direction.etat'); if (r.success) { S.D = r.data; S.err = ''; } else S.err = r.error.message; }
  catch (e) { S.err = 'Pas de réseau. Les chiffres affichés datent de ' + (S.D ? heure(S.D.heure) : 'la dernière visite') + '.'; }
  peindre(discret);
}
async function agir(action, o, fini, b) {
  if (b) b.disabled = true;
  let r; try { r = await apiPost('direction.' + action, o); } catch (e) { r = { success: false, error: { message: "Pas de réseau : rien n'a changé." } }; }
  if (!r.success) { dire(r.error.message); if (b) b.disabled = false; return null; }
  dire(fini); await charger(); return r.data || {};
}
const tit = (t, s, b) => `<div class="tit"><div><h1>${t}</h1>${s ? `<p>${s}</p>` : ''}</div>${b ? `<div class="bts">${b}</div>` : ''}</div>`;
const nomAt = n => (S.D.ateliers.find(a => a.n === n) || { nom: 'Atelier ' + n }).nom;

const V = {
  direct() {
    const D = S.D, o = D.reglages.envoi === 'ouvert', N = D.demandes.filter(d => d.etat !== 'reglee'), calme = D.ateliers.filter(a => !a.ferme && (!a.notes || minutes(a.derniere) > 30));
    return tit('En direct', 'Mis à jour à ' + heure(D.heure) + ', toutes les 30 secondes.', '<button class="btn" data-maj>Actualiser</button>')
      + (D.ateliers.length ? '' : '<div class="mb imp"><strong>La Notation ne contient pas encore d\'atelier</strong><p>Envoyez les équipes et les ateliers depuis Organisation.</p><a class="btn" href="envoi-notation.html">Ouvrir Envoi Notation</a></div>')
      + `<div class="card votre"><span class="tag ${o ? 've' : 'ro'}">${o ? 'Ouvert' : 'Fermé'}</span><div><small>Envoi des notes</small><h2>${o ? 'Les ateliers peuvent noter' : 'Les ateliers ne peuvent plus noter'}</h2><p>${o ? 'Fermer empêche toute nouvelle note, sur tous les téléphones. Les notes déjà envoyées restent.' : E(D.reglages.motif || 'Aucun motif affiché.')}</p></div><div class="bts">${!D.peutEcrire ? '' : o ? '<button class="btn stop" data-fermer>Fermer l\'envoi</button>' : '<button class="btn main" data-ouvrir>Rouvrir l\'envoi</button>'}</div></div>`
      + (S.fermer ? `<div class="card"><h2>Fermer l'envoi des notes</h2><label class="lab" for="motif">Message affiché aux ateliers</label><input type="text" id="motif" maxlength="160" value="Fin des ateliers. Merci à tous."><div class="fin"><button class="btn" data-pasfermer>Annuler</button><button class="btn stop" data-fermerok>Fermer maintenant</button></div></div>` : '')
      + `<div class="kp"><div><b>${D.equipes.arrivees}<small> / ${D.equipes.total}</small></b><span>équipes arrivées</span></div><div><b>${D.notes.total}</b><span>notes reçues</span></div><div><b>${D.notes.equipes}</b><span>équipes notées au moins une fois</span></div><div><b class="${N.some(d => d.etat === 'nouvelle') ? 'late' : ''}">${N.filter(d => d.etat === 'nouvelle').length}</b><span>demandes à traiter</span></div></div>`
      + `<div class="duo d2"><div class="card"><h2>Demandes des ateliers</h2>${N.map(demande).join('') || '<p>Aucune demande en attente.</p>'}</div>
        <div class="card"><h2>Ateliers sans note récente</h2><p class="mut">Aucune note depuis 30 minutes, ou aucune du tout.</p>${calme.slice(0, 12).map(a => `<div class="fil"><strong>${E(a.n)}</strong><span>${E(a.nom)}<small>${a.notes ? 'Dernière note à ' + heure(a.derniere) : 'Aucune note'}</small></span></div>`).join('') || '<p>Tous les ateliers notent.</p>'}${calme.length > 12 ? `<p class="mut">Et ${calme.length - 12} autres, dans Ateliers.</p>` : ''}</div></div>`;
  },
  ateliers() {
    const D = S.D;
    if (S.at) return ficheAtelier();
    const q = S.q.toLowerCase().trim(), L = D.ateliers.filter(a => (!q || a.n === q || a.nom.toLowerCase().includes(q)) && (S.filtre === 'tous' || (S.filtre === 'code' ? !a.code : S.filtre === 'ferme' ? a.ferme : !a.notes)));
    const sans = D.ateliers.filter(a => !a.code).length;
    return tit('Ateliers', pl(D.ateliers.length, 'atelier') + '. Touchez un atelier pour voir son code, son barème et ses notes.', D.peutEcrire ? '<button class="btn" data-imprimer>Imprimer les codes</button><button class="btn main" data-creer>Ajouter un atelier</button>' : '')
      + (sans && D.peutEcrire && D.ateliers.length ? `<div class="mb imp"><strong>${pl(sans, 'atelier')} sans code</strong><p>Sans code, un atelier ne peut pas noter. Les codes déjà donnés ne changent pas.</p><button class="btn main" data-codes>Créer les codes manquants</button></div>` : '')
      + (S.creer ? `<div class="card"><h2>Ajouter un atelier</h2><p class="mut">Pour un partenaire de dernière minute. Il apparaît tout de suite dans la page Notation, avec un code. Ajoutez-le aussi dans Organisation pour le garder.</p><div class="ligne"><label style="flex:0 1 110px">Numéro<input type="text" id="cn" inputmode="numeric" maxlength="3"></label><label>Nom<input type="text" id="cnom" maxlength="90"></label></div><div class="fin"><button class="btn" data-pascreer>Annuler</button><button class="btn main" data-creerok>Ajouter</button></div></div>` : '')
      + `<div class="barre noprint"><input type="search" id="q" placeholder="Numéro ou nom" aria-label="Chercher un atelier" value="${E(S.q)}"><select id="filtre" aria-label="Filtrer">${[['tous', 'Tous les ateliers'], ['vide', 'Sans note'], ['ferme', 'Fermés'], ['code', 'Sans code']].map(([k, l]) => `<option value="${k}"${S.filtre === k ? ' selected' : ''}>${l}</option>`).join('')}</select></div><div class="lat" id="lat">${ligneAt(L)}</div>`;
  },
  messages() {
    const D = S.D, n = D.ateliers.filter(a => !a.ferme).length;
    return tit('Messages', 'Le message s\'affiche sur la page Notation des ateliers, en moins d\'une minute si elle est ouverte.')
      + `<div class="duo d2">${D.peutEcrire ? `<div class="card"><h2>Écrire aux ateliers</h2><span class="seg">${[['info', 'Information'], ['important', 'Important'], ['urgent', 'Urgent']].map(([k, l]) => `<button data-niv="${k}" class="${S.niv === k ? 'on' : ''}" aria-pressed="${S.niv === k}">${l}</button>`).join('')}</span>
        <p class="mut">${S.niv === 'urgent' ? "S'affiche en plein écran. L'atelier doit toucher « Compris » pour continuer." : S.niv === 'important' ? 'Bandeau jaune en haut de la page.' : 'Bandeau simple en haut de la page.'}</p>
        <label class="lab" for="txt">Message</label><textarea id="txt" rows="3" maxlength="240">${E(S.txt)}</textarea><label class="lab" for="cible">Pour quels ateliers ?</label><input type="text" id="cible" placeholder="Tous. Ou des numéros : 12, 34" value="${E(S.cible)}"><div class="fin"><button class="btn main" data-envoyer>Envoyer</button></div></div>` : ''}
        <div class="card"><h2>Envoyés</h2>${D.messages.map(m => { const cible = m.cible === 'tous' ? n : m.cible.split(',').length; return `<div class="al${m.retire ? ' sup' : ''}"><div><strong>${E(m.texte)}</strong><p>${heure(m.heure)}, ${E(m.auteur)}, ${m.cible === 'tous' ? 'tous les ateliers' : 'ateliers ' + E(m.cible.replace(/,/g, ', '))}. <span class="tag ${m.lus.length >= cible ? 'ok' : m.niveau === 'urgent' ? 'ro' : ''}">Lu par ${m.lus.length} sur ${cible}</span></p></div>${m.retire || !D.peutEcrire ? '' : `<button class="btn" data-retirer="${E(m.id)}">Retirer</button>`}</div>`; }).join('') || '<p>Aucun message envoyé.</p>'}</div></div>
        <div class="card"><h2>Toutes les demandes</h2>${D.demandes.map(demande).join('') || '<p>Aucune demande.</p>'}</div>`;
  },
  classement() {
    const D = S.D, q = S.q.toLowerCase().trim();
    let L = D.classement.map((e, i) => Object.assign({ rang: i + 1 }, e));
    if (S.cl === 'hors') L = L.filter(e => !e.cd).map((e, i) => Object.assign(e, { rang: i + 1 }));
    if (S.cl === 'comp') L = L.slice().sort((a, b) => (Number(b.comportement) || 0) + (Number(b.bonus) || 0) - (Number(a.comportement) || 0) - (Number(a.bonus) || 0) || b.total - a.total).map((e, i) => Object.assign(e, { rang: i + 1 }));
    return tit('Classement', "Réservé à l'organisation. Il suit le dernier calcul du classeur Notation, pas chaque note à la seconde.", '<button class="btn" data-export>Exporter</button>')
      + (L.length ? `<div class="barre"><span class="seg">${[['general', 'Général'], ['hors', 'Hors Défense'], ['comp', 'Comportement']].map(([k, l]) => `<button data-cl="${k}" class="${S.cl === k ? 'on' : ''}" aria-pressed="${S.cl === k}">${l}</button>`).join('')}</span><input type="search" id="q" placeholder="Équipe ou établissement" aria-label="Chercher une équipe" value="${E(S.q)}"></div>
        <div class="card scroll"><table class="cla"><thead><tr><th>Rang</th><th>Équipe</th><th class="n">Total</th><th class="n d">Ateliers</th><th class="n d">Nombre</th><th class="n d">Qualité</th><th class="n d">Fil rouge</th><th class="n d">Comport.</th><th class="n d">Bonus</th></tr></thead><tbody>${L.filter(e => !q || e.n === q || (e.nom + ' ' + e.etab).toLowerCase().includes(q)).slice(0, 150).map(e => `<tr><td><strong>${e.rang}</strong></td><td><strong>${E(e.n)}. ${E(e.nom)}</strong><br><span class="mut sm">${E(e.etab)}${e.cd ? ', Classe de Défense' : ''}<span class="petit">${pl(e.ateliers, 'atelier')}. Nombre ${vg(e.nombre)}, qualité ${vg(e.qualite)}, fil rouge ${vg(e.filRouge)}, comportement ${vg(e.comportement)}, bonus ${vg(e.bonus)}</span></span></td><td class="n"><strong>${vg(e.total)}</strong></td><td class="n d">${e.ateliers}</td><td class="n d">${vg(e.nombre)}</td><td class="n d">${vg(e.qualite)}</td><td class="n d">${vg(e.filRouge)}</td><td class="n d">${vg(e.comportement)}</td><td class="n d">${vg(e.bonus)}</td></tr>`).join('')}</tbody></table></div>` : `<div class="card"><h2>Pas encore de classement</h2><p>Il apparaît après le premier calcul du classeur Notation. Le calcul démarre quand vous choisissez « Ouvrir l'édition » dans son menu Édition.</p></div>`);
  },
  reglages() {
    const R = S.D.reglages, w = S.D.peutEcrire;
    if (!w) return tit('Réglages', 'Votre compte peut lire, mais pas modifier. Un administrateur peut changer votre rôle dans le classeur Organisation, onglet UTILISATEURS.');
    return tit('Réglages', '')
      + `<div class="card"><h2>Corrections par les ateliers</h2><div class="al"><div><strong>${R.corrections === 'oui' ? 'Autorisées' : 'Fermées'}</strong><p>Quand elles sont autorisées, un atelier peut corriger ou supprimer ses propres notes. L'ancienne valeur reste visible ici. À fermer avant le classement final.</p></div><button class="btn" data-corr="${R.corrections === 'oui' ? 'non' : 'oui'}">${R.corrections === 'oui' ? 'Fermer les corrections' : 'Autoriser les corrections'}</button></div></div>
      <div class="card"><h2>Téléphone du PC</h2><p>Il s'affiche derrière le bouton « Appeler » de la page Notation. Cette page est publique : mettez le téléphone du PC, pas un numéro personnel.</p><div class="ligne"><label>Numéro<input type="text" id="tel" inputmode="tel" maxlength="20" value="${E(R.telephone || '')}"></label><button class="btn main" data-tel>Enregistrer</button></div></div>
      <div class="card"><h2>Fin d'un essai</h2><p>Après une répétition, ce bouton remet les notes, les messages et les demandes à zéro. Les données d'essai sont gardées dans des onglets à part du classeur Notation. Les équipes, les ateliers, les codes et les barèmes ne changent pas. Il se désactive le jour du Rallye.</p><div class="ligne"><label>Tapez ESSAI pour confirmer<input type="text" id="essai" maxlength="10" autocomplete="off"></label><button class="btn stop" data-essai>Remettre à zéro</button></div></div>
      <div class="card"><h2>Ailleurs</h2><div class="bts"><a class="btn" href="https://rallye.dmd82.fr/notation.html" target="_blank" rel="noopener">Page Notation</a><a class="btn" href="https://rallye.dmd82.fr/PC/" target="_blank" rel="noopener">Pages du PC</a><a class="btn" href="aide.html">Aide et mise en route</a></div></div>`;
  }
};
const ligneAt = L => L.map(a => `<button data-at="${E(a.n)}"><span class="num">${E(a.n)}</span><span><b>${E(a.nom)}</b><small>${a.ferme ? '<span class="tag ro">Fermé</span> ' : ''}${a.notes ? pl(a.notes, 'note') + ', dernière à ' + heure(a.derniere) : 'Aucune note'}${a.code ? ', code ' + E(a.code) : ', sans code'}</small></span><span aria-hidden="true">›</span></button>`).join('') || '<p>Aucun atelier avec ce filtre.</p>';
function demande(d) {
  const w = S.D.peutEcrire;
  return `<div class="dem${d.etat === 'reglee' ? ' ok' : ''}"><span class="num">${E(d.atelier)}</span><div><strong>${E(d.objet)}</strong><small>${E(nomAt(d.atelier))}, ${heure(d.heure)}</small>${d.texte ? `<p>${E(d.texte)}</p>` : ''}<p><span class="tag ${d.etat === 'nouvelle' ? 'wa' : d.etat === 'reglee' ? 'ok' : ''}">${d.etat === 'nouvelle' ? 'À traiter' : (d.etat === 'reglee' ? 'Réglée' : 'Prise en charge') + (d.pris_par ? ' par ' + E(d.pris_par) : '')}</span></p>${d.reponse ? `<div class="rep"><b>Réponse envoyée</b>${E(d.reponse)}</div>` : ''}${S.rep === d.id ? `<label class="lab" for="rep">Réponse, visible par l'atelier</label><input type="text" id="rep" maxlength="200"><div class="bts" style="margin-top:8px"><button class="btn main" data-repok="${E(d.id)}">Répondre et régler</button><button class="btn" data-repnon>Annuler</button></div>` : ''}</div>
    <span class="bts">${!w || d.etat === 'reglee' || S.rep === d.id ? '' : `${d.etat === 'nouvelle' ? `<button class="btn main" data-prendre="${E(d.id)}">Je m'en occupe</button>` : ''}<button class="btn" data-regler="${E(d.id)}">Réglé</button><button class="btn" data-rep="${E(d.id)}">Répondre</button>`}${d.telephone && d.etat !== 'reglee' ? `<a class="btn" href="tel:${E(d.telephone.replace(/ /g, ''))}">${E(d.telephone)}</a>` : ''}</span></div>`;
}
function ficheAtelier() {
  const a = S.D.ateliers.find(x => x.n === S.at), w = S.D.peutEcrire, N = S.notes;
  if (!a) { S.at = null; return V.ateliers(); }
  return `<button class="lk" data-liste>Tous les ateliers</button><div class="ate"><span class="num">${E(a.n)}</span><div><b>${E(a.nom)}</b><span>${a.ferme ? 'Fermé' : 'Ouvert'}, ${pl(a.notes, 'note')}${a.moyenne !== null ? ', moyenne ' + vg(a.moyenne) + ' sur 10' : ''}</span></div></div>
    <div class="duo d2"><div class="card"><h2>Code</h2><p class="cd">${E(a.code || 'Pas encore créé')}</p><p class="mut">À donner au partenaire à son arrivée. Il le tape une seule fois sur son téléphone.</p>${w ? `<button class="btn" data-code="${E(a.n)}">${a.code ? 'Changer le code' : 'Créer le code'}</button>` : ''}</div>
    <div class="card"><h2>Barème</h2><p>Une partie par critère, avec son maximum. Exemples : <strong>Note/10</strong>, ou <strong>Gestes/5; Questions/10</strong>, ou <strong>Temps</strong> pour un chronomètre. Le total est ramené sur 10. Le comportement sur 5 s'ajoute toujours.</p><div class="ligne"><label>Barème<input type="text" id="bar" maxlength="160" value="${E(a.bareme)}"${w && !a.notes ? '' : ' disabled'}></label>${w && !a.notes ? '<button class="btn main" data-bar>Enregistrer</button>' : ''}</div>${a.notes ? '<p class="mut">Cet atelier a déjà des notes : le barème ne peut plus changer.</p>' : ''}</div></div>
    ${w ? `<div class="card"><h2>Changer l'atelier</h2><div class="ligne"><label>Nom<input type="text" id="nom" maxlength="90" value="${E(a.nom)}"></label><button class="btn" data-nom>Enregistrer le nom</button><button class="btn ${a.ferme ? 'main' : 'red'}" data-ferme="${a.ferme ? 0 : 1}">${a.ferme ? 'Rouvrir l\'atelier' : 'Fermer l\'atelier'}</button></div><p class="mut">Un atelier fermé ne peut plus noter et ne reçoit plus d'équipe après la cérémonie. Ses notes restent.</p></div>` : ''}
    <div class="card lig0"><h2>Notes reçues</h2>${!N ? '<p>Chargement...</p>' : N.map(n => `<div class="nt${n.etat === 'supprimee' ? ' sup' : ''}"><b>${E(n.equipe)}</b><div><strong>${E(n.nom)}</strong><small>${E(n.etab)}, ${heure(n.heure)}</small></div><div>${a.bareme === 'Temps' ? Math.floor(n.valeurs / 60) + ' min ' + String(n.valeurs % 60).padStart(2, '0') : vg(n.note) + ' sur 10'}<small>Comportement ${E(n.comportement)}/5${n.remarque ? ', ' + E(n.remarque) : ''}</small></div><span class="bts">${w ? `<button class="btn${n.etat === 'supprimee' ? '' : ' red'}" data-note="${E(n.id)}" data-e="${n.etat === 'supprimee' ? 'active' : 'supprimee'}">${n.etat === 'supprimee' ? 'Rétablir' : 'Supprimer'}</button>` : ''}</span>${n.historique ? `<small class="hi">${n.historique.split('\n').map(h => E(heure(h.slice(0, 24)) + ' ' + h.slice(25))).join('<br>')}</small>` : ''}</div>`).join('') || '<p>Aucune note.</p>'}</div>`;
}
function peindre(discret) {
  const a = document.activeElement;
  if (discret && ((a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) || S.creer || S.fermer || S.rep)) return menus();
  const y = scrollY;
  $('#vue').innerHTML = (S.err ? `<div class="mb bl" role="alert"><strong>${E(S.err)}</strong></div>` : '') + (S.D ? V[S.page]() : S.err ? '<button class="btn" data-maj>Réessayer</button>' : '<p class="mut">Chargement...</p>');
  if (S.D) $('#an').textContent = 'Rallye Citoyen ' + S.D.annee;
  menus(); if (discret) scrollTo(0, y);
}
function menus() {
  const n = S.D ? S.D.demandes.filter(d => d.etat === 'nouvelle').length : 0;
  const h = Object.keys(PAGES).map(k => `<button data-p="${k}" class="${S.page === k ? 'on' : ''}"${S.page === k ? ' aria-current="page"' : ''}>${ICONES[k]}${PAGES[k]}${k === 'direct' && n ? `<i>${n}</i>` : ''}</button>`).join('');
  $('#bas').innerHTML = h; $('#rail').innerHTML = h;
}
async function ouvrirAtelier(n) { S.at = n; S.notes = null; peindre(); scrollTo(0, 0); const r = await apiPost('direction.notes', { atelier: n }).catch(() => null); if (S.at === n) { S.notes = r && r.success ? r.data : []; if (!r || !r.success) dire(r ? r.error.message : 'Pas de réseau.'); peindre(true); } }

document.addEventListener('click', async ev => {
  const b = ev.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.p) { Object.assign(S, { page: d.p, at: null, q: '', creer: false, fermer: false, rep: null }); peindre(); return scrollTo(0, 0); }
  if ('maj' in d) { b.disabled = true; return charger(); }
  if ('fermer' in d) { S.fermer = true; peindre(); return $('#motif').focus(); }
  if ('pasfermer' in d) { S.fermer = false; return peindre(); }
  if ('fermerok' in d) { const m = $('#motif').value; S.fermer = false; return agir('regler', { cle: 'envoi', valeur: 'ferme', motif: m }, 'Envoi fermé.', b); }
  if ('ouvrir' in d) return agir('regler', { cle: 'envoi', valeur: 'ouvert', motif: '' }, 'Envoi rouvert.', b);
  if (d.corr) return agir('regler', { cle: 'corrections', valeur: d.corr }, d.corr === 'oui' ? 'Corrections autorisées.' : 'Corrections fermées.', b);
  if ('tel' in d) return agir('regler', { cle: 'telephone', valeur: $('#tel').value }, 'Téléphone enregistré.', b);
  if ('essai' in d) { const r = await agir('finEssai', { confirmation: $('#essai').value.trim().toUpperCase() }, 'Essai terminé : tout est à zéro.', b); return r; }
  if (d.at) return ouvrirAtelier(d.at);
  if ('liste' in d) { S.at = null; return peindre(); }
  if ('codes' in d) return agir('codes', {}, 'Codes créés.', b);
  if (d.code) { if (S.D.ateliers.find(a => a.n === d.code).code && !confirm("L'ancien code ne marchera plus : le partenaire devra taper le nouveau. Continuer ?")) return; return agir('codes', { atelier: d.code }, 'Nouveau code créé.', b); }
  if ('bar' in d) return agir('bareme', { atelier: S.at, bareme: $('#bar').value }, 'Barème enregistré.', b);
  if ('nom' in d) return agir('atelier', { n: S.at, nom: $('#nom').value }, 'Nom enregistré.', b);
  if (d.ferme) return agir('atelier', { n: S.at, ferme: d.ferme === '1' }, d.ferme === '1' ? 'Atelier fermé.' : 'Atelier rouvert.', b);
  if ('creer' in d) { S.creer = true; peindre(); return $('#cn').focus(); }
  if ('pascreer' in d) { S.creer = false; return peindre(); }
  if ('creerok' in d) { const o = { creer: true, n: $('#cn').value.trim(), nom: $('#cnom').value }; b.disabled = true; const r = await apiPost('direction.atelier', o).catch(() => null); if (!r || !r.success) { dire(r ? r.error.message : 'Pas de réseau.'); b.disabled = false; return; } S.creer = false; await charger(); return ouvrirAtelier(o.n); }
  if (d.note) { if (d.e === 'supprimee' && !confirm('Supprimer cette note ? Elle ne comptera plus. Vous pourrez la rétablir.')) return; if (await agir('note', { id: d.note, etat: d.e }, d.e === 'active' ? 'Note rétablie.' : 'Note supprimée.', b)) ouvrirAtelier(S.at); return; }
  if (d.niv) { S.niv = d.niv; return peindre(); }
  if ('envoyer' in d) {
    if (S.niv === 'urgent' && !confirm("Ce message s'affichera en plein écran chez les ateliers. L'envoyer ?")) return;
    const L = S.cible.match(/\d+/g) || [];
    if (await agir('message', { texte: S.txt, niveau: S.niv, ateliers: L }, L.length ? 'Message envoyé à ' + pl(L.length, 'atelier') + '.' : 'Message envoyé à tous les ateliers.', b)) { S.txt = ''; S.cible = ''; S.niv = 'info'; peindre(); }
    return;
  }
  if (d.retirer) return agir('retirerMessage', { id: d.retirer }, 'Message retiré des téléphones.', b);
  if (d.prendre) return agir('demande', { id: d.prendre, etat: 'prise' }, 'Vous vous en occupez.', b);
  if (d.regler) return agir('demande', { id: d.regler, etat: 'reglee' }, 'Demande réglée.', b);
  if (d.rep) { S.rep = d.rep; peindre(); return $('#rep').focus(); }
  if ('repnon' in d) { S.rep = null; return peindre(); }
  if (d.repok) { const t = $('#rep').value; if (!t.trim()) return dire('Écrivez la réponse.'); S.rep = null; return agir('demande', { id: d.repok, etat: 'reglee', reponse: t }, 'Réponse envoyée.', b); }
  if (d.cl) { S.cl = d.cl; return peindre(); }
  if ('export' in d) return exportCSV('classement_' + S.D.annee, S.D.classement.map((e, i) => ({ rang: i + 1, equipe: e.n, nom: e.nom, etablissement: e.etab, classe_defense: e.cd ? 'oui' : 'non', total: e.total, ateliers: e.ateliers, nombre: e.nombre, qualite: e.qualite, fil_rouge: e.filRouge, comportement: e.comportement, bonus: e.bonus })));
  if ('imprimer' in d) {
    const w = window.open('', '_blank'); if (!w) return dire('Autorisez les fenêtres pour imprimer.');
    w.document.write('<title>Codes des ateliers</title><style>body{font:15px Arial;margin:14mm}.g{display:grid;grid-template-columns:1fr 1fr;gap:0}.c{border:1px dashed #888;padding:6mm;break-inside:avoid}.c b{font-size:26px;letter-spacing:4px;display:block;margin-top:3mm}</style><div class="g">' + S.D.ateliers.filter(a => a.code).map(a => '<div class="c">Atelier ' + E(a.n) + '<br><strong>' + E(a.nom) + '</strong><br>rallye.dmd82.fr/notation.html<b>' + E(a.code) + '</b></div>').join('') + '</div>');
    w.document.close(); w.print();
  }
});
document.addEventListener('input', ev => {
  const t = ev.target;
  if (t.id === 'q') { S.q = t.value; if (S.page === 'ateliers') { const p = t.selectionStart; peindre(); $('#q').focus(); $('#q').setSelectionRange(p, p); } else { clearTimeout(S.tq); S.tq = setTimeout(() => { const p = $('#q').selectionStart; peindre(); $('#q').focus(); $('#q').setSelectionRange(p, p); }, 200); } }
  if (t.id === 'filtre') { S.filtre = t.value; peindre(); }
  if (t.id === 'txt') S.txt = t.value; if (t.id === 'cible') S.cible = t.value;
});
charger();
setInterval(() => { if (!document.hidden) charger(true); }, 30000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) charger(true); });
