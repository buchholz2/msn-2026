using System;
using System.Drawing;
using System.Runtime.InteropServices;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace Msn2026
{
    // ---------------------------------------------------------------------------------------------
    // Efeitos na tela inteira: os winks e o "chamar atenção" aparecem por cima do monitor todo,
    // mesmo com o MSN minimizado ou atrás de outras janelas — o mouse continua passando direto
    // (a camada é transparente para cliques) e nada rouba o foco de quem está digitando.
    // Com jogo ou apresentação em tela cheia o Windows avisa que o usuário está ocupado: aí não aparece.
    // ---------------------------------------------------------------------------------------------
    internal static class Tela
    {
        private static TelaForm camada;
        private static Timer sobra;

        [DllImport("shell32.dll")] private static extern int SHQueryUserNotificationState(out int estado);
        [DllImport("user32.dll")] private static extern IntPtr GetForegroundWindow();
        [DllImport("user32.dll")] private static extern bool SetForegroundWindow(IntPtr h);

        /// <summary>Se algo ativar a camada de efeitos, devolve o foco para a janela onde a pessoa estava.</summary>
        private static IntPtr antes;
        private static void Lembrar() => antes = GetForegroundWindow();
        public static void NaoRoubarFoco(Form f)
        {
            f.Activated += (s, e) => { if (antes != IntPtr.Zero && antes != f.Handle) SetForegroundWindow(antes); };
        }

        /// <summary>Jogo em tela cheia, apresentação ou "não incomodar" do Windows.</summary>
        public static bool Ocupado()
        {
            try
            {
                if (SHQueryUserNotificationState(out int e) != 0) return false;
                return e == 2 || e == 3 || e == 4; // QUNS_BUSY, QUNS_RUNNING_D3D_FULL_SCREEN, QUNS_PRESENTATION_MODE
            }
            catch { return false; }
        }

        /// <summary>Toca um wink por cima do monitor onde está a janela <paramref name="origem"/>.</summary>
        public static bool Wink(Form origem, string chave, string sessao = "")
        {
            if (Ocupado() || string.IsNullOrEmpty(WebForm.Server)) return false;
            Lembrar();
            var tela = Screen.FromHandle(origem.Handle);
            if (camada == null || camada.IsDisposed || camada.Tela.DeviceName != tela.DeviceName)
            {
                camada?.Close();
                camada = new TelaForm(tela, WebForm.Server.TrimEnd('/') + "/?app=tela");
                NaoRoubarFoco(camada);
            }
            camada.Tocar(chave, sessao);
            // A camada fica pronta por um tempo (o próximo wink sai na hora) e depois é liberada da memória.
            if (sobra == null) { sobra = new Timer { Interval = 90000 }; sobra.Tick += (s, e) => { sobra.Stop(); if (camada != null && !camada.Ocupada) { camada.Close(); camada = null; } }; }
            sobra.Stop(); sobra.Start();
            return true;
        }

        /// <summary>"Chamar atenção": o monitor inteiro sacode por menos de um segundo.</summary>
        public static async void Tremer(Form origem)
        {
            if (Ocupado()) return;
            Lembrar();
            Screen tela;
            try { tela = Screen.FromHandle(origem.Handle); } catch { return; }
            var b = tela.Bounds;
            Bitmap foto;
            try
            {
                foto = new Bitmap(b.Width, b.Height);
                using (var g = Graphics.FromImage(foto)) g.CopyFromScreen(b.Location, Point.Empty, b.Size);
            }
            catch { return; } // tela bloqueada, sessão remota etc.
            using (foto)
            using (var f = new FotoForm(foto, b))
            {
                NaoRoubarFoco(f);
                f.Show();
                f.Aparecer();
                const int passos = 26;
                for (int i = 0; i < passos; i++)
                {
                    double forca = 1.0 - (double)i / passos;
                    int dx = (int)Math.Round((i % 2 == 0 ? -1 : 1) * 18 * forca);
                    int dy = (int)Math.Round((i % 4 < 2 ? -1 : 1) * 9 * forca);
                    f.Deslocar(dx, dy);
                    await Task.Delay(28);
                }
                f.Close();
            }
        }

        // Estilos comuns: sem barra de tarefas, sem roubar o foco, sempre por cima e (opcional) sem pegar cliques.
        internal const int WS_EX_TOPMOST = 0x8, WS_EX_TRANSPARENT = 0x20, WS_EX_TOOLWINDOW = 0x80, WS_EX_LAYERED = 0x80000, WS_EX_NOACTIVATE = 0x08000000;
    }

    /// <summary>Foto da tela que sacode por cima de tudo (o "chamar atenção" na tela inteira).</summary>
    internal sealed class FotoForm : Form
    {
        private readonly Bitmap foto;
        private readonly int mx, my;
        private int dx, dy;
        public FotoForm(Bitmap original, Rectangle area)
        {
            // Foto 3% maior: ao sacudir, as beiradas nunca aparecem vazias.
            mx = (int)(area.Width * 0.015) + 2; my = (int)(area.Height * 0.015) + 2;
            foto = new Bitmap(area.Width + 2 * mx, area.Height + 2 * my);
            using (var g = Graphics.FromImage(foto))
            {
                g.InterpolationMode = System.Drawing.Drawing2D.InterpolationMode.HighQualityBilinear;
                g.DrawImage(original, 0, 0, foto.Width, foto.Height);
            }
            FormBorderStyle = FormBorderStyle.None;
            ShowInTaskbar = false;
            StartPosition = FormStartPosition.Manual;
            Bounds = area;
            BackColor = Color.Black;
            DoubleBuffered = true;
        }
        protected override bool ShowWithoutActivation => true;
        protected override CreateParams CreateParams
        {
            get { var cp = base.CreateParams; cp.ExStyle |= Tela.WS_EX_TOOLWINDOW | Tela.WS_EX_NOACTIVATE | Tela.WS_EX_TOPMOST | Tela.WS_EX_TRANSPARENT | Tela.WS_EX_LAYERED; return cp; }
        }
        [DllImport("user32.dll")] private static extern bool SetLayeredWindowAttributes(IntPtr h, uint cor, byte alfa, uint flags);
        protected override void OnHandleCreated(EventArgs e) { base.OnHandleCreated(e); SetLayeredWindowAttributes(Handle, 0, 0, 2); }
        /// <summary>Já com a foto desenhada, fica visível (até aqui estava 100% transparente).</summary>
        public void Aparecer() { Invalidate(); Update(); SetLayeredWindowAttributes(Handle, 0, 255, 2); }
        public void Deslocar(int x, int y) { dx = x; dy = y; Invalidate(); Update(); }
        protected override void OnPaintBackground(PaintEventArgs e) { }
        protected override void OnPaint(PaintEventArgs e)
        {
            e.Graphics.CompositingMode = System.Drawing.Drawing2D.CompositingMode.SourceCopy;
            e.Graphics.DrawImageUnscaled(foto, dx - mx, dy - my);
        }
        protected override void Dispose(bool disposing) { if (disposing) foto.Dispose(); base.Dispose(disposing); }
    }

    /// <summary>Camada transparente do tamanho do monitor com um WebView2 que desenha os winks.</summary>
    internal sealed class TelaForm : Form
    {
        public readonly Screen Tela;
        private readonly WebView2 web;
        private readonly string url;
        private readonly string html;
        private bool pronto;
        private string pendente, pendenteSessao;
        private readonly Timer limite = new Timer { Interval = 9000 };
        public bool Ocupada { get; private set; }

        [StructLayout(LayoutKind.Sequential)] private struct MARGINS { public int L, R, T, B; }
        [DllImport("dwmapi.dll")] private static extern int DwmExtendFrameIntoClientArea(IntPtr h, ref MARGINS m);
        [DllImport("dwmapi.dll")] private static extern int DwmSetWindowAttribute(IntPtr h, int attr, ref int v, int size);
        [DllImport("user32.dll")] private static extern bool SetLayeredWindowAttributes(IntPtr h, uint cor, byte alfa, uint flags);

        public TelaForm(Screen tela, string url, string html = null)
        {
            Tela = tela;
            this.url = url;
            this.html = html;
            FormBorderStyle = FormBorderStyle.None;
            ShowInTaskbar = false;
            StartPosition = FormStartPosition.Manual;
            Bounds = tela.Bounds;
            BackColor = Color.Black;
            Text = "MSN 2026 — efeitos";
            web = new WebView2 { Dock = DockStyle.Fill, DefaultBackgroundColor = Color.Transparent };
            Controls.Add(web);
            limite.Tick += (s, e) => Esconder(); // segurança: nunca fica presa na tela
        }

        protected override bool ShowWithoutActivation => true;
        protected override void WndProc(ref Message m)
        {
            if (m.Msg == 0x21) { m.Result = (IntPtr)3; return; } // WM_MOUSEACTIVATE → MA_NOACTIVATE
            base.WndProc(ref m);
        }
        protected override CreateParams CreateParams
        {
            get { var cp = base.CreateParams; cp.ExStyle |= Msn2026.Tela.WS_EX_TOOLWINDOW | Msn2026.Tela.WS_EX_NOACTIVATE | Msn2026.Tela.WS_EX_TOPMOST | Msn2026.Tela.WS_EX_TRANSPARENT | Msn2026.Tela.WS_EX_LAYERED; return cp; }
        }

        protected override void OnHandleCreated(EventArgs e)
        {
            base.OnHandleCreated(e);
            // Preto = transparente (o fundo da página também é transparente); cliques atravessam a janela.
            var m = new MARGINS { L = -1, R = -1, T = -1, B = -1 };
            DwmExtendFrameIntoClientArea(Handle, ref m);
            // Sem o "vidro" do Windows 11 por trás (senão a tela toda fica com uma película cinza-lilás).
            int nenhum = 1; DwmSetWindowAttribute(Handle, 38, ref nenhum, 4); // DWMWA_SYSTEMBACKDROP_TYPE = DWMSBT_NONE
            SetLayeredWindowAttributes(Handle, 0, 0, 2); // LWA_ALPHA: nasce invisível (0%)
        }

        // Durante o efeito a camada abre 100% invisível e só fica visível depois que a página
        // já desenhou o efeito (nada de tela branca ou cinza piscando antes do wink).
        private bool visivel;
        private async void Aparecer()
        {
            if (visivel) return;
            visivel = true;
            await System.Threading.Tasks.Task.Delay(90);
            if (visivel && IsHandleCreated && !IsDisposed) SetLayeredWindowAttributes(Handle, 0, 255, 2);
        }

        public void Tocar(string chave, string sessao = "")
        {
            Ocupada = true;
            // Wink próprio (vídeo) pode durar até 15 s.
            limite.Stop(); limite.Interval = chave.StartsWith("u-") ? 17000 : 9000; limite.Start();
            pendente = chave;
            pendenteSessao = sessao ?? "";
            if (!IsHandleCreated) { Iniciar(); return; }
            if (!pronto) return; // ainda carregando: toca quando a página avisar
            if (!Visible) Show(); // ainda com alfa 0
            Enviar();
            Aparecer();
        }

        private async void Iniciar()
        {
            // A página carrega com a camada aberta mas invisível (alfa 0); ela só aparece já com o efeito desenhado.
            Show(); // invisível (alfa 0) e sem receber cliques
            try
            {
                await web.EnsureCoreWebView2Async(await WebForm.Env());
                var core = web.CoreWebView2;
                core.Settings.AreDevToolsEnabled = false;
                core.Settings.AreDefaultContextMenusEnabled = false;
                core.Settings.IsStatusBarEnabled = false;
                core.Settings.IsZoomControlEnabled = false;
                core.Settings.AreBrowserAcceleratorKeysEnabled = false;
                // Só a página de efeitos do próprio servidor; nada de abrir outros endereços.
                core.NavigationStarting += (s, e) => { if (html == null && !WebForm.SameOrigin(e.Uri)) e.Cancel = true; };
                core.NewWindowRequested += (s, e) => e.Handled = true;
                core.PermissionRequested += (s, e) => e.State = CoreWebView2PermissionState.Deny;
                core.WebMessageReceived += (s, e) =>
                {
                    if (html == null && !WebForm.SameOrigin(e.Source)) return;
                    string tipo = WebForm.Field(e.WebMessageAsJson, "type");
                    if (tipo == "telaPronta") { pronto = true; if (pendente != null) { Enviar(); Aparecer(); } }
                    else if (tipo == "telaFim") Esconder();
                };
                if (html != null) core.NavigateToString(html); else core.Navigate(url);
            }
            catch (Exception ex) { Program.RegistrarErro(ex); Esconder(); }
        }

        private void Enviar()
        {
            if (pendente == null) return;
            try { web.CoreWebView2?.PostWebMessageAsJson("{\"type\":\"wink\",\"key\":" + WebForm.Js(pendente) + ",\"token\":" + WebForm.Js(pendenteSessao ?? "") + "}"); } catch { /* fechando */ }
            pendente = null;
        }

        private void Esconder()
        {
            limite.Stop();
            Ocupada = false;
            visivel = false;
            if (!IsHandleCreated || IsDisposed) return;
            SetLayeredWindowAttributes(Handle, 0, 0, 2);
            Hide(); // fora do efeito a camada some de vez (o Windows não confunde com app em tela cheia)
        }
    }
}
