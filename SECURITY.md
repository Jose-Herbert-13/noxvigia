# Segurança do Noxvigia

## Antes de executar com dados reais

- Use uma instância de teste, contas Google separadas e dados fictícios.
- Mantenha as duas APIs habilitadas e a planilha central restrita à conta de serviço e aos responsáveis pela instância. Nunca use compartilhamento "qualquer pessoa com o link".
- Guarde as credenciais em `.env.local` ou no gerenciador de segredos da hospedagem, nunca no GitHub ou em mensagens. Se uma chave for exposta, revogue-a e substitua-a.
- Use HTTPS em produção, um segredo de sessão exclusivo e a URI de retorno exata do aplicativo.
- Teste permissões com um proprietário, um administrador, um consultor e uma conta sem acesso. Confirme que a conta sem acesso não lê registros mesmo conhecendo a URL.
- Teste também convite encaminhado para a conta errada, revogação de convites, remoção de pessoas da equipe e isolamento de duas comunidades.
- Confirme que as ações de moderação são registradas sem executar punições na plataforma externa.
- Restrinja o uso a uma equipe de confiança durante o piloto. Não publique telefones, acusações ou evidências; registre apenas o mínimo necessário e defina um processo de correção e remoção de dados.

## Limitações conhecidas

Este projeto é um MVP, não um serviço auditado. A planilha não fornece transações atômicas ou garantias contra concorrência elevada. O operador da instância possui acesso técnico aos dados. A integração com Google e as permissões reais precisam ser validadas antes da publicação. Monitoramento, cotas, recuperação de falhas, revogação de sessões, retenção e exclusão de dados exigem evolução antes de oferecer o serviço publicamente.

## Reporte responsável

Ao encontrar uma vulnerabilidade, não publique credenciais, tokens ou informações de membros em issues. Procure o mantenedor por um canal privado e compartilhe apenas um exemplo fictício que permita reproduzir o problema.
