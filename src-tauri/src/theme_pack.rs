//! Packs de thème locaux (docs/THEME-PACKS.md) : un pack est un dossier ou une archive `.ibxpack`
//! (un zip) fourni par l'utilisateur, avec un `pack.json` et des images ou des sons. iBox le
//! **copie** dans `<données>/theme-packs/<id>/` (l'original n'est jamais modifié), garde autant de
//! packs qu'on veut côte à côte, puis l'interface relit leurs fichiers un par un. Le pack actif est
//! un réglage du profil (`themePack`) : en changer ne touche à aucun fichier.
//!
//! iBox ne fournit aucun pack : seulement la façon d'en installer un depuis le PC de l'utilisateur.

use std::fs;
use std::io::Read;
use std::path::{Component, Path, PathBuf};

use serde::Serialize;
use tauri::Manager;

/// Taille totale d'un pack (images et sons compris).
const MAX_TOTAL: u64 = 160 * 1024 * 1024;
/// Nombre de fichiers d'un pack.
const MAX_FILES: usize = 4000;
/// Profondeur des sous-dossiers copiés.
const MAX_DEPTH: usize = 5;
const MANIFEST: &str = "pack.json";
const MANIFEST_MAX: u64 = 256 * 1024;
/// Seuls ces fichiers sont copiés (ni exécutable, ni script).
const ALLOWED: [&str; 11] = ["json", "png", "jpg", "jpeg", "webp", "gif", "svg", "wav", "ogg", "mp3", "m4a"];

fn root(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let d = app.path().app_data_dir().map_err(|e| e.to_string())?.join("theme-packs");
    fs::create_dir_all(&d).map_err(|e| e.to_string())?;
    Ok(d)
}

fn allowed(p: &Path) -> bool {
    p.extension().and_then(|e| e.to_str()).map(|e| ALLOWED.contains(&e.to_ascii_lowercase().as_str())).unwrap_or(false)
}

/// Identifiant d'un pack : minuscules, chiffres, tirets (1 à 48 caractères).
fn valid_id(id: &str) -> bool {
    !id.is_empty() && id.len() <= 48 && id.chars().all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '-') && !id.starts_with('-')
}

/// Identifiant tiré du nom (« Wii (perso) » → `wii-perso`).
fn slug(name: &str) -> String {
    let mut out = String::new();
    for c in name.chars() {
        let c = match c {
            'à' | 'â' | 'ä' => 'a',
            'é' | 'è' | 'ê' | 'ë' => 'e',
            'î' | 'ï' => 'i',
            'ô' | 'ö' => 'o',
            'ù' | 'û' | 'ü' => 'u',
            'ç' => 'c',
            c => c.to_ascii_lowercase(),
        };
        if c.is_ascii_alphanumeric() {
            out.push(c);
        } else if !out.ends_with('-') && !out.is_empty() {
            out.push('-');
        }
    }
    let out: String = out.trim_end_matches('-').chars().take(48).collect();
    if out.is_empty() { "pack".into() } else { out }
}

/// Identifiant d'un manifeste : son `id` s'il est valable, sinon tiré de son nom.
fn manifest_id(manifest: &str) -> Result<String, String> {
    let parsed: serde_json::Value = serde_json::from_str(manifest).map_err(|e| format!("pack.json invalide : {e}"))?;
    if let Some(id) = parsed.get("id").and_then(|v| v.as_str()) {
        if valid_id(id) {
            return Ok(id.to_string());
        }
    }
    Ok(slug(parsed.get("name").and_then(|v| v.as_str()).unwrap_or("pack")))
}

/// Chemin relatif sûr (ni `..`, ni chemin absolu, ni lecteur).
fn safe_relative(rel: &Path) -> bool {
    rel.components().count() > 0 && rel.components().all(|c| matches!(c, Component::Normal(_)))
}

// ——— dossier ———

/// Fichiers d'un dossier à copier (chemins relatifs), en refusant un pack trop gros.
fn collect(root: &Path, rel: &Path, depth: usize, out: &mut Vec<PathBuf>, total: &mut u64) -> Result<(), String> {
    let entries = fs::read_dir(root.join(rel)).map_err(|e| format!("Dossier illisible : {e}"))?;
    for entry in entries.flatten() {
        let ty = entry.file_type().map_err(|e| e.to_string())?;
        // jamais de lien : un pack ne doit pas faire lire autre chose que lui-même
        if ty.is_symlink() {
            continue;
        }
        let r = rel.join(entry.file_name());
        if ty.is_dir() {
            if depth < MAX_DEPTH {
                collect(root, &r, depth + 1, out, total)?;
            }
        } else if ty.is_file() && allowed(&r) {
            *total += entry.metadata().map(|m| m.len()).unwrap_or(0);
            out.push(r);
            if out.len() > MAX_FILES {
                return Err(format!("Pack trop grand ({MAX_FILES} fichiers au maximum)."));
            }
            if *total > MAX_TOTAL {
                return Err("Pack trop lourd (160 Mo au maximum).".into());
            }
        }
    }
    Ok(())
}

fn install_folder(store: &Path, source: &Path) -> Result<String, String> {
    let manifest_path = source.join(MANIFEST);
    if !manifest_path.is_file() {
        return Err("Ce dossier n'est pas un pack de thème : pack.json manquant.".into());
    }
    if fs::metadata(&manifest_path).map(|m| m.len()).unwrap_or(0) > MANIFEST_MAX {
        return Err("pack.json trop gros.".into());
    }
    let manifest = fs::read_to_string(&manifest_path).map_err(|e| format!("pack.json illisible : {e}"))?;
    let id = manifest_id(&manifest)?;
    let mut files = Vec::new();
    let mut total = 0;
    collect(source, Path::new(""), 0, &mut files, &mut total)?;
    let tmp = store.join(format!("{id}.part"));
    let _ = fs::remove_dir_all(&tmp);
    for rel in &files {
        let to = tmp.join(rel);
        if let Some(parent) = to.parent() {
            fs::create_dir_all(parent).map_err(|e| e.to_string())?;
        }
        fs::copy(source.join(rel), &to).map_err(|e| format!("Copie impossible ({}) : {e}", rel.display()))?;
    }
    finish(store, &id, &tmp)?;
    Ok(id)
}

// ——— archive .ibxpack (zip) ———

fn install_archive(store: &Path, source: &Path) -> Result<String, String> {
    let file = fs::File::open(source).map_err(|e| format!("Archive illisible : {e}"))?;
    let mut zip = zip::ZipArchive::new(file).map_err(|_| "Ce fichier n'est pas un pack de thème (archive illisible).".to_string())?;
    // pack.json à la racine, ou dans un seul dossier de premier niveau (archive faite à la main)
    let mut prefix: Option<PathBuf> = None;
    for i in 0..zip.len() {
        let entry = zip.by_index(i).map_err(|e| e.to_string())?;
        let Some(name) = entry.enclosed_name() else { continue };
        if name.file_name().map(|n| n == MANIFEST).unwrap_or(false) && name.components().count() <= 2 {
            let parent = name.parent().map(Path::to_path_buf).unwrap_or_default();
            if prefix.as_ref().map(|p| parent.components().count() < p.components().count()).unwrap_or(true) {
                prefix = Some(parent);
            }
        }
    }
    let prefix = prefix.ok_or("Cette archive n'est pas un pack de thème : pack.json manquant.")?;
    let manifest = {
        let mut entry = zip.by_name(&prefix.join(MANIFEST).to_string_lossy().replace('\\', "/")).map_err(|e| e.to_string())?;
        if entry.size() > MANIFEST_MAX {
            return Err("pack.json trop gros.".into());
        }
        let mut text = String::new();
        entry.read_to_string(&mut text).map_err(|e| format!("pack.json illisible : {e}"))?;
        text
    };
    let id = manifest_id(&manifest)?;
    let tmp = store.join(format!("{id}.part"));
    let _ = fs::remove_dir_all(&tmp);
    let (mut count, mut total) = (0usize, 0u64);
    for i in 0..zip.len() {
        let mut entry = zip.by_index(i).map_err(|e| e.to_string())?;
        if entry.is_dir() || entry.is_symlink() {
            continue;
        }
        let Some(name) = entry.enclosed_name() else { continue };
        let Ok(rel) = name.strip_prefix(&prefix) else { continue };
        if !safe_relative(rel) || !allowed(rel) || rel.components().count() > MAX_DEPTH + 1 {
            continue;
        }
        count += 1;
        total += entry.size();
        if count > MAX_FILES {
            let _ = fs::remove_dir_all(&tmp);
            return Err(format!("Pack trop grand ({MAX_FILES} fichiers au maximum)."));
        }
        if total > MAX_TOTAL {
            let _ = fs::remove_dir_all(&tmp);
            return Err("Pack trop lourd (160 Mo au maximum).".into());
        }
        let to = tmp.join(rel);
        if let Some(parent) = to.parent() {
            fs::create_dir_all(parent).map_err(|e| e.to_string())?;
        }
        let mut out = fs::File::create(&to).map_err(|e| e.to_string())?;
        // taille réelle bornée aussi (une entrée peut mentir sur sa taille)
        let written = std::io::copy(&mut (&mut entry).take(MAX_TOTAL), &mut out).map_err(|e| format!("Extraction impossible ({}) : {e}", rel.display()))?;
        if written >= MAX_TOTAL {
            let _ = fs::remove_dir_all(&tmp);
            return Err("Pack trop lourd (160 Mo au maximum).".into());
        }
    }
    finish(store, &id, &tmp)?;
    Ok(id)
}

/// Remplace le pack `id` par sa nouvelle copie (l'ancienne reste en place si quelque chose échoue avant).
fn finish(store: &Path, id: &str, tmp: &Path) -> Result<(), String> {
    if !tmp.join(MANIFEST).is_file() {
        let _ = fs::remove_dir_all(tmp);
        return Err("pack.json manquant après la copie.".into());
    }
    let dest = store.join(id);
    let _ = fs::remove_dir_all(&dest);
    fs::rename(tmp, &dest).map_err(|e| e.to_string())
}

fn install(store: &Path, source: &Path) -> Result<String, String> {
    if source.is_dir() {
        install_folder(store, source)
    } else if source.is_file() {
        install_archive(store, source)
    } else {
        Err("Pack introuvable.".into())
    }
}

#[derive(Serialize)]
pub struct InstalledPack {
    id: String,
    /// `pack.json` tel quel : c'est l'interface qui le valide (`services/themePack.ts`)
    manifest: String,
}

fn list(store: &Path) -> Vec<InstalledPack> {
    let mut out: Vec<InstalledPack> = fs::read_dir(store)
        .map(|rd| {
            rd.flatten()
                .filter_map(|e| {
                    let id = e.file_name().to_string_lossy().to_string();
                    if !valid_id(&id) || !e.path().is_dir() {
                        return None;
                    }
                    let manifest = fs::read_to_string(e.path().join(MANIFEST)).ok()?;
                    Some(InstalledPack { id, manifest })
                })
                .collect()
        })
        .unwrap_or_default();
    out.sort_by(|a, b| a.id.cmp(&b.id));
    out
}

/// Fichier `file` du pack `id`, s'il existe et reste dans le pack.
fn inside(store: &Path, id: &str, file: &str) -> Result<PathBuf, String> {
    if !valid_id(id) {
        return Err(format!("Pack inconnu : {id}"));
    }
    let rel = Path::new(file);
    if file.is_empty() || !safe_relative(rel) {
        return Err(format!("Chemin refusé : {file}"));
    }
    if !allowed(rel) {
        return Err(format!("Type de fichier refusé : {file}"));
    }
    Ok(store.join(id).join(rel))
}

/// Installe un pack (dossier, ou archive `.ibxpack` / `.zip`) ; renvoie son identifiant.
#[tauri::command]
pub fn theme_pack_install(app: tauri::AppHandle, path: String) -> Result<String, String> {
    install(&root(&app)?, Path::new(&path))
}

/// Packs installés.
#[tauri::command]
pub fn theme_pack_list(app: tauri::AppHandle) -> Result<Vec<InstalledPack>, String> {
    Ok(list(&root(&app)?))
}

/// Un fichier d'un pack installé.
#[tauri::command]
pub fn theme_pack_read(app: tauri::AppHandle, id: String, file: String) -> Result<tauri::ipc::Response, String> {
    let p = inside(&root(&app)?, &id, &file)?;
    fs::read(p).map(tauri::ipc::Response::new).map_err(|e| e.to_string())
}

/// Désinstalle un pack (le dossier ou l'archive d'origine restent en place).
#[tauri::command]
pub fn theme_pack_remove(app: tauri::AppHandle, id: String) -> Result<(), String> {
    if !valid_id(&id) {
        return Err(format!("Pack inconnu : {id}"));
    }
    let d = root(&app)?.join(&id);
    if d.exists() {
        fs::remove_dir_all(d).map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Write;

    fn temp(name: &str) -> PathBuf {
        let d = std::env::temp_dir().join(format!("ibox-pack-{name}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&d);
        fs::create_dir_all(&d).unwrap();
        d
    }

    #[test]
    fn installs_a_folder_under_its_id_and_keeps_the_source() {
        let base = temp("folder");
        let src = base.join("src");
        fs::create_dir_all(src.join("images")).unwrap();
        fs::write(src.join(MANIFEST), r#"{"id":"essai","name":"Essai","version":1}"#).unwrap();
        fs::write(src.join("images/a.png"), [0x89, b'P', b'N', b'G']).unwrap();
        fs::write(src.join("lisez-moi.exe"), b"MZ").unwrap();
        let store = base.join("store");
        fs::create_dir_all(&store).unwrap();
        assert_eq!(install(&store, &src).unwrap(), "essai");
        assert!(store.join("essai/images/a.png").is_file());
        assert!(!store.join("essai/lisez-moi.exe").exists(), "pas d'exécutable");
        assert!(src.join("images/a.png").is_file(), "l'original reste en place");
        assert_eq!(list(&store).len(), 1);
        let _ = fs::remove_dir_all(base);
    }

    #[test]
    fn installs_an_archive_even_with_a_top_folder_and_ignores_escapes() {
        let base = temp("zip");
        let archive = base.join("Mon pack.ibxpack");
        {
            let mut z = zip::ZipWriter::new(fs::File::create(&archive).unwrap());
            let opts = zip::write::SimpleFileOptions::default();
            z.start_file("Mon pack/pack.json", opts).unwrap();
            z.write_all(r#"{"name":"Mon Pack été"}"#.as_bytes()).unwrap();
            z.start_file("Mon pack/sons/a.wav", opts).unwrap();
            z.write_all(b"RIFF").unwrap();
            z.start_file("Mon pack/virus.exe", opts).unwrap();
            z.write_all(b"MZ").unwrap();
            z.finish().unwrap();
        }
        let store = base.join("store");
        fs::create_dir_all(&store).unwrap();
        let id = install(&store, &archive).unwrap();
        assert_eq!(id, "mon-pack-ete");
        assert!(store.join("mon-pack-ete/sons/a.wav").is_file());
        assert!(!store.join("mon-pack-ete/virus.exe").exists());
        // réinstaller remplace sans laisser de copie temporaire
        assert_eq!(install(&store, &archive).unwrap(), "mon-pack-ete");
        assert!(!store.join("mon-pack-ete.part").exists());
        let _ = fs::remove_dir_all(base);
    }

    #[test]
    fn refuses_what_is_not_a_pack() {
        let base = temp("nopack");
        assert!(install(&base, &base).is_err());
        let bad = base.join("x.ibxpack");
        fs::write(&bad, b"pas un zip").unwrap();
        assert!(install(&base, &bad).is_err());
        let _ = fs::remove_dir_all(base);
    }

    #[test]
    fn reads_only_inside_a_pack() {
        let store = Path::new("store");
        assert!(inside(store, "essai", "images/a.png").is_ok());
        assert!(inside(store, "essai", "../secret.png").is_err());
        assert!(inside(store, "essai", "C:/Windows/win.ini").is_err());
        assert!(inside(store, "../essai", "a.png").is_err());
        assert!(inside(store, "essai", "images/a.exe").is_err());
        assert!(inside(store, "essai", "").is_err());
    }

    #[test]
    fn ids_are_clean() {
        assert_eq!(slug("Wii (perso)"), "wii-perso");
        assert_eq!(slug("  !!  "), "pack");
        assert!(valid_id("wii-perso"));
        assert!(!valid_id("Wii"));
        assert!(!valid_id("-x"));
    }
}
