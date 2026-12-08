import json

steps = [679, 685, 844, 846, 931, 971, 1023, 1050, 1092, 1154, 1208, 1212]

with open('app/page.tsx', 'r', encoding='utf-8') as f:
    content = f.read()

# Normalize line endings to \r\n for consistency
content = content.replace('\r\n', '\n')

for step in steps:
    with open(f'scratch/step_{step}.json', 'r', encoding='utf-8') as f:
        data = json.load(f)
    tc = data.get('TargetContent', '').replace('\r\n', '\n')
    rc = data.get('ReplacementContent', '').replace('\r\n', '\n')
    if tc in content:
        content = content.replace(tc, rc, 1)
        print(f"Step {step} applied successfully.")
    else:
        print(f"Step {step} FAILED: TargetContent not found.")
        print("TargetContent snippet:", repr(tc[:80]))

with open('app/page.tsx', 'w', encoding='utf-8', newline='\r\n') as f:
    f.write(content)

print("Finished applying replay steps.")
