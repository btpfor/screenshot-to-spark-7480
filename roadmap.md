# Demandes d’adhésion en ligne
- [x] Intégrer l’onglet, la page publique, le formulaire simplifié et la confirmation des frais officiels.
- [x] Préparer la migration D1 additive, l’API sécurisée, la validation atomique, les paiements distincts et l’audit ; 27 essais Worker locaux réussis.
- [x] Ajouter le tableau administratif, les filtres, la fiche, l’acceptation et le refus via la session Worker ; parcours navigateur local et huit largeurs vérifiés.
- [ ] Appliquer la migration 0004 et déployer le Worker : autorisation de production explicite requise.
- [ ] Vérifier sur le site publié après activation, avec un vrai compte administrateur et des téléphones.

# Connexion à l’API Cloudflare existante
- [x] Vérification seule de la connexion Cloudflare : compte, D1, 3 Workers et R2 accessibles.
- [x] Préparer localement les corrections approuvées (CORS, sessions, D1, CSV, rôles, finances, flotte et documents) ; 16 essais Worker locaux réussis, sans déploiement ni modification de production.
- [x] Schéma D1 inspecté, point de restauration noté, migration additive appliquée et API mise à jour le 26 novembre (CORS Lovable vérifié).
- [x] Lire les nouvelles instructions et vérifier /api/auth/me : 401 JSON, session absente.
- [x] Examiner l’accès Cloudflare en lecture seule : compte accessible, paramètres du Worker refusés (403 « No access to the specified resource. »).
- [x] Lire les cinq fichiers fournis ; inventorier connexion/session/déconnexion, membres, dossiers, photos/documents et QR. Vérifier dix réponses HTTP publiques et deux incompatibilités SQLite en mémoire.
- [ ] Vérifier les contrats authentifiés et les modules manquants : le code fourni ne contient pas les routes nécessaires pour plusieurs modules ; aucune session Cloudflare disponible.
- [ ] Connecter les modules seulement après vérification des contrats et autorisations ; ne pas basculer partiellement l’authentification ni modifier les données.
- [ ] Vérifier D1/R2 et les essais authentifiés : ressources de production non vérifiées ; accès publié Lovable non autorisé par CORS, schéma et création incompatibles. Aucune migration ni infrastructure de déploiement Cloudflare à générer dans Lovable.

# Création de membre sans véhicule
- [x] Retirer l’objet véhicule et son insertion de la création/import des membres, sans toucher aux véhicules existants ; 3 tests réussis.

# Gestion des adhérents et cartes officielles
- [x] Remplacer la dérivation CNI par une numérotation serveur séquentielle sans toucher aux anciens matricules ni aux accès ; vipbgg-656 conservé.
- [x] Ajouter dossier privé, formulaire en cinq étapes, documents, photo confirmée et suivi des statuts ; brouillon et soumission relus en session membre temporaire.
- [x] Intégrer détection du visage et suppression du fond par IA locale réelle, cadrage et comparaison, sans génération de visage ; traitement et confirmation photo réellement testés.
- [x] Connecter examen administratif, corrections, validation, audit et notifications internes ; examen et validation relus en session administrative.
- [x] Ajouter cartes recto-verso, dates décidées par le GIE, historique, exports et QR opaque avec vérification serveur ; génération refusée sans signature et cachet officiels, jeton inconnu testé.
- [x] Étendre le pont Cloudflare et vérifier le dossier sur huit largeurs, l’accueil public connecté et vingt tests de règles ; données et photos temporaires retirées.
- [ ] Fournir signature et cachet officiels pour émettre une carte réelle et confirmer ses exports PDF/PNG, renouvellement et suspension via QR : fichiers officiels absents ; ne pas inventer de remplacement.
- [ ] Confirmer création/première connexion d’un nouveau membre réel et droits entre deux comptes membres : informations du nouveau membre non fournies ; compte temporaire utilisé uniquement pour profil/photo/soumission.
- [ ] Confirmer le module sur le site Cloudflare redéployé et sur appareils physiques : déploiement externe et téléphones non accessibles.

# Connexion en portrait et clavier mobile
- [x] Adapter la page et le défilement au clavier Android/iPhone, en gardant logo et voiture compacts.
- [x] Vérifier cinq petits formats portrait (320, 360, 375, 390, 430), la saisie, la visibilité du mot de passe et le bouton avec une hauteur réduite ; quatre tests réussis, aucune erreur navigateur.
- [ ] Confirmer le clavier natif sur téléphones physiques Android/iPhone : appareils indisponibles ; essais simulés et comportement visualViewport vérifiés.

# Pont Cloudflare ↔ Lovable Cloud
- [x] Créer les routes sécurisées /api/public/membres, /import et /compte (création, import, réinitialisation, suspension) avec vérification du jeton de connexion, contrôle des rôles, journalisation et CORS limité au site Cloudflare.
- [x] Faire appeler ces routes par la page d'administration quand VITE_API_URL est défini (déploiement Cloudflare), sinon fonctions serveur habituelles.
- [ ] Configurer VITE_API_URL=https://screenshot-to-spark-7480.lovable.app dans les variables du build Cloudflare, redéployer, puis tester la création d'un membre depuis workers.dev : déploiement Cloudflare hors de portée des outils du projet.

# Les membres du Bureau
- [ ] Terminer les essais authentifiés : ajout, modification, publication, photos et suppression d’une entrée temporaire ; conserver les informations officielles.
- [ ] Vérifier les photographies et les pages publiques aux huit largeurs et corriger les défauts constatés.

# Correction du logo officiel
- [x] Reproduire le logo cassé sur Cloudflare : ancienne URL /__l5e/assets-v1 renvoie 404 ; intégrer le fichier original dans public/images/logo-gie.png et partager son chemin pour le site et les cartes sans changer les données.
- [x] Vérifier le nouveau chemin dans l’aperçu : 200 image/png, accueil/pied de page/contact/Président aux huit largeurs sans débordement, administration desktop et menu mobile authentifié avec logo chargé ; compilation automatique réussie.
- [ ] Redéployer et confirmer la nouvelle URL sur Cloudflare : https://screenshot-to-spark-7480.sheikhmbaake.workers.dev/images/logo-gie.png renvoie encore 404, aucun accès de déploiement Cloudflare disponible. Production externe et espace/carte d’un membre réel non validés.
- [x] Vérifier le fichier officiel : HTTP 200 image/jpeg dans l’aperçu et le site publié, aucun logo personnalisé enregistré ; erreur non reproduite. Réduire les espacements mobiles et rétablir le logo fourni si une image personnalisée échoue ; sécurité et menu testés.
- [x] Vérifier accueil, contact, Président aux huit largeurs et administration sur ordinateur ; logo chargé, carré et sans débordement. Le logo administratif reste volontairement dans le menu fermé sur mobile ; appareils physiques non disponibles.

# Navigation au clavier et petites largeurs
- [x] Corriger Échap, le retour du focus, les menus fermés encore accessibles au clavier et les libellés des menus/dialogues sans changer leur apparence ; sélection des rôles annoncée et tableau de permissions accessible au clavier.
- [x] Vérifier les 13 pages existantes et fenêtres ajout/import/personnel/message aux huit largeurs : aucun débordement de page constaté ; tableau de permissions défilant localement conservé. Tabulation, Échap et retour du focus vérifiés en session administrative, 25 tests réussis, aucune donnée modifiée.

# Affichage tous écrans
- [x] Adapter navigation publique, administration, listes, formulaires et fenêtres pour téléphone/tablette/ordinateur sans changement de données.
- [x] Vérifier toutes les pages aux largeurs 320, 375, 390, 430, 768, 1024, 1366 et 1920 ; menus tactiles, ajout membre/personnel/message, aucun débordement global et 14 tests réussis.
- [ ] Vérifier carte et exports avec un membre réel et appareils physiques iOS/Android : aucun membre enregistré et appareils indisponibles ; dimensions d’export conservées.

# Diagnostic du chargement
- [x] Reproduire le refus de chargement de l’accueil et du Président sur le déploiement externe ; corriger la sélection de configuration publique et la transmission initiale des données dans le projet, sans changer Lovable Cloud.
- [x] Vérifier toutes les pages existantes dans l’aperçu, les accès administratifs par session authentifiée, les lectures/enregistrements du message et les images sur ordinateur, téléphone et tablette ; tests réussis.
- [x] Identifier les limites : aucun membre réel enregistré ; aucune gestion séparée des véhicules/cotisations/partenaires ; authentification par mot de passe non retestée car aucun nouveau mot de passe fourni.
- [ ] Appliquer et revérifier la correction sur l’adresse externe workers.dev : déploiement externe non accessible depuis les outils du projet ; l’adresse officielle Lovable répond déjà en HTTP 200.

# Le mot du Président
- [x] Vérifier les boutons d’ajout/remplacement/retrait de signature, leur enregistrement et l’affichage sur l’accueil et la page dédiée (images temporaires supprimées, téléphone sans débordement).
- [x] Ajouter le portrait intact, la rubrique d’accueil, le menu et la page indépendante.
- [x] Permettre aux responsables autorisés de modifier et publier/dépublier le message, le nom, la fonction, la photo et la signature (Lovable Cloud existant, photos privées ; signature réelle à fournir).
- [x] Vérifier l’enregistrement authentifié, le remplacement de photo, la dépublication publique, la republication et l’affichage sur ordinateur/mobile ; 3 tests réussis, aucune erreur navigateur.

# Accès administrateur
- [x] Créer le compte administrateur demandé avec un mot de passe accepté.
- [x] Proposer le changement du mot de passe après connexion.
- [x] Vérifier les règles de mot de passe et l’accès authentifié à l’administration.

# Identifiants membres
- [x] Refuser les doublons de CNI et signaler clairement les collisions d’identifiants, à la création et à l’import (12 tests réussis ; deux refus vérifiés depuis le formulaire administrateur).
- [x] Générer vipbgg- suivi des trois derniers caractères de la CNI lors de la création et de l’import.
- [x] Accepter les nouveaux identifiants à la connexion sans modifier les anciens comptes (tests réussis).
- [x] Vérifier l’affichage automatique dans le formulaire administrateur.
- [ ] Vérifier un compte membre réel et sa première connexion : en attente des informations du premier membre ; aucun compte fictif créé.

# Application installable
- [x] Ajouter les icônes, le manifeste et les boutons d’installation avec guide iPhone/iPad (emblème actuel provisoire).
- [x] Ajouter une ouverture hors connexion sans mise en cache des données privées, avec protection de l’aperçu (génération Workbox contrôlée, aucun avertissement).
- [x] Préparer les points d’extension des notifications, sans Firebase ni envoi activé.
- [x] Vérifier les menus et guides sur ordinateur/téléphone, le contrôle du déclenchement natif et les règles de protection (13 tests, administration authentifiée, aucune erreur navigateur).
- [ ] Valider l’installation native, l’ouverture hors connexion et les mises à jour sur appareils physiques : attend la publication et les appareils Android/iOS/Edge, indisponibles dans l’aperçu.
- [x] Remplacer l’emblème provisoire par le logo officiel fourni sur le site, les cartes, le favicon et les icônes d’installation.