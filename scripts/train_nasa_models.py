from __future__ import annotations

import argparse
import json
import logging
from pathlib import Path

from secondlifeiq.models.supervised import train_nasa_models

logger = logging.getLogger(__name__)


def main() -> None:
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
    parser = argparse.ArgumentParser(
        description="Train battery capacity and future-risk models on NASA PCoE data."
    )
    parser.add_argument(
        "--input-dir",
        type=Path,
        default=Path("data/raw/nasa_pcoe"),
    )
    parser.add_argument(
        "--output-dir",
        type=Path,
        default=Path("artifacts/supervised"),
    )
    args = parser.parse_args()
    manifest = train_nasa_models(args.input_dir, args.output_dir)
    logger.info("Training and validation manifest:\n%s", json.dumps(manifest, indent=2))


if __name__ == "__main__":
    main()
