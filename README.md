# Microservices Node Lesson — REST + RabbitMQ

Este projeto foi feito para **aula prática** mostrando uma arquitetura mínima de microserviços em Node.js com:
- **API Gateway** (Express) — roteia chamadas síncronas para os serviços.
- **Users Service** (Express) — CRUD de usuários; publica eventos em **RabbitMQ**.
- **Orders Service** (Express) — cria pedidos; consome eventos do RabbitMQ e valida usuários via chamada síncrona.
- **RabbitMQ** — broker de mensagens (fila/exchange).

> Foco didático: demonstrar **comunicação síncrona** (HTTP) e **assíncrona** (mensageria), isolamento de serviços, observabilidade simples (logs) e estratégias de resiliência (retries básicos).

---

## Arquitetura

```
client -> [API Gateway] --(HTTP)--> [Users Service]
                         --(HTTP)--> [Orders Service]
[Users Service] --(event user.created)--> [RabbitMQ] --> [Orders Service consumer]
```

- O **Users Service** publica `user.created` a cada criação.
- O **Orders Service** consome `user.created` para manter um cache simples e também chama o **Users Service** (HTTP) para validação síncrona ao criar pedido.

---

## Requisitos

- Docker + Docker Compose
- Porta livre: 3000 (gateway), 3001 (users), 3002 (orders), 15672 (RabbitMQ management), 5672 (AMQP)

---

## Subir o ambiente

```bash
docker compose up --build
```
Aguarde os containers subirem. A UI do RabbitMQ estará em: http://localhost:15672 (user: `guest`, pass: `guest`).

---

## Testes rápidos (curl)

### Criar usuário
```bash
curl -X POST http://localhost:3000/users \  -H "Content-Type: application/json" \  -d '{"name":"Bruno Nascimento","email":"bruno@example.com"}'
```

### Listar usuários
```bash
curl http://localhost:3000/users
```

### Criar pedido (valida usuário síncrono e publica `order.created`)
```bash
# Troque <userId> pelo id retornado na criação do usuário (ex.: "u_1")
curl -X POST http://localhost:3000/orders \  -H "Content-Type: application/json" \  -d '{"userId":"u_1","items":[{"sku":"BOOK-123","qty":2}], "total": 120.50}'
```

### Listar pedidos
```bash
curl http://localhost:3000/orders
```

Verifique os logs do **Orders Service** para ver consumo de eventos `user.created` e cache sendo populado.

---

## Estrutura de pastas

```
microservices-node-lesson/
├─ docker-compose.yml
├─ gateway/
│  ├─ Dockerfile
│  ├─ package.json
│  └─ src/
│     └─ index.js
├─ services/
│  ├─ users-service/
│  │  ├─ Dockerfile
│  │  ├─ package.json
│  │  └─ src/
│  │     ├─ index.js
│  │     └─ amqp.js
│  └─ orders-service/
│     ├─ Dockerfile
│     ├─ package.json
│     └─ src/
│        ├─ index.js
│        └─ amqp.js
└─ common/
   └─ events.js
```

---

## Conceitos cobrados em aula

1. **Bounded Context** (Users vs Orders).
2. **Sincronismo vs Assíncronismo** (HTTP vs eventos).
3. **Resiliência** (retries simples para AMQP; timeouts HTTP).
4. **Idempotência** (ex.: não reprocessar `user.created` duas vezes — demo simplificado com cache).
5. **Observabilidade** (logs claros) e **Contrato de APIs** (rotas REST e payloads JSON).


---

## Conceitos didáticos demonstrados

- Síncrono vs Assíncrono: Gateway/HTTP vs eventos RabbitMQ.

- Resiliência: timeout no Orders → Users, fallback para cache populado por eventos.

- Idempotência (básica): consumo de user.created atualiza cache sem duplicar.

- Isolamento por serviço: cada app com seu Dockerfile e variáveis de ambiente.

---

## Exercícios

- Implementar `order.cancelled` e `user.updated`.
- Adicionar **persistência** (SQLite/Postgres via Prisma) por serviço => Persistência com Prisma + SQLite/Postgres por serviço.
- Criar **testes** (Jest/supertest) por serviço => Testes com Jest + supertest.
- Adicionar **retry com backoff** para conexões AMQP/HTTP => Retries com backoff para AMQP/HTTP.
- Incluir **circuit breaker** (p.ex. opossum) no Orders → Users => Circuit breaker (ex.: opossum) no Orders → Users.
- Expor **OpenAPI** (swagger-ui-express) => Swagger/OpenAPI no Users e Orders.



Bom estudo! 🚀

minhas  modificações  felipe 
# Microservices Node Lesson

Este projeto é uma arquitetura de **microserviços** em Node.js, utilizando **Express**, **RabbitMQ** e **Docker Compose** para demonstrar integração síncrona e assíncrona entre serviços.

---

## 1️⃣ Visão geral do projeto

A arquitetura é composta por três partes principais:

### Gateway (API Gateway)
- Recebe todas as requisições HTTP externas.
- Encaminha (proxy) para o serviço correto: **Users** ou **Orders**.
- Faz logs de diagnóstico de cada requisição recebida.

### Users Service (Serviço de usuários)
- Gerencia usuários: cria, lista e atualiza.
- Endpoints principais:
  - `POST /users` → cria usuário.
  - `GET /users` → lista usuários.

### Orders Service (Serviço de pedidos)
- Gerencia pedidos: cria, lista, cancela.
- Valida se o usuário existe antes de criar pedido.
- Publica eventos no **RabbitMQ** para informar outros serviços sobre pedidos criados ou cancelados.

### RabbitMQ (Broker de mensagens)
- Permite comunicação assíncrona entre serviços.
- Usa **exchanges** e **routing keys** para rotear mensagens.
- Eventos principais:
  - `user.created` → usuário criado.
  - `order.created` → pedido criado.
  - `order.cancelled` → pedido cancelado.

---

## 2️⃣ Gateway detalhado

### Função principal
- Recebe requisições externas (`POST /users`, `POST /orders`) e redireciona para o serviço correto.
- Loga todas as requisições para diagnóstico.

### Trechos importantes

**Logs iniciais**
```javascript
console.log('[gateway] configurando rotas...');
console.log(`[gateway] USERS_URL: ${USERS_URL}`);
console.log(`[gateway] ORDERS_URL: ${ORDERS_URL}`);
Mostra que o gateway está pronto e para onde cada serviço aponta.

Interceptador global

javascript
Copiar código
app.use((req, res, next) => {
  console.log(`[gateway] recebendo requisição: ${req.method} ${req.url}`);
  next();
});
Captura todas as requisições antes de serem enviadas.

req.method → GET, POST, DELETE, etc.

req.url → caminho requisitado.

Proxy de requisições

javascript
Copiar código
onProxyReq: (proxyReq, req, res) => {
  console.log(`[gateway] Proxying para USERS/ORDERS: ${req.method} ${req.url}`);
}
onError: (err, req, res) => {
  console.error('[gateway] Erro no proxy:', err.message);
  res.status(500).json({ error: 'Erro ao redirecionar' });
}
Redireciona para Users ou Orders.

Captura erros caso o serviço esteja offline.

Middleware JSON

javascript
Copiar código
app.use(express.json());
Converte requisições com JSON em objetos JavaScript.

3️⃣ RabbitMQ e eventos
Para que serve
Permite que serviços conversem sem depender do outro estar disponível.

Exemplo: Orders mantém cache de usuários via evento user.created.

Eventos configurados (events.js)
javascript
Copiar código
export const ROUTING_KEYS = {
  USER_CREATED: 'user.created',
  USER_UPDATED: 'user.updated',
  ORDER_CREATED: 'order.created',
  ORDER_CANCELLED: 'order.cancelled'
};
Criando canal no RabbitMQ
javascript
Copiar código
export async function createChannel(url, exchange, retries = 10, delay = 3000) { ... }
Conecta ao RabbitMQ, cria canal lógico e garante que a exchange exista.

Permite retries automáticos, útil em ambientes Docker.

Consumindo eventos no Orders Service
javascript
Copiar código
amqp.ch.consume(QUEUE, msg => {
  const user = JSON.parse(msg.content.toString());
  userCache.set(user.id, user);
  amqp.ch.ack(msg);
});
Orders mantém cache local de usuários para não depender sempre do Users Service.

4️⃣ Orders Service
Criação de pedido (POST /orders)
Recebe JSON:

json
Copiar código
{ "userId": "...", "items": [...], "total": 120.50 }
Valida campos obrigatórios → retorna 400 se faltar algo.

Valida usuário via HTTP (GET /users/:userId).

Se não existir → 400 (usuário inválido).

Se Users Service estiver offline → tenta userCache.

Cria pedido:

javascript
Copiar código
const order = { id, userId, items, total, status: 'created', createdAt: new Date().toISOString() };
orders.set(id, order);
Publica evento order.created no RabbitMQ.

Retorna 201 com o pedido criado.

Cancelamento de pedido (DELETE /orders/:id/cancel)
Busca pedido no Map.

Se não existir → 404.

Se já cancelado → 400.

Atualiza status para cancelled e adiciona cancelledAt.

Publica evento order.cancelled no RabbitMQ.

Retorna pedido atualizado.

5️⃣ Exemplos práticos
Criar usuário

powershell
Copiar código
$body = @{ name="Bruno Nascimento"; email="bruno@example.com" } | ConvertTo-Json
Invoke-RestMethod -Uri "http://localhost:3000/users" -Method POST -Body $body -ContentType "application/json"
Criar pedido

powershell
Copiar código
$body = @{ userId="u_s_lV_m"; items=@(@{sku="BOOK-123"; qty=2}); total=120.5 } | ConvertTo-Json
Invoke-RestMethod -Uri "http://localhost:3000/orders" -Method POST -Body $body -ContentType "application/json"
Listar pedidos

powershell
Copiar código
curl http://localhost:3000/orders
Cancelar pedido

powershell
Copiar código
curl -X DELETE http://localhost:3000/orders/o_16LDDa/cancel
6️⃣ Resumo rápido
Gateway → recebe requisições e redireciona.

Users Service → gerencia usuários.

Orders Service → cria, lista e cancela pedidos; valida usuários e publica eventos.

RabbitMQ → integra os serviços via eventos assíncronos (user.created, order.created, order.cancelled).

Cache de usuários no Orders → garante resiliência quando Users Service está offline.
