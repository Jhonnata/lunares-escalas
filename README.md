# Portal Lunares V24 — Estático / GitHub Pages / Supabase

Site estático em módulos ES nativos do navegador: não usa Vite, React, `npm install` nem build. O motor operacional e o renderizador DOM da V23 permanecem em `src/portal.js` para preservar as regras e o layout. A leitura XLSX e a exportação Excel são implementadas em JavaScript no navegador. A sincronização entre pessoas usa Supabase Data API (REST) com chave pública `sb_publishable_...` e RLS. Não usa Python, Apps Script, credenciais de serviço, Google Sheets API, nem grava na planilha.

## Executar localmente (Windows, macOS, Linux)
Instale Node.js 18 ou superior e na pasta do projeto execute:

```sh
node server.mjs
```

Também funciona com `npm start` ou `npm run dev`. Abra http://127.0.0.1:8765/ para o portal operacional ou http://127.0.0.1:8765/consulta.html para a página mobile "Minha escala". Não há etapa de instalação nem de build. Qualquer servidor HTTP estático na pasta do projeto serve o portal; abrir `index.html` diretamente por `file://` pode ser bloqueado pelo navegador ao carregar `src/portal.html` e `src/styles.xml`. Feche o servidor Python antigo antes de usar a mesma porta. A fonte Online usa o servidor Node **local** para baixar os bytes da exportação XLSX (GET apenas); o navegador interpreta os bytes. Funciona quando o link permite exportação sem login. O servidor escuta apenas em localhost e não deve ser exposto diretamente à internet. A fonte Local usa o seletor de arquivos do navegador, sem envio do XLSX ao servidor. Se alterar o Excel, selecione novamente o arquivo. CSV não contém as abas diárias.

## Publicação no GitHub Pages
Repositório: `Jhonnata/lunares-escalas` (público, branch `main`). O workflow `.github/workflows/pages.yml` copia `index.html`, `consulta.html` e `src/` para `site/` e publica esse diretório sem instalar dependências nem compilar.

1. Em Settings → Pages → Build and deployment → Source, escolha GitHub Actions.
2. Em Actions, execute o workflow “Publicar Lunares no GitHub Pages” (ou faça push em `main`).
3. Abra o endereço informado no deploy (`https://jhonnata.github.io/lunares-escalas/`); a página para o profissional conferir a própria escala no celular fica em `https://jhonnata.github.io/lunares-escalas/consulta.html` (também acessível pelo link "Minha escala" no cabeçalho do portal). A configuração da fonte e as edições locais ficam no localStorage desse domínio. Não migram automaticamente entre localhost e Pages, computadores ou navegadores.

## Dados compartilhados via Supabase
Projeto: `https://myvetgtnheigkzbbhpng.supabase.co`, chave pública em `src/supabase-config.js` (publishable key é segura para expor no navegador; nunca coloque `sb_secret_...` no repositório).

Preparação única no painel do Supabase (SQL Editor):
1. Retome o projeto se estiver pausado (projetos gratuitos pausam após 7 dias sem tráfego; enquanto pausado o hostname retorna NXDOMAIN e o storage responde 540).
2. Execute o conteúdo de `supabase/schema.sql`. Ele cria `public.lunares_state` (uma linha `id='main'` com `state jsonb` e `updated_at`) e políticas RLS de leitura, inserção e atualização para `anon`/`authenticated`. Perguntas e respostas da página "Minha escala" ficam no mesmo estado compartilhado.

Funcionamento:
- Qualquer pessoa que abrir o Pages recebe a escala, configuração, cadastro de coordenadores e propostas do Kanban diretamente do Supabase, sem precisar selecionar XLSX local.
- Leituras de fonte (Local ou Online), alterações de configuração, coordenadores, Kanban e perguntas/respostas publicam o estado compartilhado (até 8 MB) e são refletidas nos demais navegadores em até 30 s (polling). O indicador ao lado do status mostra `Sincronizado`, `Atualizado` ou o erro.
- O Supabase é opcional: se estiver indisponível, o portal continua funcionando em modo local (localStorage). A fonte Online no Pages continua sujeita à restrição de CORS do Google abaixo.
- Atenção: o modo escolhido permite que qualquer visitante com o link edite os dados compartilhados, sem autenticação. Não publique nomes ou dados pessoais se isso for inadequado; para restringir escrita, remova as políticas de INSERT/UPDATE e publique apenas a partir de um backend autorizado.

## Fonte Google Sheets no Pages
GitHub Pages não executa `server.mjs`. No modo Online, o navegador tenta baixar o XLSX diretamente de `docs.google.com/spreadsheets/d/.../export?format=xlsx`; não é uma chamada à API Google. Funciona quando o Google permite a exportação pública e CORS. Se o link exigir login ou o Google bloquear a leitura, use “Baixar XLSX original” e selecione a cópia em Fonte Local. Em `npm start`, o servidor local usa `/api/workbook-bytes`; não há proxy público nem envio do arquivo ao GitHub. Depois de uma leitura bem-sucedida, o portal publica o estado no Supabase para os demais navegadores.

## Regras mantidas
- Abas diárias definem as trilhas fixas. Coluna F confirma as alocações desde 27/12; A é previsão (exceção histórica 26/12).
- Ordem CB, BAR (CB), BAR, AT, AJ; tabelas em ordem alfabética por função; cores originais de Venda/Open bar.
- Apoio geral móvel, sem inflar a cobertura dos bares. Lunares: seis nomes oficiais. Lista "Lunares" para apoio em horário quebrado (padrão: Marcos Silva e Eliane Lima, coordenadores), editável em Configuração e compartilhada via Supabase. Coordenação, Kanban e comentários locais, divisão de posto, auditoria, exportações XLSX/PNG.
- A página `consulta.html` permite conferir a escala pelo nome e dia, foi desenhada para celular e oferece perguntas/sinalizações; respostas podem ser publicadas na aba Perguntas do portal.
- Dados nominais permanecem na memória do navegador; as configurações e propostas locais podem conter nomes e ficam no navegador. Não publique dados pessoais em um repositório ou em uma página acessível ao público. A aplicação não fornece autenticação própria. O link padrão e os demais nomes da equipe foram removidos do código publicado; por solicitação, os dois coordenadores da lista de apoio "Lunares" (Marcos Silva e Eliane Lima) constam como padrão no código. Cole o seu link e cadastre os seis nomes oficiais na configuração do portal, um por linha. Marcos Silva e Eliane Lima são os coordenadores; Mailson é o produtor; Fernando João Medina Rodrigues da Silva, Douglas Melo Ferreira e Mariane Pinheiro de Almeida são chefes de bar. A classificação é exclusiva desses seis nomes. No mesmo localhost, as configurações válidas já salvas pela V23 são reaproveitadas.

## Desenvolvimento
`npm run check` verifica a sintaxe de todos os módulos JavaScript e do servidor. O servidor Node já inclui o proxy `/api/workbook-bytes` na porta 8765; para rodar uma segunda instância em outra porta use `PORT=8766 node server.mjs` (PowerShell: `$env:PORT=8766; node server.mjs`).
