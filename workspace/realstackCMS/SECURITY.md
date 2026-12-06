# Politique de sécurité

## Signaler une vulnérabilité

Merci de **ne pas ouvrir d'issue publique**. Envoyez un rapport privé au mainteneur du dépôt (guomangu) via le canal de contact GitHub (profil) ou par email si disponible, avec :

- description de la vulnérabilité et surface concernée (endpoint, composant, migration) ;
- étapes de reproduction ou PoC ;
- impact estimé (confidentialité, intégrité, disponibilité) ;
- correctif proposé si vous en avez un.

Accusé de réception sous 72 h, correctif visé sous 30 jours selon la criticité (divulgation coordonnée : publication du correctif avant l'annonce publique).

## Bonnes pratiques intégrées au dépôt

- Secrets uniquement côté backend (`.env` racine, jamais `frontend/.env` / `EXPO_PUBLIC_*`) ; hachage Argon2id ; cookies `HttpOnly` ; tokens préfixés hashés en base.
- Validation Zod stricte sur toutes les entrées ; `ApiError` typés ; rate limiting sur auth/DNS/transformations médias.
- Webhooks : validation SSRF des URL (plages privées bloquées) + signature HMAC anti-rejeu.
- Stockage médias : clés uuid, anti path-traversal, stockage local ou S3 signé SigV4.
- Jamais de `ON DELETE CASCADE` sur les tables métier importantes ; soft-delete.
- Dépendances : `npm ci` reproductible, CI bloquante (unités + intégration PostgreSQL + frontend).

## Versions supportées

| Version | Support |
| :--- | :--- |
| `main` (dernière release) | Correctifs de sécurité |
| Branches `vibe/*` | Non supportées (travail en cours) |
