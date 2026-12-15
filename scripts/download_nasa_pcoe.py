from __future__ import annotations

import argparse
import hashlib
import logging
from pathlib import Path
from urllib.request import Request, urlopen

logger = logging.getLogger(__name__)

SOURCE_REVISION = "c9307e1986513e9bf0e26fd593aaf77ec255918e"
SOURCE_BASE_URL = (
    "https://raw.githubusercontent.com/dhruvdwivedi1000/"
    "1.-BatteryAgingARC-FY08Q4/"
    f"{SOURCE_REVISION}/Raw%20Data"
)
EXPECTED_SHA256 = {
    "B0005.mat": "0eae4585baf3f200c09fe24c5ab884f1889679fc75206ca1aa19da704104f0b0",
    "B0006.mat": "fa818ab4db5db8ab21e910b6dd6c3e20d3761bb9672089e1a4de8f96074616c5",
    "B0007.mat": "d022afa086efaf54ab5b63f05220f5be178c8027e2fa8d68589db0e85a441a3b",
    "B0018.mat": "d1e6c923a43ea1c9666b3a90bbb521757a067fd60b4d17dbfaa49c50b179da69",
}


def download_nasa_pcoe(data_dir: Path) -> None:
    """Download and checksum the four NASA PCoE MATLAB files."""
    data_dir.mkdir(parents=True, exist_ok=True)
    for filename, expected_hash in EXPECTED_SHA256.items():
        target = data_dir / filename
        if target.exists():
            content_hash = hashlib.sha256(target.read_bytes()).hexdigest()
            if content_hash != expected_hash:
                raise ValueError(f"{target} exists but does not match the pinned source file")
            logger.info("Already verified %s", target)
            continue

        request = Request(
            f"{SOURCE_BASE_URL}/{filename}",
            headers={"User-Agent": "SecondLifeIQ-data-ingestion"},
        )
        with urlopen(request, timeout=120) as response:
            content = response.read()
        content_hash = hashlib.sha256(content).hexdigest()
        if content_hash != expected_hash:
            raise ValueError(f"Checksum verification failed for downloaded {filename}")
        target.write_bytes(content)
        logger.info("Downloaded and verified %s", target)


def main() -> None:
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
    parser = argparse.ArgumentParser(
        description="Fetch pinned NASA PCoE battery data into the ignored raw-data folder."
    )
    parser.add_argument("--output-dir", type=Path, default=Path("data/raw/nasa_pcoe"))
    args = parser.parse_args()
    download_nasa_pcoe(args.output_dir)


if __name__ == "__main__":
    main()
