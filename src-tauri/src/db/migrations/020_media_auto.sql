-- Image trouvée automatiquement, gardée quand l'utilisateur en choisit une autre :
-- le sélecteur la repropose en tête (« Trouvée par iBox »), même si sa source
-- (iiDB, libretro…) ne la donnerait plus pour le format choisi.
ALTER TABLE media ADD COLUMN auto_source TEXT;
ALTER TABLE media ADD COLUMN auto_ref TEXT;
