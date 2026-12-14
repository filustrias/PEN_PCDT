# PEN Angola · Protocolos clínicos

Aplicação web (PWA) com os protocolos do PEN da OMS e as lacunas de cuidado. Funciona no telemóvel e no computador, também sem internet, e regista o uso de cada participante.

## Experimentar no computador

```
npm install
npm run dev
```

Abre em http://localhost:4330. Sem `DATABASE_URL`, os dados ficam num banco de ensaio em `~/.pen-pcdt/banco`, fora do projecto porque o OneDrive impede o banco de abrir.

Para dar acesso ao painel da coordenação a uma conta já registada, pare a aplicação (no banco de ensaio) e corra:

```
npm run coordenacao -- 923456789
```

## Onde está cada coisa

| Pasta | Conteúdo |
|---|---|
| `conteudo/protocolos/` | Os protocolos. Um ficheiro por tema, com blocos, fluxogramas e acções |
| `src/` | Páginas, visual, pesquisa, calculadora e registo de uso no aparelho |
| `servidor/` | Contas, recepção do uso e painel |
| `testes/` | `npm test`: servidor, risco e pesquisa. `node testes/telemovel.mjs`: ensaio no Chrome, com a rede cortada |

`npm run verificar` corre tudo.

## Editar um protocolo

Cada item de `accoes` é uma acção recomendada e a lacuna que se abre quando ela não acontece:

- `base: explicita`: a acção está escrita no PEN. `interpretada`: é leitura da equipa, por validar.
- `prazo: null`: o PEN não define prazo.
- `estado` do protocolo: `preparacao`, `oms`, `adaptacao` ou `validado`.

A construção pára se um fluxograma apontar para um passo que não existe ou se houver ids repetidos.

## Uso sem internet

Na primeira entrada, a aplicação guarda todas as páginas no aparelho. Cada registo de uso é escrito primeiro no aparelho e só é apagado depois de o servidor confirmar que o recebeu. O envio acontece ao voltar a rede, ao abrir a aplicação e, no Android, também com ela fechada.

## Publicar

Railway e Neon. Variáveis: `DATABASE_URL`, `SESSAO_SEGREDO` (32 ou mais caracteres aleatórios) e, se quiser, `CONVITE_OBRIGATORIO` e `CONVITES`. As tabelas são criadas no primeiro arranque.

Não ligar ao banco do prontuário: esta aplicação não guarda dados de doentes.

## Licença do conteúdo

Adaptação de obras da OMS com licença CC BY-NC-SA 3.0 IGO, que se aplica também a esta adaptação. A OMS não é responsável pelo conteúdo nem pela exactidão desta adaptação.
