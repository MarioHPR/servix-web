# Servix Front

## Conectar à API

O front usa `https://servix-api-en0u.onrender.com` como endereço padrão da API. Copie `.env.example` para `.env` para sobrescrever `VITE_API_BASE_URL` quando necessário. Se usar `/api` como base, o Vite encaminha `/api/*` ao endereço configurado em `VITE_API_PROXY_TARGET` e remove o prefixo `/api`.

Para apontar diretamente a outra origem, configure `VITE_API_BASE_URL` com a URL base da API; nesse modo, o backend precisa permitir CORS para a origem do front. Variáveis `VITE_*` são aplicadas quando o Vite inicia.

## Endpoints usados nas páginas internas

- Clientes: `GET/POST /clientes`
- Veículos: `GET /clientes/{clienteId}/veiculos`, `POST /clientes/{clienteId}/veiculo`; consulta por placa em `POST /placa`
- Serviços: `GET /servicos/cliente/{clienteId}`, `POST /servicos`
- Caixa e relatório: `GET/POST /caixa`

A API ainda não oferece endpoint de listagem global de serviços. Para a tela interna, o front consulta os serviços de cada cliente. A API foi ajustada para incluir os dados vinculados e o ID da ordem nas respostas, bem como mapear corretamente datas do caixa e itens da ordem. As respostas de caixa ainda não incluem ID de movimentação; a interface limita-se a listar e registrar lançamentos. A autenticação/login está fora desta integração inicial.

Inicie o backend e depois rode `pnpm dev` no front.
