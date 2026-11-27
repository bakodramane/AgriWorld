"""Load and resolve `config/indicators/indicators.yaml` into concrete series and lenses."""

from __future__ import annotations

from dataclasses import dataclass, field
from pathlib import Path

import yaml

from .settings import CONFIG_DIR


@dataclass
class DerivedSpec:
    series_id: str
    op: str                     # share_of_world | per_capita | difference
    inputs: list[str]
    unit: str
    factor: float = 1.0
    lens: str | None = None


@dataclass
class ResolvedConfig:
    raw: dict
    geo: dict
    base_series: dict[str, list[tuple[str, str, str]]] = field(default_factory=dict)  # domain -> [(item, element, series_id)]
    derived: list[DerivedSpec] = field(default_factory=list)
    lenses: dict[str, dict] = field(default_factory=dict)

    @property
    def all_base_ids(self) -> set[str]:
        return {sid for rows in self.base_series.values() for _, _, sid in rows}


def series_id(domain: str, item: str, element: str) -> str:
    return f"{domain}.{item}.{element}"


def split_series_id(sid: str) -> tuple[str, str, str]:
    domain, item, element = sid.split(".", 2)
    return domain, item, element


def load_config(config_dir: Path = CONFIG_DIR) -> ResolvedConfig:
    raw = yaml.safe_load((config_dir / "indicators" / "indicators.yaml").read_text(encoding="utf-8"))
    geo = yaml.safe_load((config_dir / "sources" / "geography.yaml").read_text(encoding="utf-8"))
    cfg = ResolvedConfig(raw=raw, geo=geo)
    sets = raw["commodity_sets"]

    def add(sid: str) -> None:
        d, i, e = split_series_id(sid)
        if d not in raw["domains"]:
            raise ValueError(f"Series {sid} uses unknown domain {d}")
        rows = cfg.base_series.setdefault(d, [])
        if (i, e, sid) not in rows:
            rows.append((i, e, sid))

    lens_series: dict[str, dict[str, str] | str] = {}
    for lens_id, spec in raw["lenses"].items():
        if "derived" in spec:
            continue
        if "commodity_set" in spec:
            mapping = {}
            for c in sets[spec["commodity_set"]]:
                element = c.get("element") or spec["element"]
                sid = series_id(spec["domain"], c["item"], element)
                add(sid)
                mapping[c["item"]] = sid
            lens_series[lens_id] = mapping
        else:
            add(spec["series"])
            lens_series[lens_id] = spec["series"]

    for sid in raw.get("extra_series", []):
        add(sid)
    ct = raw.get("commodity_trade")
    if ct:
        for c in sets[ct["commodity_set"]]:
            for el in ct["elements"].values():
                add(series_id("TCL", c.get("trade_item", c["item"]), el))
    add("OA.3010.511")  # population denominator always required

    # Derived lenses
    for lens_id, spec in raw["lenses"].items():
        op = spec.get("derived")
        if not op:
            continue
        if op in ("share_of_world", "per_capita"):
            if "base_lens" in spec:
                bases = lens_series[spec["base_lens"]]
                bases = bases if isinstance(bases, dict) else {"": bases}
            else:
                add(spec["base_series"])
                bases = {"": spec["base_series"]}
            mapping = {}
            for item, base in bases.items():
                did = f"{base}@{op}"
                inputs = [base] if op == "share_of_world" else [base, "OA.3010.511"]
                cfg.derived.append(DerivedSpec(did, op, inputs, spec["unit"], float(spec.get("factor", 1)), lens_id))
                mapping[item] = did
            lens_series[lens_id] = mapping if "base_lens" in spec else mapping[""]
        elif op == "difference":
            add(spec["minuend"])
            add(spec["subtrahend"])
            d, i, _ = split_series_id(spec["minuend"])
            did = f"{d}.{i}@balance"
            cfg.derived.append(DerivedSpec(did, op, [spec["minuend"], spec["subtrahend"]], spec["unit"], 1.0, lens_id))
            lens_series[lens_id] = did
        else:
            raise ValueError(f"Unknown derivation {op!r} in lens {lens_id}")

    for lens_id, spec in raw["lenses"].items():
        entry = {k: v for k, v in spec.items() if k not in ("series",)}
        entry["id"] = lens_id
        s = lens_series[lens_id]
        if isinstance(s, dict):
            entry["kind"] = "commodity"
            entry["series_by_item"] = s
            base_set = spec.get("commodity_set") or raw["lenses"][spec["base_lens"]]["commodity_set"]
            entry["commodity_set"] = base_set
            entry.setdefault("default_item", raw["lenses"].get(spec.get("base_lens", ""), {}).get("default_item"))
        else:
            entry["kind"] = "single"
            entry["series"] = s
        entry["modules"] = [m["id"] for m in raw["modules"] if lens_id in m["lenses"]]
        cfg.lenses[lens_id] = entry
    for m in raw["modules"]:
        for lens in m["lenses"]:
            if lens not in cfg.lenses:
                raise ValueError(f"Module {m['id']} references unknown lens {lens}")
    return cfg
