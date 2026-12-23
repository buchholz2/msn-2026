// MSN 2026 para Mac — app nativo e leve (AppKit + WKWebView, o motor do Safari que já vem no macOS).
// Mesma ideia do .exe de Windows: a interface vem do servidor; o app dá as janelas de verdade
// (lista, uma janela por conversa/servidor), Dock, menu na barra de cima, notificações,
// "chamar atenção" que sacode a janela e winks por cima da tela inteira.
//
// A página conversa com o app pela mesma "ponte" do Windows (window.chrome.webview): um script
// injetado aqui imita essa ponte usando webkit.messageHandlers. Assim o app.js serve aos dois.
//
// Compilar: mac/build.sh (precisa só das Command Line Tools do Xcode).
import Cocoa
import WebKit
import UserNotifications
import Network
import CryptoKit

// MARK: - Configuração

enum Cfg {
    static let d = UserDefaults.standard
    static var servidor: String {
        get { (d.string(forKey: "servidor") ?? "").isEmpty ? BuildMac.servidorPadrao : d.string(forKey: "servidor")! }
        set { d.set(newValue, forKey: "servidor") }
    }
    static var certificado: String {
        get { d.string(forKey: "certificado") ?? "" }
        set { d.set(newValue, forKey: "certificado") }
    }
}

func normalizarServidor(_ s: String) -> String? {
    var t = s.trimmingCharacters(in: .whitespacesAndNewlines)
    if t.isEmpty { return nil }
    if !t.lowercased().hasPrefix("http://") && !t.lowercased().hasPrefix("https://") { t = "https://" + t }
    while t.hasSuffix("/") { t.removeLast() }
    guard let u = URL(string: t), let h = u.host, !h.isEmpty, t.range(of: "[\"'<> ]", options: .regularExpression) == nil else { return nil }
    return t
}

func mesmaOrigem(_ url: URL?) -> Bool {
    guard let u = url, let s = URL(string: Cfg.servidor) else { return false }
    return u.scheme?.lowercased() == s.scheme?.lowercased() && u.host?.lowercased() == s.host?.lowercased() && (u.port ?? padrao(u)) == (s.port ?? padrao(s))
}
private func padrao(_ u: URL) -> Int { u.scheme?.lowercased() == "http" ? 80 : 443 }

func abrirFora(_ url: URL?) {
    guard let u = url, let esq = u.scheme?.lowercased(), ["http", "https", "mailto"].contains(esq) else { return }
    NSWorkspace.shared.open(u)
}

func jsonTexto(_ obj: Any) -> String {
    guard let d = try? JSONSerialization.data(withJSONObject: obj), let s = String(data: d, encoding: .utf8) else { return "{}" }
    return s
}

// A ponte: imita window.chrome.webview do WebView2 (postMessage para o app, evento "message" de volta).
let ponteJS = """
(function () {
  if (window.chrome && window.chrome.webview) return;
  var ouvintes = [];
  window.chrome = window.chrome || {};
  window.chrome.webview = {
    postMessage: function (m) { try { window.webkit.messageHandlers.msn.postMessage(typeof m === 'string' ? m : JSON.stringify(m)); } catch (e) {} },
    addEventListener: function (t, f) { if (t === 'message' && typeof f === 'function') ouvintes.push(f); },
    removeEventListener: function (t, f) { ouvintes = ouvintes.filter(function (x) { return x !== f; }); }
  };
  Object.defineProperty(window, '__msnNativo', { value: function (d) { ouvintes.slice().forEach(function (f) { try { f({ data: d }); } catch (e) { console.error(e); } }); } });
  document.documentElement.classList.add('plat-mac');
})();
"""

// O WKUserContentController segura o handler com força: este intermediário evita o ciclo.
final class Fraco: NSObject, WKScriptMessageHandler {
    weak var alvo: WKScriptMessageHandler?
    init(_ a: WKScriptMessageHandler) { alvo = a }
    func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) { alvo?.userContentController(c, didReceive: m) }
}

// MARK: - Janela com WKWebView

class JanelaWeb: NSObject, NSWindowDelegate, WKScriptMessageHandler, WKNavigationDelegate, WKUIDelegate, WKDownloadDelegate {
    let tipo: String
    let window: NSWindow
    let web: WKWebView
    let efeito = NSVisualEffectView()
    var aoFechar: (() -> Void)?
    private var revelada = false
    private var fundo = false

    init(tipo: String, frame: NSRect, transparente: Bool = false) {
        self.tipo = tipo
        let conf = WKWebViewConfiguration()
        conf.websiteDataStore = .default()
        conf.mediaTypesRequiringUserActionForPlayback = []
        conf.applicationNameForUserAgent = "MSN2026Mac/1.0"
        conf.preferences.javaScriptCanOpenWindowsAutomatically = false
        conf.preferences.isElementFullscreenEnabled = true // tela cheia dos vídeos da chamada
        if UserDefaults.standard.bool(forKey: "dev") { conf.preferences.setValue(true, forKey: "developerExtrasEnabled") }
        let ucc = WKUserContentController()
        ucc.addUserScript(WKUserScript(source: ponteJS, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        conf.userContentController = ucc
        let w = WKWebView(frame: NSRect(origin: .zero, size: frame.size), configuration: conf)
        w.setValue(false, forKey: "drawsBackground")
        w.allowsMagnification = true
        w.autoresizingMask = [.width, .height]
        web = w

        let win: NSWindow
        if transparente {
            win = NSWindow(contentRect: frame, styleMask: [.borderless], backing: .buffered, defer: false)
        } else {
            win = NSWindow(contentRect: frame, styleMask: [.titled, .closable, .miniaturizable, .resizable, .fullSizeContentView], backing: .buffered, defer: false)
            win.titlebarAppearsTransparent = true
            win.titleVisibility = .hidden
            win.title = "MSN 2026"
            // Barra de título compacta (38 pt, a mesma altura da barra da página): o "semáforo" fica centralizado nela.
            let tb = NSToolbar(identifier: "msn")
            tb.showsBaselineSeparator = false
            win.toolbar = tb
            win.toolbarStyle = .unifiedCompact
        }
        window = win
        super.init()
        ucc.add(Fraco(self), name: "msn")
        web.navigationDelegate = self
        web.uiDelegate = self
        window.isReleasedWhenClosed = false
        window.delegate = self
        window.isOpaque = false
        window.backgroundColor = .clear
        if transparente {
            window.contentView = web
        } else {
            // Vidro do macOS por trás da página (o tema "Sólido" desliga e a página pinta o fundo).
            efeito.material = .underWindowBackground
            efeito.blendingMode = .behindWindow
            efeito.state = .active
            efeito.frame = NSRect(origin: .zero, size: frame.size)
            efeito.autoresizingMask = [.width, .height]
            efeito.addSubview(web)
            window.contentView = efeito
        }
    }

    func carregar(_ url: String) {
        guard let u = URL(string: url) else { return }
        web.load(URLRequest(url: u))
    }

    // A janela fica escondida até a página avisar que está desenhada (sem piscar a tela de login).
    func mostrarQuandoPronta(fundo: Bool) {
        self.fundo = fundo
        DispatchQueue.main.asyncAfter(deadline: .now() + 4) { [weak self] in self?.revelar() }
    }
    func revelar() {
        if revelada { return }
        revelada = true
        if fundo { window.orderFront(nil); NSApp.requestUserAttention(.informationalRequest) }
        else { window.makeKeyAndOrderFront(nil); NSApp.activate(ignoringOtherApps: true) }
    }
    func trazer() {
        if window.isMiniaturized { window.deminiaturize(nil) }
        window.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)
    }

    func post(_ obj: [String: Any]) {
        web.evaluateJavaScript("window.__msnNativo && window.__msnNativo(\(jsonTexto(obj)))", completionHandler: nil)
    }

    // MARK: mensagens da página
    func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) {
        if let w = m.webView, w !== web { Visor.mensagem(w, m); return } // veio da tela compartilhada em outra janela
        guard m.frameInfo.isMainFrame, let s = m.body as? String, let d = s.data(using: .utf8),
              let j = (try? JSONSerialization.jsonObject(with: d)) as? [String: Any], let tipoMsg = j["type"] as? String else { return }
        let doServidor = mesmaOrigem(m.frameInfo.request.url) || mesmaOrigem(web.url)
        // A página de erro local só pode pedir "tentar de novo" ou "trocar servidor".
        if !doServidor && tipoMsg != "retry" && tipoMsg != "trocar" { return }
        if mensagemJanela(tipoMsg, j) { return }
        tratar(tipoMsg, j)
    }

    func mensagemJanela(_ t: String, _ j: [String: Any]) -> Bool {
        switch t {
        case "arrastar": arrastar(); return true
        case "redimensionar": return true // o macOS já redimensiona pelas bordas
        case "minimizar": window.miniaturize(nil); return true
        case "maximizar": window.zoom(nil); return true
        case "fecharJanela": window.performClose(nil); return true
        case "pronta": DispatchQueue.main.asyncAfter(deadline: .now() + 0.06) { [weak self] in self?.revelar() }; return true
        case "tema":
            window.appearance = NSAppearance(named: (j["escuro"] as? Bool) == true ? .darkAqua : .aqua)
            efeito.isHidden = (j["vidro"] as? Bool) == false
            return true
        case "tremer": tremer(); return true
        case "telaWink":
            let k = j["key"] as? String ?? ""
            var tk = j["token"] as? String ?? ""
            if tk.range(of: "^[A-Za-z0-9_-]{0,64}$", options: .regularExpression) == nil { tk = "" }
            if k.range(of: "^[A-Za-z0-9_-]{1,44}$", options: .regularExpression) == nil || !Tela.shared.wink(k, tk, tela: window.screen) {
                post(["type": "telaRecusou", "key": k])
            }
            if !NSApp.isActive { NSApp.requestUserAttention(.informationalRequest) }
            return true
        case "telaParar": Tela.shared.parar(); return true
        case "telaCheia": telaCheia(window, (j["sim"] as? Bool) == true); return true
        default: return false
        }
    }

    func tratar(_ t: String, _ j: [String: Any]) {}

    // Arrasta a janela pela barra de título desenhada pela página (o botão do mouse ainda está apertado).
    private var monitorArrasto: Any?
    func arrastar() {
        guard NSEvent.pressedMouseButtons & 1 == 1, monitorArrasto == nil else { return }
        let inicioMouse = NSEvent.mouseLocation
        let inicioJanela = window.frame.origin
        monitorArrasto = NSEvent.addLocalMonitorForEvents(matching: [.leftMouseDragged, .leftMouseUp]) { [weak self] ev in
            guard let self = self else { return ev }
            if ev.type == .leftMouseUp {
                if let m = self.monitorArrasto { NSEvent.removeMonitor(m) }
                self.monitorArrasto = nil
                return ev
            }
            let p = NSEvent.mouseLocation
            self.window.setFrameOrigin(NSPoint(x: inicioJanela.x + p.x - inicioMouse.x, y: inicioJanela.y + p.y - inicioMouse.y))
            return nil
        }
    }

    // "Chamar atenção": sacode a janela de verdade, como o MSN antigo (~0,9 s, diminuindo aos poucos).
    func tremer() {
        if window.isMiniaturized { window.deminiaturize(nil) }
        if !window.isVisible { window.orderFront(nil) }
        let o = window.frame.origin
        var i = 0
        Timer.scheduledTimer(withTimeInterval: 0.03, repeats: true) { [weak self] t in
            guard let self = self else { t.invalidate(); return }
            if i >= 30 { t.invalidate(); self.window.setFrameOrigin(o); return }
            let forca = 1.0 - Double(i) / 30.0
            let dx = (i % 2 == 0 ? -1.0 : 1.0) * 14 * forca
            let dy = (i % 4 < 2 ? -1.0 : 1.0) * 6 * forca
            self.window.setFrameOrigin(NSPoint(x: o.x + dx, y: o.y + dy))
            i += 1
        }
    }

    // MARK: navegação
    func webView(_ w: WKWebView, decidePolicyFor a: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        if a.shouldPerformDownload { decisionHandler(.download); return }
        let url = a.request.url
        let esq = url?.scheme?.lowercased() ?? ""
        if a.targetFrame?.isMainFrame == false { decisionHandler(["https", "blob", "data", "about"].contains(esq) || mesmaOrigem(url) ? .allow : .cancel); return }
        if mesmaOrigem(url) || ["about", "data", "blob"].contains(esq) { decisionHandler(.allow); return }
        // Links para outros sites abrem no navegador padrão, não dentro do app.
        decisionHandler(.cancel)
        abrirFora(url)
    }
    func webView(_ w: WKWebView, decidePolicyFor r: WKNavigationResponse, decisionHandler: @escaping (WKNavigationResponsePolicy) -> Void) {
        decisionHandler(r.canShowMIMEType ? .allow : .download)
    }
    func webView(_ w: WKWebView, navigationAction: WKNavigationAction, didBecome d: WKDownload) { d.delegate = self }
    func webView(_ w: WKWebView, navigationResponse: WKNavigationResponse, didBecome d: WKDownload) { d.delegate = self }
    func download(_ d: WKDownload, decideDestinationUsing r: URLResponse, suggestedFilename: String, completionHandler: @escaping (URL?) -> Void) {
        let pasta = FileManager.default.urls(for: .downloadsDirectory, in: .userDomainMask).first ?? FileManager.default.temporaryDirectory
        let limpo = suggestedFilename.replacingOccurrences(of: "/", with: "_").replacingOccurrences(of: ":", with: "_")
        let base = (limpo as NSString).deletingPathExtension, ext = (limpo as NSString).pathExtension
        var alvo = pasta.appendingPathComponent(limpo.isEmpty ? "arquivo" : limpo)
        var n = 2
        while FileManager.default.fileExists(atPath: alvo.path) {
            alvo = pasta.appendingPathComponent(ext.isEmpty ? "\(base) (\(n))" : "\(base) (\(n)).\(ext)")
            n += 1
        }
        completionHandler(alvo)
    }
    func downloadDidFinish(_ d: WKDownload) { NSSound(named: "Glass")?.play() }

    func webView(_ w: WKWebView, createWebViewWith c: WKWebViewConfiguration, for a: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        // Janela em branco: é a tela compartilhada indo para uma janela só dela.
        let u = a.request.url?.absoluteString ?? ""
        if u.isEmpty || u == "about:blank" { return Visor(conf: c, medidas: windowFeatures, perto: window).web }
        abrirFora(a.request.url)
        return nil
    }

    // Câmera e microfone: só para o servidor do MSN.
    @available(macOS 12.0, *)
    func webView(_ w: WKWebView, requestMediaCapturePermissionFor origin: WKSecurityOrigin, initiatedByFrame frame: WKFrameInfo, type: WKMediaCaptureType, decisionHandler: @escaping (WKPermissionDecision) -> Void) {
        var c = URLComponents()
        c.scheme = origin.protocol
        c.host = origin.host
        if origin.port != 0 { c.port = origin.port }
        decisionHandler(mesmaOrigem(c.url) ? .grant : .deny)
    }

    func webView(_ w: WKWebView, runOpenPanelWith p: WKOpenPanelParameters, initiatedByFrame f: WKFrameInfo, completionHandler: @escaping ([URL]?) -> Void) {
        let painel = NSOpenPanel()
        painel.allowsMultipleSelection = p.allowsMultipleSelection
        painel.canChooseDirectories = false
        painel.beginSheetModal(for: window) { r in completionHandler(r == .OK ? painel.urls : nil) }
    }
    func webView(_ w: WKWebView, runJavaScriptAlertPanelWithMessage m: String, initiatedByFrame f: WKFrameInfo, completionHandler: @escaping () -> Void) {
        let a = NSAlert(); a.messageText = "MSN 2026"; a.informativeText = m; a.runModal(); completionHandler()
    }
    func webView(_ w: WKWebView, runJavaScriptConfirmPanelWithMessage m: String, initiatedByFrame f: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
        let a = NSAlert(); a.messageText = "MSN 2026"; a.informativeText = m
        a.addButton(withTitle: "OK"); a.addButton(withTitle: "Cancelar")
        completionHandler(a.runModal() == .alertFirstButtonReturn)
    }
    func webView(_ w: WKWebView, runJavaScriptTextInputPanelWithPrompt p: String, defaultText: String?, initiatedByFrame f: WKFrameInfo, completionHandler: @escaping (String?) -> Void) {
        let a = NSAlert(); a.messageText = "MSN 2026"; a.informativeText = p
        let campo = NSTextField(frame: NSRect(x: 0, y: 0, width: 280, height: 24)); campo.stringValue = defaultText ?? ""
        a.accessoryView = campo
        a.addButton(withTitle: "OK"); a.addButton(withTitle: "Cancelar")
        completionHandler(a.runModal() == .alertFirstButtonReturn ? campo.stringValue : nil)
    }

    // Servidor com certificado próprio (sem domínio): aceita só a impressão digital fixada, ou pergunta uma vez.
    func webView(_ w: WKWebView, didReceive ch: URLAuthenticationChallenge, completionHandler: @escaping (URLSession.AuthChallengeDisposition, URLCredential?) -> Void) {
        guard ch.protectionSpace.authenticationMethod == NSURLAuthenticationMethodServerTrust, let trust = ch.protectionSpace.serverTrust else {
            completionHandler(.performDefaultHandling, nil); return
        }
        if SecTrustEvaluateWithError(trust, nil) { completionHandler(.performDefaultHandling, nil); return }
        guard let srv = URL(string: Cfg.servidor), ch.protectionSpace.host.lowercased() == srv.host?.lowercased(),
              let cadeia = SecTrustCopyCertificateChain(trust) as? [SecCertificate], let folha = cadeia.first else {
            completionHandler(.cancelAuthenticationChallenge, nil); return
        }
        let der = SecCertificateCopyData(folha) as Data
        let fp = SHA256.hash(data: der).map { String(format: "%02X", $0) }.joined()
        if Cfg.certificado == fp { completionHandler(.useCredential, URLCredential(trust: trust)); return }
        if !Cfg.certificado.isEmpty { completionHandler(.cancelAuthenticationChallenge, nil); return }
        let a = NSAlert()
        a.messageText = "Certificado do servidor"
        a.informativeText = "O servidor \(srv.host ?? "") usa um certificado próprio (é normal quando ele não tem domínio).\n\nSó confie se foi você ou alguém de confiança que montou esse servidor.\n\nImpressão digital (SHA-256):\n\(fp)"
        a.addButton(withTitle: "Confiar"); a.addButton(withTitle: "Cancelar")
        if a.runModal() == .alertFirstButtonReturn { Cfg.certificado = fp; completionHandler(.useCredential, URLCredential(trust: trust)) }
        else { completionHandler(.cancelAuthenticationChallenge, nil) }
    }

    func webView(_ w: WKWebView, didFailProvisionalNavigation n: WKNavigation!, withError e: Error) { falhou(e) }
    func webView(_ w: WKWebView, didFail n: WKNavigation!, withError e: Error) {}
    func falhou(_ e: Error) {}
    func webViewWebContentProcessDidTerminate(_ w: WKWebView) { w.reload() }

    func windowWillClose(_ n: Notification) { aoFechar?() }
}

// MARK: - Lista de contatos (janela principal)

final class Lista: JanelaWeb {
    var janelas: [String: Conversa] = [:]
    var meuStatus = ""
    var meuNome = ""
    var aoMudarPerfil: (() -> Void)?
    private var cascata = 0
    private var musica: Timer?
    private var googleEscuta: NWListener?

    init() {
        let area = NSScreen.main?.visibleFrame ?? NSRect(x: 0, y: 0, width: 1440, height: 900)
        let h = min(600, area.height - 60)
        let r = NSRect(x: area.maxX - 300 - 40, y: area.maxY - h - max(20, (area.height - h) / 3), width: 300, height: h)
        super.init(tipo: "lista", frame: r)
        window.minSize = NSSize(width: 250, height: 420)
        window.setFrameAutosaveName("ListaMSN2026")
        window.title = "MSN 2026"
    }

    var urlLista: String { Cfg.servidor + "/?app=lista&vidro=1" }
    func abrir() { carregar(urlLista); mostrarQuandoPronta(fundo: false) }

    // Fechar no X esconde (o MSN continua no Dock e no menu lá em cima, avisando de mensagens).
    @objc func windowShouldClose(_ s: NSWindow) -> Bool { window.orderOut(nil); return false }

    override func tratar(_ t: String, _ j: [String: Any]) {
        switch t {
        case "notify": notificar(j["title"] as? String ?? "MSN 2026", j["body"] as? String ?? "")
        case "attention": if !NSApp.isActive { NSApp.requestUserAttention(.informationalRequest) }
        case "badge":
            let n = (j["count"] as? Int) ?? Int("\(j["count"] ?? 0)") ?? 0
            NSApp.dockTile.badgeLabel = n > 0 ? (n > 99 ? "99+" : "\(n)") : nil
        case "janela": abrirJanela(j["tipo"] as? String ?? "", j["id"] as? String ?? "", (j["fundo"] as? Bool) == true, j["extra"] as? String ?? "")
        case "logout":
            for c in janelas.values { c.window.close() }
            meuStatus = ""; aoMudarPerfil?(); ligarMusica(false)
        case "perfil":
            let st = j["status"] as? String ?? ""
            meuStatus = ["online", "busy", "away", "invisible"].contains(st) ? st : ""
            meuNome = String((j["nome"] as? String ?? "").prefix(34))
            aoMudarPerfil?()
        case "retry": abrir()
        case "trocar": App.shared.trocarServidor()
        case "google": entrarGoogle(j["vincular"] as? String ?? "")
        case "musicaAuto": ligarMusica((j["on"] as? Bool) == true)
        default: break
        }
    }

    override func falhou(_ e: Error) {
        let ns = e as NSError
        if ns.code == NSURLErrorCancelled { return }
        let esc = { (s: String) in s.replacingOccurrences(of: "&", with: "&amp;").replacingOccurrences(of: "<", with: "&lt;") }
        let html = """
        <!doctype html><meta charset=utf-8><body style="margin:0;height:100vh;display:grid;place-items:center;background:#0b1020;color:#e7eef8;font:15px -apple-system,sans-serif;text-align:center">
        <div style="max-width:440px;padding:24px"><div style="font-size:54px">📡</div><h2 style="margin:8px 0">Não consegui falar com o servidor</h2>
        <p style="color:#9fb0c6">\(esc(Cfg.servidor))<br><small>(\(esc(e.localizedDescription)))</small></p>
        <p style="color:#9fb0c6">Confira sua internet e se o servidor está ligado.</p>
        <button onclick="chrome.webview.postMessage({type:'retry'})" style="font:inherit;font-weight:700;padding:10px 18px;border:0;border-radius:999px;background:linear-gradient(135deg,#4f8bff,#6a5cff);color:#fff;cursor:pointer">Tentar de novo</button>
        <button onclick="chrome.webview.postMessage({type:'trocar'})" style="font:inherit;padding:10px 18px;border:1px solid #33405e;border-radius:999px;background:transparent;color:#e7eef8;cursor:pointer">Trocar servidor</button></div>
        """
        web.loadHTMLString(html, baseURL: nil)
        revelar()
    }

    func notificar(_ titulo: String, _ corpo: String) {
        if NSApp.isActive && window.isKeyWindow { return }
        let c = UNMutableNotificationContent()
        c.title = String(titulo.prefix(60))
        c.body = String(corpo.prefix(200))
        c.sound = nil
        UNUserNotificationCenter.current().add(UNNotificationRequest(identifier: UUID().uuidString, content: c, trigger: nil))
    }

    // Abre (ou traz para frente) a janela de uma conversa ou de um servidor.
    func abrirJanela(_ tipo: String, _ id: String, _ fundo: Bool, _ extraBruto: String) {
        guard tipo == "conversa" || tipo == "servidor", !id.isEmpty, id.count <= 300 else { return }
        let extra = extraBruto.range(of: "^[A-Za-z0-9=&_-]{0,80}$", options: .regularExpression) != nil ? extraBruto : ""
        let chave = tipo + ":" + id
        if let j = janelas[chave] {
            if !fundo { j.trazer() } else if !NSApp.isActive { NSApp.requestUserAttention(.informationalRequest) }
            if extra.contains("tremer=1") { j.post(["type": "tremerAgora"]) }
            if extra.contains("atender=") { j.post(["type": "atender", "video": extra.contains("atender=video")]) }
            if let r = extra.range(of: "wink=[A-Za-z0-9_-]+", options: .regularExpression) { j.post(["type": "wink", "wink": String(extra[r].dropFirst(5))]) }
            return
        }
        var comp = URLComponents(string: Cfg.servidor + "/")!
        var q = [URLQueryItem(name: "app", value: tipo), URLQueryItem(name: "id", value: id)]
        for par in extra.split(separator: "&") {
            let kv = par.split(separator: "=", maxSplits: 1).map(String.init)
            if kv.count == 2 { q.append(URLQueryItem(name: kv[0], value: kv[1])) }
        }
        q.append(URLQueryItem(name: "vidro", value: "1"))
        comp.queryItems = q
        let j = Conversa(lista: self, tipo: tipo, frame: proximaPosicao(tipo, cascata % 6))
        cascata += 1
        janelas[chave] = j
        j.aoFechar = { [weak self] in self?.janelas.removeValue(forKey: chave); self?.avisarJanelas() }
        j.carregar(comp.url!.absoluteString)
        j.mostrarQuandoPronta(fundo: fundo)
        avisarJanelas()
    }

    func avisarJanelas() {
        post(["type": "janelas", "abertas": janelas.keys.filter { $0.hasPrefix("conversa:") }.map { String($0.dropFirst(9)) }])
    }

    func proximaPosicao(_ tipo: String, _ n: Int) -> NSRect {
        let area = window.screen?.visibleFrame ?? NSScreen.main?.visibleFrame ?? .zero
        let tam = UserDefaults.standard.array(forKey: tipo == "servidor" ? "janelaServidor" : "janelaConversa") as? [Double] ?? []
        let w = tam.count == 2 ? CGFloat(tam[0]) : (tipo == "servidor" ? 1020 : 520)
        let h = tam.count == 2 ? CGFloat(tam[1]) : (tipo == "servidor" ? 660 : 470)
        let x = max(area.minX + 20, window.frame.minX - w - 24) - CGFloat(n * 26)
        let y = area.maxY - 60 - h - CGFloat(n * 26)
        return caber(NSRect(x: x, y: y, width: w, height: h), area)
    }

    // "Ouvindo agora" automático: pergunta ao Música/Spotify o que está tocando (só se já estiverem abertos).
    func ligarMusica(_ on: Bool) {
        musica?.invalidate(); musica = nil
        guard on else { return }
        var ultimo = "?"
        musica = Timer.scheduledTimer(withTimeInterval: 8, repeats: true) { [weak self] _ in
            let t = tocandoAgora()
            if t != ultimo { ultimo = t; self?.post(["type": "tocando", "texto": t]) }
        }
        musica?.fire()
    }

    // Entrar com o Google: abre o navegador do sistema e espera a volta em 127.0.0.1 (RFC 8252).
    func entrarGoogle(_ vincular: String) {
        googleEscuta?.cancel()
        var bytes = [UInt8](repeating: 0, count: 24)
        _ = SecRandomCopyBytes(kSecRandomDefault, bytes.count, &bytes)
        let n = Data(bytes).base64EncodedString().replacingOccurrences(of: "+", with: "-").replacingOccurrences(of: "/", with: "_").replacingOccurrences(of: "=", with: "")
        let params = NWParameters.tcp
        params.requiredLocalEndpoint = NWEndpoint.hostPort(host: "127.0.0.1", port: .any)
        guard let escuta = try? NWListener(using: params) else { return }
        googleEscuta = escuta
        escuta.newConnectionHandler = { [weak self] con in
            con.start(queue: .main)
            con.receive(minimumIncompleteLength: 1, maximumLength: 4096) { dados, _, _, _ in
                let linha = String(data: dados ?? Data(), encoding: .ascii)?.components(separatedBy: "\n").first ?? ""
                let re = try! NSRegularExpression(pattern: "^GET /msn-google\\?t=([A-Za-z0-9_-]{8,64})&n=([A-Za-z0-9_-]{16,64}) HTTP/1\\.[01]")
                var ticket = "", ok = false
                if let m = re.firstMatch(in: linha, range: NSRange(linha.startIndex..., in: linha)),
                   let r1 = Range(m.range(at: 1), in: linha), let r2 = Range(m.range(at: 2), in: linha) {
                    ticket = String(linha[r1]); ok = String(linha[r2]) == n
                }
                let corpo = "<!doctype html><meta charset=utf-8><title>MSN 2026</title><body style=\"margin:0;min-height:100vh;display:grid;place-items:center;background:#0b1020;color:#e7eef8;font:16px -apple-system,sans-serif;text-align:center\"><div>"
                    + (ok ? "<h1 style=\"font-size:22px\">Pronto! ✔</h1><p style=\"color:#9fb0c6\">Pode fechar esta aba e voltar para o MSN 2026.</p>"
                          : "<h1 style=\"font-size:22px\">Hmm…</h1><p style=\"color:#9fb0c6\">Este link não é deste MSN 2026.</p>") + "</div>"
                let html = Data(corpo.utf8)
                let cab = "HTTP/1.1 \(ok ? "200 OK" : "404 Not Found")\r\nContent-Type: text/html; charset=utf-8\r\nCache-Control: no-store\r\nReferrer-Policy: no-referrer\r\nContent-Length: \(html.count)\r\nConnection: close\r\n\r\n"
                con.send(content: Data(cab.utf8) + html, completion: .contentProcessed { _ in con.cancel() })
                if ok {
                    self?.post(["type": "googleTicket", "ticket": ticket, "n": n])
                    self?.trazer()
                    self?.googleEscuta?.cancel(); self?.googleEscuta = nil
                }
            }
        }
        escuta.stateUpdateHandler = { [weak escuta] st in
            guard case .ready = st, let porta = escuta?.port?.rawValue else { return }
            let extra = vincular.range(of: "^[A-Za-z0-9_-]{8,64}$", options: .regularExpression) != nil ? "&vincular=" + vincular : ""
            abrirFora(URL(string: Cfg.servidor + "/api/google/inicio?porta=\(porta)&n=\(n)" + extra))
        }
        escuta.start(queue: .main)
        DispatchQueue.main.asyncAfter(deadline: .now() + 300) { [weak self, weak escuta] in
            escuta?.cancel()
            if self?.googleEscuta === escuta { self?.googleEscuta = nil }
        }
    }
}

func caber(_ r: NSRect, _ area: NSRect) -> NSRect {
    guard area.width > 0 else { return r }
    let w = min(r.width, area.width), h = min(r.height, area.height)
    let x = max(area.minX, min(r.minX, area.maxX - w)), y = max(area.minY, min(r.minY, area.maxY - h))
    return NSRect(x: x, y: y, width: w, height: h)
}

func tocandoAgora() -> String {
    let abertos = Set(NSWorkspace.shared.runningApplications.compactMap { $0.bundleIdentifier })
    for (id, nome) in [("com.spotify.client", "Spotify"), ("com.apple.Music", "Music")] where abertos.contains(id) {
        let src = "tell application \"\(nome)\"\nif player state is playing then return (name of current track) & \" - \" & (artist of current track)\nend tell\nreturn \"\""
        var erro: NSDictionary?
        if let r = NSAppleScript(source: src)?.executeAndReturnError(&erro).stringValue, !r.isEmpty { return String(r.prefix(100)) }
    }
    return ""
}

// MARK: - Janela de conversa ou de servidor

final class Conversa: JanelaWeb {
    weak var lista: Lista?
    private var larguraAntesDaChamada: CGFloat = 0

    init(lista: Lista, tipo: String, frame: NSRect) {
        self.lista = lista
        super.init(tipo: tipo, frame: frame)
        window.minSize = tipo == "servidor" ? NSSize(width: 420, height: 420) : NSSize(width: 340, height: 360)
        window.title = tipo == "servidor" ? "Servidor — MSN 2026" : "Conversa — MSN 2026"
        web.addObserver(self, forKeyPath: "title", options: .new, context: nil)
    }
    deinit { web.removeObserver(self, forKeyPath: "title") }

    override func observeValue(forKeyPath k: String?, of o: Any?, change: [NSKeyValueChangeKey: Any]?, context: UnsafeMutableRawPointer?) {
        if let t = web.title, !t.isEmpty, !t.hasPrefix("data:"), !t.hasPrefix("about:") { window.title = t }
    }

    override func tratar(_ t: String, _ j: [String: Any]) {
        switch t {
        case "fechar": window.close()
        case "attention": if !NSApp.isActive { NSApp.requestUserAttention(.informationalRequest) }
        case "notify": lista?.notificar(j["title"] as? String ?? "MSN 2026", j["body"] as? String ?? "")
        case "janela": lista?.abrirJanela(j["tipo"] as? String ?? "", j["id"] as? String ?? "", (j["fundo"] as? Bool) == true, j["extra"] as? String ?? "")
        case "chamada": chamada((j["ativa"] as? Bool) == true)
        case "trazer": trazer()
        default: break
        }
    }

    // Em chamada, a conversa alarga para caber o vídeo ao lado (como a webcam do MSN).
    func chamada(_ ativa: Bool) {
        guard tipo == "conversa", !window.isZoomed else { return }
        let area = window.screen?.visibleFrame ?? .zero
        var f = window.frame
        if ativa && larguraAntesDaChamada == 0 {
            larguraAntesDaChamada = f.width
            f = NSRect(x: f.minX - 220, y: f.maxY - max(f.height, 560), width: f.width + 440, height: max(f.height, 560))
        } else if !ativa && larguraAntesDaChamada > 0 {
            f = NSRect(x: f.minX + 220, y: f.minY, width: larguraAntesDaChamada, height: f.height)
            larguraAntesDaChamada = 0
        } else { return }
        window.setFrame(caber(f, area), display: true, animate: true)
    }

    override func windowWillClose(_ n: Notification) {
        let f = window.frame
        UserDefaults.standard.set([Double(larguraAntesDaChamada > 0 ? larguraAntesDaChamada : f.width), Double(f.height)], forKey: tipo == "servidor" ? "janelaServidor" : "janelaConversa")
        web.stopLoading()
        web.loadHTMLString("", baseURL: nil) // encerra chamadas e conexões desta janela
        super.windowWillClose(n)
    }
}

// MARK: - Tela compartilhada em uma janela só dela

/// A chamada pediu tela cheia (ou para sair dela).
func telaCheia(_ w: NSWindow, _ sim: Bool) { if w.styleMask.contains(.fullScreen) != sim { w.toggleFullScreen(nil) } }

/// Quem desenha é a página da chamada (public/app.js, abrirJanelaTela); aqui é só uma janela comum do Mac.
final class Visor: NSObject, NSWindowDelegate, WKUIDelegate, WKNavigationDelegate {
    private static var abertos: [Visor] = []
    let window: NSWindow
    let web: WKWebView
    private var observador: NSKeyValueObservation?
    private var fechada = false

    init(conf: WKWebViewConfiguration, medidas: WKWindowFeatures, perto: NSWindow) {
        let area = (perto.screen ?? NSScreen.main)?.visibleFrame ?? NSRect(x: 0, y: 0, width: 1280, height: 800)
        let l = min(max(CGFloat(medidas.width?.doubleValue ?? 960), 320), area.width), a = min(max(CGFloat(medidas.height?.doubleValue ?? 540), 200), area.height - 28)
        let r = NSRect(x: area.midX - l / 2, y: area.midY - a / 2, width: l, height: a)
        web = WKWebView(frame: NSRect(origin: .zero, size: r.size), configuration: conf)
        window = NSWindow(contentRect: r, styleMask: [.titled, .closable, .miniaturizable, .resizable], backing: .buffered, defer: false)
        super.init()
        web.uiDelegate = self
        web.navigationDelegate = self
        window.title = "Tela compartilhada — MSN 2026"
        window.appearance = NSAppearance(named: .darkAqua)
        window.backgroundColor = .black
        window.minSize = NSSize(width: 340, height: 220)
        window.isReleasedWhenClosed = false
        window.collectionBehavior = [.fullScreenPrimary]
        window.delegate = self
        window.contentView = web
        observador = web.observe(\.title) { [weak self] w, _ in if let t = w.title, !t.isEmpty { self?.window.title = t } }
        Visor.abertos.append(self)
        window.makeKeyAndOrderFront(nil)
    }
    static func mensagem(_ w: WKWebView, _ m: WKScriptMessage) {
        guard let v = abertos.first(where: { $0.web === w }), let s = m.body as? String, let d = s.data(using: .utf8),
              let j = (try? JSONSerialization.jsonObject(with: d)) as? [String: Any], let t = j["type"] as? String else { return }
        let sim = (j["sim"] as? Bool) == true
        if t == "noTopo" { v.window.level = sim ? .floating : .normal }
        if t == "telaCheia" { telaCheia(v.window, sim) }
    }
    func webViewDidClose(_ w: WKWebView) { window.close() }
    // Só a página em branco que a chamada preenche: nada de navegar para outro lugar.
    func webView(_ w: WKWebView, decidePolicyFor a: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        decisionHandler((a.request.url?.absoluteString ?? "about:blank").hasPrefix("about:blank") ? .allow : .cancel)
    }
    func windowWillClose(_ n: Notification) {
        if fechada { return }
        fechada = true
        web.evaluateJavaScript("window.close()", completionHandler: nil) // avisa a chamada: a tela volta para lá
        observador = nil
        DispatchQueue.main.async { Visor.abertos.removeAll { $0 === self } }
    }
}

// MARK: - Winks por cima da tela inteira

final class Tela: JanelaWeb {
    static let shared = Tela()
    private var pronta = false
    private var pendentes: [[String: Any]] = []
    private var carregou = false

    init() {
        super.init(tipo: "tela", frame: NSScreen.main?.frame ?? NSRect(x: 0, y: 0, width: 800, height: 600), transparente: true)
        window.level = NSWindow.Level(rawValue: Int(CGWindowLevelForKey(.overlayWindow)))
        window.ignoresMouseEvents = true
        window.hasShadow = false
        window.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary, .stationary, .ignoresCycle]
    }

    func wink(_ chave: String, _ token: String, tela: NSScreen?) -> Bool {
        var msg: [String: Any] = ["type": "wink", "key": chave]
        if !token.isEmpty { msg["token"] = token }
        if let s = tela ?? NSScreen.main { window.setFrame(s.frame, display: false) }
        if pendentes.count < 12 { pendentes.append(msg) } // vários em seguida: a página toca um atrás do outro
        if !carregou { carregou = true; carregar(Cfg.servidor + "/?app=tela") }
        else if pronta { enviar() }
        return true
    }
    private func enviar() {
        guard !pendentes.isEmpty else { return }
        if !window.isVisible {
            window.alphaValue = 0
            window.orderFrontRegardless()
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.09) { [weak self] in self?.window.alphaValue = 1 }
        }
        pendentes.forEach { post($0) }
        pendentes = []
    }
    func parar() { pendentes = []; if pronta { post(["type": "parar"]) } }
    override func tratar(_ t: String, _ j: [String: Any]) {
        if t == "telaPronta" { pronta = true; enviar() }
        else if t == "telaFim" { window.orderOut(nil) }
    }
    override func falhou(_ e: Error) { carregou = false; pronta = false; window.orderOut(nil) }
}

// MARK: - App

final class App: NSObject, NSApplicationDelegate, UNUserNotificationCenterDelegate, NSMenuDelegate {
    static let shared = App()
    var lista: Lista!
    var item: NSStatusItem!
    let menuBarra = NSMenu()

    func applicationDidFinishLaunching(_ n: Notification) {
        montarMenuPrincipal()
        UNUserNotificationCenter.current().delegate = self
        UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .badge]) { _, _ in }
        if Cfg.servidor.isEmpty {
            guard let s = perguntarServidor(nil) else { NSApp.terminate(nil); return }
            Cfg.servidor = s
        }
        lista = Lista()
        lista.aoMudarPerfil = { [weak self] in self?.atualizarMenuBarra() }
        montarMenuBarra()
        lista.abrir()
    }

    func applicationShouldHandleReopen(_ s: NSApplication, hasVisibleWindows: Bool) -> Bool { lista?.trazer(); return true }
    func applicationShouldTerminateAfterLastWindowClosed(_ s: NSApplication) -> Bool { false }

    func userNotificationCenter(_ c: UNUserNotificationCenter, didReceive r: UNNotificationResponse, withCompletionHandler h: @escaping () -> Void) {
        lista?.trazer(); h()
    }
    func userNotificationCenter(_ c: UNUserNotificationCenter, willPresent n: UNNotification, withCompletionHandler h: @escaping (UNNotificationPresentationOptions) -> Void) {
        h([.banner])
    }

    func perguntarServidor(_ atual: String?) -> String? {
        let a = NSAlert()
        a.messageText = "Servidor do MSN 2026"
        a.informativeText = "Digite o endereço do servidor (quem montou o servidor te passa). Ex.: https://msn.exemplo.com.br"
        let campo = NSTextField(frame: NSRect(x: 0, y: 0, width: 320, height: 24))
        campo.stringValue = atual ?? ""
        a.accessoryView = campo
        a.addButton(withTitle: "Conectar"); a.addButton(withTitle: "Cancelar")
        a.window.initialFirstResponder = campo
        guard a.runModal() == .alertFirstButtonReturn else { return nil }
        return normalizarServidor(campo.stringValue)
    }

    @objc func trocarServidor() {
        NSApp.activate(ignoringOtherApps: true)
        guard let s = perguntarServidor(Cfg.servidor), s != Cfg.servidor else { return }
        for j in lista.janelas.values { j.window.close() }
        Cfg.servidor = s
        Cfg.certificado = ""
        lista.abrir()
    }

    // Menu do app (sem ele, ⌘C/⌘V/⌘Q não funcionam na página).
    func montarMenuPrincipal() {
        let principal = NSMenu()
        func sub(_ titulo: String, _ itens: [NSMenuItem]) {
            let i = NSMenuItem(title: titulo, action: nil, keyEquivalent: "")
            let m = NSMenu(title: titulo)
            itens.forEach { m.addItem($0) }
            i.submenu = m
            principal.addItem(i)
        }
        func it(_ t: String, _ a: Selector?, _ k: String, _ mods: NSEvent.ModifierFlags = .command) -> NSMenuItem {
            let x = NSMenuItem(title: t, action: a, keyEquivalent: k); x.keyEquivalentModifierMask = mods; return x
        }
        sub("MSN 2026", [
            it("Sobre o MSN 2026", #selector(NSApplication.orderFrontStandardAboutPanel(_:)), ""),
            .separator(),
            { let x = it("Trocar servidor…", #selector(trocarServidor), ""); x.target = self; return x }(),
            .separator(),
            it("Ocultar o MSN 2026", #selector(NSApplication.hide(_:)), "h"),
            it("Ocultar os outros", #selector(NSApplication.hideOtherApplications(_:)), "h", [.command, .option]),
            .separator(),
            it("Sair do MSN 2026", #selector(NSApplication.terminate(_:)), "q"),
        ])
        sub("Editar", [
            it("Desfazer", Selector(("undo:")), "z"), it("Refazer", Selector(("redo:")), "z", [.command, .shift]), .separator(),
            it("Recortar", #selector(NSText.cut(_:)), "x"), it("Copiar", #selector(NSText.copy(_:)), "c"),
            it("Colar", #selector(NSText.paste(_:)), "v"), it("Selecionar tudo", #selector(NSText.selectAll(_:)), "a"),
        ])
        sub("Janela", [
            { let x = it("Lista de contatos", #selector(mostrarLista), "1"); x.target = self; return x }(),
            it("Minimizar", #selector(NSWindow.performMiniaturize(_:)), "m"),
            it("Fechar", #selector(NSWindow.performClose(_:)), "w"),
        ])
        NSApp.mainMenu = principal
    }

    @objc func mostrarLista() { lista.trazer() }

    // Menu na barra lá em cima (o "ícone da bandeja" do Mac): status e atalhos.
    func montarMenuBarra() {
        item = NSStatusBar.system.statusItem(withLength: NSStatusItem.squareLength)
        if let img = NSImage(named: "AppIcon") ?? NSApp.applicationIconImage?.copy() as? NSImage {
            img.size = NSSize(width: 18, height: 18)
            item.button?.image = img
        }
        item.button?.toolTip = "MSN 2026"
        menuBarra.delegate = self
        item.menu = menuBarra
        atualizarMenuBarra()
    }
    func menuWillOpen(_ m: NSMenu) { atualizarMenuBarra() }

    func atualizarMenuBarra() {
        menuBarra.removeAllItems()
        let cab = NSMenuItem(title: "Abrir a lista de contatos", action: #selector(mostrarLista), keyEquivalent: "")
        cab.target = self
        menuBarra.addItem(cab)
        if !lista.meuStatus.isEmpty {
            let quem = NSMenuItem(title: lista.meuNome.isEmpty ? "Conectado" : lista.meuNome, action: nil, keyEquivalent: "")
            quem.isEnabled = false
            menuBarra.addItem(quem)
            menuBarra.addItem(.separator())
            for (k, nome, cor) in [("online", "Disponível", NSColor.systemGreen), ("busy", "Ocupado", NSColor.systemRed), ("away", "Ausente", NSColor.systemOrange), ("invisible", "Aparecer offline", NSColor.systemGray)] {
                let x = NSMenuItem(title: nome, action: #selector(mudarStatus(_:)), keyEquivalent: "")
                x.target = self
                x.representedObject = k
                x.state = lista.meuStatus == k ? .on : .off
                x.image = bolinha(cor, anel: k == "invisible")
                menuBarra.addItem(x)
            }
        }
        menuBarra.addItem(.separator())
        let tr = NSMenuItem(title: "Trocar servidor…", action: #selector(trocarServidor), keyEquivalent: ""); tr.target = self
        menuBarra.addItem(tr)
        menuBarra.addItem(NSMenuItem(title: "Sair", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q"))
    }

    @objc func mudarStatus(_ s: NSMenuItem) { if let k = s.representedObject as? String { lista.post(["type": "status", "status": k]) } }

    func bolinha(_ cor: NSColor, anel: Bool) -> NSImage {
        NSImage(size: NSSize(width: 10, height: 10), flipped: false) { r in
            let p = NSBezierPath(ovalIn: r.insetBy(dx: 1, dy: 1))
            if anel { cor.setStroke(); p.lineWidth = 1.6; p.stroke() } else { cor.setFill(); p.fill() }
            return true
        }
    }
}

@main
enum Inicio {
    static func main() {
        let app = NSApplication.shared
        app.setActivationPolicy(.regular)
        app.delegate = App.shared
        app.run()
    }
}
