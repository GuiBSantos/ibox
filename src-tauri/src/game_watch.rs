//! Veille native des parties qu'iBox n'a pas lancées (bureau seulement), pour rendre tout le
//! processeur et le GPU au jeu.
//!
//! - **Jeu de la bibliothèque ouvert hors d'iBox** (Steam, raccourci du bureau…) : toutes les
//!   5 s, tant qu'iBox ne lance ni ne suit aucune partie, un jeu PC installé dont l'exécutable
//!   tourne est suivi comme un jeu de boutique (`launcher::commands::follow_external` :
//!   `launch://store-game`, veille de l'interface, musique coupée, session et temps de jeu). iBox
//!   s'efface si « S'effacer pendant le jeu » est activé et que le jeu passe en plein écran, sauf
//!   pour un jeu déjà ouvert au démarrage.
//! - **Application plein écran sur l'écran d'iBox** (jeu hors bibliothèque, vidéo) : Windows le
//!   dit (`SHQueryUserNotificationState`) ; `shell://fullscreen` met l'interface en veille tant
//!   qu'iBox n'a pas le focus (`services/attention.ts`, signal `covered`).
//!
//! Coût : quelques appels système par seconde, une liste des processus toutes les 5 s hors partie,
//! rien de plus pendant une partie (le suivi relit un seul processus toutes les 2 s).
use crate::launcher::commands::LauncherState;
use crate::library::commands::LibraryState;
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter, Manager};

/// Intervalle de recherche d'un jeu ouvert hors d'iBox.
const SCAN: Duration = Duration::from_secs(5);
/// Intervalle de lecture du plein écran.
const TICK: Duration = Duration::from_secs(2);

/// Démarre la veille dans un fil dédié (une fois, au démarrage).
pub fn start(app: AppHandle) {
    std::thread::spawn(move || {
        // laisse iBox finir de s'ouvrir avant la première recherche
        std::thread::sleep(Duration::from_secs(3));
        let mut first = true;
        let mut covered = false;
        let mut last_scan: Option<Instant> = None;
        loop {
            let now_covered = foreign_fullscreen(&app);
            if now_covered != covered {
                covered = now_covered;
                let _ = app.emit("shell://fullscreen", covered);
            }
            if last_scan.is_none_or(|t| t.elapsed() >= SCAN) {
                last_scan = Some(Instant::now());
                if let Some((game_id, title, pid)) = idle_game(&app) {
                    // un jeu suivi met déjà l'interface en veille : le plein écran ne compte plus
                    if covered {
                        covered = false;
                        let _ = app.emit("shell://fullscreen", false);
                    }
                    crate::launcher::commands::follow_external(&app, game_id, &title, pid, !first);
                    last_scan = Some(Instant::now());
                }
                first = false;
            }
            std::thread::sleep(TICK);
        }
    });
}

/// Jeu de la bibliothèque en cours alors qu'iBox ne lance ni ne suit aucune partie.
fn idle_game(app: &AppHandle) -> Option<(i64, String, u32)> {
    if !app.state::<LauncherState>().idle() {
        return None;
    }
    app.state::<LibraryState>().with(|c| Ok(crate::pc::running::find_process(c))).ok().flatten()
}

/// Une autre application que iBox est-elle en plein écran au premier plan ?
#[cfg(windows)]
pub(crate) fn fullscreen_elsewhere() -> bool {
    foreground_fullscreen().is_some()
}
#[cfg(not(windows))]
pub(crate) fn fullscreen_elsewhere() -> bool {
    false
}

/// Fenêtre plein écran d'une autre application, au premier plan.
#[cfg(windows)]
fn foreground_fullscreen() -> Option<windows_sys::Win32::Foundation::HWND> {
    use windows_sys::Win32::UI::Shell::SHQueryUserNotificationState;
    use windows_sys::Win32::UI::WindowsAndMessaging::{GetForegroundWindow, GetWindowThreadProcessId};
    unsafe {
        let mut state = 0;
        // 2 : application plein écran (fenêtrée sans bordure comprise), 3 : Direct3D exclusif
        if SHQueryUserNotificationState(&mut state) != 0 || !(state == 2 || state == 3) {
            return None;
        }
        let fg = GetForegroundWindow();
        if fg.is_null() {
            return None;
        }
        let mut pid = 0u32;
        GetWindowThreadProcessId(fg, &mut pid);
        (pid != std::process::id()).then_some(fg)
    }
}

/// Une autre application occupe-t-elle tout l'écran où se trouve iBox ?
#[cfg(windows)]
fn foreign_fullscreen(app: &AppHandle) -> bool {
    use windows_sys::Win32::Graphics::Gdi::{MonitorFromWindow, MONITOR_DEFAULTTONEAREST};
    let Some(main) = app.get_webview_window("main") else { return false };
    // fenêtre masquée : l'interface dort déjà
    if !main.is_visible().unwrap_or(false) {
        return false;
    }
    let Ok(own) = main.hwnd() else { return false };
    let Some(fg) = foreground_fullscreen() else { return false };
    // sur un autre écran, iBox reste visible : il ne dort pas
    unsafe { MonitorFromWindow(fg, MONITOR_DEFAULTTONEAREST) == MonitorFromWindow(own.0 as _, MONITOR_DEFAULTTONEAREST) }
}

#[cfg(not(windows))]
fn foreign_fullscreen(_: &AppHandle) -> bool {
    false
}
