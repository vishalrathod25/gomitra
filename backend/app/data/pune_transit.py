from dataclasses import dataclass
from typing import Literal


@dataclass(frozen=True)
class MetroStation:
    id: str
    name: str
    line: Literal["PURPLE", "AQUA", "PINK"]
    lat: float
    lon: float
    is_interchange: bool = False


@dataclass(frozen=True)
class BusCorridor:
    id: str
    route_number: str
    name: str
    stops: tuple[tuple[str, float, float], ...]  # (name, lat, lon)
    avg_speed_kmph: float = 18.0
    headway_min: int = 12


# Demonstration dataset of key Pune Metro stations across Purple, Aqua & Line 3 (Pink).
# Coordinates and line structure are curated for prototype routing; inter-station times and
# wait buffers are estimated.
PUNE_METRO_STATIONS: tuple[MetroStation, ...] = (
    # Purple Line (PCMC - Swargate)
    MetroStation("M_PCMC", "PCMC Metro", "PURPLE", 18.6298, 73.7997),
    MetroStation("M_NASHIK_PHATA", "Nashik Phata Metro", "PURPLE", 18.6042, 73.8211),
    MetroStation("M_DAPODI", "Dapodi Metro", "PURPLE", 18.5847, 73.8336),
    MetroStation("M_SHIVAJINAGAR_P", "Shivajinagar Metro", "PURPLE", 18.5314, 73.8511),
    MetroStation("M_CIVIL_COURT", "Civil Court Interchange", "PURPLE", 18.5245, 73.8548, True),
    MetroStation("M_MANDAI", "Mahatma Phule Mandai Metro", "PURPLE", 18.5137, 73.8573),
    MetroStation("M_SWARGATE", "Swargate Metro", "PURPLE", 18.5018, 73.8636),
    # Aqua Line (Vanaz - Ramwadi)
    MetroStation("M_VANAZ", "Vanaz Metro", "AQUA", 18.5106, 73.8058),
    MetroStation("M_ANAND_NAGAR", "Anand Nagar Metro", "AQUA", 18.5095, 73.8165),
    MetroStation("M_GARWARE", "Garware College Metro", "AQUA", 18.5146, 73.8364),
    MetroStation("M_DECCAN", "Deccan Gymkhana Metro", "AQUA", 18.5167, 73.8412),
    MetroStation("M_CIVIL_COURT_A", "Civil Court Interchange", "AQUA", 18.5245, 73.8548, True),
    MetroStation("M_PUNE_STN", "Pune Railway Station Metro", "AQUA", 18.5289, 73.8744),
    MetroStation("M_YERWADA", "Yerwada Metro", "AQUA", 18.5529, 73.8891),
    MetroStation("M_KALYANI_NAGAR", "Kalyani Nagar Metro", "AQUA", 18.5463, 73.9033),
    MetroStation("M_RAMWADI", "Ramwadi Metro", "AQUA", 18.5546, 73.9128),
    # Line 3 / Pink Line (Hinjewadi - Civil Court)
    MetroStation("M_HINJEWADI_P3", "Hinjewadi Phase 3 Metro", "PINK", 18.5806, 73.6948),
    MetroStation("M_HINJEWADI_P2", "Hinjewadi Phase 2 Metro", "PINK", 18.5913, 73.7389),
    MetroStation("M_HINJEWADI_P1", "Hinjewadi Phase 1 Metro", "PINK", 18.5924, 73.7493),
    MetroStation("M_WAKAD", "Wakad Chowk Metro", "PINK", 18.5987, 73.7606),
    MetroStation("M_BALEWADI", "Balewadi Stadium Metro", "PINK", 18.5742, 73.7697),
    MetroStation("M_UNIVERSITY", "Savitribai Phule Pune Univ Metro", "PINK", 18.5524, 73.8258),
    MetroStation("M_CIVIL_COURT_PK", "Civil Court Interchange", "PINK", 18.5245, 73.8548, True),
)


# Curated high-frequency PMPML bus demonstration corridors (no official open GTFS feed).
PUNE_BUS_CORRIDORS: tuple[BusCorridor, ...] = (
    BusCorridor(
        id="BUS_C1",
        route_number="108 / Rainbow",
        name="Kothrud – Deccan – Pune Station – Viman Nagar",
        stops=(
            ("Vanaz Bus Stop", 18.5106, 73.8058),
            ("Kothrud Stand", 18.5074, 73.8169),
            ("Deccan Corner", 18.5167, 73.8412),
            ("Shivajinagar Bus Stand", 18.5308, 73.8475),
            ("Pune Railway Station Bus", 18.5289, 73.8744),
            ("Viman Nagar Corner", 18.5679, 73.9143),
        ),
    ),
    BusCorridor(
        id="BUS_C2",
        route_number="100 / 205",
        name="Swargate – Shivajinagar – University – Wakad – Hinjewadi",
        stops=(
            ("Swargate Bus Stand", 18.5018, 73.8636),
            ("JM Road / Deccan", 18.5189, 73.8427),
            ("Shivajinagar Bus Stand", 18.5308, 73.8475),
            ("Pune University Gate", 18.5524, 73.8258),
            ("Wakad Chowk Bus Stop", 18.5987, 73.7606),
            ("Hinjewadi Phase 2 Bus Stop", 18.5913, 73.7389),
        ),
    ),
    BusCorridor(
        id="BUS_C3",
        route_number="301 / 149",
        name="Swargate – Pune Station – Hadapsar",
        stops=(
            ("Swargate Bus Stand", 18.5018, 73.8636),
            ("Camp / MG Road", 18.5158, 73.8794),
            ("Pune Railway Station Bus", 18.5289, 73.8744),
            ("Magarpatta / Hadapsar", 18.5089, 73.9260),
        ),
    ),
    BusCorridor(
        id="BUS_C4",
        route_number="BRTS-1",
        name="Swargate – Shivajinagar – Nashik Phata – PCMC",
        stops=(
            ("Swargate Bus Stand", 18.5018, 73.8636),
            ("Shivajinagar Bus Stand", 18.5308, 73.8475),
            ("Dapodi BRTS", 18.5847, 73.8336),
            ("Nashik Phata BRTS", 18.6042, 73.8211),
            ("PCMC Bhavan", 18.6298, 73.7997),
        ),
    ),
)
