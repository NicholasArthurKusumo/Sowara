import os
import sys
from groq import Groq

client = Groq(api_key=os.environ.get("GROQ_API_KEY"))

PROMPT_DAFTAR = (
    "Catatan warung: Indomie goreng, Mie Sedaap, Pop Mie, Kapal Api, Good Day, "
    "Torabika, Aqua, Le Minerale, Bimoli, Chitato, Sampoerna Mild, Gudang Garam, "
    "ABC, Fortune, Sania, gula pasir, minyak goreng, beras, telur."
)
PROMPT_KALIMAT = "Laku Indomie goreng dua bungkus, Kapal Api tiga sachet masuk, Aqua satu dus."

PROMPTS = {"tanpa prompt": None, "daftar": PROMPT_DAFTAR, "kalimat": PROMPT_KALIMAT}
MODELS = ["whisper-large-v3-turbo", "whisper-large-v3"]

def transcribe(filepath, model, prompt=None):
    with open(filepath, "rb") as audio_file:
        kwargs = dict(model=model, file=audio_file, language="id", response_format="text")
        if prompt:
            kwargs["prompt"] = prompt
        return client.audio.transcriptions.create(**kwargs)

if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("Usage: python test_groq_whisper.py <path_ke_audio>")
        sys.exit(1)

    path = sys.argv[1]
    print(f"Mentranskripsikan: {path}\n")
    for model in MODELS:
        for nama, prompt in PROMPTS.items():
            hasil = transcribe(path, model, prompt).strip()
            print(f"[{model} | {nama}] {hasil}")