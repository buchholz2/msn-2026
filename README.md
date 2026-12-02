<div align="center">

<img src="public/logo.svg" width="120" alt="Logo do MSN 2026">

# MSN 2026

**O mensageiro que a gente amava, de volta e repaginado para 2026.**
Lista de contatos, janelas de conversa, chamar atenção que sacode a tela, winks, nick colorido…
e agora chamadas de voz e vídeo em grupo, compartilhamento de tela e servidores com canais.

![Versão](https://img.shields.io/badge/vers%C3%A3o-1.0%20(teste)-3b82f6)
![Windows](https://img.shields.io/badge/Windows-10%20%7C%2011-0ea5e9)
![Licença](https://img.shields.io/badge/licen%C3%A7a-n%C3%A3o%20comercial-8b5cf6)

[**⬇️ Baixar o MSN 2026 para Windows**](../../releases/latest)

</div>

> [!IMPORTANT]
> **Versão 1.0 — fase de testes.** O servidor de testes fica aberto **temporariamente**, só para a galera experimentar.
> Ele pode sair do ar, ficar lento ou ter os dados apagados a qualquer momento. Não use para nada importante.

<p align="center">
  <img src="docs/imagens/lista.png" height="420" alt="Lista de contatos">
  &nbsp;
  <img src="docs/imagens/conversa.png" height="420" alt="Janela de conversa">
</p>

---

## ⬇️ Como testar

1. Baixe o **`MSN2026.exe`** na página de [Releases](../../releases/latest).
2. Dê dois cliques. **Não instala nada**: o app guarda tudo numa pasta `MSN2026-dados` ao lado do `.exe`. Não quer mais? Apague os dois.
3. Crie sua conta, adicione os amigos pelo código (`nick#1234`) e pronto.

O `.exe` da Release já vem configurado para o servidor de testes e **se atualiza sozinho** quando sai versão nova.

> [!NOTE]
> O `.exe` não tem assinatura digital paga, então o Windows pode mostrar o aviso do SmartScreen na primeira vez.
> Clique em **Mais informações → Executar assim mesmo**. Se preferir, compile você mesmo (veja abaixo).

**Requisitos:** Windows 10 ou 11. Ele usa o motor do Edge que já vem no Windows (WebView2), por isso o arquivo tem só ~1,4 MB.

---

## ✨ O que tem

### Do MSN clássico
- **Status**: Disponível, Ocupado, Ausente, Volto já e Aparecer offline.
- **Mensagem pessoal** e **"Ouvindo agora"**, que pode ser automático: mostra o que está tocando no Windows.
- **Chamar atenção**, que **sacode o monitor inteiro** (dá para desligar).
- **Winks na tela inteira**: mais de 30 animações próprias.
- **Winks seus**: suba um GIF ou vídeo e ele vira wink. Quem recebe pode guardar e reenviar, como no MSN antigo.
- **Nick colorido** estilo Messenger Plus: `[c=azul]Nome[/c=rosa]`, arco-íris, negrito…
- Emoticons por código (`:)` `(L)` `(H)`), "fulano acabou de entrar", "está digitando…", som de quando alguém entra, fontes, cenas e grupos de contatos.
- **Jogos na conversa**: Jogo da Velha, Caça-Bandeiras e Roda da Decisão.
- **Clipe de voz** (até 15 s, segurando F2) e **desenho à mão**.

### De 2026
- **Chamadas de voz e vídeo**, a dois ou **em grupo (até 12 pessoas)**, com **compartilhamento de tela**.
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
                    Servidor (Node.js)
     contas, contatos, mensagens de texto, imagens, servidores/canais
     e a "sinalização" que ajuda os dois lados a se acharem
```

| Parte | O que é | Pasta |
|---|---|---|
| **Servidor** | Node.js puro + WebSocket. Contas, mensagens, sinalização P2P, STUN próprio, LGPD e moderação | `server.js`, `lib/` |
| **App web** | HTML + JavaScript puro, sem framework. É a mesma interface no navegador, no celular e dentro do `.exe` | `public/` |
| **App de Windows** | C# (.NET Framework 4.8) + WebView2. Janelas nativas, bandeja, efeitos na tela inteira e atualização automática | `desktop/` |

---

## 🛠️ Rodar o seu próprio servidor

Você precisa do [Node.js](https://nodejs.org) 20 ou mais novo.

```bash
npm install
```
```bash
cp .env.example .env
```
```bash
npm start
```

O servidor sobe em `http://localhost:3000`. Abra no navegador e já dá para usar. Para chamadas de voz e vídeo fora do `localhost`, o navegador exige **HTTPS**: o servidor gera um certificado próprio (`HTTPS_PORT`), ou você coloca um proxy com HTTPS na frente (Caddy, Cloudflare Tunnel, Tailscale Funnel…).

Antes de abrir para outras pessoas, preencha no `.env` **quem responde pelos dados** (`CONTROLADOR_NOME`, `CONTATO_PRIVACIDADE`) e **quem modera** (`ADMIN_EMAILS`). Tem um instalador pronto para Mac em `servidor-mac/instalar.sh`.

### Gerar o `.exe` apontando para o seu servidor

Precisa do [.NET SDK](https://dotnet.microsoft.com/download) 8 ou mais novo (só para compilar; quem usa não precisa de nada).

```bash
npm run build:app -- --servidor=https://seu-servidor.exemplo.com
```

O arquivo sai em `dist/MSN2026.exe`, junto com `dist/MSN2026.exe.sig` (a assinatura da atualização). Para atualizar os amigos automaticamente, copie **os dois** para a pasta `downloads/` do servidor.

> [!IMPORTANT]
> No primeiro build é criada a sua **chave de assinatura** em `~/.msn2026/assinatura-atualizacao.pem` (fora do repositório). O `.exe` só aceita atualizações assinadas por ela: assim, mesmo que alguém invada o servidor e troque o arquivo, ninguém recebe um `.exe` falso. **Guarde uma cópia dessa chave** e nunca a publique.

### Testes

```bash
npm test
```

Mais de 100 testes de ponta a ponta (contas, menores e supervisão, P2P, moderação, jogos, winks, exportação e exclusão de dados, segurança) num servidor temporário.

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
server.js           servidor: HTTP, WebSocket, conversas, servidores, chamadas, jogos
lib/governanca.js   LGPD, ECA Digital, supervisão familiar, denúncias e moderação
lib/stun.js         STUN próprio (ajuda o P2P a achar o caminho)
public/             o app (index.html, app.js, style.css) e as páginas públicas
desktop/            app de Windows (C#, WebView2): janelas, bandeja, efeitos na tela inteira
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
