# 📍 FormLOC — Presença em eventos com geolocalização

Sistema de registro de presença que só libera o formulário para quem está **dentro do raio do local do evento** e impede que o mesmo dispositivo responda duas vezes.

**Demo:** https://form-loc.vercel.app · **Painel admin:** https://form-loc.vercel.app/adm

> Criado no estágio do NUPEX/UEMG para acabar com presenças falsas: alunos compartilhavam o QR Code do evento e outras pessoas respondiam de casa.

## Como funciona

1. O navegador pede a localização e calcula a distância até o local (fórmula de **Haversine**).
2. Dentro do raio, o formulário é liberado. Fora dele, fica bloqueado.
3. O dispositivo é identificado por **FingerprintJS**, com um UUID salvo no `localStorage` como plano B.
4. O servidor **revalida a distância** e grava no PostgreSQL. A restrição `UNIQUE (evento_id, device_id)` garante uma resposta por dispositivo, mesmo com envios simultâneos.
5. Opcionalmente, a resposta também é enviada a um Google Forms.

> **Modo demonstração:** no painel, a opção *Exigir localização* pode ser desligada. O formulário abre de qualquer lugar, mas a distância continua sendo calculada e mostrada. É assim que a demo pública está configurada.

## Arquitetura

```
index.html + script.js      → formulário (HTML/CSS/JS puro)
adm/  e  config/            → login e painel administrativo (mapa com Leaflet)
api/                        → funções serverless da Vercel (Node.js)
  config.js                   GET público / PUT só admin
  submit.js                   valida, revalida a distância e grava a presença
  has-responded.js            este dispositivo já respondeu?
  responses.js                lista, filtra, exclui e exporta CSV (só admin)
  login.js / check-auth.js    sessão com JWT HS256 em cookie HttpOnly
  health.js                   status da função e do banco
lib/                        → banco (Neon), autenticação, utilitários e Google Forms
db/schema.sql               → tabelas `config` e `respostas`
test/                       → testes de integração com Postgres em memória (PGlite)
```

## Segurança

- Credenciais do admin **apenas em variáveis de ambiente**. Nada fica no código nem é retornado pela API.
- Sessão com JWT assinado (HS256), cookie `HttpOnly` + `Secure` + `SameSite=Strict`, comparação em tempo constante.
- Rotas de escrita e relatórios exigem login.
- Validação e limites de tamanho em todas as entradas, e consultas SQL parametrizadas.
- Exportação CSV protegida contra injeção de fórmulas no Excel, e dados exibidos no painel com `textContent` (sem XSS).

## Evolução: Redis → PostgreSQL

A versão 2 usava **Upstash Redis**. O plano gratuito apaga bancos sem uso por cerca de 30 dias, e foi isso que tirou a demo do ar. Na versão 3 os dados foram para o **PostgreSQL no Neon**. O plano gratuito do Neon não apaga projetos inativos: o banco "dorme" e acorda sozinho na primeira consulta. O modelo relacional também deixou a regra de "uma resposta por dispositivo" garantida pelo próprio banco, e não só pela aplicação.

## Rodar localmente

```bash
npm install
npm test        # testes de integração (Postgres em memória)
npm run dev     # http://localhost:3000  (login local: admin / dev)
```

## Deploy (Vercel)

Variáveis de ambiente do projeto:

| Variável | Para quê |
|---|---|
| `DATABASE_URL` | Conexão do Neon (criada automaticamente pela integração *Storage → Neon* da Vercel) |
| `SESSION_SECRET` | Texto longo e aleatório para assinar a sessão |
| `ADMIN_USER` / `ADMIN_PASS` | Login do painel |
| `JWT_EXPIRATION_SECONDS` | Opcional, padrão 3600 |

As tabelas são criadas automaticamente na primeira requisição.

---
Desenvolvido por [Guilherme Ferreira de Souza](https://guilhermefer.vercel.app)
