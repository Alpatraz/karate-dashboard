# Liaison Apple Santé

## Mise en route

La migration `supabase/migrations/202612270001_apple_sleep.sql` doit être appliquée au projet Karate-Life. Elle ajoute deux tables privées et trois fonctions. Aucune donnée existante du planning n’est supprimée. Le jeton créé par Karaté Life autorise uniquement l’envoi de nuits au profil associé. Il est révocable dans le planning.

Dans Karaté Life, connecte ton compte Supabase, ouvre Planning 7 jours, puis crée le jeton dans Liaison Apple Santé. Garde-le privé. L’adresse de réception et la clé publique sont affichées dans Configuration Raccourcis.

## Sur l’iPhone

1. Dans Raccourcis, crée une automatisation personnelle quotidienne après le réveil, par exemple à 6 h 30. Choisis Exécuter immédiatement si cette option est proposée.
2. Ajoute Rechercher des échantillons Santé, type Analyse du sommeil, sur les 18 dernières heures. Si la sélection des sources est disponible, conserve les échantillons de l’Apple Watch. Exclue Au lit. Utilise uniquement les phases de la nuit que tu souhaites envoyer.
3. Répète pour chaque échantillon. Récupère ses détails Date de début, Date de fin et Valeur. Formate les dates en ISO 8601 avec fuseau. Utilise directement la valeur française de Santé pour stage (Profond, Fondamental, Paradoxal ou Actif). Karaté Life effectue la conversion automatiquement. Aucun dictionnaire de traduction n’est nécessaire. Ajoute un dictionnaire contenant start, end et stage à une liste. Ignore les autres valeurs.
4. Si la liste est vide, arrête le raccourci sans envoyer. Sinon, formate la date locale du réveil en AAAA-MM-JJ.
5. Avec Obtenir le contenu de l’URL, utilise l’adresse affichée dans Karaté Life. Méthode POST. En-têtes apikey = clé publique affichée et Content-Type = application/json. Corps JSON avec p_token = ton jeton privé, p_date = date du réveil et p_samples = la liste de dictionnaires. Les dates doivent comporter leur fuseau. Les noms des actions peuvent varier selon la langue d’iOS.
6. Lance le raccourci une première fois et autorise la lecture du sommeil et l’accès réseau. Vérifie que le résultat est true, puis ouvre le planning et actualise la liaison. Vérifie une nuit avant d’activer l’automatisation quotidienne.

Exemple de structure, avec un jeton fictif à remplacer localement

```json
{
  "p_token": "JETON_PRIVE_DU_PROFIL",
  "p_date": "2026-12-27",
  "p_samples": [
    {"start":"2026-12-26T23:00:00-05:00","end":"2026-12-27T06:00:00-05:00","stage":"Endormi"}
  ]
}
```

Le serveur fusionne les intervalles de sommeil qui se chevauchent pour calculer la durée totale. Les durées par phase sont indicatives si les sources se chevauchent. Le score propriétaire Apple sur 100 reste à saisir manuellement. Le planning préserve une durée déjà saisie manuellement et conserve les données Apple séparément. Si la montre n’a pas encore synchronisé sa nuit, relance le raccourci plus tard. Le jeton ne doit jamais être ajouté à une URL ou partagé.

Pour interrompre les envois, désactive l’automatisation et révoque le jeton dans Karaté Life. Les nuits déjà reçues restent conservées.
