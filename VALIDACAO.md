# Validação da migração V24

- Leitor JavaScript executado no Chromium com o XLSX de referência: igualdade integral das células das nove abas reconhecidas e dos metadados de cores de operação com o leitor Python da V23.
- Exportação XLSX JavaScript: arquivo de teste aberto com openpyxl; total de 12h verificado.
- Motor operacional executado no DOM do Chromium com armazenamento simulado e os dados do XLSX de referência: 55 planos, 391 registros; filtro Balcão 29/12, visão Lunares e opções de coordenação verificados.
- Sintaxe verificada com Node (`node --check`) nos módulos JavaScript e servidor.
- Limites: a versão V24.2 passou a rodar como arquivos estáticos ES modules, sem Vite/React/build, com sincronização opcional via Supabase (chave publishable no cliente). No momento da entrega o projeto Supabase informado estava pausado (`myvetgtnheigkzbbhpng.supabase.co` com NXDOMAIN e `/storage/v1/status` retornando 540), portanto a integração ao vivo, o SQL de RLS e a exportação online/CORS do Google não foram validados contra o serviço real. O arquivo real utilizado para teste não está incluído no pacote.
