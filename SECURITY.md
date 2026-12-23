# Segurança

Obrigado por ajudar a deixar o MSN 2026 mais seguro! 💙

## Como reportar uma falha

- **Não abra issue pública** e **não teste no servidor de testes**: suba o seu próprio servidor local (`npm start`) e reproduza lá.
- Use o botão **"Report a vulnerability"** na aba **Security** deste repositório (aviso privado do GitHub).
- Conte o que encontrou, como reproduzir e o impacto que você imagina. Se tiver, mande uma sugestão de correção.

A resposta vem assim que possível. Quando a correção sair, você ganha os créditos (se quiser).

## O que está no escopo

- O servidor (`servidor/`), o app web (`public/`), o app de Windows (`aplicativo/`) e o de Mac (`mac/`).
- Problemas como: ler ou escrever em conversas dos outros, roubar sessão, XSS, executar código, ler arquivos do servidor, derrubar o servidor com pouco esforço e enganar o atualizador do `.exe`.

## Fora do escopo

- Ataques de força bruta, de volume ou de negação de serviço contra o servidor de testes.
- Engenharia social, spam e o aviso do SmartScreen (o `.exe` não tem assinatura paga).
