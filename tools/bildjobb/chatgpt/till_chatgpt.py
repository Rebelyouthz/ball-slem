"""Turns the package into one that ChatGPT can be handed as it is: python3 till_chatgpt.py <package.zip> <out.zip>"""
import re, sys, zipfile

old = zipfile.ZipFile(sys.argv[1])
names = sorted(n for n in old.namelist() if n.endswith(".txt"))
rows, files = [], []
for i, n in enumerate(names, 1):
    t = old.read(n).decode()
    name = re.search(r"FILE NAME: (\S+)", t).group(1)
    size = re.search(r"SIZE: (\S+)", t).group(1)
    grid = re.search(r"GRID: ([^.]+?)(?:,? \d+ cells)?\.", t).group(1).strip().rstrip(",")
    refs = re.search(r"ATTACH THESE REFERENCES: (.+)", t).group(1)
    rows.append(f"| {i} | `{name}` | {size} | {grid} | `prompts/{name[:-4]}.txt` | {refs} |")
    files.append((f"prompts/{name[:-4]}.txt", t))
assert len(rows) == 26, len(rows)
start = f"""# START HERE. This is a job for you, ChatGPT

You are making 26 pictures for the painted 2D game ABYSSAL SLIME. Everything you need is in this zip.

## First: have you made them already?

If the pictures in the list below already exist in this conversation or in your working folder, **do not draw them again**. Go straight to "Deliver".

The last delivery went wrong: the zip held 24 older files (H04, H06, H07, H08, H09, H10, H11, H12, H14, H16, H18, H19, H20, H23, H24, W27, W11, W12, W13, W14, K12, D02, D07, M16). **None of those are wanted.** Only the 26 names in the list below are.

## Otherwise: make them

1. Take them one at a time, from the top. One picture for each prompt file.
2. Read the whole prompt file in `prompts/`, and look at the reference pictures that it names in `references/`.
3. Follow the size, the number of cells and the order of the cells exactly. No text in the pictures.
4. Save the picture as PNG with exactly the name in the list, in full size, and with a transparent background where the prompt asks for one.
5. If you can only do a few at a time, do a few, say which ones are left, and go on when the person writes "continue".

## Deliver

1. Put the PNG files in `Abyssal-Slime-26-bilder-DEL1.zip`, `-DEL2.zip` and so on, **at most 90 MB each**.
2. Only the names from the list. No folders, no older files.
3. **Open every zip again before you hand it over, and list what is in it**, so that the person can see that the names are right.
4. Say which ones are missing, if any.

## The list

| Nr | File name | Size | Grid | Prompt | References |
|---|---|---|---|---|---|
{chr(10).join(rows)}
"""
with zipfile.ZipFile(sys.argv[2], "w", zipfile.ZIP_DEFLATED) as z:
    z.writestr("START-HERE.md", start)
    for f, t in files:
        z.writestr(f, t)
    for n in old.namelist():
        if "/referenser/" in n and not n.endswith("/"):
            z.writestr("references/" + n.split("/")[-1], old.read(n))
used = {r.strip() for _, t in files for r in re.search(r"ATTACH THESE REFERENCES: (.+)", t).group(1).split(",")}
have = {n.split("/")[-1] for n in zipfile.ZipFile(sys.argv[2]).namelist() if n.startswith("references/")}
print(len(files), "bilder,", len(have), "referenser, saknas:", used - have)
