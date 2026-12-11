#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""
Gera docs/assets/js/data.js a partir da planilha SIMULADOR REEMBOLSO.

Uso:
    python tools/import_reembolso.py "SIMULADOR REEMBOLSOXf.xlsx"

Layout esperado da planilha (1 aba, 1 linha por versão/motorização):
    Marca | Modelo | Modelo e Motorização | Ano modelo |
    1a PEÇAS ... 10 PEÇAS (valor do reembolso de cada revisão) |
    1a PN  ... 10a PN     (código PN de cada revisão)

Requer: pip install openpyxl
"""
import json
import re
import sys
import unicodedata
from pathlib import Path

import openpyxl

OUT = Path("docs/assets/js/data.js")
N_REV = 10          # até 10 revisões
COL_VAL0 = 4        # índice da 1ª coluna de PEÇAS (valor)
COL_PN0 = 14        # índice da 1ª coluna de PN


def slugify(txt: str) -> str:
    txt = unicodedata.normalize("NFKD", txt).encode("ascii", "ignore").decode("ascii")
    txt = txt.lower().strip()
    txt = re.sub(r"[^a-z0-9]+", "-", txt).strip("-")
    return txt


def parse_value(cell):
    """Converte a célula de valor em float (reais) ou None."""
    if cell is None:
        return None
    if isinstance(cell, (int, float)):
        return round(float(cell), 2)
    s = str(cell).strip()
    s = s.replace("R$", "").strip()
    if s in ("", "-"):
        return None
    # formato das células: milhar com vírgula, decimal com ponto (1,002.38)
    s = s.replace(",", "")
    try:
        return round(float(s), 2)
    except ValueError:
        return None


def parse_pn(cell):
    if cell is None:
        return None
    s = str(cell).strip()
    return s or None


def main(path):
    wb = openpyxl.load_workbook(path, data_only=True)
    ws = wb[wb.sheetnames[0]]
    rows = list(ws.iter_rows(values_only=True))

    brands = {}          # brand -> {order, models: {model -> {order, versions: []}}}
    brand_order = []
    last_brand = last_model = ""
    counters = {}

    for row in rows[1:]:
        marca = str(row[0]).strip() if row[0] is not None else ""
        modelo = str(row[1]).strip() if row[1] is not None else ""
        versao = str(row[2]).strip() if row[2] is not None else ""
        ano = str(row[3]).strip() if row[3] is not None else ""

        # herança de células mescladas
        marca = marca or last_brand
        modelo = modelo or last_model
        if not versao:
            continue
        last_brand, last_model = marca, modelo

        revisions = []
        for i in range(N_REV):
            pn = parse_pn(row[COL_PN0 + i]) if COL_PN0 + i < len(row) else None
            val = parse_value(row[COL_VAL0 + i]) if COL_VAL0 + i < len(row) else None
            if pn is None and val is None:
                continue
            revisions.append({
                "n": i + 1,
                "label": f"{i + 1}ª revisão",
                "pn": pn,
                "value": val,
            })
        if not revisions:
            continue

        if marca not in brands:
            brands[marca] = {"models": {}, "order": []}
            brand_order.append(marca)
        b = brands[marca]
        if modelo not in b["models"]:
            b["models"][modelo] = []
            b["order"].append(modelo)

        key = (marca, modelo)
        counters[key] = counters.get(key, 0) + 1
        vid = f"{slugify(marca)}_{slugify(modelo)}_{counters[key]:02d}"
        b["models"][modelo].append({
            "id": vid,
            "name": versao,
            "year": ano,
            "revisions": revisions,
        })

    data = []
    for marca in brand_order:
        b = brands[marca]
        models = []
        for modelo in b["order"]:
            models.append({
                "model": modelo,
                "photo": f"{slugify(marca)}-{slugify(modelo)}",
                "versions": b["models"][modelo],
            })
        data.append({"brand": marca, "models": models})

    js = (
        "// Gerado por tools/import_reembolso.py — NÃO editar à mão.\n"
        "// Fonte: planilha SIMULADOR REEMBOLSO. Cada revisão traz o valor do\n"
        "// reembolso (PEÇAS) e o código PN. value: null = valor não informado.\n"
        "const REIMBURSEMENT_DATA = "
        + json.dumps(data, ensure_ascii=False, indent=2)
        + ";\n"
    )
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(js, encoding="utf-8")

    n_brands = len(data)
    n_models = sum(len(b["models"]) for b in data)
    n_versions = sum(len(m["versions"]) for b in data for m in b["models"])
    print(f"OK -> {OUT}")
    print(f"Marcas: {n_brands} | Modelos: {n_models} | Versões: {n_versions}")


if __name__ == "__main__":
    src = sys.argv[1] if len(sys.argv) > 1 else "SIMULADOR REEMBOLSOXf.xlsx"
    main(src)
