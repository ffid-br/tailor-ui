# As Novidades do app ficam no `product_updates`, não no `src/content/novidades.ts`

**Contexto:** cada app guardava o changelog do menu Novidades num arquivo próprio. Todo PR com mudança visível mexia nele, os PRs paralelos conflitavam (o teste exige ids em ordem) e corrigir um texto exigia deploy.
**Causa / decisão:** o Raphael decidiu em 07/12/2026 que as Novidades vão para a coleção `product_updates` do tracking, gravadas no merge pelo MCP Tailor (`create_product_update`) ou pela tela Admin › Novidades do accounts. É o padrão de todos os Claudes (skill `tailor-os:novidades`). Qualquer pessoa da FFID grava. As entradas antigas foram importadas em 07/12 (CRM 184, Pilot 37, accounts 16, BI 16).
**Por quê:** uma fonte só, sem conflito entre PRs e sem deploy para publicar ou corrigir.
**Toca:** `src/components/TailorNovidades.tsx` (`useNovidadesDaApi`, 0.27.0: busca `GET /product-updates?app=`, guarda a última lista no sessionStorage, cai no fallback local)
**Status:** vigente
