"""Import pack-level measurements and export ranked historical matches."""

import csv
import io
import math

from app.services import FEATURE_COLUMNS, ArtifactService


MAX_PACKS = 100
SAMPLE_CSV = (
    "pack_id,battery_temperature_c_mean,load_current_a_mean,load_voltage_v_mean\r\n"
    "sample-pack-1,28.4,2.5,12.1\r\n"
    "sample-pack-2,31.0,3.2,11.8\r\n"
)


def parse_profiles(text: str) -> list[tuple[str, dict[str, float]]]:
    reader = csv.reader(io.StringIO(text.lstrip("\ufeff"), newline=""), strict=True)
    columns = [name.strip() for name in next(reader, [])]
    if "pack_id" not in columns:
        raise ValueError("Missing required column: pack_id.")
    if len(set(columns)) != len(columns):
        raise ValueError("Each column name must appear only once.")
    features = [name for name in columns if name != "pack_id"]
    if not features:
        raise ValueError("Include at least one measurement column from the sample.")
    unknown = set(features).difference(FEATURE_COLUMNS)
    if unknown:
        raise ValueError(f"Unknown measurement columns: {', '.join(sorted(unknown))}.")

    profiles = []
    seen = set()
    for row in reader:
        if not row:
            continue
        line = reader.line_num
        if len(row) != len(columns):
            raise ValueError(f"Row {line}: expected {len(columns)} fields, received {len(row)}.")
        fields = dict(zip(columns, row))
        pack_id = fields["pack_id"].strip()
        if not pack_id or pack_id in seen:
            raise ValueError(f"Row {line}: supply a nonempty, unique pack_id.")
        measurements = {}
        for name in features:
            try:
                value = float(fields[name])
            except ValueError:
                raise ValueError(f"Row {line}: {name} requires a number.") from None
            if not math.isfinite(value):
                raise ValueError(f"Row {line}: {name} requires a finite number.")
            measurements[name] = value
        seen.add(pack_id)
        profiles.append((pack_id, measurements))
        if len(profiles) > MAX_PACKS:
            raise ValueError(f"Upload at most {MAX_PACKS} packs per file.")
    if not profiles:
        raise ValueError("Include at least one pack below the header.")
    return profiles


def spreadsheet_label(value: str) -> str:
    return "'" + value if value.lstrip().startswith(("=", "+", "-", "@")) else value


def match_csv(text: str, service: ArtifactService) -> dict:
    profiles = parse_profiles(text)
    matches = []
    output = io.StringIO(newline="")
    writer = csv.writer(output)
    writer.writerow(["pack_id", "rank", "historical_battery_id", "cosine_similarity"])
    for pack_id, measurements in profiles:
        for rank, match in enumerate(service.recommend(measurements, top_k=3), start=1):
            historical_id = str(match["battery_id"])
            score = float(match["similarity"])
            matches.append(dict(pack_id=pack_id, rank=rank, historical_battery_id=historical_id, similarity=score))
            writer.writerow([spreadsheet_label(pack_id), rank, spreadsheet_label(historical_id), score])
    return {"matches": matches, "csv": output.getvalue()}
