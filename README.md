# Noxvigia

Plataforma multi-comunidade para registrar e organizar ações de moderação de grupos. Criada por [José Herbert Andrade Silva](https://github.com/Jose-Herbert-13), com identidade visual inspirada em seu portfólio.

**[Acessar o Noxvigia](https://noxvigia.vercel.app)**

A instância hospedada usa o Google OAuth em modo de teste. O mantenedor precisa incluir cada participante na lista de usuários de teste do Google antes do primeiro acesso. Um convite da equipe concede acesso apenas à comunidade indicada.

## O que já está no MVP

- Cadastro de comunidades independentes, cada uma com nome, plataforma, regras e planilha própria.
- Login Google e autorização de acesso no servidor.
- Link privado da comunidade e convites individuais, vinculados ao e-mail, com validade de 48 horas.
- Proprietário, administrador e consultor; remoção de administradores e cancelamento de convites pendentes.
- Dashboard, registros, busca, filtros, suspensões, banimentos, evidências e revogações.
- Ficha de cada membro, edição de identificação e infrações, banimento direto e revogação sem perder strikes.
- Política configurável de strikes, com contagem, limite, revisão e registro automático de banimento.
- Modo demonstração local sem configurar contas externas.
- Testes de domínio, sessões, isolamento entre comunidades, convites e armazenamento simulado.

O sistema organiza o trabalho humano de moderação. Não se conecta ao WhatsApp, Discord ou Telegram para executar punições automaticamente.

## Teste rápido

Use Node.js 24 e npm. Para experimentar sem credenciais, clone o projeto e execute:

```bash
git clone https://github.com/Jose-Herbert-13/noxvigia.git
cd noxvigia
npm ci
npm run dev
```

Abra http://localhost:3000. Para desenvolver com dados compartilhados, configure uma instância própria seguindo as etapas abaixo. A demonstração inclui a comunidade Aurora e permite criar comunidades adicionais, com seus registros separados no navegador. Na comunidade Aurora, a política de 2 strikes está ativa: registre outra infração para Lucas M. (final 1042) para testar. Convites reais e sincronização precisam do modo Google. Não use dados reais no modo demonstração.

## Arquitetura (sem banco de dados dedicado)

```mermaid
flowchart TD
    U[Usuários] --> A[Next.js]
    A --> O[Google OAuth]
    A --> R[Planilha central privada]
    R --> P[Cadastro de comunidades e permissões]
    A --> S1[Planilha da comunidade A]
    A --> S2[Planilha da comunidade B]
```

Apenas o mantenedor da aplicação configura uma conta de serviço e um cliente OAuth. Os usuários não precisam criar projetos Google Cloud, fornecer chaves nem hospedar uma aplicação separada.

Cada proprietário, ao criar uma comunidade, autoriza o escopo Google Drive `drive.file`. O servidor cria uma nova planilha no Drive da própria conta Google e concede acesso de edição à conta de serviço do Noxvigia. O token OAuth de criação não é armazenado; a conta de serviço acessa as planilhas posteriormente. O ID da planilha não é aceito como parâmetro de acesso aos registros: ele vem exclusivamente do cadastro central.

A planilha central armazena metadados, associações de usuários e eventos de convite. Cada planilha de comunidade armazena as infrações daquele espaço. As abas são inicializadas automaticamente e nenhuma planilha é compartilhada publicamente.

## Configuração do mantenedor (uma única vez)

1. No Google Cloud Console, crie um projeto, habilite Google Sheets API e Google Drive API.
2. Crie uma conta de serviço e gere uma chave JSON, se a política do projeto permitir. Não versionar nem compartilhar a chave.
3. Crie uma planilha central privada vazia e compartilhe apenas com a conta de serviço como Editor. A aplicação cria a aba Comunidades automaticamente.
4. Configure a tela de consentimento OAuth com os escopos de identidade e Drive File, e com usuários de teste quando necessário.
5. Crie um cliente OAuth do tipo Aplicativo Web. Cadastre o retorno autorizado: `http://localhost:3000/api/auth/callback`.
6. Copie o arquivo de configuração:

```bash
cp .env.example .env.local
openssl rand -hex 32
```

Preencha:

| Variável | Valor |
|---|---|
| NOXVIGIA_MODE | sheets |
| APP_URL | http://localhost:3000 |
| REGISTRY_SHEET_ID | ID ou URL da planilha central |
| GOOGLE_SERVICE_ACCOUNT_JSON | JSON completo da conta de serviço em uma linha (entre aspas simples no .env.local) |
| GOOGLE_SERVICE_ACCOUNT_EMAIL / GOOGLE_PRIVATE_KEY | Alternativa ao JSON completo; deixe JSON vazio se usar estes campos |
| GOOGLE_CLIENT_ID | ID de cliente OAuth |
| GOOGLE_CLIENT_SECRET | Segredo de cliente OAuth |
| SESSION_SECRET | Segredo aleatório de pelo menos 32 caracteres |

Se usar os campos separados, mantenha a chave privada entre aspas e as quebras de linha escapadas. Nunca exponha essas variáveis no frontend nem use prefixo NEXT_PUBLIC_.

Após reiniciar, entre com Google e crie uma comunidade. A aplicação solicita autorização adicional para criar e compartilhar a planilha. Depois, em **Equipe**, gere um convite específico para um e-mail Google. Envie o link à pessoa; ela deve entrar com a mesma conta para aceitar.

### Uso da aplicação hospedada

1. Clique em **Entrar com Google**. Para ingressar em uma comunidade, abra o convite e entre com o endereço indicado. Aceite em até 48 horas.
2. Para criar uma comunidade, informe o nome e a plataforma. Autorize o acesso ao Drive com a mesma conta. Mantenha a planilha privada e preserve o acesso da conta de serviço.
3. Em **Configurações**, ajuste as regras e a política de strikes. Em **Equipe**, escolha o perfil, informe o e-mail e envie o link individual à pessoa convidada.
4. Cadastre os membros, registre as ocorrências e consulte a ficha de cada pessoa. Restrinja o acesso às evidências na origem. Para corrigir uma ocorrência ou revogar uma punição, abra o histórico do membro.
5. Aplique as decisões no grupo manualmente. Para retirar o acesso de alguém, remova a pessoa da equipe e cancele convites pendentes.

### Publicação

Importe este repositório na Vercel ou vincule a pasta local com a CLI da Vercel. Configure as variáveis de ambiente, defina APP_URL com o domínio HTTPS e cadastre esse domínio exato na URI de retorno do Google OAuth. Teste criação, acesso, convite e negação de acesso com contas separadas antes de disponibilizar publicamente. Consulte as políticas e limites dos serviços; o uso sem custo depende dos planos e volumes.

Para a Vercel, use `NOXVIGIA_MODE=sheets` e configure os segredos somente no ambiente de produção. Use a origem HTTPS sem caminho em `APP_URL` e acrescente `/api/auth/callback` à mesma origem no cliente OAuth. Faça um novo deploy após alterar variáveis. Em modo de teste do Google, cadastre os e-mails dos participantes na lista de usuários de teste.

### Validação com contas reais

Use dados fictícios. Crie duas comunidades com proprietários distintos e confira no Drive que cada planilha pertence ao respectivo criador. Registre uma ocorrência na primeira e confirme que a segunda permanece vazia. Abra o link da primeira com a segunda conta e confirme a recusa. Teste um convite com o e-mail errado, depois com o correto. Confirme que o consultor pode ler e recebe recusa ao tentar gravar, que o administrador pode registrar ocorrências e que apenas o proprietário pode alterar regras ou equipe. Remova o convidado e confirme a perda de acesso ao recarregar.

## Política de strikes

O proprietário pode ativar ou desativar o sistema em **Configurações → Política de strikes**, escolher um limite inteiro entre 1 e 50 e definir se, ao atingir o limite, o Noxvigia registra digitalmente o banimento ou apenas sinaliza para revisão. Novas comunidades começam com a política desativada; o exemplo local vem com dois strikes e registro automático.

- Cada infração não revogada vale **1 strike**, independentemente da gravidade ou da duração da punição.
- O histórico anterior não revogado entra na contagem. Uma nova infração usa a versão da política definida no momento do registro; alterar o limite não modifica punições anteriores.
- A projeção dos eventos em ordem de inserção calcula o banimento determinístico. A política ativa fica gravada no evento, e um banimento já existente evita novos banimentos automáticos redundantes.
- Revogar uma infração retira o strike da contagem atual; um banimento registrado anteriormente permanece até que seja explicitamente revogado. Um banimento manual por limite pode promover um registro existente, sem criar um strike artificial.
- A revisão lista membros no limite sem banimento registrado. O formulário mostra uma previsão baseada no histórico disponível; o servidor aplica sua própria política e a ordem efetiva dos registros.
- A contagem usa o mesmo telefone completo (8 a 15 dígitos). Com finais de 4 a 7 dígitos, também compara o nome ou apelido normalizado. Alterar o formato do número ou utilizar identificadores parciais inconsistentes pode separar históricos; prefira identificadores completos e consistentes.
- Registrar banimento não expulsa ninguém do grupo externo. A equipe deve realizar a ação correspondente e revisar casos de identificação ambígua.

## Ficha individual

Clique no nome do membro na tabela ou abra **Membros**. Proprietários e administradores podem editar nome e telefone, registrar nova infração, banir diretamente (com motivo obrigatório) e revogar banimentos. Consultores podem apenas ler.

A identificação é ligada a um ID estável criado a partir do primeiro registro da pessoa. A edição atualiza os dados projetados do histórico sem alterar eventos antigos nem reiniciar a contagem. O sistema rejeita a colisão com outro identificador; não mescla fichas automaticamente. Ao corrigir detalhes de uma infração, preserva-se a punição e a contagem. Um banimento administrativo direto é um evento separado, sem strike adicional; revogar somente o banimento conserva os strikes. Para eliminar um strike indevido, revogue a infração correspondente. O motivo e o administrador responsável ficam no histórico.

## Segurança e modelo de acesso

| Perfil | Consultar | Registrar/revogar | Gerenciar regras/equipe |
|---|---|---|---|
| Proprietário | Sim | Sim | Sim |
| Administrador | Sim | Sim | Não |
| Consultor | Sim | Não | Não |

O link `/c/:id` por si só não concede acesso. O convite contém um token aleatório e expira em 48 horas; somente seu hash é persistido, e seu aceite exige o e-mail indicado. O controle de acesso usa o identificador estável da conta Google (`sub`) e é reavaliado em todas as rotas privadas. A autorização OAuth usa state e PKCE, e a sessão usa cookie HTTP-only assinado.

A pessoa que mantém a instância tem acesso técnico à conta de serviço e à planilha central. Por isso, esta arquitetura não promete criptografia ponta a ponta nem proteção dos dados contra o próprio operador ou proprietário do Drive. O dono da planilha pode remover o acesso no Google Drive, o que interrompe a integração. Evite armazenar dados desnecessários e evidências públicas.

## Limites e etapas antes de produção pública

- A instância hospedada foi testada com login Google, criação de duas planilhas no Drive e registro de uma advertência em uma única comunidade. A validação com contas distintas continua pendente. As funções podem falhar se a organização Google bloquear compartilhamento com contas de serviço.
- O cadastro central em uma única planilha é adequado a volume pequeno. Não oferece transações: concorrência extrema, falhas entre criação/compartilhamento da planilha e cadastro e cotas precisam de tratamento e monitoramento adicionais. Uma falha de provisionamento pode deixar uma planilha vazia na conta do proprietário.
- Antes da abertura pública, adote limites de criação/convites por usuário, monitoramento, recuperação de falhas, mecanismos de exclusão e retenção, política de privacidade, revisão de segurança e configuração OAuth adequada ao público.
- O modo local não faz convites reais, nem sincronização entre navegadores.
- A aplicação não faz publicação nem ações automáticas nos grupos.
- O nome está em uso provisório; antes do lançamento comercial, faça a verificação de marca e domínio.

## Desenvolvimento

```bash
npm test
npm run build
```

CI disponível em `.github/workflows/ci.yml`. O código é distribuído sob a [licença MIT](LICENSE). Consulte [SECURITY.md](SECURITY.md) para cuidados antes de colocar dados reais na aplicação.

## Referências técnicas

- https://developers.google.com/workspace/sheets/api/reference/rest/v4/spreadsheets/create
- https://developers.google.com/workspace/drive/api/reference/rest/v3/permissions/create
