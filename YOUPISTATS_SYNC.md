# Synchronisation incrémentale YoupiStats
- Planification stats chaque jour à 12:43 UTC (après le calendrier), compositions toutes les 30 min, uniquement les matchs proches (90 min avant à 15 min après), et uniquement si le XI n'est pas déjà confirmé.
- Aucun appel supplémentaire par défaut. Dans Settings > Secrets and variables > Actions > Variables, définir les budgets réellement disponibles :
  - YOUPI_PITCH_STATS_MAX : 0–100 appels maximum par import quotidien ; les matchs déjà en cache ne sont jamais rechargés.
  - YOUPI_PITCH_LINEUPS_MAX : 0–20 appels maximum par passage ; au maximum 48 passages planifiés par jour (budget théorique 48 × valeur, hors lancements manuels).
  - YOUPI_PITCH_LINEUPS_PUBLISH : true uniquement après confirmation des droits de publication. Les valeurs par défaut bloquent tout appel.
- Les budgets doivent être déduits du quota global après les workflows existants. Les imports manuels restent indépendants et consomment aussi du quota.
- Le calendrier doit être à jour. Pas de rechargement complet des archives, pas de cotes inventées, pas de publication de données brutes ou de secrets.
- Si l'API renvoie une erreur autre que 404, aucune publication. Les 404 de statistiques sont explicitement marquées indisponibles. L'historique et ses statistiques sont publiés ensemble.
