//! "Ouvindo agora" automático: pergunta ao Windows o que está tocando (Spotify, navegador, Media Player…) pelas
//! mesmas APIs que alimentam o controle de mídia do volume. Só roda se a pessoa ligar a opção.
use crate::util::na_ui;
use std::sync::atomic::{AtomicU32, Ordering};
use std::time::Duration;
use windows::Media::Control::{GlobalSystemMediaTransportControlsSessionManager as Gerente, GlobalSystemMediaTransportControlsSessionPlaybackStatus as Situacao};

static VEZ: AtomicU32 = AtomicU32::new(0);
pub fn ligar(sim: bool) {
    let vez = VEZ.fetch_add(1, Ordering::SeqCst) + 1;
    if !sim { return; }
    std::thread::spawn(move || {
        let mut ultimo = None;
        while VEZ.load(Ordering::SeqCst) == vez {
            let agora = ler().unwrap_or_default();
            if ultimo.as_ref() != Some(&agora) { ultimo = Some(agora.clone()); na_ui(move || crate::lista::tocando_agora(&agora)); }
            std::thread::sleep(Duration::from_secs(5));
        }
    });
}
fn ler() -> windows::core::Result<String> {
    let g = Gerente::RequestAsync()?.join()?;
    let atual = g.GetCurrentSession().ok();
    for s in atual.into_iter().chain(g.GetSessions()?) {
        if s.GetPlaybackInfo()?.PlaybackStatus()? != Situacao::Playing { continue; }
        let Ok(p) = s.TryGetMediaPropertiesAsync().and_then(|p| p.join()) else { continue };
        let (t, a) = (p.Title()?.to_string(), p.Artist()?.to_string());
        let (t, a) = (t.trim(), a.trim());
        if t.is_empty() { continue; }
        let r = if a.is_empty() || t.contains(a) { t.to_string() } else { format!("{a} – {t}") };
        return Ok(r.chars().take(100).collect());
    }
    Ok(String::new())
}
/// Diagnóstico: MSN2026.exe --teste-tocando grava em %TEMP%\msn-tocando.txt o que o Windows informa.
pub fn teste() { let _ = std::fs::write(std::env::temp_dir().join("msn-tocando.txt"), match ler() { Ok(t) => format!("[{t}]"), Err(e) => format!("[erro: {e}]") }); }
