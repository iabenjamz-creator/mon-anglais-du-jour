#!/usr/bin/env python3
"""Vérifie data/lessons.json : format, jours consécutifs, 5 phrases par jour, pas de doublon.

Usage : python3 tools/validate.py data/lessons.json
Sort avec le code 1 si quelque chose cloche (la publication GitHub Pages s'arrête alors).
"""
import json, re, sys

def main(path):
    with open(path, encoding="utf-8") as f:
        data = json.load(f)
    lessons = data.get("lessons")
    errors = []
    if not isinstance(lessons, list) or not lessons:
        print("Pas de tableau 'lessons'"); return 1
    days = [l.get("day") for l in lessons]
    if days != list(range(1, len(days) + 1)):
        errors.append(f"les jours doivent aller de 1 à {len(days)} sans trou : {days[:5]}… ")
    seen = {}
    accent = re.compile(r"[A-ZÈÉÊÎÔÛÏ]")
    for l in lessons:
        d = l.get("day")
        for k in ("w", "t", "role", "sc", "p"):
            if k not in l:
                errors.append(f"jour {d} : champ '{k}' manquant")
        if l.get("w") != (int(d) - 1) // 7 + 1:
            errors.append(f"jour {d} : la semaine devrait être {(int(d) - 1) // 7 + 1}")
        p = l.get("p") or []
        if len(p) != 5:
            errors.append(f"jour {d} : {len(p)} phrases au lieu de 5")
        with_q = 0
        for i, ph in enumerate(p, 1):
            if not isinstance(ph, list) or len(ph) not in (3, 5) or not all(isinstance(x, str) and x.strip() for x in ph):
                errors.append(f"jour {d} phrase {i} : doit être [en, fr, pron] ou [en, fr, pron, q, qf]"); continue
            if len(ph) == 5:
                with_q += 1
            en = ph[0].strip()
            key = en.lower()
            if key in seen:
                errors.append(f"jour {d} phrase {i} : « {en} » existe déjà au jour {seen[key]}")
            seen[key] = d
            if len(en.split()) > 3 and not accent.search(ph[2]):
                errors.append(f"jour {d} phrase {i} : prononciation sans syllabe accentuée en majuscules : {ph[2]}")
        if p and with_q < (3 if int(d) > 28 else 1):
            errors.append(f"jour {d} : seulement {with_q} phrase(s) avec la réplique de l'interlocuteur")
        tip = l.get("tip")
        if isinstance(tip, dict):
            if not tip.get("x"):
                errors.append(f"jour {d} astuce : texte 'x' manquant")
            ex = tip.get("ex")
            if ex is not None and (not isinstance(ex, list) or len(ex) != 3):
                errors.append(f"jour {d} astuce : 'ex' doit être [en, fr, pron]")
        elif tip is not None and not isinstance(tip, str):
            errors.append(f"jour {d} astuce : format inconnu")
        g = l.get("g")
        if g is not None:
            for k in ("t", "x", "ex", "say"):
                if k not in g:
                    errors.append(f"jour {d} grammaire : champ '{k}' manquant")
            if len(g.get("ex") or []) != 3:
                errors.append(f"jour {d} grammaire : 3 exemples attendus")
            if len(g.get("say") or []) != 2:
                errors.append(f"jour {d} grammaire : 2 phrases « à toi » attendues")
            for lst in (g.get("ex") or [], g.get("say") or []):
                for e in lst:
                    if not isinstance(e, list) or len(e) != 3:
                        errors.append(f"jour {d} grammaire : exemple mal formé {e}")
    for e in errors[:50]:
        print("✗", e)
    if errors:
        print(f"{len(errors)} problème(s)"); return 1
    print(f"✓ {len(lessons)} leçons, {len(seen)} phrases, jours 1 à {len(lessons)}")
    return 0

if __name__ == "__main__":
    sys.exit(main(sys.argv[1] if len(sys.argv) > 1 else "data/lessons.json"))
