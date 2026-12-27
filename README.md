<div align="center">

<img src="public/logo.svg" width="120" alt="Logo do MSN 2026">

# MSN 2026

**O mensageiro que a gente amava, de volta e repaginado para 2026.**
Lista de contatos, janelas de conversa, chamar atenção que sacode a tela, winks, nick colorido…
e agora chamadas de voz e vídeo em grupo, compartilhamento de tela e servidores com canais.

![Versão](https://img.shields.io/badge/vers%C3%A3o-1.1%20(teste)-3b82f6)
![Windows](https://img.shields.io/badge/Windows-10%20%7C%2011-0ea5e9)
![Mac](https://img.shields.io/badge/macOS-12.3%2B-111827)
![Licença](https://img.shields.io/badge/licen%C3%A7a-n%C3%A3o%20comercial-8b5cf6)

[**⬇️ Baixar para Windows**](../../releases/latest) · [**⬇️ Baixar para Mac**](../../releases/latest)

</div>

> [!IMPORTANT]
> **Versão 1.1 — fase de testes.** O servidor de testes fica aberto **temporariamente**, só para a galera experimentar.
> Ele pode sair do ar, ficar lento ou ter os dados apagados a qualquer momento. Não use para nada importante.

<p align="center">
  <img src="docs/imagens/lista.png" height="420" alt="Lista de contatos">
  &nbsp;
  <img src="docs/imagens/conversa.png" height="420" alt="Janela de conversa">
</p>

---

## ⬇️ Como testar

### Windows
1. Baixe o **`MSN2026.exe`** na página de [Releases](../../releases/latest).
2. Dê dois cliques. **Não instala nada**: o app guarda tudo numa pasta `MSN2026-dados` ao lado do `.exe`. Não quer mais? Apague os dois.
3. Crie sua conta, adicione os amigos pelo código (`nick#1234`) e pronto.

### Mac
1. Baixe o **`MSN2026-Mac.zip`** na página de [Releases](../../releases/latest) e abra o zip.
2. Arraste o **MSN 2026** para a pasta **Aplicativos**.
3. Na primeira vez o macOS avisa que não pode verificar o app (ele não tem assinatura paga da Apple). Tente abrir uma vez, depois vá em **Ajustes do Sistema → Privacidade e Segurança** e clique em **Abrir Mesmo Assim**.

Funciona em Macs com Apple Silicon e com Intel (macOS 12.3 ou mais novo). O app tem ~1 MB porque usa o motor do Safari que já vem no Mac.

Os apps da Release já vêm configurados para o servidor de testes. O de Windows **se atualiza sozinho** quando sai versão nova; nos dois, a interface se atualiza sozinha pelo servidor.

> [!NOTE]
> O `.exe` não tem assinatura digital paga, então o Windows pode mostrar o aviso do SmartScreen na primeira vez.
> Clique em **Mais informações → Executar assim mesmo**. Se preferir, compile você mesmo (veja abaixo).
>
> Se aparecer **"O controle inteligente de aplicativos bloqueou…"** (Windows 11), não existe liberação para um programa só. Não precisa desligar a proteção: abra o MSN no Edge ou no Chrome e use **Instalar MSN 2026** no fim da barra de endereço.

**Requisitos:** Windows 10 ou 11. Ele usa o motor do Edge que já vem no Windows (WebView2), por isso o arquivo tem só ~1,4 MB.

---

## ✨ O que tem

### Do MSN clássico
- **Status**: Disponível, Ocupado, Ausente, Volto já e Aparecer offline.
- **Mensagem pessoal** e **"Ouvindo agora"**, que pode ser automático: mostra o que está tocando no Windows.
- **Chamar atenção**, que **sacode o monitor inteiro** (dá para desligar).
- **Winks 3D na tela inteira**: 50 animações próprias, feitas no Blender: gol, bolo, fogos, OVNI, unicórnio, os clássicos refeitos e até os porcalhões (pum, arroto, meleca…)
- **Vários winks em seguida**: mande um atrás do outro; eles entram na fila e tocam em sequência (Esc pula).
- **Winks seus**: suba um GIF ou vídeo e ele vira wink. Quem recebe pode guardar e reenviar, como no MSN antigo.
- **Nick colorido** estilo Messenger Plus: `[c=azul]Nome[/c=rosa]`, arco-íris, negrito…
- Emoticons por código (`:)` `(L)` `(H)`), "fulano acabou de entrar", "está digitando…", som de quando alguém entra, fontes, cenas e grupos de contatos.
- **Jogos na conversa**: Jogo da Velha, Caça-Bandeiras e Roda da Decisão.
- **Clipe de voz** (até 15 s, segurando F2) e **desenho à mão**.

### De 2026
- **Chamadas de voz e vídeo**, a dois ou **em grupo (até 12 pessoas)**, com **compartilhamento de tela** até 4K e 60 quadros por segundo. O app escolhe sozinho o melhor jeito de enviar: AV1 para textos e programas (nítido, gasta pouquíssima internet) e H.264 na placa de vídeo para jogos (fluido, sem pesar no processador).
- **Do seu jeito na hora de assistir**: mude o tamanho da tela compartilhada, dê zoom, esconda (e pare de receber), deixe em tela cheia ou abra **em outra janela**, que pode ficar por cima de tudo. Volume separado para cada pessoa.
- **Grupos sem precisar de servidor**: é só clicar em *Convidar* numa conversa, como o grupo de DM do Discord.
- **Servidores com canais** de texto e de voz, e convites.
- **Arquivos direto entre as pessoas (P2P)**: não passam pelo servidor.
- Figurinhas (e as suas próprias), GIFs, memes, reações, respostas e imagens coladas.
- **Contador ao vivo**: "1.234 pessoas no MSN 2026 agora", como a Steam faz com os jogos.
- Temas Liquid Glass, Sólido e Aurora, claro ou escuro.
- Funciona também **no navegador e no celular** (dá para "instalar" na tela inicial).

<p align="center"><img src="docs/imagens/wink.png" width="520" alt="Um wink tocando por cima da conversa"></p>

---

## 🧠 Como funciona

```
 PC da Ana (MSN2026.exe)                      PC da Bia (MSN2026.exe ou navegador)
        │  ╲                                     ╱  │
        │   ╲──── voz, vídeo, tela, arquivos ───╱   │   ← DIRETO entre vocês (P2P, WebRTC),
        │                                            │     criptografado, não passa pelo servidor
        └──────────────┐            ┌────────────────┘
                       ▼            ▼
                    Servidor (Rust)
     contas, contatos, mensagens de texto, imagens, servidores/canais
     e a "sinalização" que ajuda os dois lados a se acharem
```

| Parte | O que é | Pasta |
|---|---|---|
| **Servidor** | Rust (tokio + axum) + WebSocket, um executável só. Contas, mensagens, sinalização P2P, STUN próprio, LGPD e moderação | `servidor/` |
| **App web** | HTML + JavaScript puro, sem framework. É a mesma interface no navegador, no celular e dentro do `.exe` | `public/` |
| **App de Windows** | Rust (API do Windows) + WebView2, menos de 1 MB. Janelas nativas, bandeja, efeitos na tela inteira e atualização automática | `aplicativo/` |
| **App de Mac** | Swift (AppKit) + WKWebView. Janelas nativas, Dock, menu na barra de cima, notificações e winks na tela inteira | `mac/` |
| **Winks 3D** | Cenas feitas por código no Blender (Python), prontas em vídeo com transparência | `winks3d/`, `winks/` |

---

## 🛠️ Rodar o seu próprio servidor

Você precisa do [Rust](https://rustup.rs) (só para compilar; o servidor pronto é um executável único, sem dependências).

```bash
cp .env.example .env
```
```bash
cargo run --release -- --no-open
```

O executável fica em `target/release/msn-servidor`. Ele leva o site embutido: para levar para outro computador, copie o executável e, ao lado, a pasta `winks/` (os vídeos dos winks 3D).

O servidor sobe em `http://localhost:3000`. Abra no navegador e já dá para usar. Para chamadas de voz e vídeo fora do `localhost`, o navegador exige **HTTPS**: o servidor gera um certificado próprio (`HTTPS_PORT`), ou você coloca um proxy com HTTPS na frente (Caddy, Cloudflare Tunnel, Tailscale Funnel…).

Antes de abrir para outras pessoas, preencha no `.env` **quem responde pelos dados** (`CONTROLADOR_NOME`, `CONTATO_PRIVACIDADE`) e **quem modera** (`ADMIN_EMAILS`). Tem um instalador pronto para Mac em `servidor-mac/instalar.sh`.

### Gerar o `.exe` apontando para o seu servidor

Precisa do [Rust](https://rustup.rs) e do [Node.js](https://nodejs.org) 20 ou mais novo (só para compilar; quem usa não precisa de nada).

```bash
npm run build:app -- --servidor=https://seu-servidor.exemplo.com
```

O arquivo sai em `dist/MSN2026.exe`, junto com `dist/MSN2026.exe.sig` (a assinatura da atualização). Para atualizar os amigos automaticamente, copie **os dois** para a pasta `downloads/` do servidor.

> [!IMPORTANT]
> No primeiro build é criada a sua **chave de assinatura** em `~/.msn2026/assinatura-atualizacao.pem` (fora do repositório). O `.exe` só aceita atualizações assinadas por ela: assim, mesmo que alguém invada o servidor e troque o arquivo, ninguém recebe um `.exe` falso. **Guarde uma cópia dessa chave** e nunca a publique.

### Gerar o app de Mac

Num Mac com as Command Line Tools do Xcode (`xcode-select --install`):

```bash
bash mac/build.sh --servidor=https://seu-servidor.exemplo.com
```

Sai em `dist/mac/` (o `.app` e o `MSN2026-Mac.zip`). Copie o zip para a pasta `downloads/` do servidor para ele aparecer em `/baixar/mac` e no convite.

### Esconder o IP nas chamadas (opcional)

Para que chamadas e arquivos com quem **não é contato** não mostrem o IP de ninguém, instale uma retransmissão TURN (por exemplo o [coturn](https://github.com/coturn/coturn)) com `use-auth-secret` e preencha no `.env`:

```
TURN_SECRET=o-mesmo-static-auth-secret-do-coturn
TURN_URL=turns:seu-servidor.exemplo.com:443?transport=tcp
```

O servidor entrega a cada pessoa uma credencial que vale 24 h. Entre contatos as chamadas continuam diretas (não gastam a sua internet). Deixe o coturn ouvindo só no `127.0.0.1`, com `allowed-peer-ip=127.0.0.1` e `no-tcp-relay`, para ele não virar um proxy aberto.

### Alguém esqueceu a senha

Pare o servidor e rode, com o código (`nome#1234`) ou o e-mail da pessoa:

```bash
echo 123 | ./msn-servidor --no-open "--redefinir=nome#1234"
```

A senha provisória vale por 7 dias e não abre a conta: só serve para a pessoa criar uma senha nova. As sessões abertas dela são encerradas.

### Testes

```bash
npm install
```
```bash
npm run build:servidor
```
```bash
npm test
```

Mais de 140 testes de ponta a ponta (contas, menores e supervisão, P2P, moderação, jogos, winks, exportação e exclusão de dados, segurança) num servidor temporário.

---

## 📜 Regras

O código é aberto para **estudar, usar, modificar e compartilhar, sem fins comerciais**, sob a licença [PolyForm Noncommercial 1.0.0](LICENSE).

✅ **Pode**
- usar para você, sua família e seus amigos;
- rodar o seu próprio servidor;
- modificar, criar versões suas e compartilhar (mantendo a licença e o aviso de copyright);
- sugerir ideias e mandar melhorias (issues e pull requests são bem-vindos!).

🚫 **Não pode**
- **vender**, cobrar assinatura, colocar anúncios ou usar o projeto (ou partes dele) para ganhar dinheiro;
- dizer que o projeto é seu ou oficial da Microsoft.

🖥️ **Sobre o servidor de testes**
- Ele é **do autor** e **não faz parte do que é compartilhado**: nenhum acesso, senha ou configuração dele está neste repositório.
- Quer mexer no código? **Rode o seu próprio servidor** e gere o seu `.exe`. Não aponte versões modificadas para o servidor de testes.
- É proibido atacar, sobrecarregar, fazer spam, criar contas em massa ou postar conteúdo ilegal. Quem fizer isso é banido e os registros podem ir para as autoridades.
- Valem os [Termos de Uso](public/termos.html) e a [Política de Privacidade](public/privacidade.html) que aparecem no app.

---

## 🔒 Segurança e privacidade

- **Chamadas e arquivos** vão direto entre as pessoas, criptografados (WebRTC). O servidor só repassa os "bilhetes" para elas se conectarem.
- **Seu IP fica escondido de quem não é seu contato**: em grupos e canais de voz com desconhecidos, a chamada passa pela retransmissão do servidor (TURN). E dá para ligar o **modo privado** (☰ → Esconder meu IP) para esconder sempre.
- **Seu e-mail só aparece para os seus contatos.** Quem está no mesmo grupo ou servidor, ou te mandou pedido de amizade, vê só um apelido. Para adicionar alguém, use o código `nick#1234`.
- **Senha** com scrypt, sessões aleatórias, limite de tentativas por IP e por conta e CSP rígida no app.
- **Atualizações do `.exe` assinadas** (RSA-3072): o app confere a assinatura antes de instalar qualquer versão nova.
- **Limites contra abuso**: cotas de envio, proteção contra flood no WebSocket, limite de cadastros, convites e denúncias.
- **Menores de idade** (LGPD + ECA Digital): idade mínima de 12 anos. Até 16, a conta só funciona depois de um **responsável** vincular. O responsável aprova contatos novos e define limite de uso, mas **não** vê as conversas.
- **Denúncias e moderação** em mensagens, contas e servidores, além de um canal público em `/denuncia.html`.
- **Seus dados**: baixe tudo (JSON) ou exclua a conta na hora, pelo menu ☰ → Privacidade e meus dados.

Achou uma falha de segurança? **Não teste no servidor de testes e não abra issue pública.** Veja o [SECURITY.md](SECURITY.md).

---

## 📁 Estrutura

```
servidor/           servidor (Rust): HTTP, WebSocket, conversas, servidores, chamadas, jogos, STUN, LGPD e moderação
public/             o app (index.html, app.js, style.css) e as páginas públicas
aplicativo/         app de Windows (Rust, WebView2): janelas, bandeja, efeitos na tela inteira
mac/                app de Mac (Swift, WKWebView): janelas, Dock, menu na barra de cima, winks
winks/              os winks prontos (vídeo com transparência e miniatura)
winks3d/            as cenas dos winks no Blender e o que transforma em vídeo
servidor-mac/       instalação do servidor num Mac (launchd + Caddy)
scripts/            build do .exe, ícones, logo e testes
docs/               pesquisa sobre o MSN original e imagens do README
```

---

<div align="center">

Projeto independente, feito por nostalgia. **Não é afiliado, patrocinado nem aprovado pela Microsoft.**
"MSN" e "Windows Live Messenger" são marcas da Microsoft, citadas só como referência histórica.
O logo, os sons, os winks, os emoticons e as figurinhas deste projeto são **originais**.

</div>
