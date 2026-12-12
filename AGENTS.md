---
description: Diretrizes operacionais do projeto NBU (Novo Basquete Universitário)
---

# Regras do Projeto NBU

- **Git & Commits Econômicos:** Para qualquer commit ou publicação no GitHub, siga obrigatoriamente a skill `nbu-git-release` — delegando para um subagente com `Model: "flash_lite"` e criando uma branch de backup sequencial `0.0x` a cada push na `main`.
- **Validação de Código:** Sempre valide arquivos `.js` alterados com `node --check` antes de responder ao usuário.
- **Testes Visuais:** Não automatize nem tome o controle do navegador do usuário sem pedido explícito; o usuário testa ao vivo dando **F5** em `http://127.0.0.1:4173/` (`node server.mjs`).
- **Ambiente Windows + Google Drive (`H:\`):** Use sintaxe do PowerShell 5.1 (evite `&&` e `||`). Comandos no sandbox sobre `H:\` falham com `InitializeDefaultDrives` / `MODULE_NOT_FOUND`; tente sandboxed primeiro e, ao falhar, repita com `BypassSandbox: true`.
- **Idioma:** Responda sempre de forma concisa em português, com links clicáveis `file:///` para arquivos citados.
