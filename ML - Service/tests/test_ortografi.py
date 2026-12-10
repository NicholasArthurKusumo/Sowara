"""Tahap 4: test metrik ortografi (pendamping, post-hoc, dibekukan)."""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))

from common_wer import ALIAS_EJAAN, normalize, wer  # noqa: E402
import ortografi  # noqa: E402


def test_alias_ortografi_beku():
    assert ortografi.ALIAS_ORTOGRAFI == {"kg": "kilo", "saset": "sachet", "ultramilk": "ultra milk"}


def test_alias_ejaan_tidak_berubah():
    assert ALIAS_EJAAN == {"habis": "abis", "gak": "ga", "nggak": "ga", "deng": "deh"}


def test_kg_kilo():
    ref, hyp = "beras lima kilo", "beras 5 kg"
    assert wer(ref, hyp) > 0
    assert ortografi.wer_ortografi(ref, hyp) == 0


def test_saset_sachet():
    assert ortografi.wer_ortografi("Molto dua sachet laku", "molto 2 saset laku") == 0


def test_ultramilk_dipecah_dua_token():
    assert ortografi.normalize_ortografi("Ultramilk laku") == "ultra milk laku"
    assert ortografi.wer_ortografi("Ultra Milk laku lima kotak", "Ultramilk laku 5 kotak") == 0


def test_ejaan_ikut_diterapkan():
    assert ortografi.normalize_ortografi("Pepsodent HABIS, gak jadi deng") == "pepsodent abis ga jadi deh"


def test_kabis_tetap_beda():
    assert ortografi.wer_ortografi("abis", "kabis") == 1


def test_salah_dengar_tidak_disatukan():
    # salah dengar / salah merek tetap dihitung salah
    assert ortografi.wer_ortografi("Pocari Sweat masuk dua botol", "Boka risuet masuk 2 botol") == 0.4
    assert ortografi.wer_ortografi("Gaga laku lima", "Gagal aku 5") > 0
    assert ortografi.wer_ortografi("Pepsodent abis", "Pepsoden abis") == 0.5


def test_normalize_lama_tidak_berubah():
    assert normalize("Ultramilk 5 kg saset") == "ultramilk lima kg saset"
