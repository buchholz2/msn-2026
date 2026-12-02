// MSN 2026 — aplicativo portátil para Windows.
//
// O que ele faz:
//  * Abre o MSN 2026 do seu servidor como o MSN antigo: a lista de contatos numa janela estreita e cada
//    conversa (e cada servidor) na sua própria janela do Windows. Motor do Edge/WebView2, que já vem no Windows.
//  * Fica na bandeja do relógio como o MSN antigo, com balões de "nova mensagem".
//  * Não instala nada: tudo que grava fica em "MSN2026-dados", ao lado do .exe. Apagou a pasta, apagou tudo.
//  * Câmera, microfone e notificações são liberados só para o seu servidor.
//
// O endereço do servidor vem (nesta ordem): --servidor=URL, configuração salva, servidor.txt ao lado
// do .exe, endereço padrão gravado no build (Build.cs) ou uma pergunta na primeira vez.

using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Linq;
using System.Net;
using System.Net.Sockets;
using System.Reflection;
using System.Runtime.CompilerServices;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace Msn2026
{
    internal static class Program
    {
        public static string ExeDir => Path.GetDirectoryName(Application.ExecutablePath);
        public static string DataDir;
        public static Config Cfg;

        [STAThread]
        private static void Main(string[] args)
        {
            // As DLLs do WebView2 vêm embutidas no .exe: carrega da memória quando o .NET pedir.
            AppDomain.CurrentDomain.AssemblyResolve += ResolveEmbedded;
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            Application.SetUnhandledExceptionMode(UnhandledExceptionMode.CatchException);
            // Qualquer erro aparece numa mensagem e fica em MSN2026-dados\erros.txt (antes o app só sumia).
            Application.ThreadException += (s, e) => Falhou(e.Exception, false);
            AppDomain.CurrentDomain.UnhandledException += (s, e) => Falhou(e.ExceptionObject as Exception, true);
            TaskScheduler.UnobservedTaskException += (s, e) => { RegistrarErro(e.Exception); e.SetObserved(); };
            if (args.Any(a => a.StartsWith("--apagar-dados="))) { ApagarDadosDepois(args); return; }
            if (args.Contains("--teste-tela")) { TesteTela(); return; } if (args.Contains("--teste-tocando")) { Tocando.Teste(); return; }
            try { Run(args); }
            catch (Exception ex) { Falhou(ex, true); }
        }

        public static void RegistrarErro(Exception ex)
        {
            try
            {
                string pasta = DataDir ?? ExeDir;
                string arq = Path.Combine(pasta, "erros.txt");
                if (File.Exists(arq) && new FileInfo(arq).Length > 200_000) File.Delete(arq);
                File.AppendAllText(arq, $"{DateTime.Now:yyyy-MM-dd HH:mm:ss}  versão {Build.Versao}  Windows {Environment.OSVersion.Version}\r\n{ex}\r\n\r\n");
            }
            catch { /* sem onde gravar */ }
        }

        private static void Falhou(Exception ex, bool fatal)
        {
            if (ex == null) return;
            RegistrarErro(ex);
            try
            {
                MessageBox.Show((fatal ? "O MSN 2026 precisou fechar por causa de um erro:\n\n" : "Deu um erro no MSN 2026:\n\n") + ex.Message +
                    "\n\nOs detalhes ficaram em MSN2026-dados\\erros.txt (ao lado do MSN2026.exe). Mande esse arquivo para quem te convidou.",
                    "MSN 2026", MessageBoxButtons.OK, fatal ? MessageBoxIcon.Error : MessageBoxIcon.Warning);
            }
            catch { /* sem janela */ }
        }

        [MethodImpl(MethodImplOptions.NoInlining)]
        private static void Run(string[] args)
        {
            DataDir = PickDataDir();
            string key = Sha256Hex(Encoding.UTF8.GetBytes(DataDir.ToLowerInvariant())).Substring(0, 16);
            using (var mutex = new Mutex(true, "MSN2026-" + key, out bool first))
            using (var show = new EventWaitHandle(false, EventResetMode.AutoReset, "MSN2026-mostrar-" + key))
            {
                // Recém-atualizado: espera a versão antiga terminar de fechar.
                if (!first && args.Contains("--atualizado"))
                {
                    try { first = mutex.WaitOne(15000); } catch (AbandonedMutexException) { first = true; }
                }
                if (!first) { show.Set(); return; } // já está aberto: só traz a janela para frente

                Cfg = Config.Load(Path.Combine(DataDir, "config.txt"));
                string argServer = args.FirstOrDefault(a => a.StartsWith("--servidor=", StringComparison.OrdinalIgnoreCase))?.Substring(11);
                if (!string.IsNullOrWhiteSpace(argServer)) Cfg.Set("servidor", NormalizeList(argServer));
                else if (string.IsNullOrEmpty(argServer))
                {
                    // Endereço que veio de um build antigo (ex.: o IP com certificado próprio): troca pelo deste build.
                    string padrao = NormalizeList(Build.ServidorPadrao);
                    string origem = Cfg.Get("servidorOrigem");
                    bool veioDoBuild = origem == "build" || (origem == "" && Cfg.Get("servidor").Contains(":30911"));
                    if (veioDoBuild && padrao.Length > 0 && Cfg.Get("servidor") != padrao)
                    {
                        Cfg.Set("servidor", padrao);
                        Cfg.Set("certificado", Build.CertificadoPadrao ?? "");
                        Cfg.Set("servidorOrigem", "build");
                    }
                }
                if (!string.IsNullOrEmpty(argServer)) Cfg.Set("servidorOrigem", "manual");
                if (string.IsNullOrEmpty(Cfg.Get("servidor")))
                {
                    string txt = Path.Combine(ExeDir, "servidor.txt");
                    bool temTxt = File.Exists(txt);
                    string s = temTxt ? File.ReadAllText(txt).Trim() : Build.ServidorPadrao;
                    if (!string.IsNullOrWhiteSpace(s)) { Cfg.Set("servidor", NormalizeList(s)); Cfg.Set("servidorOrigem", temTxt ? "manual" : "build"); }
                }
                // Impressão digital do certificado do servidor gravada no build: ninguém precisa "confiar" na mão.
                if (string.IsNullOrEmpty(Cfg.Get("certificado")) && !string.IsNullOrEmpty(Build.CertificadoPadrao)) Cfg.Set("certificado", Build.CertificadoPadrao);
                if (string.IsNullOrEmpty(Cfg.Get("servidor")))
                {
                    string s = AskServer(null);
                    if (s == null) return;
                    Cfg.Set("servidor", s);
                    Cfg.Set("servidorOrigem", "manual");
                }
                Cfg.Save();

                // Só para conferir o visual do menu da bandeja: grava uma imagem e sai.
                string previa = args.FirstOrDefault(x => x.StartsWith("--previa-menu="))?.Substring(14);
                if (!string.IsNullOrEmpty(previa)) { ListaForm.PreviaMenu(previa, args.Contains("--escuro")); return; }
                // Abriu do zero: se o servidor tem versão nova, atualiza antes de mostrar a lista.
                if (args.Contains("--atualizado")) Atualizador.Limpar();
                else if (!args.Contains("--dev") && Atualizador.AtualizarNaAbertura()) return;
                var form = new ListaForm(args.Contains("--dev"));
                var waiter = new Thread(() =>
                {
                    while (show.WaitOne())
                    {
                        try { form.BeginInvoke((Action)form.ShowFromTray); } catch { return; }
                    }
                }) { IsBackground = true };
                waiter.Start();
                Application.Run(form);
                GC.KeepAlive(mutex);
            }
        }

        // Pasta de dados portátil ao lado do .exe; se não der para gravar lá (pasta protegida), usa o perfil do usuário.
        // Diagnóstico: MSN2026.exe --teste-tela mostra a camada de efeitos por 6 s com uma animação simples.
        [MethodImpl(MethodImplOptions.NoInlining)]
        private static void TesteTela()
        {
            DataDir = PickDataDir();
            const string html = "<!doctype html><html><body style='margin:0;background:transparent;overflow:hidden'>" +
                "<div id=b style='position:fixed;left:0;top:40%;width:260px;height:260px;border-radius:50%;background:radial-gradient(#ff3d7f,#ff3d7f00 70%);font:bold 60px sans-serif;color:#fff;display:grid;place-items:center'>MSN</div>" +
                "<script>b.animate([{transform:'translateX(0)'},{transform:'translateX(calc(100vw - 260px))'}],{duration:5000,fill:'both'});" +
                "chrome.webview.addEventListener('message',e=>{});chrome.webview.postMessage({type:'telaPronta'});setTimeout(()=>chrome.webview.postMessage({type:'telaFim'}),5500)</script></body></html>";
            var f = new TelaForm(Screen.PrimaryScreen, null, html);
            var fim = new System.Windows.Forms.Timer { Interval = 6500 };
            fim.Tick += (s, e) => Application.Exit();
            fim.Start();
            f.Tocar("teste");
            Application.Run();
        }

        private static string PickDataDir()
        {
            string dir = Path.Combine(ExeDir, "MSN2026-dados");
            try
            {
                Directory.CreateDirectory(dir);
                string probe = Path.Combine(dir, ".teste");
                File.WriteAllText(probe, "ok");
                File.Delete(probe);
                return dir;
            }
            catch
            {
                dir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "MSN2026");
                Directory.CreateDirectory(dir);
                return dir;
            }
        }

        // As DLLs do WebView2 (assinadas pela Microsoft) vêm dentro do .exe. Elas são gravadas na pasta de
        // dados e carregadas do arquivo, como num programa instalado: carregar DLL direto da memória é
        // um truque que antivírus associam a vírus, e o arquivo em disco mostra a assinatura da Microsoft.
        private static Assembly ResolveEmbedded(object sender, ResolveEventArgs e)
        {
            string name = new AssemblyName(e.Name).Name;
            byte[] dados = Recurso("lib/" + name + ".dll");
            if (dados == null) return null;
            if (DataDir != null)
            {
                try
                {
                    string arq = Path.Combine(PastaBin(), name + ".dll");
                    Extrair(dados, arq);
                    return Assembly.LoadFrom(arq);
                }
                catch { /* sem como gravar: cai para a memória */ }
            }
            return Assembly.Load(dados);
        }

        private static string PastaBin() => Path.Combine(DataDir, "bin", Assembly.GetExecutingAssembly().GetName().Version.ToString());

        private static byte[] Recurso(string nome)
        {
            using (var s = Assembly.GetExecutingAssembly().GetManifestResourceStream(nome))
            {
                if (s == null) return null;
                using (var ms = new MemoryStream()) { s.CopyTo(ms); return ms.ToArray(); }
            }
        }

        // Grava só se não existir ou estiver diferente (atualização do WebView2 ou arquivo corrompido).
        private static void Extrair(byte[] dados, string arq)
        {
            if (File.Exists(arq) && new FileInfo(arq).Length == dados.Length && File.ReadAllBytes(arq).SequenceEqual(dados)) return;
            Directory.CreateDirectory(Path.GetDirectoryName(arq));
            string tmp = arq + ".tmp";
            File.WriteAllBytes(tmp, dados);
            if (File.Exists(arq)) File.Delete(arq);
            File.Move(tmp, arq);
        }

        // Extrai o WebView2Loader.dll (nativo) para a pasta de dados, na arquitetura certa.
        public static string ExtractLoader()
        {
            string arch = RuntimeInformation.ProcessArchitecture == Architecture.Arm64 ? "arm64" : Environment.Is64BitProcess ? "x64" : "x86";
            string dir = Path.Combine(PastaBin(), arch);
            string file = Path.Combine(dir, "WebView2Loader.dll");
            try { Extrair(Recurso("native/" + arch + "/WebView2Loader.dll"), file); }
            catch (IOException) when (File.Exists(file)) { /* em uso por outra janela: o que está lá serve */ }
            return dir;
        }

        // "Sair e apagar os dados": uma segunda cópia do próprio MSN espera a primeira fechar e apaga a
        // pasta (antes era um cmd.exe escondido rodando rmdir — parece coisa de vírus e assusta antivírus).
        private static void ApagarDadosDepois(string[] args)
        {
            string pidTxt = args.First(a => a.StartsWith("--apagar-dados=")).Substring(15);
            string pasta = args.FirstOrDefault(a => a.StartsWith("--pasta="))?.Substring(8) ?? "";
            // Só apaga uma das duas pastas que o MSN usa — nunca um caminho qualquer vindo da linha de comando.
            var permitidas = new[] { Path.Combine(ExeDir, "MSN2026-dados"), Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "MSN2026") };
            string alvo = permitidas.FirstOrDefault(p => string.Equals(Path.GetFullPath(p).TrimEnd('\\'), SafeFull(pasta), StringComparison.OrdinalIgnoreCase));
            if (alvo == null) return;
            if (int.TryParse(pidTxt, out int pid))
            {
                try { using (var p = Process.GetProcessById(pid)) p.WaitForExit(20000); } catch { /* já fechou */ }
            }
            // O motor do Edge (WebView2) ainda segura arquivos por alguns segundos depois que o app fecha.
            for (int i = 0; i < 20 && Directory.Exists(alvo); i++)
            {
                Thread.Sleep(1000);
                try { Directory.Delete(alvo, true); } catch { /* ainda em uso */ }
            }
        }

        private static string SafeFull(string p)
        {
            try { return Path.GetFullPath(p).TrimEnd('\\'); } catch { return ""; }
        }

        // Vários endereços separados por espaço, vírgula ou linha (ex.: o público e o da rede local).
        public static string NormalizeList(string s) =>
            string.Join(" ", (s ?? "").Split(new[] { ' ', ',', ';', '|', '\r', '\n', '\t' }, StringSplitOptions.RemoveEmptyEntries).Select(NormalizeUrl).Where(u => u.Length > 0).Distinct());

        public static string NormalizeUrl(string s)
        {
            s = (s ?? "").Trim().TrimEnd('/');
            if (s.Length == 0) return "";
            if (!Regex.IsMatch(s, "^https?://", RegexOptions.IgnoreCase)) s = "https://" + s;
            return Uri.TryCreate(s, UriKind.Absolute, out var u) ? u.GetLeftPart(UriPartial.Authority) : "";
        }

        public static string Sha256Hex(byte[] data)
        {
            using (var sha = SHA256.Create()) return BitConverter.ToString(sha.ComputeHash(data)).Replace("-", ":");
        }

        public static Icon AppIcon()
        {
            using (var s = Assembly.GetExecutingAssembly().GetManifestResourceStream("app.ico")) return new Icon(s);
        }

        // Pergunta o endereço do servidor (primeira vez ou "Trocar servidor").
        public static string AskServer(string current)
        {
            using (var f = new Form())
            {
                f.Text = "MSN 2026 — servidor";
                f.Icon = AppIcon();
                f.FormBorderStyle = FormBorderStyle.FixedDialog;
                f.MaximizeBox = f.MinimizeBox = false;
                f.StartPosition = FormStartPosition.CenterScreen;
                f.ClientSize = new Size(460, 170);
                f.Font = new Font("Segoe UI", 10f);
                var lbl = new Label { Text = "Qual é o endereço do servidor do MSN 2026?\nEx.: https://203-0-113-10.sslip.io (quem montou o servidor te passa)", Location = new Point(16, 14), Size = new Size(430, 46) };
                var box = new TextBox { Text = current ?? "https://", Location = new Point(16, 66), Width = 428 };
                var ok = new Button { Text = "Conectar", DialogResult = DialogResult.OK, Location = new Point(258, 116), Size = new Size(90, 32) };
                var cancel = new Button { Text = "Cancelar", DialogResult = DialogResult.Cancel, Location = new Point(354, 116), Size = new Size(90, 32) };
                f.Controls.AddRange(new Control[] { lbl, box, ok, cancel });
                f.AcceptButton = ok;
                f.CancelButton = cancel;
                while (f.ShowDialog() == DialogResult.OK)
                {
                    string url = NormalizeUrl(box.Text);
                    if (url.Length > 0) return url;
                    MessageBox.Show(f, "Esse endereço não parece válido.", "MSN 2026", MessageBoxButtons.OK, MessageBoxIcon.Warning);
                }
                return null;
            }
        }
    }

    // Configuração simples em texto ("chave=valor"), guardada na pasta de dados.
    internal sealed class Config
    {
        private readonly string path;
        private readonly System.Collections.Generic.Dictionary<string, string> values = new System.Collections.Generic.Dictionary<string, string>();
        private Config(string path) { this.path = path; }

        public static Config Load(string path)
        {
            var c = new Config(path);
            try
            {
                foreach (var line in File.ReadAllLines(path))
                {
                    int i = line.IndexOf('=');
                    if (i > 0 && !line.StartsWith("#")) c.values[line.Substring(0, i).Trim()] = line.Substring(i + 1).Trim();
                }
            }
            catch { /* primeira vez */ }
            return c;
        }
        public string Get(string k) => values.TryGetValue(k, out var v) ? v : "";
        public void Set(string k, string v) => values[k] = v ?? "";
        public void Save()
        {
            try { File.WriteAllLines(path, new[] { "# Configuração do MSN 2026 (pode apagar para começar do zero)" }.Concat(values.Select(kv => kv.Key + "=" + kv.Value))); }
            catch { /* pasta somente leitura */ }
        }
    }

    // ---------------------------------------------------------------------------------------------
    // Base de todas as janelas: um WebView2 com as regras de segurança do app.
    // Todas as janelas compartilham o mesmo "navegador" interno (mesma sessão e mesmo login).
    // ---------------------------------------------------------------------------------------------
    internal abstract class WebForm : Form
    {
        protected readonly WebView2 web;
        protected readonly bool dev;
        protected static readonly Color Dark = Color.FromArgb(11, 16, 32);
        private static Task<CoreWebView2Environment> envTask;

        /// <summary>Endereço do servidor escolhido pela janela principal (público ou rede local).</summary>
        public static string Server = "";

        protected WebForm(bool dev)
        {
            this.dev = dev;
            Icon = Program.AppIcon();
            // Com vidro: o fundo preto vira "vidro" do Windows (Acrylic) e a página fica transparente por cima.
            BackColor = Vidro ? Color.Black : Dark;
            web = new WebView2 { Dock = DockStyle.Fill, DefaultBackgroundColor = Vidro ? Color.Transparent : Dark };
            Controls.Add(web);
            // Escondida na bandeja ou minimizada: pede ao WebView2 para gastar o mínimo de memória
            // (a página continua rodando e recebendo mensagens; só os caches são enxugados).
            VisibleChanged += (s, e) => AjustarMemoria();
            Resize += (s, e) => AjustarMemoria();
        }

        private void AjustarMemoria()
        {
            try
            {
                var core = web.CoreWebView2;
                if (core == null) return;
                var alvo = Visible && WindowState != FormWindowState.Minimized ? CoreWebView2MemoryUsageTargetLevel.Normal : CoreWebView2MemoryUsageTargetLevel.Low;
                if (core.MemoryUsageTargetLevel != alvo) core.MemoryUsageTargetLevel = alvo;
            }
            catch { /* WebView2 antigo */ }
        }

        // ------------------------------------------------ moldura própria + vidro do Windows 11
        private const int Borda = 5; // faixa para redimensionar (a página desenha a sua; esta vale fora dela)
        // Bordas invisíveis da página → código de "onde o mouse está" do Windows (HTLEFT, HTRIGHT...).
        private static readonly Dictionary<string, int> Lados = new Dictionary<string, int>
        { { "w", 10 }, { "e", 11 }, { "n", 12 }, { "nw", 13 }, { "ne", 14 }, { "s", 15 }, { "sw", 16 }, { "se", 17 } };
        /// <summary>Windows 11 22H2+ tem o fundo de vidro (Acrylic) nativo.</summary>
        public static readonly bool Vidro = Environment.OSVersion.Version.Major >= 10 && Environment.OSVersion.Version.Build >= 22621;
        public static string Sufixo => "&vidro=" + (Vidro ? "1" : "0");

        [StructLayout(LayoutKind.Sequential)] private struct MARGINS { public int L, R, T, B; }
        [DllImport("dwmapi.dll")] private static extern int DwmSetWindowAttribute(IntPtr h, int attr, ref int value, int size);
        [DllImport("dwmapi.dll")] private static extern int DwmExtendFrameIntoClientArea(IntPtr h, ref MARGINS m);
        [DllImport("user32.dll")] private static extern bool ReleaseCapture();
        [DllImport("user32.dll")] private static extern IntPtr SendMessage(IntPtr h, int msg, IntPtr w, IntPtr l);
        [DllImport("user32.dll")] private static extern int GetSystemMetrics(int i);
        [DllImport("user32.dll")] private static extern bool ShowWindow(IntPtr h, int cmd);
        [DllImport("user32.dll")] private static extern bool IsZoomed(IntPtr h);
        [DllImport("user32.dll")] private static extern int GetWindowLong(IntPtr h, int i);
        [DllImport("user32.dll")] private static extern int SetWindowLong(IntPtr h, int i, int v);

        // Sem o estilo "barra de título" do Windows (senão ele desenha os botões dele por baixo dos nossos),
        // mas com borda redimensionável, minimizar e maximizar — mantém sombra, cantos arredondados e "snap".
        protected override CreateParams CreateParams
        {
            get
            {
                var cp = base.CreateParams;
                cp.Style &= ~0x00C00000;                          // WS_CAPTION
                cp.Style |= 0x00040000 | 0x00020000 | 0x00010000; // WS_THICKFRAME | WS_MINIMIZEBOX | WS_MAXIMIZEBOX
                return cp;
            }
        }

        // Maximizar ocupa a área de trabalho (sem cobrir a barra de tarefas).
        private void AjustarMaximizado() { try { MaximizedBounds = Screen.FromHandle(Handle).WorkingArea; } catch { /* ainda sem janela */ } }
        protected override void OnMove(EventArgs e) { base.OnMove(e); AjustarMaximizado(); }
        // Sem moldura do Windows, a área interna é a janela inteira.
        protected override Size SizeFromClientSize(Size clientSize) => clientSize;

        // A janela nasce "encoberta" (o Windows não desenha, mas para o resto ela está aberta) e só aparece
        // quando a página avisa que já está desenhada — sem retângulo cinza nem tela de login piscando.
        // Se a página não avisar (servidor fora do ar, página de erro), aparece sozinha depois de 4 s.
        private bool encoberta;
        private System.Windows.Forms.Timer revelarTimer;
        private void Encobrir()
        {
            int v = 1;
            if (DwmSetWindowAttribute(Handle, 13, ref v, 4) != 0) return; // DWMWA_CLOAK
            encoberta = true;
            revelarTimer = new System.Windows.Forms.Timer { Interval = 4000 };
            revelarTimer.Tick += (s, e) => Revelar();
            revelarTimer.Start();
        }
        // Dá tempo de o quadro da página chegar à tela antes de mostrar a janela.
        private async void RevelarJaJa() { await Task.Delay(60); Revelar(); }
        public void Revelar()
        {
            revelarTimer?.Stop();
            if (!encoberta || !IsHandleCreated) return;
            encoberta = false;
            int v = 0; DwmSetWindowAttribute(Handle, 13, ref v, 4);
        }

        protected override void OnHandleCreated(EventArgs e)
        {
            base.OnHandleCreated(e);
            Encobrir();
            int round = 2; DwmSetWindowAttribute(Handle, 33, ref round, 4);           // cantos arredondados
            if (Vidro)
            {
                var m = new MARGINS { L = -1, R = -1, T = -1, B = -1 };
                DwmExtendFrameIntoClientArea(Handle, ref m);
                int acrylic = 3; DwmSetWindowAttribute(Handle, 38, ref acrylic, 4);      // fundo de vidro
            }
            SetEscuro(false);
        }

        public virtual void SetEscuro(bool escuro) { int v = escuro ? 1 : 0; DwmSetWindowAttribute(Handle, 20, ref v, 4); Invalidate(true); }

        // Tema "Sólido": desliga o vidro do Windows (economiza GPU); a página pinta o fundo.
        private bool vidroLigado = true;
        public void SetVidro(bool ligado)
        {
            if (!Vidro || ligado == vidroLigado) return;
            vidroLigado = ligado;
            int v = ligado ? 3 : 1; DwmSetWindowAttribute(Handle, 38, ref v, 4);
        }

        protected override void WndProc(ref Message m)
        {
            const int WM_NCCALCSIZE = 0x83, WM_NCHITTEST = 0x84, WM_NCPAINT = 0x85, WM_NCACTIVATE = 0x86, WM_SETTEXT = 0x0C, WM_SETICON = 0x80;
            // O Windows ainda tenta pintar a barra de título antiga (texto e botões) por cima do vidro
            // ao ativar a janela, trocar o título/ícone ou trocar o tema. Como não há moldura, não deixamos.
            // Ao restaurar, o WinForms reaplica um tamanho que ele guardou como "área interna" e soma uma
            // moldura que não existe — a janela crescia a cada maximizar/restaurar. O Windows já guarda a
            // posição certa, então apagamos a dele antes que seja usada.
            if (m.Msg == 0x05 || m.Msg == 0x47) EsquecerTamanhoRestaurado(); // WM_SIZE, WM_WINDOWPOSCHANGED
            if (m.Msg == WM_NCPAINT) { m.Result = IntPtr.Zero; return; }
            if (m.Msg == WM_NCACTIVATE) { m.LParam = (IntPtr)(-1); base.WndProc(ref m); return; }
            if (m.Msg == WM_SETTEXT || m.Msg == WM_SETICON)
            {
                const int GWL_STYLE = -16, WS_VISIBLE = 0x10000000;
                int st = GetWindowLong(Handle, GWL_STYLE);
                if ((st & WS_VISIBLE) == 0) { base.WndProc(ref m); return; }
                SetWindowLong(Handle, GWL_STYLE, st & ~WS_VISIBLE);
                base.WndProc(ref m);
                SetWindowLong(Handle, GWL_STYLE, st);
                return;
            }
            if (m.Msg == WM_NCCALCSIZE && m.WParam != IntPtr.Zero)
            {
                // Tira a barra de título e a borda do Windows, mas mantém sombra, cantos e "snap".
                m.Result = IntPtr.Zero;
                return;
            }
            if (m.Msg == WM_NCHITTEST && WindowState == FormWindowState.Normal)
            {
                base.WndProc(ref m);
                var p = PointToClient(new Point((short)(m.LParam.ToInt64() & 0xFFFF), (short)((m.LParam.ToInt64() >> 16) & 0xFFFF)));
                int b = Borda + 2;
                bool l = p.X < b, r = p.X >= ClientSize.Width - b, t = p.Y < b, bo = p.Y >= ClientSize.Height - b;
                int hit = t && l ? 13 : t && r ? 14 : bo && l ? 16 : bo && r ? 17 : l ? 10 : r ? 11 : t ? 12 : bo ? 15 : 1;
                m.Result = (IntPtr)hit;
                return;
            }
            base.WndProc(ref m);
        }
        [StructLayout(LayoutKind.Sequential)] private struct RECTW { public int L, T, R, B; }
        private static readonly FieldInfo CampoRestaurado = typeof(Form).GetField("restoredWindowBoundsSpecified", BindingFlags.Instance | BindingFlags.NonPublic);
        private void EsquecerTamanhoRestaurado() { try { CampoRestaurado?.SetValue(this, BoundsSpecified.None); } catch { /* versão diferente do WinForms */ } }

        // Pedidos da barra de título desenhada pela página.
        private bool JanelaMsg(string type, string json)
        {
            switch (type)
            {
                case "arrastar": ReleaseCapture(); SendMessage(Handle, 0xA1, (IntPtr)2, IntPtr.Zero); return true;
                case "redimensionar":
                    if (WindowState == FormWindowState.Normal && Lados.TryGetValue(Field(json, "lado") ?? "", out int hit))
                    { ReleaseCapture(); SendMessage(Handle, 0xA1, (IntPtr)hit, IntPtr.Zero); }
                    return true;
                // Pelo próprio Windows (ShowWindow): com a moldura própria, o WinForms somava uma borda
                // inexistente ao restaurar e a janela crescia a cada maximizar/restaurar.
                case "minimizar": ShowWindow(Handle, 6); return true;                                   // SW_MINIMIZE
                case "maximizar": AjustarMaximizado(); ShowWindow(Handle, IsZoomed(Handle) ? 9 : 3); return true; // SW_RESTORE / SW_MAXIMIZE
                case "fecharJanela": Close(); return true;
                case "pronta": RevelarJaJa(); return true;
                case "tema": SetEscuro(Field(json, "escuro") == "true"); SetVidro(Field(json, "vidro") != "false"); return true;
                // Efeitos por cima do monitor inteiro (winks e "chamar a atenção"), de qualquer janela do app.
                case "tremer": if (Field(json, "tela") == "true" && !Tela.Ocupado()) TremerTela(); else Tremer(); return true;
                case "telaWink":
                    {
                        string k = Field(json, "key");
                        // Wink próprio (GIF/vídeo do servidor): a camada precisa da sessão para baixar o arquivo.
                        string tk = Field(json, "token");
                        if (!Regex.IsMatch(tk, "^[A-Za-z0-9_-]{0,64}$")) tk = "";
                        if (!Regex.IsMatch(k, "^[A-Za-z0-9_-]{1,44}$") || !Tela.Wink(this, k, tk)) Post("{\"type\":\"telaRecusou\",\"key\":" + Js(k) + "}");
                        Flash();
                        return true;
                    }
            }
            return false;
        }

        private async void TremerTela()
        {
            if (WindowState == FormWindowState.Minimized) WindowState = FormWindowState.Normal;
            if (!Visible) Show();
            Flash();
            await Task.Delay(160); // dá tempo da janela aparecer na "foto" da tela
            Tela.Tremer(this);
        }

        internal static Task<CoreWebView2Environment> Env()
        {
            if (envTask == null)
            {
                CoreWebView2Environment.SetLoaderDllFolderPath(Program.ExtractLoader());
                var opts = // CalculateNativeWinOcclusion desligado: a página continua desenhando com a janela ainda escondida
                // (assim ela já aparece pronta, sem um quadro vazio).
                new CoreWebView2EnvironmentOptions("--autoplay-policy=no-user-gesture-required --disable-features=CalculateNativeWinOcclusion") { Language = "pt-BR" };
                envTask = CoreWebView2Environment.CreateAsync(null, Path.Combine(Program.DataDir, "perfil"), opts);
            }
            return envTask;
        }

        protected async Task<bool> InitWebAsync()
        {
            await web.EnsureCoreWebView2Async(await Env());
            var core = web.CoreWebView2;
            var st = core.Settings;
            st.AreDevToolsEnabled = dev;
            st.IsStatusBarEnabled = false;
            st.IsZoomControlEnabled = true;
            st.IsGeneralAutofillEnabled = false;
            st.IsPasswordAutosaveEnabled = false;
            st.IsNonClientRegionSupportEnabled = true; // "app-region: drag" na barra de título da página
            core.PermissionRequested += OnPermission;
            core.NewWindowRequested += (s, e) => { e.Handled = true; OpenExternal(e.Uri); };
            core.NavigationStarting += OnNavigationStarting;
            core.WebMessageReceived += OnWebMessage;
            core.ServerCertificateErrorDetected += OnCertificateError;
            core.DocumentTitleChanged += (s, e) => OnTitle(core.DocumentTitle);
            return true;
        }

        internal static bool SameOrigin(string uri)
        {
            return Uri.TryCreate(uri, UriKind.Absolute, out var u) && Uri.TryCreate(Server, UriKind.Absolute, out var srv)
                && string.Equals(u.Scheme, srv.Scheme, StringComparison.OrdinalIgnoreCase)
                && string.Equals(u.Host, srv.Host, StringComparison.OrdinalIgnoreCase) && u.Port == srv.Port;
        }

        // Câmera, microfone, notificações e área de transferência: só para o servidor do MSN.
        private void OnPermission(object sender, CoreWebView2PermissionRequestedEventArgs e)
        {
            var allowed = new[]
            {
                CoreWebView2PermissionKind.Camera, CoreWebView2PermissionKind.Microphone, CoreWebView2PermissionKind.Notifications,
                CoreWebView2PermissionKind.ClipboardRead, CoreWebView2PermissionKind.MultipleAutomaticDownloads, CoreWebView2PermissionKind.Autoplay,
            };
            e.State = SameOrigin(e.Uri) && allowed.Contains(e.PermissionKind) ? CoreWebView2PermissionState.Allow : CoreWebView2PermissionState.Deny;
        }

        // Links para outros sites abrem no navegador normal, não dentro do app.
        private void OnNavigationStarting(object sender, CoreWebView2NavigationStartingEventArgs e)
        {
            if (SameOrigin(e.Uri) || e.Uri.StartsWith("about:") || e.Uri.StartsWith("data:")) return;
            e.Cancel = true;
            OpenExternal(e.Uri);
        }

        private void OnWebMessage(object sender, CoreWebView2WebMessageReceivedEventArgs e)
        {
            bool fromServer = SameOrigin(e.Source);
            if (!fromServer && !e.Source.StartsWith("about:") && !e.Source.StartsWith("data:")) return;
            string json = e.WebMessageAsJson;
            string type = Field(json, "type");
            // A página de erro local só pode pedir "tentar de novo" ou "trocar servidor".
            if (!fromServer && type != "retry" && type != "trocar") return;
            if (JanelaMsg(type, json)) return;
            HandleMessage(type, json);
        }

        protected abstract void HandleMessage(string type, string json);
        protected virtual void OnTitle(string title) { }

        // Servidor sem domínio usa certificado próprio: aceita só a impressão digital fixada (ou pergunta uma vez).
        private void OnCertificateError(object sender, CoreWebView2ServerCertificateErrorDetectedEventArgs e)
        {
            if (!SameOrigin(e.RequestUri)) { e.Action = CoreWebView2ServerCertificateErrorAction.Cancel; return; }
            string pem = e.ServerCertificate.ToPemEncoding();
            string b64 = Regex.Replace(pem, "-----[^-]+-----|\\s", "");
            string fp = Program.Sha256Hex(Convert.FromBase64String(b64));
            string pinned = Program.Cfg.Get("certificado");
            if (pinned == fp) { e.Action = CoreWebView2ServerCertificateErrorAction.AlwaysAllow; return; }
            if (pinned.Length > 0) { e.Action = CoreWebView2ServerCertificateErrorAction.Cancel; return; } // diferente do fixado: não confia
            var deferral = e.GetDeferral();
            BeginInvoke((Action)(() =>
            {
                var r = MessageBox.Show(this,
                    "O servidor " + new Uri(Server).Host + " usa um certificado próprio (é normal quando ele não tem domínio registrado).\n\n" +
                    "Só confie se foi você ou alguém de confiança que montou esse servidor.\n\nImpressão digital (SHA-256):\n" + fp + "\n\nConfiar neste servidor?",
                    "MSN 2026 — certificado do servidor", MessageBoxButtons.YesNo, MessageBoxIcon.Warning);
                if (r == DialogResult.Yes)
                {
                    Program.Cfg.Set("certificado", fp);
                    Program.Cfg.Save();
                    e.Action = CoreWebView2ServerCertificateErrorAction.AlwaysAllow;
                }
                else e.Action = CoreWebView2ServerCertificateErrorAction.Cancel;
                deferral.Complete();
            }));
        }

        public void Post(string json) { try { web.CoreWebView2?.PostWebMessageAsJson(json); } catch { /* janela fechando */ } }

        internal static string Field(string json, string name, bool number = false)
        {
            if (number) { var n = Regex.Match(json, "\"" + name + "\"\\s*:\\s*(-?\\d+)"); return n.Success ? n.Groups[1].Value : ""; }
            var b = Regex.Match(json, "\"" + name + "\"\\s*:\\s*(true|false)");
            if (b.Success) return b.Groups[1].Value;
            var m = Regex.Match(json, "\"" + name + "\"\\s*:\\s*\"((?:[^\"\\\\]|\\\\.)*)\"");
            return m.Success ? Regex.Unescape(m.Groups[1].Value) : "";
        }
        protected static string Trim(string s, int n) => s.Length <= n ? s : s.Substring(0, n - 1) + "…";
        public static string Js(string s) => "\"" + (s ?? "").Replace("\\", "\\\\").Replace("\"", "\\\"") + "\"";

        protected static void OpenExternal(string uri)
        {
            if (!Uri.TryCreate(uri, UriKind.Absolute, out var u)) return;
            if (u.Scheme != Uri.UriSchemeHttps && u.Scheme != Uri.UriSchemeHttp && u.Scheme != Uri.UriSchemeMailto) return;
            try { Process.Start(new ProcessStartInfo(u.AbsoluteUri) { UseShellExecute = true }); } catch { /* sem navegador padrão */ }
        }

        // Nudge: sacode a janela de verdade, como o MSN antigo.
        public async void Tremer()
        {
            if (WindowState == FormWindowState.Minimized) WindowState = FormWindowState.Normal;
            if (!Visible) Show();
            var o = Location;
            // ~0,9 s sacudindo e diminuindo aos poucos, como o MSN antigo
            const int passos = 30;
            for (int i = 0; i < passos; i++)
            {
                double forca = 1.0 - (double)i / passos;
                int dx = (int)Math.Round((i % 2 == 0 ? -1 : 1) * 14 * forca);
                int dy = (int)Math.Round((i % 4 < 2 ? -1 : 1) * 6 * forca);
                Location = new Point(o.X + dx, o.Y + dy);
                await Task.Delay(30);
            }
            Location = o;
        }

        [StructLayout(LayoutKind.Sequential)]
        private struct FLASHWINFO { public uint cbSize; public IntPtr hwnd; public uint dwFlags; public uint uCount; public uint dwTimeout; }
        [DllImport("user32.dll")] private static extern bool FlashWindowEx(ref FLASHWINFO pwfi);
        public void Flash() { if (ContainsFocus) return; var f = new FLASHWINFO { cbSize = (uint)Marshal.SizeOf<FLASHWINFO>(), hwnd = Handle, dwFlags = 3 | 12, uCount = 0, dwTimeout = 0 }; FlashWindowEx(ref f); }
        protected void StopFlash() { var f = new FLASHWINFO { cbSize = (uint)Marshal.SizeOf<FLASHWINFO>(), hwnd = Handle, dwFlags = 0 }; FlashWindowEx(ref f); }

        protected static Rectangle FitOnScreen(Rectangle r)
        {
            var area = Screen.FromRectangle(r).WorkingArea;
            int w = Math.Min(r.Width, area.Width), h = Math.Min(r.Height, area.Height);
            int x = Math.Max(area.Left, Math.Min(r.X, area.Right - w)), y = Math.Max(area.Top, Math.Min(r.Y, area.Bottom - h));
            return new Rectangle(x, y, w, h);
        }
        protected static int[] Ints(string s) => s.Split(',').Select(x => int.TryParse(x, out var v) ? v : -1).ToArray();
    }

    // ---------------------------------------------------------------------------------------------
    // Janela principal: a lista de contatos. Compacta (estreita, encostada à direita, como o MSN);
    // maximizada vira a "visão completa". Fica na bandeja e abre as janelas de conversa e de servidor.
    // ---------------------------------------------------------------------------------------------
    internal sealed class ListaForm : WebForm
    {
        private readonly NotifyIcon tray;
        private readonly System.Collections.Generic.Dictionary<string, JanelaForm> janelas = new System.Collections.Generic.Dictionary<string, JanelaForm>();
        private bool exiting;
        private int unread;
        private int cascade;

        private string[] Servers
        {
            get
            {
                var list = Program.Cfg.Get("servidor").Split(' ').Where(x => x.Length > 0).ToArray();
                return list.Length > 0 ? list : new[] { "" };
            }
        }

        public ListaForm(bool dev) : base(dev)
        {
            Text = "MSN 2026";
            MinimumSize = new Size(250, 420);
            StartPosition = FormStartPosition.Manual;
            RestoreWindow();
            tray = new NotifyIcon { Icon = Icon, Text = "MSN 2026", Visible = true, ContextMenuStrip = BuildTrayMenu() };
            tray.DoubleClick += (s, e) => ShowFromTray();
            tray.BalloonTipClicked += (s, e) => ShowFromTray();
            Load += async (s, e) => await InitAsync();
            FormClosing += OnFormClosing;
            Activated += (s, e) => StopFlash();
            // Procura versão nova 20 s depois de abrir e depois a cada 3 horas.
            timerAtualizacao = new System.Windows.Forms.Timer { Interval = 20000 };
            timerAtualizacao.Tick += async (s, e) =>
            {
                timerAtualizacao.Interval = 3 * 60 * 60 * 1000;
                var info = await Task.Run(() => Atualizador.Checar());
                if (Atualizador.TemNova(info)) AvisarAtualizacao(info);
            };
            if (!dev) timerAtualizacao.Start();
        }

        // ---- Atualização: avisa na lista e na bandeja; "Atualizar agora" baixa, troca o .exe e reabre.
        private readonly System.Windows.Forms.Timer timerAtualizacao;
        private Atualizador.Info atualizacao;
        private ItemMenu itemAtualizar;
        private bool atualizando;

        private void AvisarAtualizacao(Atualizador.Info info)
        {
            bool nova = atualizacao == null || atualizacao.Versao != info.Versao;
            atualizacao = info;
            if (itemAtualizar != null) itemAtualizar.Visible = true;
            Post("{\"type\":\"atualizacao\",\"versao\":\"" + info.Versao + "\"}");
            if (nova) tray.ShowBalloonTip(6000, "MSN 2026", "Tem versão nova do MSN! Clique em \"Atualizar agora\" na lista.", ToolTipIcon.None);
        }

        private void FimAtualizacao(string motivo) => Post("{\"type\":\"atualizacaoFim\",\"ok\":false,\"motivo\":" + Js(motivo) + "}");

        private async void AtualizarAgora()
        {
            if (atualizando) return;
            var info = atualizacao ?? await Task.Run(() => Atualizador.Checar());
            if (!Atualizador.TemNova(info)) { FimAtualizacao("Você já está na versão mais nova."); return; }
            if (!Atualizador.PastaGravavel())
            {
                OpenExternal(info.Servidor + "/baixar");
                FimAtualizacao("A pasta do MSN está protegida. Abri o download no navegador: troque o MSN2026.exe antigo pelo novo.");
                return;
            }
            atualizando = true;
            string novo = await Task.Run(() => Atualizador.Baixar(info));
            if (novo != null && Atualizador.Instalar(novo)) { ExitApp(false); return; }
            atualizando = false;
            FimAtualizacao("Não consegui baixar agora. Tente de novo daqui a pouco.");
        }

        // Menu da bandeja no estilo do Windows 11 (desenhado aqui mesmo: leve, sem navegador).
        private readonly MenuModerno estiloMenu = new MenuModerno();
        private ContextMenuStrip menuBandeja;
        private ItemMenu cabecalho;
        private ToolStripSeparator sepStatus;
        private readonly List<ItemMenu> itensStatus = new List<ItemMenu>();
        private string meuStatus = "";
        private static readonly string[][] Status =
        {
            new[] { "online", "Disponível", "#22c55e" }, new[] { "busy", "Ocupado", "#f04452" },
            new[] { "away", "Ausente", "#f5a524" }, new[] { "invisible", "Aparecer offline", "#a1acba" },
        };

        private ContextMenuStrip BuildTrayMenu()
        {
            var m = new ContextMenuStrip { Renderer = estiloMenu, ShowImageMargin = false, ShowCheckMargin = false, Font = new Font("Segoe UI", 9.75f), Padding = new Padding(0, 5, 0, 5) };
            cabecalho = new ItemMenu("MSN 2026") { Cabecalho = true, Subtitulo = "Abrir a lista de contatos", Logo = Icon };
            cabecalho.Click += (s, e) => ShowFromTray();
            m.Items.Add(cabecalho);
            m.Items.Add(sepStatus = MenuModerno.Separador());
            foreach (var st in Status)
            {
                var it = new ItemMenu(st[1]) { Cor = ColorTranslator.FromHtml(st[2]), Tag = st[0], Anel = st[0] == "invisible" };
                it.Click += (s, e) => Post("{\"type\":\"status\",\"status\":" + Js((string)((ToolStripItem)s).Tag) + "}");
                itensStatus.Add(it);
                m.Items.Add(it);
            }
            m.Items.Add(MenuModerno.Separador());
            itemAtualizar = new ItemMenu("Atualizar o MSN agora", "", (s, e) => AtualizarAgora()) { Cor = ColorTranslator.FromHtml("#3b82f6"), Visible = atualizacao != null };
            m.Items.Add(itemAtualizar);
            m.Items.Add(new ItemMenu("Trocar servidor…", "", (s, e) => ChangeServer()));
            m.Items.Add(new ItemMenu("Sair", "", (s, e) => ExitApp(false)));
            m.Items.Add(new ItemMenu("Sair e apagar os dados deste PC…", "", (s, e) => ExitApp(true)) { Perigo = true });
            m.MinimumSize = new Size(MenuModerno.Largura, 0);
            m.Opening += (s, e) => AtualizarMenu();
            m.HandleCreated += (s, e) => MenuModerno.Arredondar(m.Handle);
            menuBandeja = m;
            AtualizarMenu();
            return m;
        }

        public static void PreviaMenu(string arquivo, bool escuro)
        {
            using (var f = new ListaForm(false))
            {
                f.tray.Visible = false;
                f.estiloMenu.Escuro = escuro;
                f.HandleMessage("perfil", "{\"type\":\"perfil\",\"nome\":\"Ana Souza\",\"status\":\"online\"}");
                var m = f.menuBandeja;
                m.Show(new Point(-3000, -3000));
                Application.DoEvents();
                using (var bmp = new Bitmap(m.Width, m.Height))
                {
                    m.DrawToBitmap(bmp, new Rectangle(0, 0, m.Width, m.Height));
                    bmp.Save(arquivo, System.Drawing.Imaging.ImageFormat.Png);
                }
                m.Close();
            }
        }

        // Mostra quem está conectado e o status atual (a página avisa com "perfil").
        private void AtualizarMenu()
        {
            bool logado = meuStatus.Length > 0;
            sepStatus.Visible = logado;
            foreach (var it in itensStatus) { it.Visible = logado; it.Marcado = (string)it.Tag == meuStatus; }
            if (!logado) cabecalho.Subtitulo = "Não conectado";
            menuBandeja?.Invalidate();
        }

        public override void SetEscuro(bool escuro)
        {
            base.SetEscuro(escuro);
            estiloMenu.Escuro = escuro;
            menuBandeja?.Invalidate(true);
        }

        // Testa os endereços em paralelo (até 2,5 s) e usa o primeiro da lista que responder.
        // Assim o mesmo .exe funciona fora de casa (IP público) e dentro dela (IP da rede local).
        private async Task<string> PickServerAsync()
        {
            var list = Servers;
            if (list.Length == 1) return list[0];
            var probes = list.Select(async url =>
            {
                try
                {
                    var u = new Uri(url);
                    using (var c = new System.Net.Sockets.TcpClient())
                    {
                        var connect = c.ConnectAsync(u.Host, u.Port);
                        return await Task.WhenAny(connect, Task.Delay(2500)) == connect && c.Connected;
                    }
                }
                catch { return false; }
            }).ToArray();
            var ok = await Task.WhenAll(probes);
            for (int i = 0; i < list.Length; i++) if (ok[i]) return list[i];
            return list[0];
        }

        private string ListaUrl => Server + "/?app=lista" + Sufixo;

        private async Task InitAsync()
        {
            try
            {
                await InitWebAsync();
            }
            catch (WebView2RuntimeNotFoundException) { FallbackToEdge("Este Windows não tem o componente WebView2."); return; }
            catch (Exception ex) { FallbackToEdge(ex.Message); return; }
            web.CoreWebView2.NavigationCompleted += OnNavigationCompleted;
            Server = await PickServerAsync();
            web.CoreWebView2.Navigate(ListaUrl);
        }

        private void OnNavigationCompleted(object sender, CoreWebView2NavigationCompletedEventArgs e)
        {
            if (e.IsSuccess && atualizacao != null) Post("{\"type\":\"atualizacao\",\"versao\":\"" + atualizacao.Versao + "\"}");
            if (e.IsSuccess || e.WebErrorStatus == CoreWebView2WebErrorStatus.OperationCanceled) return;
            if (!SameOrigin(web.CoreWebView2.Source) && !web.CoreWebView2.Source.StartsWith("about:")) return;
            web.CoreWebView2.NavigateToString(ErrorPage(e.WebErrorStatus.ToString()));
            Revelar();
        }

        private string ErrorPage(string reason)
        {
            string esc(string v) => System.Net.WebUtility.HtmlEncode(v);
            return "<!doctype html><meta charset=utf-8><body style=\"margin:0;height:100vh;display:grid;place-items:center;background:#0b1020;color:#e7eef8;font:15px 'Segoe UI',sans-serif;text-align:center\">"
                + "<div style=\"max-width:440px;padding:24px\"><div style=\"font-size:54px\">📡</div><h2 style=\"margin:8px 0\">Não consegui falar com o servidor</h2>"
                + "<p style=\"color:#9fb0c6\">" + esc(Server) + "<br><small>(" + esc(reason) + ")</small></p>"
                + "<p style=\"color:#9fb0c6\">Confira sua internet e se o servidor está ligado.</p>"
                + "<button onclick=\"chrome.webview.postMessage({type:'retry'})\" style=\"font:inherit;font-weight:700;padding:10px 18px;border:0;border-radius:999px;background:linear-gradient(135deg,#4f8bff,#6a5cff);color:#fff;cursor:pointer\">Tentar de novo</button> "
                + "<button onclick=\"chrome.webview.postMessage({type:'trocar'})\" style=\"font:inherit;padding:10px 18px;border:1px solid #33405e;border-radius:999px;background:transparent;color:#e7eef8;cursor:pointer\">Trocar servidor</button></div>";
        }

        protected override void HandleMessage(string type, string json)
        {
            switch (type)
            {
                case "notify": Balloon(Field(json, "title"), Field(json, "body")); break;
                case "attention": Flash(); break;
                case "badge":
                    int.TryParse(Field(json, "count", true), out unread);
                    tray.Text = unread > 0 ? Trim($"MSN 2026 — {unread} mensagem(ns) nova(s)", 63) : "MSN 2026";
                    break;
                case "janela": AbrirJanela(Field(json, "tipo"), Field(json, "id"), Field(json, "fundo") == "true", Field(json, "extra")); break;
                case "logout": foreach (var j in janelas.Values.ToList()) j.Close(); meuStatus = ""; AtualizarMenu(); Tocando.Ligar(null, false); break;
                case "perfil":
                    meuStatus = Status.Any(x => x[0] == Field(json, "status")) ? Field(json, "status") : "";
                    string nome = Trim(Regex.Replace(Field(json, "nome"), @"\s+", " ").Trim(), 34);
                    string rotulo = Status.FirstOrDefault(x => x[0] == meuStatus)?[1] ?? "";
                    cabecalho.Subtitulo = nome.Length > 0 ? nome + " · " + rotulo : rotulo;
                    AtualizarMenu();
                    break;
                case "retry": RetryAsync(); break;
                case "trocar": ChangeServer(); break;
                case "atualizar": AtualizarAgora(); break;
                case "google": EntrarGoogle(Field(json, "vincular")); break;
                case "musicaAuto": Tocando.Ligar(t => Post("{\"type\":\"tocando\",\"texto\":" + Js(t) + "}"), Field(json, "on") == "true"); break;
            }
        }

        // Entrar com o Google: o Google não aceita login dentro de WebView, então abrimos o navegador do sistema
        // e esperamos a resposta num endereço só deste PC (127.0.0.1, porta aleatória) — RFC 8252.
        // O "n" aleatório garante que só o pedido que ESTE app abriu é aceito.
        private TcpListener googleEscuta;
        private async void EntrarGoogle(string vincular)
        {
            try { googleEscuta?.Stop(); } catch { /* já parado */ }
            var escuta = new TcpListener(IPAddress.Loopback, 0);
            try { escuta.Start(); } catch { return; }
            googleEscuta = escuta;
            var bytes = new byte[24];
            using (var rng = RandomNumberGenerator.Create()) rng.GetBytes(bytes);
            string n = Convert.ToBase64String(bytes).TrimEnd('=').Replace('+', '-').Replace('/', '_');
            int porta = ((IPEndPoint)escuta.LocalEndpoint).Port;
            string extra = Regex.IsMatch(vincular ?? "", "^[A-Za-z0-9_-]{8,64}$") ? "&vincular=" + vincular : "";
            OpenExternal(Server + "/api/google/inicio?porta=" + porta + "&n=" + n + extra);
            var limite = Task.Delay(TimeSpan.FromMinutes(5));
            try
            {
                while (true)
                {
                    var aceitar = escuta.AcceptTcpClientAsync();
                    if (await Task.WhenAny(aceitar, limite) != aceitar) break;
                    using (var cli = await aceitar)
                    {
                        var fluxo = cli.GetStream();
                        var buf = new byte[4096];
                        int lidos = 0;
                        var leitura = Task.Run(async () =>
                        {
                            while (lidos < buf.Length)
                            {
                                int r = await fluxo.ReadAsync(buf, lidos, buf.Length - lidos);
                                if (r <= 0) break;
                                lidos += r;
                                if (Array.IndexOf(buf, (byte)10, 0, lidos) >= 0) break;
                            }
                        });
                        await Task.WhenAny(leitura, Task.Delay(5000));
                        string linha = Encoding.ASCII.GetString(buf, 0, lidos).Split((char)10)[0];
                        var m = Regex.Match(linha, @"^GET /msn-google\?t=([A-Za-z0-9_-]{8,64})&n=([A-Za-z0-9_-]{16,64}) HTTP/1\.[01]");
                        bool ok = m.Success && m.Groups[2].Value == n;
                        string corpo = "<!doctype html><meta charset=utf-8><title>MSN 2026</title><body style=\"margin:0;min-height:100vh;display:grid;place-items:center;background:#0b1020;color:#e7eef8;font:16px 'Segoe UI',sans-serif;text-align:center\"><div>"
                            + (ok ? "<h1 style=\"font-size:22px\">Pronto! ✔</h1><p style=\"color:#9fb0c6\">Pode fechar esta aba e voltar para o MSN 2026.</p>"
                                  : "<h1 style=\"font-size:22px\">Hmm…</h1><p style=\"color:#9fb0c6\">Este link não é deste MSN 2026.</p>") + "</div>";
                        byte[] html = Encoding.UTF8.GetBytes(corpo);
                        byte[] cab = Encoding.ASCII.GetBytes((ok || m.Success ? "HTTP/1.1 200 OK" : "HTTP/1.1 404 Not Found")
                            + "\r\nContent-Type: text/html; charset=utf-8\r\nCache-Control: no-store\r\nReferrer-Policy: no-referrer\r\nContent-Length: " + html.Length + "\r\nConnection: close\r\n\r\n");
                        try { await fluxo.WriteAsync(cab, 0, cab.Length); await fluxo.WriteAsync(html, 0, html.Length); } catch { /* navegador fechou */ }
                        if (ok)
                        {
                            Post("{\"type\":\"googleTicket\",\"ticket\":" + Js(m.Groups[1].Value) + ",\"n\":" + Js(n) + "}");
                            ShowFromTray();
                            break;
                        }
                    }
                }
            }
            catch { /* escuta parada */ }
            finally
            {
                try { escuta.Stop(); } catch { /* já parado */ }
                if (googleEscuta == escuta) googleEscuta = null;
            }
        }

        public void Balloon(string title, string body)
        {
            if (Visible && WindowState != FormWindowState.Minimized && ContainsFocus) return;
            tray.ShowBalloonTip(5000, Trim(title, 60), Trim(body, 200), ToolTipIcon.None);
        }

        private async void RetryAsync()
        {
            Server = await PickServerAsync();
            web.CoreWebView2.Navigate(ListaUrl);
        }

        // Abre (ou traz para frente) a janela de uma conversa ou de um servidor.
        public void AbrirJanela(string tipo, string id, bool fundo, string extra)
        {
            if ((tipo != "conversa" && tipo != "servidor") || string.IsNullOrEmpty(id) || id.Length > 300) return;
            if (!Regex.IsMatch(extra ?? "", "^[A-Za-z0-9=&_-]{0,80}$")) extra = "";
            string key = tipo + ":" + id;
            if (janelas.TryGetValue(key, out var j) && !j.IsDisposed)
            {
                if (!fundo) j.Trazer();
                else j.Flash();
                if (extra.Contains("tremer=1")) j.Post("{\"type\":\"tremerAgora\"}");
                if (extra.Contains("atender=")) j.Post("{\"type\":\"atender\",\"video\":" + (extra.Contains("atender=video") ? "true" : "false") + "}");
                var wk = Regex.Match(extra, "wink=([A-Za-z0-9_-]+)");
                if (wk.Success) j.Post("{\"type\":\"wink\",\"wink\":" + Js(wk.Groups[1].Value) + "}");
                return;
            }
            string url = Server + "/?app=" + tipo + "&id=" + Uri.EscapeDataString(id) + (extra.Length > 0 ? "&" + extra : "") + Sufixo;
            j = new JanelaForm(this, tipo, key, url, fundo, dev, cascade++ % 6);
            janelas[key] = j;
            j.FormClosed += (s, e) => { janelas.Remove(key); AvisarJanelas(); };
            j.Show();
            if (fundo) j.Flash();
            AvisarJanelas();
        }

        // Conta para a lista quais conversas já estão abertas em janela (para não tocar som em dobro).
        private void AvisarJanelas()
        {
            var ids = janelas.Keys.Where(k => k.StartsWith("conversa:")).Select(k => Js(k.Substring(9)));
            Post("{\"type\":\"janelas\",\"abertas\":[" + string.Join(",", ids) + "]}");
        }

        private void ChangeServer()
        {
            ShowFromTray();
            string s = Program.AskServer(Server);
            if (s == null || s == Server) return;
            foreach (var j in janelas.Values.ToList()) j.Close();
            Program.Cfg.Set("servidor", s);
            Program.Cfg.Set("certificado", "");
            Program.Cfg.Set("servidorOrigem", "manual");
            Program.Cfg.Save();
            Server = s;
            web.CoreWebView2?.Navigate(ListaUrl);
        }

        // Plano B: Windows sem WebView2 abre o MSN no Edge em modo aplicativo (mesma pasta de dados).
        private void FallbackToEdge(string reason)
        {
            Program.RegistrarErro(new Exception("Não consegui abrir o WebView2: " + reason));
            try
            {
                string profile = Path.Combine(Program.DataDir, "edge");
                Process.Start(new ProcessStartInfo("msedge", $"--app={Servers[0]} --user-data-dir=\"{profile}\" --no-first-run --no-default-browser-check") { UseShellExecute = true });
            }
            catch
            {
                MessageBox.Show("Não consegui abrir o MSN 2026: " + reason + "\n\nInstale o \"Microsoft Edge WebView2 Runtime\" (gratuito, da Microsoft) e tente de novo:\nhttps://go.microsoft.com/fwlink/p/?LinkId=2124703",
                    "MSN 2026", MessageBoxButtons.OK, MessageBoxIcon.Error);
            }
            exiting = true;
            Close();
        }

        public void ShowFromTray()
        {
            Show();
            if (WindowState == FormWindowState.Minimized) WindowState = FormWindowState.Normal;
            Activate();
            BringToFront();
        }

        // Fechar no X manda para a bandeja, como o MSN antigo. Sair de verdade é pelo menu da bandeja.
        private void OnFormClosing(object sender, FormClosingEventArgs e)
        {
            if (!exiting && e.CloseReason == CloseReason.UserClosing)
            {
                e.Cancel = true;
                Hide();
                if (Program.Cfg.Get("avisoBandeja") != "1")
                {
                    tray.ShowBalloonTip(6000, "O MSN 2026 continua aberto", "Ele fica aqui na bandeja para avisar de mensagens. Para sair, clique com o botão direito no ícone.", ToolTipIcon.Info);
                    Program.Cfg.Set("avisoBandeja", "1");
                    Program.Cfg.Save();
                }
                return;
            }
            SaveWindow();
            tray.Visible = false;
        }

        private void ExitApp(bool wipe)
        {
            if (wipe)
            {
                var r = MessageBox.Show(this,
                    "Isso fecha o MSN 2026 e apaga deste computador a pasta:\n" + Program.DataDir + "\n\n(sessão, configurações e cache). Sua conta e suas conversas no servidor não são apagadas.\n\nContinuar?",
                    "MSN 2026", MessageBoxButtons.YesNo, MessageBoxIcon.Question);
                if (r != DialogResult.Yes) return;
                try
                {
                    string args = $"--apagar-dados={Process.GetCurrentProcess().Id} \"--pasta={Program.DataDir.TrimEnd('\\')}\"";
                    Process.Start(new ProcessStartInfo(Application.ExecutablePath, args) { UseShellExecute = false, WorkingDirectory = Program.ExeDir });
                }
                catch (Exception ex) { Program.RegistrarErro(ex); }
            }
            exiting = true;
            if (!wipe) SaveWindow();
            tray.Visible = false;
            Application.Exit();
        }

        // Janela compacta (estreita e alta) encostada à direita da tela, como o MSN.
        private void RestoreWindow()
        {
            var area = Screen.PrimaryScreen.WorkingArea;
            int h = Math.Min(600, area.Height - 60);
            Bounds = new Rectangle(area.Right - 300 - 40, area.Top + Math.Max(20, (area.Height - h) / 3), 300, h);
            var p = Ints(Program.Cfg.Get("listaWlm"));
            if (p.Length >= 4 && p.Take(4).All(v => v != -1))
            {
                var r = new Rectangle(p[0], p[1], Math.Max(250, p[2]), Math.Max(420, p[3]));
                if (Screen.AllScreens.Any(s => s.WorkingArea.IntersectsWith(r))) Bounds = FitOnScreen(r);
                if (p.Length >= 5 && p[4] == 1) WindowState = FormWindowState.Maximized;
            }
        }

        private void SaveWindow()
        {
            var b = WindowState == FormWindowState.Normal ? Bounds : RestoreBounds;
            Program.Cfg.Set("listaWlm", $"{b.X},{b.Y},{b.Width},{b.Height},{(WindowState == FormWindowState.Maximized ? 1 : 0)}");
            Program.Cfg.Save();
        }

        public Rectangle ProximaPosicao(string tipo, int n)
        {
            var area = Screen.FromControl(this).WorkingArea;
            var tam = Ints(Program.Cfg.Get(tipo == "servidor" ? "janelaServidor" : "conversaWlm"));
            int w = tam.Length >= 2 && tam[0] > 0 ? tam[0] : (tipo == "servidor" ? 1020 : 520);
            int h = tam.Length >= 2 && tam[1] > 0 ? tam[1] : (tipo == "servidor" ? 660 : 470);
            int x = Math.Max(area.Left + 20, Left - w - 24) - n * 26;
            int y = area.Top + 60 + n * 26;
            return FitOnScreen(new Rectangle(x, y, w, h));
        }
    }

    // ---------------------------------------------------------------------------------------------
    // Janela de conversa (ou de servidor): uma janela de verdade do Windows para cada uma, como o MSN.
    // ---------------------------------------------------------------------------------------------
    internal sealed class JanelaForm : WebForm
    {
        private readonly ListaForm lista;
        private readonly string tipo;
        private readonly string url;
        private readonly bool fundo;
        private int larguraAntesDaChamada;

        public JanelaForm(ListaForm lista, string tipo, string key, string url, bool fundo, bool dev, int n) : base(dev)
        {
            this.lista = lista;
            this.tipo = tipo;
            this.url = url;
            this.fundo = fundo;
            Text = tipo == "servidor" ? "Servidor — MSN 2026" : "Conversa — MSN 2026";
            MinimumSize = tipo == "servidor" ? new Size(420, 420) : new Size(340, 360);
            StartPosition = FormStartPosition.Manual;
            Bounds = lista.ProximaPosicao(tipo, n);
            Load += async (s, e) =>
            {
                try { await InitWebAsync(); web.CoreWebView2.Navigate(url); }
                catch (Exception ex) { Program.RegistrarErro(ex); MessageBox.Show(ex.Message, "MSN 2026"); Close(); }
            };
            Activated += (s, e) => StopFlash();
            FormClosing += (s, e) =>
            {
                var b = WindowState == FormWindowState.Normal ? Bounds : RestoreBounds;
                int w = larguraAntesDaChamada > 0 ? larguraAntesDaChamada : b.Width;
                Program.Cfg.Set(tipo == "servidor" ? "janelaServidor" : "conversaWlm", $"{w},{b.Height}");
                Program.Cfg.Save();
            };
        }

        // Aberta "por trás" (mensagem chegando): aparece na barra de tarefas piscando, sem roubar o foco.
        protected override bool ShowWithoutActivation => fundo;

        public void Trazer()
        {
            if (WindowState == FormWindowState.Minimized) WindowState = FormWindowState.Normal;
            Show();
            Activate();
            BringToFront();
        }

        protected override void OnTitle(string title)
        {
            if (!string.IsNullOrWhiteSpace(title) && !title.StartsWith("data:") && !title.StartsWith("about:")) Text = title;
        }

        protected override void HandleMessage(string type, string json)
        {
            switch (type)
            {
                case "fechar": Close(); break;
                case "attention": Flash(); break;
                case "notify": lista.Balloon(Field(json, "title"), Field(json, "body")); break;
                case "janela": lista.AbrirJanela(Field(json, "tipo"), Field(json, "id"), Field(json, "fundo") == "true", Field(json, "extra")); break;
                case "chamada": Chamada(Field(json, "ativa") == "true"); break;
                case "trazer": Trazer(); break;
            }
        }

        // "Chamar atenção" na tela inteira: traz a conversa (sem roubar o foco) e sacode o monitor todo.
        // Em chamada, a janela da conversa alarga para caber o vídeo ao lado (como a webcam do MSN).
        private void Chamada(bool ativa)
        {
            if (tipo != "conversa" || WindowState == FormWindowState.Maximized) return;
            if (ativa && larguraAntesDaChamada == 0)
            {
                larguraAntesDaChamada = Width;
                Bounds = FitOnScreen(new Rectangle(Left - 220, Top, Width + 440, Math.Max(Height, 560)));
            }
            else if (!ativa && larguraAntesDaChamada > 0)
            {
                Bounds = FitOnScreen(new Rectangle(Left + 220, Top, larguraAntesDaChamada, Height));
                larguraAntesDaChamada = 0;
            }
        }
    }

    // ---------------------------------------------------------------------------------------------
    // Menu no estilo do Windows 11: cantos arredondados, linha selecionada em "pílula", ícones de
    // traço (fonte de ícones do próprio Windows) e tema claro/escuro igual ao do app.
    // ---------------------------------------------------------------------------------------------
    internal sealed class ItemMenu : ToolStripMenuItem
    {
        public string Glifo = "";
        public Color Cor { get; set; } = Color.Empty;  // bolinha de status no lugar do ícone
        public bool Perigo, Marcado, Anel;
        public string Subtitulo = "";
        private Icon logo;
        private bool cabecalho;
        public Bitmap LogoImg { get; private set; }
        public Icon Logo { get => logo; set { logo = value; LogoImg = value == null ? null : new Icon(value, 32, 32).ToBitmap(); } }
        public bool Cabecalho { get => cabecalho; set { cabecalho = value; Height = value ? 54 : 34; } }

        public ItemMenu(string texto, string glifo = "", EventHandler clique = null) : base(texto)
        {
            Glifo = glifo;
            if (clique != null) Click += clique;
            AutoSize = false;
            Size = new Size(MenuModerno.Largura, 34);
        }
    }

    internal sealed class MenuModerno : ToolStripRenderer
    {
        public const int Largura = 290;
        public bool Escuro;

        private Color Fundo => Escuro ? Color.FromArgb(39, 40, 44) : Color.FromArgb(251, 251, 253);
        private Color Linha => Escuro ? Color.FromArgb(62, 64, 70) : Color.FromArgb(228, 230, 236);
        private Color Selecao => Escuro ? Color.FromArgb(58, 60, 67) : Color.FromArgb(236, 239, 246);
        private Color Texto => Escuro ? Color.FromArgb(242, 244, 248) : Color.FromArgb(22, 25, 32);
        private Color Suave => Escuro ? Color.FromArgb(158, 164, 176) : Color.FromArgb(104, 112, 126);
        private Color Perigo => Escuro ? Color.FromArgb(255, 118, 118) : Color.FromArgb(196, 43, 50);
        private Color Destaque => Escuro ? Color.FromArgb(110, 149, 255) : Color.FromArgb(47, 107, 255);

        private static Font icones;
        private static Font Icones
        {
            get
            {
                if (icones != null) return icones;
                foreach (var nome in new[] { "Segoe Fluent Icons", "Segoe MDL2 Assets" })
                {
                    var f = new Font(nome, 10.5f);
                    if (f.Name == nome) return icones = f;
                    f.Dispose();
                }
                return icones = new Font("Segoe UI Symbol", 10.5f);
            }
        }

        public static ToolStripSeparator Separador() => new ToolStripSeparator { AutoSize = false, Height = 11 };

        [DllImport("dwmapi.dll")] private static extern int DwmSetWindowAttribute(IntPtr h, int attr, ref int value, int size);
        public static void Arredondar(IntPtr h) { try { int v = 2; DwmSetWindowAttribute(h, 33, ref v, 4); } catch { /* Windows 10 */ } }

        protected override void Initialize(ToolStrip ts)
        {
            base.Initialize(ts);
            ts.BackColor = Fundo;
        }

        protected override void OnRenderToolStripBackground(ToolStripRenderEventArgs e)
        {
            e.ToolStrip.BackColor = Fundo;
            e.Graphics.Clear(Fundo);
        }

        // No Windows 11 o próprio sistema desenha a borda fina junto com os cantos arredondados.
        protected override void OnRenderToolStripBorder(ToolStripRenderEventArgs e)
        {
            if (Environment.OSVersion.Version.Build >= 22000) return;
            using (var p = new Pen(Linha)) e.Graphics.DrawRectangle(p, 0, 0, e.ToolStrip.Width - 1, e.ToolStrip.Height - 1);
        }

        protected override void OnRenderSeparator(ToolStripSeparatorRenderEventArgs e)
        {
            int y = e.Item.Height / 2;
            using (var p = new Pen(Linha)) e.Graphics.DrawLine(p, 14, y, e.Item.Width - 14, y);
        }

        protected override void OnRenderMenuItemBackground(ToolStripItemRenderEventArgs e)
        {
            if (!e.Item.Selected || !e.Item.Enabled) return;
            var g = e.Graphics;
            g.SmoothingMode = System.Drawing.Drawing2D.SmoothingMode.AntiAlias;
            var r = new Rectangle(5, 1, e.Item.Width - 11, e.Item.Height - 3);
            using (var path = Pilula(r, 6))
            using (var b = new SolidBrush(Selecao)) g.FillPath(b, path);
            // Tracinho de destaque à esquerda, como no Windows 11
            using (var path = Pilula(new Rectangle(5, e.Item.Height / 2 - 8, 3, 16), 1))
            using (var b = new SolidBrush(((e.Item as ItemMenu)?.Perigo ?? false) ? Perigo : Destaque)) g.FillPath(b, path);
        }

        protected override void OnRenderItemText(ToolStripItemTextRenderEventArgs e)
        {
            var it = e.Item as ItemMenu;
            var g = e.Graphics;
            int h = e.Item.Height;
            var flags = TextFormatFlags.VerticalCenter | TextFormatFlags.Left | TextFormatFlags.EndEllipsis | TextFormatFlags.NoPrefix;
            if (it == null) { TextRenderer.DrawText(g, e.Text, e.TextFont, e.TextRectangle, Texto, flags); return; }

            if (it.Cabecalho)
            {
                if (it.LogoImg != null) { g.InterpolationMode = System.Drawing.Drawing2D.InterpolationMode.HighQualityBicubic; g.DrawImage(it.LogoImg, new Rectangle(16, (h - 28) / 2, 28, 28)); }
                using (var negrito = new Font(e.TextFont.FontFamily, 10.5f, FontStyle.Bold))
                    TextRenderer.DrawText(g, it.Text, negrito, new Rectangle(54, 8, it.Width - 66, 20), Texto, flags);
                using (var pequena = new Font(e.TextFont.FontFamily, 8.75f))
                    TextRenderer.DrawText(g, it.Subtitulo, pequena, new Rectangle(54, 27, it.Width - 66, 18), Suave, flags);
                return;
            }

            var cor = it.Perigo ? Perigo : Texto;
            if (!it.Cor.IsEmpty)
            {
                g.SmoothingMode = System.Drawing.Drawing2D.SmoothingMode.AntiAlias;
                if (it.Anel) using (var p = new Pen(it.Cor, 2f)) g.DrawEllipse(p, 22, h / 2 - 4, 8, 8);
                else using (var b = new SolidBrush(it.Cor)) g.FillEllipse(b, 21, h / 2 - 5, 10, 10);
            }
            else if (it.Glifo.Length > 0)
                TextRenderer.DrawText(g, it.Glifo, Icones, new Rectangle(14, 0, 24, h), it.Perigo ? Perigo : Suave, TextFormatFlags.VerticalCenter | TextFormatFlags.HorizontalCenter | TextFormatFlags.NoPadding);
            TextRenderer.DrawText(g, it.Text, e.TextFont, new Rectangle(46, 0, it.Width - (it.Marcado ? 80 : 54), h), cor, flags);
            if (it.Marcado)
                TextRenderer.DrawText(g, "", Icones, new Rectangle(it.Width - 40, 0, 24, h), Destaque, TextFormatFlags.VerticalCenter | TextFormatFlags.HorizontalCenter | TextFormatFlags.NoPadding);
        }

        private static System.Drawing.Drawing2D.GraphicsPath Pilula(Rectangle r, int raio)
        {
            int d = raio * 2;
            var p = new System.Drawing.Drawing2D.GraphicsPath();
            p.AddArc(r.X, r.Y, d, d, 180, 90);
            p.AddArc(r.Right - d, r.Y, d, d, 270, 90);
            p.AddArc(r.Right - d, r.Bottom - d, d, d, 0, 90);
            p.AddArc(r.X, r.Bottom - d, d, d, 90, 90);
            p.CloseFigure();
            return p;
        }
    }
}
