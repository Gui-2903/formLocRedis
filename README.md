# 📍 FormLOC 2.0

O **FormLOC** é um sistema inteligente de gestão e validação de presença. Ele foi desenvolvido para garantir que formulários de eventos sejam preenchidos por pessoas reais, dentro do local físico permitido e sem duplicidade de respostas.

---

## 🔐 Área Administrativa (Painel de Gestão)

O projeto conta com um painel restrito dedicado à configuração e controle total do evento.
* **Acesso Restrito:** Login via credenciais de administrador (Usuário: `admin` | Senha: `admin`).
* **Geofencing (Cerca Geográfica):** O administrador define as coordenadas exatas (**Latitude/Longitude**) e o **raio de validação** em metros. O formulário só é liberado para quem estiver dentro desse perímetro.
* **Customização de Perguntas:** Painel para personalizar os campos do formulário de acordo com a necessidade.
* **Relatórios:** Visualização e exportação de dados de presença confirmada para gestão pós-evento.

---

## 🛡️ Camadas de Segurança e Validação

Para impedir fraudes e garantir que cada participante responda apenas uma vez por evento, o sistema utiliza:

1.  **Browser Fingerprinting:** Identificação única do hardware e navegador através de API especializada.
2.  **Redundância com LocalStorage:** Caso o navegador bloqueie o Fingerprint, o sistema utiliza o armazenamento local como plano B.
3.  **Validação via Redis:** Cruzamento instantâneo de dados no banco em memória para verificar se aquele ID já enviou uma resposta para o evento atual.

---

## 🚀 Status do Desenvolvimento

O projeto está na versão **2.0** e em fase de aprimoramento contínuo:

- [x] **Interface ADM:** Painel de configuração de local e perguntas funcional.
- [x] **Fingerprint & Fallback:** Sistema de identificação única operacional.
- [x] **Consulta Redis:** Leitura de informações do cache para validação de duplicidade (24/11).
- [ ] **Escrita no Redis (Em progresso):** Refatoração do módulo de configuração para realizar o *push* de novas informações diretamente para o Redis.

---

## 🛠️ Tecnologias Utilizadas

* **Redis:** Banco de dados de alta performance para validação ultra-rápida.
* **Fingerprint API:** Geração de identidade digital única por dispositivo.
* **Geolocalização:** Validação de proximidade geográfica em tempo real.
* **JavaScript (ES6+):** Lógica de fallback e manipulação de estado do navegador.
* **Vercel:** Infraestrutura para deploy e funções serverless.

---

## 🚧 Notas Técnicas

> **Aviso:** O projeto está em atualização ativa. No momento, a leitura dos dados no Redis está funcionando perfeitamente (permitindo bloquear usuários já registrados), mas a função de salvar novas configurações (push) via painel ADM está sendo finalizada para garantir a persistência total.

---

## ✉️ Contato

Se você tiver dúvidas sobre a lógica de geolocalização ou quiser saber mais sobre como o sistema funciona:

> **Interessado no projeto?** Entre em contato para um passo a passo simples ou demonstração em vídeo!


---
*Desenvolvido por Guilherme*

