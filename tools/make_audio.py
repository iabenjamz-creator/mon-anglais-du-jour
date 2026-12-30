#!/usr/bin/env python3
"""Génère un fichier audio (voix anglaise Piper, hors ligne) pour chaque phrase des leçons.

Usage : python3 tools/make_audio.py
  - lit data/lessons.json
  - crée audio/<clé>.m4a pour chaque texte anglais qui n'a pas encore son fichier
  - écrit audio/index.json (la liste des clés disponibles), lue par l'app

La clé est le hachage FNV-1a 32 bits du texte (même calcul que audioKey() dans app.js).
Prérequis : pip install piper-tts ; ffmpeg. Le modèle de voix est téléchargé au premier lancement.
"""
import json, os, subprocess, sys, tempfile, urllib.request, wave

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VOICE = "en_GB-alan-medium"
VOICE_URL = "https://huggingface.co/rhasspy/piper-voices/resolve/main/en/en_GB/alan/medium/"
MODEL_DIR = os.path.join(tempfile.gettempdir(), "piper-voices")

# Phrases fixes utilisées par l'app elle-même (test de la voix).
FIXED = ["Hello! Nice to meet you. How are you today?", "Hello! This is my voice."]


def audio_key(text):
    h = 2166136261
    data = text.strip().encode("utf-16-le")
    for i in range(0, len(data), 2):
        h ^= data[i] | (data[i + 1] << 8)
        h = (h * 16777619) & 0xFFFFFFFF
    return format(h, "08x")


def texts_from_lessons(lessons):
    out = list(FIXED)
    for l in lessons:
        for p in l.get("p", []):
            out.append(p[0])
            if len(p) > 3 and p[3]:
                out.append(p[3])
        g = l.get("g") or {}
        for e in (g.get("ex") or []) + (g.get("say") or []):
            out.append(e[0])
        t = l.get("tip")
        if isinstance(t, dict) and t.get("ex"):
            out.append(t["ex"][0])
    seen, uniq = set(), []
    for t in out:
        t = t.strip()
        if t and t not in seen:
            seen.add(t); uniq.append(t)
    return uniq


def ensure_model():
    os.makedirs(MODEL_DIR, exist_ok=True)
    for ext in (".onnx", ".onnx.json"):
        dest = os.path.join(MODEL_DIR, VOICE + ext)
        if not os.path.exists(dest):
            print("Téléchargement de", VOICE + ext)
            urllib.request.urlretrieve(VOICE_URL + VOICE + ext, dest)
    return os.path.join(MODEL_DIR, VOICE + ".onnx")


def main():
    from piper import PiperVoice
    from piper.config import SynthesisConfig
    with open(os.path.join(ROOT, "data", "lessons.json"), encoding="utf-8") as f:
        lessons = json.load(f)["lessons"]
    texts = texts_from_lessons(lessons)
    adir = os.path.join(ROOT, "audio")
    os.makedirs(adir, exist_ok=True)
    todo = [t for t in texts if not os.path.exists(os.path.join(adir, audio_key(t) + ".m4a"))]
    print(f"{len(texts)} textes, {len(todo)} fichiers à créer")
    if todo:
        voice = PiperVoice.load(ensure_model())
        cfg = SynthesisConfig(length_scale=1.1)
        for i, t in enumerate(todo, 1):
            key = audio_key(t)
            with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tmp:
                wav_path = tmp.name
            with wave.open(wav_path, "wb") as w:
                voice.synthesize_wav(t, w, syn_config=cfg)
            subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", wav_path,
                            "-af", "silenceremove=start_periods=1:start_threshold=-50dB,areverse,silenceremove=start_periods=1:start_threshold=-50dB,areverse,apad=pad_dur=0.15",
                            "-ac", "1", "-ar", "22050", "-c:a", "aac", "-b:a", "48k", "-movflags", "+faststart",
                            os.path.join(adir, key + ".m4a")], check=True)
            os.remove(wav_path)
            if i % 100 == 0:
                print(f"  {i}/{len(todo)}")
    keys = sorted({audio_key(t) for t in texts if os.path.exists(os.path.join(adir, audio_key(t) + ".m4a"))})
    with open(os.path.join(adir, "index.json"), "w", encoding="utf-8") as f:
        json.dump(keys, f, separators=(",", ":"))
    print(f"✓ {len(keys)} fichiers audio référencés dans audio/index.json")


if __name__ == "__main__":
    sys.exit(main())
