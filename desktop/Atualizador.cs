// Atualização automática do MSN 2026.
// O servidor informa a versão do .exe que ele tem (/api/app/versao). Se for mais nova que a deste:
//  - ao abrir: baixa, confere e já abre a versão nova (o usuário só vê "Atualizando…");
//  - com o app aberto: mostra "Atualizar agora" na lista e no menu da bandeja.
// Conferências antes de trocar: tamanho, SHA-256 informado pelo servidor, ASSINATURA digital de quem compilou
// (chave pública embutida no .exe), "MZ" do executável e a versão gravada (nunca volta para uma mais velha).
// O Windows deixa renomear um .exe em uso: o atual vira MSN2026.exe.antigo e o novo entra no lugar.
using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Linq;
using System.Net;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;

namespace Msn2026
{
    internal static class Atualizador
    {
        public sealed class Info
        {
            public long Versao;
            public string Sha256 = "";
            public long Tamanho;
            public string Servidor = "";
            public string Assinatura = "";
        }

        public static long Atual => long.TryParse(Build.Versao, out var v) ? v : 0;
        private const string Prefixo = "MSN2026-VERSAO:";
        internal static readonly string MarcaPropria = Build.Marca; // garante a marca dentro do .exe

        static Atualizador()
        {
            try { ServicePointManager.SecurityProtocol |= SecurityProtocolType.Tls12 | (SecurityProtocolType)12288; } catch { /* sem TLS 1.3 */ }
            // Certificado válido passa; certificado próprio só se for o fixado no app (servidor da rede local).
            ServicePointManager.ServerCertificateValidationCallback = (s, cert, chain, erros) =>
            {
                if (erros == System.Net.Security.SslPolicyErrors.None) return true;
                string fixo = Program.Cfg?.Get("certificado") ?? "";
                return cert != null && fixo.Length > 0 && Program.Sha256Hex(cert.GetRawCertData()) == fixo;
            };
        }

        private static string[] Servidores =>
            (Program.Cfg?.Get("servidor") ?? "").Split(' ').Where(x => x.StartsWith("http", StringComparison.OrdinalIgnoreCase)).ToArray();

        // Pergunta a versão para cada servidor da lista (o primeiro que responder vale).
        public static Info Checar(int timeoutMs = 4000)
        {
            foreach (string srv in Servidores)
            {
                try
                {
                    var req = (HttpWebRequest)WebRequest.Create(srv.TrimEnd('/') + "/api/app/versao");
                    req.Timeout = timeoutMs;
                    req.ReadWriteTimeout = timeoutMs;
                    req.UserAgent = "MSN2026/" + Build.Versao;
                    using (var resp = (HttpWebResponse)req.GetResponse())
                    using (var sr = new StreamReader(resp.GetResponseStream(), Encoding.UTF8))
                    {
                        string json = sr.ReadToEnd();
                        if (json.Length > 4096) continue;
                        var v = Regex.Match(json, "\"versao\"\\s*:\\s*\"?(\\d{8,14})");
                        var h = Regex.Match(json, "\"sha256\"\\s*:\\s*\"([0-9a-f]{64})\"");
                        var t = Regex.Match(json, "\"tamanho\"\\s*:\\s*(\\d+)");
                        var a = Regex.Match(json, "\"assinatura\"\\s*:\\s*\"([A-Za-z0-9+/=]{200,1400})\"");
                        if (!v.Success || !h.Success || !t.Success) continue;
                        return new Info { Versao = long.Parse(v.Groups[1].Value), Sha256 = h.Groups[1].Value, Tamanho = long.Parse(t.Groups[1].Value), Servidor = srv.TrimEnd('/'), Assinatura = a.Success ? a.Groups[1].Value : "" };
                    }
                }
                catch { /* tenta o próximo */ }
            }
            return null;
        }

        public static bool TemNova(Info i) => i != null && i.Versao > Atual;

        public static bool PastaGravavel()
        {
            try
            {
                string p = Path.Combine(Program.ExeDir, ".msn-teste-" + Process.GetCurrentProcess().Id);
                File.WriteAllText(p, "ok");
                File.Delete(p);
                return true;
            }
            catch { return false; }
        }

        // O .exe novo precisa estar assinado pela chave de quem compilou este (a pública vem no Build.cs).
        // Sem isso, quem invadisse o servidor poderia distribuir um .exe falso para todo mundo.
        public static bool AssinaturaConfere(byte[] dados, string assinaturaB64)
        {
            if (string.IsNullOrEmpty(Build.ChaveAtualizacao) || string.IsNullOrEmpty(assinaturaB64)) return false;
            try
            {
                byte[] sig = Convert.FromBase64String(assinaturaB64);
                using (var rsa = new RSACryptoServiceProvider())
                {
                    rsa.PersistKeyInCsp = false;
                    rsa.FromXmlString(Build.ChaveAtualizacao);
                    return rsa.VerifyData(dados, CryptoConfig.MapNameToOID("SHA256"), sig);
                }
            }
            catch { return false; }
        }

        // Versão gravada dentro de um .exe do MSN 2026 (a constante Build.Marca fica no arquivo em UTF-16).
        public static long VersaoDoArquivo(byte[] exe)
        {
            byte[] marca = Encoding.Unicode.GetBytes(Prefixo);
            for (int i = 0; i + marca.Length + 28 <= exe.Length; i++)
            {
                int k = 0;
                while (k < marca.Length && exe[i + k] == marca[k]) k++;
                if (k < marca.Length) continue;
                var sb = new StringBuilder();
                for (int j = i + marca.Length; j + 1 < exe.Length && sb.Length < 14; j += 2)
                {
                    char c = (char)(exe[j] | exe[j + 1] << 8);
                    if (c < '0' || c > '9') break;
                    sb.Append(c);
                }
                if (sb.Length >= 8 && long.TryParse(sb.ToString(), out long v)) return v;
            }
            return 0;
        }

        // Baixa e confere. Devolve o caminho do .exe novo (ao lado do atual) ou null.
        public static string Baixar(Info info)
        {
            if (info == null || info.Tamanho < 100_000 || info.Tamanho > 60_000_000) return null;
            try
            {
                var req = (HttpWebRequest)WebRequest.Create(info.Servidor + "/baixar");
                req.Timeout = 20000;
                req.ReadWriteTimeout = 30000;
                req.UserAgent = "MSN2026/" + Build.Versao;
                byte[] dados;
                using (var resp = (HttpWebResponse)req.GetResponse())
                using (var s = resp.GetResponseStream())
                using (var ms = new MemoryStream((int)info.Tamanho))
                {
                    var buf = new byte[81920];
                    int n;
                    while ((n = s.Read(buf, 0, buf.Length)) > 0)
                    {
                        ms.Write(buf, 0, n);
                        if (ms.Length > info.Tamanho) return null;
                    }
                    dados = ms.ToArray();
                }
                if (dados.Length != info.Tamanho || dados[0] != 'M' || dados[1] != 'Z') return null;
                string hash;
                using (var sha = SHA256.Create()) hash = BitConverter.ToString(sha.ComputeHash(dados)).Replace("-", "").ToLowerInvariant();
                if (hash != info.Sha256) return null;
                if (!AssinaturaConfere(dados, info.Assinatura)) return null;
                if (VersaoDoArquivo(dados) != info.Versao || info.Versao <= Atual) return null;
                string novo = Path.Combine(Program.ExeDir, "MSN2026.exe.novo");
                File.WriteAllBytes(novo, dados);
                return novo;
            }
            catch { return null; }
        }

        // Troca o .exe e abre a versão nova. Quem chama fecha este processo logo em seguida.
        public static bool Instalar(string novo)
        {
            string exe = Application.ExecutablePath;
            string antigo = exe + ".antigo";
            try
            {
                try { if (File.Exists(antigo)) File.Delete(antigo); }
                catch { antigo = exe + "." + DateTime.Now.Ticks + ".antigo"; }
                File.Move(exe, antigo);
                try { File.Move(novo, exe); }
                catch { File.Move(antigo, exe); throw; }
                Process.Start(new ProcessStartInfo(exe, "--atualizado") { UseShellExecute = false, WorkingDirectory = Program.ExeDir });
                return true;
            }
            catch
            {
                try { File.Delete(novo); } catch { /* fica para a próxima */ }
                return false;
            }
        }

        // Apaga as sobras de atualizações anteriores (o processo antigo pode demorar uns segundos para fechar).
        public static void Limpar()
        {
            Task.Run(async () =>
            {
                for (int tentativa = 0; tentativa < 6; tentativa++)
                {
                    bool sobrou = false;
                    try
                    {
                        foreach (var f in Directory.GetFiles(Program.ExeDir, "MSN2026.exe*.antigo").Concat(Directory.GetFiles(Program.ExeDir, "MSN2026.exe.novo")))
                        {
                            try { File.Delete(f); } catch { sobrou = true; }
                        }
                    }
                    catch { return; }
                    if (!sobrou) return;
                    await Task.Delay(3000);
                }
            });
        }

        // Ao abrir: se tem versão nova, atualiza antes de mostrar qualquer janela. Devolve true se a nova foi aberta.
        public static bool AtualizarNaAbertura()
        {
            Limpar();
            var checagem = Task.Run(() => Checar(3000));
            if (!checagem.Wait(7000)) return false;
            var info = checagem.Result;
            if (!TemNova(info) || !PastaGravavel()) return false;
            using (var aviso = new AvisoAtualizando())
            {
                aviso.Show();
                var baixa = Task.Run(() => Baixar(info));
                while (!baixa.IsCompleted) { Application.DoEvents(); Thread.Sleep(30); }
                string novo = baixa.Result;
                if (novo == null) return false;
                aviso.Texto = "Abrindo a versão nova…";
                Application.DoEvents();
                return Instalar(novo);
            }
        }
    }

    // Janelinha "Atualizando o MSN 2026…" enquanto baixa a versão nova.
    internal sealed class AvisoAtualizando : Form
    {
        private readonly Label rotulo;
        public string Texto { set { rotulo.Text = value; } }

        public AvisoAtualizando()
        {
            FormBorderStyle = FormBorderStyle.None;
            StartPosition = FormStartPosition.CenterScreen;
            ShowInTaskbar = true;
            TopMost = true;
            Size = new Size(320, 96);
            BackColor = Color.FromArgb(22, 28, 44);
            Text = "MSN 2026";
            try { Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath); } catch { /* sem ícone */ }
            var logo = new PictureBox { Image = Icon?.ToBitmap(), SizeMode = PictureBoxSizeMode.Zoom, Bounds = new Rectangle(20, 28, 40, 40) };
            rotulo = new Label
            {
                Text = "Atualizando o MSN 2026…",
                ForeColor = Color.FromArgb(231, 238, 248),
                Font = new Font("Segoe UI", 11f, FontStyle.Bold),
                AutoSize = false,
                Bounds = new Rectangle(72, 24, 236, 26),
            };
            var sub = new Label
            {
                Text = "Só um instante, já vai abrir.",
                ForeColor = Color.FromArgb(159, 176, 198),
                Font = new Font("Segoe UI", 9f),
                AutoSize = false,
                Bounds = new Rectangle(72, 50, 236, 22),
            };
            Controls.Add(logo);
            Controls.Add(rotulo);
            Controls.Add(sub);
        }

        protected override void OnHandleCreated(EventArgs e)
        {
            base.OnHandleCreated(e);
            try { int r = 2; DwmSetWindowAttribute(Handle, 33, ref r, sizeof(int)); } catch { /* Win10 */ }
        }

        [System.Runtime.InteropServices.DllImport("dwmapi.dll")]
        private static extern int DwmSetWindowAttribute(IntPtr hwnd, int attr, ref int value, int size);
    }
}
