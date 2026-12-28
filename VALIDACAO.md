# Validação da migração V24

- Leitor JavaScript executado no Chromium com o XLSX de referência: igualdade integral das células das nove abas reconhecidas e dos metadados de cores de operação com o leitor Python da V23.
- Exportação XLSX JavaScript: arquivo de teste aberto com openpyxl; total de 12h verificado.
- Motor operacional executado no DOM do Chromium com armazenamento simulado e os dados do XLSX de referência: 55 planos, 391 registros; filtro Balcão 29/12, visão Lunares e opções de coordenação verificados.
- Sintaxe verificada com Node (`node --check`) nos módulos JavaScript e servidor.
- Limites: a navegação externa foi bloqueada no navegador de teste. A versão V24.1 passou a rodar como arquivos estáticos ES modules, sem Vite/React/build. A exportação online real e o CORS do Google não foram validados. O arquivo real utilizado para teste não está incluído no pacote.
