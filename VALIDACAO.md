# Validação da migração V24

- Leitor JavaScript executado no Chromium com o XLSX de referência: igualdade integral das células das nove abas reconhecidas e dos metadados de cores de operação com o leitor Python da V23.
- Exportação XLSX JavaScript: arquivo de teste aberto com openpyxl; total de 12h verificado.
- Motor operacional executado no DOM do Chromium com armazenamento simulado e os dados do XLSX de referência: 55 planos, 391 registros; filtro Balcão 29/12, visão Lunares e opções de coordenação verificados.
- Sintaxe verificada com Node (`node --check`) nos módulos JavaScript e servidor.
- Supabase ao vivo: após a retomada do projeto `myvetgtnheigkzbbhpng.supabase.co` (storage 200), a chave publishable autenticou em `/rest/v1/lunares_state`; `GET ?id=eq.main&select=state,updated_at` retornou 200 `[]` e um `POST` de validação com `updated_at` inválido retornou `22007` (não `42501`), confirmando tabela, colunas e política RLS de inserção ativa sem gravar linha de teste. O contrato de cliente (`apikey`, `Prefer: resolution=merge-duplicates,return=representation`) foi exercitado também contra servidor local simulado.
- Limites: a versão V24.2 roda como arquivos estáticos ES modules, sem Vite/React/build, com sincronização opcional via Supabase (chave publishable no cliente). A primeira publicação real de dados e a exportação online/CORS do Google não foram validadas contra o serviço real. O arquivo real utilizado para teste não está incluído no pacote.
