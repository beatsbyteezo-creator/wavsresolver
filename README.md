<div align="center">

<img src="wavs.png" width="76" alt="">

# WavsResolver

**Explore packs, ouça prévias e leve suas ideias para o FL Studio.**

[![Baixar para Windows x64](https://img.shields.io/badge/Baixar_para_Windows-x64-1565c0?style=for-the-badge)](https://github.com/beatsbyteezo-creator/wavsresolver/releases/latest)
[![Versão mais recente](https://img.shields.io/github/v/release/beatsbyteezo-creator/wavsresolver?style=for-the-badge&label=Vers%C3%A3o&color=333333)](https://github.com/beatsbyteezo-creator/wavsresolver/releases)

[Instalação](#instalação) · [Recursos](#recursos) · [Histórico de versões](https://github.com/beatsbyteezo-creator/wavsresolver/releases) · [Relatar um problema](https://github.com/beatsbyteezo-creator/wavsresolver/issues/new)

</div>

![Início do WavsResolver com busca e últimos lançamentos](docs/inicio-atual.png)

## Recursos

| Para quem quer… | No WavsResolver |
| --- | --- |
| Encontrar um som | Pesquise por pack, sample ou criador. Clique na capa de uma sample para abrir o pack de origem. |
| Comparar prévias | Clique em qualquer ponto da onda de áudio, repita a faixa com o player ou passe para a próxima faixa. |
| Experimentar ideias | Ajuste o andamento e o tom da prévia. Experimente Half Time, Reverse, Ducking, Chop e Add drums. |
| Guardar referências | Salve packs e samples nos Favoritos deste computador. |
| Organizar downloads | Escolha a pasta, busque pelo nome e ordene por data, nome ou BPM quando identificado. |
| Usar no projeto | Arraste o arquivo baixado pelo ícone da linha até o FL Studio ou uma pasta do Windows. |

## Explorar

Confira os destaques e os packs mais baixados do mês. Clique em uma imagem para ver em tamanho maior.

| Tema escuro | Tema claro |
| :---: | :---: |
| [![Explorar em tema escuro](docs/explorar-atual.png)](docs/explorar-atual.png) | [![Explorar em tema claro](docs/explorar-claro.png)](docs/explorar-claro.png) |

| Busca no Início | Página de pack no tema claro |
| :---: | :---: |
| [![Busca com packs e samples relacionados](docs/busca-atual.png)](docs/busca-atual.png) | [![Página de pack no tema claro](docs/pack-claro.png)](docs/pack-claro.png) |

_Capturas do app com dados de demonstração. O catálogo disponível pode variar._

> [!IMPORTANT]
> O download salva a **prévia em MP3**, mesmo quando o nome da faixa menciona WAV. O arquivo original e as condições de uso estão disponíveis no [WAVS](https://wavs.com). Confira a licença antes de usar o áudio em uma produção.

## Instalação

1. Abra a [versão mais recente](https://github.com/beatsbyteezo-creator/wavsresolver/releases/latest).
2. Em **Assets**, baixe o instalador com final `Windows-x64.exe`.
3. Execute o instalador e abra o **WavsResolver** pelo Menu Iniciar ou pela área de trabalho.

A instalação é por usuário. O instalador ainda não tem assinatura digital e o Windows pode exibir um aviso. É preciso internet para consultar o catálogo e ouvir prévias online.

<details>
<summary><strong>Como funcionam as atualizações?</strong></summary>

Ao abrir, o app verifica se há uma nova versão. Quando aparecer o aviso de atualização obrigatória, clique em **Atualizar agora**. Acompanhe o download na janela e aguarde o reinício do aplicativo.

</details>

<details>
<summary><strong>Como informar um erro?</strong></summary>

[Abra um relato no GitHub](https://github.com/beatsbyteezo-creator/wavsresolver/issues/new) com a versão do app, a versão do Windows e os passos para reproduzir o problema. Se incluir uma captura, oculte dados pessoais e caminhos de pastas.

</details>

<details>
<summary><strong>Desenvolvimento e publicação</strong></summary>

Use Node.js 22 ou superior. Na pasta do projeto, execute os comandos abaixo.

```sh
npm ci
npm test
npm start
```

Para gerar o instalador localmente, execute `npm run build:win`. A publicação é iniciada manualmente em **Actions**, informando a versão e as notas da atualização. O fluxo gera o instalador e os arquivos do atualizador no GitHub Releases.

</details>
