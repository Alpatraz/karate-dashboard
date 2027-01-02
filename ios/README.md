# Karaté Life sur iPhone

Ce projet iOS 17+ ouvre la version de production de Karaté Life. Il n’est pas signé. L’installation nécessite un Mac, Xcode et un compte Apple. Le site ouvert dans Safari reste utilisable sans installer ce projet.

1. Télécharge le dépôt depuis GitHub (Code → Download ZIP), décompresse-le et ouvre `ios/KarateLife.xcodeproj` dans Xcode.
2. Dans la cible KarateLife, ouvre Signing & Capabilities. Sélectionne ton équipe de signature et, si nécessaire, un identifiant d’application disponible.
3. Branche ton iPhone, choisis-le comme destination et utilise Product → Run. Suis les indications de Xcode pour autoriser l’appareil.
4. La nouvelle application dispose de son propre stockage. Vérifie la connexion et le profil actif avant d’activer Photos. Vérifie la synchronisation avant de supprimer une installation.
5. Vérifie que Photos contient un seul album nommé **Entraînement**. Appuie sur **Lier Photos**. Accorde l’accès complet uniquement si tu souhaites cette liaison. Seules les vidéos de cet album sont demandées. Les vidéos déjà présentes seront aussi copiées. Une vidéo iCloud peut nécessiter un téléchargement. Prévois assez d’espace sur le téléphone.
6. Ouvre l’app après un ajout et laisse-la au premier plan. Elle vérifie les changements au retour, à l’ouverture et lors d’une notification Photos. Le transfert est unidirectionnel. Retirer une vidéo de Photos ne retire pas sa copie dans Karaté Life. Désactiver arrête les prochains imports et conserve les copies.
7. Dans S’entraîner → Vidéos, vérifie les extraits. Une séquence sans résultat reste à classer. Dans Programmes → Mes exercices filmés, choisis la vidéo ou garde la sélection automatique. Le minuteur affiche l’extrait en boucle.
   
La liaison nécessite le même profil actif. La détection des doublons utilise l’identifiant Photos sur cet appareil. Une vidéo déjà ajoutée par sélection manuelle peut être réimportée. La synchronisation Supabase de Karaté Life conserve ses limites habituelles de taille. Les longues vidéos et les formats non lisibles par WebKit peuvent nécessiter un extrait plus court en MP4.
