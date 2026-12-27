# Diário de Serviço

Site para celular que registra serviços de eletrônica e câmeras feitos aos poucos, em várias visitas. Ele responde a três perguntas: onde o serviço parou, o que levar na próxima visita e se ele está dando prejuízo.

**[Abrir a demonstração](https://luizgustavodeoliveira.github.io/diario-de-servico/)**, com dados fictícios e sem login.

Fiz este projeto para uso real, meu e do meu pai, com os mesmos dados nos dois celulares.

| Computador | Celular |
|---|---|
| ![Lista de serviços em andamento, com um deles marcado como prejuízo](docs/imagens/lista.png) | ![Tela de um serviço, com o que levar e o próximo passo](docs/imagens/servico.png) |

## O que faz
- Separa os serviços em não iniciados, em andamento e concluídos, com busca. Os parados há mais tempo aparecem primeiro.
- Registra uma visita em até 1 minuto: tempo gasto, o que foi feito, onde parou e o próximo passo.
- Calcula o mínimo a cobrar, a sobra para a mão de obra e avisa quando há prejuízo.
- Funciona sem sinal e envia os registros quando a internet volta.
- Exporta tudo em JSON.

## Decisões técnicas
- **Sem framework e sem build:** HTML, CSS e JavaScript em módulos ES, publicados direto no GitHub Pages.
- **Duas fontes de dados, uma interface:** a demonstração usa a memória e a versão real usa o Firestore. As telas não sabem qual está em uso, e a demonstração não carrega o Firebase.
- **Nada calculado vai para o banco:** totais e situação saem dos registros. Dois celulares sem sinal não criam informações contraditórias.
- **Dinheiro em centavos inteiros** e quantidades em milésimos inteiros, para não haver erro de arredondamento.
- **Segurança nas regras do banco:** só membros da equipe leem e gravam. Os testes tentam acessar como visitante e como usuário de outra equipe.
- **Acessibilidade:** uso por teclado, foco visível, temas claro e escuro e alertas que não dependem só da cor.

## Estrutura
| Caminho | Conteúdo |
|---|---|
| `js/calculos.js`, `js/servicos.js` | contas, situação, ordem e busca |
| `js/dados/` | as duas fontes de dados e a validação |
| `js/interface/` | telas e formulários |
| `sw.js` | abertura do site sem internet |
| `firestore.rules` | segurança do banco |

## Rodar no computador
Precisa de Python 3 para abrir o site e de Node 22 para os testes. Os testes das regras também precisam de Java 21 ou mais novo.

```
python3 -m http.server 8000    # http://localhost:8000
npm test                       # cálculos e dados, sem instalar nada
npm install                    # só para os testes das regras
npm run test:regras            # segurança, no emulador do Firebase
```

O funcionamento sem internet fica desligado em `localhost`, para as mudanças aparecerem na hora. Para testá-lo, abra http://127.0.0.1:8000.

Para usar com seus próprios dados, siga [docs/firebase.md](docs/firebase.md).

## Limites conhecidos
- O primeiro acesso e o login precisam de internet.
- Uma atualização publicada aparece na segunda vez que o site é aberto.
- Se os dois celulares mudarem o mesmo campo sem sinal, vale a última mudança que chegar ao servidor.
- Limpar os dados do navegador antes de a internet voltar apaga os registros ainda não enviados.
