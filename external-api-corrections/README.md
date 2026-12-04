# Corrections préparées pour l’API Cloudflare existante

Ce dossier sert de référence isolée : le Worker n’est pas importé par l’application. Les corrections historiques 0003 ont été activées le 26 novembre ; le module d’adhésion et sa migration 0004 ont été activés le 4 décembre 2026 (point de restauration D1 pris avant), sans modifier les données existantes.

## Contenu
- `src/index.ts` : copie corrigée du Worker fourni (CORS Lovable, sessions, mots de passe à six chiffres, statuts, plateforme, CNI, matricules, cartes).
- `src/extra-routes.ts` : routes membres, CSV, rôles, transactions, véhicules, documents privés et médias officiels.
- `sql/0003_preparation.sql` : migration additive proposée, sans suppression ni réécriture des lignes existantes.
- `tests/worker.test.ts` : 16 essais avec D1/R2 locaux et comptes fictifs.
- `src/admission-routes.ts` : soumission publique, recherches, examen, refus, paiement distinct et acceptation atomique avec le système de comptes existant.
- `sql/0004_admission_requests.sql` : demandes et limitation des soumissions, uniquement des ajouts. Ne pas réappliquer 0003 si elle existe déjà.
- Le frontend partage la validation de `src/lib/admission-rules.ts` avec le Worker ; conserver ce fichier lors de la préparation de l’API.

## Nouveau module d’adhésion
- Page publique : `/adherer` ; administration : `/administration-adhesions`, accessible aussi depuis le menu administratif existant.
- API : `GET /api/adhesions/capabilities`, `POST /api/public/adhesions`, `GET /api/adhesions`, `GET /api/adhesions/:id`, `POST /api/adhesions/:id/action`.
- Les actions utilisent un numéro de version pour refuser les décisions périmées. Acceptation, matricule, compte, dossier, rôle et audit sont dans une seule transaction D1 ; refus et paiements restent historisés.
- La possession/type de véhicule est déclarative : aucune insertion dans `vehicles`. Aucun document, CNI ou photo n’est demandé publiquement ; le dossier de membre créé reste `profil_a_completer`.
- L’acceptation conserve la compatibilité du Worker : mot de passe provisoire à six chiffres et changement obligatoire. Elle n’exige pas une confirmation automatique des frais ; les deux décisions restent indépendantes.
- Les rôles de gestion existants décident ; seuls les rôles financiers existants confirment les frais. Le candidat ne consulte ni modifie ses données via une route publique.
- La limitation protège la soumission (5 tentatives par IP et tranche horaire), en plus des index de doublons téléphone/email. Les empreintes expirées sont supprimées lors de la prochaine soumission.
- Une notification interne est créée pour le nouveau membre accepté. Aucun email, SMS ou WhatsApp automatique n’est envoyé : les candidats sans compte n’ont pas de canal externe configuré.
- Le frontend utilise exclusivement la session HttpOnly du Worker pour ce module, jamais un jeton Cloud Auth. Les autres modules et leur connexion restent inchangés ; ce n’est pas une bascule globale.
- Tant que les nouvelles routes ne sont pas activées, le formulaire signale cette indisponibilité et interdit l’envoi : aucune fausse confirmation de réception.

## Avant toute activation
1. Inspecter le schéma D1 réel en lecture seule et faire une sauvegarde.
2. Confirmer qu’au moins un super administrateur existe ; ne pas utiliser `/api/setup-admin`.
3. Revoir puis appliquer la migration uniquement avec une autorisation distincte.
4. Déployer manuellement le Worker après validation. Les cookies entre le domaine Lovable et `workers.dev` doivent être essayés sur Safari/iPhone et Chrome/Android.

Le moteur local supporte la date de compatibilité `2026-08-06`; la date réelle `2026-11-18` reste à vérifier avec l’outil officiel du projet Cloudflare.