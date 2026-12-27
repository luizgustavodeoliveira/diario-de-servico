# Configurar o Firebase

Feito uma vez só, por quem administra a equipe. Usa apenas o plano gratuito Spark, sem cartão. Os nomes dos menus podem variar um pouco, porque o console muda com frequência.

## 1. Criar o projeto
1. Em https://console.firebase.google.com, crie um projeto. O Google Analytics pode ficar desligado.
2. Nas configurações do projeto, em **Seus apps**, adicione um app **Web**. Não marque Firebase Hosting.
3. Guarde o `firebaseConfig` que aparece; ele será usado no passo 5.

## 2. Ativar o login
1. Em **Authentication**, ative só o provedor **E-mail/senha**. Deixe "link do e-mail" desligado.
2. Em **Settings > User actions**, desative a criação e a exclusão de contas pelos usuários. Sem isso, um estranho pode criar uma conta pela API. Ele ainda não veria nenhum dado, porque as regras só liberam membros.
3. Em **Users**, crie uma conta para cada pessoa e copie o **UID** de cada uma.

Para trocar uma senha esquecida, use o menu da conta em **Users**.

## 3. Criar o banco
1. Em **Firestore Database**, crie o banco `(default)` na edição Standard. Para o Brasil, escolha `southamerica-east1` (São Paulo). O local não pode ser mudado depois.
2. Escolha **modo de produção**, nunca o modo de teste.
3. Na aba **Regras**, substitua tudo pelo conteúdo de `firestore.rules` e publique. Repita sempre que esse arquivo mudar.

## 4. Criar a equipe
Na aba **Dados**, crie a coleção `equipes` com um documento de ID automático e estes campos:

| Campo | Tipo | Valor |
|---|---|---|
| `membros` | array | um item `string` com o UID de cada pessoa |
| `diariaCentavos` | int64 (ou "number", se o console mostrar assim) | a diária em centavos, sem ponto nem vírgula: R$ 250,00 é `25000` |

Cada conta deve estar em uma equipe só. As outras coleções são criadas pelo site.

## 5. Ligar o site ao projeto
Em `js/firebase-config.js`, preencha só estes quatro valores com os dados do passo 1. Não cole o código inteiro do console: as linhas com `import` e `initializeApp` impedem o site de abrir.

```js
export const configuracao = {
  apiKey: '...',
  authDomain: '...',
  projectId: '...',
  appId: '...',
};
```

Esses dados são públicos e podem ir para o GitHub. **Nunca** envie para lá senhas, UIDs ou chaves de conta de serviço (arquivos `serviceAccount` ou `firebase-adminsdk`).

## 6. Conferir
1. Entre com cada conta: a lista deve abrir vazia, sem a faixa de demonstração.
2. Crie um serviço em um celular e veja se ele aparece no outro.
3. Saia: a demonstração deve voltar.
