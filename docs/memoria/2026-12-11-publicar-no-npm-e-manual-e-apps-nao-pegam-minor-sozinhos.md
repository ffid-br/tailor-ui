# Publicar o tailor-ui é manual (2FA do Raphael) e os apps não pegam versão minor sozinhos

**Contexto:** na 0.28.0 (mascotes de rosto quadrado) o merge do PR não levou nada aos apps. Faltavam dois passos que não estão escritos em lugar nenhum.
**Causa / decisão:**
- Não existe workflow de publicação. Depois do merge, alguém roda `npm publish` no `main` atualizado. A conta que publica no escopo `@ffid-br` tem 2FA: sem `--otp=<código>` o npm devolve `EOTP`. Sem login devolve `E404 Not Found - PUT`, que parece erro de permissão e não é.
- Os apps declaram `"@ffid-br/tailor-ui": "^0.x.0"`. Em versão 0.x o `^` trava no minor, então `^0.26.0` nunca instala a 0.28. Cada app (CRM, Pilot, Genius, accounts, BI) precisa de um PR trocando a versão.
**Por quê:** conferir com `npm view @ffid-br/tailor-ui dist-tags --prefer-online`; sem `--prefer-online` o cache responde a versão antiga e parece que publicou ou que não publicou.
**Toca:** `package.json`
**Status:** vigente
