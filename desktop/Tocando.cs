// "Ouvindo agora" automático: pergunta ao Windows o que está tocando (Spotify, navegador, Media Player…)
// pelas mesmas APIs que alimentam o controle de mídia do volume. Só roda se a pessoa ligar a opção.
using System;
using System.Runtime.CompilerServices;
using System.Threading.Tasks;
using System.Windows.Forms;

namespace Msn2026
{
    internal static class Tocando
    {
        private static Timer timer;
        private static string ultimo;
        private static bool ocupado;

        public static void Ligar(Action<string> mudou, bool on)
        {
            timer?.Stop();
            timer?.Dispose();
            timer = null;
            ultimo = null;
            if (!on) return;
            timer = new Timer { Interval = 5000 };
            timer.Tick += async (s, e) => await Checar(mudou);
            timer.Start();
            _ = Checar(mudou);
        }

        // Diagnóstico: MSN2026.exe --teste-tocando grava em %TEMP%\msn-tocando.txt o que o Windows informa.
        public static void Teste()
        {
            string r;
            try { r = Task.Run(Ler).Result; } catch (Exception e) { r = "erro: " + (e.InnerException ?? e).Message; }
            System.IO.File.WriteAllText(System.IO.Path.Combine(System.IO.Path.GetTempPath(), "msn-tocando.txt"), "[" + r + "]");
        }

        private static async Task Checar(Action<string> mudou)
        {
            if (ocupado) return;
            ocupado = true;
            string agora = "";
            try { agora = await Ler(); }
            catch { agora = ""; /* Windows sem essas APIs (anterior ao 10 1809) */ }
            finally { ocupado = false; }
            if (agora != ultimo) { ultimo = agora; mudou(agora); }
        }

#if WINRT
        private static Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager gerente;

        [MethodImpl(MethodImplOptions.NoInlining)]
        private static async Task<string> Ler()
        {
            if (gerente == null) gerente = await Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager.RequestAsync().AsTask();
            var atual = gerente.GetCurrentSession();
            var lista = new System.Collections.Generic.List<Windows.Media.Control.GlobalSystemMediaTransportControlsSession>();
            if (atual != null) lista.Add(atual);
            foreach (var x in gerente.GetSessions()) if (atual == null || x.SourceAppUserModelId != atual.SourceAppUserModelId) lista.Add(x);
            foreach (var s in lista)
            {
                if (s.GetPlaybackInfo()?.PlaybackStatus != Windows.Media.Control.GlobalSystemMediaTransportControlsSessionPlaybackStatus.Playing) continue;
                var p = await s.TryGetMediaPropertiesAsync().AsTask();
                string titulo = (p?.Title ?? "").Trim(), artista = (p?.Artist ?? "").Trim();
                if (titulo.Length == 0) continue;
                string t = artista.Length > 0 && !titulo.Contains(artista) ? artista + " – " + titulo : titulo;
                return t.Length > 100 ? t.Substring(0, 100) : t;
            }
            return "";
        }
#else
        private static Task<string> Ler() => Task.FromResult("");
#endif
    }
}
