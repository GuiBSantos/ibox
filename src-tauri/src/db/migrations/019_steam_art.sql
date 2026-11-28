-- Jaquettes des jeux Steam : iBox ne savait les prendre que sur SteamGridDB (clé requise).
-- Il prend désormais les images officielles de Steam (cache local, sinon magasin). Les jeux
-- Steam restés sans jaquette repassent une fois par la recherche, à la prochaine synchro.
UPDATE games SET meta_fetched_at = NULL, media_status = NULL
WHERE meta_fetched_at IS NOT NULL
  AND EXISTS (SELECT 1 FROM pc_installs i WHERE i.game_id = games.id AND i.source = 'steam')
  AND NOT EXISTS (SELECT 1 FROM media m WHERE m.game_id = games.id AND m.kind = 'front');
