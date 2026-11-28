//! Images officielles des jeux Steam (jaquette verticale, fond, logo), sans clé.
//!
//! 1. Cache local de Steam (`appcache/librarycache`) : hors ligne, déjà sur le disque.
//! 2. Sinon le magasin Steam : l'API publique `IStoreBrowseService/GetItems` donne le
//!    chemin exact de chaque image (souvent dans un sous-dossier à empreinte, d'où l'échec
//!    d'une adresse fixe), servie par le CDN de Steam.
//!
//! SteamGridDB ne complète ensuite que ce qui manque encore.

use super::http::Http;
use super::{MediaKind, Result};
use serde_json::Value;
use std::path::{Path, PathBuf};

pub const PROVIDER: &str = "steam";
const CDN: &str = "https://shared.steamstatic.com/store_item_assets/";

/// Hôtes des images Steam acceptés au téléchargement.
pub fn allowed_host(host: &str) -> bool {
    matches!(host, "shared.steamstatic.com" | "shared.akamai.steamstatic.com" | "shared.fastly.steamstatic.com" | "cdn.akamai.steamstatic.com" | "cdn.cloudflare.steamstatic.com")
}

/// Types d'images fournis par Steam.
pub const KINDS: [MediaKind; 3] = [MediaKind::Front, MediaKind::Hero, MediaKind::Logo];

/// Noms de fichier du cache local, par ordre de préférence.
fn local_names(kind: MediaKind) -> &'static [&'static str] {
    match kind {
        MediaKind::Front => &["library_600x900_2x.jpg", "library_600x900.jpg"],
        MediaKind::Hero => &["library_hero.jpg"],
        MediaKind::Logo => &["logo.png"],
        _ => &[],
    }
}

fn valid_appid(appid: &str) -> bool {
    !appid.is_empty() && appid.len() <= 10 && appid.bytes().all(|b| b.is_ascii_digit())
}

/// Image du cache local de Steam : format récent `librarycache/<appid>/[<empreinte>/]<nom>`,
/// ou ancien format à plat `librarycache/<appid>_<nom>`.
pub fn local_file(root: &Path, appid: &str, kind: MediaKind) -> Option<PathBuf> {
    if !valid_appid(appid) {
        return None;
    }
    let cache = root.join("appcache").join("librarycache");
    let dir = cache.join(appid);
    for name in local_names(kind) {
        let direct = dir.join(name);
        if direct.is_file() {
            return Some(direct);
        }
        if let Ok(entries) = std::fs::read_dir(&dir) {
            if let Some(found) = entries.flatten().map(|e| e.path().join(name)).find(|p| p.is_file()) {
                return Some(found);
            }
        }
        let flat = cache.join(format!("{appid}_{name}"));
        if flat.is_file() {
            return Some(flat);
        }
    }
    None
}

/// Adresses des images d'un jeu sur le magasin Steam.
#[derive(Debug, Default, PartialEq)]
pub struct Assets {
    pub front: Option<String>,
    pub hero: Option<String>,
    pub logo: Option<String>,
}

impl Assets {
    pub fn url(&self, kind: MediaKind) -> Option<&str> {
        match kind {
            MediaKind::Front => self.front.as_deref(),
            MediaKind::Hero => self.hero.as_deref(),
            MediaKind::Logo => self.logo.as_deref(),
            _ => None,
        }
    }
}

/// Lit la réponse de `GetItems` pour un jeu.
pub fn parse_assets(body: &Value, appid: &str) -> Option<Assets> {
    let item = body["response"]["store_items"].as_array()?.iter().find(|i| i["appid"].as_u64().map(|n| n.to_string()).as_deref() == Some(appid))?;
    let assets = &item["assets"];
    let format = assets["asset_url_format"].as_str()?;
    if !format.contains("${FILENAME}") {
        return None;
    }
    let url = |keys: &[&str]| {
        keys.iter().find_map(|k| assets[*k].as_str()).filter(|f| !f.is_empty() && !f.contains("..")).map(|f| format!("{CDN}{}", format.replace("${FILENAME}", f)))
    };
    Some(Assets {
        front: url(&["library_capsule_2x", "library_capsule"]),
        hero: url(&["library_hero"]),
        // le logo n'est pas décrit par l'API : adresse historique, absente pour certains jeux (404)
        logo: Some(format!("{CDN}steam/apps/{appid}/logo.png")),
    })
}

/// Adresses des images d'un jeu Steam (None : jeu inconnu du magasin, retiré de la vente…).
pub fn assets(http: &Http, appid: &str) -> Result<Option<Assets>> {
    if !valid_appid(appid) {
        return Ok(None);
    }
    let input = format!(
        r#"{{"ids":[{{"appid":{appid}}}],"context":{{"language":"english","country_code":"US"}},"data_request":{{"include_assets":true}}}}"#
    );
    let url = reqwest::Url::parse_with_params("https://api.steampowered.com/IStoreBrowseService/GetItems/v1/", [("input_json", input)])
        .map_err(|e| super::MetaError::Invalid(e.to_string()))?;
    let body: Value = http.json(url.as_str(), None, "Steam")?;
    Ok(parse_assets(&body, appid))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn adresses_du_magasin_avec_empreinte() {
        let body: Value = serde_json::from_str(r#"{"response":{"store_items":[{"appid":2246340,"assets":{
            "asset_url_format":"steam/apps/2246340/${FILENAME}?t=1787549555",
            "library_capsule":"e3fc/library_600x900.jpg","library_capsule_2x":"e3fc/library_600x900_2x.jpg",
            "library_hero":"6bfe/library_hero.jpg"}}]}}"#).unwrap();
        let a = parse_assets(&body, "2246340").unwrap();
        assert_eq!(a.front.as_deref(), Some("https://shared.steamstatic.com/store_item_assets/steam/apps/2246340/e3fc/library_600x900_2x.jpg?t=1787549555"));
        assert_eq!(a.hero.as_deref(), Some("https://shared.steamstatic.com/store_item_assets/steam/apps/2246340/6bfe/library_hero.jpg?t=1787549555"));
        assert_eq!(a.logo.as_deref(), Some("https://shared.steamstatic.com/store_item_assets/steam/apps/2246340/logo.png"));
        assert!(parse_assets(&body, "620").is_none());
    }

    #[test]
    fn jeu_inconnu_ou_sans_jaquette() {
        let unknown: Value = serde_json::from_str(r#"{"response":{"store_items":[{"id":7,"success":15,"appid":0}]}}"#).unwrap();
        assert!(parse_assets(&unknown, "7").is_none());
        let no_capsule: Value = serde_json::from_str(r#"{"response":{"store_items":[{"appid":10,"assets":{"asset_url_format":"steam/apps/10/${FILENAME}","header":"header.jpg"}}]}}"#).unwrap();
        let a = parse_assets(&no_capsule, "10").unwrap();
        assert_eq!(a.front, None);
        assert_eq!(a.hero, None);
    }

    #[test]
    fn cache_local_recent_et_ancien() {
        let root = tempfile::tempdir().unwrap();
        let cache = root.path().join("appcache").join("librarycache");
        std::fs::create_dir_all(cache.join("1004640").join("988d")).unwrap();
        std::fs::write(cache.join("1004640").join("988d").join("library_600x900.jpg"), b"x").unwrap();
        std::fs::write(cache.join("1004640").join("logo.png"), b"x").unwrap();
        std::fs::write(cache.join("220_library_hero.jpg"), b"x").unwrap();
        assert!(local_file(root.path(), "1004640", MediaKind::Front).unwrap().ends_with("988d/library_600x900.jpg"));
        assert!(local_file(root.path(), "1004640", MediaKind::Logo).is_some());
        assert!(local_file(root.path(), "1004640", MediaKind::Hero).is_none());
        assert!(local_file(root.path(), "220", MediaKind::Hero).is_some());
        assert!(local_file(root.path(), "../x", MediaKind::Front).is_none());
    }
}
