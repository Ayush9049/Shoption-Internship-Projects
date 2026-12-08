import os

for root, dirs, files in os.walk('app'):
    for f in files:
        if f.endswith('.tsx'):
            path = os.path.join(root, f)
            with open(path, 'r', encoding='utf-8') as fl:
                c = fl.read()
                if 'id="features"' in c:
                    print("Found in:", path)
