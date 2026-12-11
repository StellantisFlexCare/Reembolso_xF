# Reembolso de Revisão FlexCare — Consulta de PN

App de consulta usado pelas concessionárias para descobrir o **PN (Part Number)** e o
**valor a complementar** na emissão da NF de peças do reembolso FlexCare.

Site estático: HTML, JavaScript puro e Tailwind via CDN. Sem build e sem dependências.

## Jornada

1. **Marca** (Jeep, Fiat, Ram)
2. **Modelo**
3. **Versão / Motorização**
4. **Revisão** (1ª à 10ª — cada uma com seu valor e PN na tabela)
5. **Valor da NF** informado pelo usuário
6. Resultado:

   > Concessionária, você irá usar o PN (Part Number) **XX** com o valor abaixo para
   > complementar o valor do reembolso FlexCare na SG para emissão da NF de peças.

   - **Valor a complementar** = `Valor da NF informado − valor da revisão na tabela`.
   - Botão para **copiar o PN**.
   - Se o valor der zero/negativo, avisa que não há complemento.
   - Se a revisão não tiver valor na tabela, avisa que não foi possível calcular.

## Estrutura

```
docs/                       Site publicado (GitHub Pages lê desta pasta)
├── index.html              Página única
└── assets/
    ├── css/style.css
    ├── img/
    │   ├── favicon.png
    │   ├── Stellantis-Emblem.png
    │   └── models/         Fotos dos modelos (<marca>-<modelo>.webp)
    └── js/
        ├── data.js         ◆ Dados (GERADO — não editar à mão)
        ├── simulation.js   Seleção (marca/modelo/versão/revisão) e cálculo
        └── app.js          Máscara de moeda, copiar PN, toast e info
tools/
└── import_reembolso.py     Gera data.js a partir da planilha
SIMULADOR REEMBOLSOXf.xlsx   Planilha de origem (marca, modelo, versão, valores e PNs)
```

◆ = regenerado pelo importador.

## Rodar localmente

```
cd docs
python -m http.server 8000
```

Acesse http://localhost:8000.

## Atualizar os dados

A planilha tem **uma linha por versão/motorização**, com as colunas:

```
Marca | Modelo | Modelo e Motorização | Ano modelo |
1a PEÇAS … 10 PEÇAS (valor de cada revisão) |
1a PN  … 10a PN     (código PN de cada revisão)
```

- Uma revisão é incluída quando tem **PN** e/ou **valor**. `value: null` = valor não
  informado (o app avisa que não há como calcular aquela revisão).
- Valores no formato `1.002,38` ou `R$ 471,60`; células com `-` viram `null`.

Para regenerar `docs/assets/js/data.js`:

```
python tools/import_reembolso.py "SIMULADOR REEMBOLSOXf.xlsx"
```

Requer `pip install openpyxl`.

Formato gerado:

```js
const REIMBURSEMENT_DATA = [
  { brand: "Jeep", models: [
    { model: "Avenger", photo: "jeep-avenger", versions: [
      { id: "jeep_avenger_01", name: "AVENGER 1.0T MHEV", year: "2027",
        revisions: [ { n: 1, label: "1ª revisão", pn: "CSJEAV101", value: 471.6 }, ... ] }
    ]}
  ]}
];
```

## Fotos dos modelos

Em `assets/img/models/<marca>-<modelo>.webp` (minúsculas, sem acento, hífen no lugar de
espaço). As fotos ainda não são exibidas na tela — há apenas o campo `photo` em `data.js`
pronto para uso futuro.

## Publicação (GitHub Pages)

Branch `main`, pasta `/docs` (Settings → Pages). Todo push na `main` atualiza o site.
